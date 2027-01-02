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

test("TuneLinePressIcons exports all exact Press SVGs with brand tokens and zero system emojis", () => {
  const icons = require("../web/static/press-icons.js");
  assert.ok(icons, "TuneLinePressIcons should be exported");

  const requiredSvgs = [
    icons.SVG_SWITCH_MUSIC,
    icons.SVG_SWITCH_HEADLINES,
    icons.SVG_TOPICS_48,
    icons.SVG_TOPIC_WORLD,
    icons.SVG_TOPIC_POLITICS,
    icons.SVG_TOPIC_SCIENCE,
    icons.SVG_TOPIC_CULTURE,
    icons.SVG_TOPIC_SPORT,
    icons.SVG_BONUS_MONTH,
    icons.SVG_BONUS_CATEGORY,
    icons.SVG_BONUS_YEAR_ONLY,
    icons.SVG_WIKI_SOURCE,
    icons.SVG_EXT_LINK,
    icons.SVG_WIKI_REFRESH,
    icons.SVG_OFFLINE_CLOUD,
    icons.SVG_PRESS_HEADER
  ];

  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const svg of requiredSvgs) {
    assert.equal(typeof svg, "string");
    assert.ok(svg.includes("<svg"), "Expected inline <svg>");
    assert.equal(emojiRe.test(svg), false, `Unexpected emoji inside SVG: ${svg.slice(0, 60)}`);
  }

  assert.ok(icons.SVG_TOPICS_48.includes('viewBox="0 0 48 48"'));
  assert.ok(icons.renderWikiRefreshSvg(true, "svg-wiki-refresh").includes("is-loading"));
  assert.ok(icons.renderPressHeaderSvg("svg-press-header").includes("press-pulse"));
  assert.equal(icons.validateWikiUrl("https://de.wikipedia.org/wiki/Mauerfall"), "https://de.wikipedia.org/wiki/Mauerfall");
  assert.equal(icons.validateWikiUrl("http://evil.example.com/wiki/Test"), "");
  assert.equal(icons.validateWikiUrl("javascript:alert(1)"), "");
  assert.equal(icons.monthLabelFor(11), "November");
  assert.equal(icons.monthLabelFor(0), "");

  // Check CSS keyframes & reduced-motion guards exist
  const css = fs.readFileSync(path.resolve("web/styles.css"), "utf8");
  assert.ok(css.includes("@keyframes tlWikiSpin"));
  assert.ok(css.includes("@keyframes tlPressPulse"));
  assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*\.tl-wiki-refresh-svg\.is-loading/);
});

test("Bundled German Wikipedia headline deck passes validity, anti-spoiler, and URL checks", () => {
  require("../web/static/press-icons.js");
  const raw = JSON.parse(fs.readFileSync(path.resolve("web/decks/headlines_de.json"), "utf8"));
  assert.ok(Array.isArray(raw) && raw.length >= 350, `Expected at least 350 curated headlines, got ${raw.length}`);

  const monthNamesRe = /\b(Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\b/i;
  const seenIds = new Set();
  const categories = new Set();
  const decades = new Set();

  for (const item of raw) {
    assert.ok(item.id && !seenIds.has(item.id), `Duplicate or missing id: ${item.id}`);
    seenIds.add(item.id);
    assert.equal(typeof item.h, "string");
    assert.ok(item.h.length >= 20 && item.h.length <= 180, `Bad headline length (${item.h.length}) for ${item.id}`);
    assert.ok(Number.isInteger(item.y) && item.y >= 1950 && item.y <= 2025, `Bad year ${item.y} for ${item.id}`);
    assert.ok(Number.isInteger(item.m) && item.m >= 1 && item.m <= 12, `Bad month ${item.m} for ${item.id}`);
    assert.ok(["POLITICS", "SCIENCE", "CULTURE", "SPORT"].includes(item.c), `Bad category ${item.c} for ${item.id}`);
    assert.ok(typeof item.w === "string" && item.w.length > 0, `Missing wikiTitle for ${item.id}`);
    assert.ok(typeof item.u === "string" && item.u.startsWith("https://de.wikipedia.org/"), `Invalid wikiUrl for ${item.id}: ${item.u}`);

    // Anti-spoiler checks on the headline text itself
    assert.equal(item.h.includes(String(item.y)), false, `Year spoiler in headline ${item.id}: ${item.h}`);
    assert.equal(/\b(19\d{2}|20\d{2})\b/.test(item.h), false, `4-digit year in headline ${item.id}: ${item.h}`);
    assert.equal(monthNamesRe.test(item.h), false, `Month name spoiler in headline ${item.id}: ${item.h}`);

    categories.add(item.c);
    decades.add(Math.floor(item.y / 10) * 10);
  }

  assert.equal(categories.size, 4, "All 4 topic categories must be populated");
  assert.ok(decades.size >= 8, `Expected >= 8 decades covered, got ${decades.size}`);

  // Headline preview card visibility guards (no shimmer over text, clean wrapping, spectator banner)
  const html = fs.readFileSync(path.resolve("web/index.html"), "utf8");
  const appJs = fs.readFileSync(path.resolve("web/app.js"), "utf8");
  const css = fs.readFileSync(path.resolve("web/styles.css"), "utf8");
  assert.ok(html.includes('id="headlineSpectatorBanner"'));
  assert.ok(appJs.includes("headlineSpectatorBanner"));
  assert.ok(appJs.includes("is-headline-dock"));
  assert.ok(css.includes(".playing-card.mystery-card.is-headline-card::before"));
  assert.ok(css.includes(".playing-card.mystery-card.is-headline-card::after"));
  assert.match(css, /\.headline-mystery-body\s*\{[^}]*z-index:\s*3/s);
  assert.match(css, /\.headline-card-text\s*\{[^}]*overflow:\s*visible/s);
  assert.doesNotMatch(css, /\.headline-card-text\s*\{[^}]*-webkit-line-clamp/s);
});

test("TuneLineHeadlines sanitizes Wikipedia text, classifies topics, caches live events, and falls back offline", async () => {
  globalThis.TuneLinePressIcons = require("../web/static/press-icons.js");
  const hl = require("../web/static/headlines.js");
  assert.ok(hl, "TuneLineHeadlines should be exported");

  // Sanitizer strips HTML, years, month names, and leading date prefixes
  const cleaned = hl.sanitizeHeadline("<b>9. November 1989:</b> In Berlin fällt die Mauer und Menschen jubeln.", 1989);
  assert.ok(cleaned.length >= 22);
  assert.equal(/\b1989\b/.test(cleaned), false);
  assert.equal(/November/i.test(cleaned), false);
  assert.equal(/<b>/i.test(cleaned), false);

  // Rejects text that still leaks another 4-digit year
  assert.equal(hl.sanitizeHeadline("Ein Ereignis mit Bezug auf 1961 und die spätere Wiedervereinigung.", 1989), "");

  // Classifier routes keywords accurately
  assert.equal(hl.classifyHeadlineCategory("Die deutsche Nationalmannschaft gewinnt das WM-Finale.", []), "SPORT");
  assert.equal(hl.classifyHeadlineCategory("Eine Raumsonde landet sicher auf dem Mars.", []), "SCIENCE");
  assert.equal(hl.classifyHeadlineCategory("Der Spielfilm gewinnt die Goldene Palme in Cannes.", []), "CULTURE");
  assert.equal(hl.classifyHeadlineCategory("Das Parlament verabschiedet ein neues Grundgesetz.", []), "POLITICS");

  // Live fetch mock: parses payload, caches in localStorage, handles offline fallback
  const store = new Map();
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); }
  };

  try {
    let fetchCalls = 0;
    const mockFetch = async () => {
      fetchCalls++;
      return {
        ok: true,
        json: async () => ({
          events: [
            {
              year: 2004,
              text: "Die Raumsonde Cassini erreicht die Umlaufbahn des Saturn und liefert erste Daten.",
              pages: [
                {
                  normalizedtitle: "Cassini-Huygens",
                  content_urls: { desktop: { page: "https://de.wikipedia.org/wiki/Cassini-Huygens" } }
                }
              ]
            },
            {
              year: 1920,
              text: "Zu altes Ereignis für das Standard-Deck.",
              pages: []
            }
          ]
        })
      };
    };

    const res1 = await hl.fetchLiveWikipediaEvents({
      dates: [{ month: 7, day: 1 }],
      fetchFn: mockFetch,
      nowMs: 1_000_000
    });
    assert.equal(res1.ok, true);
    assert.equal(res1.offline, false);
    assert.equal(fetchCalls, 1);
    assert.equal(res1.addedItems.length, 1);
    assert.equal(res1.addedItems[0].year, 2004);
    assert.equal(res1.addedItems[0].month, 7);
    assert.equal(res1.addedItems[0].category, "SCIENCE");

    // Second call within 24h uses cache (zero extra network calls)
    const res2 = await hl.fetchLiveWikipediaEvents({
      dates: [{ month: 7, day: 1 }],
      fetchFn: mockFetch,
      nowMs: 1_000_000 + 60_000
    });
    assert.equal(res2.ok, true);
    assert.equal(fetchCalls, 1);
    assert.equal(res2.addedItems.length, 1);

    // Offline failure with uncached date returns clean offline fallback
    const resOffline = await hl.fetchLiveWikipediaEvents({
      dates: [{ month: 8, day: 15 }],
      fetchFn: async () => { throw new Error("Network down"); },
      nowMs: 1_000_000
    });
    assert.equal(resOffline.ok, false);
    assert.equal(resOffline.offline, true);
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
  }
});

test("WebGameEngine runs Headline mode with anti-spoiler state, disabled audio, immediate timer, and YEAR_ONLY bonus guard", () => {
  globalThis.TuneLinePressIcons = require("../web/static/press-icons.js");
  const hl = require("../web/static/headlines.js");
  const raw = JSON.parse(fs.readFileSync(path.resolve("web/decks/headlines_de.json"), "utf8"));
  const decks = hl.buildHeadlineDecks(raw);
  const worldDeck = decks.find((d) => d.id === "hl_world");
  assert.ok(worldDeck && worldDeck.songs.length >= 60);

  let audioCallbacks = 0;
  const engine = new WebGameEngine({
    onTurnSongChanged: (song, autoPlay) => {
      if (song !== null || autoPlay !== false) audioCallbacks++;
    }
  });
  engine.setContentType("HEADLINES");
  engine.setActiveDeck(worldDeck);
  engine.updateSettings({
    turnDurationSec: 30,
    headlineBonusMode: "YEAR_AND_BONUS",
    targetCards: 6
  });
  const p1 = engine.joinPlayer("Lena", "#FF4D6D", "🎧");
  const p2 = engine.joinPlayer("Max", "#0EA5E9", "🚀");

  try {
    const startRes = engine.startGame();
    assert.equal(startRes.ok, true);
    assert.equal(audioCallbacks, 0, "Audio callback must never fire with a song in HEADLINES mode");
    assert.equal(engine.state.timer.running, true, "Timer must start immediately without audio playback");

    const secret = engine.state.currentMysterySong;
    const activeState = engine.buildClientState(p1.id, {
      status: "PLAYING",
      previewUrl: "https://example.com/should-be-blocked.mp3",
      trackToken: 99,
      replaySeq: 5
    });

    // Strict anti-spoiler checks
    assert.equal(activeState.contentType, "HEADLINES");
    assert.equal(activeState.audio.previewUrl, null);
    assert.equal(activeState.audio.status, "IDLE");
    assert.ok(activeState.mysteryCard);
    assert.equal(activeState.mysteryCard.contentType, "HEADLINES");
    assert.equal(activeState.mysteryCard.headline, secret.headline);
    assert.equal(activeState.mysteryCard.categoryHintHidden, true);
    assert.equal(activeState.mysteryCard.year, undefined);
    assert.equal(activeState.mysteryCard.month, undefined);
    assert.equal(activeState.mysteryCard.category, undefined);
    assert.equal(activeState.mysteryCard.wikiUrl, undefined);

    const activeJson = JSON.stringify(activeState.mysteryCard);
    assert.equal(activeJson.includes(String(secret.year)), false);
    assert.equal(activeJson.includes(secret.wikiUrl), false);

    // Place card -> TURN_REVEALED exposes full metadata + wikiUrl + Month/Category bonus
    const activePlayerId = engine.getActivePlayer().id;
    const placeRes = engine.placeCard(activePlayerId, 0);
    assert.equal(placeRes.ok, true);
    const revealedState = engine.buildClientState(activePlayerId);
    assert.equal(revealedState.mysteryCard, null);
    assert.equal(revealedState.reveal.song.year, secret.year);
    assert.equal(revealedState.reveal.song.wikiUrl, secret.wikiUrl);

    const bonusRes = engine.setBonusConfirmation(activePlayerId, true, true);
    assert.equal(bonusRes.ok, true);
    const revealedAfterBonus = engine.buildClientState(activePlayerId).reveal;
    assert.equal(revealedAfterBonus.bonusPointsEarned, 1, "Headline Exaktes Jahr grants +1 (category bonus removed)");
    assert.equal(revealedAfterBonus.titleBonusAwarded, true);
    assert.equal(revealedAfterBonus.artistBonusAwarded, false, "Headline category bonus must always stay false");

    // YEAR_ONLY mode rejects manual bonus confirmations
    engine.updateSettings({ headlineBonusMode: "YEAR_ONLY" });
    const rejectedBonus = engine.setBonusConfirmation(activePlayerId, true, false);
    assert.equal(rejectedBonus.ok, false);

    // Battle mode works identically on HEADLINES content
    engine.nextTurn();
    assert.equal(engine.state.phase, "TURN_ACTIVE");
    engine.returnToLobby();
    engine.setGameMode("BATTLE");
    engine.setActiveDeck(worldDeck);
    assert.equal(engine.startGame().ok, true);
    assert.equal(engine.buildClientState(p1.id).contentType, "HEADLINES");
    assert.equal(engine.buildClientState(p2.id).audio.previewUrl, null);
    assert.equal(engine.state.timer.running, true);
  } finally {
    engine.returnToLobby();
    if (typeof engine._clearTurnTimer === "function") engine._clearTurnTimer();
  }
});

test("Animated Music and Press card backs export clean SVGs, unique IDs, CSS keyframes, and mode-aware slots", () => {
  const icons = require("../web/static/press-icons.js");
  const html = fs.readFileSync(path.resolve("web/index.html"), "utf8");
  const appJs = fs.readFileSync(path.resolve("web/app.js"), "utf8");
  const css = fs.readFileSync(path.resolve("web/styles.css"), "utf8");

  // Default exported canonical SVGs
  assert.equal(typeof icons.SVG_CARD_BACK_MUSIC_ANIM, "string");
  assert.equal(typeof icons.SVG_CARD_BACK_PRESS_ANIM, "string");
  assert.ok(icons.SVG_CARD_BACK_MUSIC_ANIM.includes('id="svg-card-back-music-anim"'));
  assert.ok(icons.SVG_CARD_BACK_MUSIC_ANIM.includes('viewBox="0 0 240 340"'));
  for (const cls of ["cm-grooves", "cm-play-tri", "cm-sonar", "cm-flow", "cm-shimmer-band"]) {
    assert.ok(icons.SVG_CARD_BACK_MUSIC_ANIM.includes(cls), `Missing ${cls} in Music card-back SVG`);
  }

  assert.ok(icons.SVG_CARD_BACK_PRESS_ANIM.includes('id="svg-card-back-press-anim"'));
  assert.ok(icons.SVG_CARD_BACK_PRESS_ANIM.includes('viewBox="0 0 240 340"'));
  for (const cls of ["cp-ticker", "cp-card-front", "cp-card-back", "cp-live-dot", "cp-scan-knob", "cp-shimmer-band"]) {
    assert.ok(icons.SVG_CARD_BACK_PRESS_ANIM.includes(cls), `Missing ${cls} in Press card-back SVG`);
  }

  // Unique suffixes produce distinct gradient/clipPath IDs; paused flag adds is-paused
  const m1 = icons.renderMusicCardBackSvg({ idAttr: "svg-m1", suffix: "deck", paused: false });
  const m2 = icons.renderMusicCardBackSvg({ idAttr: "svg-m2", suffix: "ghost", paused: true });
  assert.ok(m1.includes('id="tl-cm-bg-deck"'));
  assert.ok(m2.includes('id="tl-cm-bg-ghost"'));
  assert.ok(m1.includes('id="tl-cm-clip-deck"'));
  assert.ok(m2.includes('id="tl-cm-clip-ghost"'));
  assert.equal(m1.includes("is-paused"), false);
  assert.equal(m2.includes("is-paused"), true);

  const p1 = icons.renderPressCardBackSvg({ idAttr: "svg-p1", suffix: "reveal-p", paused: false });
  const p2 = icons.renderPressCardBackSvg({ idAttr: "svg-p2", suffix: "ghost-p", paused: true });
  assert.ok(p1.includes('id="tl-cp-bg-reveal-p"'));
  assert.ok(p2.includes('id="tl-cp-bg-ghost-p"'));
  assert.ok(p1.includes('id="tl-cp-clip-reveal-p"'));
  assert.ok(p2.includes('id="tl-cp-clip-ghost-p"'));
  assert.equal(p1.includes("is-paused"), false);
  assert.equal(p2.includes("is-paused"), true);

  // No duplicate inline <style> blocks inside rendered SVGs
  assert.equal(m1.includes("<style"), false);
  assert.equal(p1.includes("<style"), false);

  // Zero hardcoded legacy tl-mystery-svg markup in index.html or app.js
  assert.equal(html.includes("tl-mystery-svg"), false);
  assert.equal(appJs.includes("tl-mystery-svg"), false);

  // Required card-back mount slots wired in index.html and app.js
  for (const slotId of ["deckCardBackSlot", "revealCardBackSlot", "dragGhostBackSlot"]) {
    assert.ok(html.includes(`id="${slotId}"`), `Missing #${slotId} in web/index.html`);
    assert.ok(appJs.includes(slotId), `Missing ${slotId} wiring in web/app.js`);
  }

  // Required CSS keyframes & reduced-motion guards
  const requiredKeyframes = [
    "tlCmSpin",
    "tlCmBeat",
    "tlCmSonar",
    "tlCmWaveFlow",
    "tlCmDotGlow",
    "tlCmShimmer",
    "tlCpTicker",
    "tlCpFloat",
    "tlCpBackTilt",
    "tlCpLivePulse",
    "tlCpKnobSlide",
    "tlCpAccentGlow",
    "tlCpShimmer"
  ];
  for (const kf of requiredKeyframes) {
    assert.ok(css.includes(`@keyframes ${kf}`), `Missing @keyframes ${kf} in web/styles.css`);
  }
  assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*\.tl-card-back-music/);
  assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*\.tl-card-back-press/);
  assert.ok(css.includes(".is-dragging") && css.includes(".is-press-back"));
});

