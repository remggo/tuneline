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
  const OBJECTION_COST = 2;
  const OBJECTION_WINDOW_MS = 5000;
  const OBJECTION_CLAIM_EXTEND_MS = 8000;
  const SPECIAL_INTRO_MS = 1900;
  const SPECIAL_TOLERANCE_YEARS = 2;
  const EXACT_YEAR_PHRASES = [
    "Auf das Jahr genau getroffen!",
    "Absolutes Zeitgefühl!",
    "Punktlandung auf ±0!",
    "Messerscharfes Zeitgefühl!"
  ];

  function getExtraPoints(player) {
    if (!player) return 0;
    const raw = typeof player.extraPoints === "number" ? player.extraPoints : player.bonusPoints;
    return Math.max(0, Number(raw) || 0);
  }

  function withExtraPoints(player, nextValue) {
    const clamped = Math.max(0, Number(nextValue) || 0);
    return Object.assign({}, player, {
      extraPoints: clamped,
      bonusPoints: clamped
    });
  }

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

  function formatInterval(leftYear, rightYear, timedOut = false) {
    if (timedOut) return "Zeit abgelaufen";
    const hasLeft = leftYear != null && Number.isFinite(Number(leftYear));
    const hasRight = rightYear != null && Number.isFinite(Number(rightYear));
    if (hasLeft && hasRight) return `${Number(leftYear)} – ${Number(rightYear)}`;
    if (!hasLeft && hasRight) return `Vor ${Number(rightYear)}`;
    if (hasLeft && !hasRight) return `Nach ${Number(leftYear)}`;
    return "Zeit abgelaufen";
  }

  function computePlacementContext(timelineBefore, chosenSlotIndex, actualYear) {
    const tl = Array.isArray(timelineBefore) ? timelineBefore : [];
    const year = Number(actualYear);

    const validSlots = [];
    for (let s = 0; s <= tl.length; s++) {
      const prevY = s > 0 ? Number(tl[s - 1].year) : -Infinity;
      const nextY = s < tl.length ? Number(tl[s].year) : Infinity;
      if (year >= prevY && year <= nextY) {
        validSlots.push(s);
      }
    }

    const clamped = (chosenSlotIndex == null || !Number.isFinite(Number(chosenSlotIndex)))
      ? null
      : Math.max(0, Math.min(Number(chosenSlotIndex), tl.length));

    let bestCorrectSlot = validSlots.length > 0 ? validSlots[0] : 0;
    if (clamped != null && validSlots.length > 1) {
      bestCorrectSlot = validSlots.reduce((best, cand) =>
        Math.abs(cand - clamped) < Math.abs(best - clamped) ? cand : best
      , validSlots[0]);
    }
    const correctLeftYear = bestCorrectSlot > 0 ? Number(tl[bestCorrectSlot - 1].year) : null;
    const correctRightYear = bestCorrectSlot < tl.length ? Number(tl[bestCorrectSlot].year) : null;

    if (clamped == null) {
      return {
        chosenSlotIndex: null,
        leftNeighborYear: null,
        rightNeighborYear: null,
        slotGapWidth: null,
        isCorrect: false,
        actualYear: year,
        yearDelta: null,
        correctLeftYear,
        correctRightYear
      };
    }

    const leftNeighborYear = clamped > 0 ? Number(tl[clamped - 1].year) : null;
    const rightNeighborYear = clamped < tl.length ? Number(tl[clamped].year) : null;
    const slotGapWidth = (leftNeighborYear != null && rightNeighborYear != null)
      ? (rightNeighborYear - leftNeighborYear)
      : null;
    const isCorrect = (leftNeighborYear == null || year >= leftNeighborYear) &&
      (rightNeighborYear == null || year <= rightNeighborYear);

    let yearDelta = 0;
    if (!isCorrect) {
      if (leftNeighborYear != null && year < leftNeighborYear) {
        yearDelta = year - leftNeighborYear;
      } else if (rightNeighborYear != null && year > rightNeighborYear) {
        yearDelta = year - rightNeighborYear;
      }
    }

    return {
      chosenSlotIndex: clamped,
      leftNeighborYear,
      rightNeighborYear,
      slotGapWidth,
      isCorrect,
      actualYear: year,
      yearDelta,
      correctLeftYear: isCorrect ? leftNeighborYear : correctLeftYear,
      correctRightYear: isCorrect ? rightNeighborYear : correctRightYear
    };
  }

  const REACTION_PRIORITY = [
    "OBJECTION_STEAL",
    "BATTLE_BLACKOUT",
    "SURE_FAIL",
    "SURE_WIN",
    "OBJECTION_BLOCKED",
    "TIMEOUT",
    "NEEDLE_HIT",
    "DOUBTERS_PROVEN_WRONG",
    "HOT_STREAK",
    "NEAR_MISS",
    "WAY_OFF",
    "STANDARD_HIT",
    "STANDARD_MISS"
  ];

  const REACTION_SVG_BY_TYPE = {
    OBJECTION_STEAL: "svg-react-steal",
    BATTLE_BLACKOUT: "svg-react-far",
    SURE_FAIL: "svg-react-sure-fail",
    SURE_WIN: "svg-react-sure-win",
    OBJECTION_BLOCKED: "svg-react-needle",
    TIMEOUT: "svg-react-timeout",
    NEEDLE_HIT: "svg-react-needle",
    DOUBTERS_PROVEN_WRONG: "svg-react-sure-win",
    HOT_STREAK: "svg-react-sure-win",
    NEAR_MISS: "svg-react-close",
    WAY_OFF: "svg-react-far",
    STANDARD_HIT: "svg-react-needle",
    STANDARD_MISS: "svg-react-close"
  };

  const REACTION_POOLS = {
    OBJECTION_STEAL: [
      "Weggeschnappt!",
      "Frech geklaut, {name}!",
      "Eiskalter Einspruch!",
      "Danke für die Vorlage!"
    ],
    BATTLE_BLACKOUT: [
      "Kollektiver Blackout!",
      "Keiner hatte einen Plan!",
      "Alle komplett daneben!"
    ],
    SURE_FAIL: [
      "Hochmut kommt vor dem Fall!",
      "Verzockt – 1 Extra weg!",
      "Ganz sicher… daneben!"
    ],
    SURE_WIN: [
      "Eiskalt abgeliefert!",
      "Nerven aus Stahl!",
      "Ansage gehalten!",
      "Zocken belohnt!"
    ],
    OBJECTION_BLOCKED: [
      "Einspruch abgeprallt!",
      "Netter Versuch!",
      "Nichts zu holen!"
    ],
    TIMEOUT: [
      "Zu lange gegrübelt!",
      "Die Zeit ist um!",
      "Knapp zu spät!"
    ],
    NEEDLE_HIT: [
      "Millimeterarbeit!",
      "Direkt durchs Nadelöhr!",
      "Chirurgisch platziert!",
      "Punktlandung!"
    ],
    DOUBTERS_PROVEN_WRONG: [
      "Alle Zweifler verstummt!",
      "Gegen alle Wetten!",
      "Allen bewiesen!"
    ],
    HOT_STREAK: [
      "{streak} in Folge – unaufhaltbar!",
      "Auf Betriebstemperatur!",
      "Was für ein Lauf!"
    ],
    NEAR_MISS: [
      "Autsch – nur {delta} J. vorbei!",
      "Sooo knapp daneben!",
      "Fast schon gemein!"
    ],
    WAY_OFF: [
      "Anderes Jahrzehnt, anderes Universum!",
      "Zeitmaschine leicht verstellt!",
      "Mutige Theorie ({delta} J. weg)!",
      "Knapp… um {delta} Jahre!"
    ],
    STANDARD_HIT: [
      "Sauber eingeordnet!",
      "Sitzt perfekt!",
      "Starkes Zeitgefühl!"
    ],
    STANDARD_MISS: [
      "Leider {delta} J. daneben!",
      "Knapp verschätzt!",
      "Nächster Versuch sitzt!"
    ]
  };

  function pickReactionType(ctx) {
    if (!ctx) return "STANDARD_MISS";
    if (ctx.objectionStolen) return "OBJECTION_STEAL";
    if (ctx.battleBlackout) return "BATTLE_BLACKOUT";
    if (ctx.sureFailed) return "SURE_FAIL";
    if (ctx.sureWon) return "SURE_WIN";
    if (ctx.objectionBlocked) return "OBJECTION_BLOCKED";
    if (ctx.timedOut) return "TIMEOUT";
    if (ctx.needleHit) return "NEEDLE_HIT";
    if (ctx.doubtersProvenWrong) return "DOUBTERS_PROVEN_WRONG";
    if (ctx.hotStreak) return "HOT_STREAK";
    if (!ctx.isCorrect && ctx.absDelta != null && ctx.absDelta > 0 && ctx.absDelta <= 2) return "NEAR_MISS";
    if (!ctx.isCorrect && ctx.absDelta != null && ctx.absDelta >= 15) return "WAY_OFF";
    if (ctx.isCorrect) return "STANDARD_HIT";
    return "STANDARD_MISS";
  }

  function formatReactionComment(template, vars = {}) {
    return String(template || "")
      .replace(/\{name\}/g, String(vars.name || ""))
      .replace(/\{delta\}/g, String(vars.delta != null ? Math.abs(Number(vars.delta)) : 0))
      .replace(/\{streak\}/g, String(vars.streak != null ? Number(vars.streak) : 3));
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

  function normalizeSpecialRoundMode(raw) {
    const upper = String(raw || "").toUpperCase();
    if (upper === "EVERY_5" || upper === "OFF" || upper === "RANDOM") return upper;
    return "RANDOM";
  }

  function insertSortedByYear(timeline, card) {
    const tl = Array.isArray(timeline) ? timeline.slice() : [];
    const targetYear = Number(card && card.year);
    let insertAt = tl.length;
    for (let i = 0; i < tl.length; i++) {
      if (targetYear < Number(tl[i].year)) {
        insertAt = i;
        break;
      }
    }
    tl.splice(insertAt, 0, card);
    return { timeline: tl, insertedAtIndex: insertAt };
  }

  /**
   * Computes slider year bounds exclusively from active decade filters and deck metadata
   * (NEVER from the current mystery card's year) to preserve strict anti-spoiler guarantees.
   */
  function computeSpecialYearBounds(selectedDecades, deckSongs) {
    const currentYear = Math.max(2026, new Date().getFullYear());
    const validDecades = Array.isArray(selectedDecades)
      ? selectedDecades.map((d) => Number(d)).filter((d) => Number.isFinite(d) && d >= 1800 && d <= currentYear)
      : [];

    let deckMinYear = null;
    let deckMaxYear = null;
    if (Array.isArray(deckSongs) && deckSongs.length > 0) {
      for (let i = 0; i < deckSongs.length; i++) {
        const y = Number(deckSongs[i] && deckSongs[i].year);
        if (!Number.isFinite(y) || y < 1800 || y > currentYear + 1) continue;
        if (deckMinYear === null || y < deckMinYear) deckMinYear = y;
        if (deckMaxYear === null || y > deckMaxYear) deckMaxYear = y;
      }
    }

    let minYear = 1950;
    let maxYear = currentYear;

    if (validDecades.length > 0) {
      const minDec = Math.min.apply(null, validDecades);
      const maxDec = Math.max.apply(null, validDecades);
      if (minDec <= 1940) {
        minYear = deckMinYear != null && deckMinYear < 1940
          ? Math.max(1800, Math.floor(deckMinYear / 10) * 10)
          : 1900;
      } else {
        minYear = minDec;
      }
      maxYear = Math.min(currentYear, maxDec + 9);
      if (maxYear < minYear + 9) {
        maxYear = Math.min(currentYear, minYear + 9);
      }
    } else {
      if (deckMinYear != null && deckMinYear < 1950) {
        minYear = Math.max(1800, Math.floor(deckMinYear / 10) * 10);
      }
      if (deckMaxYear != null && deckMaxYear > maxYear) {
        maxYear = Math.min(currentYear + 1, deckMaxYear);
      }
    }

    if (minYear >= maxYear) {
      minYear = Math.max(1900, maxYear - 20);
    }
    const initialYear = Math.round((minYear + maxYear) / 2);
    return { minYear, maxYear, initialYear };
  }

  /**
   * Pure host-authoritative trigger helper for "Sonderrunde: Jahr raten (±2 Jahre)".
   * Supports both Battle mode (between rounds, never round 1, 2-round cooldown, guaranteed >= 1)
   * and Classic mode (strictly at full cycle boundaries so all players get equal regular turns).
   */
  function shouldTriggerBattleSpecialRound(ctx) {
    if (!ctx) return false;
    const mode = normalizeSpecialRoundMode(ctx.mode);
    if (mode === "OFF" || ctx.isGameEnding) return false;

    const gameMode = String(ctx.gameMode || "BATTLE").toUpperCase() === "CLASSIC" ? "CLASSIC" : "BATTLE";
    const targetCards = Math.max(2, Number(ctx.targetCards) || 10);
    const maxTimelineLen = Math.max(0, Number(ctx.maxTimelineLen) || 0);
    const triggeredCount = Math.max(0, Number(ctx.specialRoundsTriggeredCount) || 0);
    const rand = typeof ctx.randomValue === "number" && Number.isFinite(ctx.randomValue)
      ? ctx.randomValue
      : Math.random();

    if (gameMode === "CLASSIC") {
      // Classic fairness: ONLY trigger between full cycles when every player has taken equal turns.
      if (!ctx.isCycleBoundary) return false;
      const cyclesCompleted = Math.max(0, Number(ctx.cyclesCompleted) || 0);
      if (cyclesCompleted < 1) return false;
      if (maxTimelineLen >= targetCards) return false;

      if (mode === "EVERY_5") {
        return cyclesCompleted % 5 === 0;
      }

      const cyclesSinceLast = Math.max(0, Number(ctx.cyclesSinceLastSpecial) || 0);
      // Cooldown: at least 2 full regular cycles between special rounds
      if (triggeredCount > 0 && cyclesSinceLast < 2) return false;

      // Guarantee at least 1 special round per Classic game before it ends
      const classicGuaranteeCycle = Math.max(3, Math.min(5, targetCards - 2));
      if (triggeredCount === 0 && (maxTimelineLen >= targetCards - 2 || cyclesCompleted >= classicGuaranteeCycle)) {
        return true;
      }

      const dryCycles = Math.max(1, cyclesSinceLast);
      const chance = Math.min(0.65, 0.25 + (dryCycles - 1) * 0.12);
      return rand < chance;
    }

    // BATTLE mode
    const upcomingRound = Math.max(1, Number(ctx.roundNumber) || 1);
    if (upcomingRound < 2) return false;
    if (maxTimelineLen >= targetCards) return false;

    if (mode === "EVERY_5") {
      return upcomingRound % 5 === 0;
    }

    const roundsSinceLast = Math.max(0, Number(ctx.roundsSinceLastSpecial) || 0);
    // Cooldown: at least 2 regular Battle rounds between special rounds
    if (triggeredCount > 0 && roundsSinceLast < 2) return false;

    // Guarantee at least 1 special round per Battle game
    const battleGuaranteeRound = Math.max(4, Math.min(6, targetCards - 2));
    if (triggeredCount === 0 && (maxTimelineLen >= targetCards - 2 || upcomingRound >= battleGuaranteeRound)) {
      return true;
    }

    // Dynamic pity curve: 20% -> 30% -> 40% -> 50% -> 60%
    const dryRounds = Math.max(1, roundsSinceLast);
    const chance = Math.min(0.60, 0.20 + (dryRounds - 1) * 0.10);
    return rand < chance;
  }

  function cleanWikiMarkup(raw) {
    let s = String(raw || "");
    if (!s || (!s.includes("[[") && !s.includes("]]"))) return s;
    const genericSectionRe = /^(coverversion(en)?(\s+von\b.*)?|trivia|mitglieder|besetzung|rezeption|hintergrund|entstehung|musikvideo|geschichte|diskografie|chartplatzierungen|veröffentlichung|handlung|version\s+(von|aus|mit)\b.*|.*coverversion)$/i;
    const resolveTarget = (target) => {
      const t = String(target || "").trim();
      const hashIdx = t.indexOf("#");
      if (hashIdx === -1) return t;
      const article = t.slice(0, hashIdx).trim();
      const section = t.slice(hashIdx + 1).trim();
      if (section && !genericSectionRe.test(section)) return section;
      return article || section;
    };
    const unwrapInner = (inner) => {
      const pipeIdx = String(inner || "").indexOf("|");
      if (pipeIdx !== -1) {
        const label = inner.slice(pipeIdx + 1).trim();
        return label || resolveTarget(inner.slice(0, pipeIdx));
      }
      return resolveTarget(inner);
    };
    s = s.replace(/\[\[([^\]]+)\]\]/g, (_m, inner) => unwrapInner(inner));
    s = s.replace(/\[\[([^\]]+)$/g, (_m, inner) => unwrapInner(inner));
    s = s.replace(/\[\[|\]\]/g, "");
    return s.replace(/\s+/g, " ").trim();
  }

  function songToClientJson(song) {
    const base = {
      id: song.id,
      title: cleanWikiMarkup(song.title || song.headline || ""),
      artist: cleanWikiMarkup(song.artist || ""),
      year: song.year,
      eraHex: eraHexForYear(song.year),
      eraLabel: eraLabelForYear(song.year)
    };
    if (song.contentType === "HEADLINES") {
      base.contentType = "HEADLINES";
      base.headline = cleanWikiMarkup(song.headline || song.title || "");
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
      battleSpecialRoundMode: "RANDOM",
      enableBonusMechanics: true,
      objectionEnabled: true,
      spectatorBetsEnabled: true,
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
      this.randomFn = typeof options.randomFn === "function" ? options.randomFn : (() => Math.random());
      this.objectionWindowMs = Number(options.objectionWindowMs) > 0
        ? Number(options.objectionWindowMs)
        : OBJECTION_WINDOW_MS;
      this.specialIntroMs = Number(options.specialIntroMs) > 0
        ? Number(options.specialIntroMs)
        : SPECIAL_INTRO_MS;

      this.drawPile = [];
      this.activeDeck = null;
      this.timerInterval = null;
      this.specialIntroTimer = null;
      this.turnDeadlineMs = 0;
      this.turnStartedAtMs = 0;
      this.turnAudioStartedAtMs = 0;
      this._lastCommentIndexByType = {};
      this._lastExactPhraseIdx = -1;
      this.specialRoundsTriggeredCount = 0;
      this.roundsSinceLastSpecial = 0;
      this.classicCyclesCompleted = 0;
      this.classicCyclesSinceLastSpecial = 0;
      this.specialRoundSeq = 0;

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
        pendingObjection: null,
        spectatorBets: {},
        reveal: null,
        battleSubmissions: {},
        battleReveal: null,
        specialRound: null,
        specialReveal: null,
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

    _clearSpecialIntroTimer() {
      if (this.specialIntroTimer) {
        clearTimeout(this.specialIntroTimer);
        this.specialIntroTimer = null;
      }
    }

    _stopTimer() {
      this._clearSpecialIntroTimer();
      if (this.timerInterval) {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
      }
    }

    _buildReaction(type, vars = {}) {
      const safeType = REACTION_POOLS[type] ? type : "STANDARD_MISS";
      const pool = REACTION_POOLS[safeType];
      const prevIdx = typeof this._lastCommentIndexByType[safeType] === "number"
        ? this._lastCommentIndexByType[safeType]
        : -1;
      let commentIndex = 0;
      if (pool.length > 1) {
        const candidates = [];
        for (let i = 0; i < pool.length; i++) {
          if (i !== prevIdx) candidates.push(i);
        }
        commentIndex = candidates[Math.floor(Math.random() * candidates.length)];
      }
      this._lastCommentIndexByType[safeType] = commentIndex;
      return {
        type: safeType,
        svgId: REACTION_SVG_BY_TYPE[safeType] || "svg-react-close",
        comment: formatReactionComment(pool[commentIndex], vars),
        commentIndex
      };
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
      merged.battleSpecialRoundMode = normalizeSpecialRoundMode(merged.battleSpecialRoundMode);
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
        extraPoints: 0,
        bonusPoints: 0,
        correctPlacements: 0,
        correctStreak: 0,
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
      if (!connected && this.state.phase === "BATTLE_SPECIAL_ACTIVE") {
        this._maybeResolveSpecialRoundEarly();
      }
    }

    removePlayer(playerId) {
      const idx = this.state.players.findIndex((p) => p.id === playerId);
      if (idx < 0) return;
      const remaining = this.state.players.filter((p) => p.id !== playerId);
      const remainingSubs = Object.assign({}, this.state.battleSubmissions);
      delete remainingSubs[playerId];
      const remainingSure = Object.assign({}, this.state.sureActiveByPlayer);
      delete remainingSure[playerId];
      const remainingBets = Object.assign({}, this.state.spectatorBets);
      delete remainingBets[playerId];
      let nextSpecialRound = this.state.specialRound;
      if (nextSpecialRound && nextSpecialRound.guesses && nextSpecialRound.guesses[playerId]) {
        const nextGuesses = Object.assign({}, nextSpecialRound.guesses);
        delete nextGuesses[playerId];
        nextSpecialRound = Object.assign({}, nextSpecialRound, { guesses: nextGuesses });
      }

      if (remaining.length === 0) {
        this._stopTimer();
        this.specialRoundsTriggeredCount = 0;
        this.roundsSinceLastSpecial = 0;
        this.classicCyclesCompleted = 0;
        this.classicCyclesSinceLastSpecial = 0;
        this._commit({
          phase: "LOBBY",
          players: [],
          activePlayerIndex: 0,
          currentMysterySong: null,
          pendingSlotIndex: null,
          pendingObjection: null,
          spectatorBets: {},
          reveal: null,
          battleSubmissions: {},
          battleReveal: null,
          specialRound: null,
          specialReveal: null,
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

      let nextPendingObj = this.state.pendingObjection;
      if (nextPendingObj) {
        const nextEligible = (nextPendingObj.eligiblePlayerIds || []).filter((id) => id !== playerId);
        const nextClaimed = Object.assign({}, nextPendingObj.claimedPlayerIds);
        delete nextClaimed[playerId];
        const nextPassed = Object.assign({}, nextPendingObj.passedPlayerIds);
        delete nextPassed[playerId];
        nextPendingObj = Object.assign({}, nextPendingObj, {
          eligiblePlayerIds: nextEligible,
          claimedPlayerIds: nextClaimed,
          passedPlayerIds: nextPassed
        });
      }

      this._commit({
        players: remaining,
        activePlayerIndex: newActiveIdx,
        battleSubmissions: remainingSubs,
        specialRound: nextSpecialRound,
        sureActiveByPlayer: remainingSure,
        spectatorBets: remainingBets,
        pendingObjection: nextPendingObj
      });

      if (this.state.phase === "TURN_OBJECTION" && this.state.pendingObjection) {
        const activeStillThere = remaining.some((p) => p.id === this.state.pendingObjection.activePlayerId);
        if (!activeStillThere) {
          this._stopTimer();
          this._commit({ pendingObjection: null });
        } else {
          this._maybeResolveObjectionEarly();
        }
      }

      if (
        this.state.settings.gameMode === "BATTLE" &&
        this.state.phase === "TURN_ACTIVE" &&
        remaining.every((p) => !!this.state.battleSubmissions[p.id])
      ) {
        this._stopTimer();
        this._resolveBattleRound(this.state.battleSubmissions, false);
      }

      if (this.state.phase === "BATTLE_SPECIAL_ACTIVE") {
        this._maybeResolveSpecialRoundEarly();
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
          extraPoints: 0,
          bonusPoints: 0,
          correctPlacements: 0,
          correctStreak: 0
        }));
        bannerText = `Battle-Modus! Alle starten mit ${sharedStarter.year} – sortiert gleichzeitig ein!`;
        totalPoolCount = pool.length + 1;
      } else {
        const initialized = this.state.players.map((p) => {
          const starter = pool.shift();
          return Object.assign({}, p, {
            timeline: [starter],
            missedCards: [],
            extraPoints: 0,
            bonusPoints: 0,
            correctPlacements: 0,
            correctStreak: 0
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
      this.specialRoundsTriggeredCount = 0;
      this.roundsSinceLastSpecial = 0;
      this.classicCyclesCompleted = 0;
      this.classicCyclesSinceLastSpecial = 0;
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
        pendingObjection: null,
        spectatorBets: {},
        reveal: null,
        battleSubmissions: {},
        battleReveal: null,
        specialRound: null,
        specialReveal: null,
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
      if (this.state.phase !== "TURN_ACTIVE" && this.state.phase !== "BATTLE_SPECIAL_ACTIVE") return;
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

    setSureActive(playerId, active) {
      if (this.state.phase !== "TURN_ACTIVE") {
        return { ok: false, error: "Sicher! kann nur während eines aktiven Zugs gewählt werden." };
      }
      if (this.state.settings.enableBonusMechanics === false) {
        return { ok: false, error: "Nadelöhr & Sicher! sind in den Spielregeln deaktiviert." };
      }
      const player = this.state.players.find((p) => p.id === playerId);
      if (!player) {
        return { ok: false, error: "Spieler nicht gefunden." };
      }
      if (this.state.settings.gameMode === "BATTLE") {
        if (this.state.battleSubmissions[playerId]) {
          return { ok: false, error: "Nach dem Einloggen kann Sicher! nicht mehr geändert werden." };
        }
      } else {
        const activePlayer = this.getActivePlayer();
        if (!activePlayer || activePlayer.id !== playerId) {
          return { ok: false, error: `Nur ${activePlayer ? activePlayer.name : "der aktive Spieler"} kann Sicher! setzen.` };
        }
      }
      const desired = !!active;
      const extra = getExtraPoints(player);
      if (desired && extra < 1) {
        return { ok: false, error: "Verdiene erst 1 Extra-Punkt, um Sicher! zu setzen." };
      }
      const current = !!this.state.sureActiveByPlayer[playerId];
      if (current === desired) {
        return { ok: true, active: desired, extraPoints: extra };
      }
      const nextMap = Object.assign({}, this.state.sureActiveByPlayer);
      if (desired) nextMap[playerId] = true;
      else delete nextMap[playerId];
      this._commit({ sureActiveByPlayer: nextMap });
      return { ok: true, active: desired, extraPoints: extra };
    }

    setSureChip(playerId, active) {
      return this.setSureActive(playerId, active);
    }

    placeSpectatorBet(playerId, pick) {
      if (this.state.phase !== "TURN_ACTIVE") {
        return { ok: false, error: "Zuschauer-Wetten sind nur während eines laufenden Zugs möglich." };
      }
      if (this.state.settings.gameMode !== "CLASSIC") {
        return { ok: false, error: "Zuschauer-Wetten gibt es nur im Klassisch-Modus." };
      }
      if (this.state.settings.spectatorBetsEnabled === false) {
        return { ok: false, error: "Zuschauer-Wetten sind in den Spielregeln deaktiviert." };
      }
      const player = this.state.players.find((p) => p.id === playerId);
      if (!player) {
        return { ok: false, error: "Spieler nicht gefunden." };
      }
      const active = this.getActivePlayer();
      if (active && active.id === playerId) {
        return { ok: false, error: "Der aktive Spieler kann nicht auf seinen eigenen Zug wetten." };
      }
      const normalized = String(pick || "").toUpperCase();
      if (normalized !== "HIT" && normalized !== "MISS") {
        return { ok: false, error: "Ungültiger Wett-Tipp." };
      }
      const nextBets = Object.assign({}, this.state.spectatorBets, {
        [playerId]: { playerId, pick: normalized, voidedByObjection: false }
      });
      this._commit({ spectatorBets: nextBets });
      return { ok: true, pick: normalized };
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
          const sureRes = this.setSureActive(playerId, sureActive);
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
      this._beginClassicResolution(active, song, Number(slotIndex), false);
      return { ok: true };
    }

    claimObjection(playerId) {
      if (this.state.phase !== "TURN_OBJECTION" || !this.state.pendingObjection) {
        return { ok: false, error: "Aktuell läuft kein Einspruch-Fenster." };
      }
      const po = this.state.pendingObjection;
      if (playerId === po.activePlayerId) {
        return { ok: false, error: "Der aktive Spieler kann keinen Einspruch einlegen." };
      }
      const player = this.state.players.find((p) => p.id === playerId);
      if (!player) return { ok: false, error: "Spieler nicht gefunden." };
      if (po.objections[playerId]) {
        return { ok: false, error: "Dein Einspruch ist bereits eingeloggt." };
      }
      if (getExtraPoints(player) < OBJECTION_COST) {
        return { ok: false, error: `Für Einspruch! brauchst du mindestens ${OBJECTION_COST} Extra-Punkte.` };
      }

      const now = this.clockNowMs();
      const alreadyExtended = !!po.claimExtended;
      const nextDeadline = alreadyExtended
        ? po.deadlineMs
        : Math.max(po.deadlineMs, now + OBJECTION_CLAIM_EXTEND_MS);
      const rem = Math.max(1000, nextDeadline - now);
      const nextClaimed = Object.assign({}, po.claimedPlayerIds, { [playerId]: true });
      const nextPassed = Object.assign({}, po.passedPlayerIds);
      delete nextPassed[playerId];

      const nextPo = Object.assign({}, po, {
        deadlineMs: nextDeadline,
        claimExtended: true,
        claimedPlayerIds: nextClaimed,
        passedPlayerIds: nextPassed
      });

      this._commit({
        pendingObjection: nextPo,
        timer: {
          enabled: true,
          totalMs: Math.max(this.state.timer.totalMs || this.objectionWindowMs, rem),
          remainingMs: rem,
          running: true
        }
      });
      if (!alreadyExtended) {
        this._startObjectionTimer(rem);
      }
      return { ok: true, deadlineMs: nextDeadline };
    }

    cancelClaimObjection(playerId) {
      if (this.state.phase !== "TURN_OBJECTION" || !this.state.pendingObjection) {
        return { ok: true };
      }
      const po = this.state.pendingObjection;
      if (!po.claimedPlayerIds[playerId] || po.objections[playerId]) {
        return { ok: true };
      }
      const nextClaimed = Object.assign({}, po.claimedPlayerIds);
      delete nextClaimed[playerId];
      this._commit({
        pendingObjection: Object.assign({}, po, { claimedPlayerIds: nextClaimed })
      });
      return { ok: true };
    }

    submitObjection(playerId, slotIndex) {
      if (this.state.phase !== "TURN_OBJECTION" || !this.state.pendingObjection) {
        return { ok: false, error: "Aktuell läuft kein Einspruch-Fenster." };
      }
      const po = this.state.pendingObjection;
      if (playerId === po.activePlayerId) {
        return { ok: false, error: "Der aktive Spieler kann keinen Einspruch einlegen." };
      }
      const activePlayer = this.state.players.find((p) => p.id === po.activePlayerId);
      if (!activePlayer) {
        return { ok: false, error: "Aktiver Spieler nicht gefunden." };
      }
      const player = this.state.players.find((p) => p.id === playerId);
      if (!player) {
        return { ok: false, error: "Spieler nicht gefunden." };
      }
      if (po.objections[playerId]) {
        return { ok: false, error: "Du hast bereits Einspruch eingelegt." };
      }
      const extraBefore = getExtraPoints(player);
      if (extraBefore < OBJECTION_COST) {
        return { ok: false, error: `Für Einspruch! brauchst du mindestens ${OBJECTION_COST} Extra-Punkte.` };
      }
      const rawSlot = Number(slotIndex);
      if (!Number.isFinite(rawSlot) || !Number.isInteger(rawSlot) || rawSlot < 0 || rawSlot > activePlayer.timeline.length) {
        return { ok: false, error: "Ungültige Einspruch-Lücke." };
      }
      if (po.placedSlotIndex != null && rawSlot === po.placedSlotIndex) {
        return { ok: false, error: "Wähle eine andere Lücke als der aktive Spieler." };
      }

      const now = this.clockNowMs();
      const elapsedMs = Math.max(0, now - (Number(po.startedAtMs) || now));
      const nextExtra = Math.max(0, extraBefore - OBJECTION_COST);

      // Deduct OBJECTION_COST (2 Extra) immediately upon locking in the objection
      const updatedPlayers = this.state.players.map((p) =>
        p.id === playerId ? withExtraPoints(p, nextExtra) : p
      );

      // Anti-Hedge: objecting voids an existing "HIT" (Schafft er) spectator bet from this turn
      const nextBets = Object.assign({}, this.state.spectatorBets);
      if (nextBets[playerId] && nextBets[playerId].pick === "HIT") {
        nextBets[playerId] = Object.assign({}, nextBets[playerId], { voidedByObjection: true });
      }

      const nextClaimed = Object.assign({}, po.claimedPlayerIds);
      delete nextClaimed[playerId];
      const nextPassed = Object.assign({}, po.passedPlayerIds);
      delete nextPassed[playerId];
      const nextObjections = Object.assign({}, po.objections, {
        [playerId]: {
          playerId,
          slotIndex: rawSlot,
          submittedAtMs: now,
          elapsedMs,
          stakeDeducted: true,
          extraCost: OBJECTION_COST
        }
      });

      this._commit({
        players: updatedPlayers,
        spectatorBets: nextBets,
        pendingObjection: Object.assign({}, po, {
          claimedPlayerIds: nextClaimed,
          passedPlayerIds: nextPassed,
          objections: nextObjections
        })
      });

      this._maybeResolveObjectionEarly();
      return { ok: true, slotIndex: rawSlot, elapsedMs, extraPoints: nextExtra };
    }

    passObjection(playerId) {
      if (this.state.phase !== "TURN_OBJECTION" || !this.state.pendingObjection) {
        return { ok: true };
      }
      const po = this.state.pendingObjection;
      if (playerId === po.activePlayerId || po.objections[playerId]) {
        return { ok: true };
      }
      const nextClaimed = Object.assign({}, po.claimedPlayerIds);
      delete nextClaimed[playerId];
      const nextPassed = Object.assign({}, po.passedPlayerIds, { [playerId]: true });
      this._commit({
        pendingObjection: Object.assign({}, po, {
          claimedPlayerIds: nextClaimed,
          passedPlayerIds: nextPassed
        })
      });
      this._maybeResolveObjectionEarly();
      return { ok: true };
    }

    resolveObjectionTimeout() {
      if (this.state.phase !== "TURN_OBJECTION" || !this.state.pendingObjection) return;
      this._stopTimer();
      const po = this.state.pendingObjection;
      const active = this.state.players.find((p) => p.id === po.activePlayerId) || this.getActivePlayer();
      const song = this.state.currentMysterySong;
      if (!active || !song) return;
      this._finalizeClassicTurn(active, song, po.placedSlotIndex, po.timedOut, po);
    }

    _maybeResolveObjectionEarly() {
      if (this.state.phase !== "TURN_OBJECTION" || !this.state.pendingObjection) return;
      const po = this.state.pendingObjection;
      const eligible = po.eligiblePlayerIds || [];
      const hasOpenClaim = Object.keys(po.claimedPlayerIds || {}).length > 0;
      if (hasOpenClaim) return;
      const allDone = eligible.every((id) => !!po.objections[id] || !!po.passedPlayerIds[id]);
      if (allDone) {
        this.resolveObjectionTimeout();
      }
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
      if (isHl && updatedReveal.titleBonusAwarded && updatedReveal.correctPlacement) {
        const curType = updatedReveal.reaction && updatedReveal.reaction.type;
        const curPrio = curType ? REACTION_PRIORITY.indexOf(curType) : 999;
        const needlePrio = REACTION_PRIORITY.indexOf("NEEDLE_HIT");
        if (curPrio > needlePrio) {
          updatedReveal.reaction = this._buildReaction("NEEDLE_HIT", {});
        }
      }
      const nextPoints = computeRevealBonusPoints(updatedReveal);
      const delta = nextPoints - prevPoints;

      const updatedPlayers = this.state.players.map((p) => {
        if (p.id === reveal.playerId) {
          return withExtraPoints(p, getExtraPoints(p) + delta);
        }
        return p;
      });

      this._commit({
        players: updatedPlayers,
        reveal: updatedReveal
      });
      return { ok: true };
    }

    advanceSpecialIntro() {
      if (this.state.phase !== "BATTLE_SPECIAL_INTRO" || !this.state.specialRound || !this.state.currentMysterySong) {
        return { ok: false, error: "Aktuell läuft kein Sonderrunden-Intro." };
      }
      this._clearSpecialIntroTimer();
      const isHeadline = this.isHeadlineMode();
      this.turnStartedAtMs = this.clockNowMs();
      this.turnAudioStartedAtMs = isHeadline ? this.turnStartedAtMs : 0;

      const turnSec = this.state.settings.turnDurationSec;
      const timerState = turnSec > 0
        ? { enabled: true, totalMs: turnSec * 1000, remainingMs: turnSec * 1000, running: isHeadline }
        : { enabled: false, totalMs: 0, remainingMs: 0, running: false };

      this._commit({
        phase: "BATTLE_SPECIAL_ACTIVE",
        timer: timerState
      });

      if (isHeadline) {
        this.onTurnSongChanged(null, false);
        if (turnSec > 0) this._startTurnTimer(turnSec * 1000);
      } else {
        this.onTurnSongChanged(this.state.currentMysterySong, !!this.state.settings.autoPlayOnTurnStart);
      }
      return { ok: true };
    }

    submitSpecialYearGuess(playerId, rawYear) {
      if (this.state.phase !== "BATTLE_SPECIAL_ACTIVE" || !this.state.specialRound || !this.state.currentMysterySong) {
        return { ok: false, error: "Aktuell läuft keine Jahr-raten-Sonderrunde." };
      }
      const player = this.state.players.find((p) => p.id === playerId);
      if (!player) {
        return { ok: false, error: "Spieler nicht gefunden." };
      }
      const sr = this.state.specialRound;
      if (sr.guesses && sr.guesses[playerId]) {
        return { ok: false, error: "Du hast dein Jahr bereits eingeloggt." };
      }
      const parsed = Math.round(Number(rawYear));
      if (!Number.isFinite(parsed)) {
        return { ok: false, error: "Ungültige Jahreszahl." };
      }
      const clampedYear = Math.max(sr.minYear, Math.min(sr.maxYear, parsed));
      const refStart = this.turnAudioStartedAtMs > 0 ? this.turnAudioStartedAtMs : this.turnStartedAtMs;
      const elapsedMs = Math.max(0, this.clockNowMs() - refStart);

      const nextGuesses = Object.assign({}, sr.guesses || {}, {
        [playerId]: {
          playerId,
          guessYear: clampedYear,
          elapsedMs,
          submittedAtMs: this.clockNowMs()
        }
      });

      this._commit({
        specialRound: Object.assign({}, sr, { guesses: nextGuesses })
      });

      this._maybeResolveSpecialRoundEarly();
      return { ok: true, guessYear: clampedYear };
    }

    _maybeResolveSpecialRoundEarly() {
      if (this.state.phase !== "BATTLE_SPECIAL_ACTIVE" || !this.state.specialRound) return;
      const guesses = this.state.specialRound.guesses || {};
      const connectedPlayers = this.state.players.filter((p) => p.connected !== false);
      const required = connectedPlayers.length > 0 ? connectedPlayers : this.state.players;
      if (required.length > 0 && required.every((p) => !!guesses[p.id])) {
        this._stopTimer();
        this._resolveSpecialRound(false);
      }
    }

    _startSpecialRound(nextRound) {
      const drawn = this.drawPile.shift();
      if (!drawn) return false;

      this._stopTimer();
      this.specialRoundSeq += 1;
      this.specialRoundsTriggeredCount += 1;
      this.roundsSinceLastSpecial = 0;
      this.classicCyclesSinceLastSpecial = 0;

      const bounds = computeSpecialYearBounds(
        this.state.settings.selectedDecades,
        this.activeDeck ? this.activeDeck.songs : []
      );
      const roundId = `sr_${this.specialRoundSeq}_${nextRound}`;

      this._commit({
        phase: "BATTLE_SPECIAL_INTRO",
        activePlayerIndex: 0,
        roundNumber: nextRound,
        currentMysterySong: drawn,
        pendingSlotIndex: null,
        pendingObjection: null,
        spectatorBets: {},
        reveal: null,
        battleSubmissions: {},
        battleReveal: null,
        specialReveal: null,
        specialRound: {
          id: roundId,
          roundNumber: nextRound,
          minYear: bounds.minYear,
          maxYear: bounds.maxYear,
          initialYear: bounds.initialYear,
          introStartedAtMs: this.clockNowMs(),
          introDurationMs: this.specialIntroMs,
          guesses: {}
        },
        sureActiveByPlayer: {},
        remainingSongsInDeck: this.drawPile.length,
        timer: { enabled: false, totalMs: 0, remainingMs: 0, running: false },
        statusBanner: "Sonderrunde: Jahr raten (±2 Jahre)!"
      });

      // STRICT ANTI-SPOILER / PACING: Audio & timer stay paused until BATTLE_SPECIAL_ACTIVE
      this.onTurnSongChanged(null, false);
      this.specialIntroTimer = setTimeout(() => {
        this.specialIntroTimer = null;
        this.advanceSpecialIntro();
      }, this.specialIntroMs);
      return true;
    }

    _pickExactYearPhrase() {
      const pool = EXACT_YEAR_PHRASES;
      if (pool.length <= 1) return pool[0] || "Auf das Jahr genau getroffen!";
      const candidates = [];
      for (let i = 0; i < pool.length; i++) {
        if (i !== this._lastExactPhraseIdx) candidates.push(i);
      }
      const pick = candidates[Math.floor(this.randomFn() * candidates.length)] ?? 0;
      this._lastExactPhraseIdx = pick;
      return pool[pick];
    }

    _resolveSpecialRound(timedOutMissing) {
      const song = this.state.currentMysterySong;
      const sr = this.state.specialRound;
      if (!song || !sr) return;

      const actualYear = Number(song.year);
      const guesses = sr.guesses || {};

      const evals = this.state.players.map((player, idx) => {
        const g = guesses[player.id] || null;
        const prevStreak = Number(player.correctStreak) || 0;
        if (!g) {
          return {
            player,
            orderIdx: idx,
            guessYear: null,
            diff: null,
            absDiff: Infinity,
            timedOut: true,
            elapsedMs: null,
            keptCard: false,
            isExact: false,
            extraDelta: 0,
            nextStreak: 0
          };
        }
        const diff = g.guessYear - actualYear;
        const absDiff = Math.abs(diff);
        const keptCard = absDiff <= SPECIAL_TOLERANCE_YEARS;
        const isExact = absDiff === 0;
        const extraDelta = isExact ? 1 : 0;
        const nextStreak = keptCard ? prevStreak + 1 : 0;
        return {
          player,
          orderIdx: idx,
          guessYear: g.guessYear,
          diff,
          absDiff,
          timedOut: false,
          elapsedMs: g.elapsedMs,
          keptCard,
          isExact,
          extraDelta,
          nextStreak
        };
      });

      const insertedIndexByPlayer = {};
      const updatedPlayers = evals.map((ev) => {
        const p = ev.player;
        const nextExtra = Math.max(0, getExtraPoints(p) + ev.extraDelta);
        if (ev.keptCard) {
          const ins = insertSortedByYear(p.timeline, song);
          insertedIndexByPlayer[p.id] = ins.insertedAtIndex;
          return withExtraPoints(Object.assign({}, p, {
            timeline: ins.timeline,
            correctPlacements: p.correctPlacements + 1,
            correctStreak: ev.nextStreak
          }), nextExtra);
        }
        return withExtraPoints(Object.assign({}, p, {
          missedCards: p.missedCards.concat([song]),
          correctStreak: 0
        }), nextExtra);
      });

      const outcomes = evals
        .map((ev) => ({
          playerId: ev.player.id,
          playerName: ev.player.name,
          avatarEmoji: ev.player.avatarEmoji,
          avatarColor: ev.player.avatarColor,
          guessYear: ev.guessYear,
          diff: ev.diff,
          absDiff: Number.isFinite(ev.absDiff) ? ev.absDiff : null,
          timedOut: ev.timedOut,
          elapsedMs: ev.elapsedMs,
          keptCard: ev.keptCard,
          isExact: ev.isExact,
          extraDelta: ev.extraDelta,
          insertedAtIndex: insertedIndexByPlayer[ev.player.id] ?? null,
          correctStreak: ev.nextStreak
        }))
        .sort((a, b) => {
          if (a.timedOut !== b.timedOut) return a.timedOut ? 1 : -1;
          const da = a.absDiff == null ? Infinity : a.absDiff;
          const db = b.absDiff == null ? Infinity : b.absDiff;
          if (da !== db) return da - db;
          const ea = a.elapsedMs == null ? Infinity : a.elapsedMs;
          const eb = b.elapsedMs == null ? Infinity : b.elapsedMs;
          if (ea !== eb) return ea - eb;
          return a.playerName.toLowerCase().localeCompare(b.playerName.toLowerCase());
        });

      const exactHitCount = outcomes.filter((o) => o.isExact).length;
      const keptCount = outcomes.filter((o) => o.keptCard).length;
      const exactPhrase = this._pickExactYearPhrase();

      this._commit({
        phase: "BATTLE_SPECIAL_REVEAL",
        players: updatedPlayers,
        pendingSlotIndex: null,
        pendingObjection: null,
        spectatorBets: {},
        reveal: null,
        battleSubmissions: {},
        battleReveal: null,
        sureActiveByPlayer: {},
        specialRound: null,
        specialReveal: {
          roundId: sr.id,
          song,
          actualYear,
          tolerance: SPECIAL_TOLERANCE_YEARS,
          minYear: sr.minYear,
          maxYear: sr.maxYear,
          outcomes,
          exactHitCount,
          keptCount,
          timedOutMissing: !!timedOutMissing,
          exactPhrase
        },
        timer: Object.assign({}, this.state.timer, { remainingMs: 0, running: false })
      });
    }

    nextTurn(requesterPlayerId = null) {
      if (this.state.phase !== "TURN_REVEALED" && this.state.phase !== "BATTLE_SPECIAL_REVEAL") {
        return { ok: false, error: "Aktuell ist kein Zug zur Übergabe bereit." };
      }
      const wasSpecialRound = this.state.phase === "BATTLE_SPECIAL_REVEAL";
      const wasBattleTurn = this.state.battleReveal != null || wasSpecialRound;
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
        const winners = top ? atTop.filter((p) => getExtraPoints(p) === getExtraPoints(top)).map((p) => p.id) : [];
        const decidedByTie = atTop.length > 1 && winners.length < atTop.length;

        this._commit({
          phase: "GAME_OVER",
          currentMysterySong: null,
          pendingSlotIndex: null,
          pendingObjection: null,
          spectatorBets: {},
          battleSubmissions: {},
          specialRound: null,
          sureActiveByPlayer: {},
          timer: { enabled: false, totalMs: 0, remainingMs: 0, running: false },
          winnerIds: winners,
          wonByTieBreaker: decidedByTie,
          statusBanner: null
        });
        this.onTurnSongChanged(null, false);
        return { ok: true };
      }

      const nextIdx = (nextIsBattle || wasBattleTurn) ? 0 : nextIdxClassic;
      const nextRound = (nextIsBattle || wasBattleTurn || nextIdxClassic === 0)
        ? this.state.roundNumber + 1
        : this.state.roundNumber;

      // Track regular rounds/cycles and check host-authoritative trigger for "Jahr raten (±2 Jahre)"
      if (!wasSpecialRound) {
        const maxTimelineLen = this.state.players.reduce((m, p) => Math.max(m, p.timeline.length), 0);
        if (nextIsBattle) {
          this.roundsSinceLastSpecial += 1;
          const triggerSpecial = shouldTriggerBattleSpecialRound({
            mode: this.state.settings.battleSpecialRoundMode,
            gameMode: "BATTLE",
            roundNumber: nextRound,
            roundsSinceLastSpecial: this.roundsSinceLastSpecial,
            specialRoundsTriggeredCount: this.specialRoundsTriggeredCount,
            targetCards: this.state.settings.targetCards,
            maxTimelineLen,
            isCycleBoundary: true,
            isGameEnding: false,
            randomValue: this.randomFn()
          });
          if (triggerSpecial && this.drawPile.length > 0) {
            this._startSpecialRound(nextRound);
            return { ok: true };
          }
        } else if (nextIdxClassic === 0) {
          // Classic mode: full cycle boundary reached — every player has taken equal turns
          this.classicCyclesCompleted += 1;
          this.classicCyclesSinceLastSpecial += 1;
          const triggerSpecial = shouldTriggerBattleSpecialRound({
            mode: this.state.settings.battleSpecialRoundMode,
            gameMode: "CLASSIC",
            roundNumber: nextRound,
            cyclesCompleted: this.classicCyclesCompleted,
            cyclesSinceLastSpecial: this.classicCyclesSinceLastSpecial,
            specialRoundsTriggeredCount: this.specialRoundsTriggeredCount,
            targetCards: this.state.settings.targetCards,
            maxTimelineLen,
            isCycleBoundary: true,
            isGameEnding: false,
            randomValue: this.randomFn()
          });
          if (triggerSpecial && this.drawPile.length > 0) {
            this._startSpecialRound(nextRound);
            return { ok: true };
          }
        }
      }

      this._stopTimer();
      const isHeadline = this.isHeadlineMode();
      this.turnStartedAtMs = this.clockNowMs();
      this.turnAudioStartedAtMs = isHeadline ? this.turnStartedAtMs : 0;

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
        pendingObjection: null,
        spectatorBets: {},
        reveal: null,
        battleSubmissions: {},
        battleReveal: null,
        specialRound: null,
        specialReveal: null,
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
      if (this.state.phase !== "TURN_ACTIVE" && this.state.phase !== "BATTLE_SPECIAL_ACTIVE") {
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

      const nextSpecialRound = this.state.phase === "BATTLE_SPECIAL_ACTIVE" && this.state.specialRound
        ? Object.assign({}, this.state.specialRound, { guesses: {} })
        : this.state.specialRound;

      this._commit({
        currentMysterySong: drawn,
        pendingSlotIndex: null,
        pendingObjection: null,
        spectatorBets: {},
        battleSubmissions: {},
        specialRound: nextSpecialRound,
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

    /**
     * Returns up to `count` upcoming songs from the draw pile that originate from
     * the Wikidata live generator so the Host can silently prefetch audio previews.
     */
    peekUpcomingDynamicSongs(count = 3) {
      const limit = Math.max(1, Math.min(12, Number(count) || 3));
      const out = [];
      for (let i = 0; i < this.drawPile.length && out.length < limit; i++) {
        const s = this.drawPile[i];
        if (s && s.source === "wikidata-dynamic") {
          out.push(s);
        }
      }
      return out;
    }

    /**
     * Silently removes a `wikidata-dynamic` song whose audio preview could not be
     * resolved — either from the upcoming draw pile or (if currently active) by
     * transparently advancing to the next playable song without error messages.
     */
    discardUnplayableDynamicSong(songId) {
      if (!songId) return { ok: false, removedFrom: null };
      const idx = this.drawPile.findIndex((s) => s && s.id === songId && s.source === "wikidata-dynamic");
      if (idx >= 0) {
        this.drawPile.splice(idx, 1);
        this._commit({
          remainingSongsInDeck: this.drawPile.length
        });
        return { ok: true, removedFrom: "drawPile", remaining: this.drawPile.length };
      }

      if (
        (this.state.phase === "TURN_ACTIVE" || this.state.phase === "BATTLE_SPECIAL_ACTIVE") &&
        this.state.currentMysterySong &&
        this.state.currentMysterySong.id === songId &&
        this.state.currentMysterySong.source === "wikidata-dynamic" &&
        this.drawPile.length > 0
      ) {
        this._stopTimer();
        const isHeadline = this.isHeadlineMode();
        this.turnStartedAtMs = this.clockNowMs();
        this.turnAudioStartedAtMs = isHeadline ? this.turnStartedAtMs : 0;
        const drawn = this.drawPile.shift();
        const turnSec = this.state.settings.turnDurationSec;
        const timerState = turnSec > 0
          ? { enabled: true, totalMs: turnSec * 1000, remainingMs: turnSec * 1000, running: isHeadline }
          : { enabled: false, totalMs: 0, remainingMs: 0, running: false };

        const nextSpecialRound = this.state.phase === "BATTLE_SPECIAL_ACTIVE" && this.state.specialRound
          ? Object.assign({}, this.state.specialRound, { guesses: {} })
          : this.state.specialRound;

        this._commit({
          currentMysterySong: drawn,
          pendingSlotIndex: null,
          pendingObjection: null,
          spectatorBets: {},
          battleSubmissions: {},
          specialRound: nextSpecialRound,
          sureActiveByPlayer: {},
          remainingSongsInDeck: this.drawPile.length,
          timer: timerState
        });
        if (!isHeadline) {
          this.onTurnSongChanged(drawn, !!this.state.settings.autoPlayOnTurnStart);
        }
        return { ok: true, removedFrom: "currentTurn", remaining: this.drawPile.length };
      }

      return { ok: false, removedFrom: null };
    }

    returnToLobby() {
      this._stopTimer();
      this.turnStartedAtMs = 0;
      this.turnAudioStartedAtMs = 0;
      this.specialRoundsTriggeredCount = 0;
      this.roundsSinceLastSpecial = 0;
      this.classicCyclesCompleted = 0;
      this.classicCyclesSinceLastSpecial = 0;
      const resetPlayers = this.state.players.map((p) => Object.assign({}, p, {
        timeline: [],
        missedCards: [],
        extraPoints: 0,
        bonusPoints: 0,
        correctPlacements: 0,
        correctStreak: 0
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
        pendingObjection: null,
        spectatorBets: {},
        reveal: null,
        battleSubmissions: {},
        battleReveal: null,
        specialRound: null,
        specialReveal: null,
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
        const isRegularActive = this.state.phase === "TURN_ACTIVE";
        const isSpecialActive = this.state.phase === "BATTLE_SPECIAL_ACTIVE";
        if ((!isRegularActive && !isSpecialActive) || !this.state.timer.enabled) {
          this._stopTimer();
          return;
        }
        const rem = Math.max(0, this.turnDeadlineMs - this.clockNowMs());
        if (rem <= 0) {
          this._stopTimer();
          if (isSpecialActive) {
            this._resolveSpecialRound(true);
          } else if (this.state.settings.gameMode === "BATTLE") {
            this._resolveBattleRound(this.state.battleSubmissions, true);
          } else {
            const active = this.getActivePlayer();
            const song = this.state.currentMysterySong;
            if (active && song) {
              this._beginClassicResolution(active, song, this.state.pendingSlotIndex, true);
            }
          }
        } else {
          this._commit({
            timer: Object.assign({}, this.state.timer, { remainingMs: rem, running: true })
          });
        }
      }, 500);
    }

    _startObjectionTimer(durationMs) {
      this._stopTimer();
      this.turnDeadlineMs = this.clockNowMs() + durationMs;
      this.timerInterval = setInterval(() => {
        if (this.state.phase !== "TURN_OBJECTION" || !this.state.pendingObjection) {
          this._stopTimer();
          return;
        }
        const rem = Math.max(0, this.turnDeadlineMs - this.clockNowMs());
        if (rem <= 0) {
          this.resolveObjectionTimeout();
        } else {
          this._commit({
            timer: Object.assign({}, this.state.timer, { remainingMs: rem, running: true })
          });
        }
      }, 250);
    }

    _beginClassicResolution(activePlayer, song, slotIndex, timedOut) {
      const tl = activePlayer.timeline;
      const clamped = slotIndex == null ? null : Math.max(0, Math.min(slotIndex, tl.length));
      const objectionOn = this.state.settings.objectionEnabled !== false && this.state.settings.gameMode === "CLASSIC";
      const eligibleIds = objectionOn
        ? this.state.players
            .filter((p) => p.id !== activePlayer.id && getExtraPoints(p) >= OBJECTION_COST)
            .map((p) => p.id)
        : [];

      if (eligibleIds.length === 0) {
        this._finalizeClassicTurn(activePlayer, song, clamped, timedOut, null);
        return;
      }

      const now = this.clockNowMs();
      const windowMs = this.objectionWindowMs;
      const pendingObjection = {
        activePlayerId: activePlayer.id,
        placedSlotIndex: clamped,
        timedOut: !!timedOut,
        startedAtMs: now,
        deadlineMs: now + windowMs,
        claimExtended: false,
        eligiblePlayerIds: eligibleIds,
        objections: {},
        claimedPlayerIds: {},
        passedPlayerIds: {}
      };

      this._commit({
        phase: "TURN_OBJECTION",
        pendingSlotIndex: clamped,
        pendingObjection,
        timer: {
          enabled: true,
          totalMs: windowMs,
          remainingMs: windowMs,
          running: true
        }
      });
      this._startObjectionTimer(windowMs);
    }

    _resolveBattleRound(submissions, timedOutMissing) {
      const song = this.state.currentMysterySong;
      if (!song) return;

      const bonusMechanicsOn = this.state.settings.enableBonusMechanics !== false;
      const sureMap = this.state.sureActiveByPlayer || {};

      const evals = this.state.players.map((player, idx) => {
        const sub = submissions[player.id];
        const extraBefore = getExtraPoints(player);
        const prevStreak = Number(player.correctStreak) || 0;
        const sureUsed = bonusMechanicsOn && !!sureMap[player.id] && extraBefore >= 1;
        if (!sub) {
          const placementContext = computePlacementContext(player.timeline, null, song.year);
          return {
            player,
            extraBefore,
            slotIndex: null,
            correct: false,
            timedOut: timedOutMissing,
            elapsedMs: null,
            orderIdx: idx,
            needleBonusAwarded: false,
            sureUsed,
            sureBonusAwarded: false,
            surePenaltyApplied: sureUsed,
            sureExtraDelta: sureUsed ? -1 : 0,
            nextStreak: 0,
            placementContext
          };
        }
        const tl = player.timeline;
        const slot = Math.max(0, Math.min(sub.slotIndex, tl.length));
        const placementContext = computePlacementContext(tl, slot, song.year);
        const ok = placementContext.isCorrect;
        const needleBonusAwarded = bonusMechanicsOn && ok && isNeedleEyeSlot(tl, slot);
        const sureBonusAwarded = sureUsed && ok;
        const surePenaltyApplied = sureUsed && !ok;
        const sureExtraDelta = sureBonusAwarded ? 1 : (surePenaltyApplied ? -1 : 0);
        return {
          player,
          extraBefore,
          slotIndex: slot,
          correct: ok,
          timedOut: false,
          elapsedMs: sub.elapsedMs,
          orderIdx: idx,
          needleBonusAwarded,
          sureUsed,
          sureBonusAwarded,
          surePenaltyApplied,
          sureExtraDelta,
          nextStreak: ok ? prevStreak + 1 : 0,
          placementContext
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

      const totalPositiveBonusFor = (ev) =>
        (speedBonusByPlayer[ev.player.id] || 0) +
        (ev.needleBonusAwarded ? 1 : 0) +
        (ev.sureBonusAwarded ? 1 : 0);

      const netExtraDeltaFor = (ev) =>
        (speedBonusByPlayer[ev.player.id] || 0) +
        (ev.needleBonusAwarded ? 1 : 0) +
        ev.sureExtraDelta;

      const updatedPlayers = evals.map((ev) => {
        const p = ev.player;
        const nextExtra = Math.max(0, ev.extraBefore + netExtraDeltaFor(ev));
        if (ev.correct && ev.slotIndex != null) {
          const nextTl = p.timeline.slice();
          nextTl.splice(ev.slotIndex, 0, song);
          return withExtraPoints(Object.assign({}, p, {
            timeline: nextTl,
            correctPlacements: p.correctPlacements + 1,
            correctStreak: ev.nextStreak
          }), nextExtra);
        }
        return withExtraPoints(Object.assign({}, p, {
          missedCards: p.missedCards.concat([song]),
          correctStreak: 0
        }), nextExtra);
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
          sureUsed: ev.sureUsed,
          sureBonusAwarded: ev.sureBonusAwarded,
          surePenaltyApplied: ev.surePenaltyApplied,
          sureExtraDelta: ev.sureExtraDelta,
          bonusPointsEarned: totalPositiveBonusFor(ev),
          extraPointsDelta: netExtraDeltaFor(ev),
          correctStreak: ev.nextStreak,
          placementContext: ev.placementContext
        }))
        .sort((a, b) => {
          if (a.correctPlacement !== b.correctPlacement) return a.correctPlacement ? -1 : 1;
          const ea = a.elapsedMs ?? Infinity;
          const eb = b.elapsedMs ?? Infinity;
          if (ea !== eb) return ea - eb;
          return a.playerName.toLowerCase().localeCompare(b.playerName.toLowerCase());
        });

      const correctCount = correctSorted.length;
      const battleBlackout = evals.length >= 2 && correctCount === 0;
      const sureFailEv = evals.find((ev) => ev.surePenaltyApplied) || null;
      const sureWinEv = evals.find((ev) => ev.sureBonusAwarded) || null;
      const allTimedOut = evals.length > 0 && evals.every((ev) => ev.slotIndex == null);
      const needleEv = evals.find((ev) => ev.correct && ev.placementContext && ev.placementContext.slotGapWidth != null && ev.placementContext.slotGapWidth <= 2) || null;
      const streakEv = evals
        .filter((ev) => ev.correct && ev.nextStreak >= 3)
        .sort((a, b) => b.nextStreak - a.nextStreak)[0] || null;
      const soloMissEv = (evals.length === 1 && !evals[0].correct) ? evals[0] : null;
      const soloDelta = (soloMissEv && soloMissEv.placementContext && soloMissEv.placementContext.yearDelta != null)
        ? Math.abs(soloMissEv.placementContext.yearDelta)
        : null;

      const battleReactionType = pickReactionType({
        objectionStolen: false,
        battleBlackout,
        sureFailed: !!sureFailEv,
        sureWon: !!sureWinEv,
        objectionBlocked: false,
        timedOut: allTimedOut,
        needleHit: !!needleEv,
        doubtersProvenWrong: false,
        hotStreak: !!streakEv,
        isCorrect: correctCount > 0,
        absDelta: soloDelta
      });
      const battleReaction = this._buildReaction(battleReactionType, {
        name: (sureWinEv || streakEv || needleEv || evals[0] || {}).player?.name || "",
        streak: streakEv ? streakEv.nextStreak : 3,
        delta: soloDelta != null ? soloDelta : 0
      });

      this._commit({
        phase: "TURN_REVEALED",
        players: updatedPlayers,
        pendingSlotIndex: null,
        pendingObjection: null,
        spectatorBets: {},
        reveal: null,
        battleSubmissions: {},
        sureActiveByPlayer: {},
        battleReveal: { song, outcomes, reaction: battleReaction },
        timer: Object.assign({}, this.state.timer, { remainingMs: 0, running: false })
      });
    }

    _finalizeClassicTurn(activePlayer, song, slotIndex, timedOut, pendingObjection) {
      const tl = activePlayer.timeline;
      const clamped = slotIndex == null ? null : Math.max(0, Math.min(slotIndex, tl.length));
      const placementContext = computePlacementContext(tl, clamped, song.year);
      const isCorrect = placementContext.isCorrect;

      const bonusMechanicsOn = this.state.settings.enableBonusMechanics !== false;
      const activeExtraBefore = getExtraPoints(activePlayer);
      const needleBonusAwarded = bonusMechanicsOn && isCorrect && isNeedleEyeSlot(tl, clamped);
      const sureUsed = bonusMechanicsOn && !!(this.state.sureActiveByPlayer && this.state.sureActiveByPlayer[activePlayer.id]) && activeExtraBefore >= 1;
      const sureBonusAwarded = sureUsed && isCorrect;
      const surePenaltyApplied = sureUsed && !isCorrect;
      const sureExtraDelta = sureBonusAwarded ? 1 : (surePenaltyApplied ? -1 : 0);

      // Evaluate Einspruch! challengers on the ACTIVE PLAYER's timeline (before card insertion).
      // Stake (OBJECTION_COST = 2 Extra) was already deducted upon submitObjection.
      const rawObjections = pendingObjection && pendingObjection.objections
        ? Object.values(pendingObjection.objections)
        : [];
      const refStartedAtMs = pendingObjection ? (Number(pendingObjection.startedAtMs) || 0) : 0;
      const arrivalOrder = new Map(
        pendingObjection && pendingObjection.objections
          ? Object.keys(pendingObjection.objections).map((id, idx) => [id, idx])
          : []
      );
      const sortedObjections = rawObjections.slice().sort((a, b) => {
        const ea = typeof a.elapsedMs === "number" ? a.elapsedMs : Math.max(0, (a.submittedAtMs ?? Infinity) - refStartedAtMs);
        const eb = typeof b.elapsedMs === "number" ? b.elapsedMs : Math.max(0, (b.submittedAtMs ?? Infinity) - refStartedAtMs);
        return (ea - eb) ||
          ((a.submittedAtMs ?? Infinity) - (b.submittedAtMs ?? Infinity)) ||
          ((arrivalOrder.get(a.playerId) ?? 0) - (arrivalOrder.get(b.playerId) ?? 0));
      });

      let stolenByPlayerId = null;
      let stolenByPlayerName = null;
      let stolenSlotIndex = null;

      const evaluatedObjections = sortedObjections.map((obj) => {
        const ch = this.state.players.find((p) => p.id === obj.playerId);
        if (!ch) return null;
        const cSlot = Math.max(0, Math.min(Number(obj.slotIndex), tl.length));
        const cPlacementContext = computePlacementContext(tl, cSlot, song.year);
        const slotMatches = cPlacementContext.isCorrect;
        const elapsedMs = typeof obj.elapsedMs === "number"
          ? Math.max(0, obj.elapsedMs)
          : Math.max(0, (Number(obj.submittedAtMs) || refStartedAtMs) - refStartedAtMs);
        let outcome = "WRONG";
        let stoleCard = false;
        if (isCorrect) {
          outcome = "BLOCKED";
        } else if (slotMatches) {
          if (!stolenByPlayerId) {
            outcome = "WON_STEAL";
            stoleCard = true;
            stolenByPlayerId = ch.id;
            stolenByPlayerName = ch.name;
            stolenSlotIndex = cSlot;
          } else {
            outcome = "TOO_SLOW";
          }
        }
        return {
          playerId: ch.id,
          playerName: ch.name,
          chosenSlotIndex: cSlot,
          leftNeighborYear: cPlacementContext.leftNeighborYear,
          rightNeighborYear: cPlacementContext.rightNeighborYear,
          intervalLabel: formatInterval(cPlacementContext.leftNeighborYear, cPlacementContext.rightNeighborYear, false),
          elapsedMs,
          isCorrect: slotMatches,
          outcome,
          extraCost: OBJECTION_COST,
          // Compatibility fields for existing UI helpers
          slotIndex: cSlot,
          correctSlot: slotMatches,
          stoleCard,
          extraDelta: -OBJECTION_COST,
          placementContext: cPlacementContext
        };
      }).filter(Boolean);

      const objectionResults = evaluatedObjections.map((e) => ({
        playerId: e.playerId,
        playerName: e.playerName,
        chosenSlotIndex: e.chosenSlotIndex,
        leftNeighborYear: e.leftNeighborYear,
        rightNeighborYear: e.rightNeighborYear,
        intervalLabel: e.intervalLabel,
        elapsedMs: e.elapsedMs,
        isCorrect: e.isCorrect,
        outcome: e.outcome,
        extraCost: OBJECTION_COST
      }));

      const objectionOutcome = evaluatedObjections.length > 0
        ? {
            hadObjections: true,
            cost: OBJECTION_COST,
            stolenByPlayerId,
            stolenByPlayerName,
            stolenSlotIndex,
            challengers: evaluatedObjections
          }
        : null;

      // Evaluate Zuschauer-Wetten (+1 Extra directly on win, 0 on miss, HIT voided if player objected)
      const betDeltaByPlayer = {};
      const spectatorBetOutcomes = Object.values(this.state.spectatorBets || {})
        .map((bet) => {
          const p = this.state.players.find((pl) => pl.id === bet.playerId);
          if (!p || p.id === activePlayer.id) return null;
          if (bet.voidedByObjection) {
            return {
              playerId: p.id,
              playerName: p.name,
              pick: bet.pick,
              won: false,
              extraDelta: 0,
              voidedByObjection: true
            };
          }
          const won = (bet.pick === "HIT" && isCorrect) || (bet.pick === "MISS" && !isCorrect);
          if (won) {
            betDeltaByPlayer[p.id] = (betDeltaByPlayer[p.id] || 0) + 1;
          }
          return {
            playerId: p.id,
            playerName: p.name,
            pick: bet.pick,
            won,
            extraDelta: won ? 1 : 0,
            voidedByObjection: false
          };
        })
        .filter(Boolean);

      const activeNonVoidedBets = spectatorBetOutcomes.filter((b) => !b.voidedByObjection);
      const doubtersProvenWrong = isCorrect &&
        activeNonVoidedBets.length >= 2 &&
        activeNonVoidedBets.every((b) => b.pick === "MISS");

      const nextActiveStreak = isCorrect ? (Number(activePlayer.correctStreak) || 0) + 1 : 0;
      const absDelta = placementContext.yearDelta != null ? Math.abs(placementContext.yearDelta) : null;
      const isNeedleContext = isCorrect && placementContext.slotGapWidth != null && placementContext.slotGapWidth <= 2;

      const reactionType = pickReactionType({
        objectionStolen: !!stolenByPlayerId,
        battleBlackout: false,
        sureFailed: surePenaltyApplied,
        sureWon: sureBonusAwarded,
        objectionBlocked: isCorrect && evaluatedObjections.length >= 1,
        timedOut: clamped == null,
        needleHit: isNeedleContext,
        doubtersProvenWrong,
        hotStreak: isCorrect && nextActiveStreak >= 3,
        isCorrect,
        absDelta
      });
      const reaction = this._buildReaction(reactionType, {
        name: stolenByPlayerName || activePlayer.name,
        delta: absDelta != null ? absDelta : 0,
        streak: nextActiveStreak
      });

      const updatedActiveTl = (isCorrect && clamped != null)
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
        sureUsed,
        sureBonusAwarded,
        surePenaltyApplied,
        sureExtraDelta,
        objectionOutcome,
        objectionResults,
        stolenByPlayerId,
        stolenByPlayerName,
        spectatorBetOutcomes,
        insertedAtIndex: isCorrect ? clamped : null,
        correctStreak: nextActiveStreak,
        placementContext,
        reaction
      };

      const updatedPlayers = this.state.players.map((p) => {
        const betGain = betDeltaByPlayer[p.id] || 0;
        if (p.id === activePlayer.id) {
          const nextExtra = Math.max(0, getExtraPoints(p) + (needleBonusAwarded ? 1 : 0) + sureExtraDelta);
          return withExtraPoints(Object.assign({}, p, {
            timeline: updatedActiveTl,
            missedCards: isCorrect ? p.missedCards : p.missedCards.concat([song]),
            correctPlacements: p.correctPlacements + (isCorrect ? 1 : 0),
            correctStreak: nextActiveStreak
          }), nextExtra);
        }
        if (stolenByPlayerId && p.id === stolenByPlayerId) {
          const inserted = insertSortedByYear(p.timeline, song);
          return withExtraPoints(Object.assign({}, p, {
            timeline: inserted.timeline,
            correctPlacements: p.correctPlacements + 1,
            correctStreak: (Number(p.correctStreak) || 0) + 1
          }), getExtraPoints(p) + betGain);
        }
        if (betGain !== 0) {
          return withExtraPoints(p, getExtraPoints(p) + betGain);
        }
        return p;
      });

      this._commit({
        phase: "TURN_REVEALED",
        players: updatedPlayers,
        pendingSlotIndex: null,
        pendingObjection: null,
        spectatorBets: {},
        reveal,
        battleReveal: null,
        sureActiveByPlayer: {},
        timer: Object.assign({}, this.state.timer, { remainingMs: 0, running: false })
      });
    }

    sortLeaderboard(players) {
      return players.slice().sort((a, b) => {
        if (b.timeline.length !== a.timeline.length) return b.timeline.length - a.timeline.length;
        if (getExtraPoints(b) !== getExtraPoints(a)) return getExtraPoints(b) - getExtraPoints(a);
        return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
      });
    }

    getNextTurnPreview() {
      const st = this.state;
      if ((st.phase !== "TURN_REVEALED" && st.phase !== "BATTLE_SPECIAL_REVEAL") || st.players.length === 0) return null;
      const wasSpecial = st.phase === "BATTLE_SPECIAL_REVEAL";
      const wasBattleTurn = st.battleReveal != null || wasSpecial;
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

      // STRICT ANTI-SPOILER: In TURN_ACTIVE, TURN_OBJECTION & BATTLE_SPECIAL_ACTIVE, headline mysteryCard carries ONLY headline text.
      // year, month, monthLabel, category, wikiTitle, and wikiUrl are NEVER exposed before TURN_REVEALED / BATTLE_SPECIAL_REVEAL.
      const isHiddenMysteryPhase = st.phase === "TURN_ACTIVE" || st.phase === "TURN_OBJECTION" || st.phase === "BATTLE_SPECIAL_ACTIVE";
      const mysteryCard = (isHiddenMysteryPhase && st.currentMysterySong && isHeadline)
        ? {
            id: st.phase === "BATTLE_SPECIAL_ACTIVE" && st.specialRound
              ? `hl_special_${st.specialRound.id}`
              : `hl_turn_${st.roundNumber}_${st.activePlayerIndex}`,
            contentType: "HEADLINES",
            headline: st.currentMysterySong.headline || st.currentMysterySong.title || "",
            categoryHintHidden: true
          }
        : null;

      const viewerPlayer = viewerPlayerId ? (st.players.find((p) => p.id === viewerPlayerId) || null) : null;
      const myBet = viewerPlayerId && st.spectatorBets ? (st.spectatorBets[viewerPlayerId] || null) : null;
      const po = st.phase === "TURN_OBJECTION" ? st.pendingObjection : null;
      const myObjRaw = (po && viewerPlayerId && po.objections && po.objections[viewerPlayerId])
        ? po.objections[viewerPlayerId]
        : null;
      const myObjection = myObjRaw
        ? { slotIndex: myObjRaw.slotIndex, elapsedMs: myObjRaw.elapsedMs }
        : null;
      const objectionClient = po ? {
        activePlayerId: po.activePlayerId,
        activePlayerName: (st.players.find((p) => p.id === po.activePlayerId) || {}).name || (active ? active.name : ""),
        activeSlotIndex: po.placedSlotIndex,
        placedSlotIndex: po.placedSlotIndex,
        objectionStartedAtMs: po.startedAtMs,
        deadlineMs: po.deadlineMs,
        remainingMs: Math.max(0, po.deadlineMs - this.clockNowMs()),
        totalMs: st.timer.totalMs || this.objectionWindowMs,
        cost: OBJECTION_COST,
        canObject: Boolean(
          viewerPlayer &&
          viewerPlayer.id !== po.activePlayerId &&
          getExtraPoints(viewerPlayer) >= OBJECTION_COST &&
          !po.objections[viewerPlayer.id] &&
          !po.passedPlayerIds[viewerPlayer.id]
        ),
        hasClaimed: !!(viewerPlayerId && po.claimedPlayerIds && po.claimedPlayerIds[viewerPlayerId]),
        hasObjected: !!myObjection,
        myObjection,
        myObjectionSlot: myObjection ? myObjection.slotIndex : null,
        hasPassed: !!(viewerPlayerId && po.passedPlayerIds && po.passedPlayerIds[viewerPlayerId]),
        claimExtended: !!po.claimExtended,
        hasActiveClaim: Object.keys(po.claimedPlayerIds || {}).length > 0,
        objectionCount: Object.keys(po.objections || {}).length,
        eligibleCount: (po.eligiblePlayerIds || []).length
      } : null;

      // STRICT ANTI-SPOILER for Special Round: expose ONLY viewer's own locked guess, NEVER other players' guesses or actual year.
      const sr = (st.phase === "BATTLE_SPECIAL_INTRO" || st.phase === "BATTLE_SPECIAL_ACTIVE") ? st.specialRound : null;
      const srGuesses = sr && sr.guesses ? sr.guesses : {};
      const mySpecialGuess = sr && viewerPlayerId ? (srGuesses[viewerPlayerId] || null) : null;
      const connectedCount = st.players.filter((p) => p.connected !== false).length || st.players.length;
      const specialRoundClient = sr ? {
        id: sr.id,
        roundNumber: sr.roundNumber,
        tolerance: SPECIAL_TOLERANCE_YEARS,
        minYear: sr.minYear,
        maxYear: sr.maxYear,
        initialYear: sr.initialYear,
        introStartedAtMs: sr.introStartedAtMs,
        introDurationMs: sr.introDurationMs,
        lockedPlayerIds: Object.keys(srGuesses),
        lockedCount: Object.keys(srGuesses).length,
        connectedCount,
        totalPlayers: st.players.length,
        myLocked: mySpecialGuess != null,
        myGuessYear: mySpecialGuess ? mySpecialGuess.guessYear : null
      } : null;

      const allowAudioPreview =
        st.phase === "TURN_ACTIVE" ||
        st.phase === "TURN_OBJECTION" ||
        st.phase === "TURN_REVEALED" ||
        st.phase === "BATTLE_SPECIAL_ACTIVE" ||
        st.phase === "BATTLE_SPECIAL_REVEAL";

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
        activeDeckIsDynamic: Boolean(this.activeDeck && this.activeDeck.isDynamic),
        activeDeckDynamicFilters: (this.activeDeck && this.activeDeck.isDynamic && this.activeDeck.dynamicFilters)
          ? Object.assign({}, this.activeDeck.dynamicFilters)
          : null,
        totalSongsInDeck: st.totalSongsInDeck,
        remainingSongsInDeck: st.remainingSongsInDeck,
        roundNumber: st.roundNumber,
        isFinalRound: this.isFinalRound(),
        statusBanner: st.statusBanner || null,
        wonByTieBreaker: st.wonByTieBreaker,
        activePlayerId: active ? active.id : null,
        activePlayerName: active ? active.name : null,
        pendingSlotIndex: st.pendingSlotIndex,
        mysteryCardReady: isHiddenMysteryPhase && st.currentMysterySong != null,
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
          battleSpecialRoundMode: normalizeSpecialRoundMode(st.settings.battleSpecialRoundMode),
          enableBonusMechanics: st.settings.enableBonusMechanics !== false,
          objectionEnabled: st.settings.objectionEnabled !== false,
          spectatorBetsEnabled: st.settings.spectatorBetsEnabled !== false,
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
        specialRound: specialRoundClient,
        spectatorBet: {
          enabled: st.settings.gameMode === "CLASSIC" && st.settings.spectatorBetsEnabled !== false,
          myPick: myBet && !myBet.voidedByObjection ? myBet.pick : null,
          voidedByObjection: !!(myBet && myBet.voidedByObjection),
          betCount: Object.values(st.spectatorBets || {}).filter((b) => !b.voidedByObjection).length
        },
        objection: objectionClient,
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
              status: st.phase === "BATTLE_SPECIAL_INTRO" ? "IDLE" : (audio.status || "IDLE"),
              positionMs: st.phase === "BATTLE_SPECIAL_INTRO" ? 0 : (audio.positionMs || 0),
              durationMs: st.phase === "BATTLE_SPECIAL_INTRO" ? 0 : (audio.durationMs || 0),
              errorMessage: st.phase === "BATTLE_SPECIAL_INTRO" ? null : (audio.errorMessage || null),
              previewUrl: allowAudioPreview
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
          const extra = getExtraPoints(p);
          return {
            id: p.id,
            name: p.name,
            avatarColor: p.avatarColor,
            avatarEmoji: p.avatarEmoji,
            extraPoints: extra,
            bonusPoints: extra,
            correctStreak: Number(p.correctStreak) || 0,
            isSureActive: visibleSureActive,
            sureActive: visibleSureActive,
            cardCount: p.timeline.length,
            missedCount: p.missedCards.length,
            connected: p.connected,
            isActive: st.settings.gameMode === "CLASSIC" && st.phase !== "BATTLE_SPECIAL_INTRO" && st.phase !== "BATTLE_SPECIAL_ACTIVE" && st.phase !== "BATTLE_SPECIAL_REVEAL" && active != null && p.id === active.id,
            battleSubmitted: !!st.battleSubmissions[p.id],
            specialLocked: !!(sr && srGuesses[p.id]),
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
          sureUsed: !!st.reveal.sureUsed,
          sureBonusAwarded: !!st.reveal.sureBonusAwarded,
          surePenaltyApplied: !!st.reveal.surePenaltyApplied,
          sureExtraDelta: Number(st.reveal.sureExtraDelta) || 0,
          objectionOutcome: st.reveal.objectionOutcome || null,
          objectionResults: Array.isArray(st.reveal.objectionResults) ? st.reveal.objectionResults : [],
          stolenByPlayerId: st.reveal.stolenByPlayerId || null,
          stolenByPlayerName: st.reveal.stolenByPlayerName || null,
          spectatorBetOutcomes: Array.isArray(st.reveal.spectatorBetOutcomes) ? st.reveal.spectatorBetOutcomes : [],
          autoBonusPoints: computeAutoBonusPoints(st.reveal),
          manualBonusPoints: computeManualBonusPoints(st.reveal),
          bonusPointsEarned: computeRevealBonusPoints(st.reveal),
          insertedAtIndex: st.reveal.insertedAtIndex,
          correctStreak: Number(st.reveal.correctStreak) || 0,
          placementContext: st.reveal.placementContext || null,
          reaction: st.reveal.reaction || null
        } : null,
        battleReveal: (st.phase === "TURN_REVEALED" && st.battleReveal) ? {
          song: songToClientJson(st.battleReveal.song),
          outcomes: st.battleReveal.outcomes,
          reaction: st.battleReveal.reaction || null
        } : null,
        specialReveal: (st.phase === "BATTLE_SPECIAL_REVEAL" && st.specialReveal) ? {
          roundId: st.specialReveal.roundId,
          song: songToClientJson(st.specialReveal.song),
          actualYear: st.specialReveal.actualYear,
          tolerance: st.specialReveal.tolerance,
          minYear: st.specialReveal.minYear,
          maxYear: st.specialReveal.maxYear,
          outcomes: st.specialReveal.outcomes,
          exactHitCount: st.specialReveal.exactHitCount,
          keptCount: st.specialReveal.keptCount,
          exactPhrase: st.specialReveal.exactPhrase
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
          return this.setSureActive(req.playerId, !!req.active);
        case "/api/bet":
          return this.placeSpectatorBet(req.playerId, req.pick);
        case "/api/place":
          return this.placeCard(
            req.playerId,
            req.slotIndex,
            typeof req.sureActive === "boolean" ? req.sureActive : undefined
          );
        case "/api/special/guess":
        case "SUBMIT_SPECIAL_YEAR_GUESS":
          return this.submitSpecialYearGuess(req.playerId, req.year != null ? req.year : req.guessYear);
        case "/api/special/continue":
          return this.advanceSpecialIntro();
        case "/api/objection/claim":
        case "START_OBJECTION_DRAG":
          return this.claimObjection(req.playerId);
        case "/api/objection/cancel":
          return this.cancelClaimObjection(req.playerId);
        case "/api/objection":
        case "PLACE_OBJECTION_SLOT":
          return this.submitObjection(req.playerId, req.slotIndex);
        case "/api/objection/pass":
        case "PASS_OBJECTION":
          return this.passObjection(req.playerId);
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
    OBJECTION_COST,
    OBJECTION_WINDOW_MS,
    OBJECTION_CLAIM_EXTEND_MS,
    SPECIAL_INTRO_MS,
    SPECIAL_TOLERANCE_YEARS,
    EXACT_YEAR_PHRASES,
    normalizeSpecialRoundMode,
    computeSpecialYearBounds,
    shouldTriggerBattleSpecialRound,
    insertSortedByYear,
    isNeedleEyeSlot,
    formatInterval,
    computePlacementContext,
    REACTION_PRIORITY,
    REACTION_SVG_BY_TYPE,
    REACTION_POOLS,
    pickReactionType,
    formatReactionComment,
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
