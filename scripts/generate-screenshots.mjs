#!/usr/bin/env node
/**
 * Reproducible README Screenshot Generator for TuneLine.
 *
 * Starts the built-in local host server on an ephemeral localhost port, drives
 * the real TuneLine web UI in headless Chromium, and writes crisp 2x Retina
 * PNG screenshots into docs/screenshots/.
 *
 * Usage:
 *   node scripts/generate-screenshots.mjs
 *   node scripts/generate-screenshots.mjs --only launcher,gameplay
 *   node scripts/generate-screenshots.mjs --out docs/screenshots --width 1280 --height 760 --scale 2
 *
 * Requires `playwright` or `playwright-core` with Chromium installed:
 *   npm install --no-save playwright && npx playwright install chromium
 */

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createLocalHostServer } from "./host-local.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

export const SCREENSHOT_TARGETS = [
  "launcher",
  "tutorial",
  "playlists",
  "host-menu",
  "gameplay",
  "reveal"
];

export function parseArgs(argv = []) {
  const opts = {
    outDir: path.join(REPO_ROOT, "docs", "screenshots"),
    width: 1280,
    height: 760,
    scale: 2,
    only: null,
    help: false
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      opts.help = true;
    } else if (arg === "--out" && argv[i + 1]) {
      opts.outDir = path.resolve(argv[++i]);
    } else if (arg === "--width" && argv[i + 1]) {
      opts.width = Math.max(320, Number(argv[++i]) || 1280);
    } else if (arg === "--height" && argv[i + 1]) {
      opts.height = Math.max(320, Number(argv[++i]) || 760);
    } else if (arg === "--scale" && argv[i + 1]) {
      opts.scale = Math.max(1, Math.min(3, Number(argv[++i]) || 2));
    } else if (arg === "--only" && argv[i + 1]) {
      const requested = argv[++i]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      opts.only = new Set(requested);
    }
  }
  return opts;
}

function printHelp() {
  console.log(`
TuneLine README Screenshot Generator

Usage:
  node scripts/generate-screenshots.mjs [options]

Options:
  --out <dir>        Output directory (default: docs/screenshots)
  --only <names>     Comma-separated subset of: ${SCREENSHOT_TARGETS.join(", ")}
  --width <px>       Viewport width in CSS pixels (default: 1280)
  --height <px>      Viewport height in CSS pixels (default: 760)
  --scale <n>        Device scale factor (default: 2 -> 2560x1520 PNGs)
  -h, --help         Show this help message
`.trim());
}

async function loadPlaywright() {
  const require = createRequire(import.meta.url);
  const candidates = [
    process.env.PLAYWRIGHT_PATH,
    "playwright",
    "playwright-core"
  ].filter(Boolean);

  for (const id of candidates) {
    try {
      return require(id);
    } catch (_) {}
  }

  throw new Error(
    "Playwright ist nicht installiert.\n" +
    "Installiere es einmalig (ohne package.json zu ändern) mit:\n" +
    "  npm install --no-save playwright && npx playwright install chromium\n" +
    "und starte dann erneut: node scripts/generate-screenshots.mjs"
  );
}

