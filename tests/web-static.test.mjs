import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { WebGameEngine, computeBattleSpeedBonuses } = require("../web/static/engine.js");
const importer = require("../web/static/importer.js");
const qr = require("../web/static/qrcode.js");

function makeSampleDeck() {
  return {
    id: "deck_test",
    name: "Test Deck",
    songs: [
      { id: "s1", title: "Alpha", artist: "Artist A", year: 1975 },
      { id: "s2", title: "Beta", artist: "Artist B", year: 1985 },
      { id: "s3", title: "Gamma", artist: "Artist C", year: 1995 },
      { id: "s4", title: "Delta", artist: "Artist D", year: 2005 },
      { id: "s5", title: "Epsilon", artist: "Artist E", year: 2015 },
      { id: "s6", title: "Zeta", artist: "Artist F", year: 2022 }
    ]
  };
}

test("WebGameEngine enforces anti-spoiler in TURN_ACTIVE and handles Classic turn flow", () => {
  let now = 1000;
  const engine = new WebGameEngine({ clockNowMs: () => now });
  engine.setActiveDeck(makeSampleDeck());

  const p1 = engine.joinPlayer("Alice", "#FF4D6D", "🎧");
  const p2 = engine.joinPlayer("Bob", "#3A86FF", "🎸");
  assert.equal(engine.state.players.length, 2);

  const started = engine.startGame();
  assert.equal(started.ok, true);
  assert.equal(engine.state.phase, "TURN_ACTIVE");

  // Anti-spoiler check: client JSON in TURN_ACTIVE must NEVER expose mystery song details
  const mystery = engine.state.currentMysterySong;
  assert.ok(mystery);
  const clientState = engine.buildClientState(p1.id, { status: "PLAYING", positionMs: 1200, durationMs: 30000 });
  const serialized = JSON.stringify(clientState);
  assert.equal(serialized.includes(mystery.title), false);
  assert.equal(clientState.reveal, null);
  assert.equal(clientState.canSwitchMode, false);

  // Active player places card -> transitions to TURN_REVEALED
  const active = engine.getActivePlayer();
  const placed = engine.placeCard(active.id, 0);
  assert.equal(placed.ok, true);
  assert.equal(engine.state.phase, "TURN_REVEALED");

  // Bonus points (+1 title, +1 artist, +1 both = +3 total)
  const bRes = engine.setBonusConfirmation(active.id, true, true);
  assert.equal(bRes.ok, true);
  const revealedState = engine.buildClientState(p2.id, { status: "PAUSED" });
  assert.equal(revealedState.reveal.bonusPointsEarned, 3);
  // Mode switching is strictly forbidden while a game is active (including Reveal screen)
  assert.equal(revealedState.canSwitchMode, false);
  assert.equal(engine.setGameMode("BATTLE").ok, false);
  assert.ok(revealedState.nextUp);
  assert.equal(revealedState.nextUp.nextGameMode, "CLASSIC");

  // Returning to lobby allows mode switching again
  engine.returnToLobby();
  assert.equal(engine.buildClientState(p1.id, null).canSwitchMode, true);
  assert.equal(engine.setGameMode("BATTLE").ok, true);
});

test("WebGameEngine Battle Mode unlogs held card on unplace and prevents premature reveal", () => {
  let now = 5000;
  const engine = new WebGameEngine({
    clockNowMs: () => now,
    initialSettings: { gameMode: "BATTLE", targetCards: 10, turnDurationSec: 45, snippetDurationSec: 30 }
  });
  engine.setActiveDeck(makeSampleDeck());
  const p1 = engine.joinPlayer("Anna", "#FF4D6D", "🎧");
  const p2 = engine.joinPlayer("Ben", "#3A86FF", "🎸");
  const p3 = engine.joinPlayer("Cara", "#10B981", "🎤");

  assert.equal(engine.startGame().ok, true);
  const mystery = engine.state.currentMysterySong;
  engine.onAudioStartedPlaying(mystery.id);

  const starterYear = engine.state.players[0].timeline[0].year;
  const correctSlot = mystery.year < starterYear ? 0 : 1;

  // p1 locks early at +1s
  now = 6000;
  assert.equal(engine.placeCard(p1.id, correctSlot).ok, true);
  let p1View = engine.buildClientState(p1.id, null);
  assert.equal(p1View.battle.mySubmitted, true);
  assert.equal(p1View.battle.mySubmittedSlot, correctSlot);
  assert.equal(p1View.battle.myElapsedMs, 1000);

  // p2 locks at +2s
  now = 7000;
  assert.equal(engine.placeCard(p2.id, correctSlot).ok, true);

  // p1 picks up their card to move it -> immediately unlogged ("nicht eingeloggt")!
  now = 8000;
  assert.equal(engine.handleRpc("/api/unplace", { playerId: p1.id }, null).ok, true);
  p1View = engine.buildClientState(p1.id, null);
  assert.equal(p1View.battle.mySubmitted, false);
  assert.equal(p1View.battle.mySubmittedSlot, null);
  assert.equal(p1View.battle.submittedCount, 1);

  // While p1 is holding the card, p3 locks at +3.5s -> must NOT reveal yet because p1 is not logged in!
  now = 8500;
  assert.equal(engine.placeCard(p3.id, correctSlot).ok, true);
  assert.equal(engine.state.phase, "TURN_ACTIVE");
  assert.equal(engine.buildClientState(p1.id, null).battle.submittedCount, 2);

  // p1 places the card back down at +4s -> NOW all 3 are logged in -> reveal triggers with p1 at 4000ms!
  now = 9000;
  assert.equal(engine.placeCard(p1.id, correctSlot).ok, true);
  assert.equal(engine.state.phase, "TURN_REVEALED");

  const outcomes = engine.state.battleReveal.outcomes;
  assert.equal(outcomes[0].playerId, p2.id); // Fastest (2s)
  assert.equal(outcomes[0].bonusPointsEarned, 2); // 3 players -> [+2, +1, 0]
  assert.equal(outcomes[1].playerId, p3.id); // 2nd (3.5s)
  assert.equal(outcomes[1].bonusPointsEarned, 1);
  assert.equal(outcomes[2].playerId, p1.id); // Repositioned (4s)
  assert.equal(outcomes[2].bonusPointsEarned, 0);

  assert.deepEqual(computeBattleSpeedBonuses(1), []);
  assert.deepEqual(computeBattleSpeedBonuses(2), [1]);
  assert.deepEqual(computeBattleSpeedBonuses(3), [2, 1]);
  assert.deepEqual(computeBattleSpeedBonuses(5), [3, 2, 1]);
});

