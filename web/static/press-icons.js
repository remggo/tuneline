/**
 * TuneLine Press SVG Icon Library (Headlines mode).
 * Unified stroke weights, rounded caps, and TuneLine brand palette:
 * #201547 (Indigo), #F8245B (Pink), #6E1B8E (Violet), #1DC2E8 (Cyan), #FFC814 (Yellow).
 * Zero system emojis.
 */
(function (root) {
  "use strict";

  const MONTH_LABELS_DE = [
    "",
    "Januar", "Februar", "März", "April", "Mai", "Juni",
    "Juli", "August", "September", "Oktober", "November", "Dezember"
  ];

  // 1. Segmented Switch & Setup Header
  const SVG_SWITCH_MUSIC = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
  <circle cx="10" cy="10" r="7.5" fill="#FFFFFF" stroke="#201547" stroke-width="1.8" />
  <path d="M 5.4 10 A 4.6 4.6 0 0 1 10 5.4 M 14.6 10 A 4.6 4.6 0 0 1 10 14.6" fill="none" stroke="#1DC2E8" stroke-width="1.3" stroke-linecap="round" />
  <circle cx="10" cy="10" r="3" fill="#F8245B" />
  <circle cx="10" cy="10" r="1.1" fill="#FFFFFF" />
</svg>`;

  const SVG_SWITCH_HEADLINES = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
  <rect x="13.8" y="5.5" width="3.7" height="11.5" rx="1.4" fill="#F3E8FF" stroke="#6E1B8E" stroke-width="1.5" />
  <rect x="2.5" y="3" width="12.5" height="14" rx="2" fill="#FFFFFF" stroke="#201547" stroke-width="1.7" />
  <rect x="4.8" y="5.3" width="7.9" height="2.6" rx="1" fill="#F8245B" />
  <rect x="4.8" y="9.4" width="3.6" height="4.8" rx="0.9" fill="#1DC2E8" />
  <g stroke="#201547" stroke-width="1.3" stroke-linecap="round">
    <line x1="9.9" y1="10.2" x2="12.6" y2="10.2" />
    <line x1="9.9" y1="12.2" x2="12.6" y2="12.2" />
    <line x1="9.9" y1="14.1" x2="11.8" y2="14.1" />
  </g>
</svg>`;

  // 1b. Dynamic Live-Generator Music Playlists Icons (20x20 switch & 48x48 lobby)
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

  const SVG_TOPICS_48 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" role="img" aria-label="Themen und Decks">
  <g transform="rotate(8 30 24)">
    <rect x="19" y="8" width="21" height="28" rx="4" fill="#FFFFFF" stroke="#6E1B8E" stroke-width="2.2" />
    <rect x="23" y="12.5" width="13" height="3.6" rx="1.6" fill="#FFC814" />
  </g>
  <rect x="6" y="9" width="27" height="30" rx="4.5" fill="#FFFFFF" stroke="#201547" stroke-width="2.4" />
  <rect x="10.5" y="13.5" width="18" height="4.8" rx="2" fill="#F8245B" />
  <rect x="10.5" y="21" width="8" height="12.5" rx="2" fill="#1DC2E8" />
  <g stroke-width="2.4" stroke-linecap="round">
    <line x1="21" y1="22.8" x2="28.5" y2="22.8" stroke="#201547" />
    <line x1="21" y1="27.3" x2="28.5" y2="27.3" stroke="#201547" opacity="0.65" />
    <line x1="21" y1="31.8" x2="26" y2="31.8" stroke="#FFC814" />
  </g>
</svg>`;

  // 2. Five Topic Decks & Category Badges (24x24)
  const SVG_TOPIC_WORLD = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
  <circle cx="12" cy="12" r="8.5" fill="#FFFFFF" stroke="#201547" stroke-width="1.8" />
  <ellipse cx="12" cy="12" rx="4.2" ry="8.5" fill="none" stroke="#1DC2E8" stroke-width="1.5" />
  <line x1="3.6" y1="12" x2="20.4" y2="12" stroke="#201547" stroke-width="1.5" />
  <path d="M 5.4 7.8 Q 12 9.4 18.6 7.8 M 5.4 16.2 Q 12 14.6 18.6 16.2" fill="none" stroke="#201547" stroke-width="1.2" opacity="0.38" />
  <circle cx="8" cy="12" r="1.8" fill="#F8245B" />
  <circle cx="16" cy="12" r="1.8" fill="#FFC814" />
</svg>`;

  const SVG_TOPIC_POLITICS = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
  <path d="M 3.5 9.2 L 12 3.8 L 20.5 9.2 Z" fill="#F3E8FF" stroke="#201547" stroke-width="1.8" stroke-linejoin="round" />
  <circle cx="12" cy="7.2" r="1.15" fill="#F8245B" />
  <g stroke-width="2" stroke-linecap="round">
    <line x1="6.8" y1="10.2" x2="6.8" y2="16.8" stroke="#201547" />
    <line x1="12" y1="10.2" x2="12" y2="16.8" stroke="#6E1B8E" />
    <line x1="17.2" y1="10.2" x2="17.2" y2="16.8" stroke="#201547" />
  </g>
  <rect x="4.2" y="17.2" width="15.6" height="2.8" rx="1.2" fill="#FFC814" stroke="#201547" stroke-width="1.6" />
</svg>`;

  const SVG_TOPIC_SCIENCE = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
  <g fill="none" stroke-width="1.6">
    <ellipse cx="12" cy="12" rx="9" ry="3.7" stroke="#1DC2E8" transform="rotate(30 12 12)" />
    <ellipse cx="12" cy="12" rx="9" ry="3.7" stroke="#6E1B8E" transform="rotate(-30 12 12)" />
    <ellipse cx="12" cy="12" rx="9" ry="3.7" stroke="#FFC814" transform="rotate(90 12 12)" />
  </g>
  <circle cx="12" cy="12" r="2.7" fill="#F8245B" stroke="#201547" stroke-width="1.6" />
  <circle cx="12" cy="3.2" r="1.4" fill="#201547" />
</svg>`;

  const SVG_TOPIC_CULTURE = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
  <g transform="rotate(-11 4 10)">
    <rect x="3.5" y="6.2" width="17" height="3.8" rx="1.4" fill="#201547" />
    <line x1="7.5" y1="6.5" x2="6.2" y2="9.7" stroke="#F8245B" stroke-width="2" />
    <line x1="12" y1="6.5" x2="10.7" y2="9.7" stroke="#1DC2E8" stroke-width="2" />
    <line x1="16.5" y1="6.5" x2="15.2" y2="9.7" stroke="#FFC814" stroke-width="2" />
  </g>
  <rect x="3.5" y="10.2" width="17" height="10" rx="2.4" fill="#FFFFFF" stroke="#201547" stroke-width="1.8" />
  <path d="M 10.4 13.1 L 14.8 15.2 L 10.4 17.3 Z" fill="#F8245B" stroke="#F8245B" stroke-width="1" stroke-linejoin="round" />
</svg>`;

  const SVG_TOPIC_SPORT = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
  <path d="M 6.5 3.2 H 10.2 L 12 9.5 L 9.5 10.5 Z" fill="#1DC2E8" stroke="#201547" stroke-width="1.5" stroke-linejoin="round" />
  <path d="M 17.5 3.2 H 13.8 L 12 9.5 L 14.5 10.5 Z" fill="#F8245B" stroke="#201547" stroke-width="1.5" stroke-linejoin="round" />
  <circle cx="12" cy="14.8" r="6" fill="#FFC814" stroke="#201547" stroke-width="1.8" />
  <path d="M 12 11.4 L 12.95 13.45 L 15.2 13.7 L 13.55 15.2 L 14 17.4 L 12 16.3 L 10 17.4 L 10.45 15.2 L 8.8 13.7 L 11.05 13.45 Z" fill="#FFFFFF" stroke="#201547" stroke-width="1" stroke-linejoin="round" />
</svg>`;

  // 3. Bonus Rating & Rules Icons (20x20)
  const SVG_BONUS_MONTH = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
  <rect x="3" y="4.8" width="14" height="12.2" rx="2.4" fill="#FFFFFF" stroke="#201547" stroke-width="1.7" />
  <path d="M 3 7.2 A 2.4 2.4 0 0 1 5.4 4.8 H 14.6 A 2.4 2.4 0 0 1 17 7.2 V 8.8 H 3 Z" fill="#F8245B" stroke="#201547" stroke-width="1.5" />
  <line x1="7" y1="2.8" x2="7" y2="5.6" stroke="#201547" stroke-width="1.8" stroke-linecap="round" />
  <line x1="13" y1="2.8" x2="13" y2="5.6" stroke="#201547" stroke-width="1.8" stroke-linecap="round" />
  <circle cx="10" cy="12.8" r="2.1" fill="#FFC814" stroke="#201547" stroke-width="1.3" />
</svg>`;

  const SVG_BONUS_CATEGORY = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
  <path d="M 3.5 9.8 V 4.8 A 1.3 1.3 0 0 1 4.8 3.5 H 9.8 L 16.7 10.4 A 1.5 1.5 0 0 1 16.7 12.5 L 12.5 16.7 A 1.5 1.5 0 0 1 10.4 16.7 Z" fill="#FFFFFF" stroke="#201547" stroke-width="1.7" stroke-linejoin="round" />
  <circle cx="7.4" cy="7.4" r="1.4" fill="#F8245B" />
  <line x1="9.6" y1="12.2" x2="12.6" y2="9.2" stroke="#1DC2E8" stroke-width="2" stroke-linecap="round" />
</svg>`;

  const SVG_BONUS_YEAR_ONLY = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
  <line x1="2.5" y1="15" x2="17.5" y2="15" stroke="#1DC2E8" stroke-width="2" stroke-linecap="round" />
  <circle cx="10" cy="15" r="2.3" fill="#F8245B" stroke="#201547" stroke-width="1.5" />
  <rect x="4.8" y="3.2" width="10.4" height="7" rx="2" fill="#FFFFFF" stroke="#201547" stroke-width="1.7" />
  <line x1="7.4" y1="6.7" x2="12.6" y2="6.7" stroke="#FFC814" stroke-width="2.2" stroke-linecap="round" />
</svg>`;

  // 3b. Nadelöhr, Sicher!-Chip (static & animated), Exaktes Jahr & Summary Icons
  const SVG_NEEDLE = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
  <line x1="2.4" y1="10" x2="17.6" y2="10" stroke="#1DC2E8" stroke-width="1.9" stroke-linecap="round" />
  <line x1="5.8" y1="4.2" x2="5.8" y2="15.8" stroke="#201547" stroke-width="2.1" stroke-linecap="round" />
  <line x1="14.2" y1="4.2" x2="14.2" y2="15.8" stroke="#201547" stroke-width="2.1" stroke-linecap="round" />
  <circle cx="10" cy="10" r="2.7" fill="#FFC814" stroke="#201547" stroke-width="1.6" />
</svg>`;

  const SVG_SURE_CHIP = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
  <polygon points="10,2.4 17.2,10 10,17.6 2.8,10" fill="#F8245B" stroke="#201547" stroke-width="1.7" stroke-linejoin="round" />
  <polyline points="6.2,10 10,6.2 13.8,10" fill="none" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
  <line x1="10" y1="6.2" x2="10" y2="13.8" stroke="#FFFFFF" stroke-width="1.3" stroke-linecap="round" opacity="0.85" />
</svg>`;

  const SVG_SURE_CHIP_ANIM = `<svg id="svg-sure-chip-anim" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
  <style>
    #svg-sure-chip-anim .sure-gem {
      transform-origin: 10px 10px;
      animation: tlSurePulse 1.5s ease-in-out infinite;
    }
    #svg-sure-chip-anim .sure-spark {
      transform-origin: 16.2px 4px;
      animation: tlSureSpark 1.5s ease-in-out infinite;
    }
    @keyframes tlSurePulse {
      0%, 100% { transform: scale(1); }
      50%      { transform: scale(1.1); }
    }
    @keyframes tlSureSpark {
      0%, 100% { transform: scale(0.65); opacity: 0.45; }
      50%      { transform: scale(1.15); opacity: 1; }
    }
    @media (prefers-reduced-motion: reduce) {
      #svg-sure-chip-anim .sure-gem,
      #svg-sure-chip-anim .sure-spark { animation: none !important; opacity: 1; transform: none; }
    }
  </style>
  <g class="sure-gem">
    <polygon points="10,2.4 17.2,10 10,17.6 2.8,10" fill="#FFC814" stroke="#201547" stroke-width="1.7" stroke-linejoin="round" />
    <polyline points="6.2,10 10,6.2 13.8,10" fill="none" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
  </g>
  <path class="sure-spark" d="M 16.2 1.8 L 16.8 3.4 L 18.4 4 L 16.8 4.6 L 16.2 6.2 L 15.6 4.6 L 14 4 L 15.6 3.4 Z" fill="#FFFFFF" />
</svg>`;

  const SVG_EXACT_YEAR = SVG_BONUS_YEAR_ONLY;

  const SVG_SUMMARY = `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
  <rect x="2.6" y="3.2" width="14.8" height="13.6" rx="3" fill="#FFFFFF" stroke="#201547" stroke-width="1.6" />
  <line x1="5.6" y1="7" x2="11.2" y2="7" stroke="#6E1B8E" stroke-width="2" stroke-linecap="round" />
  <line x1="5.6" y1="10.4" x2="14.4" y2="10.4" stroke="#201547" stroke-width="1.6" stroke-linecap="round" />
  <line x1="5.6" y1="13.4" x2="12.6" y2="13.4" stroke="#1DC2E8" stroke-width="1.6" stroke-linecap="round" />
</svg>`;

  const SVG_OBJECTION = `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
  <path d="M 10 2.4 L 17 5.2 V 9.8 C 17 13.7 13.9 16.5 10 17.8 C 6.1 16.5 3 13.7 3 9.8 V 5.2 Z" fill="#F3E8FF" stroke="#201547" stroke-width="1.7" stroke-linejoin="round" />
  <line x1="10" y1="6.4" x2="10" y2="11.1" stroke="#6E1B8E" stroke-width="2.2" stroke-linecap="round" />
  <circle cx="10" cy="14" r="1.25" fill="#F8245B" />
</svg>`;

  const SVG_BET = `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
  <rect x="2.4" y="4.2" width="15.2" height="11.6" rx="3" fill="#FFFFFF" stroke="#201547" stroke-width="1.6" />
  <path d="M 5.6 10.2 L 8 12.6 L 11.4 8.2" fill="none" stroke="#10B981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  <circle cx="14.4" cy="10" r="1.8" fill="#FFC814" stroke="#201547" stroke-width="1.2" />
</svg>`;

  // 4. Wikipedia Source, External Link, Refresh Spinner & Offline Cloud
  const SVG_WIKI_SOURCE = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
  <circle cx="10" cy="10" r="7.6" fill="#FFFFFF" stroke="#201547" stroke-width="1.7" />
  <path d="M 5.3 6.9 L 7.5 13.3 L 10 8.5 L 12.5 13.3 L 14.7 6.9" fill="none" stroke="#201547" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
  <circle cx="15.7" cy="4.3" r="2.3" fill="#F8245B" />
</svg>`;

  const SVG_EXT_LINK = `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M 12.5 9 V 12.2 A 1.3 1.3 0 0 1 11.2 13.5 H 3.8 A 1.3 1.3 0 0 1 2.5 12.2 V 4.8 A 1.3 1.3 0 0 1 3.8 3.5 H 7" />
  <path d="M 9.5 2.5 H 13.5 V 6.5 M 13.3 2.7 L 8 8" />
</svg>`;

  function renderWikiRefreshSvg(isLoading = false, idAttr = "svg-wiki-refresh") {
    return `<svg${idAttr ? ` id="${idAttr}"` : ""} class="tl-wiki-refresh-svg${isLoading ? " is-loading" : ""}" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
  <g class="refresh-spin" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M 4.4 9.2 A 5.8 5.8 0 0 1 14.6 6.2" stroke="#1DC2E8" />
    <path d="M 12.4 6.5 L 15 6.4 L 14.9 3.8" stroke="#1DC2E8" />
    <path d="M 15.6 10.8 A 5.8 5.8 0 0 1 5.4 13.8" stroke="#F8245B" />
    <path d="M 7.6 13.5 L 5 13.6 L 5.1 16.2" stroke="#F8245B" />
  </g>
  <circle cx="10" cy="10" r="1.6" fill="#201547" />
</svg>`;
  }

  const SVG_WIKI_REFRESH = renderWikiRefreshSvg(false, "svg-wiki-refresh");

  const SVG_OFFLINE_CLOUD = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
  <path d="M 5.5 14.5 H 14.2 A 2.8 2.8 0 0 0 14.5 9 A 4.2 4.2 0 0 0 6.6 8 A 3.4 3.4 0 0 0 5.5 14.5 Z" fill="#F1F3F9" stroke="#201547" stroke-width="1.6" stroke-linejoin="round" />
  <line x1="3.4" y1="3.8" x2="16.6" y2="16.2" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" />
  <line x1="3.4" y1="3.8" x2="16.6" y2="16.2" stroke="#F8245B" stroke-width="1.8" stroke-linecap="round" />