test("Content-type selector cards embed exact 180x124 animated SVGs and pause inactive cards", () => {
  const icons = require("../web/static/press-icons.js");
  const wizardJs = fs.readFileSync(path.resolve("web/static/host-wizard.js"), "utf8");
  const hostCss = fs.readFileSync(path.resolve("web/static/host-ui.css"), "utf8");

  assert.equal(typeof icons.SVG_CONTENT_MUSIC, "string");
  assert.equal(typeof icons.SVG_CONTENT_HEADLINES, "string");

  assert.ok(icons.SVG_CONTENT_MUSIC.includes('id="svg-content-music"'));
  assert.ok(icons.SVG_CONTENT_MUSIC.includes('viewBox="0 0 180 124"'));
  for (const cls of ["m-grooves", "m-orbit", "m-play", "m-sonar", "m-eq1", "m-note1", "m-card-front", "m-year-dot", "prefers-reduced-motion"]) {
    assert.ok(icons.SVG_CONTENT_MUSIC.includes(cls), `Missing ${cls} in SVG_CONTENT_MUSIC`);
  }

  assert.ok(icons.SVG_CONTENT_HEADLINES.includes('id="svg-content-headlines"'));
  assert.ok(icons.SVG_CONTENT_HEADLINES.includes('viewBox="0 0 180 124"'));
  for (const cls of ["tl-hl-globe-clip", "h-orbit", "h-meridian", "h-beacon-ring", "h-ticker", "h-live-dot", "h-type", "h-year-dot", "prefers-reduced-motion"]) {
    assert.ok(icons.SVG_CONTENT_HEADLINES.includes(cls), `Missing ${cls} in SVG_CONTENT_HEADLINES`);
  }

  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  assert.equal(emojiRe.test(icons.SVG_CONTENT_MUSIC), false);
  assert.equal(emojiRe.test(icons.SVG_CONTENT_HEADLINES), false);

  assert.ok(wizardJs.includes("function renderContentTypeCards("));
  assert.ok(wizardJs.includes("SVG_CONTENT_MUSIC"));
  assert.ok(wizardJs.includes("SVG_CONTENT_HEADLINES"));
  assert.ok(wizardJs.includes("content-card--music"));
  assert.ok(wizardJs.includes("content-card--headlines"));

  assert.match(hostCss, /\.content-card\s+svg\s+\*\s*\{\s*animation-play-state:\s*paused;/);
  assert.match(hostCss, /\.content-card\[aria-checked="true"\]\s+svg\s+\*/);
  assert.match(hostCss, /\.content-card:hover\s+svg\s+\*/);
  assert.match(hostCss, /\.content-card:focus-visible\s+svg\s+\*/);
  assert.match(hostCss, /prefers-reduced-motion:\s*reduce[\s\S]*\.content-card\s+svg\s+\*/);

  // Dedicated 4-step wizard: content -> mode -> playlist -> rules
  assert.ok(wizardJs.includes('const WIZARD_STEPS = ["content", "mode", "playlist", "rules"]'));
  assert.ok(wizardJs.includes('step: "content"'));
  assert.ok(wizardJs.includes("content-card-bullets"));
  assert.ok(wizardJs.includes("Schritt ${stepNum} von ${WIZARD_STEPS.length}"));
  assert.doesNotMatch(hostCss, /\.tl-wizard-segments\s*\{[^}]*repeat\(\s*3/);
  assert.match(hostCss, /\.tl-wizard-segments\s*\{[^}]*display:\s*flex;/);

  // Safe vertical scrolling (never justify-content: center on overflow-y: auto column containers)
  assert.match(hostCss, /\.tl-mode-body\s*\{[\s\S]*?justify-content:\s*flex-start;/);
  assert.doesNotMatch(hostCss, /\.tl-mode-body\s*\{[^}]*justify-content:\s*center;/);
  assert.doesNotMatch(hostCss, /\.tl-wizard-body\.is-mode-step[^{]*\{[^}]*justify-content:\s*center;/);
  assert.match(hostCss, /\.tl-content-cards-wrap\s*\{[^}]*margin:\s*auto\s+0;/);
  assert.match(hostCss, /\.tl-mode-cards-mount\s*\{[^}]*margin:\s*auto\s+0;/);

  const mainCss = fs.readFileSync(path.resolve("web/styles.css"), "utf8");
  assert.match(mainCss, /\.overlay\s*\{[^}]*align-items:\s*center;[^}]*padding:\s*8px\s+12px;/);
  assert.match(mainCss, /\.reveal-sheet\s*\{[^}]*max-height:\s*calc\(100dvh\s*-\s*16px\);[^}]*overflow:\s*hidden;/);
});

test("Headline mode fixes: landscape reveal fit, portrait layout, standalone Press front, readable drag & drop badges, exact shatter clone, and month-only card labels", () => {
  const indexHtml = fs.readFileSync(path.resolve("web/index.html"), "utf8");
  const appJs = fs.readFileSync(path.resolve("web/app.js"), "utf8");
  const mainCss = fs.readFileSync(path.resolve("web/styles.css"), "utf8");

  // 1. Landscape Reveal Modal vertical fit without top clipping (3-zone fixed-footer layout)
  assert.match(mainCss, /\.overlay\s*\{[^}]*align-items:\s*center;[^}]*padding:\s*8px\s+12px;/);
  assert.match(mainCss, /\.modal-sheet\s*\{[^}]*max-height:\s*calc\(100dvh\s*-\s*16px\);[^}]*overflow-y:\s*auto;/);
  assert.match(mainCss, /\.reveal-sheet\s*\{[^}]*max-height:\s*calc\(100dvh\s*-\s*16px\);[^}]*display:\s*flex;[^}]*flex-direction:\s*column;[^}]*overflow:\s*hidden;/);
  assert.match(mainCss, /\.reveal-body\s*\{[^}]*flex:\s*1\s+1\s+auto;[^}]*min-height:\s*0;[^}]*overflow-y:\s*auto;/);
  assert.match(mainCss, /\.reveal-footer\s*\{[^}]*flex-shrink:\s*0;/);
  assert.match(mainCss, /@media\s*\(max-height:\s*480px\)[\s\S]*\.reveal-sheet\s*\{[^}]*max-height:\s*calc\(100dvh\s*-\s*16px\);/);
  assert.match(mainCss, /@media\s*\(max-height:\s*460px\)[\s\S]*\.era-front-face\.is-headline-era-card\s+\.reveal-year/);

  // 2. Portrait layout (balanced full-height board) + narrow top-bar single icon + unified utility buttons
  assert.match(mainCss, /@media\s*\(orientation:\s*portrait\)[\s\S]*\.tabletop-stage\s*\{[^}]*gap:\s*8px;[^}]*justify-content:\s*flex-start;/);
  assert.match(mainCss, /@media\s*\(orientation:\s*portrait\)[\s\S]*\.personal-board\s+\.timeline-track\s*\{[^}]*flex:\s*1\s+1\s+0;[^}]*min-height:\s*0;/);
  assert.match(mainCss, /#headlineSourceWikiIcon\s*\{\s*display:\s*none\s*!important;\s*\}/);
  assert.match(mainCss, /\.topbar-utility-btn,\s*\.topbar-menu-btn\s*\{[^}]*background:\s*#F1F3F9(?:\s*!important)?;[^}]*color:\s*#201547(?:\s*!important)?;/);

  // 3. Standalone Headline Mystery Card Front (no dark Press back behind text, clean caption)
  assert.match(indexHtml, /<use href="#icon-drag"\s*\/>\s*<\/svg>\s*<span>Ziehen oder Lücke tippen<\/span>/);
  assert.match(mainCss, /\.deck-dock\.is-headline-dock\s+\.deck-shadow-card,\s*\.deck-dock\.is-headline-dock\s+\.drag-tip\s*\{\s*display:\s*none\s*!important;\s*\}/);
  assert.ok(appJs.includes('mysteryCardEl.classList.toggle("card-back-face", !isHeadline)'));

  // 4. Readable Headline while dragging + high-contrast top-pinned drop-zone badge
  assert.ok(indexHtml.includes('id="dragGhostHeadlineBody"'));
  assert.ok(indexHtml.includes('id="dragGhostHeadlineText"'));
  assert.ok(appJs.includes("function syncHeadlineDragReminder("));
  assert.match(mainCss, /\.headline-spectator-banner\.is-drag-reminder\s*\{/);
  assert.match(mainCss, /\.slot-btn\.drag-over\s+\.slot-inner,[\s\S]*?transition:\s*opacity\s+0\.16s\s+ease\s+80ms/);
  assert.match(mainCss, /\.slot-caption\s*\{[\s\S]*?background:\s*#201547;/);

  // 5. Exact DOM clone shatter animation + post-shatter discarded ghost fade-in
  assert.ok(appJs.includes("function cloneRevealCardForShatter("));
  assert.ok(appJs.includes("frontFaceEl.cloneNode(true)"));
  assert.ok(appJs.includes('const frontFace = $("revealEraCard")'));
  assert.ok(appJs.includes('ghostCard.classList.remove("hidden")'));
  assert.ok(appJs.includes("}, 800);"));

  // 6. Month-only uppercase labels (no duplicate year) + dynamic headline scaling
  assert.ok(appJs.includes("function cardHeadlineSizeClass("));
  assert.ok(appJs.includes("function applyCardHeadlineSizeClasses("));
  assert.doesNotMatch(appJs, /era-card-month">\$\{escapeHtml\(mLabel\)\}\s+\$\{card\.year\}/);
  assert.doesNotMatch(appJs, /monthLineEl\.textContent\s*=\s*mFull\s*\?\s*`\$\{mFull\}\s+\$\{song\.year\}`/);
  assert.match(mainCss, /\.era-card-title\.is-headline-title\.is-long-text\s*\{/);
  assert.match(mainCss, /\.era-card-title\.is-headline-title\.is-xl-text\s*\{/);
  assert.match(mainCss, /\.reveal-song-title\.is-xl-text/);
});

test("Nadelöhr-Bonus awards +1 automatically for <=2-year interior gaps only (Music & Headlines, Classic & Battle)", () => {
  const { WebGameEngine, isNeedleEyeSlot } = require("../web/static/engine.js");

  // Pure helper boundary checks
  const tl = [{ year: 1980 }, { year: 1982 }, { year: 1982 }, { year: 1985 }, { year: 1989 }];
  assert.equal(isNeedleEyeSlot(tl, 0), false, "Left outer edge must never trigger Nadelöhr");
  assert.equal(isNeedleEyeSlot(tl, tl.length), false, "Right outer edge must never trigger Nadelöhr");
  assert.equal(isNeedleEyeSlot(tl, 1), true, "diff === 2 (1980-1982) qualifies");
  assert.equal(isNeedleEyeSlot(tl, 2), true, "diff === 0 (1982-1982) qualifies");
  assert.equal(isNeedleEyeSlot(tl, 3), false, "diff === 3 (1982-1985) must NOT qualify");
  assert.equal(isNeedleEyeSlot(tl, 4), false, "diff === 4 (1985-1989) must NOT qualify");

  // Classic engine verification (Music)
  const engine = new WebGameEngine();
  try {
    const songs = [
      { id: "m1", title: "A", artist: "X", year: 1989 },
      { id: "m2", title: "B", artist: "Y", year: 1991 },
      { id: "m3", title: "C", artist: "Z", year: 1990 },
      { id: "m4", title: "D", artist: "W", year: 1995 },
      { id: "m5", title: "E", artist: "V", year: 1994 },
      { id: "m6", title: "F", artist: "U", year: 1988 }
    ];
    engine.setActiveDeck({ id: "needle", name: "Needle Deck", songs });
    engine.joinPlayer("Alice", "#FF4D6D", "🎧");
    assert.equal(engine.startGame().ok, true);

    // Force deterministic timeline [1989, 1991] and current song 1990
    const ap = engine.getActivePlayer();
    ap.timeline = [
      { id: "m1", title: "A", artist: "X", year: 1989 },
      { id: "m2", title: "B", artist: "Y", year: 1991 }
    ];
    engine.state.currentMysterySong = { id: "m3", title: "C", artist: "Z", year: 1990 };
    engine.state.phase = "TURN_ACTIVE";

    // Correct placement into interior 1989-1991 gap (slot 1) -> Nadelöhr +1
    const resOk = engine.placeCard(ap.id, 1);
    assert.equal(resOk.ok, true);
    const revOk = engine.buildClientState(ap.id).reveal;
    assert.equal(revOk.correctPlacement, true);
    assert.equal(revOk.needleBonusAwarded, true);
    assert.equal(revOk.autoBonusPoints, 1);
    assert.equal(revOk.bonusPointsEarned, 1);
    assert.equal(engine.state.players.find((p) => p.id === ap.id).bonusPoints, 1);

    // Wrong placement into same 2-year gap must NOT award Nadelöhr
    engine.nextTurn();
    const apRetry = engine.getActivePlayer();
    apRetry.timeline = [
      { id: "m1", title: "A", artist: "X", year: 1989 },
      { id: "m2", title: "B", artist: "Y", year: 1991 }
    ];
    engine.state.currentMysterySong = { id: "m4", title: "D", artist: "W", year: 1995 };
    engine.state.phase = "TURN_ACTIVE";
    const resWrong = engine.placeCard(apRetry.id, 1);
    assert.equal(resWrong.ok, true);
    const revWrong = engine.buildClientState(apRetry.id).reveal;
    assert.equal(revWrong.correctPlacement, false);
    assert.equal(revWrong.needleBonusAwarded, false);
    assert.equal(revWrong.bonusPointsEarned, 0);

    // Disabling enableBonusMechanics suppresses Nadelöhr
    engine.nextTurn();
    engine.updateSettings({ enableBonusMechanics: false });
    const apOff = engine.getActivePlayer();
    apOff.timeline = [
      { id: "m1", title: "A", artist: "X", year: 1989 },
      { id: "m2", title: "B", artist: "Y", year: 1991 }
    ];
    engine.state.currentMysterySong = { id: "m3", title: "C", artist: "Z", year: 1990 };
    engine.state.phase = "TURN_ACTIVE";
    engine.placeCard(apOff.id, 1);
    assert.equal(engine.buildClientState(apOff.id).reveal.needleBonusAwarded, false);
  } finally {
    engine.returnToLobby();
    if (typeof engine._clearTurnTimer === "function") engine._clearTurnTimer();
  }
});

test("Unified Extra currency: start at 0, Sicher! (+1 / −1) in Classic & Battle, Einspruch! Cases A/B/C, Zuschauer-Wette & Anti-Hedge", () => {
  const engineMod = require("../web/static/engine.js");
  const { WebGameEngine } = engineMod;
  assert.equal(engineMod.SURE_CHIPS_PER_GAME, undefined, "Separate SURE_CHIPS_PER_GAME currency must be removed");

  const engine = new WebGameEngine();
  try {
    const songs = Array.from({ length: 18 }, (_, i) => ({
      id: `s${i}`,
      title: `Song ${i}`,
      artist: `Artist ${i}`,
      year: 1975 + i * 2
    }));
    engine.setActiveDeck({ id: "unified", name: "Unified Extra Deck", songs });
    const p1 = engine.joinPlayer("Alice", "#FF4D6D", "🎧");
    const p2 = engine.joinPlayer("Bob", "#0EA5E9", "🚀");
    const p3 = engine.joinPlayer("Clara", "#10B981", "🎸");
    const getP = (id) => engine.state.players.find((p) => p.id === id);

    // 1. Start at 0 Extra; zero legacy sureChipsRemaining field
    assert.equal(p1.extraPoints, 0);
    assert.equal(p1.bonusPoints, 0);
    assert.equal(p1.sureChipsRemaining, undefined);
    assert.equal(engine.startGame().ok, true);
    const startSnap = engine.buildClientState(p1.id);
    for (const sp of startSnap.players) {
      assert.equal(sp.extraPoints, 0);
      assert.equal(sp.sureChipsRemaining, undefined);
    }

    // Active player at 0 Extra: Sicher! MUST be rejected host-side
    const ap1 = engine.getActivePlayer();
    const others1 = engine.state.players.filter((p) => p.id !== ap1.id);
    const rejectZeroSure = engine.handleRpc("/api/sure", { playerId: ap1.id, active: true });
    assert.equal(rejectZeroSure.ok, false, "Host MUST reject Sicher! when extraPoints === 0");

    // Round 1: Non-active players bet on active player's turn (spectator bet)
    assert.equal(engine.handleRpc("/api/bet", { playerId: others1[0].id, pick: "HIT" }).ok, true);
    assert.equal(engine.handleRpc("/api/bet", { playerId: others1[1].id, pick: "MISS" }).ok, true);

    // Active player places accurately in Round 1 when ALL opponents have 0 Extra -> TURN_OBJECTION MUST be skipped!
    ap1.timeline = [
      { id: "r1a", title: "A", artist: "X", year: 1990 },
      { id: "r1b", title: "B", artist: "Y", year: 1992 }
    ];
    engine.state.currentMysterySong = { id: "r1m", title: "M", artist: "Z", year: 1991 };
    engine.state.phase = "TURN_ACTIVE";
    const placeR1 = engine.placeCard(ap1.id, 1);
    assert.equal(placeR1.ok, true);
    assert.equal(engine.state.phase, "TURN_REVEALED", "Round 1 MUST skip TURN_OBJECTION when nobody has >= 1 Extra");

    // Verify Nadelöhr (+1) for active player, +1 Extra directly for winning spectator bet, 0 for losing bet
    assert.equal(getP(ap1.id).extraPoints, 1);
    assert.equal(getP(others1[0].id).extraPoints, 1, "Correct HIT spectator bet must award +1 Extra directly");
    assert.equal(getP(others1[1].id).extraPoints, 0, "Wrong MISS spectator bet must award 0 Extra");
    const revR1 = engine.buildClientState(others1[0].id).reveal;
    const betWin = revR1.spectatorBetOutcomes.find((b) => b.playerId === others1[0].id);
    assert.equal(betWin.won, true);
    assert.equal(betWin.extraDelta, 1);

    // 2. Sicher! with extraPoints = 1: hit -> +1 Extra; Einspruch! requires 2 Extra so TURN_OBJECTION MUST stay skipped at 1 Extra!
    engine.nextTurn();
    engine.state.activePlayerIndex = engine.state.players.findIndex((p) => p.id === others1[0].id);
    const apSureHit = engine.getActivePlayer();
    assert.equal(apSureHit.extraPoints, 1, "Previous spectator bet immediately unlocks Sicher!");
    getP(ap1.id).extraPoints = 2;
    getP(ap1.id).bonusPoints = 2;
    getP(others1[1].id).extraPoints = 1;
    getP(others1[1].id).bonusPoints = 1;
    apSureHit.timeline = [
      { id: "sh1", title: "A", artist: "X", year: 1988 },
      { id: "sh2", title: "B", artist: "Y", year: 1990 }
    ];
    engine.state.currentMysterySong = { id: "sh3", title: "C", artist: "Z", year: 1989 };
    engine.state.phase = "TURN_ACTIVE";
    assert.equal(engine.handleRpc("/api/sure", { playerId: apSureHit.id, active: true }).ok, true);
    assert.equal(engine.placeCard(apSureHit.id, 1).ok, true);

    // ap1 has 2 Extra -> TURN_OBJECTION opens! others1[1] only has 1 Extra -> CANNOT object!
    assert.equal(engine.state.phase, "TURN_OBJECTION");
    const objSnap = engine.buildClientState(ap1.id);
    assert.equal(objSnap.mysteryCard, null, "Music mode MUST keep mysteryCard null during TURN_OBJECTION");
    assert.equal(objSnap.reveal, null, "Reveal MUST stay null during TURN_OBJECTION");
    assert.equal(objSnap.objection.canObject, true);
    assert.equal(objSnap.objection.cost, 2);
    assert.equal(objSnap.objection.activeSlotIndex, 1);
    assert.equal(engine.buildClientState(others1[1].id).objection.canObject, false, "Player with 1 Extra cannot object (requires 2)");
    assert.equal(engine.handleRpc("/api/objection", { playerId: others1[1].id, slotIndex: 0 }).ok, false, "Host rejects Einspruch at 1 Extra");
    assert.equal(engine.handleRpc("/api/objection", { playerId: ap1.id, slotIndex: 1 }).ok, false, "Host rejects Einspruch at active player's original slot");

    // Case A: ap1 objects even though active player was RIGHT -> active keeps card (+1 Nadelöhr +1 Sicher!), ap1 gets BLOCKED (−2 Extra)!
    assert.equal(engine.handleRpc("/api/objection/claim", { playerId: ap1.id }).ok, true);
    assert.equal(engine.handleRpc("/api/objection", { playerId: ap1.id, slotIndex: 0 }).ok, true);
    assert.equal(engine.state.phase, "TURN_REVEALED");
    const revCaseA = engine.buildClientState(apSureHit.id).reveal;
    assert.equal(revCaseA.correctPlacement, true);
    assert.equal(revCaseA.sureBonusAwarded, true);
    assert.equal(revCaseA.surePenaltyApplied, false);
    assert.equal(revCaseA.needleBonusAwarded, true);
    assert.equal(revCaseA.stolenByPlayerId, null);
    assert.equal(revCaseA.objectionResults.length, 1);
    assert.equal(revCaseA.objectionResults[0].outcome, "BLOCKED");
    assert.equal(revCaseA.objectionResults[0].extraCost, 2);
    assert.equal(getP(apSureHit.id).extraPoints, 3, "Started 1 + Nadelöhr 1 + Sicher! 1 = 3");
    assert.equal(getP(ap1.id).extraPoints, 0, "Case A: challenger loses 2 Extra when active player was right");

    // Manual Title + Artist (+3) stacks cleanly on top
    engine.setBonusConfirmation(apSureHit.id, true, true);
    assert.equal(getP(apSureHit.id).extraPoints, 6);

    // 3. Sicher! miss + Case B: p2 & p3 BOTH secretly pick SAME correct slot on ACTIVE PLAYER's timeline!
    // p2 submits first (WON_STEAL), p3 submits second (TOO_SLOW) -> winner inserted chronologically in OWN timeline!
    engine.nextTurn();
    getP(p1.id).extraPoints = 1;
    getP(p1.id).bonusPoints = 1;
    getP(p2.id).extraPoints = 3;
    getP(p2.id).bonusPoints = 3;
    getP(p3.id).extraPoints = 2;
    getP(p3.id).bonusPoints = 2;
    engine.state.activePlayerIndex = engine.state.players.findIndex((p) => p.id === p1.id);
    getP(p1.id).timeline = [
      { id: "m1a", title: "T", artist: "A", year: 1990 },
      { id: "m1b", title: "T", artist: "A", year: 2010 }
    ];
    getP(p2.id).timeline = [
      { id: "m2a", title: "T", artist: "A", year: 1980 },
      { id: "m2b", title: "T", artist: "A", year: 2020 }
    ];
    getP(p3.id).timeline = [{ id: "m3a", title: "T", artist: "A", year: 1985 }];
    engine.state.currentMysterySong = { id: "stealCard", title: "Steal", artist: "Band", year: 2005 };
    engine.state.phase = "TURN_ACTIVE";

    // p2 places a HIT bet (will be voided by Anti-Hedge when p2 objects!)
    assert.equal(engine.handleRpc("/api/bet", { playerId: p2.id, pick: "HIT" }).ok, true);
    // p1 activates Sicher! and places WRONGLY at slot 0 (2005 before 1990)
    assert.equal(engine.handleRpc("/api/sure", { playerId: p1.id, active: true }).ok, true);
    assert.equal(engine.placeCard(p1.id, 0).ok, true);
    assert.equal(engine.state.phase, "TURN_OBJECTION");

    // p2 claims and picks slot 1 (1990–2010 on p1's timeline)
    assert.equal(engine.handleRpc("START_OBJECTION_DRAG", { playerId: p2.id }).ok, true);
    const p3ViewDuringObj = engine.buildClientState(p3.id);
    assert.equal(p3ViewDuringObj.objection.myObjection, null, "p3 must not see p2's secret choice");
    assert.equal(engine.handleRpc("PLACE_OBJECTION_SLOT", { playerId: p2.id, slotIndex: 1 }).ok, true);
    const p3ViewAfterP2 = engine.buildClientState(p3.id);
    assert.equal(p3ViewAfterP2.objection.myObjection, null, "p3 still sees zero position data about p2");
    assert.equal(p3ViewAfterP2.objection.objectionCount, 1);

    // p3 ALSO secretly picks slot 1 (same slot allowed!) — slower than p2 -> TOO_SLOW
    assert.equal(engine.handleRpc("/api/objection/claim", { playerId: p3.id }).ok, true);
    assert.equal(engine.handleRpc("/api/objection", { playerId: p3.id, slotIndex: 1 }).ok, true);

    assert.equal(engine.state.phase, "TURN_REVEALED");
    const revCaseB = engine.buildClientState(p2.id).reveal;
    assert.equal(revCaseB.correctPlacement, false);
    assert.equal(revCaseB.surePenaltyApplied, true);
    assert.equal(revCaseB.stolenByPlayerId, p2.id);
    assert.equal(revCaseB.stolenByPlayerName, "Bob");
    assert.equal(revCaseB.objectionResults.length, 2);
    assert.equal(revCaseB.objectionResults[0].playerId, p2.id);
    assert.equal(revCaseB.objectionResults[0].outcome, "WON_STEAL");
    assert.equal(revCaseB.objectionResults[0].intervalLabel, "1990 – 2010");
    assert.equal(revCaseB.objectionResults[0].extraCost, 2);
    assert.equal(revCaseB.objectionResults[1].playerId, p3.id);
    assert.equal(revCaseB.objectionResults[1].outcome, "TOO_SLOW");
    assert.equal(revCaseB.objectionResults[1].isCorrect, true);
    assert.equal(revCaseB.objectionResults[1].extraCost, 2);
    assert.equal(getP(p1.id).extraPoints, 0, "p1 lost 1 Extra on Sicher! miss (1 -> 0)");
    assert.equal(getP(p2.id).extraPoints, 1, "p2 paid 2 Extra to steal card (3 -> 1); HIT bet voided by Anti-Hedge");
    assert.deepEqual(getP(p2.id).timeline.map((c) => c.year), [1980, 2005, 2020], "Winner receives card sorted chronologically in OWN timeline");
    assert.equal(getP(p3.id).extraPoints, 0, "p3 paid 2 Extra for TOO_SLOW Einspruch (2 -> 0)");
    const p2BetRes = revCaseB.spectatorBetOutcomes.find((b) => b.playerId === p2.id);
    assert.equal(p2BetRes.voidedByObjection, true, "Anti-Hedge MUST void HIT bet when player submits Einspruch!");
    assert.equal(p2BetRes.won, false);

    // 4. Case C: Active wrong AND challenger wrong -> card discarded, challenger gets WRONG (−2 Extra)
    engine.nextTurn();
    getP(p1.id).extraPoints = 0;
    getP(p1.id).bonusPoints = 0;
    getP(p2.id).extraPoints = 2;
    getP(p2.id).bonusPoints = 2;
    getP(p3.id).extraPoints = 0;
    getP(p3.id).bonusPoints = 0;
    engine.state.activePlayerIndex = engine.state.players.findIndex((p) => p.id === p1.id);
    getP(p1.id).timeline = [
      { id: "c1", title: "T", artist: "A", year: 1990 },
      { id: "c2", title: "T", artist: "A", year: 2000 }
    ];
    getP(p2.id).timeline = [{ id: "c3", title: "T", artist: "A", year: 1995 }];
    engine.state.currentMysterySong = { id: "discardCard", title: "Discard", artist: "Band", year: 2012 };
    engine.state.phase = "TURN_ACTIVE";
    engine.placeCard(p1.id, 0); // Wrong (2012 before 1990)
    assert.equal(engine.state.phase, "TURN_OBJECTION");
    assert.equal(engine.handleRpc("/api/objection/claim", { playerId: p2.id }).ok, true);
    assert.equal(engine.handleRpc("/api/objection", { playerId: p2.id, slotIndex: 1 }).ok, true); // Wrong (2012 between 1990 and 2000)
    assert.equal(engine.state.phase, "TURN_REVEALED");
    const revCaseC = engine.buildClientState(p2.id).reveal;
    assert.equal(revCaseC.stolenByPlayerId, null);
    assert.equal(revCaseC.objectionResults[0].outcome, "WRONG");
    assert.equal(revCaseC.objectionResults[0].extraCost, 2);
    assert.equal(getP(p2.id).timeline.some((c) => c.id === "discardCard"), false);
    assert.equal(getP(p2.id).extraPoints, 0, "Case C: failed challenger loses 2 Extra");

    // 5. Battle mode: unified Extra currency, secret during TURN_ACTIVE, +1 win / −1 miss
    engine.returnToLobby();
    engine.setGameMode("BATTLE");
    assert.equal(engine.startGame().ok, true);
    assert.equal(getP(p1.id).extraPoints, 0);
    assert.equal(engine.setSureActive(p1.id, true).ok, false, "Battle Sicher! rejected at 0 Extra");

    // Give p1 and p2 1 Extra each (e.g. earned in previous Battle round)
    getP(p1.id).extraPoints = 1;
    getP(p1.id).bonusPoints = 1;
    getP(p2.id).extraPoints = 1;
    getP(p2.id).bonusPoints = 1;
    for (const pl of engine.state.players) {
      pl.timeline = [
        { id: "b1", title: "B1", artist: "A", year: 1985 },
        { id: "b2", title: "B2", artist: "A", year: 1986 }
      ];
    }
    engine.state.currentMysterySong = { id: "b3", title: "B3", artist: "A", year: 1986 };
    engine.state.phase = "TURN_ACTIVE";

    assert.equal(engine.setSureActive(p1.id, true).ok, true);
    const viewP1 = engine.buildClientState(p1.id);
    const viewP2 = engine.buildClientState(p2.id);
    assert.equal(viewP1.battle.mySureActive, true);
    assert.equal(viewP2.players.find((p) => p.id === p1.id).isSureActive, false, "Battle Sicher! MUST stay secret from opponents");

    assert.equal(engine.placeCard(p1.id, 1).ok, true); // Hit (Nadelöhr + Sicher! + Speed)
    assert.equal(engine.setSureActive(p1.id, false).ok, false, "Cannot toggle Sicher! while Battle card is locked");
    assert.equal(engine.setSureActive(p2.id, true).ok, true);
    assert.equal(engine.placeCard(p2.id, 0).ok, true); // Miss -> −1 Extra
    assert.equal(engine.placeCard(p3.id, 0).ok, true); // Miss without Sicher! -> stays 0

    const battleRev = engine.buildClientState(p2.id).battleReveal;
    const r1 = battleRev.outcomes.find((r) => r.playerId === p1.id);
    const r2 = battleRev.outcomes.find((r) => r.playerId === p2.id);
    const r3 = battleRev.outcomes.find((r) => r.playerId === p3.id);
    assert.equal(r1.sureBonusAwarded, true);
    assert.equal(r1.surePenaltyApplied, false);
    assert.equal(r2.sureBonusAwarded, false);
    assert.equal(r2.surePenaltyApplied, true);
    assert.equal(r2.sureExtraDelta, -1);
    assert.equal(getP(p2.id).extraPoints, 0, "Battle Sicher! miss deducts 1 Extra (1 -> 0)");
    assert.equal(getP(p3.id).extraPoints, 0, "Extra never drops below 0");
    assert.ok(getP(p1.id).extraPoints >= 3, "Battle Sicher! hit keeps stake and adds +1 Extra plus Nadelöhr/Speed");
  } finally {
    engine.returnToLobby();
    if (typeof engine._clearTurnTimer === "function") engine._clearTurnTimer();
  }
});

test("Compact Reveal Summary: sanitizeSummary, Wikipedia extract parsing, curated deck entries, anti-spoiler, and graceful hiding", () => {
  const headlines = require("../web/static/headlines.js");
  const { WebGameEngine } = require("../web/static/engine.js");

  // 1. sanitizeSummary cleans HTML, IPA, birth/death parentheticals, abbreviations, and caps at <=170 chars
  assert.equal(typeof headlines.sanitizeSummary, "function");
  const cleaned = headlines.sanitizeSummary(
    "<p>Die <b>Berliner Mauer</b> (auch <i>Antifaschistischer Schutzwall</i>) [bɛʁˈliːnɐ ˈmaʊ̯ɐ] fiel am 9. Nov. 1989 nach friedlichen Protesten in der DDR. Zweiter Satz wird ignoriert.</p>",
    "Fall der Berliner Mauer"
  );
  assert.ok(cleaned.length >= 20 && cleaned.length <= 170, `Unexpected summary length: ${cleaned.length}`);
  assert.equal(cleaned.includes("<"), false, "Must strip HTML tags");
  assert.equal(cleaned.includes("["), false, "Must strip IPA brackets");
  assert.equal(cleaned.includes("Zweiter Satz"), false, "Must keep only the first concise sentence");
  assert.ok(cleaned.includes("9. Nov. 1989"), "Must preserve German ordinal & abbreviation periods");

  // Duplicate suppression
  assert.equal(headlines.sanitizeSummary("Fall der Berliner Mauer.", "Fall der Berliner Mauer"), "");
  assert.equal(headlines.sanitizeSummary("Kurz.", "Titel"), "");

  // Long extract truncated cleanly at word boundary <= 170 chars with ellipsis
  const longText = "Dieses historische Ereignis veränderte die gesamte internationale Politik und Wirtschaft nachhaltig über Jahrzehnte hinweg und prägte zahlreiche nachfolgende Generationen von Menschen auf allen Kontinenten der Welt.";
  const truncated = headlines.sanitizeSummary(longText, "Anderer Titel");
  assert.ok(truncated.length <= 170 && truncated.endsWith("…"));

  // Preserves author initials and 3-digit German ordinals
  const withInitials = headlines.sanitizeSummary(
    "Peter Jacksons Verfilmung von J. R. R. Tolkiens Epos feierte in der 113. Minute einen Höhepunkt. Noch ein Satz.",
    "Der Herr der Ringe startet im Kino"
  );
  assert.equal(withInitials, "Peter Jacksons Verfilmung von J. R. R. Tolkiens Epos feierte in der 113. Minute einen Höhepunkt.");

  // 2. parseOnThisDayPayload reads pages[0].extract and falls back to secondary page extract or description
  const parsed = headlines.parseOnThisDayPayload({
    events: [
      {
        year: 1969,
        text: "Apollo 11 landet auf dem Mond",
        pages: [
          {
            title: "Apollo 11",
            description: "Raumfahrtmission",
            extract: "Apollo 11 war die erste bemannte Raumfahrtmission mit einer Mondlandung. Sie startete im Juli 1969.",
            content_urls: { desktop: { page: "https://de.wikipedia.org/wiki/Apollo_11" } }
          }
        ]
      },
      {
        year: 1989,
        text: "Öffnung der innerdeutschen Grenze in Berlin",
        pages: [
          {
            title: "Mauerfall",
            description: "Historisches Ereignis in Deutschland",
            extract: "",
            content_urls: { desktop: { page: "https://de.wikipedia.org/wiki/Mauerfall" } }
          },
          {
            title: "Berliner Mauer",
            extract: "Die Berliner Mauer teilte die Stadt 28 Jahre lang zwischen Ost und West.",
            content_urls: { desktop: { page: "https://de.wikipedia.org/wiki/Berliner_Mauer" } }
          }
        ]
      },
      {
        year: 1991,
        text: "Start des ersten Webservers am Forschungszentrum CERN",
        pages: [
          {
            title: "World Wide Web",
            description: "Weltweites Hypertext-Informationssystem über das Internet",
            extract: "",
            content_urls: { desktop: { page: "https://de.wikipedia.org/wiki/World_Wide_Web" } }
          }
        ]
      }
    ]
  }, 7);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].summary, "Apollo 11 war die erste bemannte Raumfahrtmission mit einer Mondlandung.");
  assert.equal(parsed[1].summary, "Die Berliner Mauer teilte die Stadt 28 Jahre lang zwischen Ost und West.");
  assert.equal(parsed[2].summary, "World Wide Web: Weltweites Hypertext-Informationssystem über das Internet.");

  // 3. Every single bundled headline MUST have a valid, concise, non-truncated summary
  const deckRaw = JSON.parse(fs.readFileSync(path.resolve("web/decks/headlines_de.json"), "utf8"));
  assert.ok(Array.isArray(deckRaw) && deckRaw.length >= 350);
  for (const item of deckRaw) {
    assert.ok(typeof item.s === "string" && item.s.trim().length >= 30, `Missing/short raw summary on ${item.id}`);
    const norm = headlines.normalizeHeadlineItem(item);
    assert.ok(norm, `Failed to normalize bundled headline ${item.id}`);
    assert.ok(
      typeof norm.summary === "string" && norm.summary.length >= 30 && norm.summary.length <= 170 && !norm.summary.endsWith("…"),
      `Unexpected normalized summary on ${item.id}: "${norm.summary}"`
    );
  }

  // 4. Anti-spoiler: summary MUST NOT appear in TURN_ACTIVE, MUST appear in TURN_REVEALED
  const engine = new WebGameEngine();
  try {
    const songs = [
      headlines.normalizeHeadlineItem({ id: "h1", y: 1969, m: 7, h: "Erste bemannte Mondlandung", c: "SCIENCE", s: "Neil Armstrong betritt als erster Mensch den Mond.", u: "https://de.wikipedia.org/wiki/Apollo_11" }),
      headlines.normalizeHeadlineItem({ id: "h2", y: 1989, m: 11, h: "Mauerfall in Berlin", c: "POLITICS", s: "Die Berliner Mauer öffnet sich nach 28 Jahren.", u: "https://de.wikipedia.org/wiki/Mauerfall" }),
      headlines.normalizeHeadlineItem({ id: "h3", y: 2007, m: 1, h: "Vorstellung des ersten iPhone", c: "SCIENCE", u: "https://de.wikipedia.org/wiki/IPhone" }),
      headlines.normalizeHeadlineItem({ id: "h4", y: 1990, m: 10, h: "Deutsche Wiedervereinigung", c: "POLITICS", u: "https://de.wikipedia.org/wiki/Deutsche_Wiedervereinigung" })
    ].filter(Boolean);
    engine.setContentType("HEADLINES");
    engine.setActiveDeck({ id: "summary_test", name: "Summary Test", contentType: "HEADLINES", songs });
    const p1 = engine.joinPlayer("Alice", "#FF4D6D", "🎧");
    assert.equal(engine.startGame().ok, true);

    engine.state.currentMysterySong = songs[0];
    const activeClient = engine.buildClientState(p1.id);
    assert.equal(activeClient.mysteryCard.summary, undefined, "Summary MUST NEVER leak in mysteryCard during TURN_ACTIVE");
    assert.equal(JSON.stringify(activeClient.mysteryCard).includes("Neil Armstrong"), false);

    engine.placeCard(p1.id, 0);
    const revClient = engine.buildClientState(p1.id);
    assert.equal(revClient.reveal.song.summary, "Neil Armstrong betritt als erster Mensch den Mond.");
  } finally {
    engine.returnToLobby();
    if (typeof engine._clearTurnTimer === "function") engine._clearTurnTimer();
  }
});

test("New SVGs, removed Headline category-bonus UI copy, and compact landscape CSS rules are wired cleanly", () => {
  const icons = require("../web/static/press-icons.js");
  const indexHtml = fs.readFileSync(path.resolve("web/index.html"), "utf8");
  const appJs = fs.readFileSync(path.resolve("web/app.js"), "utf8");
  const wizardJs = fs.readFileSync(path.resolve("web/static/host-wizard.js"), "utf8");
  const tutorialJs = fs.readFileSync(path.resolve("web/static/tutorial.js"), "utf8");
  const mainCss = fs.readFileSync(path.resolve("web/styles.css"), "utf8");

  // Required new TuneLine Press SVGs (incl. Einspruch! & Zuschauer-Wette)
  for (const key of ["SVG_NEEDLE", "SVG_SURE_CHIP", "SVG_SURE_CHIP_ANIM", "SVG_EXACT_YEAR", "SVG_SUMMARY", "SVG_OBJECTION", "SVG_BET", "SVG_EXT_LINK"]) {
    assert.equal(typeof icons[key], "string", `Missing ${key} export`);
    assert.ok(icons[key].includes("<svg"), `${key} must be valid inline SVG`);
  }
  assert.ok(icons.SVG_SURE_CHIP_ANIM.includes('id="svg-sure-chip-anim"'));
  assert.ok(icons.SVG_SURE_CHIP_ANIM.includes("prefers-reduced-motion"));

  // Category bonus & separate chip currency completely removed
  assert.equal(wizardJs.includes("Monat & Kategorie"), false, "Headline rules must not offer Monat & Kategorie");
  assert.equal(appJs.includes("Monat/Kat."), false, "Lobby rules chip must not mention Monat/Kat.");
  assert.equal(tutorialJs.includes("Monat/Kategorie"), false, "Tutorial must not mention Monat/Kategorie");
  assert.equal(appJs.includes("sureChipsRemaining"), false, "sureChipsRemaining must be fully removed from app.js");
  assert.equal(wizardJs.includes("Sicher!-Chips"), false, "Rules UI must not mention Sicher!-Chips");
  assert.equal(tutorialJs.includes("Sicher!-Chips"), false, "Tutorial must not mention Sicher!-Chips");
  assert.ok(wizardJs.includes("Exaktes Jahr (+1)"));
  assert.ok(wizardJs.includes("Nur Einordnen"));
  assert.ok(wizardJs.includes("Nadelöhr & Sicher! (Extra)"));
  assert.ok(wizardJs.includes("Einspruch! (Kartenklau, 2 Extra)"));

  // HTML + CSS + UI copy hooks for unified Extra Sicher!, Einspruch!, Zuschauer-Wette, Nadelöhr & Reveal badges
  for (const id of [
    "btnSureChip", "spectatorBetBar", "btnBetHit", "btnBetMiss",
    "objectionBar", "btnObjectionStart", "btnObjectionPass", "revealObjectionBanner",
    "revealContextBox", "revealSummaryRow", "revealAutoBonusBar",
    "icon-needle", "icon-sure-chip", "icon-objection", "icon-bet", "icon-exact-year", "icon-summary"
  ]) {
    assert.ok(indexHtml.includes(`id="${id}"`), `Missing #${id} in web/index.html`);
  }
  assert.ok(appJs.includes("Sicher! · ab 1 Extra"));
  assert.ok(appJs.includes("Sicher! (1 Extra)"));
  assert.ok(appJs.includes("Sicher! (+1 / −1)"));
  assert.ok(appJs.includes("Sicher! +1 Extra"));
  assert.ok(appJs.includes("Sicher! −1 Extra"));
  assert.ok(appJs.includes("Klaut Karte"));
  assert.ok(appJs.includes("Zu langsam"));
  assert.ok(appJs.includes("Abgeprallt"));
  assert.ok(appJs.includes("Daneben"));
  assert.ok(appJs.includes("Wette richtig +1 Extra"));
  assert.ok(indexHtml.includes("Einspruch! (−2 "));
  assert.ok(indexHtml.includes('id="spectatorBetPicked"'));
  assert.match(mainCss, /\.sure-chip-btn\.is-active\s*\{[^}]*background:\s*#F8245B;/);
  assert.match(mainCss, /\.sure-chip-btn:disabled\s*\{[^}]*opacity:\s*0\.55;/);
  assert.match(mainCss, /\.spectator-bet-bar\s*\{/);
  assert.match(mainCss, /\.objection-bar\s*\{/);
  assert.match(mainCss, /\.reveal-objection-banner\s*\{[^}]*background:\s*#F3E8FF;/);
  assert.match(mainCss, /\.slot-caption\.is-needle\s*\{/);
  assert.match(mainCss, /\.auto-bonus-pill\.is-needle\s*\{/);
  assert.match(mainCss, /\.auto-bonus-pill\.is-sure-ok\s*\{[^}]*color:\s*#065F46;/);
  assert.match(mainCss, /\.auto-bonus-pill\.is-sure-lost\s*\{/);
  assert.match(mainCss, /\.reveal-context-box\s*\{/);
  assert.match(mainCss, /\.reveal-context-text\s*\{[\s\S]*?-webkit-line-clamp:\s*2;/);
  assert.match(mainCss, /\.bonus-toggle-row\.is-single-pill\s*\{\s*grid-template-columns:\s*1fr;\s*\}/);
  assert.match(mainCss, /@media\s*\(max-height:\s*460px\)[\s\S]*?\.reveal-context-box\s*\{/);
});

test("Responsive Portrait & Landscape optimization: 3-zone fixed-footer Reveal, 1-row Battle locked bar, clean Top-Bar, balanced portrait board & sleek drag ghost", () => {
  const indexHtml = fs.readFileSync(path.resolve("web/index.html"), "utf8");
  const appJs = fs.readFileSync(path.resolve("web/app.js"), "utf8");
  const mainCss = fs.readFileSync(path.resolve("web/styles.css"), "utf8");

  // 1. Reveal modal: 3-zone structure, inline context footer (Mehr + Wikipedia), no redundant Battle next-up banner, single-line category, compact portrait horizontal card
  assert.ok(indexHtml.includes('class="reveal-body"'));
  assert.ok(indexHtml.includes('class="reveal-footer"'));
  assert.ok(indexHtml.includes('id="revealContextFooter"'));
  assert.ok(indexHtml.includes('id="revealContextMore"'));
  assert.ok(appJs.includes('catMeta.label.split(" ")[0]'));
  assert.match(appJs, /else if\s*\(nextUp\.nextGameMode\s*===\s*"BATTLE"\)\s*\{[\s\S]*?banner\.className\s*=\s*"next-up-status hidden";/);
  assert.match(mainCss, /\.reveal-category-badge\s*\{[^}]*white-space:\s*nowrap;/);
  assert.match(mainCss, /@media\s*\(max-width:\s*600px\)\s*and\s*\(orientation:\s*portrait\)[\s\S]*\.reveal-card-stage\s*\{[^}]*height:\s*128px;/);

  // 2. Battle locked-in 1-row bar + landscape viewport height protection
  for (const id of ["battleLockedBanner", "battleLockedIcon", "battleLockedHeadline", "battleLockedStatusChip", "battleLockedChipText"]) {
    assert.ok(indexHtml.includes(`id="${id}"`), `Missing #${id} in web/index.html`);
  }
  assert.ok(appJs.includes('document.body.classList.toggle("is-game-view", inActivePlay)'));
  assert.match(mainCss, /body\.is-game-view\s+\.app-shell\s*\{[^}]*height:\s*100dvh;[^}]*overflow:\s*hidden;/);
  assert.match(mainCss, /\.battle-locked-status-chip\s*\{[^}]*background:\s*#ECFDF5;[^}]*color:\s*#065F46;/);

  // 3. Top-Bar cleanup: single Headline icon, non-clipping Battle locked label, unified utility buttons
  assert.ok(appJs.includes('turn-label-wide') && appJs.includes('turn-label-compact') && appJs.includes('✓ Fix'));
  assert.match(mainCss, /\.header-turn-chip\.is-battle-locked\s*\{[^}]*background:\s*#ECFDF5;[^}]*color:\s*#065F46;/);
  assert.match(mainCss, /\.header-turn-chip\.is-battle-locked\s+\.avatar-chip-sm\s*\{\s*display:\s*none;\s*\}/);
  assert.match(mainCss, /\.topbar-utility-btn,\s*\.topbar-menu-btn\s*\{[^}]*border:\s*1px\s+solid\s+rgba\(32,\s*21,\s*71,\s*0\.1\)\s*!important;/);

  // 4. Portrait balanced board + fused action bar + removed placementModeBadge + sleek drag ghost & elevated drop badges
  assert.ok(indexHtml.includes('id="deckActionBar"'));
  assert.ok(indexHtml.includes('id="headlinePortraitHint"'));
  assert.equal(indexHtml.includes('id="placementModeBadge"'), false, "Redundant #placementModeBadge should be removed");
  assert.equal(indexHtml.includes("drag-ghost-headline-foot"), false, "Redundant drag ghost footer should be removed");
  assert.match(mainCss, /@media\s*\(orientation:\s*portrait\)[\s\S]*\.personal-board\s+\.era-card\s*\{[^}]*width:\s*var\(--card-w\);[^}]*height:\s*var\(--card-h\);/);
  assert.match(mainCss, /\.drag-ghost\s*\{[^}]*opacity:\s*0\.94;/);
  assert.match(mainCss, /\.slot-caption\s*\{[\s\S]*?z-index:\s*30;/);
});

test("PlacementContext & formatInterval accurately compute neighbor years, deltas, correct slot & timeout", () => {
  const { formatInterval, computePlacementContext } = require("../web/static/engine.js");

  assert.equal(formatInterval(1989, 1995), "1989 – 1995");
  assert.equal(formatInterval(1989, 1989), "1989 – 1989");
  assert.equal(formatInterval(null, 1978), "Vor 1978");
  assert.equal(formatInterval(2012, null), "Nach 2012");
  assert.equal(formatInterval(null, null, true), "Zeit abgelaufen");

  const tl = [{ year: 1982 }, { year: 1989 }, { year: 1995 }, { year: 2005 }];

  // Correct interior hit
  const hit = computePlacementContext(tl, 2, 1991);
  assert.equal(hit.isCorrect, true);
  assert.equal(hit.leftNeighborYear, 1989);
  assert.equal(hit.rightNeighborYear, 1995);
  assert.equal(hit.slotGapWidth, 6);
  assert.equal(hit.yearDelta, 0);
  assert.equal(hit.correctLeftYear, 1989);
  assert.equal(hit.correctRightYear, 1995);

  // Miss earlier (yearDelta < 0)
  const missEarly = computePlacementContext(tl, 2, 1987);
  assert.equal(missEarly.isCorrect, false);
  assert.equal(missEarly.leftNeighborYear, 1989);
  assert.equal(missEarly.rightNeighborYear, 1995);
  assert.equal(missEarly.yearDelta, -2);
  assert.equal(missEarly.correctLeftYear, 1982);
  assert.equal(missEarly.correctRightYear, 1989);

  // Miss later (yearDelta > 0)
  const missLate = computePlacementContext(tl, 2, 2009);
  assert.equal(missLate.isCorrect, false);
  assert.equal(missLate.yearDelta, 14);
  assert.equal(missLate.correctLeftYear, 2005);
  assert.equal(missLate.correctRightYear, null);

  // Timeout (chosenSlotIndex === null)
  const timeout = computePlacementContext(tl, null, 1985);
  assert.equal(timeout.chosenSlotIndex, null);
  assert.equal(timeout.isCorrect, false);
  assert.equal(timeout.yearDelta, null);
  assert.equal(timeout.correctLeftYear, 1982);
  assert.equal(timeout.correctRightYear, 1989);
});

test("Reaction Engine 13-level priority cascade, non-repeating rotation & shared multi-client delivery", () => {
  const { WebGameEngine, pickReactionType, REACTION_POOLS, REACTION_SVG_BY_TYPE } = require("../web/static/engine.js");

  // Pure priority cascade checks across all 13 types
  assert.equal(pickReactionType({ objectionStolen: true, sureFailed: true, absDelta: 1 }), "OBJECTION_STEAL");
  assert.equal(pickReactionType({ battleBlackout: true, sureFailed: true }), "BATTLE_BLACKOUT");
  assert.equal(pickReactionType({ sureFailed: true, timedOut: true, absDelta: 20 }), "SURE_FAIL");
  assert.equal(pickReactionType({ sureWon: true, objectionBlocked: true, needleHit: true, isCorrect: true }), "SURE_WIN");
  assert.equal(pickReactionType({ objectionBlocked: true, needleHit: true, isCorrect: true }), "OBJECTION_BLOCKED");
  assert.equal(pickReactionType({ timedOut: true }), "TIMEOUT");
  assert.equal(pickReactionType({ needleHit: true, doubtersProvenWrong: true, hotStreak: true, isCorrect: true }), "NEEDLE_HIT");
  assert.equal(pickReactionType({ doubtersProvenWrong: true, hotStreak: true, isCorrect: true }), "DOUBTERS_PROVEN_WRONG");
  assert.equal(pickReactionType({ hotStreak: true, isCorrect: true }), "HOT_STREAK");
  assert.equal(pickReactionType({ isCorrect: false, absDelta: 2 }), "NEAR_MISS");
  assert.equal(pickReactionType({ isCorrect: false, absDelta: 15 }), "WAY_OFF");
  assert.equal(pickReactionType({ isCorrect: true }), "STANDARD_HIT");
  assert.equal(pickReactionType({ isCorrect: false, absDelta: 7 }), "STANDARD_MISS");

  // Verify every type has SVG mapping & German phrases
  for (const type of Object.keys(REACTION_POOLS)) {
    assert.ok(REACTION_POOLS[type].length >= 3, `${type} must have >= 3 phrases`);
    assert.ok(REACTION_SVG_BY_TYPE[type], `${type} must map to a reaction SVG ID`);
  }

  // Host integration: Headline mode Classic + Einspruch + Spectator doubters + Streak + Battle Blackout & distinct timelines
  const deck = {
    id: "hl_react_test",
    name: "React Test",
    songs: [
      { id: "r1", contentType: "HEADLINES", headline: "Event 1", year: 1980, month: 3, category: "POLITICS" },
      { id: "r2", contentType: "HEADLINES", headline: "Event 2", year: 1990, month: 6, category: "SCIENCE" },
      { id: "r3", contentType: "HEADLINES", headline: "Event 3", year: 2000, month: 9, category: "CULTURE" },
      { id: "r4", contentType: "HEADLINES", headline: "Event 4", year: 2010, month: 1, category: "SPORT" },
      { id: "r5", contentType: "HEADLINES", headline: "Event 5", year: 1985, month: 5, category: "WORLD" },
      { id: "r6", contentType: "HEADLINES", headline: "Event 6", year: 1987, month: 7, category: "POLITICS" },
      { id: "r7", contentType: "HEADLINES", headline: "Event 7", year: 1992, month: 8, category: "SCIENCE" },
      { id: "r8", contentType: "HEADLINES", headline: "Event 8", year: 2015, month: 11, category: "SPORT" }
    ]
  };
  const engine = new WebGameEngine({
    initialSettings: { contentType: "HEADLINES", gameMode: "CLASSIC", turnDurationSec: 0, targetCards: 10 },
    objectionWindowMs: 5000
  });
  try {
    engine.setActiveDeck(deck);
    const p1 = engine.joinPlayer("Max", "#F8245B", "🎧");
    const p2 = engine.joinPlayer("Lena", "#1DC2E8", "🎸");
    const p3 = engine.joinPlayer("Ben", "#6E1B8E", "🎹");
    assert.equal(engine.startGame().ok, true);

    // Headline TURN_OBJECTION anti-spoiler + Einspruch steal -> OBJECTION_STEAL + challenger placementContext
    const active = engine.getActivePlayer();
    const others = engine.state.players.filter((p) => p.id !== active.id);
    active.timeline = [{ id: "t1", contentType: "HEADLINES", headline: "T1", year: 1989 }, { id: "t2", contentType: "HEADLINES", headline: "T2", year: 1995 }];
    others[0].timeline = [{ id: "o1", contentType: "HEADLINES", headline: "O1", year: 1982 }, { id: "o2", contentType: "HEADLINES", headline: "O2", year: 1989 }];
    others[0].extraPoints = 2;
    others[0].bonusPoints = 2;
    engine.state.currentMysterySong = { id: "m_steal", contentType: "HEADLINES", headline: "Mystery 1987", year: 1987, month: 4, category: "POLITICS" };
    engine.state.phase = "TURN_ACTIVE";

    // Active misses by putting 1987 between 1989 & 1995 (slot 1 -> yearDelta = -2)
    assert.equal(engine.placeCard(active.id, 1).ok, true);
    assert.equal(engine.state.phase, "TURN_OBJECTION");
    const hlObjSnap = engine.buildClientState(others[0].id);
    assert.equal(hlObjSnap.mysteryCard.year, undefined, "Headline year MUST remain hidden during TURN_OBJECTION");

    // Challenger steals at slot 0 (before 1989) on ACTIVE PLAYER's timeline (1989, 1995)
    assert.equal(engine.submitObjection(others[0].id, 0).ok, true);
    assert.equal(engine.state.phase, "TURN_REVEALED");
    const snapA = engine.buildClientState(active.id);
    const snapB = engine.buildClientState(others[0].id);
    assert.deepEqual(snapA.reveal.reaction, snapB.reveal.reaction, "All clients MUST receive identical host reaction");
    assert.equal(snapA.reveal.reaction.type, "OBJECTION_STEAL");
    assert.equal(snapA.reveal.reaction.svgId, "svg-react-steal");
    assert.equal(snapA.reveal.placementContext.leftNeighborYear, 1989);
    assert.equal(snapA.reveal.placementContext.rightNeighborYear, 1995);
    assert.equal(snapA.reveal.placementContext.yearDelta, -2);
    assert.equal(snapA.reveal.objectionResults[0].leftNeighborYear, null);
    assert.equal(snapA.reveal.objectionResults[0].rightNeighborYear, 1989);
    assert.equal(snapA.reveal.objectionResults[0].intervalLabel, "Vor 1989");
    assert.equal(snapA.reveal.objectionResults[0].outcome, "WON_STEAL");
    assert.equal(snapA.reveal.objectionResults[0].isCorrect, true);
    assert.equal(snapA.reveal.objectionResults[0].extraCost, 2);

    // Non-repeating comment index rotation on host
    const firstIdx = engine._buildReaction("STANDARD_HIT", {}).commentIndex;
    const secondIdx = engine._buildReaction("STANDARD_HIT", {}).commentIndex;
    assert.notEqual(firstIdx, secondIdx, "Consecutive same-type reactions must not repeat identical commentIndex");

    // DOUBTERS_PROVEN_WRONG (>= 2 spectators all bet MISS, active hits)
    engine.nextTurn();
    const act2 = engine.getActivePlayer();
    const spec2 = engine.state.players.filter((p) => p.id !== act2.id);
    spec2.forEach((p) => { p.extraPoints = 0; p.bonusPoints = 0; });
    act2.timeline = [{ id: "d1", contentType: "HEADLINES", headline: "D1", year: 1970 }, { id: "d2", contentType: "HEADLINES", headline: "D2", year: 2010 }];
    engine.state.currentMysterySong = { id: "m_doubt", contentType: "HEADLINES", headline: "Mystery 1990", year: 1990, month: 2, category: "WORLD" };
    assert.equal(engine.placeSpectatorBet(spec2[0].id, "MISS").ok, true);
    assert.equal(engine.placeSpectatorBet(spec2[1].id, "MISS").ok, true);
    assert.equal(engine.placeCard(act2.id, 1).ok, true);
    assert.equal(engine.buildClientState(act2.id).reveal.reaction.type, "DOUBTERS_PROVEN_WRONG");

    // BATTLE_BLACKOUT & per-player distinct placementContext in Battle mode
    engine.returnToLobby();
    engine.setGameMode("BATTLE");
    assert.equal(engine.startGame().ok, true);
    engine.state.players[0].timeline = [{ id: "b1", contentType: "HEADLINES", headline: "B1", year: 1980 }, { id: "b2", contentType: "HEADLINES", headline: "B2", year: 1990 }];
    engine.state.players[1].timeline = [{ id: "b3", contentType: "HEADLINES", headline: "B3", year: 1995 }, { id: "b4", contentType: "HEADLINES", headline: "B4", year: 2010 }];
    engine.state.players[2].timeline = [{ id: "b5", contentType: "HEADLINES", headline: "B5", year: 1975 }];
    engine.state.currentMysterySong = { id: "m_bo", contentType: "HEADLINES", headline: "Mystery 2005", year: 2005, month: 10, category: "SPORT" };
    engine.placeCard(engine.state.players[0].id, 0); // Vor 1980 -> +25
    engine.placeCard(engine.state.players[1].id, 0); // Vor 1995 -> +10
    engine.placeCard(engine.state.players[2].id, 0); // Vor 1975 -> +30
    const bSnap = engine.buildClientState(engine.state.players[0].id);
    assert.equal(bSnap.battleReveal.reaction.type, "BATTLE_BLACKOUT");
    assert.equal(bSnap.battleReveal.reaction.svgId, "svg-react-far");
    const out0 = bSnap.battleReveal.outcomes.find((o) => o.playerId === engine.state.players[0].id);
    const out1 = bSnap.battleReveal.outcomes.find((o) => o.playerId === engine.state.players[1].id);
    assert.equal(out0.placementContext.rightNeighborYear, 1980);
    assert.equal(out0.placementContext.yearDelta, 25);
    assert.equal(out1.placementContext.rightNeighborYear, 1995);
    assert.equal(out1.placementContext.yearDelta, 10);
  } finally {
    engine.returnToLobby();
  }
});

test("7 animated 56x56 Reaction SVGs, Reveal Web-Audio-Synth SFX module, and Reveal UI/CSS hooks are wired", () => {
  const icons = require("../web/static/press-icons.js");
  const sfx = require("../web/static/reveal-sfx.js");
  const indexHtml = fs.readFileSync(path.resolve("web/index.html"), "utf8");
  const appJs = fs.readFileSync(path.resolve("web/app.js"), "utf8");
  const hostUiJs = fs.readFileSync(path.resolve("web/static/host-ui.js"), "utf8");
  const bootstrapJs = fs.readFileSync(path.resolve("web/static/bootstrap.js"), "utf8");
  const mainCss = fs.readFileSync(path.resolve("web/styles.css"), "utf8");

  const expectedSvgIds = [
    "svg-react-needle",
    "svg-react-close",
    "svg-react-far",
    "svg-react-sure-win",
    "svg-react-sure-fail",
    "svg-react-steal",
    "svg-react-timeout"
  ];
  for (const id of expectedSvgIds) {
    const svg = icons.getReactionSvg(id);
    assert.ok(svg.includes(`id="${id}"`), `Missing scoped SVG ${id}`);
    assert.ok(svg.includes('viewBox="0 0 56 56"'), `${id} must use 56x56 viewBox`);
    assert.ok(svg.includes("prefers-reduced-motion"), `${id} must respect prefers-reduced-motion`);
  }

  // Synth SFX API & safe execution when AudioContext is absent
  assert.equal(typeof sfx.isEnabled, "function");
  assert.equal(typeof sfx.setEnabled, "function");
  assert.equal(typeof sfx.play, "function");
  assert.equal(sfx.isEnabled(), true);
  assert.equal(sfx.play("NEEDLE_HIT"), false);

  // Module registration & Settings toggle
  assert.ok(bootstrapJs.includes("./static/reveal-sfx.js"));
  assert.ok(hostUiJs.includes("Soundeffekte (Auflösung)"));

  // HTML, non-blocking CTA (REVEAL_DISMISS_GUARD_MS = 0), and CSS rules
  for (const id of ["revealReactionHeader", "revealReactionIcon", "revealOutcomeSub", "revealPlacementStrip"]) {
    assert.ok(indexHtml.includes(`id="${id}"`), `Missing #${id} in web/index.html`);
  }
  assert.match(appJs, /const\s+REVEAL_DISMISS_GUARD_MS\s*=\s*0;/);
  assert.ok(appJs.includes("renderPlacementStrip"));
  assert.ok(appJs.includes("renderReactionHeader"));
  assert.match(mainCss, /\.reveal-placement-strip\s*\{[^}]*min-height:\s*38px;[^}]*font-variant-numeric:\s*tabular-nums;/);
  assert.match(mainCss, /@media\s*\(max-height:\s*440px\)[\s\S]*?\.reveal-reaction-icon[\s\S]*?width:\s*44px;/);
});

test("Motion stability & visual artifact fixes: identical-geometry Reveal flip, behind-card FX, bounded shatter, calm zero-jump drag & neutral 36px topbar buttons", () => {
  const indexHtml = fs.readFileSync(path.resolve("web/index.html"), "utf8");
  const appJs = fs.readFileSync(path.resolve("web/app.js"), "utf8");
  const mainCss = fs.readFileSync(path.resolve("web/styles.css"), "utf8");

  // 1. Reveal card stage: overflow-visible column wrapper, fixed 240/340 aspect ratio, hidden flipped back face without shadow
  assert.ok(indexHtml.includes('class="reveal-card-column"'));
  assert.match(mainCss, /\.reveal-card-column\s*\{[^}]*overflow:\s*visible;[^}]*padding:\s*20px\s+18px;/);
  assert.match(mainCss, /\.reveal-card-stage\s*\{[^}]*width:\s*158px;[^}]*aspect-ratio:\s*240\s*\/\s*340;/);
  assert.match(mainCss, /\.flip-card-inner\.flipped\s+\.flip-face-back\s*\{[^}]*visibility:\s*hidden;[^}]*box-shadow:\s*none\s*!important;/);
  assert.match(mainCss, /@keyframes\s+cardSuccessPop[\s\S]*?100%\s*\{\s*transform:\s*rotateY\(180deg\)\s+scale\(1\)\s+translateY\(0\)\s+rotate\(0deg\);/);

  // 2. Stamp clearance, TuneLine #svg-reveal-sparks behind-card overlay (no old confetti DOM particles), and bounded shatter keyframes
  assert.equal(indexHtml.includes('id="cardFxLayer"'), false, "Old confetti #cardFxLayer must be removed");
  assert.equal(appJs.includes("fx-sparkle"), false, "Old .fx-sparkle confetti must be removed");
  assert.equal(appJs.includes("fx-twinkle"), false, "Old .fx-twinkle confetti must be removed");
  assert.equal(appJs.includes("fx-shard"), false, "Old .fx-shard DOM burst must be removed");
  assert.match(mainCss, /\.reveal-sparks\s*\{[^}]*z-index:\s*1;[^}]*pointer-events:\s*none;[^}]*left:\s*-16\.6667%;[^}]*top:\s*-11\.7647%;[^}]*width:\s*133\.3333%;[^}]*height:\s*123\.5294%;[^}]*overflow:\s*visible;/);
  assert.match(mainCss, /\.flip-card-scene\s*\{[^}]*z-index:\s*2;/);
  assert.match(mainCss, /\.card-outcome-stamp\s*\{[^}]*top:\s*-15px;[^}]*rotate\(-2deg\)/);
  assert.match(mainCss, /\.flip-face-front\s*\{[^}]*padding:\s*16px\s+11px\s+11px;/);
  assert.match(mainCss, /@keyframes\s+splitTopFall[\s\S]*?translate\(-14px,\s*-10px\)\s+rotate\(-7deg\)/);
  assert.match(mainCss, /@keyframes\s+splitBottomFall[\s\S]*?translate\(14px,\s*10px\)\s+rotate\(7deg\)/);

  const pressIcons = require("../web/static/press-icons.js");
  assert.equal(typeof pressIcons.renderRevealSparksSvg, "function");
  const normalSparks = pressIcons.renderRevealSparksSvg(false, "TURN_1");
  const epicSparks = pressIcons.renderRevealSparksSvg(true, "TURN_2");
  assert.ok(normalSparks.includes('id="svg-reveal-sparks"'));
  assert.ok(normalSparks.includes('viewBox="0 0 320 420"'));
  assert.ok(normalSparks.includes('data-spark-key="TURN_1"'));
  assert.ok(normalSparks.includes('class="reveal-sparks"'));
  assert.ok(epicSparks.includes('class="reveal-sparks is-epic"'));
  assert.ok(epicSparks.includes('data-spark-key="TURN_2"'));
  assert.ok(appJs.includes("isEpicRevealOutcome("));
  assert.ok(appJs.includes("NEEDLE_HIT") && appJs.includes("SURE_WIN") && appJs.includes("HOT_STREAK") && appJs.includes("OBJECTION_STEAL"));

  // 3. Calm idle mystery card (no cardFloat), zero-jump anchored deck placeholder, floating overlay drag reminder, timeline headroom & layered drag ghost
  assert.match(mainCss, /\.draggable-card\s*\{[^}]*animation:\s*none;/);
  assert.equal(/\.draggable-card\s*\{[^}]*cardFloat/.test(mainCss), false, "Idle mystery card must not bob vertically with cardFloat");
  assert.ok(indexHtml.includes('id="deckDragPlaceholder"'));
  assert.ok(appJs.includes('deckDockEl.classList.toggle("hidden", !isMyTurn)'));
  assert.equal(appJs.includes('toggle("hidden", !isMyTurn || dragActive)'), false, "Left deck column must not collapse during active drag");
  assert.match(mainCss, /\.headline-spectator-banner\.is-drag-reminder\s*\{[^}]*position:\s*absolute;[^}]*pointer-events:\s*none;/);
  assert.match(mainCss, /\.timeline-track\s*\{[^}]*padding:\s*20px\s+10px\s+12px;/);
  assert.match(mainCss, /\.drag-ghost\s*\{[^}]*z-index:\s*25;/);
  assert.match(mainCss, /\.drag-ghost\s+\.playing-card\.is-headline-ghost\s*\{[^}]*max-width:\s*190px;/);

  // 4. Right Top-Bar neutral 36px utility/menu buttons & safe-area horizontal padding
  assert.match(mainCss, /\.topbar\s*\{[^}]*padding-inline:\s*max\(12px,\s*env\(safe-area-inset-left\)\)\s+max\(12px,\s*env\(safe-area-inset-right\)\);/);
  assert.match(mainCss, /\.topbar-utility-btn,\s*\.topbar-menu-btn\s*\{[^}]*width:\s*36px;[^}]*height:\s*36px;/);
});

test("Wikidata Dynamic Playlists: SPARQL builder (no RAND, whitelists, niche thresholds), sanitizer, dedup lowest year, and max 3 per artist", () => {
  const wd = require("../web/static/wikidata-music.js");

  // 1. Query builder across all 7 themes + whitelist injection guard
  const expectedSnippets = {
    all: "?song wdt:P31 wd:Q134556 .",
    pop: "?song wdt:P136 wd:Q37073 .",
    rock: "?song wdt:P136 wd:Q11399 .",
    hiphop: "?song wdt:P136 wd:Q11401 .",
    electronic: "?song wdt:P136 wd:Q9778 .",
    german: "?song wdt:P407 wd:Q188 .",
    esc: "?song wdt:P31 wd:Q63481999 ."
  };
  for (const [themeId, clause] of Object.entries(expectedSnippets)) {
    const q = wd.buildSparqlQuery({ theme: themeId, decades: [1980, 1990], difficulty: "party" });
    assert.ok(q.includes(clause), `Missing theme clause for ${themeId}`);
    assert.ok(q.includes("MIN(YEAR(?pubDate)) AS ?year"));
    assert.ok(q.includes("ORDER BY DESC(?popularity)"));
    assert.ok(q.includes("LIMIT 450"));
    assert.equal(/ORDER\s+BY\s+RAND/i.test(q), false, "SPARQL must NEVER use ORDER BY RAND()");
    assert.ok(q.includes('"1980-01-01T00:00:00Z"^^xsd:dateTime && ?pubDate <= "1999-12-31T23:59:59Z"^^xsd:dateTime'));
  }

  // Non-contiguous decades produce separate xsd:dateTime OR clauses
  const nonContigQ = wd.buildSparqlQuery({ theme: "pop", decades: [1970, 1990], difficulty: "party" });
  assert.ok(nonContigQ.includes('"1970-01-01T00:00:00Z"^^xsd:dateTime && ?pubDate <= "1979-12-31T23:59:59Z"^^xsd:dateTime'));
  assert.ok(nonContigQ.includes('"1990-01-01T00:00:00Z"^^xsd:dateTime && ?pubDate <= "1999-12-31T23:59:59Z"^^xsd:dateTime'));

  // Niche themes use lower sitelink thresholds
  assert.equal(wd.getMinSitelinks("rock", "party"), 15);
  assert.equal(wd.getMinSitelinks("rock", "standard"), 7);
  assert.equal(wd.getMinSitelinks("rock", "expert"), 2);
  assert.equal(wd.getMinSitelinks("german", "party"), 4);
  assert.equal(wd.getMinSitelinks("german", "standard"), 2);
  assert.equal(wd.getMinSitelinks("german", "expert"), 1);
  assert.equal(wd.getMinSitelinks("esc", "party"), 4);

  // Unknown theme/decade/difficulty safely falls back to whitelisted defaults (no injection)
  const safeQ = wd.buildSparqlQuery({ theme: "'; DROP TABLE --", decades: [9999, "bad"], difficulty: "hack" });
  assert.ok(safeQ.includes("?song wdt:P31 wd:Q134556 ."));
  assert.ok(safeQ.includes('"1955-01-01T00:00:00Z"^^xsd:dateTime && ?pubDate <= "2026-12-31T23:59:59Z"^^xsd:dateTime'));
  assert.ok(safeQ.includes("FILTER(?sitelinks >= 15)"));

  // 2. Title disambiguation cleanup
  assert.equal(wd.cleanSongTitle("Bohemian Rhapsody (song)"), "Bohemian Rhapsody");
  assert.equal(wd.cleanSongTitle("99 Luftballons (Lied)"), "99 Luftballons");
  assert.equal(wd.cleanSongTitle("Thriller (Michael Jackson song)"), "Thriller");
  assert.equal(wd.cleanSongTitle("Take On Me (Single)"), "Take On Me");
  assert.equal(wd.cleanSongTitle("Don't Stop Me Now (Queen song)"), "Don't Stop Me Now");

  // 3. Sanitization, Q-ID rejection, year plausibility, dedup keeping lowest year, max 3 per artist
  const mkRow = (qid, songLabel, artistLabel, year, pop = 20, deezer = null, yt = null) => ({
    song: { value: `http://www.wikidata.org/entity/${qid}` },
    songLabel: { value: songLabel },
    artistLabel: { value: artistLabel },
    year: { value: String(year) },
    popularity: { value: String(pop) },
    ...(deezer ? { deezer: { value: String(deezer) } } : {}),
    ...(yt ? { youtube: { value: String(yt) } } : {})
  });

  const bindings = [
    // Duplicate song with remaster/later year vs original year -> must keep 1975!
    mkRow("Q1", "Bohemian Rhapsody (song)", "Queen", 2011, 50, "111"),
    mkRow("Q2", "Bohemian Rhapsody", "Queen", 1975, 40, "222", "fJ9rUzIMcZQ"),
    // 4 distinct songs by Queen -> must cap at max 3!
    mkRow("Q3", "Don't Stop Me Now (Queen song)", "Queen", 1978, 35),
    mkRow("Q4", "Another One Bites the Dust (song)", "Queen", 1980, 34),
    mkRow("Q5", "We Will Rock You (Lied)", "Queen", 1977, 33),
    // Invalid rows that MUST be filtered out
    mkRow("Q6", "Q123456", "Madonna", 1984, 30),
    mkRow("Q7", "Like a Virgin", "Q98765", 1984, 30),
    mkRow("Q8", "", "Prince", 1984, 30),
    mkRow("Q9", "Too Old Song", "Old Artist", 1942, 30),
    mkRow("Q10", "Future Song", "Time Traveler", 2099, 30),
    // Valid song
    mkRow("Q11", "Purple Rain (song)", "Prince", 1984, 45, "987654")
  ];

  const songs = wd.sanitizeAndBuildSongs(bindings, { maxYear: 2026, randomFn: () => 0.5 });
  const queenSongs = songs.filter((s) => s.artist === "Queen");
  assert.equal(queenSongs.length, 3, "Must enforce max 3 songs per artist");
  const boRhap = songs.find((s) => s.title === "Bohemian Rhapsody");
  assert.ok(boRhap, "Bohemian Rhapsody must exist");
  assert.equal(boRhap.year, 1975, "Deduplication must keep the lowest original release year");
  assert.equal(boRhap.source, "wikidata-dynamic");
  assert.equal(boRhap.deezerTrackId, 222);
  assert.equal(boRhap.youtubeId, "fJ9rUzIMcZQ");
  assert.equal(songs.some((s) => s.title === "Q123456" || s.artist === "Q98765"), false);
  assert.equal(songs.some((s) => s.year < 1950 || s.year > 2026), false);

  // Remaster protection helper must never allow audio API metadata to overwrite Wikidata year
  const protectedSong = wd.mergeAudioHintPreservingYear(boRhap, {
    year: 2018,
    resolvedPreviewUrl: "https://audio-ssl.itunes.apple.com/sample.m4a",
    audioVerified: true
  });
  assert.equal(protectedSong.year, 1975, "Remaster protection must strictly preserve Wikidata year");
  assert.equal(protectedSong._audioVerified, true);
});

test("Wikidata Dynamic Playlists: adaptive retry (< 25 songs), 24h localStorage cache, and error handling", async () => {
  const wd = require("../web/static/wikidata-music.js");

  const makeMockBindings = (count, offset = 0) =>
    Array.from({ length: count }, (_, i) => ({
      song: { value: `http://www.wikidata.org/entity/Q${1000 + offset + i}` },
      songLabel: { value: `Hit Song ${offset + i} (song)` },
      artistLabel: { value: `Band ${offset + i}` },
      year: { value: String(1980 + (i % 10)) },
      popularity: { value: String(30 - (i % 10)) }
    }));

  const storeData = new Map();
  const mockStorage = {
    getItem: (k) => (storeData.has(k) ? storeData.get(k) : null),
    setItem: (k, v) => storeData.set(k, String(v))
  };

  // 1. Adaptive retry: first query returns 10 songs (< 25) -> retries once with halved sitelinks (15 -> 7) and gets 32 songs
  const seenUrls = [];
  let callNum = 0;
  const fetchRetryMock = async (url, init) => {
    seenUrls.push(decodeURIComponent(url));
    assert.ok(url.includes("format=json&query="), "Must pass format=json in URL for zero-preflight CORS GET");
    assert.equal(init && init.headers, undefined, "Direct CORS GET must NOT send custom headers that trigger 403 OPTIONS preflight");
    callNum += 1;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        results: { bindings: callNum === 1 ? makeMockBindings(10, 0) : makeMockBindings(32, 100) }
      })
    };
  };

  const t0 = 1700000000000;
  const res1 = await wd.fetchDynamicPlaylist(
    { theme: "rock", decades: [1980, 1990], difficulty: "party" },
    { fetchFn: fetchRetryMock, storage: mockStorage, nowMs: t0, maxYear: 2026 }
  );
  assert.equal(res1.ok, true);
  assert.equal(res1.fromCache, false);
  assert.equal(res1.retriedWithLowerThreshold, true);
  assert.equal(callNum, 2, "Must perform exactly 1 adaptive retry when < 25 valid songs");
  assert.ok(seenUrls[0].includes("FILTER(?sitelinks >= 15)"));
  assert.ok(seenUrls[1].includes("FILTER(?sitelinks >= 7)"));
  assert.equal(res1.deck.isDynamic, true);
  assert.equal(res1.deck.name, "Live: Rock · 80er–90er");
  assert.equal(res1.deck.subtitle, "32 Songs · Party-Hits");
  assert.equal(res1.deck.sampleArtists.length, 3);
  assert.ok(storeData.has(`${wd.CACHE_KEY_PREFIX}rock_1980-1990_party`));

  // 2. Cache hit within 24h makes ZERO network calls
  let cacheFetchCalled = false;
  const resCached = await wd.fetchDynamicPlaylist(
    { theme: "rock", decades: [1980, 1990], difficulty: "party" },
    {
      fetchFn: async () => { cacheFetchCalled = true; throw new Error("Should not fetch"); },
      storage: mockStorage,
      nowMs: t0 + 60 * 60 * 1000
    }
  );
  assert.equal(resCached.ok, true);
  assert.equal(resCached.fromCache, true);
  assert.equal(cacheFetchCalled, false);
  assert.equal(resCached.deck.songs.length, 32);

  // 3. Too few songs (< 15 even after retry) returns clean German error
  const resTooFew = await wd.fetchDynamicPlaylist(
    { theme: "esc", decades: [1960], difficulty: "expert" },
    {
      fetchFn: async () => ({
        ok: true,
        status: 200,
        json: async () => ({ results: { bindings: makeMockBindings(6, 500) } })
      }),
      storage: mockStorage,
      nowMs: t0
    }
  );
  assert.equal(resTooFew.ok, false);
  assert.equal(resTooFew.errorCode, "TOO_FEW_SONGS");
  assert.ok(resTooFew.errorMessage.includes("Zu wenige Songs"));

  // 4. Network error returns clean German error without SPARQL jargon
  const resNetErr = await wd.fetchDynamicPlaylist(
    { theme: "pop", decades: [], difficulty: "standard" },
    {
      fetchFn: async () => { throw new Error("Offline"); },
      storage: mockStorage,
      nowMs: t0
    }
  );
  assert.equal(resNetErr.ok, false);
  assert.equal(resNetErr.errorCode, "NETWORK_ERROR");
  assert.ok(resNetErr.errorMessage.includes("Keine Verbindung"));
  assert.equal(/sparql/i.test(resNetErr.errorMessage), false);
});

test("Dynamic Playlists engine silent skip, anti-spoiler, untouched audio.js, and Live-Generator UI / SVG wiring", () => {
  const { WebGameEngine } = require("../web/static/engine.js");
  const wd = require("../web/static/wikidata-music.js");
  const pressIcons = require("../web/static/press-icons.js");

  // Engine integration: dynamic metadata in snapshot + silent discard of unplayable songs
  const engine = new WebGameEngine();
  try {
    const dynSongs = Array.from({ length: 20 }, (_, i) => ({
      id: `wd_Q${i + 1}_${i + 1}`,
      title: `Track ${i + 1}`,
      artist: `Artist ${i + 1}`,
      year: 1980 + i,
      eraLabel: "80er",
      eraHex: "#EC4899",
      source: "wikidata-dynamic"
    }));
    const deck = wd.formatDynamicDeckMeta({ theme: "rock", decades: [1980, 1990], difficulty: "party" }, dynSongs);
    engine.setActiveDeck(deck);
    const p1 = engine.joinPlayer("Host", "#F8245B", "🎧");

    const lobbySnap = engine.buildClientState(p1.id);
    assert.equal(lobbySnap.activeDeckIsDynamic, true);
    assert.equal(lobbySnap.activeDeckName, "Live: Rock · 80er–90er");
    assert.equal(lobbySnap.activeDeckSubtitle, "20 Songs · Party-Hits");
    assert.deepEqual(lobbySnap.activeDeckDynamicFilters, { theme: "rock", themes: ["rock"], decades: [1980, 1990], difficulty: "party" });

    assert.equal(engine.startGame().ok, true);
    const upcoming = engine.peekUpcomingDynamicSongs(3);
    assert.equal(upcoming.length, 3);
    const beforeRemaining = engine.state.remainingSongsInDeck;

    // Silent discard from drawPile reduces remainingSongsInDeck without altering active turn
    const activeBefore = engine.state.currentMysterySong.id;
    const discardPileRes = engine.discardUnplayableDynamicSong(upcoming[1].id);
    assert.equal(discardPileRes.ok, true);
    assert.equal(discardPileRes.removedFrom, "drawPile");
    assert.equal(engine.state.remainingSongsInDeck, beforeRemaining - 1);
    assert.equal(engine.state.currentMysterySong.id, activeBefore);

    // Silent discard of unplayable active turn song advances transparently to next song
    const discardCurRes = engine.discardUnplayableDynamicSong(activeBefore);
    assert.equal(discardCurRes.ok, true);
    assert.equal(discardCurRes.removedFrom, "currentTurn");
    assert.notEqual(engine.state.currentMysterySong.id, activeBefore);

    // Anti-spoiler strictly preserved in TURN_ACTIVE
    const activeSnap = engine.buildClientState(p1.id);
    assert.equal(activeSnap.phase, "TURN_ACTIVE");
    assert.equal(activeSnap.mysteryCard, null);
    assert.equal(activeSnap.reveal, null);
  } finally {
    engine.returnToLobby();
  }

  // Wiring & SVG verification across files
  const bootstrapJs = fs.readFileSync(path.resolve("web/static/bootstrap.js"), "utf8");
  const wizardJs = fs.readFileSync(path.resolve("web/static/host-wizard.js"), "utf8");
  const hostUiJs = fs.readFileSync(path.resolve("web/static/host-ui.js"), "utf8");
  const appJs = fs.readFileSync(path.resolve("web/app.js"), "utf8");
  const indexHtml = fs.readFileSync(path.resolve("web/index.html"), "utf8");
  const hostCss = fs.readFileSync(path.resolve("web/static/host-ui.css"), "utf8");

  assert.ok(bootstrapJs.includes("./static/wikidata-music.js"));
  assert.ok(indexHtml.includes('id="icon-dynamic-list"'));
  assert.ok(pressIcons.SVG_DYNAMIC_LIST_20.includes('viewBox="0 0 20 20"'));
  assert.ok(pressIcons.SVG_DYNAMIC_PLAYLIST_48.includes('viewBox="0 0 48 48"'));
  assert.ok(wizardJs.includes("Live-Generator"));
  assert.ok(wizardJs.includes("Suche passende Songs…"));
  assert.ok(wizardJs.includes("Zu kuratierten Playlists"));
  assert.ok(wizardJs.includes("isLivePlaylistReady()"));
  assert.equal(/SPARQL/i.test(wizardJs), false, "User-facing wizard UI must not leak technical SPARQL jargon");
  assert.ok(hostUiJs.includes("prefetchUpcomingDynamicSongs"));
  assert.ok(hostUiJs.includes("maybeSilentSkipUnplayableActiveSong"));
  assert.ok(appJs.includes("state.activeDeckIsDynamic"));
  assert.ok(appJs.includes("SVG_DYNAMIC_PLAYLIST_48"));
  assert.ok(hostCss.includes(".tl-live-builder-card"));
});

test("Chart-Hits by Country (Top 10/30/100 difficulty), Live Wikidata Categories, and Android local proxy wiring", async () => {
  const wd = require("../web/static/wikidata-music.js");

  // 1. Chart-Hits difficulty mapping: party=Top 10 (Leicht), standard=Top 30 (Normal), expert=Top 100 (Schwer)
  assert.equal(wd.getDifficultyMeta("party", "charts").maxRank, 10);
  assert.equal(wd.getDifficultyMeta("party", "charts").label, "Top 10");
  assert.equal(wd.getDifficultyMeta("party", "charts").badge, "Leicht");
  assert.equal(wd.getDifficultyMeta("standard", "charts").maxRank, 30);
  assert.equal(wd.getDifficultyMeta("standard", "charts").label, "Top 30");
  assert.equal(wd.getDifficultyMeta("standard", "charts").badge, "Normal");
  assert.equal(wd.getDifficultyMeta("expert", "charts").maxRank, 100);
  assert.equal(wd.getDifficultyMeta("expert", "charts").label, "Top 100");
  assert.equal(wd.getDifficultyMeta("expert", "charts").badge, "Schwer");

  // Country normalization & filter signature / cache key differentiation
  assert.equal(wd.normalizeCountry("de"), "DE");
  assert.equal(wd.normalizeCountry("invalid"), "DE");
  assert.notEqual(
    wd.filtersSignature({ theme: "charts", country: "DE", decades: [1990], difficulty: "standard" }),
    wd.filtersSignature({ theme: "charts", country: "US", decades: [1990], difficulty: "standard" })
  );

  // 2. de.wikipedia.org Chart parser reads peak rank BEFORE Jahrescharts
  const dePage = {
    pageid: 42,
    title: "Earth Song",
    revisions: [{
      slots: {
        main: {
          "*": `{{Infobox Song
| Titel = Earth Song
| Interpret = [[Michael Jackson]]
| Veröffentlichung = [[Musikjahr 1995|27. November 1995]]
}}
{{Chartplatzierungen
| Titel = Chartplatzierungen
|{{Charts|DEU-S|1|Jahr=1995|36}}
|{{Charts|AUT|2|25}}
}}
{{Chartplatzierungen
| Titel = Jahrescharts
| Jahr = 1995
|{{Charts|DEU-S|48}}
}}`
        }
      }
    }]
  };
  const parsedDe = wd.parseDeWikiChartPage(dePage, wd.getCountryMeta("DE"));
  assert.equal(parsedDe.title, "Earth Song");
  assert.equal(parsedDe.artist, "Michael Jackson");
  assert.equal(parsedDe.year, 1995);
  assert.equal(parsedDe.chartRank, 1, "Must read weekly peak rank #1 before Jahrescharts #48");

  // 3. en.wikipedia.org Chart parser extracts year from {{Start date|YYYY|MM|DD}}
  const enPage = {
    pageid: 99,
    title: "Alors on danse",
    revisions: [{
      slots: {
        main: {
          "*": `{{Infobox song
| name = Alors on danse
| artist = [[Stromae]]
| released = {{Start date|2009|09|26}}
}}
{{Single chart|France|1|artist=Stromae|song=Alors on danse}}`
        }
      }
    }]
  };
  const parsedFr = wd.parseEnWikiChartPage(enPage, wd.getCountryMeta("FR"));
  assert.equal(parsedFr.title, "Alors on danse");
  assert.equal(parsedFr.artist, "Stromae");
  assert.equal(parsedFr.year, 2009);
  assert.equal(parsedFr.chartRank, 1);

  // 4. Chart-Hits strict Top 10 vs Top 30 vs Top 100 filtering via fetchDynamicPlaylist
  const makeChartPages = () => {
    const pages = {};
    for (let i = 1; i <= 40; i++) {
      const rank = i <= 16 ? ((i - 1) % 10) + 1 : (i <= 28 ? 11 + (i % 20) : 31 + (i % 65));
      pages[String(i)] = {
        pageid: 500 + i,
        title: `Chart Song ${i}`,
        revisions: [{
          slots: {
            main: {
              "*": `{{Infobox Song\n| Titel = Chart Hit ${i}\n| Interpret = [[Chart Artist ${i}]]\n| Veröffentlichung = 199${i % 10}\n}}\n{{Charts|DEU-S|${rank}|Jahr=199${i % 10}}}`
            }
          }
        }]
      };
    }
    return { query: { pages } };
  };

  const mockChartFetch = async (url, init) => {
    assert.equal(init && init.headers, undefined, "Chart Wikipedia fetch must send zero custom headers");
    assert.ok(url.includes("origin=*"), "Chart Wikipedia fetch must include origin=*");
    return { ok: true, status: 200, json: async () => makeChartPages() };
  };

  const storeMap = new Map();
  const mockStore = {
    getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
    setItem: (k, v) => storeMap.set(k, String(v))
  };

  const top10Res = await wd.fetchDynamicPlaylist(
    { theme: "charts", country: "DE", decades: [1990], difficulty: "party" },
    { fetchFn: mockChartFetch, storage: mockStore, nowMs: 1700000000000 }
  );
  assert.equal(top10Res.ok, true);
  assert.equal(top10Res.deck.name, "Live: Charts DE (Top 10) · 90er");
  assert.equal(top10Res.deck.subtitle, `${top10Res.deck.songs.length} Songs · Top 10 (Leicht)`);
  assert.ok(top10Res.deck.songs.every((s) => s.chartRank >= 1 && s.chartRank <= 10 && s.chartCountry === "DE"));

  const top30Res = await wd.fetchDynamicPlaylist(
    { theme: "charts", country: "DE", decades: [1990], difficulty: "standard" },
    { fetchFn: mockChartFetch, storage: mockStore, nowMs: 1700000000000 }
  );
  assert.equal(top30Res.ok, true);
  assert.equal(top30Res.deck.name, "Live: Charts DE (Top 30) · 90er");
  assert.ok(top30Res.deck.songs.every((s) => s.chartRank >= 1 && s.chartRank <= 30));
  assert.ok(top30Res.deck.songs.some((s) => s.chartRank > 10));

  const top100Res = await wd.fetchDynamicPlaylist(
    { theme: "charts", country: "DE", decades: [1990], difficulty: "expert" },
    { fetchFn: mockChartFetch, storage: mockStore, nowMs: 1700000000000 }
  );
  assert.equal(top100Res.ok, true);
  assert.equal(top100Res.deck.name, "Live: Charts DE (Top 100) · 90er");
  assert.ok(top100Res.deck.songs.some((s) => s.chartRank > 30));

  // 5. Dynamic Wikidata categories discovery + whitelist safety + caching
  const catRes = await wd.fetchDynamicCategories({
    fetchFn: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        results: {
          bindings: [
            { genre: { value: "http://www.wikidata.org/entity/Q37073" }, genreLabel: { value: "Popmusik" }, cnt: { value: "136" } },
            { genre: { value: "http://www.wikidata.org/entity/Q38848" }, genreLabel: { value: "Heavy Metal" }, cnt: { value: "109" } },
            { genre: { value: "http://www.wikidata.org/entity/Q58339" }, genreLabel: { value: "Disco" }, cnt: { value: "78" } },
            { genre: { value: "http://www.wikidata.org/entity/Q1344" }, genreLabel: { value: "Oper" }, cnt: { value: "172" } },
            { genre: { value: "http://www.wikidata.org/entity/Q999999" }, genreLabel: { value: "Q999999" }, cnt: { value: "60" } }
          ]
        }
      })
    }),
    storage: mockStore,
    nowMs: 1700000000000
  });
  assert.equal(catRes.ok, true);
  assert.deepEqual(catRes.categories.map((c) => c.label), ["Metal", "Disco"]);
  const metalQ = wd.buildSparqlQuery({ theme: "genre_Q38848", themeLabel: "Metal", decades: [1980], difficulty: "standard" });
  assert.ok(metalQ.includes("?song wdt:P136 wd:Q38848 ."));
  // Injection attempt on genre_ prefix must fall back to "all"
  assert.equal(wd.normalizeTheme("genre_Q38848;DROP"), "all");

  // 6. UI & Android LocalStaticWebServer wiring
  const wizardJs = fs.readFileSync(path.resolve("web/static/host-wizard.js"), "utf8");
  const hostCss = fs.readFileSync(path.resolve("web/static/host-ui.css"), "utf8");
  const serverKt = fs.readFileSync(path.resolve("app/src/main/java/com/example/LocalStaticWebServer.kt"), "utf8");
  assert.ok(wizardJs.includes("data-live-country"));
  assert.ok(wizardJs.includes("Chart-Platzierung"));
  assert.ok(wizardJs.includes("ensureLiveCategoriesLoaded"));
  assert.ok(hostCss.includes(".tl-live-country-field"));
  assert.ok(hostCss.includes(".tl-live-diff-btn.is-chart-tier"));
  assert.ok(serverKt.includes('"__tuneline_wikidata"'));
  assert.ok(serverKt.includes('"__tuneline_wiki"'));
  assert.ok(serverKt.includes('lang != "de" && lang != "en"'));
});