test("WebPlaylistImporter resolves real release years for Deezer playlists via /track and /album", async () => {
  const mockFetchJsonp = async (url) => {
    if (url.includes("/playlist/12345?")) {
      return { id: 12345, title: "80s & 90s Mix" };
    }
    if (url.includes("/playlist/12345/tracks")) {
      // Mirrors real Deezer API: playlist/tracks omits release_date on items!
      return {
        data: [
          {
            id: 111,
            title: "Take on Me",
            artist: { name: "a-ha" },
            album: { id: 901, title: "Hunting High and Low" }
          },
          {
            id: 222,
            title: "Smells Like Teen Spirit",
            artist: { name: "Nirvana" },
            album: { id: 902, title: "Nevermind" }
          },
          {
            id: 333,
            title: "Come As You Are",
            artist: { name: "Nirvana" },
            album: { id: 902, title: "Nevermind" }
          }
        ]
      };
    }
    if (url.includes("/track/111")) {
      return { id: 111, release_date: "1985-05-31", album: { id: 901, title: "Hunting High and Low", release_date: "1985-06-01" } };
    }
    if (url.includes("/track/222")) {
      return { id: 222, release_date: "0000-00-00", album: { id: 902, title: "Nevermind" } };
    }
    if (url.includes("/album/902")) {
      return { id: 902, title: "Nevermind", release_date: "1991-09-24" };
    }
    return {};
  };

  // Even when iTunes is unavailable/blocked, Deezer /track and /album must resolve exact years (never 2000!)
  const mockFetchFail = async () => { throw new Error("CORS blocked"); };

  const deck = await importer.importDeezerPlaylist(
    "https://www.deezer.com/de/playlist/12345",
    [],
    null,
    { fetchJsonp: mockFetchJsonp, fetchFn: mockFetchFail, deezerSpacingMs: 0 }
  );

  assert.equal(deck.name, "80s & 90s Mix");
  assert.equal(deck.songs.length, 3);
  assert.equal(deck.songs[0].year, 1985);
  assert.equal(deck.songs[1].year, 1991);
  // 3rd song shares album 902 -> resolved directly from albumYearCache as 1991!
  assert.equal(deck.songs[2].year, 1991);
});

test("WebPlaylistImporter parses Exportify CSV, plain text years (incl. 2019), and Deezer IDs", () => {
  assert.equal(importer.extractDeezerPlaylistId("https://www.deezer.com/de/playlist/908622995"), "908622995");
  assert.equal(importer.extractYearFromDateString("2019-11-29"), 2019);
  assert.equal(importer.extractYearFromDateString("2008-04-01"), 2008);
  assert.equal(importer.extractYearFromDateString("0000-00-00"), null);

  const csv = "\uFEFFTrack Name,Artist Name(s),Album Name,Release Date\n" +
    '"Bohemian Rhapsody - Remastered 2011","Queen","Greatest Hits","2011-01-01"\n' +
    '"Blinding Lights","The Weeknd","After Hours","2019-11-29"\n';
  const parsedCsv = importer.parseCsvOrText(csv, "My Export");
  assert.equal(parsedCsv.playlistTitle, "My Export");
  assert.equal(parsedCsv.tracks.length, 2);
  assert.equal(parsedCsv.tracks[0].artist, "Queen");
  assert.equal(parsedCsv.tracks[1].sourceYear, 2019);
  assert.equal(importer.isLikelyCompilationOrRemaster("Greatest Hits", "Bohemian Rhapsody"), true);
  assert.equal(importer.isLikelyCompilationOrRemaster("After Hours", "Blinding Lights"), false);

  const text = "1. Prince - Purple Rain (1984)\n2) The Weeknd – Blinding Lights [2019]";
  const parsedText = importer.parseCsvOrText(text);
  assert.equal(parsedText.tracks.length, 2);
  assert.equal(parsedText.tracks[1].sourceYear, 2019);
});

test("WebPlaylistImporter chooses earliest original release year and ignores compilations/reissues", async () => {
  // Verify year-range anthologies and reissue albums are flagged as compilations
  assert.equal(importer.isLikelyCompilationOrRemaster("Pop Music: The Modern Era 1976-1999", "Billie Jean"), true);
  assert.equal(importer.isLikelyCompilationOrRemaster("Thriller", "Billie Jean"), false);
  assert.equal(importer.isLikelyCompilationOrRemaster("Thriller (25th Anniversary Edition)", "Billie Jean"), true);

  // Mock iTunes returning an anthology with a bogus early year (1966), a 2008 reissue, and the true 1982 studio album
  const mockFetchFn = async (url) => {
    if (url.includes("itunes.apple.com/search")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          results: [
            {
              trackId: 1001,
              artistName: "Michael Jackson",
              trackName: "Billie Jean",
              collectionName: "Pop Music: The Modern Era 1976-1999",
              releaseDate: "1966-01-01T00:00:00Z",
              previewUrl: "https://audio.example/comp.m4a"
            },
            {
              trackId: 1002,
              artistName: "Michael Jackson",
              trackName: "Billie Jean",
              collectionName: "Thriller (25th Anniversary Edition)",
              releaseDate: "2008-02-08T00:00:00Z",
              previewUrl: "https://audio.example/reissue.m4a"
            },
            {
              trackId: 1003,
              artistName: "Michael Jackson",
              trackName: "Billie Jean",
              collectionName: "Thriller",
              releaseDate: "1982-11-30T08:00:00Z",
              previewUrl: "https://audio.example/original.m4a"
            },
            {
              trackId: 1004,
              artistName: "Cover Band",
              trackName: "Billie Jean",
              collectionName: "Acoustic Covers",
              releaseDate: "1980-01-01T00:00:00Z",
              previewUrl: "https://audio.example/cover.m4a"
            }
          ]
        })
      };
    }
    throw new Error("unexpected url: " + url);
  };

  // Even if CSV/Deezer had a later reissue year (2008), importer resolves the earliest original release (1982)
  const deck = await importer.importCsvOrTextPlaylist(
    "Michael Jackson - Billie Jean (2008)",
    "Original Year Check",
    [],
    null,
    { fetchFn: mockFetchFn, fetchJsonp: async () => ({}), deezerSpacingMs: 0 }
  );

  assert.equal(deck.songs.length, 1);
  assert.equal(deck.songs[0].year, 1982);
  assert.equal(deck.songs[0].itunesTrackId, 1003);
  assert.equal(deck.songs[0].previewUrl, "https://audio.example/original.m4a");
});