</svg>`;

  // 5. "TuneLine Press" Header Motif for Headline Mystery Cards (220x26)
  // Uses class-based styling so multiple live instances (deck card, spectator card, reveal back) never collide on IDs.
  function renderPressHeaderSvg(idAttr = "svg-press-header") {
    return `<svg${idAttr ? ` id="${idAttr}"` : ""} class="tl-press-header-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 26" width="220" height="26" role="img" aria-label="TuneLine Press Schlagzeile">
  <g stroke-width="2" stroke-linecap="round">
    <line x1="8" y1="9" x2="88" y2="9" stroke="#6E1B8E" />
    <line x1="16" y1="13" x2="88" y2="13" stroke="#1DC2E8" />
    <line x1="24" y1="17" x2="88" y2="17" stroke="#FFC814" />
  </g>
  <g stroke-width="2" stroke-linecap="round">
    <line x1="132" y1="9" x2="212" y2="9" stroke="#6E1B8E" />
    <line x1="132" y1="13" x2="204" y2="13" stroke="#1DC2E8" />
    <line x1="132" y1="17" x2="196" y2="17" stroke="#FFC814" />
  </g>
  <rect x="96" y="3" width="28" height="20" rx="10" fill="#FFFFFF" stroke="#201547" stroke-width="1.8" />
  <circle class="press-pulse" cx="105" cy="13" r="3" fill="none" stroke="#F8245B" stroke-width="1.4" />
  <circle cx="105" cy="13" r="3" fill="#F8245B" />
  <line x1="111.5" y1="10.8" x2="118.5" y2="10.8" stroke="#201547" stroke-width="1.8" stroke-linecap="round" />
  <line x1="111.5" y1="15.2" x2="116.5" y2="15.2" stroke="#1DC2E8" stroke-width="1.8" stroke-linecap="round" />
</svg>`;
  }

  const SVG_PRESS_HEADER = renderPressHeaderSvg("svg-press-header");

  const CATEGORY_META = {
    WORLD: {
      id: "WORLD",
      deckId: "hl_world",
      label: "Weltgeschehen",
      deckName: "Alle Schlagzeilen",
      subtitle: "Politik, Technik, Kultur & Sport gemischt",
      accentHex: "#F8245B",
      svg: SVG_TOPIC_WORLD
    },
    POLITICS: {
      id: "POLITICS",
      deckId: "hl_politics",
      label: "Politik & Geschichte",
      deckName: "Politik & Geschichte",
      subtitle: "Wahlen, Verträge & historische Wendepunkte",
      accentHex: "#6E1B8E",
      svg: SVG_TOPIC_POLITICS
    },
    SCIENCE: {
      id: "SCIENCE",
      deckId: "hl_science",
      label: "Wissenschaft & Technik",
      deckName: "Wissenschaft & Technik",
      subtitle: "Raumfahrt, Forschung & digitale Meilensteine",
      accentHex: "#1DC2E8",
      svg: SVG_TOPIC_SCIENCE
    },
    CULTURE: {
      id: "CULTURE",
      deckId: "hl_culture",
      label: "Kultur & Medien",
      deckName: "Kultur & Medien",
      subtitle: "Film, TV, Literatur & Popkultur-Momente",
      accentHex: "#F8245B",
      svg: SVG_TOPIC_CULTURE
    },
    SPORT: {
      id: "SPORT",
      deckId: "hl_sport",
      label: "Sport",
      deckName: "Sport",
      subtitle: "WM-Titel, Olympia & legendäre Rekorde",
      accentHex: "#FFC814",
      svg: SVG_TOPIC_SPORT
    }
  };

  function getCategoryMeta(catId) {
    const key = String(catId || "").toUpperCase();
    return CATEGORY_META[key] || CATEGORY_META.WORLD;
  }

  function getTopicSvg(catOrDeckId) {
    const key = String(catOrDeckId || "").toUpperCase();
    if (key === "HL_WORLD" || key === "WORLD") return SVG_TOPIC_WORLD;
    if (key === "HL_POLITICS" || key === "POLITICS") return SVG_TOPIC_POLITICS;
    if (key === "HL_SCIENCE" || key === "SCIENCE") return SVG_TOPIC_SCIENCE;
    if (key === "HL_CULTURE" || key === "CULTURE") return SVG_TOPIC_CULTURE;
    if (key === "HL_SPORT" || key === "SPORT") return SVG_TOPIC_SPORT;
    return SVG_TOPIC_WORLD;
  }

  function monthLabelFor(month) {
    const m = Number(month);
    if (!Number.isInteger(m) || m < 1 || m > 12) return "";
    return MONTH_LABELS_DE[m];
  }

  function validateWikiUrl(rawUrl) {
    if (typeof rawUrl !== "string") return "";
    const trimmed = rawUrl.trim();
    if (!trimmed) return "";
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:" && parsed.hostname === "de.wikipedia.org") {
        return parsed.toString();
      }
      return "";
    } catch (_) {
      return "";
    }
  }

  // 6. Animated Card Backs (240x340): Musik & TuneLine Press (Headlines)
  // CSS keyframes live centrally in web/styles.css (.tl-card-back-music / .tl-card-back-press)
  // so multiple simultaneous instances share animations without duplicate <style> blocks or colliding IDs.
  function renderMusicCardBackSvg(opts = {}) {
    const idAttr = opts.idAttr !== undefined ? opts.idAttr : "svg-card-back-music-anim";
    const suffix = String(opts.suffix || "m").replace(/[^a-zA-Z0-9_-]/g, "");
    const paused = !!opts.paused;
    const bgId = `tl-cm-bg-${suffix}`;
    const shId = `tl-cm-shimmer-${suffix}`;
    const clipId = `tl-cm-clip-${suffix}`;
    const innerClipId = `tl-cm-inner-clip-${suffix}`;
    const cls = `tl-card-back-svg tl-card-back-music${paused ? " is-paused" : ""}`;
    return `<svg${idAttr ? ` id="${idAttr}"` : ""} class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 340" preserveAspectRatio="xMidYMid slice" width="240" height="340" role="img" aria-label="Animierte TuneLine Kartenrückseite Musik">
  <defs>
    <linearGradient id="${bgId}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#311564" />
      <stop offset="55%" stop-color="#201547" />
      <stop offset="100%" stop-color="#150C33" />
    </linearGradient>
    <linearGradient id="${shId}" x1="0%" y1="0%" x2="100%" y2="15%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0" />
      <stop offset="45%" stop-color="#FFFFFF" stop-opacity="0.13" />
      <stop offset="55%" stop-color="#FFFFFF" stop-opacity="0.13" />
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
    </linearGradient>
    <clipPath id="${clipId}">
      <rect x="0" y="0" width="240" height="340" rx="18" />
    </clipPath>
    <clipPath id="${innerClipId}">
      <rect x="14" y="14" width="212" height="312" rx="11" />
    </clipPath>
  </defs>
  <g clip-path="url(#${clipId})">
    <rect width="240" height="340" fill="url(#${bgId})" />
    <g clip-path="url(#${innerClipId})" fill="none" stroke="#FFFFFF" stroke-width="1.2" opacity="0.055">
      <circle cx="120" cy="170" r="88" />
      <circle cx="120" cy="170" r="102" />
      <circle cx="120" cy="170" r="116" />
      <circle cx="120" cy="170" r="130" />
      <circle cx="120" cy="170" r="144" />
      <circle cx="120" cy="170" r="158" />
    </g>
    <rect x="8" y="8" width="224" height="324" rx="13" fill="none" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.5" />
    <rect x="14" y="14" width="212" height="312" rx="11" fill="none" stroke="#6E1B8E" stroke-opacity="0.75" stroke-width="1.5" />
    <g>
      <circle class="cm-dot" cx="28" cy="28" r="2.8" fill="#1DC2E8" />
      <circle class="cm-dot cm-dot-2" cx="212" cy="28" r="2.8" fill="#FFC814" />
      <circle class="cm-dot cm-dot-2" cx="28" cy="312" r="2.8" fill="#FFC814" />
      <circle class="cm-dot" cx="212" cy="312" r="2.8" fill="#1DC2E8" />
    </g>
    <g stroke-linecap="round">
      <line x1="56" y1="46" x2="184" y2="46" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="2" />
      <line x1="94" y1="41" x2="94" y2="51" stroke="#FFFFFF" stroke-opacity="0.25" stroke-width="1.6" />
      <line x1="146" y1="41" x2="146" y2="51" stroke="#FFFFFF" stroke-opacity="0.25" stroke-width="1.6" />
      <circle class="cm-dot" cx="74" cy="46" r="3.4" fill="#1DC2E8" />
      <circle class="cm-dot cm-dot-2" cx="120" cy="46" r="4.4" fill="#F8245B" />
      <circle class="cm-dot cm-dot-3" cx="166" cy="46" r="3.4" fill="#FFC814" />
      <line x1="56" y1="294" x2="184" y2="294" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="2" />
      <line x1="94" y1="289" x2="94" y2="299" stroke="#FFFFFF" stroke-opacity="0.25" stroke-width="1.6" />
      <line x1="146" y1="289" x2="146" y2="299" stroke="#FFFFFF" stroke-opacity="0.25" stroke-width="1.6" />
      <circle class="cm-dot cm-dot-3" cx="74" cy="294" r="3.4" fill="#FFC814" />
      <circle class="cm-dot cm-dot-2" cx="120" cy="294" r="4.4" fill="#F8245B" />
      <circle class="cm-dot" cx="166" cy="294" r="3.4" fill="#1DC2E8" />
    </g>
    <circle class="cm-sonar" cx="120" cy="170" r="56" fill="none" stroke="#F8245B" stroke-width="2.6" />
    <g fill="none">
      <circle cx="120" cy="170" r="71" stroke="#6E1B8E" stroke-width="8.8" />
      <circle cx="120" cy="170" r="63" stroke="#1DC2E8" stroke-width="8.6" />
      <circle cx="120" cy="170" r="55" stroke="#FFC814" stroke-width="8.4" />
    </g>
    <g fill="none" stroke-linecap="butt">
      <path d="M -2.63 167.95 A 32 32 0 0 0 51.07 152.99 A 71 71 0 0 1 120 99" stroke="#6E1B8E" stroke-width="8.8" />
      <path d="M -8.28 173.60 A 40 40 0 0 0 58.83 154.91 A 63 63 0 0 1 120 107" stroke="#1DC2E8" stroke-width="8.6" />
      <path d="M -13.94 179.26 A 48 48 0 0 0 66.60 156.82 A 55 55 0 0 1 120 115" stroke="#FFC814" stroke-width="8.4" />
      <path d="M 120 241 A 71 71 0 0 0 188.93 187.01 A 32 32 0 0 1 242.63 172.05" stroke="#6E1B8E" stroke-width="8.8" />
      <path d="M 120 233 A 63 63 0 0 0 181.17 185.09 A 40 40 0 0 1 248.28 166.40" stroke="#1DC2E8" stroke-width="8.6" />
      <path d="M 120 225 A 55 55 0 0 0 173.40 183.18 A 48 48 0 0 1 253.94 160.74" stroke="#FFC814" stroke-width="8.4" />
    </g>
    <g>
      <path class="cm-flow" pathLength="100" d="M -2.63 167.95 A 32 32 0 0 0 51.07 152.99 A 71 71 0 0 1 120 99" />
      <path class="cm-flow cm-d1" pathLength="100" d="M -8.28 173.60 A 40 40 0 0 0 58.83 154.91 A 63 63 0 0 1 120 107" />
      <path class="cm-flow cm-d2" pathLength="100" d="M -13.94 179.26 A 48 48 0 0 0 66.60 156.82 A 55 55 0 0 1 120 115" />
      <path class="cm-flow cm-r0" pathLength="100" d="M 120 241 A 71 71 0 0 0 188.93 187.01 A 32 32 0 0 1 242.63 172.05" />
      <path class="cm-flow cm-r1" pathLength="100" d="M 120 233 A 63 63 0 0 0 181.17 185.09 A 40 40 0 0 1 248.28 166.40" />
      <path class="cm-flow cm-r2" pathLength="100" d="M 120 225 A 55 55 0 0 0 173.40 183.18 A 48 48 0 0 1 253.94 160.74" />
    </g>
    <g>
      <circle cx="120" cy="170" r="48.5" fill="#FFFFFF" stroke="#201547" stroke-width="4.6" />
      <g class="cm-grooves" fill="none" stroke="#201547" stroke-width="1.35" stroke-linecap="round" opacity="0.88">
        <path d="M 92 170 A 28 28 0 0 1 120 142" />
        <path d="M 87 170 A 33 33 0 0 1 120 137" />
        <path d="M 82 170 A 38 38 0 0 1 120 132" />
        <path d="M 77 170 A 43 43 0 0 1 120 127" />
        <path d="M 148 170 A 28 28 0 0 1 120 198" />
        <path d="M 153 170 A 33 33 0 0 1 120 203" />
        <path d="M 158 170 A 38 38 0 0 1 120 208" />
        <path d="M 163 170 A 43 43 0 0 1 120 213" />
      </g>
      <circle cx="120" cy="170" r="21" fill="#F8245B" stroke="#201547" stroke-width="4" />
      <path class="cm-play-tri" d="M 114.5 161.2 L 129.5 170 L 114.5 178.8 Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round" />
    </g>
    <g class="cm-shimmer-band" pointer-events="none">
      <rect x="60" y="-60" width="110" height="460" fill="url(#${shId})" transform="rotate(20 120 170)" />
    </g>
    <rect x="0.75" y="0.75" width="238.5" height="338.5" rx="17.25" fill="none" stroke="#201547" stroke-opacity="0.28" stroke-width="1.5" />
  </g>
</svg>`;
  }

  function renderPressCardBackSvg(opts = {}) {
    const idAttr = opts.idAttr !== undefined ? opts.idAttr : "svg-card-back-press-anim";
    const suffix = String(opts.suffix || "p").replace(/[^a-zA-Z0-9_-]/g, "");
    const paused = !!opts.paused;
    const bgId = `tl-cp-bg-${suffix}`;
    const shId = `tl-cp-shimmer-${suffix}`;
    const clipId = `tl-cp-clip-${suffix}`;
    const innerClipId = `tl-cp-inner-clip-${suffix}`;
    const cls = `tl-card-back-svg tl-card-back-press${paused ? " is-paused" : ""}`;
    return `<svg${idAttr ? ` id="${idAttr}"` : ""} class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 340" preserveAspectRatio="xMidYMid slice" width="240" height="340" role="img" aria-label="Animierte TuneLine Press Kartenrückseite Headlines">
  <defs>
    <linearGradient id="${bgId}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#281655" />
      <stop offset="55%" stop-color="#1E1442" />
      <stop offset="100%" stop-color="#140C30" />
    </linearGradient>
    <linearGradient id="${shId}" x1="0%" y1="0%" x2="100%" y2="15%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0" />
      <stop offset="45%" stop-color="#FFFFFF" stop-opacity="0.12" />
      <stop offset="55%" stop-color="#FFFFFF" stop-opacity="0.12" />
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
    </linearGradient>
    <clipPath id="${clipId}">
      <rect x="0" y="0" width="240" height="340" rx="18" />
    </clipPath>
    <clipPath id="${innerClipId}">
      <rect x="14" y="14" width="212" height="312" rx="11" />
    </clipPath>
  </defs>
  <g clip-path="url(#${clipId})">
    <rect width="240" height="340" fill="url(#${bgId})" />
    <g clip-path="url(#${innerClipId})" stroke="#FFFFFF" stroke-width="1" opacity="0.06">
      <line x1="60" y1="14" x2="60" y2="326" />
      <line x1="120" y1="14" x2="120" y2="326" />
      <line x1="180" y1="14" x2="180" y2="326" />
      <line x1="14" y1="84" x2="226" y2="84" />
      <line x1="14" y1="256" x2="226" y2="256" />
    </g>
    <rect x="8" y="8" width="224" height="324" rx="13" fill="none" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.5" />
    <rect x="14" y="14" width="212" height="312" rx="11" fill="none" stroke="#1DC2E8" stroke-opacity="0.45" stroke-width="1.5" />
    <g>
      <rect x="25" y="25" width="6" height="6" rx="1.5" fill="#F8245B" />
      <rect x="209" y="25" width="6" height="6" rx="1.5" fill="#FFC814" />
      <rect x="25" y="309" width="6" height="6" rx="1.5" fill="#FFC814" />
      <rect x="209" y="309" width="6" height="6" rx="1.5" fill="#F8245B" />
    </g>
    <g>
      <rect x="66" y="40" width="108" height="4" rx="2" fill="#FFFFFF" opacity="0.24" />
      <rect class="cp-accent-bar" x="86" y="49" width="68" height="3.5" rx="1.75" fill="#F8245B" />
      <rect class="cp-accent-bar" x="86" y="287.5" width="68" height="3.5" rx="1.75" fill="#F8245B" />
      <rect x="66" y="296" width="108" height="4" rx="2" fill="#FFFFFF" opacity="0.24" />
    </g>
    <g stroke-width="7.5" stroke-linecap="butt">
      <line x1="0" y1="158" x2="240" y2="158" stroke="#6E1B8E" />
      <line x1="0" y1="170" x2="240" y2="170" stroke="#1DC2E8" />
      <line x1="0" y1="182" x2="240" y2="182" stroke="#FFC814" />
    </g>
    <g>
      <path class="cp-ticker" pathLength="100" d="M 0 158 L 240 158" />
      <path class="cp-ticker cp-t2" pathLength="100" d="M 0 170 L 240 170" />
      <path class="cp-ticker cp-t3" pathLength="100" d="M 0 182 L 240 182" />
    </g>
    <g stroke="#201547" stroke-width="2.2">
      <circle cx="38" cy="170" r="5" fill="#FFFFFF" />
      <circle cx="202" cy="170" r="5" fill="#FFFFFF" />
    </g>
    <g>
      <g class="cp-card-back">
        <rect x="76" y="120" width="88" height="100" rx="14" fill="#6E1B8E" stroke="#201547" stroke-width="4" />
      </g>
      <g class="cp-card-front">
        <rect x="74" y="118" width="92" height="104" rx="14" fill="#FFFFFF" stroke="#201547" stroke-width="4.5" />
        <rect x="86" y="131" width="68" height="14" rx="4.5" fill="#F8245B" />
        <circle class="cp-live-dot" cx="94" cy="138" r="3" fill="#FFFFFF" />
        <rect x="101" y="136.2" width="46" height="3.6" rx="1.8" fill="#FFFFFF" opacity="0.92" />
        <rect x="86" y="153" width="28" height="34" rx="4.5" fill="#1DC2E8" />
        <path d="M 90 181 L 97 171 L 103 177 L 107 173 L 111 181 Z" fill="#FFFFFF" opacity="0.88" />
        <circle cx="95" cy="162" r="3" fill="#FFC814" />
        <g stroke="#201547" stroke-width="3.2" stroke-linecap="round">
          <line x1="122" y1="157" x2="152" y2="157" />
          <line x1="122" y1="166" x2="152" y2="166" opacity="0.72" />
          <line x1="122" y1="175" x2="148" y2="175" opacity="0.72" />
          <line x1="122" y1="184" x2="141" y2="184" opacity="0.45" />
        </g>
        <line x1="88" y1="201" x2="152" y2="201" stroke="#201547" stroke-opacity="0.18" stroke-width="4" stroke-linecap="round" />
        <line x1="88" y1="201" x2="152" y2="201" stroke="#FFC814" stroke-opacity="0.45" stroke-width="4" stroke-linecap="round" />
        <circle class="cp-scan-knob" cx="120" cy="201" r="4.8" fill="#F8245B" stroke="#201547" stroke-width="2" />
      </g>
    </g>
    <g class="cp-shimmer-band" pointer-events="none">
      <rect x="60" y="-60" width="110" height="460" fill="url(#${shId})" transform="rotate(20 120 170)" />
    </g>
    <rect x="0.75" y="0.75" width="238.5" height="338.5" rx="17.25" fill="none" stroke="#201547" stroke-opacity="0.28" stroke-width="1.5" />
  </g>
