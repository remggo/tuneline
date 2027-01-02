(() => {
  const EMOJIS = ["🎧", "🎸", "🎤", "🎹", "🥁", "🎺", "💿", "⭐"];
  const COLORS = ["#FF4D6D", "#3A86FF", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899", "#0EA5E9", "#F97316"];

  let playerId = localStorage.getItem("tuneline_player_id") || "";
  let playerName = localStorage.getItem("tuneline_player_name") || "";
  let selectedEmoji = localStorage.getItem("tuneline_avatar_emoji") || EMOJIS[0];
  let selectedColor = localStorage.getItem("tuneline_avatar_color") || COLORS[0];

  let currentState = null;
  let selectedSlot = null;
  let objectionSubmitInFlight = false;
  let spectatorBetEditing = false;
  let lastObjectionPhaseActive = false;
  let lastObjScrolledTurnKey = "";
  let lastActiveTurnKey = "";
  let lastRenderedBoardKey = "";
  let lastViewedPlayerId = "";
  let lastSpecHoveredSlot = null;
  let lastRevealSignature = "";
  let lastReactionSvgKey = "";
  let lastSfxRevealKey = "";
  let lastWonSongId = "";
  let lastStatusBanner = "";
  let spectatorMode = "active"; // "active" = live active player's cards, "mine" = my own cards
  let revealAnimTimers = [];
  const REVEAL_DISMISS_GUARD_MS = 0;
  let revealUnlockAtMs = 0;
  let revealGuardTimer = null;
  let timerAnchorLocalMs = 0;
  let timerAnchorRemainingMs = 0;
  let timerTotalMs = 0;
  let timerRunning = false;
  let timerTurnKey = "";
  let timerLastSecs = null;
  let timerLastPhase = "";
  let timerLastLabel = "";
  let lastAudioPausedState = null;
  let timerFillEl = null;
  let timerSecEl = null;
  let timerLabelEl = null;
  let forceEditProfile = false;
  let autoJoinInFlight = false;
  let hostEmbeddedFullscreen = false;
  let iosFocusMode = false;

  // Player-side optional local audio playback (opt-in per remote device)
  let localAudioEnabled = false;
  try {
    localAudioEnabled = localStorage.getItem("tuneline_local_audio_enabled") === "1";
  } catch (_) {}
  let localAudioEl = null;
  let localAudioUrl = null;
  let localAudioTrackToken = 0;
  let localAudioReplaySeq = 0;
  let localAudioLimitMs = 30000;
  let localAudioAutoplayBlocked = false;
  let localAudioUnlocked = false;

  // Screen Wake Lock state (user toggle + Fullscreen / Focus Mode)
  let screenWakeLock = null;
  let wakeLockRequestInFlight = false;
  let userWakeLockEnabled = false;
  try {
    userWakeLockEnabled = localStorage.getItem("tuneline_wake_lock") === "1";
  } catch (_) {}
  let keepAwakeVideoEl = null;
  let keepAwakeStream = null;
  let keepAwakeCanvasTimer = null;
  let keepAwakeAudioCtx = null;
  let keepAwakeFallbackActive = false;

  // Drag & Drop state (Pointer Events for touch + mouse!)
  let dragActive = false;
  let dragPointerId = null;
  let dragSourceEl = null;
  let dragOriginSlot = null;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  let hoveredSlotIdx = null;
  let autoScrollDir = 0;
  let dragHasEnteredBoard = false;
  let dragArmedLeftEdge = false;
  let dragArmedRightEdge = false;
  let hasPlacedFirstCardInSession = false;

  // Live countdown anchor for TURN_OBJECTION
  let objectionDeadlineLocalMs = 0;
  let objectionTotalMs = 5000;
  let objectionLastSecs = null;
  let objectionLastKey = "";

  // Special Round ("Jahr raten ±2 Jahre") local UI state
  let specialDraftRoundId = "";
  let specialDraftYear = 1990;
  let lastSpecialIntroKey = "";
  let lastSpecialExactSvgKey = "";
  let lastSpecialRangeBoundsKey = "";
  let lastSpecialMusicBackKey = "";
  let specialLockInFlight = false;

  const $ = (id) => document.getElementById(id);

  function svgIcon(id, size = 16, extraClass = "") {
    const vb = (id === "icon-check" || id === "icon-cross") ? "0 0 16 16" : "0 0 20 20";
    const cls = extraClass ? `tl-svg-icon ${extraClass}` : "tl-svg-icon";
    return `<svg class="${cls}" viewBox="${vb}" width="${size}" height="${size}" aria-hidden="true"><use href="#${id}" /></svg>`;
  }

  window.TuneLineIcons = { svg: svgIcon };

  let lastLobbyContentSwitchKey = "";
  let cachedMusicPlaylistChipSvg = "";
  let lastDeckCardBackKey = "";
  let lastRevealCardBackKey = "";
  let lastDragGhostBackKey = "";

  function pressIcons() {
    return window.TuneLinePressIcons || null;
  }

  function isHeadlineState(state) {
    if (!state) return false;
    if (String(state.contentType || "").toUpperCase() === "HEADLINES") return true;
    if (state.settings && String(state.settings.contentType || "").toUpperCase() === "HEADLINES") return true;
    if (state.mysteryCard && String(state.mysteryCard.contentType || "").toUpperCase() === "HEADLINES") return true;
    return false;
  }

  function renderCardBackSvgForMode(isHl, idAttr, suffix, paused) {
    const icons = pressIcons();
    if (!icons) return "";
    if (isHl && typeof icons.renderPressCardBackSvg === "function") {
      return icons.renderPressCardBackSvg({ idAttr, suffix, paused: false });
    }
    if (!isHl && typeof icons.renderMusicCardBackSvg === "function") {
      return icons.renderMusicCardBackSvg({ idAttr, suffix, paused: !!paused });
    }
    return "";
  }

  function syncDeckAndGhostCardBacks(isHl, isAudioPaused, activeHeadlineText) {
    const deckSlot = $("deckCardBackSlot");
    if (deckSlot) {
      if (isHl) {
        if (deckSlot.firstChild) deckSlot.innerHTML = "";
        lastDeckCardBackKey = "";
      } else {
        const deckKey = "MUSIC";
        if (deckKey !== lastDeckCardBackKey || !deckSlot.firstChild) {
          lastDeckCardBackKey = deckKey;
          deckSlot.innerHTML = renderCardBackSvgForMode(false, "svg-card-back-music-deck", "deck", isAudioPaused);
        }
      }
    }

    const ghostSlot = $("dragGhostBackSlot");
    const ghostCard = $("dragGhostCard");
    const ghostBackBody = $("dragGhostBackBody");
    const ghostHlBody = $("dragGhostHeadlineBody");
    const ghostHlText = $("dragGhostHeadlineText");
    if (ghostSlot) {
      const ghostKey = isHl ? "HEADLINES" : "MUSIC";
      if (ghostKey !== lastDragGhostBackKey || !ghostSlot.firstChild) {
        lastDragGhostBackKey = ghostKey;
        ghostSlot.innerHTML = renderCardBackSvgForMode(
          isHl,
          isHl ? "svg-card-back-press-ghost" : "svg-card-back-music-ghost",
          isHl ? "ghost-p" : "ghost-m",
          isAudioPaused
        );
      }
    }
    const useHeadlineGhost = Boolean(isHl && activeHeadlineText);
    if (ghostBackBody) ghostBackBody.classList.toggle("hidden", useHeadlineGhost);
    if (ghostHlBody) {
      ghostHlBody.classList.toggle("hidden", !useHeadlineGhost);
      ghostHlBody.setAttribute("aria-hidden", useHeadlineGhost ? "false" : "true");
    }
    if (ghostHlText && useHeadlineGhost) {
      ghostHlText.textContent = activeHeadlineText;
    }
    if (ghostCard) {
      ghostCard.classList.toggle("is-headline-ghost", useHeadlineGhost);
      ghostCard.classList.toggle("card-back-face", !useHeadlineGhost);
      ghostCard.classList.toggle("has-animated-back", !useHeadlineGhost);
      ghostCard.classList.toggle("is-press-back", !!isHl && !useHeadlineGhost);
      ghostCard.classList.toggle("is-paused", !isHl && !!isAudioPaused);
    }
  }

  function syncRevealCardBack(isHl, isAudioPaused) {
    const revealSlot = $("revealCardBackSlot");
    const revealFace = $("revealCardBackFace");
    const key = isHl ? "HEADLINES" : "MUSIC";
    if (revealSlot && (key !== lastRevealCardBackKey || !revealSlot.firstChild)) {
      lastRevealCardBackKey = key;
      revealSlot.innerHTML = renderCardBackSvgForMode(
        isHl,
        isHl ? "svg-card-back-press-anim" : "svg-card-back-music-anim",
        isHl ? "reveal-p" : "reveal-m",
        isAudioPaused
      );
    }
    if (revealFace) {
      revealFace.classList.toggle("is-press-back", !!isHl);
    }
  }

  function headlineSizeClass(text) {
    const len = String(text || "").trim().length;
    if (len > 115) return "is-long";
    if (len > 74) return "is-medium";
    return "";
  }

  function cardHeadlineSizeClass(text) {
    const len = String(text || "").trim().length;
    if (len > 86) return "is-xl-text";
    if (len > 55) return "is-long-text";
    return "";
  }

  function applyCardHeadlineSizeClasses(el, text, isHl) {
    if (!el) return;
    const cls = isHl ? cardHeadlineSizeClass(text) : "";
    el.classList.toggle("is-long-text", cls === "is-long-text");
    el.classList.toggle("is-xl-text", cls === "is-xl-text");
  }

  function getActiveHeadlineText(state) {
    if (!isHeadlineState(state)) return "";
    return (state.mysteryCard && (state.mysteryCard.headline || state.mysteryCard.title)) || "";
  }

  function syncHeadlineDragReminder(active) {
    const banner = $("headlineSpectatorBanner");
    if (!banner) return;
    const isHl = isHeadlineState(currentState);
    const hlText = getActiveHeadlineText(currentState);
    if (active && isHl && hlText) {
      const specHlHeader = $("headlineSpectatorHeaderSlot");
      if (specHlHeader && !specHlHeader.firstChild) {
        const icons = pressIcons();
        if (icons && typeof icons.renderPressHeaderSvg === "function") {
          specHlHeader.innerHTML = icons.renderPressHeaderSvg("svg-press-header-spec");
        }
      }
      const specHlText = $("headlineSpectatorText");
      if (specHlText) specHlText.textContent = hlText;
      banner.classList.add("is-drag-reminder");
      banner.classList.remove("hidden");
    } else {
      banner.classList.remove("is-drag-reminder");
      if (currentState) {
        const isBattle = currentState.gameMode === "BATTLE";
        const battle = currentState.battle || {};
        const isActiveMe = isBattle ? true : currentState.activePlayerId === playerId;
        const isMyTurn = isBattle
          ? (currentState.phase === "TURN_ACTIVE" && !battle.mySubmitted)
          : (isActiveMe && currentState.phase === "TURN_ACTIVE");
        const showBattleLocked = isBattle && currentState.phase === "TURN_ACTIVE" && !!battle.mySubmitted;
        const shouldStayVisible = isHl && currentState.phase === "TURN_ACTIVE" && !isMyTurn && !showBattleLocked;
        banner.classList.toggle("hidden", !shouldStayVisible);
      } else {
        banner.classList.add("hidden");
      }
    }
  }

  function renderHeadlineCardBodyHtml(headlineText, headerIdAttr, captionText, extraClass = "") {
    const icons = pressIcons();
    const headerSvg = icons && typeof icons.renderPressHeaderSvg === "function"
      ? icons.renderPressHeaderSvg(headerIdAttr)
      : "";
    const text = String(headlineText || "").trim() || "Schlagzeile wird geladen…";
    const sizeCls = headlineSizeClass(text);
    const captionHtml = captionText
      ? `<div class="headline-card-caption">${escapeHtml(captionText)}</div>`
      : "";
    return `
      <div class="headline-mystery-body${extraClass ? ` ${extraClass}` : ""}">
        <div class="headline-press-header-slot">${headerSvg}</div>
        <div class="headline-mystery-rule" aria-hidden="true"></div>
        <div class="headline-card-text${sizeCls ? ` ${sizeCls}` : ""}">${escapeHtml(text)}</div>
        ${captionHtml}
      </div>
    `;
  }

  function safeWikiUrl(rawUrl) {
    const icons = pressIcons();
    if (icons && typeof icons.validateWikiUrl === "function") {
      return icons.validateWikiUrl(rawUrl);
    }
    if (typeof rawUrl !== "string") return "";
    try {
      const parsed = new URL(rawUrl.trim());
      return (parsed.protocol === "https:" && parsed.hostname === "de.wikipedia.org") ? parsed.toString() : "";
    } catch (_) {
      return "";
    }
  }

  function shortMonthLabel(month) {
    const m = Number(month);
    const shorts = ["", "Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
    return (Number.isInteger(m) && m >= 1 && m <= 12) ? shorts[m] : "";
  }

  function fullMonthLabel(month, fallback) {
    if (fallback) return String(fallback);
    const icons = pressIcons();
    if (icons && typeof icons.monthLabelFor === "function") {
      return icons.monthLabelFor(month);
    }
    return shortMonthLabel(month);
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

  function formatPossessive(name) {
    const clean = String(name || "").trim();
    if (!clean) return "";
    return /[sßxz]$/i.test(clean) ? `${clean}’` : `${clean}s`;
  }

  function formatBonusPoints(count) {
    const n = Math.max(0, Number(count) || 0);
    return n === 1 ? "+1 Punkt" : `+${n} Punkte`;
  }

  function renderTimelineCardInner(card, topRightHtml) {
    const isHl = card && String(card.contentType || "").toUpperCase() === "HEADLINES";
    if (isHl) {
      const icons = pressIcons();
      const catMeta = icons && typeof icons.getCategoryMeta === "function" ? icons.getCategoryMeta(card.category) : null;
      const catSvg = icons && typeof icons.getTopicSvg === "function" ? icons.getTopicSvg(card.category) : "";
      const mLabel = fullMonthLabel(card.month, card.monthLabel);
      const yearSub = mLabel ? `<div class="era-card-month">${escapeHtml(mLabel)}</div>` : "";
      const catBadge = catMeta
        ? `<div class="era-card-cat-badge" title="${escapeHtml(catMeta.label)}"><span class="era-card-cat-icon">${catSvg}</span><span class="era-card-cat-label">${escapeHtml(catMeta.label.split(" ")[0])}</span></div>`
        : "";
      const hlTitle = cleanWikiMarkup(card.headline || card.title || "");
      const sizeCls = cardHeadlineSizeClass(hlTitle);
      return `
        <div class="era-card-top">
          <span class="era-pill">${escapeHtml(card.eraLabel)}</span>
          ${topRightHtml}
        </div>
        <div class="era-card-year-wrap">
          <div class="era-card-year">${card.year}</div>
          ${yearSub}
        </div>
        ${catBadge}
        <div class="era-card-info is-headline-info">
          <div class="era-card-title is-headline-title${sizeCls ? ` ${sizeCls}` : ""}">${escapeHtml(hlTitle)}</div>
        </div>
      `;
    }
    return `
      <div class="era-card-top">
        <span class="era-pill">${escapeHtml(card.eraLabel)}</span>
        ${topRightHtml}
      </div>
      <div class="era-card-year">${card.year}</div>
      <div class="era-card-info">
        <div class="era-card-title">${escapeHtml(cleanWikiMarkup(card.title))}</div>
        <div class="era-card-artist">${escapeHtml(cleanWikiMarkup(card.artist))}</div>
      </div>
    `;
  }

  function isNeedleEyeSlotClient(cards, slotIdx) {
    if (!Array.isArray(cards) || slotIdx == null) return false;
    const idx = Number(slotIdx);
    if (!Number.isInteger(idx) || idx <= 0 || idx >= cards.length) return false;
    const leftYear = Number(cards[idx - 1] && cards[idx - 1].year);
    const rightYear = Number(cards[idx] && cards[idx].year);
    if (!Number.isFinite(leftYear) || !Number.isFinite(rightYear)) return false;
    const diff = rightYear - leftYear;
    return diff >= 0 && diff <= 2;
  }

  let lastRevealSummarySongId = null;

  function updateRevealWikiAndMeta(song, isHl) {
    const monthLineEl = $("revealMonthLine");
    const catBadgeEl = $("revealCategoryBadge");
    const summaryIconEl = $("revealSongSummaryIcon");
    const summaryTextEl = $("revealSongSummaryText");
    const contextBoxEl = $("revealContextBox");
    const summaryRowEl = $("revealSummaryRow");
    const contextIconEl = $("revealContextIcon");
    const contextTextEl = $("revealContextText");
    const contextFooterEl = $("revealContextFooter");
    const contextMoreEl = $("revealContextMore");
    const wikiRowEl = $("revealWikiRow");
    const wikiLinkEl = $("revealWikiLink");
    const wikiLinkIconEl = $("revealWikiLinkIcon");
    const wikiLinkLabelEl = $("revealWikiLinkLabel");
    const wikiExtIconEl = $("revealWikiExtIcon");
    const icons = pressIcons();

    const cleanSummary = (song && typeof song.summary === "string") ? song.summary.trim() : "";
    const validUrl = isHl ? safeWikiUrl(song && song.wikiUrl) : "";

    if (isHl) {
      const mFull = fullMonthLabel(song.month, song.monthLabel);
      if (monthLineEl) {
        monthLineEl.textContent = mFull || "";
        monthLineEl.classList.toggle("hidden", !mFull);
      }
      const catMeta = icons && typeof icons.getCategoryMeta === "function" ? icons.getCategoryMeta(song.category) : null;
      const catSvg = icons && typeof icons.getTopicSvg === "function" ? icons.getTopicSvg(song.category) : "";
      if (catBadgeEl) {
        if (catMeta) {
          const shortCatLabel = String(catMeta.label || "").split(" ")[0] || catMeta.label;
          catBadgeEl.setAttribute("title", catMeta.label);
          catBadgeEl.innerHTML = `<span class="reveal-cat-icon" aria-hidden="true">${catSvg}</span><span class="reveal-cat-label">${escapeHtml(shortCatLabel)}</span>`;
          catBadgeEl.classList.remove("hidden");
        } else {
          catBadgeEl.classList.add("hidden");
          catBadgeEl.innerHTML = "";
        }
      }
      if (summaryIconEl && icons && icons.SVG_WIKI_SOURCE) {
        summaryIconEl.innerHTML = icons.SVG_WIKI_SOURCE;
      }
      const headlineStr = cleanWikiMarkup(song.headline || song.title || "");
      if (summaryTextEl) {
        summaryTextEl.textContent = mFull
          ? `${headlineStr} (${mFull} ${song.year})`
          : `${headlineStr} (${song.year})`;
      }
    } else {
      if (monthLineEl) {
        monthLineEl.textContent = "";
        monthLineEl.classList.add("hidden");
      }
      if (catBadgeEl) {
        catBadgeEl.innerHTML = "";
        catBadgeEl.classList.add("hidden");
      }
      if (summaryIconEl) {
        summaryIconEl.innerHTML = svgIcon("icon-music", 17);
      }
      if (summaryTextEl) {
        summaryTextEl.textContent = `${cleanWikiMarkup(song.title)} — ${cleanWikiMarkup(song.artist)} (${song.year})`;
      }
    }

    // Compact collapsible summary (Musik & Headlines — hidden cleanly when absent!)
    const songKey = song ? `${song.id || ""}|${cleanSummary}` : "";
    let showMoreToggle = false;
    if (summaryRowEl && contextTextEl) {
      if (cleanSummary) {
        if (lastRevealSummarySongId !== songKey) {
          lastRevealSummarySongId = songKey;
          summaryRowEl.classList.remove("is-expanded");
          summaryRowEl.setAttribute("aria-expanded", "false");
        }
        if (contextIconEl) {
          contextIconEl.innerHTML = (icons && icons.SVG_SUMMARY) ? icons.SVG_SUMMARY : svgIcon("icon-summary", 18);
        }
        contextTextEl.textContent = cleanSummary;
        summaryRowEl.classList.remove("hidden");
        showMoreToggle = cleanSummary.length > 82;
        const expandedNow = summaryRowEl.classList.contains("is-expanded");
        if (contextMoreEl) {
          contextMoreEl.classList.toggle("hidden", !showMoreToggle);
          contextMoreEl.setAttribute("aria-expanded", expandedNow ? "true" : "false");
          contextMoreEl.textContent = expandedNow ? "Weniger ⌃" : "Mehr ⌄";
        }
      } else {
        lastRevealSummarySongId = null;
        summaryRowEl.classList.add("hidden");
        summaryRowEl.classList.remove("is-expanded");
        summaryRowEl.setAttribute("aria-expanded", "false");
        contextTextEl.textContent = "";
        if (contextMoreEl) {
          contextMoreEl.classList.add("hidden");
          contextMoreEl.setAttribute("aria-expanded", "false");
        }
      }
    }

    // Compact inline Wikipedia source link (Headlines only, strictly https://de.wikipedia.org/...)
    if (wikiRowEl && wikiLinkEl) {
      if (validUrl) {
        wikiLinkEl.href = validUrl;
        if (wikiLinkIconEl && icons && icons.SVG_WIKI_SOURCE) {
          wikiLinkIconEl.innerHTML = icons.SVG_WIKI_SOURCE;
        }
        if (wikiLinkLabelEl) {
          wikiLinkLabelEl.textContent = "Wikipedia";
        }
        if (wikiExtIconEl) {
          wikiExtIconEl.innerHTML = (icons && icons.SVG_EXT_LINK) ? icons.SVG_EXT_LINK : svgIcon("icon-external-link", 13);
        }
        wikiRowEl.classList.remove("hidden");
      } else {
        wikiRowEl.classList.add("hidden");
      }
    }

    if (contextFooterEl) {
      contextFooterEl.classList.toggle("hidden", !(showMoreToggle || validUrl));
    }

    if (contextBoxEl) {
      const hasAnyContext = Boolean(cleanSummary || validUrl);
      contextBoxEl.classList.toggle("hidden", !hasAnyContext);
      contextBoxEl.classList.toggle("has-summary", Boolean(cleanSummary));
      contextBoxEl.classList.toggle("has-wiki-only", !cleanSummary && Boolean(validUrl));
    }
  }

  function renderAutoBonusBar(record, viewerId = playerId) {
    const bar = $("revealAutoBonusBar");
    if (!bar) return;
    if (!record) {
      bar.innerHTML = "";
      bar.classList.add("hidden");
      return;
    }
    const icons = pressIcons();
    const needleSvg = (icons && icons.SVG_NEEDLE) ? icons.SVG_NEEDLE : svgIcon("icon-needle", 16);
    const sureSvg = (icons && icons.SVG_SURE_CHIP) ? icons.SVG_SURE_CHIP : svgIcon("icon-sure-chip", 16);
    const betSvg = (icons && icons.SVG_BET) ? icons.SVG_BET : svgIcon("icon-bet", 16);
    const badges = [];
    if (record.needleBonusAwarded) {
      badges.push(`<span class="auto-bonus-pill is-needle"><span class="auto-bonus-ic" aria-hidden="true">${needleSvg}</span><span>Nadelöhr +1</span></span>`);
    }
    if (record.sureBonusAwarded) {
      badges.push(`<span class="auto-bonus-pill is-sure-ok"><span class="auto-bonus-ic" aria-hidden="true">${sureSvg}</span><span>Sicher! +1 Extra</span></span>`);
    } else if (record.surePenaltyApplied) {
      badges.push(`<span class="auto-bonus-pill is-sure-lost"><span class="auto-bonus-ic" aria-hidden="true">${sureSvg}</span><span>Sicher! −1 Extra</span></span>`);
    }
    // Note: Einspruch results are consolidated into the single structured protocol table inside #revealPlacementStrip.
    if (Array.isArray(record.spectatorBetOutcomes) && viewerId) {
      const myBet = record.spectatorBetOutcomes.find((b) => b.playerId === viewerId);
      if (myBet && myBet.won) {
        badges.push(`<span class="auto-bonus-pill is-bet-ok"><span class="auto-bonus-ic" aria-hidden="true">${betSvg}</span><span>Wette richtig +1 Extra</span></span>`);
      } else if (myBet && myBet.voidedByObjection) {
        badges.push(`<span class="auto-bonus-pill is-objection-lost"><span class="auto-bonus-ic" aria-hidden="true">${betSvg}</span><span>Tipp aufgehoben wegen Einspruch</span></span>`);
      }
    }
    if (badges.length === 0) {
      bar.innerHTML = "";
      bar.classList.add("hidden");
    } else {
      bar.innerHTML = badges.join("");
      bar.classList.remove("hidden");
    }
  }

  function isHostEmbeddedWebView() {
    return !!(window.TuneLineHost && typeof window.TuneLineHost.toggleFullscreen === "function");
  }

  // Fullscreen & iPhone Safari Focus Mode support
  function supportsNativeFullscreen() {
    if (isHostEmbeddedWebView()) {
      return true;
    }
    const el = document.documentElement;
    return !!(
      (document.fullscreenEnabled && typeof el.requestFullscreen === "function") ||
      (document.webkitFullscreenEnabled && typeof el.webkitRequestFullscreen === "function")
    );
  }

  function isBrowserFullscreen() {
    return !!(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.msFullscreenElement ||
      hostEmbeddedFullscreen ||
      iosFocusMode
    );
  }

  function isStandaloneFullscreen() {
    return !!(
      window.navigator.standalone === true ||
      (window.matchMedia && (
        window.matchMedia("(display-mode: fullscreen)").matches ||
        window.matchMedia("(display-mode: standalone)").matches
      ))
    );
  }

  function hasNativeWakeLockBridge() {
    return !!(window.TuneLineHost && typeof window.TuneLineHost.setKeepScreenOn === "function");
  }

  function isWakeLockSupported() {
    if (hasNativeWakeLockBridge()) return true;
    return !!(
      window.isSecureContext &&
      "wakeLock" in navigator &&
      navigator.wakeLock &&
      typeof navigator.wakeLock.request === "function"
    );
  }

  function isWakeLockEnabled() {
    if (hasNativeWakeLockBridge() && typeof window.TuneLineHost.isKeepScreenOn === "function") {
      try { return !!window.TuneLineHost.isKeepScreenOn(); } catch (_) {}
    }
    return !!userWakeLockEnabled;
  }

  async function setWakeLockEnabled(enabled) {
    const next = !!enabled;
    userWakeLockEnabled = next;
    try {
      localStorage.setItem("tuneline_wake_lock", next ? "1" : "0");
    } catch (_) {}
    if (hasNativeWakeLockBridge()) {
      try { window.TuneLineHost.setKeepScreenOn(next); } catch (_) {}
    } else if (next) {
      await requestNativeScreenWakeLock();
    } else if (!isBrowserFullscreen() && !isStandaloneFullscreen()) {
      releaseScreenWakeLock();
    }
    if (window.TuneLineStaticApp && typeof window.TuneLineStaticApp.onWakeLockChanged === "function") {
      window.TuneLineStaticApp.onWakeLockChanged(next);
    }
    return next;
  }

  function shouldKeepScreenAwake() {
    return userWakeLockEnabled || isBrowserFullscreen() || isStandaloneFullscreen();
  }

  function stopKeepAwakeVideoFallback() {
    keepAwakeFallbackActive = false;
    if (keepAwakeCanvasTimer) {
      clearInterval(keepAwakeCanvasTimer);
      keepAwakeCanvasTimer = null;
    }
    if (keepAwakeVideoEl) {
      try { keepAwakeVideoEl.pause(); } catch (_) {}
      try { keepAwakeVideoEl.srcObject = null; } catch (_) {}
      try { keepAwakeVideoEl.remove(); } catch (_) {}
      keepAwakeVideoEl = null;
    }
    if (keepAwakeStream) {
      try { keepAwakeStream.getTracks().forEach((t) => t.stop()); } catch (_) {}
      keepAwakeStream = null;
    }
    if (keepAwakeAudioCtx) {
      try { keepAwakeAudioCtx.close(); } catch (_) {}
      keepAwakeAudioCtx = null;
    }
  }

  function startKeepAwakeVideoFallback() {
    if (isHostEmbeddedWebView()) return;
    if (keepAwakeFallbackActive && keepAwakeVideoEl && !keepAwakeVideoEl.paused) return;

    try {
      stopKeepAwakeVideoFallback();

      const canvas = document.createElement("canvas");
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext("2d");
      if (!ctx || typeof canvas.captureStream !== "function") return;

      let tick = 0;
      const paintFrame = () => {
        ctx.fillStyle = (tick++ % 2 === 0) ? "#F7F8FC" : "#F6F7FB";
        ctx.fillRect(0, 0, 16, 16);
      };
      paintFrame();

      const stream = canvas.captureStream(1);
      keepAwakeStream = stream;

      // Attach an inaudible audio track so mobile browsers over plain HTTP LAN
      // (where navigator.wakeLock is unavailable) reliably engage their display wake lock.
      let hasSilentAudio = false;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const audioCtx = new AudioCtx();
          const dest = audioCtx.createMediaStreamDestination();
          const gain = audioCtx.createGain();
          gain.gain.value = 0.0001;
          const osc = audioCtx.createOscillator();
          osc.frequency.value = 20;
          osc.connect(gain);
          gain.connect(dest);
          osc.start();
          if (audioCtx.state === "suspended") {
            audioCtx.resume().catch(() => {});
          }
          dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
          keepAwakeAudioCtx = audioCtx;
          hasSilentAudio = true;
        }
      } catch (_) {
        hasSilentAudio = false;
      }

      const video = document.createElement("video");
      video.playsInline = true;
      video.setAttribute("playsinline", "");
      video.setAttribute("webkit-playsinline", "");
      video.setAttribute("aria-hidden", "true");
      video.tabIndex = -1;
      video.loop = true;
      video.disableRemotePlayback = true;
      video.disablePictureInPicture = true;
      video.muted = !hasSilentAudio;
      video.volume = hasSilentAudio ? 0.01 : 0;
      video.srcObject = stream;
      // Visible to browser layout (>=20% viewport for Chromium VideoWakeLock) while invisible & click-through
      video.style.cssText =
        "position:fixed;top:0;left:0;width:55vw;height:55vh;opacity:0.001;pointer-events:none;z-index:9999;";
      document.body.appendChild(video);
      keepAwakeVideoEl = video;
      keepAwakeFallbackActive = true;

      keepAwakeCanvasTimer = setInterval(() => {
        if (document.visibilityState === "visible" && keepAwakeFallbackActive) {
          paintFrame();
        }
      }, 1500);

      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          // If unmuted autoplay was blocked (e.g. non-gesture resume), retry muted
          if (!keepAwakeVideoEl) return;
          keepAwakeVideoEl.muted = true;
          keepAwakeVideoEl.play().catch(() => {
            stopKeepAwakeVideoFallback();
          });
        });
      }
    } catch (_) {
      stopKeepAwakeVideoFallback();
    }
  }

  async function requestNativeScreenWakeLock() {
    if (isHostEmbeddedWebView()) return true;
    if (screenWakeLock && !screenWakeLock.released) return true;
    if (!("wakeLock" in navigator) || !navigator.wakeLock || typeof navigator.wakeLock.request !== "function") {
      return false;
    }
    if (wakeLockRequestInFlight) return true;
    wakeLockRequestInFlight = true;
    try {
      const sentinel = await navigator.wakeLock.request("screen");
      screenWakeLock = sentinel;
      sentinel.addEventListener("release", () => {
        if (screenWakeLock === sentinel) {
          screenWakeLock = null;
        }
        if (document.visibilityState === "visible" && shouldKeepScreenAwake()) {
          syncScreenWakeLock();
        }
      });
      // Native Wake Lock succeeded — stop fallback video if it was pre-armed
      stopKeepAwakeVideoFallback();
      return true;
    } catch (_) {
      return false;
    } finally {
      wakeLockRequestInFlight = false;
    }
  }

  function releaseScreenWakeLock() {
    if (screenWakeLock) {
      const sentinel = screenWakeLock;
      screenWakeLock = null;
      try { sentinel.release().catch(() => {}); } catch (_) {}
    }
    stopKeepAwakeVideoFallback();
  }

  function armWakeLockFromGesture() {
    if (isHostEmbeddedWebView()) return;
    const hasNativeApi = !!(
      window.isSecureContext &&
      "wakeLock" in navigator &&
      navigator.wakeLock &&
      typeof navigator.wakeLock.request === "function"
    );
    if (hasNativeApi) {
      requestNativeScreenWakeLock().then((ok) => {
        if (!ok && shouldKeepScreenAwake()) {
          startKeepAwakeVideoFallback();
        }
      });
    } else {
      // Plain HTTP LAN (e.g. http://192.168.x.x:8080): start silent keep-awake video immediately inside gesture
      startKeepAwakeVideoFallback();
    }
  }

  async function syncScreenWakeLock() {
    if (isHostEmbeddedWebView()) return;
    if (!shouldKeepScreenAwake()) {
      releaseScreenWakeLock();
      return;
    }
    if (document.visibilityState !== "visible") return;
    const nativeOk = await requestNativeScreenWakeLock();
    if (!nativeOk && shouldKeepScreenAwake()) {
      startKeepAwakeVideoFallback();
    }
  }

  function updateFullscreenButtonUI() {
    const active = isBrowserFullscreen();
    const btn = $("btnFullscreen");
    if (btn) {
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.title = active
        ? "Vollbild beenden (Bildschirm bleibt aktiv)"
        : "Vollbild & Querformat (Bildschirm bleibt aktiv)";
      const iconEl = $("fullscreenIcon");
      if (iconEl) iconEl.innerHTML = svgIcon(active ? "icon-fullscreen-exit" : "icon-fullscreen", 17);
    }
    if (window.TuneLineStaticApp && typeof window.TuneLineStaticApp.onFullscreenChanged === "function") {
      window.TuneLineStaticApp.onFullscreenChanged(active);
    }
  }

  window.onHostFullscreenChanged = (isFullscreen) => {
    hostEmbeddedFullscreen = !!isFullscreen;
    updateFullscreenButtonUI();
  };
  window.onTuneLineHostFullscreenChanged = window.onHostFullscreenChanged;

  async function toggleFullscreen() {
    if (isHostEmbeddedWebView()) {
      window.TuneLineHost.toggleFullscreen();
      return;
    }

    // iPhone Safari fallback: native Fullscreen API is blocked by iOS WebKit
    if (!supportsNativeFullscreen()) {
      iosFocusMode = !iosFocusMode;
      document.body.classList.toggle("ios-focus-mode", iosFocusMode);
      if (iosFocusMode) {
        armWakeLockFromGesture();
        try { window.scrollTo(0, 1); } catch (_) {}
        if (sessionStorage.getItem("tuneline_hide_ios_tip") !== "1") {
          $("iosFullscreenTip").classList.remove("hidden");
        }
        showToast("Fokus-Modus aktiv – Bildschirm bleibt wach.");
      } else {
        $("iosFullscreenTip").classList.add("hidden");
        releaseScreenWakeLock();
      }
      updateFullscreenButtonUI();
      return;
    }

    const entering = !isBrowserFullscreen();
    if (entering) {
      // Arm synchronously inside click gesture before awaiting requestFullscreen
      armWakeLockFromGesture();
    }

    try {
      if (entering) {
        const el = document.documentElement;
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        if (screen.orientation && typeof screen.orientation.lock === "function") {
          screen.orientation.lock("landscape").catch(() => {});
        }
        showToast("Vollbild aktiv – Bildschirm bleibt wach.");
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        if (screen.orientation && typeof screen.orientation.unlock === "function") {
          try { screen.orientation.unlock(); } catch (_) {}
        }
      }
    } catch (_) {
      // Fallback to compact focus mode if browser rejects requestFullscreen
      iosFocusMode = !iosFocusMode;
      document.body.classList.toggle("ios-focus-mode", iosFocusMode);
      if (iosFocusMode) {
        armWakeLockFromGesture();
        showToast("Fokus-Modus aktiv – Bildschirm bleibt wach.");
      }
    } finally {
      updateFullscreenButtonUI();
      syncScreenWakeLock();
    }
  }

  function handleFullscreenChange() {
    updateFullscreenButtonUI();
    syncScreenWakeLock();
  }

  document.addEventListener("fullscreenchange", handleFullscreenChange);
  document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      syncScreenWakeLock();
    }
  });
  function isCurrentUserHost() {
    const staticApp = window.TuneLineStaticApp || null;
    return !!(staticApp && typeof staticApp.getRole === "function" && staticApp.getRole() === "host");
  }

  function ensureLocalAudioEl() {
    if (localAudioEl) return localAudioEl;
    const el = new Audio();
    el.preload = "auto";
    el.playsInline = true;
    el.crossOrigin = null;
    el.addEventListener("timeupdate", () => {
      if (!el.paused && localAudioLimitMs > 0 && (el.currentTime * 1000) >= localAudioLimitMs) {
        try { el.pause(); } catch (_) {}
      }
    });
    localAudioEl = el;
    return el;
  }

  function notifyStaticMenuOfLocalAudioChange() {
    if (window.TuneLineStaticApp && typeof window.TuneLineStaticApp.syncTopbarAndMenu === "function") {
      window.TuneLineStaticApp.syncTopbarAndMenu();
    }
  }

  function updatePlayerSoundButtonUI() {
    const btn = $("btnPlayerSound");
    const icon = $("playerSoundIcon");
    if (!btn) return;
    btn.classList.toggle("active", localAudioEnabled && !localAudioAutoplayBlocked);
    btn.classList.toggle("alert", localAudioEnabled && localAudioAutoplayBlocked);
    btn.setAttribute("aria-pressed", localAudioEnabled ? "true" : "false");
    if (icon) {
      icon.innerHTML = svgIcon(localAudioEnabled ? "icon-sound-on" : "icon-sound-off", 17);
    }
    btn.title = localAudioEnabled
      ? (localAudioAutoplayBlocked
          ? "Tippen, um Sound auf deinem Gerät zu starten"
          : "Sound auf deinem Gerät aktiv (Tippen zum Ausschalten)")
      : "Sound auch auf meinem Gerät abspielen";
  }

  function unlockLocalAudioFromGesture() {
    if (isCurrentUserHost()) return;
    const el = ensureLocalAudioEl();
    if (localAudioUnlocked && !localAudioAutoplayBlocked) return;
    try {
      // If a preview is already loaded and should play right now, play it directly inside the gesture
      const a = currentState && currentState.audio;
      const shouldPlayNow = !!(
        localAudioEnabled &&
        currentState &&
        (
          currentState.phase === "TURN_ACTIVE" ||
          currentState.phase === "TURN_OBJECTION" ||
          currentState.phase === "TURN_REVEALED" ||
          currentState.phase === "BATTLE_SPECIAL_ACTIVE" ||
          currentState.phase === "BATTLE_SPECIAL_REVEAL"
        ) &&
        a && a.status === "PLAYING" && a.previewUrl
      );
      if (shouldPlayNow) {
        if (localAudioUrl !== a.previewUrl) {
          localAudioUrl = a.previewUrl;
          localAudioTrackToken = Number(a.trackToken) || 0;
          localAudioReplaySeq = Number(a.replaySeq) || 0;
          el.src = a.previewUrl;
        }
        el.muted = false;
        const targetSec = Math.max(0, (a.positionMs || 0) / 1000);
        try {
          if (Math.abs((el.currentTime || 0) - targetSec) > 1.0) el.currentTime = targetSec;
        } catch (_) {}
        const p = el.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            localAudioUnlocked = true;
            localAudioAutoplayBlocked = false;
            updatePlayerSoundButtonUI();
            notifyStaticMenuOfLocalAudioChange();
          }).catch(() => {});
        } else {
          localAudioUnlocked = true;
          localAudioAutoplayBlocked = false;
          updatePlayerSoundButtonUI();
          notifyStaticMenuOfLocalAudioChange();
        }
        return;
      }

      // Otherwise prime the Audio element silently so future async turns autoplay on mobile Safari/Chrome
      if (!el.src) {
        el.muted = true;
        const p = el.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            el.pause();
            el.muted = false;
            localAudioUnlocked = true;
          }).catch(() => {
            el.muted = false;
          });
        } else {
          el.muted = false;
          localAudioUnlocked = true;
        }
      }
    } catch (_) {
      try { el.muted = false; } catch (__) {}
    }
  }

  function stopLocalPlayerAudio(clearSrc = false) {
    localAudioAutoplayBlocked = false;
    if (localAudioEl) {
      try { localAudioEl.pause(); } catch (_) {}
      if (clearSrc) {
        try {
          localAudioEl.removeAttribute("src");
          localAudioEl.load();
        } catch (_) {}
        localAudioUrl = null;
        localAudioTrackToken = 0;
        localAudioReplaySeq = 0;
      }
    }
    updatePlayerSoundButtonUI();
  }

  function syncLocalPlayerAudio(state, isHost) {
    if (isHost || !localAudioEnabled || !state || isHeadlineState(state)) {
      stopLocalPlayerAudio(isHost || !state || isHeadlineState(state));
      return;
    }

    const activePhase =
      state.phase === "TURN_ACTIVE" ||
      state.phase === "TURN_OBJECTION" ||
      state.phase === "TURN_REVEALED" ||
      state.phase === "BATTLE_SPECIAL_ACTIVE" ||
      state.phase === "BATTLE_SPECIAL_REVEAL";
    const a = state.audio || null;
    if (!activePhase || !a || !a.previewUrl || a.status === "IDLE" || a.status === "LOADING" || a.status === "ERROR") {
      if (localAudioEl && !localAudioEl.paused) {
        try { localAudioEl.pause(); } catch (_) {}
      }
      if (!activePhase) {
        stopLocalPlayerAudio(true);
      }
      return;
    }

    const el = ensureLocalAudioEl();
    localAudioLimitMs = Math.max(10000, Number(a.durationMs) || 30000);
    const nextToken = Number(a.trackToken) || 0;
    const nextReplaySeq = Number(a.replaySeq) || 0;
    const trackChanged = (a.previewUrl !== localAudioUrl) || (nextToken !== 0 && nextToken !== localAudioTrackToken);
    const replayed = !trackChanged && nextReplaySeq !== localAudioReplaySeq;

    if (trackChanged) {
      localAudioUrl = a.previewUrl;
      localAudioTrackToken = nextToken;
      localAudioReplaySeq = nextReplaySeq;
      localAudioAutoplayBlocked = false;
      el.muted = false;
      el.src = a.previewUrl;
      const startSec = Math.max(0, (a.positionMs || 0) / 1000);
      try { el.currentTime = startSec; } catch (_) {}
    } else if (replayed) {
      localAudioReplaySeq = nextReplaySeq;
      localAudioAutoplayBlocked = false;
      try { el.currentTime = 0; } catch (_) {}
    }

    if (a.status === "PLAYING") {
      const targetSec = Math.max(0, (a.positionMs || 0) / 1000);
      if (el.readyState >= 1 && Math.abs((el.currentTime || 0) - targetSec) > 1.25) {
        try { el.currentTime = targetSec; } catch (_) {}
      }
      if (el.paused) {
        const p = el.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            localAudioUnlocked = true;
            if (localAudioAutoplayBlocked) {
              localAudioAutoplayBlocked = false;
              updatePlayerSoundButtonUI();
              notifyStaticMenuOfLocalAudioChange();
            }
          }).catch(() => {
            if (!localAudioAutoplayBlocked) {
              localAudioAutoplayBlocked = true;
              updatePlayerSoundButtonUI();
              notifyStaticMenuOfLocalAudioChange();
            }
          });
        }
      }
    } else {
      // PAUSED or FINISHED
      if (!el.paused) {
        try { el.pause(); } catch (_) {}
      }
    }
  }

  function setLocalAudioEnabled(enabled, silent = false) {
    if (isCurrentUserHost()) return;
    localAudioEnabled = !!enabled;
    try {
      localStorage.setItem("tuneline_local_audio_enabled", localAudioEnabled ? "1" : "0");
    } catch (_) {}

    if (localAudioEnabled) {
      unlockLocalAudioFromGesture();
      if (currentState) syncLocalPlayerAudio(currentState, false);
      if (!silent) showToast("Sound auf deinem Gerät aktiviert");
    } else {
      stopLocalPlayerAudio(false);
      if (!silent) showToast("Sound auf deinem Gerät deaktiviert");
    }
    updatePlayerSoundButtonUI();
    notifyStaticMenuOfLocalAudioChange();
  }

  function toggleLocalAudioFromUser() {
    if (isCurrentUserHost()) return;
    if (localAudioEnabled && localAudioAutoplayBlocked) {
      unlockLocalAudioFromGesture();
      if (currentState) syncLocalPlayerAudio(currentState, false);
      showToast("Sound auf deinem Gerät gestartet");
      return;
    }
    setLocalAudioEnabled(!localAudioEnabled, false);
  }

  // Re-arm wake lock & unlock blocked player audio on touch
  document.addEventListener("pointerdown", () => {
    if (localAudioEnabled && localAudioAutoplayBlocked && !isCurrentUserHost()) {
      unlockLocalAudioFromGesture();
    }
    if (isHostEmbeddedWebView() || !shouldKeepScreenAwake()) return;
    const nativeHeld = !!(screenWakeLock && !screenWakeLock.released);
    const fallbackPlaying = !!(keepAwakeFallbackActive && keepAwakeVideoEl && !keepAwakeVideoEl.paused);
    if (!nativeHeld && !fallbackPlaying) {
      armWakeLockFromGesture();
    }
  }, { passive: true });
  window.addEventListener("pagehide", () => {
    releaseScreenWakeLock();
    stopLocalPlayerAudio(true);
  });

  function initPickers() {
    const ep = $("emojiPicker");
    const cp = $("colorPicker");
    ep.innerHTML = "";
    cp.innerHTML = "";

    EMOJIS.forEach((em) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "emoji-opt" + (em === selectedEmoji ? " selected" : "");
      btn.textContent = em;
      btn.onclick = () => {
        selectedEmoji = em;
        ep.querySelectorAll(".emoji-opt").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
      };
      ep.appendChild(btn);
    });

    COLORS.forEach((col) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "color-opt" + (col === selectedColor ? " selected" : "");
      btn.style.background = col;
      btn.setAttribute("aria-label", col);
      btn.onclick = () => {
        selectedColor = col;
        cp.querySelectorAll(".color-opt").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
      };
      cp.appendChild(btn);
    });

    if (playerName) $("playerNameInput").value = playerName;
    if (isLandscapeHintDismissed()) {
      const hint = $("landscapeHint");
      if (hint) hint.classList.add("hidden");
    }
  }

  function isLandscapeHintDismissed() {
    try {
      return localStorage.getItem("tuneline_hide_rotate_hint") === "1";
    } catch (_) {
      return false;
    }
  }

  function formatObjectionTimeDe(elapsedMs) {
    const secs = Math.max(0, Number(elapsedMs) || 0) / 1000;
    return `${secs.toFixed(1).replace(".", ",")} s`;
  }

  function isObjectionClaimingState(state) {
    return !!(
      state &&
      state.gameMode !== "BATTLE" &&
      state.phase === "TURN_OBJECTION" &&
      state.objection &&
      state.objection.hasClaimed &&
      !state.objection.hasObjected
    );
  }

  function canCurrentUserPlace(state) {
    if (!state) return false;
    if (isObjectionClaimingState(state)) {
      return true; // Challenger may drag the card to another gap on the active player's timeline
    }
    if (state.phase !== "TURN_ACTIVE") return false;
    if (state.gameMode === "BATTLE") {
      return true; // Players can place initially AND reposition their locked face-down card until reveal!
    }
    return state.activePlayerId === playerId;
  }

  function sendSlotPreviewIfClassic(slotIdx) {
    if (!currentState || currentState.gameMode === "BATTLE" || currentState.phase !== "TURN_ACTIVE") return;
    apiPost("/api/preview", { playerId, slotIndex: slotIdx }).catch(() => {});
  }

  function cancelActiveDrag() {
    if (!dragActive) return;
    dragActive = false;
    dragPointerId = null;
    autoScrollDir = 0;
    dragHasEnteredBoard = false;
    dragArmedLeftEdge = false;
    dragArmedRightEdge = false;
    hoveredSlotIdx = null;
    dragOriginSlot = null;

    if (dragSourceEl) {
      dragSourceEl.classList.remove("is-dragging", "drag-over-origin");
      dragSourceEl = null;
    }
    const deckZone = $("mysteryDeckZone");
    if (deckZone) deckZone.classList.remove("is-drag-source");
    const board = $("timelineScroll");
    if (board) board.classList.remove("dragging-active");
    const ghost = $("dragGhost");
    if (ghost) ghost.classList.add("hidden", "over-slot");
    syncHeadlineDragReminder(false);
    clearDragHoverStyles();
  }

  // =====================================================================
  // SHARED PLACEMENT CONTROLLER (CLASSIC, BATTLE & OBJECTION)
  // Drag & Drop on valid slot -> immediate commit.
  // Tap on valid slot -> opens slot + standard #confirmBar confirmation.
  // =====================================================================
  function getPlacementPolicy(state) {
    if (!state) return null;
    const isObjClaim = isObjectionClaimingState(state);
    const isBattle = state.gameMode === "BATTLE";
    const activePlayer = (state.players || []).find((p) => p.id === state.activePlayerId) || null;
    const me = (state.players || []).find((p) => p.id === playerId) || null;
    const bonusMechOn = !(state.settings && state.settings.enableBonusMechanics === false);

    if (isObjClaim) {
      const obj = state.objection || {};
      const cost = Number(obj.cost) || 2;
      const forbiddenSlot = typeof obj.activeSlotIndex === "number" ? obj.activeSlotIndex : null;
      return {
        mode: "OBJECTION",
        forbiddenSlot,
        allowNeedle: false,
        timeline: activePlayer ? (activePlayer.timeline || []) : [],
        confirmLabelHtml: `<span>Einspruch einloggen (−${cost}</span> ${svgIcon("icon-star", 12)}<span>)</span>`,
        sendPreview: false,
        commit: async (slotIndex) => {
          await submitImmediateObjection(slotIndex);
        }
      };
    }

    if (isBattle && state.phase === "TURN_ACTIVE") {
      const isReposition = !!(state.battle && state.battle.mySubmitted);
      return {
        mode: "BATTLE",
        forbiddenSlot: null,
        allowNeedle: bonusMechOn,
        timeline: me ? (me.timeline || []) : [],
        confirmLabelHtml: isReposition ? "Hierhin verschieben (Zeit neu)" : "Hier einloggen",
        sendPreview: false,
        commit: async (slotIndex) => {
          await apiPost("/api/place", { playerId, slotIndex });
          hasPlacedFirstCardInSession = true;
          const tip = $("dragTipHint");
          if (tip) tip.classList.add("hidden");
        }
      };
    }

    if (!isBattle && state.phase === "TURN_ACTIVE" && state.activePlayerId === playerId) {
      return {
        mode: "CLASSIC",
        forbiddenSlot: null,
        allowNeedle: bonusMechOn,
        timeline: me ? (me.timeline || []) : [],
        confirmLabelHtml: "Karte hier umdrehen",
        sendPreview: true,
        commit: async (slotIndex) => {
          await apiPost("/api/place", { playerId, slotIndex });
          hasPlacedFirstCardInSession = true;
          const tip = $("dragTipHint");
          if (tip) tip.classList.add("hidden");
        }
      };
    }

    return null;
  }

  function clearPlacementSelection() {
    selectedSlot = null;
    const board = $("timelineScroll");
    if (board) {
      board.querySelectorAll(".slot-btn.selected").forEach((el) => el.classList.remove("selected"));
    }
    const confirmBar = $("confirmBar");
    if (confirmBar) confirmBar.classList.add("hidden");
    const btnCancel = $("btnConfirmCancel");
    if (btnCancel) btnCancel.classList.add("hidden");
    const policy = getPlacementPolicy(currentState);
    if (policy && policy.sendPreview) {
      sendSlotPreviewIfClassic(null);
    }
    if (currentState) {
      const isObjPhase = currentState.phase === "TURN_OBJECTION";
      const objBar = $("objectionBar");
      if (isObjPhase && objBar) {
        objBar.classList.remove("hidden");
      }
      const betBar = $("spectatorBetBar");
      const hasDock = isObjPhase || !!(betBar && !betBar.classList.contains("hidden"));
      const dockEl = $("thumbDockZone");
      if (dockEl) dockEl.classList.toggle("hidden", !hasDock);
      const viewGameEl = $("viewGame");
      if (viewGameEl) viewGameEl.classList.toggle("has-bottom-dock", hasDock);
    }
  }

  function syncConfirmBarForPolicy(policy, slotIdx) {
    const confirmBar = $("confirmBar");
    if (!confirmBar || !policy || slotIdx === null) return false;
    const isNeedle = policy.allowNeedle && isNeedleEyeSlotClient(policy.timeline, slotIdx);
    const slotDesc = describeSlot(policy.timeline, slotIdx);
    const labelEl = $("confirmSlotLabel");
    if (labelEl) {
      labelEl.textContent = isNeedle ? `${slotDesc} · Nadelöhr +1` : slotDesc;
    }
    const btnLock = $("btnLockPlacement");
    if (btnLock) {
      btnLock.innerHTML = policy.confirmLabelHtml;
    }
    const btnCancel = $("btnConfirmCancel");
    if (btnCancel) {
      btnCancel.classList.toggle("hidden", policy.mode !== "OBJECTION");
    }
    confirmBar.classList.remove("hidden");
    if (policy.mode === "OBJECTION") {
      const objBar = $("objectionBar");
      if (objBar) objBar.classList.add("hidden");
    }
    const dockEl = $("thumbDockZone");
    if (dockEl) dockEl.classList.remove("hidden");
    const viewGameEl = $("viewGame");
    if (viewGameEl) viewGameEl.classList.add("has-bottom-dock");
    return true;
  }

  function selectPlacementSlot(slotIdx) {
    const policy = getPlacementPolicy(currentState);
    if (!policy) return;
    if (policy.forbiddenSlot !== null && slotIdx === policy.forbiddenSlot) return;
    selectedSlot = slotIdx;
    const board = $("timelineScroll");
    if (board) {
      board.querySelectorAll(".slot-btn").forEach((s) => {
        s.classList.toggle("selected", Number(s.dataset.slotIndex) === slotIdx);
      });
    }
    syncConfirmBarForPolicy(policy, slotIdx);
    if (policy.sendPreview) {
      sendSlotPreviewIfClassic(slotIdx);
    }
  }

  async function commitPlacementSlot(slotIdx) {
    const policy = getPlacementPolicy(currentState);
    if (!policy || slotIdx === null) return false;
    if (policy.forbiddenSlot !== null && slotIdx === policy.forbiddenSlot) return false;
    selectedSlot = null;
    const confirmBar = $("confirmBar");
    if (confirmBar) confirmBar.classList.add("hidden");
    const btnCancel = $("btnConfirmCancel");
    if (btnCancel) btnCancel.classList.add("hidden");
    try {
      await policy.commit(slotIdx);
      return true;
    } catch (err) {
      showToast(err.message);
      if (currentState) applyState(currentState);
      return false;
    }
  }

  async function handlePlacementDrop(dropSlot, cancelled, isBattleUnloggedDrag) {
    const policy = getPlacementPolicy(currentState);
    const isForbidden = !policy || (policy.forbiddenSlot !== null && dropSlot === policy.forbiddenSlot);
    if (!cancelled && dropSlot !== null && !isForbidden) {
      await commitPlacementSlot(dropSlot);
      return;
    }
    // Dropped on forbidden origin slot or outside any drop zone: snap back safely with zero cost
    if (policy && policy.sendPreview) {
      sendSlotPreviewIfClassic(null);
    }
    if (isBattleUnloggedDrag && currentState) {
      lastRenderedBoardKey = "";
      applyState(currentState);
    }
  }

  // =====================================================================
  // TACTILE POINTER-BASED DRAG & DROP FOR MYSTERY CARD & LOCKED BATTLE CARD
  // =====================================================================
  function attachDraggableCard(cardEl, originSlotIndex) {
    const ghost = $("dragGhost");
    if (!cardEl || !ghost) return;

    cardEl.addEventListener("pointerdown", (e) => {
      if (!canCurrentUserPlace(currentState)) return;
      if (e.target && e.target.closest("button, .sure-chip-btn")) return;
      e.preventDefault();
      dragActive = true;
      dragPointerId = e.pointerId;
      dragSourceEl = cardEl;
      dragOriginSlot = typeof originSlotIndex === "number" ? originSlotIndex : null;
      hoveredSlotIdx = null;
      autoScrollDir = 0;
      dragHasEnteredBoard = dragOriginSlot !== null;
      dragArmedLeftEdge = dragOriginSlot !== null;
      dragArmedRightEdge = dragOriginSlot !== null;
      clearPlacementSelection();
      try { cardEl.setPointerCapture(e.pointerId); } catch (_) {}

      const board = $("timelineScroll");
      if (board) {
        board.classList.add("dragging-active");
      }

      const isHlNow = isHeadlineState(currentState);
      const activeHl = getActiveHeadlineText(currentState);
      syncDeckAndGhostCardBacks(isHlNow, false, activeHl);
      if (isHlNow) {
        syncHeadlineDragReminder(true);
      }

      const rect = cardEl.getBoundingClientRect();
      if (isHlNow && activeHl) {
        // Anchor compact headline ghost centered horizontally & cleanly below finger so drop-zone year badge & neighbor years stay 100% visible
        dragOffsetX = 82;
        dragOffsetY = -14;
      } else {
        dragOffsetX = Math.min(48, Math.max(24, e.clientX - rect.left));
        dragOffsetY = Math.min(28, Math.max(-10, e.clientY - rect.top));
      }

      if (dragOriginSlot === null) {
        const deckZone = $("mysteryDeckZone");
        if (deckZone) deckZone.classList.add("is-drag-source");
      }
      cardEl.classList.add("is-dragging");
      ghost.classList.remove("hidden", "over-slot");
      positionGhost(e.clientX, e.clientY);
      updateSlotHitTest(e.clientX, e.clientY);

      // In Battle mode, picking up an already-locked card immediately marks it as "nicht eingeloggt"
      // while the player is holding it. Only once placed down into a slot does it lock in again.
      if (dragOriginSlot !== null && currentState && currentState.gameMode === "BATTLE") {
        apiPost("/api/unplace", { playerId }).catch(() => {});
      }
    });

    cardEl.addEventListener("pointermove", (e) => {
      if (!dragActive || e.pointerId !== dragPointerId || dragSourceEl !== cardEl) return;
      e.preventDefault();
      positionGhost(e.clientX, e.clientY);
      updateSlotHitTest(e.clientX, e.clientY);
      updateEdgeAutoScroll(e.clientX, e.clientY);
    });

    const finishDrag = async (e, cancelled) => {
      if (!dragActive || e.pointerId !== dragPointerId || dragSourceEl !== cardEl) return;
      const dropSlot = hoveredSlotIdx;
      const originSlot = dragOriginSlot;

      dragActive = false;
      dragPointerId = null;
      dragSourceEl = null;
      dragOriginSlot = null;
      autoScrollDir = 0;
      dragHasEnteredBoard = false;
      dragArmedLeftEdge = false;
      dragArmedRightEdge = false;

      const deckZone = $("mysteryDeckZone");
      if (deckZone) deckZone.classList.remove("is-drag-source");

      const board = $("timelineScroll");
      if (board) board.classList.remove("dragging-active");

      cardEl.classList.remove("is-dragging", "drag-over-origin");
      ghost.classList.add("hidden");
      ghost.classList.remove("over-slot");
      syncHeadlineDragReminder(false);
      clearDragHoverStyles();
      hoveredSlotIdx = null;

      const policy = getPlacementPolicy(currentState);
      const isBattleUnloggedDrag = Boolean(policy && policy.mode === "BATTLE" && originSlot !== null);
      await handlePlacementDrop(dropSlot, cancelled, isBattleUnloggedDrag);
    };

    cardEl.addEventListener("pointerup", (e) => finishDrag(e, false));
    cardEl.addEventListener("pointercancel", (e) => finishDrag(e, true));
  }

  async function submitImmediateObjection(slotIndex) {
    if (!currentState || !playerId || objectionSubmitInFlight) return;
    if (!isObjectionClaimingState(currentState)) return;
    const activeSlot = (currentState.objection && typeof currentState.objection.activeSlotIndex === "number")
      ? currentState.objection.activeSlotIndex
      : null;
    if (activeSlot !== null && slotIndex === activeSlot) return;
    objectionSubmitInFlight = true;
    try {
      await apiPost("/api/objection", { playerId, slotIndex });
    } catch (err) {
      showToast(err.message);
      if (currentState) applyState(currentState);
    } finally {
      objectionSubmitInFlight = false;
    }
  }

  function setupCardDragAndDrop() {
    attachDraggableCard($("draggableMysteryCard"), null);
  }

  function positionGhost(clientX, clientY) {
    const ghost = $("dragGhost");
    const x = clientX - dragOffsetX;
    const y = clientY - dragOffsetY;
    ghost.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  /**
   * Deliberate edge auto-scroll:
   * Starting a drag from the left mystery-card dock must NEVER jump a long scrolled
   * timeline back to the start (early years). Edge scrolling only engages once the pointer
   * has genuinely entered the board interior and deliberately moves toward an inner edge.
   */
  function updateEdgeAutoScroll(clientX, clientY) {
    const scroller = $("timelineScroll");
    if (!scroller) { autoScrollDir = 0; return; }
    const rect = scroller.getBoundingClientRect();
    const insideBoard =
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top - 48 &&
      clientY <= rect.bottom + 48;

    if (!insideBoard) {
      autoScrollDir = 0;
      return;
    }

    dragHasEnteredBoard = true;
    const armMargin = Math.min(88, rect.width * 0.28);
    if (clientX > rect.left + armMargin) dragArmedLeftEdge = true;
    if (clientX < rect.right - armMargin) dragArmedRightEdge = true;

    const edgeZone = 56;
    if (dragArmedLeftEdge && clientX < rect.left + edgeZone) {
      autoScrollDir = -1;
    } else if (dragHasEnteredBoard && dragArmedRightEdge && clientX > rect.right - edgeZone) {
      autoScrollDir = 1;
    } else {
      autoScrollDir = 0;
    }
  }

  function updateSlotHitTest(clientX, clientY) {
    const board = $("timelineScroll");
    const ghost = $("dragGhost");
    if (!board) return;
    const boardRect = board.getBoundingClientRect();

    // Check if dragged card is over or near the timeline board
    const insideBoard =
      clientY >= boardRect.top - 52 &&
      clientY <= boardRect.bottom + 52 &&
      clientX >= boardRect.left - 36 &&
      clientX <= boardRect.right + 36;

    if (!insideBoard) {
      if (hoveredSlotIdx !== null) {
        hoveredSlotIdx = null;
        clearDragHoverStyles();
        if (ghost) ghost.classList.remove("over-slot");
        sendSlotPreviewIfClassic(null);
      }
      return;
    }

    // Zero-jitter card-midpoint insertion math:
    // Because opening slot k pushes card k-1 left and card k right, every pixel
    // inside the opened gap naturally stays mapped to slot k without flickering!
    const cardEls = Array.from(board.querySelectorAll(".era-card"));
    let targetIdx = 0;
    for (let i = 0; i < cardEls.length; i++) {
      const r = cardEls[i].getBoundingClientRect();
      const midX = r.left + r.width / 2;
      if (clientX > midX) {
        targetIdx = i + 1;
      } else {
        break;
      }
    }

    const policyHover = getPlacementPolicy(currentState);
    const isObjClaimHover = Boolean(policyHover && policyHover.mode === "OBJECTION");
    const forbiddenObjSlotHover = policyHover ? policyHover.forbiddenSlot : null;

    if (forbiddenObjSlotHover !== null && targetIdx === forbiddenObjSlotHover) {
      if (hoveredSlotIdx !== targetIdx) {
        hoveredSlotIdx = targetIdx;
        clearDragHoverStyles();
        const originMarker = board.querySelector(`.active-placed-marker[data-slot-index="${targetIdx}"]`);
        if (originMarker) originMarker.classList.add("drag-over-origin");
        if (ghost) ghost.classList.remove("over-slot");
      }
      return;
    }

    if (dragOriginSlot !== null && targetIdx === dragOriginSlot && !isObjClaimHover) {
      if (hoveredSlotIdx !== targetIdx) {
        hoveredSlotIdx = targetIdx;
        clearDragHoverStyles();
        if (dragSourceEl) dragSourceEl.classList.add("drag-over-origin");
        if (ghost) ghost.classList.add("over-slot");
      }
      return;
    }

    const targetSlot = board.querySelector(`.slot-btn[data-slot-index="${targetIdx}"]`);
    if (targetSlot && targetIdx !== hoveredSlotIdx) {
      hoveredSlotIdx = targetIdx;
      clearDragHoverStyles();
      targetSlot.classList.add("drag-over");
      if (ghost) ghost.classList.add("over-slot");
      if (policyHover && policyHover.sendPreview) {
        sendSlotPreviewIfClassic(targetIdx);
      }
    }
  }

  function clearDragHoverStyles() {
    const board = $("timelineScroll");
    if (!board) return;
    board.querySelectorAll(".slot-btn.drag-over").forEach((el) => el.classList.remove("drag-over"));
    board.querySelectorAll(".battle-locked-card.drag-over-origin, .active-placed-marker.drag-over-origin").forEach((el) => el.classList.remove("drag-over-origin"));
  }

  // Pluggable WebRTC / Local Host Loopback Transport injected via window.TuneLineClient.setTransport()
  let activeTransport = null;
  let transportUnsubscribe = null;

  async function apiPost(path, body) {
    if (!activeTransport) {
      throw new Error("Noch mit keinem Raum verbunden.");
    }
    return activeTransport.post(path, body || {});
  }

  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add("hidden"), 2800);
  }

  function setConnStatus(status) {
    const dot = $("connDot");
    if (!dot) return;
    dot.className = status === "online" ? "conn-dot online" : "conn-dot offline";
  }

  function connectEvents() {
    if (transportUnsubscribe) {
      try { transportUnsubscribe(); } catch (_) {}
      transportUnsubscribe = null;
    }
    if (!activeTransport) {
      setConnStatus("offline");
      return;
    }
    transportUnsubscribe = activeTransport.subscribe(
      playerId,
      (st) => {
        setConnStatus("online");
        applyState(st);
      },
      (status) => setConnStatus(status)
    );
  }

  async function fetchStateFallback() {
    if (!activeTransport || typeof activeTransport.fetchState !== "function") return;
    try {
      const st = await activeTransport.fetchState(playerId);
      if (st) {
        setConnStatus("online");
        applyState(st);
      }
    } catch (_) {
      setConnStatus("offline");
    }
  }

  function openProfileEditor() {
    forceEditProfile = true;
    if (currentState) {
      const me = currentState.players.find((p) => p.id === playerId) || null;
      if (me) {
        playerName = me.name;
        selectedEmoji = me.avatarEmoji;
        selectedColor = me.avatarColor;
        initPickers();
      }
      applyState(currentState);
    }
  }

  window.TuneLineClient = {
    setTransport(transport) {
      activeTransport = transport || null;
      lastRenderedBoardKey = "";
      lastActiveTurnKey = "";
      lastRevealSignature = "";
      lastReactionSvgKey = "";
      lastSfxRevealKey = "";
      lastStatusBanner = "";
      forceEditProfile = false;
      autoJoinInFlight = false;
      connectEvents();
      fetchStateFallback();
    },
    disconnectTransport() {
      if (transportUnsubscribe) {
        try { transportUnsubscribe(); } catch (_) {}
        transportUnsubscribe = null;
      }
      activeTransport = null;
      currentState = null;
      selectedSlot = null;
      autoJoinInFlight = false;
      lastRenderedBoardKey = "";
      lastActiveTurnKey = "";
      lastRevealSignature = "";
      lastReactionSvgKey = "";
      lastSfxRevealKey = "";
      lastStatusBanner = "";
      clearRevealGuardTimer();
      stopLocalPlayerAudio(true);
      setConnStatus("offline");
    },
    getPlayerId() {
      return playerId;
    },
    getState() {
      return currentState;
    },
    getProfile() {
      const me = currentState && currentState.players
        ? currentState.players.find((p) => p.id === playerId) || null
        : null;
      return {
        playerId,
        playerName: me ? me.name : playerName,
        avatarEmoji: me ? me.avatarEmoji : selectedEmoji,
        avatarColor: me ? me.avatarColor : selectedColor,
        joined: !!me
      };
    },
    openProfileEditor,
    toggleFullscreen,
    isWakeLockSupported,
    isWakeLockEnabled,
    setWakeLockEnabled,
    isLocalAudioEnabled: () => localAudioEnabled,
    isLocalAudioBlocked: () => localAudioAutoplayBlocked,
    setLocalAudioEnabled,
    toggleLocalAudio: toggleLocalAudioFromUser,
    stopLocalAudio: () => stopLocalPlayerAudio(true),
    refreshUI() {
      if (currentState) applyState(currentState);
    },
    showToast,
    isFullscreen: isBrowserFullscreen
  };

  function applyState(state) {
    currentState = state;

    if (state.phase === "TURN_OBJECTION" && state.objection) {
      timerRunning = false;
      timerTurnKey = "";
      const now = performance.now();
      const incomingRem = Math.max(0, state.objection.remainingMs || 0);
      const nextTot = Math.max(1000, state.objection.totalMs || 5000);
      const objKey = `${state.roundNumber || 0}_${state.activePlayerId || ""}_${state.objection.deadlineMs || 0}`;
      const predictedRem = Math.max(0, objectionDeadlineLocalMs - now);
      if (objKey !== objectionLastKey || Math.abs(incomingRem - predictedRem) > 700) {
        objectionLastKey = objKey;
        objectionTotalMs = nextTot;
        objectionDeadlineLocalMs = now + incomingRem;
        objectionLastSecs = null;
      }
      $("timerSection").classList.remove("hidden");
      if ($("timerSeconds")) $("timerSeconds").classList.remove("hidden");
    } else if (state.timer && state.timer.enabled && (state.phase === "TURN_ACTIVE" || state.phase === "BATTLE_SPECIAL_ACTIVE")) {
      objectionDeadlineLocalMs = 0;
      objectionLastKey = "";
      objectionLastSecs = null;
      const nextTurnKey = state.phase === "BATTLE_SPECIAL_ACTIVE" && state.specialRound
        ? `SPECIAL_${state.specialRound.id}`
        : `${state.roundNumber || 0}_${state.activePlayerId || ""}_${state.gameMode || "CLASSIC"}`;
      const nextTotalMs = Math.max(1, state.timer.totalMs || 1);
      const nextRunning = !!state.timer.running;
      const incomingRem = Math.max(0, state.timer.remainingMs || 0);
      const now = performance.now();

      const sameRunningTurn = timerRunning && nextRunning && nextTurnKey === timerTurnKey && nextTotalMs === timerTotalMs;
      if (sameRunningTurn) {
        const predictedRem = Math.max(0, timerAnchorRemainingMs - (now - timerAnchorLocalMs));
        const drift = incomingRem - predictedRem;
        // Ignore small 500ms network/broadcast jitter so the local monotonic clock glides smoothly;
        // re-anchor only on real jumps (e.g. tab wake, pause/resume, or large clock drift).
        if (Math.abs(drift) > 900) {
          timerAnchorRemainingMs = incomingRem;
          timerAnchorLocalMs = now;
        }
      } else {
        timerTurnKey = nextTurnKey;
        timerTotalMs = nextTotalMs;
        timerAnchorRemainingMs = incomingRem;
        timerAnchorLocalMs = now;
        timerRunning = nextRunning;
      }

      $("timerSection").classList.remove("hidden");
      if ($("timerSeconds")) $("timerSeconds").classList.remove("hidden");
      if (!timerRunning) {
        renderWaitingTimerUI(timerAnchorRemainingMs, timerTotalMs);
      }
    } else {
      timerRunning = false;
      timerTurnKey = "";
      timerLastSecs = null;
      timerLastPhase = "";
      timerLastLabel = "";
      objectionDeadlineLocalMs = 0;
      objectionLastKey = "";
      objectionLastSecs = null;
      $("timerSection").classList.add("hidden");
      if ($("timerFill")) $("timerFill").classList.remove("is-objection");
      if ($("timerSeconds")) {
        $("timerSeconds").classList.add("hidden");
        $("timerSeconds").classList.remove("is-objection");
      }
    }

    const headerDeckEl = $("headerDeck");
    if (headerDeckEl) {
      headerDeckEl.textContent = `${state.activeDeckName} · ${state.remainingSongsInDeck} übrig`;
    }

    if (state.statusBanner && state.statusBanner !== lastStatusBanner) {
      lastStatusBanner = state.statusBanner;
      if (state.phase !== "BATTLE_SPECIAL_INTRO") {
        showToast(state.statusBanner);
      }
    } else if (!state.statusBanner) {
      lastStatusBanner = "";
    }

    const me = state.players.find((p) => p.id === playerId) || null;
    if (!me && playerId && !forceEditProfile && !autoJoinInFlight && state.phase === "LOBBY" && playerName) {
      const prevPlayerId = playerId;
      autoJoinInFlight = true;
      apiPost("/api/join", {
        name: playerName,
        avatarColor: selectedColor,
        avatarEmoji: selectedEmoji,
        playerId
      }).then((res) => {
        if (res && res.playerId) {
          playerId = res.playerId;
          localStorage.setItem("tuneline_player_id", playerId);
          if (playerId !== prevPlayerId) {
            connectEvents();
          }
        }
        if (res && res.state && activeTransport) {
          applyState(res.state);
        }
      }).catch(() => {}).finally(() => {
        autoJoinInFlight = false;
      });
    }

    const staticApp = window.TuneLineStaticApp || null;
    const appRole = staticApp && typeof staticApp.getRole === "function" ? staticApp.getRole() : "player";
    const isHost = appRole === "host";
    const inRoom = appRole === "host" || appRole === "player";
    const roomCode = staticApp && typeof staticApp.getRoomCode === "function" ? (staticApp.getRoomCode() || "") : "";

    const showJoin = forceEditProfile || !me;
    const inLobby = !showJoin && state.phase === "LOBBY";
    const isSpecialPhase =
      state.phase === "BATTLE_SPECIAL_INTRO" ||
      state.phase === "BATTLE_SPECIAL_ACTIVE" ||
      state.phase === "BATTLE_SPECIAL_REVEAL";
    const inActivePlay = !showJoin && (
      state.phase === "TURN_ACTIVE" ||
      state.phase === "TURN_OBJECTION" ||
      state.phase === "TURN_REVEALED" ||
      isSpecialPhase
    );
    const inGameOver = !showJoin && state.phase === "GAME_OVER";

    // Context-aware single-row Top-Bar
    document.body.classList.toggle("is-lobby-view", inLobby);
    document.body.classList.toggle("is-game-view", inActivePlay);
    const topbar = $("appTopbar");
    if (topbar) {
      topbar.classList.toggle("is-game", inActivePlay);
      topbar.classList.toggle("is-lobby", inLobby);
    }
    // Never duplicate the room code in the Lobby Top-Bar (the black invite card displays it prominently right below)
    const showRoomChip = showJoin && !!roomCode;
    $("brandBlock").classList.toggle("hidden", showRoomChip || inActivePlay);
    const brandTitleEl = $("brandTitle");
    if (brandTitleEl) {
      brandTitleEl.textContent = inLobby ? "Lobby" : "TuneLine";
    }
    if (headerDeckEl) {
      headerDeckEl.classList.toggle("hidden", inLobby);
    }
    const roomChip = $("topbarRoomChip");
    if (roomChip) {
      roomChip.classList.toggle("hidden", !showRoomChip);
      if (showRoomChip) {
        const chipText = $("topbarRoomChipText");
        if (chipText) {
          chipText.textContent = isHost ? `QR · ${roomCode}` : `Raum ${roomCode}`;
        }
        roomChip.classList.toggle("is-host", isHost);
        roomChip.title = isHost ? "QR-Code & Einladungslink anzeigen" : "Raum & Einladen öffnen";
      }
    }

    const lobbyStatusEl = $("topbarLobbyStatus");
    if (lobbyStatusEl) {
      lobbyStatusEl.classList.toggle("hidden", !inLobby);
      if (inLobby) {
        const count = state.players.length;
        lobbyStatusEl.textContent = `${count} Spieler`;
      }
    }

    const isHeadline = isHeadlineState(state);
    const hostAudioEl = $("hostAudioControls");
    if (hostAudioEl) {
      hostAudioEl.classList.toggle("hidden", !(inActivePlay && isHost && !isHeadline));
    }
    const hlSourcePill = $("headlineSourcePill");
    if (hlSourcePill) {
      hlSourcePill.classList.toggle("hidden", !(inActivePlay && isHeadline));
      if (inActivePlay && isHeadline) {
        const icons = pressIcons();
        const wikiIconSlot = $("headlineSourceWikiIcon");
        const topicIconSlot = $("headlineSourceTopicIcon");
        const labelEl = $("headlineSourceLabel");
        if (wikiIconSlot) {
          wikiIconSlot.classList.add("hidden");
          wikiIconSlot.innerHTML = "";
        }
        if (topicIconSlot && icons && typeof icons.getTopicSvg === "function") {
          topicIconSlot.innerHTML = icons.getTopicSvg(state.activeDeckCategory || state.activeDeckId || "WORLD");
        }
        if (labelEl) {
          labelEl.textContent = state.activeDeckName || "Headlines";
        }
      }
    }
    $("headerTurnChip").classList.toggle("hidden", !inActivePlay);
    const playerSoundBtn = $("btnPlayerSound");
    if (playerSoundBtn) {
      playerSoundBtn.classList.toggle("hidden", isHost || isHeadline || !(inLobby || inActivePlay));
    }
    $("audioWavePill").classList.toggle("hidden", !(inActivePlay && !isHost && !isHeadline));
    $("btnScoreboard").classList.toggle("hidden", !inActivePlay);
    const fsBtn = $("btnFullscreen");
    if (fsBtn) {
      // Fullscreen stays exclusively in the Top-Bar (never duplicated inside the ☰ menu)
      fsBtn.classList.remove("hide-game-portrait");
    }
    const menuBtn = $("btnRoomMenu");
    if (menuBtn) {
      menuBtn.classList.toggle("hidden", !inRoom);
    }

    syncLocalPlayerAudio(state, isHost);
    updatePlayerSoundButtonUI();

    // One-time Landscape Hint: ONLY in Lobby on portrait if not permanently dismissed (NEVER over active game!)
    const hintEl = $("landscapeHint");
    if (hintEl) {
      hintEl.classList.toggle("hidden", !inLobby || isLandscapeHintDismissed());
    }

    $("viewJoin").classList.toggle("hidden", !showJoin);
    $("viewLobby").classList.toggle("hidden", !inLobby);
    $("viewGame").classList.toggle("hidden", !inActivePlay);
    $("viewGameOver").classList.toggle("hidden", !inGameOver);

    // Sync Join vs Edit Profile wording
    const isEditingExisting = forceEditProfile && !!me;
    const joinTitleEl = $("joinTitle");
    if (joinTitleEl) {
      joinTitleEl.textContent = isEditingExisting
        ? "Profil bearbeiten"
        : (isHeadlineState(state) ? "Mitspielen & Schlagzeilen einordnen!" : "Mitspielen & Songs einordnen!");
    }
    const joinSubmitEl = $("btnJoinSubmit");
    if (joinSubmitEl) {
      joinSubmitEl.textContent = isEditingExisting ? "Änderungen speichern" : "Lobby beitreten";
    }
    const joinCancelEl = $("btnJoinCancelEdit");
    if (joinCancelEl) {
      joinCancelEl.classList.toggle("hidden", !isEditingExisting);
    }

    if (staticApp && typeof staticApp.syncTopbarAndMenu === "function") {
      staticApp.syncTopbarAndMenu(state);
    }

    if (showJoin) {
      $("revealOverlay").classList.add("hidden");
      const introOv = $("specialIntroOverlay");
      if (introOv) introOv.classList.add("hidden");
      return;
    }

    const rankIdx = (state.leaderboardOrder || []).indexOf(me.id);
    const myOwnExtra = typeof me.extraPoints === "number" ? me.extraPoints : (me.bonusPoints || 0);
    const miniRankEl = $("miniRankText");
    if (miniRankEl) {
      miniRankEl.innerHTML = rankIdx >= 0
        ? `<span>#${rankIdx + 1} · ${me.cardCount} K.</span><span class="rank-extra-sep" aria-hidden="true">·</span><span class="rank-extra-badge">${svgIcon("icon-star", 13)}<span>${myOwnExtra}</span></span>`
        : `<span>Rangliste</span><span class="rank-extra-sep" aria-hidden="true">·</span><span class="rank-extra-badge">${svgIcon("icon-star", 13)}<span>${myOwnExtra}</span></span>`;
    }

    if (state.phase !== "TURN_ACTIVE" && !isObjectionClaimingState(state)) {
      cancelActiveDrag();
    }

    const introOverlayEl = $("specialIntroOverlay");
    const specialStageEl = $("specialSliderStage");
    const tabletopStageEl = $("tabletopStage");

    if (state.phase === "LOBBY") {
      clearRevealAnimTimers();
      clearRevealGuardTimer();
      lastRevealSignature = "";
      lastReactionSvgKey = "";
      lastSfxRevealKey = "";
      lastActiveTurnKey = "";
      lastRenderedBoardKey = "";
      lastSpecialIntroKey = "";
      lastSpecialExactSvgKey = "";
      specialDraftRoundId = "";
      if (introOverlayEl) introOverlayEl.classList.add("hidden");
      if (specialStageEl) specialStageEl.classList.add("hidden");
      if (tabletopStageEl) tabletopStageEl.classList.remove("hidden");
      renderLobby(state, me, isHost, roomCode);
      $("revealOverlay").classList.add("hidden");
    } else if (isSpecialPhase) {
      if (specialStageEl) specialStageEl.classList.toggle("hidden", state.phase === "BATTLE_SPECIAL_INTRO");
      if (tabletopStageEl) tabletopStageEl.classList.add("hidden");
      const confirmBarEl = $("confirmBar");
      if (confirmBarEl) confirmBarEl.classList.add("hidden");
      const thumbDockEl = $("thumbDockZone");
      if (thumbDockEl) thumbDockEl.classList.add("hidden");
      const viewGameEl = $("viewGame");
      if (viewGameEl) viewGameEl.classList.remove("has-bottom-dock");

      renderSpecialTopbarAndStage(state, me);

      if (state.phase === "BATTLE_SPECIAL_INTRO") {
        clearRevealAnimTimers();
        clearRevealGuardTimer();
        lastRevealSignature = "";
        lastReactionSvgKey = "";
        lastSfxRevealKey = "";
        lastSpecialExactSvgKey = "";
        $("revealOverlay").classList.add("hidden");
        renderSpecialIntroOverlay(state);
      } else if (state.phase === "BATTLE_SPECIAL_ACTIVE") {
        if (introOverlayEl) introOverlayEl.classList.add("hidden");
        clearRevealAnimTimers();
        clearRevealGuardTimer();
        lastRevealSignature = "";
        lastReactionSvgKey = "";
        lastSfxRevealKey = "";
        lastSpecialExactSvgKey = "";
        $("revealOverlay").classList.add("hidden");
      } else if (state.phase === "BATTLE_SPECIAL_REVEAL" && state.specialReveal) {
        if (introOverlayEl) introOverlayEl.classList.add("hidden");
        renderRevealOverlay(state, me);
      }
    } else if (state.phase === "TURN_ACTIVE" || state.phase === "TURN_OBJECTION" || state.phase === "TURN_REVEALED") {
      if (introOverlayEl) introOverlayEl.classList.add("hidden");
      if (specialStageEl) specialStageEl.classList.add("hidden");
      if (tabletopStageEl) tabletopStageEl.classList.remove("hidden");
      renderGame(state, me);
      if (state.phase === "TURN_REVEALED" && (state.reveal || state.battleReveal)) {
        renderRevealOverlay(state, me);
      } else {
        clearRevealAnimTimers();
        clearRevealGuardTimer();
        lastRevealSignature = "";
        lastReactionSvgKey = "";
        lastSfxRevealKey = "";
        lastSpecialExactSvgKey = "";
        $("revealOverlay").classList.add("hidden");
      }
    } else if (state.phase === "GAME_OVER") {
      clearRevealAnimTimers();
      clearRevealGuardTimer();
      lastRevealSignature = "";
      lastReactionSvgKey = "";
      lastSfxRevealKey = "";
      lastSpecialIntroKey = "";
      lastSpecialExactSvgKey = "";
      if (introOverlayEl) introOverlayEl.classList.add("hidden");
      if (specialStageEl) specialStageEl.classList.add("hidden");
      if (tabletopStageEl) tabletopStageEl.classList.remove("hidden");
      $("revealOverlay").classList.add("hidden");
      renderGameOver(state, me);
    }

    if (!$("scoreboardModal").classList.contains("hidden")) {
      renderLeaderboardInto($("liveLeaderboardList"), state);
    }
  }

  function formatSecondsDe(ms) {
    if (typeof ms !== "number" || !isFinite(ms)) return "Zeit um";
    return `${(ms / 1000).toFixed(1).replace(".", ",")} s`;
  }

  function formatDecadesSummary(selectedDecades) {
    if (!Array.isArray(selectedDecades) || selectedDecades.length === 0) {
      return "Alle Jahrzehnte";
    }
    const labels = selectedDecades
      .slice()
      .sort((a, b) => a - b)
      .map((k) => (k === 1940 ? "30/40er" : `${String(k).slice(2)}er`));
    if (labels.length <= 2) return labels.join(", ");
    return `${labels.length} Jahrzehnte`;
  }

  function ensureTimerEls() {
    if (!timerFillEl) timerFillEl = $("timerFill");
    if (!timerSecEl) timerSecEl = $("timerSeconds");
    if (!timerLabelEl) timerLabelEl = $("timerLabel");
  }

  function renderWaitingTimerUI(remainingMs, totalMs) {
    ensureTimerEls();
    const ratio = Math.max(0, Math.min(1, remainingMs / Math.max(1, totalMs)));
    if (timerFillEl) {
      timerFillEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }
    if (timerSecEl && timerLastLabel !== "waiting") {
      timerLastLabel = "waiting";
      timerLastSecs = null;
      timerSecEl.textContent = "…";
    }
    if (timerLastPhase !== "waiting") {
      timerLastPhase = "waiting";
      if (timerFillEl) {
        timerFillEl.classList.remove("danger", "warn", "is-objection");
        timerFillEl.classList.add("waiting");
      }
      if (timerSecEl) {
        timerSecEl.classList.remove("danger", "warn", "is-objection");
        timerSecEl.classList.add("waiting");
      }
    }
  }

  function syncModeSwitchers(state) {
    const mode = state.gameMode || "CLASSIC";
    const canSwitch = !!state.canSwitchMode;
    document.querySelectorAll("[data-mode-switch]").forEach((btn) => {
      const targetMode = btn.getAttribute("data-mode-switch");
      btn.classList.toggle("active", targetMode === mode);
      btn.disabled = !canSwitch;
    });
  }

  async function switchGameMode(mode) {
    if (!currentState || !currentState.canSwitchMode) return;
    if (window.TuneLineModeSelection && typeof window.TuneLineModeSelection.savePreferredMode === "function") {
      window.TuneLineModeSelection.savePreferredMode(mode);
    }
    if (currentState.gameMode === mode) return;
    try {
      await apiPost("/api/mode", { mode, playerId });
    } catch (err) {
      showToast(err.message);
    }
  }

  function renderLobby(state, me, isHost, roomCode) {
    const isBattle = state.gameMode === "BATTLE";
    const staticApp = window.TuneLineStaticApp || null;
    syncModeSwitchers(state);

    // 1. Prominent Dark-Indigo Invite Card (available for host & players)
    const inviteCard = $("lobbyInviteCard");
    if (inviteCard) {
      inviteCard.classList.toggle("hidden", !roomCode);
      if (roomCode) {
        const codeEl = $("lobbyRoomCode");
        if (codeEl) codeEl.textContent = roomCode;
        const qrBtn = $("btnLobbyShowQr");
        if (qrBtn) qrBtn.classList.remove("hidden");
        const lanBadge = $("lobbyLanBadge");
        const lanInfo = staticApp && typeof staticApp.getLocalLanInfo === "function" ? staticApp.getLocalLanInfo() : null;
        if (lanBadge) {
          lanBadge.classList.toggle("hidden", !(lanInfo && lanInfo.isLocalHostServer));
        }
      }
    }

    // 1b. Content-Type Segmented Switch (Musik vs. Headlines)
    const isHeadline = isHeadlineState(state);
    const switchMount = $("lobbyContentSwitch");
    if (switchMount && window.TuneLineSetup && typeof window.TuneLineSetup.renderContentTypeSwitch === "function") {
      const canEditContent = isHost && !!state.canSwitchMode;
      const switchKey = `${isHeadline ? "HEADLINES" : "MUSIC"}|${canEditContent ? 1 : 0}`;
      if (switchKey !== lastLobbyContentSwitchKey || switchMount.children.length === 0) {
        lastLobbyContentSwitchKey = switchKey;
        switchMount.innerHTML = "";
        switchMount.appendChild(window.TuneLineSetup.renderContentTypeSwitch({
          contentType: isHeadline ? "HEADLINES" : "MUSIC",
          readOnly: !canEditContent,
          onChange: async (nextType) => {
            if (staticApp && typeof staticApp.setRoomContentType === "function") {
              await staticApp.setRoomContentType(nextType);
            } else {
              try {
                await apiPost("/api/content-type", { contentType: nextType, playerId });
              } catch (err) {
                showToast(err.message);
              }
            }
          }
        }));
      }
    }

    // 2. Tappable 3-Chip Setup Summary Bar (Mode / Playlist or Topics / Rules)
    const editCue = isHost ? "✎" : "›";
    const modeInfo = window.TuneLineModeSelection && typeof window.TuneLineModeSelection.getModeInfo === "function"
      ? window.TuneLineModeSelection.getModeInfo(state.gameMode)
      : null;

    const modeChip = $("lobbyChipMode");
    if (modeChip) {
      modeChip.classList.toggle("mode-is-battle", isBattle);
      modeChip.classList.toggle("mode-is-classic", !isBattle);
      modeChip.setAttribute("aria-label", isHost ? "Spielmodus ändern" : "Spielmodus ansehen");
    }
    const modeChipIcon = $("lobbyModeChipIcon");
    if (modeChipIcon) {
      modeChipIcon.innerHTML = modeInfo ? modeInfo.miniIcon : (isBattle ? svgIcon("icon-battle", 18) : svgIcon("icon-music", 18));
    }
    const modeChipVal = $("lobbyModeChipValue");
    if (modeChipVal) {
      modeChipVal.textContent = modeInfo ? modeInfo.title : (isBattle ? "Battle" : "Klassisch");
    }
    const modeChipEdit = $("lobbyModeChipEdit");
    if (modeChipEdit) modeChipEdit.textContent = editCue;

    const playlistChip = $("lobbyChipPlaylist");
    const playlistChipIconEl = $("lobbyPlaylistChipIcon");
    const isDynamicMusic = !isHeadline && !!state.activeDeckIsDynamic;
    if (playlistChipIconEl && !cachedMusicPlaylistChipSvg) {
      cachedMusicPlaylistChipSvg = playlistChipIconEl.innerHTML;
    }
    if (playlistChipIconEl) {
      const icons = pressIcons();
      playlistChipIconEl.classList.toggle("is-dynamic-live", isDynamicMusic);
      if (isHeadline && icons && icons.SVG_TOPICS_48) {
        playlistChipIconEl.innerHTML = icons.SVG_TOPICS_48.replace('width="48" height="48"', 'width="22" height="22"');
      } else if (isDynamicMusic && icons && icons.SVG_DYNAMIC_PLAYLIST_48) {
        playlistChipIconEl.innerHTML = icons.SVG_DYNAMIC_PLAYLIST_48.replace('width="48" height="48"', 'width="24" height="24"');
      } else if (cachedMusicPlaylistChipSvg) {
        playlistChipIconEl.innerHTML = cachedMusicPlaylistChipSvg;
      }
    }
    if (playlistChip) {
      playlistChip.classList.toggle("is-dynamic-live", isDynamicMusic);
      playlistChip.setAttribute(
        "aria-label",
        isHeadline
          ? (isHost ? "Themen-Deck ändern" : "Themen-Deck ansehen")
          : (isHost ? "Playlist ändern" : "Playlist ansehen")
      );
    }
    const playlistChipVal = $("lobbyPlaylistChipValue");
    if (playlistChipVal) {
      const deckName = state.activeDeckName || (isHeadline ? "Alle Schlagzeilen" : "Playlist");
      const songCount = state.totalSongsInDeck || 0;
      if (isDynamicMusic) {
        const subText = state.activeDeckSubtitle || (songCount > 0 ? `${songCount} Songs` : "");
        playlistChipVal.innerHTML = `<span class="lobby-chip-title-main">${escapeHtml(deckName)}</span>${subText ? `<span class="lobby-chip-title-sub">${escapeHtml(subText)}</span>` : ""}`;
      } else {
        playlistChipVal.textContent = songCount > 0 ? `${deckName} (${songCount})` : deckName;
      }
    }
    const playlistChipEdit = $("lobbyPlaylistChipEdit");
    if (playlistChipEdit) playlistChipEdit.textContent = editCue;

    const rulesChip = $("lobbyChipRules");
    if (rulesChip) {
      rulesChip.setAttribute("aria-label", isHost ? "Spielregeln ändern" : "Spielregeln ansehen");
    }
    const rulesChipVal = $("lobbyRulesChipValue");
    if (rulesChipVal) {
      const turnText = state.settings.turnDurationSec > 0
        ? `${state.settings.turnDurationSec} s`
        : "Aus";
      const bonusSuffix = isHeadline
        ? (state.settings.headlineBonusMode === "YEAR_ONLY" ? " · Nur Einordnen" : " · Exaktes Jahr")
        : "";
      const hasDecadeFilter = Array.isArray(state.settings.selectedDecades) && state.settings.selectedDecades.length > 0;
      const decadeSuffix = hasDecadeFilter ? ` · ${formatDecadesSummary(state.settings.selectedDecades)}` : "";
      rulesChipVal.textContent = `${state.settings.targetCards} Karten · ${turnText}${bonusSuffix}${decadeSuffix}`;
    }
    const rulesChipEdit = $("lobbyRulesChipEdit");
    if (rulesChipEdit) rulesChipEdit.textContent = editCue;

    // 4. Players Section (tap own entry to edit Name/Avatar; Host sees direct × remove on others)
    $("lobbyCount").textContent = String(state.players.length);
    const list = $("lobbyPlayersList");
    list.innerHTML = "";
    state.players.forEach((p) => {
      const isMe = p.id === me.id;
      const chip = document.createElement("div");
      chip.className = "lobby-player-chip" + (isMe ? " is-me is-editable" : "");
      if (isMe) {
        chip.setAttribute("role", "button");
        chip.setAttribute("tabindex", "0");
        chip.setAttribute("aria-label", `${p.name} – Name und Avatar ändern`);
        chip.title = "Name / Avatar ändern";
        chip.onclick = () => openProfileEditor();
        chip.onkeydown = (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            openProfileEditor();
          }
        };
      }

      const mainWrap = document.createElement("div");
      mainWrap.className = "lobby-player-main";
      mainWrap.innerHTML = `
        <span class="avatar-chip" style="background:${p.avatarColor}">${p.avatarEmoji}</span>
        <span class="lobby-player-name">${escapeHtml(p.name)}${isMe ? " (Du)" : ""}</span>
      `;
      chip.appendChild(mainWrap);

      if (isMe) {
        const editBadge = document.createElement("span");
        editBadge.className = "lobby-edit-glyph";
        editBadge.setAttribute("aria-hidden", "true");
        editBadge.textContent = "✎";
        chip.appendChild(editBadge);
      } else if (isHost && staticApp && typeof staticApp.removePlayer === "function") {
        const kickBtn = document.createElement("button");
        kickBtn.type = "button";
        kickBtn.className = "lobby-kick-btn";
        kickBtn.setAttribute("aria-label", `${p.name} entfernen`);
        kickBtn.title = `${p.name} entfernen`;
        kickBtn.textContent = "×";
        kickBtn.onclick = (ev) => {
          ev.stopPropagation();
          staticApp.removePlayer(p.id);
        };
        chip.appendChild(kickBtn);
      }

      list.appendChild(chip);
    });
  }

  function renderGame(state, me) {
    const isBattle = state.gameMode === "BATTLE";
    const battle = state.battle || {
      submittedCount: 0,
      totalPlayers: state.players.length,
      mySubmitted: false,
      mySubmittedSlot: null,
      myElapsedMs: null
    };
    const isObjectionPhase = !isBattle && state.phase === "TURN_OBJECTION" && !!state.objection;
    const obj = isObjectionPhase ? state.objection : null;
    const isObjectionClaiming = isObjectionPhase && !!obj.hasClaimed;
    const isActiveMe = isBattle ? true : state.activePlayerId === me.id;
    const isMyTurn = isBattle
      ? (state.phase === "TURN_ACTIVE" && !battle.mySubmitted)
      : (isActiveMe && state.phase === "TURN_ACTIVE");
    const lockedBattleSlot = (isBattle && state.phase === "TURN_ACTIVE" && battle.mySubmitted && typeof battle.mySubmittedSlot === "number")
      ? battle.mySubmittedSlot
      : null;
    const canPlaceSlots = isBattle
      ? (state.phase === "TURN_ACTIVE")
      : ((isActiveMe && state.phase === "TURN_ACTIVE") || isObjectionClaiming);
    const activePlayer = state.players.find((p) => p.id === state.activePlayerId) || me;

    // Reset local selection automatically whenever a new turn or battle round starts
    const activeTurnKey = isBattle
      ? `BATTLE_${state.roundNumber}`
      : `CLASSIC_${state.roundNumber}_${state.activePlayerId}`;
    if (activeTurnKey !== lastActiveTurnKey) {
      lastActiveTurnKey = activeTurnKey;
      selectedSlot = null;
      objectionSubmitInFlight = false;
      spectatorBetEditing = false;
      lastObjScrolledTurnKey = "";
      lastSpecHoveredSlot = null;
      spectatorMode = "active";
    }
    // Phase 1 auto-switch: spectators/challengers immediately see active player's live timeline on entering TURN_OBJECTION
    if (isObjectionPhase && !lastObjectionPhaseActive) {
      spectatorMode = "active";
      selectedSlot = null;
    }
    if (!isObjectionPhase || (obj && !obj.hasClaimed)) {
      objectionSubmitInFlight = false;
    }
    lastObjectionPhaseActive = isObjectionPhase;

    if (isObjectionClaiming && spectatorMode !== "active") {
      spectatorMode = "active";
      selectedSlot = null;
    }

    // Clear stale tap selection if it now points to the locked card's own slot or active player's Einspruch origin slot
    const objOriginSlot = (isObjectionPhase && obj && typeof obj.activeSlotIndex === "number")
      ? obj.activeSlotIndex
      : null;
    if (lockedBattleSlot !== null && selectedSlot === lockedBattleSlot) {
      selectedSlot = null;
    }
    if (isObjectionClaiming && objOriginSlot !== null && selectedSlot === objOriginSlot) {
      selectedSlot = null;
    }

    // Compact Single-Row Topbar Turn Chip
    const chip = $("headerTurnChip");
    chip.classList.toggle("my-turn", isMyTurn || isObjectionClaiming);
    chip.classList.toggle("is-battle", isBattle);
    chip.classList.toggle("is-battle-locked", isBattle && !!battle.mySubmitted);
    chip.classList.remove("is-special");
    const av = $("turnAvatar");
    const battlePill = $("battleProgressPill");
    const turnTextEl = $("turnChipText");
    if (isBattle) {
      if (battle.mySubmitted) {
        av.style.background = "#10B981";
        av.innerHTML = svgIcon("icon-check", 13);
        turnTextEl.innerHTML = '<span class="turn-label-wide">Eingeloggt</span><span class="turn-label-compact">✓ Fix</span>';
      } else {
        av.style.background = "#6E1B8E";
        av.innerHTML = svgIcon("icon-battle", 14);
        turnTextEl.innerHTML = '<span class="turn-label-wide">Battle</span><span class="turn-label-compact">Battle</span>';
      }
      $("turnRoundPill").textContent = `R${state.roundNumber}`;
      battlePill.classList.toggle("hidden", state.phase !== "TURN_ACTIVE");
      battlePill.textContent = `${battle.submittedCount}/${battle.totalPlayers}`;
      $("finalRoundBadge").classList.add("hidden");
    } else if (isObjectionPhase) {
      av.style.background = "#6E1B8E";
      av.innerHTML = svgIcon("icon-objection", 14);
      turnTextEl.textContent = "Einspruch";
      $("turnRoundPill").textContent = `R${state.roundNumber}`;
      battlePill.classList.add("hidden");
      $("finalRoundBadge").classList.toggle("hidden", !state.isFinalRound);
    } else {
      av.style.background = activePlayer.avatarColor;
      av.textContent = activePlayer.avatarEmoji;
      turnTextEl.textContent = isActiveMe ? "Du bist dran" : activePlayer.name;
      $("turnRoundPill").textContent = `R${state.roundNumber}`;
      battlePill.classList.add("hidden");
      $("finalRoundBadge").classList.toggle("hidden", !state.isFinalRound);
    }

    const isHeadline = isHeadlineState(state);
    // Compact Audio Replay Pill in Topbar (Remote Players)
    const audioPill = $("audioWavePill");
    const audioStatus = state.audio ? state.audio.status : "IDLE";
    audioPill.classList.toggle("playing", !isHeadline && audioStatus === "PLAYING");
    audioPill.classList.toggle("loading", !isHeadline && audioStatus === "LOADING");
    audioPill.classList.toggle("error", !isHeadline && audioStatus === "ERROR");
    const statusIconId =
      audioStatus === "PLAYING" ? "icon-music"
      : audioStatus === "LOADING" ? "icon-clock"
      : audioStatus === "FINISHED" ? "icon-replay"
      : audioStatus === "ERROR" ? "icon-cross"
      : "icon-play";
    $("audioStatusLabel").innerHTML = svgIcon(statusIconId, 14);

    const activeHlText = isHeadline
      ? ((state.mysteryCard && (state.mysteryCard.headline || state.mysteryCard.title)) || "Schlagzeile wird geladen…")
      : "";

    const isAudioPaused = !isHeadline && (audioStatus === "PAUSED" || audioStatus === "FINISHED" || audioStatus === "ERROR");
    syncDeckAndGhostCardBacks(isHeadline, isAudioPaused, isHeadline ? activeHlText : "");
    syncRevealCardBack(isHeadline, isAudioPaused);

    if (isAudioPaused !== lastAudioPausedState) {
      lastAudioPausedState = isAudioPaused;
    }
    // Always keep animated music card-backs synchronously paused with audio state
    document.querySelectorAll(".mystery-card, .tl-card-back-music").forEach((el) => {
      const shouldPause = isAudioPaused && !el.classList.contains("is-headline-card") && !el.classList.contains("is-press-back") && !el.classList.contains("is-headline-ghost");
      el.classList.toggle("is-paused", shouldPause);
    });

    // Update Draggable Mystery Card content (Animated Music Card Back vs. Standalone TuneLine Press Headline Front)
    const deckZoneEl = $("mysteryDeckZone");
    if (deckZoneEl) deckZoneEl.classList.toggle("is-headline-dock", isHeadline);
    const mysteryCardEl = $("draggableMysteryCard");
    if (mysteryCardEl) {
      const musicBody = $("musicMysteryCardBody");
      const hlBody = $("headlineMysteryCardBody");
      const hlHeaderSlot = $("headlinePressHeaderSlot");
      const hlTextEl = $("headlineMysteryText");
      mysteryCardEl.classList.toggle("is-headline-card", isHeadline);
      mysteryCardEl.classList.toggle("card-back-face", !isHeadline);
      mysteryCardEl.classList.toggle("has-animated-back", !isHeadline);
      if (isHeadline) {
        if (musicBody) musicBody.classList.add("hidden");
        if (hlBody) {
          hlBody.classList.remove("hidden");
          hlBody.setAttribute("aria-hidden", "false");
        }
        if (hlHeaderSlot && !hlHeaderSlot.firstChild) {
          const icons = pressIcons();
          if (icons && typeof icons.renderPressHeaderSvg === "function") {
            hlHeaderSlot.innerHTML = icons.renderPressHeaderSvg("svg-press-header");
          }
        }
        if (hlTextEl) {
          hlTextEl.textContent = activeHlText;
          const sizeCls = headlineSizeClass(activeHlText);
          hlTextEl.classList.toggle("is-medium", sizeCls === "is-medium");
          hlTextEl.classList.toggle("is-long", sizeCls === "is-long");
        }
        mysteryCardEl.setAttribute("aria-label", `Schlagzeile ziehen und einordnen: ${activeHlText}`);
      } else {
        if (musicBody) musicBody.classList.remove("hidden");
        if (hlBody) {
          hlBody.classList.add("hidden");
          hlBody.setAttribute("aria-hidden", "true");
        }
        mysteryCardEl.setAttribute("aria-label", "Verdeckte Musikkarte ziehen und ablegen");
      }
    }

    const showBattleLocked = isBattle && state.phase === "TURN_ACTIVE" && !!battle.mySubmitted;

    // Read-only Headline Banner for Classic spectators, TURN_OBJECTION & active drag reminder
    const specHlBanner = $("headlineSpectatorBanner");
    if (specHlBanner) {
      const showDragReminder = isHeadline && state.phase === "TURN_ACTIVE" && dragActive;
      const showSpecHlBanner = isHeadline && (
        (state.phase === "TURN_ACTIVE" && ((!isMyTurn && !showBattleLocked) || dragActive)) ||
        isObjectionPhase
      );
      specHlBanner.classList.toggle("is-drag-reminder", showDragReminder);
      specHlBanner.classList.toggle("hidden", !showSpecHlBanner);
      if (showSpecHlBanner) {
        const specHlHeader = $("headlineSpectatorHeaderSlot");
        if (specHlHeader && !specHlHeader.firstChild) {
          const icons = pressIcons();
          if (icons && typeof icons.renderPressHeaderSvg === "function") {
            specHlHeader.innerHTML = icons.renderPressHeaderSvg("svg-press-header-spec");
          }
        }
        const specHlText = $("headlineSpectatorText");
        if (specHlText) specHlText.textContent = activeHlText;
      }
    }

    // Draggable Mystery Card Dock (stays firmly anchored during drag — shows dashed placeholder instead of collapsing!)
    const deckDockEl = $("mysteryDeckZone");
    if (deckDockEl) {
      deckDockEl.classList.toggle("hidden", !isMyTurn);
      deckDockEl.classList.toggle("is-drag-source", isMyTurn && dragActive && dragOriginSlot === null);
    }
    const hlPortraitHint = $("headlinePortraitHint");
    if (hlPortraitHint) {
      hlPortraitHint.classList.toggle("hidden", !isHeadline);
    }
    // Sicher!-Toggle Pill (unified Extra currency: requires >= 1 Extra; +1 Extra win / −1 Extra miss)
    const btnSureChip = $("btnSureChip");
    if (btnSureChip) {
      const bonusMechanicsOn = !(state.settings && state.settings.enableBonusMechanics === false);
      const showSure = bonusMechanicsOn && isMyTurn && state.phase === "TURN_ACTIVE";
      btnSureChip.classList.toggle("hidden", !showSure);
      if (showSure) {
        const myExtra = typeof me.extraPoints === "number" ? me.extraPoints : (me.bonusPoints || 0);
        const isSureActive = isBattle ? !!battle.mySureActive : !!(me.isSureActive || me.sureActive);
        const isLockedOut = isBattle && !!battle.mySubmitted;
        const isEmpty = myExtra < 1 && !isSureActive;
        btnSureChip.classList.toggle("is-active", isSureActive);
        btnSureChip.classList.toggle("is-empty", isEmpty);
        btnSureChip.disabled = isEmpty || isLockedOut;
        btnSureChip.setAttribute("aria-pressed", isSureActive ? "true" : "false");
        const icons = pressIcons();
        const sureIconSlot = $("sureChipIcon");
        if (sureIconSlot) {
          sureIconSlot.innerHTML = isSureActive
            ? ((icons && icons.SVG_SURE_CHIP_ANIM) ? icons.SVG_SURE_CHIP_ANIM : svgIcon("icon-sure-chip", 18))
            : ((icons && icons.SVG_SURE_CHIP) ? icons.SVG_SURE_CHIP : svgIcon("icon-sure-chip", 18));
        }
        const sureLabel = $("sureChipLabel");
        if (sureLabel) {
          if (isSureActive) {
            sureLabel.innerHTML = '<span class="sure-label-wide">Sicher! (+1 / −1)</span><span class="sure-label-compact">Sicher! aktiv</span>';
          } else if (isEmpty) {
            sureLabel.textContent = "Sicher! · ab 1 Extra";
          } else {
            sureLabel.textContent = "Sicher! (1 Extra)";
          }
        }
        const sureTip = isSureActive
          ? "Sicher! aktiv (1 Extra Einsatz): +1 Extra bei Treffer, −1 Extra bei Fehler – antippen zum Deaktivieren"
          : (isEmpty
            ? "Verdiene erst 1 Extra-Punkt, um Sicher! zu setzen"
            : "Sicher! setzen (1 Extra Einsatz): +1 Extra bei Treffer, −1 Extra bei Fehler");
        btnSureChip.title = sureTip;
        btnSureChip.setAttribute("aria-label", sureTip);
      }
    }
    // Single drag hint: hidden in Headline mode (action pill sits inside card) and auto-hides after first placement in Music mode
    const dragTip = $("dragTipHint");
    if (dragTip) {
      dragTip.classList.toggle("hidden", isHeadline || hasPlacedFirstCardInSession);
    }

    // Battle Locked Compact Single-Row Waiting Banner (Headline/Music cue + Green Status Chip)
    const lockedBannerEl = $("battleLockedBanner");
    if (lockedBannerEl) {
      lockedBannerEl.classList.toggle("hidden", !showBattleLocked);
      lockedBannerEl.classList.toggle("is-headline-locked", showBattleLocked && isHeadline);
      if (showBattleLocked) {
        const icons = pressIcons();
        const lockedIconEl = $("battleLockedIcon");
        if (lockedIconEl) {
          lockedIconEl.innerHTML = isHeadline
            ? ((icons && typeof icons.getTopicSvg === "function")
              ? icons.getTopicSvg(state.activeDeckCategory || state.activeDeckId || "WORLD")
              : svgIcon("icon-summary", 18))
            : svgIcon("icon-music", 18);
        }
        const lockedHlEl = $("battleLockedHeadline");
        if (lockedHlEl) {
          lockedHlEl.textContent = isHeadline ? activeHlText : "";
          lockedHlEl.classList.toggle("hidden", !isHeadline);
        }
        const lockedTextEl = $("battleLockedText");
        if (lockedTextEl) {
          lockedTextEl.textContent = isHeadline
            ? "Warte auf Mitspieler…"
            : "Eingeloggt · Warte auf Mitspieler…";
          lockedTextEl.classList.toggle("hidden", isHeadline);
        }
        const timePart = typeof battle.myElapsedMs === "number" ? `${formatSecondsDe(battle.myElapsedMs)} · ` : "";
        const chipTextEl = $("battleLockedChipText");
        if (chipTextEl) {
          chipTextEl.textContent = `${timePart}${battle.submittedCount}/${battle.totalPlayers}`;
        }
        const counterEl = $("battleLockedCounter");
        if (counterEl) {
          counterEl.textContent = `${battle.submittedCount} / ${battle.totalPlayers}`;
        }
      }
    }

    // Spectator Bet Floating Pill inside #thumbDockZone (States 1 & 2)
    const betBar = $("spectatorBetBar");
    const betInfo = state.spectatorBet || null;
    const showBetBar = !isBattle && !isActiveMe && state.phase === "TURN_ACTIVE" && !!(betInfo && betInfo.enabled);
    if (betBar) {
      betBar.classList.toggle("hidden", !showBetBar);
      if (showBetBar) {
        const myPick = betInfo.myPick || null;
        const showPickedPill = !!myPick && !spectatorBetEditing;
        const openRow = $("spectatorBetOpen");
        const pickedBtn = $("spectatorBetPicked");
        betBar.classList.toggle("is-picked", showPickedPill);
        betBar.classList.toggle("is-hit", showPickedPill && myPick === "HIT");
        betBar.classList.toggle("is-miss", showPickedPill && myPick === "MISS");
        if (openRow) openRow.classList.toggle("hidden", showPickedPill);
        if (pickedBtn) {
          pickedBtn.classList.toggle("hidden", !showPickedPill);
          if (showPickedPill) {
            const pickIcon = myPick === "HIT" ? svgIcon("icon-check", 12) : svgIcon("icon-cross", 12);
            const pickLabel = myPick === "HIT" ? "Schafft er" : "Daneben";
            pickedBtn.innerHTML = `${pickIcon}<span>Tipp: ${pickLabel} (+1</span>${svgIcon("icon-star", 12)}<span>)</span>`;
          }
        }
        const btnHit = $("btnBetHit");
        const btnMiss = $("btnBetMiss");
        if (btnHit) {
          btnHit.classList.toggle("is-selected", myPick === "HIT");
          btnHit.setAttribute("aria-pressed", myPick === "HIT" ? "true" : "false");
        }
        if (btnMiss) {
          btnMiss.classList.toggle("is-selected", myPick === "MISS");
          btnMiss.setAttribute("aria-pressed", myPick === "MISS" ? "true" : "false");
        }
      }
    }

    // Einspruch! Floating Pill inside #thumbDockZone (States 3, 4, 5 & 6 — single topbar timer, no duplicate countdown!)
    const objBar = $("objectionBar");
    if (objBar) {
      objBar.classList.toggle("hidden", !isObjectionPhase);
      if (isObjectionPhase && obj) {
        const objCost = Number(obj.cost) || 2;
        const placedCompact = (typeof obj.activeSlotIndex === "number")
          ? describeSlotCompact(activePlayer.timeline || [], obj.activeSlotIndex)
          : "";
        const titleEl = $("objectionBarTitle");
        const btnStart = $("btnObjectionStart");
        const btnStartLabel = $("btnObjectionStartLabel");
        const btnStartIcon = $("btnObjectionStartIcon");
        const btnPass = $("btnObjectionPass");
        const btnCancel = $("btnObjectionCancel");

        if (btnStartIcon && !btnStartIcon.dataset.aoMounted) {
          const icons = pressIcons();
          if (icons && icons.SVG_ACTION_OBJECTION) {
            btnStartIcon.innerHTML = icons.SVG_ACTION_OBJECTION;
            btnStartIcon.dataset.aoMounted = "1";
          }
        }
        if (btnStartLabel) {
          btnStartLabel.innerHTML = `Einspruch! (−${objCost} ${svgIcon("icon-star", 12)})`;
        }

        objBar.classList.toggle("is-eligible", !!obj.canObject && !obj.hasClaimed);
        objBar.classList.toggle("is-claiming", !!obj.hasClaimed);
        objBar.classList.toggle("is-locked", !!obj.hasObjected);
        objBar.classList.toggle("is-calm", !obj.canObject && !obj.hasClaimed && !obj.hasObjected);

        if (obj.hasClaimed) {
          // State 5: Claiming — drag & drop commits immediately; tap opens standard #confirmBar
          if (titleEl) {
            titleEl.innerHTML = `<span>Ziehe oder tippe eine Lücke (Loslassen = Einloggen · −${objCost}</span>${svgIcon("icon-star", 12)}<span>)</span>`;
          }
          if (btnStart) btnStart.classList.add("hidden");
          if (btnPass) btnPass.classList.add("hidden");
          if (btnCancel) btnCancel.classList.remove("hidden");
        } else if (obj.canObject) {
          // State 3: Eligible (>= 2 Extra)
          if (titleEl) {
            titleEl.textContent = placedCompact
              ? `${activePlayer.name}: ${placedCompact}`
              : `${activePlayer.name} hat gelegt`;
          }
          if (btnStart) btnStart.classList.remove("hidden");
          if (btnPass) btnPass.classList.remove("hidden");
          if (btnCancel) btnCancel.classList.add("hidden");
        } else if (obj.hasObjected) {
          // State 6: Locked in — calm violet confirmation pill
          const lockedSlotLabel = (obj.myObjection && typeof obj.myObjection.slotIndex === "number")
            ? describeSlotCompact(activePlayer.timeline || [], obj.myObjection.slotIndex)
            : "";
          const lockedTimeStr = (obj.myObjection && typeof obj.myObjection.elapsedMs === "number")
            ? formatObjectionTimeDe(obj.myObjection.elapsedMs)
            : "";
          if (titleEl) {
            const locPart = lockedSlotLabel ? ` ${escapeHtml(lockedSlotLabel)}` : "";
            const timePart = lockedTimeStr ? `nach ${escapeHtml(lockedTimeStr)} · ` : "";
            titleEl.innerHTML = `${svgIcon("icon-check", 12)}<span>Einspruch:${locPart} (${timePart}−${objCost}</span>${svgIcon("icon-star", 12)}<span>) · Warte auf Auflösung…</span>`;
          }
          if (btnStart) btnStart.classList.add("hidden");
          if (btnPass) btnPass.classList.add("hidden");
          if (btnCancel) btnCancel.classList.add("hidden");
        } else {
          // State 4: Calm status pill (< 2 Extra, active player, or passed)
          const isBeingPlaced = !!(obj.claimExtended || obj.hasActiveClaim);
          const calmPrefix = isBeingPlaced ? "Einspruch wird platziert…" : "Einspruch-Fenster";
          if (titleEl) {
            titleEl.textContent = placedCompact
              ? `${calmPrefix} · ${activePlayer.name}: ${placedCompact}`
              : calmPrefix;
          }
          if (btnStart) btnStart.classList.add("hidden");
          if (btnPass) btnPass.classList.add("hidden");
          if (btnCancel) btnCancel.classList.add("hidden");
        }
      }
    }

    // Slim Board-Header (Option B: ONLY frameless 32px Tab-Switch for spectators; frameless mini-line on own turn)
    const showSpectatorSwitch = !isBattle && !isActiveMe && !isObjectionClaiming;
    $("spectatorSwitch").classList.toggle("hidden", !showSpectatorSwitch);
    const boardMiniEl = $("boardHeaderMini");
    if (boardMiniEl) {
      boardMiniEl.classList.toggle("hidden", showSpectatorSwitch);
    }
    if (showSpectatorSwitch) {
      const btnActive = $("btnViewActive");
      const btnMine = $("btnViewMine");
      btnActive.textContent = `Live: ${activePlayer.name} (${activePlayer.cardCount}/${state.settings.targetCards})`;
      btnMine.textContent = `Deine (${me.cardCount})`;
      const activeSelected = spectatorMode === "active";
      btnActive.classList.toggle("active", activeSelected);
      btnMine.classList.toggle("active", !activeSelected);
      btnActive.setAttribute("aria-selected", activeSelected ? "true" : "false");
      btnMine.setAttribute("aria-selected", !activeSelected ? "true" : "false");
    }

    const isSpectatingActive = !isBattle && !isActiveMe && spectatorMode === "active";
    // During TURN_OBJECTION claiming (or Live tab), show the ACTIVE PLAYER's timeline
    const viewedPlayer = (isObjectionClaiming || isSpectatingActive) ? activePlayer : me;
    const showLiveSpecSlots = isSpectatingActive && state.phase === "TURN_ACTIVE";
    const showObjOriginMarker = isObjectionPhase && obj && viewedPlayer.id === activePlayer.id && typeof obj.activeSlotIndex === "number";
    const objOriginIdxForBoard = showObjOriginMarker ? obj.activeSlotIndex : null;
    const myPrivateObjSlotForBoard = (isObjectionPhase && obj && obj.hasObjected && obj.myObjection && viewedPlayer.id === activePlayer.id)
      ? obj.myObjection.slotIndex
      : null;
    const myPrivateObjElapsedMs = (isObjectionPhase && obj && obj.hasObjected && obj.myObjection && typeof obj.myObjection.elapsedMs === "number")
      ? obj.myObjection.elapsedMs
      : null;

    $("boardTitle").textContent = isObjectionClaiming
      ? `Einspruch · ${formatPossessive(activePlayer.name)} Zeitachse`
      : "Deine Karten";
    $("myStatsLine").textContent = `${viewedPlayer.cardCount} / ${state.settings.targetCards}`;

    // Rebuild timeline ONLY when cards, mode, locked Battle position/time, Einspruch markers, or viewed player actually change!
    const bonusMechFlag = !(state.settings && state.settings.enableBonusMechanics === false) ? 1 : 0;
    const cardsSig = (viewedPlayer.timeline || []).map((c) => c.id).join(",");
    const lockedSig = lockedBattleSlot !== null ? `${lockedBattleSlot}@${battle.myElapsedMs}` : "none";
    const objSig = `${objOriginIdxForBoard !== null ? objOriginIdxForBoard : "n"}_${myPrivateObjSlotForBoard !== null ? myPrivateObjSlotForBoard : "n"}`;
    const mysterySig = (isHeadline && state.mysteryCard && state.mysteryCard.id) ? state.mysteryCard.id : "music";
    const boardKey = `${viewedPlayer.id}|${canPlaceSlots ? 1 : 0}|${isObjectionClaiming ? 1 : 0}|${showLiveSpecSlots ? 1 : 0}|${objSig}|${bonusMechFlag}|${lockedSig}|${mysterySig}|${cardsSig}`;
    if (!dragActive && (boardKey !== lastRenderedBoardKey || $("timelineScroll").children.length === 0)) {
      lastRenderedBoardKey = boardKey;
      renderPersonalTimeline(
        viewedPlayer.timeline || [],
        canPlaceSlots,
        showLiveSpecSlots,
        viewedPlayer.id,
        activePlayer.name,
        lockedBattleSlot,
        battle.myElapsedMs,
        {
          isObjectionClaiming,
          activePlacedSlotIndex: objOriginIdxForBoard,
          myPrivateObjectionSlot: myPrivateObjSlotForBoard,
          myPrivateObjectionElapsedMs: myPrivateObjElapsedMs
        }
      );
      lastViewedPlayerId = viewedPlayer.id;

      // Scroll active player's placed card smoothly into view once upon entering TURN_OBJECTION
      if (isObjectionPhase && objOriginIdxForBoard !== null && lastObjScrolledTurnKey !== activeTurnKey) {
        lastObjScrolledTurnKey = activeTurnKey;
        const originEl = $("timelineScroll").querySelector(`.active-placed-marker[data-slot-index="${objOriginIdxForBoard}"]`);
        if (originEl && typeof originEl.scrollIntoView === "function") {
          setTimeout(() => {
            try { originEl.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); } catch (_) {}
          }, 40);
        }
      }
    }

    // Update live spectator sliding hover slot in-place (zero DOM rebuild, smooth card glide!)
    if (showLiveSpecSlots) {
      applySpectatorPreviewSlot(state.pendingSlotIndex);
    } else {
      lastSpecHoveredSlot = null;
    }

    // Shared Tap-Confirm Pill (identical standard #confirmBar for CLASSIC, BATTLE & OBJECTION)
    const placementPolicy = getPlacementPolicy(state);
    const showConfirm = Boolean(
      placementPolicy &&
      canPlaceSlots &&
      selectedSlot !== null &&
      selectedSlot !== lockedBattleSlot &&
      (placementPolicy.forbiddenSlot === null || selectedSlot !== placementPolicy.forbiddenSlot)
    );
    if (showConfirm) {
      syncConfirmBarForPolicy(placementPolicy, selectedSlot);
    } else {
      $("confirmBar").classList.add("hidden");
      const btnConfirmCancel = $("btnConfirmCancel");
      if (btnConfirmCancel) btnConfirmCancel.classList.add("hidden");
    }

    // Dedicated in-flow bottom #thumbDockZone sits strictly below .personal-board; collapses to 0px when idle
    const thumbDockEl = $("thumbDockZone");
    const hasDockAction = showBetBar || isObjectionPhase || showConfirm;
    if (thumbDockEl) {
      thumbDockEl.classList.toggle("hidden", !hasDockAction);
    }
    const viewGameEl = $("viewGame");
    if (viewGameEl) {
      viewGameEl.classList.toggle("has-bottom-dock", hasDockAction);
    }
  }

  function renderPersonalTimeline(
    cards,
    canPlace,
    liveSpectatorMode,
    viewedPlayerId,
    activePlayerName,
    lockedBattleSlot = null,
    lockedBattleElapsedMs = null,
    objOptions = null
  ) {
    const container = $("timelineScroll");
    const keepScroll = viewedPlayerId === lastViewedPlayerId;
    const savedScrollLeft = keepScroll ? container.scrollLeft : 0;

    container.innerHTML = "";
    container.classList.toggle("view-only", !canPlace && !liveSpectatorMode);

    const isObjClaim = !!(objOptions && objOptions.isObjectionClaiming);
    const activePlacedSlotIdx = (objOptions && typeof objOptions.activePlacedSlotIndex === "number")
      ? objOptions.activePlacedSlotIndex
      : null;
    const myPrivateObjSlot = (objOptions && typeof objOptions.myPrivateObjectionSlot === "number")
      ? objOptions.myPrivateObjectionSlot
      : null;
    const myPrivateObjElapsedMs = (objOptions && typeof objOptions.myPrivateObjectionElapsedMs === "number")
      ? objOptions.myPrivateObjectionElapsedMs
      : null;

    const isHeadlineNow = isHeadlineState(currentState);
    const isAudioPausedNow = !isHeadlineNow && Boolean(
      currentState && currentState.audio &&
      (currentState.audio.status === "PAUSED" || currentState.audio.status === "FINISHED" || currentState.audio.status === "ERROR")
    );

    const buildObjCardHtml = (svgId, svgPrefix, pillHtml, pillClass = "") => {
      const backSvg = renderCardBackSvgForMode(
        isHeadlineNow,
        svgId,
        svgPrefix,
        isAudioPausedNow
      );
      return `
        <div class="card-back-inner card-back-full battle-locked-inner">
          <div class="card-back-svg-mount">${backSvg}</div>
          <div class="active-placed-pill${pillClass ? ` ${pillClass}` : ""}">${pillHtml}</div>
        </div>
      `;
    };

    const addObjOriginMarker = (slotIdx) => {
      if (activePlacedSlotIdx === null || slotIdx !== activePlacedSlotIdx) return false;
      const choiceLabel = `Wahl von ${activePlayerName || "Spieler"}`;
      // Once challenger locked an Einspruch in another slot, show a subtle dashed ghost at active player's original spot
      if (myPrivateObjSlot !== null) {
        const ghostMarker = document.createElement("div");
        ghostMarker.className = "active-placed-marker is-obj-ghost playing-card";
        ghostMarker.dataset.slotIndex = String(slotIdx);
        ghostMarker.setAttribute("aria-label", `${choiceLabel} – Bereits belegt`);
        ghostMarker.innerHTML = `
          <span class="obj-ghost-badge">${escapeHtml(choiceLabel)}</span>
          <span class="obj-ghost-blocked">Bereits belegt</span>
        `;
        container.appendChild(ghostMarker);
        return true;
      }
      const marker = document.createElement("div");
      marker.className = "active-placed-marker playing-card card-back-face mystery-card has-animated-back"
        + (isObjClaim ? " draggable-card is-obj-origin" : "")
        + (isHeadlineNow ? " is-press-back" : "")
        + (isAudioPausedNow ? " is-paused" : "");
      marker.dataset.slotIndex = String(slotIdx);
      marker.setAttribute("aria-label", `${choiceLabel} (nicht als Einspruch-Ziel wählbar)`);
      const caption = isObjClaim ? `↔ Verschieben` : choiceLabel;
      marker.innerHTML = buildObjCardHtml(
        isHeadlineNow ? "svg-card-back-press-obj" : "svg-card-back-music-obj",
        isHeadlineNow ? "obj-p" : "obj-m",
        escapeHtml(caption)
      );
      if (isObjClaim) {
        attachDraggableCard(marker, slotIdx);
      }
      container.appendChild(marker);
      return true;
    };

    const addPrivateObjCard = (slotIdx) => {
      if (myPrivateObjSlot === null || slotIdx !== myPrivateObjSlot) return false;
      const timeLabel = myPrivateObjElapsedMs !== null ? ` · nach ${formatObjectionTimeDe(myPrivateObjElapsedMs)}` : "";
      const lockedObj = document.createElement("div");
      lockedObj.className = "active-placed-marker is-obj-draft playing-card card-back-face mystery-card has-animated-back"
        + (isHeadlineNow ? " is-press-back" : "")
        + (isAudioPausedNow ? " is-paused" : "");
      lockedObj.dataset.slotIndex = String(slotIdx);
      lockedObj.setAttribute("aria-label", `Dein Einspruch${timeLabel}`);
      lockedObj.innerHTML = buildObjCardHtml(
        isHeadlineNow ? "svg-card-back-press-obj-lock" : "svg-card-back-music-obj-lock",
        isHeadlineNow ? "obj-lp" : "obj-lm",
        "Dein Einspruch",
        "is-locked-obj"
      );
      container.appendChild(lockedObj);
      return true;
    };

    const addInteractiveSlot = (slotIdx) => {
      if (addObjOriginMarker(slotIdx)) return;
      if (addPrivateObjCard(slotIdx)) return;
      if (!canPlace) return;

      // In Battle Mode after locking in, show the face-down locked card with the mode-matching animated card back!
      if (lockedBattleSlot !== null && slotIdx === lockedBattleSlot) {
        const lockedCard = document.createElement("div");
        lockedCard.className = "battle-locked-card playing-card card-back-face mystery-card has-animated-back draggable-card"
          + (isHeadlineNow ? " is-press-back" : "")
          + (isAudioPausedNow ? " is-paused" : "");
        lockedCard.dataset.slotIndex = String(slotIdx);
        lockedCard.setAttribute("role", "button");
        lockedCard.setAttribute("tabindex", "0");
        lockedCard.setAttribute("aria-label", `Eingeloggte verdeckte Karte bei ${describeSlot(cards, slotIdx)} – zum Verschieben ziehen`);
        const backSvg = renderCardBackSvgForMode(
          isHeadlineNow,
          isHeadlineNow ? "svg-card-back-press-lock" : "svg-card-back-music-lock",
          isHeadlineNow ? "lock-p" : "lock-m",
          isAudioPausedNow
        );
        lockedCard.innerHTML = `
          <div class="card-back-inner card-back-full battle-locked-inner">
            <div class="card-back-svg-mount">${backSvg}</div>
            <div class="battle-locked-time-pill">${svgIcon("icon-lock", 13)}<span>${escapeHtml(formatSecondsDe(lockedBattleElapsedMs))}</span></div>
            <div class="battle-locked-move-hint">↔ Verschieben</div>
          </div>
        `;
        attachDraggableCard(lockedCard, slotIdx);
        container.appendChild(lockedCard);
        return;
      }

      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.slotIndex = String(slotIdx);
      const isEdge = slotIdx === 0 || slotIdx === cards.length;
      const isSelected = selectedSlot === slotIdx;
      const bonusMechOn = !(currentState && currentState.settings && currentState.settings.enableBonusMechanics === false);
      const isNeedle = !isObjClaim && bonusMechOn && isNeedleEyeSlotClient(cards, slotIdx);
      btn.className = "slot-btn" + (isEdge ? " slot-edge" : "") + (isNeedle ? " is-needle-slot" : "") + (isSelected ? " selected" : "");
      const slotDesc = describeSlot(cards, slotIdx);
      btn.setAttribute("aria-label", isNeedle ? `${slotDesc} (Nadelöhr-Bonus +1)` : slotDesc);
      const captionHtml = isNeedle
        ? `<span class="slot-needle-ic" aria-hidden="true">${svgIcon("icon-needle", 14)}</span><span>${escapeHtml(slotDesc)}</span><span class="slot-needle-tag">· +1</span>`
        : escapeHtml(slotDesc);
      btn.innerHTML = `
        <div class="slot-inner">
          ${isObjClaim ? '<span class="slot-obj-hint">Einspruch hier!</span>' : '<span class="slot-hint-icon">↓</span>'}
          <span class="slot-caption${isNeedle ? " is-needle" : ""}">${captionHtml}</span>
        </div>
      `;
      btn.onclick = () => {
        selectPlacementSlot(slotIdx);
      };
      container.appendChild(btn);
    };

    const addSpectatorSlot = (slotIdx) => {
      if (!liveSpectatorMode) return;
      const slot = document.createElement("div");
      slot.className = "spec-slot";
      slot.dataset.slotIndex = String(slotIdx);
      slot.setAttribute("aria-hidden", "true");
      const specBackSvg = renderCardBackSvgForMode(
        isHeadlineNow,
        isHeadlineNow ? `svg-card-back-press-spec-${slotIdx}` : `svg-card-back-music-spec-${slotIdx}`,
        isHeadlineNow ? `spec-p-${slotIdx}` : `spec-m-${slotIdx}`,
        isAudioPausedNow
      );
      slot.innerHTML = `
        <div class="spec-mini-card playing-card card-back-face mystery-card has-animated-back${isHeadlineNow ? " is-press-back" : ""}${isAudioPausedNow ? " is-paused" : ""}">
          <div class="card-back-inner card-back-full">
            <div class="card-back-svg-mount">${specBackSvg}</div>
            <div class="card-back-overlay-caption spec-mini-label">${escapeHtml(activePlayerName || "Spieler")} hält hier</div>
          </div>
        </div>
      `;
      container.appendChild(slot);
    };

    addInteractiveSlot(0);
    addSpectatorSlot(0);

    cards.forEach((card, idx) => {
      const isCardHl = card && String(card.contentType || "").toUpperCase() === "HEADLINES";
      const el = document.createElement("article");
      el.className = "era-card" + (isCardHl ? " is-headline-era-card" : "") + (card.id === lastWonSongId ? " newly-won" : "");
      el.style.background = `linear-gradient(155deg, ${card.eraHex}, ${shadeHex(card.eraHex, -22)})`;
      el.innerHTML = renderTimelineCardInner(card, `<span class="era-pill">#${idx + 1}</span>`);
      container.appendChild(el);
      addInteractiveSlot(idx + 1);
      addSpectatorSlot(idx + 1);
    });

    // Preserve horizontal scroll position so long timelines NEVER snap back to early years!
    if (keepScroll) {
      const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
      container.scrollLeft = Math.min(savedScrollLeft, maxScroll);
    } else {
      container.scrollLeft = 0;
    }
  }

  function applySpectatorPreviewSlot(slotIndex) {
    const container = $("timelineScroll");
    if (!container) return;
    const normalized = (typeof slotIndex === "number" && slotIndex >= 0) ? slotIndex : null;
    const slots = container.querySelectorAll(".spec-slot");
    let activeSlotEl = null;
    slots.forEach((el) => {
      const match = normalized !== null && Number(el.dataset.slotIndex) === normalized;
      el.classList.toggle("spec-hover", match);
      if (match) activeSlotEl = el;
    });

    if (normalized !== lastSpecHoveredSlot) {
      lastSpecHoveredSlot = normalized;
      if (activeSlotEl && typeof activeSlotEl.scrollIntoView === "function") {
        activeSlotEl.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    }
  }

  function describeSlot(cards, slotIdx) {
    if (!cards.length) return "Hier ablegen";
    if (slotIdx === 0) return `Vor ${cards[0].year}`;
    if (slotIdx >= cards.length) return `Nach ${cards[cards.length - 1].year}`;
    return `${cards[slotIdx - 1].year} – ${cards[slotIdx].year}`;
  }

  function describeSlotCompact(cards, slotIdx) {
    if (!cards.length) return "Hier";
    if (slotIdx === 0) return `Vor ${cards[0].year}`;
    if (slotIdx >= cards.length) return `Nach ${cards[cards.length - 1].year}`;
    return `${cards[slotIdx - 1].year}–${cards[slotIdx].year}`;
  }

  function clearRevealAnimTimers() {
    revealAnimTimers.forEach((id) => clearTimeout(id));
    revealAnimTimers = [];
    unmountRevealSparks();
  }

  function scheduleRevealAnim(fn, delayMs) {
    const id = setTimeout(fn, delayMs);
    revealAnimTimers.push(id);
    return id;
  }

  function unmountRevealSparks() {
    const existing = $("svg-reveal-sparks");
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
  }

  function isEpicRevealOutcome(reaction, record, opts) {
    const rType = reaction && reaction.type ? String(reaction.type).toUpperCase() : "";
    if (
      rType === "NEEDLE_HIT" ||
      rType === "SURE_WIN" ||
      rType === "HOT_STREAK" ||
      rType === "OBJECTION_STEAL"
    ) {
      return true;
    }
    if (opts && opts.wasStolen) return true;
    if (record) {
      if (record.needleBonusAwarded || record.sureBonusAwarded) return true;
      const pc = record.placementContext || null;
      if (
        pc &&
        pc.isCorrect &&
        pc.leftNeighborYear != null &&
        pc.rightNeighborYear != null &&
        pc.leftNeighborYear === pc.rightNeighborYear
      ) {
        return true;
      }
    }
    return false;
  }

  function mountRevealSparks(isEpic, mountKey) {
    const stage = $("revealCardStage");
    if (!stage) return;
    unmountRevealSparks();
    const icons = pressIcons();
    if (!icons || typeof icons.renderRevealSparksSvg !== "function") return;

    const temp = document.createElement("div");
    temp.innerHTML = icons.renderRevealSparksSvg(!!isEpic, mountKey);
    const svg = temp.firstElementChild;
    if (!svg) return;

    // On narrow portrait horizontal mini-cards, fit the halo tightly around the card border
    if (window.matchMedia && window.matchMedia("(max-width: 600px) and (orientation: portrait)").matches) {
      svg.setAttribute("preserveAspectRatio", "none");
    }

    const flipScene = $("flipCardScene");
    if (flipScene && flipScene.parentNode === stage) {
      stage.insertBefore(svg, flipScene);
    } else {
      stage.appendChild(svg);
    }
  }

  function cloneRevealCardForShatter(frontFaceEl, halfClass) {
    const clone = frontFaceEl.cloneNode(true);
    clone.removeAttribute("id");
    clone.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    clone.querySelectorAll(".card-glitter-sweep, .card-crack-svg").forEach((n) => n.remove());
    clone.classList.remove("flip-face", "flip-face-front", "card-state-ok", "card-state-cracked");
    clone.classList.add("shatter-half", halfClass);
    return clone;
  }

  function triggerCardShatter(rev) {
    const flipScene = $("flipCardScene");
    const frontFace = $("revealEraCard");
    const shatterBox = $("shatterContainer");
    const ghostCard = $("discardedGhostCard");
    if (!flipScene || !frontFace || !shatterBox || !ghostCard) return;

    // Clone the EXACT rendered card front (including decade badge, year, month, category pill & headline)
    // into two clip-path halves so there is zero layout jump during the tear animation!
    shatterBox.innerHTML = "";
    shatterBox.appendChild(cloneRevealCardForShatter(frontFace, "shatter-half-top"));
    shatterBox.appendChild(cloneRevealCardForShatter(frontFace, "shatter-half-bottom"));

    // Hide intact card, animate two jagged halves splitting cleanly within card column
    flipScene.classList.add("hidden");
    shatterBox.classList.remove("hidden");
    const stampEl = $("cardOutcomeStamp");
    if (stampEl) stampEl.classList.add("hidden");

    // Fade in the discarded card box cleanly once the bounded torn halves fade out
    scheduleRevealAnim(() => {
      shatterBox.classList.add("hidden");
      shatterBox.innerHTML = "";
      ghostCard.classList.remove("hidden");
    }, 800);
  }

  function triggerRevealFlipAnimation(song, isCorrect, isTimedOut, revSig, markWonForMe, isEpic, isStolen = false) {
    const flipScene = $("flipCardScene");
    const flipInner = $("flipCardInner");
    const frontFace = $("revealEraCard");
    const stamp = $("cardOutcomeStamp");
    const shatterBox = $("shatterContainer");
    const ghostCard = $("discardedGhostCard");

    if (revSig === lastRevealSignature) return;
    lastRevealSignature = revSig;
    clearRevealAnimTimers();
    startRevealGuardTimer();

    if (markWonForMe) {
      lastWonSongId = isCorrect ? song.id : "";
    }

    // Reset card stage cleanly before flip (unmount previous sparks SVG)
    unmountRevealSparks();
    flipScene.classList.remove("hidden");
    shatterBox.classList.add("hidden");
    shatterBox.innerHTML = "";
    ghostCard.classList.add("hidden");
    stamp.classList.add("hidden");
    stamp.className = "card-outcome-stamp hidden";
    frontFace.classList.remove("card-state-ok", "card-state-fail", "card-state-cracked");
    flipInner.classList.remove("flipped", "pop-success", "shake-fail");
    void flipInner.offsetWidth;

    // Step 1: Flip face-down card to reveal Era Front (Year, Title, Artist)
    scheduleRevealAnim(() => {
      flipInner.classList.add("flipped");
    }, 130);

    // Step 2: Play outcome animation directly ON the card + single #svg-reveal-sparks burst on hit
    scheduleRevealAnim(() => {
      if (isStolen) {
        frontFace.classList.add("card-state-ok");
        flipInner.classList.add("pop-success");
        stamp.innerHTML = `${svgIcon("icon-objection", 13)}<span>GEKLAUT!</span>`;
        stamp.className = "card-outcome-stamp stolen";
        mountRevealSparks(!!isEpic, revSig);
      } else if (isCorrect) {
        frontFace.classList.add("card-state-ok");
        flipInner.classList.add("pop-success");
        stamp.innerHTML = `${svgIcon("icon-check", 13)}<span>RICHTIG!</span>`;
        stamp.className = "card-outcome-stamp ok";
        mountRevealSparks(!!isEpic, revSig);
      } else {
        frontFace.classList.add("card-state-fail");
        flipInner.classList.add("shake-fail");
        stamp.innerHTML = `${svgIcon("icon-cross", 13)}<span>${isTimedOut ? "ZEIT UM" : "DANEBEN"}</span>`;
        stamp.className = "card-outcome-stamp fail";
      }
    }, 920);

    // Step 3 (Wrong placement only): After reading Title & Year, crack & shatter card away
    if (!isCorrect) {
      scheduleRevealAnim(() => {
        frontFace.classList.add("card-state-cracked");
      }, 2400);

      scheduleRevealAnim(() => {
        triggerCardShatter({ song });
      }, 3050);
    }
  }

  function clearRevealGuardTimer() {
    if (revealGuardTimer) {
      clearTimeout(revealGuardTimer);
      revealGuardTimer = null;
    }
    revealUnlockAtMs = 0;
  }

  function updateRevealNextButtonGuard() {
    const nextBtn = $("btnNextTurn");
    if (!nextBtn) return;
    const locked = REVEAL_DISMISS_GUARD_MS > 0 && performance.now() < revealUnlockAtMs;
    nextBtn.disabled = locked;
    nextBtn.classList.toggle("is-guard-locked", locked);
  }

  function startRevealGuardTimer() {
    clearRevealGuardTimer();
    if (REVEAL_DISMISS_GUARD_MS <= 0) {
      updateRevealNextButtonGuard();
      return;
    }
    revealUnlockAtMs = performance.now() + REVEAL_DISMISS_GUARD_MS;
    updateRevealNextButtonGuard();
    revealGuardTimer = setTimeout(() => {
      revealGuardTimer = null;
      revealUnlockAtMs = 0;
      updateRevealNextButtonGuard();
    }, REVEAL_DISMISS_GUARD_MS + 20);
  }

  function formatIntervalClient(leftYear, rightYear, timedOut = false) {
    if (timedOut) return "Zeit abgelaufen";
    const hasLeft = leftYear != null && Number.isFinite(Number(leftYear));
    const hasRight = rightYear != null && Number.isFinite(Number(rightYear));
    if (hasLeft && hasRight) return `${Number(leftYear)} – ${Number(rightYear)}`;
    if (!hasLeft && hasRight) return `Vor ${Number(rightYear)}`;
    if (hasLeft && !hasRight) return `Nach ${Number(leftYear)}`;
    return "Zeit abgelaufen";
  }

  function renderReactionHeader(reaction, revSig, fallbackTitle, outcomeSubText) {
    const titleEl = $("revealStatusTitle");
    const subEl = $("revealOutcomeSub");
    const iconEl = $("revealReactionIcon");
    const comment = (reaction && reaction.comment) ? reaction.comment : fallbackTitle;
    if (titleEl) titleEl.textContent = comment;

    if (subEl) {
      const cleanSub = String(outcomeSubText || "").trim();
      if (cleanSub && cleanSub !== comment) {
        subEl.textContent = cleanSub;
        subEl.classList.remove("hidden");
      } else {
        subEl.textContent = "";
        subEl.classList.add("hidden");
      }
    }

    if (iconEl) {
      const icons = pressIcons();
      const svgKey = reaction ? (reaction.svgId || reaction.type || "") : "";
      const svgMarkup = (icons && typeof icons.getReactionSvg === "function" && svgKey)
        ? icons.getReactionSvg(svgKey)
        : "";
      if (svgMarkup) {
        const mountKey = `${revSig}|${svgKey}`;
        if (mountKey !== lastReactionSvgKey) {
          lastReactionSvgKey = mountKey;
          iconEl.innerHTML = svgMarkup;
        }
        iconEl.classList.remove("hidden");
      } else {
        lastReactionSvgKey = "";
        iconEl.innerHTML = "";
        iconEl.classList.add("hidden");
      }
    }

    if (reaction && reaction.type) {
      const sfxKey = `${revSig}|${reaction.type}`;
      if (sfxKey !== lastSfxRevealKey) {
        lastSfxRevealKey = sfxKey;
        if (window.TuneLineRevealSfx && typeof window.TuneLineRevealSfx.play === "function") {
          window.TuneLineRevealSfx.play(reaction.type);
        }
      }
    }
  }

  function renderPlacementStrip(pc, opts = {}) {
    const strip = $("revealPlacementStrip");
    if (!strip) return;
    if (!pc || typeof pc !== "object") {
      strip.innerHTML = "";
      strip.classList.add("hidden");
      return;
    }

    const correctRange = formatIntervalClient(pc.correctLeftYear, pc.correctRightYear, false);
    const leftPillHtml = pc.leftNeighborYear != null
      ? `<span class="pl-pill is-neighbor">${escapeHtml(String(pc.leftNeighborYear))}</span>`
      : `<span class="pl-pill is-edge">◀ Anfang</span>`;
    const rightPillHtml = pc.rightNeighborYear != null
      ? `<span class="pl-pill is-neighbor">${escapeHtml(String(pc.rightNeighborYear))}</span>`
      : `<span class="pl-pill is-edge">Ende ▶</span>`;

    let mainRowHtml = "";
    let deltaRowHtml = "";

    if (pc.chosenSlotIndex == null) {
      mainRowHtml = `
        <div class="pl-row is-timeout">
          <span class="pl-pill is-timeout">Zeit abgelaufen</span>
          <span class="pl-sep" aria-hidden="true">·</span>
          <span class="pl-correct-inline">richtig: <strong>${escapeHtml(correctRange)}</strong></span>
        </div>`;
    } else if (pc.isCorrect) {
      const isNeedle = pc.slotGapWidth != null && pc.slotGapWidth <= 2;
      mainRowHtml = `
        <div class="pl-row is-hit">
          ${leftPillHtml}
          <span class="pl-connector" aria-hidden="true"></span>
          <span class="pl-pill is-hit${isNeedle ? " is-needle" : ""}">✓ ${escapeHtml(String(pc.actualYear))}</span>
          <span class="pl-connector" aria-hidden="true"></span>
          ${rightPillHtml}
        </div>`;
    } else {
      const delta = Number(pc.yearDelta) || 0;
      const absDelta = Math.abs(delta);
      const isEarlier = delta < 0;
      const actualPillHtml = isEarlier
        ? `<span class="pl-pill is-actual-miss">← ${escapeHtml(String(pc.actualYear))}</span>`
        : `<span class="pl-pill is-actual-miss">${escapeHtml(String(pc.actualYear))} →</span>`;
      const chosenSlotHtml = `
        <span class="pl-slot-group">
          ${leftPillHtml}
          <span class="pl-miss-slot" aria-label="Falsche Lücke">✕</span>
          ${rightPillHtml}
        </span>`;
      mainRowHtml = isEarlier
        ? `<div class="pl-row is-miss">${actualPillHtml}<span class="pl-sep" aria-hidden="true">·</span>${chosenSlotHtml}</div>`
        : `<div class="pl-row is-miss">${chosenSlotHtml}<span class="pl-sep" aria-hidden="true">·</span>${actualPillHtml}</div>`;
      if (absDelta > 0) {
        const dirText = isEarlier ? "früher" : "später";
        deltaRowHtml = `<div class="pl-delta-sub">${absDelta} J. ${dirText} · richtig: <strong>${escapeHtml(correctRange)}</strong></div>`;
      }
    }

    let objectionProtocolHtml = "";
    const objList = (Array.isArray(opts.objectionResults) && opts.objectionResults.length > 0)
      ? opts.objectionResults.slice().sort((a, b) => (Number(a.elapsedMs) || 0) - (Number(b.elapsedMs) || 0))
      : (Array.isArray(opts.challengers) ? opts.challengers.slice().sort((a, b) => (Number(a.elapsedMs) || 0) - (Number(b.elapsedMs) || 0)) : []);
    if (objList.length > 0) {
      const rows = objList.map((ch, idx) => {
        const cPc = ch.placementContext || null;
        const cRange = ch.intervalLabel || (cPc
          ? formatIntervalClient(cPc.leftNeighborYear, cPc.rightNeighborYear, cPc.chosenSlotIndex == null)
          : "");
        const timeText = typeof ch.elapsedMs === "number" ? `nach ${formatObjectionTimeDe(ch.elapsedMs)}` : "–";
        const cost = Number(ch.extraCost) || 2;
        const outcome = ch.outcome || (ch.stoleCard ? "WON_STEAL" : "WRONG");
        let statusLabel = "Daneben";
        let statusIcon = "icon-cross";
        let cls = "is-fail";
        if (outcome === "WON_STEAL") {
          statusLabel = "Klaut Karte";
          statusIcon = "icon-check";
          cls = "is-won";
        } else if (outcome === "TOO_SLOW") {
          statusLabel = "Zu langsam";
          statusIcon = "icon-check";
          cls = "is-too-slow";
        } else if (outcome === "BLOCKED") {
          statusLabel = "Abgeprallt";
          statusIcon = "icon-cross";
          cls = "is-blocked";
        }
        return `
          <div class="pl-obj-row ${cls}">
            <span class="pl-obj-rank">#${idx + 1}</span>
            <span class="pl-obj-main">
              <span class="pl-obj-name">${escapeHtml(ch.playerName)}</span>
              ${cRange ? `<span class="pl-obj-meta">${escapeHtml(cRange)}</span>` : ""}
            </span>
            <span class="pl-obj-time">${escapeHtml(timeText)}</span>
            <span class="pl-obj-status">${svgIcon(statusIcon, 10)}<span>${escapeHtml(statusLabel)}</span></span>
            <span class="pl-obj-cost">−${cost} ${svgIcon("icon-star", 10)}</span>
          </div>`;
      }).join("");
      objectionProtocolHtml = `
        <div class="pl-objection-protocol">
          <div class="pl-obj-heading">Einsprüche</div>
          ${rows}
        </div>`;
    }

    const activeWhoHtml = (opts.activePlayerName && objList.length > 0)
      ? `<div class="pl-active-who"><span>${escapeHtml(opts.activePlayerName)}</span><span class="pl-sep" aria-hidden="true">·</span><span>${pc.isCorrect ? "Richtig" : (pc.chosenSlotIndex == null ? "Zeit um" : "Daneben")}</span></div>`
      : "";

    strip.innerHTML = `<div class="pl-active-line">${activeWhoHtml}${mainRowHtml}${deltaRowHtml}</div>${objectionProtocolHtml}`;
    strip.classList.remove("hidden");
  }

  function renderRevealNextUpAndMode(state, me, canAdvance) {
    syncModeSwitchers(state);
    const nextUp = state.nextUp || null;
    const banner = $("revealNextUpBanner");
    if (banner) {
      if (!nextUp) {
        banner.className = "next-up-status hidden";
        banner.innerHTML = "";
      } else if (nextUp.gameEndsNext) {
        banner.className = "next-up-status";
        banner.innerHTML = `${svgIcon("icon-trophy", 16)}<span>Danach: Siegerehrung!</span>`;
      } else if (nextUp.nextGameMode === "BATTLE") {
        // CTA button already reads "Nächste Runde (Battle) →"; omit redundant line above button
        banner.className = "next-up-status hidden";
        banner.innerHTML = "";
      } else if (nextUp.playerId && nextUp.playerId === me.id) {
        banner.className = "next-up-status is-me-next";
        banner.innerHTML = `${svgIcon("icon-bolt", 16)}<span>Du bist als Nächstes dran!</span>`;
      } else if (nextUp.playerName) {
        banner.className = "next-up-status";
        banner.innerHTML = `${svgIcon("icon-bolt", 16)}<span>Als Nächstes: ${escapeHtml(nextUp.playerName)}</span>`;
      } else {
        banner.className = "next-up-status hidden";
        banner.innerHTML = "";
      }
    }

    const nextBtn = $("btnNextTurn");
    if (nextUp && nextUp.gameEndsNext) {
      nextBtn.textContent = "Zur Siegerehrung →";
    } else if (nextUp && nextUp.nextGameMode === "BATTLE") {
      nextBtn.textContent = "Nächste Runde (Battle) →";
    } else {
      nextBtn.textContent = "Nächster Zug →";
    }
    nextBtn.classList.toggle("hidden", !canAdvance);
    updateRevealNextButtonGuard();
    $("waitHostNextNote").textContent = (nextUp && nextUp.nextGameMode === "BATTLE")
      ? "Warte auf den Host für die nächste Runde…"
      : "Warte auf den Host für den nächsten Zug…";
    $("waitHostNextNote").classList.toggle("hidden", canAdvance);
  }

  function updateSpecialSliderReadout(yearVal, minYear, maxYear, locked) {
    const clamped = Math.max(minYear, Math.min(maxYear, Math.round(Number(yearVal) || minYear)));
    specialDraftYear = clamped;
    const dispEl = $("specialYearDisplay");
    const rangeEl = $("specialYearRange");
    const lockBtn = $("btnSpecialLock");
    const minusBtn = $("btnSpecialYearMinus");
    const plusBtn = $("btnSpecialYearPlus");
    if (dispEl) dispEl.textContent = String(clamped);
    if (rangeEl) {
      rangeEl.value = String(clamped);
      const pct = maxYear > minYear ? ((clamped - minYear) / (maxYear - minYear)) * 100 : 50;
      rangeEl.style.setProperty("--tl-range-pct", `${pct.toFixed(2)}%`);
    }
    if (lockBtn) {
      lockBtn.textContent = `Jahr einloggen (${clamped})`;
    }
    if (minusBtn) minusBtn.disabled = !!locked || clamped <= minYear;
    if (plusBtn) plusBtn.disabled = !!locked || clamped >= maxYear;
  }

  function renderSpecialIntroOverlay(state) {
    const overlay = $("specialIntroOverlay");
    const svgSlot = $("specialIntroSvgSlot");
    if (!overlay) return;
    overlay.classList.remove("hidden");

    const sr = state.specialRound || null;
    const roundKey = sr && sr.id ? sr.id : `sr_${state.roundNumber || 1}`;
    if (roundKey !== lastSpecialIntroKey) {
      lastSpecialIntroKey = roundKey;
      if (svgSlot) {
        const icons = pressIcons();
        if (icons && typeof icons.renderBattleRoundIntroSvg === "function") {
          svgSlot.innerHTML = icons.renderBattleRoundIntroSvg(roundKey);
        } else if (icons && icons.SVG_BATTLE_ROUND_INTRO) {
          svgSlot.innerHTML = icons.SVG_BATTLE_ROUND_INTRO;
        }
      }
      if (window.TuneLineRevealSfx && typeof window.TuneLineRevealSfx.play === "function") {
        window.TuneLineRevealSfx.play("SPECIAL_ROUND_INTRO");
      }
    }
  }

  function renderSpecialTopbarAndStage(state, me) {
    const sr = state.specialRound || null;
    const isHeadline = isHeadlineState(state);
    const icons = pressIcons();
    const sliderIcon = (icons && icons.SVG_SPECIAL_SLIDER_20) ? icons.SVG_SPECIAL_SLIDER_20 : svgIcon("icon-battle", 16);

    // Top-Bar Turn Chip: compact Special Round Pill
    const chip = $("headerTurnChip");
    const av = $("turnAvatar");
    const turnTextEl = $("turnChipText");
    const battlePill = $("battleProgressPill");
    if (chip) {
      chip.classList.add("is-special");
      chip.classList.remove("is-battle", "my-turn");
      chip.classList.toggle("is-battle-locked", !!(sr && sr.myLocked));
    }
    if (av) {
      if (sr && sr.myLocked) {
        av.style.background = "#10B981";
        av.innerHTML = svgIcon("icon-check", 13);
      } else {
        av.style.background = "#FFF0F4";
        av.innerHTML = sliderIcon;
      }
    }
    if (turnTextEl) {
      turnTextEl.innerHTML = '<span class="turn-label-wide">Sonderrunde · ±2 J.</span><span class="turn-label-compact">±2 J.</span>';
    }
    const roundPill = $("turnRoundPill");
    if (roundPill) roundPill.textContent = `R${state.roundNumber}`;
    if (battlePill) {
      if (sr && state.phase === "BATTLE_SPECIAL_ACTIVE") {
        battlePill.classList.remove("hidden");
        battlePill.textContent = `${sr.lockedCount}/${sr.connectedCount || sr.totalPlayers}`;
      } else {
        battlePill.classList.add("hidden");
      }
    }
    const finalBadge = $("finalRoundBadge");
    if (finalBadge) finalBadge.classList.add("hidden");

    // Remote Player Audio Pill sync during BATTLE_SPECIAL_ACTIVE
    const audioPill = $("audioWavePill");
    const audioStatus = state.audio ? state.audio.status : "IDLE";
    if (audioPill) {
      audioPill.classList.toggle("playing", !isHeadline && audioStatus === "PLAYING");
      audioPill.classList.toggle("loading", !isHeadline && audioStatus === "LOADING");
      audioPill.classList.toggle("error", !isHeadline && audioStatus === "ERROR");
    }
    const statusIconId =
      audioStatus === "PLAYING" ? "icon-music"
      : audioStatus === "LOADING" ? "icon-clock"
      : audioStatus === "FINISHED" ? "icon-replay"
      : audioStatus === "ERROR" ? "icon-cross"
      : "icon-play";
    const audioLabel = $("audioStatusLabel");
    if (audioLabel) audioLabel.innerHTML = svgIcon(statusIconId, 14);

    if (!sr || state.phase !== "BATTLE_SPECIAL_ACTIVE") {
      return;
    }

    const ruleIconEl = $("specialRuleChipIcon");
    if (ruleIconEl && !ruleIconEl.firstChild) {
      ruleIconEl.innerHTML = sliderIcon;
    }

    // Music Cue vs. Spoiler-Free Headline Press Cue
    const musicCue = $("specialMusicCue");
    const hlCue = $("specialHeadlineCue");
    const isAudioPaused = !isHeadline && (audioStatus === "PAUSED" || audioStatus === "FINISHED" || audioStatus === "ERROR");
    if (musicCue) musicCue.classList.toggle("hidden", isHeadline);
    if (hlCue) hlCue.classList.toggle("hidden", !isHeadline);

    if (isHeadline) {
      const hlHeaderSlot = $("specialHeadlineHeaderSlot");
      if (hlHeaderSlot && !hlHeaderSlot.firstChild && icons && typeof icons.renderPressHeaderSvg === "function") {
        hlHeaderSlot.innerHTML = icons.renderPressHeaderSvg("svg-press-header-special");
      }
      const hlTextEl = $("specialHeadlineText");
      const activeHlText = (state.mysteryCard && (state.mysteryCard.headline || state.mysteryCard.title)) || "Schlagzeile wird geladen…";
      if (hlTextEl) {
        hlTextEl.textContent = activeHlText;
        const sizeCls = headlineSizeClass(activeHlText);
        hlTextEl.classList.toggle("is-medium", sizeCls === "is-medium");
        hlTextEl.classList.toggle("is-long", sizeCls === "is-long");
      }
    } else {
      const musicSlot = $("specialMusicCueBackSlot");
      if (musicSlot) {
        const backKey = "SPECIAL_MUSIC";
        if (backKey !== lastSpecialMusicBackKey || !musicSlot.firstChild) {
          lastSpecialMusicBackKey = backKey;
          musicSlot.innerHTML = renderCardBackSvgForMode(false, "svg-card-back-special", "spec", isAudioPaused);
        }
        musicSlot.querySelectorAll(".tl-card-back-music").forEach((svgEl) => {
          svgEl.classList.toggle("is-paused", isAudioPaused);
        });
      }
      const cueTitleEl = $("specialMusicCueText");
      if (cueTitleEl) {
        cueTitleEl.textContent = audioStatus === "LOADING"
          ? "Hörprobe lädt… Schätze das Erscheinungsjahr!"
          : "Aus welchem Jahr stammt dieser Song?";
      }
    }

    // Dynamic Year Bounds & Decade Ticks
    const minYear = Number(sr.minYear) || 1950;
    const maxYear = Number(sr.maxYear) || 2026;
    const rangeEl = $("specialYearRange");
    const boundsKey = `${minYear}_${maxYear}`;
    if (rangeEl && boundsKey !== lastSpecialRangeBoundsKey) {
      lastSpecialRangeBoundsKey = boundsKey;
      rangeEl.min = String(minYear);
      rangeEl.max = String(maxYear);
      const ticksEl = $("specialRangeTicks");
      if (ticksEl) {
        const span = maxYear - minYear;
        const tickYears = [];
        tickYears.push(minYear);
        const step = span > 55 ? 20 : (span > 25 ? 10 : 5);
        const firstDec = Math.ceil((minYear + Math.max(3, step * 0.4)) / step) * step;
        for (let y = firstDec; y <= maxYear - Math.max(3, step * 0.4); y += step) {
          tickYears.push(y);
        }
        tickYears.push(maxYear);
        ticksEl.innerHTML = tickYears.map((y) => `<span>${y}</span>`).join("");
      }
    }

    // Reset draft year to midpoint when a brand new special round begins
    if (sr.id !== specialDraftRoundId) {
      specialDraftRoundId = sr.id;
      specialLockInFlight = false;
      specialDraftYear = sr.myLocked && sr.myGuessYear != null
        ? Number(sr.myGuessYear)
        : (Number(sr.initialYear) || Math.round((minYear + maxYear) / 2));
    } else if (sr.myLocked && sr.myGuessYear != null) {
      specialDraftYear = Number(sr.myGuessYear);
    }

    const locked = !!sr.myLocked;
    if (rangeEl) rangeEl.disabled = locked;
    updateSpecialSliderReadout(specialDraftYear, minYear, maxYear, locked);

    const lockBtn = $("btnSpecialLock");
    const lockedPill = $("specialLockedPill");
    const lockedText = $("specialLockedText");
    if (lockBtn) {
      lockBtn.classList.toggle("hidden", locked);
      lockBtn.disabled = locked || specialLockInFlight;
    }
    if (lockedPill) {
      lockedPill.classList.toggle("hidden", !locked);
    }
    if (lockedText && locked) {
      const shownYear = sr.myGuessYear != null ? sr.myGuessYear : specialDraftYear;
      const denom = sr.connectedCount || sr.totalPlayers || state.players.length;
      lockedText.textContent = `${shownYear} eingeloggt · Warte auf ${sr.lockedCount}/${denom}`;
    }
  }

  function renderSpecialRevealScale(sr, me) {
    const scaleEl = $("specialRevealScale");
    if (!scaleEl || !sr) return;

    const actualYear = Number(sr.actualYear);
    const tol = Number(sr.tolerance) || 2;
    const outcomes = Array.isArray(sr.outcomes) ? sr.outcomes : [];
    const guessedYears = outcomes.filter((o) => !o.timedOut && typeof o.guessYear === "number").map((o) => o.guessYear);

    let minSpanYear = actualYear - 8;
    let maxSpanYear = actualYear + 8;
    guessedYears.forEach((y) => {
      if (y - 2 < minSpanYear) minSpanYear = y - 2;
      if (y + 2 > maxSpanYear) maxSpanYear = y + 2;
    });
    minSpanYear = Math.max(Number(sr.minYear) || 1800, minSpanYear);
    maxSpanYear = Math.min(Number(sr.maxYear) || 2030, maxSpanYear);
    if (maxSpanYear - minSpanYear < 10) {
      minSpanYear = actualYear - 6;
      maxSpanYear = actualYear + 6;
    }

    const span = Math.max(1, maxSpanYear - minSpanYear);
    const toPct = (y) => {
      const raw = ((y - minSpanYear) / span) * 88 + 6;
      return Math.max(4, Math.min(96, raw));
    };

    const actualPct = toPct(actualYear);
    const leftTolPct = toPct(actualYear - tol);
    const rightTolPct = toPct(actualYear + tol);
    const tolWidthPct = Math.max(6, rightTolPct - leftTolPct);
    const tolLeftAdjusted = Math.max(3, Math.min(97 - tolWidthPct, actualPct - tolWidthPct / 2));

    // Place player pins with lightweight horizontal stagger if close together
    const placedPcts = [];
    const pinsHtml = outcomes
      .filter((o) => !o.timedOut && typeof o.guessYear === "number")
      .map((o) => {
        const pct = toPct(o.guessYear);
        let rowLevel = 0;
        for (let i = 0; i < placedPcts.length; i++) {
          if (Math.abs(placedPcts[i].pct - pct) < 8 && placedPcts[i].rowLevel === rowLevel) {
            rowLevel = (rowLevel + 1) % 2;
          }
        }
        placedPcts.push({ pct, rowLevel });
        const stateCls = o.isExact ? "is-exact" : (o.keptCard ? "is-hit" : "is-miss");
        const meCls = o.playerId === me.id ? " is-me" : "";
        return `
          <div class="special-scale-pin ${stateCls}${meCls} row-${rowLevel}" style="left:${pct.toFixed(2)}%" title="${escapeHtml(o.playerName)}: ${o.guessYear}">
            <span class="special-scale-avatar" style="background:${escapeHtml(o.avatarColor || "#201547")}">${escapeHtml(o.avatarEmoji || "🎧")}</span>
            <span class="special-scale-pin-year">${o.guessYear}</span>
          </div>
        `;
      }).join("");

    scaleEl.innerHTML = `
      <div class="special-scale-head">
        <span class="special-scale-label">Toleranzzone (${actualYear - tol}–${actualYear + tol})</span>
        <span class="special-scale-target">Lösung: <strong>${actualYear}</strong></span>
      </div>
      <div class="special-scale-canvas">
        <div class="special-scale-track">
          <div class="special-scale-zone" style="left:${tolLeftAdjusted.toFixed(2)}%;width:${tolWidthPct.toFixed(2)}%"></div>
          <div class="special-scale-actual-marker" style="left:${actualPct.toFixed(2)}%">
            <span class="special-scale-actual-dot"></span>
          </div>
        </div>
        <div class="special-scale-pins">${pinsHtml}</div>
        <div class="special-scale-bounds">
          <span>${minSpanYear}</span>
          <span>${maxSpanYear}</span>
        </div>
      </div>
    `;
    scaleEl.classList.remove("hidden");
  }

  function renderSpecialRevealOverlay(state, me) {
    const overlay = $("revealOverlay");
    const sr = state.specialReveal;
    if (!overlay || !sr || !sr.song) return;

    const song = sr.song;
    const outcomes = sr.outcomes || [];
    const myOutcome = outcomes.find((o) => o.playerId === me.id) || null;
    const myKept = myOutcome ? !!myOutcome.keptCard : false;
    const myExact = myOutcome ? !!myOutcome.isExact : false;
    const myTimedOut = myOutcome ? !!myOutcome.timedOut : false;
    const myDiff = myOutcome && typeof myOutcome.diff === "number" ? myOutcome.diff : null;
    const myAbsDiff = myOutcome && typeof myOutcome.absDiff === "number" ? myOutcome.absDiff : null;

    overlay.classList.remove("hidden");

    // Hide classic/regular-only reveal panels, show special reveal header & scale
    const stdHeader = $("revealReactionHeader");
    if (stdHeader) stdHeader.classList.add("hidden");
    const placementStrip = $("revealPlacementStrip");
    if (placementStrip) {
      placementStrip.innerHTML = "";
      placementStrip.classList.add("hidden");
    }
    const revObjBanner = $("revealObjectionBanner");
    if (revObjBanner) {
      revObjBanner.innerHTML = "";
      revObjBanner.classList.add("hidden");
    }
    const autoBonusBar = $("revealAutoBonusBar");
    if (autoBonusBar) {
      autoBonusBar.innerHTML = "";
      autoBonusBar.classList.add("hidden");
    }
    $("classicBonusBox").classList.add("hidden");

    const specialHeader = $("specialRevealHeader");
    const exactSlot = $("specialExactSvgSlot");
    const badgeEl = $("specialRevealBadge");
    const titleEl = $("specialRevealTitle");
    const subEl = $("specialRevealSub");
    const revSig = `SPECIAL_${sr.roundId || state.roundNumber}_${song.id}`;
    const icons = pressIcons();

    if (specialHeader) {
      specialHeader.classList.remove("hidden", "is-exact", "is-hit", "is-miss");
      if (myExact) {
        specialHeader.classList.add("is-exact");
        if (badgeEl) {
          badgeEl.className = "reveal-badge is-gold";
          badgeEl.innerHTML = `<span>VOLLTREFFER · +1</span>${svgIcon("icon-star", 13)}<span>EXTRA</span>`;
        }
        if (titleEl) titleEl.textContent = sr.exactPhrase || "Auf das Jahr genau getroffen!";
        if (subEl) subEl.textContent = `Dein Tipp ${myOutcome.guessYear} trifft ${sr.actualYear} exakt – Karte & +1 Extra!`;
        if (exactSlot) {
          if (revSig !== lastSpecialExactSvgKey || !exactSlot.firstChild) {
            lastSpecialExactSvgKey = revSig;
            exactSlot.innerHTML = (icons && typeof icons.renderExactYearRewardSvg === "function")
              ? icons.renderExactYearRewardSvg({ size: 80, id: `svg-exact-year-reward`, roundKey: revSig })
              : ((icons && icons.SVG_EXACT_YEAR_REWARD) ? icons.SVG_EXACT_YEAR_REWARD : "");
          }
          exactSlot.classList.remove("hidden");
        }
      } else if (myKept) {
        specialHeader.classList.add("is-hit");
        const sign = myDiff > 0 ? "+" : "−";
        if (badgeEl) {
          badgeEl.className = "reveal-badge ok";
          badgeEl.textContent = `KARTE BEHALTEN (${sign}${myAbsDiff} J.)`;
        }
        if (titleEl) titleEl.textContent = "Stark geschätzt – Karte gehört dir!";
        if (subEl) subEl.textContent = `Dein Tipp ${myOutcome.guessYear} liegt in der ±2-Jahre-Zone (${sr.actualYear}).`;
        if (exactSlot) {
          exactSlot.innerHTML = "";
          exactSlot.classList.add("hidden");
        }
      } else {
        specialHeader.classList.add("is-miss");
        if (badgeEl) {
          badgeEl.className = "reveal-badge fail";
          badgeEl.textContent = myTimedOut ? "ZEIT ABGELAUFEN!" : `DANEBEN (${myDiff > 0 ? "+" : "−"}${myAbsDiff} J.)`;
        }
        if (titleEl) titleEl.textContent = myTimedOut ? "Nicht rechtzeitig eingeloggt" : "Knapp außerhalb der ±2-Jahre-Zone";
        if (subEl) {
          subEl.textContent = myTimedOut
            ? `Das gesuchte Jahr war ${sr.actualYear}.`
            : `Dein Tipp: ${myOutcome.guessYear} · Lösung: ${sr.actualYear}.`;
        }
        if (exactSlot) {
          exactSlot.innerHTML = "";
          exactSlot.classList.add("hidden");
        }
      }
    }

    // Play Reveal SFX once per special reveal
    const sfxType = myExact
      ? "EXACT_YEAR_BULLSEYE"
      : (myKept ? "STANDARD_HIT" : (myTimedOut ? "TIMEOUT" : (myAbsDiff != null && myAbsDiff <= 4 ? "NEAR_MISS" : (myAbsDiff != null && myAbsDiff >= 15 ? "WAY_OFF" : "STANDARD_MISS"))));
    const sfxKey = `${revSig}|${sfxType}`;
    if (sfxKey !== lastSfxRevealKey) {
      lastSfxRevealKey = sfxKey;
      if (window.TuneLineRevealSfx && typeof window.TuneLineRevealSfx.play === "function") {
        window.TuneLineRevealSfx.play(sfxType);
      }
    }

    renderSpecialRevealScale(sr, me);

    // 3D Flip Card & Sparks (Epic Gold burst for ±0 exact hit, Normal green burst for ±1..±2)
    const songIsHl = song && String(song.contentType || "").toUpperCase() === "HEADLINES";
    syncRevealCardBack(!!songIsHl, false);
    const frontFace = $("revealEraCard");
    frontFace.classList.toggle("is-headline-era-card", !!songIsHl);
    frontFace.style.background = `linear-gradient(150deg, ${song.eraHex}, ${shadeHex(song.eraHex, -24)})`;
    $("revealEraTag").textContent = song.eraLabel;
    $("revealCornerIcon").innerHTML = svgIcon(myKept ? "icon-check" : "icon-cross", 11);
    const revealText = cleanWikiMarkup(songIsHl ? (song.headline || song.title) : song.title);
    const revealArtistText = songIsHl ? "" : cleanWikiMarkup(song.artist);
    $("revealYear").textContent = String(song.year);
    $("revealTitle").textContent = revealText;
    applyCardHeadlineSizeClasses($("revealTitle"), revealText, !!songIsHl);
    $("revealArtist").textContent = revealArtistText;
    $("revealArtist").classList.toggle("hidden", !!songIsHl);
    updateRevealWikiAndMeta(song, !!songIsHl);

    $("discardedYear").textContent = String(song.year);
    $("discardedTitle").textContent = revealText;
    applyCardHeadlineSizeClasses($("discardedTitle"), revealText, !!songIsHl);
    $("discardedArtist").textContent = songIsHl ? (fullMonthLabel(song.month, song.monthLabel) || "") : revealArtistText;
    $("discardedArtist").classList.toggle("is-month-only", !!songIsHl);

    triggerRevealFlipAnimation(song, myKept, myTimedOut, revSig, true, myExact);

    // Sorted Player List inside #battleOutcomesBox
    const outcomesBox = $("battleOutcomesBox");
    if (outcomesBox) outcomesBox.classList.remove("hidden");
    const outcomesIcon = $("battleOutcomesIcon");
    if (outcomesIcon) {
      outcomesIcon.innerHTML = (icons && icons.SVG_SPECIAL_SLIDER_20) ? icons.SVG_SPECIAL_SLIDER_20 : svgIcon("icon-battle", 16);
    }
    const outcomesTitle = $("battleOutcomesTitle");
    if (outcomesTitle) outcomesTitle.textContent = "Jahr-raten-Ergebnis (±2 J.)";
    $("battleCorrectSummary").textContent = `${sr.keptCount}/${outcomes.length} behalten`;

    const listEl = $("battleOutcomesList");
    listEl.innerHTML = "";
    outcomes.forEach((o, idx) => {
      const row = document.createElement("div");
      row.className = "battle-outcome-row " +
        (o.isExact ? "ok is-exact" : (o.keptCard ? "ok" : "fail")) +
        (o.playerId === me.id ? " is-me" : "");

      const miniExactSvg = o.isExact && icons && typeof icons.renderExactYearRewardSvg === "function"
        ? `<span class="special-row-exact-icon" aria-hidden="true">${icons.renderExactYearRewardSvg({ size: 28, id: `svg-exact-mini-${idx}`, roundKey: `${revSig}_${idx}` })}</span>`
        : "";

      let guessPillHtml = "";
      let resultPillHtml = "";
      if (o.timedOut || o.guessYear == null) {
        guessPillHtml = `<span class="battle-interval-pill">Zeit um</span>`;
        resultPillHtml = `<span class="special-row-miss-badge">${svgIcon("icon-cross", 11)}</span>`;
      } else if (o.isExact) {
        guessPillHtml = `<span class="special-guess-pill is-exact">${o.guessYear} · ±0</span>`;
        resultPillHtml = `
          ${miniExactSvg}
          <span class="battle-speed-pill is-exact-pill">Volltreffer +1 ${svgIcon("icon-star", 12)}</span>
          <span class="special-row-kept-badge">${svgIcon("icon-check", 11)} Karte</span>
        `;
      } else if (o.keptCard) {
        const sign = o.diff > 0 ? "+" : "−";
        guessPillHtml = `<span class="special-guess-pill is-hit">${o.guessYear} · ${sign}${o.absDiff} J.</span>`;
        resultPillHtml = `<span class="special-row-kept-badge">${svgIcon("icon-check", 11)} Karte</span>`;
      } else {
        const sign = o.diff > 0 ? "+" : "−";
        guessPillHtml = `<span class="special-guess-pill is-miss">${o.guessYear} · ${sign}${o.absDiff} J.</span>`;
        resultPillHtml = `<span class="special-row-miss-badge">${svgIcon("icon-cross", 11)}</span>`;
      }

      row.innerHTML = `
        <div class="battle-outcome-left">
          <span class="battle-outcome-mark">${svgIcon(o.keptCard ? "icon-check" : "icon-cross", 13)}</span>
          <span class="battle-outcome-name">${escapeHtml(o.playerName)}${o.playerId === me.id ? " (Du)" : ""}</span>
        </div>
        <div class="battle-outcome-right">
          ${guessPillHtml}
          ${resultPillHtml}
        </div>
      `;
      listEl.appendChild(row);
    });

    const canAdvance = !!state.settings.allowActivePlayerBonusCheck || isCurrentUserHost();
    renderRevealNextUpAndMode(state, me, canAdvance);
  }

  function renderRevealOverlay(state, me) {
    const overlay = $("revealOverlay");
    if (state.phase === "BATTLE_SPECIAL_REVEAL" && state.specialReveal) {
      renderSpecialRevealOverlay(state, me);
      return;
    }

    // Restore standard reveal header & hide special-round reveal sections
    const stdHeader = $("revealReactionHeader");
    if (stdHeader) stdHeader.classList.remove("hidden");
    const specialHeader = $("specialRevealHeader");
    if (specialHeader) specialHeader.classList.add("hidden");
    const specialScale = $("specialRevealScale");
    if (specialScale) specialScale.classList.add("hidden");
    const outcomesIcon = $("battleOutcomesIcon");
    if (outcomesIcon) outcomesIcon.innerHTML = svgIcon("icon-battle", 16);
    const outcomesTitle = $("battleOutcomesTitle");
    if (outcomesTitle) outcomesTitle.textContent = "Runden-Ergebnis & Speed-Bonus";

    // IMPORTANT: Detect Battle Reveal by payload (NOT state.gameMode), so toggling Classic <-> Battle
    // on the Reveal screen never hides the current round's outcome!
    const isBattleReveal = !!state.battleReveal;

    if (isBattleReveal) {
      const br = state.battleReveal;
      const song = br.song;
      const outcomes = br.outcomes || [];
      const myOutcome = outcomes.find((o) => o.playerId === me.id) || null;
      const myCorrect = myOutcome ? !!myOutcome.correctPlacement : outcomes.some((o) => o.correctPlacement);
      const myTimedOut = myOutcome ? !!myOutcome.timedOut : false;
      const correctCount = outcomes.filter((o) => o.correctPlacement).length;

      overlay.classList.remove("hidden");

      const badge = $("revealResultBadge");
      let fallbackTitle = "";
      let outcomeSub = "";
      if (myCorrect) {
        badge.className = "reveal-badge ok";
        if (myOutcome && myOutcome.bonusPointsEarned > 0) {
          const hasAutoOnly = (myOutcome.speedBonusPoints || 0) === 0;
          badge.innerHTML = `<span>RICHTIG! +${myOutcome.bonusPointsEarned}</span>${svgIcon("icon-star", 13)}<span>${hasAutoOnly ? "EXTRA" : "BONUS"}</span>`;
        } else {
          badge.textContent = "RICHTIG EINGEREIHT!";
        }
        fallbackTitle = "Du behältst die Karte!";
        outcomeSub = "Du behältst die Karte";
      } else if (myTimedOut) {
        badge.className = "reveal-badge fail";
        badge.textContent = "ZEIT ABGELAUFEN!";
        fallbackTitle = "Nicht rechtzeitig eingeloggt";
        outcomeSub = "Nicht rechtzeitig eingeloggt";
      } else {
        badge.className = "reveal-badge fail";
        badge.textContent = "KNAPP DANEBEN!";
        fallbackTitle = "Karte leider verfehlt";
        outcomeSub = "Karte leider verfehlt";
      }

      const battleRevSig = `BATTLE_${state.roundNumber}_${song.id}`;
      renderReactionHeader(br.reaction || null, battleRevSig, fallbackTitle, outcomeSub);
      renderPlacementStrip(myOutcome ? myOutcome.placementContext : null, {});

      const songIsHl = song && String(song.contentType || "").toUpperCase() === "HEADLINES";
      syncRevealCardBack(!!songIsHl, false);
      const frontFace = $("revealEraCard");
      frontFace.classList.toggle("is-headline-era-card", !!songIsHl);
      frontFace.style.background = `linear-gradient(150deg, ${song.eraHex}, ${shadeHex(song.eraHex, -24)})`;
      $("revealEraTag").textContent = song.eraLabel;
      $("revealCornerIcon").innerHTML = svgIcon(myCorrect ? "icon-check" : "icon-cross", 11);
      const revealText = cleanWikiMarkup(songIsHl ? (song.headline || song.title) : song.title);
      const revealArtistText = songIsHl ? "" : cleanWikiMarkup(song.artist);
      $("revealYear").textContent = String(song.year);
      $("revealTitle").textContent = revealText;
      applyCardHeadlineSizeClasses($("revealTitle"), revealText, !!songIsHl);
      $("revealArtist").textContent = revealArtistText;
      $("revealArtist").classList.toggle("hidden", !!songIsHl);
      updateRevealWikiAndMeta(song, !!songIsHl);
      const revObjBanner = $("revealObjectionBanner");
      if (revObjBanner) {
        revObjBanner.innerHTML = "";
        revObjBanner.classList.add("hidden");
      }
      renderAutoBonusBar(myOutcome, me.id);

      $("discardedYear").textContent = String(song.year);
      $("discardedTitle").textContent = revealText;
      applyCardHeadlineSizeClasses($("discardedTitle"), revealText, !!songIsHl);
      $("discardedArtist").textContent = songIsHl ? (fullMonthLabel(song.month, song.monthLabel) || "") : revealArtistText;
      $("discardedArtist").classList.toggle("is-month-only", !!songIsHl);

      const battleIsEpic = myCorrect && isEpicRevealOutcome(br.reaction || null, myOutcome, {});
      triggerRevealFlipAnimation(song, myCorrect, myTimedOut, battleRevSig, true, battleIsEpic);

      $("classicBonusBox").classList.add("hidden");
      $("battleOutcomesBox").classList.remove("hidden");
      $("battleCorrectSummary").textContent = `${correctCount}/${outcomes.length} richtig`;

      const listEl = $("battleOutcomesList");
      listEl.innerHTML = "";
      outcomes.forEach((o) => {
        const row = document.createElement("div");
        row.className = "battle-outcome-row " + (o.correctPlacement ? "ok" : "fail") + (o.playerId === me.id ? " is-me" : "");
        const miniBadges = [];
        if (o.needleBonusAwarded) {
          miniBadges.push(`<span class="battle-mini-badge is-needle" title="Nadelöhr +1">${svgIcon("icon-needle", 13)}</span>`);
        }
        if (o.sureBonusAwarded) {
          miniBadges.push(`<span class="battle-mini-badge is-sure-ok" title="Sicher! +1 Extra">${svgIcon("icon-sure-chip", 13)}</span>`);
        } else if (o.surePenaltyApplied) {
          miniBadges.push(`<span class="battle-mini-badge is-sure-lost" title="Sicher! −1 Extra">${svgIcon("icon-sure-chip", 12)}</span>`);
        }
        let bonusHtml = "";
        if (o.bonusPointsEarned > 0) {
          bonusHtml = `<span class="battle-speed-pill">+${o.bonusPointsEarned} ${svgIcon("icon-star", 12)}</span>`;
        } else if (o.surePenaltyApplied) {
          bonusHtml = `<span class="battle-speed-pill is-neg">−1 ${svgIcon("icon-star", 12)}</span>`;
        }
        const oPc = o.placementContext || null;
        let intervalHtml = "";
        if (oPc) {
          const rangeLabel = formatIntervalClient(oPc.leftNeighborYear, oPc.rightNeighborYear, oPc.chosenSlotIndex == null);
          let deltaSpan = "";
          if (!o.correctPlacement && oPc.yearDelta != null && oPc.yearDelta !== 0) {
            const sign = oPc.yearDelta > 0 ? "+" : "−";
            deltaSpan = `<span class="battle-delta-pill">${sign}${Math.abs(oPc.yearDelta)} J.</span>`;
          }
          intervalHtml = `<span class="battle-interval-wrap"><span class="battle-interval-pill">${escapeHtml(rangeLabel)}</span>${deltaSpan}</span>`;
        }
        row.innerHTML = `
          <div class="battle-outcome-left">
            <span class="battle-outcome-mark">${svgIcon(o.correctPlacement ? "icon-check" : "icon-cross", 13)}</span>
            <span class="battle-outcome-name">${escapeHtml(o.playerName)}${o.playerId === me.id ? " (Du)" : ""}</span>
          </div>
          <div class="battle-outcome-right">
            ${intervalHtml}
            ${miniBadges.join("")}
            <span class="battle-time-pill">${escapeHtml(formatSecondsDe(o.elapsedMs))}</span>
            ${bonusHtml}
          </div>
        `;
        listEl.appendChild(row);
      });

      const canAdvance = !!state.settings.allowActivePlayerBonusCheck;
      renderRevealNextUpAndMode(state, me, canAdvance);
      return;
    }

    const rev = state.reveal;
    if (!rev) return;

    const songIsHl = rev.song && String(rev.song.contentType || "").toUpperCase() === "HEADLINES";
    const yearOnlyBonus = !!(songIsHl && state.settings && state.settings.headlineBonusMode === "YEAR_ONLY");

    overlay.classList.remove("hidden");
    $("classicBonusBox").classList.toggle("hidden", yearOnlyBonus);
    $("battleOutcomesBox").classList.add("hidden");

    const wasStolen = !!(rev.stolenByPlayerId && rev.stolenByPlayerName);
    const badge = $("revealResultBadge");
    let classicFallbackTitle = "";
    let classicOutcomeSub = "";
    if (rev.correctPlacement) {
      badge.className = "reveal-badge ok";
      badge.textContent = "RICHTIG EINGEREIHT!";
      classicFallbackTitle = `${rev.playerName} behält die Karte!`;
      classicOutcomeSub = `${rev.playerName} behält die Karte`;
    } else if (wasStolen) {
      badge.className = "reveal-badge stolen";
      badge.textContent = "EINSPRUCH ERFOLGREICH!";
      classicFallbackTitle = `${rev.stolenByPlayerName} übernimmt die Karte!`;
      classicOutcomeSub = `${rev.stolenByPlayerName} übernimmt die Karte`;
    } else if (rev.timedOut) {
      badge.className = "reveal-badge fail";
      badge.textContent = "ZEIT ABGELAUFEN!";
      classicFallbackTitle = `${rev.playerName} hat nicht rechtzeitig gelegt`;
      classicOutcomeSub = `${rev.playerName} hat nicht rechtzeitig gelegt`;
    } else {
      badge.className = "reveal-badge fail";
      badge.textContent = "KNAPP DANEBEN!";
      classicFallbackTitle = `${rev.playerName} legt die Karte wieder ab`;
      classicOutcomeSub = `${rev.playerName} legt die Karte ab`;
    }

    const classicRevSig = `CLASSIC_${rev.song.id}_${rev.playerId}`;
    renderReactionHeader(rev.reaction || null, classicRevSig, classicFallbackTitle, classicOutcomeSub);
    const revObjResults = Array.isArray(rev.objectionResults) ? rev.objectionResults : [];
    renderPlacementStrip(rev.placementContext || null, {
      activePlayerName: rev.playerName,
      challengers: rev.objectionOutcome ? rev.objectionOutcome.challengers : [],
      objectionResults: revObjResults
    });

    // Keep #revealObjectionBanner hidden to avoid duplicating the consolidated Einspruch protocol table in #revealPlacementStrip
    const revObjBanner = $("revealObjectionBanner");
    if (revObjBanner) {
      revObjBanner.innerHTML = "";
      revObjBanner.classList.add("hidden");
    }

    syncRevealCardBack(!!songIsHl, false);
    const frontFace = $("revealEraCard");
    frontFace.classList.toggle("is-headline-era-card", !!songIsHl);
    frontFace.style.background = `linear-gradient(150deg, ${rev.song.eraHex}, ${shadeHex(rev.song.eraHex, -24)})`;

    $("revealEraTag").textContent = rev.song.eraLabel;
    $("revealCornerIcon").innerHTML = svgIcon((rev.correctPlacement || wasStolen) ? "icon-check" : "icon-cross", 11);
    const revealText = cleanWikiMarkup(songIsHl ? (rev.song.headline || rev.song.title) : rev.song.title);
    const revealArtistText = songIsHl ? "" : cleanWikiMarkup(rev.song.artist);
    $("revealYear").textContent = String(rev.song.year);
    $("revealTitle").textContent = revealText;
    applyCardHeadlineSizeClasses($("revealTitle"), revealText, !!songIsHl);
    $("revealArtist").textContent = revealArtistText;
    $("revealArtist").classList.toggle("hidden", !!songIsHl);
    updateRevealWikiAndMeta(rev.song, !!songIsHl);
    renderAutoBonusBar(rev, me.id);

    $("discardedYear").textContent = String(rev.song.year);
    $("discardedTitle").textContent = revealText;
    applyCardHeadlineSizeClasses($("discardedTitle"), revealText, !!songIsHl);
    $("discardedArtist").textContent = songIsHl ? (fullMonthLabel(rev.song.month, rev.song.monthLabel) || "") : revealArtistText;
    $("discardedArtist").classList.toggle("is-month-only", !!songIsHl);

    const cardPositiveForMe = !!rev.correctPlacement || rev.stolenByPlayerId === me.id;
    const classicIsEpic = cardPositiveForMe && isEpicRevealOutcome(rev.reaction || null, rev, { wasStolen });
    triggerRevealFlipAnimation(
      rev.song,
      cardPositiveForMe,
      !!rev.timedOut && !wasStolen,
      classicRevSig,
      rev.playerId === me.id || rev.stolenByPlayerId === me.id,
      classicIsEpic,
      wasStolen
    );

    const canControl = !!state.settings.allowActivePlayerBonusCheck && me.id === rev.playerId;

    const icons = pressIcons();
    const bonusIcon1 = $("bonusIcon1");
    const bonusIcon2 = $("bonusIcon2");
    const bonusLabel1 = $("bonusLabel1");
    const bonusLabel2 = $("bonusLabel2");
    const btnTitle = $("btnBonusTitle");
    const btnArtist = $("btnBonusArtist");
    const toggleRow = btnTitle ? btnTitle.parentElement : null;

    if (songIsHl) {
      if (bonusIcon1) {
        bonusIcon1.innerHTML = (icons && (icons.SVG_EXACT_YEAR || icons.SVG_BONUS_YEAR_ONLY))
          ? (icons.SVG_EXACT_YEAR || icons.SVG_BONUS_YEAR_ONLY)
          : svgIcon("icon-exact-year", 18);
        bonusIcon1.classList.remove("hidden");
      }
      if (bonusIcon2) { bonusIcon2.innerHTML = ""; bonusIcon2.classList.add("hidden"); }
      if (bonusLabel1) bonusLabel1.textContent = "Exaktes Jahr (+1)";
      if (btnArtist) btnArtist.classList.add("hidden");
      if (toggleRow) toggleRow.classList.add("is-single-pill");
    } else {
      if (bonusIcon1) { bonusIcon1.innerHTML = ""; bonusIcon1.classList.add("hidden"); }
      if (bonusIcon2) { bonusIcon2.innerHTML = ""; bonusIcon2.classList.add("hidden"); }
      if (bonusLabel1) bonusLabel1.textContent = "Titel (+1)";
      if (bonusLabel2) bonusLabel2.textContent = "Interpret (+1)";
      if (btnArtist) btnArtist.classList.remove("hidden");
      if (toggleRow) toggleRow.classList.remove("is-single-pill");
    }

    const inputTitle = $("chkBonusTitleInput");
    const inputArtist = $("chkBonusArtistInput");
    if (btnTitle) {
      btnTitle.classList.toggle("active", !!rev.titleBonusAwarded);
      btnTitle.classList.toggle("is-disabled", !canControl || yearOnlyBonus);
    }
    if (btnArtist) {
      btnArtist.classList.toggle("active", !songIsHl && !!rev.artistBonusAwarded);
      btnArtist.classList.toggle("is-disabled", !canControl || yearOnlyBonus || songIsHl);
    }
    if (inputTitle) {
      inputTitle.checked = !!rev.titleBonusAwarded;
      inputTitle.disabled = !canControl || yearOnlyBonus;
    }
    if (inputArtist) {
      inputArtist.checked = !songIsHl && !!rev.artistBonusAwarded;
      inputArtist.disabled = !canControl || yearOnlyBonus || songIsHl;
    }

    const bonusTitleEl = $("classicBonusTitle");
    if (bonusTitleEl) {
      bonusTitleEl.textContent = `Extrapunkte für ${rev.playerName}`;
    }
    $("revealBonusTotal").textContent = formatBonusPoints(rev.bonusPointsEarned);
    $("perfectComboNote").classList.toggle("hidden", songIsHl || !(rev.titleBonusAwarded && rev.artistBonusAwarded));
    $("bonusHintText").textContent = songIsHl
      ? (canControl
        ? "Bestätige hier, ob du das genaue Jahr richtig genannt hast:"
        : `Host oder ${rev.playerName} bestätigt Extrapunkte für ${rev.playerName}…`)
      : (canControl
        ? "Bestätige hier, ob du Titel und/oder Interpret richtig genannt hast:"
        : `Host oder ${rev.playerName} bestätigt Extrapunkte für ${rev.playerName}…`);

    renderRevealNextUpAndMode(state, me, canControl);
  }

  function renderGameOver(state, me) {
    syncModeSwitchers(state);
    const winners = state.players.filter((p) => (state.winnerIds || []).includes(p.id));
    if (winners.length === 1) {
      $("winnerHeadline").textContent = `${winners[0].name} gewinnt!`;
    } else if (winners.length > 1) {
      $("winnerHeadline").textContent = `Gleichstand: ${winners.map((w) => w.name).join(" & ")}!`;
    } else {
      $("winnerHeadline").textContent = "Spiel beendet!";
    }
    $("winnerSubtitle").innerHTML = state.wonByTieBreaker
      ? `${svgIcon("icon-star", 14)} <span>Entscheidung über Extrapunkte! · Ziel waren ${state.settings.targetCards} Karten</span>`
      : `Endstand · Ziel waren ${state.settings.targetCards} Karten`;

    const directBtn = $("btnPlayAgainDirect");
    if (directBtn) {
      directBtn.textContent = state.gameMode === "BATTLE"
        ? "Direkt neue Runde (Battle)"
        : "Direkt neue Runde (Klassisch)";
    }

    renderLeaderboardInto($("finalLeaderboard"), state);
    renderFinalChronologicalTimeline(me);
  }

  function renderFinalChronologicalTimeline(me) {
    const section = $("gameOverTimelineSection");
    const track = $("finalTimelineScroll");
    if (!section || !track || !me) return;

    const correctCards = (me.timeline || []).map((c) => ({ ...c, missed: false }));
    const missedCards = (me.missedCards || []).map((c) => ({ ...c, missed: true }));
    const combined = correctCards.concat(missedCards).sort((a, b) => {
      if (a.year !== b.year) return a.year - b.year;
      if (a.missed !== b.missed) return a.missed ? 1 : -1;
      return String(a.title || "").localeCompare(String(b.title || ""));
    });

    if (combined.length === 0) {
      section.classList.add("hidden");
      return;
    }

    section.classList.remove("hidden");
    $("finalTimelineStats").textContent = `${correctCards.length} richtig · ${missedCards.length} verfehlt`;

    track.innerHTML = "";
    combined.forEach((card, idx) => {
      const isCardHl = card && String(card.contentType || "").toUpperCase() === "HEADLINES";
      const el = document.createElement("article");
      el.className = "era-card" + (isCardHl ? " is-headline-era-card" : "") + (card.missed ? " missed-card" : "");
      if (!card.missed) {
        el.style.background = `linear-gradient(155deg, ${card.eraHex}, ${shadeHex(card.eraHex, -22)})`;
      }
      const statusBadge = card.missed
        ? `<span class="era-pill missed-pill">${svgIcon("icon-cross", 10)} Verfehlt</span>`
        : `<span class="era-pill">${svgIcon("icon-check", 10)} #${idx + 1}</span>`;
      el.innerHTML = renderTimelineCardInner(card, statusBadge);
      track.appendChild(el);
    });
  }

  function renderLeaderboardInto(targetEl, state) {
    targetEl.innerHTML = "";
    const order = state.leaderboardOrder || state.players.map((p) => p.id);
    order.forEach((pid, idx) => {
      const p = state.players.find((x) => x.id === pid);
      if (!p) return;
      const row = document.createElement("div");
      const isWinner = (state.winnerIds || []).includes(p.id);
      row.className = "leader-row" + (isWinner ? " is-winner" : "");
      let statusTxt = "Zeitachse aktiv";
      if (state.phase !== "GAME_OVER") {
        if (state.gameMode === "BATTLE") {
          statusTxt = p.battleSubmitted ? "Eingeloggt" : "Sortiert ein…";
        } else if (p.isActive) {
          statusTxt = "Gerade am Zug";
        }
      } else if (typeof p.missedCount === "number" && p.missedCount > 0) {
        statusTxt = `${p.missedCount} verfehlt`;
      }
      row.innerHTML = `
        <div class="leader-left">
          <span class="leader-rank">${idx + 1}.</span>
          <span class="avatar-chip" style="background:${p.avatarColor}">${p.avatarEmoji}</span>
          <div>
            <div class="leader-name">${escapeHtml(p.name)}${p.id === playerId ? " (Du)" : ""}</div>
            <div class="leader-sub">${statusTxt}</div>
          </div>
        </div>
        <div class="leader-score">
          <div class="leader-cards-pill">${p.cardCount} Karten</div>
          <div class="leader-bonus">${svgIcon("icon-star", 13)}<span>${typeof p.extraPoints === "number" ? p.extraPoints : p.bonusPoints} Extra</span></div>
        </div>
      `;
      targetEl.appendChild(row);
    });
  }

  function animationLoop() {
    // 1. Butter-smooth GPU-composited Countdown Timeline Bar (only ticks once host audio is playing!)
    if (
      timerRunning &&
      currentState &&
      (currentState.phase === "TURN_ACTIVE" || currentState.phase === "BATTLE_SPECIAL_ACTIVE") &&
      currentState.timer &&
      currentState.timer.enabled
    ) {
      ensureTimerEls();
      const elapsed = performance.now() - timerAnchorLocalMs;
      const rem = Math.max(0, timerAnchorRemainingMs - elapsed);
      const ratio = Math.max(0, Math.min(1, rem / Math.max(1, timerTotalMs)));
      const secs = Math.ceil(rem / 1000);

      if (timerLastLabel !== "active") {
        timerLastLabel = "active";
        timerLastSecs = null;
      }
      if (timerFillEl) {
        timerFillEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }
      if (timerSecEl && timerLastSecs !== secs) {
        timerLastSecs = secs;
        timerSecEl.textContent = `${secs}s`;
      }

      const phase = secs <= 5 ? "danger" : "active";
      if (phase !== timerLastPhase) {
        timerLastPhase = phase;
        const isDanger = phase === "danger";
        if (timerFillEl) {
          timerFillEl.classList.remove("waiting", "warn", "is-objection");
          timerFillEl.classList.toggle("danger", isDanger);
        }
        if (timerSecEl) {
          timerSecEl.classList.remove("waiting", "warn", "is-objection");
          timerSecEl.classList.toggle("danger", isDanger);
        }
      }
    }

    // 1b. Smooth Violet Countdown during TURN_OBJECTION (single topbar timer — zero duplicate countdown boxes)
    if (currentState && currentState.phase === "TURN_OBJECTION" && currentState.objection && objectionDeadlineLocalMs > 0) {
      ensureTimerEls();
      const rem = Math.max(0, objectionDeadlineLocalMs - performance.now());
      const ratio = Math.max(0, Math.min(1, rem / Math.max(1, objectionTotalMs)));
      const secs = Math.ceil(rem / 1000);
      if (timerFillEl) {
        timerFillEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
        timerFillEl.classList.remove("waiting", "warn", "danger");
        timerFillEl.classList.add("is-objection");
      }
      if (objectionLastSecs !== secs) {
        objectionLastSecs = secs;
        if (timerSecEl) {
          timerSecEl.textContent = `${secs}s`;
          timerSecEl.classList.remove("waiting", "warn", "danger");
          timerSecEl.classList.add("is-objection");
        }
      }
    }

    // 2. Smooth deliberate auto-scroll of card row while dragging near inner edges
    if (dragActive && autoScrollDir !== 0) {
      const scroller = $("timelineScroll");
      if (scroller) scroller.scrollLeft += autoScrollDir * 9;
    }

    requestAnimationFrame(animationLoop);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function shadeHex(hex, percent) {
    const clean = (hex || "#3A86FF").replace("#", "");
    const num = parseInt(clean, 16);
    const r = Math.max(0, Math.min(255, (num >> 16) + percent));
    const g = Math.max(0, Math.min(255, ((num >> 8) & 0x00FF) + percent));
    const b = Math.max(0, Math.min(255, (num & 0x0000FF) + percent));
    return `rgb(${r}, ${g}, ${b})`;
  }

  // Event Listeners
  $("btnFullscreen").onclick = toggleFullscreen;
  $("btnDismissRotate").onclick = () => {
    try { localStorage.setItem("tuneline_hide_rotate_hint", "1"); } catch (_) {}
    $("landscapeHint").classList.add("hidden");
  };
  const btnDismissIos = $("btnDismissIosTip");
  if (btnDismissIos) {
    btnDismissIos.onclick = () => {
      sessionStorage.setItem("tuneline_hide_ios_tip", "1");
      $("iosFullscreenTip").classList.add("hidden");
    };
  }

  const topbarRoomChip = $("topbarRoomChip");
  if (topbarRoomChip) {
    topbarRoomChip.onclick = () => {
      const staticApp = window.TuneLineStaticApp;
      if (!staticApp) return;
      if (typeof staticApp.getRole === "function" && staticApp.getRole() === "host") {
        if (typeof staticApp.openQrModal === "function") staticApp.openQrModal();
      } else if (typeof staticApp.openRoomMenu === "function") {
        staticApp.openRoomMenu("room");
      }
    };
  }

  const btnRoomMenu = $("btnRoomMenu");
  if (btnRoomMenu) {
    btnRoomMenu.onclick = () => {
      if (window.TuneLineStaticApp && typeof window.TuneLineStaticApp.openRoomMenu === "function") {
        window.TuneLineStaticApp.openRoomMenu();
      }
    };
  }

  const btnHostAudioPlay = $("btnHostAudioPlay");
  if (btnHostAudioPlay) {
    btnHostAudioPlay.onclick = () => {
      if (window.TuneLineStaticApp && typeof window.TuneLineStaticApp.toggleHostAudio === "function") {
        window.TuneLineStaticApp.toggleHostAudio();
      }
    };
  }

  const btnHostAudioReplay = $("btnHostAudioReplay");
  if (btnHostAudioReplay) {
    btnHostAudioReplay.onclick = () => {
      if (window.TuneLineStaticApp && typeof window.TuneLineStaticApp.replayHostAudio === "function") {
        window.TuneLineStaticApp.replayHostAudio();
      }
    };
  }

  const btnHostAudioSkip = $("btnHostAudioSkip");
  if (btnHostAudioSkip) {
    btnHostAudioSkip.onclick = () => {
      if (window.TuneLineStaticApp && typeof window.TuneLineStaticApp.skipHostSong === "function") {
        window.TuneLineStaticApp.skipHostSong();
      }
    };
  }

  const btnLobbyCopyLink = $("btnLobbyCopyLink");
  if (btnLobbyCopyLink) {
    btnLobbyCopyLink.onclick = () => {
      if (window.TuneLineStaticApp && typeof window.TuneLineStaticApp.copyInviteLink === "function") {
        window.TuneLineStaticApp.copyInviteLink();
      }
    };
  }

  const btnLobbyShowQr = $("btnLobbyShowQr");
  if (btnLobbyShowQr) {
    btnLobbyShowQr.onclick = () => {
      if (window.TuneLineStaticApp && typeof window.TuneLineStaticApp.openQrModal === "function") {
        window.TuneLineStaticApp.openQrModal();
      }
    };
  }

  const lobbyChipMode = $("lobbyChipMode");
  if (lobbyChipMode) {
    lobbyChipMode.onclick = () => {
      if (window.TuneLineStaticApp && typeof window.TuneLineStaticApp.openSetupEditSheet === "function") {
        window.TuneLineStaticApp.openSetupEditSheet("mode");
        return;
      }
      if (window.TuneLineStaticApp && typeof window.TuneLineStaticApp.openModeSelectionForRoom === "function") {
        window.TuneLineStaticApp.openModeSelectionForRoom();
        return;
      }
      if (window.TuneLineModeSelection && typeof window.TuneLineModeSelection.open === "function" && currentState) {
        const isHost = isCurrentUserHost();
        const canEdit = isHost && !!currentState.canSwitchMode;
        window.TuneLineModeSelection.open({
          context: "edit",
          initialMode: currentState.gameMode || "CLASSIC",
          readOnly: !canEdit,
          readOnlyHint: !isHost
            ? "Nur der Host kann den Spielmodus ändern."
            : "Im laufenden Spiel nicht änderbar.",
          onConfirm: async (chosenMode) => {
            await switchGameMode(chosenMode);
            showToast(`Spielmodus: ${chosenMode === "BATTLE" ? "Battle" : "Klassisch"}`);
          }
        });
      }
    };
  }

  const lobbyChipPlaylist = $("lobbyChipPlaylist");
  if (lobbyChipPlaylist) {
    lobbyChipPlaylist.onclick = () => {
      if (window.TuneLineStaticApp && typeof window.TuneLineStaticApp.openSetupEditSheet === "function") {
        window.TuneLineStaticApp.openSetupEditSheet("playlist");
      }
    };
  }

  const lobbyChipRules = $("lobbyChipRules");
  if (lobbyChipRules) {
    lobbyChipRules.onclick = () => {
      if (window.TuneLineStaticApp && typeof window.TuneLineStaticApp.openSetupEditSheet === "function") {
        window.TuneLineStaticApp.openSetupEditSheet("rules");
      }
    };
  }

  const btnPlayerSound = $("btnPlayerSound");
  if (btnPlayerSound) {
    btnPlayerSound.onclick = () => toggleLocalAudioFromUser();
  }

  $("audioWavePill").onclick = async () => {
    if (localAudioEnabled && !isCurrentUserHost()) {
      unlockLocalAudioFromGesture();
    }
    try {
      await apiPost("/api/audio/replay", {});
      showToast(localAudioEnabled ? "Hörprobe wird neu gestartet…" : "Hörprobe wird am Host erneut abgespielt…");
    } catch (_) {}
  };

  $("joinForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("playerNameInput").value.trim();
    if (!name) return;
    if (localAudioEnabled && !isCurrentUserHost()) {
      unlockLocalAudioFromGesture();
    }
    try {
      const res = await apiPost("/api/join", {
        name,
        avatarColor: selectedColor,
        avatarEmoji: selectedEmoji,
        playerId
      });
      playerId = res.playerId;
      playerName = res.name;
      forceEditProfile = false;
      localStorage.setItem("tuneline_player_id", playerId);
      localStorage.setItem("tuneline_player_name", playerName);
      localStorage.setItem("tuneline_avatar_color", selectedColor);
      localStorage.setItem("tuneline_avatar_emoji", selectedEmoji);
      connectEvents();
      if (res.state) applyState(res.state);
      showToast(`Willkommen, ${playerName}!`);
    } catch (err) {
      showToast(err.message);
    }
  });

  const btnJoinCancelEdit = $("btnJoinCancelEdit");
  if (btnJoinCancelEdit) {
    btnJoinCancelEdit.onclick = () => {
      forceEditProfile = false;
      if (currentState) applyState(currentState);
    };
  }

  $("btnLobbyStart").onclick = async () => {
    try { await apiPost("/api/start", {}); } catch (err) { showToast(err.message); }
  };

  $("btnLockPlacement").onclick = async () => {
    await commitPlacementSlot(selectedSlot);
  };

  const btnConfirmCancelEl = $("btnConfirmCancel");
  if (btnConfirmCancelEl) {
    btnConfirmCancelEl.onclick = () => {
      clearPlacementSelection();
    };
  }

  const btnSureChipEl = $("btnSureChip");
  if (btnSureChipEl) {
    btnSureChipEl.onclick = async () => {
      if (!currentState || !playerId || btnSureChipEl.disabled) return;
      const isBattleNow = currentState.gameMode === "BATTLE";
      const meNow = (currentState.players || []).find((p) => p.id === playerId);
      if (!meNow) return;
      const currentlyActive = isBattleNow
        ? !!(currentState.battle && currentState.battle.mySureActive)
        : !!(meNow.isSureActive || meNow.sureActive);
      try {
        await apiPost("/api/sure", { playerId, active: !currentlyActive });
      } catch (err) {
        showToast(err.message);
      }
    };
  }

  const btnBetHitEl = $("btnBetHit");
  if (btnBetHitEl) {
    btnBetHitEl.onclick = async () => {
      if (!currentState || !playerId) return;
      try {
        spectatorBetEditing = false;
        await apiPost("/api/bet", { playerId, pick: "HIT" });
      } catch (err) {
        showToast(err.message);
      }
    };
  }

  const btnBetMissEl = $("btnBetMiss");
  if (btnBetMissEl) {
    btnBetMissEl.onclick = async () => {
      if (!currentState || !playerId) return;
      try {
        spectatorBetEditing = false;
        await apiPost("/api/bet", { playerId, pick: "MISS" });
      } catch (err) {
        showToast(err.message);
      }
    };
  }

  const spectatorBetPickedEl = $("spectatorBetPicked");
  if (spectatorBetPickedEl) {
    spectatorBetPickedEl.onclick = () => {
      spectatorBetEditing = true;
      if (currentState) applyState(currentState);
    };
  }

  const btnObjectionStartEl = $("btnObjectionStart");
  if (btnObjectionStartEl) {
    btnObjectionStartEl.onclick = async () => {
      if (!currentState || !playerId) return;
      try {
        await apiPost("/api/objection/claim", { playerId });
      } catch (err) {
        showToast(err.message);
      }
    };
  }

  const btnObjectionPassEl = $("btnObjectionPass");
  if (btnObjectionPassEl) {
    btnObjectionPassEl.onclick = async () => {
      if (!currentState || !playerId) return;
      objectionSubmitInFlight = false;
      try {
        await apiPost("/api/objection/pass", { playerId });
      } catch (err) {
        showToast(err.message);
      }
    };
  }

  // Special Round ("Jahr raten ±2 Jahre") Controls & Tap-to-Continue Intro
  const specialIntroOverlayEl = $("specialIntroOverlay");
  if (specialIntroOverlayEl) {
    specialIntroOverlayEl.onclick = async () => {
      if (!currentState || currentState.phase !== "BATTLE_SPECIAL_INTRO") return;
      if (localAudioEnabled && !isCurrentUserHost()) {
        unlockLocalAudioFromGesture();
      }
      try {
        await apiPost("/api/special/continue", { playerId });
      } catch (_) {}
    };
  }

  const specialYearRangeEl = $("specialYearRange");
  if (specialYearRangeEl) {
    const syncSliderFromInput = () => {
      if (!currentState || !currentState.specialRound || currentState.specialRound.myLocked) return;
      const sr = currentState.specialRound;
      updateSpecialSliderReadout(Number(specialYearRangeEl.value), Number(sr.minYear) || 1950, Number(sr.maxYear) || 2026, false);
    };
    specialYearRangeEl.addEventListener("input", syncSliderFromInput);
    specialYearRangeEl.addEventListener("change", syncSliderFromInput);
  }

  const btnSpecialMinusEl = $("btnSpecialYearMinus");
  if (btnSpecialMinusEl) {
    btnSpecialMinusEl.onclick = () => {
      if (!currentState || !currentState.specialRound || currentState.specialRound.myLocked) return;
      const sr = currentState.specialRound;
      updateSpecialSliderReadout(specialDraftYear - 1, Number(sr.minYear) || 1950, Number(sr.maxYear) || 2026, false);
    };
  }

  const btnSpecialPlusEl = $("btnSpecialYearPlus");
  if (btnSpecialPlusEl) {
    btnSpecialPlusEl.onclick = () => {
      if (!currentState || !currentState.specialRound || currentState.specialRound.myLocked) return;
      const sr = currentState.specialRound;
      updateSpecialSliderReadout(specialDraftYear + 1, Number(sr.minYear) || 1950, Number(sr.maxYear) || 2026, false);
    };
  }

  const btnSpecialLockEl = $("btnSpecialLock");
  if (btnSpecialLockEl) {
    btnSpecialLockEl.onclick = async () => {
      if (!currentState || currentState.phase !== "BATTLE_SPECIAL_ACTIVE" || !currentState.specialRound) return;
      if (currentState.specialRound.myLocked || specialLockInFlight) return;
      specialLockInFlight = true;
      btnSpecialLockEl.disabled = true;
      try {
        await apiPost("/api/special/guess", { playerId, year: specialDraftYear });
      } catch (err) {
        specialLockInFlight = false;
        btnSpecialLockEl.disabled = false;
        showToast(err.message);
      }
    };
  }

  const btnObjectionCancelEl = $("btnObjectionCancel");
  if (btnObjectionCancelEl) {
    btnObjectionCancelEl.onclick = async () => {
      if (!currentState || !playerId) return;
      selectedSlot = null;
      objectionSubmitInFlight = false;
      try {
        await apiPost("/api/objection/cancel", { playerId });
      } catch (err) {
        showToast(err.message);
      }
    };
  }

  const revealSummaryRowEl = $("revealSummaryRow");
  const revealContextMoreEl = $("revealContextMore");
  if (revealSummaryRowEl) {
    const toggleSummaryExpand = () => {
      const next = !revealSummaryRowEl.classList.contains("is-expanded");
      revealSummaryRowEl.classList.toggle("is-expanded", next);
      revealSummaryRowEl.setAttribute("aria-expanded", next ? "true" : "false");
      if (revealContextMoreEl && !revealContextMoreEl.classList.contains("hidden")) {
        revealContextMoreEl.setAttribute("aria-expanded", next ? "true" : "false");
        revealContextMoreEl.textContent = next ? "Weniger ⌃" : "Mehr ⌄";
      }
    };
    revealSummaryRowEl.onclick = toggleSummaryExpand;
    revealSummaryRowEl.onkeydown = (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        toggleSummaryExpand();
      }
    };
    if (revealContextMoreEl) {
      revealContextMoreEl.onclick = toggleSummaryExpand;
    }
  }

  const chkBonusTitleInput = $("chkBonusTitleInput");
  if (chkBonusTitleInput) {
    chkBonusTitleInput.onchange = async () => {
      if (!currentState || !currentState.reveal) return;
      const desired = !!chkBonusTitleInput.checked;
      try {
        await apiPost("/api/bonus", {
          playerId,
          titleGuessed: desired,
          artistGuessed: !!currentState.reveal.artistBonusAwarded
        });
      } catch (err) {
        chkBonusTitleInput.checked = !!currentState.reveal.titleBonusAwarded;
        showToast(err.message);
      }
    };
  }

  const chkBonusArtistInput = $("chkBonusArtistInput");
  if (chkBonusArtistInput) {
    chkBonusArtistInput.onchange = async () => {
      if (!currentState || !currentState.reveal) return;
      const desired = !!chkBonusArtistInput.checked;
      try {
        await apiPost("/api/bonus", {
          playerId,
          titleGuessed: !!currentState.reveal.titleBonusAwarded,
          artistGuessed: desired
        });
      } catch (err) {
        chkBonusArtistInput.checked = !!currentState.reveal.artistBonusAwarded;
        showToast(err.message);
      }
    };
  }

  $("btnNextTurn").onclick = async () => {
    if (performance.now() < revealUnlockAtMs) return;
    if (localAudioEnabled && !isCurrentUserHost()) {
      unlockLocalAudioFromGesture();
    }
    try { await apiPost("/api/next", { playerId }); } catch (err) { showToast(err.message); }
  };

  const btnPlayAgainDirect = $("btnPlayAgainDirect");
  if (btnPlayAgainDirect) {
    btnPlayAgainDirect.onclick = async () => {
      try { await apiPost("/api/play-again", {}); } catch (err) { showToast(err.message); }
    };
  }

  $("btnPlayAgain").onclick = async () => {
    try { await apiPost("/api/restart", {}); } catch (err) { showToast(err.message); }
  };

  document.querySelectorAll("[data-mode-switch]").forEach((btn) => {
    btn.onclick = () => {
      const targetMode = btn.getAttribute("data-mode-switch");
      if (targetMode) switchGameMode(targetMode);
    };
  });

  $("btnViewActive").onclick = () => {
    if (spectatorMode === "active") return;
    spectatorMode = "active";
    lastSpecHoveredSlot = null;
    if (currentState) applyState(currentState);
  };

  $("btnViewMine").onclick = () => {
    if (spectatorMode === "mine") return;
    spectatorMode = "mine";
    lastSpecHoveredSlot = null;
    if (currentState) applyState(currentState);
  };

  $("btnScoreboard").onclick = () => {
    if (currentState) renderLeaderboardInto($("liveLeaderboardList"), currentState);
    $("scoreboardModal").classList.remove("hidden");
  };
  $("btnCloseScoreboard").onclick = () => $("scoreboardModal").classList.add("hidden");
  $("scoreboardModal").onclick = (e) => { if (e.target === $("scoreboardModal")) $("scoreboardModal").classList.add("hidden"); };

  // Init
  initPickers();
  setupCardDragAndDrop();
  updateFullscreenButtonUI();
  updatePlayerSoundButtonUI();
  if (activeTransport) {
    connectEvents();
    fetchStateFallback();
  }
  requestAnimationFrame(animationLoop);
})();