test("Multi-Genre Live-Generator: normalizeThemes, VALUES/UNION SPARQL, balanced multi-genre fetch & deck naming", async () => {
  const wd = require("../web/static/wikidata-music.js");

  // 1. Normalization & order-independent signatures/cache keys
  assert.deepEqual(wd.normalizeThemes(["rock", "pop"]), ["pop", "rock"]);
  assert.deepEqual(wd.normalizeThemes(["all", "rock", "hiphop"]), ["hiphop", "rock"]);
  assert.deepEqual(wd.normalizeThemes(["charts"]), ["charts"]);
  assert.deepEqual(wd.normalizeThemes([]), ["all"]);
  assert.equal(
    wd.filtersSignature({ themes: ["rock", "pop"], decades: [1980], difficulty: "standard" }),
    wd.filtersSignature({ themes: ["pop", "rock"], decades: [1980], difficulty: "standard" })
  );
  assert.equal(
    wd.buildCacheKey({ themes: ["rock", "pop"], decades: [1980], difficulty: "standard" }),
    wd.buildCacheKey({ themes: ["pop", "rock"], decades: [1980], difficulty: "standard" })
  );

  // 2. VALUES ?genre for multiple P136 genres & UNION when mixing with Deutsch/Eurovision
  const qMulti = wd.buildSparqlQuery({
    themes: ["rock", "pop", "genre_Q38848"],
    themeLabels: { genre_Q38848: "Metal" },
    decades: [1980, 1990],
    difficulty: "standard"
  });
  assert.ok(qMulti.includes("VALUES ?genre { wd:Q38848 wd:Q37073 wd:Q11399 }"));
  assert.ok(qMulti.includes("?song wdt:P136 ?genre ."));

  const qUnion = wd.buildSparqlQuery({
    themes: ["rock", "german"],
    decades: [1990],
    difficulty: "standard"
  });
  assert.ok(qUnion.includes("UNION"));
  assert.ok(qUnion.includes("wdt:P136 wd:Q11399"));
  assert.ok(qUnion.includes("wdt:P407 wd:Q188"));

  // 3. Balanced multi-genre fetch executes per-genre queries with each genre's threshold & merges cleanly
  const seenQueries = [];
  const mockMultiFetch = async (url) => {
    const decoded = decodeURIComponent(url);
    seenQueries.push(decoded);
    const isGerman = decoded.includes("wdt:P407 wd:Q188");
    const prefix = isGerman ? "DE" : "RK";
    const bindings = Array.from({ length: 15 }, (_, i) => ({
      song: { value: `http://www.wikidata.org/entity/Q${isGerman ? 5000 + i : 6000 + i}` },
      songLabel: { value: `${prefix} Hit ${i}` },
      artistLabel: { value: `${prefix} Band ${i}` },
      year: { value: String(1980 + (i % 10)) },
      popularity: { value: "25" }
    }));
    return { ok: true, status: 200, json: async () => ({ results: { bindings } }) };
  };

  const storeMap = new Map();
  const mockStore = {
    getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
    setItem: (k, v) => storeMap.set(k, String(v))
  };

  const res = await wd.fetchDynamicPlaylist(
    { themes: ["rock", "german"], decades: [1980], difficulty: "party" },
    { fetchFn: mockMultiFetch, storage: mockStore, nowMs: 1700000000000 }
  );
  assert.equal(res.ok, true);
  assert.equal(seenQueries.length, 2, "Must query both selected genres independently for balanced mixing");
  assert.ok(seenQueries.some((q) => q.includes("wdt:P407 wd:Q188") && q.includes("FILTER(?sitelinks >= 4)")));
  assert.ok(seenQueries.some((q) => q.includes("wdt:P136 wd:Q11399") && q.includes("FILTER(?sitelinks >= 15)")));
  assert.equal(res.deck.songs.length, 30);
  assert.equal(res.deck.name, "Live: Deutsch & Rock · 80er");
  assert.equal(res.deck.summaryTag, "Deutsch, Rock (80er)");
  assert.deepEqual(res.deck.dynamicFilters.themes, ["german", "rock"]);

  // 4. Compact formatting for 3+ genres
  assert.equal(
    wd.formatThemesCompact(["pop", "rock", "hiphop"]),
    "Hip-Hop, Pop +1"
  );

  // 5. UI multi-select wiring
  const wizardJs = fs.readFileSync(path.resolve("web/static/host-wizard.js"), "utf8");
  const hostCss = fs.readFileSync(path.resolve("web/static/host-ui.css"), "utf8");
  assert.ok(wizardJs.includes("Mehrfachauswahl möglich"));
  assert.ok(wizardJs.includes("tl-live-count-pill"));
  assert.ok(hostCss.includes(".tl-live-count-pill"));
});