</svg>`;
  }

  const SVG_CARD_BACK_MUSIC_ANIM = renderMusicCardBackSvg({ idAttr: "svg-card-back-music-anim", suffix: "music" });
  const SVG_CARD_BACK_PRESS_ANIM = renderPressCardBackSvg({ idAttr: "svg-card-back-press-anim", suffix: "press" });

  // 7. Animated 180x124 Content-Type Selection Cards (#svg-content-music & #svg-content-headlines)
  const SVG_CONTENT_MUSIC = `<svg id="svg-content-music" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 124" width="180" height="124" role="img" aria-label="Inhaltsmodus Lieder Animation">
  <style>
    /* Schallplatte & Aussenboegen */
    #svg-content-music .m-grooves {
      transform-origin: 42px 62px;
      animation: tlMusicSpin 6s linear infinite;
    }
    #svg-content-music .m-orbit {
      transform-origin: 42px 62px;
      animation: tlMusicSpinCCW 14s linear infinite;
    }
    #svg-content-music .m-play {
      transform-origin: 42px 62px;
      animation: tlMusicBeat 1.4s cubic-bezier(0.4, 0, 0.2, 1) infinite;
    }
    #svg-content-music .m-sonar {
      transform-origin: 42px 62px;
      animation: tlMusicSonar 2.8s cubic-bezier(0.2, 0.7, 0.3, 1) infinite;
    }

    /* Fluss-Impuls ueber die Hintergrund-Spuren */
    #svg-content-music .m-rail-flow {
      fill: none;
      stroke: #FFFFFF;
      stroke-width: 2.2;
      stroke-linecap: round;
      stroke-dasharray: 18 82;
      stroke-dashoffset: 100;
      opacity: 0.75;
      animation: tlMusicFlow 2.6s linear infinite;
    }
    #svg-content-music .m-rf2 { animation-delay: 0.25s; }
    #svg-content-music .m-rf3 { animation-delay: 0.50s; }

    /* Equalizer-Balken */
    #svg-content-music .m-eq1 { transform-origin: 81px 62px; animation: tlMusicEq 1.1s ease-in-out infinite; }
    #svg-content-music .m-eq2 { transform-origin: 89px 62px; animation: tlMusicEq 0.95s ease-in-out 0.18s infinite; }
    #svg-content-music .m-eq3 { transform-origin: 97px 62px; animation: tlMusicEq 1.15s ease-in-out 0.35s infinite; }
    #svg-content-music .m-eq4 { transform-origin: 105px 62px; animation: tlMusicEq 1.0s ease-in-out 0.52s infinite; }

    /* Aufsteigende Musiknoten */
    #svg-content-music .m-note1 {
      transform-origin: 72px 27px;
      animation: tlMusicNoteFloat 2.8s ease-in-out infinite;
    }
    #svg-content-music .m-note2 {
      transform-origin: 104px 23px;
      animation: tlMusicNoteFloat 2.8s ease-in-out 1.4s infinite;
    }

    /* Schwebende Song-Karten rechts */
    #svg-content-music .m-card-front {
      transform-origin: 145px 62px;
      animation: tlMusicCardFloat 3.4s ease-in-out infinite;
    }
    #svg-content-music .m-card-back {
      transform-origin: 132px 64px;
      animation: tlMusicCardBack 3.4s ease-in-out infinite;
    }
    #svg-content-music .m-year-dot {
      animation: tlMusicDotSlide 3.4s ease-in-out infinite;
    }

    @keyframes tlMusicSpin {
      from { transform: rotate(0deg); }
      to   { transform: rotate(360deg); }
    }
    @keyframes tlMusicSpinCCW {
      from { transform: rotate(360deg); }
      to   { transform: rotate(0deg); }
    }
    @keyframes tlMusicBeat {
      0%, 100% { transform: scale(1); }
      20%      { transform: scale(1.16); }
      38%      { transform: scale(0.96); }
      52%      { transform: scale(1.06); }
    }
    @keyframes tlMusicSonar {
      0%        { transform: scale(0.95); opacity: 0.7; }
      55%, 100% { transform: scale(1.52); opacity: 0; }
    }
    @keyframes tlMusicFlow {
      from { stroke-dashoffset: 100; }
      to   { stroke-dashoffset: 0; }
    }
    @keyframes tlMusicEq {
      0%, 100% { transform: scaleY(0.45); }
      50%      { transform: scaleY(1.05); }
    }
    @keyframes tlMusicNoteFloat {
      0%   { opacity: 0; transform: translateY(6px) scale(0.85) rotate(-6deg); }
      25%  { opacity: 1; }
      75%  { opacity: 1; }
      100% { opacity: 0; transform: translateY(-9px) scale(1.05) rotate(8deg); }
    }
    @keyframes tlMusicCardFloat {
      0%, 100% { transform: translateY(0px); }
      50%      { transform: translateY(-3px); }
    }
    @keyframes tlMusicCardBack {
      0%, 100% { transform: rotate(-6deg) translateY(0px); }
      50%      { transform: rotate(-9.5deg) translateY(-1.5px); }
    }
    @keyframes tlMusicDotSlide {
      0%, 100% { transform: translateX(-8px); }
      50%      { transform: translateX(8px); }
    }

    @media (prefers-reduced-motion: reduce) {
      #svg-content-music * { animation: none !important; }
      #svg-content-music .m-sonar, #svg-content-music .m-rail-flow { opacity: 0; }
      #svg-content-music .m-note1, #svg-content-music .m-note2 { opacity: 1; transform: none; }
      #svg-content-music .m-card-back { transform: rotate(-7deg); }
    }
  </style>

  <!-- Dreifarbige TuneLine-Wellen im Hintergrund -->
  <g fill="none" stroke-linecap="round" opacity="0.28">
    <path d="M 10 54 Q 55 46 95 54 T 170 54" stroke="#6E1B8E" stroke-width="2.6" />
    <path d="M 10 62 Q 55 54 95 62 T 170 62" stroke="#1DC2E8" stroke-width="2.6" />
    <path d="M 10 70 Q 55 62 95 70 T 170 70" stroke="#FFC814" stroke-width="2.6" />
  </g>
  <g>
    <path class="m-rail-flow" pathLength="100" d="M 10 54 Q 55 46 95 54 T 170 54" />
    <path class="m-rail-flow m-rf2" pathLength="100" d="M 10 62 Q 55 54 95 62 T 170 62" />
    <path class="m-rail-flow m-rf3" pathLength="100" d="M 10 70 Q 55 62 95 70 T 170 70" />
  </g>

  <!-- Links: TuneLine Schallplatte -->
  <circle class="m-sonar" cx="42" cy="62" r="21" fill="none" stroke="#F8245B" stroke-width="2.4" />
  <g class="m-orbit" fill="none" stroke-linecap="round">
    <circle cx="42" cy="62" r="27.5" pathLength="100" stroke="#6E1B8E" stroke-width="3.2" stroke-dasharray="28 22" />
    <circle cx="42" cy="62" r="27.5" pathLength="100" stroke="#FFC814" stroke-width="3.2" stroke-dasharray="16 84" stroke-dashoffset="-32" />
  </g>

  <g>
    <circle cx="42" cy="62" r="21" fill="#FFFFFF" stroke="#201547" stroke-width="2.5" />
    <g class="m-grooves" fill="none" stroke="#201547" stroke-width="1.4" stroke-linecap="round" opacity="0.85">
      <path d="M 27 62 A 15 15 0 0 1 42 47" />
      <path d="M 30.5 62 A 11.5 11.5 0 0 1 42 50.5" />
      <path d="M 57 62 A 15 15 0 0 1 42 77" />
      <path d="M 53.5 62 A 11.5 11.5 0 0 1 42 73.5" />
    </g>
    <circle cx="42" cy="62" r="8.8" fill="#F8245B" stroke="#201547" stroke-width="2.2" />
    <path class="m-play" d="M 39.7 58.3 L 45.8 62 L 39.7 65.7 Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="1" stroke-linejoin="round" />
  </g>

  <!-- Aufsteigende Vektor-Musiknoten -->
  <g class="m-note1">
    <path d="M 74.2 29.8 V 21.5 C 76.5 22.3 78.6 23.6 78 25.8" fill="none" stroke="#201547" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
    <ellipse cx="71.8" cy="30.2" rx="2.9" ry="2.1" transform="rotate(-18 71.8 30.2)" fill="#F8245B" stroke="#201547" stroke-width="1.3" />
  </g>
  <g class="m-note2">
    <path d="M 101.2 26.8 V 18.8 L 108.5 17.2 V 25.2" fill="none" stroke="#201547" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
    <ellipse cx="99.2" cy="27.1" rx="2.4" ry="1.8" transform="rotate(-18 99.2 27.1)" fill="#1DC2E8" stroke="#201547" stroke-width="1.2" />
    <ellipse cx="106.5" cy="25.5" rx="2.4" ry="1.8" transform="rotate(-18 106.5 25.5)" fill="#FFC814" stroke="#201547" stroke-width="1.2" />
  </g>

  <!-- Mitte: Animierte Equalizer-Balken -->
  <g stroke-width="4.4" stroke-linecap="round">
    <line class="m-eq1" x1="81" y1="50" x2="81" y2="74" stroke="#6E1B8E" />
    <line class="m-eq2" x1="89" y1="43" x2="89" y2="81" stroke="#1DC2E8" />
    <line class="m-eq3" x1="97" y1="46" x2="97" y2="78" stroke="#F8245B" />
    <line class="m-eq4" x1="105" y1="51" x2="105" y2="73" stroke="#FFC814" />
  </g>

  <!-- Rechts: Song-Karten auf der Zeitachse -->
  <g class="m-card-back">
    <rect x="115" y="39" width="35" height="50" rx="5.5" fill="#F3E8FF" stroke="#6E1B8E" stroke-width="2.2" />
    <rect x="120" y="44" width="21" height="4.5" rx="1.6" fill="#FFC814" />
  </g>

  <g class="m-card-front">
    <rect x="124" y="33" width="42" height="58" rx="6" fill="#FFFFFF" stroke="#201547" stroke-width="2.5" />

    <!-- Pinker Song-Header -->
    <rect x="129" y="39" width="32" height="8.5" rx="2.5" fill="#F8245B" />
    <path d="M 132.4 41.3 L 136 43.25 L 132.4 45.2 Z" fill="#FFFFFF" />
    <rect x="138.5" y="42" width="18.5" height="2.5" rx="1.25" fill="#FFFFFF" opacity="0.92" />

    <!-- Album-Cover + Titelzeilen -->
    <rect x="129" y="52" width="13" height="15" rx="2.2" fill="#6E1B8E" />
    <path d="M 136.8 61.5 V 55.5 L 139.2 56.5" fill="none" stroke="#FFC814" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
    <circle cx="134.8" cy="61.8" r="2.1" fill="#FFC814" />

    <g stroke-width="2.4" stroke-linecap="round">
      <line x1="145.5" y1="54.8" x2="159.5" y2="54.8" stroke="#201547" />
      <line x1="145.5" y1="59.8" x2="157" y2="59.8" stroke="#1DC2E8" />
      <line x1="145.5" y1="64.8" x2="153" y2="64.8" stroke="#201547" opacity="0.4" />
    </g>

    <!-- Zeitachsen-Slot unten auf der Karte -->
    <rect x="129" y="73" width="32" height="10" rx="3" fill="#F6F7FB" stroke="#201547" stroke-opacity="0.14" stroke-width="1" />
    <line x1="133.5" y1="78" x2="156.5" y2="78" stroke="#1DC2E8" stroke-width="2.4" stroke-linecap="round" />
    <circle class="m-year-dot" cx="145" cy="78" r="2.7" fill="#F8245B" stroke="#201547" stroke-width="1.3" />
  </g>
