/**
 * TuneLine Web Host Audio Controller.
 * Resolves 30s studio previews CORS-free in the browser via Deezer JSONP (using pinned deezerTrackId)
 * with iTunes JSONP fallback, and plays them via HTML5 <audio>.
 */
(function (root) {
  "use strict";

  let jsonpSeq = 0;

  function fetchJsonp(url, callbackParam = "callback", timeoutMs = 9000) {
    return new Promise((resolve, reject) => {
      const cbName = `__tlJsonp_${Date.now()}_${++jsonpSeq}`;
      const sep = url.includes("?") ? "&" : "?";
      const fullUrl = `${url}${sep}${callbackParam}=${encodeURIComponent(cbName)}`;
      const script = document.createElement("script");
      let settled = false;

      const cleanup = () => {
        if (script.parentNode) script.parentNode.removeChild(script);
        try { delete window[cbName]; } catch (_) { window[cbName] = undefined; }
      };

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("Zeitüberschreitung bei Musik-API"));
      }, timeoutMs);

      window[cbName] = (data) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        resolve(data);
      };

      script.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        reject(new Error("Musik-API nicht erreichbar"));
      };

      script.src = fullUrl;
      script.async = true;
      document.head.appendChild(script);
    });
  }

  async function lookupDeezerPreviewById(trackId) {
    if (!trackId) return null;
    try {
      const data = await fetchJsonp(`https://api.deezer.com/track/${encodeURIComponent(trackId)}?output=jsonp`);
      if (data && typeof data.preview === "string" && data.preview.startsWith("http")) {
        return data.preview;
      }
    } catch (_) {}
    return null;
  }

  async function lookupItunesPreviewById(trackId) {
    if (!trackId) return null;
    try {
      const data = await fetchJsonp(`https://itunes.apple.com/lookup?id=${encodeURIComponent(trackId)}&entity=song`);
      const first = data && Array.isArray(data.results) ? data.results[0] : null;
      if (first && typeof first.previewUrl === "string" && first.previewUrl.startsWith("http")) {
        return first.previewUrl;
      }
    } catch (_) {}
    return null;
  }

  async function searchDeezerPreview(title, artist) {
    try {
      const cleanTitle = String(title || "").replace(/\(.*?\)|\[.*?\]/g, "").trim();
      const q = encodeURIComponent(`artist:"${artist}" track:"${cleanTitle}"`);
      const data = await fetchJsonp(`https://api.deezer.com/search?q=${q}&limit=5&output=jsonp`);
      const items = (data && Array.isArray(data.data)) ? data.data : [];
      const hit = items.find((t) => t && typeof t.preview === "string" && t.preview.startsWith("http"));
      if (hit) return hit.preview;

      // Broader fallback query
      const broadQ = encodeURIComponent(`${artist} ${cleanTitle}`);
      const broad = await fetchJsonp(`https://api.deezer.com/search?q=${broadQ}&limit=5&output=jsonp`);
      const bItems = (broad && Array.isArray(broad.data)) ? broad.data : [];
      const bHit = bItems.find((t) => t && typeof t.preview === "string" && t.preview.startsWith("http"));
      return bHit ? bHit.preview : null;
    } catch (_) {
      return null;
    }
  }

  async function searchItunesPreview(title, artist) {
    try {
      const cleanTitle = String(title || "").replace(/\(.*?\)|\[.*?\]/g, "").trim();
      const term = encodeURIComponent(`${artist} ${cleanTitle}`);
      const data = await fetchJsonp(`https://itunes.apple.com/search?term=${term}&media=music&entity=song&limit=5`);
      const items = (data && Array.isArray(data.results)) ? data.results : [];
      const hit = items.find((t) => t && typeof t.previewUrl === "string" && t.previewUrl.startsWith("http"));
      return hit ? hit.previewUrl : null;
    } catch (_) {
      return null;
    }
  }

  class WebHostAudio {
    constructor(options = {}) {
      this.onStateChanged = options.onStateChanged || (() => {});
      this.onAudioStarted = options.onAudioStarted || (() => {});
      this.audio = new Audio();
      this.audio.preload = "auto";
      this.audio.crossOrigin = null;

      this.currentSong = null;
      this.loadToken = 0;
      this.replaySeq = 0;
      this.snippetLimitMs = 30000;
      this.progressTimer = null;
      this.state = {
        status: "IDLE",
        songId: null,
        previewUrl: null,
        trackToken: 0,
        replaySeq: 0,
        positionMs: 0,
        durationMs: 30000,
        errorMessage: null,
        autoplayBlocked: false
      };

      this.audio.addEventListener("ended", () => {
        this._clearProgressTimer();
        this._emit({
          status: "FINISHED",
          positionMs: this.state.durationMs,
          autoplayBlocked: false
        });
      });

      this.audio.addEventListener("error", () => {
        if (!this.currentSong) return;
        this._clearProgressTimer();
        this._emit({
          status: "ERROR",
          errorMessage: "Hörprobe konnte nicht abgespielt werden (erneut versuchen oder Song überspringen)."
        });
      });
    }

    /**
     * Call synchronously inside a host button click (e.g. "Spiel starten", "Nächster Zug")
     * so mobile Safari / Chrome unlock audio playback for the upcoming async track load.
     */
    unlockFromGesture() {
      if (root.TuneLineHost && typeof root.TuneLineHost.getLocalLanBaseUrl === "function") {
        // Android WebView already sets mediaPlaybackRequiresUserGesture = false
        return;
      }
      try {
        if (!this.audio.src) {
          this.audio.muted = true;
          const p = this.audio.play();
          if (p && typeof p.then === "function") {
            p.then(() => {
              this.audio.pause();
              this.audio.muted = false;
            }).catch(() => {
              this.audio.muted = false;
            });
          } else {
            this.audio.muted = false;
          }
        }
      } catch (_) {
        this.audio.muted = false;
      }
    }

    _emit(patch) {
      this.state = Object.assign({}, this.state, patch);
      this.onStateChanged(this.state);
    }

    _clearProgressTimer() {
      if (this.progressTimer) {
        clearInterval(this.progressTimer);
        this.progressTimer = null;
      }
    }

    _startProgressTicker(songId) {
      this._clearProgressTimer();
      this.progressTimer = setInterval(() => {
        if (!this.currentSong || this.currentSong.id !== songId) {
          this._clearProgressTimer();
          return;
        }
        if (this.audio.paused) return;
        const posMs = Math.round((this.audio.currentTime || 0) * 1000);
        const rawDurMs = Number.isFinite(this.audio.duration) && this.audio.duration > 0
          ? Math.round(this.audio.duration * 1000)
          : this.snippetLimitMs;
        const effDur = Math.min(rawDurMs, this.snippetLimitMs);
        if (posMs >= effDur) {
          this.audio.pause();
          this._clearProgressTimer();
          this._emit({ status: "FINISHED", positionMs: effDur, durationMs: effDur });
        } else {
          this._emit({ status: "PLAYING", positionMs: posMs, durationMs: effDur, autoplayBlocked: false });
        }
      }, 300);
    }

    async resolvePreviewUrl(song) {
      if (song.deezerTrackId) {
        const dz = await lookupDeezerPreviewById(song.deezerTrackId);
        if (dz) return dz;
      }
      if (song.itunesTrackId) {
        const it = await lookupItunesPreviewById(song.itunesTrackId);
        if (it) return it;
      }
      if (song.previewUrl && !/dzcdn\.net/i.test(song.previewUrl)) {
        return song.previewUrl;
      }
      const dzSearch = await searchDeezerPreview(song.title, song.artist);
      if (dzSearch) return dzSearch;
      return searchItunesPreview(song.title, song.artist);
    }

    async prepareAndPlay(song, snippetDurationSec = 30, autoPlay = true) {
      this.stop();
      if (!song) return;

      const token = ++this.loadToken;
      this.replaySeq = 0;
      this.currentSong = song;
      this.snippetLimitMs = Math.max(10, Math.min(60, Number(snippetDurationSec) || 30)) * 1000;

      this._emit({
        status: "LOADING",
        songId: song.id,
        previewUrl: null,
        trackToken: token,
        replaySeq: 0,
        positionMs: 0,
        durationMs: this.snippetLimitMs,
        errorMessage: null,
        autoplayBlocked: false
      });

      const url = await this.resolvePreviewUrl(song);
      if (token !== this.loadToken || !this.currentSong || this.currentSong.id !== song.id) return;

      if (!url) {
        this._emit({
          status: "ERROR",
          songId: song.id,
          previewUrl: null,
          trackToken: token,
          replaySeq: 0,
          positionMs: 0,
          durationMs: this.snippetLimitMs,
          errorMessage: "Keine Hörprobe gefunden – bitte Song überspringen."
        });
        return;
      }

      this.audio.muted = false;
      this.audio.src = url;
      this.audio.currentTime = 0;

      if (!autoPlay) {
        this._emit({
          status: "PAUSED",
          songId: song.id,
          previewUrl: url,
          trackToken: token,
          replaySeq: 0,
          positionMs: 0,
          durationMs: this.snippetLimitMs,
          autoplayBlocked: false
        });
        return;
      }

      try {
        await this.audio.play();
        if (token !== this.loadToken) return;
        this._emit({
          status: "PLAYING",
          songId: song.id,
          previewUrl: url,
          trackToken: token,
          replaySeq: 0,
          positionMs: 0,
          durationMs: this.snippetLimitMs,
          errorMessage: null,
          autoplayBlocked: false
        });
        this._startProgressTicker(song.id);
        this.onAudioStarted(song.id);
      } catch (_) {
        if (token !== this.loadToken) return;
        // Mobile browser blocked async autoplay: pause cleanly and show unmistakable Host Play button
        this._emit({
          status: "PAUSED",
          songId: song.id,
          previewUrl: url,
          trackToken: token,
          replaySeq: 0,
          positionMs: 0,
          durationMs: this.snippetLimitMs,
          errorMessage: null,
          autoplayBlocked: true
        });
      }
    }

    async togglePlayPause() {
      if (!this.currentSong || !this.audio.src) return;
      if (this.audio.paused) {
        if (this.state.status === "FINISHED" || (this.audio.currentTime * 1000) >= this.snippetLimitMs - 300) {
          this.audio.currentTime = 0;
        }
        try {
          await this.audio.play();
          this._emit({ status: "PLAYING", autoplayBlocked: false, errorMessage: null });
          this._startProgressTicker(this.currentSong.id);
          this.onAudioStarted(this.currentSong.id);
        } catch (_) {
          this._emit({ status: "PAUSED", autoplayBlocked: true });
        }
      } else {
        this.audio.pause();
        this._clearProgressTimer();
        this._emit({ status: "PAUSED", autoplayBlocked: false });
      }
    }

    async replay() {
      if (!this.currentSong) return;
      if (!this.audio.src) {
        await this.prepareAndPlay(this.currentSong, Math.round(this.snippetLimitMs / 1000), true);
        return;
      }
      this.replaySeq += 1;
      this.audio.currentTime = 0;
      try {
        await this.audio.play();
        this._emit({ status: "PLAYING", positionMs: 0, replaySeq: this.replaySeq, autoplayBlocked: false, errorMessage: null });
        this._startProgressTicker(this.currentSong.id);
        this.onAudioStarted(this.currentSong.id);
      } catch (_) {
        this._emit({ status: "PAUSED", positionMs: 0, replaySeq: this.replaySeq, autoplayBlocked: true });
      }
    }

    stop() {
      this.loadToken += 1;
      this.replaySeq = 0;
      this.currentSong = null;
      this._clearProgressTimer();
      try {
        this.audio.pause();
        this.audio.removeAttribute("src");
        this.audio.load();
      } catch (_) {}
      this._emit({
        status: "IDLE",
        songId: null,
        previewUrl: null,
        trackToken: this.loadToken,
        replaySeq: 0,
        positionMs: 0,
        durationMs: this.snippetLimitMs,
        errorMessage: null,
        autoplayBlocked: false
      });
    }
  }

  root.TuneLineAudio = {
    WebHostAudio,
    fetchJsonp,
    lookupDeezerPreviewById,
    lookupItunesPreviewById,
    searchDeezerPreview,
    searchItunesPreview
  };
})(typeof window !== "undefined" ? window : globalThis);