test("Bundled per-country Wikipedia Chart JSON datasets (8 countries, 1000+ hits each, instant offline loading & quota-safe storage)", async () => {
  const wd = require("../web/static/wikidata-music.js");

  const expectedCountries = ["de", "at", "ch", "gb", "us", "fr", "au", "se"];
  for (const cc of expectedCountries) {
    const filePath = path.resolve("web/decks/charts", `${cc}.json`);
    assert.ok(fs.existsSync(filePath), `Missing bundled chart dataset: ${filePath}`);
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    assert.equal(parsed.country, cc.toUpperCase());
    assert.equal(parsed.source, "wikipedia-charts");
    assert.ok(Array.isArray(parsed.tracks) && parsed.tracks.length >= 1000, `${cc.toUpperCase()} should have >= 1000 chart hits, got ${parsed.tracks && parsed.tracks.length}`);
    for (const row of parsed.tracks) {
      assert.ok(Array.isArray(row) && row.length === 4, `Invalid tuple in ${cc}.json`);
      assert.ok(typeof row[0] === "string" && row[0].trim().length > 0);
      assert.ok(typeof row[1] === "string" && row[1].trim().length > 0);
      assert.ok(Number.isInteger(row[2]) && row[2] >= 1950 && row[2] <= 2027, `Invalid year ${row[2]} in ${cc}.json`);
      assert.ok(Number.isInteger(row[3]) && row[3] >= 1 && row[3] <= 100, `Invalid rank ${row[3]} in ${cc}.json`);
    }
  }

  // Simulate browser fetch against local web/decks/charts/*.json
  const localChartFetch = async (url) => {
    const match = String(url).match(/\/([a-z]{2})\.json$/i);
    if (!match) return { ok: false, status: 404, json: async () => null };
    const filePath = path.resolve("web/decks/charts", `${match[1].toLowerCase()}.json`);
    const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return { ok: true, status: 200, json: async () => data };
  };

  const storeMap = new Map();
  const mockStore = {
    getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
    setItem: (k, v) => storeMap.set(k, String(v))
  };

  // DE Top 30 (all years) must return >= 1,000 real ranked hits instantly & skip localStorage bloat
  const deTop30 = await wd.fetchDynamicPlaylist(
    { theme: "charts", country: "DE", decades: [], difficulty: "standard" },
    { useStaticCharts: true, fetchFn: localChartFetch, storage: mockStore, maxYear: 2026 }
  );
  assert.equal(deTop30.ok, true);
  assert.equal(deTop30.fromStaticDataset, true);
  assert.ok(deTop30.deck.songs.length >= 1000, `Expected >= 1000 DE Top 30 hits, got ${deTop30.deck.songs.length}`);
  assert.ok(deTop30.deck.songs.every((s) => s.chartCountry === "DE" && s.chartRank >= 1 && s.chartRank <= 30));
  assert.equal(storeMap.size, 0, "Static chart decks should not bloat localStorage cache");

  // DE Top 10 (90er) strictly obeys rank <= 10 and year 1990..1999
  const deTop10_90s = await wd.fetchDynamicPlaylist(
    { theme: "charts", country: "DE", decades: [1990], difficulty: "party" },
    { useStaticCharts: true, fetchFn: localChartFetch, storage: mockStore, maxYear: 2026 }
  );
  assert.equal(deTop10_90s.ok, true);
  assert.equal(deTop10_90s.fromStaticDataset, true);
  assert.ok(deTop10_90s.deck.songs.length >= 100, `Expected >= 100 DE 90s Top 10 hits, got ${deTop10_90s.deck.songs.length}`);
  assert.ok(deTop10_90s.deck.songs.every((s) => s.year >= 1990 && s.year <= 1999 && s.chartRank >= 1 && s.chartRank <= 10));

  // DE Top 100 includes hits ranked 31..100 and strictly exceeds Top 30 count
  const deTop100 = await wd.fetchDynamicPlaylist(
    { theme: "charts", country: "DE", decades: [], difficulty: "expert" },
    { useStaticCharts: true, fetchFn: localChartFetch, storage: mockStore, maxYear: 2026 }
  );
  assert.equal(deTop100.ok, true);
  assert.ok(deTop100.deck.songs.length > deTop30.deck.songs.length);
  assert.ok(deTop100.deck.songs.some((s) => s.chartRank > 30));

  // US Top 100 has massive real Billboard coverage
  const usTop100 = await wd.fetchDynamicPlaylist(
    { theme: "charts", country: "US", decades: [], difficulty: "expert" },
    { useStaticCharts: true, fetchFn: localChartFetch, storage: mockStore, maxYear: 2026 }
  );
  assert.equal(usTop100.ok, true);
  assert.ok(usTop100.deck.songs.length >= 3000, `Expected >= 3000 US Top 100 hits, got ${usTop100.deck.songs.length}`);

  // saveLastDynamicDeck safely trims huge 2000+ song decks to <= MAX_PERSISTED_LAST_DECK_SONGS & recovers from QuotaExceededError
  const saved = wd.saveLastDynamicDeck(usTop100.deck, mockStore);
  assert.equal(saved, true);
  const reloaded = wd.loadLastDynamicDeck(mockStore);
  assert.ok(reloaded && reloaded.songs.length === wd.MAX_PERSISTED_LAST_DECK_SONGS);

  let setAttempts = 0;
  const tightStore = {
    val: null,
    getItem: () => tightStore.val,
    setItem: (_k, v) => {
      setAttempts += 1;
      if (setAttempts === 1) throw new Error("QuotaExceededError");
      tightStore.val = String(v);
    }
  };
  assert.equal(wd.saveLastDynamicDeck(usTop100.deck, tightStore), true);
  assert.equal(setAttempts, 2);
  assert.equal(wd.loadLastDynamicDeck(tightStore).songs.length, 200);
});