test("WebPlaylistImporter extracts YouTube Music playlist IDs, cleans titles, and imports via local endpoint", async () => {
  assert.equal(
    importer.extractYoutubePlaylistId("https://music.youtube.com/playlist?list=PL4fGSI1pDJn5kI81J1fYWK5eZRl1zJ5kM"),
    "PL4fGSI1pDJn5kI81J1fYWK5eZRl1zJ5kM"
  );
  assert.equal(
    importer.extractYoutubePlaylistId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=RDCLAK5uy_kmPRjHDECIcuVwnKsx2Ng7fyNgFKWNJFs"),
    "RDCLAK5uy_kmPRjHDECIcuVwnKsx2Ng7fyNgFKWNJFs"
  );
  assert.equal(importer.extractYoutubePlaylistId("not-a-playlist"), null);

  assert.deepEqual(
    importer.cleanYoutubeTrack("a-ha - Take On Me (Official Video) [4K]", "a-ha - Topic"),
    { title: "Take On Me", artist: "a-ha" }
  );
  assert.deepEqual(
    importer.cleanYoutubeTrack("Bohemian Rhapsody (Remastered 2011)", "Queen - Topic"),
    { title: "Bohemian Rhapsody", artist: "Queen" }
  );

  // Verify InnerTube JSON parser in scripts/host-local.mjs
  const { parseYoutubeMusicInnerTubePage } = await import("../scripts/host-local.mjs");
  const sampleInnerTube = {
    header: {
      musicResponsiveHeaderRenderer: {
        title: { runs: [{ text: "80s Party Classics" }] }
      }
    },
    contents: {
      items: [
        {
          musicResponsiveListItemRenderer: {
            flexColumns: [
              { musicResponsiveListItemFlexColumnRenderer: { text: { runs: [{ text: "Take On Me" }] } } },
              { musicResponsiveListItemFlexColumnRenderer: { text: { runs: [{ text: "a-ha" }, { text: " • " }, { text: "3:46" }] } } },
              { musicResponsiveListItemFlexColumnRenderer: { text: { runs: [{ text: "Hunting High and Low" }] } } }
            ]
          }
        },
        {
          playlistVideoRenderer: {
            title: { runs: [{ text: "Queen - Bohemian Rhapsody (Official Video)" }] },
            shortBylineText: { runs: [{ text: "Queen Official - Topic" }] }
          }
        }
      ],
      continuations: [{ nextContinuationData: { continuation: "NEXT_TOKEN_123" } }]
    }
  };
  const parsed = parseYoutubeMusicInnerTubePage(sampleInnerTube);
  assert.equal(parsed.title, "80s Party Classics");
  assert.equal(parsed.tracks.length, 2);
  assert.deepEqual(parsed.tracks[0], { title: "Take On Me", artist: "a-ha", album: "Hunting High and Low" });
  assert.equal(parsed.tracks[1].artist, "Queen Official");
  assert.equal(parsed.nextContinuation, "NEXT_TOKEN_123");

  // Verify end-to-end importYoutubeMusicPlaylist using mocked local /__tuneline_ytm + iTunes + Deezer
  const mockFetchFn = async (url) => {
    if (url.startsWith("./__tuneline_ytm?list=PLTEST12345678")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          title: "My YTM Mix",
          tracks: [
            { title: "Take On Me (Official Video)", artist: "a-ha - Topic", album: "Hunting High and Low" },
            { title: "Queen - Bohemian Rhapsody (Remastered 2011)", artist: "Queen Official", album: "" }
          ]
        })
      };
    }
    if (url.includes("itunes.apple.com/search")) {
      if (url.includes("Take")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [
              { trackId: 501, artistName: "a-ha", trackName: "Take On Me", collectionName: "Hunting High and Low", releaseDate: "1985-06-01T00:00:00Z", previewUrl: "https://audio.example/take.m4a" },
              { trackId: 502, artistName: "a-ha", trackName: "Take On Me", collectionName: "Take On Me - Single", releaseDate: "1984-10-19T00:00:00Z", previewUrl: "https://audio.example/take84.m4a" }
            ]
          })
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          results: [
            { trackId: 601, artistName: "Queen", trackName: "Bohemian Rhapsody", collectionName: "Greatest Hits", releaseDate: "1981-10-26T00:00:00Z", previewUrl: "https://audio.example/gh.m4a" },
            { trackId: 602, artistName: "Queen", trackName: "Bohemian Rhapsody", collectionName: "A Night at the Opera", releaseDate: "1975-10-31T00:00:00Z", previewUrl: "https://audio.example/anato.m4a" }
          ]
        })
      };
    }
    throw new Error("unexpected url: " + url);
  };

  const ytmDeck = await importer.importYoutubeMusicPlaylist(
    "https://music.youtube.com/playlist?list=PLTEST12345678",
    [],
    null,
    { fetchFn: mockFetchFn, fetchJsonp: async () => ({}), deezerSpacingMs: 0 }
  );

  assert.equal(ytmDeck.source, "YOUTUBE_MUSIC");
  assert.equal(ytmDeck.name, "My YTM Mix");
  assert.equal(ytmDeck.songs.length, 2);
  assert.equal(ytmDeck.songs[0].title, "Take On Me");
  assert.equal(ytmDeck.songs[0].artist, "a-ha");
  assert.equal(ytmDeck.songs[0].year, 1984);
  assert.equal(ytmDeck.songs[1].title, "Bohemian Rhapsody");
  assert.equal(ytmDeck.songs[1].artist, "Queen");
  assert.equal(ytmDeck.songs[1].year, 1975);
});

