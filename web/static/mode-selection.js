/**
 * TuneLine Reusable ModeSelectionScreen Component
 * Supports both:
 *  - context = "create": Startseite -> "Neuen Raum hosten" -> ModeSelectionScreen -> "Raum erstellen" -> Lobby
 *  - context = "edit":   Lobby ("MODUS & REGELN") / Menu ("Spielregeln") -> ModeSelectionScreen -> "Modus übernehmen"
 *                        (plus readOnly view for remote players / active games with disabled confirm button)
 */
(function (root) {
  "use strict";

  const MODE_STORAGE_KEY = "tuneline_preferred_game_mode";

  const SVG_CLASSIC = `<svg id="svg-mode-classic" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 124" width="180" height="124" role="img" aria-label="Spielmodus Klassisch Animation">
  <style>
    #svg-mode-classic .lane-1 { animation: tlClassicLaneOneActive 4.4s ease-in-out infinite; }
    #svg-mode-classic .lane-2 { animation: tlClassicLaneTwoActive 4.4s ease-in-out infinite; }
    #svg-mode-classic .pulse-p1 { transform-origin: 26px 38px; animation: tlClassicRingOne 4.4s ease-out infinite; }
    #svg-mode-classic .pulse-p2 { transform-origin: 26px 86px; animation: tlClassicRingTwo 4.4s ease-out infinite; }
    #svg-mode-classic .card-p1 { transform-origin: 128px 38px; animation: tlClassicDropOne 4.4s cubic-bezier(0.22, 1, 0.36, 1) infinite; }
    #svg-mode-classic .card-p2 { transform-origin: 84px 86px; animation: tlClassicDropTwo 4.4s cubic-bezier(0.22, 1, 0.36, 1) infinite; }
    #svg-mode-classic .turn-dot { animation: tlClassicHandoffDot 4.4s ease-in-out infinite; }

    @keyframes tlClassicLaneOneActive {
      0%, 44%   { opacity: 1; }
      52%, 94%  { opacity: 0.38; }
      100%      { opacity: 1; }
    }
    @keyframes tlClassicLaneTwoActive {
      0%, 44%   { opacity: 0.38; }
      52%, 94%  { opacity: 1; }
      100%      { opacity: 0.38; }
    }
    @keyframes tlClassicRingOne {
      0%, 8%    { transform: scale(0.9); opacity: 0; }
      14%       { opacity: 0.75; }
      38%       { transform: scale(1.42); opacity: 0; }
      100%      { transform: scale(1.42); opacity: 0; }
    }
    @keyframes tlClassicRingTwo {
      0%, 56%   { transform: scale(0.9); opacity: 0; }
      62%       { opacity: 0.75; }
      86%       { transform: scale(1.42); opacity: 0; }
      100%      { transform: scale(1.42); opacity: 0; }
    }
    @keyframes tlClassicDropOne {
      0%, 8%    { opacity: 0; transform: translateY(-16px) scale(0.86); }
      20%       { opacity: 1; transform: translateY(1px) scale(1.03); }
      25%, 90%  { opacity: 1; transform: translateY(0) scale(1); }
      98%, 100% { opacity: 0; transform: translateY(0) scale(0.92); }
    }
    @keyframes tlClassicDropTwo {
      0%, 56%   { opacity: 0; transform: translateY(-16px) scale(0.86); }
      68%       { opacity: 1; transform: translateY(1px) scale(1.03); }
      73%, 90%  { opacity: 1; transform: translateY(0) scale(1); }
      98%, 100% { opacity: 0; transform: translateY(0) scale(0.92); }
    }
    @keyframes tlClassicHandoffDot {
      0%, 42%   { transform: translateY(0px); fill: #1DC2E8; }
      52%, 92%  { transform: translateY(14px); fill: #FFC814; }
      100%      { transform: translateY(0px); fill: #1DC2E8; }
    }
    @media (prefers-reduced-motion: reduce) {
      #svg-mode-classic .lane-1, #svg-mode-classic .lane-2, #svg-mode-classic .pulse-p1, #svg-mode-classic .pulse-p2, #svg-mode-classic .card-p1, #svg-mode-classic .card-p2, #svg-mode-classic .turn-dot { animation: none; }
      #svg-mode-classic .lane-1, #svg-mode-classic .lane-2, #svg-mode-classic .card-p1, #svg-mode-classic .card-p2 { opacity: 1; transform: none; }
      #svg-mode-classic .pulse-p1, #svg-mode-classic .pulse-p2 { opacity: 0; }
    }
  </style>

  <line x1="26" y1="53" x2="26" y2="71" stroke="#6E1B8E" stroke-width="2" stroke-dasharray="2.5 3" stroke-linecap="round" opacity="0.55" />
  <circle class="turn-dot" cx="26" cy="55" r="3" fill="#1DC2E8" />

  <g class="lane-1">
    <circle class="pulse-p1" cx="26" cy="38" r="12" fill="none" stroke="#F8245B" stroke-width="2.5" />
    <circle cx="26" cy="38" r="11" fill="#1DC2E8" stroke="#201547" stroke-width="2.5" />
    <circle cx="26" cy="38" r="3.5" fill="#FFFFFF" />
    <line x1="44" y1="38" x2="164" y2="38" stroke="#1DC2E8" stroke-width="4" stroke-linecap="round" />
    <circle cx="48" cy="38" r="3" fill="#1DC2E8" />
    <circle cx="160" cy="38" r="3" fill="#1DC2E8" />
    <g id="classic-start-1">
      <rect x="62" y="21" width="24" height="34" rx="5" fill="#FFFFFF" stroke="#201547" stroke-width="2.5" />
      <rect x="66" y="25" width="16" height="5" rx="2" fill="#1DC2E8" />
      <rect x="67" y="36" width="14" height="3" rx="1.5" fill="#201547" />
      <rect x="70" y="43" width="8" height="2.5" rx="1.25" fill="#201547" opacity="0.35" />
    </g>
    <g class="card-p1">
      <rect x="116" y="21" width="24" height="34" rx="5" fill="#F8245B" stroke="#201547" stroke-width="2.5" />
      <circle cx="128" cy="38" r="6" fill="#FFFFFF" />
      <circle cx="128" cy="38" r="2" fill="#201547" />
    </g>
  </g>

  <g class="lane-2">
    <circle class="pulse-p2" cx="26" cy="86" r="12" fill="none" stroke="#F8245B" stroke-width="2.5" />
    <circle cx="26" cy="86" r="11" fill="#FFC814" stroke="#201547" stroke-width="2.5" />
    <circle cx="26" cy="86" r="3.5" fill="#FFFFFF" />
    <line x1="44" y1="86" x2="164" y2="86" stroke="#FFC814" stroke-width="4" stroke-linecap="round" />
    <circle cx="48" cy="86" r="3" fill="#FFC814" />
    <circle cx="160" cy="86" r="3" fill="#FFC814" />
    <g id="classic-start-2">
      <rect x="126" y="69" width="24" height="34" rx="5" fill="#FFFFFF" stroke="#201547" stroke-width="2.5" />
      <rect x="130" y="73" width="16" height="5" rx="2" fill="#FFC814" />
      <rect x="131" y="84" width="14" height="3" rx="1.5" fill="#201547" />
      <rect x="134" y="91" width="8" height="2.5" rx="1.25" fill="#201547" opacity="0.35" />
    </g>
    <g class="card-p2">
      <rect x="72" y="69" width="24" height="34" rx="5" fill="#6E1B8E" stroke="#201547" stroke-width="2.5" />
      <circle cx="84" cy="86" r="6" fill="#FFFFFF" />
      <circle cx="84" cy="86" r="2" fill="#201547" />
    </g>
  </g>
</svg>`;

  const SVG_BATTLE = `<svg id="svg-mode-battle" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 124" width="180" height="124" role="img" aria-label="Spielmodus Battle Animation">
  <style>
    #svg-mode-battle .vinyl-spin { transform-origin: 26px 62px; animation: tlBattleSpin 5s linear infinite; }
    #svg-mode-battle .beat-ring { transform-origin: 26px 62px; animation: tlBattleBeatSonar 3.2s cubic-bezier(0.2, 0.7, 0.3, 1) infinite; }
    #svg-mode-battle .signal-flow {
      fill: none; stroke: #FFFFFF; stroke-width: 2.2; stroke-linecap: round;
      stroke-dasharray: 18 82; stroke-dashoffset: 100; opacity: 0.8;
      animation: tlBattleSendSignal 3.2s linear infinite;
    }
    #svg-mode-battle .sync-card-top { transform-origin: 74px 38px; animation: tlBattleDropSync 3.2s cubic-bezier(0.22, 1, 0.36, 1) infinite; }
    #svg-mode-battle .sync-card-bottom { transform-origin: 142px 86px; animation: tlBattleDropSync 3.2s cubic-bezier(0.22, 1, 0.36, 1) infinite; }
    #svg-mode-battle .battle-bolt { transform-origin: 108px 62px; animation: tlBattleBoltPop 3.2s ease-in-out infinite; }

    @keyframes tlBattleSpin {
      from { transform: rotate(0deg); }
      to   { transform: rotate(360deg); }
    }
    @keyframes tlBattleBeatSonar {
      0%        { transform: scale(1); opacity: 0.75; }
      38%       { transform: scale(1.48); opacity: 0; }
      100%      { transform: scale(1.48); opacity: 0; }
    }
    @keyframes tlBattleSendSignal {
      0%        { stroke-dashoffset: 100; opacity: 0; }
      10%       { opacity: 0.85; }
      45%       { stroke-dashoffset: 0; opacity: 0.85; }
      55%, 100% { stroke-dashoffset: 0; opacity: 0; }
    }
    @keyframes tlBattleDropSync {
      0%, 16%   { opacity: 0; transform: translateY(-14px) scale(0.84); }
      30%       { opacity: 1; transform: translateY(1.5px) scale(1.05); }
      36%, 84%  { opacity: 1; transform: translateY(0) scale(1); }
      95%, 100% { opacity: 0; transform: translateY(0) scale(0.9); }
    }
    @keyframes tlBattleBoltPop {
      0%, 24%   { transform: scale(1); }
      32%       { transform: scale(1.22); }
      42%, 100% { transform: scale(1); }
    }
    @media (prefers-reduced-motion: reduce) {
      #svg-mode-battle .vinyl-spin, #svg-mode-battle .beat-ring, #svg-mode-battle .signal-flow, #svg-mode-battle .sync-card-top, #svg-mode-battle .sync-card-bottom, #svg-mode-battle .battle-bolt { animation: none; }
      #svg-mode-battle .sync-card-top, #svg-mode-battle .sync-card-bottom { opacity: 1; transform: none; }
      #svg-mode-battle .beat-ring, #svg-mode-battle .signal-flow { opacity: 0; }
    }
  </style>

  <g fill="none" stroke-linecap="round">
    <path d="M 26 62 C 44 62 38 38 56 38 L 166 38" stroke="#1DC2E8" stroke-width="4" />
    <path d="M 26 62 C 44 62 38 86 56 86 L 166 86" stroke="#FFC814" stroke-width="4" />
    <path class="signal-flow" pathLength="100" d="M 26 62 C 44 62 38 38 56 38 L 166 38" />
    <path class="signal-flow" pathLength="100" d="M 26 62 C 44 62 38 86 56 86 L 166 86" />
  </g>

  <circle cx="166" cy="38" r="3" fill="#1DC2E8" />
  <circle cx="166" cy="86" r="3" fill="#FFC814" />

  <circle class="beat-ring" cx="26" cy="62" r="15" fill="none" stroke="#F8245B" stroke-width="2.5" />
  <g id="shared-vinyl">
    <circle cx="26" cy="62" r="15" fill="#FFFFFF" stroke="#201547" stroke-width="2.5" />
    <g class="vinyl-spin" fill="none" stroke="#201547" stroke-width="1.3" stroke-linecap="round">
      <path d="M 16 62 A 10 10 0 0 1 26 52" />
      <path d="M 36 62 A 10 10 0 0 1 26 72" />
    </g>
    <circle cx="26" cy="62" r="5.5" fill="#F8245B" />
    <path d="M 24.5 59.5 L 28.5 62 L 24.5 64.5 Z" fill="#FFFFFF" />
  </g>

  <line x1="108" y1="53" x2="108" y2="71" stroke="#6E1B8E" stroke-width="2.2" stroke-dasharray="2.5 2.5" />

  <g id="battle-start-1">
    <rect x="96" y="21" width="24" height="34" rx="5" fill="#FFFFFF" stroke="#201547" stroke-width="2.5" />
    <rect x="100" y="25" width="16" height="5" rx="2" fill="#6E1B8E" />
    <rect x="101" y="36" width="14" height="3" rx="1.5" fill="#201547" />
    <rect x="104" y="43" width="8" height="2.5" rx="1.25" fill="#201547" opacity="0.35" />
  </g>

  <g id="battle-start-2">
    <rect x="96" y="69" width="24" height="34" rx="5" fill="#FFFFFF" stroke="#201547" stroke-width="2.5" />
    <rect x="100" y="73" width="16" height="5" rx="2" fill="#6E1B8E" />
    <rect x="101" y="84" width="14" height="3" rx="1.5" fill="#201547" />
    <rect x="104" y="91" width="8" height="2.5" rx="1.25" fill="#201547" opacity="0.35" />
  </g>

  <g class="battle-bolt">
    <circle cx="108" cy="62" r="8.5" fill="#201547" />
    <path d="M 109.4 56.5 L 104.6 62.4 L 108 62.4 L 106.6 67.5 L 111.4 61.6 L 108 61.6 Z" fill="#FFC814" />
  </g>

  <g class="sync-card-top">
    <rect x="62" y="21" width="24" height="34" rx="5" fill="#F8245B" stroke="#201547" stroke-width="2.5" />
    <circle cx="74" cy="38" r="6" fill="#FFFFFF" />
    <circle cx="74" cy="38" r="2" fill="#201547" />
  </g>

  <g class="sync-card-bottom">
    <rect x="130" y="69" width="24" height="34" rx="5" fill="#F8245B" stroke="#201547" stroke-width="2.5" />
    <circle cx="142" cy="86" r="6" fill="#FFFFFF" />
    <circle cx="142" cy="86" r="2" fill="#201547" />
  </g>
</svg>`;

  const MINI_ICON_CLASSIC = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" width="22" height="22" aria-hidden="true">
  <circle cx="7" cy="9" r="3.2" fill="#1DC2E8" stroke="#201547" stroke-width="1.6"/>
  <line x1="12" y1="9" x2="23" y2="9" stroke="#1DC2E8" stroke-width="2.4" stroke-linecap="round"/>
  <rect x="16" y="5.5" width="5.5" height="7" rx="1.6" fill="#F8245B" stroke="#201547" stroke-width="1.4"/>
  <circle cx="7" cy="19" r="3.2" fill="#FFC814" stroke="#201547" stroke-width="1.6"/>
  <line x1="12" y1="19" x2="23" y2="19" stroke="#FFC814" stroke-width="2.4" stroke-linecap="round"/>
  <rect x="12.5" y="15.5" width="5.5" height="7" rx="1.6" fill="#FFFFFF" stroke="#201547" stroke-width="1.4"/>
</svg>`;

  const MINI_ICON_BATTLE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" width="22" height="22" aria-hidden="true">
  <path d="M 6 14 C 10 14 9 9 13 9 L 23 9" fill="none" stroke="#1DC2E8" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M 6 14 C 10 14 9 19 13 19 L 23 19" fill="none" stroke="#FFC814" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="6.5" cy="14" r="3.6" fill="#FFFFFF" stroke="#201547" stroke-width="1.6"/>
  <circle cx="6.5" cy="14" r="1.4" fill="#F8245B"/>
  <circle cx="17.5" cy="14" r="5" fill="#201547"/>
  <path d="M 18.2 10.8 L 15.5 14.2 L 17.5 14.2 L 16.7 17.2 L 19.5 13.8 L 17.5 13.8 Z" fill="#FFC814"/>
</svg>`;

  const CHECK_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
  <path d="M3.2 8.4 L6.5 11.6 L12.8 4.8" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

  const MODES = {
    CLASSIC: {
      id: "CLASSIC",
      title: "Klassisch",
      tag: "Reihum",
      shortDesc: "Reihum · eigene Startkarte",
      accentHex: "#F8245B",
      modifierClass: "mode-card--classic",
      svg: SVG_CLASSIC,
      miniIcon: MINI_ICON_CLASSIC,
      bullets: [
        "Jeder spielt nacheinander an seiner eigenen Zeitachse.",
        "Unterschiedliche Startkarten und Songs pro Zug."
      ]
    },
    BATTLE: {
      id: "BATTLE",
      title: "Battle",
      tag: "Gleichzeitig",
      shortDesc: "Gleichzeitig · gleiche Songs",
      accentHex: "#6E1B8E",
      modifierClass: "mode-card--battle",
      svg: SVG_BATTLE,
      miniIcon: MINI_ICON_BATTLE,
      bullets: [
        "Alle spielen gleichzeitig auf ihrer eigenen Zeitachse.",
        "Identische Startkarte und exakt dieselben Songs für alle."
      ]
    }
  };

  let state = {
    open: false,
    context: "create", // "create" | "edit"
    selectedMode: "CLASSIC",
    activeRoomMode: "CLASSIC",
    readOnly: false,
    readOnlyHint: "",
    onConfirm: null,
    onClose: null
  };

  let keydownHandler = null;

  function normalizeMode(raw) {
    return String(raw || "").toUpperCase() === "BATTLE" ? "BATTLE" : "CLASSIC";
  }

  function getSavedMode() {
    try {
      const direct = localStorage.getItem(MODE_STORAGE_KEY);
      if (direct === "BATTLE" || direct === "CLASSIC") return direct;
    } catch (_) {}
    try {
      if (root.TuneLineImporter && typeof root.TuneLineImporter.loadHostSettings === "function") {
        const s = root.TuneLineImporter.loadHostSettings();
        if (s && (s.gameMode === "BATTLE" || s.gameMode === "CLASSIC")) {
          return s.gameMode;
        }
      }
    } catch (_) {}
    return "CLASSIC";
  }

  function savePreferredMode(mode) {
    const clean = normalizeMode(mode);
    try {
      localStorage.setItem(MODE_STORAGE_KEY, clean);
    } catch (_) {}
    return clean;
  }

  function ensureOverlay() {
    if (typeof document === "undefined") return null;
    let overlay = document.getElementById("tlModeSelectionOverlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "tlModeSelectionOverlay";
      overlay.className = "tl-mode-screen-overlay hidden";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-modal", "true");
      overlay.setAttribute("aria-labelledby", "tlModeScreenTitle");
      document.body.appendChild(overlay);
    }
    return overlay;
  }

  function updateCardSelectionDom(overlay, focusSelected = false) {
    if (!overlay) return;
    const cards = overlay.querySelectorAll(".mode-card");
    cards.forEach((card) => {
      const modeId = card.getAttribute("data-mode");
      const isSelected = modeId === state.selectedMode;
      card.setAttribute("aria-checked", isSelected ? "true" : "false");
      card.setAttribute("tabindex", isSelected ? "0" : "-1");
      card.classList.toggle("is-selected", isSelected);
      if (focusSelected && isSelected) {
        try { card.focus(); } catch (_) {}
      }
    });
  }

  function selectMode(modeId, focusCard = false) {
    const clean = normalizeMode(modeId);
    state.selectedMode = clean;
    const overlay = document.getElementById("tlModeSelectionOverlay");
    updateCardSelectionDom(overlay, focusCard);
  }

  function render() {
    const overlay = ensureOverlay();
    if (!overlay) return;

    const isCreate = state.context === "create";
    const ctaLabel = isCreate ? "Raum erstellen" : "Modus übernehmen";
    const readOnlyNote = state.readOnly
      ? (state.readOnlyHint || "Nur der Host kann den Spielmodus ändern.")
      : "";

    const navBtnHtml = isCreate
      ? `<button id="tlModeBackBtn" class="mode-nav-btn icon-close" type="button" aria-label="Zurück zur Startseite"><span aria-hidden="true">‹</span> Zurück</button>`
      : `<button id="tlModeCloseBtn" class="mode-close-btn icon-close" type="button" aria-label="Schließen">×</button>`;

    const modeList = [MODES.CLASSIC, MODES.BATTLE];
    const cardsHtml = modeList.map((m) => {
      const isSelected = state.selectedMode === m.id;
      const isActiveRoom = !isCreate && state.readOnly && state.activeRoomMode === m.id;
      const bulletsHtml = m.bullets.map((b) => `<li>${b}</li>`).join("");
      return `
        <div class="mode-card ${m.modifierClass}${isSelected ? " is-selected" : ""}"
             role="radio"
             aria-checked="${isSelected ? "true" : "false"}"
             tabindex="${isSelected ? "0" : "-1"}"
             data-mode="${m.id}">
          <div class="mode-card-stage">
            ${m.svg}
          </div>
          <div class="mode-card-content">
            <div class="mode-card-head">
              <div class="mode-card-title-row">
                <h2 class="mode-card-title">${m.title}</h2>
                <span class="mode-tag-pill">${m.tag}</span>
                ${isActiveRoom ? `<span class="mode-active-pill">Aktiv</span>` : ""}
              </div>
              <span class="mode-check-circle" aria-hidden="true">${CHECK_ICON}</span>
            </div>
            <ul class="mode-card-bullets">${bulletsHtml}</ul>
          </div>
        </div>
      `;
    }).join("");

    overlay.className = `tl-mode-screen-overlay ${isCreate ? "is-create" : "is-edit"}`;
    overlay.innerHTML = `
      <div class="tl-mode-screen-shell">
        <header class="tl-mode-header ${isCreate ? "has-back" : "has-close"}">
          ${isCreate ? navBtnHtml : ""}
          <div class="tl-mode-header-text">
            <h1 id="tlModeScreenTitle" class="tl-mode-title">Spielmodus wählen</h1>
            <p class="tl-mode-subtitle">Wie wollt ihr heute spielen?</p>
          </div>
          ${!isCreate ? navBtnHtml : `<span class="tl-mode-header-spacer" aria-hidden="true"></span>`}
        </header>

        <div class="tl-mode-body">
          <div class="tl-mode-grid" role="radiogroup" aria-label="Spielmodus">
            ${cardsHtml}
          </div>
        </div>

        <footer class="tl-mode-footer">
          ${readOnlyNote ? `<div class="tl-mode-readonly-note">${readOnlyNote}</div>` : ""}
          <button id="tlModeConfirmBtn" class="tl-mode-cta-btn" type="button" ${state.readOnly ? "disabled" : ""}>
            ${ctaLabel}
          </button>
        </footer>
      </div>
    `;

    // Wire header back/close button
    const closeBtn = overlay.querySelector("#tlModeBackBtn, #tlModeCloseBtn");
    if (closeBtn) {
      closeBtn.onclick = () => close(true);
    }

    // Wire radio cards (click + keyboard arrows/Enter/Space)
    const cards = Array.from(overlay.querySelectorAll(".mode-card"));
    cards.forEach((card, idx) => {
      const modeId = card.getAttribute("data-mode");
      card.onclick = () => selectMode(modeId, false);
      card.onkeydown = (ev) => {
        if (ev.key === "ArrowRight" || ev.key === "ArrowDown") {
          ev.preventDefault();
          const next = cards[(idx + 1) % cards.length];
          selectMode(next.getAttribute("data-mode"), true);
        } else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") {
          ev.preventDefault();
          const prev = cards[(idx - 1 + cards.length) % cards.length];
          selectMode(prev.getAttribute("data-mode"), true);
        } else if (ev.key === " " || ev.key === "Enter") {
          ev.preventDefault();
          selectMode(modeId, false);
        }
      };
    });

    // Wire confirm CTA button
    const confirmBtn = overlay.querySelector("#tlModeConfirmBtn");
    if (confirmBtn) {
      confirmBtn.onclick = async () => {
        if (state.readOnly) return;
        const chosen = normalizeMode(state.selectedMode);
        savePreferredMode(chosen);
        const cb = state.onConfirm;
        close(false);
        if (typeof cb === "function") {
          await cb(chosen);
        }
      };
    }

    overlay.classList.remove("hidden");
  }

  function attachGlobalKeydown() {
    detachGlobalKeydown();
    if (typeof document === "undefined") return;
    keydownHandler = (ev) => {
      if (!state.open) return;
      if (ev.key === "Escape") {
        ev.preventDefault();
        close(true);
      }
    };
    document.addEventListener("keydown", keydownHandler);
  }

  function detachGlobalKeydown() {
    if (typeof document !== "undefined" && keydownHandler) {
      document.removeEventListener("keydown", keydownHandler);
    }
    keydownHandler = null;
  }

  function open(options = {}) {
    const context = options.context === "edit" ? "edit" : "create";
    const initial = options.initialMode ? normalizeMode(options.initialMode) : getSavedMode();
    state = {
      open: true,
      context,
      selectedMode: initial,
      activeRoomMode: initial,
      readOnly: !!options.readOnly,
      readOnlyHint: options.readOnlyHint || "",
      onConfirm: typeof options.onConfirm === "function" ? options.onConfirm : null,
      onClose: typeof options.onClose === "function" ? options.onClose : null
    };
    render();
    attachGlobalKeydown();
  }

  function close(triggerOnClose = false) {
    if (!state.open) return;
    const onCloseCb = state.onClose;
    state.open = false;
    detachGlobalKeydown();
    const overlay = typeof document !== "undefined" ? document.getElementById("tlModeSelectionOverlay") : null;
    if (overlay) {
      overlay.classList.add("hidden");
      overlay.innerHTML = "";
    }
    if (triggerOnClose && typeof onCloseCb === "function") {
      onCloseCb();
    }
  }

  function getModeInfo(mode) {
    return MODES[normalizeMode(mode)] || MODES.CLASSIC;
  }

  const api = {
    MODES,
    MODE_STORAGE_KEY,
    normalizeMode,
    getSavedMode,
    savePreferredMode,
    getModeInfo,
    open,
    close,
    selectMode,
    isOpen: () => state.open,
    getSelectedMode: () => state.selectedMode
  };

  root.TuneLineModeSelection = api;
  root.ModeSelectionScreen = api;
})(typeof window !== "undefined" ? window : globalThis);