test("shouldTriggerBattleSpecialRound enforces cooldown, pity curve, guarantee, and Classic full-cycle boundaries", () => {
  const { shouldTriggerBattleSpecialRound, computeSpecialYearBounds, insertSortedByYear } = require("../web/static/engine.js");

  // OFF never triggers
  assert.equal(shouldTriggerBattleSpecialRound({ mode: "OFF", gameMode: "BATTLE", roundNumber: 5, roundsSinceLastSpecial: 5, randomValue: 0 }), false);
  assert.equal(shouldTriggerBattleSpecialRound({ mode: "OFF", gameMode: "CLASSIC", roundNumber: 5, cyclesCompleted: 5, cyclesSinceLastSpecial: 5, isCycleBoundary: true, randomValue: 0 }), false);

  // Battle: never round 1, respects 2-round cooldown (< 2 blocked, >= 2 eligible), pity curve 20%->60%, guaranteed >= 1 near end
  assert.equal(shouldTriggerBattleSpecialRound({ mode: "RANDOM", gameMode: "BATTLE", roundNumber: 1, roundsSinceLastSpecial: 9, randomValue: 0 }), false);
  assert.equal(shouldTriggerBattleSpecialRound({ mode: "RANDOM", gameMode: "BATTLE", roundNumber: 4, roundsSinceLastSpecial: 1, specialRoundsTriggeredCount: 1, randomValue: 0 }), false);
  assert.equal(shouldTriggerBattleSpecialRound({ mode: "RANDOM", gameMode: "BATTLE", roundNumber: 5, roundsSinceLastSpecial: 2, specialRoundsTriggeredCount: 1, randomValue: 0.25 }), true);
  assert.equal(shouldTriggerBattleSpecialRound({ mode: "RANDOM", gameMode: "BATTLE", roundNumber: 5, roundsSinceLastSpecial: 2, specialRoundsTriggeredCount: 1, randomValue: 0.35 }), false);
  // Guarantee: >= 1 special round before game end when maxTimelineLen >= targetCards - 2
  assert.equal(shouldTriggerBattleSpecialRound({ mode: "RANDOM", gameMode: "BATTLE", roundNumber: 6, roundsSinceLastSpecial: 5, specialRoundsTriggeredCount: 0, targetCards: 10, maxTimelineLen: 8, randomValue: 0.99 }), true);
  // EVERY_5 in Battle
  assert.equal(shouldTriggerBattleSpecialRound({ mode: "EVERY_5", gameMode: "BATTLE", roundNumber: 4, roundsSinceLastSpecial: 4 }), false);
  assert.equal(shouldTriggerBattleSpecialRound({ mode: "EVERY_5", gameMode: "BATTLE", roundNumber: 5, roundsSinceLastSpecial: 5 }), true);

  // Classic: NEVER mid-cycle (isCycleBoundary: false)
  assert.equal(shouldTriggerBattleSpecialRound({ mode: "RANDOM", gameMode: "CLASSIC", roundNumber: 5, cyclesCompleted: 4, cyclesSinceLastSpecial: 4, isCycleBoundary: false, randomValue: 0 }), false);
  assert.equal(shouldTriggerBattleSpecialRound({ mode: "EVERY_5", gameMode: "CLASSIC", roundNumber: 5, cyclesCompleted: 5, cyclesSinceLastSpecial: 5, isCycleBoundary: false }), false);
  // Classic at full cycle boundary: respects cooldown (< 2 blocked after a special round) and triggers on pity curve & guarantee
  assert.equal(shouldTriggerBattleSpecialRound({ mode: "RANDOM", gameMode: "CLASSIC", roundNumber: 4, cyclesCompleted: 2, cyclesSinceLastSpecial: 1, specialRoundsTriggeredCount: 1, isCycleBoundary: true, randomValue: 0 }), false);
  assert.equal(shouldTriggerBattleSpecialRound({ mode: "RANDOM", gameMode: "CLASSIC", roundNumber: 5, cyclesCompleted: 3, cyclesSinceLastSpecial: 2, specialRoundsTriggeredCount: 1, isCycleBoundary: true, randomValue: 0.15 }), true);
  assert.equal(shouldTriggerBattleSpecialRound({ mode: "RANDOM", gameMode: "CLASSIC", roundNumber: 6, cyclesCompleted: 4, cyclesSinceLastSpecial: 4, specialRoundsTriggeredCount: 0, targetCards: 10, maxTimelineLen: 8, isCycleBoundary: true, randomValue: 0.99 }), true);
  assert.equal(shouldTriggerBattleSpecialRound({ mode: "EVERY_5", gameMode: "CLASSIC", roundNumber: 6, cyclesCompleted: 5, cyclesSinceLastSpecial: 5, isCycleBoundary: true }), true);

  // Dynamic year bounds from selectedDecades (never leaks secret card's year)
  const bounds80s90s = computeSpecialYearBounds([1980, 1990], []);
  assert.equal(bounds80s90s.minYear, 1980);
  assert.equal(bounds80s90s.maxYear, 1999);
  assert.ok(bounds80s90s.initialYear >= 1980 && bounds80s90s.initialYear <= 1999);

  // Chronological auto-insertion preserves ascending year order
  const sorted = insertSortedByYear([{ id: "a", year: 1978 }, { id: "b", year: 1995 }], { id: "c", year: 1984 });
  assert.deepEqual(sorted.timeline.map((c) => c.year), [1978, 1984, 1995]);
  assert.equal(sorted.insertedAtIndex, 1);
});