test("QR generator and all 8 built-in deck JSON files are valid", () => {
  const svg = qr.renderQrSvg("https://example.github.io/tuneline/?room=K7M4P9", 200);
  assert.ok(svg.startsWith("<svg "));
  assert.ok(svg.includes("</svg>"));

  const manifestPath = path.resolve("web/decks/manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  assert.equal(manifest.length, 8);
  for (const entry of manifest) {
    const deckJson = JSON.parse(fs.readFileSync(path.resolve("web", entry.file), "utf8"));
    assert.ok(Array.isArray(deckJson) && deckJson.length >= 200, `${entry.id} should have >=200 songs`);
  }
});

test("Local LAN host server serves web/ assets, __tuneline_lan.json, and blocks path traversal", async () => {
  const { createLocalHostServer, sanitizeWebPath } = await import("../scripts/host-local.mjs");

  assert.equal(sanitizeWebPath("/"), "index.html");
  assert.equal(sanitizeWebPath("/styles.css?v=1"), "styles.css");
  assert.equal(sanitizeWebPath("/../README.md"), null);
  assert.equal(sanitizeWebPath("/%2e%2e/package.json"), null);

  const { server, setPort } = createLocalHostServer(path.resolve("web"));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  setPort(port);

  try {
    const indexRes = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(indexRes.status, 200);
    const html = await indexRes.text();
    assert.ok(html.includes("TuneLine"));

    const lanRes = await fetch(`http://127.0.0.1:${port}/__tuneline_lan.json`);
    assert.equal(lanRes.status, 200);
    const lanInfo = await lanRes.json();
    assert.equal(lanInfo.isLocalHostServer, true);
    assert.equal(lanInfo.localSignaling, true);
    assert.equal(lanInfo.port, port);
    assert.ok(Array.isArray(lanInfo.ips));

    // Verify local WebRTC signaling relay (create -> send offer -> poll host -> send answer -> poll client -> close)
    const createRes = await fetch(`http://127.0.0.1:${port}/__tuneline_signal?action=create&room=K7M4P9`, { method: "POST" });
    assert.equal(createRes.status, 200);
    assert.equal((await createRes.json()).room, "K7M4P9");

    const offerRes = await fetch(`http://127.0.0.1:${port}/__tuneline_signal?action=send&room=K7M4P9&to=host`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from: "p_test", type: "offer", sdp: { type: "offer", sdp: "v=0" } })
    });
    assert.equal(offerRes.status, 200);

    const hostPoll = await (await fetch(`http://127.0.0.1:${port}/__tuneline_signal?action=poll&room=K7M4P9&peer=host`)).json();
    assert.equal(hostPoll.ok, true);
    assert.equal(hostPoll.messages.length, 1);
    assert.equal(hostPoll.messages[0].from, "p_test");
    assert.equal(hostPoll.messages[0].type, "offer");

    const answerRes = await fetch(`http://127.0.0.1:${port}/__tuneline_signal?action=send&room=K7M4P9&to=p_test`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from: "host", type: "answer", sdp: { type: "answer", sdp: "v=0" } })
    });
    assert.equal(answerRes.status, 200);

    const clientPoll = await (await fetch(`http://127.0.0.1:${port}/__tuneline_signal?action=poll&room=K7M4P9&peer=p_test`)).json();
    assert.equal(clientPoll.messages.length, 1);
    assert.equal(clientPoll.messages[0].type, "answer");

    const closeRes = await fetch(`http://127.0.0.1:${port}/__tuneline_signal?action=close&room=K7M4P9`, { method: "POST" });
    assert.equal(closeRes.status, 200);
    const missingRoomRes = await fetch(`http://127.0.0.1:${port}/__tuneline_signal?action=poll&room=K7M4P9&peer=host`);
    assert.equal(missingRoomRes.status, 404);

    const { default: http } = await import("node:http");
    const blockedStatus = await new Promise((resolve, reject) => {
      http.get({ hostname: "127.0.0.1", port, path: "/%2e%2e/README.md" }, (res) => {
        res.resume();
        resolve(res.statusCode);
      }).on("error", reject);
    });
    assert.equal(blockedStatus, 403);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("WebRtcHostServer supports native Android in-process bridge and direct-ip mode", async () => {
  require("../web/static/webrtc.js");
  const webrtc = globalThis.TuneLineWebRTC;
  assert.equal(typeof webrtc.abortAllActiveSignaling, "function");

  const rooms = new Map();
  const prevHost = globalThis.TuneLineHost;
  globalThis.TuneLineHost = {
    createLocalRoom(code) {
      rooms.set(code, new Map());
      return code;
    },
    closeLocalRoom(code) {
      rooms.delete(code);
    },
    sendLocalSignal(code, toPeer, rawJson) {
      const m = rooms.get(code);
      if (!m) return false;
      const list = m.get(toPeer) || [];
      list.push(rawJson);
      m.set(toPeer, list);
      return true;
    },
    pollLocalSignals(code, peer) {
      const m = rooms.get(code);
      if (!m) return JSON.stringify({ ok: false, notFound: true, messages: [] });
      const list = m.get(peer) || [];
      m.set(peer, []);
      return JSON.stringify({ ok: true, messages: list.map((s) => JSON.parse(s)) });
    }
  };

  try {
    const engine = new WebGameEngine();
    engine.setActiveDeck(makeSampleDeck());
    const audio = { state: { status: "IDLE" } };
    const statuses = [];
    const host = new webrtc.WebRtcHostServer(engine, audio, {
      useLocalSignaling: true,
      connectionMode: "direct",
      onStatusChange: (s) => statuses.push(s)
    });
    const code = await host.start("AB12CD");
    assert.equal(code, "AB12CD");
    assert.equal(rooms.has("AB12CD"), true);
    assert.equal(statuses.at(-1).status, "online");

    // Simulate a direct-ip relay hello from a client
    await host._handleLocalSignalMessage({ from: "p_direct", type: "relay", payload: { type: "hello", playerId: null } });
    const replyRaw = globalThis.TuneLineHost.pollLocalSignals("AB12CD", "p_direct");
    const reply = JSON.parse(replyRaw);
    assert.equal(reply.ok, true);
    assert.equal(reply.messages.length, 1);
    assert.equal(reply.messages[0].type, "relay");
    assert.equal(reply.messages[0].payload.type, "state");

    host.stop();
    assert.equal(rooms.has("AB12CD"), false);
  } finally {
    if (prevHost === undefined) delete globalThis.TuneLineHost;
    else globalThis.TuneLineHost = prevHost;
  }
});

