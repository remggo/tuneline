/**
 * TuneLine Reusable 4-Step Host Setup Architecture (`context: "wizard" | "edit"`)
 *
 * Reusable Step Components:
 *  - Step 1: ContentSelectionStep  (Lieder / Audio vs. Headlines / Wikipedia)
 *  - Step 2: ModeSelectionStep     (reuses TuneLineModeSelection.renderModeCardsInto)
 *  - Step 3: PlaylistSelectionStep (ready decks on top + collapsible "+ Eigene Playlist importieren" or Headline topic decks)
 *  - Step 4: RulesSelectionStep    (3 Quick Presets + 4 category SVGs + collapsed accordions + modern switches)
 *
 * Works seamlessly in:
 *  - `context = "wizard"`: 4-step guided flow from Startscreen -> Lobby (progress bar, ‹ Zurück, optional Überspringen, Weiter / Lobby öffnen)
 *  - `context = "edit"`:   Single-step sheet opened from Lobby setup chips (× close, Übernehmen or Schließen for non-hosts)
 *  - Embedded inside the `☰` Room Menu tabs (`Playlists` & `Spielregeln`) so there is zero duplicate setup UI!
 */
(function (root) {
  "use strict";

  const WIZARD_CONFIG_KEY = "tuneline_wizard_config_v1";

  const DECADES = [
    { key: 1940, label: "30er/40er" },
    { key: 1950, label: "50er" },
    { key: 1960, label: "60er" },
    { key: 1970, label: "70er" },
    { key: 1980, label: "80er" },
    { key: 1990, label: "90er" },
    { key: 2000, label: "2000er" },
    { key: 2010, label: "2010er" },
    { key: 2020, label: "2020er" }
  ];

  const RULE_PRESETS = [
    { id: "quick", label: "Schnell", sub: "7 Karten · 20 s", targetCards: 7, turnDurationSec: 20, snippetDurationSec: 20 },
    { id: "standard", label: "Standard", sub: "12 Karten · 30 s", targetCards: 12, turnDurationSec: 30, snippetDurationSec: 30 },
    { id: "party", label: "Party", sub: "15 Karten · 45 s", targetCards: 15, turnDurationSec: 45, snippetDurationSec: 30 }
  ];

  const TARGET_CARD_OPTIONS = [7, 10, 12, 15, 20];
  const TURN_TIMER_OPTIONS = [
    { value: 15, label: "15 s" },
    { value: 20, label: "20 s" },
    { value: 30, label: "30 s" },
    { value: 45, label: "45 s" },
    { value: 0, label: "Aus" }
  ];
  const SNIPPET_OPTIONS = [15, 20, 25, 30];

  const SVG_PLAYLIST_48 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
  <circle cx="32" cy="24" r="12" fill="#201547" />
  <path d="M 32 15.5 A 8.5 8.5 0 0 1 40.5 24" fill="none" stroke="#1DC2E8" stroke-width="1.6" stroke-linecap="round" opacity="0.75" />
  <circle cx="32" cy="24" r="4.8" fill="#F8245B" />
  <circle cx="32" cy="24" r="1.6" fill="#FFFFFF" />
  <rect x="4" y="10" width="24" height="28" rx="4" fill="#FFFFFF" stroke="#201547" stroke-width="2.4" />
  <rect x="8" y="14.5" width="16" height="4" rx="2" fill="#F8245B" />
  <rect x="8" y="21" width="11" height="3.2" rx="1.6" fill="#1DC2E8" />
  <rect x="8" y="26.5" width="14" height="3.2" rx="1.6" fill="#FFC814" />
</svg>`;

  const SVG_DYNAMIC_LIST_20 = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
  <g fill="none" stroke-linecap="round">
    <line class="tl-dyn-line-indigo" x1="3" y1="6.5" x2="10.5" y2="6.5" stroke="#201547" stroke-width="1.8" />
    <line x1="3" y1="10.5" x2="9" y2="10.5" stroke="#1DC2E8" stroke-width="1.8" />
    <line x1="3" y1="14.5" x2="12" y2="14.5" stroke="#6E1B8E" stroke-width="1.8" />
  </g>
  <path d="M 14.5 3 L 15.6 6.2 L 18.8 7.3 L 15.6 8.4 L 14.5 11.6 L 13.4 8.4 L 10.2 7.3 L 13.4 6.2 Z" fill="#F8245B" />
  <circle cx="16.5" cy="14.5" r="1.5" fill="#FFC814" />
</svg>`;

  const SVG_DYNAMIC_PLAYLIST_48 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
  <circle cx="32" cy="24" r="12" fill="#201547" />
  <path d="M 32 15.5 A 8.5 8.5 0 0 1 40.5 24" fill="none" stroke="#1DC2E8" stroke-width="1.6" stroke-linecap="round" opacity="0.8" />
  <circle cx="32" cy="24" r="4.8" fill="#F8245B" />
  <circle cx="32" cy="24" r="1.6" fill="#FFFFFF" />
  <rect x="4" y="10" width="24" height="28" rx="4" fill="#FFFFFF" stroke="#201547" stroke-width="2.4" />
  <rect x="8" y="14.5" width="14" height="3.8" rx="1.9" fill="#F8245B" />
  <rect x="8" y="21" width="10" height="3.2" rx="1.6" fill="#1DC2E8" />
  <rect x="8" y="26.5" width="13" height="3.2" rx="1.6" fill="#FFC814" />
  <path d="M 27 4 L 28.5 8.2 L 32.7 9.7 L 28.5 11.2 L 27 15.4 L 25.5 11.2 L 21.3 9.7 L 25.5 8.2 Z" fill="#FFC814" stroke="#201547" stroke-width="1.3" stroke-linejoin="round" />
</svg>`;

  const SVG_RULES_48 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
  <g stroke-linecap="round">
    <line x1="8" y1="13" x2="40" y2="13" stroke="#201547" stroke-width="3" opacity="0.18" />
    <line x1="8" y1="13" x2="19" y2="13" stroke="#F8245B" stroke-width="3" />
    <circle cx="19" cy="13" r="4.2" fill="#F8245B" stroke="#201547" stroke-width="2.2" />
    <line x1="8" y1="24" x2="40" y2="24" stroke="#201547" stroke-width="3" opacity="0.18" />
    <line x1="8" y1="24" x2="31" y2="24" stroke="#1DC2E8" stroke-width="3" />
    <circle cx="31" cy="24" r="4.2" fill="#1DC2E8" stroke="#201547" stroke-width="2.2" />
    <line x1="8" y1="35" x2="40" y2="35" stroke="#201547" stroke-width="3" opacity="0.18" />
    <line x1="8" y1="35" x2="23" y2="35" stroke="#FFC814" stroke-width="3" />
    <circle cx="23" cy="35" r="4.2" fill="#FFC814" stroke="#201547" stroke-width="2.2" />
  </g>
</svg>`;

  const SVG_ROOM_SPINNER = `<svg id="svg-room-spinner" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72" width="72" height="72" role="img" aria-label="Raum wird vorbereitet">
  <style>
    #svg-room-spinner .tl-orbit { transform-origin: 36px 36px; animation: tlSpin 1.8s linear infinite; }
    #svg-room-spinner .tl-grooves { transform-origin: 36px 36px; animation: tlSpin 3.6s linear infinite; }
    #svg-room-spinner .tl-pulse { transform-origin: 36px 36px; animation: tlPulse 1.8s cubic-bezier(0.2, 0.7, 0.3, 1) infinite; }
    @keyframes tlSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes tlPulse { 0% { transform: scale(0.95); opacity: 0.6; } 100% { transform: scale(1.32); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) {
      #svg-room-spinner * { animation: none !important; }
      #svg-room-spinner .tl-pulse { opacity: 0; }
    }
  </style>
  <circle class="tl-pulse" cx="36" cy="36" r="24" fill="none" stroke="#F8245B" stroke-width="2.5" />
  <g class="tl-orbit" fill="none" stroke-width="4.5" stroke-linecap="round">
    <circle cx="36" cy="36" r="29" pathLength="100" stroke="#6E1B8E" stroke-dasharray="22 78" stroke-dashoffset="0" />
    <circle cx="36" cy="36" r="29" pathLength="100" stroke="#1DC2E8" stroke-dasharray="22 78" stroke-dashoffset="-33.3" />
    <circle cx="36" cy="36" r="29" pathLength="100" stroke="#FFC814" stroke-dasharray="22 78" stroke-dashoffset="-66.6" />
  </g>
  <circle cx="36" cy="36" r="19" fill="#FFFFFF" stroke="#201547" stroke-width="3" />
  <g class="tl-grooves" fill="none" stroke="#201547" stroke-width="1.5" stroke-linecap="round">
    <path d="M 23 36 A 13 13 0 0 1 36 23" />
    <path d="M 49 36 A 13 13 0 0 1 36 49" />
  </g>
  <circle cx="36" cy="36" r="5.5" fill="#F8245B" />
  <circle cx="36" cy="36" r="2" fill="#FFFFFF" />
</svg>`;

  const SVG_CAT_CARDS = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
  <rect x="3" y="4.5" width="9" height="12" rx="2" fill="#F3E8FF" stroke="#6E1B8E" stroke-width="1.6" />
  <rect x="8" y="3" width="9" height="12" rx="2" fill="#FFFFFF" stroke="#201547" stroke-width="1.6" />
  <circle cx="12.5" cy="9" r="2" fill="#F8245B" />
</svg>`;

  const SVG_CAT_TIMER = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
  <line x1="8" y1="2.5" x2="12" y2="2.5" stroke="#201547" stroke-width="1.8" stroke-linecap="round" />
  <circle cx="10" cy="11.2" r="6.2" fill="#FFFFFF" stroke="#201547" stroke-width="1.7" />
  <path d="M 10 7.6 L 10 11.2 L 12.8 11.2" fill="none" stroke="#F8245B" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
</svg>`;

  const SVG_CAT_SNIPPET = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
  <line x1="3.5" y1="8" x2="3.5" y2="12" stroke="#1DC2E8" stroke-width="2.2" stroke-linecap="round" />
  <line x1="6.8" y1="5.5" x2="6.8" y2="14.5" stroke="#6E1B8E" stroke-width="2.2" stroke-linecap="round" />
  <line x1="10" y1="3.5" x2="10" y2="16.5" stroke="#F8245B" stroke-width="2.2" stroke-linecap="round" />
  <line x1="13.2" y1="6" x2="13.2" y2="14" stroke="#FFC814" stroke-width="2.2" stroke-linecap="round" />
  <line x1="16.5" y1="8.2" x2="16.5" y2="11.8" stroke="#1DC2E8" stroke-width="2.2" stroke-linecap="round" />
</svg>`;

  const SVG_CAT_DECADES = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
  <line x1="2.5" y1="10" x2="17.5" y2="10" stroke="#201547" stroke-width="1.8" stroke-linecap="round" />
  <circle cx="5" cy="10" r="2.2" fill="#1DC2E8" />
  <circle cx="10" cy="10" r="2.7" fill="#F8245B" />
  <circle cx="15" cy="10" r="2.2" fill="#FFC814" />
</svg>`;

  const SVG_CHEVRON_DOWN = `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
  <path d="M5.25 7.75 L10 12.5 L14.75 7.75" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
</svg>`;

  const DEFAULT_RULES = {
    contentType: "MUSIC",
    headlineBonusMode: "YEAR_AND_BONUS",
    battleSpecialRoundMode: "RANDOM",
    enableBonusMechanics: true,
    objectionEnabled: true,
    spectatorBetsEnabled: true,
    targetCards: 12,
    turnDurationSec: 30,
    snippetDurationSec: 30,
    selectedDecades: [],
    allowActivePlayerBonusCheck: true,
    autoPlayOnTurnStart: true
  };

  function pressIcons() {
    return root.TuneLinePressIcons || null;
  }

  function wdMusic() {
    return root.TuneLineWikidataMusic || null;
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

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "className") node.className = v;
      else if (k === "text") node.textContent = v;
      else if (k === "html") node.innerHTML = v;
      else if (k === "onclick") node.onclick = v;
      else if (k === "oninput") node.oninput = v;
      else if (k === "onchange") node.onchange = v;
      else if (k === "onkeydown") node.onkeydown = v;
      else if (k === "disabled") node.disabled = !!v;
      else if (k === "checked") node.checked = !!v;
      else if (k === "value") node.value = v;
      else if (k === "style") node.style.cssText = v;
      else if (v != null) node.setAttribute(k, String(v));
    }
    for (const child of children) {
      if (child == null) continue;
      if (typeof child === "string") node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  function normalizeMode(raw) {
    return String(raw || "").toUpperCase() === "BATTLE" ? "BATTLE" : "CLASSIC";
  }

  function normalizeRules(raw) {
    const r = raw && typeof raw === "object" ? raw : {};
    const targetCards = Number.isFinite(Number(r.targetCards)) ? Math.max(3, Math.min(30, Number(r.targetCards))) : DEFAULT_RULES.targetCards;
    const turnDurationSec = Number.isFinite(Number(r.turnDurationSec)) ? Math.max(0, Number(r.turnDurationSec)) : DEFAULT_RULES.turnDurationSec;
    const snippetDurationSec = Number.isFinite(Number(r.snippetDurationSec)) ? Math.max(10, Math.min(30, Number(r.snippetDurationSec))) : DEFAULT_RULES.snippetDurationSec;
    const selectedDecades = Array.isArray(r.selectedDecades)
      ? r.selectedDecades.map((n) => Number(n)).filter((n) => Number.isFinite(n))
      : [];
    return {
      contentType: normalizeContentType(r.contentType),
      headlineBonusMode: normalizeHeadlineBonusMode(r.headlineBonusMode),
      battleSpecialRoundMode: normalizeSpecialRoundMode(r.battleSpecialRoundMode),
      enableBonusMechanics: r.enableBonusMechanics !== false,
      objectionEnabled: r.objectionEnabled !== false,
      spectatorBetsEnabled: r.spectatorBetsEnabled !== false,
      targetCards,
      turnDurationSec,
      snippetDurationSec,
      selectedDecades,
      allowActivePlayerBonusCheck: r.allowActivePlayerBonusCheck !== false,
      autoPlayOnTurnStart: r.autoPlayOnTurnStart !== false
    };
  }

  function getMatchingRulePresetId(settings) {
    if (!settings) return null;
    const hit = RULE_PRESETS.find((p) =>
      Number(settings.targetCards) === p.targetCards &&
      Number(settings.turnDurationSec) === p.turnDurationSec &&
      Number(settings.snippetDurationSec || 30) === p.snippetDurationSec
    );
    return hit ? hit.id : null;
  }

  function loadSavedWizardConfig() {
    let parsed = null;
    try {
      const raw = localStorage.getItem(WIZARD_CONFIG_KEY);
      if (raw) parsed = JSON.parse(raw);
    } catch (_) {}

    if (parsed && typeof parsed === "object") {
      const rules = normalizeRules(parsed.rules);
      const contentType = normalizeContentType(parsed.contentType || rules.contentType);
      rules.contentType = contentType;
      return {
        hasCompleted: !!parsed.hasCompleted,
        mode: normalizeMode(parsed.mode),
        contentType,
        playlistId: parsed.playlistId ? String(parsed.playlistId) : null,
        headlineDeckId: parsed.headlineDeckId ? String(parsed.headlineDeckId) : "hl_world",
        rules
      };
    }

    // Fallback to legacy keys if present
    let legacyMode = "CLASSIC";
    let legacyDeckId = null;
    let legacySettings = null;
    try {
      if (root.TuneLineModeSelection && typeof root.TuneLineModeSelection.getSavedMode === "function") {
        legacyMode = root.TuneLineModeSelection.getSavedMode();
      }
      if (root.TuneLineImporter) {
        if (typeof root.TuneLineImporter.loadSavedActiveDeckId === "function") {
          legacyDeckId = root.TuneLineImporter.loadSavedActiveDeckId();
        }
        if (typeof root.TuneLineImporter.loadHostSettings === "function") {
          legacySettings = root.TuneLineImporter.loadHostSettings();
        }
      }
    } catch (_) {}

    const hasLegacy = !!(legacyDeckId || (legacySettings && typeof legacySettings.targetCards === "number"));
    const legacyRules = normalizeRules(legacySettings);
    return {
      hasCompleted: hasLegacy,
      mode: normalizeMode(legacySettings && legacySettings.gameMode ? legacySettings.gameMode : legacyMode),
      contentType: legacyRules.contentType,
      playlistId: legacyDeckId || null,
      headlineDeckId: "hl_world",
      rules: legacyRules
    };
  }

  function hasSavedWizardConfig() {
    return !!loadSavedWizardConfig().hasCompleted;
  }

  function saveWizardConfig(config) {
    const contentType = normalizeContentType(
      (config && config.contentType) || (config && config.rules && config.rules.contentType)
    );
    const rules = normalizeRules(Object.assign({}, (config && config.rules) || {}, { contentType }));
    const clean = {
      hasCompleted: true,
      mode: normalizeMode(config && config.mode),
      contentType,
      playlistId: config && config.playlistId ? String(config.playlistId) : null,
      headlineDeckId: config && config.headlineDeckId ? String(config.headlineDeckId) : "hl_world",
      rules
    };
    try {
      localStorage.setItem(WIZARD_CONFIG_KEY, JSON.stringify(clean));
    } catch (_) {}
    try {
      if (root.TuneLineModeSelection && typeof root.TuneLineModeSelection.savePreferredMode === "function") {
        root.TuneLineModeSelection.savePreferredMode(clean.mode);
      }
      if (root.TuneLineImporter) {
        if (contentType === "MUSIC" && clean.playlistId && typeof root.TuneLineImporter.saveActiveDeckId === "function") {
          root.TuneLineImporter.saveActiveDeckId(clean.playlistId);
        }
        if (typeof root.TuneLineImporter.saveHostSettings === "function") {
          root.TuneLineImporter.saveHostSettings(Object.assign({}, clean.rules, { gameMode: clean.mode }));
        }
      }
    } catch (_) {}
    return clean;
  }

  function renderContentTypeSwitch(opts = {}) {
    const current = normalizeContentType(opts.contentType);
    const readOnly = !!opts.readOnly;
    const onChange = typeof opts.onChange === "function" ? opts.onChange : () => {};
    const icons = pressIcons();
    const musicSvg = icons ? icons.SVG_SWITCH_MUSIC : "";
    const headlineSvg = icons ? icons.SVG_SWITCH_HEADLINES : "";

    const makeOption = (id, label, svgMarkup) => {
      const active = current === id;
      const btn = el("button", {
        type: "button",
        role: "radio",
        className: "tl-content-seg-btn" + (active ? " is-active" : ""),
        "aria-checked": active ? "true" : "false",
        "data-content-type": id,
        disabled: readOnly,
        onclick: () => {
          if (readOnly || current === id) return;
          onChange(id);
        }
      }, [
        el("span", { className: "tl-content-seg-icon", "aria-hidden": "true", html: svgMarkup }),
        el("span", { className: "tl-content-seg-label", text: label })
      ]);
      return btn;
    };

    return el("div", {
      className: "tl-content-switch" + (readOnly ? " is-readonly" : ""),
      role: "radiogroup",
      "aria-label": "Inhaltstyp wählen"
    }, [
      makeOption("MUSIC", "Musik", musicSvg),
      makeOption("HEADLINES", "Headlines", headlineSvg)
    ]);
  }

  function renderContentTypeCards(opts = {}) {
    let current = normalizeContentType(opts.contentType);
    const readOnly = !!opts.readOnly;
    const onChange = typeof opts.onChange === "function" ? opts.onChange : () => {};
    const icons = pressIcons();

    const items = [
      {
        id: "MUSIC",
        modifier: "content-card--music",
        title: "Lieder",
        pill: "Audio",
        bullets: [
          "Hörproben abspielen und Songs zeitlich einordnen.",
          "Optional Extra-Sterne für Titel & Interpret."
        ],
        svg: icons && icons.SVG_CONTENT_MUSIC ? icons.SVG_CONTENT_MUSIC : ""
      },
      {
        id: "HEADLINES",
        modifier: "content-card--headlines",
        title: "Headlines",
        pill: "Wikipedia",
        bullets: [
          "Historische Wikipedia-Schlagzeilen nach Jahr sortieren.",
          "Kein Ton nötig – optional mit Exaktes-Jahr-Bonus."
        ],
        svg: icons && icons.SVG_CONTENT_HEADLINES ? icons.SVG_CONTENT_HEADLINES : ""
      }
    ];

    const checkSvg = `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M 3.2 8.4 L 6.6 11.8 L 12.8 4.4" /></svg>`;

    const group = el("div", {
      className: "tl-content-cards-grid" + (readOnly ? " is-readonly" : ""),
      role: "radiogroup",
      "aria-label": "Inhaltstyp wählen"
    });

    const cardEls = [];

    function syncSelected(nextId, focusTarget) {
      current = normalizeContentType(nextId);
      cardEls.forEach(({ id, node }) => {
        const active = id === current;
        node.classList.toggle("is-selected", active);
        node.setAttribute("aria-checked", active ? "true" : "false");
        node.tabIndex = readOnly ? -1 : (active ? 0 : -1);
        if (focusTarget && active) {
          try { node.focus(); } catch (_) {}
        }
      });
    }

    items.forEach((item, idx) => {
      const active = current === item.id;
      const card = el("div", {
        role: "radio",
        tabIndex: readOnly ? -1 : (active ? 0 : -1),
        className: `content-card ${item.modifier}${active ? " is-selected" : ""}${readOnly ? " is-readonly" : ""}`,
        "aria-checked": active ? "true" : "false",
        "data-content-type": item.id
      }, [
        el("div", { className: "content-card-stage", "aria-hidden": "true", html: item.svg }),
        el("div", { className: "content-card-meta" }, [
          el("div", { className: "content-card-head" }, [
            el("div", { className: "content-card-title-row" }, [
              el("h2", { className: "content-card-title", text: item.title }),
              el("span", { className: "content-card-pill", text: item.pill })
            ]),
            el("span", { className: "content-check-circle", "aria-hidden": "true", html: checkSvg })
          ]),
          el("ul", { className: "content-card-bullets" }, item.bullets.map((line) => el("li", { text: line })))
        ])
      ]);

      const activate = (focusCard = false) => {
        if (readOnly) return;
        const changed = current !== item.id;
        syncSelected(item.id, focusCard);
        if (changed) onChange(item.id);
      };

      card.addEventListener("click", () => activate(false));
      card.addEventListener("keydown", (e) => {
        if (readOnly) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate(true);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          const next = items[(idx + 1) % items.length];
          const changed = current !== next.id;
          syncSelected(next.id, true);
          if (changed) onChange(next.id);
        }
      });

      cardEls.push({ id: item.id, node: card });
      group.appendChild(card);
    });

    return group;
  }

  function makeSwitchRow(label, checked, onChange, subText = "", disabled = false) {
    const input = el("input", {
      type: "checkbox",
      className: "tl-switch-input",
      checked,
      disabled,
      onchange: (e) => { if (!disabled && onChange) onChange(e.target.checked); }
    });
    const track = el("span", { className: "tl-switch-track", "aria-hidden": "true" }, [
      el("span", { className: "tl-switch-thumb" })
    ]);
    const copy = subText
      ? el("div", { className: "tl-switch-copy" }, [
          el("span", { className: "tl-switch-label", text: label }),
          el("span", { className: "tl-switch-sub", text: subText })
        ])
      : el("span", { className: "tl-switch-label", text: label });
    return el("label", { className: "tl-switch-row" + (disabled ? " is-disabled" : "") }, [
      copy,
      el("span", { className: "tl-switch-control" }, [input, track])
    ]);
  }

  function makeCategoryTitle(svgMarkup, text) {
    const iconSpan = el("span", { className: "tl-cat-icon", "aria-hidden": "true" });
    iconSpan.innerHTML = svgMarkup;
    return el("h3", { className: "tl-section-title tl-cat-heading" }, [
      iconSpan,
      el("span", { text })
    ]);
  }

  function formatDecadeSummary(selectedDecades) {
    if (!Array.isArray(selectedDecades) || selectedDecades.length === 0) return "Alle";
    const sorted = selectedDecades.slice().sort((a, b) => a - b).map((k) => {
      const m = DECADES.find((d) => d.key === k);
      return m ? m.label : `${k}er`;
    });
    if (sorted.length <= 2) return sorted.join(", ");
    return `${sorted.slice(0, 2).join(", ")} +${sorted.length - 2}`;
  }

  function countFilteredSongsForDeck(deck, selectedDecades) {
    if (!deck || !Array.isArray(deck.songs)) return 0;
    if (!Array.isArray(selectedDecades) || selectedDecades.length === 0) return deck.songs.length;
    const set = new Set(selectedDecades.map(Number));
    return deck.songs.filter((s) => {
      const y = Number(s.year);
      if (!Number.isFinite(y)) return false;
      const key = y < 1950 ? 1940 : Math.floor(y / 10) * 10;
      return set.has(key);
    }).length;
  }

  /**
   * Reusable Step 2: PlaylistSelectionStep
   * Used in Host Wizard Step 2, Lobby Playlist Edit Sheet, and Room Menu -> Playlists tab.
   */
  function renderPlaylistStep(container, opts = {}) {
    if (!container) return;
    container.innerHTML = "";

    const readOnly = !!opts.readOnly;
    const snap = opts.snap || null;
    const builtInDecks = Array.isArray(opts.builtInDecks) ? opts.builtInDecks : [];
    const customDecks = Array.isArray(opts.customDecks) ? opts.customDecks : [];
    const allDecks = builtInDecks.concat(customDecks);
    const selectedDeckId = opts.selectedDeckId || (allDecks[0] ? allDecks[0].id : null);
    const importUiState = opts.importUiState || { open: false, tab: "deezer", editingDeckId: null };
    const importProgress = opts.importProgress || { isImporting: false, processed: 0, total: 0, stage: "", error: null, success: null };
    const onSelectDeck = typeof opts.onSelectDeck === "function" ? opts.onSelectDeck : () => {};
    const onRerender = typeof opts.onRerender === "function" ? opts.onRerender : () => {};
    const onRunImport = typeof opts.onRunImport === "function" ? opts.onRunImport : null;
    const onDeleteCustomDeck = typeof opts.onDeleteCustomDeck === "function" ? opts.onDeleteCustomDeck : null;
    const onUpdateSongYear = typeof opts.onUpdateSongYear === "function" ? opts.onUpdateSongYear : null;
    const notify = typeof opts.notify === "function" ? opts.notify : () => {};
    const liveUiState = opts.liveUiState || null;
    const onSwitchSourceTab = typeof opts.onSwitchSourceTab === "function" ? opts.onSwitchSourceTab : null;
    const onLoadLiveDeck = typeof opts.onLoadLiveDeck === "function" ? opts.onLoadLiveDeck : null;
    const icons = pressIcons();
    const wd = wdMusic();

    // Read-only view for non-host players
    if (readOnly) {
      const activeName = (snap && snap.activeDeckName) || "Playlist";
      const activeCount = (snap && snap.totalSongsInDeck) || 0;
      const activeSub = (snap && snap.activeDeckSubtitle) || "";
      const isDyn = !!(snap && snap.activeDeckIsDynamic);
      const iconBox = el("span", { className: "tl-setup-mini-icon is-playlist" + (isDyn ? " is-dynamic-live" : ""), "aria-hidden": "true" });
      iconBox.innerHTML = isDyn
        ? ((icons && icons.SVG_DYNAMIC_PLAYLIST_48) || SVG_DYNAMIC_PLAYLIST_48)
        : SVG_PLAYLIST_48;
      container.appendChild(el("div", { className: "tl-section-card" }, [
        el("h3", { className: "tl-section-title", text: "Aktive Playlist" }),
        el("div", { className: "tl-deck-item selected is-readonly" }, [
          iconBox,
          el("div", { className: "tl-deck-meta" }, [
            el("div", { className: "tl-deck-name", text: activeName }),
            el("div", {
              className: "tl-deck-sub",
              text: isDyn && activeSub ? activeSub : `${activeCount} Songs${activeSub ? " · " + activeSub : ""}`
            })
          ]),
          el("span", { className: "tl-deck-active-tag", text: "✓ Aktiv" })
        ]),
        el("p", {
          className: "tl-muted-note",
          text: "Nur der Host kann Playlists wechseln oder eigene Playlists importieren."
        })
      ]));
      return;
    }

    // Sub-view: Song year editor for a custom deck
    if (importUiState.editingDeckId) {
      const deck = allDecks.find((d) => d.id === importUiState.editingDeckId);
      if (deck) {
        container.appendChild(el("div", { className: "tl-subview-head" }, [
          el("h3", { className: "tl-section-title", text: `Jahre prüfen: ${deck.name} (${deck.songs.length})` }),
          el("button", {
            type: "button",
            className: "tl-btn tl-btn-soft tl-btn-sm",
            text: "← Zurück",
            onclick: () => { importUiState.editingDeckId = null; onRerender(); }
          })
        ]));
        deck.songs.slice(0, 200).forEach((s) => {
          const inp = el("input", {
            type: "number",
            min: "1930",
            max: "2026",
            className: "tl-year-input",
            value: String(s.year),
            onchange: (e) => {
              const y = parseInt(e.target.value, 10);
              if (y >= 1930 && y <= 2026 && onUpdateSongYear) {
                onUpdateSongYear(deck.id, s.id, y);
              }
            }
          });
          container.appendChild(el("div", { className: "tl-year-row" }, [
            el("div", { style: "flex:1;min-width:0;" }, [
              el("div", { className: "tl-deck-name", text: s.title }),
              el("div", { className: "tl-deck-sub", text: s.artist })
            ]),
            inp
          ]));
        });
        return;
      }
      importUiState.editingDeckId = null;
    }

    // Top 2-Way Segmented Switch: Playlists | Live-Generator (only when wikidata-music service is available)
    const activeTab = (wd && liveUiState && liveUiState.tab === "live") ? "live" : "playlists";
    if (wd && liveUiState) {
      const musicSvg = (icons && icons.SVG_SWITCH_MUSIC) || "";
      const dynSvg = (icons && icons.SVG_DYNAMIC_LIST_20) || SVG_DYNAMIC_LIST_20;

      const makeSourceBtn = (tabId, label, svgMarkup) => {
        const isActive = activeTab === tabId;
        return el("button", {
          type: "button",
          role: "radio",
          className: "tl-content-seg-btn tl-playlist-seg-btn" + (isActive ? " is-active" : ""),
          "aria-checked": isActive ? "true" : "false",
          "data-playlist-source": tabId,
          onclick: () => {
            if (activeTab === tabId) return;
            if (onSwitchSourceTab) onSwitchSourceTab(tabId);
            else {
              liveUiState.tab = tabId;
              onRerender();
            }
          }
        }, [
          el("span", { className: "tl-content-seg-icon", "aria-hidden": "true", html: svgMarkup }),
          el("span", { className: "tl-content-seg-label", text: label })
        ]);
      };

      container.appendChild(el("div", { className: "tl-content-switch-wrap tl-playlist-source-wrap" }, [
        el("div", {
          className: "tl-content-switch tl-playlist-source-switch",
          role: "radiogroup",
          "aria-label": "Playlist-Quelle wählen"
        }, [
          makeSourceBtn("playlists", "Playlists", musicSvg),
          makeSourceBtn("live", "Live-Generator", dynSvg)
        ])
      ]));
    }

    // Live-Generator Builder View
    if (activeTab === "live" && wd && liveUiState) {
      const filters = wd.normalizeFilters(liveUiState.filters);
      liveUiState.filters = filters;
      const isChartsMode = filters.theme === "charts";
      const currentSig = wd.filtersSignature(filters);
      const hasLoadedDeck = Boolean(
        liveUiState.loadedDeck &&
        Array.isArray(liveUiState.loadedDeck.songs) &&
        liveUiState.loadedDeck.songs.length >= wd.MIN_VALID_SONGS
      );
      const matchesCurrent = hasLoadedDeck && liveUiState.loadedFilterSig === currentSig;
      const isLoading = !!liveUiState.loading;

      // 1. Thema & Genres (Multi-Select for Genres; Mega-Hits & Chart-Hits are exclusive modes)
      const selectedThemes = Array.isArray(filters.themes) && filters.themes.length > 0
        ? filters.themes
        : [filters.theme];
      const selectedThemeSet = new Set(selectedThemes);
      const maxGenres = wd.MAX_SELECTED_GENRES || 5;
      const builtInThemes = wd.THEMES.slice();
      const dynamicCats = typeof wd.getDynamicCategories === "function" ? wd.getDynamicCategories() : [];
      const showAllGenres = !!liveUiState.showAllGenres;
      const COLLAPSED_DYNAMIC_COUNT = 4;
      let visibleDynamicCats = showAllGenres ? dynamicCats : dynamicCats.slice(0, COLLAPSED_DYNAMIC_COUNT);
      // Always keep all actively selected dynamic genres visible even if collapsed
      if (!showAllGenres && dynamicCats.length > COLLAPSED_DYNAMIC_COUNT) {
        const extraSelected = dynamicCats.filter((c) => selectedThemeSet.has(c.id) && !visibleDynamicCats.some((v) => v.id === c.id));
        if (extraSelected.length > 0) {
          visibleDynamicCats = visibleDynamicCats.concat(extraSelected);
        }
      }

      const makeThemeChip = (t) => {
        const isSel = selectedThemeSet.has(t.id);
        const isChartChip = t.id === "charts";
        const isExclusive = t.id === "all" || t.id === "charts";
        return el("button", {
          type: "button",
          className: "tl-live-chip" + (isSel ? " is-active" : "") + (isChartChip ? " is-charts-chip" : "") + (t.isDynamicCategory ? " is-dynamic-cat" : ""),
          "aria-pressed": isSel ? "true" : "false",
          "data-live-theme": t.id,
          disabled: isLoading,
          text: t.label,
          onclick: () => {
            const nextLabels = Object.assign({}, filters.themeLabels || {});
            let nextThemes;
            let nextDifficulty = filters.difficulty;

            if (isExclusive) {
              if (selectedThemes.length === 1 && selectedThemes[0] === t.id) return;
              nextThemes = [t.id];
              if (t.id === "charts" && !isChartsMode && filters.difficulty === "party") {
                nextDifficulty = "standard";
              }
            } else {
              const genreSet = new Set(selectedThemes.filter((id) => id !== "all" && id !== "charts"));
              if (genreSet.has(t.id)) {
                genreSet.delete(t.id);
              } else {
                if (genreSet.size >= maxGenres) {
                  notify(`Maximal ${maxGenres} Genres gleichzeitig wählbar.`);
                  return;
                }
                genreSet.add(t.id);
                if (t.isDynamicCategory && t.label) {
                  nextLabels[t.id] = t.label;
                }
              }
              nextThemes = genreSet.size > 0 ? Array.from(genreSet) : ["all"];
            }

            liveUiState.filters = wd.normalizeFilters(Object.assign({}, filters, {
              theme: nextThemes[0],
              themes: nextThemes,
              themeLabels: nextLabels,
              difficulty: nextDifficulty
            }));
            liveUiState.error = null;
            liveUiState.errorCode = null;
            onRerender();
          }
        });
      };

      const themeChips = builtInThemes.map(makeThemeChip).concat(visibleDynamicCats.map(makeThemeChip));

      if (dynamicCats.length > COLLAPSED_DYNAMIC_COUNT) {
        const extraCount = dynamicCats.length - COLLAPSED_DYNAMIC_COUNT;
        themeChips.push(el("button", {
          type: "button",
          className: "tl-live-chip tl-live-chip-more",
          "aria-expanded": showAllGenres ? "true" : "false",
          "data-live-toggle-genres": "true",
          disabled: isLoading,
          text: showAllGenres ? "Weniger" : `+${extraCount} Genres`,
          onclick: () => {
            liveUiState.showAllGenres = !showAllGenres;
            onRerender();
          }
        }));
      }

      // 1b. Land (only shown when Chart-Hits is selected)
      const countryField = isChartsMode
        ? el("div", { className: "tl-live-field tl-live-country-field" }, [
            el("div", { className: "tl-live-label", text: "Land" }),
            el(
              "div",
              { className: "tl-live-chip-grid", role: "group", "aria-label": "Land für Chart-Hits wählen" },
              (wd.CHART_COUNTRIES || []).map((c) => {
                const isSel = filters.country === c.code;
                return el("button", {
                  type: "button",
                  className: "tl-live-chip tl-live-country-chip" + (isSel ? " is-active" : ""),
                  "aria-pressed": isSel ? "true" : "false",
                  "data-live-country": c.code,
                  disabled: isLoading,
                  text: c.label,
                  onclick: () => {
                    if (filters.country === c.code) return;
                    liveUiState.filters = wd.normalizeFilters(Object.assign({}, filters, { country: c.code }));
                    liveUiState.error = null;
                    liveUiState.errorCode = null;
                    onRerender();
                  }
                });
              })
            )
          ])
        : null;

      // 2. Jahrzehnte (Multi-Select Chips with Alle snap-back)
      const allDecadesActive = filters.decades.length === 0;
      const decadeChips = [
        el("button", {
          type: "button",
          className: "tl-live-chip" + (allDecadesActive ? " is-active" : ""),
          "aria-pressed": allDecadesActive ? "true" : "false",
          "data-live-decade": "all",
          disabled: isLoading,
          text: "Alle",
          onclick: () => {
            if (filters.decades.length === 0) return;
            liveUiState.filters = wd.normalizeFilters(Object.assign({}, filters, { decades: [] }));
            liveUiState.error = null;
            liveUiState.errorCode = null;
            onRerender();
          }
        })
      ];
      wd.DECADES.forEach((d) => {
        const isSel = filters.decades.includes(d.key);
        decadeChips.push(el("button", {
          type: "button",
          className: "tl-live-chip" + (isSel ? " is-active" : ""),
          "aria-pressed": isSel ? "true" : "false",
          "data-live-decade": String(d.key),
          disabled: isLoading,
          text: d.label,
          onclick: () => {
            const set = new Set(filters.decades);
            if (set.has(d.key)) set.delete(d.key);
            else set.add(d.key);
            const nextDecades = Array.from(set).sort((a, b) => a - b);
            liveUiState.filters = wd.normalizeFilters(Object.assign({}, filters, { decades: nextDecades }));
            liveUiState.error = null;
            liveUiState.errorCode = null;
            onRerender();
          }
        }));
      });

      // 3. Bekanntheit / Chart-Platzierung (3-Way Segmented Control + Helper Text)
      const diffOptions = typeof wd.getDifficultyOptions === "function"
        ? wd.getDifficultyOptions(filters.theme)
        : wd.DIFFICULTIES;
      const activeDiffMeta = wd.getDifficultyMeta(filters.difficulty, filters.theme);
      const diffButtons = diffOptions.map((diff) => {
        const isSel = filters.difficulty === diff.id;
        const btnChildren = isChartsMode && diff.badge
          ? [
              el("span", { className: "tl-live-diff-main", text: diff.label }),
              el("span", { className: "tl-live-diff-sub", text: diff.badge })
            ]
          : null;
        return el("button", {
          type: "button",
          role: "radio",
          className: "tl-live-diff-btn" + (isSel ? " is-active" : "") + (isChartsMode ? " is-chart-tier" : ""),
          "aria-checked": isSel ? "true" : "false",
          "data-live-difficulty": diff.id,
          disabled: isLoading,
          text: btnChildren ? undefined : diff.label,
          onclick: () => {
            if (filters.difficulty === diff.id) return;
            liveUiState.filters = wd.normalizeFilters(Object.assign({}, filters, { difficulty: diff.id }));
            liveUiState.error = null;
            liveUiState.errorCode = null;
            onRerender();
          }
        }, btnChildren || []);
      });

      const themeHeadChildren = [
        el("div", { className: "tl-live-label", text: "Thema & Genres" })
      ];
      if (!isChartsMode && selectedThemes.length > 1) {
        themeHeadChildren.push(el("span", {
          className: "tl-live-count-pill",
          text: `${selectedThemes.length} gewählt`
        }));
      } else if (liveUiState.categoriesLoading && dynamicCats.length === 0) {
        themeHeadChildren.push(el("span", {
          className: "tl-live-label-hint",
          text: "Weitere Genres werden geladen…"
        }));
      } else if (!isChartsMode) {
        themeHeadChildren.push(el("span", {
          className: "tl-live-label-sub",
          text: "Mehrfachauswahl möglich"
        }));
      }

      const builderFields = [
        el("div", { className: "tl-live-field" }, [
          el("div", { className: "tl-live-label-row" }, themeHeadChildren),
          el("div", { className: "tl-live-chip-grid", role: "group", "aria-label": "Thema und Genres wählen" }, themeChips)
        ])
      ];
      if (countryField) builderFields.push(countryField);
      builderFields.push(
        el("div", { className: "tl-live-field" }, [
          el("div", { className: "tl-live-label", text: "Jahrzehnte" }),
          el("div", { className: "tl-live-chip-grid", role: "group", "aria-label": "Jahrzehnte wählen" }, decadeChips)
        ]),
        el("div", { className: "tl-live-field" }, [
          el("div", { className: "tl-live-label", text: isChartsMode ? "Chart-Platzierung" : "Bekanntheit" }),
          el("div", {
            className: "tl-live-diff-seg",
            role: "radiogroup",
            "aria-label": isChartsMode ? "Chart-Platzierung wählen" : "Bekanntheit wählen"
          }, diffButtons),
          el("div", { className: "tl-live-diff-helper", text: activeDiffMeta.helper })
        ])
      );

      container.appendChild(el("div", { className: "tl-section-card tl-live-builder-card" }, builderFields));

      // 4. Load & Status Card
      const statusChildren = [];

      if (isLoading) {
        const themesSummary = typeof wd.formatThemesCompact === "function"
          ? wd.formatThemesCompact(filters.themes, filters.themeLabels)
          : wd.getThemeMeta(filters.theme, filters.themeLabel).label;
        const loadingSummary = isChartsMode
          ? `Charts ${wd.getCountryMeta(filters.country).label} · ${activeDiffMeta.label} · ${wd.formatDecadesCompact(filters.decades)}`
          : `${themesSummary} · ${wd.formatDecadesCompact(filters.decades)} · ${activeDiffMeta.label}`;
        const spinnerWrap = el("div", { className: "tl-live-loading-row", role: "status", "aria-live": "polite" }, [
          el("span", {
            className: "tl-live-spinner-slot",
            "aria-hidden": "true",
            html: SVG_ROOM_SPINNER.replace('width="72" height="72"', 'width="36" height="36"').replace(/svg-room-spinner/g, "svg-live-gen-spinner")
          }),
          el("div", { className: "tl-live-loading-copy" }, [
            el("strong", { text: isChartsMode ? "Lade Chart-Hits…" : "Suche passende Songs…" }),
            el("span", { text: loadingSummary })
          ])
        ]);
        statusChildren.push(spinnerWrap);
      } else if (liveUiState.error) {
        statusChildren.push(el("div", { className: "tl-live-alert-card", role: "alert" }, [
          el("div", { className: "tl-live-alert-text", text: liveUiState.error }),
          el("div", { className: "tl-live-alert-actions" }, [
            el("button", {
              type: "button",
              className: "tl-btn tl-btn-coral tl-btn-sm",
              text: "Erneut versuchen",
              onclick: () => { if (onLoadLiveDeck) onLoadLiveDeck(true); }
            }),
            el("button", {
              type: "button",
              className: "tl-btn tl-btn-outline tl-btn-sm",
              text: "Zu kuratierten Playlists",
              onclick: () => {
                if (onSwitchSourceTab) onSwitchSourceTab("playlists");
                else {
                  liveUiState.tab = "playlists";
                  onRerender();
                }
              }
            })
          ])
        ]));
      } else if (matchesCurrent) {
        const deck = liveUiState.loadedDeck;
        const sampleArtists = Array.isArray(deck.sampleArtists) && deck.sampleArtists.length > 0
          ? deck.sampleArtists
          : wd.extractSampleArtists(deck.songs, 3);
        const successInner = [
          el("div", { className: "tl-live-success-head" }, [
            el("span", { className: "tl-live-success-badge", text: "✓ Bereit" }),
            el("strong", {
              className: "tl-live-success-title",
              text: `${deck.songs.length} Songs bereit · ${deck.summaryTag || deck.name}`
            })
          ])
        ];
        if (sampleArtists.length > 0) {
          successInner.push(el("div", {
            className: "tl-live-success-artists",
            text: `z. B. ${sampleArtists.join(", ")}…`
          }));
        }
        statusChildren.push(el("div", { className: "tl-live-success-card", role: "status" }, successInner));
      } else if (hasLoadedDeck) {
        statusChildren.push(el("div", {
          className: "tl-live-dirty-hint",
          text: "Filter geändert – tippe auf „Songs laden“, um die neue Auswahl zu laden."
        }));
      }

      const loadBtnLabel = isLoading
        ? "Suche läuft…"
        : (matchesCurrent ? "Neu laden" : "Songs laden");
      const loadBtnClass = matchesCurrent
        ? "tl-btn tl-btn-outline tl-live-load-btn"
        : "tl-btn tl-btn-coral tl-live-load-btn";

      statusChildren.push(el("button", {
        id: "tlLiveGeneratorLoadBtn",
        type: "button",
        className: loadBtnClass,
        disabled: isLoading,
        text: loadBtnLabel,
        onclick: () => {
          if (onLoadLiveDeck) onLoadLiveDeck(matchesCurrent);
        }
      }));

      container.appendChild(el("div", { className: "tl-section-card tl-live-status-card" }, statusChildren));
      return;
    }

    // Loading state if decks are still being fetched
    if (allDecks.length === 0) {
      container.appendChild(el("div", { className: "tl-section-card tl-center-note" }, [
        el("p", { className: "tl-muted-note", text: "Playlists werden geladen…" })
      ]));
      return;
    }

    const buildDeckCard = (deck, isCustom) => {
      const selected = selectedDeckId === deck.id;
      const rightActions = [];
      if (selected) {
        rightActions.push(el("span", { className: "tl-deck-active-tag", text: "✓ Aktiv" }));
      }
      if (isCustom) {
        if (onUpdateSongYear) {
          rightActions.push(el("button", {
            type: "button",
            className: "tl-btn tl-btn-outline tl-btn-sm",
            text: "Jahre",
            onclick: (e) => {
              e.stopPropagation();
              importUiState.editingDeckId = deck.id;
              onRerender();
            }
          }));
        }
        if (onDeleteCustomDeck) {
          rightActions.push(el("button", {
            type: "button",
            className: "tl-btn tl-btn-danger tl-btn-sm",
            text: "✕",
            "aria-label": `${deck.name} löschen`,
            onclick: (e) => {
              e.stopPropagation();
              onDeleteCustomDeck(deck.id);
            }
          }));
        }
      }

      return el("div", {
        className: "tl-deck-item" + (selected ? " selected" : ""),
        role: "radio",
        "aria-checked": selected ? "true" : "false",
        tabindex: "0",
        onclick: () => onSelectDeck(deck),
        onkeydown: (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            onSelectDeck(deck);
          }
        }
      }, [
        el("span", { className: "tl-deck-dot", style: `background:${deck.accentHex || "#F8245B"}` }),
        el("div", { className: "tl-deck-meta" }, [
          el("div", { className: "tl-deck-name", text: deck.name }),
          el("div", { className: "tl-deck-sub", text: `${deck.songs.length} Songs${deck.subtitle ? " · " + deck.subtitle : ""}` })
        ]),
        el("div", { className: "tl-deck-actions" }, rightActions)
      ]);
    };

    if (importProgress.success && !importProgress.isImporting) {
      container.appendChild(el("div", {
        className: "tl-import-success-pill",
        text: `✓ Importiert & gewählt: ${importProgress.success}`
      }));
    }

    // 1. Saved Custom Decks first (if any)
    if (customDecks.length > 0) {
      const customWrap = el("div", { className: "tl-deck-list" });
      customDecks.forEach((d) => customWrap.appendChild(buildDeckCard(d, true)));
      container.appendChild(el("h3", { className: "tl-section-title", text: `Eigene Playlists (${customDecks.length})` }));
      container.appendChild(customWrap);
    }

    // 2. Ready-to-play Built-in Decks immediately at top without scrolling past any import form!
    const builtInWrap = el("div", { className: "tl-deck-list tl-deck-grid-responsive" });
    builtInDecks.forEach((d) => builtInWrap.appendChild(buildDeckCard(d, false)));
    container.appendChild(el("h3", { className: "tl-section-title", text: `Eingebaute Playlists (${builtInDecks.length})` }));
    container.appendChild(builtInWrap);

    // 3. Encapsulated Import Accordion / Expandable Panel at bottom so ready decks stay prominent
    if (onRunImport) {
      const isOpen = !!(importUiState.open || importProgress.isImporting);
      const importBtn = el("button", {
        type: "button",
        className: "tl-btn tl-btn-outline tl-import-trigger-btn" + (isOpen ? " is-open" : ""),
        "aria-expanded": isOpen ? "true" : "false",
        text: isOpen ? "− Import-Panel schließen" : "+ Eigene Playlist importieren",
        disabled: importProgress.isImporting,
        onclick: () => {
          importUiState.open = !importUiState.open;
          onRerender();
        }
      });
      container.appendChild(importBtn);

      if (isOpen) {
        const importCard = el("div", { className: "tl-section-card tl-import-panel" }, [
          el("div", { className: "tl-chip-row" }, [
            el("button", {
              type: "button",
              className: "tl-chip" + (importUiState.tab === "deezer" ? " active" : ""),
              disabled: importProgress.isImporting,
              text: "Deezer-Link",
              onclick: () => { importUiState.tab = "deezer"; onRerender(); }
            }),
            el("button", {
              type: "button",
              className: "tl-chip" + (importUiState.tab === "youtube" ? " active" : ""),
              disabled: importProgress.isImporting,
              text: "YouTube Music",
              onclick: () => { importUiState.tab = "youtube"; onRerender(); }
            }),
            el("button", {
              type: "button",
              className: "tl-chip" + (importUiState.tab === "csv" ? " active" : ""),
              disabled: importProgress.isImporting,
              text: "CSV / Text",
              onclick: () => { importUiState.tab = "csv"; onRerender(); }
            })
          ])
        ]);

        if (importUiState.tab === "deezer") {
          const urlInput = el("input", {
            type: "url",
            className: "tl-field",
            placeholder: "https://www.deezer.com/de/playlist/...",
            disabled: importProgress.isImporting
          });
          const goBtn = el("button", {
            type: "button",
            className: "tl-btn tl-btn-indigo",
            disabled: importProgress.isImporting,
            text: importProgress.isImporting ? "Importiere…" : "Deezer-Playlist importieren",
            onclick: async () => {
              const val = urlInput.value.trim();
              if (!val) { notify("Bitte Deezer-Link einfügen"); return; }
              await onRunImport("deezer", { url: val });
            }
          });
          importCard.appendChild(urlInput);
          importCard.appendChild(goBtn);
        } else if (importUiState.tab === "youtube") {
          const urlInput = el("input", {
            type: "url",
            className: "tl-field",
            placeholder: "https://music.youtube.com/playlist?list=...",
            disabled: importProgress.isImporting
          });
          const hint = el("div", {
            className: "tl-muted-note",
            text: "Öffentliche oder nicht gelistete YouTube-Music-Playlists (bis 500 Songs)."
          });
          const goBtn = el("button", {
            type: "button",
            className: "tl-btn tl-btn-coral",
            disabled: importProgress.isImporting,
            text: importProgress.isImporting ? "Importiere…" : "YouTube-Music-Playlist importieren",
            onclick: async () => {
              const val = urlInput.value.trim();
              if (!val) { notify("Bitte YouTube-Music-Link einfügen"); return; }
              await onRunImport("youtube", { url: val });
            }
          });
          importCard.appendChild(urlInput);
          importCard.appendChild(hint);
          importCard.appendChild(goBtn);
        } else {
          const nameInput = el("input", {
            type: "text",
            className: "tl-field",
            placeholder: "Name der Playlist (optional)",
            disabled: importProgress.isImporting
          });
          const textArea = el("textarea", {
            className: "tl-field tl-textarea",
            placeholder: "Exportify-CSV oder Zeilen im Format:\nQueen - Bohemian Rhapsody\nPrince - Purple Rain (1984)",
            disabled: importProgress.isImporting
          });
          const countLabel = el("div", { className: "tl-csv-count", text: "" });
          const updateCount = () => {
            const txt = textArea.value;
            if (!txt.trim()) { countLabel.textContent = ""; return; }
            const n = root.TuneLineImporter.parseCsvOrText(txt).tracks.length;
            countLabel.textContent = n > 0 ? `✓ ${n} Songs erkannt (max. 500)` : "Keine gültigen Zeilen erkannt";
            countLabel.style.color = n > 0 ? "#047857" : "#991B1B";
          };
          textArea.oninput = updateCount;

          const fileInput = el("input", {
            type: "file",
            accept: ".csv,.txt,text/csv,text/plain",
            style: "display:none",
            onchange: (e) => {
              const file = e.target.files && e.target.files[0];
              if (!file) return;
              if (file.size > 2 * 1024 * 1024) {
                notify("Datei zu groß (max. 2 MB)");
                return;
              }
              const reader = new FileReader();
              reader.onload = () => {
                textArea.value = String(reader.result || "");
                if (!nameInput.value.trim()) {
                  nameInput.value = file.name.replace(/\.(csv|txt)$/i, "").replace(/_/g, " ");
                }
                updateCount();
              };
              reader.readAsText(file, "UTF-8");
            }
          });

          const pickBtn = el("button", {
            type: "button",
            className: "tl-btn tl-btn-outline tl-btn-sm",
            disabled: importProgress.isImporting,
            text: "CSV- oder TXT-Datei wählen",
            onclick: () => fileInput.click()
          });
          const goBtn = el("button", {
            type: "button",
            className: "tl-btn tl-btn-indigo",
            disabled: importProgress.isImporting,
            text: importProgress.isImporting ? "Importiere…" : "CSV / Text importieren",
            onclick: async () => {
              if (!textArea.value.trim()) { notify("Bitte CSV oder Titelliste einfügen"); return; }
              await onRunImport("csv", { rawText: textArea.value, title: nameInput.value.trim() });
            }
          });

          importCard.appendChild(fileInput);
          importCard.appendChild(pickBtn);
          importCard.appendChild(nameInput);
          importCard.appendChild(textArea);
          importCard.appendChild(countLabel);
          importCard.appendChild(goBtn);
        }

        if (importProgress.isImporting) {
          const pct = importProgress.total > 0 ? Math.round((importProgress.processed / importProgress.total) * 100) : 20;
          importCard.appendChild(el("div", { className: "tl-progress-track" }, [
            el("div", { className: "tl-progress-fill", style: `width:${pct}%` })
          ]));
          importCard.appendChild(el("div", { className: "tl-muted-note", text: importProgress.stage }));
        }
        if (importProgress.error) {
          importCard.appendChild(el("div", { className: "tl-launcher-status error", text: importProgress.error }));
        }
        container.appendChild(importCard);
      }
    }
  }

  /**
   * Reusable Step 2 (Headlines): Wikipedia Topic Decks + Live OnThisDay Refresh
   */
  function renderHeadlineDecksStep(container, opts = {}) {
    if (!container) return;
    container.innerHTML = "";

    const icons = pressIcons();
    const readOnly = !!opts.readOnly;
    const snap = opts.snap || null;
    const headlineDecks = Array.isArray(opts.headlineDecks) ? opts.headlineDecks : [];
    const selectedDeckId = opts.selectedDeckId || (headlineDecks[0] ? headlineDecks[0].id : "hl_world");
    const liveStatus = opts.liveStatus || { loading: false, message: "", offline: false, addedCount: 0 };
    const onSelectDeck = typeof opts.onSelectDeck === "function" ? opts.onSelectDeck : () => {};
    const onRefreshLive = typeof opts.onRefreshLive === "function" ? opts.onRefreshLive : null;

    if (readOnly) {
      const activeName = (snap && snap.activeDeckName) || "Alle Schlagzeilen";
      const activeCount = (snap && snap.totalSongsInDeck) || 0;
      const activeSub = (snap && snap.activeDeckSubtitle) || "";
      const iconBox = el("span", {
        className: "tl-setup-mini-icon is-topic",
        "aria-hidden": "true",
        html: icons ? icons.getTopicSvg(snap && snap.activeDeckCategory ? snap.activeDeckCategory : (snap && snap.activeDeckId)) : ""
      });
      container.appendChild(el("div", { className: "tl-section-card" }, [
        el("h3", { className: "tl-section-title", text: "Aktives Themen-Deck" }),
        el("div", { className: "tl-deck-item selected is-readonly" }, [
          iconBox,
          el("div", { className: "tl-deck-meta" }, [
            el("div", { className: "tl-deck-name", text: activeName }),
            el("div", { className: "tl-deck-sub", text: `${activeCount} Schlagzeilen${activeSub ? " · " + activeSub : ""}` })
          ]),
          el("span", { className: "tl-deck-active-tag", text: "Aktiv" })
        ]),
        el("p", {
          className: "tl-muted-note",
          text: "Nur der Host kann Themen-Decks wechseln oder Live-Ereignisse nachladen."
        })
      ]));
      return;
    }

    if (headlineDecks.length === 0) {
      container.appendChild(el("div", { className: "tl-section-card tl-center-note" }, [
        el("p", { className: "tl-muted-note", text: "Wikipedia-Schlagzeilen werden geladen…" })
      ]));
      return;
    }

    const deckList = el("div", { className: "tl-deck-list tl-deck-grid-responsive", role: "radiogroup", "aria-label": "Themen-Deck wählen" });
    headlineDecks.forEach((deck) => {
      const selected = selectedDeckId === deck.id;
      const topicSvg = icons ? icons.getTopicSvg(deck.category || deck.id) : "";
      deckList.appendChild(el("div", {
        className: "tl-deck-item tl-topic-item" + (selected ? " selected" : ""),
        role: "radio",
        "aria-checked": selected ? "true" : "false",
        tabindex: "0",
        "data-headline-deck-id": deck.id,
        onclick: () => onSelectDeck(deck),
        onkeydown: (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            onSelectDeck(deck);
          }
        }
      }, [
        el("span", { className: "tl-topic-icon-box", "aria-hidden": "true", html: topicSvg }),
        el("div", { className: "tl-deck-meta" }, [
          el("div", { className: "tl-deck-name", text: deck.name }),
          el("div", { className: "tl-deck-sub", text: `${(deck.songs || []).length} Schlagzeilen${deck.subtitle ? " · " + deck.subtitle : ""}` })
        ]),
        el("div", { className: "tl-deck-actions" }, [
          selected ? el("span", { className: "tl-deck-active-tag", text: "Aktiv" }) : null
        ])
      ]));
    });

    container.appendChild(el("h3", { className: "tl-section-title", text: `Themen & Decks (${headlineDecks.length})` }));
    container.appendChild(deckList);

    if (onRefreshLive) {
      const refreshIconHtml = icons ? icons.renderWikiRefreshSvg(!!liveStatus.loading, "svg-wiki-refresh") : "";
      const wikiIconHtml = icons ? icons.SVG_WIKI_SOURCE : "";
      const offlineHtml = icons ? icons.SVG_OFFLINE_CLOUD : "";

      const statusRow = liveStatus.message
        ? el("div", { className: "tl-wiki-status-row" + (liveStatus.offline ? " is-offline" : " is-ok") }, [
            el("span", {
              className: "tl-wiki-status-icon",
              "aria-hidden": "true",
              html: liveStatus.offline ? offlineHtml : wikiIconHtml
            }),
            el("span", { text: liveStatus.message })
          ])
        : null;

      container.appendChild(el("div", { className: "tl-section-card tl-wiki-refresh-card" }, [
        el("div", { className: "tl-wiki-refresh-head" }, [
          el("span", { className: "tl-wiki-head-icon", "aria-hidden": "true", html: wikiIconHtml }),
          el("div", { className: "tl-wiki-head-copy" }, [
            el("strong", { text: "Wikipedia Live-Anreicherung" }),
            el("span", { text: "Gebündelte Ereignisse sind offline spielbar. Online lädst du weitere echte Tagesereignisse nach." })
          ])
        ]),
        el("button", {
          id: "btnWikiRefreshLive",
          type: "button",
          className: "tl-btn tl-btn-outline tl-wiki-refresh-btn",
          disabled: !!liveStatus.loading,
          onclick: () => { if (!liveStatus.loading) onRefreshLive(); }
        }, [
          el("span", { className: "tl-wiki-btn-icon", "aria-hidden": "true", html: refreshIconHtml }),
          el("span", { text: liveStatus.loading ? "Lade Wikipedia-Ereignisse…" : "Live-Ereignisse nachladen" })
        ]),
        statusRow
      ]));
    }
  }

  /**
   * Reusable Step 3: RulesSelectionStep
   * Used in Host Wizard Step 3, Lobby Rules Edit Sheet, and Room Menu -> Spielregeln tab.
   */
  function renderRulesStep(container, opts = {}) {
    if (!container) return;
    container.innerHTML = "";

    const rules = normalizeRules(opts.rules);
    const isHeadline = normalizeContentType(opts.contentType || rules.contentType) === "HEADLINES";
    const readOnly = !!opts.readOnly;
    const totalSongs = Number.isFinite(Number(opts.totalSongs)) ? Number(opts.totalSongs) : 0;
    const accordionState = opts.accordionState || { decades: false, advanced: false };
    const onChange = typeof opts.onChange === "function" ? opts.onChange : () => {};
    const onRerender = typeof opts.onRerender === "function" ? opts.onRerender : () => {};
    const icons = pressIcons();
    const unitLabel = isHeadline ? "Schlagzeilen" : "Songs";

    // Read-only view for non-host players
    if (readOnly) {
      const decades = formatDecadeSummary(rules.selectedDecades);
      const makeInfoRow = (label, value) => el("div", { className: "tl-readonly-row" }, [
        el("span", { className: "tl-readonly-label", text: label }),
        el("strong", { className: "tl-readonly-value", text: value })
      ]);
      const rows = [
        el("h3", { className: "tl-section-title", text: "Aktive Spielregeln" }),
        makeInfoRow("Zielkarten", `${rules.targetCards} Karten`),
        makeInfoRow("Zug-Timer", rules.turnDurationSec > 0 ? `${rules.turnDurationSec} Sekunden` : "Aus")
      ];
      if (isHeadline) {
        rows.push(makeInfoRow(
          "Bonus-Wertung",
          rules.headlineBonusMode === "YEAR_ONLY" ? "Nur Einordnen" : "Exaktes Jahr (+1)"
        ));
      } else {
        rows.push(makeInfoRow("Hörproben-Länge", `${rules.snippetDurationSec} Sekunden`));
      }
      rows.push(makeInfoRow("Nadelöhr & Sicher! (Extra)", rules.enableBonusMechanics ? "Aktiv" : "Aus"));
      rows.push(makeInfoRow("Einspruch! (Kartenklau)", rules.objectionEnabled ? "Aktiv (2 Extra)" : "Aus"));
      rows.push(makeInfoRow("Zuschauer-Wette", rules.spectatorBetsEnabled ? "Aktiv (+1 Extra)" : "Aus"));
      rows.push(makeInfoRow("Jahrzehnte-Filter", decades === "Alle" ? "Alle Jahrzehnte" : decades));
      rows.push(makeInfoRow("Extrapunkte & Moduswechsel bestätigen", rules.allowActivePlayerBonusCheck ? "Aktiv" : "Nur Host"));
      if (!isHeadline) {
        rows.push(makeInfoRow("Hörprobe automatisch starten", rules.autoPlayOnTurnStart ? "Aktiv" : "Aus"));
      }
      rows.push(el("p", {
        className: "tl-muted-note",
        text: "Nur der Host kann diese Spielregeln ändern."
      }));
      container.appendChild(el("div", { className: "tl-section-card" }, rows));
      return;
    }

    // 1. 3 Quick Presets (Schnell / Standard / Party) — auto-clears to "Eigene" on manual tweak
    const activePresetId = getMatchingRulePresetId(rules);
    container.appendChild(el("div", { className: "tl-section-card tl-presets-card" }, [
      el("div", { className: "tl-presets-head" }, [
        el("h3", { className: "tl-section-title", text: "Schnell-Presets" }),
        !activePresetId
          ? el("span", { className: "tl-preset-custom-badge", text: "Eigene" })
          : null
      ]),
      el("div", { className: "tl-preset-grid" }, RULE_PRESETS.map((preset) => {
        const isActive = activePresetId === preset.id;
        return el("button", {
          type: "button",
          className: "tl-preset-card" + (isActive ? " active" : ""),
          "aria-pressed": isActive ? "true" : "false",
          onclick: () => {
            onChange({
              targetCards: preset.targetCards,
              turnDurationSec: preset.turnDurationSec,
              snippetDurationSec: preset.snippetDurationSec
            });
          }
        }, [
          el("span", { className: "tl-preset-name", text: preset.label }),
          el("span", { className: "tl-preset-sub", text: preset.sub })
        ]);
      }))
    ]));

    // 2. Core Rules with 20x20 TuneLine Category Icons & Brand Indigo Active Chips
    const makeChoiceCard = (iconSvg, title, options, currentVal, onSelect) => {
      return el("div", { className: "tl-section-card tl-rules-group-card" }, [
        makeCategoryTitle(iconSvg, title),
        el("div", { className: "tl-chip-row" }, options.map((opt) =>
          el("button", {
            type: "button",
            className: "tl-chip" + (currentVal === opt.value ? " active" : ""),
            "aria-pressed": currentVal === opt.value ? "true" : "false",
            text: opt.label,
            onclick: () => onSelect(opt.value)
          })
        ))
      ]);
    };

    const cardOptions = TARGET_CARD_OPTIONS.slice();
    if (!cardOptions.includes(rules.targetCards)) {
      cardOptions.push(rules.targetCards);
      cardOptions.sort((a, b) => a - b);
    }

    const timerOptions = TURN_TIMER_OPTIONS.slice();
    if (!timerOptions.some((o) => o.value === rules.turnDurationSec)) {
      timerOptions.splice(timerOptions.length - 1, 0, { value: rules.turnDurationSec, label: `${rules.turnDurationSec} s` });
    }

    const thirdCard = isHeadline
      ? el("div", { className: "tl-section-card tl-rules-group-card tl-bonus-mode-card" }, [
          makeCategoryTitle(icons ? (icons.SVG_EXACT_YEAR || icons.SVG_BONUS_YEAR_ONLY) : SVG_CAT_CARDS, "Wissens-Bonus"),
          el("div", { className: "tl-bonus-mode-grid", role: "radiogroup", "aria-label": "Wissens-Bonus" }, [
            {
              value: "YEAR_ONLY",
              label: "Nur Einordnen",
              sub: "Schnell ohne manuelle Abfrage",
              iconHtml: icons ? (icons.SVG_EXACT_YEAR || icons.SVG_BONUS_YEAR_ONLY) : ""
            },
            {
              value: "YEAR_AND_BONUS",
              label: "Exaktes Jahr (+1)",
              sub: "Extra-Stern fürs genaue Jahr",
              iconHtml: icons ? (icons.SVG_EXACT_YEAR || icons.SVG_BONUS_YEAR_ONLY) : ""
            }
          ].map((opt) => {
            const isSel = rules.headlineBonusMode === opt.value;
            return el("button", {
              type: "button",
              role: "radio",
              className: "tl-bonus-mode-btn" + (isSel ? " active is-active" : ""),
              "aria-checked": isSel ? "true" : "false",
              "data-headline-bonus-mode": opt.value,
              onclick: () => onChange({ headlineBonusMode: opt.value })
            }, [
              el("span", { className: "tl-bonus-mode-icon", "aria-hidden": "true", html: opt.iconHtml }),
              el("span", { className: "tl-bonus-mode-copy" }, [
                el("strong", { text: opt.label }),
                el("span", { text: opt.sub })
              ])
            ]);
          }))
        ])
      : makeChoiceCard(
          SVG_CAT_SNIPPET,
          "Hörproben-Länge",
          SNIPPET_OPTIONS.map((v) => ({ value: v, label: `${v} s` })),
          rules.snippetDurationSec,
          (v) => onChange({ snippetDurationSec: v })
        );

    const fineTuneGrid = el("div", { className: "tl-rules-grid-responsive" }, [
      makeChoiceCard(
        SVG_CAT_CARDS,
        "Zielkarten",
        cardOptions.map((v) => ({ value: v, label: `${v}` })),
        rules.targetCards,
        (v) => onChange({ targetCards: v })
      ),
      makeChoiceCard(
        SVG_CAT_TIMER,
        "Zug-Timer",
        timerOptions,
        rules.turnDurationSec,
        (v) => onChange({ turnDurationSec: v })
      ),
      thirdCard
    ]);
    container.appendChild(fineTuneGrid);

    // 2b. Compact Bonus-Mechanics Switch (Musik & Headlines): Nadelöhr & Sicher! (unified Extra currency)
    const needleSvg = icons && icons.SVG_NEEDLE ? icons.SVG_NEEDLE : "";
    const sureSvg = icons && icons.SVG_SURE_CHIP ? icons.SVG_SURE_CHIP : "";
    const bonusSwitchRow = makeSwitchRow(
      "Nadelöhr & Sicher! (Extra)",
      rules.enableBonusMechanics,
      (val) => onChange({ enableBonusMechanics: val }),
      "+1 für enge Lücken (≤ 2 J.) & Sicher! (+1 / −1 ab 1 Extra)"
    );
    bonusSwitchRow.setAttribute("data-rule-toggle", "bonus-mechanics");
    container.appendChild(el("div", { className: "tl-section-card tl-bonus-mechanics-card" }, [
      el("div", { className: "tl-bonus-mechanics-inner" }, [
        el("span", { className: "tl-bonus-mechanics-icons", "aria-hidden": "true", html: `${needleSvg}${sureSvg}` }),
        bonusSwitchRow
      ])
    ]));

    // 2c. Sonderrunde: Jahr raten (±2 Jahre) — Battle & Classic (between full cycles)
    const specialMode = normalizeSpecialRoundMode(rules.battleSpecialRoundMode);
    const sliderIconSvg = icons && icons.SVG_SPECIAL_SLIDER_20 ? icons.SVG_SPECIAL_SLIDER_20 : SVG_CAT_DECADES;
    const featureSvg = icons && icons.SVG_BATTLE_GUESS_FEATURE ? icons.SVG_BATTLE_GUESS_FEATURE : "";
    const specialModeOptions = [
      { value: "RANDOM", label: "Zufällig (Empfohlen)" },
      { value: "EVERY_5", label: "Alle 5 Runden" },
      { value: "OFF", label: "Aus" }
    ];
    const specialRuleCard = el("div", {
      className: "tl-section-card tl-rules-group-card rule-feature-card" + (specialMode !== "OFF" ? " is-selected" : ""),
      "data-rule-control": "battle-special-round"
    }, [
      el("div", { className: "tl-special-rule-layout" }, [
        el("div", { className: "tl-special-rule-copy" }, [
          makeCategoryTitle(sliderIconSvg, "Sonderrunde: Jahr raten (±2 J.)"),
          el("p", {
            className: "tl-special-rule-sub",
            text: "Alle raten gleichzeitig per Slider: ±2 Jahre = Karte behalten, ±0 = +1 Extra. Im Klassisch-Modus nur zwischen vollen Runden."
          }),
          el("div", { className: "tl-chip-row", role: "radiogroup", "aria-label": "Sonderrunde Jahr raten" }, specialModeOptions.map((opt) =>
            el("button", {
              type: "button",
              role: "radio",
              className: "tl-chip" + (specialMode === opt.value ? " active" : ""),
              "aria-checked": specialMode === opt.value ? "true" : "false",
              "data-special-mode": opt.value,
              text: opt.label,
              onclick: () => onChange({ battleSpecialRoundMode: opt.value })
            })
          ))
        ]),
        featureSvg ? el("div", { className: "tl-special-rule-art", "aria-hidden": "true", html: featureSvg }) : null
      ])
    ]);
    container.appendChild(specialRuleCard);

    const makeChevronIcon = (isOpen) => {
      const span = el("span", {
        className: "tl-accordion-chevron" + (isOpen ? " is-open" : ""),
        "aria-hidden": "true"
      });
      span.innerHTML = SVG_CHEVRON_DOWN;
      return span;
    };

    const scrollAccordionIntoView = (selector) => {
      if (typeof requestAnimationFrame !== "function" || typeof document === "undefined") return;
      requestAnimationFrame(() => {
        const target = document.querySelector(
          `#tlHostWizardOverlay:not(.hidden) ${selector}, #tlSetupEditOverlay:not(.hidden) ${selector}, #tlHostDrawerBackdrop:not(.hidden) ${selector}`
        ) || (container.isConnected ? container.querySelector(selector) : null);
        if (target && typeof target.scrollIntoView === "function") {
          target.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      });
    };

    // 3. Collapsed-by-default Accordion: Jahrzehnte-Filter
    const selectedSet = new Set(rules.selectedDecades || []);
    const decadeSummary = formatDecadeSummary(rules.selectedDecades);
    const decadesOpen = !!accordionState.decades;
    const decadeIcon = el("span", { className: "tl-cat-icon", "aria-hidden": "true" });
    decadeIcon.innerHTML = SVG_CAT_DECADES;
    const songsPart = totalSongs > 0 ? ` (${totalSongs} ${unitLabel})` : "";

    const decadesAccChildren = [
      el("button", {
        type: "button",
        className: "tl-accordion-trigger",
        "aria-expanded": decadesOpen ? "true" : "false",
        onclick: () => {
          const willOpen = !accordionState.decades;
          accordionState.decades = willOpen;
          onRerender();
          if (willOpen) scrollAccordionIntoView('[data-accordion="decades"]');
        }
      }, [
        el("span", { className: "tl-accordion-title-wrap" }, [
          decadeIcon,
          el("span", {
            className: "tl-accordion-title",
            text: `Jahrzehnte-Filter: ${decadeSummary}${songsPart}`
          })
        ]),
        makeChevronIcon(decadesOpen)
      ])
    ];

    if (decadesOpen) {
      decadesAccChildren.push(
        el("div", { className: "tl-accordion-body" }, [
          el("div", { className: "tl-chip-row" }, [
            el("button", {
              type: "button",
              className: "tl-chip" + (selectedSet.size === 0 ? " active" : ""),
              text: "Alle",
              onclick: () => onChange({ selectedDecades: [] })
            }),
            ...DECADES.map((d) => el("button", {
              type: "button",
              className: "tl-chip" + (selectedSet.has(d.key) ? " active" : ""),
              text: d.label,
              onclick: () => {
                const next = new Set(selectedSet);
                if (next.has(d.key)) next.delete(d.key);
                else next.add(d.key);
                onChange({ selectedDecades: Array.from(next) });
              }
            }))
          ])
        ])
      );
    }
    container.appendChild(el("div", { className: "tl-accordion-card", "data-accordion": "decades" }, decadesAccChildren));

    // 4. Collapsed-by-default Accordion: Erweiterte Optionen
    const advancedOpen = !!accordionState.advanced;
    const advChildren = [
      el("button", {
        type: "button",
        className: "tl-accordion-trigger",
        "aria-expanded": advancedOpen ? "true" : "false",
        onclick: () => {
          const willOpen = !accordionState.advanced;
          accordionState.advanced = willOpen;
          onRerender();
          if (willOpen) scrollAccordionIntoView('[data-accordion="advanced"]');
        }
      }, [
        el("span", { className: "tl-accordion-title", text: "Erweiterte Optionen" }),
        makeChevronIcon(advancedOpen)
      ])
    ];

    if (advancedOpen) {
      const switchItems = [
        makeSwitchRow(
          "Einspruch! (Kartenklau, 2 Extra)",
          rules.objectionEnabled,
          (val) => onChange({ objectionEnabled: val }),
          "Im Klassisch-Modus ab 2 Extra Karte vom aktiven Spieler wegschnappen"
        ),
        makeSwitchRow(
          "Zuschauer-Wette (+1 Extra)",
          rules.spectatorBetsEnabled,
          (val) => onChange({ spectatorBetsEnabled: val }),
          "Mitspieler tippen auf Treffer oder Daneben und verdienen +1 Extra"
        ),
        makeSwitchRow(
          "Extrapunkte & Moduswechsel bestätigen",
          rules.allowActivePlayerBonusCheck,
          (val) => onChange({ allowActivePlayerBonusCheck: val })
        )
      ];
      if (!isHeadline) {
        switchItems.push(makeSwitchRow(
          "Hörprobe automatisch starten",
          rules.autoPlayOnTurnStart,
          (val) => onChange({ autoPlayOnTurnStart: val })
        ));
      }
      advChildren.push(
        el("div", { className: "tl-accordion-body tl-switch-stack" }, switchItems)
      );
    }
    container.appendChild(el("div", { className: "tl-accordion-card", "data-accordion": "advanced" }, advChildren));
  }

  // =========================================================================
  // Unified Setup Overlay Controller (`context: "wizard" | "edit"`)
  // =========================================================================
  function getStepMeta(stepKey, contentType) {
    const isHeadline = normalizeContentType(contentType) === "HEADLINES";
    const icons = pressIcons();
    if (stepKey === "content") {
      return {
        index: 1,
        title: "Inhalt wählen",
        subtitle: "Womit wollt ihr heute spielen?",
        iconSvg: null,
        iconClass: ""
      };
    }
    if (stepKey === "playlist") {
      return isHeadline
        ? {
            index: 3,
            title: "Themen & Decks",
            subtitle: "Aus welchem Bereich stammen die Schlagzeilen?",
            iconSvg: icons ? icons.SVG_TOPICS_48 : SVG_PLAYLIST_48,
            iconClass: "is-topics"
          }
        : {
            index: 3,
            title: "Playlist wählen",
            subtitle: "Welche Songs sollen laufen?",
            iconSvg: SVG_PLAYLIST_48,
            iconClass: "is-playlist"
          };
    }
    if (stepKey === "rules") {
      return {
        index: 4,
        title: "Regeln festlegen",
        subtitle: isHeadline
          ? "Wähle Tempo, Jahrzehnte & Bonus-Wertung."
          : "Wähle ein Tempo oder passe Details an.",
        iconSvg: SVG_RULES_48,
        iconClass: "is-rules"
      };
    }
    return {
      index: 2,
      title: "Spielmodus wählen",
      subtitle: isHeadline
        ? "Wikipedia-Headlines reihum oder gleichzeitig?"
        : "Wie wollt ihr heute spielen?",
      iconSvg: null,
      iconClass: ""
    };
  }
  const WIZARD_STEPS = ["content", "mode", "playlist", "rules"];

  let overlayState = {
    open: false,
    context: "wizard", // "wizard" | "edit"
    step: "content",   // "content" | "mode" | "playlist" | "rules"
    readOnly: false,
    readOnlyHint: "",
    allowSkip: false,
    draft: {
      mode: "CLASSIC",
      contentType: "MUSIC",
      playlistId: null,
      dynamicDeck: null,
      headlineDeckId: "hl_world",
      rules: Object.assign({}, DEFAULT_RULES)
    },
    activeRoomMode: "CLASSIC",
    accordionState: { decades: false, advanced: false },
    importUiState: { open: false, tab: "deezer", editingDeckId: null },
    liveUiState: {
      tab: "playlists",
      filters: { theme: "all", country: "DE", decades: [], difficulty: "party" },
      loading: false,
      loadedDeck: null,
      loadedFilterSig: "",
      error: null,
      errorCode: null,
      fromCache: false,
      categoriesLoading: false,
      categoriesRequested: false,
      showAllGenres: false,
      reqSeq: 0
    },
    dataProvider: null,
    onFinish: null,
    onSkip: null,
    onCancel: null
  };

  function createLiveUiState(initialPlaylistId, initialDynamicDeck) {
    const wd = wdMusic();
    const hasDyn = Boolean(
      initialDynamicDeck &&
      initialDynamicDeck.isDynamic &&
      Array.isArray(initialDynamicDeck.songs) &&
      initialDynamicDeck.songs.length >= (wd ? wd.MIN_VALID_SONGS : 15)
    );
    const filters = (hasDyn && initialDynamicDeck.dynamicFilters && wd)
      ? wd.normalizeFilters(initialDynamicDeck.dynamicFilters)
      : (wd ? wd.defaultFilters() : { theme: "all", country: "DE", decades: [], difficulty: "party" });
    const isDynamicSelected = Boolean(hasDyn && initialPlaylistId && initialPlaylistId === initialDynamicDeck.id);
    return {
      tab: isDynamicSelected ? "live" : "playlists",
      filters,
      loading: false,
      loadedDeck: hasDyn ? initialDynamicDeck : null,
      loadedFilterSig: (hasDyn && wd) ? wd.filtersSignature(filters) : "",
      error: null,
      errorCode: null,
      fromCache: false,
      categoriesLoading: false,
      categoriesRequested: false,
      showAllGenres: false,
      reqSeq: 0
    };
  }

  async function ensureLiveCategoriesLoaded() {
    const wd = wdMusic();
    const live = overlayState.liveUiState;
    if (!wd || typeof wd.fetchDynamicCategories !== "function" || !live) return;
    if (live.categoriesRequested || live.categoriesLoading) return;
    // Instant check if already populated from localStorage
    const existing = typeof wd.getDynamicCategories === "function" ? wd.getDynamicCategories() : [];
    if (existing.length > 0) {
      live.categoriesRequested = true;
      return;
    }
    live.categoriesRequested = true;
    live.categoriesLoading = true;
    if (overlayState.open && live.tab === "live") renderOverlay();
    try {
      await wd.fetchDynamicCategories();
    } catch (_) {
      // Non-fatal: built-in categories remain available
    } finally {
      live.categoriesLoading = false;
      if (overlayState.open && overlayState.liveUiState === live && live.tab === "live") {
        renderOverlay();
      }
    }
  }

  function isLivePlaylistReady() {
    const wd = wdMusic();
    const live = overlayState.liveUiState;
    if (!wd || !live || live.loading) return false;
    if (!live.loadedDeck || !Array.isArray(live.loadedDeck.songs) || live.loadedDeck.songs.length < wd.MIN_VALID_SONGS) {
      return false;
    }
    return wd.filtersSignature(live.filters) === live.loadedFilterSig;
  }

  async function runLiveGeneratorLoad(forceRefresh = false) {
    const wd = wdMusic();
    const live = overlayState.liveUiState;
    if (!wd || !live || live.loading) return;

    const reqSeq = (live.reqSeq || 0) + 1;
    live.reqSeq = reqSeq;
    live.loading = true;
    live.error = null;
    live.errorCode = null;
    renderOverlay();

    const targetFilters = wd.normalizeFilters(live.filters);
    const res = await wd.fetchDynamicPlaylist(targetFilters, { forceRefresh: !!forceRefresh });

    if (!overlayState.open || overlayState.liveUiState !== live || live.reqSeq !== reqSeq) {
      return;
    }

    live.loading = false;
    if (res && res.ok && res.deck) {
      live.loadedDeck = res.deck;
      live.loadedFilterSig = wd.filtersSignature(targetFilters);
      live.fromCache = !!res.fromCache;
      live.error = null;
      live.errorCode = null;
      overlayState.draft.playlistId = res.deck.id;
      overlayState.draft.dynamicDeck = res.deck;
      // Clear secondary decade filter in Step 3 so it doesn't hide newly generated songs
      overlayState.draft.rules = normalizeRules(Object.assign({}, overlayState.draft.rules, { selectedDecades: [] }));
      const provider = overlayState.dataProvider || {};
      if (typeof provider.setDynamicDeck === "function") {
        provider.setDynamicDeck(res.deck);
      }
    } else {
      live.error = (res && res.errorMessage) || "Keine Verbindung möglich – versuche es erneut oder wähle eine kuratierte Playlist.";
      live.errorCode = (res && res.errorCode) || "NETWORK_ERROR";
    }
    renderOverlay();
  }

  let keydownListener = null;

  function ensureOverlayElement(context) {
    if (typeof document === "undefined") return null;
    const id = context === "edit" ? "tlSetupEditOverlay" : "tlHostWizardOverlay";
    let node = document.getElementById(id);
    if (!node) {
      node = document.createElement("div");
      node.id = id;
      node.className = "tl-mode-screen-overlay tl-wizard-overlay hidden";
      node.setAttribute("role", "dialog");
      node.setAttribute("aria-modal", "true");
      node.setAttribute("aria-labelledby", "tlWizardScreenTitle");
      document.body.appendChild(node);
    }
    return node;
  }

  function getActiveOverlayElement() {
    if (typeof document === "undefined") return null;
    const id = overlayState.context === "edit" ? "tlSetupEditOverlay" : "tlHostWizardOverlay";
    return document.getElementById(id);
  }

  function attachKeydown() {
    detachKeydown();
    if (typeof document === "undefined") return;
    keydownListener = (ev) => {
      if (!overlayState.open) return;
      if (ev.key === "Escape") {
        ev.preventDefault();
        handleBackOrClose();
      }
    };
    document.addEventListener("keydown", keydownListener);
  }

  function detachKeydown() {
    if (typeof document !== "undefined" && keydownListener) {
      document.removeEventListener("keydown", keydownListener);
    }
    keydownListener = null;
  }

  function handleBackOrClose() {
    if (overlayState.context === "wizard") {
      const idx = WIZARD_STEPS.indexOf(overlayState.step);
      if (idx > 0) {
        overlayState.step = WIZARD_STEPS[idx - 1];
        renderOverlay();
        return;
      }
    }
    const cancelCb = overlayState.onCancel;
    closeOverlay(false);
    if (typeof cancelCb === "function") cancelCb();
  }

  function renderOverlay() {
    if (!overlayState.open) return;
    const overlay = ensureOverlayElement(overlayState.context);
    if (!overlay) return;

    const isWizard = overlayState.context === "wizard";
    const stepKey = overlayState.step;
    const contentType = normalizeContentType(overlayState.draft.contentType);
    const isHeadline = contentType === "HEADLINES";
    const meta = getStepMeta(stepKey, contentType);
    const stepNum = meta.index;
    const provider = overlayState.dataProvider || {};

    const prevBody = overlay.querySelector(".tl-wizard-body");
    const prevScroll = prevBody && prevBody.getAttribute("data-step") === stepKey ? prevBody.scrollTop : 0;

    overlay.className = `tl-mode-screen-overlay tl-wizard-overlay ${isWizard ? "is-wizard" : "is-edit"}`;
    overlay.innerHTML = "";

    const shell = el("div", { className: "tl-mode-screen-shell tl-wizard-shell" });

    // --- Header ---
    const header = el("header", { className: "tl-wizard-header" });
    const headerTop = el("div", { className: "tl-wizard-header-top" });

    if (isWizard) {
      const backBtn = el("button", {
        id: "tlWizardBackBtn",
        type: "button",
        className: "mode-nav-btn icon-close",
        "aria-label": stepNum === 1 ? "Zurück zur Startseite" : "Vorheriger Schritt",
        onclick: handleBackOrClose
      }, [
        el("span", { "aria-hidden": "true", text: "‹" }),
        " Zurück"
      ]);
      headerTop.appendChild(backBtn);

      if (overlayState.allowSkip) {
        headerTop.appendChild(el("button", {
          id: "tlWizardSkipBtn",
          type: "button",
          className: "tl-wizard-skip-btn",
          text: "Überspringen",
          onclick: () => {
            const cb = overlayState.onSkip || overlayState.onFinish;
            if (typeof cb === "function") cb(cloneDraft());
          }
        }));
      } else {
        headerTop.appendChild(el("span", { className: "tl-wizard-step-tag", text: `Schritt ${stepNum} von ${WIZARD_STEPS.length}` }));
      }
    } else {
      const titleGroup = el("div", { className: "tl-wizard-title-row" });
      if (meta.iconSvg) {
        const iconBox = el("span", { className: `tl-wizard-head-icon ${meta.iconClass}`, "aria-hidden": "true" });
        iconBox.innerHTML = meta.iconSvg;
        titleGroup.appendChild(iconBox);
      }
      titleGroup.appendChild(el("div", { className: "tl-mode-header-text" }, [
        el("h1", { id: "tlWizardScreenTitle", className: "tl-mode-title", text: meta.title }),
        el("p", { className: "tl-mode-subtitle", text: meta.subtitle })
      ]));
      headerTop.appendChild(titleGroup);

      headerTop.appendChild(el("button", {
        id: "tlSetupEditCloseBtn",
        type: "button",
        className: "mode-close-btn icon-close",
        "aria-label": "Schließen",
        text: "×",
        onclick: handleBackOrClose
      }));
    }

    header.appendChild(headerTop);

    if (isWizard) {
      const progressRow = el("div", { className: "tl-wizard-progress-row" }, [
        el("div", { className: "tl-wizard-segments", "aria-hidden": "true" }, WIZARD_STEPS.map((_, idx) => {
          const n = idx + 1;
          return el("span", {
            className: "tl-wizard-seg" + (n <= stepNum ? " is-filled" : "") + (n === stepNum ? " is-current" : "")
          });
        })),
        el("span", { className: "tl-wizard-step-counter", text: `Schritt ${stepNum} von ${WIZARD_STEPS.length}` })
      ]);
      header.appendChild(progressRow);

      const titleRow = el("div", { className: "tl-wizard-title-row is-wizard-title" });
      if (meta.iconSvg) {
        const iconBox = el("span", { className: `tl-wizard-head-icon ${meta.iconClass}`, "aria-hidden": "true" });
        iconBox.innerHTML = meta.iconSvg;
        titleRow.appendChild(iconBox);
      }
      titleRow.appendChild(el("div", { className: "tl-mode-header-text" }, [
        el("h1", { id: "tlWizardScreenTitle", className: "tl-mode-title", text: meta.title }),
        el("p", { className: "tl-mode-subtitle", text: meta.subtitle })
      ]));
      header.appendChild(titleRow);
    }

    shell.appendChild(header);

    // --- Body ---
    const body = el("div", {
      className: "tl-mode-body tl-wizard-body"
        + (stepKey === "content" ? " is-content-step" : "")
        + (stepKey === "mode" ? " is-mode-step" : ""),
      "data-step": stepKey
    });

    if (stepKey === "content") {
      body.appendChild(el("div", { className: "tl-content-cards-wrap" }, [
        renderContentTypeCards({
          contentType,
          readOnly: overlayState.readOnly,
          onChange: (nextType) => {
            overlayState.draft.contentType = nextType;
            overlayState.draft.rules.contentType = nextType;
          }
        })
      ]));
    } else if (stepKey === "mode") {
      const cardsMount = el("div", { className: "tl-mode-cards-mount" });
      body.appendChild(cardsMount);
      if (root.TuneLineModeSelection && typeof root.TuneLineModeSelection.renderModeCardsInto === "function") {
        root.TuneLineModeSelection.renderModeCardsInto(cardsMount, {
          selectedMode: overlayState.draft.mode,
          activeRoomMode: overlayState.activeRoomMode,
          readOnly: overlayState.readOnly,
          showActivePill: !isWizard && overlayState.readOnly,
          onSelect: (chosen) => {
            overlayState.draft.mode = chosen;
          }
        });
      }
    } else if (stepKey === "playlist") {
      if (isHeadline) {
        const headlineDecks = typeof provider.getHeadlineDecks === "function" ? provider.getHeadlineDecks() : [];
        if (!overlayState.draft.headlineDeckId && headlineDecks[0]) {
          overlayState.draft.headlineDeckId = headlineDecks[0].id;
        }
        renderHeadlineDecksStep(body, {
          readOnly: overlayState.readOnly,
          snap: typeof provider.getSnap === "function" ? provider.getSnap() : null,
          headlineDecks,
          selectedDeckId: overlayState.draft.headlineDeckId,
          liveStatus: typeof provider.getHeadlineLiveStatus === "function" ? provider.getHeadlineLiveStatus() : null,
          onSelectDeck: (deck) => {
            overlayState.draft.headlineDeckId = deck.id;
            renderOverlay();
          },
          onRefreshLive: typeof provider.refreshLiveHeadlines === "function"
            ? async () => {
                await provider.refreshLiveHeadlines(() => renderOverlay());
                renderOverlay();
              }
            : null
        });
      } else {
        const builtInDecks = typeof provider.getBuiltInDecks === "function" ? provider.getBuiltInDecks() : [];
        const customDecks = typeof provider.getCustomDecks === "function" ? provider.getCustomDecks() : [];
        const allDecks = builtInDecks.concat(customDecks);
        if (!overlayState.draft.playlistId && allDecks[0]) {
          overlayState.draft.playlistId = allDecks[0].id;
        }
        renderPlaylistStep(body, {
          readOnly: overlayState.readOnly,
          snap: typeof provider.getSnap === "function" ? provider.getSnap() : null,
          builtInDecks,
          customDecks,
          selectedDeckId: overlayState.draft.playlistId,
          importUiState: overlayState.importUiState,
          liveUiState: overlayState.liveUiState,
          importProgress: typeof provider.getImportProgress === "function" ? provider.getImportProgress() : null,
          onSelectDeck: (deck) => {
            overlayState.draft.playlistId = deck.id;
            renderOverlay();
          },
          onSwitchSourceTab: (nextTab) => {
            overlayState.liveUiState.tab = nextTab === "live" ? "live" : "playlists";
            if (nextTab === "live") {
              ensureLiveCategoriesLoaded();
              if (isLivePlaylistReady() && overlayState.liveUiState.loadedDeck) {
                overlayState.draft.playlistId = overlayState.liveUiState.loadedDeck.id;
                overlayState.draft.dynamicDeck = overlayState.liveUiState.loadedDeck;
              }
            } else {
              const isCurInStatic = allDecks.some((d) => d.id === overlayState.draft.playlistId);
              if (!isCurInStatic && allDecks[0]) {
                overlayState.draft.playlistId = allDecks[0].id;
              }
            }
            renderOverlay();
          },
          onLoadLiveDeck: (forceRefresh) => {
            runLiveGeneratorLoad(!!forceRefresh);
          },
          onRerender: () => renderOverlay(),
          onRunImport: typeof provider.runImport === "function"
            ? async (kind, payload) => {
                const imported = await provider.runImport(kind, payload, () => renderOverlay());
                if (imported && imported.id) {
                  overlayState.draft.playlistId = imported.id;
                  overlayState.importUiState.open = false;
                }
                renderOverlay();
              }
            : null,
          onDeleteCustomDeck: typeof provider.deleteCustomDeck === "function"
            ? (deckId) => {
                provider.deleteCustomDeck(deckId);
                if (overlayState.draft.playlistId === deckId) {
                  const nextBuiltIn = typeof provider.getBuiltInDecks === "function" ? provider.getBuiltInDecks() : [];
                  overlayState.draft.playlistId = nextBuiltIn[0] ? nextBuiltIn[0].id : null;
                }
                renderOverlay();
              }
            : null,
          onUpdateSongYear: typeof provider.updateSongYear === "function"
            ? (deckId, songId, year) => {
                provider.updateSongYear(deckId, songId, year);
              }
            : null,
          notify: typeof provider.notify === "function" ? provider.notify : () => {}
        });
      }
    } else if (stepKey === "rules") {
      const snap = typeof provider.getSnap === "function" ? provider.getSnap() : null;
      let activeDeck = null;
      if (isHeadline) {
        const headlineDecks = typeof provider.getHeadlineDecks === "function" ? provider.getHeadlineDecks() : [];
        activeDeck = headlineDecks.find((d) => d.id === overlayState.draft.headlineDeckId) || headlineDecks[0] || null;
      } else {
        const builtInDecks = typeof provider.getBuiltInDecks === "function" ? provider.getBuiltInDecks() : [];
        const customDecks = typeof provider.getCustomDecks === "function" ? provider.getCustomDecks() : [];
        const allDecks = builtInDecks.concat(customDecks);
        const dynDeck = overlayState.draft.dynamicDeck || (typeof provider.getDynamicDeck === "function" ? provider.getDynamicDeck() : null);
        if (dynDeck && overlayState.draft.playlistId === dynDeck.id) {
          activeDeck = dynDeck;
        } else {
          activeDeck = allDecks.find((d) => d.id === overlayState.draft.playlistId) || allDecks[0] || null;
        }
      }
      const totalSongs = activeDeck
        ? countFilteredSongsForDeck(activeDeck, overlayState.draft.rules.selectedDecades)
        : (snap && snap.totalSongsInDeck ? snap.totalSongsInDeck : 0);

      renderRulesStep(body, {
        contentType,
        rules: overlayState.draft.rules,
        readOnly: overlayState.readOnly,
        totalSongs,
        accordionState: overlayState.accordionState,
        onChange: (patch) => {
          overlayState.draft.rules = normalizeRules(Object.assign({}, overlayState.draft.rules, patch, { contentType }));
          renderOverlay();
        },
        onRerender: () => renderOverlay()
      });
    }

    shell.appendChild(body);

    // --- Footer CTA ---
    const footer = el("footer", { className: "tl-mode-footer tl-wizard-footer" });
    if (overlayState.readOnly && overlayState.readOnlyHint) {
      footer.appendChild(el("div", { className: "tl-mode-readonly-note", text: overlayState.readOnlyHint }));
    }

    let ctaLabel = "Weiter";
    if (isWizard) {
      ctaLabel = stepKey === "rules" ? "Lobby öffnen" : "Weiter";
    } else {
      ctaLabel = overlayState.readOnly ? "Schließen" : "Übernehmen";
    }

    const requiresLiveLoad = Boolean(
      !overlayState.readOnly &&
      stepKey === "playlist" &&
      !isHeadline &&
      overlayState.liveUiState &&
      overlayState.liveUiState.tab === "live" &&
      !isLivePlaylistReady()
    );

    const ctaBtn = el("button", {
      id: "tlWizardCtaBtn",
      type: "button",
      className: "tl-mode-cta-btn" + (overlayState.readOnly ? " is-indigo" : ""),
      disabled: requiresLiveLoad,
      text: ctaLabel,
      onclick: async () => {
        if (requiresLiveLoad) return;
        if (overlayState.readOnly) {
          handleBackOrClose();
          return;
        }
        if (isWizard) {
          const idx = WIZARD_STEPS.indexOf(stepKey);
          if (idx < WIZARD_STEPS.length - 1) {
            overlayState.step = WIZARD_STEPS[idx + 1];
            renderOverlay();
            return;
          }
          const cb = overlayState.onFinish;
          if (typeof cb === "function") {
            await cb(cloneDraft());
          }
          return;
        }
        const cb = overlayState.onFinish;
        const snapshot = cloneDraft();
        closeOverlay(false);
        if (typeof cb === "function") {
          await cb(snapshot);
        }
      }
    });
    footer.appendChild(ctaBtn);
    shell.appendChild(footer);

    overlay.appendChild(shell);
    overlay.classList.remove("hidden");

    if (prevScroll > 0) {
      body.scrollTop = prevScroll;
    }
  }

  function cloneDraft() {
    const contentType = normalizeContentType(overlayState.draft.contentType);
    const rules = normalizeRules(Object.assign({}, overlayState.draft.rules, { contentType }));
    const dynDeck = overlayState.draft.dynamicDeck && overlayState.draft.playlistId === overlayState.draft.dynamicDeck.id
      ? overlayState.draft.dynamicDeck
      : null;
    return {
      mode: normalizeMode(overlayState.draft.mode),
      contentType,
      playlistId: overlayState.draft.playlistId,
      dynamicDeck: dynDeck,
      headlineDeckId: overlayState.draft.headlineDeckId || "hl_world",
      rules
    };
  }

  function openWizard(options = {}) {
    closeOverlay(false);
    const saved = loadSavedWizardConfig();
    const contentType = normalizeContentType(options.initialContentType || saved.contentType);
    const initialPlaylistId = options.initialPlaylistId || saved.playlistId || null;
    const initialDynamicDeck = options.initialDynamicDeck || (wdMusic() ? wdMusic().loadLastDynamicDeck() : null);
    overlayState = {
      open: true,
      context: "wizard",
      step: "content",
      readOnly: false,
      readOnlyHint: "",
      allowSkip: !!options.allowSkip,
      draft: {
        mode: normalizeMode(options.initialMode || saved.mode),
        contentType,
        playlistId: initialPlaylistId,
        dynamicDeck: initialDynamicDeck,
        headlineDeckId: options.initialHeadlineDeckId || saved.headlineDeckId || "hl_world",
        rules: normalizeRules(Object.assign({}, options.initialRules || saved.rules, { contentType }))
      },
      activeRoomMode: normalizeMode(options.initialMode || saved.mode),
      accordionState: { decades: false, advanced: false },
      importUiState: { open: false, tab: "deezer", editingDeckId: null },
      liveUiState: createLiveUiState(initialPlaylistId, initialDynamicDeck),
      dataProvider: options.dataProvider || null,
      onFinish: typeof options.onFinish === "function" ? options.onFinish : null,
      onSkip: typeof options.onSkip === "function" ? options.onSkip : null,
      onCancel: typeof options.onCancel === "function" ? options.onCancel : null
    };
    renderOverlay();
    if (overlayState.liveUiState && overlayState.liveUiState.tab === "live") {
      ensureLiveCategoriesLoaded();
    }
    attachKeydown();
  }

  function openEditSheet(stepKey, options = {}) {
    closeOverlay(false);
    const validStep = WIZARD_STEPS.includes(stepKey) ? stepKey : "mode";
    const contentType = normalizeContentType(
      options.initialContentType || (options.initialRules && options.initialRules.contentType)
    );
    const initialPlaylistId = options.initialPlaylistId || null;
    const initialDynamicDeck = options.initialDynamicDeck || (wdMusic() ? wdMusic().loadLastDynamicDeck() : null);
    overlayState = {
      open: true,
      context: "edit",
      step: validStep,
      readOnly: !!options.readOnly,
      readOnlyHint: options.readOnlyHint || "",
      allowSkip: false,
      draft: {
        mode: normalizeMode(options.initialMode),
        contentType,
        playlistId: initialPlaylistId,
        dynamicDeck: initialDynamicDeck,
        headlineDeckId: options.initialHeadlineDeckId || "hl_world",
        rules: normalizeRules(Object.assign({}, options.initialRules, { contentType }))
      },
      activeRoomMode: normalizeMode(options.initialMode),
      accordionState: { decades: false, advanced: false },
      importUiState: { open: false, tab: "deezer", editingDeckId: null },
      liveUiState: createLiveUiState(initialPlaylistId, initialDynamicDeck),
      dataProvider: options.dataProvider || null,
      onFinish: typeof options.onFinish === "function" ? options.onFinish : null,
      onSkip: null,
      onCancel: typeof options.onCancel === "function" ? options.onCancel : null
    };
    renderOverlay();
    if (overlayState.liveUiState && overlayState.liveUiState.tab === "live") {
      ensureLiveCategoriesLoaded();
    }
    attachKeydown();
  }

  function closeOverlay(triggerCancel = false) {
    if (!overlayState.open) return;
    const cancelCb = overlayState.onCancel;
    const activeEl = getActiveOverlayElement();
    overlayState.open = false;
    detachKeydown();
    if (activeEl) {
      activeEl.classList.add("hidden");
      activeEl.innerHTML = "";
    }
    if (triggerCancel && typeof cancelCb === "function") {
      cancelCb();
    }
  }

  function refreshIfOpen() {
    if (overlayState.open) {
      renderOverlay();
    }
  }

  root.TuneLineSetup = {
    WIZARD_CONFIG_KEY,
    DECADES,
    RULE_PRESETS,
    DEFAULT_RULES,
    SVG_PLAYLIST_48,
    SVG_DYNAMIC_LIST_20,
    SVG_DYNAMIC_PLAYLIST_48,
    SVG_RULES_48,
    SVG_ROOM_SPINNER,
    SVG_CAT_CARDS,
    SVG_CAT_TIMER,
    SVG_CAT_SNIPPET,
    SVG_CAT_DECADES,
    normalizeContentType,
    normalizeHeadlineBonusMode,
    normalizeRules,
    getMatchingRulePresetId,
    loadSavedWizardConfig,
    hasSavedWizardConfig,
    saveWizardConfig,
    makeSwitchRow,
    makeCategoryTitle,
    formatDecadeSummary,
    renderContentTypeSwitch,
    renderContentTypeCards,
    renderPlaylistStep,
    renderHeadlineDecksStep,
    renderRulesStep,
    openWizard,
    openEditSheet,
    closeOverlay,
    refreshIfOpen,
    isOpen: () => overlayState.open,
    getContext: () => overlayState.context,
    getStep: () => overlayState.step
  };
})(typeof window !== "undefined" ? window : globalThis);