test("WebGameEngine runs full 3-phase Sonderrunde (Battle Music & Classic Headlines): anti-spoiler, clamping, disconnect early-finish, ±0/+1 Extra, ±2 keep, >2 miss", () => {
  const { WebGameEngine } = require("../web/static/engine.js");
  let audioEvents = [];
  const engine = new WebGameEngine({
    randomFn: () => 0.01,
    specialIntroMs: 60000,
    onTurnSongChanged: (song, autoPlay) => {
      audioEvents.push({ songId: song ? song.id : null, autoPlay });
    }
  });

  const songs = Array.from({ length: 16 }, (_, i) => ({
    id: `sp_${i}`,
    title: `Track ${i}`,
    artist: `Artist ${i}`,
    year: 1975 + i * 2
  }));

  try {
    // 1. Battle Mode (Music): Trigger special round after regular rounds
    engine.setGameMode("BATTLE");
    engine.setActiveDeck({ id: "sp_deck", name: "Special Test Deck", songs });
    engine.updateSettings({
      targetCards: 10,
      turnDurationSec: 30,
      battleSpecialRoundMode: "RANDOM",
      autoPlayOnTurnStart: true
    });
    const p1 = engine.joinPlayer("Alice", "#F8245B", "🎧");
    const p2 = engine.joinPlayer("Bob", "#1DC2E8", "🚀");
    const p3 = engine.joinPlayer("Clara", "#10B981", "🎸");
    const p4 = engine.joinPlayer("Dan", "#FFC814", "🥁");
    assert.equal(engine.startGame().ok, true);
    assert.equal(engine.state.phase, "TURN_ACTIVE", "Round 1 must never start with special round");

    // Drive regular rounds until BATTLE_SPECIAL_INTRO triggers deterministically
    let guard = 0;
    while (engine.state.phase !== "BATTLE_SPECIAL_INTRO" && guard < 6) {
      guard += 1;
      for (const p of engine.state.players) {
        engine.placeCard(p.id, 0);
      }
      assert.equal(engine.state.phase, "TURN_REVEALED");
      audioEvents = [];
      engine.nextTurn();
    }
    assert.equal(engine.state.phase, "BATTLE_SPECIAL_INTRO", "Special round must trigger in Battle mode");

    // Phase A (BATTLE_SPECIAL_INTRO): Audio & timer MUST remain paused; strict anti-spoiler!
    assert.equal(engine.state.timer.running, false, "Timer MUST stay paused during BATTLE_SPECIAL_INTRO");
    assert.ok(audioEvents.every((e) => e.songId === null && e.autoPlay === false), "Audio MUST NOT start during BATTLE_SPECIAL_INTRO");
    const introState = engine.buildClientState(p1.id, { status: "PLAYING", previewUrl: "https://example.com/secret.mp3" });
    assert.equal(introState.phase, "BATTLE_SPECIAL_INTRO");
    assert.equal(introState.audio.previewUrl, null, "Audio previewUrl MUST be hidden during BATTLE_SPECIAL_INTRO");
    assert.equal(introState.specialReveal, null);
    assert.ok(introState.specialRound && introState.specialRound.tolerance === 2);
    assert.equal(introState.specialRound.actualYear, undefined);
    // Reject guesses before intro ends
    assert.equal(engine.handleRpc("/api/special/guess", { playerId: p1.id, year: 1990 }).ok, false);

    // Advance from Intro -> Active via RPC alias /api/special/continue
    audioEvents = [];
    assert.equal(engine.handleRpc("/api/special/continue", {}).ok, true);
    assert.equal(engine.state.phase, "BATTLE_SPECIAL_ACTIVE");
    assert.equal(audioEvents.length, 1);
    assert.equal(audioEvents[0].autoPlay, true, "Audio MUST start upon entering BATTLE_SPECIAL_ACTIVE");

    // Force a deterministic secret song year for scoring assertions
    const targetSong = { id: "secret_1990", title: "Vogue", artist: "Madonna", year: 1990 };
    engine.state.currentMysterySong = targetSong;
    const { minYear, maxYear } = engine.state.specialRound;
    const p1Before = engine.state.players.find((p) => p.id === p1.id);
    const p2Before = engine.state.players.find((p) => p.id === p2.id);
    const p3Before = engine.state.players.find((p) => p.id === p3.id);
    const p1TlBefore = p1Before.timeline.length;
    const p2TlBefore = p2Before.timeline.length;
    const p3TlBefore = p3Before.timeline.length;
    const p1ExtraBefore = p1Before.extraPoints;

    // p1 guesses exact 1990 via /api/special/guess
    assert.equal(engine.handleRpc("/api/special/guess", { playerId: p1.id, year: 1990 }).ok, true);
    // Double-lock is rejected
    assert.equal(engine.handleRpc("/api/special/guess", { playerId: p1.id, year: 1991 }).ok, false);

    // Anti-spoiler during BATTLE_SPECIAL_ACTIVE: p2 MUST NOT see p1's guessed year!
    const p2ActiveSnap = engine.buildClientState(p2.id);
    assert.equal(p2ActiveSnap.specialRound.myLocked, false);
    assert.equal(p2ActiveSnap.specialRound.myGuessYear, null);
    assert.equal(p2ActiveSnap.specialRound.lockedCount, 1);
    assert.equal(JSON.stringify(p2ActiveSnap.specialRound).includes("1990"), false);

    // p2 guesses +2 (1992) via SUBMIT_SPECIAL_YEAR_GUESS alias -> within ±2 tolerance!
    assert.equal(engine.handleRpc("SUBMIT_SPECIAL_YEAR_GUESS", { playerId: p2.id, guessYear: 1992 }).ok, true);
    // p3 guesses out-of-range 2099 -> clamped strictly to maxYear (miss!)
    assert.equal(engine.handleRpc("/api/special/guess", { playerId: p3.id, year: 2099 }).ok, true);
    assert.equal(engine.state.specialRound.guesses[p3.id].guessYear, maxYear);

    // Still waiting for p4 -> disconnect p4 -> MUST resolve early automatically!
    assert.equal(engine.state.phase, "BATTLE_SPECIAL_ACTIVE");
    engine.setPlayerConnected(p4.id, false);
    assert.equal(engine.state.phase, "BATTLE_SPECIAL_REVEAL", "Disconnected player must not block early special-round resolution");

    const revSnap = engine.buildClientState(p1.id);
    assert.ok(revSnap.specialReveal);
    assert.equal(revSnap.specialReveal.actualYear, 1990);
    assert.equal(revSnap.specialReveal.exactHitCount, 1);
    assert.equal(revSnap.specialReveal.keptCount, 2);

    const o1 = revSnap.specialReveal.outcomes.find((o) => o.playerId === p1.id);
    const o2 = revSnap.specialReveal.outcomes.find((o) => o.playerId === p2.id);
    const o3 = revSnap.specialReveal.outcomes.find((o) => o.playerId === p3.id);
    const o4 = revSnap.specialReveal.outcomes.find((o) => o.playerId === p4.id);

    assert.equal(o1.isExact, true);
    assert.equal(o1.keptCard, true);
    assert.equal(o1.extraDelta, 1);
    assert.equal(o2.isExact, false);
    assert.equal(o2.keptCard, true);
    assert.equal(o2.extraDelta, 0);
    assert.equal(o3.keptCard, false);
    assert.equal(o3.guessYear, maxYear);
    assert.equal(o4.keptCard, false);
    assert.equal(o4.timedOut, true);

    const p1After = engine.state.players.find((p) => p.id === p1.id);
    const p2After = engine.state.players.find((p) => p.id === p2.id);
    const p3After = engine.state.players.find((p) => p.id === p3.id);
    assert.equal(p1After.timeline.length, p1TlBefore + 1);
    assert.equal(p1After.extraPoints, p1ExtraBefore + 1, "Exact ±0 hit must award +1 Extra");
    assert.equal(p2After.timeline.length, p2TlBefore + 1, "±2 hit must keep card");
    assert.equal(p3After.timeline.length, p3TlBefore, ">2 miss must not add card");
    assert.equal(p3After.correctStreak, 0);
    assert.ok(p3After.missedCards.some((c) => c.id === "secret_1990"));
    // Verify chronological sorting of p1's updated timeline
    for (let i = 1; i < p1After.timeline.length; i++) {
      assert.ok(p1After.timeline[i - 1].year <= p1After.timeline[i].year);
    }
    assert.ok(minYear <= maxYear);

    // Next turn resumes regular Battle TURN_ACTIVE cleanly
    assert.equal(engine.nextTurn().ok, true);
    assert.equal(engine.state.phase, "TURN_ACTIVE");

    // 2. Classic Mode (Headlines): Triggers ONLY at full cycle boundary and resumes at player 0
    engine.returnToLobby();
    engine.setGameMode("CLASSIC");
    engine.setContentType("HEADLINES");
    const hlSongs = Array.from({ length: 16 }, (_, i) => ({
      id: `hl_${i}`,
      contentType: "HEADLINES",
      headline: `Historisches Ereignis Nummer ${i} verändert die Welt nachhaltig.`,
      title: `Historisches Ereignis Nummer ${i}`,
      artist: "Politik",
      year: 1965 + i * 3,
      month: 5,
      category: "POLITICS",
      wikiTitle: `Ereignis_${i}`,
      wikiUrl: `https://de.wikipedia.org/wiki/Ereignis_${i}`
    }));
    engine.setActiveDeck({ id: "hl_sp", name: "Headline Special", songs: hlSongs });
    engine.updateSettings({
      targetCards: 10,
      turnDurationSec: 30,
      battleSpecialRoundMode: "RANDOM",
      objectionEnabled: false
    });
    engine.setPlayerConnected(p4.id, true);
    assert.equal(engine.startGame().ok, true);

    let classicTriggeredAtCycleBoundary = false;
    let classicGuard = 0;
    while (engine.state.phase !== "BATTLE_SPECIAL_INTRO" && classicGuard < 20) {
      classicGuard += 1;
      const curIdx = engine.state.activePlayerIndex;
      const active = engine.getActivePlayer();
      engine.placeCard(active.id, 0);
      assert.equal(engine.state.phase, "TURN_REVEALED");
      engine.nextTurn();
      if (engine.state.phase === "BATTLE_SPECIAL_INTRO") {
        // Must ONLY have happened right after the last player in the cycle finished!
        assert.equal(curIdx, engine.state.players.length - 1, "Classic special round MUST trigger ONLY after a full cycle");
        classicTriggeredAtCycleBoundary = true;
      }
    }
    assert.equal(classicTriggeredAtCycleBoundary, true, "Classic mode must trigger special round at cycle boundary");

    // Headline special round: advance intro -> timer starts immediately without audio, headline visible, year hidden
    assert.equal(engine.advanceSpecialIntro().ok, true);
    assert.equal(engine.state.phase, "BATTLE_SPECIAL_ACTIVE");
    assert.equal(engine.state.timer.running, true, "Headlines special round timer starts immediately upon active");
    const hlSpecialState = engine.buildClientState(p1.id);
    assert.ok(hlSpecialState.mysteryCard && hlSpecialState.mysteryCard.headline);
    assert.equal(hlSpecialState.mysteryCard.year, undefined);
    assert.equal(hlSpecialState.audio.previewUrl, null);

    // Everyone guesses -> reveal -> nextTurn resumes cleanly at player index 0
    for (const p of engine.state.players) {
      engine.submitSpecialYearGuess(p.id, 1985);
    }
    assert.equal(engine.state.phase, "BATTLE_SPECIAL_REVEAL");
    assert.equal(engine.nextTurn().ok, true);
    assert.equal(engine.state.phase, "TURN_ACTIVE");
    assert.equal(engine.state.activePlayerIndex, 0, "Classic mode MUST resume at player 0 after special round");
  } finally {
    engine.returnToLobby();
    if (typeof engine._clearTurnTimer === "function") engine._clearTurnTimer();
  }
});