test("Returning player auto-join via loopback transport does not recurse or hang", async () => {
  const webrtc = globalThis.TuneLineWebRTC;
  let hostRef = null;
  let stateCommits = 0;

  const engine = new WebGameEngine({
    onStateChanged: () => {
      stateCommits++;
      if (hostRef) hostRef.broadcastState();
    }
  });
  engine.setActiveDeck(makeSampleDeck());
  const commitsAfterDeck = stateCommits;

  const audio = {
    state: { status: "IDLE" },
    unlockFromGesture() {}
  };
  hostRef = new webrtc.WebRtcHostServer(engine, audio, {
    useLocalSignaling: true,
    connectionMode: "direct"
  });
  const loopback = hostRef.createLocalLoopbackTransport();

  let playerId = "p_saved99";
  const playerName = "Max";
  let onStateCalls = 0;
  let joinCalls = 0;
  let autoJoinInFlight = false;

  const unsubscribe = loopback.subscribe(
    playerId,
    (st) => {
      onStateCalls++;
      assert.ok(onStateCalls <= 10, `Unexpected recursive onState storm: ${onStateCalls}`);
      const me = st.players.find((p) => p.id === playerId) || null;
      if (!me && playerId && !autoJoinInFlight && st.phase === "LOBBY" && playerName) {
        autoJoinInFlight = true;
        joinCalls++;
        loopback.post("/api/join", { name: playerName, playerId }).then((res) => {
          playerId = res.playerId;
        }).finally(() => {
          autoJoinInFlight = false;
        });
      }
    },
    () => {}
  );

  // Wait for queued microtasks to drain
  await new Promise((r) => setTimeout(r, 30));

  assert.equal(joinCalls, 1);
  assert.equal(playerId, "p_saved99");
  assert.equal(engine.state.players.length, 1);
  assert.equal(engine.state.players[0].id, "p_saved99");
  assert.equal(stateCommits, commitsAfterDeck + 1);
  assert.ok(onStateCalls <= 3, `Expected coalesced notifications, got ${onStateCalls}`);

  // Calling joinPlayer again for the already-connected player should be a no-op commit
  const samePlayer = engine.joinPlayer("Max", null, null, "p_saved99");
  assert.equal(samePlayer.id, "p_saved99");
  assert.equal(stateCommits, commitsAfterDeck + 1);

  unsubscribe();
  hostRef.stop();
});

test("WebGameEngine shares spoiler-free audio previewUrl only during active turns for local player sound", () => {
  const engine = new WebGameEngine();
  engine.setActiveDeck(makeSampleDeck());
  const p1 = engine.joinPlayer("Lena", "#FF4D6D", "🎧");

  const sampleAudio = {
    status: "PLAYING",
    songId: "secret_song_id_123",
    previewUrl: "https://cdnt-preview.dzcdn.net/api/1/1/a/b/c/opaquehash.mp3",
    trackToken: 7,
    replaySeq: 2,
    positionMs: 4200,
    durationMs: 30000
  };

  // In LOBBY, previewUrl must never be exposed
  const lobbyState = engine.buildClientState(p1.id, sampleAudio);
  assert.equal(lobbyState.audio.previewUrl, null);

  // In TURN_ACTIVE, previewUrl + trackToken + replaySeq are shared without leaking songId/title/artist/year
  assert.equal(engine.startGame().ok, true);
  const activeState = engine.buildClientState(p1.id, sampleAudio);
  assert.equal(activeState.audio.previewUrl, sampleAudio.previewUrl);
  assert.equal(activeState.audio.trackToken, 7);
  assert.equal(activeState.audio.replaySeq, 2);
  assert.equal(activeState.audio.songId, undefined);
  const serialized = JSON.stringify(activeState);
  assert.equal(serialized.includes("secret_song_id_123"), false);
  assert.equal(serialized.includes(engine.state.currentMysterySong.title), false);
});

function createEventEmitter() {
  const listeners = new Map();
  return {
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, []);
      listeners.get(event).push(fn);
    },
    emit(event, ...args) {
      for (const fn of (listeners.get(event) || []).slice()) {
        fn(...args);
      }
    }
  };
}

test("WebRtcHostServer recovers PeerJS signaling on disconnect, visibilitychange, and already-open connections", async () => {
  require("../web/static/webrtc.js");
  const webrtc = globalThis.TuneLineWebRTC;
  const prevPeer = globalThis.Peer;
  const prevDocument = globalThis.document;

  const docListeners = new Map();
  const mockDoc = {
    visibilityState: "hidden",
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      if (docListeners.has(type)) docListeners.get(type).delete(fn);
    },
    dispatch(type) {
      for (const fn of Array.from(docListeners.get(type) || [])) fn();
    }
  };
  globalThis.document = mockDoc;

  let createdPeer = null;
  globalThis.Peer = class FakeHostPeer {
    constructor(id) {
      this.id = id;
      this.disconnected = false;
      this.destroyed = false;
      this.reconnectCalls = 0;
      this._ee = createEventEmitter();
      createdPeer = this;
      queueMicrotask(() => this._ee.emit("open", id));
    }
    on(ev, fn) { this._ee.on(ev, fn); }
    emit(ev, ...args) { this._ee.emit(ev, ...args); }
    reconnect() {
      this.reconnectCalls++;
    }
    destroy() {
      this.destroyed = true;
    }
  };

  try {
    const engine = new WebGameEngine();
    engine.setActiveDeck(makeSampleDeck());
    const audio = { state: { status: "IDLE" } };
    const statuses = [];
    const host = new webrtc.WebRtcHostServer(engine, audio, {
      useLocalSignaling: false,
      peerReconnectBaseMs: 25,
      onStatusChange: (s) => statuses.push(s)
    });

    const code = await host.start("HOST42");
    assert.equal(code, "HOST42");
    assert.equal(statuses.at(-1).status, "online");

    // Simulate mobile tab going to background and losing PeerJS signaling socket
    createdPeer.disconnected = true;
    createdPeer.emit("disconnected");
    assert.equal(statuses.at(-1).status, "reconnecting");

    // Returning to foreground should immediately attempt reconnect
    mockDoc.visibilityState = "visible";
    mockDoc.dispatch("visibilitychange");
    assert.ok(createdPeer.reconnectCalls >= 1, "Expected immediate reconnect on visibilitychange");

    // When PeerJS reconnects and emits open, host status must return to online
    createdPeer.disconnected = false;
    createdPeer.emit("open", createdPeer.id);
    assert.equal(statuses.at(-1).status, "online");

    // Incoming connection that is already open must receive initial state immediately
    const sent = [];
    const connEe = createEventEmitter();
    const alreadyOpenConn = {
      peer: "guest-1",
      open: true,
      on: (ev, fn) => connEe.on(ev, fn),
      send: (msg) => sent.push(msg),
      close: () => {}
    };
    createdPeer.emit("connection", alreadyOpenConn);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].type, "state");
    assert.equal(statuses.at(-1).connectedPeers, 1);

    // ICE failure must clean up the peer entry
    connEe.emit("iceStateChanged", "failed");
    assert.equal(statuses.at(-1).connectedPeers, 0);

    host.stop();
    assert.equal((docListeners.get("visibilitychange") || new Set()).size, 0);
  } finally {
    if (prevPeer === undefined) delete globalThis.Peer;
    else globalThis.Peer = prevPeer;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
  }
});