</svg>`;

  const SVG_CONTENT_HEADLINES = `<svg id="svg-content-headlines" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 124" width="180" height="124" role="img" aria-label="Inhaltsmodus Headlines Animation">
  <defs>
    <clipPath id="tl-hl-globe-clip">
      <circle cx="42" cy="62" r="20" />
    </clipPath>
  </defs>

  <style>
    /* Globus-Aussenring & Breaking-Signal */
    #svg-content-headlines .h-orbit {
      transform-origin: 42px 62px;
      animation: tlHlSpin 16s linear infinite;
    }
    #svg-content-headlines .h-meridian {
      transform-origin: 42px 62px;
      animation: tlHlGlobeScan 3.6s ease-in-out infinite;
    }
    #svg-content-headlines .h-beacon-ring {
      transform-origin: 57px 46px;
      animation: tlHlBeacon 2.2s cubic-bezier(0.2, 0.7, 0.3, 1) infinite;
    }

    /* Einlaufende News-Ticker-Linien in der Mitte */
    #svg-content-headlines .h-ticker {
      fill: none;
      stroke-width: 3.6;
      stroke-linecap: round;
      stroke-dasharray: 100;
      stroke-dashoffset: 100;
      animation: tlHlTickerDraw 3.2s cubic-bezier(0.35, 0, 0.25, 1) infinite;
    }
    #svg-content-headlines .h-t2 { animation-delay: 0.22s; }
    #svg-content-headlines .h-t3 { animation-delay: 0.44s; }

    /* Funkelnde Press-Sterne */
    #svg-content-headlines .h-spark1 {
      transform-origin: 74px 27px;
      animation: tlHlTwinkle 2.6s ease-in-out infinite;
    }
    #svg-content-headlines .h-spark2 {
      transform-origin: 104px 24px;
      animation: tlHlTwinkle 2.6s ease-in-out 1.2s infinite;
    }

    /* Schwebende Press-Karten rechts */
    #svg-content-headlines .h-card-front {
      transform-origin: 145px 62px;
      animation: tlHlCardFloat 3.6s ease-in-out infinite;
    }
    #svg-content-headlines .h-card-back {
      transform-origin: 132px 64px;
      animation: tlHlCardBack 3.6s ease-in-out infinite;
    }
    #svg-content-headlines .h-live-dot {
      transform-origin: 133.5px 43.25px;
      animation: tlHlLivePulse 1.5s ease-in-out infinite;
    }

    /* Sich schreibende Schlagzeilen-Balken in der Karte */
    #svg-content-headlines .h-type {
      stroke-dasharray: 100;
      stroke-dashoffset: 100;
      animation: tlHlTypeLine 3.2s ease-out infinite;
    }
    #svg-content-headlines .h-type2 { animation-delay: 0.25s; }
    #svg-content-headlines .h-type3 { animation-delay: 0.50s; }

    #svg-content-headlines .h-year-dot {
      animation: tlHlDotSlide 3.6s ease-in-out infinite;
    }

    @keyframes tlHlSpin {
      from { transform: rotate(0deg); }
      to   { transform: rotate(360deg); }
    }
    @keyframes tlHlGlobeScan {
      0%, 100% { transform: scaleX(0.75); }
      50%      { transform: scaleX(1.12); }
    }
    @keyframes tlHlBeacon {
      0%        { transform: scale(1); opacity: 0.85; }
      65%, 100% { transform: scale(2.4); opacity: 0; }
    }
    @keyframes tlHlTickerDraw {
      0%, 8%    { stroke-dashoffset: 100; opacity: 0; }
      14%       { opacity: 1; }
      45%, 80%  { stroke-dashoffset: 0; opacity: 1; }
      95%, 100% { stroke-dashoffset: -100; opacity: 0; }
    }
    @keyframes tlHlTwinkle {
      0%, 100% { transform: scale(0.55) rotate(0deg); opacity: 0.35; }
      50%      { transform: scale(1.1) rotate(45deg); opacity: 1; }
    }
    @keyframes tlHlCardFloat {
      0%, 100% { transform: translateY(0px); }
      50%      { transform: translateY(-3px); }
    }
    @keyframes tlHlCardBack {
      0%, 100% { transform: rotate(-6deg) translateY(0px); }
      50%      { transform: rotate(-9.5deg) translateY(-1.5px); }
    }
    @keyframes tlHlLivePulse {
      0%, 100% { transform: scale(1); opacity: 1; }
      50%      { transform: scale(1.4); opacity: 0.6; }
    }
    @keyframes tlHlTypeLine {
      0%, 15%   { stroke-dashoffset: 100; }
      42%, 86%  { stroke-dashoffset: 0; }
      98%, 100% { stroke-dashoffset: 100; }
    }
    @keyframes tlHlDotSlide {
      0%, 100% { transform: translateX(-8px); }
      50%      { transform: translateX(8px); }
    }

    @media (prefers-reduced-motion: reduce) {
      #svg-content-headlines * { animation: none !important; }
      #svg-content-headlines .h-beacon-ring { opacity: 0; }
      #svg-content-headlines .h-ticker,
      #svg-content-headlines .h-type { stroke-dashoffset: 0; opacity: 1; }
      #svg-content-headlines .h-spark1,
      #svg-content-headlines .h-spark2 { opacity: 1; transform: none; }
      #svg-content-headlines .h-card-back { transform: rotate(-7deg); }
    }
  </style>

  <!-- Dreifarbige gerade Press-Linien im Hintergrund -->
  <g stroke-width="2.4" stroke-linecap="round" opacity="0.22">
    <line x1="12" y1="52" x2="170" y2="52" stroke="#6E1B8E" />
    <line x1="12" y1="62" x2="170" y2="62" stroke="#1DC2E8" />
    <line x1="12" y1="72" x2="170" y2="72" stroke="#FFC814" />
  </g>

  <!-- Links: Weltgeschehen- / Wikipedia-Globus -->
  <g class="h-orbit" fill="none" stroke-linecap="round">
    <circle cx="42" cy="62" r="27.5" pathLength="100" stroke="#1DC2E8" stroke-width="3.2" stroke-dasharray="26 24" />
    <circle cx="42" cy="62" r="27.5" pathLength="100" stroke="#FFC814" stroke-width="3.2" stroke-dasharray="14 86" stroke-dashoffset="-32" />
  </g>

  <g>
    <circle cx="42" cy="62" r="21" fill="#FFFFFF" stroke="#201547" stroke-width="2.5" />
    <g clip-path="url(#tl-hl-globe-clip)" fill="none" stroke="#1DC2E8" opacity="0.55">
      <line x1="20" y1="62" x2="64" y2="62" stroke-width="1.4" />
      <path d="M 24 51 Q 42 56 60 51" stroke-width="1.3" />
      <path d="M 24 73 Q 42 68 60 73" stroke-width="1.3" />
      <ellipse class="h-meridian" cx="42" cy="62" rx="11" ry="20.5" stroke-width="1.5" />
    </g>

    <!-- Wikipedia-W mit weissem Kontrast-Halo -->
    <path d="M 31.5 56 L 36.2 68.5 L 42 58.6 L 47.8 68.5 L 52.5 56" fill="none" stroke="#FFFFFF" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M 31.5 56 L 36.2 68.5 L 42 58.6 L 47.8 68.5 L 52.5 56" fill="none" stroke="#201547" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round" />

    <!-- Breaking-News Signalpunkt oben rechts am Globus -->
    <circle class="h-beacon-ring" cx="57" cy="46" r="4.2" fill="none" stroke="#F8245B" stroke-width="1.8" />
    <circle cx="57" cy="46" r="4.2" fill="#F8245B" stroke="#FFFFFF" stroke-width="1.6" />
  </g>

  <!-- Funkelnde Press-Sterne oben -->
  <path class="h-spark1" fill="#FFC814" d="M 74 21 Q 75 26 80 27 Q 75 28 74 33 Q 73 28 68 27 Q 73 26 74 21 Z" />
  <path class="h-spark2" fill="#1DC2E8" d="M 104 19 Q 104.8 23.2 109 24 Q 104.8 24.8 104 29 Q 103.2 24.8 99 24 Q 103.2 23.2 104 19 Z" />

  <!-- Mitte: Animierte Breaking-News Ticker-Zeilen -->
  <g>
    <circle cx="75" cy="52" r="2.2" fill="#201547" />
    <circle cx="75" cy="62" r="2.2" fill="#201547" />
    <circle cx="75" cy="72" r="2.2" fill="#201547" />
    <path class="h-ticker" pathLength="100" stroke="#F8245B" d="M 81 52 L 106 52" />
    <path class="h-ticker h-t2" pathLength="100" stroke="#1DC2E8" d="M 81 62 L 102 62" />
    <path class="h-ticker h-t3" pathLength="100" stroke="#FFC814" d="M 81 72 L 105 72" />
  </g>

  <!-- Rechts: TuneLine Press Schlagzeilen-Karten -->
  <g class="h-card-back">
    <rect x="115" y="39" width="35" height="50" rx="5.5" fill="#F3E8FF" stroke="#6E1B8E" stroke-width="2.2" />
    <rect x="120" y="44" width="21" height="4.5" rx="1.6" fill="#1DC2E8" />
  </g>

  <g class="h-card-front">
    <rect x="124" y="33" width="42" height="58" rx="6" fill="#FFFFFF" stroke="#201547" stroke-width="2.5" />

    <!-- Pinker Breaking-Header mit pulsierendem Live-Punkt -->
    <rect x="129" y="39" width="32" height="8.5" rx="2.5" fill="#F8245B" />
    <circle class="h-live-dot" cx="133.5" cy="43.25" r="1.8" fill="#FFFFFF" />
    <rect x="137.8" y="42" width="19.2" height="2.5" rx="1.25" fill="#FFFFFF" opacity="0.92" />

    <!-- Artikelbild + animierte Schlagzeilen-Balken -->
    <rect x="129" y="52" width="12.5" height="15" rx="2" fill="#1DC2E8" />
    <circle cx="133.2" cy="56" r="1.6" fill="#FFC814" />
    <path d="M 130.6 65 L 134 60.2 L 136.8 63 L 138.4 61.4 L 140 65 Z" fill="#FFFFFF" opacity="0.9" />

    <g stroke-width="2.4" stroke-linecap="round">
      <line class="h-type" pathLength="100" x1="145" y1="54.8" x2="159.5" y2="54.8" stroke="#201547" />
      <line class="h-type h-type2" pathLength="100" x1="145" y1="59.8" x2="158" y2="59.8" stroke="#201547" opacity="0.72" />
      <line class="h-type h-type3" pathLength="100" x1="145" y1="64.8" x2="154" y2="64.8" stroke="#6E1B8E" opacity="0.75" />
    </g>

    <!-- Zeitachsen-Slot unten auf der Karte -->
    <rect x="129" y="73" width="32" height="10" rx="3" fill="#F6F7FB" stroke="#201547" stroke-opacity="0.14" stroke-width="1" />
    <line x1="133.5" y1="78" x2="156.5" y2="78" stroke="#FFC814" stroke-width="2.4" stroke-linecap="round" />
    <circle class="h-year-dot" cx="145" cy="78" r="2.7" fill="#F8245B" stroke="#201547" stroke-width="1.3" />
  </g>