test("Sonderrunde Jahr raten exports all 4 TuneLine SVGs, 2 Web-Audio SFX recipes, rule controls, tutorial card, and responsive CSS", () => {
  const icons = require("../web/static/press-icons.js");
  const sfxJs = fs.readFileSync(path.resolve("web/static/reveal-sfx.js"), "utf8");
  const wizardJs = fs.readFileSync(path.resolve("web/static/host-wizard.js"), "utf8");
  const tutJs = fs.readFileSync(path.resolve("web/static/tutorial.js"), "utf8");
  const html = fs.readFileSync(path.resolve("web/index.html"), "utf8");
  const appJs = fs.readFileSync(path.resolve("web/app.js"), "utf8");
  const mainCss = fs.readFileSync(path.resolve("web/styles.css"), "utf8");
  const hostCss = fs.readFileSync(path.resolve("web/static/host-ui.css"), "utf8");
  const tutCss = fs.readFileSync(path.resolve("web/static/tutorial.css"), "utf8");

  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const svg of [
    icons.SVG_SPECIAL_SLIDER_20,
    icons.SVG_BATTLE_GUESS_FEATURE,
    icons.SVG_BATTLE_ROUND_INTRO,
    icons.SVG_EXACT_YEAR_REWARD
  ]) {
    assert.equal(typeof svg, "string");
    assert.ok(svg.includes("<svg"));
    assert.equal(emojiRe.test(svg), false);
  }
  assert.ok(icons.SVG_BATTLE_GUESS_FEATURE.includes('viewBox="0 0 180 124"'));
  assert.ok(icons.SVG_BATTLE_ROUND_INTRO.includes('viewBox="0 0 280 144"'));
  assert.ok(icons.SVG_EXACT_YEAR_REWARD.includes('viewBox="0 0 96 96"'));
  assert.ok(icons.renderExactYearRewardSvg({ size: 28, id: "mini-test" }).includes('width="28" height="28"'));

  assert.ok(sfxJs.includes("SPECIAL_ROUND_INTRO"));
  assert.ok(sfxJs.includes("EXACT_YEAR_BULLSEYE"));

  assert.ok(wizardJs.includes("battleSpecialRoundMode"));
  assert.ok(wizardJs.includes('data-rule-control": "battle-special-round"') || wizardJs.includes('"data-rule-control": "battle-special-round"'));
  assert.ok(tutJs.includes("tl-tut-special-card"));

  for (const id of [
    "specialSliderStage",
    "specialYearRange",
    "btnSpecialYearMinus",
    "btnSpecialYearPlus",
    "btnSpecialLock",
    "specialLockedPill",
    "specialIntroOverlay",
    "specialRevealHeader",
    "specialRevealScale"
  ]) {
    assert.ok(html.includes(`id="${id}"`), `Missing #${id} in web/index.html`);
    assert.ok(appJs.includes(id), `Missing ${id} wiring in web/app.js`);
  }

  assert.ok(mainCss.includes(".special-intro-overlay"));
  assert.ok(mainCss.includes(".special-year-range"));
  assert.ok(mainCss.includes(".special-reveal-scale"));
  assert.ok(hostCss.includes(".rule-feature-card:not(.is-selected):not(:hover) svg *"));
  assert.ok(tutCss.includes(".tl-tut-special-card"));
});

