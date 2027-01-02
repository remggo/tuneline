/**
 * TuneLine Reveal Web-Audio-Synth SFX (zero external audio files).
 * Respects user toggle (default ON, persisted in localStorage) and silently
 * catches browser autoplay restrictions.
 */
(function (root) {
  "use strict";

  const STORAGE_KEY = "tuneline_reveal_sfx_enabled_v1";
  let audioCtx = null;

  function isEnabled() {
    try {
      if (typeof localStorage === "undefined") return true;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) return true;
      return raw === "true" || raw === "1";
    } catch (_) {
      return true;
    }
  }

  function setEnabled(enabled) {
    const val = !!enabled;
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(STORAGE_KEY, val ? "true" : "false");
      }
    } catch (_) {
      // Ignore storage failures in restricted WebViews
    }
    return val;
  }

  function getAudioContext() {
    if (audioCtx && audioCtx.state !== "closed") return audioCtx;
    const Ctor = (typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext))
      || (typeof root !== "undefined" && (root.AudioContext || root.webkitAudioContext));
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function scheduleTone(ctx, opts) {
    const now = ctx.currentTime + (opts.delay || 0);
    const dur = opts.duration || 0.14;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type || "triangle";
    osc.frequency.setValueAtTime(opts.freqStart, now);
    if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), now + dur);
    }
    const peak = opts.gain || 0.14;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    if (opts.filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = opts.filterType || "bandpass";
      filter.frequency.setValueAtTime(opts.filterFreq, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playRecipe(ctx, reactionType) {
    const key = String(reactionType || "").toUpperCase();
    switch (key) {
      case "NEEDLE_HIT":
      case "SURE_WIN":
      case "DOUBTERS_PROVEN_WRONG":
      case "HOT_STREAK":
      case "OBJECTION_BLOCKED":
      case "STANDARD_HIT": {
        // Ascending bright triangle chord (~220 ms)
        scheduleTone(ctx, { type: "triangle", freqStart: 523.25, freqEnd: 587.33, delay: 0.0, duration: 0.12, gain: 0.13 });
        scheduleTone(ctx, { type: "triangle", freqStart: 659.25, freqEnd: 783.99, delay: 0.07, duration: 0.16, gain: 0.15 });
        if (key === "SURE_WIN" || key === "NEEDLE_HIT") {
          scheduleTone(ctx, { type: "sine", freqStart: 1046.5, freqEnd: 1046.5, delay: 0.12, duration: 0.12, gain: 0.08 });
        }
        return true;
      }
      case "NEAR_MISS":
      case "STANDARD_MISS": {
        // Elastic sine pitch wobble ("Boing", ~230 ms)
        scheduleTone(ctx, { type: "sine", freqStart: 390, freqEnd: 245, delay: 0.0, duration: 0.11, gain: 0.14 });
        scheduleTone(ctx, { type: "sine", freqStart: 245, freqEnd: 310, delay: 0.10, duration: 0.13, gain: 0.10 });
        return true;
      }
      case "WAY_OFF":
      case "BATTLE_BLACKOUT": {
        // Filtered sawtooth "record scratch" pitch drop (~250 ms)
        scheduleTone(ctx, { type: "sawtooth", freqStart: 640, freqEnd: 130, delay: 0.0, duration: 0.14, gain: 0.10, filterFreq: 900, filterType: "bandpass" });
        scheduleTone(ctx, { type: "sawtooth", freqStart: 260, freqEnd: 95, delay: 0.11, duration: 0.14, gain: 0.09, filterFreq: 550, filterType: "lowpass" });
        return true;
      }
      case "SURE_FAIL": {
        // Short descending shatter / crackle (~230 ms)
        scheduleTone(ctx, { type: "triangle", freqStart: 680, freqEnd: 290, delay: 0.0, duration: 0.08, gain: 0.13 });
        scheduleTone(ctx, { type: "sawtooth", freqStart: 420, freqEnd: 165, delay: 0.06, duration: 0.11, gain: 0.09, filterFreq: 1200, filterType: "highpass" });
        scheduleTone(ctx, { type: "sine", freqStart: 210, freqEnd: 120, delay: 0.13, duration: 0.11, gain: 0.11 });
        return true;
      }
      case "OBJECTION_STEAL": {
        // Fast ascending "swish + pling" (~240 ms)
        scheduleTone(ctx, { type: "sine", freqStart: 320, freqEnd: 740, delay: 0.0, duration: 0.10, gain: 0.12 });
        scheduleTone(ctx, { type: "triangle", freqStart: 880, freqEnd: 1174.66, delay: 0.09, duration: 0.15, gain: 0.15 });
        return true;
      }
      case "TIMEOUT": {
        // Two muted descending tones (~250 ms)
        scheduleTone(ctx, { type: "sine", freqStart: 349.23, freqEnd: 330, delay: 0.0, duration: 0.11, gain: 0.11 });
        scheduleTone(ctx, { type: "sine", freqStart: 261.63, freqEnd: 233.08, delay: 0.12, duration: 0.14, gain: 0.11 });
        return true;
      }
      case "SPECIAL_ROUND_INTRO": {
        // Crisp ascending TuneLine sweep/whoosh for Sonderrunde intro (~270 ms)
        scheduleTone(ctx, { type: "sine", freqStart: 220, freqEnd: 660, delay: 0.0, duration: 0.16, gain: 0.11, filterFreq: 1100, filterType: "bandpass" });
        scheduleTone(ctx, { type: "triangle", freqStart: 587.33, freqEnd: 880, delay: 0.11, duration: 0.16, gain: 0.13 });
        return true;
      }
      case "EXACT_YEAR_BULLSEYE": {
        // Bright celebratory fanfare triad for ±0 exact year hit (~320 ms)
        scheduleTone(ctx, { type: "triangle", freqStart: 523.25, freqEnd: 523.25, delay: 0.0, duration: 0.10, gain: 0.14 });
        scheduleTone(ctx, { type: "triangle", freqStart: 659.25, freqEnd: 659.25, delay: 0.07, duration: 0.11, gain: 0.15 });
        scheduleTone(ctx, { type: "triangle", freqStart: 783.99, freqEnd: 783.99, delay: 0.14, duration: 0.13, gain: 0.15 });
        scheduleTone(ctx, { type: "sine", freqStart: 1046.5, freqEnd: 1174.66, delay: 0.20, duration: 0.16, gain: 0.12 });
        return true;
      }
      default:
        return false;
    }
  }

  function play(reactionType) {
    if (!isEnabled()) return false;
    const ctx = getAudioContext();
    if (!ctx) return false;
    try {
      if (ctx.state === "suspended" && typeof ctx.resume === "function") {
        const res = ctx.resume();
        if (res && typeof res.then === "function") {
          res.then(() => {
            try { playRecipe(ctx, reactionType); } catch (_) {}
          }).catch(() => {});
          return true;
        }
      }
      return playRecipe(ctx, reactionType);
    } catch (_) {
      return false;
    }
  }

  const exported = {
    STORAGE_KEY,
    isEnabled,
    setEnabled,
    play
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  } else {
    root.TuneLineRevealSfx = exported;
  }
})(typeof window !== "undefined" ? window : globalThis);
