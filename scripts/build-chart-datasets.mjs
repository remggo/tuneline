#!/usr/bin/env node
/**
 * Builds compact, offline-ready per-country Chart JSON datasets (`web/decks/charts/<cc>.json`)
 * directly from real Wikipedia Chart records (`de.wikipedia.org` & `en.wikipedia.org`).
 *
 * Output schema per file:
 *   { country: "DE", source: "wikipedia-charts", updatedAt: "YYYY-MM-DD", count: N, tracks: [[title, artist, year, peak], ...] }
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const wd = require("../web/static/wikidata-music.js");

const UA = "TuneLine/1.0 (https://tuneline.app; chart-dataset-builder)";
const OUT_DIR = path.resolve("web/decks/charts");
const CURRENT_YEAR = new Date().getFullYear();

const DEWIKI_COUNTRIES = [
  { code: "DE", parseRe: "DEU(?:-S)?" },
  { code: "AT", parseRe: "AUT(?:-S)?" },
  { code: "CH", parseRe: "CHE(?:-S)?" },
  { code: "GB", parseRe: "GBR(?:-S)?" },
  { code: "US", parseRe: "USA(?:-S)?" },
  { code: "FR", parseRe: "FRA(?:-S)?" },
  { code: "AU", parseRe: "AUS(?:-S)?" },
  { code: "SE", parseRe: "SWE(?:-S)?" }
];

const ENWIKI_COUNTRIES = [
  { code: "FR", wikiCode: "France", parseRe: "France" },
  { code: "AU", wikiCode: "Australia", parseRe: "Australia" },
  { code: "SE", wikiCode: "Sweden", parseRe: "Sweden" }
];

const DECADES = [1960, 1970, 1980, 1990, 2000, 2010, 2020];

async function fetchWikiJson(lang, params, retries = 2) {
  const qs = new URLSearchParams({ format: "json", ...params }).toString();
  const url = `https://${lang}.wikipedia.org/w/api.php?${qs}`;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, Accept: "application/json" }
      });
      if (!res.ok) {
        if (attempt < retries && (res.status === 429 || res.status >= 500)) {
          await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
          continue;
        }
        throw new Error(`HTTP ${res.status}`);
      }
      return await res.json();
    } catch (err) {
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  return null;
}

async function runPool(items, concurrency, worker) {
  const results = [];
  let idx = 0;
  async function next() {
    while (idx < items.length) {
      const cur = idx++;
      results[cur] = await worker(items[cur], cur);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => next()));
  return results;
}

function addTrack(map, title, artist, year, peak) {
  const cleanTitle = wd.cleanSongTitle(title);
  const cleanArtist = String(artist || "").replace(/\s+/g, " ").trim();
  const y = parseInt(String(year), 10);
  const r = parseInt(String(peak), 10);
  if (!cleanTitle || !cleanArtist) return;
  if (cleanTitle.length > 90 || cleanArtist.length > 80) return;
  if (/^\d+$/.test(cleanTitle) || wd.isRawQid(cleanTitle) || wd.isRawQid(cleanArtist)) return;
  if (!Number.isFinite(y) || y < 1955 || y > CURRENT_YEAR) return;
  if (!Number.isFinite(r) || r < 1 || r > 100) return;

  const key = wd.normalizeDedupKey(cleanArtist, cleanTitle);
  if (!key || key === "::") return;
  const existing = map.get(key);
  if (!existing || y < existing.year || (y === existing.year && r < existing.peak)) {
    map.set(key, { title: cleanTitle, artist: cleanArtist, year: y, peak: r });
  }
}

/**
 * 1. Harvest de.wikipedia.org song articles with `{{Infobox Song}}` + `{{Chartplatzierungen}}`.
 * Each article yields peak chart positions for DE, AT, CH, GB, and US simultaneously!
 */
