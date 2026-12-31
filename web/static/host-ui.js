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

  let role = "launcher"; // "launcher" | "host" | "player"
  let qrScannerStream = null;
  let qrScannerTimer = null;
  let qrScannerActive = false;
  let builtInDecks = [];
  let customDecks = [];
  let allDecks = [];
  let gameEngine = null;
  let audioController = null;
  let hostServer = null;
  let playerTransport = null;
  let hostStatus = { status: "idle", connectedPeers: 0, roomCode: null };
  let joinedRoomCode = null;
  let activeDrawerTab = "room"; // "room" | "playlists" | "settings" | "profile"
  let showImportSubScreen = false;
  let activeImportTab = "deezer"; // "deezer" | "youtube" | "csv"
  let importState = { isImporting: false, processed: 0, total: 0, stage: "", error: null, success: null };
  let editingDeckId = null;
  let hostStartSeq = 0;
  let revealGuardUntilMs = 0;
  let lastHostRevealSig = "";
  let hostRevealGuardTimer = null;
  let lastDrawerRenderSig = "";
  let lastDrawerTabKey = "";
  let localLanInfo = { isLocalHostServer: false, localSignaling: false, preferredMode: "webrtc", lanBaseUrl: null, ips: [], port: null };
  let appConnectionMode = "webrtc"; // "webrtc" | "direct" (toggle shown ONLY inside Android app)
  let launcherBusy = false;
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
      text: busy ? "Verbinde…" : "Beitreten",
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
      text: busy ? "Starte Raum…" : "Neuen Raum hosten",
      onclick: () => openCreateModeSelection()
    });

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

    const hostIconBox = el("div", { className: "tl-role-icon-box host", "aria-hidden": "true" });
    hostIconBox.innerHTML = SVG_LAUNCHER_HOST;

    const joinIconBox = el("div", { className: "tl-role-icon-box join", "aria-hidden": "true" });
    joinIconBox.innerHTML = SVG_LAUNCHER_JOIN;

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
        netChip
      ]),
      statusBox,
      el("div", { className: "tl-launcher-grid" }, [
        el("section", { className: "tl-role-box host-role", "aria-label": "Spiel hosten" }, [
          el("div", { className: "tl-role-head" }, [
            hostIconBox,
            el("div", { className: "tl-role-copy" }, [
              el("h2", { text: "Spiel hosten" }),
              el("p", { text: "Raum öffnen, Musik abspielen & mitspielen" })
            ])
          ]),
          hostBtn
        ]),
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
    const overlay = document.getElementById("tlStaticLauncher");
    if (overlay) overlay.classList.add("hidden");
  }

  function syncHostRevealGuard(st) {
    if (!st || st.phase !== "TURN_REVEALED") {
      if (hostRevealGuardTimer) {
        clearTimeout(hostRevealGuardTimer);
        hostRevealGuardTimer = null;
      }
      revealGuardUntilMs = 0;
      lastHostRevealSig = "";
      return;
    }
    const sig = st.battleReveal
      ? `B_${st.roundNumber}_${st.battleReveal.song.id}`
      : (st.reveal ? `C_${st.roundNumber}_${st.reveal.song.id}_${st.reveal.playerId}` : "");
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

  function cancelPendingConnection(prefillCode = "") {
    const now = Date.now();
    if (now - lastCancelAtMs < 250) return;
    lastCancelAtMs = now;
    hostStartSeq++;
    launcherBusy = false;
    role = "launcher";
    if (root.TuneLineWebRTC && typeof root.TuneLineWebRTC.abortAllActiveSignaling === "function") {
      try { root.TuneLineWebRTC.abortAllActiveSignaling(); } catch (_) {}
    }
    cleanupSession();
    renderLauncher(prefillCode, "Abgebrochen – du kannst es jederzeit erneut versuchen.", false, false);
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

  function setLauncherStatusText(msg) {
    const box = document.querySelector("#tlStaticLauncher .tl-launcher-status");
    if (!box) return;
    const span = box.querySelector(".tl-status-text");
    if (span) {
      span.textContent = msg;
    } else {
      const firstText = box.firstChild;
      if (firstText && firstText.nodeType === Node.TEXT_NODE) {
        firstText.textContent = msg;
      } else {
        box.insertBefore(document.createTextNode(msg), box.firstChild);
      }
    }
    box.classList.remove("hidden");
  }

  function ensureBuiltInDecksLoaded() {
    if (builtInDecks.length > 0) return Promise.resolve(builtInDecks);
    if (!preloadDecksPromise) {
      preloadDecksPromise = root.TuneLineImporter.loadBuiltInDecks()
        .then((decks) => {
          builtInDecks = decks;
          return decks;
        })
        .catch((err) => {
          preloadDecksPromise = null;
          throw err;
        });
    }
    return preloadDecksPromise;
  }

  function openCreateModeSelection() {
    if (launcherBusy) return;
    if (root.TuneLineModeSelection && typeof root.TuneLineModeSelection.open === "function") {
      root.TuneLineModeSelection.open({
        context: "create",
        initialMode: root.TuneLineModeSelection.getSavedMode(),
        readOnly: false,
        onConfirm: (selectedMode) => {
          startAsWebHost(selectedMode);
        }
      });
      return;
    }
    startAsWebHost();
  }

  function openModeSelectionForRoom() {
    if (!root.TuneLineModeSelection || typeof root.TuneLineModeSelection.open !== "function") return;
    const isHost = role === "host" && !!gameEngine;
    const snap = isHost
      ? gameEngine.state
      : (root.TuneLineClient && typeof root.TuneLineClient.getState === "function" ? root.TuneLineClient.getState() : null);
    if (!snap) return;

    const currentMode = (snap.settings && snap.settings.gameMode) || snap.gameMode || "CLASSIC";
    const canSwitchPhase = snap.phase === "LOBBY" || snap.phase === "GAME_OVER";
    const readOnly = !isHost || !canSwitchPhase;
    const readOnlyHint = !isHost
      ? "Nur der Host kann den Spielmodus ändern."
      : "Der Spielmodus kann erst nach der aktuellen Runde gewechselt werden.";

    root.TuneLineModeSelection.open({
      context: "edit",
      initialMode: currentMode,
      readOnly,
      readOnlyHint,
      onConfirm: (chosenMode) => {
        if (!isHost || !gameEngine) return;
        const res = gameEngine.setGameMode(chosenMode);
        if (res && res.ok === false) {
          showToast(res.error || "Spielmodus konnte nicht geändert werden.");
          return;
        }
        const info = root.TuneLineModeSelection.getModeInfo(chosenMode);
        showToast(`Spielmodus geändert: ${info.title}`);
        renderRoomMenuIfOpen();
      }
    });
  }

  async function startAsWebHost(selectedGameMode = null) {
    const startId = ++hostStartSeq;
    cleanupSession();
    try {
      renderLauncher("", "1/2 Lade Musik-Playlists…", false, true);

      await refreshLocalLanInfo(false);
      if (startId !== hostStartSeq) return;

      await ensureBuiltInDecksLoaded();
      if (startId !== hostStartSeq) return;

      customDecks = root.TuneLineImporter.loadCustomDecks();
      allDecks = builtInDecks.concat(customDecks);

      const savedSettings = root.TuneLineImporter.loadHostSettings();
      const savedDeckId = root.TuneLineImporter.loadSavedActiveDeckId();
      const preferredMode = selectedGameMode
        ? (String(selectedGameMode).toUpperCase() === "BATTLE" ? "BATTLE" : "CLASSIC")
        : (root.TuneLineModeSelection && typeof root.TuneLineModeSelection.getSavedMode === "function"
            ? root.TuneLineModeSelection.getSavedMode()
            : ((savedSettings && savedSettings.gameMode) || "CLASSIC"));
      const initialSettings = Object.assign({}, savedSettings || {}, { gameMode: preferredMode });
      root.TuneLineImporter.saveHostSettings(initialSettings);
      if (root.TuneLineModeSelection && typeof root.TuneLineModeSelection.savePreferredMode === "function") {
        root.TuneLineModeSelection.savePreferredMode(preferredMode);
      }

      audioController = new root.TuneLineAudio.WebHostAudio({
        onAudioStarted: (songId) => {
          if (gameEngine) gameEngine.onAudioStartedPlaying(songId);
        },
        onStateChanged: () => {
          if (hostServer) hostServer.broadcastState();
          syncHostTopbarAudioControls();
          renderRoomMenuIfOpen();
        }
      });
      audioController.unlockFromGesture();

      gameEngine = new root.TuneLineEngine.WebGameEngine({
        initialSettings,
        onTurnSongChanged: (song, autoPlay) => {
          if (song) {
            audioController.prepareAndPlay(song, gameEngine.state.settings.snippetDurationSec, autoPlay);
          } else {
            audioController.stop();
          }
        },
        onStateChanged: (nextState) => {
          syncHostRevealGuard(nextState);
          if (hostServer) hostServer.broadcastState();
          syncHostTopbarAudioControls();
          renderRoomMenuIfOpen();
        },
        onSettingsChanged: (newSettings) => {
          root.TuneLineImporter.saveHostSettings(newSettings);
          if (newSettings && newSettings.gameMode && root.TuneLineModeSelection) {
            root.TuneLineModeSelection.savePreferredMode(newSettings.gameMode);
          }
        }
      });

      const initialDeck = allDecks.find((d) => d.id === savedDeckId) || allDecks[0];
      if (initialDeck) {
        gameEngine.setActiveDeck(initialDeck);
      }

      const connMode = getActiveLocalConnectionMode();
      setLauncherStatusText(
        localLanInfo.localSignaling
          ? (connMode === "direct" ? "2/2 Starte direkten WLAN-IP-Raum…" : "2/2 Starte lokalen WebRTC-Raum…")
          : "2/2 Verbinde mit WebRTC-Server…"
      );

      hostServer = new root.TuneLineWebRTC.WebRtcHostServer(gameEngine, audioController, {
        useLocalSignaling: !!localLanInfo.localSignaling,
        connectionMode: connMode,
        onProgress: (msg) => {
          if (startId === hostStartSeq) {
            setLauncherStatusText("2/2 " + msg);
          }
        },
        onStatusChange: (st) => {
          hostStatus = st;
          syncHostTopbarAudioControls();
          renderRoomMenuIfOpen();
        },
        onError: (err) => {
          if (role === "host") {
            showToast("Verbindungsfehler: " + (err && err.message ? err.message : "Verbindung prüfen"));
          }
        }
      });

      const roomCode = await withHardTimeout(
        hostServer.start(),
        8000,
        "Raumstart hat zu lange gedauert. Wechsle oben auf „Direkte IP“ oder versuche es erneut."
      );
      if (startId !== hostStartSeq || !roomCode) {
        cleanupSession();
        return;
      }

      role = "host";
      joinedRoomCode = roomCode;
      hideLauncher();

      // Update URL cleanly without reloading so accidental refresh keeps context visible
      try {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("room");
        window.history.replaceState({}, "", cleanUrl.toString());
      } catch (_) {}

      // Connect Host's own 1:1 Player UI via zero-latency Loopback Transport!
      root.TuneLineClient.setTransport(hostServer.createLocalLoopbackTransport());
      syncHostTopbarAudioControls();
      showToast(`Raum ${roomCode} aktiv – QR-Code zum Einladen öffnen!`);
    } catch (err) {
      if (startId !== hostStartSeq) return;
      cleanupSession();
      renderLauncher("", err.message || "Raum konnte nicht gestartet werden.", true, false);
    }
  }

  async function joinAsWebRtcPlayer(rawCode, explicitMode = null) {
    const code = root.TuneLineWebRTC.normalizeRoomCode(rawCode);
    if (!code) {
      renderLauncher("", "Bitte gib zuerst den 6-stelligen Raum-Code vom Host ein.", true, false);
      return;
    }

    const joinId = ++hostStartSeq;
    cleanupSession();
    renderLauncher(code, `Verbinde mit Raum ${code}…`, false, true);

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
          setLauncherStatusText(message);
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
      hideLauncher();

      root.TuneLineClient.setTransport(transport);
      showToast(`Mit Raum ${code} verbunden!`);
    } catch (err) {
      try { transport.disconnect(); } catch (_) {}
      if (playerTransport === transport) playerTransport = null;
      if (joinId !== hostStartSeq) return;
      renderLauncher(code, (err && err.message) || `Verbindung zu Raum ${code} fehlgeschlagen.`, true, false);
    }
  }

  function cleanupSession() {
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
    hostStatus = { status: "idle", connectedPeers: 0, roomCode: null };
    joinedRoomCode = null;
    showImportSubScreen = false;
    editingDeckId = null;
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
    if (root.TuneLineModeSelection && typeof root.TuneLineModeSelection.close === "function") {
      root.TuneLineModeSelection.close(false);
    }
  }

  function leaveRoomToLauncher() {
    if (role === "host" && !window.confirm("Raum wirklich für alle beenden? Alle verbundenen Spieler werden getrennt.")) {
      return;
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

    const st = gameEngine.state;
    const aud = audioController.state;
    if (aud.autoplayBlocked) {
      playBtn.textContent = "▶";
      playBtn.classList.add("alert");
      playBtn.title = "Ton starten (Autoplay blockiert)";
      playBtn.setAttribute("aria-label", "Ton starten");
    } else if (aud.status === "PLAYING") {
      playBtn.textContent = "⏸";
      playBtn.classList.remove("alert");
      playBtn.title = "Hörprobe pausieren";
      playBtn.setAttribute("aria-label", "Hörprobe pausieren");
    } else if (aud.status === "LOADING") {
      playBtn.textContent = "⏳";
      playBtn.classList.remove("alert");
      playBtn.title = "Hörprobe lädt…";
      playBtn.setAttribute("aria-label", "Hörprobe lädt");
    } else {
      playBtn.textContent = "▶";
      playBtn.classList.remove("alert");
      playBtn.title = "Hörprobe abspielen";
      playBtn.setAttribute("aria-label", "Hörprobe abspielen");
    }

    if (skipBtn) {
      skipBtn.classList.toggle("hidden", st.phase !== "TURN_ACTIVE");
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
        className: "tl-btn tl-btn-blue",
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

  function openRoomMenu(tab) {
    if (role !== "host" && role !== "player") return;
    if (tab) {
      activeDrawerTab = tab;
      if (tab !== "playlists") {
        showImportSubScreen = false;
        editingDeckId = null;
      }
    }
    const backdrop = document.getElementById("tlHostDrawerBackdrop");
    if (!backdrop) return;
    backdrop.classList.remove("hidden");
    lastDrawerRenderSig = "";
    renderRoomMenu();
  }

  function closeRoomMenu() {
    editingDeckId = null;
    if (!importState.isImporting) showImportSubScreen = false;
    lastDrawerRenderSig = "";
    lastDrawerTabKey = "";
    const backdrop = document.getElementById("tlHostDrawerBackdrop");
    if (backdrop) backdrop.classList.add("hidden");
  }

  function computeRoomMenuSignature() {
    const snap = getMenuStateSnapshot();
    if (!snap) return "";
    const code = getActiveRoomCode() || "";
    const fs = !!(root.TuneLineClient && root.TuneLineClient.isFullscreen());
    const localSnd = !!(root.TuneLineClient && typeof root.TuneLineClient.isLocalAudioEnabled === "function" && root.TuneLineClient.isLocalAudioEnabled());
    const localSndBlocked = !!(root.TuneLineClient && typeof root.TuneLineClient.isLocalAudioBlocked === "function" && root.TuneLineClient.isLocalAudioBlocked());
    const base = `${role}|${code}|${activeDrawerTab}|${editingDeckId || ""}|${showImportSubScreen ? 1 : 0}|${fs ? 1 : 0}|${localSnd ? 1 : 0}|${localSndBlocked ? 1 : 0}|${localLanInfo.isLocalHostServer ? 1 : 0}|${localLanInfo.lanBaseUrl || ""}`;
    if (activeDrawerTab === "room") {
      const playersSig = (snap.players || []).map((p) => `${p.id}:${p.cardCount}:${p.bonusPoints}:${p.name}`).join(",");
      return `${base}|${snap.phase}|${hostStatus.connectedPeers}|${playersSig}`;
    }
    if (activeDrawerTab === "playlists") {
      const impSig = `${importState.isImporting ? 1 : 0}:${importState.processed}:${importState.total}:${importState.stage}:${importState.error || ""}:${importState.success || ""}`;
      const decksSig = role === "host" ? allDecks.map((d) => `${d.id}:${d.songs.length}`).join(",") : `${snap.activeDeckName}:${snap.totalSongsInDeck}`;
      return `${base}|${snap.phase}|${snap.activeDeckId || snap.activeDeckName}|${activeImportTab}|${impSig}|${decksSig}`;
    }
    if (activeDrawerTab === "settings") {
      return `${base}|${snap.phase}|${snap.totalSongsInDeck}|${JSON.stringify(snap.settings || {})}`;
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
    const activeEl = document.activeElement;
    if (
      activeEl &&
      backdrop.contains(activeEl) &&
      (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA") &&
      !importState.isImporting
    ) {
      return;
    }
    renderRoomMenu();
  }

  function renderRoomMenu() {
    const backdrop = document.getElementById("tlHostDrawerBackdrop");
    const snap = getMenuStateSnapshot();
    if (!backdrop || !snap) return;

    const currentTabKey = `${activeDrawerTab}|${editingDeckId || ""}|${showImportSubScreen ? 1 : 0}`;
    const prevBody = backdrop.querySelector(".tl-drawer-body");
    const prevScrollTop = (prevBody && currentTabKey === lastDrawerTabKey) ? prevBody.scrollTop : 0;

    lastDrawerRenderSig = computeRoomMenuSignature();
    lastDrawerTabKey = currentTabKey;
    backdrop.innerHTML = "";

    const isHost = role === "host";
    const roomCode = getActiveRoomCode() || "…";

    const tabDefs = [
      { id: "room", label: "Raum & Einladen" },
      { id: "playlists", label: "Playlists" },
      { id: "settings", label: "Spielregeln" },
      { id: "profile", label: "Profil & Hilfe" }
    ];

    const tabs = el("div", { className: "tl-drawer-tabs", role: "tablist" }, tabDefs.map((t) =>
      el("button", {
        type: "button",
        role: "tab",
        "aria-selected": activeDrawerTab === t.id ? "true" : "false",
        className: "tl-tab-btn" + (activeDrawerTab === t.id ? " active" : ""),
        text: t.label,
        onclick: () => {
          editingDeckId = null;
          if (t.id !== "playlists" && !importState.isImporting) showImportSubScreen = false;
          activeDrawerTab = t.id;
          renderRoomMenu();
        }
      })
    ));

    const body = el("div", { className: "tl-drawer-body" });
    if (activeDrawerTab === "room") renderRoomTab(body, snap, isHost, roomCode);
    else if (activeDrawerTab === "playlists") renderPlaylistsTab(body, snap, isHost);
    else if (activeDrawerTab === "settings") renderSettingsTab(body, snap, isHost);
    else renderProfileHelpTab(body);

    // Role-based sticky footer ("Spiel beenden")
    const footerActions = [];
    if (isHost) {
      if (snap.phase !== "LOBBY") {
        footerActions.push(el("button", {
          type: "button",
          className: "tl-btn tl-btn-soft",
          style: "flex:1;",
          text: "↩ Zurück zur Lobby",
          onclick: () => {
            if (gameEngine) gameEngine.returnToLobby();
            closeRoomMenu();
          }
        }));
      }
      footerActions.push(el("button", {
        type: "button",
        className: "tl-btn tl-btn-danger",
        style: "flex:1;",
        text: "Raum für alle beenden",
        onclick: leaveRoomToLauncher
      }));
    } else {
      footerActions.push(el("button", {
        type: "button",
        className: "tl-btn tl-btn-danger",
        style: "flex:1;",
        text: "Raum verlassen",
        onclick: leaveRoomToLauncher
      }));
    }

    const footer = el("div", { className: "tl-drawer-footer" }, footerActions);

    const sheet = el("div", { className: "tl-drawer-sheet" }, [
      el("div", { className: "tl-drawer-header" }, [
        el("div", { className: "tl-drawer-title-group" }, [
          el("h2", { text: `Raum ${roomCode}` }),
          el("span", {
            className: "tl-role-pill" + (isHost ? " is-host" : ""),
            text: isHost ? "HOST" : "MITSPIELER"
          })
        ]),
        el("button", { type: "button", className: "icon-close", text: "✕", "aria-label": "Menü schließen", onclick: closeRoomMenu })
      ]),
      tabs,
      body,
      footer
    ]);
    backdrop.appendChild(sheet);

    if (prevScrollTop > 0) {
      body.scrollTop = prevScrollTop;
    }
  }

  function renderRoomTab(container, snap, isHost, roomCode) {
    const inviteUrl = roomCode && roomCode !== "…" ? buildInviteUrl(roomCode) : "";
    const qrBox = el("div", { className: "tl-qr-box" });
    if (inviteUrl) qrBox.innerHTML = root.TuneLineQR.renderQrSvg(inviteUrl, 132);

    const inviteButtons = [
      el("button", { type: "button", className: "tl-btn tl-btn-blue tl-btn-sm", text: "🔗 Link kopieren", onclick: copyInviteLink }),
      el("button", { type: "button", className: "tl-btn tl-btn-outline tl-btn-sm", text: "🔍 Großer QR", onclick: openQrModal })
    ];
    if (isHost && localLanInfo.isLocalHostServer) {
      inviteButtons.push(el("button", {
        type: "button",
        className: "tl-btn tl-btn-soft tl-btn-sm",
        text: "↻ WLAN-IP",
        onclick: () => refreshLocalLanInfo(true)
      }));
    }

    const lanNote = (isHost && localLanInfo.isLocalHostServer)
      ? el("div", {
          className: "tl-lan-inline-note" + (localLanInfo.lanBaseUrl ? "" : " warning"),
          text: localLanInfo.lanBaseUrl
            ? `🏠 Lokaler WLAN-Server: ${localLanInfo.lanBaseUrl}`
            : "⚠️ Kein WLAN/Hotspot erkannt – verbinde dich und tippe „↻ WLAN-IP“."
        })
      : null;

    const remoteSub = isHost
      ? `Raum-Code für Nachzügler · ${hostStatus.connectedPeers} Remote-Verbindungen`
      : "Teile den Raum-Code oder QR-Code für weitere Mitspieler";

    container.appendChild(el("div", { className: "tl-section-card" }, [
      el("h3", { className: "tl-section-title", text: "Einladen & Raum-Code" }),
      lanNote,
      el("div", { className: "tl-qr-layout" }, [
        qrBox,
        el("div", { style: "flex:1;min-width:185px;display:flex;flex-direction:column;gap:8px;" }, [
          el("div", { className: "tl-big-code", text: roomCode }),
          el("div", { style: "font-size:0.8rem;color:#5B627A;", text: remoteSub }),
          el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;" }, inviteButtons)
        ])
      ])
    ]));

    // Device Settings: Fullscreen (+ Optional Local Sound for Remote Players)
    const isFs = !!(root.TuneLineClient && root.TuneLineClient.isFullscreen());
    const deviceRows = [
      el("div", { className: "tl-toggle-row" }, [
        el("div", {}, [
          el("div", { style: "font-weight:800;font-size:0.88rem;color:#141726;", text: "Vollbild & Bildschirm wach" }),
          el("div", { style: "font-size:0.76rem;color:#5B627A;font-weight:500;", text: "Maximale Kartenfläche – besonders stark im Querformat" })
        ]),
        el("button", {
          type: "button",
          className: "tl-btn tl-btn-sm " + (isFs ? "tl-btn-coral" : "tl-btn-outline"),
          text: isFs ? "⤢ Beenden" : "⛶ Aktivieren",
          onclick: () => {
            if (root.TuneLineClient && typeof root.TuneLineClient.toggleFullscreen === "function") {
              root.TuneLineClient.toggleFullscreen();
            }
          }
        })
      ])
    ];

    if (!isHost && root.TuneLineClient && typeof root.TuneLineClient.toggleLocalAudio === "function") {
      const localSnd = !!(typeof root.TuneLineClient.isLocalAudioEnabled === "function" && root.TuneLineClient.isLocalAudioEnabled());
      const localBlocked = !!(typeof root.TuneLineClient.isLocalAudioBlocked === "function" && root.TuneLineClient.isLocalAudioBlocked());
      deviceRows.push(
        el("div", { className: "tl-toggle-row" }, [
          el("div", {}, [
            el("div", { style: "font-weight:800;font-size:0.88rem;color:#141726;", text: "🔊 Sound auf meinem Gerät" }),
            el("div", {
              style: "font-size:0.76rem;color:#5B627A;font-weight:500;",
              text: localBlocked
                ? "Browser hat Autoplay blockiert – tippe zum Starten"
                : "Spielt die Hörprobe synchron auch über dein eigenes Gerät ab"
            })
          ]),
          el("button", {
            type: "button",
            className: "tl-btn tl-btn-sm " + (localSnd ? (localBlocked ? "tl-btn-blue" : "tl-btn-coral") : "tl-btn-outline"),
            text: localSnd ? (localBlocked ? "▶ Starten" : "🔊 Aktiv") : "🔇 Aus",
            onclick: () => {
              root.TuneLineClient.toggleLocalAudio();
              renderRoomMenu();
            }
          })
        ])
      );
    }

    container.appendChild(el("div", { className: "tl-section-card" }, [
      el("h3", { className: "tl-section-title", text: "Mein Gerät" }),
      ...deviceRows
    ]));

    // Players List (Single place for player management inside menu; Lobby also allows quick kick)
    const myId = root.TuneLineClient && typeof root.TuneLineClient.getPlayerId === "function"
      ? root.TuneLineClient.getPlayerId()
      : "";
    const players = snap.players || [];
    const playerRows = players.length === 0
      ? [el("p", { style: "margin:0;font-size:0.84rem;color:#5B627A;", text: "Noch keine Spieler beigetreten." })]
      : players.map((p) => {
          const isMe = p.id === myId;
          const rowChildren = [
            el("div", { style: "display:flex;align-items:center;gap:8px;min-width:0;" }, [
              el("span", {
                className: "avatar-chip",
                style: `background:${p.avatarColor || "#FF4D6D"};width:28px;height:28px;font-size:14px;`,
                text: p.avatarEmoji || "🎧"
              }),
              el("div", { style: "min-width:0;" }, [
                el("div", { style: "font-weight:800;font-size:0.88rem;color:#141726;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;", text: p.name + (isMe ? " (Du)" : "") }),
                el("div", { style: "font-size:0.76rem;color:#5B627A;", text: `${p.cardCount} Karten · ⭐ ${p.bonusPoints}` })
              ])
            ])
          ];
          if (isHost) {
            rowChildren.push(el("button", {
              type: "button",
              className: "tl-btn tl-btn-danger tl-btn-sm",
              text: "Entfernen",
              onclick: () => removePlayerById(p.id)
            }));
          }
          return el("div", { className: "tl-player-row" }, rowChildren);
        });

    container.appendChild(el("div", { className: "tl-section-card" }, [
      el("h3", { className: "tl-section-title", text: `Spieler im Raum (${players.length})` }),
      ...playerRows
    ]));
  }

  function renderPlaylistsTab(container, snap, isHost) {
    // Read-only view for remote players
    if (!isHost) {
      container.appendChild(el("div", { className: "tl-section-card" }, [
        el("h3", { className: "tl-section-title", text: "Aktive Playlist" }),
        el("div", { className: "tl-deck-item selected", style: "cursor:default;" }, [
          el("span", { className: "tl-deck-dot", style: `background:${snap.activeDeckAccentHex || "#FF4D6D"}` }),
          el("div", { className: "tl-deck-meta" }, [
            el("div", { className: "tl-deck-name", text: snap.activeDeckName || "Playlist" }),
            el("div", { className: "tl-deck-sub", text: `${snap.totalSongsInDeck} Songs${snap.activeDeckSubtitle ? " · " + snap.activeDeckSubtitle : ""}` })
          ]),
          el("span", { style: "font-size:0.76rem;font-weight:800;color:#FF4D6D;", text: "✓ Aktiv" })
        ]),
        el("p", {
          style: "margin:0;font-size:0.8rem;color:#5B627A;",
          text: "Nur der Host kann Playlists wechseln oder eigene Playlists (Deezer, YouTube Music, CSV) importieren."
        })
      ]));
      return;
    }

    // Sub-view 1: Song Year Editor for a custom deck
    if (editingDeckId) {
      const deck = allDecks.find((d) => d.id === editingDeckId);
      if (deck) {
        container.appendChild(el("div", { style: "display:flex;align-items:center;justify-content:space-between;gap:8px;" }, [
          el("h3", { className: "tl-section-title", text: `Jahre prüfen: ${deck.name} (${deck.songs.length})` }),
          el("button", {
            type: "button",
            className: "tl-btn tl-btn-soft tl-btn-sm",
            text: "← Zurück",
            onclick: () => { editingDeckId = null; renderRoomMenu(); }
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
              if (y >= 1930 && y <= 2026) {
                customDecks = root.TuneLineImporter.updateCustomSongYear(deck.id, s.id, y);
                allDecks = builtInDecks.concat(customDecks);
                if (gameEngine.state.activeDeckId === deck.id) {
                  const updated = allDecks.find((d) => d.id === deck.id);
                  if (updated) gameEngine.setActiveDeck(updated);
                }
                showToast(`Jahr auf ${y} gespeichert`);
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
      editingDeckId = null;
    }

    // Sub-view 2: Dedicated Import Sub-Screen (encapsulated behind "+ Eigene Playlist importieren")
    if (showImportSubScreen || importState.isImporting) {
      container.appendChild(el("div", { style: "display:flex;align-items:center;justify-content:space-between;gap:8px;" }, [
        el("h3", { className: "tl-section-title", text: "Eigene Playlist importieren" }),
        el("button", {
          type: "button",
          className: "tl-btn tl-btn-soft tl-btn-sm",
          disabled: importState.isImporting,
          text: "← Alle Playlists",
          onclick: () => { showImportSubScreen = false; renderRoomMenu(); }
        })
      ]));

      const importCard = el("div", { className: "tl-section-card" }, [
        el("div", { className: "tl-chip-row" }, [
          el("button", {
            type: "button",
            className: "tl-chip" + (activeImportTab === "deezer" ? " active" : ""),
            disabled: importState.isImporting,
            text: "🟣 Deezer-Link",
            onclick: () => { activeImportTab = "deezer"; renderRoomMenu(); }
          }),
          el("button", {
            type: "button",
            className: "tl-chip" + (activeImportTab === "youtube" ? " active" : ""),
            disabled: importState.isImporting,
            text: "🔴 YouTube Music",
            onclick: () => { activeImportTab = "youtube"; renderRoomMenu(); }
          }),
          el("button", {
            type: "button",
            className: "tl-chip" + (activeImportTab === "csv" ? " active" : ""),
            disabled: importState.isImporting,
            text: "📄 CSV / Text",
            onclick: () => { activeImportTab = "csv"; renderRoomMenu(); }
          })
        ])
      ]);

      if (activeImportTab === "deezer") {
        const urlInput = el("input", {
          type: "url",
          className: "tl-field",
          placeholder: "https://www.deezer.com/de/playlist/...",
          disabled: importState.isImporting
        });
        const goBtn = el("button", {
          type: "button",
          className: "tl-btn tl-btn-blue",
          disabled: importState.isImporting,
          text: importState.isImporting ? "Importiere…" : "Deezer-Playlist importieren",
          onclick: async () => {
            const val = urlInput.value.trim();
            if (!val) { showToast("Bitte Deezer-Link einfügen"); return; }
            await runWebImport(() => root.TuneLineImporter.importDeezerPlaylist(val, builtInDecks, onImportProgress));
          }
        });
        importCard.appendChild(urlInput);
        importCard.appendChild(goBtn);
      } else if (activeImportTab === "youtube") {
        const urlInput = el("input", {
          type: "url",
          className: "tl-field",
          placeholder: "https://music.youtube.com/playlist?list=...",
          disabled: importState.isImporting
        });
        const hint = el("div", {
          style: "font-size:0.78rem;color:#5B627A;line-height:1.35;",
          text: "Öffentliche oder nicht gelistete YouTube-Music- / YouTube-Playlists (bis 500 Songs). Ermittelt automatisch Erstveröffentlichung & 30s-Hörproben."
        });
        const goBtn = el("button", {
          type: "button",
          className: "tl-btn tl-btn-coral",
          disabled: importState.isImporting,
          text: importState.isImporting ? "Importiere…" : "YouTube-Music-Playlist importieren",
          onclick: async () => {
            const val = urlInput.value.trim();
            if (!val) { showToast("Bitte YouTube-Music-Playlist-Link einfügen"); return; }
            await runWebImport(() => root.TuneLineImporter.importYoutubeMusicPlaylist(val, builtInDecks, onImportProgress));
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
          disabled: importState.isImporting
        });
        const textArea = el("textarea", {
          className: "tl-field tl-textarea",
          placeholder: "Exportify-CSV einfügen oder Zeilen im Format:\nQueen - Bohemian Rhapsody\nPrince - Purple Rain (1984)",
          disabled: importState.isImporting
        });
        const countLabel = el("div", { style: "font-size:0.8rem;font-weight:700;color:#047857;", text: "" });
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
              showToast("Datei zu groß (max. 2 MB)");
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
          disabled: importState.isImporting,
          text: "📂 CSV- oder TXT-Datei wählen",
          onclick: () => fileInput.click()
        });
        const goBtn = el("button", {
          type: "button",
          className: "tl-btn tl-btn-blue",
          disabled: importState.isImporting,
          text: importState.isImporting ? "Importiere…" : "CSV / Text importieren",
          onclick: async () => {
            if (!textArea.value.trim()) { showToast("Bitte CSV oder Titelliste einfügen"); return; }
            await runWebImport(() =>
              root.TuneLineImporter.importCsvOrTextPlaylist(textArea.value, nameInput.value.trim(), builtInDecks, onImportProgress)
            );
          }
        });

        importCard.appendChild(fileInput);
        importCard.appendChild(pickBtn);
        importCard.appendChild(nameInput);
        importCard.appendChild(textArea);
        importCard.appendChild(countLabel);
        importCard.appendChild(goBtn);
      }

      if (importState.isImporting) {
        const pct = importState.total > 0 ? Math.round((importState.processed / importState.total) * 100) : 20;
        importCard.appendChild(el("div", { className: "tl-progress-track" }, [
          el("div", { className: "tl-progress-fill", style: `width:${pct}%` })
        ]));
        importCard.appendChild(el("div", { style: "font-size:0.8rem;color:#5B627A;", text: importState.stage }));
      }
      if (importState.error) {
        importCard.appendChild(el("div", { className: "tl-launcher-status error", text: importState.error }));
      }
      container.appendChild(importCard);
      return;
    }

    // Default Playlists View: Ready-to-pick decks immediately on top + compact "+ Eigene Playlist importieren" CTA!
    container.appendChild(el("button", {
      type: "button",
      className: "tl-btn tl-btn-outline tl-import-trigger-btn",
      text: "＋ Eigene Playlist importieren (Deezer, YouTube, CSV)",
      onclick: () => {
        importState = Object.assign({}, importState, { error: null });
        showImportSubScreen = true;
        renderRoomMenu();
      }
    }));

    if (importState.success && !importState.isImporting) {
      container.appendChild(el("div", {
        style: "padding:8px 12px;border-radius:12px;background:#DDF7EC;color:#047857;font-size:0.82rem;font-weight:700;",
        text: `✓ Importiert & aktiviert: ${importState.success}`
      }));
    }

    // Custom Decks Section
    if (customDecks.length > 0) {
      const customWrap = el("div", { className: "tl-deck-list" });
      customDecks.forEach((d) => customWrap.appendChild(buildDeckItem(d, true)));
      container.appendChild(el("h3", { className: "tl-section-title", text: `Gespeicherte Playlists (${customDecks.length})` }));
      container.appendChild(customWrap);
    }

    // Built-in 8 Decks Section immediately visible without scrolling past a big form
    const builtInWrap = el("div", { className: "tl-deck-list" });
    builtInDecks.forEach((d) => builtInWrap.appendChild(buildDeckItem(d, false)));
    container.appendChild(el("h3", { className: "tl-section-title", text: `Eingebaute Playlists (${builtInDecks.length})` }));
    container.appendChild(builtInWrap);
  }

  function buildDeckItem(deck, isCustom) {
    const selected = gameEngine.state.activeDeckId === deck.id;
    const actions = [];
    if (isCustom) {
      actions.push(el("button", {
        type: "button",
        className: "tl-btn tl-btn-outline tl-btn-sm",
        text: "Jahre",
        onclick: (e) => {
          e.stopPropagation();
          editingDeckId = deck.id;
          renderRoomMenu();
        }
      }));
      actions.push(el("button", {
        type: "button",
        className: "tl-btn tl-btn-danger tl-btn-sm",
        text: "✕",
        "aria-label": `${deck.name} löschen`,
        onclick: (e) => {
          e.stopPropagation();
          customDecks = root.TuneLineImporter.deleteCustomDeck(deck.id);
          allDecks = builtInDecks.concat(customDecks);
          if (gameEngine.state.activeDeckId === deck.id && builtInDecks[0]) {
            selectDeck(builtInDecks[0]);
          }
          renderRoomMenu();
        }
      }));
    }
    if (selected) {
      actions.unshift(el("span", { style: "font-size:0.76rem;font-weight:800;color:#FF4D6D;", text: "✓ Aktiv" }));
    }

    return el("div", {
      className: "tl-deck-item" + (selected ? " selected" : ""),
      onclick: () => selectDeck(deck)
    }, [
      el("span", { className: "tl-deck-dot", style: `background:${deck.accentHex || "#FF4D6D"}` }),
      el("div", { className: "tl-deck-meta" }, [
        el("div", { className: "tl-deck-name", text: deck.name }),
        el("div", { className: "tl-deck-sub", text: `${deck.songs.length} Songs · ${deck.subtitle || ""}` })
      ]),
      el("div", { style: "display:flex;align-items:center;gap:6px;" }, actions)
    ]);
  }

  function selectDeck(deck) {
    gameEngine.setActiveDeck(deck);
    root.TuneLineImporter.saveActiveDeckId(deck.id);
    showToast(`Playlist gewählt: ${deck.name}`);
    renderRoomMenu();
  }

  function onImportProgress(p) {
    importState = Object.assign({}, importState, {
      isImporting: true,
      processed: p.processed || 0,
      total: p.total || 0,
      stage: p.stage || ""
    });
    renderRoomMenuIfOpen();
  }

  async function runWebImport(fn) {
    importState = { isImporting: true, processed: 0, total: 0, stage: "Starte Import…", error: null, success: null };
    renderRoomMenu();
    try {
      const deck = await fn();
      customDecks = root.TuneLineImporter.loadCustomDecks();
      allDecks = builtInDecks.concat(customDecks);
      selectDeck(deck);
      importState = { isImporting: false, processed: deck.songs.length, total: deck.songs.length, stage: "", error: null, success: deck.name };
      showImportSubScreen = false;
    } catch (err) {
      importState = { isImporting: false, processed: 0, total: 0, stage: "", error: err.message || "Import fehlgeschlagen.", success: null };
    }
    renderRoomMenu();
  }

  function buildSettingsModeRow(modeId, actionLabel) {
    const info = root.TuneLineModeSelection && typeof root.TuneLineModeSelection.getModeInfo === "function"
      ? root.TuneLineModeSelection.getModeInfo(modeId)
      : {
          id: modeId === "BATTLE" ? "BATTLE" : "CLASSIC",
          title: modeId === "BATTLE" ? "Battle" : "Klassisch",
          shortDesc: modeId === "BATTLE" ? "Gleichzeitig · gleiche Songs" : "Reihum · eigene Startkarte",
          miniIcon: ""
        };
    const isBattle = info.id === "BATTLE";
    const iconBox = el("span", {
      className: "tl-settings-mode-icon" + (isBattle ? " is-battle" : " is-classic"),
      "aria-hidden": "true"
    });
    if (info.miniIcon) iconBox.innerHTML = info.miniIcon;
    else iconBox.textContent = isBattle ? "⚔️" : "🎲";

    return el("button", {
      type: "button",
      className: "tl-settings-mode-row" + (isBattle ? " is-battle" : " is-classic"),
      onclick: () => openModeSelectionForRoom()
    }, [
      iconBox,
      el("div", { className: "tl-deck-meta" }, [
        el("div", { className: "tl-deck-name", text: info.title }),
        el("div", { className: "tl-deck-sub", text: info.shortDesc })
      ]),
      el("span", { className: "tl-settings-mode-action", text: actionLabel })
    ]);
  }

  function renderSettingsTab(container, snap, isHost) {
    const s = snap.settings || {};
    const currentMode = s.gameMode || snap.gameMode || "CLASSIC";

    // Read-only rules summary for remote players
    if (!isHost) {
      const decades = Array.isArray(s.selectedDecades) && s.selectedDecades.length > 0
        ? s.selectedDecades.slice().sort((a, b) => a - b).map((k) => {
            const match = DECADES.find((d) => d.key === k);
            return match ? match.label : `${k}er`;
          }).join(", ")
        : "Alle Jahrzehnte";

      const makeInfoRow = (label, value) => el("div", { className: "tl-readonly-row" }, [
        el("span", { className: "tl-readonly-label", text: label }),
        el("strong", { className: "tl-readonly-value", text: value })
      ]);

      container.appendChild(el("div", { className: "tl-section-card" }, [
        el("h3", { className: "tl-section-title", text: "Spielmodus" }),
        buildSettingsModeRow(currentMode, "Ansehen ›")
      ]));

      container.appendChild(el("div", { className: "tl-section-card" }, [
        el("h3", { className: "tl-section-title", text: "Aktive Spielregeln" }),
        makeInfoRow("Zielkarten", `${s.targetCards || 10} Karten`),
        makeInfoRow("Zug-Timer", s.turnDurationSec > 0 ? `${s.turnDurationSec} Sekunden` : "Kein Limit"),
        makeInfoRow("Hörproben-Länge", `${s.snippetDurationSec || 30} Sekunden`),
        makeInfoRow("Jahrzehnte", decades),
        makeInfoRow("Spieler-Bestätigung", s.allowActivePlayerBonusCheck ? "Aktiv" : "Nur Host"),
        el("p", {
          style: "margin:4px 0 0;font-size:0.8rem;color:#5B627A;",
          text: "Nur der Host kann diese Spielregeln ändern."
        })
      ]));
      return;
    }

    const canSwitchPhase = snap.phase === "LOBBY" || snap.phase === "GAME_OVER";
    container.appendChild(el("div", { className: "tl-section-card" }, [
      el("h3", { className: "tl-section-title", text: "Spielmodus" }),
      buildSettingsModeRow(currentMode, canSwitchPhase ? "Ändern ›" : "Ansehen ›")
    ]));

    const makeChoiceRow = (title, options, currentVal, onSelect) => {
      return el("div", { className: "tl-section-card" }, [
        el("h3", { className: "tl-section-title", text: title }),
        el("div", { className: "tl-chip-row" }, options.map((opt) =>
          el("button", {
            type: "button",
            className: "tl-chip" + (currentVal === opt.value ? " active" : ""),
            text: opt.label,
            onclick: () => { onSelect(opt.value); renderRoomMenu(); }
          })
        ))
      ]);
    };

    container.appendChild(makeChoiceRow(
      "Zielkarten zum Gewinnen",
      [5, 7, 10, 12, 15].map((v) => ({ value: v, label: `${v} Karten` })),
      s.targetCards,
      (v) => gameEngine.updateSettings({ targetCards: v })
    ));

    container.appendChild(makeChoiceRow(
      "Zug-Timer (startet ab Hörprobe)",
      [
        { value: 0, label: "Kein Limit" },
        { value: 20, label: "20 s" },
        { value: 30, label: "30 s" },
        { value: 45, label: "45 s" },
        { value: 60, label: "60 s" },
        { value: 90, label: "90 s" }
      ],
      s.turnDurationSec,
      (v) => gameEngine.updateSettings({ turnDurationSec: v })
    ));

    container.appendChild(makeChoiceRow(
      "Hörproben-Länge",
      [15, 20, 25, 30].map((v) => ({ value: v, label: `${v} s` })),
      s.snippetDurationSec,
      (v) => gameEngine.updateSettings({ snippetDurationSec: v })
    ));

    // Decade Filter
    const selectedSet = new Set(s.selectedDecades || []);
    container.appendChild(el("div", { className: "tl-section-card" }, [
      el("h3", { className: "tl-section-title", text: `Jahrzehnte-Filter (${gameEngine.state.totalSongsInDeck} passende Songs)` }),
      el("div", { className: "tl-chip-row" }, [
        el("button", {
          type: "button",
          className: "tl-chip" + (selectedSet.size === 0 ? " active" : ""),
          text: "Alle",
          onclick: () => { gameEngine.updateSettings({ selectedDecades: [] }); renderRoomMenu(); }
        }),
        ...DECADES.map((d) => el("button", {
          type: "button",
          className: "tl-chip" + (selectedSet.has(d.key) ? " active" : ""),
          text: d.label,
          onclick: () => {
            const next = new Set(selectedSet);
            if (next.has(d.key)) next.delete(d.key);
            else next.add(d.key);
            gameEngine.updateSettings({ selectedDecades: Array.from(next) });
            renderRoomMenu();
          }
        }))
      ])
    ]));

    // Boolean Toggles
    const makeToggle = (label, checked, onChange) => el("label", { className: "tl-toggle-row" }, [
      el("span", { text: label }),
      el("input", { type: "checkbox", checked, onchange: (e) => onChange(e.target.checked) })
    ]);

    container.appendChild(el("div", { className: "tl-section-card" }, [
      el("h3", { className: "tl-section-title", text: "Weitere Optionen" }),
      makeToggle(
        "Spieler dürfen Extrapunkte & Moduswechsel bestätigen",
        s.allowActivePlayerBonusCheck,
        (val) => gameEngine.updateSettings({ allowActivePlayerBonusCheck: val })
      ),
      makeToggle(
        "Hörprobe automatisch bei Zugbeginn starten",
        s.autoPlayOnTurnStart,
        (val) => gameEngine.updateSettings({ autoPlayOnTurnStart: val })
      )
    ]));
  }

  function renderProfileHelpTab(container) {
    const prof = root.TuneLineClient && typeof root.TuneLineClient.getProfile === "function"
      ? root.TuneLineClient.getProfile()
      : { playerName: "", avatarEmoji: "🎧", avatarColor: "#FF4D6D", joined: false };

    // 1. Personal Profile Card
    container.appendChild(el("div", { className: "tl-section-card" }, [
      el("h3", { className: "tl-section-title", text: "Mein Profil" }),
      el("div", { className: "tl-player-row" }, [
        el("div", { style: "display:flex;align-items:center;gap:10px;min-width:0;" }, [
          el("span", {
            className: "avatar-chip",
            style: `background:${prof.avatarColor || "#FF4D6D"};width:36px;height:36px;font-size:18px;`,
            text: prof.avatarEmoji || "🎧"
          }),
          el("div", { style: "min-width:0;" }, [
            el("div", { style: "font-weight:800;font-size:0.94rem;color:#141726;", text: prof.playerName || "Noch nicht beigetreten" }),
            el("div", { style: "font-size:0.78rem;color:#5B627A;", text: prof.joined ? "Im Raum angemeldet" : "Tippe zum Einrichten" })
          ])
        ]),
        el("button", {
          type: "button",
          className: "tl-btn tl-btn-outline tl-btn-sm",
          text: "✎ Ändern",
          onclick: () => {
            closeRoomMenu();
            if (root.TuneLineClient && typeof root.TuneLineClient.openProfileEditor === "function") {
              root.TuneLineClient.openProfileEditor();
            }
          }
        })
      ])
    ]));

    // 2. Game Rules Guide (Classic & Battle)
    container.appendChild(el("div", { className: "tl-section-card" }, [
      el("h3", { className: "tl-section-title", text: "Spielanleitung" }),
      el("div", { className: "tl-help-block" }, [
        el("strong", { text: "🎲 Klassisch (reihum)" }),
        el("ul", { className: "tl-help-list" }, [
          el("li", { text: "Jeder startet mit 1 offenen Musikkarte. Wer das früheste Jahr hat, beginnt." }),
          el("li", { text: "Ziehe die verdeckte Karte per Drag & Drop in die passende Lücke deiner Zeitachse." }),
          el("li", { text: "Stimmt das Erscheinungsjahr, behältst du die Karte. Titel & Interpret bringen bis zu +3 Extrapunkte!" })
        ])
      ]),
      el("div", { className: "tl-help-block" }, [
        el("strong", { text: "⚔️ Battle (alle gleichzeitig)" }),
        el("ul", { className: "tl-help-list" }, [
          el("li", { text: "Alle starten mit derselben Startkarte und sortieren denselben Song gleichzeitig ein." }),
          el("li", { text: "Du kannst deine abgelegte Karte noch verschieben – erst wenn alle liegen, wird aufgedeckt." }),
          el("li", { text: "Richtige und schnelle Tipps kassieren gestaffelte Speed-Bonus-Sterne!" })
        ])
      ])
    ]));

    // 3. Audio & Device Tips
    container.appendChild(el("div", { className: "tl-section-card" }, [
      el("h3", { className: "tl-section-title", text: "Audio- & Gerätetipps" }),
      el("ul", { className: "tl-help-list" }, [
        el("li", { text: "📱 Querformat & Vollbild: Drehe dein Handy quer oder aktiviere Vollbild (im Tab „Raum & Einladen“) für maximalen Platz auf dem Spieltisch." }),
        el("li", { text: "🔊 Musik am Host & eigenem Gerät: Die 30-Sekunden-Hörproben laufen standardmäßig am Host (ideal mit Bluetooth-Lautsprecher). Mitspieler können über 🔊 oben oder unter „Raum & Einladen“ jederzeit den Sound zusätzlich auf dem eigenen Gerät aktivieren." }),
        el("li", { text: "🍎 iPhone Safari: Über Teilen → „Zum Home-Bildschirm“ startet TuneLine im echten Vollbild ohne Adressleiste." })
      ])
    ]));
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
      // Warm up built-in playlists in background so starting a room is instant
      ensureBuiltInDecksLoaded().catch(() => {});
    }
  }

  root.TuneLineStaticApp = {
    init,
    startAsWebHost,
    joinAsWebRtcPlayer,
    leaveRoomToLauncher,
    refreshLocalLanInfo,
    setAppConnectionMode,
    getRole: () => role,
    getRoomCode: getActiveRoomCode,
    getLocalLanInfo: () => localLanInfo,
    openRoomMenu,
    closeRoomMenu,
    openCreateModeSelection,
    openModeSelectionForRoom,
    openNetworkSheet,
    closeNetworkSheet,
    openQrScanner,
    closeQrScanner,
    parseQrScanPayload,
    openQrModal,
    copyInviteLink,
    toggleHostAudio,
    replayHostAudio,
    skipHostSong,
    removePlayer: removePlayerById,
    onFullscreenChanged: () => renderRoomMenuIfOpen(),
    syncTopbarAndMenu: () => {
      syncHostTopbarAudioControls();
      renderRoomMenuIfOpen();
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