export async function generateScreenshots(rawOpts = {}) {
  const opts = {
    outDir: rawOpts.outDir || path.join(REPO_ROOT, "docs", "screenshots"),
    width: rawOpts.width || 1280,
    height: rawOpts.height || 760,
    scale: rawOpts.scale || 2,
    only: rawOpts.only || null
  };

  const shouldCapture = (name) => !opts.only || opts.only.has(name);
  fs.mkdirSync(opts.outDir, { recursive: true });

  const { chromium } = await loadPlaywright();
  const { server, setPort } = createLocalHostServer(path.join(REPO_ROOT, "web"));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  setPort(port);

  const baseUrl = `http://127.0.0.1:${port}/`;
  const browser = await chromium.launch({ headless: true });
  const written = [];

  try {
    const context = await browser.newContext({
      viewport: { width: opts.width, height: opts.height },
      deviceScaleFactor: opts.scale,
      locale: "de-DE"
    });
    const page = await context.newPage();

    // Deterministic PRNG + non-invasive hooks to stage clean mid-game states
    await page.addInitScript(() => {
      let seed = 0x54554e45; // "TUNE"
      Math.random = () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };

      let realEngineMod = null;
      Object.defineProperty(window, "TuneLineEngine", {
        configurable: true,
        get() { return realEngineMod; },
        set(val) {
          if (val && typeof val.WebGameEngine === "function") {
            const Orig = val.WebGameEngine;
            val.WebGameEngine = class CapturedEngine extends Orig {
              constructor(...args) {
                super(...args);
                window.__shotEngine = this;
              }
            };
          }
          realEngineMod = val;
        }
      });

      let realAudioMod = null;
      Object.defineProperty(window, "TuneLineAudio", {
        configurable: true,
        get() { return realAudioMod; },
        set(val) {
          if (val && typeof val.HostAudioPlayer === "function") {
            const OrigA = val.HostAudioPlayer;
            val.HostAudioPlayer = class CapturedAudio extends OrigA {
              constructor(...args) {
                super(...args);
                window.__shotAudio = this;
              }
            };
          }
          realAudioMod = val;
        }
      });
    });

    // Keep screenshots offline-deterministic by blocking external CDN calls
    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (url.startsWith(baseUrl) || url.startsWith("data:") || url.startsWith("blob:")) {
        return route.continue();
      }
      return route.abort();
    });

    const capture = async (name) => {
      if (!shouldCapture(name)) return;
      const targetPath = path.join(opts.outDir, `${name}.png`);
      await page.screenshot({ path: targetPath });
      written.push(targetPath);
      console.log(`✓ ${path.relative(REPO_ROOT, targetPath)}`);
    };

    const dismissSplash = async () => {
      await page.evaluate(() => {
        const sp = document.getElementById("tlIntroSplash");
        if (sp) sp.remove();
      });
    };

    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "networkidle" });
    await dismissSplash();

    await page.waitForSelector("#tlLauncherHostBtn", { state: "visible", timeout: 10000 });
    await page.waitForTimeout(350);

    // 1. Startscreen (launcher.png)
    await capture("launcher");

    // 2. Interactive Tutorial & UI Legend (tutorial.png)
    if (shouldCapture("tutorial")) {
      await page.click("#tlLauncherHelpBtn");
      await page.waitForSelector("#tlTutorialOverlay:not(.hidden)", { timeout: 5000 });
      await page.evaluate(() => {
        if (window.TuneLineTutorial) window.TuneLineTutorial.open({ startStep: 2 });
      });
      await page.waitForTimeout(300);
      await capture("tutorial");
      await page.click("#tlTutorialCloseBtn");
      await page.waitForTimeout(200);
    }

    const needsWizardOrBeyond = ["playlists", "host-menu", "gameplay", "reveal"].some(shouldCapture);
    if (!needsWizardOrBeyond) return written;

    // 3. Host Wizard Step 3: Playlists & Import (playlists.png)
    await page.click("#tlLauncherHostBtn");
    await page.waitForSelector("#tlWizardCtaBtn", { state: "visible", timeout: 8000 });
    await page.waitForTimeout(250);
    await page.click("#tlWizardCtaBtn"); // Step 1 (Inhalt) -> Step 2 (Modus)
    await page.waitForTimeout(250);
    await page.click("#tlWizardCtaBtn"); // Step 2 (Modus) -> Step 3 (Playlist)
    await page.waitForTimeout(400);
    await capture("playlists");

    const needsLobbyOrBeyond = ["host-menu", "gameplay", "reveal"].some(shouldCapture);
    if (!needsLobbyOrBeyond) return written;

    // Step 3 (Playlist) -> Step 4 (Regeln) -> Lobby öffnen
    await page.click("#tlWizardCtaBtn");
    await page.waitForTimeout(250);
    await page.click("#tlWizardCtaBtn");

    await page.waitForFunction(() => {
      const j = document.getElementById("viewJoin");
      const l = document.getElementById("viewLobby");
      return (j && !j.classList.contains("hidden")) || (l && !l.classList.contains("hidden"));
    }, { timeout: 10000 });

    await page.evaluate(() => {
      const j = document.getElementById("viewJoin");
      if (j && !j.classList.contains("hidden")) {
        const inp = document.getElementById("playerNameInput");
        if (inp) {
          inp.value = "Lena";
          inp.dispatchEvent(new Event("input", { bubbles: true }));
        }
        const btn = document.getElementById("btnJoinSubmit");
        if (btn) btn.click();
      }
    });

    await page.waitForSelector("#viewLobby:not(.hidden)", { timeout: 10000 });
    await page.waitForTimeout(300);

    // Stage 3 crisp players with cross-platform monogram avatars and hide transient toast
    await page.evaluate(() => {
      const engine = window.__shotEngine;
      if (engine && engine.state) {
        if (engine.state.players.length > 0) {
          engine.state.players[0].name = "Lena";
          engine.state.players[0].avatarEmoji = "L";
          engine.state.players[0].avatarColor = "#F8245B";
        }
        if (engine.state.players.length < 2) engine.joinPlayer("Max", "#1DC2E8", "M");
        if (engine.state.players.length < 3) engine.joinPlayer("Sina", "#FFC814", "S");
        if (typeof engine._commit === "function") engine._commit();
      }
      const toast = document.getElementById("toast");
      if (toast) toast.classList.add("hidden");
    });
    await page.waitForTimeout(400);

    // 4. Streamlined Lobby (host-menu.png)
    await capture("host-menu");

    const needsGameOrReveal = ["gameplay", "reveal"].some(shouldCapture);
    if (!needsGameOrReveal) return written;

    // Start game & stage realistic mid-game timeline
    await page.click("#btnLobbyStart");
    await page.waitForSelector("#viewGame:not(.hidden)", { timeout: 10000 });
    await page.waitForTimeout(300);

    await page.evaluate(() => {
      const engine = window.__shotEngine;
      const audio = window.__shotAudio;
      if (!engine || !engine.state) return;

      const p0 = engine.state.players[0];
      if (p0) {
        p0.name = "Lena";
        p0.avatarEmoji = "L";
        p0.avatarColor = "#F8245B";
        p0.bonusPoints = 3;
        p0.timeline = [
          { id: "shot_1", title: "Bohemian Rhapsody", artist: "Queen", year: 1975, eraLabel: "70er", eraHex: "#EA580C" },
          { id: "shot_2", title: "Purple Rain", artist: "Prince", year: 1984, eraLabel: "80er", eraHex: "#DB2777" },
          { id: "shot_3", title: "Smells Like Teen Spirit", artist: "Nirvana", year: 1991, eraLabel: "90er", eraHex: "#4F46E5" },
          { id: "shot_4", title: "Blinding Lights", artist: "The Weeknd", year: 2019, eraLabel: "2010er", eraHex: "#059669" }
        ];
      }

      engine.state.activePlayerIndex = 0;
      engine.state.roundNumber = 4;
      engine.state.phase = "TURN_ACTIVE";
      engine.state.settings.targetCards = 12;
      engine.state.settings.turnDurationSec = 30;
      engine.state.currentMysterySong = {
        id: "shot_m",
        title: "Mr. Brightside",
        artist: "The Killers",
        year: 2003,
        eraLabel: "2000er",
        eraHex: "#0284C7"
      };

      if (audio && audio.state) {
        audio.state.status = "PLAYING";
        audio.state.songId = "shot_m";
        audio.state.positionMs = 7000;
        audio.state.durationMs = 30000;
      }
      if (typeof engine.onAudioStartedPlaying === "function") {
        engine.onAudioStartedPlaying("shot_m");
      }
      engine.state.turnEndsAtMs = Date.now() + 23000;
      engine.state.turnDurationMs = 30000;
      if (typeof engine._commit === "function") engine._commit();
      if (window.TuneLineStaticApp && typeof window.TuneLineStaticApp.syncTopbarAndMenu === "function") {
        window.TuneLineStaticApp.syncTopbarAndMenu();
      }
      const toast = document.getElementById("toast");
      if (toast) toast.classList.add("hidden");
    });

    await page.waitForSelector('#timelineScroll .slot-btn[data-slot-index="3"]', { timeout: 5000 });
    await page.click('#timelineScroll .slot-btn[data-slot-index="3"]');
    await page.waitForSelector("#btnLockPlacement", { state: "visible", timeout: 5000 });
    await page.evaluate(() => {
      const toast = document.getElementById("toast");
      if (toast) toast.classList.add("hidden");
    });
    await page.waitForTimeout(350);

    // 5. Gameplay (gameplay.png)
    await capture("gameplay");

    // 6. Reveal Modal (reveal.png)
    if (shouldCapture("reveal")) {
      await page.click("#btnLockPlacement");
      await page.waitForSelector("#revealOverlay:not(.hidden)", { timeout: 5000 });
      await page.waitForTimeout(1050);
      await page.click("#btnBonusTitle");
      await page.waitForTimeout(150);
      await page.click("#btnBonusArtist");
      await page.waitForTimeout(350);
      await capture("reveal");
    }

    return written;
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    process.exit(0);
  }
  generateScreenshots(opts).catch((err) => {
    console.error(err && err.message ? err.message : err);
    process.exit(1);
  });
}