test("WebRtcPlayerTransport retries transient PeerJS join errors and aborts cleanly on disconnect", async () => {
  require("../web/static/webrtc.js");
  const webrtc = globalThis.TuneLineWebRTC;
  const prevPeer = globalThis.Peer;

  let peerAttempt = 0;
  const createdPeers = [];

  globalThis.Peer = class FakeGuestPeer {
    constructor() {
      this.attempt = ++peerAttempt;
      this.destroyed = false;
      this.disconnected = false;
      this._ee = createEventEmitter();
      createdPeers.push(this);

      queueMicrotask(() => {
        if (this.destroyed) return;
        if (this.attempt === 1) {
          // Simulate host tab momentarily unavailable while switching back from messenger
          this._ee.emit("error", { type: "peer-unavailable" });
        } else {
          this._ee.emit("open", "guest-peer-" + this.attempt);
        }
      });
    }
    on(ev, fn) { this._ee.on(ev, fn); }
    connect() {
      const connEe = createEventEmitter();
      const conn = {
        open: false,
        sent: [],
        on: (ev, fn) => connEe.on(ev, fn),
        send: (msg) => conn.sent.push(msg),
        close: () => { conn.open = false; }
      };
      queueMicrotask(() => {
        if (this.destroyed) return;
        if (this.attempt === 2) {
          // Simulate transient data-channel failure on 2nd attempt
          connEe.emit("error", new Error("ICE failed"));
        } else {
          conn.open = true;
          connEe.emit("open");
        }
      });
      return conn;
    }
    destroy() { this.destroyed = true; }
  };

  try {
    const statusUpdates = [];
    const transport = new webrtc.WebRtcPlayerTransport("MXUMZ9", {
      useLocalSignaling: false,
      joinMaxAttempts: 3,
      joinAttemptTimeoutMs: 500,
      joinRetryDelayMs: 10,
      onStatusChange: (status, msg) => statusUpdates.push({ status, msg })
    });

    await transport.connect();
    assert.equal(peerAttempt, 3);
    assert.equal(createdPeers[0].destroyed, true);
    assert.equal(createdPeers[1].destroyed, true);
    assert.equal(transport.conn.open, true);
    assert.equal(transport.reconnectTimer, null);
    assert.equal(statusUpdates.at(-1).status, "online");
    transport.disconnect();

    // Verify disconnect() aborts an in-flight retry sleep cleanly
    peerAttempt = 0;
    globalThis.Peer = class AlwaysUnavailablePeer {
      constructor() {
        this.destroyed = false;
        this._ee = createEventEmitter();
        queueMicrotask(() => {
          if (!this.destroyed) this._ee.emit("error", { type: "peer-unavailable" });
        });
      }
      on(ev, fn) { this._ee.on(ev, fn); }
      destroy() { this.destroyed = true; }
    };

    const abortedTransport = new webrtc.WebRtcPlayerTransport("ABORT1", {
      useLocalSignaling: false,
      joinMaxAttempts: 3,
      joinAttemptTimeoutMs: 500,
      joinRetryDelayMs: 5000
    });
    const connectPromise = abortedTransport.connect();
    await new Promise((r) => setTimeout(r, 20));
    abortedTransport.disconnect();
    await assert.rejects(connectPromise, /abgebrochen/i);
  } finally {
    if (prevPeer === undefined) delete globalThis.Peer;
    else globalThis.Peer = prevPeer;
  }
});

test("ModeSelectionScreen exposes scoped SVGs, metadata, and persists preferred game mode", () => {
  require("../web/static/mode-selection.js");
  const modeSel = globalThis.TuneLineModeSelection;
  assert.ok(modeSel, "TuneLineModeSelection should be exported on globalThis");
  assert.equal(globalThis.ModeSelectionScreen, modeSel);

  // Mock localStorage to verify preferred mode persistence
  const store = new Map();
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); }
  };

  try {
    assert.equal(modeSel.getSavedMode(), "CLASSIC");
    modeSel.savePreferredMode("BATTLE");
    assert.equal(modeSel.getSavedMode(), "BATTLE");
    modeSel.savePreferredMode("classic");
    assert.equal(modeSel.getSavedMode(), "CLASSIC");

    // Verify both SVGs are scoped to unique IDs and preserve prefers-reduced-motion
    const classic = modeSel.getModeInfo("CLASSIC");
    const battle = modeSel.getModeInfo("BATTLE");
    assert.equal(classic.title, "Klassisch");
    assert.equal(classic.tag, "Reihum");
    assert.equal(classic.shortDesc, "Reihum · eigene Startkarte");
    assert.ok(classic.svg.includes('id="svg-mode-classic"'));
    assert.ok(classic.svg.includes("#svg-mode-classic .lane-1"));
    assert.ok(classic.svg.includes("prefers-reduced-motion: reduce"));

    assert.equal(battle.title, "Battle");
    assert.equal(battle.tag, "Gleichzeitig");
    assert.equal(battle.shortDesc, "Gleichzeitig · gleiche Songs");
    assert.ok(battle.svg.includes('id="svg-mode-battle"'));
    assert.ok(battle.svg.includes("#svg-mode-battle .vinyl-spin"));
    assert.ok(battle.svg.includes("prefers-reduced-motion: reduce"));
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
  }
});

test("Launcher QR scanner payload parser extracts invite URLs, LAN direct URLs, and raw room codes", () => {
  require("../web/static/host-ui.js");
  const app = globalThis.TuneLineStaticApp;
  assert.ok(app && typeof app.parseQrScanPayload === "function");

  assert.deepEqual(
    app.parseQrScanPayload("https://remggo.github.io/tuneline/?room=7cj349"),
    { code: "7CJ349", mode: null, directLanUrl: null }
  );

  assert.deepEqual(
    app.parseQrScanPayload("http://192.168.0.199:8080/?room=7CJ349&mode=direct"),
    {
      code: "7CJ349",
      mode: "direct",
      directLanUrl: "http://192.168.0.199:8080/?room=7CJ349&mode=direct"
    }
  );

  // Public domain with mode=direct should NOT treat it as a private LAN direct URL
  assert.deepEqual(
    app.parseQrScanPayload("https://remggo.github.io/tuneline/?room=ab12cd&mode=direct"),
    { code: "AB12CD", mode: "direct", directLanUrl: null }
  );

  assert.deepEqual(
    app.parseQrScanPayload("  k7m4p9  "),
    { code: "K7M4P9", mode: null, directLanUrl: null }
  );

  assert.equal(app.parseQrScanPayload(""), null);
  assert.equal(app.parseQrScanPayload("https://example.com"), null);
  assert.equal(app.parseQrScanPayload("AB"), null);
});

