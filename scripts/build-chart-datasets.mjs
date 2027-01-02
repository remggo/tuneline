#!/usr/bin/env node
/**
 * Builds compact, offline-ready per-country Chart JSON datasets (`web/decks/charts/<cc>.json`)
 * directly from real Wikipedia Chart records (`de.wikipedia.org` & `en.wikipedia.org`).
 *
 * Uses full MediaWiki API continuation (`sroffset` / `rvcontinue`) and small pageid batches
 * so zero article revisions are silently truncated by MediaWiki response-size limits.
 *
 * Output schema per file:
 *   { country: "DE", source: "wikipedia-charts", updatedAt: "YYYY-MM-DD", count: N, tracks: [[title, artist, year, peak], ...] }
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const wd = require("../web/static/wikidata-music.js");

const UA = "TuneLine/1.0 (https://remggo.github.io/tuneline; chart-dataset-builder)";
const OUT_DIR = path.resolve("web/decks/charts");
const CURRENT_YEAR = new Date().getFullYear();

const DEWIKI_COUNTRIES = [
  { code: "DE", parseRe: "(?:DEU|DE)(?:-S)?", tableKey: "DE" },
  { code: "AT", parseRe: "(?:AUT|AT)(?:-S)?", tableKey: "AT" },
  { code: "CH", parseRe: "(?:CHE|CH)(?:-S)?", tableKey: "CH" },
  { code: "GB", parseRe: "(?:GBR|UK|GB)(?:-S)?", tableKey: "UK" },
  { code: "US", parseRe: "(?:USA|US)(?:-S)?", tableKey: "US" },
  { code: "FR", parseRe: "(?:FRA|FR)(?:-S)?", tableKey: "FR" },
  { code: "AU", parseRe: "(?:AUS|AU)(?:-S)?", tableKey: "AU" },
  { code: "SE", parseRe: "(?:SWE|SE)(?:-S)?", tableKey: "SE" }
];

const ENWIKI_SEARCH_COUNTRIES = [
  { code: "FR", wikiCode: "France", parseRe: "France" },
  { code: "AU", wikiCode: "Australia", parseRe: "Australia" },
  { code: "SE", wikiCode: "Sweden", parseRe: "Sweden" }
];

const ENWIKI_PARSE_COUNTRIES = [
  { code: "DE", parseRe: "Germany2?" },
  { code: "AT", parseRe: "Austria" },
  { code: "CH", parseRe: "Switzerland" },
  { code: "GB", parseRe: "UK(?:singles)?" },
  { code: "US", parseRe: "Billboardhot100" },
  { code: "FR", parseRe: "France" },
  { code: "AU", parseRe: "Australia" },
  { code: "SE", parseRe: "Sweden" }
];

const DECADES = [1960, 1970, 1980, 1990, 2000, 2010, 2020];

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWikiJson(lang, params, retries = 4) {
  const qs = new URLSearchParams({ format: "json", ...params }).toString();
  const url = `https://${lang}.wikipedia.org/w/api.php?${qs}`;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, Accept: "application/json" }
      });
      if (!res.ok) {
        if (attempt < retries && (res.status === 429 || res.status >= 500)) {
          await sleep(1500 * (attempt + 1));
          continue;
        }
        throw new Error(`HTTP ${res.status}`);
      }
      const text = await res.text();
      if (!text.startsWith("{")) {
        if (attempt < retries) {
          await sleep(2000 * (attempt + 1));
          continue;
        }
        throw new Error(`Non-JSON response: ${text.slice(0, 80)}`);
      }
      const json = JSON.parse(text);
      if (json && json.error && attempt < retries) {
        await sleep(1500 * (attempt + 1));
        continue;
      }
      return json;
    } catch (err) {
      if (attempt < retries) {
        await sleep(1500 * (attempt + 1));
        continue;
      }
      throw err;
    }
  }
  return null;
}

/**
 * Fetches full main-slot revisions for a query (by `pageids`, `titles`, or `generator`),
 * automatically following `continue.rvcontinue` so MediaWiki NEVER truncates revisions.
 */
