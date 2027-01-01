/**
 * TuneLine Web GameEngine (1:1 JavaScript mirror of Kotlin GameEngine.kt).
 * Authoritative host engine for the static GitHub Pages WebRTC target.
 * STRICT ANTI-SPOILER GUARANTEE: While phase === "TURN_ACTIVE", the current
 * mystery song's title, artist, and year are NEVER included in buildClientState().
 */
(function (root) {
  "use strict";

  const DEFAULT_COLORS = [
    "#FF4D6D", "#3A86FF", "#10B981", "#F59E0B",
    "#8B5CF6", "#EC4899", "#0EA5E9", "#F97316"
  ];
  const DEFAULT_EMOJIS = ["🎧", "🎸", "🎤", "🎹", "🥁", "🎺", "💿", "⭐"];
  const SURE_CHIPS_PER_GAME = 2;

  function eraHexForYear(year) {
    if (year < 1950) return "#E06D53";
    if (year < 1960) return "#00B894";
    if (year < 1970) return "#F59E0B";
    if (year < 1980) return "#F97316";
    if (year < 1990) return "#EC4899";
    if (year < 2000) return "#6366F1";
    if (year < 2010) return "#0EA5E9";
    if (year < 2020) return "#10B981";
    return "#8B5CF6";
  }

  function eraLabelForYear(year) {
    if (year < 1950) return "30er/40er";
    if (year < 1960) return "50er";
    if (year < 1970) return "60er";
    if (year < 1980) return "70er";
    if (year < 1990) return "80er";
    if (year < 2000) return "90er";
    if (year < 2010) return "2000er";
    if (year < 2020) return "2010er";
    return "2020er";
  }

  function isNeedleEyeSlot(timeline, slotIndex) {
    if (!Array.isArray(timeline) || slotIndex == null) return false;
    const idx = Number(slotIndex);
    if (!Number.isInteger(idx) || idx <= 0 || idx >= timeline.length) return false;
    const leftYear = Number(timeline[idx - 1] && timeline[idx - 1].year);
    const rightYear = Number(timeline[idx] && timeline[idx].year);
    if (!Number.isFinite(leftYear) || !Number.isFinite(rightYear)) return false;
    const diff = rightYear - leftYear;
    return diff >= 0 && diff <= 2;
  }

  function computeAutoBonusPoints(record) {
    if (!record) return 0;
    return (record.needleBonusAwarded ? 1 : 0) + (record.sureBonusAwarded ? 1 : 0);
  }

  function computeManualBonusPoints(reveal) {
    if (!reveal) return 0;
    const isHl = !!(reveal.song && String(reveal.song.contentType || "").toUpperCase() === "HEADLINES");
    if (isHl) {
      return reveal.titleBonusAwarded ? 1 : 0;
    }
    return (reveal.titleBonusAwarded ? 1 : 0) +
      (reveal.artistBonusAwarded ? 1 : 0) +
      (reveal.titleBonusAwarded && reveal.artistBonusAwarded ? 1 : 0);
  }

  function computeRevealBonusPoints(reveal) {
    if (!reveal) return 0;
    return computeAutoBonusPoints(reveal) + computeManualBonusPoints(reveal);
  }

  function computeBattleSpeedBonuses(playerCount) {
    if (playerCount <= 1) return [];
    if (playerCount === 2) return [1];
    if (playerCount === 3) return [2, 1];
    return [3, 2, 1];
  }

  function filterSongsByDecades(songs, selectedDecades) {
    if (!selectedDecades || selectedDecades.length === 0) return songs.slice();
    const set = new Set(selectedDecades);
    return songs.filter((song) => {
      const bucket = song.year < 1950 ? 1940 : Math.floor(song.year / 10) * 10;
      return set.has(bucket);
    });
  }

  function shuffleArray(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function randomId(prefix) {
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    let out = "";
    for (let i = 0; i < 8; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return `${prefix}_${out}`;
  }

  function normalizeContentType(raw) {
    return String(raw || "").toUpperCase() === "HEADLINES" ? "HEADLINES" : "MUSIC";
  }

  function normalizeHeadlineBonusMode(raw) {
    return String(raw || "").toUpperCase() === "YEAR_ONLY" ? "YEAR_ONLY" : "YEAR_AND_BONUS";
  }

  function songToClientJson(song) {
    const base = {
      id: song.id,
      title: song.title || song.headline || "",
      artist: song.artist || "",
      year: song.year,
      eraHex: eraHexForYear(song.year),
      eraLabel: eraLabelForYear(song.year)
    };
    if (song.contentType === "HEADLINES") {
      base.contentType = "HEADLINES";
      base.headline = song.headline || song.title || "";
      base.month = Number(song.month) || 1;
      base.monthLabel = song.monthLabel || "";
      base.category = song.category || "POLITICS";
      base.wikiTitle = song.wikiTitle || "";
      base.wikiUrl = song.wikiUrl || "";
    }
    if (typeof song.summary === "string" && song.summary.trim()) {
      base.summary = song.summary.trim();
    }
    return base;
  }

  function defaultSettings() {
    return {
      gameMode: "CLASSIC",
      contentType: "MUSIC",
      headlineBonusMode: "YEAR_AND_BONUS",
      enableBonusMechanics: true,
      targetCards: 10,
      turnDurationSec: 45,
      snippetDurationSec: 30,
      allowActivePlayerBonusCheck: true,
      selectedDecades: [],
      autoPlayOnTurnStart: true
    };
  }

  class WebGameEngine {
    constructor(options = {}) {
      this.onTurnSongChanged = options.onTurnSongChanged || (() => {});
      this.onStateChanged = options.onStateChanged || (() => {});
      this.onSettingsChanged = options.onSettingsChanged || (() => {});
      this.clockNowMs = options.clockNowMs || (() => Date.now());

      this.drawPile = [];
      this.activeDeck = null;
      this.timerInterval = null;
      this.turnDeadlineMs = 0;
      this.turnStartedAtMs = 0;
      this.turnAudioStartedAtMs = 0;

      this.state = {
        phase: "LOBBY",
        activeDeckId: "",
        activeDeckName: "",
        totalSongsInDeck: 0,
        remainingSongsInDeck: 0,
        players: [],
        activePlayerIndex: 0,
        roundNumber: 1,
        currentMysterySong: null,
        pendingSlotIndex: null,
        reveal: null,
        battleSubmissions: {},
        battleReveal: null,
        sureActiveByPlayer: {},
        timer: { enabled: false, totalMs: 0, remainingMs: 0, running: false },
        settings: Object.assign(defaultSettings(), options.initialSettings || {}),
        winnerIds: [],
        wonByTieBreaker: false,
        statusBanner: null,
        stateVersion: 0
      };
    }

    getActivePlayer() {
      return this.state.players[this.state.activePlayerIndex] || null;
    }

    isFinalRound() {
      return this.state.phase !== "LOBBY" &&
        this.state.phase !== "GAME_OVER" &&
        this.state.players.some((p) => p.timeline.length >= this.state.settings.targetCards);
    }

    _commit(patch) {
      Object.assign(this.state, patch);
      this.state.stateVersion += 1;
      this.onStateChanged(this.state);
    }

    _stopTimer() {
      if (this.timerInterval) {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
      }
    }

    setActiveDeck(deck) {
      this.activeDeck = deck;
      const filtered = filterSongsByDecades(deck.songs || [], this.state.settings.selectedDecades);
      this._commit({
        activeDeckId: deck.id,
        activeDeckName: deck.name,
        totalSongsInDeck: filtered.length,
        remainingSongsInDeck: this.state.phase === "LOBBY" ? filtered.length : this.state.remainingSongsInDeck
      });
    }

    updateSettings(newSettings) {
      const merged = Object.assign({}, this.state.settings, newSettings);
      const filteredCount = this.activeDeck
        ? filterSongsByDecades(this.activeDeck.songs || [], merged.selectedDecades).length
        : this.state.totalSongsInDeck;
      this._commit({
        settings: merged,
        totalSongsInDeck: filteredCount,
        remainingSongsInDeck: this.state.phase === "LOBBY" ? filteredCount : this.state.remainingSongsInDeck
      });
      this.onSettingsChanged(merged);
    }

    setGameMode(mode, requesterPlayerId = null) {
      const upper = String(mode || "").toUpperCase();
      if (upper !== "CLASSIC" && upper !== "BATTLE") {
        return { ok: false, error: "Ungültiger Spielmodus." };
      }
      if (this.state.phase !== "LOBBY" && this.state.phase !== "GAME_OVER") {
        return { ok: false, error: "Der Spielmodus kann nur geändert werden, wenn gerade kein Spiel aktiv ist." };
      }
      if (this.state.settings.gameMode === upper) {
        return { ok: true };
      }
      const updated = Object.assign({}, this.state.settings, { gameMode: upper });
      this._commit({ settings: updated });
      this.onSettingsChanged(updated);
      return { ok: true };
    }

    setContentType(contentType, requesterPlayerId = null) {
      const clean = normalizeContentType(contentType);
      if (this.state.phase !== "LOBBY" && this.state.phase !== "GAME_OVER") {
        return { ok: false, error: "Der Inhaltstyp kann nur in der Lobby oder nach Spielende gewechselt werden." };
      }
      if (this.state.settings.contentType === clean) {
        return { ok: true };
      }
      const updated = Object.assign({}, this.state.settings, { contentType: clean });
      this._commit({ settings: updated });
      this.onSettingsChanged(updated);
      return { ok: true };
    }

    isHeadlineMode() {
      return normalizeContentType(this.state.settings.contentType) === "HEADLINES";
    }

    joinPlayer(rawName, avatarColor, avatarEmoji, existingPlayerId = null) {
      const trimmed = String(rawName || "").trim().slice(0, 24);
      const cleanName = trimmed || `Spieler ${this.state.players.length + 1}`;

      if (existingPlayerId) {
        const existing = this.state.players.find((p) => p.id === existingPlayerId);
        if (existing) {
          const nextColor = avatarColor && avatarColor.startsWith("#") ? avatarColor : existing.avatarColor;
          const nextEmoji = avatarEmoji || existing.avatarEmoji;
          if (
            existing.name === cleanName &&
            existing.avatarColor === nextColor &&
            existing.avatarEmoji === nextEmoji &&
            existing.connected === true
          ) {
            return existing;
          }
          const updated = Object.assign({}, existing, {
            name: cleanName,
            avatarColor: nextColor,
            avatarEmoji: nextEmoji,
            connected: true
          });
          this._commit({
            players: this.state.players.map((p) => (p.id === existing.id ? updated : p))
          });
          return updated;
        }
      }

      const byName = this.state.players.find((p) => p.name.toLowerCase() === cleanName.toLowerCase());
      if (byName) {
        if (byName.connected === true) {
          return byName;
        }
        const updated = Object.assign({}, byName, { connected: true });
        this._commit({
          players: this.state.players.map((p) => (p.id === byName.id ? updated : p))
        });
        return updated;
      }

      const idx = this.state.players.length;
      const starterTimeline = (this.state.phase !== "LOBBY" && this.drawPile.length > 0)
        ? [this.drawPile.shift()]
        : [];

      const safeExistingId = (
        typeof existingPlayerId === "string" &&
        /^p_[a-z0-9_]{3,32}$/i.test(existingPlayerId) &&
        !this.state.players.some((p) => p.id === existingPlayerId)
      ) ? existingPlayerId : null;

      const newPlayer = {
        id: safeExistingId || randomId("p"),
        name: cleanName,
        avatarColor: (avatarColor && avatarColor.startsWith("#")) ? avatarColor : DEFAULT_COLORS[idx % DEFAULT_COLORS.length],
        avatarEmoji: avatarEmoji || DEFAULT_EMOJIS[idx % DEFAULT_EMOJIS.length],
        timeline: starterTimeline,
        missedCards: [],
        bonusPoints: 0,
        correctPlacements: 0,
        sureChipsRemaining: SURE_CHIPS_PER_GAME,
        connected: true
      };

      this._commit({
        players: this.state.players.concat([newPlayer]),
        remainingSongsInDeck: this.state.phase === "LOBBY" ? this.state.remainingSongsInDeck : this.drawPile.length
      });
      return newPlayer;
    }

    setPlayerConnected(playerId, connected) {
      if (!playerId) return;
      const target = this.state.players.find((p) => p.id === playerId);
      if (!target || target.connected === connected) return;
      this._commit({
        players: this.state.players.map((p) => (p.id === playerId ? Object.assign({}, p, { connected }) : p))
      });
    }

    removePlayer(playerId) {
      const idx = this.state.players.findIndex((p) => p.id === playerId);
      if (idx < 0) return;
      const remaining = this.state.players.filter((p) => p.id !== playerId);
      const remainingSubs = Object.assign({}, this.state.battleSubmissions);
      delete remainingSubs[playerId];
      const remainingSure = Object.assign({}, this.state.sureActiveByPlayer);
      delete remainingSure[playerId];

      if (remaining.length === 0) {
        this._stopTimer();
        this._commit({
          phase: "LOBBY",
          players: [],
          activePlayerIndex: 0,
          currentMysterySong: null,
          pendingSlotIndex: null,
          reveal: null,
          battleSubmissions: {},
          battleReveal: null,
          sureActiveByPlayer: {},
          timer: { enabled: false, totalMs: 0, remainingMs: 0, running: false },
          winnerIds: [],
          wonByTieBreaker: false,
          statusBanner: null
        });
        this.onTurnSongChanged(null, false);
        return;
      }

      let newActiveIdx = this.state.activePlayerIndex;
      if (idx < this.state.activePlayerIndex) newActiveIdx -= 1;
      else if (idx === this.state.activePlayerIndex) newActiveIdx = newActiveIdx % remaining.length;
      newActiveIdx = Math.max(0, Math.min(newActiveIdx, remaining.length - 1));

      this._commit({
        players: remaining,
        activePlayerIndex: newActiveIdx,
        battleSubmissions: remainingSubs,
        sureActiveByPlayer: remainingSure
      });

      if (
        this.state.settings.gameMode === "BATTLE" &&
        this.state.phase === "TURN_ACTIVE" &&
        remaining.every((p) => !!this.state.battleSubmissions[p.id])
      ) {
        this._stopTimer();
        this._resolveBattleRound(this.state.battleSubmissions, false);
      }
    }

    startGame() {
      if (!this.activeDeck) {
        return { ok: false, error: "Keine Playlist ausgewählt." };
      }
      if (this.state.players.length === 0) {
        return { ok: false, error: "Mindestens 1 Spieler muss in der Lobby sein." };
      }

      const isBattle = this.state.settings.gameMode === "BATTLE";
      const pool = shuffleArray(filterSongsByDecades(this.activeDeck.songs || [], this.state.settings.selectedDecades));
      const isHeadline = this.isHeadlineMode();
      const neededMin = isBattle ? 2 : this.state.players.length + 1;
      if (pool.length < neededMin) {
        const unitLabel = isHeadline ? "Schlagzeilen" : "Songs";
        return {
          ok: false,
          error: `Zu wenige ${unitLabel} im aktiven Filter (${pool.length}). Bitte mehr Jahrzehnte aktivieren.`
        };
      }

      let orderedPlayers;
      let bannerText;
      let totalPoolCount;

      if (isBattle) {
        const sharedStarter = pool.shift();
        orderedPlayers = this.state.players.map((p) => Object.assign({}, p, {
          timeline: [sharedStarter],
          missedCards: [],
          bonusPoints: 0,
          correctPlacements: 0,
          sureChipsRemaining: SURE_CHIPS_PER_GAME
        }));
        bannerText = `Battle-Modus! Alle starten mit ${sharedStarter.year} – sortiert gleichzeitig ein!`;
        totalPoolCount = pool.length + 1;
      } else {
        const initialized = this.state.players.map((p) => {
          const starter = pool.shift();
          return Object.assign({}, p, {
            timeline: [starter],
            missedCards: [],
            bonusPoints: 0,
            correctPlacements: 0,
            sureChipsRemaining: SURE_CHIPS_PER_GAME
          });
        });
        const earliestYear = Math.min.apply(null, initialized.map((p) => p.timeline[0].year));
        const candidates = [];
        initialized.forEach((p, idx) => {
          if (p.timeline[0].year === earliestYear) candidates.push(idx);
        });
        const startIdx = candidates[Math.floor(Math.random() * candidates.length)];
        orderedPlayers = initialized.slice(startIdx).concat(initialized.slice(0, startIdx));
        bannerText = `${orderedPlayers[0].name} beginnt – früheste Startkarte (${earliestYear})!`;
        totalPoolCount = pool.length + orderedPlayers.length;
      }

      const firstMystery = pool.shift();
      this.drawPile = pool;

      this._stopTimer();
      this.turnStartedAtMs = this.clockNowMs();
      this.turnAudioStartedAtMs = isHeadline ? this.turnStartedAtMs : 0;

      const turnSec = this.state.settings.turnDurationSec;
      const timerState = turnSec > 0
        ? { enabled: true, totalMs: turnSec * 1000, remainingMs: turnSec * 1000, running: isHeadline }
        : { enabled: false, totalMs: 0, remainingMs: 0, running: false };

      this._commit({
        phase: "TURN_ACTIVE",
        players: orderedPlayers,
        activePlayerIndex: 0,
        roundNumber: 1,
        currentMysterySong: firstMystery,
        pendingSlotIndex: null,
        reveal: null,
        battleSubmissions: {},
        battleReveal: null,
        sureActiveByPlayer: {},
        remainingSongsInDeck: this.drawPile.length,
        totalSongsInDeck: totalPoolCount,
        timer: timerState,
        winnerIds: [],
        wonByTieBreaker: false,
        statusBanner: bannerText
      });

      if (isHeadline) {
        this.onTurnSongChanged(null, false);
        if (turnSec > 0) this._startTurnTimer(turnSec * 1000);
      } else {
        this.onTurnSongChanged(firstMystery, !!this.state.settings.autoPlayOnTurnStart);
      }
      return { ok: true };
    }

    restartGame() {
      if (this.state.phase !== "GAME_OVER" && this.state.phase !== "LOBBY") {
        return { ok: false, error: "Neustart nur in der Lobby oder nach Spielende möglich." };
      }
      return this.startGame();
    }

    onAudioStartedPlaying(songId) {
      if (this.state.phase !== "TURN_ACTIVE") return;
      if (!songId || !this.state.currentMysterySong || this.state.currentMysterySong.id !== songId) return;

      if (this.turnAudioStartedAtMs === 0) {
        this.turnAudioStartedAtMs = this.clockNowMs();
      }
      if (!this.state.timer.enabled || this.state.timer.running) return;

      const durationToRun = Math.max(1000, this.state.timer.remainingMs);
      this._commit({
        timer: Object.assign({}, this.state.timer, { running: true })
      });
      this._startTurnTimer(durationToRun);
    }

    previewSlot(playerId, slotIndex) {
      if (this.state.phase !== "TURN_ACTIVE") return;
      if (this.state.settings.gameMode === "BATTLE") return;
      const active = this.getActivePlayer();
      if (!active || active.id !== playerId) return;
      const clamped = slotIndex == null
        ? null
        : Math.max(0, Math.min(Number(slotIndex), active.timeline.length));
      if (clamped === this.state.pendingSlotIndex) return;
      this._commit({ pendingSlotIndex: clamped });
    }

    setSureChip(playerId, active) {
      if (this.state.phase !== "TURN_ACTIVE") {
        return { ok: false, error: "Sicher!-Chip kann nur während eines aktiven Zugs gewählt werden." };
      }
      if (this.state.settings.enableBonusMechanics === false) {
        return { ok: false, error: "Nadelöhr- & Sicher!-Boni sind in den Spielregeln deaktiviert." };
      }
      const player = this.state.players.find((p) => p.id === playerId);
      if (!player) {
        return { ok: false, error: "Spieler nicht gefunden." };
      }
      if (this.state.settings.gameMode === "BATTLE") {
        if (this.state.battleSubmissions[playerId]) {
          return { ok: false, error: "Nach dem Einloggen kann der Sicher!-Chip nicht mehr geändert werden." };
        }
      } else {
        const activePlayer = this.getActivePlayer();
        if (!activePlayer || activePlayer.id !== playerId) {
          return { ok: false, error: `Nur ${activePlayer ? activePlayer.name : "der aktive Spieler"} kann den Sicher!-Chip setzen.` };
        }
      }
      const desired = !!active;
      const remaining = typeof player.sureChipsRemaining === "number" ? player.sureChipsRemaining : SURE_CHIPS_PER_GAME;
      if (desired && remaining <= 0) {
        return { ok: false, error: "Keine Sicher!-Chips mehr verfügbar." };
      }
      const current = !!this.state.sureActiveByPlayer[playerId];
      if (current === desired) {
        return { ok: true, active: desired, sureChipsRemaining: remaining };
      }
      const nextMap = Object.assign({}, this.state.sureActiveByPlayer);
      if (desired) nextMap[playerId] = true;
      else delete nextMap[playerId];
      this._commit({ sureActiveByPlayer: nextMap });
      return { ok: true, active: desired, sureChipsRemaining: remaining };
    }

    placeCard(playerId, slotIndex, sureActive = undefined) {
      if (this.state.phase !== "TURN_ACTIVE") {
        return { ok: false, error: "Aktuell kann keine Karte eingeordnet werden." };
      }
      const song = this.state.currentMysterySong;
      if (!song) {
        return { ok: false, error: "Keine aktive Karte." };
      }

      if (typeof sureActive === "boolean" && this.state.settings.enableBonusMechanics !== false) {
        const canApplySure = this.state.settings.gameMode !== "BATTLE" || !this.state.battleSubmissions[playerId];
        if (canApplySure) {
          const sureRes = this.setSureChip(playerId, sureActive);
          if (!sureRes.ok && sureActive) {
            return sureRes;
          }
        }
      }

      if (this.state.settings.gameMode === "BATTLE") {
        const player = this.state.players.find((p) => p.id === playerId);
        if (!player) return { ok: false, error: "Spieler nicht gefunden." };
        const clamped = Math.max(0, Math.min(Number(slotIndex), player.timeline.length));
        const refStart = this.turnAudioStartedAtMs > 0 ? this.turnAudioStartedAtMs : this.turnStartedAtMs;
        const elapsedMs = Math.max(0, this.clockNowMs() - refStart);
        const updatedSubs = Object.assign({}, this.state.battleSubmissions, {
          [playerId]: { playerId, slotIndex: clamped, elapsedMs }
        });

        if (Object.keys(updatedSubs).length >= this.state.players.length) {
          this._stopTimer();
          this._resolveBattleRound(updatedSubs, false);
        } else {
          this._commit({ battleSubmissions: updatedSubs });
        }
        return { ok: true };
      }

      const active = this.getActivePlayer();
      if (!active) return { ok: false, error: "Kein aktiver Spieler." };
      if (active.id !== playerId) {
        return { ok: false, error: `Nur ${active.name} darf diese Karte einordnen.` };
      }

      this._stopTimer();
      this._resolvePlacement(active, song, Number(slotIndex), false);
      return { ok: true };
    }

    unplaceBattleCard(playerId) {
      if (this.state.phase !== "TURN_ACTIVE") {
        return { ok: true };
      }
      if (this.state.settings.gameMode !== "BATTLE") {
        return { ok: true };
      }
      if (!playerId || !this.state.battleSubmissions[playerId]) {
        return { ok: true };
      }
      const updatedSubs = Object.assign({}, this.state.battleSubmissions);
      delete updatedSubs[playerId];
      this._commit({ battleSubmissions: updatedSubs });
      return { ok: true };
    }

    setBonusConfirmation(requesterPlayerId, titleGuessed, artistGuessed) {
      if (this.state.phase !== "TURN_REVEALED") {
        return { ok: false, error: "Extrapunkte können nur nach der Auflösung vergeben werden." };
      }
      const reveal = this.state.reveal;
      if (!reveal) return { ok: false, error: "Keine Auflösung aktiv." };

      if (requesterPlayerId) {
        if (!this.state.settings.allowActivePlayerBonusCheck || requesterPlayerId !== reveal.playerId) {
          return { ok: false, error: "Nur der Host oder der aktive Spieler darf Extrapunkte bestätigen." };
        }
      }

      const isHl = this.isHeadlineMode() || (reveal.song && String(reveal.song.contentType || "").toUpperCase() === "HEADLINES");
      if (isHl && normalizeHeadlineBonusMode(this.state.settings.headlineBonusMode) === "YEAR_ONLY") {
        return { ok: false, error: "Extrapunkte sind im Modus „Nur Einordnen“ deaktiviert." };
      }

      const prevPoints = computeRevealBonusPoints(reveal);
      const updatedReveal = Object.assign({}, reveal, {
        titleBonusAwarded: !!titleGuessed,
        artistBonusAwarded: isHl ? false : !!artistGuessed
      });
      const nextPoints = computeRevealBonusPoints(updatedReveal);
      const delta = nextPoints - prevPoints;

      const updatedPlayers = this.state.players.map((p) => {
        if (p.id === reveal.playerId) {
          return Object.assign({}, p, { bonusPoints: Math.max(0, p.bonusPoints + delta) });
        }
        return p;
      });

      this._commit({
        players: updatedPlayers,
        reveal: updatedReveal
      });
      return { ok: true };
    }

    nextTurn(requesterPlayerId = null) {
      if (this.state.phase !== "TURN_REVEALED") {
        return { ok: false, error: "Aktuell ist kein Zug zur Übergabe bereit." };
      }
      const wasBattleTurn = this.state.battleReveal != null;
      const nextIsBattle = this.state.settings.gameMode === "BATTLE";

      if (wasBattleTurn) {
        if (requesterPlayerId && !this.state.settings.allowActivePlayerBonusCheck) {
          return { ok: false, error: "Nur der Host kann die nächste Runde starten." };
        }
      } else if (requesterPlayerId && this.state.reveal) {
        if (!this.state.settings.allowActivePlayerBonusCheck && requesterPlayerId !== this.state.reveal.playerId) {
          return { ok: false, error: "Nur der Host kann den nächsten Zug starten." };
        }
      }

      const nextIdxClassic = (this.state.activePlayerIndex + 1) % this.state.players.length;
      const roundCompleted = wasBattleTurn || nextIdxClassic === 0;
      const targetReached = this.state.players.some((p) => p.timeline.length >= this.state.settings.targetCards);

      if ((roundCompleted && targetReached) || this.drawPile.length === 0) {
        this._stopTimer();
        const sorted = this.sortLeaderboard(this.state.players);
        const top = sorted[0] || null;
        const atTop = top ? sorted.filter((p) => p.timeline.length === top.timeline.length) : [];
        const winners = top ? atTop.filter((p) => p.bonusPoints === top.bonusPoints).map((p) => p.id) : [];
        const decidedByTie = atTop.length > 1 && winners.length < atTop.length;

        this._commit({
          phase: "GAME_OVER",
          currentMysterySong: null,
          pendingSlotIndex: null,
          battleSubmissions: {},
          sureActiveByPlayer: {},
          timer: { enabled: false, totalMs: 0, remainingMs: 0, running: false },
          winnerIds: winners,
          wonByTieBreaker: decidedByTie,
          statusBanner: null
        });
        this.onTurnSongChanged(null, false);
        return { ok: true };
      }

      this._stopTimer();
      const isHeadline = this.isHeadlineMode();
      this.turnStartedAtMs = this.clockNowMs();
      this.turnAudioStartedAtMs = isHeadline ? this.turnStartedAtMs : 0;

      const nextIdx = (nextIsBattle || wasBattleTurn) ? 0 : nextIdxClassic;
      const nextRound = (nextIsBattle || wasBattleTurn || nextIdxClassic === 0)
        ? this.state.roundNumber + 1
        : this.state.roundNumber;
      const drawn = this.drawPile.shift();
      const turnSec = this.state.settings.turnDurationSec;
      const timerState = turnSec > 0
        ? { enabled: true, totalMs: turnSec * 1000, remainingMs: turnSec * 1000, running: isHeadline }
        : { enabled: false, totalMs: 0, remainingMs: 0, running: false };

      const finalRoundBanner = (!nextIsBattle && targetReached)
        ? "Finale Runde! Alle kommen noch gleich oft dran."
        : null;

      this._commit({
        phase: "TURN_ACTIVE",
        activePlayerIndex: nextIdx,
        roundNumber: nextRound,
        currentMysterySong: drawn,
        pendingSlotIndex: null,
        reveal: null,
        battleSubmissions: {},
        battleReveal: null,
        sureActiveByPlayer: {},
        remainingSongsInDeck: this.drawPile.length,
        timer: timerState,
        statusBanner: finalRoundBanner
      });
      if (isHeadline) {
        this.onTurnSongChanged(null, false);
        if (turnSec > 0) this._startTurnTimer(turnSec * 1000);
      } else {
        this.onTurnSongChanged(drawn, !!this.state.settings.autoPlayOnTurnStart);
      }
      return { ok: true };
    }

    skipCurrentSong(reason = null) {
      if (this.state.phase !== "TURN_ACTIVE") {
        return { ok: false, error: "Kein laufender Zug." };
      }
      const isHeadline = this.isHeadlineMode();
      if (this.drawPile.length === 0) {
        return { ok: false, error: isHeadline ? "Keine weiteren Schlagzeilen im Stapel." : "Keine weiteren Songs im Stapel." };
      }
      this._stopTimer();
      this.turnStartedAtMs = this.clockNowMs();
      this.turnAudioStartedAtMs = isHeadline ? this.turnStartedAtMs : 0;

      const drawn = this.drawPile.shift();
      const turnSec = this.state.settings.turnDurationSec;
      const timerState = turnSec > 0
        ? { enabled: true, totalMs: turnSec * 1000, remainingMs: turnSec * 1000, running: isHeadline }
        : { enabled: false, totalMs: 0, remainingMs: 0, running: false };

      this._commit({
        currentMysterySong: drawn,
        pendingSlotIndex: null,
        battleSubmissions: {},
        sureActiveByPlayer: {},
        remainingSongsInDeck: this.drawPile.length,
        timer: timerState,
        statusBanner: reason || this.state.statusBanner
      });
      if (isHeadline) {
        this.onTurnSongChanged(null, false);
        if (turnSec > 0) this._startTurnTimer(turnSec * 1000);
      } else {
        this.onTurnSongChanged(drawn, true);
      }
      return { ok: true };
    }

    returnToLobby() {
      this._stopTimer();
      this.turnStartedAtMs = 0;
      this.turnAudioStartedAtMs = 0;
      const resetPlayers = this.state.players.map((p) => Object.assign({}, p, {
        timeline: [],
        missedCards: [],
        bonusPoints: 0,
        correctPlacements: 0,
        sureChipsRemaining: SURE_CHIPS_PER_GAME
      }));
      const filteredCount = this.activeDeck
        ? filterSongsByDecades(this.activeDeck.songs || [], this.state.settings.selectedDecades).length
        : this.state.totalSongsInDeck;

      this._commit({
        phase: "LOBBY",
        players: resetPlayers,
        activePlayerIndex: 0,
        roundNumber: 1,
        currentMysterySong: null,
        pendingSlotIndex: null,
        reveal: null,
        battleSubmissions: {},
        battleReveal: null,
        sureActiveByPlayer: {},
        remainingSongsInDeck: filteredCount,
        timer: { enabled: false, totalMs: 0, remainingMs: 0, running: false },
        winnerIds: [],
        wonByTieBreaker: false,
        statusBanner: null
      });
      this.onTurnSongChanged(null, false);
    }

    _startTurnTimer(durationMs) {
      this._stopTimer();
      this.turnDeadlineMs = this.clockNowMs() + durationMs;
      this.timerInterval = setInterval(() => {
        if (this.state.phase !== "TURN_ACTIVE" || !this.state.timer.enabled) {
          this._stopTimer();
          return;
        }
        const rem = Math.max(0, this.turnDeadlineMs - this.clockNowMs());
        if (rem <= 0) {
          this._stopTimer();
          if (this.state.settings.gameMode === "BATTLE") {
            this._resolveBattleRound(this.state.battleSubmissions, true);
          } else {
            const active = this.getActivePlayer();
            const song = this.state.currentMysterySong;
            if (active && song) {
              this._resolvePlacement(active, song, this.state.pendingSlotIndex, true);
            }
          }
        } else {
          this._commit({
            timer: Object.assign({}, this.state.timer, { remainingMs: rem, running: true })
          });
        }
      }, 500);
    }

    _resolveBattleRound(submissions, timedOutMissing) {
      const song = this.state.currentMysterySong;
      if (!song) return;

      const bonusMechanicsOn = this.state.settings.enableBonusMechanics !== false;
      const sureMap = this.state.sureActiveByPlayer || {};

      const evals = this.state.players.map((player, idx) => {
        const sub = submissions[player.id];
        const chipsBefore = typeof player.sureChipsRemaining === "number" ? player.sureChipsRemaining : SURE_CHIPS_PER_GAME;
        const sureChipUsed = bonusMechanicsOn && !!sureMap[player.id] && chipsBefore > 0;
        if (!sub) {
          return {
            player,
            slotIndex: null,
            correct: false,
            timedOut: timedOutMissing,
            elapsedMs: null,
            orderIdx: idx,
            needleBonusAwarded: false,
            sureChipUsed,
            sureBonusAwarded: false,
            sureChipConsumed: sureChipUsed,
            nextSureChips: sureChipUsed ? Math.max(0, chipsBefore - 1) : chipsBefore
          };
        }
        const tl = player.timeline;
        const slot = Math.max(0, Math.min(sub.slotIndex, tl.length));
        const prevYear = slot > 0 ? tl[slot - 1].year : -Infinity;
        const nextYear = slot < tl.length ? tl[slot].year : Infinity;
        const ok = song.year >= prevYear && song.year <= nextYear;
        const needleBonusAwarded = bonusMechanicsOn && ok && isNeedleEyeSlot(tl, slot);
        const sureBonusAwarded = sureChipUsed && ok;
        const sureChipConsumed = sureChipUsed && !ok;
        const nextSureChips = sureChipConsumed ? Math.max(0, chipsBefore - 1) : chipsBefore;
        return {
          player,
          slotIndex: slot,
          correct: ok,
          timedOut: false,
          elapsedMs: sub.elapsedMs,
          orderIdx: idx,
          needleBonusAwarded,
          sureChipUsed,
          sureBonusAwarded,
          sureChipConsumed,
          nextSureChips
        };
      });

      const bonusTable = computeBattleSpeedBonuses(this.state.players.length);
      const correctSorted = evals
        .filter((ev) => ev.correct)
        .sort((a, b) => ((a.elapsedMs ?? Infinity) - (b.elapsedMs ?? Infinity)) || (a.orderIdx - b.orderIdx));

      const speedRankByPlayer = {};
      const speedBonusByPlayer = {};
      correctSorted.forEach((ev, rankIdx) => {
        speedRankByPlayer[ev.player.id] = rankIdx + 1;
        speedBonusByPlayer[ev.player.id] = bonusTable[rankIdx] || 0;
      });

      const totalBonusFor = (ev) =>
        (speedBonusByPlayer[ev.player.id] || 0) +
        (ev.needleBonusAwarded ? 1 : 0) +
        (ev.sureBonusAwarded ? 1 : 0);

      const updatedPlayers = evals.map((ev) => {
        const p = ev.player;
        const earned = totalBonusFor(ev);
        if (ev.correct && ev.slotIndex != null) {
          const nextTl = p.timeline.slice();
          nextTl.splice(ev.slotIndex, 0, song);
          return Object.assign({}, p, {
            timeline: nextTl,
            correctPlacements: p.correctPlacements + 1,
            bonusPoints: p.bonusPoints + earned,
            sureChipsRemaining: ev.nextSureChips
          });
        }
        return Object.assign({}, p, {
          missedCards: p.missedCards.concat([song]),
          sureChipsRemaining: ev.nextSureChips
        });
      });

      const outcomes = evals
        .map((ev) => ({
          playerId: ev.player.id,
          playerName: ev.player.name,
          avatarEmoji: ev.player.avatarEmoji,
          avatarColor: ev.player.avatarColor,
          placedSlotIndex: ev.slotIndex,
          correctPlacement: ev.correct,
          timedOut: ev.timedOut,
          elapsedMs: ev.elapsedMs,
          speedRank: speedRankByPlayer[ev.player.id] ?? null,
          speedBonusPoints: speedBonusByPlayer[ev.player.id] || 0,
          needleBonusAwarded: ev.needleBonusAwarded,
          sureChipUsed: ev.sureChipUsed,
          sureBonusAwarded: ev.sureBonusAwarded,
          sureChipConsumed: ev.sureChipConsumed,
          sureChipsRemaining: ev.nextSureChips,
          bonusPointsEarned: totalBonusFor(ev)
        }))
        .sort((a, b) => {
          if (a.correctPlacement !== b.correctPlacement) return a.correctPlacement ? -1 : 1;
          const ea = a.elapsedMs ?? Infinity;
          const eb = b.elapsedMs ?? Infinity;
          if (ea !== eb) return ea - eb;
          return a.playerName.toLowerCase().localeCompare(b.playerName.toLowerCase());
        });

      this._commit({
        phase: "TURN_REVEALED",
        players: updatedPlayers,
        pendingSlotIndex: null,
        reveal: null,
        battleSubmissions: {},
        sureActiveByPlayer: {},
        battleReveal: { song, outcomes },
        timer: Object.assign({}, this.state.timer, { remainingMs: 0, running: false })
      });
    }

    _resolvePlacement(activePlayer, song, slotIndex, timedOut) {
      const tl = activePlayer.timeline;
      const clamped = slotIndex == null ? null : Math.max(0, Math.min(slotIndex, tl.length));
      let isCorrect = false;
      if (clamped != null) {
        const prevYear = clamped > 0 ? tl[clamped - 1].year : -Infinity;
        const nextYear = clamped < tl.length ? tl[clamped].year : Infinity;
        isCorrect = song.year >= prevYear && song.year <= nextYear;
      }

      const bonusMechanicsOn = this.state.settings.enableBonusMechanics !== false;
      const chipsBefore = typeof activePlayer.sureChipsRemaining === "number" ? activePlayer.sureChipsRemaining : SURE_CHIPS_PER_GAME;
      const needleBonusAwarded = bonusMechanicsOn && isCorrect && isNeedleEyeSlot(tl, clamped);
      const sureChipUsed = bonusMechanicsOn && !!(this.state.sureActiveByPlayer && this.state.sureActiveByPlayer[activePlayer.id]) && chipsBefore > 0;
      const sureBonusAwarded = sureChipUsed && isCorrect;
      const sureChipConsumed = sureChipUsed && !isCorrect;
      const autoBonusPoints = (needleBonusAwarded ? 1 : 0) + (sureBonusAwarded ? 1 : 0);
      const nextSureChips = sureChipConsumed ? Math.max(0, chipsBefore - 1) : chipsBefore;

      const updatedTl = (isCorrect && clamped != null)
        ? tl.slice(0, clamped).concat([song], tl.slice(clamped))
        : tl;

      const reveal = {
        song,
        playerId: activePlayer.id,
        playerName: activePlayer.name,
        placedSlotIndex: clamped,
        correctPlacement: isCorrect,
        timedOut: timedOut && clamped == null,
        titleBonusAwarded: false,
        artistBonusAwarded: false,
        needleBonusAwarded,
        sureChipUsed,
        sureBonusAwarded,
        sureChipConsumed,
        insertedAtIndex: isCorrect ? clamped : null
      };

      const updatedPlayers = this.state.players.map((p) => {
        if (p.id === activePlayer.id) {
          return Object.assign({}, p, {
            timeline: updatedTl,
            missedCards: isCorrect ? p.missedCards : p.missedCards.concat([song]),
            correctPlacements: p.correctPlacements + (isCorrect ? 1 : 0),
            bonusPoints: p.bonusPoints + autoBonusPoints,
            sureChipsRemaining: nextSureChips
          });
        }
        return p;
      });

      this._commit({
        phase: "TURN_REVEALED",
        players: updatedPlayers,
        pendingSlotIndex: null,
        reveal,
        battleReveal: null,
        sureActiveByPlayer: {},
        timer: Object.assign({}, this.state.timer, { remainingMs: 0, running: false })
      });
    }

    sortLeaderboard(players) {
      return players.slice().sort((a, b) => {
        if (b.timeline.length !== a.timeline.length) return b.timeline.length - a.timeline.length;
        if (b.bonusPoints !== a.bonusPoints) return b.bonusPoints - a.bonusPoints;
        return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
      });
    }

    getNextTurnPreview() {
      const st = this.state;
      if (st.phase !== "TURN_REVEALED" || st.players.length === 0) return null;
      const wasBattleTurn = st.battleReveal != null;
      const nextIdxClassic = (st.activePlayerIndex + 1) % st.players.length;
      const roundCompleted = wasBattleTurn || nextIdxClassic === 0;
      const targetReached = st.players.some((p) => p.timeline.length >= st.settings.targetCards);
      const gameEndsNext = (roundCompleted && targetReached) || st.remainingSongsInDeck <= 0;
      if (gameEndsNext) {
        return { gameEndsNext: true, nextGameMode: st.settings.gameMode, nextPlayer: null };
      }
      if (st.settings.gameMode === "BATTLE") {
        return { gameEndsNext: false, nextGameMode: "BATTLE", nextPlayer: null };
      }
      const nextIdx = wasBattleTurn ? 0 : nextIdxClassic;
      return { gameEndsNext: false, nextGameMode: "CLASSIC", nextPlayer: st.players[nextIdx] || null };
    }

    buildClientState(viewerPlayerId, audioState) {
      const st = this.state;
      const active = this.getActivePlayer();
      const nextPreview = this.getNextTurnPreview();
      const mySub = viewerPlayerId ? (st.battleSubmissions[viewerPlayerId] || null) : null;
      const audio = audioState || { status: "IDLE", positionMs: 0, durationMs: 0, errorMessage: null };

      const contentType = normalizeContentType(st.settings.contentType);
      const isHeadline = contentType === "HEADLINES";
      const headlineBonusMode = normalizeHeadlineBonusMode(st.settings.headlineBonusMode);

      // STRICT ANTI-SPOILER: In TURN_ACTIVE, headline mysteryCard carries ONLY headline text.
      // year, month, monthLabel, category, wikiTitle, and wikiUrl are NEVER exposed before TURN_REVEALED.
      const mysteryCard = (st.phase === "TURN_ACTIVE" && st.currentMysterySong && isHeadline)
        ? {
            id: `hl_turn_${st.roundNumber}_${st.activePlayerIndex}`,
            contentType: "HEADLINES",
            headline: st.currentMysterySong.headline || st.currentMysterySong.title || "",
            categoryHintHidden: true
          }
        : null;

      return {
        version: st.stateVersion,
        phase: st.phase,
        gameMode: st.settings.gameMode,
        contentType,
        canSwitchMode: st.phase === "LOBBY" || st.phase === "GAME_OVER",
        activeDeckId: st.activeDeckId,
        activeDeckName: st.activeDeckName,
        activeDeckCategory: this.activeDeck ? (this.activeDeck.category || null) : null,
        activeDeckSubtitle: this.activeDeck ? (this.activeDeck.subtitle || "") : "",
        activeDeckAccentHex: this.activeDeck ? (this.activeDeck.accentHex || "#FF4D6D") : "#FF4D6D",
        totalSongsInDeck: st.totalSongsInDeck,
        remainingSongsInDeck: st.remainingSongsInDeck,
        roundNumber: st.roundNumber,
        isFinalRound: this.isFinalRound(),
        statusBanner: st.statusBanner || null,
        wonByTieBreaker: st.wonByTieBreaker,
        activePlayerId: active ? active.id : null,
        activePlayerName: active ? active.name : null,
        pendingSlotIndex: st.pendingSlotIndex,
        mysteryCardReady: st.phase === "TURN_ACTIVE" && st.currentMysterySong != null,
        mysteryCard,
        nextUp: nextPreview ? {
          gameEndsNext: nextPreview.gameEndsNext,
          nextGameMode: nextPreview.nextGameMode,
          playerId: nextPreview.nextPlayer ? nextPreview.nextPlayer.id : null,
          playerName: nextPreview.nextPlayer ? nextPreview.nextPlayer.name : null,
          avatarEmoji: nextPreview.nextPlayer ? nextPreview.nextPlayer.avatarEmoji : null,
          avatarColor: nextPreview.nextPlayer ? nextPreview.nextPlayer.avatarColor : null
        } : null,
        settings: {
          gameMode: st.settings.gameMode,
          contentType,
          headlineBonusMode,
          enableBonusMechanics: st.settings.enableBonusMechanics !== false,
          targetCards: st.settings.targetCards,
          turnDurationSec: st.settings.turnDurationSec,
          snippetDurationSec: st.settings.snippetDurationSec,
          allowActivePlayerBonusCheck: st.settings.allowActivePlayerBonusCheck,
          selectedDecades: (st.settings.selectedDecades || []).slice(),
          autoPlayOnTurnStart: !!st.settings.autoPlayOnTurnStart
        },
        battle: {
          submittedPlayerIds: Object.keys(st.battleSubmissions),
          submittedCount: Object.keys(st.battleSubmissions).length,
          totalPlayers: st.players.length,
          mySubmitted: mySub != null,
          mySubmittedSlot: mySub ? mySub.slotIndex : null,
          myElapsedMs: mySub ? mySub.elapsedMs : null,
          mySureActive: st.phase === "TURN_ACTIVE" && viewerPlayerId ? !!(st.sureActiveByPlayer && st.sureActiveByPlayer[viewerPlayerId]) : false
        },
        timer: {
          enabled: st.timer.enabled,
          totalMs: st.timer.totalMs,
          remainingMs: st.timer.remainingMs,
          running: st.timer.running,
          serverNowMs: this.clockNowMs()
        },
        audio: isHeadline
          ? {
              status: "IDLE",
              positionMs: 0,
              durationMs: 0,
              errorMessage: null,
              previewUrl: null,
              trackToken: 0,
              replaySeq: 0
            }
          : {
              status: audio.status || "IDLE",
              positionMs: audio.positionMs || 0,
              durationMs: audio.durationMs || 0,
              errorMessage: audio.errorMessage || null,
              previewUrl: (st.phase === "TURN_ACTIVE" || st.phase === "TURN_REVEALED")
                ? (typeof audio.previewUrl === "string" && /^https?:\/\//i.test(audio.previewUrl) ? audio.previewUrl : null)
                : null,
              trackToken: Number(audio.trackToken) || 0,
              replaySeq: Number(audio.replaySeq) || 0
            },
        players: st.players.map((p) => {
          const isOwnSure = !!(st.sureActiveByPlayer && st.sureActiveByPlayer[p.id]);
          const visibleSureActive = st.phase !== "TURN_ACTIVE"
            ? false
            : (st.settings.gameMode === "BATTLE"
                ? (p.id === viewerPlayerId ? isOwnSure : false)
                : (active != null && p.id === active.id ? isOwnSure : false));
          return {
            id: p.id,
            name: p.name,
            avatarColor: p.avatarColor,
            avatarEmoji: p.avatarEmoji,
            bonusPoints: p.bonusPoints,
            sureChipsRemaining: typeof p.sureChipsRemaining === "number" ? p.sureChipsRemaining : SURE_CHIPS_PER_GAME,
            sureActive: visibleSureActive,
            cardCount: p.timeline.length,
            missedCount: p.missedCards.length,
            connected: p.connected,
            isActive: st.settings.gameMode === "CLASSIC" && active != null && p.id === active.id,
            battleSubmitted: !!st.battleSubmissions[p.id],
            isMe: p.id === viewerPlayerId,
            timeline: p.timeline.map(songToClientJson),
            missedCards: st.phase === "GAME_OVER" ? p.missedCards.map(songToClientJson) : []
          };
        }),
        leaderboardOrder: this.sortLeaderboard(st.players).map((p) => p.id),
        winnerIds: st.winnerIds.slice(),
        reveal: (st.phase === "TURN_REVEALED" && st.reveal) ? {
          song: songToClientJson(st.reveal.song),
          playerId: st.reveal.playerId,
          playerName: st.reveal.playerName,
          placedSlotIndex: st.reveal.placedSlotIndex,
          correctPlacement: st.reveal.correctPlacement,
          timedOut: st.reveal.timedOut,
          titleBonusAwarded: st.reveal.titleBonusAwarded,
          artistBonusAwarded: st.reveal.artistBonusAwarded,
          needleBonusAwarded: !!st.reveal.needleBonusAwarded,
          sureChipUsed: !!st.reveal.sureChipUsed,
          sureBonusAwarded: !!st.reveal.sureBonusAwarded,
          sureChipConsumed: !!st.reveal.sureChipConsumed,
          autoBonusPoints: computeAutoBonusPoints(st.reveal),
          manualBonusPoints: computeManualBonusPoints(st.reveal),
          bonusPointsEarned: computeRevealBonusPoints(st.reveal),
          insertedAtIndex: st.reveal.insertedAtIndex
        } : null,
        battleReveal: (st.phase === "TURN_REVEALED" && st.battleReveal) ? {
          song: songToClientJson(st.battleReveal.song),
          outcomes: st.battleReveal.outcomes
        } : null
      };
    }

    /**
     * Unified RPC handler mirroring LocalWebServer.kt /api/* endpoints 1:1.
     */
    handleRpc(path, body, audioController) {
      const req = body || {};
      switch (path) {
        case "/api/join": {
          const p = this.joinPlayer(req.name, req.avatarColor, req.avatarEmoji, req.playerId || null);
          return {
            ok: true,
            playerId: p.id,
            name: p.name,
            state: this.buildClientState(p.id, audioController ? audioController.state : null)
          };
        }
        case "/api/start":
          return this.startGame();
        case "/api/preview":
          if (req.playerId) this.previewSlot(req.playerId, req.slotIndex);
          return { ok: true };
        case "/api/sure":
          return this.setSureChip(req.playerId, !!req.active);
        case "/api/place":
          return this.placeCard(
            req.playerId,
            req.slotIndex,
            typeof req.sureActive === "boolean" ? req.sureActive : undefined
          );
        case "/api/unplace":
          return this.unplaceBattleCard(req.playerId);
        case "/api/bonus":
          return this.setBonusConfirmation(req.playerId || null, !!req.titleGuessed, !!req.artistGuessed);
        case "/api/next":
          return this.nextTurn(req.playerId || null);
        case "/api/mode":
          return this.setGameMode(req.mode, req.playerId || null);
        case "/api/content-type":
          return this.setContentType(req.contentType, req.playerId || null);
        case "/api/play-again":
          return this.restartGame();
        case "/api/restart":
          this.returnToLobby();
          return { ok: true };
        case "/api/audio/toggle":
          if (!this.isHeadlineMode() && audioController) audioController.togglePlayPause();
          return { ok: true };
        case "/api/audio/replay":
          if (!this.isHeadlineMode() && audioController) audioController.replay();
          return { ok: true };
        default:
          return { ok: false, error: `Unbekannte Aktion: ${path}` };
      }
    }
  }

  const exported = {
    WebGameEngine,
    SURE_CHIPS_PER_GAME,
    isNeedleEyeSlot,
    eraHexForYear,
    eraLabelForYear,
    computeBattleSpeedBonuses,
    filterSongsByDecades,
    defaultSettings
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  } else {
    root.TuneLineEngine = exported;
  }
})(typeof window !== "undefined" ? window : globalThis);