async function harvestDeWiki(maps) {
  const jobs = [];
  for (const dec of DECADES) {
    const yp = `${String(dec).slice(0, 3)}[0-9]`;
    // Paginate up to 750 articles per decade (15 x 50)
    const maxPages = dec === 1960 ? 6 : dec === 2020 ? 10 : 14;
    for (let pageIdx = 0; pageIdx < maxPages; pageIdx++) {
      jobs.push({
        decade: dec,
        offset: pageIdx * 50,
        gsrsearch: `hastemplate:"Infobox Song" hastemplate:"Chartplatzierungen" insource:/Veröffentlichung[^\\n]*${yp}/`
      });
    }
  }

  console.log(`[dewiki] Running ${jobs.length} paginated search queries across 1960s-2020s...`);
  let totalPagesSeen = 0;

  await runPool(jobs, 6, async (job) => {
    try {
      const data = await fetchWikiJson("de", {
        action: "query",
        generator: "search",
        gsrsearch: job.gsrsearch,
        gsrlimit: "50",
        gsroffset: String(job.offset),
        prop: "revisions",
        rvprop: "content",
        rvslots: "main"
      });
      const pages = Object.values((data && data.query && data.query.pages) || {});
      totalPagesSeen += pages.length;
      for (const page of pages) {
        for (const c of DEWIKI_COUNTRIES) {
          const parsed = wd.parseDeWikiChartPage(page, c);
          if (parsed) {
            addTrack(maps[c.code], parsed.title, parsed.artist, parsed.year, parsed.chartRank);
          }
        }
      }
    } catch (err) {
      // Non-fatal skip for single offset
    }
  });

  console.log(`[dewiki] Processed ${totalPagesSeen} song pages.`);
}

/**
 * 2. Harvest Billboard Year-End Hot 100 singles of 1960..2025 from en.wikipedia.org
 * (exact ranked #1..#100 for every year -> enriches US massively!).
 */
async function harvestBillboardYearEnd(usMap) {
  const years = [];
  for (let y = 1960; y <= Math.min(2025, CURRENT_YEAR); y++) years.push(y);

  // Fetch 10 years per query using action=query&titles=...
  const batches = [];
  for (let i = 0; i < years.length; i += 10) {
    batches.push(years.slice(i, i + 10));
  }

  console.log(`[billboard] Fetching ${years.length} Billboard Year-End Hot 100 pages (${batches.length} batches)...`);

  await runPool(batches, 4, async (yrBatch) => {
    const titles = yrBatch.map((y) => `Billboard Year-End Hot 100 singles of ${y}`).join("|");
    try {
      const data = await fetchWikiJson("en", {
        action: "query",
        titles,
        prop: "revisions",
        rvprop: "content",
        rvslots: "main"
      });
      const pages = Object.values((data && data.query && data.query.pages) || {});
      for (const page of pages) {
        const yMatch = String(page.title || "").match(/\b(19\d{2}|20\d{2})\b/);
        if (!yMatch) continue;
        const year = parseInt(yMatch[1], 10);
        const wt = page.revisions && page.revisions[0] && page.revisions[0].slots && page.revisions[0].slots.main
          ? String(page.revisions[0].slots.main["*"] || "")
          : "";
        if (!wt) continue;

        // Parse standard wikitext table rows: |- \n | 1 \n | "Title" \n | Artist
        const rows = wt.split(/\n\|-/);
        for (const row of rows) {
          const cells = [];
          const lines = row.split("\n");
          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith("|") || line.startsWith("|}")) continue;
            const body = line.slice(1);
            // Split inline `||` cells
            for (const part of body.split("||")) {
              // Drop table cell attribute prefixes like `style="..." |` or `scope="row" |`
              const attrIdx = part.indexOf("|");
              const cleaned = (attrIdx > 0 && /=/.test(part.slice(0, attrIdx)) && !part.slice(0, attrIdx).includes("[["))
                ? part.slice(attrIdx + 1)
                : part;
              cells.push(cleaned.trim());
            }
          }
          if (cells.length < 3) continue;
          const rankNum = parseInt(wd.stripWikitext(cells[0]), 10);
          if (!Number.isFinite(rankNum) || rankNum < 1 || rankNum > 100) continue;
          const title = wd.stripWikitext(cells[1]);
          const artist = wd.stripWikitext(cells[2]);
          if (title && artist) {
            addTrack(usMap, title, artist, year, rankNum);
          }
        }
      }
    } catch (_) {}
  });
}