</svg>`;

  // 8. Animated 56x56 Reveal Reaction SVGs (scoped IDs, prefers-reduced-motion safe)
  const SVG_REACT_NEEDLE = `<svg id="svg-react-needle" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56" width="56" height="56" role="img" aria-label="Perfekt getroffen">
  <style>
    #svg-react-needle .rn-left  { animation: tlRnLeft 0.7s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
    #svg-react-needle .rn-right { animation: tlRnRight 0.7s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
    #svg-react-needle .rn-core  { transform-origin: 28px 28px; animation: tlRnPop 0.85s cubic-bezier(0.34, 1.56, 0.64, 1) forwards; }
    #svg-react-needle .rn-beam  { transform-origin: 28px 28px; animation: tlRnBeam 0.9s ease-out forwards; }
    @keyframes tlRnLeft  { from { transform: translateX(-7px); } to { transform: translateX(0); } }
    @keyframes tlRnRight { from { transform: translateX(7px); }  to { transform: translateX(0); } }
    @keyframes tlRnPop   { 0% { transform: scale(0.2); opacity: 0; } 60% { transform: scale(1.16); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
    @keyframes tlRnBeam  { 0% { opacity: 0; transform: scaleY(0.2); } 45% { opacity: 1; } 100% { opacity: 0.75; transform: scaleY(1); } }
    @media (prefers-reduced-motion: reduce) { #svg-react-needle * { animation: none !important; opacity: 1; transform: none; } }
  </style>
  <line x1="6" y1="28" x2="50" y2="28" stroke="#1DC2E8" stroke-width="2.6" stroke-linecap="round" opacity="0.45" />
  <line class="rn-beam" x1="28" y1="7" x2="28" y2="49" stroke="#FFC814" stroke-width="2.4" stroke-linecap="round" />
  <rect class="rn-left"  x="8"  y="16" width="11" height="24" rx="3" fill="#FFFFFF" stroke="#201547" stroke-width="2.2" />
  <rect class="rn-right" x="37" y="16" width="11" height="24" rx="3" fill="#FFFFFF" stroke="#201547" stroke-width="2.2" />
  <g class="rn-core">
    <circle cx="28" cy="28" r="10.5" fill="#10B981" stroke="#201547" stroke-width="2.2" />
    <path d="M 23.2 28.2 L 26.6 31.6 L 33.2 24.4" fill="none" stroke="#FFFFFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
  </g>
</svg>`;

  const SVG_REACT_CLOSE = `<svg id="svg-react-close" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56" width="56" height="56" role="img" aria-label="Knapp daneben">
  <style>
    #svg-react-close .rc-card { transform-origin: 24px 28px; animation: tlRcBoing 0.9s cubic-bezier(0.36, 0.07, 0.19, 0.97) forwards; }
    #svg-react-close .rc-nudge { animation: tlRcNudge 0.9s ease-in-out infinite; }
    @keyframes tlRcBoing {
      0% { transform: translateX(10px) rotate(6deg); }
      35% { transform: translateX(-5px) rotate(-6deg); }
      65% { transform: translateX(2px) rotate(2deg); }
      100% { transform: translateX(-3px) rotate(-3deg); }
    }
    @keyframes tlRcNudge { 0%,100% { transform: translateX(0); } 50% { transform: translateX(3px); } }
    @media (prefers-reduced-motion: reduce) { #svg-react-close * { animation: none !important; } }
  </style>
  <line x1="6" y1="42" x2="50" y2="42" stroke="#1DC2E8" stroke-width="2.6" stroke-linecap="round" />
  <circle cx="20" cy="42" r="3" fill="#201547" />
  <circle cx="38" cy="42" r="3" fill="#201547" />
  <g class="rc-card">
    <rect x="13" y="12" width="22" height="24" rx="4" fill="#FFF0F4" stroke="#F8245B" stroke-width="2.3" />
    <path d="M 20 20 L 28 28 M 28 20 L 20 28" stroke="#F8245B" stroke-width="2.4" stroke-linecap="round" />
  </g>
  <g class="rc-nudge">
    <path d="M 38 24 H 46 M 43 20 L 47 24 L 43 28" fill="none" stroke="#FFC814" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
  </g>
</svg>`;

  const SVG_REACT_FAR = `<svg id="svg-react-far" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56" width="56" height="56" role="img" aria-label="Weit daneben">
  <style>
    #svg-react-far .rf-disc { transform-origin: 25px 30px; animation: tlRfWobble 0.9s ease-out forwards; }
    #svg-react-far .rf-arm  { transform-origin: 45px 14px; animation: tlRfScratch 0.75s ease-out forwards; }
    #svg-react-far .rf-zap  { transform-origin: 36px 26px; animation: tlRfZap 0.8s ease-out forwards; }
    @keyframes tlRfWobble  { 0% { transform: rotate(0deg); } 30% { transform: rotate(42deg); } 55% { transform: rotate(22deg); } 100% { transform: rotate(30deg); } }
    @keyframes tlRfScratch { 0% { transform: rotate(0deg); } 45% { transform: rotate(-16deg); } 70% { transform: rotate(-8deg); } 100% { transform: rotate(-14deg); } }
    @keyframes tlRfZap     { 0%,30% { opacity: 0; transform: scale(0.4); } 55% { opacity: 1; transform: scale(1.15); } 100% { opacity: 0.95; transform: scale(1); } }
    @media (prefers-reduced-motion: reduce) { #svg-react-far * { animation: none !important; opacity: 1; } }
  </style>
  <g class="rf-disc">
    <circle cx="25" cy="30" r="16" fill="#FFFFFF" stroke="#201547" stroke-width="2.4" />
    <path d="M 14 30 A 11 11 0 0 1 25 19 M 36 30 A 11 11 0 0 1 25 41" fill="none" stroke="#1DC2E8" stroke-width="1.6" stroke-linecap="round" />
    <circle cx="25" cy="30" r="5.5" fill="#F8245B" stroke="#201547" stroke-width="1.8" />
  </g>
  <g class="rf-arm" stroke="#201547" stroke-width="2.4" stroke-linecap="round" fill="none">
    <circle cx="45" cy="14" r="3" fill="#6E1B8E" />
    <path d="M 44 17 L 38 30 L 34 32" />
  </g>
  <path class="rf-zap" d="M 35 19 L 39 23 L 36 25 L 40 29" fill="none" stroke="#FFC814" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
</svg>`;

  const SVG_REACT_SURE_WIN = `<svg id="svg-react-sure-win" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56" width="56" height="56" role="img" aria-label="Sicher gewonnen">
  <style>
    #svg-react-sure-win .sw-gem { transform-origin: 28px 28px; animation: tlSwPop 0.8s cubic-bezier(0.34, 1.56, 0.64, 1) forwards; }
    #svg-react-sure-win .sw-s1  { transform-origin: 12px 14px; animation: tlSwStar 0.9s ease-out forwards; }
    #svg-react-sure-win .sw-s2  { transform-origin: 45px 15px; animation: tlSwStar 0.9s ease-out 0.12s forwards; }
    #svg-react-sure-win .sw-s3  { transform-origin: 44px 42px; animation: tlSwStar 0.9s ease-out 0.22s forwards; }
    @keyframes tlSwPop  { 0% { transform: scale(0.4) rotate(-14deg); } 65% { transform: scale(1.14) rotate(4deg); } 100% { transform: scale(1) rotate(0); } }
    @keyframes tlSwStar { 0% { opacity: 0; transform: scale(0.2); } 60% { opacity: 1; transform: scale(1.2); } 100% { opacity: 1; transform: scale(1); } }
    @media (prefers-reduced-motion: reduce) { #svg-react-sure-win * { animation: none !important; opacity: 1; } }
  </style>
  <g class="sw-gem">
    <polygon points="28,10 43,28 28,46 13,28" fill="#FFC814" stroke="#201547" stroke-width="2.4" stroke-linejoin="round" />
    <polyline points="20,28 28,18 36,28" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
    <line x1="28" y1="18" x2="28" y2="38" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" opacity="0.85" />
  </g>
  <path class="sw-s1" fill="#F8245B" d="M 12 9 L 13.4 12.6 L 17 14 L 13.4 15.4 L 12 19 L 10.6 15.4 L 7 14 L 10.6 12.6 Z" />
  <path class="sw-s2" fill="#1DC2E8" d="M 45 10 L 46.2 13.8 L 50 15 L 46.2 16.2 L 45 20 L 43.8 16.2 L 40 15 L 43.8 13.8 Z" />
  <circle class="sw-s3" cx="44" cy="42" r="2.6" fill="#10B981" />
</svg>`;

  const SVG_REACT_SURE_FAIL = `<svg id="svg-react-sure-fail" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56" width="56" height="56" role="img" aria-label="Sicher verzockt">
  <style>
    #svg-react-sure-fail .sf-left  { transform-origin: 28px 28px; animation: tlSfL 0.75s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
    #svg-react-sure-fail .sf-right { transform-origin: 28px 28px; animation: tlSfR 0.75s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
    #svg-react-sure-fail .sf-crack { animation: tlSfCrack 0.55s ease-out forwards; }
    @keyframes tlSfL { 0% { transform: translate(0,0) rotate(0); } 100% { transform: translate(-4px,2px) rotate(-10deg); } }
    @keyframes tlSfR { 0% { transform: translate(0,0) rotate(0); } 100% { transform: translate(4px,2px) rotate(10deg); } }
    @keyframes tlSfCrack { 0% { opacity: 0; } 40% { opacity: 1; } 100% { opacity: 0.9; } }
    @media (prefers-reduced-motion: reduce) { #svg-react-sure-fail * { animation: none !important; } }
  </style>
  <polygon class="sf-left"  points="28,11 13,28 28,45 25,31 29,24" fill="#F8245B" stroke="#201547" stroke-width="2.2" stroke-linejoin="round" />
  <polygon class="sf-right" points="28,11 43,28 28,45 31,31 27,24" fill="#FFF0F4" stroke="#201547" stroke-width="2.2" stroke-linejoin="round" />
  <path class="sf-crack" d="M 28 11 L 25 23 L 31 30 L 27 45" fill="none" stroke="#FFC814" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
</svg>`;

  const SVG_REACT_STEAL = `<svg id="svg-react-steal" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56" width="56" height="56" role="img" aria-label="Karte geklaut">
  <style>
    #svg-react-steal .rs-card  { transform-origin: 28px 28px; animation: tlRsSnatch 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
    #svg-react-steal .rs-arrow { stroke-dasharray: 60; stroke-dashoffset: 60; animation: tlRsDraw 0.7s ease-out forwards; }
    @keyframes tlRsSnatch { 0% { transform: translate(-10px, 6px) rotate(-10deg); } 60% { transform: translate(4px, -4px) rotate(8deg); } 100% { transform: translate(2px, -2px) rotate(5deg); } }
    @keyframes tlRsDraw   { to { stroke-dashoffset: 0; } }
    @media (prefers-reduced-motion: reduce) { #svg-react-steal * { animation: none !important; stroke-dashoffset: 0; } }
  </style>
  <g class="rs-card">
    <rect x="17" y="13" width="22" height="28" rx="4" fill="#FFFFFF" stroke="#201547" stroke-width="2.3" />
    <rect x="21" y="18" width="14" height="5" rx="1.5" fill="#FFC814" />
    <line x1="21" y1="28" x2="35" y2="28" stroke="#6E1B8E" stroke-width="2.2" stroke-linecap="round" />
    <line x1="21" y1="33" x2="31" y2="33" stroke="#1DC2E8" stroke-width="2.2" stroke-linecap="round" />
  </g>
  <path class="rs-arrow" d="M 8 44 Q 26 48 45 20" fill="none" stroke="#6E1B8E" stroke-width="2.8" stroke-linecap="round" />
  <path d="M 40 19 L 47 18 L 46 25" fill="none" stroke="#F8245B" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
</svg>`;

  const SVG_REACT_TIMEOUT = `<svg id="svg-react-timeout" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56" width="56" height="56" role="img" aria-label="Zeit abgelaufen">
  <style>
    #svg-react-timeout .rt-clock { transform-origin: 28px 30px; animation: tlRtShake 0.8s ease-in-out forwards; }
    #svg-react-timeout .rt-badge { transform-origin: 42px 41px; animation: tlRtStamp 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) 0.25s both; }
    @keyframes tlRtShake {
      0%,100% { transform: rotate(0); }
      20% { transform: rotate(-9deg); }
      40% { transform: rotate(9deg); }
      60% { transform: rotate(-5deg); }
      80% { transform: rotate(4deg); }
    }
    @keyframes tlRtStamp { from { transform: scale(0.2); opacity: 0; } to { transform: scale(1); opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { #svg-react-timeout * { animation: none !important; opacity: 1; } }
  </style>
  <g class="rt-clock">
    <line x1="23" y1="10" x2="33" y2="10" stroke="#201547" stroke-width="2.6" stroke-linecap="round" />
    <circle cx="28" cy="30" r="15" fill="#FFFFFF" stroke="#201547" stroke-width="2.4" />
    <line x1="28" y1="30" x2="28" y2="20" stroke="#F8245B" stroke-width="2.4" stroke-linecap="round" />
    <line x1="28" y1="30" x2="36" y2="30" stroke="#201547" stroke-width="2.4" stroke-linecap="round" />
  </g>
  <g class="rt-badge">
    <circle cx="42" cy="41" r="8" fill="#F8245B" stroke="#FFFFFF" stroke-width="2" />
    <path d="M 39 38 L 45 44 M 45 38 L 39 44" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" />
  </g>
</svg>`;

  const REACTION_SVG_MAP = {
    "svg-react-needle": SVG_REACT_NEEDLE,
    "svg-react-close": SVG_REACT_CLOSE,
    "svg-react-far": SVG_REACT_FAR,
    "svg-react-sure-win": SVG_REACT_SURE_WIN,
    "svg-react-sure-fail": SVG_REACT_SURE_FAIL,
    "svg-react-steal": SVG_REACT_STEAL,
    "svg-react-timeout": SVG_REACT_TIMEOUT
  };

  function getReactionSvg(svgIdOrType) {
    const key = String(svgIdOrType || "").trim();
    if (REACTION_SVG_MAP[key]) return REACTION_SVG_MAP[key];
    const upper = key.toUpperCase();
    if (upper === "OBJECTION_STEAL") return SVG_REACT_STEAL;
    if (upper === "BATTLE_BLACKOUT" || upper === "WAY_OFF") return SVG_REACT_FAR;
    if (upper === "SURE_FAIL") return SVG_REACT_SURE_FAIL;
    if (upper === "SURE_WIN" || upper === "DOUBTERS_PROVEN_WRONG" || upper === "HOT_STREAK") return SVG_REACT_SURE_WIN;
    if (upper === "TIMEOUT") return SVG_REACT_TIMEOUT;
    if (upper === "NEEDLE_HIT" || upper === "OBJECTION_BLOCKED" || upper === "STANDARD_HIT") return SVG_REACT_NEEDLE;
    return SVG_REACT_CLOSE;
  }

  /**
   * TuneLine Reveal Sparks Overlay SVG (viewBox="0 0 320 420")
   * Mathematically matched to 240x340 card with exact 40-unit outer border:
   *  - 0% text overlap (all rays, stars, dots strictly outside x:40-280, y:40-380)
   *  - Clear top stamp zone (x:110-210 left empty for RICHTIG!)
   *  - Single clean burst (~1.1s), fades out cleanly to opacity: 0
   *  - Standard hit: #10B981 halo | .is-epic: double #FFC814 halo
   */
  function renderRevealSparksSvg(isEpic, mountKey) {
    const cls = isEpic ? "reveal-sparks is-epic" : "reveal-sparks";
    const keyAttr = mountKey ? ` data-spark-key="${String(mountKey).replace(/"/g, "")}"` : "";
    return `<svg id="svg-reveal-sparks" class="${cls}"${keyAttr} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 420" aria-hidden="true">
  <style>
    #svg-reveal-sparks .sp-halo {
      fill: none;
      stroke: #10B981;
      stroke-width: 3.5;
      transform-origin: 160px 210px;
      animation: tlSpHalo 0.85s cubic-bezier(0.16, 1, 0.3, 1) both;
    }
    #svg-reveal-sparks .sp-halo-epic {
      fill: none;
      stroke: #FFC814;
      stroke-width: 2.5;
      opacity: 0;
      transform-origin: 160px 210px;
    }
    #svg-reveal-sparks.is-epic .sp-halo {
      stroke: #FFC814;
      stroke-width: 4;
    }
    #svg-reveal-sparks.is-epic .sp-halo-epic {
      animation: tlSpHaloEpic 1.05s cubic-bezier(0.16, 1, 0.3, 1) 0.12s both;
    }
    #svg-reveal-sparks .sp-ray {
      fill: none;
      stroke-width: 3.4;
      stroke-linecap: round;
      stroke-dasharray: 42 100;
      stroke-dashoffset: 42;
      animation: tlSpRay 0.85s cubic-bezier(0.22, 1, 0.36, 1) var(--d, 0s) both;
    }
    #svg-reveal-sparks .sp-star {
      transform-box: fill-box;
      transform-origin: center;
      animation: tlSpStar 1.05s cubic-bezier(0.22, 1, 0.36, 1) var(--d, 0.05s) both;
    }
    #svg-reveal-sparks.is-epic .sp-star {
      animation-name: tlSpStarEpic;
    }
    #svg-reveal-sparks .sp-dot {
      transform-box: fill-box;
      transform-origin: center;
      animation: tlSpDrift 1.0s cubic-bezier(0.16, 1, 0.3, 1) var(--d, 0.08s) both;
    }
    @keyframes tlSpHalo {
      0%   { transform: scale(0.98); opacity: 0.85; }
      100% { transform: scale(1.09); opacity: 0; }
    }
    @keyframes tlSpHaloEpic {
      0%   { transform: scale(0.99); opacity: 0.85; }
      100% { transform: scale(1.14); opacity: 0; }
    }
    @keyframes tlSpRay {
      0%   { stroke-dashoffset: 42; opacity: 0; }
      20%  { opacity: 1; }
      75%  { stroke-dashoffset: -100; opacity: 0.9; }
      100% { stroke-dashoffset: -100; opacity: 0; }
    }
    @keyframes tlSpStar {
      0%   { transform: translate(0, 0) scale(0) rotate(-35deg); opacity: 0; }
      32%  { transform: translate(var(--dx, 0px), var(--dy, 0px)) scale(1.15) rotate(8deg); opacity: 1; }
      70%  { transform: translate(var(--dx, 0px), var(--dy, 0px)) scale(0.92) rotate(22deg); opacity: 0.9; }
      100% { transform: translate(var(--dx, 0px), var(--dy, 0px)) scale(0.2) rotate(40deg); opacity: 0; }
    }
    @keyframes tlSpStarEpic {
      0%   { transform: translate(0, 0) scale(0) rotate(-45deg); opacity: 0; }
      30%  { transform: translate(var(--dx, 0px), var(--dy, 0px)) scale(1.38) rotate(12deg); opacity: 1; }
      72%  { transform: translate(var(--dx, 0px), var(--dy, 0px)) scale(1.0) rotate(28deg); opacity: 0.95; }
      100% { transform: translate(var(--dx, 0px), var(--dy, 0px)) scale(0.25) rotate(50deg); opacity: 0; }
    }
    @keyframes tlSpDrift {
      0%   { transform: translate(0, 0) scale(0.2); opacity: 0; }
      25%  { opacity: 1; }
      100% { transform: translate(var(--dx, 0px), var(--dy, 0px)) scale(0.75); opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      #svg-reveal-sparks * { animation: none !important; opacity: 0 !important; }
    }
  </style>
  <rect class="sp-halo" x="40" y="40" width="240" height="340" rx="18" />
  <rect class="sp-halo-epic" x="40" y="40" width="240" height="340" rx="18" />
  <g>
    <path class="sp-ray" pathLength="100" stroke="#FFC814" style="--d: 0.00s" d="M 36 36 L 16 16" />
    <path class="sp-ray" pathLength="100" stroke="#10B981" style="--d: 0.06s" d="M 78 32 L 72 14" />
    <path class="sp-ray" pathLength="100" stroke="#FFC814" style="--d: 0.08s" d="M 242 32 L 248 14" />
    <path class="sp-ray" pathLength="100" stroke="#1DC2E8" style="--d: 0.02s" d="M 284 36 L 304 16" />
    <path class="sp-ray" pathLength="100" stroke="#1DC2E8" style="--d: 0.05s" d="M 33 136 L 14 130" />
    <path class="sp-ray" pathLength="100" stroke="#F8245B" style="--d: 0.07s" d="M 287 128 L 306 122" />
    <path class="sp-ray" pathLength="100" stroke="#FFC814" style="--d: 0.09s" d="M 33 308 L 14 314" />
    <path class="sp-ray" pathLength="100" stroke="#10B981" style="--d: 0.04s" d="M 287 300 L 306 306" />
    <path class="sp-ray" pathLength="100" stroke="#F8245B" style="--d: 0.03s" d="M 36 384 L 16 404" />
    <path class="sp-ray" pathLength="100" stroke="#1DC2E8" style="--d: 0.08s" d="M 160 387 L 160 407" />
    <path class="sp-ray" pathLength="100" stroke="#6E1B8E" style="--d: 0.05s" d="M 284 384 L 304 404" />
  </g>
  <g>
    <path class="sp-star" fill="#FFC814" style="--d: 0.04s; --dx: -6px; --dy: -4px"
          d="M 20 64 Q 21.5 72.5 30 74 Q 21.5 75.5 20 84 Q 18.5 75.5 10 74 Q 18.5 72.5 20 64 Z" />
    <path class="sp-star" fill="#F8245B" style="--d: 0.07s; --dx: 6px; --dy: -4px"
          d="M 300 59 Q 301.6 68.4 311 70 Q 301.6 71.6 300 81 Q 298.4 71.6 289 70 Q 298.4 68.4 300 59 Z" />
    <path class="sp-star" fill="#10B981" style="--d: 0.11s; --dx: -7px; --dy: 0px"
          d="M 18 213 Q 19.3 220.7 27 222 Q 19.3 223.3 18 231 Q 16.7 223.3 9 222 Q 16.7 220.7 18 213 Z" />
    <path class="sp-star" fill="#FFC814" style="--d: 0.09s; --dx: 7px; --dy: 0px"
          d="M 302 204 Q 303.5 212.5 312 214 Q 303.5 215.5 302 224 Q 300.5 215.5 292 214 Q 300.5 212.5 302 204 Z" />
    <path class="sp-star" fill="#1DC2E8" style="--d: 0.12s; --dx: -6px; --dy: 5px"
          d="M 22 345 Q 23.3 352.7 31 354 Q 23.3 355.3 22 363 Q 20.7 355.3 13 354 Q 20.7 352.7 22 345 Z" />
    <path class="sp-star" fill="#F8245B" style="--d: 0.06s; --dx: 6px; --dy: 5px"
          d="M 298 342 Q 299.5 350.5 308 352 Q 299.5 353.5 298 362 Q 296.5 353.5 288 352 Q 296.5 350.5 298 342 Z" />
  </g>
  <g>
    <circle class="sp-dot" cx="56" cy="20" r="4" fill="#1DC2E8" style="--d: 0.05s; --dx: -4px; --dy: -7px" />
    <circle class="sp-dot" cx="266" cy="20" r="4.4" fill="none" stroke="#10B981" stroke-width="2.2" style="--d: 0.08s; --dx: 4px; --dy: -7px" />
    <circle class="sp-dot" cx="22" cy="174" r="3.8" fill="#F8245B" style="--d: 0.10s; --dx: -8px; --dy: -2px" />
    <circle class="sp-dot" cx="298" cy="168" r="4.2" fill="none" stroke="#6E1B8E" stroke-width="2.2" style="--d: 0.09s; --dx: 8px; --dy: -2px" />
    <circle class="sp-dot" cx="23" cy="268" r="4" fill="none" stroke="#6E1B8E" stroke-width="2.2" style="--d: 0.13s; --dx: -8px; --dy: 3px" />
    <circle class="sp-dot" cx="297" cy="262" r="3.8" fill="#1DC2E8" style="--d: 0.11s; --dx: 8px; --dy: 3px" />
    <circle class="sp-dot" cx="92" cy="400" r="4.2" fill="none" stroke="#FFC814" stroke-width="2.2" style="--d: 0.10s; --dx: -4px; --dy: 7px" />
    <circle class="sp-dot" cx="228" cy="400" r="3.8" fill="#10B981" style="--d: 0.07s; --dx: 4px; --dy: 7px" />
  </g>
</svg>`;
  }

  // 10. Battle & Classic Special Round ("Jahr raten ±2 Jahre") TuneLine SVGs
  const SVG_SPECIAL_SLIDER_20 = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
  <line x1="2.2" y1="14" x2="17.8" y2="14" stroke="#201547" stroke-opacity="0.24" stroke-width="2.2" stroke-linecap="round" />
  <rect x="5.4" y="11.6" width="9.2" height="4.8" rx="2.4" fill="#ECFDF5" stroke="#10B981" stroke-width="1.5" />
  <path d="M 10 2.4 C 12.2 2.4 13.7 3.9 13.7 6 C 13.7 8.4 10 11.4 10 11.4 C 10 11.4 6.3 8.4 6.3 6 C 6.3 3.9 7.8 2.4 10 2.4 Z" fill="#F8245B" stroke="#201547" stroke-width="1.5" stroke-linejoin="round" />
  <circle cx="10" cy="6" r="1.6" fill="#FFC814" />
</svg>`;

  const SVG_BATTLE_GUESS_FEATURE = `<svg id="svg-battle-guess-feature" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 124" width="180" height="124" role="img" aria-label="Battle Sonderrunde Jahres-Slider mit plus minus 2 Jahre Toleranz">
  <style>
    #svg-battle-guess-feature .bsf-thumb {
      transform-origin: 108px 90px;
      animation: tlBsfThumb 4s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    #svg-battle-guess-feature .bsf-zone {
      animation: tlBsfZoneGlow 4s ease-in-out infinite;
    }
    #svg-battle-guess-feature .bsf-card {
      transform-origin: 116px 38px;
      animation: tlBsfCardWin 4s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    #svg-battle-guess-feature .bsf-check {
      transform-origin: 136px 19px;
      animation: tlBsfCheckPop 4s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
    }
    #svg-battle-guess-feature .bsf-spark1 {
      transform-origin: 152px 24px;
      animation: tlBsfSpark 4s ease-out infinite;
    }
    #svg-battle-guess-feature .bsf-spark2 {
      transform-origin: 84px 20px;
      animation: tlBsfSpark 4s ease-out 0.12s infinite;
    }
    #svg-battle-guess-feature .bsf-bolt {
      transform-origin: 48px 38px;
      animation: tlBsfBolt 4s ease-in-out infinite;
    }
    @keyframes tlBsfThumb {
      0%, 10%  { transform: translateX(-62px); }
      26%      { transform: translateX(30px); }
      44%, 84% { transform: translateX(-8px); }
      94%, 100%{ transform: translateX(-62px); }
    }
    @keyframes tlBsfZoneGlow {
      0%, 40%  { fill: #F1F3F9; stroke: #1DC2E8; }
      46%, 84% { fill: #ECFDF5; stroke: #10B981; }
      92%, 100%{ fill: #F1F3F9; stroke: #1DC2E8; }
    }
    @keyframes tlBsfCardWin {
      0%, 40%  { transform: translateY(2px) scale(0.95); opacity: 0.72; }
      52%      { transform: translateY(-4px) scale(1.04); opacity: 1; }
      60%, 84% { transform: translateY(-2px) scale(1); opacity: 1; }
      94%, 100%{ transform: translateY(2px) scale(0.95); opacity: 0.72; }
    }
    @keyframes tlBsfCheckPop {
      0%, 44%  { transform: scale(0); opacity: 0; }
      55%      { transform: scale(1.18); opacity: 1; }
      63%, 84% { transform: scale(1); opacity: 1; }
      92%, 100%{ transform: scale(0); opacity: 0; }
    }
    @keyframes tlBsfSpark {
      0%, 45%  { transform: scale(0) rotate(-30deg); opacity: 0; }
      56%      { transform: scale(1.15) rotate(12deg); opacity: 1; }
      74%      { transform: scale(0.9) rotate(24deg); opacity: 0.9; }
      88%, 100%{ transform: scale(0) rotate(40deg); opacity: 0; }
    }
    @keyframes tlBsfBolt {
      0%, 40%  { transform: scale(1); }
      50%      { transform: scale(1.16); }
      62%, 100%{ transform: scale(1); }
    }
    @media (prefers-reduced-motion: reduce) {
      #svg-battle-guess-feature * { animation: none !important; }
      #svg-battle-guess-feature .bsf-thumb { transform: translateX(-8px); }
      #svg-battle-guess-feature .bsf-zone { fill: #ECFDF5; stroke: #10B981; }
      #svg-battle-guess-feature .bsf-card,
      #svg-battle-guess-feature .bsf-check,
      #svg-battle-guess-feature .bsf-spark1,
      #svg-battle-guess-feature .bsf-spark2 { opacity: 1; transform: none; }
    }
  </style>
  <g>
    <path d="M 28 29 C 36 29 36 38 46 38" fill="none" stroke="#1DC2E8" stroke-width="2.6" stroke-linecap="round" />
    <path d="M 28 47 C 36 47 36 38 46 38" fill="none" stroke="#FFC814" stroke-width="2.6" stroke-linecap="round" />
    <circle cx="24" cy="29" r="6" fill="#1DC2E8" stroke="#201547" stroke-width="2" />
    <circle cx="24" cy="29" r="2" fill="#FFFFFF" />
    <circle cx="24" cy="47" r="6" fill="#FFC814" stroke="#201547" stroke-width="2" />
    <circle cx="24" cy="47" r="2" fill="#FFFFFF" />
    <line x1="60" y1="38" x2="88" y2="38" stroke="#6E1B8E" stroke-width="2.2" stroke-dasharray="3 3" stroke-linecap="round" opacity="0.6" />
    <g class="bsf-bolt">
      <circle cx="48" cy="38" r="11" fill="#6E1B8E" stroke="#201547" stroke-width="2.2" />
      <path d="M 49.6 31.8 L 43.8 38.6 H 47.8 L 46.2 44.2 L 52.2 37.4 H 48.2 Z" fill="#FFC814" />
    </g>
  </g>
  <g class="bsf-card">
    <rect x="96" y="14" width="40" height="50" rx="6" fill="#FFFFFF" stroke="#201547" stroke-width="2.4" />
    <rect x="101" y="19" width="30" height="8" rx="2.5" fill="#6E1B8E" />
    <rect x="104" y="33" width="24" height="5" rx="2.5" fill="#FFC814" />
    <rect x="106" y="42" width="20" height="3" rx="1.5" fill="#201547" opacity="0.6" />
    <rect x="109" y="49" width="14" height="3" rx="1.5" fill="#1DC2E8" />
    <g class="bsf-check">
      <circle cx="136" cy="19" r="8.5" fill="#10B981" stroke="#201547" stroke-width="2" />
      <path d="M 132.4 19.2 L 134.9 21.7 L 139.8 16.5" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
    </g>
  </g>
  <path class="bsf-spark1" fill="#FFC814" d="M 152 17 Q 153 23 159 24 Q 153 25 152 31 Q 151 25 145 24 Q 151 23 152 17 Z" />
  <path class="bsf-spark2" fill="#F8245B" d="M 84 15 Q 84.8 19.2 89 20 Q 84.8 20.8 84 25 Q 83.2 20.8 79 20 Q 83.2 19.2 84 15 Z" />
  <line x1="108" y1="68" x2="108" y2="79" stroke="#10B981" stroke-width="2" stroke-dasharray="2.5 2.5" stroke-linecap="round" opacity="0.7" />
  <line x1="20" y1="90" x2="160" y2="90" stroke="#201547" stroke-opacity="0.16" stroke-width="6" stroke-linecap="round" />
  <rect class="bsf-zone" x="82" y="82" width="52" height="16" rx="8" fill="#F1F3F9" stroke="#1DC2E8" stroke-width="2" />
  <line x1="108" y1="79" x2="108" y2="101" stroke="#FFC814" stroke-width="2.6" stroke-linecap="round" />
  <g class="bsf-thumb">
    <circle cx="108" cy="90" r="8" fill="#F8245B" stroke="#201547" stroke-width="2.4" />
    <circle cx="108" cy="90" r="2.7" fill="#FFFFFF" />
  </g>
  <rect x="92" y="104" width="32" height="14" rx="7" fill="#201547" />
  <text x="108" y="114.2" text-anchor="middle" fill="#10B981" font-family="system-ui, -apple-system, sans-serif" font-size="9.5" font-weight="800">±2 J.</text>
</svg>`;

  function renderBattleRoundIntroSvg(roundKey = "") {
    const keyAttr = roundKey ? ` data-round-key="${String(roundKey).replace(/[^a-zA-Z0-9_-]/g, "")}"` : "";
    return `<svg id="svg-battle-round-intro"${keyAttr} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 144" width="280" height="144" role="img" aria-label="Sonderrunde Jahr raten Eingangsanimation">
  <style>
    #svg-battle-round-intro .bri-ribbon {
      fill: none;
      stroke-width: 5.5;
      stroke-linecap: round;
      stroke-dasharray: 100;
      stroke-dashoffset: 100;
      animation: tlBriRibbon 0.55s cubic-bezier(0.22, 1, 0.36, 1) var(--d, 0s) both;
    }
    #svg-battle-round-intro .bri-sonar {
      transform-origin: 140px 52px;
      animation: tlBriSonar 0.95s cubic-bezier(0.16, 1, 0.3, 1) 0.18s both;
    }
    #svg-battle-round-intro .bri-card-back {
      transform-origin: 140px 52px;
      animation: tlBriBackPop 0.65s cubic-bezier(0.34, 1.56, 0.64, 1) 0.16s both;
    }
    #svg-battle-round-intro .bri-emblem {
      transform-origin: 140px 52px;
      animation: tlBriEmblemPop 0.65s cubic-bezier(0.34, 1.56, 0.64, 1) 0.12s both;
    }
    #svg-battle-round-intro .bri-bolt {
      transform-origin: 140px 55px;
      animation: tlBriBoltPulse 1.6s ease-in-out 0.8s infinite;
    }
    #svg-battle-round-intro .bri-track {
      transform-origin: 140px 106px;
      animation: tlBriScaleX 0.45s cubic-bezier(0.22, 1, 0.36, 1) 0.38s both;
    }
    #svg-battle-round-intro .bri-zone {
      transform-origin: 140px 106px;
      animation: tlBriScaleX 0.48s cubic-bezier(0.34, 1.56, 0.64, 1) 0.56s both;
    }
    #svg-battle-round-intro .bri-thumb {
      transform-origin: 140px 106px;
      animation: tlBriThumbSnap 0.72s cubic-bezier(0.22, 1, 0.36, 1) 0.52s both;
    }
    #svg-battle-round-intro .bri-badge {
      transform-origin: 140px 129px;
      animation: tlBriBadgePop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) 0.78s both;
    }
    #svg-battle-round-intro .bri-spark {
      transform-box: fill-box;
      transform-origin: center;
      animation: tlBriSparkPop 0.65s cubic-bezier(0.34, 1.56, 0.64, 1) var(--d, 0.35s) both;
    }
    @keyframes tlBriRibbon {
      from { stroke-dashoffset: 100; opacity: 0; }
      25%  { opacity: 1; }
      to   { stroke-dashoffset: 0; opacity: 1; }
    }
    @keyframes tlBriSonar {
      0%   { transform: scale(0.5); opacity: 0.9; }
      100% { transform: scale(1.9); opacity: 0; }
    }
    @keyframes tlBriBackPop {
      0%   { transform: scale(0.2) rotate(0deg); opacity: 0; }
      100% { transform: scale(1) rotate(-9deg); opacity: 1; }
    }
    @keyframes tlBriEmblemPop {
      0%   { transform: scale(0.2) translateY(12px); opacity: 0; }
      100% { transform: scale(1) translateY(0); opacity: 1; }
    }
    @keyframes tlBriBoltPulse {
      0%, 100% { transform: scale(1); }
      50%      { transform: scale(1.1); }
    }
    @keyframes tlBriScaleX {
      0%   { transform: scaleX(0); opacity: 0; }
      100% { transform: scaleX(1); opacity: 1; }
    }
    @keyframes tlBriThumbSnap {
      0%   { transform: translateX(-82px) scale(0.4); opacity: 0; }
      25%  { opacity: 1; }
      62%  { transform: translateX(34px) scale(1.06); opacity: 1; }
      100% { transform: translateX(0px) scale(1); opacity: 1; }
    }
    @keyframes tlBriBadgePop {
      0%   { transform: scale(0.4) translateY(-4px); opacity: 0; }
      100% { transform: scale(1) translateY(0); opacity: 1; }
    }
    @keyframes tlBriSparkPop {
      0%   { transform: scale(0) rotate(-35deg); opacity: 0; }
      65%  { transform: scale(1.22) rotate(10deg); opacity: 1; }
      100% { transform: scale(1) rotate(0deg); opacity: 1; }
    }
    @media (prefers-reduced-motion: reduce) {
      #svg-battle-round-intro * { animation: none !important; opacity: 1; stroke-dashoffset: 0; transform: none; }
      #svg-battle-round-intro .bri-sonar { opacity: 0; }
      #svg-battle-round-intro .bri-card-back { transform: rotate(-9deg); }
    }
  </style>
  <g>
    <path class="bri-ribbon" pathLength="100" stroke="#6E1B8E" style="--d: 0.00s" d="M 18 42 L 106 42" />
    <path class="bri-ribbon" pathLength="100" stroke="#1DC2E8" style="--d: 0.06s" d="M 10 52 L 106 52" />
    <path class="bri-ribbon" pathLength="100" stroke="#FFC814" style="--d: 0.12s" d="M 24 62 L 106 62" />
  </g>
  <g>
    <path class="bri-ribbon" pathLength="100" stroke="#6E1B8E" style="--d: 0.00s" d="M 262 42 L 174 42" />
    <path class="bri-ribbon" pathLength="100" stroke="#1DC2E8" style="--d: 0.06s" d="M 270 52 L 174 52" />
    <path class="bri-ribbon" pathLength="100" stroke="#FFC814" style="--d: 0.12s" d="M 256 62 L 174 62" />
  </g>
  <circle class="bri-sonar" cx="140" cy="52" r="28" fill="none" stroke="#F8245B" stroke-width="3" />
  <g class="bri-card-back">
    <rect x="115" y="20" width="50" height="64" rx="10" fill="#6E1B8E" stroke="#201547" stroke-width="2.6" />
  </g>
  <g class="bri-emblem">
    <rect x="115" y="20" width="50" height="64" rx="10" fill="#FFFFFF" stroke="#201547" stroke-width="2.8" />
    <rect x="122" y="27" width="36" height="9" rx="3.5" fill="#F8245B" />
    <circle cx="127" cy="31.5" r="2" fill="#FFFFFF" />
    <rect x="132" y="30.2" width="21" height="2.6" rx="1.3" fill="#FFFFFF" opacity="0.92" />
    <g class="bri-bolt">
      <circle cx="140" cy="55" r="13.5" fill="#201547" />
      <path d="M 142.2 46.8 L 134.8 55.8 H 139.8 L 137.8 63.2 L 145.2 54.2 H 140.2 Z" fill="#FFC814" />
    </g>
    <line x1="125" y1="76" x2="155" y2="76" stroke="#1DC2E8" stroke-width="3" stroke-linecap="round" />
  </g>
  <path class="bri-spark" fill="#FFC814" style="--d: 0.30s" d="M 78 16 Q 79.4 23.6 87 25 Q 79.4 26.4 78 34 Q 76.6 26.4 69 25 Q 76.6 23.6 78 16 Z" />
  <path class="bri-spark" fill="#1DC2E8" style="--d: 0.36s" d="M 202 15 Q 203.2 21.8 210 23 Q 203.2 24.2 202 31 Q 200.8 24.2 194 23 Q 200.8 21.8 202 15 Z" />
  <circle class="bri-spark" cx="62" cy="76" r="4" fill="#F8245B" style="--d: 0.42s" />
  <circle class="bri-spark" cx="218" cy="76" r="4.2" fill="none" stroke="#10B981" stroke-width="2.4" style="--d: 0.44s" />
  <line class="bri-track" x1="40" y1="106" x2="240" y2="106" stroke="#FFFFFF" stroke-opacity="0.28" stroke-width="6.5" stroke-linecap="round" />
  <g class="bri-zone">
    <rect x="102" y="98" width="76" height="16" rx="8" fill="#ECFDF5" stroke="#10B981" stroke-width="2.2" />
    <line x1="140" y1="95" x2="140" y2="117" stroke="#FFC814" stroke-width="2.8" stroke-linecap="round" />
  </g>
  <g class="bri-thumb">
    <circle cx="140" cy="106" r="8.5" fill="#F8245B" stroke="#201547" stroke-width="2.5" />
    <circle cx="140" cy="106" r="2.8" fill="#FFFFFF" />
  </g>
  <g class="bri-badge">
    <rect x="108" y="120" width="64" height="18" rx="9" fill="#201547" />
    <text x="140" y="132.5" text-anchor="middle" fill="#FFC814" font-family="system-ui, -apple-system, sans-serif" font-size="10.5" font-weight="800" letter-spacing="0.4">±2 JAHRE</text>
  </g>
