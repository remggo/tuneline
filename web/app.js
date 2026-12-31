(() => {
  const EMOJIS = ["🎧", "🎸", "🎤", "🎹", "🥁", "🎺", "💿", "⭐"];
  const COLORS = ["#FF4D6D", "#3A86FF", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899", "#0EA5E9", "#F97316"];

  let playerId = localStorage.getItem("tuneline_player_id") || "";
  let playerName = localStorage.getItem("tuneline_player_name") || "";
  let selectedEmoji = localStorage.getItem("tuneline_avatar_emoji") || EMOJIS[0];
  let selectedColor = localStorage.getItem("tuneline_avatar_color") || COLORS[0];

  let currentState = null;
  let selectedSlot = null;
  let lastActiveTurnKey = "";
  let lastRenderedBoardKey = "";
  let lastViewedPlayerId = "";
  let lastSpecHoveredSlot = null;
  let lastRevealSignature = "";
  let lastWonSongId = "";
  let lastStatusBanner = "";
  let spectatorMode = "active"; // "active" = live active player's cards, "mine" = my own cards
  let revealAnimTimers = [];
  const REVEAL_DISMISS_GUARD_MS = 1000;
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

  const $ = (id) => document.getElementById(id);

  function svgIcon(id, size = 16, extraClass = "") {
    const vb = (id === "icon-check" || id === "icon-cross") ? "0 0 16 16" : "0 0 20 20";
    const cls = extraClass ? `tl-svg-icon ${extraClass}` : "tl-svg-icon";
    return `<svg class="${cls}" viewBox="${vb}" width="${size}" height="${size}" aria-hidden="true"><use href="#${id}" /></svg>`;
  }

  window.TuneLineIcons = { svg: svgIcon };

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
        (currentState.phase === "TURN_ACTIVE" || currentState.phase === "TURN_REVEALED") &&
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
    if (isHost || !localAudioEnabled || !state) {
      stopLocalPlayerAudio(isHost || !state);
      return;
    }

    const activePhase = state.phase === "TURN_ACTIVE" || state.phase === "TURN_REVEALED";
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

  function canCurrentUserPlace(state) {
    if (!state || state.phase !== "TURN_ACTIVE") return false;
    if (state.gameMode === "BATTLE") {
      return true; // Players can place initially AND reposition their locked face-down card until reveal!
    }
    return state.activePlayerId === playerId;
  }

  function sendSlotPreviewIfClassic(slotIdx) {
    if (currentState && currentState.gameMode === "BATTLE") return;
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
    const board = $("timelineScroll");
    if (board) board.classList.remove("dragging-active");
    const ghost = $("dragGhost");
    if (ghost) ghost.classList.add("hidden", "over-slot");
    const badge = $("placementModeBadge");
    if (badge) badge.classList.add("hidden");
    clearDragHoverStyles();
  }

  // =====================================================================
  // TACTILE POINTER-BASED DRAG & DROP FOR MYSTERY CARD & LOCKED BATTLE CARD
  // =====================================================================
  function attachDraggableCard(cardEl, originSlotIndex) {
    const ghost = $("dragGhost");
    if (!cardEl || !ghost) return;

    cardEl.addEventListener("pointerdown", (e) => {
      if (!canCurrentUserPlace(currentState)) return;
      e.preventDefault();
      dragActive = true;
      dragPointerId = e.pointerId;
      dragSourceEl = cardEl;
      dragOriginSlot = typeof originSlotIndex === "number" ? originSlotIndex : null;
      hoveredSlotIdx = null;
      selectedSlot = null;
      autoScrollDir = 0;
      dragHasEnteredBoard = dragOriginSlot !== null;
      dragArmedLeftEdge = dragOriginSlot !== null;
      dragArmedRightEdge = dragOriginSlot !== null;
      $("confirmBar").classList.add("hidden");
      const badge = $("placementModeBadge");
      if (badge) badge.classList.remove("hidden");
      try { cardEl.setPointerCapture(e.pointerId); } catch (_) {}

      const board = $("timelineScroll");
      if (board) {
        board.classList.add("dragging-active");
        board.querySelectorAll(".slot-btn.selected").forEach((el) => el.classList.remove("selected"));
      }

      const rect = cardEl.getBoundingClientRect();
      dragOffsetX = e.clientX - rect.left;
      dragOffsetY = e.clientY - rect.top;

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

      const board = $("timelineScroll");
      if (board) board.classList.remove("dragging-active");
      const badge = $("placementModeBadge");
      if (badge) badge.classList.add("hidden");

      cardEl.classList.remove("is-dragging", "drag-over-origin");
      ghost.classList.add("hidden");
      ghost.classList.remove("over-slot");
      clearDragHoverStyles();
      hoveredSlotIdx = null;

      // Because picking up a locked Battle card already unlogged it, dropping onto ANY valid slot
      // (including its former originSlot) locks it back in; dropping outside keeps it unlogged.
      const isBattleUnloggedDrag = originSlot !== null && currentState && currentState.gameMode === "BATTLE";
      const shouldPlace = !cancelled && dropSlot !== null;
      if (shouldPlace) {
        selectedSlot = null;
        $("confirmBar").classList.add("hidden");
        try {
          await apiPost("/api/place", { playerId, slotIndex: dropSlot });
          hasPlacedFirstCardInSession = true;
          const tip = $("dragTipHint");
          if (tip) tip.classList.add("hidden");
        } catch (err) {
          showToast(err.message);
          if (currentState) applyState(currentState);
        }
      } else {
        sendSlotPreviewIfClassic(null);
        if (isBattleUnloggedDrag && currentState) {
          lastRenderedBoardKey = "";
          applyState(currentState);
        }
      }
    };

    cardEl.addEventListener("pointerup", (e) => finishDrag(e, false));
    cardEl.addEventListener("pointercancel", (e) => finishDrag(e, true));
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

    if (dragOriginSlot !== null && targetIdx === dragOriginSlot) {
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
      sendSlotPreviewIfClassic(targetIdx);
    }
  }

  function clearDragHoverStyles() {
    const board = $("timelineScroll");
    if (!board) return;
    board.querySelectorAll(".slot-btn.drag-over").forEach((el) => el.classList.remove("drag-over"));
    board.querySelectorAll(".battle-locked-card.drag-over-origin").forEach((el) => el.classList.remove("drag-over-origin"));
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

    if (state.timer && state.timer.enabled && state.phase === "TURN_ACTIVE") {
      const nextTurnKey = `${state.roundNumber || 0}_${state.activePlayerId || ""}_${state.gameMode || "CLASSIC"}`;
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
      $("timerSection").classList.add("hidden");
      if ($("timerSeconds")) $("timerSeconds").classList.add("hidden");
    }

    const headerDeckEl = $("headerDeck");
    if (headerDeckEl) {
      headerDeckEl.textContent = `${state.activeDeckName} · ${state.remainingSongsInDeck} übrig`;
    }

    if (state.statusBanner && state.statusBanner !== lastStatusBanner) {
      lastStatusBanner = state.statusBanner;
      showToast(state.statusBanner);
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
    const inActivePlay = !showJoin && (state.phase === "TURN_ACTIVE" || state.phase === "TURN_REVEALED");
    const inGameOver = !showJoin && state.phase === "GAME_OVER";

    // Context-aware single-row Top-Bar
    document.body.classList.toggle("is-lobby-view", inLobby);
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

    const hostAudioEl = $("hostAudioControls");
    if (hostAudioEl) {
      hostAudioEl.classList.toggle("hidden", !(inActivePlay && isHost));
    }
    $("headerTurnChip").classList.toggle("hidden", !inActivePlay);
    const playerSoundBtn = $("btnPlayerSound");
    if (playerSoundBtn) {
      playerSoundBtn.classList.toggle("hidden", isHost || !(inLobby || inActivePlay));
    }
    $("audioWavePill").classList.toggle("hidden", !(inActivePlay && !isHost));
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
      joinTitleEl.textContent = isEditingExisting ? "Profil bearbeiten" : "Mitspielen & Songs einordnen!";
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
      return;
    }

    const rankIdx = (state.leaderboardOrder || []).indexOf(me.id);
    $("miniRankText").textContent = rankIdx >= 0 ? `#${rankIdx + 1} · ${me.cardCount} K.` : "Rangliste";

    if (state.phase !== "TURN_ACTIVE") {
      cancelActiveDrag();
    }

    if (state.phase === "LOBBY") {
      clearRevealAnimTimers();
      clearRevealGuardTimer();
      lastRevealSignature = "";
      lastActiveTurnKey = "";
      lastRenderedBoardKey = "";
      renderLobby(state, me, isHost, roomCode);
      $("revealOverlay").classList.add("hidden");
    } else if (state.phase === "TURN_ACTIVE" || state.phase === "TURN_REVEALED") {
      renderGame(state, me);
      if (state.phase === "TURN_REVEALED" && (state.reveal || state.battleReveal)) {
        renderRevealOverlay(state, me);
      } else {
        clearRevealAnimTimers();
        clearRevealGuardTimer();
        lastRevealSignature = "";
        $("revealOverlay").classList.add("hidden");
      }
    } else if (state.phase === "GAME_OVER") {
      clearRevealAnimTimers();
      clearRevealGuardTimer();
      lastRevealSignature = "";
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
        timerFillEl.classList.remove("danger", "warn");
        timerFillEl.classList.add("waiting");
      }
      if (timerSecEl) {
        timerSecEl.classList.remove("danger", "warn");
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

    // 2. Tappable 3-Chip Setup Summary Bar (Mode / Playlist / Rules)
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
    if (playlistChip) {
      playlistChip.setAttribute("aria-label", isHost ? "Playlist ändern" : "Playlist ansehen");
    }
    const playlistChipVal = $("lobbyPlaylistChipValue");
    if (playlistChipVal) {
      const deckName = state.activeDeckName || "Playlist";
      const songCount = state.totalSongsInDeck || 0;
      playlistChipVal.textContent = songCount > 0 ? `${deckName} (${songCount})` : deckName;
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
      const hasDecadeFilter = Array.isArray(state.settings.selectedDecades) && state.settings.selectedDecades.length > 0;
      const decadeSuffix = hasDecadeFilter ? ` · ${formatDecadesSummary(state.settings.selectedDecades)}` : "";
      rulesChipVal.textContent = `${state.settings.targetCards} Karten · ${turnText}${decadeSuffix}`;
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
    const isActiveMe = isBattle ? true : state.activePlayerId === me.id;
    const isMyTurn = isBattle
      ? (state.phase === "TURN_ACTIVE" && !battle.mySubmitted)
      : (isActiveMe && state.phase === "TURN_ACTIVE");
    const lockedBattleSlot = (isBattle && state.phase === "TURN_ACTIVE" && battle.mySubmitted && typeof battle.mySubmittedSlot === "number")
      ? battle.mySubmittedSlot
      : null;
    const canPlaceSlots = isBattle
      ? (state.phase === "TURN_ACTIVE")
      : (isActiveMe && state.phase === "TURN_ACTIVE");
    const activePlayer = state.players.find((p) => p.id === state.activePlayerId) || me;

    // Reset local selection automatically whenever a new turn or battle round starts
    const activeTurnKey = isBattle
      ? `BATTLE_${state.roundNumber}`
      : `CLASSIC_${state.roundNumber}_${state.activePlayerId}`;
    if (activeTurnKey !== lastActiveTurnKey) {
      lastActiveTurnKey = activeTurnKey;
      selectedSlot = null;
      lastSpecHoveredSlot = null;
      spectatorMode = "active";
    }

    // Clear stale tap selection if it now points to the locked card's own slot
    if (lockedBattleSlot !== null && selectedSlot === lockedBattleSlot) {
      selectedSlot = null;
    }

    // Compact Single-Row Topbar Turn Chip
    const chip = $("headerTurnChip");
    chip.classList.toggle("my-turn", isMyTurn);
    const av = $("turnAvatar");
    const battlePill = $("battleProgressPill");
    if (isBattle) {
      av.style.background = "#6E1B8E";
      av.innerHTML = svgIcon("icon-battle", 14);
      $("turnChipText").textContent = battle.mySubmitted ? "Eingeloggt" : "Battle";
      $("turnRoundPill").textContent = `R${state.roundNumber}`;
      battlePill.classList.toggle("hidden", state.phase !== "TURN_ACTIVE");
      battlePill.textContent = `${battle.submittedCount}/${battle.totalPlayers}`;
      $("finalRoundBadge").classList.add("hidden");
    } else {
      av.style.background = activePlayer.avatarColor;
      av.textContent = activePlayer.avatarEmoji;
      $("turnChipText").textContent = isActiveMe ? "Du bist dran" : activePlayer.name;
      $("turnRoundPill").textContent = `R${state.roundNumber}`;
      battlePill.classList.add("hidden");
      $("finalRoundBadge").classList.toggle("hidden", !state.isFinalRound);
    }

    // Compact Audio Replay Pill in Topbar (Remote Players)
    const audioPill = $("audioWavePill");
    const audioStatus = state.audio ? state.audio.status : "IDLE";
    audioPill.classList.toggle("playing", audioStatus === "PLAYING");
    audioPill.classList.toggle("loading", audioStatus === "LOADING");
    audioPill.classList.toggle("error", audioStatus === "ERROR");
    const statusIconId =
      audioStatus === "PLAYING" ? "icon-music"
      : audioStatus === "LOADING" ? "icon-clock"
      : audioStatus === "FINISHED" ? "icon-replay"
      : audioStatus === "ERROR" ? "icon-cross"
      : "icon-play";
    $("audioStatusLabel").innerHTML = svgIcon(statusIconId, 14);

    const isAudioPaused = audioStatus === "PAUSED" || audioStatus === "FINISHED" || audioStatus === "ERROR";
    if (isAudioPaused !== lastAudioPausedState) {
      lastAudioPausedState = isAudioPaused;
      document.querySelectorAll(".mystery-card, .tl-mystery-svg").forEach((el) => {
        el.classList.toggle("is-paused", isAudioPaused);
      });
    }

    // Draggable Mystery Card Dock (hidden once Battle card is locked or while actively dragging!)
    $("mysteryDeckZone").classList.toggle("hidden", !isMyTurn || dragActive);
    // Single drag hint: idle hint under mystery card auto-hides after first successful placement;
    // board target badge appears ONLY while actively dragging (never duplicated in idle state!)
    const dragTip = $("dragTipHint");
    if (dragTip) {
      dragTip.classList.toggle("hidden", hasPlacedFirstCardInSession);
    }
    $("placementModeBadge").classList.toggle("hidden", !(isMyTurn && dragActive));

    // Battle Locked Waiting Banner (shown after player submits in Battle mode until reveal)
    const showBattleLocked = isBattle && state.phase === "TURN_ACTIVE" && !!battle.mySubmitted;
    $("battleLockedBanner").classList.toggle("hidden", !showBattleLocked);
    if (showBattleLocked) {
      const timeStr = typeof battle.myElapsedMs === "number" ? ` (${formatSecondsDe(battle.myElapsedMs)})` : "";
      $("battleLockedText").textContent = `Eingeloggt${timeStr} · Ziehe die ?-Karte zum Verschieben · Warte auf Mitspieler…`;
      $("battleLockedCounter").textContent = `${battle.submittedCount} / ${battle.totalPlayers}`;
    }

    // Spectator Switcher (Classic mode only, when another player is taking their turn)
    const showSpectatorSwitch = !isBattle && !isActiveMe;
    $("spectatorSwitch").classList.toggle("hidden", !showSpectatorSwitch);
    if (showSpectatorSwitch) {
      const btnActive = $("btnViewActive");
      const btnMine = $("btnViewMine");
      btnActive.textContent = `Live: ${activePlayer.name} (${activePlayer.cardCount})`;
      btnMine.textContent = `Deine (${me.cardCount})`;
      btnActive.classList.toggle("active", spectatorMode === "active");
      btnMine.classList.toggle("active", spectatorMode === "mine");
      btnActive.setAttribute("aria-selected", spectatorMode === "active" ? "true" : "false");
      btnMine.setAttribute("aria-selected", spectatorMode === "mine" ? "true" : "false");
    }

    const isSpectatingActive = !isBattle && !isActiveMe && spectatorMode === "active";
    const viewedPlayer = isSpectatingActive ? activePlayer : me;
    const showLiveSpecSlots = isSpectatingActive && state.phase === "TURN_ACTIVE";

    $("boardTitle").textContent = isSpectatingActive
      ? `Live: ${activePlayer.name}s Karten`
      : "Deine Karten vor dir";
    $("myStatsLine").innerHTML = `
      <span>${viewedPlayer.cardCount} / ${state.settings.targetCards} Karten</span>
      <span class="stats-extra-pill">${svgIcon("icon-star", 14)}<span>${viewedPlayer.bonusPoints} Extra</span></span>
    `;

    // Rebuild timeline ONLY when cards, mode, locked Battle position/time, or viewed player actually change!
    const cardsSig = (viewedPlayer.timeline || []).map((c) => c.id).join(",");
    const lockedSig = lockedBattleSlot !== null ? `${lockedBattleSlot}@${battle.myElapsedMs}` : "none";
    const boardKey = `${viewedPlayer.id}|${canPlaceSlots ? 1 : 0}|${showLiveSpecSlots ? 1 : 0}|${lockedSig}|${cardsSig}`;
    if (!dragActive && (boardKey !== lastRenderedBoardKey || $("timelineScroll").children.length === 0)) {
      lastRenderedBoardKey = boardKey;
      renderPersonalTimeline(
        viewedPlayer.timeline || [],
        canPlaceSlots,
        showLiveSpecSlots,
        viewedPlayer.id,
        activePlayer.name,
        lockedBattleSlot,
        battle.myElapsedMs
      );
      lastViewedPlayerId = viewedPlayer.id;
    }

    // Update live spectator sliding hover slot in-place (zero DOM rebuild, smooth card glide!)
    if (showLiveSpecSlots) {
      applySpectatorPreviewSlot(state.pendingSlotIndex);
    } else {
      lastSpecHoveredSlot = null;
    }

    const showConfirm = canPlaceSlots && selectedSlot !== null && selectedSlot !== lockedBattleSlot;
    $("confirmBar").classList.toggle("hidden", !showConfirm);
    if (showConfirm) {
      $("confirmSlotLabel").textContent = describeSlot(me.timeline || [], selectedSlot);
      $("btnLockPlacement").textContent = isBattle
        ? (battle.mySubmitted ? "Hierhin verschieben (Zeit neu)" : "Hier einloggen")
        : "Karte hier umdrehen";
    }
  }

  function renderPersonalTimeline(
    cards,
    canPlace,
    liveSpectatorMode,
    viewedPlayerId,
    activePlayerName,
    lockedBattleSlot = null,
    lockedBattleElapsedMs = null
  ) {
    const container = $("timelineScroll");
    const keepScroll = viewedPlayerId === lastViewedPlayerId;
    const savedScrollLeft = keepScroll ? container.scrollLeft : 0;

    container.innerHTML = "";
    container.classList.toggle("view-only", !canPlace && !liveSpectatorMode);

    const renderMysteryCardSvg = (idSuffix, isPaused) => `
      <svg class="tl-mystery-svg${isPaused ? " is-paused" : ""}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 220" role="img" aria-label="Mystery Karte Animation">
        <defs>
          <linearGradient id="tl-mf-grad-${idSuffix}" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0" />
            <stop offset="18%" stop-color="#FFFFFF" stop-opacity="1" />
            <stop offset="82%" stop-color="#FFFFFF" stop-opacity="1" />
            <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
          </linearGradient>
          <mask id="tl-mf-mask-${idSuffix}" maskUnits="userSpaceOnUse" x="0" y="0" width="280" height="220">
            <rect x="0" y="0" width="280" height="220" fill="url(#tl-mf-grad-${idSuffix})" />
          </mask>
        </defs>
        <g mask="url(#tl-mf-mask-${idSuffix})" fill="none" stroke-linecap="round">
          <path class="wave-pink" stroke="#F8245B" stroke-width="6.5" opacity="0.85" d="M -140 102 Q -105 78 -70 102 T 0 102 T 70 102 T 140 102 T 210 102 T 280 102 T 350 102 T 420 102" />
          <path class="wave-cyan" stroke="#1DC2E8" stroke-width="6.5" opacity="0.9" d="M -140 110 Q -105 86 -70 110 T 0 110 T 70 110 T 140 110 T 210 110 T 280 110 T 350 110 T 420 110" />
          <path class="wave-yellow" stroke="#FFC814" stroke-width="6.5" opacity="0.9" d="M -140 118 Q -105 94 -70 118 T 0 118 T 70 118 T 140 118 T 210 118 T 280 118 T 350 118 T 420 118" />
        </g>
        <circle class="sonar-ring" cx="140" cy="110" r="57" fill="none" stroke="#F8245B" stroke-width="3" />
        <g fill="none" stroke-linecap="round">
          <circle class="orbit-cw" cx="140" cy="110" r="65" pathLength="100" stroke="#FFC814" stroke-width="5.5" stroke-dasharray="32 18" />
          <circle class="orbit-ccw" cx="140" cy="110" r="74" pathLength="100" stroke="#1DC2E8" stroke-width="5" stroke-dasharray="24 26" />
        </g>
        <g>
          <g transform="translate(54, 48)"><path class="sparkle s1" fill="#FFC814" d="M 0 -7 Q 1 -1 7 0 Q 1 1 0 7 Q -1 1 -7 0 Q -1 -1 0 -7 Z" /></g>
          <g transform="translate(226, 56)"><path class="sparkle s2" fill="#1DC2E8" d="M 0 -6 Q 1 -1 6 0 Q 1 1 0 6 Q -1 1 -6 0 Q -1 -1 0 -6 Z" /></g>
          <g transform="translate(220, 168)"><path class="sparkle s3" fill="#FFFFFF" d="M 0 -5.5 Q 1 -1 5.5 0 Q 1 1 0 5.5 Q -1 1 -5.5 0 Q -1 -1 0 -5.5 Z" /></g>
          <g transform="translate(58, 166)"><path class="sparkle s4" fill="#F8245B" d="M 0 -6 Q 1 -1 6 0 Q 1 1 0 6 Q -1 1 -6 0 Q -1 -1 0 -6 Z" /></g>
        </g>
        <g>
          <circle cx="140" cy="110" r="55" fill="#FFFFFF" stroke="#201547" stroke-width="5.5" />
          <g class="vinyl-grooves" fill="none" stroke="#201547" stroke-width="1.6" stroke-linecap="round">
            <path d="M 106 110 A 34 34 0 0 1 140 76" />
            <path d="M 101 110 A 39 39 0 0 1 140 71" />
            <path d="M 96 110 A 44 44 0 0 1 140 66" />
            <path d="M 174 110 A 34 34 0 0 1 140 144" />
            <path d="M 179 110 A 39 39 0 0 1 140 149" />
            <path d="M 184 110 A 44 44 0 0 1 140 154" />
          </g>
        </g>
        <g>
          <circle cx="140" cy="110" r="25" fill="#FFFFFF" stroke="#201547" stroke-width="5" />
          <g class="q-mark">
            <path d="M 132.5 102.5 C 132.5 96.5 147.5 96.5 147.5 103.5 C 147.5 108 140 109 140 114.5" fill="none" stroke="#201547" stroke-width="5.5" stroke-linecap="round" />
            <circle class="q-dot" cx="140" cy="123" r="3.4" fill="#F8245B" />
          </g>
        </g>
      </svg>
    `;

    const isAudioPausedNow = Boolean(
      currentState && currentState.audio &&
      (currentState.audio.status === "PAUSED" || currentState.audio.status === "FINISHED" || currentState.audio.status === "ERROR")
    );

    const addInteractiveSlot = (slotIdx) => {
      if (!canPlace) return;

      // In Battle Mode after locking in, show the face-down locked card right inside the chosen slot!
      if (lockedBattleSlot !== null && slotIdx === lockedBattleSlot) {
        const lockedCard = document.createElement("div");
        lockedCard.className = "battle-locked-card playing-card card-back-face mystery-card draggable-card" + (isAudioPausedNow ? " is-paused" : "");
        lockedCard.dataset.slotIndex = String(slotIdx);
        lockedCard.setAttribute("role", "button");
        lockedCard.setAttribute("tabindex", "0");
        lockedCard.setAttribute("aria-label", `Eingeloggte verdeckte Karte bei ${describeSlot(cards, slotIdx)} – zum Verschieben ziehen`);
        lockedCard.innerHTML = `
          <div class="card-back-inner battle-locked-inner mystery-card-inner">
            <div class="battle-locked-time-pill">${svgIcon("icon-lock", 13)}<span>${escapeHtml(formatSecondsDe(lockedBattleElapsedMs))}</span></div>
            ${renderMysteryCardSvg("lock", isAudioPausedNow)}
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
      btn.className = "slot-btn" + (isEdge ? " slot-edge" : "") + (isSelected ? " selected" : "");
      btn.setAttribute("aria-label", describeSlot(cards, slotIdx));
      btn.innerHTML = `
        <div class="slot-inner">
          <span class="slot-hint-icon">↓</span>
          <span class="slot-caption">${escapeHtml(describeSlot(cards, slotIdx))}</span>
        </div>
      `;
      btn.onclick = () => {
        selectedSlot = slotIdx;
        // Toggle class in-place so neighboring cards slide smoothly apart on tap too!
        container.querySelectorAll(".slot-btn").forEach((s) => {
          s.classList.toggle("selected", Number(s.dataset.slotIndex) === slotIdx);
        });
        $("confirmBar").classList.remove("hidden");
        $("confirmSlotLabel").textContent = describeSlot(cards, slotIdx);
        const isBattleNow = currentState && currentState.gameMode === "BATTLE";
        const isReposition = isBattleNow && currentState.battle && currentState.battle.mySubmitted;
        $("btnLockPlacement").textContent = isBattleNow
          ? (isReposition ? "Hierhin verschieben (Zeit neu)" : "Hier einloggen")
          : "Karte hier umdrehen";
        sendSlotPreviewIfClassic(slotIdx);
      };
      container.appendChild(btn);
    };

    const addSpectatorSlot = (slotIdx) => {
      if (!liveSpectatorMode) return;
      const slot = document.createElement("div");
      slot.className = "spec-slot";
      slot.dataset.slotIndex = String(slotIdx);
      slot.setAttribute("aria-hidden", "true");
      slot.innerHTML = `
        <div class="spec-mini-card playing-card card-back-face mystery-card${isAudioPausedNow ? " is-paused" : ""}">
          <div class="card-back-inner mystery-card-inner">
            ${renderMysteryCardSvg(`spec-${slotIdx}`, isAudioPausedNow)}
            <div class="card-back-caption mystery-card-caption spec-mini-label">${escapeHtml(activePlayerName || "Spieler")} hält hier</div>
          </div>
        </div>
      `;
      container.appendChild(slot);
    };

    addInteractiveSlot(0);
    addSpectatorSlot(0);

    cards.forEach((card, idx) => {
      const el = document.createElement("article");
      el.className = "era-card" + (card.id === lastWonSongId ? " newly-won" : "");
      el.style.background = `linear-gradient(155deg, ${card.eraHex}, ${shadeHex(card.eraHex, -22)})`;
      el.innerHTML = `
        <div class="era-card-top">
          <span class="era-pill">${escapeHtml(card.eraLabel)}</span>
          <span class="era-pill">#${idx + 1}</span>
        </div>
        <div class="era-card-year">${card.year}</div>
        <div class="era-card-info">
          <div class="era-card-title">${escapeHtml(card.title)}</div>
          <div class="era-card-artist">${escapeHtml(card.artist)}</div>
        </div>
      `;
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

  function clearRevealAnimTimers() {
    revealAnimTimers.forEach((id) => clearTimeout(id));
    revealAnimTimers = [];
  }

  function scheduleRevealAnim(fn, delayMs) {
    const id = setTimeout(fn, delayMs);
    revealAnimTimers.push(id);
    return id;
  }

  function spawnSuccessSparkles() {
    const fx = $("cardFxLayer");
    if (!fx) return;
    fx.innerHTML = "";

    const glyphs = ["✦", "★", "✧", "★", "✦"];
    const palette = ["#FFC814", "#1DC2E8", "#10B981", "#FFFFFF", "#F8245B", "#6E1B8E"];

    // 16 bursting sparkles & stars radiating from the card
    for (let i = 0; i < 16; i++) {
      const angle = (Math.PI * 2 * i) / 16 + (Math.random() * 0.28 - 0.14);
      const dist = 82 + Math.random() * 54;
      const tx = Math.round(Math.cos(angle) * dist);
      const ty = Math.round(Math.sin(angle) * dist);
      const rot = Math.round(Math.random() * 260 - 130);

      const sp = document.createElement("span");
      sp.className = "fx-sparkle";
      sp.textContent = glyphs[i % glyphs.length];
      sp.style.setProperty("--tx", `${tx}px`);
      sp.style.setProperty("--ty", `${ty}px`);
      sp.style.setProperty("--rot", `${rot}deg`);
      sp.style.setProperty("--sz", `${14 + Math.round(Math.random() * 11)}px`);
      sp.style.setProperty("--col", palette[i % palette.length]);
      sp.style.setProperty("--delay", `${(Math.random() * 0.18).toFixed(2)}s`);
      sp.style.setProperty("--dur", `${(0.95 + Math.random() * 0.45).toFixed(2)}s`);
      fx.appendChild(sp);
    }

    // 6 persistent twinkling stars hovering around the won card
    const twinkleSpots = [
      { x: "8%", y: "14%", sz: 18, d: 0.0, col: "#FDE047" },
      { x: "90%", y: "12%", sz: 15, d: 0.45, col: "#34D399" },
      { x: "4%", y: "74%", sz: 14, d: 0.9, col: "#FFFFFF" },
      { x: "94%", y: "66%", sz: 19, d: 0.25, col: "#FBBF24" },
      { x: "52%", y: "3%", sz: 16, d: 0.7, col: "#FDE047" },
      { x: "48%", y: "95%", sz: 14, d: 1.15, col: "#34D399" }
    ];
    twinkleSpots.forEach((spot) => {
      const st = document.createElement("span");
      st.className = "fx-twinkle";
      st.textContent = "✦";
      st.style.setProperty("--x", spot.x);
      st.style.setProperty("--y", spot.y);
      st.style.setProperty("--sz", `${spot.sz}px`);
      st.style.setProperty("--col", spot.col);
      st.style.setProperty("--delay", `${spot.d}s`);
      fx.appendChild(st);
    });
  }

  function triggerCardShatter(rev) {
    const flipScene = $("flipCardScene");
    const shatterBox = $("shatterContainer");
    const ghostCard = $("discardedGhostCard");
    const fx = $("cardFxLayer");
    if (!flipScene || !shatterBox || !ghostCard) return;

    const bg = `linear-gradient(150deg, ${rev.song.eraHex}, ${shadeHex(rev.song.eraHex, -24)})`;
    const innerMarkup = `
      <div class="era-front-top">
        <span class="era-pill">${escapeHtml(rev.song.eraLabel)}</span>
        <span class="era-pill era-pill-icon">${svgIcon("icon-cross", 11)}</span>
      </div>
      <div class="reveal-year">${rev.song.year}</div>
      <div class="era-front-bottom">
        <div class="reveal-song-title">${escapeHtml(rev.song.title)}</div>
        <div class="reveal-song-artist">${escapeHtml(rev.song.artist)}</div>
      </div>
    `;

    shatterBox.innerHTML = `
      <div class="shatter-half shatter-half-top" style="background:${bg}">${innerMarkup}</div>
      <div class="shatter-half shatter-half-bottom" style="background:${bg}">${innerMarkup}</div>
    `;

    // Hide intact card, animate two jagged halves splitting & falling away
    flipScene.classList.add("hidden");
    shatterBox.classList.remove("hidden");
    const stampEl = $("cardOutcomeStamp");
    if (stampEl) stampEl.classList.add("hidden");

    // Burst small cardboard fragments from the fracture line
    if (fx) {
      fx.innerHTML = "";
      for (let i = 0; i < 12; i++) {
        const angle = (Math.PI * 2 * i) / 12 + (Math.random() * 0.4 - 0.2);
        const dist = 54 + Math.random() * 58;
        const tx = Math.round(Math.cos(angle) * dist);
        const ty = Math.round(Math.sin(angle) * dist + 28);
        const shard = document.createElement("span");
        shard.className = "fx-shard";
        shard.style.setProperty("--tx", `${tx}px`);
        shard.style.setProperty("--ty", `${ty}px`);
        shard.style.setProperty("--rot", `${Math.round(Math.random() * 420 - 210)}deg`);
        shard.style.setProperty("--w", `${8 + Math.round(Math.random() * 8)}px`);
        shard.style.setProperty("--h", `${8 + Math.round(Math.random() * 8)}px`);
        shard.style.setProperty("--col", i % 3 === 0 ? "#FFF0F4" : rev.song.eraHex);
        shard.style.setProperty("--delay", `${(Math.random() * 0.08).toFixed(2)}s`);
        fx.appendChild(shard);
      }
    }

    // Reveal the clean discarded slot placeholder underneath as pieces fall away
    scheduleRevealAnim(() => {
      ghostCard.classList.remove("hidden");
    }, 320);

    scheduleRevealAnim(() => {
      shatterBox.classList.add("hidden");
      shatterBox.innerHTML = "";
    }, 1050);
  }

  function triggerRevealFlipAnimation(song, isCorrect, isTimedOut, revSig, markWonForMe) {
    const flipScene = $("flipCardScene");
    const flipInner = $("flipCardInner");
    const frontFace = $("revealEraCard");
    const stamp = $("cardOutcomeStamp");
    const shatterBox = $("shatterContainer");
    const ghostCard = $("discardedGhostCard");
    const fx = $("cardFxLayer");

    if (revSig === lastRevealSignature) return;
    lastRevealSignature = revSig;
    clearRevealAnimTimers();
    startRevealGuardTimer();

    if (markWonForMe) {
      lastWonSongId = isCorrect ? song.id : "";
    }

    // Reset card stage cleanly before flip
    flipScene.classList.remove("hidden");
    shatterBox.classList.add("hidden");
    shatterBox.innerHTML = "";
    ghostCard.classList.add("hidden");
    fx.innerHTML = "";
    stamp.classList.add("hidden");
    stamp.className = "card-outcome-stamp hidden";
    frontFace.classList.remove("card-state-ok", "card-state-fail", "card-state-cracked");
    flipInner.classList.remove("flipped", "pop-success", "shake-fail");
    void flipInner.offsetWidth;

    // Step 1: Flip face-down card to reveal Era Front (Year, Title, Artist)
    scheduleRevealAnim(() => {
      flipInner.classList.add("flipped");
    }, 130);

    // Step 2: Play outcome animation directly ON the card
    scheduleRevealAnim(() => {
      if (isCorrect) {
        frontFace.classList.add("card-state-ok");
        flipInner.classList.add("pop-success");
        stamp.innerHTML = `${svgIcon("icon-check", 13)}<span>RICHTIG!</span>`;
        stamp.className = "card-outcome-stamp ok";
        spawnSuccessSparkles();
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
    const locked = performance.now() < revealUnlockAtMs;
    nextBtn.disabled = locked;
    nextBtn.classList.toggle("is-guard-locked", locked);
  }

  function startRevealGuardTimer() {
    clearRevealGuardTimer();
    revealUnlockAtMs = performance.now() + REVEAL_DISMISS_GUARD_MS;
    updateRevealNextButtonGuard();
    revealGuardTimer = setTimeout(() => {
      revealGuardTimer = null;
      revealUnlockAtMs = 0;
      updateRevealNextButtonGuard();
    }, REVEAL_DISMISS_GUARD_MS + 20);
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
        banner.className = "next-up-status";
        banner.innerHTML = `${svgIcon("icon-battle", 16)}<span>Nächste Runde: Alle gleichzeitig (Battle)</span>`;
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

  function renderRevealOverlay(state, me) {
    const overlay = $("revealOverlay");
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
      if (myCorrect) {
        badge.className = "reveal-badge ok";
        badge.innerHTML = myOutcome && myOutcome.bonusPointsEarned > 0
          ? `<span>RICHTIG! +${myOutcome.bonusPointsEarned}</span>${svgIcon("icon-star", 13)}<span>SPEED-BONUS</span>`
          : "RICHTIG EINGEREIHT!";
        $("revealStatusTitle").textContent = "Du behältst die Karte!";
      } else if (myTimedOut) {
        badge.className = "reveal-badge fail";
        badge.textContent = "ZEIT ABGELAUFEN!";
        $("revealStatusTitle").textContent = "Nicht rechtzeitig eingeloggt";
      } else {
        badge.className = "reveal-badge fail";
        badge.textContent = "KNAPP DANEBEN!";
        $("revealStatusTitle").textContent = "Karte leider verfehlt";
      }

      const frontFace = $("revealEraCard");
      frontFace.style.background = `linear-gradient(150deg, ${song.eraHex}, ${shadeHex(song.eraHex, -24)})`;
      $("revealEraTag").textContent = song.eraLabel;
      $("revealCornerIcon").innerHTML = svgIcon(myCorrect ? "icon-check" : "icon-cross", 11);
      $("revealYear").textContent = String(song.year);
      $("revealTitle").textContent = song.title;
      $("revealArtist").textContent = song.artist;
      const summaryTextEl = $("revealSongSummaryText");
      if (summaryTextEl) {
        summaryTextEl.textContent = `${song.title} — ${song.artist} (${song.year})`;
      }

      $("discardedYear").textContent = String(song.year);
      $("discardedTitle").textContent = song.title;
      $("discardedArtist").textContent = song.artist;

      triggerRevealFlipAnimation(song, myCorrect, myTimedOut, `BATTLE_${state.roundNumber}_${song.id}`, true);

      $("classicBonusBox").classList.add("hidden");
      $("battleOutcomesBox").classList.remove("hidden");
      $("battleCorrectSummary").textContent = `${correctCount}/${outcomes.length} richtig`;

      const listEl = $("battleOutcomesList");
      listEl.innerHTML = "";
      outcomes.forEach((o) => {
        const row = document.createElement("div");
        row.className = "battle-outcome-row " + (o.correctPlacement ? "ok" : "fail") + (o.playerId === me.id ? " is-me" : "");
        const bonusHtml = o.bonusPointsEarned > 0
          ? `<span class="battle-speed-pill">+${o.bonusPointsEarned} ${svgIcon("icon-star", 12)}</span>`
          : "";
        row.innerHTML = `
          <div class="battle-outcome-left">
            <span class="battle-outcome-mark">${svgIcon(o.correctPlacement ? "icon-check" : "icon-cross", 13)}</span>
            <span class="battle-outcome-name">${escapeHtml(o.playerName)}${o.playerId === me.id ? " (Du)" : ""}</span>
          </div>
          <div class="battle-outcome-right">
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

    overlay.classList.remove("hidden");
    $("classicBonusBox").classList.remove("hidden");
    $("battleOutcomesBox").classList.add("hidden");

    const badge = $("revealResultBadge");
    if (rev.correctPlacement) {
      badge.className = "reveal-badge ok";
      badge.textContent = "RICHTIG EINGEREIHT!";
      $("revealStatusTitle").textContent = `${rev.playerName} behält die Karte!`;
    } else if (rev.timedOut) {
      badge.className = "reveal-badge fail";
      badge.textContent = "ZEIT ABGELAUFEN!";
      $("revealStatusTitle").textContent = `${rev.playerName} hat nicht rechtzeitig gelegt`;
    } else {
      badge.className = "reveal-badge fail";
      badge.textContent = "KNAPP DANEBEN!";
      $("revealStatusTitle").textContent = `${rev.playerName} legt die Karte wieder ab`;
    }

    const frontFace = $("revealEraCard");
    frontFace.style.background = `linear-gradient(150deg, ${rev.song.eraHex}, ${shadeHex(rev.song.eraHex, -24)})`;

    $("revealEraTag").textContent = rev.song.eraLabel;
    $("revealCornerIcon").innerHTML = svgIcon(rev.correctPlacement ? "icon-check" : "icon-cross", 11);
    $("revealYear").textContent = String(rev.song.year);
    $("revealTitle").textContent = rev.song.title;
    $("revealArtist").textContent = rev.song.artist;
    const summaryTextEl = $("revealSongSummaryText");
    if (summaryTextEl) {
      summaryTextEl.textContent = `${rev.song.title} — ${rev.song.artist} (${rev.song.year})`;
    }

    $("discardedYear").textContent = String(rev.song.year);
    $("discardedTitle").textContent = rev.song.title;
    $("discardedArtist").textContent = rev.song.artist;

    triggerRevealFlipAnimation(
      rev.song,
      !!rev.correctPlacement,
      !!rev.timedOut,
      `CLASSIC_${rev.song.id}_${rev.playerId}`,
      rev.playerId === me.id
    );

    const canControl = !!state.settings.allowActivePlayerBonusCheck && me.id === rev.playerId;

    const btnTitle = $("btnBonusTitle");
    const btnArtist = $("btnBonusArtist");
    const inputTitle = $("chkBonusTitleInput");
    const inputArtist = $("chkBonusArtistInput");
    if (btnTitle) {
      btnTitle.classList.toggle("active", !!rev.titleBonusAwarded);
      btnTitle.classList.toggle("is-disabled", !canControl);
    }
    if (btnArtist) {
      btnArtist.classList.toggle("active", !!rev.artistBonusAwarded);
      btnArtist.classList.toggle("is-disabled", !canControl);
    }
    if (inputTitle) {
      inputTitle.checked = !!rev.titleBonusAwarded;
      inputTitle.disabled = !canControl;
    }
    if (inputArtist) {
      inputArtist.checked = !!rev.artistBonusAwarded;
      inputArtist.disabled = !canControl;
    }

    $("revealBonusTotal").textContent = `+${rev.bonusPointsEarned} Punkte`;
    $("perfectComboNote").classList.toggle("hidden", !(rev.titleBonusAwarded && rev.artistBonusAwarded));
    $("bonusHintText").textContent = canControl
      ? "Bestätige hier, ob du Titel und/oder Interpret richtig genannt hast:"
      : `Host oder ${rev.playerName} bestätigt die Extrapunkte…`;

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
      const el = document.createElement("article");
      el.className = "era-card" + (card.missed ? " missed-card" : "");
      if (!card.missed) {
        el.style.background = `linear-gradient(155deg, ${card.eraHex}, ${shadeHex(card.eraHex, -22)})`;
      }
      const statusBadge = card.missed
        ? `<span class="era-pill missed-pill">${svgIcon("icon-cross", 10)} Verfehlt</span>`
        : `<span class="era-pill">${svgIcon("icon-check", 10)} #${idx + 1}</span>`;
      el.innerHTML = `
        <div class="era-card-top">
          <span class="era-pill">${escapeHtml(card.eraLabel)}</span>
          ${statusBadge}
        </div>
        <div class="era-card-year">${card.year}</div>
        <div class="era-card-info">
          <div class="era-card-title">${escapeHtml(card.title)}</div>
          <div class="era-card-artist">${escapeHtml(card.artist)}</div>
        </div>
      `;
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
          <div class="leader-bonus">${svgIcon("icon-star", 13)}<span>${p.bonusPoints} Extra</span></div>
        </div>
      `;
      targetEl.appendChild(row);
    });
  }

  function animationLoop() {
    // 1. Butter-smooth GPU-composited Countdown Timeline Bar (only ticks once host audio is playing!)
    if (timerRunning && currentState && currentState.phase === "TURN_ACTIVE" && currentState.timer && currentState.timer.enabled) {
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
          timerFillEl.classList.remove("waiting", "warn");
          timerFillEl.classList.toggle("danger", isDanger);
        }
        if (timerSecEl) {
          timerSecEl.classList.remove("waiting", "warn");
          timerSecEl.classList.toggle("danger", isDanger);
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
    if (selectedSlot === null) return;
    try {
      await apiPost("/api/place", { playerId, slotIndex: selectedSlot });
      hasPlacedFirstCardInSession = true;
      selectedSlot = null;
    } catch (err) {
      showToast(err.message);
    }
  };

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
