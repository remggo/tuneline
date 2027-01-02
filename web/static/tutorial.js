/**
 * TuneLine Interactive Tutorial & Help Screen
 * Self-contained 5-step modal walkthrough explaining the game rules,
 * interactive drag/tap timeline practice, in-game UI legend, Classic vs. Battle,
 * and hosting/joining via QR code. Zero system emojis; pure TuneLine SVGs.
 */
(function (root) {
  "use strict";

  const STORAGE_KEY = "tuneline_tutorial_seen_v1";

  const STEPS = [
    {
      id: "basics",
      shortLabel: "Prinzip",
      title: "Schätzen & zeitlich einordnen",
      subtitle: "Baue deine eigene Zeitachse von alt nach neu – mit Musik oder Wikipedia-Headlines."
    },
    {
      id: "practice",
      shortLabel: "Übung",
      title: "Probier es selbst aus!",
      subtitle: "Ziehe die Karte in die richtige Lücke – oder tippe direkt auf eine Lücke."
    },
    {
      id: "ui",
      shortLabel: "Spielfeld",
      title: "Spielfeld & Symbole",
      subtitle: "Tippe auf einen Bereich, um jedes Element der Oberfläche zu entdecken."
    },
    {
      id: "modes",
      shortLabel: "Modi",
      title: "Klassisch vs. Battle",
      subtitle: "Zwei Spielmodi – vor jeder neuen Runde frei wählbar."
    },
    {
      id: "join",
      shortLabel: "Starten",
      title: "Hosten & Freunde einladen",
      subtitle: "Ein Gerät spielt die Musik – alle anderen spielen auf dem eigenen Handy."
    }
  ];

  const UI_CALLOUTS = [
    {
      id: "audio",
      label: "Audio",
      title: "Musik-Steuerung (Host)",
      text: "Links steuerst du die Hörprobe: Pink heißt „spielt“, Dunkel-Indigo „pausiert“. Daneben startest du den Ausschnitt neu oder überspringst einen Song."
    },
    {
      id: "timer",
      label: "Zug & Timer",
      title: "Aktiver Zug & Timer-Linie",
      text: "Die Pill zeigt, wer dran ist und wie viele Sekunden bleiben. Die bunte Linie darunter läuft ab und pulsiert in den letzten 5 Sekunden pink."
    },
    {
      id: "scoreboard",
      label: "Rangliste & Menü",
      title: "Punktestand, Vollbild & Menü",
      text: "Tippe auf die Pokal-Pill für die Rangliste. Rechts schaltest du Vollbild um oder öffnest das Raum-Menü für Wachhalte-Modus, Einladen und Hilfe."
    },
    {
      id: "bonus",
      label: "Extrapunkte",
      title: "Extra-Währung, Sicher! & Einspruch!",
      text: "Alle starten bei 0 Extra. Verdiene Extra durch Nadelöhr (≤ 2 Jahre, +1), Zuschauer-Wetten (+1), Titel/Interpret oder exaktes Jahr – und setze ab 1 Extra auf Sicher! (+1 / −1) oder ab 2 Extra auf Einspruch! (schnellster richtiger Tipp klaut)."
    }
  ];

  const DEMO_SCENARIO = {
    cards: [
      { year: 1975, era: "70er", title: "Bohemian Rhapsody", artist: "Queen", color: "#F59E0B" },
      { year: 1999, era: "90er", title: "…Baby One More Time", artist: "Britney Spears", color: "#1DC2E8" }
    ],
    mystery: {
      year: 1985,
      era: "80er",
      title: "Take On Me",
      artist: "a-ha",
      color: "#F8245B",
      correctSlot: 1
    },
    slotLabels: ["Vor 1975", "1975 – 1999", "Nach 1999"]
  };

  function evaluateDemoSlot(slotIndex) {
    const idx = Number(slotIndex);
    const valid = Number.isInteger(idx) && idx >= 0 && idx <= DEMO_SCENARIO.cards.length;
    const chosen = valid ? idx : -1;
    return {
      slotIndex: chosen,
      correctSlot: DEMO_SCENARIO.mystery.correctSlot,
      isCorrect: chosen === DEMO_SCENARIO.mystery.correctSlot,
      year: DEMO_SCENARIO.mystery.year
    };
  }

  function resolveStartStep(context) {
    if (typeof context === "number" && Number.isInteger(context)) {
      return Math.max(0, Math.min(STEPS.length - 1, context));
    }
    if (context === "game") return 2;
    if (context === "practice") return 1;
    if (context === "modes") return 3;
    return 0;
  }

  function hasSeenTutorial() {
    try {
      return !!(root.localStorage && root.localStorage.getItem(STORAGE_KEY) === "1");
    } catch (_) {
      return false;
    }
  }

  function markTutorialSeen() {
    try {
      if (root.localStorage) root.localStorage.setItem(STORAGE_KEY, "1");
    } catch (_) {}
  }

  // Inline TuneLine SVG snippets (zero system emojis)
  const SVG_CLOSE = `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;
  const SVG_HELP_ICON = `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="1.8"/><path d="M7.8 7.8a2.3 2.3 0 0 1 4.4.8c0 1.4-2.2 1.7-2.2 3.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="14.5" r="1.15" fill="#F8245B"/></svg>`;
  const SVG_CHECK = `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><path d="M3.2 8.4L6.5 11.6L12.8 4.8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const SVG_CROSS = `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><path d="M4.2 4.2L11.8 11.8M11.8 4.2L4.2 11.8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;
  const SVG_STAR = `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" aria-hidden="true"><path d="M10 2.8L12 7.25L16.85 7.77L13.23 11.05L14.23 15.82L10 13.4L5.77 15.82L6.77 11.05L3.15 7.77L8 7.25Z" fill="#FFC814" stroke="#201547" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
  const SVG_PLAY = `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" aria-hidden="true"><path d="M6.5 4.5L15.8 10L6.5 15.5Z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
  const SVG_REPLAY = `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" aria-hidden="true"><path d="M5 12.9A5.8 5.8 0 1 0 5.25 6.67" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M4.8 3.6L5.1 6.8L8.3 6.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const SVG_SKIP = `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" aria-hidden="true"><path d="M4.5 5.2L12 10L4.5 14.8Z" fill="currentColor"/><line x1="15" y1="5.2" x2="15" y2="14.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;
  const SVG_TROPHY = `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" aria-hidden="true"><path d="M6 5H3.8a1.8 1.8 0 0 0 0 3.6H6M14 5h2.2a1.8 1.8 0 0 1 0 3.6H14" stroke="#201547" stroke-width="1.6" stroke-linecap="round"/><path d="M6 3.5h8v5a4 4 0 0 1-8 0z" fill="#FFC814" stroke="#201547" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 12.5v3.3M6.8 16.2h6.4" stroke="#201547" stroke-width="1.8" stroke-linecap="round"/></svg>`;
  const SVG_FULLSCREEN = `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" aria-hidden="true"><path d="M4 8V4h4M12 4h4v4M16 12v4h-4M8 16H4v-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const SVG_MENU = `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" aria-hidden="true"><line x1="4" y1="5.5" x2="16" y2="5.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="4" y1="10" x2="16" y2="10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="4" y1="14.5" x2="16" y2="14.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
  const SVG_DRAG = `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><rect x="2.5" y="4.5" width="7.5" height="11" rx="2" fill="#FFF0F4" stroke="#201547" stroke-width="1.6"/><circle cx="6.25" cy="10" r="1.4" fill="#F8245B"/><path d="M11.5 10h6M14.8 7l3 3-3 3" stroke="#F8245B" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  const SVG_BASICS_HERO = `
    <svg viewBox="0 0 320 176" class="tl-tut-hero-svg" role="img" aria-label="Beispiel einer TuneLine Musik-Zeitachse">
      <defs>
        <linearGradient id="tl-tut-wave" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#6E1B8E" />
          <stop offset="50%" stop-color="#1DC2E8" />
          <stop offset="100%" stop-color="#F8245B" />
        </linearGradient>
      </defs>
      <path d="M 16 106 Q 68 84 120 106 T 224 106 T 304 96" fill="none" stroke="url(#tl-tut-wave)" stroke-width="5" stroke-linecap="round" opacity="0.28" />
      <!-- Card 1978 -->
      <g transform="translate(22, 62)">
        <rect width="74" height="96" rx="14" fill="#F59E0B" stroke="#FFFFFF" stroke-width="3.5" />
        <rect x="8" y="8" width="32" height="14" rx="7" fill="rgba(255,255,255,0.28)" />
        <text x="24" y="18" text-anchor="middle" font-size="8.5" font-weight="800" fill="#FFFFFF">70er</text>
        <text x="37" y="54" text-anchor="middle" font-size="20" font-weight="900" fill="#FFFFFF">1978</text>
        <rect x="8" y="66" width="58" height="22" rx="7" fill="rgba(32,21,71,0.22)" />
        <rect x="14" y="72" width="36" height="4" rx="2" fill="#FFFFFF" opacity="0.9" />
        <rect x="14" y="79" width="24" height="3.5" rx="1.75" fill="#FFFFFF" opacity="0.65" />
      </g>
      <!-- Target Mystery Card dropping into middle -->
      <g transform="translate(116, 12)">
        <rect x="4" y="96" width="80" height="58" rx="13" fill="rgba(29,194,232,0.10)" stroke="#1DC2E8" stroke-width="2" stroke-dasharray="5 4" />
        <path d="M 44 82 V 104 M 37 97 L 44 105 L 51 97" fill="none" stroke="#1DC2E8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        <g transform="rotate(-4 44 40)">
          <rect x="8" y="2" width="72" height="78" rx="14" fill="#2A1459" stroke="#FFFFFF" stroke-width="3.5" />
          <path d="M 12 40 Q 28 28 44 40 T 76 40" fill="none" stroke="#F8245B" stroke-width="3" opacity="0.85" />
          <path d="M 12 44 Q 28 32 44 44 T 76 44" fill="none" stroke="#1DC2E8" stroke-width="3" opacity="0.9" />
          <circle cx="44" cy="40" r="19" fill="#FFFFFF" stroke="#201547" stroke-width="3" />
          <path d="M 40.5 36 C 40.5 32.5 47.5 32.5 47.5 36.5 C 47.5 39 44 39.5 44 42.5" fill="none" stroke="#201547" stroke-width="2.8" stroke-linecap="round" />
          <circle cx="44" cy="47.5" r="2" fill="#F8245B" />
        </g>
      </g>
      <!-- Card 2016 -->
      <g transform="translate(224, 62)">
        <rect width="74" height="96" rx="14" fill="#10B981" stroke="#FFFFFF" stroke-width="3.5" />
        <rect x="8" y="8" width="38" height="14" rx="7" fill="rgba(255,255,255,0.28)" />
        <text x="27" y="18" text-anchor="middle" font-size="8.5" font-weight="800" fill="#FFFFFF">2010er</text>
        <text x="37" y="54" text-anchor="middle" font-size="20" font-weight="900" fill="#FFFFFF">2016</text>
        <rect x="8" y="66" width="58" height="22" rx="7" fill="rgba(32,21,71,0.22)" />
        <rect x="14" y="72" width="40" height="4" rx="2" fill="#FFFFFF" opacity="0.9" />
        <rect x="14" y="79" width="28" height="3.5" rx="1.75" fill="#FFFFFF" opacity="0.65" />
      </g>
    </svg>
  `;

  const SVG_MINI_MYSTERY = `
    <svg viewBox="0 0 120 92" class="tl-tut-demo-svg" aria-hidden="true">
      <path d="M 4 42 Q 30 24 60 42 T 116 42" fill="none" stroke="#F8245B" stroke-width="4" stroke-linecap="round" opacity="0.88" />
      <path d="M 4 48 Q 30 30 60 48 T 116 48" fill="none" stroke="#1DC2E8" stroke-width="4" stroke-linecap="round" opacity="0.92" />
      <path d="M 4 54 Q 30 36 60 54 T 116 54" fill="none" stroke="#FFC814" stroke-width="4" stroke-linecap="round" opacity="0.92" />
      <circle cx="60" cy="46" r="29" fill="none" stroke="#FFC814" stroke-width="2.6" stroke-dasharray="16 10" stroke-linecap="round" />
      <circle cx="60" cy="46" r="23" fill="#FFFFFF" stroke="#201547" stroke-width="3" />
      <circle cx="60" cy="46" r="11" fill="#FFFFFF" stroke="#201547" stroke-width="2.4" />
      <path d="M 56.5 42.5 C 56.5 39.2 63.5 39.2 63.5 43 C 63.5 45.2 60 45.8 60 48.5" fill="none" stroke="#201547" stroke-width="2.8" stroke-linecap="round" />
      <circle cx="60" cy="52.8" r="1.8" fill="#F8245B" />
    </svg>
  `;

  const SVG_JOIN_STEPS = [
    `<svg viewBox="0 0 40 40" width="38" height="38" fill="none" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#FFF0F4"/><circle cx="17" cy="23" r="8" fill="#FFFFFF" stroke="#201547" stroke-width="2"/><path d="M15.3 20.2L20.5 23L15.3 25.8Z" fill="#F8245B"/><path d="M21 12a9 9 0 0 1 9 9" stroke="#1DC2E8" stroke-width="2.2" stroke-linecap="round"/><path d="M21 8a13 13 0 0 1 13 13" stroke="#6E1B8E" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    `<svg viewBox="0 0 40 40" width="38" height="38" fill="none" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#EEF9FD"/><path d="M10 15v-3a2 2 0 0 1 2-2h3M25 10h3a2 2 0 0 1 2 2v3M30 25v3a2 2 0 0 1-2 2h-3M15 30h-3a2 2 0 0 1-2-2v-3" stroke="#201547" stroke-width="2" stroke-linecap="round"/><rect x="13" y="13" width="5.5" height="5.5" rx="1.2" fill="#1DC2E8" stroke="#201547" stroke-width="1.4"/><rect x="21.5" y="13" width="5.5" height="5.5" rx="1.2" fill="#F8245B" stroke="#201547" stroke-width="1.4"/><rect x="13" y="21.5" width="5.5" height="5.5" rx="1.2" fill="#FFC814" stroke="#201547" stroke-width="1.4"/><circle cx="24.2" cy="24.2" r="2.2" fill="#201547"/></svg>`,
    `<svg viewBox="0 0 40 40" width="38" height="38" fill="none" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#F4F1FA"/><path d="M16 26.5V13l11-2.5V24" stroke="#201547" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="13.5" cy="26.8" r="3.2" fill="#F8245B" stroke="#201547" stroke-width="1.8"/><circle cx="24.5" cy="24.2" r="3.2" fill="#FFC814" stroke="#201547" stroke-width="1.8"/></svg>`
  ];

  // Controller state
  let isOpen = false;
  let currentStep = 0;
  let activeUiCallout = "audio";
  let returnFocusEl = null;
  let onSeenCallback = null;
  let demoState = createFreshDemoState();
  let demoDragActive = false;
  let demoDragGhost = null;
  let swipeStart = null;
  let openingAnimTimer = null;
  let shellRefs = null;
  let step1Refs = null;
  let step2Refs = null;

  function createFreshDemoState() {
    return {
      status: "idle", // "idle" | "revealed"
      hoveredSlot: null,
      chosenSlot: null,
      isCorrect: false,
      bonusTitle: false,
      bonusArtist: false
    };
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "className") node.className = v;
      else if (k === "text") node.textContent = v;
      else if (k === "html") node.innerHTML = v;
      else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
      else node.setAttribute(k, v === true ? "" : String(v));
    }
    for (const child of Array.isArray(children) ? children : [children]) {
      if (child === null || child === undefined || child === false) continue;
      node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    }
    return node;
  }

  function clearOpeningTimer() {
    if (openingAnimTimer !== null) {
      clearTimeout(openingAnimTimer);
      openingAnimTimer = null;
    }
  }

  function ensureOverlay() {
    let overlay = document.getElementById("tlTutorialOverlay");
    if (!overlay) {
      overlay = el("div", {
        id: "tlTutorialOverlay",
        className: "tl-tut-overlay hidden",
        role: "dialog",
        "aria-modal": "true",
        "aria-labelledby": "tlTutorialHeading"
      });
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) close();
      });
      overlay.addEventListener("animationend", (e) => {
        if (e.target === overlay || (shellRefs && e.target === shellRefs.sheet)) {
          overlay.classList.remove("is-opening");
          clearOpeningTimer();
        }
      });
      document.body.appendChild(overlay);
      shellRefs = null;
    }
    return overlay;
  }

  function ensureShell() {
    const overlay = ensureOverlay();
    if (shellRefs && shellRefs.sheet && shellRefs.sheet.parentNode === overlay) {
      return shellRefs;
    }

    overlay.innerHTML = "";

    const kicker = el("span", { id: "tlTutorialKicker", className: "tl-tut-kicker" });
    const title = el("h2", { id: "tlTutorialHeading", className: "tl-tut-title" });
    const subtitle = el("p", { id: "tlTutorialSubtitle", className: "tl-tut-subtitle" });
    const closeBtn = el("button", {
      id: "tlTutorialCloseBtn",
      type: "button",
      className: "tl-tut-close-btn",
      "aria-label": "Tutorial schließen",
      html: SVG_CLOSE,
      onclick: () => close()
    });

    const header = el("header", { className: "tl-tut-header" }, [
      el("div", { className: "tl-tut-header-copy" }, [kicker, title, subtitle]),
      closeBtn
    ]);

    const stepPills = STEPS.map((s, idx) => el("button", {
      type: "button",
      className: "tl-tut-step-pill",
      text: s.shortLabel,
      onclick: () => goToStep(idx)
    }));
    const stepNav = el("nav", {
      id: "tlTutorialStepNav",
      className: "tl-tut-step-pills",
      "aria-label": "Tutorial-Kapitel"
    }, stepPills);

    const body = el("div", { id: "tutorial-body", className: "tl-tut-body" });

    // Touch swipe navigation on body (disabled while actively dragging demo card)
    body.addEventListener("touchstart", (e) => {
      if (demoDragActive || !e.touches || e.touches.length !== 1) return;
      if (e.target && e.target.closest && e.target.closest("#tlTutDemoCard")) return;
      swipeStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }, { passive: true });

    body.addEventListener("touchend", (e) => {
      if (!swipeStart || demoDragActive || !e.changedTouches || !e.changedTouches.length) {
        swipeStart = null;
        return;
      }
      const dx = e.changedTouches[0].clientX - swipeStart.x;
      const dy = e.changedTouches[0].clientY - swipeStart.y;
      swipeStart = null;
      if (Math.abs(dx) >= 56 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        if (dx < 0 && currentStep < STEPS.length - 1) goToStep(currentStep + 1);
        else if (dx > 0 && currentStep > 0) goToStep(currentStep - 1);
      }
    }, { passive: true });

    const backBtn = el("button", {
      id: "tlTutorialBackBtn",
      type: "button",
      className: "tl-tut-btn tl-tut-btn-ghost",
      text: "Zurück",
      onclick: () => goToStep(currentStep - 1)
    });

    const dots = STEPS.map(() => el("span", { className: "tl-tut-dot" }));

    const nextBtn = el("button", {
      id: "tlTutorialNextBtn",
      type: "button",
      className: "tl-tut-btn tl-tut-btn-primary",
      onclick: () => {
        if (currentStep === STEPS.length - 1) close();
        else goToStep(currentStep + 1);
      }
    });

    const footer = el("footer", { className: "tl-tut-footer" }, [
      backBtn,
      el("div", { className: "tl-tut-dots", "aria-hidden": "true" }, dots),
      nextBtn
    ]);

    const sheet = el("div", { className: "tl-tut-sheet" }, [header, stepNav, body, footer]);
    overlay.appendChild(sheet);

    shellRefs = {
      overlay,
      sheet,
      kicker,
      title,
      subtitle,
      closeBtn,
      stepPills,
      body,
      backBtn,
      dots,
      nextBtn
    };
    return shellRefs;
  }

  function cleanupDemoGhost() {
    demoDragActive = false;
    if (demoDragGhost && demoDragGhost.parentNode) {
      demoDragGhost.parentNode.removeChild(demoDragGhost);
    }
    demoDragGhost = null;
  }

  function handleKeyDown(e) {
    if (!isOpen) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowRight") {
      if (currentStep < STEPS.length - 1) {
        e.preventDefault();
        goToStep(currentStep + 1);
      }
    } else if (e.key === "ArrowLeft") {
      if (currentStep > 0) {
        e.preventDefault();
        goToStep(currentStep - 1);
      }
    }
  }

  function goToStep(stepIdx) {
    const next = Math.max(0, Math.min(STEPS.length - 1, stepIdx));
    if (next === currentStep && isOpen) return;
    cleanupDemoGhost();
    currentStep = next;
    if (currentStep === 1) {
      demoState = createFreshDemoState();
    }
    updateStepView(true);
  }

  function submitDemoSlot(slotIdx) {
    const res = evaluateDemoSlot(slotIdx);
    if (res.slotIndex < 0) return;
    demoState.status = "revealed";
    demoState.hoveredSlot = null;
    demoState.chosenSlot = res.slotIndex;
    demoState.isCorrect = res.isCorrect;
    demoState.bonusTitle = false;
    demoState.bonusArtist = false;
    if (step1Refs && step1Refs.stage) {
      renderDemoStageContent(step1Refs.stage);
    } else {
      updateStepView(false);
    }
  }

  function renderStep0Basics() {
    const visual = el("div", { className: "tl-tut-stage-card tl-tut-basics-stage" }, [
      el("div", { html: SVG_BASICS_HERO }),
      el("div", { className: "tl-tut-stage-caption", text: "Von links (älter) nach rechts (neuer) sortieren" })
    ]);

    const points = [
      { badge: "1", color: "pink", title: "Startkarte", body: "Alle starten mit 1 offenen Karte (Musik oder Headline). Das früheste Jahr beginnt." },
      { badge: "2", color: "cyan", title: "Raten & einsortieren", body: "Ziehe die verdeckte Karte vor, zwischen oder nach deine vorhandenen Karten." },
      { badge: "3", color: "green", title: "Treffer behalten", body: "Stimmt das Jahr, bleibt die Karte liegen. Wer zuerst das Ziel erreicht, gewinnt!" }
    ];

    const icons = root.TuneLinePressIcons || null;
    const needleSvg = icons && icons.SVG_NEEDLE
      ? icons.SVG_NEEDLE
      : `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><line x1="2.4" y1="10" x2="17.6" y2="10" stroke="#1DC2E8" stroke-width="1.9" stroke-linecap="round"/><line x1="5.8" y1="4.2" x2="5.8" y2="15.8" stroke="#201547" stroke-width="2.1" stroke-linecap="round"/><line x1="14.2" y1="4.2" x2="14.2" y2="15.8" stroke="#201547" stroke-width="2.1" stroke-linecap="round"/><circle cx="10" cy="10" r="2.7" fill="#FFC814" stroke="#201547" stroke-width="1.6"/></svg>`;
    const sureSvg = icons && icons.SVG_SURE_CHIP
      ? icons.SVG_SURE_CHIP
      : `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><polygon points="10,2.4 17.2,10 10,17.6 2.8,10" fill="#F8245B" stroke="#201547" stroke-width="1.7" stroke-linejoin="round"/><polyline points="6.2,10 10,6.2 13.8,10" fill="none" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

    const bonusMechanics = el("div", { className: "tl-tut-bonus-strip" }, [
      el("div", { className: "tl-tut-bonus-mini" }, [
        el("span", { className: "tl-tut-bonus-mini-ic", "aria-hidden": "true", html: needleSvg }),
        el("div", { className: "tl-tut-bonus-mini-copy" }, [
          el("strong", { text: "Nadelöhr (+1)" }),
          el("span", { text: "Treffer zwischen zwei Karten mit ≤ 2 Jahren Abstand bringen automatisch +1 Extra." })
        ])
      ]),
      el("div", { className: "tl-tut-bonus-mini" }, [
        el("span", { className: "tl-tut-bonus-mini-ic", "aria-hidden": "true", html: sureSvg }),
        el("div", { className: "tl-tut-bonus-mini-copy" }, [
          el("strong", { text: "Sicher! (ab 1) & Einspruch! (ab 2 Extra)" }),
          el("span", { text: "Start bei 0 Extra. Ab 1 Extra setzt du auf Sicher! (+1 / −1); ab 2 Extra klaut der schnellste richtige Einspruch! eine verfehlte Karte." })
        ])
      ])
    ]);

    const copy = el("div", { className: "tl-tut-copy-col" }, [
      el("ul", { className: "tl-tut-point-list" }, points.map((pt) =>
        el("li", { className: "tl-tut-point" }, [
          el("span", { className: `tl-tut-num-badge is-${pt.color}`, text: pt.badge }),
          el("div", { className: "tl-tut-point-text" }, [
            el("strong", { text: pt.title }),
            el("span", { text: pt.body })
          ])
        ])
      )),
      bonusMechanics
    ]);

    return el("div", { className: "tl-tut-grid" }, [visual, copy]);
  }

  function attachDemoDrag(cardEl, stageEl) {
    cardEl.addEventListener("pointerdown", (e) => {
      if (demoState.status !== "idle") return;
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      demoDragActive = true;
      cardEl.classList.add("is-dragging");

      const ghost = el("div", { className: "tl-tut-drag-ghost" }, [
        el("div", { className: "tl-tut-demo-mystery-card is-ghost" }, [
          el("div", { html: SVG_MINI_MYSTERY }),
          el("span", { className: "tl-tut-demo-pill", text: "1985?" })
        ])
      ]);
      document.body.appendChild(ghost);
      demoDragGhost = ghost;

      let hoveredIdx = null;
      const slots = Array.from(stageEl.querySelectorAll(".tl-tut-demo-slot"));

      const updateGhostPos = (cx, cy) => {
        ghost.style.transform = `translate3d(${cx - 46}px, ${cy - 54}px, 0)`;
      };

      const findHitSlot = (cx, cy) => {
        let bestIdx = null;
        let bestDist = Infinity;
        for (const s of slots) {
          const r = s.getBoundingClientRect();
          const pad = 26;
          if (cx >= r.left - pad && cx <= r.right + pad && cy >= r.top - pad && cy <= r.bottom + pad) {
            const dist = Math.hypot(cx - (r.left + r.width / 2), cy - (r.top + r.height / 2));
            if (dist < bestDist) {
              bestDist = dist;
              bestIdx = Number(s.dataset.slotIndex);
            }
          }
        }
        return bestIdx;
      };

      const setHovered = (idx) => {
        if (hoveredIdx === idx) return;
        hoveredIdx = idx;
        slots.forEach((s) => {
          s.classList.toggle("is-hover", Number(s.dataset.slotIndex) === idx);
        });
      };

      updateGhostPos(e.clientX, e.clientY);

      const onMove = (ev) => {
        ev.preventDefault();
        updateGhostPos(ev.clientX, ev.clientY);
        setHovered(findHitSlot(ev.clientX, ev.clientY));
      };

      const onEnd = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onEnd);
        window.removeEventListener("pointercancel", onEnd);
        cardEl.classList.remove("is-dragging");
        const dropTarget = hoveredIdx;
        cleanupDemoGhost();
        if (dropTarget !== null) {
          submitDemoSlot(dropTarget);
        } else {
          slots.forEach((s) => s.classList.remove("is-hover"));
        }
      };

      window.addEventListener("pointermove", onMove, { passive: false });
      window.addEventListener("pointerup", onEnd);
      window.addEventListener("pointercancel", onEnd);
    });
  }

  function updateStep1BonusUi() {
    if (!step1Refs) return;
    const bonusTotal =
      (demoState.bonusTitle ? 1 : 0) +
      (demoState.bonusArtist ? 1 : 0) +
      (demoState.bonusTitle && demoState.bonusArtist ? 1 : 0);

    if (step1Refs.bonusTextEl) {
      step1Refs.bonusTextEl.textContent = bonusTotal > 0
        ? `Extrapunkte-Vorschau: +${bonusTotal}`
        : "Extrapunkte testen (antippen):";
    }
    if (step1Refs.titlePill) {
      step1Refs.titlePill.classList.toggle("active", demoState.bonusTitle);
      step1Refs.titlePill.setAttribute("aria-pressed", demoState.bonusTitle ? "true" : "false");
      if (step1Refs.titleCircle) step1Refs.titleCircle.innerHTML = demoState.bonusTitle ? SVG_CHECK : "";
    }
    if (step1Refs.artistPill) {
      step1Refs.artistPill.classList.toggle("active", demoState.bonusArtist);
      step1Refs.artistPill.setAttribute("aria-pressed", demoState.bonusArtist ? "true" : "false");
      if (step1Refs.artistCircle) step1Refs.artistCircle.innerHTML = demoState.bonusArtist ? SVG_CHECK : "";
    }
  }

  function renderDemoStageContent(stage) {
    stage.innerHTML = "";

    if (demoState.status === "idle") {
      const mysteryCard = el("div", {
        id: "tlTutDemoCard",
        className: "tl-tut-demo-mystery-card",
        role: "button",
        tabindex: "0",
        "aria-label": "Beispielkarte Take On Me von a-ha ziehen"
      }, [
        el("div", { html: SVG_MINI_MYSTERY }),
        el("span", { className: "tl-tut-demo-pill", text: "Ziehen" })
      ]);

      const songHint = el("div", { className: "tl-tut-demo-song-chip" }, [
        el("span", { className: "tl-tut-demo-drag-ic", html: SVG_DRAG }),
        el("div", {}, [
          el("strong", { text: "Beispiel-Song: „Take On Me“" }),
          el("span", { text: "a-ha · Wann erschien der Hit?" })
        ])
      ]);

      const topRow = el("div", { className: "tl-tut-demo-top" }, [mysteryCard, songHint]);

      const makeSlot = (slotIdx) => el("button", {
        type: "button",
        className: "tl-tut-demo-slot",
        "data-slot-index": String(slotIdx),
        "aria-label": `In Lücke ${DEMO_SCENARIO.slotLabels[slotIdx]} einordnen`,
        onclick: () => submitDemoSlot(slotIdx)
      }, [
        el("span", { className: "tl-tut-demo-slot-arrow", text: "↓" }),
        el("span", { className: "tl-tut-demo-slot-label", text: DEMO_SCENARIO.slotLabels[slotIdx] })
      ]);

      const makeEraCard = (c) => el("div", {
        className: "tl-tut-demo-era",
        style: `background: linear-gradient(155deg, ${c.color}, #201547);`
      }, [
        el("span", { className: "tl-tut-demo-era-pill", text: c.era }),
        el("strong", { className: "tl-tut-demo-era-year", text: String(c.year) }),
        el("span", { className: "tl-tut-demo-era-title", text: c.artist })
      ]);

      const track = el("div", { className: "tl-tut-demo-track" }, [
        makeSlot(0),
        makeEraCard(DEMO_SCENARIO.cards[0]),
        makeSlot(1),
        makeEraCard(DEMO_SCENARIO.cards[1]),
        makeSlot(2)
      ]);

      stage.appendChild(topRow);
      stage.appendChild(track);
      attachDemoDrag(mysteryCard, stage);
      step1Refs = { stage };
    } else {
      const m = DEMO_SCENARIO.mystery;
      const isOk = demoState.isCorrect;

      const stamp = el("div", {
        className: "tl-tut-demo-stamp " + (isOk ? "is-correct" : "is-wrong")
      }, [
        el("span", { className: "tl-tut-stamp-ic", html: isOk ? SVG_CHECK : SVG_CROSS }),
        el("span", { text: isOk ? "RICHTIG!" : "DANEBEN" })
      ]);

      const revealedCard = el("div", { className: "tl-tut-demo-reveal-wrap" }, [
        stamp,
        el("div", {
          className: "tl-tut-demo-era is-revealed",
          style: `background: linear-gradient(155deg, ${m.color}, #9B1239);`
        }, [
          el("span", { className: "tl-tut-demo-era-pill", text: m.era }),
          el("strong", { className: "tl-tut-demo-era-year", text: String(m.year) }),
          el("span", { className: "tl-tut-demo-era-title", text: `${m.title} · ${m.artist}` })
        ])
      ]);

      const bonusTextEl = el("span", { id: "tlTutDemoBonusText" });
      const titleCircle = el("span", { className: "tl-tut-bonus-circle" });
      const titlePill = el("button", {
        type: "button",
        className: "tl-tut-bonus-pill",
        "aria-pressed": "false",
        onclick: () => {
          demoState.bonusTitle = !demoState.bonusTitle;
          updateStep1BonusUi();
        }
      }, [titleCircle, el("span", { text: "Titel (+1)" })]);

      const artistCircle = el("span", { className: "tl-tut-bonus-circle" });
      const artistPill = el("button", {
        type: "button",
        className: "tl-tut-bonus-pill",
        "aria-pressed": "false",
        onclick: () => {
          demoState.bonusArtist = !demoState.bonusArtist;
          updateStep1BonusUi();
        }
      }, [artistCircle, el("span", { text: "Interpret (+1)" })]);

      const bonusRow = el("div", { className: "tl-tut-demo-bonus" }, [
        el("div", { className: "tl-tut-demo-bonus-head" }, [
          el("span", { html: SVG_STAR }),
          bonusTextEl
        ]),
        el("div", { className: "tl-tut-demo-bonus-pills" }, [titlePill, artistPill])
      ]);

      const feedback = el("div", { className: "tl-tut-demo-result" }, [
        el("p", {
          className: "tl-tut-demo-result-text",
          text: isOk
            ? "Volltreffer! „Take On Me“ erschien 1985 – genau zwischen 1975 und 1999."
            : "Knapp daneben: „Take On Me“ erschien 1985 und gehört in die Lücke „1975 – 1999“."
        }),
        bonusRow,
        el("button", {
          type: "button",
          className: "tl-tut-retry-btn",
          text: "Nochmal probieren",
          onclick: () => {
            demoState = createFreshDemoState();
            renderDemoStageContent(stage);
          }
        })
      ]);

      stage.appendChild(el("div", { className: "tl-tut-demo-revealed-layout" }, [revealedCard, feedback]));
      step1Refs = { stage, bonusTextEl, titlePill, titleCircle, artistPill, artistCircle };
      updateStep1BonusUi();
    }
  }

  function renderStep1Practice() {
    const stage = el("div", { className: "tl-tut-stage-card tl-tut-demo-stage" });
    renderDemoStageContent(stage);

    const copy = el("div", { className: "tl-tut-copy-col" }, [
      el("div", { className: "tl-tut-tip-box" }, [
        el("strong", { text: "Ziehen oder tippen – beides klappt" }),
        el("p", { text: "Halte im Spiel die verdeckte Karte gedrückt und ziehe sie zwischen deine Karten. Alternativ kannst du auch einfach eine Lücke antippen und unten bestätigen." })
      ]),
      el("div", { className: "tl-tut-tip-box is-soft" }, [
        el("strong", { text: "Tipp: Doppelter Bonus" }),
        el("p", { text: "Kennst du Titel und Interpret? Beides zusammen bringt dir im Klassisch-Modus direkt +3 Extrapunkte." })
      ])
    ]);

    return el("div", { className: "tl-tut-grid" }, [stage, copy]);
  }

  function updateStep2CalloutUi() {
    if (!step2Refs) return;
    const active = UI_CALLOUTS.find((c) => c.id === activeUiCallout) || UI_CALLOUTS[0];

    step2Refs.hotspots.forEach(({ id, node }) => {
      node.classList.toggle("is-active", id === active.id);
    });
    step2Refs.chips.forEach(({ id, node }) => {
      const isSelected = id === active.id;
      node.classList.toggle("active", isSelected);
      node.setAttribute("aria-selected", isSelected ? "true" : "false");
    });
    if (step2Refs.detailTitle) step2Refs.detailTitle.textContent = active.title;
    if (step2Refs.detailText) step2Refs.detailText.textContent = active.text;
  }

  function renderStep2UiLegend() {
    const selectCallout = (id) => {
      if (activeUiCallout === id) return;
      activeUiCallout = id;
      updateStep2CalloutUi();
    };

    const audioBtn = el("button", {
      type: "button",
      className: "tl-tut-hotspot tl-tut-mock-audio",
      "aria-label": "Audio-Steuerung erklären",
      onclick: () => selectCallout("audio")
    }, [
      el("span", { className: "tl-tut-mock-circle is-pink", html: SVG_PLAY }),
      el("span", { className: "tl-tut-mock-circle", html: SVG_REPLAY }),
      el("span", { className: "tl-tut-mock-circle", html: SVG_SKIP })
    ]);

    const turnBtn = el("button", {
      type: "button",
      className: "tl-tut-hotspot tl-tut-mock-turn",
      "aria-label": "Zug-Status und Timer erklären",
      onclick: () => selectCallout("timer")
    }, [
      el("span", { className: "tl-tut-mock-turn-dot" }),
      el("span", { text: "Du bist dran · 24s" })
    ]);

    const rightBtn = el("button", {
      type: "button",
      className: "tl-tut-hotspot tl-tut-mock-right",
      "aria-label": "Rangliste, Vollbild und Menü erklären",
      onclick: () => selectCallout("scoreboard")
    }, [
      el("span", { className: "tl-tut-mock-pill" }, [
        el("span", { html: SVG_TROPHY }),
        el("span", { text: "#1 · 4 K." })
      ]),
      el("span", { className: "tl-tut-mock-circle", html: SVG_FULLSCREEN }),
      el("span", { className: "tl-tut-mock-circle", html: SVG_MENU })
    ]);

    const timerBtn = el("button", {
      type: "button",
      className: "tl-tut-mock-timer-track",
      "aria-label": "Timer-Linie erklären",
      onclick: () => selectCallout("timer")
    }, [
      el("span", { className: "tl-tut-mock-timer-fill" })
    ]);

    const bonusBtn = el("button", {
      type: "button",
      className: "tl-tut-hotspot tl-tut-mock-bonus",
      "aria-label": "Extrapunkte erklären",
      onclick: () => selectCallout("bonus")
    }, [
      el("span", { className: "tl-tut-mock-bonus-label" }, [
        el("span", { html: SVG_STAR }),
        el("span", { text: "Extrapunkte" })
      ]),
      el("span", { className: "tl-tut-mock-bonus-chip is-on" }, [
        el("span", { className: "tl-tut-bonus-circle", html: SVG_CHECK }),
        el("span", { text: "Titel (+1)" })
      ]),
      el("span", { className: "tl-tut-mock-bonus-chip" }, [
        el("span", { className: "tl-tut-bonus-circle" }),
        el("span", { text: "Interpret (+1)" })
      ])
    ]);

    const preview = el("div", { className: "tl-tut-stage-card tl-tut-ui-stage" }, [
      el("div", { className: "tl-tut-mock-topbar" }, [
        el("div", { className: "tl-tut-mock-topbar-row" }, [audioBtn, turnBtn, rightBtn]),
        timerBtn
      ]),
      bonusBtn
    ]);

    const chipEntries = UI_CALLOUTS.map((c) => {
      const node = el("button", {
        type: "button",
        role: "tab",
        "aria-selected": "false",
        className: "tl-tut-callout-chip",
        text: c.label,
        onclick: () => selectCallout(c.id)
      });
      return { id: c.id, node };
    });

    const chips = el("div", { className: "tl-tut-callout-chips", role: "tablist", "aria-label": "UI-Bereiche" },
      chipEntries.map((entry) => entry.node)
    );

    const detailTitle = el("strong");
    const detailText = el("p");
    const detail = el("div", { className: "tl-tut-callout-detail", "aria-live": "polite" }, [
      detailTitle,
      detailText
    ]);

    step2Refs = {
      hotspots: [
        { id: "audio", node: audioBtn },
        { id: "timer", node: turnBtn },
        { id: "timer", node: timerBtn },
        { id: "scoreboard", node: rightBtn },
        { id: "bonus", node: bonusBtn }
      ],
      chips: chipEntries,
      detailTitle,
      detailText
    };
    updateStep2CalloutUi();

    return el("div", { className: "tl-tut-grid" }, [
      preview,
      el("div", { className: "tl-tut-copy-col" }, [chips, detail])
    ]);
  }

  function renderStep3Modes() {
    const modeSel = root.TuneLineModeSelection;
    const classicInfo = modeSel && typeof modeSel.getModeInfo === "function" ? modeSel.getModeInfo("CLASSIC") : null;
    const battleInfo = modeSel && typeof modeSel.getModeInfo === "function" ? modeSel.getModeInfo("BATTLE") : null;

    const classicIcon = classicInfo && classicInfo.miniIcon
      ? classicInfo.miniIcon
      : `<svg viewBox="0 0 28 28" width="28" height="28" fill="none" aria-hidden="true"><rect width="28" height="28" rx="8" fill="#FFF0F4"/><circle cx="14" cy="14" r="6" fill="#F8245B"/></svg>`;
    const battleIcon = battleInfo && battleInfo.miniIcon
      ? battleInfo.miniIcon
      : `<svg viewBox="0 0 28 28" width="28" height="28" fill="none" aria-hidden="true"><rect width="28" height="28" rx="8" fill="#F5EEF8"/><path d="M15 6L9 15h5l-1 7 6-9h-5z" fill="#6E1B8E"/></svg>`;

    const cards = el("div", { className: "tl-tut-modes-grid" }, [
      el("article", { className: "tl-tut-mode-card is-classic" }, [
        el("div", { className: "tl-tut-mode-head" }, [
          el("span", { className: "tl-tut-mode-icon", html: classicIcon }),
          el("div", {}, [
            el("span", { className: "tl-tut-mode-tag is-classic", text: "Reihum" }),
            el("h3", { text: "Klassisch" })
          ])
        ]),
        el("ul", { className: "tl-tut-mode-list" }, [
          el("li", { text: "Jeder baut an seiner eigenen Zeitachse – Mitspieler wetten gratis auf +1 Extra." }),
          el("li", { text: "Ab 2 Extra kannst du per Einspruch! geheim eine andere Lücke auf der aktiven Zeitachse wählen und klauen." }),
          el("li", { text: "Titel & Interpret (Musik) oder exaktes Jahr (Headlines) bringen weitere Extra-Sterne." })
        ])
      ]),
      el("article", { className: "tl-tut-mode-card is-battle" }, [
        el("div", { className: "tl-tut-mode-head" }, [
          el("span", { className: "tl-tut-mode-icon", html: battleIcon }),
          el("div", {}, [
            el("span", { className: "tl-tut-mode-tag is-battle", text: "Gleichzeitig" }),
            el("h3", { text: "Battle" })
          ])
        ]),
        el("ul", { className: "tl-tut-mode-list" }, [
          el("li", { text: "Alle starten mit derselben Karte und hören denselben Song gleichzeitig." }),
          el("li", { text: "Du kannst deine gelegte Karte verschieben, bis alle eingeloggt sind." }),
          el("li", { text: "Die schnellsten richtigen Tipps kassieren Speed-Bonus-Sterne." })
        ])
      ])
    ]);

    const icons = root.TuneLinePressIcons || null;
    const specialFeatureSvg = icons && icons.SVG_BATTLE_GUESS_FEATURE ? icons.SVG_BATTLE_GUESS_FEATURE : "";
    const specialCard = el("article", { className: "tl-tut-special-card rule-feature-card is-selected" }, [
      specialFeatureSvg
        ? el("div", { className: "tl-tut-special-art", "aria-hidden": "true", html: specialFeatureSvg })
        : null,
      el("div", { className: "tl-tut-special-copy" }, [
        el("span", { className: "tl-tut-mode-tag is-special", text: "Sonderrunde · Battle & Klassisch" }),
        el("h3", { text: "Jahr raten (±2 Jahre)" }),
        el("p", {
          text: "Taucht zufällig mitten im Spiel auf (im Klassisch-Modus fair zwischen vollen Runden): Alle schieben gleichzeitig den Jahres-Slider. Bis ±2 Jahre gibt es die Karte automatisch in die Zeitachse – ein exakter ±0-Treffer belohnt zusätzlich mit +1 Extra!"
        })
      ])
    ]);

    const objectionFeatureSvg = icons && icons.SVG_FEATURE_OBJECTION ? icons.SVG_FEATURE_OBJECTION : "";
    const objectionCard = el("article", { className: "tl-tut-objection-card rule-feature-card is-selected" }, [
      objectionFeatureSvg
        ? el("div", { className: "tl-tut-objection-art", "aria-hidden": "true", html: objectionFeatureSvg })
        : null,
      el("div", { className: "tl-tut-objection-copy" }, [
        el("span", { className: "tl-tut-mode-tag is-objection", text: "Einspruch! · Klassisch-Modus" }),
        el("h3", { text: "Einspruch! – Karten klauen" }),
        el("p", {
          className: "tl-tut-objection-lead",
          text: "Glaubst du, dass dein Mitspieler gerade falsch liegt? Dann schnapp dir seine Karte!"
        }),
        el("ul", { className: "tl-tut-mode-list" }, [
          el("li", { text: "5-Sekunden-Fenster: Sobald der aktive Spieler ablegt, öffnet sich kurz das Einspruch-Fenster – falls jemand mindestens 2 Extra hat. Ein Tipp auf Einspruch! verlängert die Zeit einmalig auf mindestens 8 Sekunden." }),
          el("li", { text: "2 Extra & geheim verschieben: Wähle geheim eine andere Lücke auf der Zeitachse des aktiven Spielers. Andere Spieler sehen weder deine Bewegung noch deinen Tipp – auch dieselbe Lücke darf mehrfach gewählt werden." }),
          el("li", { text: "Schnellster richtiger Einspruch gewinnt: Liegt der aktive Spieler falsch, klaut der schnellste richtige Einspruch die Karte chronologisch in seine eigene Zeitachse. Weitere richtige Tipps heißen „Richtig, aber zu langsam“ – jeder Einspruch kostet 2 Extra." })
        ]),
        el("p", {
          className: "tl-tut-objection-tip",
          text: "Tipp: „Passt / Weiter“ verkürzt den Countdown sofort. Legst du Einspruch ein, wird eine eigene „Schafft er“-Zuschauer-Wette aus derselben Runde automatisch gestrichen."
        })
      ])
    ]);

    const sureFeatureSvg = icons && icons.SVG_FEATURE_SURE ? icons.SVG_FEATURE_SURE : "";
    const sureCard = el("article", { className: "tl-tut-objection-card tl-tut-sure-card rule-feature-card is-selected" }, [
      sureFeatureSvg
        ? el("div", { className: "tl-tut-objection-art", "aria-hidden": "true", html: sureFeatureSvg })
        : null,
      el("div", { className: "tl-tut-objection-copy" }, [
        el("span", { className: "tl-tut-mode-tag is-sure", text: "Sicher! · Klassisch & Battle" }),
        el("h3", { text: "Sicher! – Auf dein Bauchgefühl wetten" }),
        el("p", {
          className: "tl-tut-objection-lead",
          text: "Du bist dir absolut sicher, wohin die Karte gehört? Setze einen Extra-Punkt ein und hol dir noch einen dazu!"
        }),
        el("ul", { className: "tl-tut-mode-list" }, [
          el("li", { text: "Voraussetzung: Du brauchst mindestens 1 Extra-Punkt (alle starten bei 0 – verdiene deinen ersten Punkt über Titel/Interpret, Exaktes Jahr, Nadelöhr, Speed-Bonus oder Zuschauer-Wetten)." }),
          el("li", { text: "Vor dem Ablegen aktivieren: Tippe auf Sicher! (1 Extra), bevor du deine Karte ablegst bzw. einloggst. Im Battle-Modus bleibt deine Ansage bis zur Auflösung geheim." }),
          el("li", { text: "Auflösung: Richtig eingeordnet behältst du deinen Einsatz und kassierst +1 Extra obendrauf. Falsch eingeordnet ist dein 1 Extra-Punkt weg (−1 Extra)." })
        ]),
        el("p", {
          className: "tl-tut-objection-tip is-sure-tip",
          text: "Tipp: Sicher! lässt sich frei mit dem Nadelöhr-Bonus sowie Wissens- oder Speed-Boni kombinieren – ideal, um schnell Munition für den nächsten Einspruch! zu sammeln."
        })
      ])
    ]);

    const needleFeatureSvg = icons && icons.SVG_FEATURE_NEEDLE ? icons.SVG_FEATURE_NEEDLE : "";
    const needleCard = el("article", { className: "tl-tut-objection-card tl-tut-needle-card rule-feature-card is-selected" }, [
      needleFeatureSvg
        ? el("div", { className: "tl-tut-objection-art", "aria-hidden": "true", html: needleFeatureSvg })
        : null,
      el("div", { className: "tl-tut-objection-copy" }, [
        el("span", { className: "tl-tut-mode-tag is-needle", text: "Nadelöhr · Klassisch & Battle" }),
        el("h3", { text: "Nadelöhr – Automatischer Präzisions-Bonus" }),
        el("p", {
          className: "tl-tut-objection-lead",
          text: "Je voller deine Zeitachse wird, desto kniffliger werden die Lücken – genaue Treffer werden deshalb automatisch belohnt!"
        }),
        el("ul", { className: "tl-tut-mode-list" }, [
          el("li", { text: "Enge Lücke treffen: Ordne deine Karte korrekt zwischen zwei vorhandenen Nachbarkarten ein, deren Abstand höchstens 2 Jahre beträgt (z. B. 1989 – 1991 oder 1989 – 1989)." }),
          el("li", { text: "Automatisch +1 Extra: Du musst nichts aktivieren und gehst kein Risiko ein – bei einem Treffer wandert automatisch +1 Extra auf dein Konto." }),
          el("li", { text: "Keine Rand-Lücken: Ganz außen links („Vor …“) und ganz außen rechts („Nach …“) zählt kein Nadelöhr." })
        ]),
        el("p", {
          className: "tl-tut-objection-tip is-needle-tip",
          text: "Tipp: Ziehst du eine Karte über eine passende enge Lücke, zeigt dir das kleine Nadelöhr-Symbol (+1) direkt an, dass hier ein Bonus drin ist."
        })
      ])
    ]);

    const contentHint = el("p", {
      className: "tl-tut-content-note",
      text: "Beide Modi funktionieren sowohl mit Musik-Playlists als auch mit Wikipedia-Headlines (ohne Audio, optional mit Exaktes-Jahr-Bonus) – immer mit gemeinsamer Extra-Währung für Nadelöhr (+1) und Sicher! (+1 / −1)."
    });

    return el("div", { className: "tl-tut-modes-wrap" }, [cards, sureCard, needleCard, objectionCard, specialCard, contentHint]);
  }

  function renderStep4Join() {
    const items = [
      {
        icon: SVG_JOIN_STEPS[0],
        title: "1. Raum hosten",
        body: "Tippe auf „Neuen Raum hosten“ und wähle in 4 kurzen Schritten Inhalt, Modus, Deck und Regeln."
      },
      {
        icon: SVG_JOIN_STEPS[1],
        title: "2. Per QR oder Code beitreten",
        body: "Freunde scannen den QR-Code in der Lobby oder tippen den 6-stelligen Raum-Code ein – ganz ohne Account."
      },
      {
        icon: SVG_JOIN_STEPS[2],
        title: "3. Gemeinsam hören",
        body: "Das Host-Gerät spielt die Hörproben zentral ab. Spieler können optional auch eigenen Ton auf dem Handy aktivieren."
      }
    ];

    return el("div", { className: "tl-tut-join-list" }, items.map((item) =>
      el("div", { className: "tl-tut-join-card" }, [
        el("div", { className: "tl-tut-join-icon", html: item.icon }),
        el("div", { className: "tl-tut-join-copy" }, [
          el("strong", { text: item.title }),
          el("p", { text: item.body })
        ])
      ])
    ));
  }

  function renderActiveStepContent() {
    switch (currentStep) {
      case 0: return renderStep0Basics();
      case 1: return renderStep1Practice();
      case 2: return renderStep2UiLegend();
      case 3: return renderStep3Modes();
      case 4: return renderStep4Join();
      default: return renderStep0Basics();
    }
  }

  function updateStepView(resetScroll = false) {
    const refs = ensureShell();
    const step = STEPS[currentStep] || STEPS[0];
    const isFirst = currentStep === 0;
    const isLast = currentStep === STEPS.length - 1;

    refs.kicker.textContent = `Anleitung · Schritt ${currentStep + 1} von ${STEPS.length}`;
    refs.title.textContent = step.title;
    refs.subtitle.textContent = step.subtitle;

    refs.stepPills.forEach((pill, idx) => {
      pill.classList.toggle("active", idx === currentStep);
      pill.classList.toggle("done", idx < currentStep);
      if (idx === currentStep) pill.setAttribute("aria-current", "step");
      else pill.removeAttribute("aria-current");
    });

    refs.dots.forEach((dot, idx) => {
      dot.classList.toggle("active", idx === currentStep);
    });

    refs.backBtn.classList.toggle("is-invisible", isFirst);
    refs.backBtn.disabled = isFirst;
    refs.nextBtn.textContent = isLast ? "Verstanden – los geht’s" : "Weiter";

    step1Refs = null;
    step2Refs = null;
    refs.body.innerHTML = "";
    refs.body.appendChild(renderActiveStepContent());

    if (resetScroll) {
      refs.body.scrollTop = 0;
    }
  }

  function open(options = {}) {
    const wasOpen = isOpen;
    const startStep = resolveStartStep(options.startStep !== undefined ? options.startStep : options.context);
    if (!wasOpen) {
      returnFocusEl = options.returnFocusTo || (typeof document !== "undefined" ? document.activeElement : null);
    }
    if (typeof options.onSeenChange === "function") {
      onSeenCallback = options.onSeenChange;
    }

    const wasSeen = hasSeenTutorial();
    markTutorialSeen();
    if (!wasSeen && typeof onSeenCallback === "function") {
      try { onSeenCallback(true); } catch (_) {}
    }

    cleanupDemoGhost();
    currentStep = startStep;
    demoState = createFreshDemoState();
    isOpen = true;

    const refs = ensureShell();
    refs.overlay.classList.remove("hidden");

    if (!wasOpen) {
      refs.overlay.classList.remove("is-opening");
      void refs.overlay.offsetWidth;
      refs.overlay.classList.add("is-opening");
      clearOpeningTimer();
      openingAnimTimer = setTimeout(() => {
        refs.overlay.classList.remove("is-opening");
        openingAnimTimer = null;
      }, 260);

      if (typeof window !== "undefined") {
        window.removeEventListener("keydown", handleKeyDown);
        window.addEventListener("keydown", handleKeyDown);
      }
    }

    updateStepView(true);

    if (!wasOpen && refs.closeBtn && typeof refs.closeBtn.focus === "function") {
      try { refs.closeBtn.focus({ preventScroll: true }); } catch (_) {}
    }
  }

  function close() {
    if (!isOpen) return;
    cleanupDemoGhost();
    clearOpeningTimer();
    isOpen = false;
    if (typeof window !== "undefined") {
      window.removeEventListener("keydown", handleKeyDown);
    }
    const overlay = document.getElementById("tlTutorialOverlay");
    if (overlay) {
      overlay.classList.remove("is-opening");
      overlay.classList.add("hidden");
    }
    if (returnFocusEl && typeof returnFocusEl.focus === "function") {
      try { returnFocusEl.focus({ preventScroll: true }); } catch (_) {}
    }
    returnFocusEl = null;
  }

  const api = {
    STORAGE_KEY,
    STEPS,
    UI_CALLOUTS,
    DEMO_SCENARIO,
    SVG_HELP_ICON,
    evaluateDemoSlot,
    resolveStartStep,
    hasSeenTutorial,
    markTutorialSeen,
    open,
    close,
    isOpen: () => isOpen
  };

  root.TuneLineTutorial = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