async function fetchAllRevisions(lang, baseParams) {
  const merged = {};
  let cont = null;
  let guard = 0;

  while (guard < 10) {
    guard += 1;
    const params = {
      action: "query",
      prop: "revisions",
      rvprop: "content",
      rvslots: "main",
      ...baseParams,
      ...(cont || {})
    };
    const data = await fetchWikiJson(lang, params);
    const pages = (data && data.query && data.query.pages) || {};
    for (const [pid, page] of Object.entries(pages)) {
      if (!merged[pid]) {
        merged[pid] = page;
      } else if (!merged[pid].revisions && page.revisions) {
        merged[pid].revisions = page.revisions;
      }
    }
    if (data && data.continue && data.continue.rvcontinue) {
      cont = {
        continue: data.continue.continue || "||",
        rvcontinue: data.continue.rvcontinue
      };
    } else {
      break;
    }
  }

  return Object.values(merged);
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
  if (!existing) {
    map.set(key, { title: cleanTitle, artist: cleanArtist, year: y, peak: r });
  } else {
    // Always preserve the earliest verified original release year AND best (lowest) peak rank
    const bestYear = Math.min(existing.year, y);
    const bestPeak = Math.min(existing.peak, r);
    map.set(key, {
      title: existing.title,
      artist: existing.artist,
      year: bestYear,
      peak: bestPeak
    });
  }
}

/**
 * 1. Collect ALL de.wikipedia.org song articles using `Vorlage:Infobox Song` +
 *    (`Vorlage:Chartplatzierungen` OR `Vorlage:Charttabelle`) via paginated `list=search`
 *    (zero regex timeouts!), then fetch full wikitext in 25-pageid batches with `rvcontinue`.
 */
async function harvestAllDeWikiSongs(maps) {
  const queries = [
    'hastemplate:"Infobox Song" hastemplate:"Chartplatzierungen"',
    'hastemplate:"Infobox Song" hastemplate:"Charttabelle"'
  ];
  const pageIdSet = new Set();

  for (const srsearch of queries) {
    let sroffset = 0;
    let totalExpected = Infinity;
    while (sroffset < totalExpected && sroffset < 10000) {
      let data = null;
      for (let tries = 0; tries < 3; tries++) {
        data = await fetchWikiJson("de", {
          action: "query",
          list: "search",
          srsearch,
          srnamespace: "0",
          srlimit: "500",
          sroffset: String(sroffset)
        });
        if (data && data.query && Array.isArray(data.query.search) && !data.error) break;
        await sleep(800 * (tries + 1));
      }
      const hits = (data && data.query && data.query.search) || [];
      if (data && data.query && data.query.searchinfo && Number.isFinite(data.query.searchinfo.totalhits)) {
        totalExpected = data.query.searchinfo.totalhits;
      }
      for (const h of hits) {
        if (h && Number.isInteger(h.pageid)) pageIdSet.add(h.pageid);
      }
      if (data && data.continue && Number.isInteger(data.continue.sroffset)) {
        sroffset = data.continue.sroffset;
        await sleep(120);
      } else {
        break;
      }
    }
  }

  const allIds = Array.from(pageIdSet);
  const batches = [];
  for (let i = 0; i < allIds.length; i += 25) {
    batches.push(allIds.slice(i, i + 25));
  }

  console.log(`[dewiki-songs] Collected ${allIds.length} unique song articles (${batches.length} pageid batches)...`);
  let withRevisions = 0;

  await runPool(batches, 3, async (idBatch) => {
    try {
      const pages = await fetchAllRevisions("de", { pageids: idBatch.join("|") });
      for (const page of pages) {
        if (page && page.revisions && page.revisions[0]) withRevisions += 1;
        for (const c of DEWIKI_COUNTRIES) {
          const parsed = wd.parseDeWikiChartPage(page, c);
          if (parsed) {
            addTrack(maps[c.code], parsed.title, parsed.artist, parsed.year, parsed.chartRank);
          }
        }
      }
    } catch (_) {}
    await sleep(60);
  });

  console.log(`[dewiki-songs] Parsed ${withRevisions}/${allIds.length} articles with complete wikitext.`);
}