</svg>`;
  }

  const SVG_BATTLE_ROUND_INTRO = renderBattleRoundIntroSvg();

  function renderExactYearRewardSvg(opts = {}) {
    const size = Number(opts.size) > 0 ? Number(opts.size) : 96;
    const svgId = opts.id ? String(opts.id).replace(/[^a-zA-Z0-9_-]/g, "") : "svg-exact-year-reward";
    const keyAttr = opts.roundKey ? ` data-round-key="${String(opts.roundKey).replace(/[^a-zA-Z0-9_-]/g, "")}"` : "";
    return `<svg id="${svgId}"${keyAttr} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="${size}" height="${size}" role="img" aria-label="Exaktes Jahr getroffen Belohnungsanimation">
  <style>
    #${svgId} .exr-halo {
      transform-origin: 48px 50px;
      animation: tlExrHalo 0.95s cubic-bezier(0.16, 1, 0.3, 1) 0.12s both;
    }
    #${svgId} .exr-ray {
      fill: none;
      stroke-width: 3;
      stroke-linecap: round;
      stroke-dasharray: 45 100;
      stroke-dashoffset: 45;
      animation: tlExrRay 0.85s cubic-bezier(0.22, 1, 0.36, 1) var(--d, 0.12s) both;
    }
    #${svgId} .exr-disc {
      transform-origin: 48px 50px;
      animation: tlExrDiscPop 0.65s cubic-bezier(0.34, 1.56, 0.64, 1) both;
    }
    #${svgId} .exr-center {
      transform-origin: 48px 50px;
      animation: tlExrBullseye 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) 0.2s both;
    }
    #${svgId} .exr-crown {
      transform-origin: 48px 27px;
      animation: tlExrCrownPop 0.7s cubic-bezier(0.34, 1.56, 0.64, 1) 0.22s both;
    }
    #${svgId} .exr-pill {
      transform-origin: 48px 72px;
      animation: tlExrPillPop 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) 0.32s both;
    }
    #${svgId} .exr-spark {
      transform-box: fill-box;
      transform-origin: center;
      animation:
        tlExrSparkIn 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) var(--d, 0.25s) both,
        tlExrTwinkle 2.2s ease-in-out var(--t, 0.9s) infinite;
    }
    @keyframes tlExrHalo {
      0%   { transform: scale(0.85); opacity: 0.9; }
      100% { transform: scale(1.75); opacity: 0; }
    }
    @keyframes tlExrRay {
      0%   { stroke-dashoffset: 45; opacity: 0; }
      22%  { opacity: 1; }
      80%  { stroke-dashoffset: -100; opacity: 0.9; }
      100% { stroke-dashoffset: -100; opacity: 0; }
    }
    @keyframes tlExrDiscPop {
      0%   { transform: scale(0.25) rotate(-20deg); opacity: 0; }
      100% { transform: scale(1) rotate(0deg); opacity: 1; }
    }
    @keyframes tlExrBullseye {
      0%   { transform: scale(0); }
      70%  { transform: scale(1.35); }
      100% { transform: scale(1); }
    }
    @keyframes tlExrCrownPop {
      0%   { transform: translateY(10px) scale(0.2) rotate(-14deg); opacity: 0; }
      65%  { transform: translateY(-2px) scale(1.12) rotate(5deg); opacity: 1; }
      100% { transform: translateY(0) scale(1) rotate(0deg); opacity: 1; }
    }
    @keyframes tlExrPillPop {
      0%   { transform: translateY(-6px) scale(0.4); opacity: 0; }
      100% { transform: translateY(0) scale(1); opacity: 1; }
    }
    @keyframes tlExrSparkIn {
      0%   { transform: scale(0) rotate(-40deg); opacity: 0; }
      100% { transform: scale(1) rotate(0deg); opacity: 1; }
    }
    @keyframes tlExrTwinkle {
      0%, 100% { transform: scale(1) rotate(0deg); opacity: 1; }
      50%      { transform: scale(0.72) rotate(18deg); opacity: 0.65; }
    }
    @media (prefers-reduced-motion: reduce) {
      #${svgId} * { animation: none !important; opacity: 1; transform: none; }
      #${svgId} .exr-halo,
      #${svgId} .exr-ray { opacity: 0; }
    }
  </style>
  <circle class="exr-halo" cx="48" cy="50" r="21" fill="none" stroke="#FFC814" stroke-width="3.5" />
  <g>
    <path class="exr-ray" pathLength="100" stroke="#1DC2E8" style="--d: 0.10s" d="M 30 33 L 19 22" />
    <path class="exr-ray" pathLength="100" stroke="#F8245B" style="--d: 0.12s" d="M 66 33 L 77 22" />
    <path class="exr-ray" pathLength="100" stroke="#FFC814" style="--d: 0.14s" d="M 24 50 L 9 50" />
    <path class="exr-ray" pathLength="100" stroke="#FFC814" style="--d: 0.14s" d="M 72 50 L 87 50" />
    <path class="exr-ray" pathLength="100" stroke="#10B981" style="--d: 0.16s" d="M 30 67 L 19 78" />
    <path class="exr-ray" pathLength="100" stroke="#6E1B8E" style="--d: 0.16s" d="M 66 67 L 77 78" />
  </g>
  <g class="exr-crown">
    <path d="M 36.5 27.5 L 38.8 16.2 L 43.8 21.6 L 48 13.5 L 52.2 21.6 L 57.2 16.2 L 59.5 27.5 Z" fill="#FFC814" stroke="#201547" stroke-width="2.2" stroke-linejoin="round" />
    <circle cx="48" cy="23.2" r="2" fill="#F8245B" />
  </g>
  <g class="exr-disc">
    <circle cx="48" cy="50" r="21" fill="#FFC814" stroke="#201547" stroke-width="2.6" />
    <circle cx="48" cy="50" r="14.5" fill="#FFFFFF" stroke="#201547" stroke-width="1.8" />
    <circle cx="48" cy="50" r="9" fill="#1DC2E8" />
    <circle class="exr-center" cx="48" cy="50" r="4.4" fill="#F8245B" stroke="#FFFFFF" stroke-width="1.3" />
  </g>
  <g class="exr-pill">
    <rect x="29" y="64" width="38" height="18" rx="9" fill="#201547" stroke="#FFFFFF" stroke-width="1.8" />
    <text x="48" y="76.5" text-anchor="middle" fill="#FFC814" font-family="system-ui, -apple-system, sans-serif" font-size="11.5" font-weight="800">±0</text>
  </g>
  <path class="exr-spark" fill="#FFC814" style="--d: 0.24s; --t: 0.9s" d="M 15 17 Q 16.1 22.9 22 24 Q 16.1 25.1 15 31 Q 13.9 25.1 8 24 Q 13.9 22.9 15 17 Z" />
  <path class="exr-spark" fill="#1DC2E8" style="--d: 0.30s; --t: 1.2s" d="M 81 15 Q 81.9 20.1 87 21 Q 81.9 21.9 81 27 Q 80.1 21.9 75 21 Q 80.1 20.1 81 15 Z" />
  <path class="exr-spark" fill="#F8245B" style="--d: 0.34s; --t: 1.5s" d="M 14 70 Q 14.9 74.1 19 75 Q 14.9 75.9 14 80 Q 13.1 75.9 9 75 Q 13.1 74.1 14 70 Z" />
  <path class="exr-spark" fill="#10B981" style="--d: 0.28s; --t: 1.1s" d="M 82 68 Q 83 73 88 74 Q 83 75 82 80 Q 81 75 76 74 Q 81 73 82 68 Z" />
