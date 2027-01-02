/**
 * TuneLine Static GitHub Pages UI Controller:
 * - Start Launcher ("Spiel hosten" vs "Raum beitreten" + auto-join via ?room=XXXXXX)
 * - Compact Host Control Dock (with fullscreen auto-collapse FAB)
 * - 3-Tab Host Drawer (Bühne / Playlists / Regeln) + QR Modal + Year Editor Modal
 * - Seamless Host-Plays-Too integration via Local Loopback Transport into the 1:1 Player UI!
 */
(function (root) {
  "use strict";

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

  const SVG_LAUNCHER_HOST = `<svg id="svg-launcher-host" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Spiel hosten">
  <style>
    #svg-launcher-host .host-arc {
      fill: none;
      stroke-width: 3.2;
      stroke-linecap: round;
      animation: tlHostArcPulse 2.4s ease-in-out infinite;
    }
    #svg-launcher-host .arc-1 { animation-delay: 0.0s; }
    #svg-launcher-host .arc-2 { animation-delay: 0.25s; }
    #svg-launcher-host .arc-3 { animation-delay: 0.5s; }

    @keyframes tlHostArcPulse {
      0%, 100% { opacity: 0.35; }
      45%      { opacity: 1; }
    }

    @media (prefers-reduced-motion: reduce) {
      #svg-launcher-host .host-arc { animation: none; opacity: 1; }
    }
  </style>

  <!-- 3-farbige Tuneline-Sendewellen (Gelb, Tuerkis, Lila) -->
  <path class="host-arc arc-1" stroke="#FFC814" d="M 28.6 18.5 A 22 22 0 0 1 45.5 35.4" />
  <path class="host-arc arc-2" stroke="#1DC2E8" d="M 29.9 12.1 A 28.5 28.5 0 0 1 51.9 34.1" />
  <path class="host-arc arc-3" stroke="#6E1B8E" d="M 31.3 5.8 A 35 35 0 0 1 58.2 32.7" />

  <!-- Schallplatte mit Play-Zentrum -->
  <circle cx="24" cy="40" r="16" fill="#FFFFFF" stroke="#201547" stroke-width="3" />
  <path d="M 13.5 40 A 10.5 10.5 0 0 0 24 50.5" fill="none" stroke="#201547" stroke-width="1.6" stroke-linecap="round" />
  <circle cx="24" cy="40" r="7.2" fill="#F8245B" />
  <path d="M 22.2 36.8 L 27.6 40 L 22.2 43.2 Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="1" stroke-linejoin="round" />
</svg>`;

  const SVG_LAUNCHER_JOIN = `<svg id="svg-launcher-join" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Einem Raum beitreten">
  <style>
    #svg-launcher-join .scan-beam {
      animation: tlJoinScanSweep 2.6s ease-in-out infinite;
    }

    @keyframes tlJoinScanSweep {
      0%, 100% { transform: translateY(-10px); }
      50%      { transform: translateY(10px); }
    }

    @media (prefers-reduced-motion: reduce) {
      #svg-launcher-join .scan-beam { animation: none; }
    }
  </style>

  <!-- 4 Sucher-Ecken -->
  <g fill="none" stroke="#201547" stroke-width="3.4" stroke-linecap="round">
    <path d="M 10 21 L 10 14 A 4 4 0 0 1 14 10 L 21 10" />
    <path d="M 43 10 L 50 10 A 4 4 0 0 1 54 14 L 54 21" />
    <path d="M 54 43 L 54 50 A 4 4 0 0 1 50 54 L 43 54" />
    <path d="M 21 54 L 14 54 A 4 4 0 0 1 10 50 L 10 43" />
  </g>

  <!-- Stilisierter QR-Code in Tuneline-Farben -->
  <rect x="18" y="18" width="11" height="11" rx="2.5" fill="none" stroke="#1DC2E8" stroke-width="2.8" />
  <rect x="22" y="22" width="3" height="3" rx="0.8" fill="#201547" />

  <rect x="35" y="18" width="11" height="11" rx="2.5" fill="none" stroke="#6E1B8E" stroke-width="2.8" />
  <rect x="39" y="22" width="3" height="3" rx="0.8" fill="#201547" />

  <rect x="18" y="35" width="11" height="11" rx="2.5" fill="none" stroke="#FFC814" stroke-width="2.8" />
  <rect x="22" y="39" width="3" height="3" rx="0.8" fill="#201547" />

  <circle cx="38" cy="38" r="2.1" fill="#201547" />
  <circle cx="44" cy="38" r="2.1" fill="#1DC2E8" />
  <circle cx="38" cy="44" r="2.1" fill="#FFC814" />
  <circle cx="44" cy="44" r="2.1" fill="#201547" />

  <!-- Animierter Pink-Scan-Strahl -->
  <line class="scan-beam" x1="13" y1="32" x2="51" y2="32" stroke="#F8245B" stroke-width="3" stroke-linecap="round" />
</svg>`;

  function buildWifiChipSvg(strokeColor = "#16A34A") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
  <g fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round">
    <path d="M 3.2 7.8 A 10 10 0 0 1 16.8 7.8" />
    <path d="M 5.8 11 A 6.2 6.2 0 0 1 14.2 11" />
  </g>
  <circle cx="10" cy="14.6" r="1.8" fill="${strokeColor}" />
</svg>`;
  }

  const SVG_QR_BTN_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
  <g fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 8V6a2 2 0 0 1 2-2h2" />
    <path d="M16 4h2a2 2 0 0 1 2 2v2" />
    <path d="M20 16v2a2 2 0 0 1-2 2h-2" />
    <path d="M8 20H6a2 2 0 0 1-2-2v-2" />
    <rect x="7.5" y="7.5" width="3.5" height="3.5" rx="0.6" />
    <rect x="13" y="7.5" width="3.5" height="3.5" rx="0.6" />
    <rect x="7.5" y="13" width="3.5" height="3.5" rx="0.6" />
    <path d="M13 13h1.5v1.5H13zM15.5 15.5H17V17h-1.5z" fill="currentColor" stroke="none" />
  </g>
</svg>`;

  const SVG_LOADING_SPINNER = (root.TuneLineSetup && root.TuneLineSetup.SVG_ROOM_SPINNER) || `<svg id="svg-room-spinner" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72" width="72" height="72" role="img" aria-label="Raum wird vorbereitet">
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

  const RULE_PRESETS = (root.TuneLineSetup && root.TuneLineSetup.RULE_PRESETS) || [
    { id: "quick", label: "Schnell", sub: "7 Karten · 20 s", targetCards: 7, turnDurationSec: 20, snippetDurationSec: 20 },
    { id: "standard", label: "Standard", sub: "12 Karten · 30 s", targetCards: 12, turnDurationSec: 30, snippetDurationSec: 30 },
    { id: "party", label: "Party", sub: "15 Karten · 45 s", targetCards: 15, turnDurationSec: 45, snippetDurationSec: 30 }
  ];

  function getMatchingRulePresetId(settings) {
    if (root.TuneLineSetup && typeof root.TuneLineSetup.getMatchingRulePresetId === "function") {
      return root.TuneLineSetup.getMatchingRulePresetId(settings);
    }
    if (!settings) return null;
    const hit = RULE_PRESETS.find((p) =>
      Number(settings.targetCards) === p.targetCards &&
      Number(settings.turnDurationSec) === p.turnDurationSec &&
      Number(settings.snippetDurationSec || 30) === p.snippetDurationSec
    );
    return hit ? hit.id : null;
  }

  let role = "launcher"; // "launcher" | "host" | "player"
  let qrScannerStream = null;
  let qrScannerTimer = null;
  let qrScannerActive = false;
  let builtInDecks = [];
  let customDecks = [];
  let allDecks = [];
  let headlineBaseItems = [];
  let headlineLiveItems = [];
  let headlineDecks = [];
  let headlineLiveStatus = { loading: false, message: "", offline: false, addedCount: 0 };
  let preloadHeadlinesPromise = null;
  let lastMusicDeckId = null;
  let lastHeadlineDeckId = "hl_world";
  let activeDynamicDeck = null;
  let dynamicPrefetch = {
    gen: 0,
    inFlight: new Set(),
    verifiedIds: new Set(),
    silentSkipBurst: 0,
    lastTurnKey: ""
  };
  let gameEngine = null;
  let audioController = null;
  let hostServer = null;
  let playerTransport = null;
  let hostStatus = { status: "idle", connectedPeers: 0, roomCode: null };
  let joinedRoomCode = null;
  let activeDrawerTab = "room"; // Game context only: "room" | "profile"
  let menuAccordions = { connDetails: false, guide: false };
  let importState = { isImporting: false, processed: 0, total: 0, stage: "", error: null, success: null };
  let hostStartSeq = 0;
  let roomInitState = "idle"; // "idle" | "preparing" | "ready" | "error"
  let roomInitError = null;
  let preparedHost = null; // { seq, gameEngine, audioController, hostServer, roomCode }
  let awaitingLobbyEntry = false;
  let pendingLobbyConfig = null;
  let revealGuardUntilMs = 0;
  let lastHostRevealSig = "";
  let hostRevealGuardTimer = null;
  let lastDrawerRenderSig = "";
  let lastDrawerTabKey = "";
  let localLanInfo = { isLocalHostServer: false, localSignaling: false, preferredMode: "webrtc", lanBaseUrl: null, ips: [], port: null };
  let appConnectionMode = "webrtc"; // "webrtc" | "direct" (toggle shown ONLY inside Android app)
  let launcherBusy = false;
  let loadingCancelHandler = null;
  let lastCancelAtMs = 0;
  let preloadDecksPromise = null;

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "className") node.className = v;
      else if (k === "text") node.textContent = v;
      else if (k === "onclick") node.onclick = v;
      else if (k === "oninput") node.oninput = v;
      else if (k === "onchange") node.onchange = v;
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

  function showToast(msg) {
    if (root.TuneLineClient && typeof root.TuneLineClient.showToast === "function") {
      root.TuneLineClient.showToast(msg);
    }
  }

  function isPrivateOrLocalHostname(hostname) {
    if (!hostname) return false;
    const h = String(hostname).toLowerCase();
    if (h === "localhost" || h === "127.0.0.1" || h === "::1" || h === "[::1]") return true;
    if (h.startsWith("192.168.") || h.startsWith("10.")) return true;
    const m172 = /^172\.(\d{1,3})\./.exec(h);
    if (m172) {
      const second = parseInt(m172[1], 10);
      if (second >= 16 && second <= 31) return true;
    }
    return false;
  }

  function hasNativeAndroidHostBridge() {
    return !!(root.TuneLineHost && typeof root.TuneLineHost.getLocalLanBaseUrl === "function");
  }

  function normalizeConnMode(raw) {
    return String(raw || "").toLowerCase() === "direct" ? "direct" : "webrtc";
  }

  function loadInitialAppConnectionMode() {
    if (hasNativeAndroidHostBridge() && typeof root.TuneLineHost.getConnectionMode === "function") {
      try {
        return normalizeConnMode(root.TuneLineHost.getConnectionMode());
      } catch (_) {}
    }
    try {
      return normalizeConnMode(localStorage.getItem("tuneline_app_conn_mode"));
    } catch (_) {
      return "webrtc";
    }
  }

  function setAppConnectionMode(mode) {
    const next = normalizeConnMode(mode);
    appConnectionMode = next;
    if (hasNativeAndroidHostBridge() && typeof root.TuneLineHost.setConnectionMode === "function") {
      try { root.TuneLineHost.setConnectionMode(next); } catch (_) {}
    }
    try { localStorage.setItem("tuneline_app_conn_mode", next); } catch (_) {}
    localLanInfo = Object.assign({}, localLanInfo, { preferredMode: next });

    if (launcherBusy) {
      cancelPendingConnection();
    } else if (role === "launcher") {
      updateLocalLanBannerInLauncher();
      renderNetworkSheetIfOpen();
    }
    showToast(
      next === "direct"
        ? "Direkte IP-Verbindung aktiviert (ohne WebRTC)"
        : "WebRTC-Verbindung aktiviert"
    );
  }

  function readNativeAndroidLanInfo() {
    if (!hasNativeAndroidHostBridge()) return null;
    try {
      const base = String(root.TuneLineHost.getLocalLanBaseUrl() || "").trim();
      const port = typeof root.TuneLineHost.getLocalServerPort === "function"
        ? Number(root.TuneLineHost.getLocalServerPort() || 0) || null
        : null;
      const mode = typeof root.TuneLineHost.getConnectionMode === "function"
        ? normalizeConnMode(root.TuneLineHost.getConnectionMode())
        : appConnectionMode;
      appConnectionMode = mode;
      return {
        isLocalHostServer: true,
        localSignaling: true,
        preferredMode: mode,
        lanBaseUrl: base || null,
        ips: [],
        port
      };
    } catch (_) {
      return { isLocalHostServer: true, localSignaling: true, preferredMode: appConnectionMode, lanBaseUrl: null, ips: [], port: null };
    }
  }

  function getActiveLocalConnectionMode() {
    if (hasNativeAndroidHostBridge()) return appConnectionMode;
    return normalizeConnMode(localLanInfo.preferredMode);
  }

  function updateLocalLanBannerInLauncher() {
    const chip = document.getElementById("tlLauncherNetworkChip");
    if (chip) {
      const hasLocal = !!localLanInfo.isLocalHostServer;
      const hasIp = !!localLanInfo.lanBaseUrl;
      const isWarn = hasLocal && !hasIp;
      const isDirect = hasLocal && getActiveLocalConnectionMode() === "direct";
      chip.classList.toggle("is-warning", isWarn);
      chip.classList.toggle("is-direct", isDirect && !isWarn);

      const iconWrap = chip.querySelector(".tl-net-chip-icon");
      const labelEl = chip.querySelector(".tl-net-chip-label");
      if (iconWrap) {
        iconWrap.innerHTML = buildWifiChipSvg(isWarn ? "#D97706" : "#16A34A");
      }
      if (labelEl) {
        if (hasLocal) {
          labelEl.textContent = isWarn ? "Kein WLAN" : (isDirect ? "WLAN · IP" : "WLAN");
        } else {
          labelEl.textContent = "Online";
        }
      }
      chip.title = hasLocal
        ? (hasIp ? `Lokales WLAN aktiv (${localLanInfo.lanBaseUrl}) – Tippen für Netzwerk-Einstellungen` : "Kein WLAN erkannt – Tippen für Netzwerk-Einstellungen")
        : "Netzwerk & Verbindungseinstellungen";
    }
    renderNetworkSheetIfOpen();
  }

  async function refreshLocalLanInfo(showFeedback = false) {
    let next = readNativeAndroidLanInfo() || {
      isLocalHostServer: localLanInfo.isLocalHostServer,
      localSignaling: localLanInfo.localSignaling,
      preferredMode: localLanInfo.preferredMode || "webrtc",
      lanBaseUrl: localLanInfo.lanBaseUrl,
      ips: localLanInfo.ips || [],
      port: localLanInfo.port || null
    };

    const shouldProbeEndpoint = !hasNativeAndroidHostBridge() && isPrivateOrLocalHostname(window.location.hostname);
    if (shouldProbeEndpoint && typeof fetch === "function") {
      let timer = null;
      try {
        const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
        if (controller) timer = setTimeout(() => controller.abort(), 1500);
        const res = await fetch("./__tuneline_lan.json", {
          cache: "no-store",
          signal: controller ? controller.signal : undefined
        });
        if (res && res.ok) {
          const data = await res.json();
          if (data && data.isLocalHostServer) {
            next = {
              isLocalHostServer: true,
              localSignaling: !!(data.localSignaling || next.localSignaling),
              preferredMode: normalizeConnMode(data.preferredMode || next.preferredMode),
              lanBaseUrl: data.lanBaseUrl || next.lanBaseUrl || null,
              ips: Array.isArray(data.ips) ? data.ips : [],
              port: data.port || next.port || null
            };
          }
        }
      } catch (_) {
        // Static GitHub Pages or plain file server without __tuneline_lan.json -> silently ignore
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    localLanInfo = next;

    if (role === "launcher") {
      updateLocalLanBannerInLauncher();
    } else if (role === "host") {
      renderRoomMenuIfOpen();
      const qrBackdrop = document.getElementById("tlQrModalBackdrop");
      if (qrBackdrop && !qrBackdrop.classList.contains("hidden")) {
        openQrModal();
      }
      if (root.TuneLineClient && typeof root.TuneLineClient.refreshUI === "function") {
        root.TuneLineClient.refreshUI();
      }
    }

    if (showFeedback) {
      if (localLanInfo.lanBaseUrl) {
        showToast(`WLAN-Adresse aktiv: ${localLanInfo.lanBaseUrl}`);
      } else {
        showToast("Keine WLAN-/Hotspot-IP erkannt – bitte WLAN oder Hotspot einschalten.");
      }
    }
    return localLanInfo;
  }

  function getActiveRoomCode() {
    if (role === "host") return hostStatus.roomCode || null;
    if (role === "player") return joinedRoomCode || null;
    return null;
  }

  function buildInviteUrl(roomCode) {
    const mode = getActiveLocalConnectionMode();
    if (localLanInfo.lanBaseUrl) {
      try {
        const lanUrl = new URL(localLanInfo.lanBaseUrl);
        lanUrl.pathname = "/";
        lanUrl.searchParams.set("room", roomCode);
        if (mode === "direct") lanUrl.searchParams.set("mode", "direct");
        else lanUrl.searchParams.delete("mode");
        return lanUrl.toString();
      } catch (_) {}
    }
    const url = new URL(window.location.href);
    url.searchParams.set("room", roomCode);
    if (mode === "direct") url.searchParams.set("mode", "direct");
    else url.searchParams.delete("mode");
    return url.toString();
  }

  function syncFullscreenBodyClass() {
    const fs = !!(root.TuneLineClient && root.TuneLineClient.isFullscreen());
    document.body.classList.toggle("tl-in-fullscreen", fs);
    renderRoomMenuIfOpen();
  }

  function ensureShellDom() {
    // 1. Start Launcher Overlay (with delegated cancel button handler so taps always work on mobile WebView)
    if (!document.getElementById("tlStaticLauncher")) {
      const overlay = el("div", { id: "tlStaticLauncher", className: "tl-launcher-overlay" });
      const handleCancelDelegate = (e) => {
        const btn = e.target && e.target.closest && e.target.closest("[data-tl-cancel]");
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        const codeEl = document.getElementById("tlLauncherRoomInput");
        cancelPendingConnection(codeEl ? codeEl.value : "");
      };
      overlay.addEventListener("touchend", handleCancelDelegate, { passive: false });
      overlay.addEventListener("click", handleCancelDelegate);
      document.body.appendChild(overlay);
    }

    // 2. Unified Room Menu Modal (keeps tlHostDrawerBackdrop ID for Android BackHandler compatibility)
    if (!document.getElementById("tlHostDrawerBackdrop")) {
      const drawer = el("div", {
        id: "tlHostDrawerBackdrop",
        className: "tl-modal-backdrop hidden",
        onclick: (e) => { if (e.target.id === "tlHostDrawerBackdrop") closeRoomMenu(); }
      });
      document.body.appendChild(drawer);
    }

    // 3. QR Invite Quick Modal
    if (!document.getElementById("tlQrModalBackdrop")) {
      const qrModal = el("div", {
        id: "tlQrModalBackdrop",
        className: "tl-modal-backdrop hidden",
        onclick: (e) => { if (e.target.id === "tlQrModalBackdrop") closeQrModal(); }
      });
      document.body.appendChild(qrModal);
    }

    // 4. Compact WLAN & Connection Settings Bottom-Sheet
    if (!document.getElementById("tlNetworkSheetBackdrop")) {
      const netModal = el("div", {
        id: "tlNetworkSheetBackdrop",
        className: "tl-modal-backdrop tl-sheet-backdrop hidden",
        onclick: (e) => { if (e.target.id === "tlNetworkSheetBackdrop") closeNetworkSheet(); }
      });
      document.body.appendChild(netModal);
    }

    // 5. In-App Live QR Scanner Modal
    if (!document.getElementById("tlQrScannerBackdrop")) {
      const scanModal = el("div", {
        id: "tlQrScannerBackdrop",
        className: "tl-modal-backdrop hidden",
        onclick: (e) => { if (e.target.id === "tlQrScannerBackdrop") closeQrScanner(); }
      });
      document.body.appendChild(scanModal);
    }

    // 6. Calm Centered Loading Overlay (sits above ModeSelectionScreen / Startscreen without jumping back)
    if (!document.getElementById("tlLoadingOverlay")) {
      const loadModal = el("div", {
        id: "tlLoadingOverlay",
        className: "tl-loading-overlay hidden",
        role: "status",
        "aria-live": "polite"
      });
      document.body.appendChild(loadModal);
    }
  }

  function showLoadingOverlay(statusText, onCancel, options = {}) {
    const overlay = document.getElementById("tlLoadingOverlay");
    if (!overlay) return;
    loadingCancelHandler = typeof onCancel === "function" ? onCancel : null;
    const isError = !!(options && options.isError);
    const onRetry = options && typeof options.onRetry === "function" ? options.onRetry : null;
    overlay.innerHTML = "";

    const cardChildren = [];
    if (isError) {
      cardChildren.push(el("div", { className: "tl-loading-error-icon", "aria-hidden": "true", text: "!" }));
      cardChildren.push(el("p", {
        id: "tlLoadingOverlayText",
        className: "tl-loading-text is-error",
        text: statusText || "Raum konnte nicht vorbereitet werden."
      }));
      const actionWrap = el("div", { className: "tl-loading-error-actions" });
      if (onRetry) {
        actionWrap.appendChild(el("button", {
          id: "tlLoadingRetryBtn",
          type: "button",
          className: "tl-btn tl-btn-pink",
          text: "Erneut versuchen",
          onclick: () => onRetry()
        }));
      }
      actionWrap.appendChild(el("button", {
        id: "tlLoadingCancelBtn",
        type: "button",
        className: "tl-loading-cancel icon-close",
        text: "Abbrechen",
        onclick: () => {
          const cb = loadingCancelHandler;
          hideLoadingOverlay();
          if (typeof cb === "function") cb();
        }
      }));
      cardChildren.push(actionWrap);
    } else {
      const spinnerWrap = el("div", { className: "tl-loading-spinner", "aria-hidden": "true" });
      spinnerWrap.innerHTML = SVG_LOADING_SPINNER;
      cardChildren.push(spinnerWrap);
      cardChildren.push(el("p", {
        id: "tlLoadingOverlayText",
        className: "tl-loading-text",
        text: statusText || "Raum wird vorbereitet…"
      }));
      cardChildren.push(el("button", {
        id: "tlLoadingCancelBtn",
        type: "button",
        className: "tl-loading-cancel icon-close",
        text: "Abbrechen",
        onclick: () => {
          const cb = loadingCancelHandler;
          hideLoadingOverlay();
          if (typeof cb === "function") cb();
        }
      }));
    }

    const card = el("div", { className: "tl-loading-card" + (isError ? " is-error" : "") }, cardChildren);
    overlay.appendChild(card);
    overlay.classList.remove("hidden");
  }

  function updateLoadingOverlayText(statusText) {
    const textEl = document.getElementById("tlLoadingOverlayText");
    if (textEl && statusText) {
      textEl.textContent = statusText;
    }
  }

  function hideLoadingOverlay() {
    loadingCancelHandler = null;
    const overlay = document.getElementById("tlLoadingOverlay");
    if (overlay) {
      overlay.classList.add("hidden");
      overlay.innerHTML = "";
    }
  }

  function openNetworkSheet() {
    const backdrop = document.getElementById("tlNetworkSheetBackdrop");
    if (!backdrop) return;
    backdrop.classList.remove("hidden");
    renderNetworkSheet();
  }

  function closeNetworkSheet() {
    const backdrop = document.getElementById("tlNetworkSheetBackdrop");
    if (backdrop) {
      backdrop.classList.add("hidden");
      backdrop.innerHTML = "";
    }
  }

  function renderNetworkSheetIfOpen() {
    const backdrop = document.getElementById("tlNetworkSheetBackdrop");
    if (backdrop && !backdrop.classList.contains("hidden")) {
      renderNetworkSheet();
    }
  }

  function renderNetworkSheet() {
    const backdrop = document.getElementById("tlNetworkSheetBackdrop");
    if (!backdrop) return;
    backdrop.innerHTML = "";

    const hasLocal = !!localLanInfo.isLocalHostServer;
    const hasIp = !!localLanInfo.lanBaseUrl;
    const isAndroidApp = hasNativeAndroidHostBridge();

    const bodyChildren = [];

    if (hasLocal) {
      const ipCard = el("div", { className: "tl-net-ip-box" + (hasIp ? "" : " is-warning") }, [
        el("div", { className: "tl-net-ip-meta" }, [
          el("span", { className: "tl-net-ip-label", text: hasIp ? "Lokale WLAN-Adresse" : "Kein WLAN / Hotspot aktiv" }),
          el("strong", {
            className: "tl-net-ip-val",
            text: hasIp
              ? localLanInfo.lanBaseUrl.replace(/^https?:\/\//i, "")
              : "Bitte WLAN oder Hotspot einschalten"
          })
        ]),
        el("button", {
          type: "button",
          className: "tl-btn tl-btn-soft tl-btn-sm",
          text: "↻ Prüfen",
          onclick: () => refreshLocalLanInfo(true)
        })
      ]);
      bodyChildren.push(ipCard);
    } else {
      bodyChildren.push(el("div", { className: "tl-net-ip-box" }, [
        el("div", { className: "tl-net-ip-meta" }, [
          el("span", { className: "tl-net-ip-label", text: "Verbindungsstatus" }),
          el("strong", { className: "tl-net-ip-val", text: "Peer-to-Peer WebRTC aktiv" })
        ])
      ]));
    }

    if (isAndroidApp) {
      bodyChildren.push(el("div", { className: "tl-mode-switch-box" }, [
        el("div", { className: "tl-mode-switch-label", text: "Verbindungsmodus" }),
        el("div", { className: "tl-mode-segmented" }, [
          el("button", {
            type: "button",
            className: "tl-mode-seg-btn" + (appConnectionMode === "webrtc" ? " active" : ""),
            text: "⚡ WebRTC",
            onclick: () => setAppConnectionMode("webrtc")
          }),
          el("button", {
            type: "button",
            className: "tl-mode-seg-btn" + (appConnectionMode === "direct" ? " active" : ""),
            text: "📶 Direkte IP",
            onclick: () => setAppConnectionMode("direct")
          })
        ]),
        el("div", {
          className: "tl-mode-switch-hint",
          text: appConnectionMode === "direct"
            ? "Freunde verbinden sich direkt über deine WLAN-IP – ideal bei strengen Routern oder mobilen Hotspots."
            : "Standard-Verbindung mit automatischem Fallback auf die direkte WLAN-IP."
        })
      ]));
    }

    const sheet = el("div", { className: "tl-bottom-sheet", role: "dialog", "aria-modal": "true", "aria-label": "WLAN & Verbindung" }, [
      el("div", { className: "tl-sheet-handle", "aria-hidden": "true" }),
      el("div", { className: "tl-drawer-header" }, [
        el("h2", { text: "WLAN & Verbindung" }),
        el("button", { type: "button", className: "icon-close", text: "✕", "aria-label": "Schließen", onclick: closeNetworkSheet })
      ]),
      el("div", { className: "tl-drawer-body" }, bodyChildren)
    ]);

    backdrop.appendChild(sheet);
  }

  function parseQrScanPayload(rawText) {
    const raw = String(rawText || "").trim();
    if (!raw) return null;

    // 1. URL format: https://.../?room=7CJ349 or http://192.168.0.199:8080/?room=7CJ349&mode=direct
    if (/^https?:\/\//i.test(raw)) {
      try {
        const parsed = new URL(raw);
        const roomParam = parsed.searchParams.get("room");
        const modeParam = parsed.searchParams.get("mode");
        const normCode = root.TuneLineWebRTC && typeof root.TuneLineWebRTC.normalizeRoomCode === "function"
          ? root.TuneLineWebRTC.normalizeRoomCode(roomParam || "")
          : String(roomParam || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
        if (normCode) {
          return {
            code: normCode,
            mode: modeParam === "direct" ? "direct" : null,
            directLanUrl: (modeParam === "direct" && isPrivateOrLocalHostname(parsed.hostname)) ? parsed.toString() : null
          };
        }
      } catch (_) {}
    }

    // 2. Direct 4-8 character room code (e.g. "7CJ349")
    const cleaned = root.TuneLineWebRTC && typeof root.TuneLineWebRTC.normalizeRoomCode === "function"
      ? root.TuneLineWebRTC.normalizeRoomCode(raw)
      : raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (cleaned && cleaned.length >= 4 && cleaned.length <= 8) {
      return { code: cleaned, mode: null, directLanUrl: null };
    }
    return null;
  }

  function stopQrScannerResources() {
    qrScannerActive = false;
    if (qrScannerTimer) {
      clearTimeout(qrScannerTimer);
      qrScannerTimer = null;
    }
    if (qrScannerStream) {
      try { qrScannerStream.getTracks().forEach((t) => t.stop()); } catch (_) {}
      qrScannerStream = null;
    }
  }

  function closeQrScanner() {
    stopQrScannerResources();
    const backdrop = document.getElementById("tlQrScannerBackdrop");
    if (backdrop) {
      backdrop.classList.add("hidden");
      backdrop.innerHTML = "";
    }
  }

  async function openQrScanner() {
    if (launcherBusy) return;
    const backdrop = document.getElementById("tlQrScannerBackdrop");
    if (!backdrop) return;
    stopQrScannerResources();

    backdrop.innerHTML = "";
    backdrop.classList.remove("hidden");

    const videoEl = el("video", {
      className: "tl-qr-scan-video",
      autoplay: "",
      playsinline: "",
      muted: ""
    });
    videoEl.playsInline = true;
    videoEl.muted = true;

    const statusLine = el("div", {
      className: "tl-qr-scan-status",
      text: "Kamera wird gestartet…"
    });

    const viewport = el("div", { className: "tl-qr-scan-viewport" }, [
      videoEl,
      el("div", { className: "tl-qr-scan-reticle", "aria-hidden": "true" }, [
        el("span", { className: "tl-qr-corner tl-c-tl" }),
        el("span", { className: "tl-qr-corner tl-c-tr" }),
        el("span", { className: "tl-qr-corner tl-c-bl" }),
        el("span", { className: "tl-qr-corner tl-c-br" }),
        el("span", { className: "tl-qr-scan-line" })
      ])
    ]);

    const sheet = el("div", { className: "tl-drawer-sheet tl-qr-scan-sheet", role: "dialog", "aria-modal": "true", "aria-label": "QR-Code scannen" }, [
      el("div", { className: "tl-drawer-header" }, [
        el("h2", { text: "QR-Code scannen" }),
        el("button", { type: "button", className: "icon-close", text: "✕", "aria-label": "Scanner schließen", onclick: closeQrScanner })
      ]),
      el("div", { className: "tl-drawer-body tl-qr-scan-body" }, [
        viewport,
        statusLine,
        el("button", {
          type: "button",
          className: "tl-btn tl-btn-soft",
          text: "Lieber Code eintippen",
          onclick: () => {
            closeQrScanner();
            const inp = document.getElementById("tlLauncherRoomInput");
            if (inp) inp.focus();
          }
        })
      ])
    ]);
    backdrop.appendChild(sheet);

    const hasNativeZxing = !!(root.TuneLineHost && typeof root.TuneLineHost.decodeQrBase64 === "function");
    const hasBarcodeDetector = typeof root.BarcodeDetector === "function";
    const hasMedia = !!(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function");

    if (!hasMedia) {
      statusLine.classList.add("error");
      statusLine.textContent = "Kamera in diesem Browser nicht verfügbar. Bitte gib den Raum-Code manuell ein.";
      return;
    }

    if (!hasBarcodeDetector && !hasNativeZxing) {
      statusLine.classList.add("error");
      statusLine.textContent = "Direktes QR-Scannen wird von diesem Browser nicht unterstützt – nutze deine Kamera-App oder tippe den Code ein.";
      return;
    }

    qrScannerActive = true;
    let detector = null;
    if (hasBarcodeDetector) {
      try {
        detector = new root.BarcodeDetector({ formats: ["qr_code"] });
      } catch (_) {
        detector = null;
      }
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false
      });
      if (!qrScannerActive) {
        try { stream.getTracks().forEach((t) => t.stop()); } catch (_) {}
        return;
      }
      qrScannerStream = stream;
      videoEl.srcObject = stream;
      await videoEl.play();
      statusLine.textContent = "Halte den QR-Code vom Host in den Rahmen";

      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      const handleDetectedRaw = (rawValue) => {
        const parsed = parseQrScanPayload(rawValue);
        if (!parsed || !parsed.code) return false;
        closeQrScanner();
        // If scanning a Direct-IP LAN host URL from another origin, jump straight to that local host URL
        if (parsed.directLanUrl) {
          try {
            const target = new URL(parsed.directLanUrl);
            if (target.origin !== window.location.origin) {
              window.location.href = parsed.directLanUrl;
              return true;
            }
          } catch (_) {}
        }
        const inp = document.getElementById("tlLauncherRoomInput");
        if (inp) inp.value = parsed.code;
        joinAsWebRtcPlayer(parsed.code, parsed.mode);
        return true;
      };

      const scanTick = async () => {
        if (!qrScannerActive) return;
        try {
          if (videoEl.readyState >= 2 && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
            if (detector) {
              const codes = await detector.detect(videoEl);
              if (codes && codes.length > 0 && codes[0].rawValue) {
                if (handleDetectedRaw(codes[0].rawValue)) return;
              }
            } else if (hasNativeZxing && ctx) {
              const maxSide = 480;
              const scale = Math.min(1, maxSide / Math.max(videoEl.videoWidth, videoEl.videoHeight));
              canvas.width = Math.max(1, Math.round(videoEl.videoWidth * scale));
              canvas.height = Math.max(1, Math.round(videoEl.videoHeight * scale));
              ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
              const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
              const decoded = root.TuneLineHost.decodeQrBase64(dataUrl);
              if (decoded && handleDetectedRaw(decoded)) return;
            }
          }
        } catch (_) {}
        if (qrScannerActive) {
          qrScannerTimer = setTimeout(scanTick, detector ? 220 : 350);
        }
      };

      qrScannerTimer = setTimeout(scanTick, 300);
    } catch (err) {
      if (!qrScannerActive) return;
      statusLine.classList.add("error");
      statusLine.textContent = (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError"))
        ? "Kamerazugriff verweigert – erlaube die Kamera oder tippe den Raum-Code ein."
        : "Kamera konnte nicht gestartet werden. Bitte gib den Raum-Code manuell ein.";
    }
  }

  function renderLauncher(prefillCode = "", statusMsg = "", isError = false, busy = false) {
    launcherBusy = !!busy;
    const overlay = document.getElementById("tlStaticLauncher");
    if (!overlay) return;
    overlay.classList.remove("hidden");
    overlay.innerHTML = "";

    const codeInput = el("input", {
      id: "tlLauncherRoomInput",
      type: "text",
      className: "tl-room-input",
      placeholder: "7CJ349",
      "aria-label": "Raum-Code eingeben",
      size: "6",
      maxlength: "12",
      autocomplete: "off",
      spellcheck: "false",
      value: prefillCode
    });

    const qrScanBtn = el("button", {
      id: "tlLauncherQrScanBtn",
      type: "button",
      className: "tl-qr-inline-btn",
      disabled: busy,
      "aria-label": "QR-Code scannen",
      title: "QR-Code scannen",
      onclick: () => openQrScanner()
    });
    qrScanBtn.innerHTML = SVG_QR_BTN_ICON;

    const joinBtn = el("button", {
      id: "tlLauncherJoinBtn",
      type: "button",
      className: "tl-btn tl-btn-join",
      disabled: busy,
      text: "Beitreten",
      onclick: () => joinAsWebRtcPlayer(codeInput.value)
    });

    codeInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !busy) joinAsWebRtcPlayer(codeInput.value);
    });

    const hostBtn = el("button", {
      id: "tlLauncherHostBtn",
      type: "button",
      className: "tl-btn tl-btn-pink",
      disabled: busy,
      text: "Neuen Raum hosten",
      onclick: () => openHostWizard()
    });

    const hasSavedSetup = !!(root.TuneLineSetup && typeof root.TuneLineSetup.hasSavedWizardConfig === "function" && root.TuneLineSetup.hasSavedWizardConfig());
    const quickHostLink = hasSavedSetup
      ? el("button", {
          id: "tlLauncherQuickHostBtn",
          type: "button",
          className: "tl-quick-host-link",
          disabled: busy,
          text: "Mit letzten Einstellungen direkt zur Lobby",
          onclick: () => quickHostWithSavedSettings()
        })
      : null;

    const statusTextSpan = el("span", { className: "tl-status-text", text: statusMsg || "" });
    const statusChildren = [statusTextSpan];
    if (busy) {
      statusChildren.push(el("button", {
        id: "tlCancelPendingBtn",
        type: "button",
        className: "tl-btn tl-btn-soft tl-btn-sm tl-cancel-btn",
        "data-tl-cancel": "1",
        text: "Abbrechen"
      }));
    } else if (isError) {
      statusChildren.push(el("button", {
        type: "button",
        className: "tl-btn tl-btn-outline tl-btn-sm",
        text: "⚙ Netzwerk",
        onclick: () => openNetworkSheet()
      }));
    }
    const statusBox = el("div", {
      className: "tl-launcher-status" + (statusMsg ? (isError ? " error" : "") : " hidden")
    }, statusChildren);

    // Compact 1-line Header: Logo + Title + playful subtitle left, compact clickable WLAN chip right
    const netChipIcon = el("span", { className: "tl-net-chip-icon", "aria-hidden": "true" });
    const netChipLabel = el("span", { className: "tl-net-chip-label", text: "WLAN" });
    const netChipGear = el("span", { className: "tl-net-chip-gear", "aria-hidden": "true", text: "⚙" });
    const netChip = el("button", {
      id: "tlLauncherNetworkChip",
      type: "button",
      className: "tl-network-chip",
      "aria-label": "WLAN- und Verbindungseinstellungen öffnen",
      onclick: () => openNetworkSheet()
    }, [netChipIcon, netChipLabel, netChipGear]);

    const tutApi = root.TuneLineTutorial;
    const helpBtn = el("button", {
      id: "tlLauncherHelpBtn",
      type: "button",
      className: "tl-help-circle-btn",
      "aria-label": "Tutorial und Spielhilfe öffnen",
      title: "Tutorial & Spielhilfe",
      onclick: () => {
        if (root.TuneLineTutorial && typeof root.TuneLineTutorial.open === "function") {
          root.TuneLineTutorial.open({
            context: "launcher",
            returnFocusTo: helpBtn,
            onSeenChange: () => {
              const dot = helpBtn.querySelector(".tl-help-unseen-dot");
              if (dot) dot.remove();
            }
          });
        }
      }
    });
    helpBtn.innerHTML = (tutApi && tutApi.SVG_HELP_ICON)
      ? tutApi.SVG_HELP_ICON
      : `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="1.8"/><path d="M7.8 7.8a2.3 2.3 0 0 1 4.4.8c0 1.4-2.2 1.7-2.2 3.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="14.5" r="1.15" fill="#F8245B"/></svg>`;
    if (!tutApi || typeof tutApi.hasSeenTutorial !== "function" || !tutApi.hasSeenTutorial()) {
      helpBtn.appendChild(el("span", { className: "tl-help-unseen-dot", "aria-hidden": "true" }));
    }

    const headerActions = el("div", { className: "tl-launcher-header-actions" }, [helpBtn, netChip]);

    const hostIconBox = el("div", { className: "tl-role-icon-box host", "aria-hidden": "true" });
    hostIconBox.innerHTML = SVG_LAUNCHER_HOST;

    const joinIconBox = el("div", { className: "tl-role-icon-box join", "aria-hidden": "true" });
    joinIconBox.innerHTML = SVG_LAUNCHER_JOIN;

    const hostRoleChildren = [
      el("div", { className: "tl-role-head" }, [
        hostIconBox,
        el("div", { className: "tl-role-copy" }, [
          el("h2", { text: "Spiel hosten" }),
          el("p", { text: "Raum öffnen, Musik abspielen & mitspielen" })
        ])
      ]),
      el("div", { className: "tl-host-cta-stack" }, [hostBtn, quickHostLink])
    ];

    const cardChildren = [
      el("header", { className: "tl-launcher-header" }, [
        el("div", { className: "tl-launcher-brand" }, [
          el("img", {
            className: "tl-launcher-disc",
            src: "./static/tuneline-animated.svg",
            alt: "",
            "aria-hidden": "true",
            width: "44",
            height: "44"
          }),
          el("div", { className: "tl-launcher-brand-text" }, [
            el("h1", { className: "tl-launcher-title", text: "TuneLine" }),
            el("p", { className: "tl-launcher-sub", text: "Das Musik-Zeitachsen-Partyspiel" })
          ])
        ]),
        headerActions
      ]),
      statusBox,
      el("div", { className: "tl-launcher-grid" }, [
        el("section", { className: "tl-role-box host-role", "aria-label": "Spiel hosten" }, hostRoleChildren),
        el("section", { className: "tl-role-box join-role", "aria-label": "Raum beitreten" }, [
          el("div", { className: "tl-role-head" }, [
            joinIconBox,
            el("div", { className: "tl-role-copy" }, [
              el("h2", { text: "Raum beitreten" }),
              el("p", { text: "Code eingeben oder QR-Code scannen" })
            ])
          ]),
          el("div", { className: "tl-join-inline-row" }, [
            codeInput,
            qrScanBtn,
            joinBtn
          ])
        ])
      ])
    ];

    overlay.appendChild(el("div", { className: "tl-launcher-card" }, cardChildren));
    updateLocalLanBannerInLauncher();
  }

  function hideLauncher() {
    closeNetworkSheet();
    closeQrScanner();
    if (root.TuneLineTutorial && typeof root.TuneLineTutorial.close === "function") {
      root.TuneLineTutorial.close();
    }
    const overlay = document.getElementById("tlStaticLauncher");
    if (overlay) overlay.classList.add("hidden");
  }

  function syncHostRevealGuard(st) {
    if (!st || (st.phase !== "TURN_REVEALED" && st.phase !== "BATTLE_SPECIAL_REVEAL")) {
      if (hostRevealGuardTimer) {
        clearTimeout(hostRevealGuardTimer);
        hostRevealGuardTimer = null;
      }
      revealGuardUntilMs = 0;
      lastHostRevealSig = "";
      return;
    }
    const sig = st.specialReveal
      ? `S_${st.roundNumber}_${st.specialReveal.song.id}`
      : (st.battleReveal
          ? `B_${st.roundNumber}_${st.battleReveal.song.id}`
          : (st.reveal ? `C_${st.roundNumber}_${st.reveal.song.id}_${st.reveal.playerId}` : ""));
    if (sig && sig !== lastHostRevealSig) {
      lastHostRevealSig = sig;
      revealGuardUntilMs = performance.now() + 1000;
      if (hostRevealGuardTimer) clearTimeout(hostRevealGuardTimer);
      hostRevealGuardTimer = setTimeout(() => {
        hostRevealGuardTimer = null;
        revealGuardUntilMs = 0;
        renderRoomMenuIfOpen();
      }, 1020);
    }
  }

  function disposePreparedHost() {
    if (!preparedHost) return;
    const p = preparedHost;
    preparedHost = null;
    if (p.audioController && p.audioController !== audioController) {
      try { p.audioController.stop(); } catch (_) {}
    }
    if (p.hostServer && p.hostServer !== hostServer) {
      try { p.hostServer.stop(); } catch (_) {}
    }
  }

  function cancelBackgroundRoomInit() {
    hostStartSeq++;
    roomInitState = "idle";
    roomInitError = null;
    awaitingLobbyEntry = false;
    pendingLobbyConfig = null;
    hideLoadingOverlay();
    if (root.TuneLineWebRTC && typeof root.TuneLineWebRTC.abortAllActiveSignaling === "function") {
      try { root.TuneLineWebRTC.abortAllActiveSignaling(); } catch (_) {}
    }
    disposePreparedHost();
  }

  function cancelPendingConnection(prefillCode = "", keepWizardOpen = false) {
    const now = Date.now();
    if (now - lastCancelAtMs < 250) return;
    lastCancelAtMs = now;
    hostStartSeq++;
    launcherBusy = false;
    awaitingLobbyEntry = false;
    pendingLobbyConfig = null;
    if (!keepWizardOpen) {
      role = "launcher";
    }
    hideLoadingOverlay();
    if (root.TuneLineWebRTC && typeof root.TuneLineWebRTC.abortAllActiveSignaling === "function") {
      try { root.TuneLineWebRTC.abortAllActiveSignaling(); } catch (_) {}
    }
    if (keepWizardOpen) {
      disposePreparedHost();
      roomInitState = "idle";
      roomInitError = null;
      return;
    }
    cleanupSession({ keepWizardOpen: false });
    renderLauncher(prefillCode, "", false, false);
  }

  function withHardTimeout(promise, ms, message) {
    let timer = null;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), ms);
    });
    return Promise.race([promise, timeout]).finally(() => {
      if (timer) clearTimeout(timer);
    });
  }

  function ensureBuiltInDecksLoaded() {
    if (builtInDecks.length > 0) return Promise.resolve(builtInDecks);
    if (!preloadDecksPromise) {
      preloadDecksPromise = root.TuneLineImporter.loadBuiltInDecks()
        .then((decks) => {
          builtInDecks = decks;
          customDecks = root.TuneLineImporter.loadCustomDecks();
          allDecks = builtInDecks.concat(customDecks);
          if (root.TuneLineSetup && typeof root.TuneLineSetup.refreshIfOpen === "function") {
            root.TuneLineSetup.refreshIfOpen();
          }
          return decks;
        })
        .catch((err) => {
          preloadDecksPromise = null;
          throw err;
        });
    }
    return preloadDecksPromise;
  }

  function refreshDeckListsFromStorage() {
    if (root.TuneLineImporter && typeof root.TuneLineImporter.loadCustomDecks === "function") {
      customDecks = root.TuneLineImporter.loadCustomDecks();
    }
    allDecks = builtInDecks.concat(customDecks);
    if (!activeDynamicDeck && root.TuneLineWikidataMusic && typeof root.TuneLineWikidataMusic.loadLastDynamicDeck === "function") {
      activeDynamicDeck = root.TuneLineWikidataMusic.loadLastDynamicDeck();
    }
  }

  function getDynamicDeck() {
    if (!activeDynamicDeck && root.TuneLineWikidataMusic && typeof root.TuneLineWikidataMusic.loadLastDynamicDeck === "function") {
      activeDynamicDeck = root.TuneLineWikidataMusic.loadLastDynamicDeck();
    }
    return activeDynamicDeck;
  }

  function setActiveDynamicDeck(deck) {
    if (deck && deck.isDynamic && Array.isArray(deck.songs) && deck.songs.length > 0) {
      activeDynamicDeck = deck;
      if (root.TuneLineWikidataMusic && typeof root.TuneLineWikidataMusic.saveLastDynamicDeck === "function") {
        root.TuneLineWikidataMusic.saveLastDynamicDeck(deck);
      }
    }
  }

  function findMusicDeckById(deckId) {
    const dyn = getDynamicDeck();
    if (deckId && dyn && dyn.id === deckId) return dyn;
    if (deckId) {
      const found = allDecks.find((d) => d.id === deckId);
      if (found) return found;
    }
    return allDecks[0] || dyn || null;
  }

  function resetDynamicPrefetch() {
    dynamicPrefetch.gen += 1;
    dynamicPrefetch.inFlight.clear();
    dynamicPrefetch.verifiedIds.clear();
    dynamicPrefetch.silentSkipBurst = 0;
    dynamicPrefetch.lastTurnKey = "";
  }

  /**
   * Host-only silent background prefetcher for Wikidata dynamic playlists.
   * Resolves previews for the next 2–3 unresolved songs in `drawPile`, silently
   * discards songs with no resolvable preview, and strictly preserves `song.year`
   * (Remaster Protection). Never modifies existing audio.js playback behavior.
   */
  function prefetchUpcomingDynamicSongs() {
    if (role !== "host" || !gameEngine || !audioController) return;
    if (gameEngine.isHeadlineMode()) return;
    if (!gameEngine.activeDeck || !gameEngine.activeDeck.isDynamic) return;
    const phase = gameEngine.state && gameEngine.state.phase;
    if (
      phase !== "TURN_ACTIVE" &&
      phase !== "TURN_OBJECTION" &&
      phase !== "TURN_REVEALED" &&
      phase !== "BATTLE_SPECIAL_INTRO" &&
      phase !== "BATTLE_SPECIAL_ACTIVE" &&
      phase !== "BATTLE_SPECIAL_REVEAL"
    ) return;
    if (typeof gameEngine.peekUpcomingDynamicSongs !== "function") return;
    if (typeof audioController.resolvePreviewUrl !== "function") return;

    const gen = dynamicPrefetch.gen;
    const candidates = gameEngine.peekUpcomingDynamicSongs(8);
    let readyOrPending = 0;
    for (const c of candidates) {
      if (dynamicPrefetch.verifiedIds.has(c.id) || dynamicPrefetch.inFlight.has(c.id)) {
        readyOrPending += 1;
      }
    }

    const TARGET_BUFFER = 3;
    for (const song of candidates) {
      if (readyOrPending >= TARGET_BUFFER) break;
      if (!song || !song.id) continue;
      if (dynamicPrefetch.verifiedIds.has(song.id) || dynamicPrefetch.inFlight.has(song.id)) continue;

      readyOrPending += 1;
      dynamicPrefetch.inFlight.add(song.id);
      const wikidataYear = song.year;

      Promise.resolve()
        .then(() => audioController.resolvePreviewUrl(song))
        .then((previewUrl) => {
          dynamicPrefetch.inFlight.delete(song.id);
          if (gen !== dynamicPrefetch.gen || role !== "host" || !gameEngine) return;
          // Remaster Protection: original Wikidata year must NEVER change
          if (song.year !== wikidataYear) {
            song.year = wikidataYear;
          }
          if (previewUrl) {
            dynamicPrefetch.verifiedIds.add(song.id);
            // Only cache non-expiring preview URLs (audio.js ignores expiring dzcdn.net URLs by design)
            if (!/dzcdn\.net/i.test(previewUrl) && !song.previewUrl) {
              song.previewUrl = previewUrl;
            }
          } else if (typeof gameEngine.discardUnplayableDynamicSong === "function") {
            gameEngine.discardUnplayableDynamicSong(song.id);
            // Immediately top up the prefetch buffer with the next candidate
            setTimeout(() => {
              if (gen === dynamicPrefetch.gen) prefetchUpcomingDynamicSongs();
            }, 0);
          }
        })
        .catch(() => {
          dynamicPrefetch.inFlight.delete(song.id);
        });
    }
  }

  function maybeSilentSkipUnplayableActiveSong() {
    if (role !== "host" || !gameEngine || !audioController) return;
    if (gameEngine.isHeadlineMode()) return;
    if (gameEngine.state.phase !== "TURN_ACTIVE" && gameEngine.state.phase !== "BATTLE_SPECIAL_ACTIVE") return;
    const curSong = gameEngine.state.currentMysterySong;
    if (!curSong || curSong.source !== "wikidata-dynamic") return;
    if (!audioController.state || audioController.state.status !== "ERROR") return;
    if (audioController.currentSong && audioController.currentSong.id !== curSong.id) return;
    if (dynamicPrefetch.silentSkipBurst >= 5) return;
    if (!gameEngine.drawPile || gameEngine.drawPile.length === 0) return;

    dynamicPrefetch.silentSkipBurst += 1;
    if (typeof gameEngine.discardUnplayableDynamicSong === "function") {
      gameEngine.discardUnplayableDynamicSong(curSong.id);
    }
  }

  function ensureHeadlineDecksLoaded() {
    if (headlineDecks.length > 0) return Promise.resolve(headlineDecks);
    if (!root.TuneLineHeadlines || typeof root.TuneLineHeadlines.loadBundledHeadlines !== "function") {
      return Promise.resolve([]);
    }
    if (!preloadHeadlinesPromise) {
      preloadHeadlinesPromise = root.TuneLineHeadlines.loadBundledHeadlines()
        .then(({ items, decks }) => {
          headlineBaseItems = items;
          headlineDecks = decks;
          if (root.TuneLineSetup && typeof root.TuneLineSetup.refreshIfOpen === "function") {
            root.TuneLineSetup.refreshIfOpen();
          }
          return decks;
        })
        .catch((err) => {
          preloadHeadlinesPromise = null;
          throw err;
        });
    }
    return preloadHeadlinesPromise;
  }

  function rebuildHeadlineDecksWithLive() {
    if (!root.TuneLineHeadlines) return headlineDecks;
    const merged = root.TuneLineHeadlines.mergeHeadlineItems(headlineBaseItems, headlineLiveItems);
    headlineDecks = root.TuneLineHeadlines.buildHeadlineDecks(merged);
    if (role === "host" && gameEngine && gameEngine.isHeadlineMode()) {
      const updated = headlineDecks.find((d) => d.id === gameEngine.state.activeDeckId) || headlineDecks[0];
      if (updated) gameEngine.setActiveDeck(updated);
    }
    return headlineDecks;
  }

  async function refreshLiveHeadlines(onProgressRender) {
    if (!root.TuneLineHeadlines || headlineLiveStatus.loading) return;
    headlineLiveStatus = { loading: true, message: "", offline: false, addedCount: 0 };
    if (typeof onProgressRender === "function") onProgressRender();
    try {
      await ensureHeadlineDecksLoaded();
      const prevCount = root.TuneLineHeadlines.mergeHeadlineItems(headlineBaseItems, headlineLiveItems).length;
      const res = await root.TuneLineHeadlines.fetchLiveWikipediaEvents({ daysCount: 3, forceRefresh: false });
      if (res && res.ok && Array.isArray(res.addedItems)) {
        headlineLiveItems = root.TuneLineHeadlines.dedupeHeadlines(headlineLiveItems.concat(res.addedItems));
        rebuildHeadlineDecksWithLive();
        const nextCount = root.TuneLineHeadlines.mergeHeadlineItems(headlineBaseItems, headlineLiveItems).length;
        const delta = Math.max(0, nextCount - prevCount);
        headlineLiveStatus = {
          loading: false,
          offline: !!res.offline,
          addedCount: delta,
          message: delta > 0
            ? `+${delta} neue Wikipedia-Ereignisse geladen (${nextCount} gesamt).`
            : `Alle aktuellen Wikipedia-Ereignisse sind bereits enthalten (${nextCount} gesamt).`
        };
        showToast(delta > 0 ? `+${delta} Wikipedia-Ereignisse hinzugefügt` : "Deck ist bereits aktuell");
      } else {
        headlineLiveStatus = {
          loading: false,
          offline: true,
          addedCount: 0,
          message: "Offline-Modus aktiv – gebündeltes Wikipedia-Deck wird genutzt."
        };
        showToast("Offline – gebündeltes Wikipedia-Deck aktiv");
      }
    } catch (_) {
      headlineLiveStatus = {
        loading: false,
        offline: true,
        addedCount: 0,
        message: "Wikipedia aktuell nicht erreichbar – Offline-Deck bleibt bereit."
      };
      showToast("Offline – gebündeltes Wikipedia-Deck aktiv");
    }
    if (typeof onProgressRender === "function") onProgressRender();
  }

  function applyContentTypeToHostEngine(nextType, explicitDeckId = null) {
    if (role !== "host" || !gameEngine) return { ok: false, error: "Kein aktiver Host." };
    const clean = String(nextType || "").toUpperCase() === "HEADLINES" ? "HEADLINES" : "MUSIC";
    const curType = gameEngine.isHeadlineMode() ? "HEADLINES" : "MUSIC";

    if (curType === "MUSIC" && gameEngine.state.activeDeckId) {
      lastMusicDeckId = gameEngine.state.activeDeckId;
    } else if (curType === "HEADLINES" && gameEngine.state.activeDeckId) {
      lastHeadlineDeckId = gameEngine.state.activeDeckId;
    }

    const res = gameEngine.setContentType(clean);
    if (res && res.ok === false) return res;

    if (clean === "HEADLINES") {
      if (audioController) {
        try { audioController.stop(); } catch (_) {}
      }
      const targetId = explicitDeckId || lastHeadlineDeckId || "hl_world";
      const chosen = headlineDecks.find((d) => d.id === targetId) || headlineDecks[0] || null;
      if (chosen) {
        lastHeadlineDeckId = chosen.id;
        gameEngine.setActiveDeck(chosen);
      } else {
        ensureHeadlineDecksLoaded().then((decks) => {
          if (gameEngine && gameEngine.isHeadlineMode() && decks[0]) {
            const c = decks.find((d) => d.id === targetId) || decks[0];
            lastHeadlineDeckId = c.id;
            gameEngine.setActiveDeck(c);
            if (hostServer) hostServer.broadcastState();
            if (root.TuneLineClient && typeof root.TuneLineClient.refreshUI === "function") {
              root.TuneLineClient.refreshUI();
            }
          }
        }).catch(() => {});
      }
    } else {
      refreshDeckListsFromStorage();
      const targetId = explicitDeckId || lastMusicDeckId;
      const chosen = findMusicDeckById(targetId);
      if (chosen) {
        lastMusicDeckId = chosen.id;
        gameEngine.setActiveDeck(chosen);
      }
    }

    if (root.TuneLineSetup) {
      root.TuneLineSetup.saveWizardConfig({
        mode: gameEngine.state.settings.gameMode,
        contentType: clean,
        playlistId: lastMusicDeckId,
        headlineDeckId: lastHeadlineDeckId,
        rules: gameEngine.state.settings
      });
    }
    syncHostTopbarAudioControls();
    if (hostServer && typeof hostServer.broadcastState === "function") {
      hostServer.broadcastState();
    }
    if (root.TuneLineClient && typeof root.TuneLineClient.refreshUI === "function") {
      root.TuneLineClient.refreshUI();
    }
    renderRoomMenuIfOpen();
    return { ok: true };
  }

  function buildSetupDataProvider(isInRoom = false) {
    return {
      getBuiltInDecks: () => builtInDecks,
      getCustomDecks: () => customDecks,
      getDynamicDeck: () => getDynamicDeck(),
      setDynamicDeck: (deck) => setActiveDynamicDeck(deck),
      getHeadlineDecks: () => headlineDecks,
      getHeadlineLiveStatus: () => headlineLiveStatus,
      refreshLiveHeadlines: (cb) => refreshLiveHeadlines(cb),
      getSnap: () => (isInRoom ? getMenuStateSnapshot() : null),
      getImportProgress: () => importState,
      runImport: async (kind, payload, onProgressRender) => {
        return runImportByKind(kind, payload, onProgressRender);
      },
      deleteCustomDeck: (deckId) => {
        customDecks = root.TuneLineImporter.deleteCustomDeck(deckId);
        allDecks = builtInDecks.concat(customDecks);
        if (role === "host" && gameEngine && !gameEngine.isHeadlineMode() && gameEngine.state.activeDeckId === deckId && builtInDecks[0]) {
          selectDeck(builtInDecks[0]);
        }
        renderRoomMenuIfOpen();
      },
      updateSongYear: (deckId, songId, year) => {
        customDecks = root.TuneLineImporter.updateCustomSongYear(deckId, songId, year);
        allDecks = builtInDecks.concat(customDecks);
        if (role === "host" && gameEngine && !gameEngine.isHeadlineMode() && gameEngine.state.activeDeckId === deckId) {
          const updated = allDecks.find((d) => d.id === deckId);
          if (updated) gameEngine.setActiveDeck(updated);
        }
        showToast(`Jahr auf ${year} gespeichert`);
      },
      notify: showToast
    };
  }

  /**
   * Silent background room initialization (`idle -> preparing -> ready | error`).
   * Starts in parallel when the user taps "Neuen Raum hosten" so the Lobby opens with 0 ms delay!
   */
  async function startBackgroundRoomInit() {
    const seq = ++hostStartSeq;
    disposePreparedHost();
    roomInitState = "preparing";
    roomInitError = null;

    // Unlock audio immediately while still inside the user's tap gesture
    const bgAudio = new root.TuneLineAudio.WebHostAudio({
      onAudioStarted: (songId) => {
        if (gameEngine) gameEngine.onAudioStartedPlaying(songId);
      },
      onStateChanged: () => {
        maybeSilentSkipUnplayableActiveSong();
        if (hostServer) hostServer.broadcastState();
        syncHostTopbarAudioControls();
        renderRoomMenuIfOpen();
      }
    });
    try { bgAudio.unlockFromGesture(); } catch (_) {}

    const saved = root.TuneLineSetup
      ? root.TuneLineSetup.loadSavedWizardConfig()
      : { mode: "CLASSIC", playlistId: null, rules: {} };
    const initialSettings = Object.assign({}, saved.rules || {}, { gameMode: saved.mode || "CLASSIC" });

    const bgEngine = new root.TuneLineEngine.WebGameEngine({
      initialSettings,
      onTurnSongChanged: (song, autoPlay) => {
        if (song && audioController) {
          const turnKey = `${gameEngine ? gameEngine.state.roundNumber : 0}_${gameEngine ? gameEngine.state.activePlayerIndex : 0}`;
          if (turnKey !== dynamicPrefetch.lastTurnKey) {
            dynamicPrefetch.lastTurnKey = turnKey;
            dynamicPrefetch.silentSkipBurst = 0;
          }
          audioController.prepareAndPlay(song, gameEngine.state.settings.snippetDurationSec, autoPlay);
          prefetchUpcomingDynamicSongs();
        } else if (audioController) {
          audioController.stop();
        }
      },
      onStateChanged: (nextState) => {
        if (role !== "host") return;
        syncHostRevealGuard(nextState);
        if (hostServer) hostServer.broadcastState();
        syncHostTopbarAudioControls();
        renderRoomMenuIfOpen();
      },
      onSettingsChanged: (newSettings) => {
        if (role !== "host") return;
        root.TuneLineImporter.saveHostSettings(newSettings);
        if (newSettings && newSettings.gameMode && root.TuneLineModeSelection) {
          root.TuneLineModeSelection.savePreferredMode(newSettings.gameMode);
        }
      }
    });

    preparedHost = { seq, gameEngine: bgEngine, audioController: bgAudio, hostServer: null, roomCode: null };

    try {
      await refreshLocalLanInfo(false);
      if (seq !== hostStartSeq) {
        try { bgAudio.stop(); } catch (_) {}
        return null;
      }

      await ensureBuiltInDecksLoaded();
      await ensureHeadlineDecksLoaded().catch(() => {});
      if (seq !== hostStartSeq) {
        try { bgAudio.stop(); } catch (_) {}
        return null;
      }
      refreshDeckListsFromStorage();

      const savedType = String(saved.contentType || (saved.rules && saved.rules.contentType) || "MUSIC").toUpperCase();
      if (savedType === "HEADLINES" && headlineDecks.length > 0) {
        const hlDeck = headlineDecks.find((d) => d.id === saved.headlineDeckId) || headlineDecks[0];
        if (hlDeck) bgEngine.setActiveDeck(hlDeck);
      } else {
        const fallbackDeck = findMusicDeckById(saved.playlistId);
        if (fallbackDeck) {
          bgEngine.setActiveDeck(fallbackDeck);
        }
      }

      const connMode = getActiveLocalConnectionMode();
      const bgServer = new root.TuneLineWebRTC.WebRtcHostServer(bgEngine, bgAudio, {
        useLocalSignaling: !!localLanInfo.localSignaling,
        connectionMode: connMode,
        onProgress: () => {},
        onStatusChange: (st) => {
          hostStatus = st;
          if (role === "host") {
            syncHostTopbarAudioControls();
            renderRoomMenuIfOpen();
          }
        },
        onError: (err) => {
          if (role === "host") {
            showToast("Verbindungsfehler: " + (err && err.message ? err.message : "Verbindung prüfen"));
          }
        }
      });

      if (preparedHost && preparedHost.seq === seq) {
        preparedHost.hostServer = bgServer;
      }

      const roomCode = await withHardTimeout(
        bgServer.start(),
        12000,
        "Raumstart hat zu lange gedauert. Prüfe deine Verbindung und versuche es erneut."
      );

      if (seq !== hostStartSeq || !roomCode) {
        try { bgServer.stop(); } catch (_) {}
        try { bgAudio.stop(); } catch (_) {}
        return null;
      }

      preparedHost = { seq, gameEngine: bgEngine, audioController: bgAudio, hostServer: bgServer, roomCode };
      roomInitState = "ready";
      roomInitError = null;

      if (awaitingLobbyEntry && pendingLobbyConfig) {
        const cfg = pendingLobbyConfig;
        awaitingLobbyEntry = false;
        pendingLobbyConfig = null;
        finalizePreparedHostToLobby(cfg);
      }
      return roomCode;
    } catch (err) {
      if (preparedHost && preparedHost.seq === seq) {
        disposePreparedHost();
      }
      if (seq !== hostStartSeq) return null;
      roomInitState = "error";
      roomInitError = (err && err.message) || "Verbindung konnte nicht aufgebaut werden.";
      if (awaitingLobbyEntry) {
        showRoomInitErrorInOverlay(roomInitError);
      }
      return null;
    }
  }

  function showRoomInitErrorInOverlay(errorMessage) {
    showLoadingOverlay(
      errorMessage || "Raum konnte nicht vorbereitet werden.",
      () => {
        awaitingLobbyEntry = false;
        pendingLobbyConfig = null;
        // Stay on current screen (Wizard Step 3 or Startscreen) without jarring jump!
      },
      {
        isError: true,
        onRetry: () => {
          const retryCfg = pendingLobbyConfig || (root.TuneLineSetup ? root.TuneLineSetup.loadSavedWizardConfig() : { mode: "CLASSIC", playlistId: null, rules: {} });
          pendingLobbyConfig = retryCfg;
          awaitingLobbyEntry = true;
          showLoadingOverlay("Raum wird vorbereitet…", () => {
            awaitingLobbyEntry = false;
            pendingLobbyConfig = null;
          });
          startBackgroundRoomInit();
        }
      }
    );
  }

  function finalizePreparedHostToLobby(config) {
    if (!preparedHost || !preparedHost.roomCode) return;

    const cleanConfig = root.TuneLineSetup
      ? root.TuneLineSetup.saveWizardConfig(config)
      : config;

    const ready = preparedHost;
    preparedHost = null;

    audioController = ready.audioController;
    gameEngine = ready.gameEngine;
    hostServer = ready.hostServer;
    const roomCode = ready.roomCode;

    refreshDeckListsFromStorage();

    // Apply wizard choices (contentType, deck, mode, rules) cleanly before entering lobby
    const chosenType = String(cleanConfig.contentType || (cleanConfig.rules && cleanConfig.rules.contentType) || "MUSIC").toUpperCase() === "HEADLINES"
      ? "HEADLINES"
      : "MUSIC";
    lastMusicDeckId = cleanConfig.playlistId || lastMusicDeckId || (allDecks[0] ? allDecks[0].id : null);
    lastHeadlineDeckId = cleanConfig.headlineDeckId || lastHeadlineDeckId || "hl_world";

    if (config && config.dynamicDeck && config.dynamicDeck.isDynamic) {
      setActiveDynamicDeck(config.dynamicDeck);
    }

    if (chosenType === "HEADLINES") {
      const chosenHl = headlineDecks.find((d) => d.id === lastHeadlineDeckId) || headlineDecks[0];
      if (chosenHl) {
        gameEngine.setActiveDeck(chosenHl);
      }
    } else {
      const chosenDeck = findMusicDeckById(lastMusicDeckId);
      if (chosenDeck) {
        lastMusicDeckId = chosenDeck.id;
        gameEngine.setActiveDeck(chosenDeck);
      }
    }
    const rulesPatch = Object.assign({}, cleanConfig.rules || {}, {
      gameMode: cleanConfig.mode || "CLASSIC",
      contentType: chosenType
    });
    gameEngine.updateSettings(rulesPatch);

    role = "host";
    joinedRoomCode = roomCode;
    roomInitState = "idle";
    roomInitError = null;
    awaitingLobbyEntry = false;
    pendingLobbyConfig = null;
    launcherBusy = false;

    hideLoadingOverlay();
    if (root.TuneLineSetup && typeof root.TuneLineSetup.closeOverlay === "function") {
      root.TuneLineSetup.closeOverlay(false);
    }
    if (root.TuneLineModeSelection && typeof root.TuneLineModeSelection.close === "function") {
      root.TuneLineModeSelection.close(false);
    }
    hideLauncher();

    try {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete("room");
      window.history.replaceState({}, "", cleanUrl.toString());
    } catch (_) {}

    // Connect Host's own 1:1 Player UI via zero-latency Loopback Transport!
    root.TuneLineClient.setTransport(hostServer.createLocalLoopbackTransport());
    syncHostTopbarAudioControls();
    showToast(`Raum ${roomCode} aktiv`);
  }

  function enterLobbyWithConfig(config) {
    if (config && config.dynamicDeck && config.dynamicDeck.isDynamic) {
      setActiveDynamicDeck(config.dynamicDeck);
    }
    const cleanConfig = root.TuneLineSetup
      ? root.TuneLineSetup.saveWizardConfig(config)
      : config;
    if (config && config.dynamicDeck && config.dynamicDeck.isDynamic) {
      cleanConfig.dynamicDeck = config.dynamicDeck;
    }

    if (roomInitState === "ready" && preparedHost && preparedHost.roomCode) {
      finalizePreparedHostToLobby(cleanConfig);
      return;
    }

    pendingLobbyConfig = cleanConfig;
    awaitingLobbyEntry = true;

    if (roomInitState === "error") {
      showRoomInitErrorInOverlay(roomInitError);
      return;
    }

    showLoadingOverlay("Raum wird vorbereitet…", () => {
      awaitingLobbyEntry = false;
      pendingLobbyConfig = null;
      // Keep user on Step 3 (if wizard is open) or Startscreen without bouncing
      if (!root.TuneLineSetup || !root.TuneLineSetup.isOpen()) {
        cancelBackgroundRoomInit();
      }
    });

    if (roomInitState === "idle") {
      startBackgroundRoomInit();
    }
  }

  /**
   * Opens the guided 3-step Host Wizard (`Mode -> Playlist -> Rules`)
   * AND silently initializes the room in parallel!
   */
  function openHostWizard() {
    if (launcherBusy) return;
    refreshDeckListsFromStorage();
    ensureBuiltInDecksLoaded().catch(() => {});

    // Start silent background room creation immediately while user picks Mode / Playlist / Rules!
    if (roomInitState === "idle" || roomInitState === "error") {
      startBackgroundRoomInit();
    }

    if (root.TuneLineSetup && typeof root.TuneLineSetup.openWizard === "function") {
      const saved = root.TuneLineSetup.loadSavedWizardConfig();
      root.TuneLineSetup.openWizard({
        allowSkip: !!saved.hasCompleted,
        initialMode: saved.mode,
        initialPlaylistId: saved.playlistId,
        initialDynamicDeck: getDynamicDeck(),
        initialRules: saved.rules,
        dataProvider: buildSetupDataProvider(false),
        onFinish: (config) => enterLobbyWithConfig(config),
        onSkip: (config) => enterLobbyWithConfig(config),
        onCancel: () => {
          cancelBackgroundRoomInit();
        }
      });
      return;
    }

    // Fallback if TuneLineSetup unavailable
    const saved = { mode: "CLASSIC", playlistId: null, rules: {} };
    enterLobbyWithConfig(saved);
  }

  function quickHostWithSavedSettings() {
    if (launcherBusy) return;
    refreshDeckListsFromStorage();
    ensureBuiltInDecksLoaded().catch(() => {});
    const saved = root.TuneLineSetup
      ? root.TuneLineSetup.loadSavedWizardConfig()
      : { mode: "CLASSIC", playlistId: null, rules: {} };
    if (roomInitState === "idle" || roomInitState === "error") {
      startBackgroundRoomInit();
    }
    enterLobbyWithConfig(saved);
  }

  // Keep backwards-compatible alias
  function openCreateModeSelection() {
    openHostWizard();
  }

  /**
   * Opens one of the 3 reusable Setup Screens in `context: "edit"` directly from a Lobby Setup Chip!
   * (`stepKey`: "mode" | "playlist" | "rules")
   */
  function openSetupEditSheet(stepKey) {
    if (!root.TuneLineSetup || typeof root.TuneLineSetup.openEditSheet !== "function") {
      if (stepKey === "mode") openModeSelectionForRoom();
      return;
    }

    const isHost = role === "host" && !!gameEngine;
    const snap = getMenuStateSnapshot();
    if (!snap) return;

    const currentMode = (snap.settings && snap.settings.gameMode) || snap.gameMode || "CLASSIC";
    const canSwitchModePhase = snap.phase === "LOBBY" || snap.phase === "GAME_OVER";

    let readOnly = !isHost;
    let readOnlyHint = !isHost ? "Nur der Host kann diese Einstellungen ändern." : "";
    if (stepKey === "mode" && isHost && !canSwitchModePhase) {
      readOnly = true;
      readOnlyHint = "Der Spielmodus kann erst nach der aktuellen Runde gewechselt werden.";
    }

    if (isHost) {
      refreshDeckListsFromStorage();
      ensureBuiltInDecksLoaded().catch(() => {});
      ensureHeadlineDecksLoaded().catch(() => {});
    }

    const currentContentType = (snap.contentType || (snap.settings && snap.settings.contentType) || "MUSIC") === "HEADLINES"
      ? "HEADLINES"
      : "MUSIC";
    const activeHlId = currentContentType === "HEADLINES" ? (snap.activeDeckId || lastHeadlineDeckId) : lastHeadlineDeckId;
    const activePlId = currentContentType === "MUSIC" ? (snap.activeDeckId || lastMusicDeckId) : lastMusicDeckId;

    root.TuneLineSetup.openEditSheet(stepKey, {
      readOnly,
      readOnlyHint,
      initialMode: currentMode,
      initialContentType: currentContentType,
      initialPlaylistId: activePlId || null,
      initialDynamicDeck: (gameEngine && gameEngine.activeDeck && gameEngine.activeDeck.isDynamic)
        ? gameEngine.activeDeck
        : getDynamicDeck(),
      initialHeadlineDeckId: activeHlId || "hl_world",
      initialRules: snap.settings || {},
      dataProvider: buildSetupDataProvider(true),
      onFinish: (draft) => {
        if (!isHost || !gameEngine) return;
        const nextType = draft.contentType === "HEADLINES" ? "HEADLINES" : "MUSIC";
        if (stepKey === "mode") {
          const res = gameEngine.setGameMode(draft.mode);
          if (res && res.ok === false) {
            showToast(res.error || "Spielmodus konnte nicht geändert werden.");
            return;
          }
          if (nextType !== (gameEngine.isHeadlineMode() ? "HEADLINES" : "MUSIC")) {
            applyContentTypeToHostEngine(nextType);
          }
          const info = root.TuneLineModeSelection ? root.TuneLineModeSelection.getModeInfo(draft.mode) : { title: draft.mode };
          showToast(`${nextType === "HEADLINES" ? "Headlines" : "Musik"} · ${info.title}`);
        } else if (stepKey === "playlist") {
          if (gameEngine.isHeadlineMode()) {
            const chosen = headlineDecks.find((d) => d.id === draft.headlineDeckId);
            if (chosen) {
              lastHeadlineDeckId = chosen.id;
              if (chosen.id !== gameEngine.state.activeDeckId) {
                gameEngine.setActiveDeck(chosen);
              }
              showToast(`Thema: ${chosen.name}`);
            }
          } else {
            refreshDeckListsFromStorage();
            if (draft.dynamicDeck && draft.dynamicDeck.isDynamic && draft.playlistId === draft.dynamicDeck.id) {
              setActiveDynamicDeck(draft.dynamicDeck);
            }
            const chosen = findMusicDeckById(draft.playlistId);
            if (chosen) {
              lastMusicDeckId = chosen.id;
              resetDynamicPrefetch();
              if (chosen.id !== gameEngine.state.activeDeckId || chosen.isDynamic) {
                gameEngine.setActiveDeck(chosen);
              }
              root.TuneLineImporter.saveActiveDeckId(chosen.id);
              showToast(`Playlist: ${chosen.name}`);
            }
          }
        } else if (stepKey === "rules") {
          gameEngine.updateSettings(draft.rules);
          showToast("Spielregeln übernommen");
        }
        root.TuneLineSetup.saveWizardConfig({
          mode: gameEngine.state.settings.gameMode,
          contentType: gameEngine.isHeadlineMode() ? "HEADLINES" : "MUSIC",
          playlistId: lastMusicDeckId,
          headlineDeckId: lastHeadlineDeckId,
          rules: gameEngine.state.settings
        });
        if (hostServer && typeof hostServer.broadcastState === "function") {
          hostServer.broadcastState();
        }
        if (root.TuneLineClient && typeof root.TuneLineClient.refreshUI === "function") {
          root.TuneLineClient.refreshUI();
        }
        renderRoomMenuIfOpen();
      }
    });
  }

  function openModeSelectionForRoom() {
    openSetupEditSheet("mode");
  }

  async function startAsWebHost(selectedGameMode = null) {
    refreshDeckListsFromStorage();
    const saved = root.TuneLineSetup
      ? root.TuneLineSetup.loadSavedWizardConfig()
      : { mode: "CLASSIC", playlistId: null, rules: {} };
    const cfg = Object.assign({}, saved, {
      mode: selectedGameMode ? (String(selectedGameMode).toUpperCase() === "BATTLE" ? "BATTLE" : "CLASSIC") : saved.mode
    });
    if (roomInitState === "idle" || roomInitState === "error") {
      startBackgroundRoomInit();
    }
    enterLobbyWithConfig(cfg);
  }

  async function joinAsWebRtcPlayer(rawCode, explicitMode = null) {
    const code = root.TuneLineWebRTC.normalizeRoomCode(rawCode);
    if (!code) {
      renderLauncher("", "Bitte gib zuerst den 6-stelligen Raum-Code vom Host ein.", true, false);
      return;
    }

    const joinId = ++hostStartSeq;
    cleanupSession();
    launcherBusy = true;
    showLoadingOverlay(`Verbinde mit Raum ${code}…`, () => {
      cancelPendingConnection(code, false);
    });

    await refreshLocalLanInfo(false);
    if (joinId !== hostStartSeq) return;

    const effectiveMode = explicitMode === "direct" ? "direct" : getActiveLocalConnectionMode();
    // Inside the Android host app, the embedded 127.0.0.1 server only holds rooms hosted by this device itself.
    // Joining another device's room by code must use PeerJS signaling rather than querying localhost.
    const useLocalSignaling = !hasNativeAndroidHostBridge() && !!localLanInfo.localSignaling;
    const transport = new root.TuneLineWebRTC.WebRtcPlayerTransport(code, {
      useLocalSignaling,
      connectionMode: effectiveMode,
      onStatusChange: (status, message) => {
        if (role === "player") {
          if (status === "offline" && message) {
            showToast(message);
          }
        } else if (role === "launcher" && joinId === hostStartSeq && message) {
          updateLoadingOverlayText(`Verbinde mit Raum ${code}…`);
        }
      }
    });
    // Assign immediately so clicking "Abbrechen" cleanly aborts the in-flight connect()!
    playerTransport = transport;

    try {
      await transport.connect();
      if (joinId !== hostStartSeq) {
        try { transport.disconnect(); } catch (_) {}
        return;
      }
      role = "player";
      joinedRoomCode = code;
      launcherBusy = false;
      hideLoadingOverlay();
      hideLauncher();

      root.TuneLineClient.setTransport(transport);
      showToast(`Mit Raum ${code} verbunden`);
    } catch (err) {
      try { transport.disconnect(); } catch (_) {}
      if (playerTransport === transport) playerTransport = null;
      if (joinId !== hostStartSeq) return;
      launcherBusy = false;
      hideLoadingOverlay();
      renderLauncher(code, (err && err.message) || `Verbindung zu Raum ${code} fehlgeschlagen.`, true, false);
    }
  }

  function cleanupSession(options = {}) {
    const keepWizardOpen = !!(options && (options.keepWizardOpen || options.keepModeScreenOpen));
    disposePreparedHost();
    roomInitState = "idle";
    roomInitError = null;
    awaitingLobbyEntry = false;
    pendingLobbyConfig = null;
    if (audioController) {
      try { audioController.stop(); } catch (_) {}
      audioController = null;
    }
    if (hostServer) {
      try { hostServer.stop(); } catch (_) {}
      hostServer = null;
    }
    if (playerTransport) {
      try { playerTransport.disconnect(); } catch (_) {}
      playerTransport = null;
    }
    gameEngine = null;
    resetDynamicPrefetch();
    hostStatus = { status: "idle", connectedPeers: 0, roomCode: null };
    joinedRoomCode = null;
    menuAccordions = { connDetails: false, guide: false };
    try { syncHostRevealGuard(null); } catch (_) {}
    if (root.TuneLineClient) {
      try { root.TuneLineClient.disconnectTransport(); } catch (_) {}
    }
    const hostAudioEl = document.getElementById("hostAudioControls");
    if (hostAudioEl) hostAudioEl.classList.add("hidden");
    const playerSoundEl = document.getElementById("btnPlayerSound");
    if (playerSoundEl) playerSoundEl.classList.add("hidden");
    const menuBtn = document.getElementById("btnRoomMenu");
    if (menuBtn) menuBtn.classList.add("hidden");
    const roomChip = document.getElementById("topbarRoomChip");
    if (roomChip) roomChip.classList.add("hidden");
    closeRoomMenu();
    closeQrModal();
    closeNetworkSheet();
    closeQrScanner();
    if (!keepWizardOpen) {
      hideLoadingOverlay();
      if (root.TuneLineSetup && typeof root.TuneLineSetup.closeOverlay === "function") {
        root.TuneLineSetup.closeOverlay(false);
      }
      if (root.TuneLineModeSelection && typeof root.TuneLineModeSelection.close === "function") {
        root.TuneLineModeSelection.close(false);
      }
    }
  }

  function leaveRoomToLauncher() {
    if (role === "host") {
      const hasOtherPlayers = (gameEngine && gameEngine.state && gameEngine.state.players.length > 1) || hostStatus.connectedPeers > 0;
      if (hasOtherPlayers && !window.confirm("Raum wirklich für alle beenden? Alle verbundenen Spieler werden getrennt.")) {
        return;
      }
    }
    if (role === "player" && !window.confirm("Möchtest du diesen Raum wirklich verlassen?")) {
      return;
    }
    cleanupSession();
    role = "launcher";
    try {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete("room");
      window.history.replaceState({}, "", cleanUrl.toString());
    } catch (_) {}
    renderLauncher();
  }

  function fallbackCopyText(text) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-9999px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const copied = document.execCommand("copy");
      document.body.removeChild(ta);
      return !!copied;
    } catch (_) {
      return false;
    }
  }

  function copyInviteLink() {
    const code = getActiveRoomCode();
    if (!code) return;
    const link = buildInviteUrl(code);
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(link).then(
        () => showToast("Einladungslink kopiert!"),
        () => {
          if (fallbackCopyText(link)) showToast("Einladungslink kopiert!");
          else showToast("Raum-Code: " + code);
        }
      );
    } else if (fallbackCopyText(link)) {
      showToast("Einladungslink kopiert!");
    } else {
      showToast("Raum-Code: " + code);
    }
  }

  function syncHostTopbarAudioControls() {
    const playBtn = document.getElementById("btnHostAudioPlay");
    const skipBtn = document.getElementById("btnHostAudioSkip");
    if (!playBtn || role !== "host" || !gameEngine || !audioController) return;

    const iconSvg = (id, size = 18) => {
      if (root.TuneLineIcons && typeof root.TuneLineIcons.svg === "function") {
        return root.TuneLineIcons.svg(id, size);
      }
      return `<svg class="tl-svg-icon" viewBox="0 0 20 20" width="${size}" height="${size}" aria-hidden="true"><use href="#${id}" /></svg>`;
    };

    const st = gameEngine.state;
    const isHeadline = gameEngine.isHeadlineMode();
    const audioControls = document.getElementById("hostAudioControls");
    if (audioControls && st.phase !== "LOBBY" && st.phase !== "GAME_OVER") {
      audioControls.classList.toggle("hidden", isHeadline);
    }
    if (isHeadline) {
      return;
    }

    const aud = audioController.state;
    const isPlaying = !aud.autoplayBlocked && aud.status === "PLAYING";
    playBtn.classList.toggle("is-playing", isPlaying);
    playBtn.classList.toggle("is-loading", !aud.autoplayBlocked && aud.status === "LOADING");

    if (aud.autoplayBlocked) {
      playBtn.innerHTML = iconSvg("icon-play", 18);
      playBtn.classList.add("alert");
      playBtn.title = "Ton starten (Autoplay blockiert)";
      playBtn.setAttribute("aria-label", "Ton starten");
    } else if (isPlaying) {
      playBtn.innerHTML = iconSvg("icon-pause", 18);
      playBtn.classList.remove("alert");
      playBtn.title = "Hörprobe pausieren";
      playBtn.setAttribute("aria-label", "Hörprobe pausieren");
    } else if (aud.status === "LOADING") {
      playBtn.innerHTML = iconSvg("icon-clock", 17);
      playBtn.classList.remove("alert");
      playBtn.title = "Hörprobe lädt…";
      playBtn.setAttribute("aria-label", "Hörprobe lädt");
    } else {
      playBtn.innerHTML = iconSvg("icon-play", 18);
      playBtn.classList.remove("alert");
      playBtn.title = "Hörprobe abspielen";
      playBtn.setAttribute("aria-label", "Hörprobe abspielen");
    }

    if (skipBtn) {
      skipBtn.classList.toggle("hidden", st.phase !== "TURN_ACTIVE" && st.phase !== "BATTLE_SPECIAL_ACTIVE");
    }
  }

  function toggleHostAudio() {
    if (role !== "host" || !audioController) return;
    audioController.togglePlayPause();
    syncHostTopbarAudioControls();
  }

  function replayHostAudio() {
    if (role !== "host" || !audioController) return;
    audioController.replay();
    syncHostTopbarAudioControls();
  }

  function skipHostSong() {
    if (role !== "host" || !gameEngine || !audioController) return;
    audioController.unlockFromGesture();
    const res = gameEngine.skipCurrentSong("Song übersprungen – neuer Song gezogen!");
    if (!res.ok) showToast(res.error);
  }

  function removePlayerById(targetId) {
    if (role !== "host" || !gameEngine || !targetId) return;
    gameEngine.removePlayer(targetId);
  }

  function openQrModal() {
    const backdrop = document.getElementById("tlQrModalBackdrop");
    const code = getActiveRoomCode();
    if (!backdrop || !code) return;
    backdrop.classList.remove("hidden");
    backdrop.innerHTML = "";

    const inviteUrl = buildInviteUrl(code);
    const qrWrap = el("div", { className: "tl-qr-box" });
    qrWrap.innerHTML = root.TuneLineQR.renderQrSvg(inviteUrl, 230);

    const lanHint = localLanInfo.isLocalHostServer && role === "host"
      ? el("div", {
          className: "tl-lan-inline-note" + (localLanInfo.lanBaseUrl ? "" : " warning"),
          text: localLanInfo.lanBaseUrl
            ? "🏠 Lokaler WLAN-Server aktiv – Freunde im selben WLAN oder Hotspot scannen einfach diesen QR-Code."
            : "⚠️ Kein WLAN/Hotspot erkannt – QR zeigt aktuell localhost. Verbinde dich mit WLAN/Hotspot und tippe „↻ WLAN-IP“."
        })
      : null;

    const modalActions = [
      el("button", {
        type: "button",
        className: "tl-btn tl-btn-indigo",
        style: "flex:1;",
        text: "🔗 Link kopieren",
        onclick: copyInviteLink
      })
    ];
    if (localLanInfo.isLocalHostServer && role === "host") {
      modalActions.push(el("button", {
        type: "button",
        className: "tl-btn tl-btn-outline",
        text: "↻ WLAN-IP",
        onclick: () => refreshLocalLanInfo(true)
      }));
    }
    modalActions.push(el("button", {
      type: "button",
      className: "tl-btn tl-btn-soft",
      text: "Schließen",
      onclick: closeQrModal
    }));

    const sheet = el("div", { className: "tl-drawer-sheet", style: "max-width:440px" }, [
      el("div", { className: "tl-drawer-header" }, [
        el("h2", { text: localLanInfo.isLocalHostServer ? "📱 Lokal im WLAN einladen" : "📱 Spieler einladen" }),
        el("button", { type: "button", className: "icon-close", text: "✕", "aria-label": "Schließen", onclick: closeQrModal })
      ]),
      el("div", { className: "tl-drawer-body", style: "align-items:center;text-align:center;" }, [
        lanHint,
        qrWrap,
        el("div", { className: "tl-big-code", text: code }),
        el("p", {
          style: "margin:0;font-size:0.84rem;color:#5B627A;word-break:break-all;",
          text: inviteUrl
        }),
        el("div", { style: "display:flex;gap:8px;width:100%;flex-wrap:wrap;" }, modalActions)
      ])
    ]);
    backdrop.appendChild(sheet);
  }

  function closeQrModal() {
    const backdrop = document.getElementById("tlQrModalBackdrop");
    if (backdrop) backdrop.classList.add("hidden");
  }

  function getMenuStateSnapshot() {
    if (role === "host" && gameEngine) {
      const st = gameEngine.state;
      return {
        phase: st.phase,
        gameMode: st.settings.gameMode,
        activeDeckId: st.activeDeckId,
        activeDeckName: st.activeDeckName,
        activeDeckSubtitle: gameEngine.activeDeck ? (gameEngine.activeDeck.subtitle || "") : "",
        activeDeckAccentHex: gameEngine.activeDeck ? (gameEngine.activeDeck.accentHex || "#FF4D6D") : "#FF4D6D",
        activeDeckIsDynamic: Boolean(gameEngine.activeDeck && gameEngine.activeDeck.isDynamic),
        activeDeckDynamicFilters: (gameEngine.activeDeck && gameEngine.activeDeck.isDynamic && gameEngine.activeDeck.dynamicFilters)
          ? Object.assign({}, gameEngine.activeDeck.dynamicFilters)
          : null,
        totalSongsInDeck: st.totalSongsInDeck,
        remainingSongsInDeck: st.remainingSongsInDeck,
        settings: st.settings,
        players: st.players.map((p) => ({
          id: p.id,
          name: p.name,
          avatarEmoji: p.avatarEmoji,
          avatarColor: p.avatarColor,
          cardCount: p.timeline.length,
          bonusPoints: p.bonusPoints
        }))
      };
    }
    const clientSt = root.TuneLineClient && typeof root.TuneLineClient.getState === "function"
      ? root.TuneLineClient.getState()
      : null;
    return clientSt || null;
  }

  function getRoomMenuContext(snap) {
    return (!snap || snap.phase === "LOBBY") ? "lobby" : "game";
  }

  function makeMenuChevron(isOpen) {
    const span = el("span", {
      className: "tl-accordion-chevron" + (isOpen ? " is-open" : ""),
      "aria-hidden": "true"
    });
    span.innerHTML = `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
  <path d="M5.25 7.75 L10 12.5 L14.75 7.75" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
</svg>`;
    return span;
  }

  function openRoomMenu(tab) {
    if (role !== "host" && role !== "player") return;
    const backdrop = document.getElementById("tlHostDrawerBackdrop");
    const wasHidden = !backdrop || backdrop.classList.contains("hidden");
    if (wasHidden) {
      menuAccordions = { connDetails: false, guide: false };
    }
    if (tab === "room" || tab === "profile") {
      activeDrawerTab = tab;
    } else if (wasHidden) {
      activeDrawerTab = "room";
    }
    if (!backdrop) return;
    backdrop.classList.remove("hidden");
    lastDrawerRenderSig = "";
    renderRoomMenu();
  }

  function closeRoomMenu() {
    lastDrawerRenderSig = "";
    lastDrawerTabKey = "";
    const backdrop = document.getElementById("tlHostDrawerBackdrop");
    if (backdrop) backdrop.classList.add("hidden");
  }

  function computeRoomMenuSignature() {
    const snap = getMenuStateSnapshot();
    if (!snap) return "";
    const code = getActiveRoomCode() || "";
    const ctx = getRoomMenuContext(snap);
    const wakeSup = !!(root.TuneLineClient && typeof root.TuneLineClient.isWakeLockSupported === "function" && root.TuneLineClient.isWakeLockSupported());
    const wakeOn = !!(root.TuneLineClient && typeof root.TuneLineClient.isWakeLockEnabled === "function" && root.TuneLineClient.isWakeLockEnabled());
    const base = `${role}|${code}|${ctx}|${activeDrawerTab}|${menuAccordions.connDetails ? 1 : 0}:${menuAccordions.guide ? 1 : 0}|${wakeSup ? 1 : 0}:${wakeOn ? 1 : 0}|${localLanInfo.isLocalHostServer ? 1 : 0}|${localLanInfo.lanBaseUrl || ""}|${appConnectionMode}`;
    if (ctx === "lobby") {
      const playerCount = (snap.players || []).length;
      return `${base}|${playerCount}|${hostStatus.connectedPeers}`;
    }
    if (activeDrawerTab === "room") {
      const playersSig = (snap.players || []).map((p) => `${p.id}:${p.cardCount}:${p.bonusPoints}:${p.name}`).join(",");
      const ruleSig = snap.settings ? `${snap.settings.gameMode}:${snap.settings.targetCards}:${snap.settings.turnDurationSec}` : "";
      return `${base}|${snap.phase}|${snap.activeDeckName}|${ruleSig}|${hostStatus.connectedPeers}|${playersSig}`;
    }
    const prof = root.TuneLineClient && typeof root.TuneLineClient.getProfile === "function"
      ? root.TuneLineClient.getProfile()
      : {};
    return `${base}|${snap.phase}|${prof.playerName || ""}|${prof.avatarEmoji || ""}|${prof.avatarColor || ""}`;
  }

  function renderRoomMenuIfOpen() {
    const backdrop = document.getElementById("tlHostDrawerBackdrop");
    if (!backdrop || backdrop.classList.contains("hidden")) return;
    const nextSig = computeRoomMenuSignature();
    if (nextSig === lastDrawerRenderSig) return;
    renderRoomMenu();
  }

  function renderRoomMenu() {
    const backdrop = document.getElementById("tlHostDrawerBackdrop");
    const snap = getMenuStateSnapshot();
    if (!backdrop || !snap) return;

    const menuContext = getRoomMenuContext(snap);
    if (activeDrawerTab !== "room" && activeDrawerTab !== "profile") {
      activeDrawerTab = "room";
    }

    const currentTabKey = `${menuContext}|${activeDrawerTab}`;
    const isSameTab = currentTabKey === lastDrawerTabKey;

    lastDrawerRenderSig = computeRoomMenuSignature();
    lastDrawerTabKey = currentTabKey;

    const isHost = role === "host";
    const roomCode = getActiveRoomCode() || "…";

    // Build persistent drawer shell once so the modal card, header & tabs stay stably mounted
    let sheet = backdrop.querySelector(".tl-drawer-sheet");
    let titleEl = sheet ? sheet.querySelector(".tl-drawer-title-group h2") : null;
    let rolePill = sheet ? sheet.querySelector(".tl-role-pill") : null;
    let tabsEl = sheet ? sheet.querySelector(".tl-drawer-tabs") : null;
    let body = sheet ? sheet.querySelector(".tl-drawer-body") : null;

    if (!sheet || !titleEl || !rolePill || !tabsEl || !body) {
      backdrop.innerHTML = "";
      titleEl = el("h2");
      rolePill = el("span", { className: "tl-role-pill" });
      tabsEl = el("div", { className: "tl-drawer-tabs is-two-tabs hidden", role: "tablist" }, [
        { id: "room", label: "Raum & Spiel" },
        { id: "profile", label: "Profil & Hilfe" }
      ].map((t) =>
        el("button", {
          type: "button",
          role: "tab",
          "data-tab-id": t.id,
          className: "tl-tab-btn",
          text: t.label,
          onclick: () => {
            if (activeDrawerTab === t.id) return;
            activeDrawerTab = t.id;
            renderRoomMenu();
          }
        })
      ));
      body = el("div", { className: "tl-drawer-body" });

      sheet = el("div", { className: "tl-drawer-sheet" }, [
        el("div", { className: "tl-drawer-header" }, [
          el("div", { className: "tl-drawer-title-group" }, [titleEl, rolePill]),
          el("button", {
            type: "button",
            className: "icon-close",
            text: "×",
            "aria-label": "Menü schließen",
            onclick: closeRoomMenu
          })
        ]),
        tabsEl,
        body
      ]);
      backdrop.appendChild(sheet);
    }

    const prevScrollTop = isSameTab ? body.scrollTop : 0;

    sheet.className = "tl-drawer-sheet tl-menu-sheet-" + menuContext;
    titleEl.textContent = `Raum ${roomCode}`;
    rolePill.className = "tl-role-pill" + (isHost ? " is-host" : "");
    rolePill.textContent = isHost ? "HOST" : "MITSPIELER";

    // Context === "game": compact 2-tab bar (Raum & Spiel | Profil & Hilfe).
    // Context === "lobby": hide tab bar (clean 1-page sheet without duplicate Setup/QR/Player blocks).
    const showTabs = menuContext === "game";
    tabsEl.classList.toggle("hidden", !showTabs);
    if (showTabs) {
      tabsEl.querySelectorAll(".tl-tab-btn").forEach((btn) => {
        const isActive = btn.getAttribute("data-tab-id") === activeDrawerTab;
        btn.classList.toggle("active", isActive);
        btn.setAttribute("aria-selected", isActive ? "true" : "false");
      });
    }

    body.innerHTML = "";
    if (menuContext === "lobby") {
      renderLobbyMenuBody(body, isHost);
    } else if (activeDrawerTab === "room") {
      renderGameRoomTab(body, snap, isHost, roomCode);
    } else {
      renderGameProfileHelpTab(body, isHost);
    }

    body.scrollTop = prevScrollTop;
  }

  function makeSwitchRow(label, checked, onChange, subText = "") {
    const input = el("input", {
      type: "checkbox",
      className: "tl-switch-input",
      checked,
      onchange: (e) => onChange(e.target.checked)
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
    return el("label", { className: "tl-switch-row" }, [
      copy,
      el("span", { className: "tl-switch-control" }, [input, track])
    ]);
  }

  function getConnectionSummaryInfo() {
    if (localLanInfo.isLocalHostServer) {
      if (localLanInfo.lanBaseUrl) {
        const hostAddr = localLanInfo.lanBaseUrl.replace(/^https?:\/\//i, "");
        return {
          statusLine: `Lokales WLAN · ${hostAddr}`,
          isWarning: false,
          detailText: getActiveLocalConnectionMode() === "direct"
            ? "Direkte lokale IP-Verbindung im WLAN/Hotspot aktiv."
            : "Lokaler WLAN-Server aktiv (WebRTC Peer-to-Peer im selben Netz)."
        };
      }
      return {
        statusLine: "Kein lokales WLAN erkannt",
        isWarning: true,
        detailText: "Verbinde dich mit einem WLAN oder Hotspot und aktualisiere die WLAN-IP."
      };
    }
    return {
      statusLine: "Online · WebRTC (Peer-to-Peer)",
      isWarning: false,
      detailText: "Direkte Browser-zu-Browser-Verbindung ohne zentralen Spielserver."
    };
  }

  function renderConnectionDeviceCard(container, isHost) {
    const conn = getConnectionSummaryInfo();
    const detailsOpen = !!menuAccordions.connDetails;
    const wifiDot = el("span", { className: "tl-conn-dot" + (conn.isWarning ? " is-warn" : ""), "aria-hidden": "true" });

    const connAccordionChildren = [
      el("button", {
        type: "button",
        className: "tl-accordion-trigger tl-conn-trigger",
        "aria-expanded": detailsOpen ? "true" : "false",
        onclick: () => {
          menuAccordions.connDetails = !menuAccordions.connDetails;
          renderRoomMenu();
        }
      }, [
        el("span", { className: "tl-accordion-title-wrap" }, [
          wifiDot,
          el("span", { className: "tl-accordion-title", text: conn.statusLine })
        ]),
        makeMenuChevron(detailsOpen)
      ])
    ];

    if (detailsOpen) {
      const detailNodes = [
        el("p", { className: "tl-muted-note", text: conn.detailText })
      ];
      if (isHost && localLanInfo.isLocalHostServer) {
        detailNodes.push(el("div", { className: "tl-conn-detail-actions" }, [
          el("button", {
            type: "button",
            className: "tl-btn tl-btn-outline tl-btn-sm",
            text: "↻ WLAN-IP aktualisieren",
            onclick: () => refreshLocalLanInfo(true)
          })
        ]));
      }
      connAccordionChildren.push(el("div", { className: "tl-accordion-body tl-conn-details-body" }, detailNodes));
    }

    const cardChildren = [
      el("h3", { className: "tl-section-title", text: "Verbindung & Gerät" }),
      el("div", { className: "tl-accordion-card tl-conn-card" }, connAccordionChildren)
    ];

    // Dedicated Wake Lock toggle (NEVER duplicates Top-Bar Fullscreen; cleanly hidden if unsupported)
    const wakeSupported = !!(
      root.TuneLineClient &&
      typeof root.TuneLineClient.isWakeLockSupported === "function" &&
      root.TuneLineClient.isWakeLockSupported()
    );
    if (wakeSupported) {
      const wakeEnabled = !!(
        typeof root.TuneLineClient.isWakeLockEnabled === "function" &&
        root.TuneLineClient.isWakeLockEnabled()
      );
      cardChildren.push(
        makeSwitchRow(
          "Bildschirm wach halten",
          wakeEnabled,
          (checked) => {
            if (typeof root.TuneLineClient.setWakeLockEnabled === "function") {
              root.TuneLineClient.setWakeLockEnabled(checked);
            }
          }
        )
      );
    }

    // Optional Web-Audio Reveal Sound Effects toggle (default ON, persisted in localStorage)
    const sfxApi = root.TuneLineRevealSfx;
    const sfxEnabled = sfxApi && typeof sfxApi.isEnabled === "function"
      ? sfxApi.isEnabled()
      : true;
    cardChildren.push(
      makeSwitchRow(
        "Soundeffekte (Auflösung)",
        sfxEnabled,
        (checked) => {
          if (root.TuneLineRevealSfx && typeof root.TuneLineRevealSfx.setEnabled === "function") {
            root.TuneLineRevealSfx.setEnabled(checked);
            if (checked && typeof root.TuneLineRevealSfx.play === "function") {
              root.TuneLineRevealSfx.play("STANDARD_HIT");
            }
          }
        }
      )
    );

    container.appendChild(el("div", { className: "tl-section-card" }, cardChildren));
  }

  function buildGuideBlocks() {
    const icons = root.TuneLinePressIcons || null;
    const actionObjSvg = icons && typeof icons.renderActionObjectionSvg === "function"
      ? icons.renderActionObjectionSvg({ size: 22, id: "svg-action-objection-help" })
      : (icons && icons.SVG_OBJECTION ? icons.SVG_OBJECTION : "");
    return [
      el("div", { className: "tl-help-block" }, [
        el("strong", { text: "Klassisch (reihum)" }),
        el("ul", { className: "tl-help-list" }, [
          el("li", { text: "Jeder startet mit 1 offenen Musikkarte. Wer das früheste Jahr hat, beginnt." }),
          el("li", { text: "Ziehe die verdeckte Karte per Drag & Drop in die passende Lücke deiner Zeitachse." }),
          el("li", { text: "Stimmt das Jahr, behältst du die Karte. Titel & Interpret bringen bis zu +3 Extrapunkte." })
        ])
      ]),
      el("div", { className: "tl-help-block tl-help-block-objection" }, [
        el("div", { className: "tl-help-objection-head" }, [
          actionObjSvg ? el("span", { className: "tl-help-objection-icon", "aria-hidden": "true", html: actionObjSvg }) : null,
          el("strong", { text: "Einspruch! (Klassisch)" })
        ]),
        el("p", {
          className: "tl-help-compact-text",
          text: "Legt jemand eine Karte ab, kannst du ab 2 Extra geheim eine andere Lücke auf der Zeitachse des aktiven Spielers wählen. Der schnellste richtige Einspruch klaut die Karte in die eigene Zeitachse. Jeder Einspruch kostet 2 Extra – auch bei „Richtig, aber zu langsam“ oder Abpraller."
        })
      ]),
      el("div", { className: "tl-help-block" }, [
        el("strong", { text: "Battle (alle gleichzeitig)" }),
        el("ul", { className: "tl-help-list" }, [
          el("li", { text: "Alle starten mit derselben Startkarte und sortieren denselben Song gleichzeitig ein." }),
          el("li", { text: "Du kannst deine abgelegte Karte noch verschieben – erst wenn alle liegen, wird aufgedeckt." }),
          el("li", { text: "Richtige und schnelle Tipps kassieren gestaffelte Speed-Bonus-Sterne." })
        ])
      ]),
      el("div", { className: "tl-help-block tl-help-block-special" }, [
        el("div", { className: "tl-help-objection-head" }, [
          (icons && icons.SVG_SPECIAL_SLIDER_20) ? el("span", { className: "tl-help-objection-icon", "aria-hidden": "true", html: icons.SVG_SPECIAL_SLIDER_20 }) : null,
          el("strong", { text: "Jahr raten (±2 Jahre)" })
        ]),
        el("p", {
          className: "tl-help-compact-text",
          text: "Taucht zufällig mitten im Spiel auf: Alle schätzen gleichzeitig per Jahres-Slider. Bis ±2 Jahre behältst du die Karte – ein exakter Treffer (±0) bringt zusätzlich +1 Extra."
        })
      ]),
      el("div", { className: "tl-help-block tl-help-block-sure" }, [
        el("div", { className: "tl-help-objection-head" }, [
          (icons && icons.SVG_SURE_CHIP) ? el("span", { className: "tl-help-objection-icon", "aria-hidden": "true", html: icons.SVG_SURE_CHIP }) : null,
          el("strong", { text: "Sicher! (ab 1 Extra)" })
        ]),
        el("p", {
          className: "tl-help-compact-text",
          text: "Aktiviere Sicher! vor dem Ablegen. Liegst du richtig, gewinnst du +1 Extra; liegst du falsch, verlierst du 1 Extra. Im Battle bleibt deine Ansage bis zur Auflösung geheim."
        })
      ]),
      el("div", { className: "tl-help-block tl-help-block-needle" }, [
        el("div", { className: "tl-help-objection-head" }, [
          (icons && icons.SVG_NEEDLE) ? el("span", { className: "tl-help-objection-icon", "aria-hidden": "true", html: icons.SVG_NEEDLE }) : null,
          el("strong", { text: "Nadelöhr (automatisch)" })
        ]),
        el("p", {
          className: "tl-help-compact-text",
          text: "Landet eine Karte richtig zwischen zwei Nachbarkarten mit höchstens 2 Jahren Abstand (nicht ganz außen), gibt es automatisch +1 Extra – ohne Risiko."
        })
      ])
    ];
  }

  function makeMenuTutorialButton() {
    const ctx = getRoomMenuContext(lastClientState);
    const iconSpan = el("span", { "aria-hidden": "true" });
    iconSpan.innerHTML = (root.TuneLineTutorial && root.TuneLineTutorial.SVG_HELP_ICON)
      ? root.TuneLineTutorial.SVG_HELP_ICON
      : `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="1.8"/><path d="M7.8 7.8a2.3 2.3 0 0 1 4.4.8c0 1.4-2.2 1.7-2.2 3.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="14.5" r="1.15" fill="#F8245B"/></svg>`;
    return el("button", {
      id: "tlMenuTutorialBtn",
      type: "button",
      className: "tl-menu-tutorial-btn",
      onclick: () => {
        closeRoomMenu();
        if (root.TuneLineTutorial && typeof root.TuneLineTutorial.open === "function") {
          root.TuneLineTutorial.open({
            context: ctx,
            returnFocusTo: document.getElementById("btnRoomMenu")
          });
        }
      }
    }, [
      el("span", { className: "tl-menu-tutorial-btn-left" }, [
        iconSpan,
        el("span", { text: "Tutorial & UI-Hilfe" })
      ]),
      el("span", {
        className: "tl-menu-tutorial-btn-badge",
        text: ctx === "game" ? "Spielfeld" : "5 Schritte"
      })
    ]);
  }

  function renderGuideSection(container, collapsible) {
    if (!collapsible) {
      container.appendChild(el("div", { className: "tl-section-card" }, [
        el("h3", { className: "tl-section-title", text: "Spielanleitung & Hilfe" }),
        makeMenuTutorialButton(),
        ...buildGuideBlocks()
      ]));
      return;
    }

    const isOpen = !!menuAccordions.guide;
    const accChildren = [
      el("button", {
        type: "button",
        className: "tl-accordion-trigger",
        "aria-expanded": isOpen ? "true" : "false",
        onclick: () => {
          menuAccordions.guide = !menuAccordions.guide;
          renderRoomMenu();
        }
      }, [
        el("span", { className: "tl-accordion-title-wrap" }, [
          el("span", { className: "tl-accordion-title", text: "Spielanleitung (Klassisch & Battle)" })
        ]),
        makeMenuChevron(isOpen)
      ])
    ];
    if (isOpen) {
      accChildren.push(el("div", { className: "tl-accordion-body tl-guide-accordion-body" }, buildGuideBlocks()));
    }
    container.appendChild(makeMenuTutorialButton());
    container.appendChild(el("div", { className: "tl-accordion-card" }, accChildren));
  }

  function renderDangerZone(container, isHost) {
    const actionBtn = isHost
      ? el("button", {
          type: "button",
          className: "tl-btn tl-btn-danger",
          style: "width:100%;",
          text: "Raum für alle beenden",
          onclick: leaveRoomToLauncher
        })
      : el("button", {
          type: "button",
          className: "tl-btn tl-btn-danger",
          style: "width:100%;",
          text: "Raum verlassen",
          onclick: leaveRoomToLauncher
        });

    container.appendChild(el("div", { className: "tl-danger-zone" }, [
      el("span", { className: "tl-danger-label", text: "Gefahrenzone" }),
      actionBtn
    ]));
  }

  /**
   * Context A: Lobby 1-Page Sheet (NO tabs, NO duplicate QR/Playlist/Rules/Players/Profile)
   */
  function renderLobbyMenuBody(container, isHost) {
    renderConnectionDeviceCard(container, isHost);
    renderGuideSection(container, true);
    renderDangerZone(container, isHost);
  }

  /**
   * Context B — Tab 1: "Raum & Spiel" (compact 1-row invite, read-only active game info, players, back-to-lobby + danger zone)
   */
  function renderGameRoomTab(container, snap, isHost, roomCode) {
    // 1. Compact 1-Row Latecomer Invite Bar (opens big QR only on tap)
    container.appendChild(el("div", { className: "tl-game-invite-bar" }, [
      el("div", { className: "tl-game-invite-code" }, [
        el("span", { className: "tl-game-invite-label", text: "NACHZÜGLER EINLADEN" }),
        el("span", { className: "tl-game-invite-val", text: roomCode })
      ]),
      el("div", { className: "tl-game-invite-actions" }, [
        el("button", {
          type: "button",
          className: "tl-btn tl-btn-outline tl-btn-sm",
          text: "Link kopieren",
          onclick: copyInviteLink
        }),
        el("button", {
          type: "button",
          className: "tl-btn tl-btn-coral tl-btn-sm",
          text: "QR anzeigen",
          onclick: openQrModal
        })
      ])
    ]));

    // 2. Read-Only Active Game Summary Line
    const isBattle = (snap.settings && snap.settings.gameMode === "BATTLE") || snap.gameMode === "BATTLE";
    const modeLabel = isBattle ? "Battle" : "Klassisch";
    const targetCards = (snap.settings && snap.settings.targetCards) || 12;
    const turnSec = snap.settings ? Number(snap.settings.turnDurationSec) : 30;
    const turnLabel = turnSec > 0 ? `${turnSec} s` : "Aus";
    const deckLabel = snap.activeDeckName || "Playlist";

    container.appendChild(el("div", { className: "tl-active-game-summary" }, [
      el("span", {
        className: "tl-mode-badge-sm" + (isBattle ? " is-battle" : " is-classic"),
        text: modeLabel
      }),
      el("span", {
        className: "tl-active-game-text",
        text: `${deckLabel} · ${targetCards} Karten / ${turnLabel}`
      })
    ]));

    // 3. Players in Room
    const myId = root.TuneLineClient && typeof root.TuneLineClient.getPlayerId === "function"
      ? root.TuneLineClient.getPlayerId()
      : "";
    const players = snap.players || [];
    const playerRows = players.length === 0
      ? [el("p", { className: "tl-muted-note", text: "Noch keine Spieler beigetreten." })]
      : players.map((p) => {
          const isMe = p.id === myId;
          const rowChildren = [
            el("div", { style: "display:flex;align-items:center;gap:8px;min-width:0;flex:1;" }, [
              el("span", {
                className: "avatar-chip",
                style: `background:${p.avatarColor || "#F8245B"};width:30px;height:30px;font-size:15px;`,
                text: p.avatarEmoji || "🎧"
              }),
              el("div", { style: "min-width:0;" }, [
                el("div", { style: "font-weight:800;font-size:0.88rem;color:#201547;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;", text: p.name + (isMe ? " (Du)" : "") }),
                el("div", { style: "font-size:0.75rem;color:#5B627A;", text: `${p.cardCount} Karten · ${p.bonusPoints} Extra` })
              ])
            ])
          ];
          if (isHost && !isMe) {
            rowChildren.push(el("button", {
              type: "button",
              className: "tl-player-remove-x",
              text: "×",
              "aria-label": `${p.name} entfernen`,
              title: `${p.name} entfernen`,
              onclick: () => removePlayerById(p.id)
            }));
          }
          return el("div", { className: "tl-player-row" }, rowChildren);
        });

    container.appendChild(el("div", { className: "tl-section-card" }, [
      el("h3", { className: "tl-section-title", text: `Spieler im Raum (${players.length})` }),
      ...playerRows
    ]));

    // 4. Game & Room Actions: Secondary "Zurück zur Lobby" (Host) + clearly separated Danger Zone below
    if (isHost) {
      const isActiveRound =
        snap.phase === "TURN_ACTIVE" ||
        snap.phase === "TURN_OBJECTION" ||
        snap.phase === "TURN_REVEALED" ||
        snap.phase === "BATTLE_SPECIAL_INTRO" ||
        snap.phase === "BATTLE_SPECIAL_ACTIVE" ||
        snap.phase === "BATTLE_SPECIAL_REVEAL";
      container.appendChild(el("button", {
        type: "button",
        className: "tl-btn tl-btn-outline",
        style: "width:100%;",
        text: "↩ Zurück zur Lobby",
        onclick: () => {
          if (isActiveRound && !window.confirm("Aktuelle Runde beenden und zurück zur Lobby wechseln?")) {
            return;
          }
          if (gameEngine) gameEngine.returnToLobby();
          closeRoomMenu();
        }
      }));
    }

    renderDangerZone(container, isHost);
  }

  /**
   * Context B — Tab 2: "Profil & Hilfe" (Profile, Connection & Device, Guide)
   */
  function renderGameProfileHelpTab(container, isHost) {
    const prof = root.TuneLineClient && typeof root.TuneLineClient.getProfile === "function"
      ? root.TuneLineClient.getProfile()
      : { playerName: "", avatarEmoji: "🎧", avatarColor: "#F8245B", joined: false };

    // 1. Personal Profile Card
    container.appendChild(el("div", { className: "tl-section-card" }, [
      el("h3", { className: "tl-section-title", text: "Mein Profil" }),
      el("div", { className: "tl-player-row" }, [
        el("div", { style: "display:flex;align-items:center;gap:10px;min-width:0;flex:1;" }, [
          el("span", {
            className: "avatar-chip",
            style: `background:${prof.avatarColor || "#F8245B"};width:36px;height:36px;font-size:18px;`,
            text: prof.avatarEmoji || "🎧"
          }),
          el("div", { style: "min-width:0;" }, [
            el("div", { style: "font-weight:800;font-size:0.94rem;color:#201547;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;", text: prof.playerName || "Noch nicht beigetreten" }),
            el("div", { style: "font-size:0.78rem;color:#5B627A;", text: prof.joined ? "Im Raum angemeldet" : "Tippe zum Einrichten" })
          ])
        ]),
        el("button", {
          type: "button",
          className: "tl-btn tl-btn-outline tl-btn-sm",
          text: "Ändern",
          onclick: () => {
            closeRoomMenu();
            if (root.TuneLineClient && typeof root.TuneLineClient.openProfileEditor === "function") {
              root.TuneLineClient.openProfileEditor();
            }
          }
        })
      ])
    ]));

    // 2. Connection & Device (Wake Lock + compact WLAN-IP)
    renderConnectionDeviceCard(container, isHost);

    // 3. Game Rules Guide (Classic & Battle)
    renderGuideSection(container, false);
  }

  async function runImportByKind(kind, payload, onProgressRender) {
    const progressFn = (p) => {
      importState = Object.assign({}, importState, {
        isImporting: true,
        processed: p.processed || 0,
        total: p.total || 0,
        stage: p.stage || ""
      });
      if (typeof onProgressRender === "function") onProgressRender();
    };

    importState = { isImporting: true, processed: 0, total: 0, stage: "Starte Import…", error: null, success: null };
    if (typeof onProgressRender === "function") onProgressRender();

    try {
      let deck = null;
      if (kind === "deezer") {
        deck = await root.TuneLineImporter.importDeezerPlaylist(payload.url, builtInDecks, progressFn);
      } else if (kind === "youtube") {
        deck = await root.TuneLineImporter.importYoutubeMusicPlaylist(payload.url, builtInDecks, progressFn);
      } else {
        deck = await root.TuneLineImporter.importCsvOrTextPlaylist(payload.rawText, payload.title || "", builtInDecks, progressFn);
      }
      refreshDeckListsFromStorage();
      importState = { isImporting: false, processed: deck.songs.length, total: deck.songs.length, stage: "", error: null, success: deck.name };
      if (typeof onProgressRender === "function") onProgressRender();
      return deck;
    } catch (err) {
      importState = { isImporting: false, processed: 0, total: 0, stage: "", error: err.message || "Import fehlgeschlagen.", success: null };
      if (typeof onProgressRender === "function") onProgressRender();
      return null;
    }
  }

  function init() {
    appConnectionMode = loadInitialAppConnectionMode();
    ensureShellDom();
    document.addEventListener("fullscreenchange", syncFullscreenBodyClass);
    document.addEventListener("webkitfullscreenchange", syncFullscreenBodyClass);
    const obs = new MutationObserver(syncFullscreenBodyClass);
    obs.observe(document.body, { attributes: true, attributeFilter: ["class"] });

    // Release PeerJS signaling sockets cleanly on mobile page unload / bfcache transitions
    window.addEventListener("pagehide", () => {
      hostStartSeq++;
      cleanupSession();
      role = "launcher";
    });
    window.addEventListener("pageshow", (ev) => {
      if (ev && ev.persisted && role === "launcher") {
        cleanupSession();
        renderLauncher();
      }
    });

    // Check URL ?room=XXXXXX (& optional ?mode=direct) for instant QR-Code join!
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get("room");
    const modeParam = params.get("mode");
    if (roomParam && root.TuneLineWebRTC.normalizeRoomCode(roomParam)) {
      joinAsWebRtcPlayer(roomParam, modeParam);
    } else {
      renderLauncher();
      refreshLocalLanInfo(false);
      // Warm up built-in playlists and Wikipedia headline decks in background
      ensureBuiltInDecksLoaded().catch(() => {});
      ensureHeadlineDecksLoaded().catch(() => {});
    }
  }

  root.TuneLineStaticApp = {
    init,
    startAsWebHost,
    joinAsWebRtcPlayer,
    leaveRoomToLauncher,
    refreshLocalLanInfo,
    setAppConnectionMode,
    setRoomContentType: applyContentTypeToHostEngine,
    refreshLiveHeadlines,
    getRole: () => role,
    getRoomCode: getActiveRoomCode,
    getRoomInitState: () => roomInitState,
    getLocalLanInfo: () => localLanInfo,
    openRoomMenu,
    closeRoomMenu,
    openHostWizard,
    quickHostWithSavedSettings,
    openCreateModeSelection,
    openSetupEditSheet,
    openModeSelectionForRoom,
    openNetworkSheet,
    closeNetworkSheet,
    openQrScanner,
    closeQrScanner,
    parseQrScanPayload,
    RULE_PRESETS,
    getMatchingRulePresetId,
    openQrModal,
    copyInviteLink,
    toggleHostAudio,
    replayHostAudio,
    skipHostSong,
    removePlayer: removePlayerById,
    getRoomMenuContext,
    onFullscreenChanged: () => renderRoomMenuIfOpen(),
    onWakeLockChanged: () => renderRoomMenuIfOpen(),
    syncTopbarAndMenu: () => {
      syncHostTopbarAudioControls();
      renderRoomMenuIfOpen();
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