test("Spielregeln quick presets match Schnell, Standard, Party and clear on custom values", () => {
  require("../web/static/host-wizard.js");
  require("../web/static/host-ui.js");
  const app = globalThis.TuneLineStaticApp;
  const setup = globalThis.TuneLineSetup;
  assert.ok(setup, "TuneLineSetup should be exported on globalThis");
  assert.ok(Array.isArray(app.RULE_PRESETS) && app.RULE_PRESETS.length === 3);
  assert.equal(
    app.getMatchingRulePresetId({ targetCards: 7, turnDurationSec: 20, snippetDurationSec: 20 }),
    "quick"
  );
  assert.equal(
    app.getMatchingRulePresetId({ targetCards: 12, turnDurationSec: 30, snippetDurationSec: 30 }),
    "standard"
  );
  assert.equal(
    app.getMatchingRulePresetId({ targetCards: 15, turnDurationSec: 45, snippetDurationSec: 30 }),
    "party"
  );
  assert.equal(
    app.getMatchingRulePresetId({ targetCards: 10, turnDurationSec: 30, snippetDurationSec: 30 }),
    null
  );
});

test("TuneLineSetup persists wizard config (mode, playlistId, rules) and exposes exact spinner SVG", () => {
  require("../web/static/mode-selection.js");
  require("../web/static/host-wizard.js");
  const setup = globalThis.TuneLineSetup;
  assert.ok(setup);

  // Verify exact room spinner SVG ID & reduced motion rule
  assert.ok(setup.SVG_ROOM_SPINNER.includes('id="svg-room-spinner"'));
  assert.ok(setup.SVG_ROOM_SPINNER.includes("prefers-reduced-motion: reduce"));
  assert.ok(setup.SVG_PLAYLIST_48.includes('viewBox="0 0 48 48"'));
  assert.ok(setup.SVG_RULES_48.includes('viewBox="0 0 48 48"'));

  const store = new Map();
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); }
  };

  try {
    assert.equal(setup.hasSavedWizardConfig(), false);
    const initial = setup.loadSavedWizardConfig();
    assert.equal(initial.mode, "CLASSIC");
    assert.equal(initial.rules.targetCards, 12);
    assert.equal(initial.rules.turnDurationSec, 30);

    const saved = setup.saveWizardConfig({
      mode: "BATTLE",
      playlistId: "deck_80s",
      rules: {
        targetCards: 15,
        turnDurationSec: 45,
        snippetDurationSec: 25,
        selectedDecades: [1980, 1990],
        allowActivePlayerBonusCheck: false,
        autoPlayOnTurnStart: true
      }
    });
    assert.equal(saved.hasCompleted, true);
    assert.equal(setup.hasSavedWizardConfig(), true);

    const loaded = setup.loadSavedWizardConfig();
    assert.equal(loaded.mode, "BATTLE");
    assert.equal(loaded.playlistId, "deck_80s");
    assert.equal(loaded.rules.targetCards, 15);
    assert.equal(loaded.rules.turnDurationSec, 45);
    assert.equal(loaded.rules.snippetDurationSec, 25);
    assert.deepEqual(loaded.rules.selectedDecades, [1980, 1990]);
    assert.equal(loaded.rules.allowActivePlayerBonusCheck, false);
    assert.equal(loaded.rules.autoPlayOnTurnStart, true);
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
  }
});

test("Hamburger menu switches cleanly between lobby and game contexts without redundant setup tabs", () => {
  require("../web/static/host-ui.js");
  const app = globalThis.TuneLineStaticApp;
  assert.equal(typeof app.getRoomMenuContext, "function");

  assert.equal(app.getRoomMenuContext(null), "lobby");
  assert.equal(app.getRoomMenuContext({ phase: "LOBBY" }), "lobby");
  assert.equal(app.getRoomMenuContext({ phase: "TURN_ACTIVE" }), "game");
  assert.equal(app.getRoomMenuContext({ phase: "TURN_REVEALED" }), "game");
  assert.equal(app.getRoomMenuContext({ phase: "GAME_OVER" }), "game");

  const hostUiSource = fs.readFileSync(path.resolve("web/static/host-ui.js"), "utf8");
  assert.equal(hostUiSource.includes("function renderPlaylistsTab"), false);
  assert.equal(hostUiSource.includes("function renderSettingsTab"), false);
  assert.equal(hostUiSource.includes("Vollbild umschalten"), false);
  assert.equal(hostUiSource.includes("Bildschirm wach halten"), true);
});

test("In-Game UI uses unified TuneLine SVG sprite icons, clean cards, bonus pills, and glitch-free drop zones", () => {
  const html = fs.readFileSync(path.resolve("web/index.html"), "utf8");
  const appJs = fs.readFileSync(path.resolve("web/app.js"), "utf8");
  const css = fs.readFileSync(path.resolve("web/styles.css"), "utf8");

  // All required unified TuneLine SVG symbols must be defined in the sprite
  const requiredSymbols = [
    "icon-play",
    "icon-pause",
    "icon-replay",
    "icon-skip",
    "icon-trophy",
    "icon-star",
    "icon-music",
    "icon-bolt",
    "icon-drag",
    "icon-check",
    "icon-cross"
  ];
  for (const symbolId of requiredSymbols) {
    assert.ok(html.includes(`id="${symbolId}"`), `Missing SVG symbol #${symbolId} in web/index.html`);
  }

  // No system UI emojis left in index.html markup outside comments
  const htmlNoComments = html.replace(/<!--[\s\S]*?-->/g, "");
  for (const emoji of ["🏆", "🎵", "⭐", "⚡", "👆", "✋", "♪", "⏳", "🔊", "🔇", "⚔️", "🎲", "🔒", "✨", "⏱"]) {
    assert.equal(htmlNoComments.includes(emoji), false, `Unexpected system emoji ${emoji} in web/index.html`);
  }

  // Correct German grammar in Reveal next-up line and zero leading "♪ " before artist names
  assert.equal(appJs.includes("Du bist als Nächstes dran!"), true);
  assert.equal(appJs.includes("als Nächsten"), false);
  assert.equal(appJs.includes("♪ "), false);

  // Bonus toggle pills wrap accessible native checkboxes and drop-zone fade-in uses 80ms delay
  assert.equal(html.includes('id="chkBonusTitleInput"'), true);
  assert.equal(html.includes('id="chkBonusArtistInput"'), true);
  assert.equal(html.includes('class="bonus-toggle-pill"'), true);
  assert.equal(css.includes(".bonus-toggle-pill"), true);
  assert.equal(css.includes(".tl-sr-checkbox"), true);
  assert.equal(css.includes(".timeline-scroll::-webkit-scrollbar"), true);
  assert.equal(css.includes("80ms"), true);

  // Spectator live-hover mystery card must use the unified TuneLine mystery-card SVG (never legacy medallion)
  assert.equal(appJs.includes("spec-mini-card playing-card card-back-face mystery-card"), true);
  assert.equal(appJs.includes("spec-mini-medallion"), false);
  assert.equal(css.includes(".spec-mini-medallion"), false);
});

