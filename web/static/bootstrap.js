/**
 * Sequential loader for TuneLine's static GitHub Pages WebRTC runtime.
 * Never executed on Android LAN (LocalWebServer serves TUNELINE_RUNTIME = "android-lan").
 */
(function () {
  "use strict";

  const MODULES = [
    "./static/qrcode.js",
    "./static/engine.js",
    "./static/audio.js",
    "./static/importer.js",
    "./static/press-icons.js",
    "./static/reveal-sfx.js",
    "./static/headlines.js",
    "./static/wikidata-music.js",
    "./static/webrtc.js",
    "./static/mode-selection.js",
    "./static/host-wizard.js",
    "./static/tutorial.js",
    "./static/host-ui.js"
  ];

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = false;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("Konnte Modul nicht laden: " + src));
      document.body.appendChild(s);
    });
  }

  (async () => {
    try {
      for (const src of MODULES) {
        await loadScript(src);
      }
      if (window.TuneLineStaticApp && typeof window.TuneLineStaticApp.init === "function") {
        window.TuneLineStaticApp.init();
      }
    } catch (err) {
      console.error(err);
      if (window.TuneLineClient && typeof window.TuneLineClient.showToast === "function") {
        window.TuneLineClient.showToast(err.message || "WebRTC-Module konnten nicht geladen werden.");
      }
    }
  })();
})();