</svg>`;
  }

  const SVG_EXACT_YEAR_REWARD = renderExactYearRewardSvg({ size: 96 });

  const SVG_FEATURE_OBJECTION = `<svg id="svg-feature-objection" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 124" width="180" height="124" role="img" aria-label="Einspruch Aktion Animation: Karte gegen 2 Extra klauen">
  <style>
    #svg-feature-objection .obj-card {
      transform-origin: 75px 86px;
      animation: tlObjCardSteal 4.8s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    #svg-feature-objection .obj-shield {
      transform-origin: 147px 24px;
      animation: tlObjShieldPop 4.8s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
    }
    #svg-feature-objection .obj-sonar {
      transform-origin: 147px 24px;
      animation: tlObjSonar 4.8s ease-out infinite;
    }
    #svg-feature-objection .obj-cost {
      transform-origin: 114px 24px;
      animation: tlObjCostPop 4.8s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
    }
    #svg-feature-objection .obj-target-arrow {
      stroke-dasharray: 32;
      stroke-dashoffset: 32;
      animation: tlObjArrowDown 4.8s ease-out infinite;
    }
    #svg-feature-objection .obj-target-slot {
      animation: tlObjSlotGlow 4.8s ease-in-out infinite;
    }
    #svg-feature-objection .obj-miss {
      transform-origin: 75px 86px;
      animation: tlObjMissPop 4.8s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
    }
    #svg-feature-objection .obj-arc {
      stroke-dasharray: 100;
      stroke-dashoffset: 100;
      animation: tlObjStealArc 4.8s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    #svg-feature-objection .obj-win {
      transform-origin: 158px 70px;
      animation: tlObjWinPop 4.8s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
    }
    #svg-feature-objection .obj-spark {
      transform-box: fill-box;
      transform-origin: center;
      animation: tlObjSpark 4.8s ease-out infinite;
    }
    @keyframes tlObjCardSteal {
      0%, 6%   { opacity: 0; transform: translate(0px, -18px) scale(0.86); }
      16%, 40% { opacity: 1; transform: translate(0px, 0px) scale(1); }
      49%      { opacity: 1; transform: translate(36px, -24px) rotate(10deg) scale(1.06); }
      57%      { opacity: 1; transform: translate(72px, 1px) rotate(-2deg) scale(1.03); }
      62%, 86% { opacity: 1; transform: translate(72px, 0px) rotate(0deg) scale(1); }
      94%, 100%{ opacity: 0; transform: translate(72px, 0px) scale(0.92); }
    }
    @keyframes tlObjShieldPop {
      0%, 16%  { opacity: 0; transform: scale(0.35); }
      25%      { opacity: 1; transform: scale(1.12); }
      30%, 86% { opacity: 1; transform: scale(1); }
      94%, 100%{ opacity: 0; transform: scale(0.85); }
    }
    @keyframes tlObjSonar {
      0%, 18%  { opacity: 0; transform: scale(0.75); }
      24%      { opacity: 0.8; }
      42%, 100%{ opacity: 0; transform: scale(1.65); }
    }
    @keyframes tlObjCostPop {
      0%, 20%  { opacity: 0; transform: translateX(8px) scale(0.75); }
      29%, 86% { opacity: 1; transform: translateX(0px) scale(1); }
      94%, 100%{ opacity: 0; transform: translateX(0px) scale(0.85); }
    }
    @keyframes tlObjArrowDown {
      0%, 24%  { stroke-dashoffset: 32; opacity: 0; }
      32%, 84% { stroke-dashoffset: 0; opacity: 1; }
      92%, 100%{ stroke-dashoffset: 0; opacity: 0; }
    }
    @keyframes tlObjSlotGlow {
      0%, 26%  { stroke: #201547; stroke-opacity: 0.2; fill: transparent; }
      34%, 54% { stroke: #6E1B8E; stroke-opacity: 0.9; fill: #F3E8FF; }
      58%, 86% { stroke: #10B981; stroke-opacity: 0.95; fill: #ECFDF5; }
      94%, 100%{ stroke: #201547; stroke-opacity: 0.2; fill: transparent; }
    }
    @keyframes tlObjMissPop {
      0%, 42%  { opacity: 0; transform: scale(0.2); }
      50%, 86% { opacity: 1; transform: scale(1); }
      94%, 100%{ opacity: 0; transform: scale(0.8); }
    }
    @keyframes tlObjStealArc {
      0%, 40%  { stroke-dashoffset: 100; opacity: 0; }
      44%      { opacity: 0.9; }
      58%, 84% { stroke-dashoffset: 0; opacity: 0.85; }
      92%, 100%{ stroke-dashoffset: 0; opacity: 0; }
    }
    @keyframes tlObjWinPop {
      0%, 56%  { opacity: 0; transform: scale(0); }
      65%      { opacity: 1; transform: scale(1.18); }
      71%, 86% { opacity: 1; transform: scale(1); }
      94%, 100%{ opacity: 0; transform: scale(0); }
    }
    @keyframes tlObjSpark {
      0%, 58%  { opacity: 0; transform: scale(0) rotate(-30deg); }
      68%      { opacity: 1; transform: scale(1.15) rotate(12deg); }
      82%      { opacity: 0.9; transform: scale(0.95) rotate(24deg); }
      92%, 100%{ opacity: 0; transform: scale(0) rotate(40deg); }
    }
    @media (prefers-reduced-motion: reduce) {
      #svg-feature-objection * { animation: none !important; }
      #svg-feature-objection .obj-card { opacity: 1; transform: translate(72px, 0px); }
      #svg-feature-objection .obj-shield,
      #svg-feature-objection .obj-cost,
      #svg-feature-objection .obj-miss,
      #svg-feature-objection .obj-win,
      #svg-feature-objection .obj-spark { opacity: 1; transform: none; }
      #svg-feature-objection .obj-target-arrow,
      #svg-feature-objection .obj-arc { opacity: 0.85; stroke-dashoffset: 0; }
      #svg-feature-objection .obj-target-slot { stroke: #10B981; stroke-opacity: 0.9; fill: #ECFDF5; }
      #svg-feature-objection .obj-sonar { opacity: 0; }
    }
  </style>
  <g>
    <circle cx="35" cy="25" r="9.5" fill="#1DC2E8" stroke="#201547" stroke-width="2.2" />
    <circle cx="35" cy="25" r="3" fill="#FFFFFF" />
    <path d="M 46 27 Q 68 32 73 61" fill="none" stroke="#1DC2E8" stroke-width="2" stroke-dasharray="3 3" stroke-linecap="round" opacity="0.7" />
  </g>
  <circle class="obj-sonar" cx="147" cy="24" r="13" fill="none" stroke="#F8245B" stroke-width="2.4" />
  <g class="obj-cost">
    <rect x="96" y="16" width="34" height="16" rx="8" fill="#201547" />
    <path d="M 105 19.6 L 106.2 22.1 L 108.9 22.4 L 106.9 24.3 L 107.4 27 L 105 25.6 L 102.6 27 L 103.1 24.3 L 101.1 22.4 L 103.8 22.1 Z" fill="#FFC814" />
    <text x="119.5" y="27.3" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, sans-serif" font-size="9.5" font-weight="800">-2</text>
  </g>
  <g class="obj-shield">
    <path d="M 147 11 L 158 15.6 V 23.2 C 158 29.5 153.2 33.8 147 36.2 C 140.8 33.8 136 29.5 136 23.2 V 15.6 Z" fill="#F8245B" stroke="#201547" stroke-width="2.2" stroke-linejoin="round" />
    <line x1="147" y1="17.5" x2="147" y2="25.2" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" />
    <circle cx="147" cy="29.8" r="1.6" fill="#FFC814" />
  </g>
  <path class="obj-target-arrow" d="M 147 41 V 61 M 143.5 57.5 L 147 61.5 L 150.5 57.5" fill="none" stroke="#6E1B8E" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
  <line x1="14" y1="86" x2="166" y2="86" stroke="#1DC2E8" stroke-width="3.8" stroke-linecap="round" />
  <circle cx="14" cy="86" r="2.8" fill="#1DC2E8" />
  <circle cx="166" cy="86" r="2.8" fill="#1DC2E8" />
  <g>
    <rect x="24" y="70" width="22" height="32" rx="4.5" fill="#FFFFFF" stroke="#201547" stroke-width="2.3" />
    <rect x="28" y="74" width="14" height="4.5" rx="1.8" fill="#1DC2E8" />
    <rect x="29" y="84" width="12" height="2.8" rx="1.4" fill="#201547" />
    <rect x="31" y="90" width="8" height="2.4" rx="1.2" fill="#201547" opacity="0.35" />
    <rect x="104" y="70" width="22" height="32" rx="4.5" fill="#FFFFFF" stroke="#201547" stroke-width="2.3" />
    <rect x="108" y="74" width="14" height="4.5" rx="1.8" fill="#FFC814" />
    <rect x="109" y="84" width="12" height="2.8" rx="1.4" fill="#201547" />
    <rect x="111" y="90" width="8" height="2.4" rx="1.2" fill="#201547" opacity="0.35" />
  </g>
  <rect x="64" y="70" width="22" height="32" rx="4.5" fill="none" stroke="#201547" stroke-opacity="0.2" stroke-width="1.8" stroke-dasharray="3 3" />
  <rect class="obj-target-slot" x="136" y="70" width="22" height="32" rx="4.5" fill="none" stroke="#201547" stroke-opacity="0.2" stroke-width="2" stroke-dasharray="3 3" />
  <g class="obj-miss">
    <circle cx="75" cy="86" r="7.5" fill="#FFF0F4" stroke="#F8245B" stroke-width="2" />
    <path d="M 72.3 83.3 L 77.7 88.7 M 77.7 83.3 L 72.3 88.7" stroke="#F8245B" stroke-width="2" stroke-linecap="round" />
  </g>
  <path class="obj-arc" pathLength="100" d="M 75 66 Q 111 42 145 64" fill="none" stroke="#6E1B8E" stroke-width="2.6" stroke-linecap="round" />
  <g class="obj-card">
    <rect x="64" y="70" width="22" height="32" rx="4.5" fill="#F8245B" stroke="#201547" stroke-width="2.3" />
    <circle cx="75" cy="86" r="5.5" fill="#FFFFFF" />
    <circle cx="75" cy="86" r="1.9" fill="#201547" />
  </g>
  <g class="obj-win">
    <circle cx="158" cy="70" r="7.5" fill="#10B981" stroke="#201547" stroke-width="1.8" />
    <path d="M 154.8 70.2 L 157 72.4 L 161.4 67.8" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  </g>
  <path class="obj-spark" fill="#FFC814" d="M 169 51 Q 169.8 55.2 174 56 Q 169.8 56.8 169 61 Q 168.2 56.8 164 56 Q 168.2 55.2 169 51 Z" />
  <path class="obj-spark" fill="#6E1B8E" d="M 131 54 Q 131.7 57.3 135 58 Q 131.7 58.7 131 62 Q 130.3 58.7 127 58 Q 130.3 57.3 131 54 Z" />
</svg>`;

  function renderActionObjectionSvg(opts = {}) {
    const size = Number(opts.size) > 0 ? Number(opts.size) : 32;
    const svgId = opts.id ? String(opts.id).replace(/[^a-zA-Z0-9_-]/g, "") : "svg-action-objection";
    return `<svg id="${svgId}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${size}" height="${size}" role="img" aria-hidden="true">
  <style>
    #${svgId} .ao-ring {
      transform-origin: 16px 16px;
      animation: tlAoPulse 1.8s cubic-bezier(0.2, 0.7, 0.3, 1) infinite;
    }
    #${svgId} .ao-shield {
      transform-origin: 16px 16px;
      animation: tlAoWiggle 1.8s ease-in-out infinite;
    }
    #${svgId} .ao-spark {
      transform-box: fill-box;
      transform-origin: center;
      animation: tlAoSpark 1.8s ease-in-out infinite;
    }
    @keyframes tlAoPulse {
      0%        { transform: scale(0.85); opacity: 0.85; }
      65%, 100% { transform: scale(1.42); opacity: 0; }
    }
    @keyframes tlAoWiggle {
      0%, 58%, 100% { transform: rotate(0deg) scale(1); }
      66%           { transform: rotate(-9deg) scale(1.06); }
      74%           { transform: rotate(8deg) scale(1.06); }
      82%           { transform: rotate(-4deg) scale(1.02); }
      90%           { transform: rotate(0deg) scale(1); }
    }
    @keyframes tlAoSpark {
      0%, 55%, 100% { transform: scale(0.45) rotate(0deg); opacity: 0.35; }
      74%           { transform: scale(1.15) rotate(35deg); opacity: 1; }
    }
    @media (prefers-reduced-motion: reduce) {
      #${svgId} * { animation: none !important; }
      #${svgId} .ao-ring { opacity: 0; }
      #${svgId} .ao-spark { opacity: 1; transform: none; }
    }
  </style>
  <circle class="ao-ring" cx="16" cy="16" r="10.5" fill="none" stroke="#FFC814" stroke-width="2.2" />
  <g class="ao-shield">
    <path d="M 16 4.5 L 26 8.8 V 15.8 C 26 21.8 21.6 25.8 16 28 C 10.4 25.8 6 21.8 6 15.8 V 8.8 Z" fill="#F8245B" stroke="#201547" stroke-width="2.2" stroke-linejoin="round" />
    <path d="M 16 7.5 L 23 10.5 V 15.3" fill="none" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="1.5" stroke-linecap="round" />
    <line x1="16" y1="10.8" x2="16" y2="17.8" stroke="#FFFFFF" stroke-width="2.8" stroke-linecap="round" />
    <circle cx="16" cy="22.1" r="1.7" fill="#FFC814" />
  </g>
  <path class="ao-spark" fill="#FFC814" d="M 27 2.2 Q 27.5 4.7 30 5.2 Q 27.5 5.7 27 8.2 Q 26.5 5.7 24 5.2 Q 26.5 4.7 27 2.2 Z" />
</svg>`;
  }

  const SVG_ACTION_OBJECTION = renderActionObjectionSvg({ size: 32 });

  const SVG_FEATURE_SURE = `<svg id="svg-feature-sure" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 124" width="180" height="124" role="img" aria-label="Sicher Aktion Animation: 1 Extra einsetzen und bei Treffer plus 1 Extra gewinnen">
  <style>
    #svg-feature-sure .fs-sonar {
      transform-origin: 34px 28px;
      animation: tlFsSonar 4.6s ease-out infinite;
    }
    #svg-feature-sure .fs-diamond {
      transform-origin: 34px 28px;
      animation: tlFsDiamond 4.6s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
    }
    #svg-feature-sure .fs-gem-fill {
      animation: tlFsGemColor 4.6s ease-in-out infinite;
    }
    #svg-feature-sure .fs-stake {
      transform-origin: 34px 50px;
      animation: tlFsStake 4.6s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
    }
    #svg-feature-sure .fs-link {
      stroke-dasharray: 60;
      stroke-dashoffset: 60;
      animation: tlFsLink 4.6s ease-out infinite;
    }
    #svg-feature-sure .fs-card {
      transform-origin: 90px 90px;
      animation: tlFsCardDrop 4.6s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    #svg-feature-sure .fs-slot {
      animation: tlFsSlotGlow 4.6s ease-in-out infinite;
    }
    #svg-feature-sure .fs-check {
      transform-origin: 102px 74px;
      animation: tlFsPop 4.6s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
    }
    #svg-feature-sure .fs-arc {
      stroke-dasharray: 80;
      stroke-dashoffset: 80;
      animation: tlFsArc 4.6s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    #svg-feature-sure .fs-reward {
      transform-origin: 140px 30px;
      animation: tlFsRewardPop 4.6s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
    }
    #svg-feature-sure .fs-spark {
      transform-box: fill-box;
      transform-origin: center;
      animation: tlFsSpark 4.6s ease-out infinite;
    }
    @keyframes tlFsSonar {
      0%, 8%   { opacity: 0; transform: scale(0.75); }
      14%      { opacity: 0.8; }
      32%, 100%{ opacity: 0; transform: scale(1.65); }
    }
    @keyframes tlFsDiamond {
      0%, 6%   { transform: scale(0.88); }
      16%, 44% { transform: scale(1.04); }
      52%      { transform: scale(1.16); }
      60%, 88% { transform: scale(1); }
      96%, 100%{ transform: scale(0.88); }
    }
    @keyframes tlFsGemColor {
      0%, 44%  { fill: #F8245B; }
      52%, 88% { fill: #FFC814; }
      96%, 100%{ fill: #F8245B; }
    }
    @keyframes tlFsStake {
      0%, 8%   { opacity: 0; transform: translateY(-4px) scale(0.8); }
      18%, 88% { opacity: 1; transform: translateY(0px) scale(1); }
      95%, 100%{ opacity: 0; transform: translateY(0px) scale(0.85); }
    }
    @keyframes tlFsLink {
      0%, 14%  { stroke-dashoffset: 60; opacity: 0; }
      26%, 84% { stroke-dashoffset: 0; opacity: 0.7; }
      94%, 100%{ stroke-dashoffset: 0; opacity: 0; }
    }
    @keyframes tlFsCardDrop {
      0%, 24%  { opacity: 0; transform: translateY(-20px) scale(0.86); }
      38%      { opacity: 1; transform: translateY(1.5px) scale(1.04); }
      44%, 88% { opacity: 1; transform: translateY(0px) scale(1); }
      95%, 100%{ opacity: 0; transform: translateY(0px) scale(0.92); }
    }
    @keyframes tlFsSlotGlow {
      0%, 38%  { stroke: #201547; stroke-opacity: 0.2; fill: transparent; }
      46%, 88% { stroke: #10B981; stroke-opacity: 0.95; fill: #ECFDF5; }
      95%, 100%{ stroke: #201547; stroke-opacity: 0.2; fill: transparent; }
    }
    @keyframes tlFsPop {
      0%, 44%  { opacity: 0; transform: scale(0); }
      54%      { opacity: 1; transform: scale(1.18); }
      60%, 88% { opacity: 1; transform: scale(1); }
      95%, 100%{ opacity: 0; transform: scale(0); }
    }
    @keyframes tlFsArc {
      0%, 46%  { stroke-dashoffset: 80; opacity: 0; }
      52%      { opacity: 0.9; }
      62%, 86% { stroke-dashoffset: 0; opacity: 0.85; }
      94%, 100%{ stroke-dashoffset: 0; opacity: 0; }
    }
    @keyframes tlFsRewardPop {
      0%, 52%  { opacity: 0; transform: translateY(6px) scale(0.5); }
      62%      { opacity: 1; transform: translateY(-2px) scale(1.1); }
      68%, 88% { opacity: 1; transform: translateY(0px) scale(1); }
      95%, 100%{ opacity: 0; transform: translateY(0px) scale(0.85); }
    }
    @keyframes tlFsSpark {
      0%, 52%  { opacity: 0; transform: scale(0) rotate(-30deg); }
      64%      { opacity: 1; transform: scale(1.15) rotate(12deg); }
      82%      { opacity: 0.9; transform: scale(0.95) rotate(24deg); }
      94%, 100%{ opacity: 0; transform: scale(0) rotate(40deg); }
    }
    @media (prefers-reduced-motion: reduce) {
      #svg-feature-sure * { animation: none !important; }
      #svg-feature-sure .fs-sonar { opacity: 0; }
      #svg-feature-sure .fs-gem-fill { fill: #FFC814; }
      #svg-feature-sure .fs-stake,
      #svg-feature-sure .fs-card,
      #svg-feature-sure .fs-check,
      #svg-feature-sure .fs-reward,
      #svg-feature-sure .fs-spark { opacity: 1; transform: none; }
      #svg-feature-sure .fs-link,
      #svg-feature-sure .fs-arc { opacity: 0.8; stroke-dashoffset: 0; }
      #svg-feature-sure .fs-slot { stroke: #10B981; stroke-opacity: 0.9; fill: #ECFDF5; }
    }
  </style>
  <circle class="fs-sonar" cx="34" cy="28" r="13" fill="none" stroke="#F8245B" stroke-width="2.4" />
  <g class="fs-diamond">
    <path class="fs-gem-fill" d="M 26.5 16.5 H 41.5 L 47.5 24 L 34 39.5 L 20.5 24 Z" fill="#F8245B" stroke="#201547" stroke-width="2.2" stroke-linejoin="round" />
    <path d="M 26.5 16.5 L 34 24 L 41.5 16.5 M 20.5 24 H 47.5" fill="none" stroke="#FFFFFF" stroke-width="1.4" stroke-linejoin="round" opacity="0.72" />
  </g>
  <g class="fs-stake">
    <rect x="17" y="43" width="34" height="15" rx="7.5" fill="#201547" />
    <path d="M 27 46.7 L 27.94 49.2 L 30.61 49.33 L 28.52 50.99 L 29.23 53.57 L 27 52.1 L 24.77 53.57 L 25.48 50.99 L 23.39 49.33 L 26.06 49.2 Z" fill="#FFC814" />
    <text x="39.5" y="53.8" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, sans-serif" font-size="9.5" font-weight="800">1</text>
  </g>
  <path class="fs-link" pathLength="60" d="M 50 28 Q 76 30 84 62" fill="none" stroke="#F8245B" stroke-width="2" stroke-dasharray="3 3" stroke-linecap="round" />
  <line x1="14" y1="90" x2="166" y2="90" stroke="#1DC2E8" stroke-width="3.8" stroke-linecap="round" />
  <circle cx="14" cy="90" r="2.8" fill="#1DC2E8" />
  <circle cx="166" cy="90" r="2.8" fill="#1DC2E8" />
  <g>
    <rect x="22" y="74" width="22" height="32" rx="4.5" fill="#FFFFFF" stroke="#201547" stroke-width="2.3" />
    <rect x="26" y="78" width="14" height="4.5" rx="1.8" fill="#1DC2E8" />
    <rect x="27" y="88" width="12" height="2.8" rx="1.4" fill="#201547" />
    <rect x="29" y="94" width="8" height="2.4" rx="1.2" fill="#201547" opacity="0.35" />
    <rect x="136" y="74" width="22" height="32" rx="4.5" fill="#FFFFFF" stroke="#201547" stroke-width="2.3" />
    <rect x="140" y="78" width="14" height="4.5" rx="1.8" fill="#6E1B8E" />
    <rect x="141" y="88" width="12" height="2.8" rx="1.4" fill="#201547" />
    <rect x="143" y="94" width="8" height="2.4" rx="1.2" fill="#201547" opacity="0.35" />
  </g>
  <rect class="fs-slot" x="79" y="74" width="22" height="32" rx="4.5" fill="none" stroke="#201547" stroke-opacity="0.2" stroke-width="2" stroke-dasharray="3 3" />
  <g class="fs-card">
    <rect x="79" y="74" width="22" height="32" rx="4.5" fill="#F8245B" stroke="#201547" stroke-width="2.3" />
    <circle cx="90" cy="90" r="5.5" fill="#FFFFFF" />
    <circle cx="90" cy="90" r="1.9" fill="#201547" />
  </g>
  <g class="fs-check">
    <circle cx="102" cy="74" r="7.5" fill="#10B981" stroke="#201547" stroke-width="1.8" />
    <path d="M 98.8 74.2 L 101 76.4 L 105.4 71.8" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  </g>
  <path class="fs-arc" pathLength="80" d="M 105 64 Q 124 54 134 43" fill="none" stroke="#FFC814" stroke-width="2.6" stroke-linecap="round" />
  <g class="fs-reward">
    <rect x="116" y="20" width="48" height="20" rx="10" fill="#201547" stroke="#10B981" stroke-width="1.8" />
    <path d="M 128 25.5 L 129.12 28.46 L 132.28 28.61 L 129.81 30.59 L 130.64 33.64 L 128 31.9 L 125.36 33.64 L 126.19 30.59 L 123.72 28.61 L 126.88 28.46 Z" fill="#FFC814" />
    <text x="147.5" y="33.8" text-anchor="middle" fill="#10B981" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="800">+1</text>
  </g>
  <path class="fs-spark" fill="#FFC814" d="M 167 11 Q 167.8 15.2 172 16 Q 167.8 16.8 167 21 Q 166.2 16.8 162 16 Q 166.2 15.2 167 11 Z" />
  <path class="fs-spark" fill="#1DC2E8" d="M 111 45 Q 111.7 48.3 115 49 Q 111.7 49.7 111 53 Q 110.3 49.7 107 49 Q 110.3 48.3 111 45 Z" />
</svg>`;

  const SVG_FEATURE_NEEDLE = `<svg id="svg-feature-needle" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 124" width="180" height="124" role="img" aria-label="Nadelöhr Bonus Animation: Karte in enge Luecke bis 2 Jahre einordnen bringt automatisch plus 1 Extra">
  <style>
    #svg-feature-needle .fn-bar-l {
      animation: tlFnBarL 4.4s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    #svg-feature-needle .fn-bar-r {
      animation: tlFnBarR 4.4s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    #svg-feature-needle .fn-card {
      transform-origin: 90px 70px;
      animation: tlFnCardDrop 4.4s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    #svg-feature-needle .fn-beam {
      transform-origin: 90px 70px;
      animation: tlFnBeam 4.4s ease-out infinite;
    }
    #svg-feature-needle .fn-check {
      transform-origin: 102px 52px;
      animation: tlFnPop 4.4s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
    }
    #svg-feature-needle .fn-reward {
      transform-origin: 90px 20px;
      animation: tlFnReward 4.4s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
    }
    #svg-feature-needle .fn-spark {
      transform-box: fill-box;
      transform-origin: center;
      animation: tlFnSpark 4.4s ease-out infinite;
    }
    #svg-feature-needle .fn-gap-pill {
      transform-origin: 90px 110px;
      animation: tlFnGapPulse 4.4s ease-in-out infinite;
    }
    @keyframes tlFnBarL {
      0%, 24%  { transform: translateX(-3px); }
      38%, 86% { transform: translateX(2.5px); }
      95%, 100%{ transform: translateX(-3px); }
    }
    @keyframes tlFnBarR {
      0%, 24%  { transform: translateX(3px); }
      38%, 86% { transform: translateX(-2.5px); }
      95%, 100%{ transform: translateX(3px); }
    }
    @keyframes tlFnCardDrop {
      0%, 10%  { opacity: 0; transform: translateY(-16px) scale(0.86); }
      28%      { opacity: 1; transform: translateY(1.5px) scale(1.03); }
      34%, 86% { opacity: 1; transform: translateY(0px) scale(1); }
      94%, 100%{ opacity: 0; transform: translateY(0px) scale(0.92); }
    }
    @keyframes tlFnBeam {
      0%, 30%  { opacity: 0; transform: scaleY(0.15); }
      40%      { opacity: 1; transform: scaleY(1.05); }
      52%, 84% { opacity: 0.85; transform: scaleY(1); }
      93%, 100%{ opacity: 0; transform: scaleY(0.4); }
    }
    @keyframes tlFnPop {
      0%, 34%  { opacity: 0; transform: scale(0); }
      44%      { opacity: 1; transform: scale(1.2); }
      50%, 86% { opacity: 1; transform: scale(1); }
      94%, 100%{ opacity: 0; transform: scale(0); }
    }
    @keyframes tlFnReward {
      0%, 40%  { opacity: 0; transform: translateY(6px) scale(0.5); }
      50%      { opacity: 1; transform: translateY(-1.5px) scale(1.1); }
      56%, 86% { opacity: 1; transform: translateY(0px) scale(1); }
      94%, 100%{ opacity: 0; transform: translateY(0px) scale(0.85); }
    }
    @keyframes tlFnSpark {
      0%, 42%  { opacity: 0; transform: scale(0) rotate(-30deg); }
      54%      { opacity: 1; transform: scale(1.15) rotate(12deg); }
      78%      { opacity: 0.9; transform: scale(0.95) rotate(24deg); }
      92%, 100%{ opacity: 0; transform: scale(0) rotate(40deg); }
    }
    @keyframes tlFnGapPulse {
      0%, 34%  { transform: scale(1); }
      44%      { transform: scale(1.08); }
      54%, 100%{ transform: scale(1); }
    }
    @media (prefers-reduced-motion: reduce) {
      #svg-feature-needle * { animation: none !important; }
      #svg-feature-needle .fn-card,
      #svg-feature-needle .fn-beam,
      #svg-feature-needle .fn-check,
      #svg-feature-needle .fn-reward,
      #svg-feature-needle .fn-spark { opacity: 1; transform: none; }
    }
  </style>
  <g class="fn-reward">
    <rect x="66" y="10" width="48" height="20" rx="10" fill="#201547" stroke="#FFC814" stroke-width="1.8" />
    <path d="M 79 15.6 L 80.09 18.5 L 83.18 18.64 L 80.76 20.57 L 81.59 23.56 L 79 21.85 L 76.41 23.56 L 77.24 20.57 L 74.82 18.64 L 77.91 18.5 Z" fill="#FFC814" />
    <text x="97" y="23.8" text-anchor="middle" fill="#FFC814" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="800">+1</text>
  </g>
  <path class="fn-spark" fill="#1DC2E8" d="M 52 15 Q 52.8 19.2 57 20 Q 52.8 20.8 52 25 Q 51.2 20.8 47 20 Q 51.2 19.2 52 15 Z" />
  <path class="fn-spark" fill="#F8245B" d="M 128 15 Q 128.8 19.2 133 20 Q 128.8 20.8 128 25 Q 127.2 20.8 123 20 Q 127.2 19.2 128 15 Z" />
  <line x1="14" y1="70" x2="166" y2="70" stroke="#1DC2E8" stroke-width="3.8" stroke-linecap="round" />
  <circle cx="14" cy="70" r="2.8" fill="#1DC2E8" />
  <circle cx="166" cy="70" r="2.8" fill="#1DC2E8" />
  <line class="fn-beam" x1="90" y1="35" x2="90" y2="94" stroke="#FFC814" stroke-width="3.2" stroke-linecap="round" />
  <g>
    <rect x="30" y="52" width="24" height="36" rx="5" fill="#FFFFFF" stroke="#201547" stroke-width="2.3" />
    <rect x="34.5" y="56.5" width="15" height="5" rx="2" fill="#1DC2E8" />
    <rect x="35.5" y="68" width="13" height="3" rx="1.5" fill="#201547" />
    <rect x="38" y="75" width="8" height="2.5" rx="1.25" fill="#201547" opacity="0.35" />
    <rect x="126" y="52" width="24" height="36" rx="5" fill="#FFFFFF" stroke="#201547" stroke-width="2.3" />
    <rect x="130.5" y="56.5" width="15" height="5" rx="2" fill="#FFC814" />
    <rect x="131.5" y="68" width="13" height="3" rx="1.5" fill="#201547" />
    <rect x="134" y="75" width="8" height="2.5" rx="1.25" fill="#201547" opacity="0.35" />
  </g>
  <rect class="fn-bar-l" x="65" y="49" width="4.5" height="42" rx="2.25" fill="#201547" />
  <rect class="fn-bar-r" x="110.5" y="49" width="4.5" height="42" rx="2.25" fill="#201547" />
  <g class="fn-card">
    <rect x="78" y="52" width="24" height="36" rx="5" fill="#F8245B" stroke="#201547" stroke-width="2.3" />
    <circle cx="90" cy="70" r="6" fill="#FFFFFF" />
    <circle cx="90" cy="70" r="2" fill="#201547" />
  </g>
  <g class="fn-check">
    <circle cx="102" cy="52" r="7.5" fill="#10B981" stroke="#201547" stroke-width="1.8" />
    <path d="M 98.8 52.2 L 101 54.4 L 105.4 49.8" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  </g>
  <path d="M 54 93 V 98 H 126 V 93" fill="none" stroke="#201547" stroke-opacity="0.35" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
  <g class="fn-gap-pill">
    <rect x="68" y="102" width="44" height="16" rx="8" fill="#201547" />
    <text x="90" y="113.2" text-anchor="middle" fill="#10B981" font-family="system-ui, -apple-system, sans-serif" font-size="9.5" font-weight="800">≤ 2 J.</text>
  </g>
</svg>`;

  const exported = {
    MONTH_LABELS_DE,
    CATEGORY_META,
    SVG_SWITCH_MUSIC,
    SVG_SWITCH_HEADLINES,
    SVG_DYNAMIC_LIST_20,
    SVG_DYNAMIC_PLAYLIST_48,
    SVG_CONTENT_MUSIC,
    SVG_CONTENT_HEADLINES,
    SVG_TOPICS_48,
    SVG_TOPIC_WORLD,
    SVG_TOPIC_POLITICS,
    SVG_TOPIC_SCIENCE,
    SVG_TOPIC_CULTURE,
    SVG_TOPIC_SPORT,
    SVG_BONUS_MONTH,
    SVG_BONUS_CATEGORY,
    SVG_BONUS_YEAR_ONLY,
    SVG_NEEDLE,
    SVG_FEATURE_NEEDLE,
    SVG_SURE_CHIP,
    SVG_SURE_CHIP_ANIM,
    SVG_FEATURE_SURE,
    SVG_EXACT_YEAR,
    SVG_SUMMARY,
    SVG_OBJECTION,
    SVG_FEATURE_OBJECTION,
    SVG_ACTION_OBJECTION,
    SVG_BET,
    SVG_WIKI_SOURCE,
    SVG_EXT_LINK,
    SVG_WIKI_REFRESH,
    SVG_OFFLINE_CLOUD,
    SVG_PRESS_HEADER,
    SVG_CARD_BACK_MUSIC_ANIM,
    SVG_CARD_BACK_PRESS_ANIM,
    SVG_REACT_NEEDLE,
    SVG_REACT_CLOSE,
    SVG_REACT_FAR,
    SVG_REACT_SURE_WIN,
    SVG_REACT_SURE_FAIL,
    SVG_REACT_STEAL,
    SVG_REACT_TIMEOUT,
    SVG_SPECIAL_SLIDER_20,
    SVG_BATTLE_GUESS_FEATURE,
    SVG_BATTLE_ROUND_INTRO,
    SVG_EXACT_YEAR_REWARD,
    REACTION_SVG_MAP,
    getReactionSvg,
    renderRevealSparksSvg,
    renderBattleRoundIntroSvg,
    renderExactYearRewardSvg,
    renderActionObjectionSvg,
    renderWikiRefreshSvg,
    renderPressHeaderSvg,
    renderMusicCardBackSvg,
    renderPressCardBackSvg,
    getCategoryMeta,
    getTopicSvg,
    monthLabelFor,
    validateWikiUrl
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  } else {
    root.TuneLinePressIcons = exported;
  }
})(typeof window !== "undefined" ? window : globalThis);