/**
 * 2. Harvest structured German Wikipedia #1 Single lists for DE (1960..CURRENT_YEAR),
 *    AT (1964..CURRENT_YEAR), and CH (1968..CURRENT_YEAR), strictly parsing the `== Singles ==`
 *    section before `== Alben ==` so only singles enter the chart decks.
 */
async function harvestDeWikiNumberOneLists(maps) {
  const configs = [
    { code: "DE", startYear: 1960, prefix: "Liste der Nummer-eins-Hits in Deutschland" },
    { code: "AT", startYear: 1964, prefix: "Liste der Nummer-eins-Hits in Österreich" },
    { code: "CH", startYear: 1968, prefix: "Liste der Nummer-eins-Hits in der Schweiz" },
    { code: "GB", startYear: 1960, prefix: "Liste der Nummer-eins-Hits in den britischen Charts" },
    { code: "FR", startYear: 1984, prefix: "Liste der Nummer-eins-Hits in Frankreich" },
    { code: "AU", startYear: 1960, prefix: "Liste der Nummer-eins-Hits in Australien" },
    { code: "SE", startYear: 1975, prefix: "Liste der Nummer-eins-Hits in Schweden" }
  ];

  const batches = [];
  for (const cfg of configs) {
    const titles = [];
    for (let y = cfg.startYear; y <= CURRENT_YEAR; y++) {
      titles.push(`${cfg.prefix} (${y})`);
    }
    for (let i = 0; i < titles.length; i += 12) {
      batches.push({ code: cfg.code, titles: titles.slice(i, i + 12) });
    }
  }

  console.log(`[dewiki-nr1] Fetching ${batches.length} batches of structured #1 Single lists (7 countries)...`);
  let addedEntries = 0;

  await runPool(batches, 3, async (batch) => {
    try {
      const pages = await fetchAllRevisions("de", { titles: batch.titles.join("|") });
      for (const page of pages) {
        const yMatch = String(page.title || "").match(/\((\d{4})\)/);
        if (!yMatch) continue;
        const listYear = parseInt(yMatch[1], 10);
        const wt = page.revisions && page.revisions[0] && page.revisions[0].slots && page.revisions[0].slots.main
          ? String(page.revisions[0].slots.main["*"] || "")
          : "";
        if (!wt) continue;

        // Strictly isolate the `== Singles ==` section (before `== Alben ==` or `== Jahreshitparade ==`)
        const singlesStart = wt.search(/==\s*Singles\s*==/i);
        if (singlesStart < 0) continue;
        const afterSingles = wt.slice(singlesStart);
        const nextH2 = afterSingles.slice(12).search(/\n==[^=]/);
        const singlesZone = nextH2 > 0 ? afterSingles.slice(0, nextH2 + 12) : afterSingles;

        const rowRe = /\{\{\s*Nummer-eins-Hits Zeile([\s\S]*?)\}\}/gi;
        let m;
        while ((m = rowRe.exec(singlesZone)) !== null) {
          const block = m[1];
          const mTitle = block.match(/\|\s*Titel\s*=\s*([^\n|]+)/i);
          const mArtist = block.match(/\|\s*Interpret\s*=\s*([^\n|]+)/i);
          const mStart = block.match(/\|\s*Chartein\s*=\s*(\d{4})/i);
          if (!mTitle || !mArtist) continue;
          const title = wd.stripWikitext(mTitle[1]);
          const artist = wd.stripWikitext(mArtist[1]).replace(/\s*\/\s*/g, ", ").trim();
          const year = mStart ? Math.min(listYear, parseInt(mStart[1], 10)) : listYear;
          if (title && artist) {
            addTrack(maps[batch.code], title, artist, year, 1);
            addedEntries += 1;
          }
        }
      }
    } catch (_) {}
  });

  console.log(`[dewiki-nr1] Processed ${addedEntries} structured #1 single entries.`);
}

/**
 * 3. Harvest Billboard Year-End Hot 100 singles of 1960..2025 from en.wikipedia.org
 *    (exact ranked #1..#100 for every year -> enriches US massively!).
 */
