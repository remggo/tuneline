/**
 * TuneLine WebRTC Multiplayer Layer (Star Topology).
 * - Local Host Mode (Android App & `node scripts/host-local.mjs`):
 *   Uses native browser RTCPeerConnection + RTCDataChannel with the built-in local
 *   HTTP signaling relay (`/__tuneline_signal`) — 0ms cloud dependency, instant room creation!
 * - Public Static Mode (GitHub Pages):
 *   Uses bundled PeerJS (`./static/peerjs.min.js`) over `0.peerjs.com` with fast retry & live progress.
 * - Host also gets a zero-latency Local Loopback Transport so the Host plays directly in the 1:1 Player UI.
 */
(function (root) {
  "use strict";

  const ROOM_PREFIX = "tuneline-room-";
  const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Excludes 0/O/1/I/L
  const PEERJS_URLS = [
    "./static/peerjs.min.js",
    "https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js",
    "https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js"
  ];
  const PUBLIC_ICE_CONFIG = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun.cloudflare.com:3478" }
    ]
  };
  // Trickle ICE: LAN host candidates connect immediately (~5ms) even offline,
  // while STUN runs in parallel as a non-blocking fallback if a router blocks mDNS.
  const LAN_ICE_CONFIG = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" }
    ]
  };

  let peerJsLoadPromise = null;

  function loadPeerJs() {
    if (typeof root.Peer === "function") return Promise.resolve(root.Peer);
    if (peerJsLoadPromise) return peerJsLoadPromise;

    peerJsLoadPromise = new Promise((resolve, reject) => {
      let idx = 0;
      const tryNext = () => {
        if (idx >= PEERJS_URLS.length) {
          peerJsLoadPromise = null;
          reject(new Error("WebRTC-Bibliothek (PeerJS) konnte nicht geladen werden. Bitte Internetverbindung prüfen."));
          return;
        }
        const script = document.createElement("script");
        script.src = PEERJS_URLS[idx++];
        script.async = true;
        let done = false;
        const timer = setTimeout(() => {
          if (done) return;
          done = true;
          script.remove();
          tryNext();
        }, 5000);
        script.onload = () => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          if (typeof root.Peer === "function") resolve(root.Peer);
          else {
            script.remove();
            tryNext();
          }
        };
        script.onerror = () => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          script.remove();
          tryNext();
        };
        document.head.appendChild(script);
      };
      tryNext();
    });
    return peerJsLoadPromise;
  }

  function generateRoomCode(length = 6) {
    let out = "";
    for (let i = 0; i < length; i++) {
      out += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
    }
    return out;
  }

  function normalizeRoomCode(raw) {
    return String(raw || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 12);
  }

  const activeSignalControllers = new Set();

  function abortAllActiveSignaling() {
    for (const ctrl of Array.from(activeSignalControllers)) {
      try { ctrl.abort(); } catch (_) {}
      activeSignalControllers.delete(ctrl);
    }
  }

  function hasNativeSignalingBridge() {
    const h = root.TuneLineHost;
    return !!(
      h &&
      typeof h.createLocalRoom === "function" &&
      typeof h.closeLocalRoom === "function" &&
      typeof h.sendLocalSignal === "function" &&
      typeof h.pollLocalSignals === "function"
    );
  }

  async function signalFetch(url, options = {}, timeoutMs = 4500) {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    if (ctrl) activeSignalControllers.add(ctrl);
    let timer = null;
    let settled = false;

    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        if (ctrl) {
          try { ctrl.abort(); } catch (_) {}
        }
        const err = new Error("Lokaler Signaling-Server antwortet nicht (Zeitüberschreitung).");
        err.name = "TimeoutError";
        reject(err);
      }, timeoutMs);
    });

    const workPromise = (async () => {
      const res = await fetch(
        url,
        Object.assign({ cache: "no-store" }, options, ctrl ? { signal: ctrl.signal } : {})
      );
      let data = null;
      try { data = await res.json(); } catch (_) {}
      settled = true;
      return { ok: res.ok, status: res.status, data };
    })();

    try {
      return await Promise.race([workPromise, timeoutPromise]);
    } finally {
      settled = true;
      if (timer) clearTimeout(timer);
      if (ctrl) activeSignalControllers.delete(ctrl);
    }
  }

  async function localSignalCreate(code) {
    if (hasNativeSignalingBridge()) {
      try {
        const created = String(root.TuneLineHost.createLocalRoom(code) || "").trim();
        if (created) return { ok: true, status: 200, data: { ok: true, room: created } };
      } catch (_) {}
    }
    return signalFetch(
      `./__tuneline_signal?action=create&room=${encodeURIComponent(code)}`,
      { method: "POST" },
      4000
    );
  }

  function localSignalClose(code) {
    if (!code) return;
    if (hasNativeSignalingBridge()) {
      try {
        root.TuneLineHost.closeLocalRoom(code);
        return;
      } catch (_) {}
    }
    signalFetch(
      `./__tuneline_signal?action=close&room=${encodeURIComponent(code)}`,
      { method: "POST" },
      2000
    ).catch(() => {});
  }

  async function localSignalSend(code, toPeer, msgObj) {
    const raw = JSON.stringify(msgObj);
    if (hasNativeSignalingBridge()) {
      try {
        const ok = !!root.TuneLineHost.sendLocalSignal(code, toPeer, raw);
        return { ok, status: ok ? 200 : 404, data: { ok } };
      } catch (_) {}
    }
    return signalFetch(
      `./__tuneline_signal?action=send&room=${encodeURIComponent(code)}&to=${encodeURIComponent(toPeer)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: raw
      },
      4000
    );
  }

  async function localSignalPoll(code, peer) {
    if (hasNativeSignalingBridge()) {
      try {
        const raw = String(root.TuneLineHost.pollLocalSignals(code, peer) || "");
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && parsed.notFound) {
          return { ok: false, status: 404, data: parsed };
        }
        return { ok: !!(parsed && parsed.ok), status: 200, data: parsed };
      } catch (_) {}
    }
    return signalFetch(
      `./__tuneline_signal?action=poll&room=${encodeURIComponent(code)}&peer=${encodeURIComponent(peer)}`,
      { method: "GET" },
      4000
    );
  }

  function randomClientId() {
    return "p_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  class WebRtcHostServer {
    constructor(gameEngine, audioController, callbacks = {}) {
      this.gameEngine = gameEngine;
      this.audioController = audioController;
      this.useLocalSignaling = !!callbacks.useLocalSignaling;
      this.connectionMode = callbacks.connectionMode === "direct" ? "direct" : "webrtc";
      this.onRoomReady = callbacks.onRoomReady || (() => {});
      this.onStatusChange = callbacks.onStatusChange || (() => {});
      this.onProgress = callbacks.onProgress || (() => {});
      this.onError = callbacks.onError || (() => {});

      this.peer = null;
      this.roomCode = null;
      this.clients = new Map(); // peerId -> { conn, pc?, playerId }
      this.localPeers = new Map(); // clientId -> { pc, pendingIce, remoteReady }
      this.localPollTimer = null;
      this.peerReconnectTimer = null;
      this.peerReconnectAttempt = 0;
      this.peerReconnectBaseMs = callbacks.peerReconnectBaseMs || 1500;
      this.localSubscribers = new Set(); // { getPlayerId, onState, onStatus }
      this.localNotifyQueued = false;
      this.destroyed = false;

      this.boundVisibility = () => {
        if (typeof document !== "undefined" && document.visibilityState === "visible") {
          this._recoverHostSignalingIfNeeded();
        }
      };
      this.boundOnline = () => {
        this._recoverHostSignalingIfNeeded();
      };
      if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
        document.addEventListener("visibilitychange", this.boundVisibility);
      }
      if (typeof root !== "undefined" && typeof root.addEventListener === "function") {
        root.addEventListener("online", this.boundOnline);
      }
    }

    async start(preferredRoomCode = null) {
      this._teardownTransportOnly();
      this.destroyed = false;
      this.onStatusChange({ status: "connecting", connectedPeers: 0, roomCode: null });

      if (this.useLocalSignaling) {
        return this._startLocalSignaling(preferredRoomCode);
      }
      return this._startPeerJsSignaling(preferredRoomCode);
    }

    async _startLocalSignaling(preferredRoomCode) {
      const code = normalizeRoomCode(preferredRoomCode) || generateRoomCode(6);
      this.onProgress(
        this.connectionMode === "direct"
          ? "Starte direkten WLAN-IP-Raum…"
          : "Starte lokalen WebRTC-Raum…"
      );

      const res = await localSignalCreate(code);
      if (this.destroyed) return null;
      if (!res.ok || !res.data || !res.data.ok) {
        const err = new Error(
          this.connectionMode === "direct"
            ? "Lokaler IP-Server antwortet nicht."
            : "Lokaler WebRTC-Signaling-Server antwortet nicht."
        );
        this.onStatusChange({ status: "error", connectedPeers: 0, roomCode: null });
        this.onError(err);
        throw err;
      }

      this.roomCode = code;
      this._scheduleLocalPoll(40);
      this.onStatusChange({ status: "online", connectedPeers: 0, roomCode: code });
      this.onRoomReady(code);
      return code;
    }

    _scheduleLocalPoll(delayMs = null) {
      if (this.destroyed || !this.roomCode) return;
      const effectiveDelay = delayMs != null
        ? delayMs
        : (hasNativeSignalingBridge() || this.connectionMode === "direct" ? 180 : 320);
      if (this.localPollTimer) clearTimeout(this.localPollTimer);
      this.localPollTimer = setTimeout(async () => {
        this.localPollTimer = null;
        if (this.destroyed || !this.roomCode) return;
        try {
          const res = await localSignalPoll(this.roomCode, "host");
          if (this.destroyed) return;
          if (res.ok && res.data && Array.isArray(res.data.messages)) {
            for (const msg of res.data.messages) {
              await this._handleLocalSignalMessage(msg);
            }
          }
        } catch (_) {
          // Ignore transient poll hiccup and retry on next cycle
        }
        if (!this.destroyed && this.roomCode) {
          this._scheduleLocalPoll();
        }
      }, effectiveDelay);
    }

    async _handleLocalSignalMessage(msg) {
      if (!msg || typeof msg !== "object" || !msg.from) return;
      const clientId = String(msg.from);

      if (msg.type === "offer" && msg.sdp) {
        // Tear down any previous connection attempt from this clientId
        const prev = this.localPeers.get(clientId);
        if (prev && prev.pc) {
          try { prev.pc.close(); } catch (_) {}
        }

        const RTC = root.RTCPeerConnection || root.webkitRTCPeerConnection;
        if (!RTC) return;
        const pc = new RTC(LAN_ICE_CONFIG);
        const peerRec = { pc, pendingIce: [], remoteReady: false };
        this.localPeers.set(clientId, peerRec);

        pc.onicecandidate = (ev) => {
          if (this.destroyed || !this.roomCode || !ev.candidate) return;
          localSignalSend(this.roomCode, clientId, { from: "host", type: "ice", candidate: ev.candidate }).catch(() => {});
        };

        pc.ondatachannel = (ev) => {
          const dc = ev.channel;
          if (!dc) return;
          this._attachNativeDataChannel(clientId, pc, dc);
        };

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === "failed" || pc.connectionState === "closed") {
            const existing = this.clients.get(clientId);
            if (existing && existing.pc === pc && existing.onClose) {
              existing.onClose();
            }
          }
        };

        try {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          peerRec.remoteReady = true;
          while (peerRec.pendingIce.length > 0) {
            const cand = peerRec.pendingIce.shift();
            try { await pc.addIceCandidate(new RTCIceCandidate(cand)); } catch (_) {}
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await localSignalSend(this.roomCode, clientId, { from: "host", type: "answer", sdp: pc.localDescription });
        } catch (_) {
          try { pc.close(); } catch (__) {}
          this.localPeers.delete(clientId);
        }
        return;
      }

      if (msg.type === "relay" && msg.payload) {
        const entry = this._ensureLocalRelayEntry(clientId);
        this._handleClientMessage(entry, msg.payload);
        return;
      }

      if (msg.type === "relay-bye") {
        const existing = this.clients.get(clientId);
        if (existing && existing.isRelay) {
          this._removeClientEntry(clientId, existing);
        }
        return;
      }

      if (msg.type === "ice" && msg.candidate) {
        const peerRec = this.localPeers.get(clientId);
        if (!peerRec) return;
        if (!peerRec.remoteReady) {
          peerRec.pendingIce.push(msg.candidate);
        } else {
          try { await peerRec.pc.addIceCandidate(new RTCIceCandidate(msg.candidate)); } catch (_) {}
        }
      }
    }

    _ensureLocalRelayEntry(clientId) {
      const existing = this.clients.get(clientId);
      if (existing && existing.isRelay) return existing;
      if (existing && existing.conn) {
        try { existing.conn.close(); } catch (_) {}
      }
      const self = this;
      let active = true;
      const connAdapter = {
        peer: clientId,
        get open() { return active && !self.destroyed && !!self.roomCode; },
        send(obj) {
          if (!active || self.destroyed || !self.roomCode) return;
          localSignalSend(self.roomCode, clientId, { from: "host", type: "relay", payload: obj }).catch(() => {});
        },
        close() {
          active = false;
        }
      };
      const entry = { conn: connAdapter, isRelay: true, playerId: null };
      this.clients.set(clientId, entry);
      this._emitPeersCount();
      return entry;
    }

    _attachNativeDataChannel(clientId, pc, dc) {
      let closedOnce = false;
      const connAdapter = {
        peer: clientId,
        get open() { return dc.readyState === "open"; },
        send(obj) {
          if (dc.readyState === "open") {
            dc.send(JSON.stringify(obj));
          }
        },
        close() {
          try { dc.close(); } catch (_) {}
          try { pc.close(); } catch (_) {}
        }
      };

      const entry = { conn: connAdapter, pc, playerId: null, onClose: null };
      this.clients.set(clientId, entry);

      const handleOpen = () => {
        this._emitPeersCount();
        this._sendStateToEntry(entry);
      };

      const handleClose = () => {
        if (closedOnce) return;
        closedOnce = true;
        this._removeClientEntry(clientId, entry);
        this.localPeers.delete(clientId);
        try { pc.close(); } catch (_) {}
      };
      entry.onClose = handleClose;

      dc.onopen = handleOpen;
      dc.onmessage = (ev) => {
        try {
          const msg = typeof ev.data === "string" ? JSON.parse(ev.data) : null;
          this._handleClientMessage(entry, msg);
        } catch (_) {}
      };
      dc.onclose = handleClose;
      dc.onerror = handleClose;

      if (dc.readyState === "open") {
        handleOpen();
      }
    }

    async _startPeerJsSignaling(preferredRoomCode) {
      this.onProgress("Lade WebRTC-Modul…");
      const PeerCtor = await loadPeerJs();
      if (this.destroyed) return null;

      const maxAttempts = 2;
      let attempts = 0;
      const attemptOpen = (code) => new Promise((resolve, reject) => {
        const peerId = ROOM_PREFIX + code;
        let peer;
        try {
          peer = new PeerCtor(peerId, {
            host: "0.peerjs.com",
            port: 443,
            path: "/",
            secure: true,
            config: PUBLIC_ICE_CONFIG,
            debug: 0
          });
        } catch (err) {
          reject(err);
          return;
        }
        let settled = false;

        const failAttempt = (err) => {
          if (settled) return;
          settled = true;
          clearTimeout(openTimer);
          try { peer.destroy(); } catch (_) {}
          reject(err);
        };

        const openTimer = setTimeout(() => {
          const timeoutErr = new Error("WebRTC-Signaling-Server antwortet nicht (Zeitüberschreitung).");
          timeoutErr.type = "timeout";
          failAttempt(timeoutErr);
        }, 5500);

        peer.on("open", () => {
          if (settled) return;
          settled = true;
          clearTimeout(openTimer);
          resolve({ peer, code });
        });

        peer.on("error", (err) => {
          if (!settled) {
            failAttempt(err);
          } else if (err && err.type === "disconnected") {
            try { peer.reconnect(); } catch (_) {}
          }
        });

        peer.on("close", () => {
          if (!settled) {
            const closeErr = new Error("Verbindung zum Signaling-Server wurde vorzeitig geschlossen.");
            closeErr.type = "closed";
            failAttempt(closeErr);
          }
        });

        peer.on("disconnected", () => {
          if (!settled) {
            const discErr = new Error("Signaling-Verbindung unterbrochen.");
            discErr.type = "disconnected";
            failAttempt(discErr);
          }
        });
      });

      let chosenCode = normalizeRoomCode(preferredRoomCode) || generateRoomCode(6);
      let lastErr = null;
      while (attempts < maxAttempts) {
        if (this.destroyed) return null;
        attempts++;
        this.onProgress(`Verbinde mit WebRTC-Server (Versuch ${attempts}/${maxAttempts})…`);
        try {
          const { peer, code } = await attemptOpen(chosenCode);
          if (this.destroyed) {
            try { peer.destroy(); } catch (_) {}
            return null;
          }
          this.peer = peer;
          this.roomCode = code;
          this._bindPeerEvents(peer);
          this.onStatusChange({ status: "online", connectedPeers: this.clients.size, roomCode: code });
          this.onRoomReady(code);
          return code;
        } catch (err) {
          lastErr = err;
          const errType = err && err.type ? err.type : "";
          const retryable =
            errType === "unavailable-id" ||
            errType === "timeout" ||
            errType === "closed" ||
            errType === "disconnected" ||
            errType === "network" ||
            errType === "server-error";
          if (retryable && attempts < maxAttempts && !this.destroyed) {
            chosenCode = generateRoomCode(6);
            await new Promise((r) => setTimeout(r, 300));
            continue;
          }
          break;
        }
      }
      const finalErr = new Error(
        (lastErr && lastErr.type === "timeout")
          ? "WebRTC-Server antwortet gerade nicht. Bitte Internetverbindung prüfen und erneut versuchen."
          : ((lastErr && lastErr.message) || "Konnte keinen neuen WebRTC-Raum starten. Bitte erneut versuchen.")
      );
      this.onStatusChange({ status: "error", connectedPeers: 0, roomCode: null });
      this.onError(finalErr);
      throw finalErr;
    }

    _handleClientMessage(entry, msg) {
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "hello") {
        entry.playerId = msg.playerId || null;
        if (entry.playerId) {
          this.gameEngine.setPlayerConnected(entry.playerId, true);
        }
        this._sendStateToEntry(entry);
        return;
      }
      if (msg.type === "rpc") {
        const reqId = msg.reqId;
        if (msg.body && msg.body.playerId) {
          entry.playerId = msg.body.playerId;
        }
        const res = this.gameEngine.handleRpc(msg.path, msg.body, this.audioController);
        if (res && res.ok && res.playerId) {
          entry.playerId = res.playerId;
        }
        try {
          entry.conn.send({
            type: "rpc-res",
            reqId,
            ok: !!(res && res.ok),
            data: res && res.ok ? res : null,
            error: res && !res.ok ? (res.error || "Aktion fehlgeschlagen") : null
          });
        } catch (_) {}
        this.broadcastState();
      }
    }

    _removeClientEntry(peerId, expectedEntry) {
      const current = this.clients.get(peerId);
      if (current !== expectedEntry) return;
      this.clients.delete(peerId);
      if (current && current.playerId) {
        const stillThere = Array.from(this.clients.values()).some((c) => c.playerId === current.playerId);
        if (!stillThere) {
          this.gameEngine.setPlayerConnected(current.playerId, false);
        }
      }
      this._emitPeersCount();
    }

    _bindPeerEvents(peer) {
      peer.on("open", () => {
        if (this.destroyed || this.peer !== peer) return;
        this.peerReconnectAttempt = 0;
        if (this.peerReconnectTimer) {
          clearTimeout(this.peerReconnectTimer);
          this.peerReconnectTimer = null;
        }
        this._emitPeersCount();
      });

      peer.on("connection", (conn) => {
        const prev = this.clients.get(conn.peer);
        if (prev && prev.conn && prev.conn !== conn) {
          try { prev.conn.close(); } catch (_) {}
        }
        const entry = { conn, playerId: null };
        this.clients.set(conn.peer, entry);

        let openedOnce = false;
        const handleOpen = () => {
          if (openedOnce) return;
          openedOnce = true;
          this._emitPeersCount();
          this._sendStateToEntry(entry);
        };

        conn.on("open", handleOpen);

        conn.on("data", (msg) => {
          this._handleClientMessage(entry, msg);
        });

        const handleClose = () => {
          this._removeClientEntry(conn.peer, entry);
        };

        conn.on("close", handleClose);
        conn.on("error", handleClose);
        if (typeof conn.on === "function") {
          conn.on("iceStateChanged", (state) => {
            if (state === "failed" || state === "closed") {
              handleClose();
            }
          });
        }

        if (conn.open) {
          handleOpen();
        }
      });

      peer.on("disconnected", () => {
        if (this.destroyed || this.peer !== peer) return;
        this.onStatusChange({ status: "reconnecting", connectedPeers: this.clients.size, roomCode: this.roomCode });
        this._scheduleHostPeerReconnect();
      });
    }

    _recoverHostSignalingIfNeeded() {
      if (this.destroyed || this.useLocalSignaling || !this.peer || this.peer.destroyed) return;
      if (!this.peer.disconnected) return;
      if (this.peerReconnectTimer) {
        clearTimeout(this.peerReconnectTimer);
        this.peerReconnectTimer = null;
      }
      this.peerReconnectAttempt = 0;
      try {
        this.peer.reconnect();
      } catch (_) {}
      // If reconnect does not transition back to connected, keep retrying with backoff
      this._scheduleHostPeerReconnect();
    }

    _scheduleHostPeerReconnect() {
      if (this.destroyed || this.useLocalSignaling || !this.peer || this.peer.destroyed) return;
      if (this.peerReconnectTimer) return;
      this.peerReconnectAttempt++;
      const delay = Math.min(8000, this.peerReconnectBaseMs * this.peerReconnectAttempt);
      this.peerReconnectTimer = setTimeout(() => {
        this.peerReconnectTimer = null;
        if (this.destroyed || this.useLocalSignaling || !this.peer || this.peer.destroyed) return;
        if (!this.peer.disconnected) {
          this.peerReconnectAttempt = 0;
          this._emitPeersCount();
          return;
        }
        try {
          this.peer.reconnect();
        } catch (_) {}
        if (!this.destroyed && this.peer && !this.peer.destroyed && this.peer.disconnected) {
          this._scheduleHostPeerReconnect();
        }
      }, delay);
    }

    _emitPeersCount() {
      const online = this.useLocalSignaling
        ? !this.destroyed
        : !!(this.peer && !this.peer.disconnected);
      this.onStatusChange({
        status: online ? "online" : "reconnecting",
        connectedPeers: this.clients.size,
        roomCode: this.roomCode
      });
    }

    _sendStateToEntry(entry) {
      if (!entry || !entry.conn || !entry.conn.open) return;
      try {
        const state = this.gameEngine.buildClientState(entry.playerId, this.audioController.state);
        entry.conn.send({ type: "state", state });
      } catch (_) {}
    }

    broadcastState() {
      for (const entry of this.clients.values()) {
        this._sendStateToEntry(entry);
      }
      this._scheduleLocalNotify();
    }

    _scheduleLocalNotify() {
      if (this.destroyed || this.localSubscribers.size === 0 || this.localNotifyQueued) return;
      this.localNotifyQueued = true;
      queueMicrotask(() => {
        this.localNotifyQueued = false;
        if (this.destroyed || this.localSubscribers.size === 0) return;
        for (const sub of Array.from(this.localSubscribers)) {
          if (!this.localSubscribers.has(sub)) continue;
          try {
            const pid = sub.getPlayerId();
            const state = this.gameEngine.buildClientState(pid, this.audioController.state);
            sub.onState(state);
          } catch (_) {}
        }
      });
    }

    /**
     * Zero-latency Loopback Transport allowing the Web Host to play directly on the same device
     * using the exact 1:1 Player UI!
     */
    createLocalLoopbackTransport() {
      const server = this;
      return {
        async post(path, body) {
          if (path === "/api/start" || path === "/api/next" || path === "/api/play-again") {
            server.audioController.unlockFromGesture();
          }
          const res = server.gameEngine.handleRpc(path, body, server.audioController);
          if (!res || res.ok === false) {
            throw new Error((res && res.error) || "Aktion fehlgeschlagen");
          }
          server.broadcastState();
          return res;
        },
        subscribe(playerId, onState, onStatus) {
          let currentPid = playerId || null;
          const sub = {
            getPlayerId: () => {
              if (root.TuneLineClient && typeof root.TuneLineClient.getPlayerId === "function") {
                return root.TuneLineClient.getPlayerId() || currentPid;
              }
              return currentPid;
            },
            onState,
            onStatus
          };
          server.localSubscribers.add(sub);
          onStatus("online");
          queueMicrotask(() => {
            if (server.localSubscribers.has(sub)) {
              const state = server.gameEngine.buildClientState(sub.getPlayerId(), server.audioController.state);
              onState(state);
            }
          });
          return () => {
            server.localSubscribers.delete(sub);
          };
        },
        async fetchState(playerId) {
          return server.gameEngine.buildClientState(playerId || null, server.audioController.state);
        }
      };
    }

    _teardownTransportOnly() {
      if (this.localPollTimer) {
        clearTimeout(this.localPollTimer);
        this.localPollTimer = null;
      }
      if (this.peerReconnectTimer) {
        clearTimeout(this.peerReconnectTimer);
        this.peerReconnectTimer = null;
      }
      this.peerReconnectAttempt = 0;
      for (const entry of this.clients.values()) {
        try { entry.conn.close(); } catch (_) {}
      }
      this.clients.clear();
      for (const rec of this.localPeers.values()) {
        try { rec.pc.close(); } catch (_) {}
      }
      this.localPeers.clear();
      if (this.peer) {
        try { this.peer.destroy(); } catch (_) {}
        this.peer = null;
      }
      if (this.useLocalSignaling && this.roomCode) {
        const oldCode = this.roomCode;
        localSignalClose(oldCode);
      }
      this.roomCode = null;
    }

    stop() {
      this.destroyed = true;
      if (typeof document !== "undefined" && typeof document.removeEventListener === "function") {
        document.removeEventListener("visibilitychange", this.boundVisibility);
      }
      if (typeof root !== "undefined" && typeof root.removeEventListener === "function") {
        root.removeEventListener("online", this.boundOnline);
      }
      this.localSubscribers.clear();
      this._teardownTransportOnly();
    }
  }

  class WebRtcPlayerTransport {
    constructor(roomCode, callbacks = {}) {
      this.roomCode = normalizeRoomCode(roomCode);
      this.useLocalSignaling = !!callbacks.useLocalSignaling;
      this.connectionMode = callbacks.connectionMode === "direct" ? "direct" : "webrtc";
      this.onStatusChange = callbacks.onStatusChange || (() => {});
      this.onFatalError = callbacks.onFatalError || (() => {});
      this.joinMaxAttempts = Math.max(1, Number(callbacks.joinMaxAttempts) || 3);
      this.joinAttemptTimeoutMs = Math.max(500, Number(callbacks.joinAttemptTimeoutMs) || 9000);
      this.joinRetryDelayMs = Math.max(0, callbacks.joinRetryDelayMs != null ? Number(callbacks.joinRetryDelayMs) : 1200);

      this.peer = null;
      this.pc = null;
      this.dc = null;
      this.conn = null;
      this.clientId = randomClientId();
      this.localPollTimer = null;
      this.joinRetryTimer = null;
      this.joinRetryCancel = null;
      this.destroyed = false;
      this.reqSeq = 0;
      this.pending = new Map();
      this.subscriber = null;
      this.lastState = null;
      this.reconnectTimer = null;
      this.reconnectAttempt = 0;
      this.boundVisibility = () => {
        if (typeof document !== "undefined" && document.visibilityState === "visible" && !this.destroyed) {
          if (!this.conn || !this.conn.open) {
            this._scheduleReconnect(200);
          }
        }
      };
      this.boundOnline = () => {
        if (!this.destroyed && (!this.conn || !this.conn.open)) {
          this._scheduleReconnect(200);
        }
      };
      if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
        document.addEventListener("visibilitychange", this.boundVisibility);
      }
      if (typeof root !== "undefined" && typeof root.addEventListener === "function") {
        root.addEventListener("online", this.boundOnline);
      }
    }

    async connect() {
      if (!this.roomCode) {
        throw new Error("Bitte einen gültigen Raum-Code eingeben.");
      }
      this.destroyed = false;
      this.onStatusChange("connecting", "Verbinde mit Raum " + this.roomCode + "…");

      if (this.useLocalSignaling) {
        return this._connectLocalSignaling();
      }
      return this._connectPeerJs();
    }

    _connectLocalSignaling() {
      this._closeLocalPeerConnection();
      const RTC = root.RTCPeerConnection || root.webkitRTCPeerConnection;

      return new Promise(async (resolve, reject) => {
        let settled = false;
        let closedOnce = false;
        let usingRelay = false;
        let relayFallbackTimer = null;
        const clientId = randomClientId();
        this.clientId = clientId;

        const stopPolling = () => {
          if (this.localPollTimer) {
            clearTimeout(this.localPollTimer);
            this.localPollTimer = null;
          }
        };

        const clearFallbackTimer = () => {
          if (relayFallbackTimer) {
            clearTimeout(relayFallbackTimer);
            relayFallbackTimer = null;
          }
        };

        const fail = (msg) => {
          clearFallbackTimer();
          stopPolling();
          if (!settled) {
            settled = true;
            clearTimeout(openTimeout);
            this._closeLocalPeerConnection();
            reject(new Error(msg));
          }
        };

        const openTimeout = setTimeout(() => {
          fail(`Raum ${this.roomCode} antwortet nicht. Prüfe den Code oder ob der Host noch aktiv ist.`);
        }, 9000);

        const activateLocalRelay = (isDirectMode = false) => {
          if (this.destroyed || usingRelay) return;
          if (!isDirectMode && this.dc && this.dc.readyState === "open") return;
          usingRelay = true;
          clearFallbackTimer();
          // Close stalled RTCPeerConnection while keeping our polling loop alive for relay
          if (this.dc) {
            try { this.dc.close(); } catch (_) {}
            this.dc = null;
          }
          if (this.pc) {
            try { this.pc.close(); } catch (_) {}
            this.pc = null;
          }

          let relayOpen = true;
          const self = this;
          const relayAdapter = {
            isRelay: true,
            get open() { return relayOpen && !self.destroyed; },
            send(obj) {
              if (!relayOpen || self.destroyed) return;
              localSignalSend(self.roomCode, "host", { from: clientId, type: "relay", payload: obj }).catch(() => {});
            },
            close() {
              if (!relayOpen) return;
              relayOpen = false;
              localSignalSend(self.roomCode, "host", { from: clientId, type: "relay-bye" }).catch(() => {});
            }
          };
          this.conn = relayAdapter;
          this.onStatusChange(
            "connecting",
            isDirectMode ? "Verbinde direkt über WLAN-IP…" : "Wechsle auf direkten WLAN-Kanal…"
          );

          const pid = (root.TuneLineClient && root.TuneLineClient.getPlayerId()) ||
            (this.subscriber && this.subscriber.playerId) || null;
          relayAdapter.send({ type: "hello", playerId: pid });

          const relayPollLoop = async () => {
            if (this.destroyed || !relayOpen || this.conn !== relayAdapter) return;
            try {
              const pollRes = await localSignalPoll(this.roomCode, clientId);
              if (this.destroyed || !relayOpen || this.conn !== relayAdapter) return;
              if (pollRes.status === 404) {
                if (!settled) {
                  fail(`Raum „${this.roomCode}“ wurde nicht gefunden oder beendet.`);
                } else {
                  this._rejectAllPending("Raum wurde vom Host beendet.");
                  if (this.subscriber) this.subscriber.onStatus("offline");
                  this.onStatusChange("offline", "Raum wurde beendet.");
                  relayOpen = false;
                }
                return;
              }
              if (pollRes.ok && pollRes.data && Array.isArray(pollRes.data.messages)) {
                for (const m of pollRes.data.messages) {
                  if (m && m.type === "relay" && m.payload) {
                    if (!settled) {
                      settled = true;
                      clearTimeout(openTimeout);
                      this.reconnectAttempt = 0;
                      this.onStatusChange("online", "Verbunden im WLAN mit Raum " + this.roomCode);
                      if (this.subscriber) this.subscriber.onStatus("online");
                      resolve();
                    }
                    this._handleHostMessage(m.payload);
                  }
                }
              }
            } catch (_) {}
            if (!this.destroyed && relayOpen && this.conn === relayAdapter) {
              this.localPollTimer = setTimeout(relayPollLoop, isDirectMode ? 220 : 320);
            }
          };
          stopPolling();
          relayPollLoop();
        };

        if (this.connectionMode === "direct" || !RTC) {
          activateLocalRelay(this.connectionMode === "direct");
          return;
        }

        const pc = new RTC(LAN_ICE_CONFIG);
        this.pc = pc;
        const dc = pc.createDataChannel("tuneline", { ordered: true });
        this.dc = dc;

        const connAdapter = {
          get open() { return dc.readyState === "open"; },
          send(obj) {
            if (dc.readyState === "open") {
              dc.send(JSON.stringify(obj));
            }
          },
          close() {
            try { dc.close(); } catch (_) {}
            try { pc.close(); } catch (_) {}
          }
        };
        this.conn = connAdapter;

        const pendingIce = [];
        let remoteReady = false;

        pc.onicecandidate = (ev) => {
          if (this.destroyed || usingRelay || !ev.candidate || this.pc !== pc) return;
          signalFetch(
            `./__tuneline_signal?action=send&room=${encodeURIComponent(this.roomCode)}&to=host`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ from: clientId, type: "ice", candidate: ev.candidate })
            },
            4000
          ).catch(() => {});
        };

        dc.onopen = () => {
          if (usingRelay) return;
          clearFallbackTimer();
          stopPolling();
          clearTimeout(openTimeout);
          this.reconnectAttempt = 0;
          this.onStatusChange("online", "Verbunden mit Raum " + this.roomCode);
          if (this.subscriber) this.subscriber.onStatus("online");
          const pid = (root.TuneLineClient && root.TuneLineClient.getPlayerId()) ||
            (this.subscriber && this.subscriber.playerId) || null;
          try { connAdapter.send({ type: "hello", playerId: pid }); } catch (_) {}
          if (!settled) {
            settled = true;
            resolve();
          }
        };

        dc.onmessage = (ev) => {
          try {
            const msg = typeof ev.data === "string" ? JSON.parse(ev.data) : null;
            this._handleHostMessage(msg);
          } catch (_) {}
        };

        const handleDisconnect = () => {
          if (usingRelay || closedOnce) return;
          closedOnce = true;
          if (!settled) {
            // WebRTC P2P failed before open (e.g. mDNS / Hotspot NAT) -> seamlessly switch to local WLAN relay!
            activateLocalRelay();
            return;
          }
          stopPolling();
          this._rejectAllPending("Verbindung zum Host kurz unterbrochen…");
          if (this.subscriber) this.subscriber.onStatus("offline");
          this.onStatusChange("offline", "Verbindung unterbrochen – verbinde neu…");
          this._scheduleReconnect();
        };

        dc.onclose = handleDisconnect;
        dc.onerror = handleDisconnect;
        pc.onconnectionstatechange = () => {
          if (!usingRelay && (pc.connectionState === "failed" || pc.connectionState === "closed")) {
            handleDisconnect();
          }
        };

        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          const sendRes = await signalFetch(
            `./__tuneline_signal?action=send&room=${encodeURIComponent(this.roomCode)}&to=host`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ from: clientId, type: "offer", sdp: pc.localDescription })
            },
            4500
          );
          if (this.destroyed) return;
          if (sendRes.status === 404) {
            fail(`Raum „${this.roomCode}“ wurde nicht gefunden. Bitte Code beim Host prüfen.`);
            return;
          }
          if (!sendRes.ok) {
            fail("Lokaler Host-Server ist nicht erreichbar. Bitte WLAN prüfen.");
            return;
          }

          // If P2P ICE doesn't open within 2.5s (e.g. mDNS or Hotspot firewall), auto-switch to local WLAN relay!
          relayFallbackTimer = setTimeout(() => {
            if (!settled && !this.destroyed && !usingRelay) {
              activateLocalRelay();
            }
          }, 2500);

          const pollLoop = async () => {
            if (this.destroyed || settled || usingRelay || this.pc !== pc) return;
            try {
              const pollRes = await signalFetch(
                `./__tuneline_signal?action=poll&room=${encodeURIComponent(this.roomCode)}&peer=${encodeURIComponent(clientId)}`,
                { method: "GET" },
                4000
              );
              if (this.destroyed || settled || usingRelay || this.pc !== pc) return;
              if (pollRes.status === 404) {
                fail(`Raum „${this.roomCode}“ wurde vom Host beendet.`);
                return;
              }
              if (pollRes.ok && pollRes.data && Array.isArray(pollRes.data.messages)) {
                for (const m of pollRes.data.messages) {
                  if (m.type === "answer" && m.sdp && !remoteReady) {
                    await pc.setRemoteDescription(new RTCSessionDescription(m.sdp));
                    remoteReady = true;
                    while (pendingIce.length > 0) {
                      const c = pendingIce.shift();
                      try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch (_) {}
                    }
                  } else if (m.type === "ice" && m.candidate) {
                    if (!remoteReady) pendingIce.push(m.candidate);
                    else {
                      try { await pc.addIceCandidate(new RTCIceCandidate(m.candidate)); } catch (_) {}
                    }
                  }
                }
              }
            } catch (_) {}
            if (!this.destroyed && !settled && !usingRelay && this.pc === pc) {
              this.localPollTimer = setTimeout(pollLoop, 220);
            }
          };
          pollLoop();
        } catch (_) {
          activateLocalRelay();
        }
      });
    }

    _closeLocalPeerConnection() {
      if (this.localPollTimer) {
        clearTimeout(this.localPollTimer);
        this.localPollTimer = null;
      }
      if (this.dc) {
        try { this.dc.close(); } catch (_) {}
        this.dc = null;
      }
      if (this.pc) {
        try { this.pc.close(); } catch (_) {}
        this.pc = null;
      }
      this.conn = null;
    }

    async _connectPeerJs() {
      const PeerCtor = await loadPeerJs();
      if (this.destroyed) {
        throw new Error("Verbindung abgebrochen.");
      }

      const maxAttempts = this.joinMaxAttempts;
      let lastErr = null;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        if (this.destroyed) {
          throw new Error("Verbindung abgebrochen.");
        }
        if (attempt > 1) {
          this.onStatusChange(
            "connecting",
            `Verbinde mit Raum ${this.roomCode} (Versuch ${attempt}/${maxAttempts})…`
          );
        }
        try {
          await this._connectPeerJsOnce(PeerCtor, this.joinAttemptTimeoutMs);
          return;
        } catch (err) {
          lastErr = err;
          const errType = (err && err.type) || "";
          const retryable =
            errType === "peer-unavailable" ||
            errType === "timeout" ||
            errType === "network" ||
            errType === "disconnected" ||
            errType === "server-error" ||
            errType === "closed" ||
            errType === "data-channel-error";

          if (!retryable || attempt >= maxAttempts || this.destroyed) {
            break;
          }

          const delay = this.joinRetryDelayMs * attempt;
          this.onStatusChange(
            "connecting",
            errType === "peer-unavailable"
              ? `Host antwortet noch nicht – neuer Versuch (${attempt + 1}/${maxAttempts})…`
              : `Verbindung wird wiederholt (${attempt + 1}/${maxAttempts})…`
          );
          await this._sleepAbortable(delay);
        }
      }

      if (this.destroyed) {
        throw new Error("Verbindung abgebrochen.");
      }
      throw lastErr || new Error(`Verbindung zu Raum ${this.roomCode} fehlgeschlagen.`);
    }

    _sleepAbortable(ms) {
      if (ms <= 0 || this.destroyed) return Promise.resolve();
      return new Promise((resolve) => {
        const done = () => {
          this.joinRetryTimer = null;
          this.joinRetryCancel = null;
          resolve();
        };
        this.joinRetryCancel = () => {
          if (this.joinRetryTimer) {
            clearTimeout(this.joinRetryTimer);
          }
          done();
        };
        this.joinRetryTimer = setTimeout(done, ms);
      });
    }

    _connectPeerJsOnce(PeerCtor, attemptTimeoutMs) {
      return new Promise((resolve, reject) => {
        if (this.destroyed) {
          reject(new Error("Verbindung abgebrochen."));
          return;
        }
        let settled = false;
        let openedOnce = false;
        const peer = new PeerCtor({
          host: "0.peerjs.com",
          port: 443,
          path: "/",
          secure: true,
          config: PUBLIC_ICE_CONFIG,
          debug: 0
        });
        this.peer = peer;

        const fail = (msg, errType = "") => {
          if (!settled) {
            settled = true;
            clearTimeout(openTimeout);
            if (this.conn) {
              try { this.conn.close(); } catch (_) {}
              this.conn = null;
            }
            try { peer.destroy(); } catch (_) {}
            if (this.peer === peer) this.peer = null;
            const err = new Error(msg);
            if (errType) err.type = errType;
            reject(err);
          }
        };

        const openTimeout = setTimeout(() => {
          fail(
            `Raum ${this.roomCode} antwortet nicht. Prüfe den Code und ob der Host-Tab im Vordergrund aktiv ist.`,
            "timeout"
          );
        }, attemptTimeoutMs);

        peer.on("open", () => {
          if (settled || openedOnce || this.destroyed) return;
          openedOnce = true;
          this._openDataConnection(
            () => {
              clearTimeout(openTimeout);
              if (!settled) {
                settled = true;
                resolve();
              }
            },
            (errMsg) => {
              fail(errMsg, "data-channel-error");
            }
          );
        });

        peer.on("close", () => {
          if (!settled) {
            fail("WebRTC-Verbindung wurde vorzeitig geschlossen. Bitte erneut versuchen.", "closed");
          }
        });

        peer.on("error", (err) => {
          const type = err && err.type ? err.type : "";
          if (type === "peer-unavailable") {
            const msg = `Raum „${this.roomCode}“ wurde nicht gefunden. Prüfe den Code und ob der Host-Tab im Vordergrund aktiv ist.`;
            fail(msg, "peer-unavailable");
            return;
          }
          if (!settled) {
            fail("WebRTC-Verbindung fehlgeschlagen (" + (type || "Netzwerkfehler") + ").", type || "network");
          } else {
            this._scheduleReconnect(1500);
          }
        });
      });
    }

    _handleHostMessage(msg) {
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "state" && msg.state) {
        this.lastState = msg.state;
        if (this.subscriber) {
          this.subscriber.onState(msg.state);
        }
        return;
      }
      if (msg.type === "rpc-res" && msg.reqId != null) {
        const p = this.pending.get(msg.reqId);
        if (!p) return;
        this.pending.delete(msg.reqId);
        clearTimeout(p.timer);
        if (msg.ok) p.resolve(msg.data || { ok: true });
        else p.reject(new Error(msg.error || "Aktion fehlgeschlagen"));
      }
    }

    _openDataConnection(onInitialOpen, onInitialFail) {
      if (this.destroyed || !this.peer || this.peer.destroyed) return;
      if (this.conn) {
        try { this.conn.close(); } catch (_) {}
        this.conn = null;
      }

      const conn = this.peer.connect(ROOM_PREFIX + this.roomCode, { reliable: true });
      this.conn = conn;
      let initialResolved = false;

      conn.on("open", () => {
        if (this.destroyed || this.conn !== conn) return;
        initialResolved = true;
        this.reconnectAttempt = 0;
        this.onStatusChange("online", "Verbunden mit Raum " + this.roomCode);
        if (this.subscriber) this.subscriber.onStatus("online");
        const pid = (root.TuneLineClient && root.TuneLineClient.getPlayerId()) ||
          (this.subscriber && this.subscriber.playerId) || null;
        try { conn.send({ type: "hello", playerId: pid }); } catch (_) {}
        if (onInitialOpen) onInitialOpen();
      });

      conn.on("data", (msg) => {
        this._handleHostMessage(msg);
      });

      conn.on("close", () => {
        if (this.destroyed || this.conn !== conn) return;
        if (!initialResolved && onInitialFail) {
          onInitialFail("Datenkanal zum Host wurde vorzeitig geschlossen.");
          return;
        }
        this._rejectAllPending("Verbindung zum Host kurz unterbrochen…");
        if (this.subscriber) this.subscriber.onStatus("offline");
        this.onStatusChange("offline", "Verbindung unterbrochen – verbinde neu…");
        this._scheduleReconnect();
      });

      conn.on("error", () => {
        if (this.destroyed || this.conn !== conn) return;
        if (!initialResolved && onInitialFail) {
          onInitialFail("Datenkanal zum Host konnte nicht geöffnet werden.");
          return;
        }
        this._scheduleReconnect();
      });
    }

    _scheduleReconnect(explicitDelayMs) {
      if (this.destroyed) return;
      if (this.reconnectTimer) return;
      this.reconnectAttempt++;
      const delay = explicitDelayMs != null ? explicitDelayMs : Math.min(8000, 1000 * this.reconnectAttempt);
      this.reconnectTimer = setTimeout(() => {
        this.reconnectTimer = null;
        if (this.destroyed) return;
        if (this.conn && this.conn.open) return;
        if (this.useLocalSignaling) {
          this._connectLocalSignaling().catch(() => {
            if (!this.destroyed) this._scheduleReconnect();
          });
          return;
        }
        if (!this.peer || this.peer.destroyed) {
          this.connect().catch(() => {});
          return;
        }
        if (this.peer.disconnected) {
          try { this.peer.reconnect(); } catch (_) {}
        }
        this._openDataConnection();
      }, delay);
    }

    _rejectAllPending(reason) {
      for (const [id, p] of this.pending.entries()) {
        clearTimeout(p.timer);
        p.reject(new Error(reason));
        this.pending.delete(id);
      }
    }

    post(path, body) {
      return new Promise((resolve, reject) => {
        if (!this.conn || !this.conn.open) {
          reject(new Error("Nicht mit dem Host verbunden."));
          return;
        }
        const reqId = ++this.reqSeq;
        const timer = setTimeout(() => {
          this.pending.delete(reqId);
          reject(new Error("Host antwortet nicht (Zeitüberschreitung)."));
        }, 8000);
        this.pending.set(reqId, { resolve, reject, timer });
        try {
          this.conn.send({ type: "rpc", reqId, path, body: body || {} });
        } catch (err) {
          clearTimeout(timer);
          this.pending.delete(reqId);
          reject(err);
        }
      });
    }

    subscribe(playerId, onState, onStatus) {
      this.subscriber = { playerId: playerId || null, onState, onStatus };
      const isOpen = !!(this.conn && this.conn.open);
      onStatus(isOpen ? "online" : "offline");
      if (isOpen) {
        try { this.conn.send({ type: "hello", playerId: playerId || null }); } catch (_) {}
      }
      if (this.lastState) {
        queueMicrotask(() => {
          if (this.subscriber && this.lastState) this.subscriber.onState(this.lastState);
        });
      }
      return () => {
        this.subscriber = null;
      };
    }

    async fetchState() {
      return this.lastState;
    }

    disconnect() {
      this.destroyed = true;
      if (typeof document !== "undefined" && typeof document.removeEventListener === "function") {
        document.removeEventListener("visibilitychange", this.boundVisibility);
      }
      if (typeof root !== "undefined" && typeof root.removeEventListener === "function") {
        root.removeEventListener("online", this.boundOnline);
      }
      if (this.joinRetryCancel) {
        this.joinRetryCancel();
      }
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      this._rejectAllPending("Raum verlassen.");
      this._closeLocalPeerConnection();
      if (this.conn) {
        try { this.conn.close(); } catch (_) {}
        this.conn = null;
      }
      if (this.peer) {
        try { this.peer.destroy(); } catch (_) {}
        this.peer = null;
      }
      this.subscriber = null;
    }
  }

  root.TuneLineWebRTC = {
    WebRtcHostServer,
    WebRtcPlayerTransport,
    generateRoomCode,
    normalizeRoomCode,
    loadPeerJs,
    abortAllActiveSignaling
  };
})(typeof window !== "undefined" ? window : globalThis);