test("Einspruch! exports #svg-feature-objection (180x124) & #svg-action-objection (32x32), live button slot, and tutorial/menu help blocks", () => {
  const icons = require("../web/static/press-icons.js");
  const html = fs.readFileSync(path.resolve("web/index.html"), "utf8");
  const appJs = fs.readFileSync(path.resolve("web/app.js"), "utf8");
  const tutJs = fs.readFileSync(path.resolve("web/static/tutorial.js"), "utf8");
  const hostUiJs = fs.readFileSync(path.resolve("web/static/host-ui.js"), "utf8");
  const mainCss = fs.readFileSync(path.resolve("web/styles.css"), "utf8");
  const tutCss = fs.readFileSync(path.resolve("web/static/tutorial.css"), "utf8");
  const hostCss = fs.readFileSync(path.resolve("web/static/host-ui.css"), "utf8");

  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  assert.equal(typeof icons.SVG_FEATURE_OBJECTION, "string");
  assert.equal(typeof icons.SVG_ACTION_OBJECTION, "string");
  assert.equal(emojiRe.test(icons.SVG_FEATURE_OBJECTION), false);
  assert.equal(emojiRe.test(icons.SVG_ACTION_OBJECTION), false);

  assert.ok(icons.SVG_FEATURE_OBJECTION.includes('id="svg-feature-objection"'));
  assert.ok(icons.SVG_FEATURE_OBJECTION.includes('viewBox="0 0 180 124"'));
  assert.ok(icons.SVG_ACTION_OBJECTION.includes('id="svg-action-objection"'));
  assert.ok(icons.SVG_ACTION_OBJECTION.includes('viewBox="0 0 32 32"'));

  const customAction = icons.renderActionObjectionSvg({ size: 22, id: "svg-action-objection-help" });
  assert.ok(customAction.includes('id="svg-action-objection-help"'));
  assert.ok(customAction.includes('width="22" height="22"'));

  assert.ok(html.includes('id="btnObjectionStartIcon"'));
  assert.ok(appJs.includes("btnObjectionStartIcon"));
  assert.ok(appJs.includes("SVG_ACTION_OBJECTION"));

  assert.ok(icons.SVG_FEATURE_OBJECTION.includes("-2"));
  assert.ok(tutJs.includes("SVG_FEATURE_OBJECTION"));
  assert.ok(tutJs.includes("tl-tut-objection-card"));
  assert.ok(tutJs.includes("Einspruch! – Karten klauen"));
  assert.ok(tutJs.includes("Zeitachse des aktiven Spielers"));

  assert.ok(hostUiJs.includes("svg-action-objection-help"));
  assert.ok(hostUiJs.includes("tl-help-block-objection"));
  assert.ok(hostUiJs.includes("Einspruch! (Klassisch)"));
  assert.ok(hostUiJs.includes("2 Extra"));

  assert.ok(mainCss.includes(".objection-action-svg-slot"));
  assert.ok(tutCss.includes(".tl-tut-objection-card"));
  assert.ok(hostCss.includes(".tl-help-block-objection"));
});

test("Sicher! & Nadelöhr export 180x124 animated SVGs and all feature help blocks exist in tutorial & menu", () => {
  const icons = require("../web/static/press-icons.js");
  const tutJs = fs.readFileSync(path.resolve("web/static/tutorial.js"), "utf8");
  const hostUiJs = fs.readFileSync(path.resolve("web/static/host-ui.js"), "utf8");
  const mainCss = fs.readFileSync(path.resolve("web/styles.css"), "utf8");
  const tutCss = fs.readFileSync(path.resolve("web/static/tutorial.css"), "utf8");
  const hostCss = fs.readFileSync(path.resolve("web/static/host-ui.css"), "utf8");

  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  assert.equal(typeof icons.SVG_FEATURE_SURE, "string");
  assert.equal(typeof icons.SVG_FEATURE_NEEDLE, "string");
  assert.equal(emojiRe.test(icons.SVG_FEATURE_SURE), false);
  assert.equal(emojiRe.test(icons.SVG_FEATURE_NEEDLE), false);

  assert.ok(icons.SVG_FEATURE_SURE.includes('id="svg-feature-sure"'));
  assert.ok(icons.SVG_FEATURE_SURE.includes('viewBox="0 0 180 124"'));
  assert.ok(icons.SVG_FEATURE_NEEDLE.includes('id="svg-feature-needle"'));
  assert.ok(icons.SVG_FEATURE_NEEDLE.includes('viewBox="0 0 180 124"'));

  assert.ok(tutJs.includes("SVG_FEATURE_SURE"));
  assert.ok(tutJs.includes("SVG_FEATURE_NEEDLE"));
  assert.ok(tutJs.includes("tl-tut-sure-card"));
  assert.ok(tutJs.includes("tl-tut-needle-card"));

  assert.ok(hostUiJs.includes("tl-help-block-sure"));
  assert.ok(hostUiJs.includes("tl-help-block-needle"));
  assert.ok(hostUiJs.includes("tl-help-block-special"));
  assert.ok(hostUiJs.includes("Sicher! (ab 1 Extra)"));
  assert.ok(hostUiJs.includes("Nadelöhr (automatisch)"));
  assert.ok(hostUiJs.includes("Jahr raten (±2 Jahre)"));

  assert.ok(mainCss.includes("#svg-feature-sure *"));
  assert.ok(mainCss.includes("#svg-feature-needle *"));
  assert.ok(tutCss.includes(".tl-tut-sure-card"));
  assert.ok(tutCss.includes(".tl-tut-needle-card"));
  assert.ok(tutCss.includes(".tl-tut-mode-tag.is-sure"));
  assert.ok(tutCss.includes(".tl-tut-mode-tag.is-needle"));
  assert.ok(hostCss.includes(".tl-help-block-sure"));
  assert.ok(hostCss.includes(".tl-help-block-needle"));
  assert.ok(hostCss.includes(".tl-help-block-special"));
});

test("3-Phase Einspruch! UI, consolidated Reveal protocol, GEKLAUT! stamp, formatPossessive, singular Punkt, and clean markup", () => {
  const wm = require("../web/static/wikidata-music.js");
  const html = fs.readFileSync(path.resolve("web/index.html"), "utf8");
  const appJs = fs.readFileSync(path.resolve("web/app.js"), "utf8");
  const mainCss = fs.readFileSync(path.resolve("web/styles.css"), "utf8");

  // stripWikitext handles piped links, # section links, unclosed links, generic sections, and stray brackets
  assert.equal(wm.stripWikitext("[[Ziel|Anzeige]]"), "Anzeige");
  assert.equal(wm.stripWikitext("[[The E.N.D.#I Gotta Feeling]]"), "I Gotta Feeling");
  assert.equal(wm.stripWikitext("[[The E.N.D.#I Gotta Feeling"), "I Gotta Feeling");
  assert.equal(wm.stripWikitext("[[Artikel#]]"), "Artikel");
  assert.equal(wm.stripWikitext("[[Out of the Dark#Coverversionen"), "Out of the Dark");
  assert.equal(wm.stripWikitext("[[Ain’t Nobody#Coverversion von Felix Jaehn feat. Jasmine Thompson"), "Ain’t Nobody");
  assert.equal(wm.stripWikitext("[[Satellite"), "Satellite");
  assert.equal(wm.stripWikitext("KitschKrieg feat. [[Blumengarten (Musikduo)"), "KitschKrieg feat. Blumengarten (Musikduo)");

  // Bundled chart datasets must contain zero raw [[ or ]] Wikipedia link markup in title/artist
  const chartsDir = path.resolve("web/decks/charts");
  for (const file of fs.readdirSync(chartsDir)) {
    if (!file.endsWith(".json")) continue;
    const data = JSON.parse(fs.readFileSync(path.join(chartsDir, file), "utf8"));
    for (const row of (data.tracks || [])) {
      assert.equal(/\[\[|\]\]/.test(String(row[0] || "")), false, `${file} title has wiki markup: ${row[0]}`);
      assert.equal(/\[\[|\]\]/.test(String(row[1] || "")), false, `${file} artist has wiki markup: ${row[1]}`);
    }
  }

  // In-flow 3-zone layout, bottom #thumbDockZone strictly below board panel (0% overlap), Top-Bar own Extra, single violet timer, immediate drop lock-in
  assert.ok(html.includes('id="thumbDockZone"'));
  assert.ok(html.includes('id="spectatorBetOpen"'));
  assert.ok(html.includes('id="spectatorBetPicked"'));
  assert.ok(html.includes('id="boardHeaderMini"'));
  assert.ok(html.includes('id="classicBonusTitle"'));
  assert.ok(html.includes('id="btnRoomMenu" class="topbar-circle-btn topbar-utility-btn topbar-menu-btn hidden"'));
  assert.equal(html.includes('id="btnObjectionLock"'), false, "Separate Einloggen button must be removed (immediate lock-in on drop)");
  assert.equal(html.includes('id="objectionCountdownBadge"'), false, "Duplicate countdown badge must be removed (single Top-Bar timer)");
  assert.equal(html.includes('id="objectionBalancePill"'), false, "Own Extra belongs permanently in Top-Bar rank pill");
  assert.equal(html.includes('id="myExtraPill"'), false, "Board-header Extra pill must be removed");
  assert.ok(!html.includes("★"), "index.html must use inline star SVG instead of literal U+2605");

  assert.ok(appJs.includes("rank-extra-badge"));
  assert.ok(appJs.includes("Live: ${activePlayer.name} (${activePlayer.cardCount}/${state.settings.targetCards})"));
  assert.ok(appJs.includes("Deine (${me.cardCount})"));
  assert.ok(appJs.includes("async function submitImmediateObjection(slotIndex)"));
  assert.equal(appJs.includes("Dein Entwurf"), false, "Intermediate 'Dein Entwurf' draft state must be removed");
  assert.equal(appJs.includes("objectionDraftSlot"), false, "objectionDraftSlot must be removed");
  assert.ok(appJs.includes("Einspruch hier!"));
  assert.ok(appJs.includes("Dein Einspruch"));
  assert.ok(appJs.includes("Loslassen = Einloggen"));
  assert.ok(appJs.includes("Warte auf Auflösung…"));
  assert.ok(appJs.includes("Einspruch wird platziert…"));
  assert.ok(appJs.includes("has-bottom-dock"));
  assert.ok(appJs.includes("Wahl von "));
  assert.ok(appJs.includes("Bereits belegt"));
  assert.ok(appJs.includes("function getPlacementPolicy(state)"));
  assert.ok(appJs.includes("function selectPlacementSlot(slotIdx)"));
  assert.ok(appJs.includes("async function commitPlacementSlot(slotIdx)"));
  assert.ok(appJs.includes("async function handlePlacementDrop(dropSlot, cancelled, isBattleUnloggedDrag)"));
  assert.ok(appJs.includes("selectPlacementSlot(slotIdx);"));
  assert.ok(html.includes('id="btnConfirmCancel"'));
  assert.ok(appJs.includes("const showConfirm = Boolean("));
  assert.ok(appJs.includes("spectatorBetPicked"));
  assert.ok(appJs.includes("is-objection"));
  assert.ok(appJs.includes("Tipp aufgehoben wegen Einspruch"));

  assert.match(mainCss, /--card-w:\s*150px;\s*--card-h:\s*184px;/);
  assert.match(mainCss, /\.era-card\s*\{[^}]*width:\s*var\(--card-w\);[^}]*min-width:\s*var\(--card-w\);[^}]*height:\s*var\(--card-h\);[^}]*flex-shrink:\s*0;/);
  assert.match(mainCss, /\.active-placed-marker\s*\{[^}]*width:\s*var\(--card-w\);[^}]*min-width:\s*var\(--card-w\);[^}]*height:\s*var\(--card-h\);[^}]*flex-shrink:\s*0;/);
  assert.match(mainCss, /\.battle-locked-card\s*\{[^}]*width:\s*var\(--card-w\);[^}]*min-width:\s*var\(--card-w\);[^}]*height:\s*var\(--card-h\);[^}]*flex-shrink:\s*0;/);
  assert.match(mainCss, /\.timeline-track\s*\{[^}]*overflow-x:\s*auto;[^}]*overflow-y:\s*hidden;/);
  assert.match(mainCss, /\.reveal-details\s*>\s*\*\s*\{[^}]*flex-shrink:\s*0;/);
  assert.match(mainCss, /\.reveal-placement-strip\s*\{[^}]*flex-shrink:\s*0;/);
  assert.match(mainCss, /\.timer-fill\.is-objection\s*\{[^}]*background:\s*#6E1B8E;/);
  assert.match(mainCss, /\.thumb-dock-zone\s*\{[^}]*position:\s*static;/);
  assert.match(mainCss, /\.dock-pill\s*\{[^}]*position:\s*static;[^}]*border-radius:\s*999px;/);
  assert.match(mainCss, /body\.is-game-view\s+#viewGame\.has-bottom-dock\s+\.tabletop-stage\s*\{[^}]*margin-bottom:\s*0;/);
  assert.match(mainCss, /#btnFullscreen,\s*#btnRoomMenu,\s*\.topbar-utility-btn,\s*\.topbar-menu-btn\s*\{[^}]*border:\s*1px\s+solid\s+rgba\(32,\s*21,\s*71,\s*0\.1\)\s*!important;/);
  assert.match(mainCss, /\.rank-extra-badge\s*\{[^}]*font-variant-numeric:\s*tabular-nums;/);
  assert.match(mainCss, /\.spectator-switch\s*\{[^}]*height:\s*32px;/);

  // Phase 3 Reveal: violet GEKLAUT! stamp, single consolidated Einsprüche protocol, explicit recipient, tabular-nums
  assert.ok(appJs.includes("<span>GEKLAUT!</span>"));
  assert.ok(appJs.includes('card-outcome-stamp stolen'));
  assert.ok(mainCss.includes(".card-outcome-stamp.stolen"));
  assert.match(mainCss, /\.card-outcome-stamp\.stolen\s*\{[^}]*background:\s*#6E1B8E;/);
  assert.ok(appJs.includes("pl-objection-protocol"));
  assert.ok(appJs.includes("Klaut Karte"));
  assert.ok(appJs.includes("Zu langsam"));
  assert.ok(appJs.includes("Abgeprallt"));
  assert.ok(appJs.includes("Extrapunkte für ${rev.playerName}"));
  assert.match(mainCss, /\.pl-obj-row\s*\{[^}]*flex-shrink:\s*0;[^}]*font-variant-numeric:\s*tabular-nums;/);
  assert.match(mainCss, /\.reveal-details\s*\{[^}]*overflow-y:\s*auto;/);

  // German possessive & singular/plural Extrapunkte helpers
  assert.ok(appJs.includes("function formatPossessive(name)"));
  assert.ok(appJs.includes("function formatBonusPoints(count)"));
  assert.ok(appJs.includes('"+1 Punkt"'));

  // Deterministic speed tie-break (1800ms vs 3400ms on identical winning slot)
  let t = 50_000;
  const eng = new WebGameEngine({ clockNowMs: () => t });
  eng.setActiveDeck({
    id: "deck_obj_speed",
    name: "Speed Test",
    songs: [
      { id: "s1", title: "S1", artist: "A1", year: 1990 },
      { id: "s2", title: "S2", artist: "A2", year: 2000 },
      { id: "s3", title: "S3", artist: "A3", year: 2010 },
      { id: "s4", title: "S4", artist: "A4", year: 1980 },
      { id: "s5", title: "S5", artist: "A5", year: 2018 },
      { id: "s6", title: "S6", artist: "A6", year: 2023 }
    ]
  });
  const jA = eng.joinPlayer("Chris", "#FF4D6D", "🎧");
  const jB = eng.joinPlayer("Tobi", "#3A86FF", "🎸");
  const jC = eng.joinPlayer("Anna", "#06D6A0", "🎹");
  eng.startGame();
  const getP = (id) => eng.state.players.find((p) => p.id === id);
  const pA = getP(jA.id);
  const pB = getP(jB.id);
  const pC = getP(jC.id);
  pA.timeline = [
    { id: "t1", title: "T1", artist: "A", year: 2000 },
    { id: "t2", title: "T2", artist: "A", year: 2012 },
    { id: "t3", title: "T3", artist: "A", year: 2022 }
  ];
  pB.extraPoints = 3;
  pB.bonusPoints = 3;
  pC.extraPoints = 3;
  pC.bonusPoints = 3;
  eng.state.activePlayerIndex = eng.state.players.findIndex((p) => p.id === pA.id);
  eng.state.currentMysterySong = { id: "m1", title: "Mystery", artist: "Artist", year: 2023 };

  try {
    // Chris places wrongly in slot 1 (2000–2012) while 2023 belongs in slot 3 (Nach 2022)
    const placed = eng.placeCard(pA.id, 1);
    assert.equal(placed.ok, true);
    assert.equal(eng.state.phase, "TURN_OBJECTION");
    assert.equal(eng.state.pendingObjection.startedAtMs, 50_000);
    assert.equal(eng.buildClientState(pA.id).objection.claimExtended, false);

    // Anna claims -> active player sees claimExtended=true (for "Einspruch wird platziert…") with zero name/slot leak
    t = 50_500;
    assert.equal(eng.claimObjection(pC.id).ok, true);
    const activeViewAfterClaim = eng.buildClientState(pA.id);
    assert.equal(activeViewAfterClaim.objection.claimExtended, true);
    assert.equal(activeViewAfterClaim.objection.hasActiveClaim, true);
    assert.equal(activeViewAfterClaim.objection.myObjection, null);
    assert.equal(eng.claimObjection(pB.id).ok, true);
    t = 51_800;
    assert.equal(eng.submitObjection(pC.id, 3).ok, true);
    t = 53_400;
    assert.equal(eng.submitObjection(pB.id, 3).ok, true);

    // Both non-active players resolved -> immediately revealed
    assert.equal(eng.state.phase, "TURN_REVEALED");
    const rev = eng.state.reveal;
    assert.equal(rev.objectionOutcome.hadObjections, true);
    assert.equal(rev.objectionOutcome.cost, 2);
    assert.equal(rev.objectionOutcome.stolenByPlayerId, pC.id);
    assert.equal(rev.objectionResults.length, 2);
    assert.equal(rev.objectionResults[0].playerId, pC.id);
    assert.equal(rev.objectionResults[0].outcome, "WON_STEAL");
    assert.equal(rev.objectionResults[0].elapsedMs, 1800);
    assert.equal(rev.objectionResults[1].playerId, pB.id);
    assert.equal(rev.objectionResults[1].outcome, "TOO_SLOW");
    assert.equal(rev.objectionResults[1].elapsedMs, 3400);
    assert.equal(getP(pC.id).extraPoints, 1);
    assert.equal(getP(pB.id).extraPoints, 1);
  } finally {
    eng._stopTimer();
  }
});