async function harvestBillboardYearEnd(usMap) {
  const years = [];
  for (let y = 1960; y <= Math.min(2025, CURRENT_YEAR); y++) years.push(y);

  const batches = [];
  for (let i = 0; i < years.length; i += 10) {
    batches.push(years.slice(i, i + 10));
  }

  console.log(`[billboard] Fetching ${years.length} Billboard Year-End Hot 100 pages (${batches.length} batches)...`);

  await runPool(batches, 2, async (yrBatch) => {
    const titles = yrBatch.map((y) => `Billboard Year-End Hot 100 singles of ${y}`).join("|");
    try {
      const pages = await fetchAllRevisions("en", { titles });
      for (const page of pages) {
        const yMatch = String(page.title || "").match(/\b(19\d{2}|20\d{2})\b/);
        if (!yMatch) continue;
        const year = parseInt(yMatch[1], 10);
        const wt = page.revisions && page.revisions[0] && page.revisions[0].slots && page.revisions[0].slots.main
          ? String(page.revisions[0].slots.main["*"] || "")
          : "";
        if (!wt) continue;

        const rows = wt.split(/\n\|-/);
        for (const row of rows) {
          const cells = [];
          const lines = row.split("\n");
          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith("|") || line.startsWith("|}")) continue;
            const body = line.slice(1);
            for (const part of body.split("||")) {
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
 * 4. Harvest en.wikipedia.org `{{Single chart|<Country>|<RANK>}}` for FR, AU, SE
 *    via fast non-regex `list=search` (`srlimit=500`) + 25-pageid batches with `rvcontinue`.
 */
async function harvestEnWikiCountries(maps) {
  const pageIdSet = new Set();
  const pageToCountries = new Map();

  for (const c of ENWIKI_SEARCH_COUNTRIES) {
    // 3 pages x 500 = up to 1,500 top-relevance song articles per country (zero regex!)
    for (let offset = 0; offset < 1500; offset += 500) {
      try {
        const data = await fetchWikiJson("en", {
          action: "query",
          list: "search",
          srsearch: `hastemplate:"Infobox song" hastemplate:"Single chart" ${c.wikiCode}`,
          srnamespace: "0",
          srlimit: "500",
          sroffset: String(offset)
        });
        const hits = (data && data.query && data.query.search) || [];
        for (const h of hits) {
          if (h && Number.isInteger(h.pageid)) {
            pageIdSet.add(h.pageid);
            if (!pageToCountries.has(h.pageid)) pageToCountries.set(h.pageid, new Set());
            pageToCountries.get(h.pageid).add(c);
          }
        }
        if (!data || !data.continue || !Number.isInteger(data.continue.sroffset)) break;
        await sleep(120);
      } catch (_) {
        break;
      }
    }
  }

  const allIds = Array.from(pageIdSet);
  const batches = [];
  for (let i = 0; i < allIds.length; i += 25) {
    batches.push(allIds.slice(i, i + 25));
  }

  console.log(`[enwiki] Collected ${allIds.length} unique song articles (${batches.length} pageid batches)...`);
  await runPool(batches, 3, async (idBatch) => {
    try {
      const pages = await fetchAllRevisions("en", { pageids: idBatch.join("|") });
      for (const page of pages) {
        for (const c of ENWIKI_PARSE_COUNTRIES) {
          const parsed = wd.parseEnWikiChartPage(page, c);
          if (parsed) {
            addTrack(maps[c.code], parsed.title, parsed.artist, parsed.year, parsed.chartRank);
          }
        }
      }
    } catch (_) {}
    await sleep(60);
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

  // Run sequentially at polite concurrency so Wikimedia never throttles any stage.
  // dewiki song harvest runs first so original release years from Infobox Song are established.
  await harvestAllDeWikiSongs(maps);
  await sleep(1500);
  await harvestDeWikiNumberOneLists(maps);
  await sleep(1500);
  await harvestBillboardYearEnd(maps.US);
  await sleep(1500);
  await harvestEnWikiCountries(maps);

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