test("TuneLineTutorial provides 5 steps, interactive demo scoring, context-aware entry, and seen persistence", () => {
  require("../web/static/tutorial.js");
  const tut = globalThis.TuneLineTutorial;
  assert.ok(tut, "TuneLineTutorial should be exported on globalThis");

  assert.equal(tut.STEPS.length, 5);
  assert.deepEqual(
    tut.STEPS.map((s) => s.id),
    ["basics", "practice", "ui", "modes", "join"]
  );
  assert.equal(tut.UI_CALLOUTS.length, 4);

  // Mini-practice scoring: 1985 sits between 1975 (index 0) and 1999 (index 1) -> slot 1 is correct
  assert.equal(tut.evaluateDemoSlot(0).isCorrect, false);
  assert.equal(tut.evaluateDemoSlot(1).isCorrect, true);
  assert.equal(tut.evaluateDemoSlot(2).isCorrect, false);

  // Context-aware start step: active game opens directly on UI legend (step 2)
  assert.equal(tut.resolveStartStep("launcher"), 0);
  assert.equal(tut.resolveStartStep("lobby"), 0);
  assert.equal(tut.resolveStartStep("game"), 2);

  // localStorage seen flag
  const store = new Map();
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); }
  };
  try {
    assert.equal(tut.hasSeenTutorial(), false);
    tut.markTutorialSeen();
    assert.equal(tut.hasSeenTutorial(), true);
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
  }

  // Wiring checks across HTML, bootstrap, and host-ui
  const html = fs.readFileSync(path.resolve("web/index.html"), "utf8");
  const bootstrap = fs.readFileSync(path.resolve("web/static/bootstrap.js"), "utf8");
  const hostUi = fs.readFileSync(path.resolve("web/static/host-ui.js"), "utf8");
  assert.equal(html.includes("./static/tutorial.css"), true);
  assert.equal(bootstrap.includes("./static/tutorial.js"), true);
  assert.equal(hostUi.includes("tlLauncherHelpBtn"), true);
  assert.equal(hostUi.includes("tlMenuTutorialBtn"), true);
});

test("Screenshot generator script exposes deterministic targets and CLI argument parser", async () => {
  const shotMod = await import("../scripts/generate-screenshots.mjs");
  assert.deepEqual(shotMod.SCREENSHOT_TARGETS, [
    "launcher",
    "tutorial",
    "playlists",
    "host-menu",
    "gameplay",
    "reveal"
  ]);

  const parsed = shotMod.parseArgs([
    "--only", "launcher,gameplay",
    "--width", "1440",
    "--height", "900",
    "--scale", "2",
    "--out", "tmp-shots"
  ]);
  assert.equal(parsed.width, 1440);
  assert.equal(parsed.height, 900);
  assert.equal(parsed.scale, 2);
  assert.equal(parsed.help, false);
  assert.deepEqual(Array.from(parsed.only), ["launcher", "gameplay"]);
  assert.ok(parsed.outDir.endsWith("tmp-shots"));
});

test("Tutorial and room menu modals keep persistent shells without replaying entry animations", () => {
  const tutCss = fs.readFileSync(path.resolve("web/static/tutorial.css"), "utf8");
  const tutJs = fs.readFileSync(path.resolve("web/static/tutorial.js"), "utf8");
  const hostUi = fs.readFileSync(path.resolve("web/static/host-ui.js"), "utf8");

  // Entry animations are scoped strictly to .is-opening
  const overlayAnimMatches = tutCss.match(/animation\s*:\s*tlTutFadeIn\b/g) || [];
  const sheetAnimMatches = tutCss.match(/animation\s*:\s*tlTutPopIn\b/g) || [];
  assert.equal(overlayAnimMatches.length, 1);
  assert.equal(sheetAnimMatches.length, 1);
  assert.match(tutCss, /\.tl-tut-overlay\.is-opening\s*\{[^}]*animation:\s*tlTutFadeIn/);
  assert.match(tutCss, /\.tl-tut-overlay\.is-opening\s+\.tl-tut-sheet\s*\{[^}]*animation:\s*tlTutPopIn/);
  // Reduced-motion rule must match .is-opening specificity
  assert.match(tutCss, /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[^}]*\.tl-tut-overlay\.is-opening[^}]*animation:\s*none/s);

  // Tutorial JS uses persistent shell, fine-grained updates, and only initializes overlay.innerHTML once in ensureShell
  assert.equal(tutJs.includes('id: "tutorial-body"'), true);
  assert.equal(tutJs.includes("function ensureShell()"), true);
  assert.equal(tutJs.includes("function updateStep1BonusUi()"), true);
  assert.equal(tutJs.includes("function updateStep2CalloutUi()"), true);
  assert.equal(tutJs.includes("function updateStepView("), true);
  const overlayWipes = tutJs.match(/overlay\.innerHTML\s*=/g) || [];
  assert.equal(overlayWipes.length, 1);
  const updateStepViewSlice = tutJs.slice(tutJs.indexOf("function updateStepView("));
  assert.equal(/overlay\.innerHTML\s*=/.test(updateStepViewSlice), false);
  assert.equal(updateStepViewSlice.includes("refs.body.innerHTML = \"\""), true);

  // Room menu builds persistent .tl-drawer-sheet once and preserves scrollTop on same-tab updates
  const renderMenuIdx = hostUi.indexOf("function renderRoomMenu(");
  assert.ok(renderMenuIdx !== -1, "renderRoomMenu should exist in host-ui.js");
  const renderMenuSlice = hostUi.slice(renderMenuIdx, renderMenuIdx + 4000);
  const backdropWipes = renderMenuSlice.match(/backdrop\.innerHTML\s*=\s*""/g) || [];
  assert.equal(backdropWipes.length, 1);
  assert.equal(renderMenuSlice.includes("if (!sheet || !titleEl || !rolePill || !tabsEl || !body)"), true);
  assert.equal(renderMenuSlice.includes("const prevScrollTop = isSameTab ? body.scrollTop : 0;"), true);
});