/**
 * 3. Harvest en.wikipedia.org `{{Single chart|<Country>|<RANK>}}` for FR, AU, SE.
 */
async function harvestEnWikiCountries(maps) {
  const jobs = [];
  for (const c of ENWIKI_COUNTRIES) {
    for (const dec of DECADES) {
      const yp = `${String(dec).slice(0, 3)}[0-9]`;
      const maxPages = dec === 1960 ? 2 : dec === 1970 ? 4 : 10;
      for (let pageIdx = 0; pageIdx < maxPages; pageIdx++) {
        jobs.push({
          country: c,
          offset: pageIdx * 50,
          gsrsearch: `hastemplate:"Infobox song" insource:/\\{\\{[Ss]ingle[ _]chart\\|${c.wikiCode}\\|([1-9]|[1-9][0-9]|100)[\\|\\}]/i insource:/[Rr]eleased[^\\n]*${yp}/i`
        });
      }
    }
  }

  console.log(`[enwiki] Running ${jobs.length} paginated chart queries for FR, AU, SE...`);
  await runPool(jobs, 6, async (job) => {
    try {
      const data = await fetchWikiJson("en", {
        action: "query",
        generator: "search",
        gsrsearch: job.gsrsearch,
        gsrlimit: "50",
        gsroffset: String(job.offset),
        prop: "revisions",
        rvprop: "content",
        rvslots: "main"
      });
      const pages = Object.values((data && data.query && data.query.pages) || {});
      for (const page of pages) {
        const parsed = wd.parseEnWikiChartPage(page, job.country);
        if (parsed) {
          addTrack(maps[job.country.code], parsed.title, parsed.artist, parsed.year, parsed.chartRank);
        }
      }
    } catch (_) {}
  });
}

async function main() {
  const t0 = Date.now();
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const maps = {
    DE: new Map(),
    AT: new Map(),
    CH: new Map(),
    GB: new Map(),
    US: new Map(),
    FR: new Map(),
    AU: new Map(),
    SE: new Map()
  };

  await Promise.all([
    harvestDeWiki(maps),
    harvestBillboardYearEnd(maps.US),
    harvestEnWikiCountries(maps)
  ]);

  const today = new Date().toISOString().slice(0, 10);
  for (const [code, map] of Object.entries(maps)) {
    const tracks = Array.from(map.values())
      .sort((a, b) => (a.peak - b.peak) || (b.year - a.year) || a.title.localeCompare(b.title))
      .map((t) => [t.title, t.artist, t.year, t.peak]);

    const payload = {
      country: code,
      source: "wikipedia-charts",
      updatedAt: today,
      count: tracks.length,
      tracks
    };
    const outPath = path.join(OUT_DIR, `${code.toLowerCase()}.json`);
    const jsonText = JSON.stringify(payload);
    fs.writeFileSync(outPath, jsonText, "utf8");

    const top10 = tracks.filter((t) => t[3] <= 10).length;
    const top30 = tracks.filter((t) => t[3] <= 30).length;
    console.log(
      `Wrote ${path.relative(process.cwd(), outPath)}: ${tracks.length} tracks ` +
      `(Top10: ${top10}, Top30: ${top30}, Top100: ${tracks.length}) — ${(jsonText.length / 1024).toFixed(1)} KB`
    );
  }
  console.log(`Done in ${((Date.now() - t0) / 1000).toFixed(1)}s.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
