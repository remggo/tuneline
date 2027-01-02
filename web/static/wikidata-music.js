/**
 * TuneLine Dynamic Playlists Service (Live-Generator via Wikidata SPARQL & Wikipedia Charts).
 *
 * Strict Architecture Principle:
 * - Game Truth (song title, artist, original first-release year) comes EXCLUSIVELY from Wikidata / Wikipedia.
 * - Audio previews are resolved later by the existing unchanged TuneLineAudio pipeline.
 * - Remaster Protection: audio API album/remaster years MUST NEVER overwrite `song.year`.
 * - Zero CORS preflight on public endpoints (`?format=json` / `?origin=*` with no custom headers),
 *   plus automatic local-server passthrough when running inside the TuneLine Android WebView.
 */
(function (root) {
  "use strict";

  const WIKIDATA_SPARQL_ENDPOINT = "https://query.wikidata.org/sparql";
  const DE_WIKI_API_ENDPOINT = "https://de.wikipedia.org/w/api.php";
  const EN_WIKI_API_ENDPOINT = "https://en.wikipedia.org/w/api.php";
  const CHART_DATASET_BASE_PATH = "./decks/charts";
  const REQUEST_TIMEOUT_MS = 16000;
  const MIN_VALID_SONGS = 15;
  const RETRY_THRESHOLD_SONGS = 25;
  const MAX_SONGS_PER_ARTIST = 3;
  const MAX_CHART_SONGS_PER_ARTIST = 4;
  const MAX_SELECTED_GENRES = 5;
  const MAX_PERSISTED_LAST_DECK_SONGS = 400;
  const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
  const CATEGORIES_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
  const CACHE_KEY_PREFIX = "tuneline_wd_music_v2_";
  const CATEGORIES_CACHE_KEY = "tuneline_wd_categories_v1";
  const LAST_DYNAMIC_DECK_KEY = "tuneline_wd_last_active_deck_v1";

  const THEMES = [
    {
      id: "all",
      label: "Mega-Hits",
      clauses: "?song wdt:P31 wd:Q134556 .",
      isNiche: false
    },
    {
      id: "charts",
      label: "Chart-Hits",
      clauses: "",
      isCharts: true,
      isNiche: false
    },
    {
      id: "pop",
      label: "Pop",
      qid: "Q37073",
      clauses: "?song wdt:P31 wd:Q134556 .\n  ?song wdt:P136 wd:Q37073 .",
      isNiche: false
    },
    {
      id: "rock",
      label: "Rock",
      qid: "Q11399",
      clauses: "?song wdt:P31 wd:Q134556 .\n  ?song wdt:P136 wd:Q11399 .",
      isNiche: false
    },
    {
      id: "hiphop",
      label: "Hip-Hop",
      qid: "Q11401",
      clauses: "?song wdt:P31 wd:Q134556 .\n  ?song wdt:P136 wd:Q11401 .",
      isNiche: false
    },
    {
      id: "electronic",
      label: "Electronic",
      qid: "Q9778",
      clauses: "?song wdt:P31 wd:Q134556 .\n  ?song wdt:P136 wd:Q9778 .",
      isNiche: false
    },
    {
      id: "german",
      label: "Deutsch",
      clauses: "?song wdt:P31 wd:Q134556 .\n  ?song wdt:P407 wd:Q188 .",
      isNiche: true
    },
    {
      id: "esc",
      label: "Eurovision",
      clauses: "?song wdt:P31 wd:Q63481999 .",
      isNiche: true
    }
  ];

  const BUILTIN_GENRE_QIDS = new Set([
    "Q37073",  // Pop
    "Q11399",  // Rock
    "Q11401",  // Hip-Hop
    "Q9778",   // Electronic
    "Q638",    // Music (too generic)
    "Q188451", // Music genre (meta)
    // Non-single / classical / liturgical / poetic forms that rarely have pop singles
    "Q1344",   // Opera
    "Q9730",   // Classical music
    "Q9734",   // Symphony
    "Q484692", // Hymn / Anthem
    "Q165494", // Adhan
    "Q131510", // Mantra
    "Q193605", // Lullaby
    "Q281111", // Ghazal
    "Q2743",   // Musical theatre
    "Q235858", // Volksmusik
    "Q9764",   // Flamenco
    "Q11403",  // Samba
    "Q6010"    // Rap (covered by Hip-Hop)
  ]);

  const THEME_MAP = Object.create(null);
  THEMES.forEach((t) => { THEME_MAP[t.id] = t; });

  // Dynamic genres fetched live from Wikidata (keyed by "genre_Q12345")
  const DYNAMIC_CATEGORY_MAP = Object.create(null);
  let dynamicCategoriesList = [];

  const CHART_COUNTRIES = [
    { code: "DE", label: "Deutschland", shortLabel: "DE", source: "dewiki", wikiCode: "(DEU|DE)(-S)?", parseRe: "(?:DEU|DE)(?:-S)?", tableKey: "DE" },
    { code: "AT", label: "Österreich", shortLabel: "AT", source: "dewiki", wikiCode: "(AUT|AT)(-S)?", parseRe: "(?:AUT|AT)(?:-S)?", tableKey: "AT" },
    { code: "CH", label: "Schweiz", shortLabel: "CH", source: "dewiki", wikiCode: "(CHE|CH)(-S)?", parseRe: "(?:CHE|CH)(?:-S)?", tableKey: "CH" },
    { code: "GB", label: "UK", shortLabel: "UK", source: "dewiki", wikiCode: "(GBR|UK|GB)(-S)?", parseRe: "(?:GBR|UK|GB)(?:-S)?", tableKey: "UK" },
    { code: "US", label: "USA", shortLabel: "USA", source: "dewiki", wikiCode: "(USA|US)(-S)?", parseRe: "(?:USA|US)(?:-S)?", tableKey: "US" },
    { code: "FR", label: "Frankreich", shortLabel: "FR", source: "enwiki", wikiCode: "France", parseRe: "France", tableKey: "FR" },
    { code: "AU", label: "Australien", shortLabel: "AU", source: "enwiki", wikiCode: "Australia", parseRe: "Australia", tableKey: "AU" },
    { code: "SE", label: "Schweden", shortLabel: "SE", source: "enwiki", wikiCode: "Sweden", parseRe: "Sweden", tableKey: "SE" }
  ];

  const CHART_COUNTRY_MAP = Object.create(null);
  CHART_COUNTRIES.forEach((c) => { CHART_COUNTRY_MAP[c.code] = c; });

  const DECADES = [
    { key: 1960, label: "60er" },
    { key: 1970, label: "70er" },
    { key: 1980, label: "80er" },
    { key: 1990, label: "90er" },
    { key: 2000, label: "2000er" },
    { key: 2010, label: "2010er" },
    { key: 2020, label: "2020er" }
  ];

  const VALID_DECADE_SET = new Set(DECADES.map((d) => d.key));

  const DIFFICULTIES = [
    {
      id: "party",
      label: "Party-Hits",
      helper: "Nur weltweit bekannte Klassiker",
      minSitelinks: 15,
      nicheMinSitelinks: 4
    },
    {
      id: "standard",
      label: "Standard",
      helper: "Gute Mischung aus Hits & Favoriten",
      minSitelinks: 7,
      nicheMinSitelinks: 2
    },
    {
      id: "expert",
      label: "Kenner",
      helper: "Auch tiefere Perlen für Musik-Profis",
      minSitelinks: 2,
      nicheMinSitelinks: 1
    }
  ];

  const CHART_DIFFICULTIES = [
    {
      id: "party",
      label: "Top 10",
      badge: "Leicht",
      maxRank: 10,
      helper: "Leicht · Nur die größten Top-10-Hits"
    },
    {
      id: "standard",
      label: "Top 30",
      badge: "Normal",
      maxRank: 30,
      helper: "Normal · Bekannte Top-30-Charterfolge"
    },
    {
      id: "expert",
      label: "Top 100",
      badge: "Schwer",
      maxRank: 100,
      helper: "Schwer · Alle Top-100-Chart-Hits inkl. Geheimtipps"
    }
  ];

  const DIFFICULTY_MAP = Object.create(null);
  DIFFICULTIES.forEach((d) => { DIFFICULTY_MAP[d.id] = d; });

  const CHART_DIFFICULTY_MAP = Object.create(null);
  CHART_DIFFICULTIES.forEach((d) => { CHART_DIFFICULTY_MAP[d.id] = d; });

  function eraHexForYear(year) {
    if (year < 1950) return "#E06D53";
    if (year < 1960) return "#00B894";
    if (year < 1970) return "#F59E0B";
    if (year < 1980) return "#F97316";
    if (year < 1990) return "#EC4899";
    if (year < 2000) return "#6366F1";
    if (year < 2010) return "#0EA5E9";
    if (year < 2020) return "#10B981";
    return "#8B5CF6";
  }

  function eraLabelForYear(year) {
    if (year < 1950) return "30er/40er";
    if (year < 1960) return "50er";
    if (year < 1970) return "60er";
    if (year < 1980) return "70er";
    if (year < 1990) return "80er";
    if (year < 2000) return "90er";
    if (year < 2010) return "2000er";
    if (year < 2020) return "2010er";
    return "2020er";
  }

  function isDynamicThemeId(value) {
    return /^genre_Q\d+$/i.test(String(value || "").trim());
  }

  function extractDynamicGenreQid(themeId) {
    const m = String(themeId || "").trim().match(/^genre_(Q\d+)$/i);
    return m ? m[1].toUpperCase() : null;
  }

  function defaultFilters() {
    return {
      theme: "all",
      themes: ["all"],
      country: "DE",
      decades: [],
      difficulty: "party"
    };
  }

  function normalizeTheme(raw) {
    const s = String(raw || "all").trim();
    const low = s.toLowerCase();
    if (THEME_MAP[low]) return low;
    const dynQid = extractDynamicGenreQid(s);
    if (dynQid) return `genre_${dynQid}`;
    return "all";
  }

  function isExclusiveTheme(themeId) {
    const id = normalizeTheme(themeId);
    return id === "all" || id === "charts";
  }

  function normalizeThemes(rawThemes, rawFallbackTheme) {
    const source = Array.isArray(rawThemes) && rawThemes.length > 0
      ? rawThemes
      : (rawFallbackTheme != null ? [rawFallbackTheme] : ["all"]);
    const normalized = [];
    const seen = new Set();
    let hasCharts = false;

    for (const item of source) {
      const id = normalizeTheme(item);
      if (id === "charts") {
        hasCharts = true;
        continue;
      }
      if (id === "all") continue;
      if (!seen.has(id)) {
        seen.add(id);
        normalized.push(id);
      }
    }

    if (normalized.length > 0) {
      normalized.sort();
      return normalized.slice(0, MAX_SELECTED_GENRES);
    }
    return hasCharts ? ["charts"] : ["all"];
  }

  function normalizeCountry(raw) {
    const code = String(raw || "DE").trim().toUpperCase();
    return CHART_COUNTRY_MAP[code] ? code : "DE";
  }

  function normalizeDifficulty(raw) {
    const key = String(raw || "party").trim().toLowerCase();
    return DIFFICULTY_MAP[key] ? key : "party";
  }

  function normalizeDecades(raw) {
    if (!raw || raw === "all") return [];
    const arr = Array.isArray(raw) ? raw : [raw];
    const clean = [];
    const seen = new Set();
    for (const item of arr) {
      const n = Number(item);
      if (VALID_DECADE_SET.has(n) && !seen.has(n)) {
        seen.add(n);
        clean.push(n);
      }
    }
    clean.sort((a, b) => a - b);
    return clean;
  }

  function normalizeThemeLabels(rawLabels, singleTheme, singleLabel) {
    const map = {};
    if (rawLabels && typeof rawLabels === "object") {
      for (const key of Object.keys(rawLabels)) {
        const normKey = normalizeTheme(key);
        const val = typeof rawLabels[key] === "string" ? rawLabels[key].trim().slice(0, 48) : "";
        if (val && normKey !== "all" && normKey !== "charts") {
          map[normKey] = val;
        }
      }
    }
    if (typeof singleLabel === "string" && singleLabel.trim()) {
      const normSingle = normalizeTheme(singleTheme);
      if (normSingle !== "all" && normSingle !== "charts") {
        map[normSingle] = singleLabel.trim().slice(0, 48);
      }
    }
    return map;
  }

  function normalizeFilters(raw) {
    const f = raw && typeof raw === "object" ? raw : {};
    const themes = normalizeThemes(f.themes, f.theme);
    const primaryTheme = themes[0];
    const themeLabels = normalizeThemeLabels(f.themeLabels, f.theme, f.themeLabel);
    const out = {
      theme: primaryTheme,
      themes,
      country: normalizeCountry(f.country),
      decades: normalizeDecades(f.decades),
      difficulty: normalizeDifficulty(f.difficulty)
    };
    if (Object.keys(themeLabels).length > 0) {
      out.themeLabels = themeLabels;
      if (themeLabels[primaryTheme]) {
        out.themeLabel = themeLabels[primaryTheme];
      }
    }
    return out;
  }

  function registerDynamicCategories(categories) {
    const list = Array.isArray(categories) ? categories : [];
    const clean = [];
    const seenQids = new Set(BUILTIN_GENRE_QIDS);
    const seenLabels = new Set(THEMES.map((t) => normalizeTextKey(t.label)));

    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const qid = String(item.qid || extractDynamicGenreQid(item.id) || "").trim().toUpperCase();
      if (!/^Q\d+$/.test(qid) || seenQids.has(qid)) continue;
      const label = formatGenreDisplayLabel(item.label);
      if (!label || isRawQid(label)) continue;
      const labelKey = normalizeTextKey(label);
      if (!labelKey || seenLabels.has(labelKey)) continue;
      seenQids.add(qid);
      seenLabels.add(labelKey);
      const id = `genre_${qid}`;
      const entry = {
        id,
        qid,
        label,
        count: Number(item.count) || 0,
        clauses: `?song wdt:P31 wd:Q134556 .\n  ?song wdt:P136 wd:${qid} .`,
        isDynamicCategory: true,
        isNiche: true
      };
      DYNAMIC_CATEGORY_MAP[id] = entry;
      clean.push(entry);
    }
    dynamicCategoriesList = clean;
    return clean.slice();
  }

  function getDynamicCategories() {
    if (dynamicCategoriesList.length === 0) {
      const cached = readCachedCategories();
      if (cached && cached.length > 0) {
        registerDynamicCategories(cached);
      }
    }
    return dynamicCategoriesList.slice();
  }

  function getAllThemes() {
    return THEMES.concat(getDynamicCategories());
  }

  function getThemeMeta(themeId, fallbackLabel) {
    const id = normalizeTheme(themeId);
    if (THEME_MAP[id]) return THEME_MAP[id];
    if (DYNAMIC_CATEGORY_MAP[id]) return DYNAMIC_CATEGORY_MAP[id];
    const dynQid = extractDynamicGenreQid(id);
    if (dynQid) {
      const cached = getDynamicCategories().find((c) => c.id === id);
      if (cached) return cached;
      return {
        id,
        qid: dynQid,
        label: (typeof fallbackLabel === "string" && fallbackLabel.trim()) ? fallbackLabel.trim() : "Genre",
        clauses: `?song wdt:P31 wd:Q134556 .\n  ?song wdt:P136 wd:${dynQid} .`,
        isDynamicCategory: true,
        isNiche: true
      };
    }
    return THEMES[0];
  }

  function getCountryMeta(countryCode) {
    return CHART_COUNTRY_MAP[normalizeCountry(countryCode)] || CHART_COUNTRIES[0];
  }

  function getDifficultyMeta(difficultyId, themeId) {
    const normDiff = normalizeDifficulty(difficultyId);
    if (normalizeTheme(themeId) === "charts") {
      return CHART_DIFFICULTY_MAP[normDiff] || CHART_DIFFICULTIES[1];
    }
    return DIFFICULTY_MAP[normDiff] || DIFFICULTIES[0];
  }

  function getDifficultyOptions(themeId) {
    return normalizeTheme(themeId) === "charts" ? CHART_DIFFICULTIES : DIFFICULTIES;
  }

  function getMinSitelinks(themeIdOrList, difficultyId) {
    const diff = DIFFICULTY_MAP[normalizeDifficulty(difficultyId)] || DIFFICULTIES[0];
    if (Array.isArray(themeIdOrList)) {
      const themes = normalizeThemes(themeIdOrList);
      const allNiche = themes.every((id) => getThemeMeta(id).isNiche);
      return allNiche ? diff.nicheMinSitelinks : diff.minSitelinks;
    }
    const theme = getThemeMeta(themeIdOrList);
    return theme.isNiche ? diff.nicheMinSitelinks : diff.minSitelinks;
  }

  function collapseDecadeRanges(decades) {
    const clean = normalizeDecades(decades);
    if (clean.length === 0) return [{ start: 1955, end: 2026 }];
    const ranges = [];
    let cur = { start: clean[0], end: clean[0] + 9 };
    for (let i = 1; i < clean.length; i++) {
      if (clean[i] === cur.end + 1) {
        cur.end = clean[i] + 9;
      } else {
        ranges.push(cur);
        cur = { start: clean[i], end: clean[i] + 9 };
      }
    }
    ranges.push(cur);
    return ranges;
  }

  function buildYearFilter(decades) {
    const ranges = collapseDecadeRanges(decades);
    const clauses = ranges.map((r) => (
      `(?pubDate >= "${r.start}-01-01T00:00:00Z"^^xsd:dateTime && ?pubDate <= "${r.end}-12-31T23:59:59Z"^^xsd:dateTime)`
    ));
    return clauses.length === 1 ? clauses[0] : `(${clauses.join(" || ")})`;
  }

  /**
   * Builds a strictly whitelisted SPARQL theme clause supporting 1 or multiple genres/themes.
   * Uses `VALUES ?genre { ... }` for P136 genres and `UNION` when combined with special themes (Deutsch / Eurovision).
   */
  function buildThemeClauses(themes, themeLabels) {
    const list = normalizeThemes(themes);
    const labels = themeLabels && typeof themeLabels === "object" ? themeLabels : {};
    if (list.length === 1) {
      const meta = getThemeMeta(list[0], labels[list[0]]);
      return meta.clauses || "?song wdt:P31 wd:Q134556 .";
    }

    const genreQids = [];
    const specialClauses = [];
    for (const id of list) {
      const meta = getThemeMeta(id, labels[id]);
      if (meta && meta.qid && /^Q\d+$/.test(meta.qid)) {
        genreQids.push(`wd:${meta.qid}`);
      } else if (meta && meta.clauses) {
        specialClauses.push(meta.clauses);
      }
    }

    if (genreQids.length > 0 && specialClauses.length === 0) {
      return [
        "?song wdt:P31 wd:Q134556 .",
        `VALUES ?genre { ${genreQids.join(" ")} }`,
        "?song wdt:P136 ?genre ."
      ].join("\n");
    }

    const branches = [];
    if (genreQids.length > 0) {
      const genreBody = genreQids.length === 1
        ? `?song wdt:P31 wd:Q134556 . ?song wdt:P136 ${genreQids[0]} .`
        : `?song wdt:P31 wd:Q134556 . VALUES ?genre { ${genreQids.join(" ")} } ?song wdt:P136 ?genre .`;
      branches.push(`{ ${genreBody} }`);
    }
    for (const sc of specialClauses) {
      branches.push(`{ ${sc.replace(/\n\s*/g, " ")} }`);
    }
    if (branches.length === 0) return "?song wdt:P31 wd:Q134556 .";
    if (branches.length === 1) return branches[0];
    return branches.join(" UNION ");
  }

  /**
   * Builds a strictly whitelisted, deterministic Wikidata SPARQL query.
   * NEVER uses `ORDER BY RAND()`; fetches top-popularity songs and shuffles client-side.
   * Uses `xsd:dateTime` range filtering (collapsing contiguous decades) for fast index lookups.
   */
  function buildSparqlQuery(rawFilters, opts = {}) {
    const filters = normalizeFilters(rawFilters);
    const minSitelinks = Number.isInteger(opts.minSitelinksOverride) && opts.minSitelinksOverride >= 1
      ? opts.minSitelinksOverride
      : getMinSitelinks(filters.themes, filters.difficulty);
    const yearFilter = buildYearFilter(filters.decades);
    const limit = Number.isInteger(opts.limit) && opts.limit > 0 ? Math.min(opts.limit, 600) : 450;
    const clauses = buildThemeClauses(filters.themes, filters.themeLabels);

    return [
      "SELECT ?song ?songLabel ?artistLabel (MIN(YEAR(?pubDate)) AS ?year)",
      "       (MAX(?sitelinks) AS ?popularity)",
      "       (SAMPLE(?deezerId) AS ?deezer) (SAMPLE(?ytId) AS ?youtube)",
      "WHERE {",
      `  ${clauses.replace(/\n/g, "\n  ")}`,
      "  ?song wdt:P175 ?artist ;",
      "        wdt:P577 ?pubDate ;",
      "        wikibase:sitelinks ?sitelinks .",
      "",
      `  FILTER(?sitelinks >= ${minSitelinks})`,
      `  FILTER(${yearFilter})`,
      "",
      "  OPTIONAL { ?song wdt:P2724 ?deezerId . }",
      "  OPTIONAL { ?song wdt:P1651 ?ytId . }",
      "",
      '  SERVICE wikibase:label { bd:serviceParam wikibase:language "de,en" . }',
      "}",
      "GROUP BY ?song ?songLabel ?artistLabel",
      "ORDER BY DESC(?popularity)",
      `LIMIT ${limit}`
    ].join("\n");
  }

  function buildCategoriesSparqlQuery(limit = 36) {
    const safeLimit = Number.isInteger(limit) && limit > 0 ? Math.min(limit, 50) : 36;
    return [
      "SELECT ?genre ?genreLabel (?sl AS ?cnt)",
      "WHERE {",
      "  ?genre wdt:P31 wd:Q188451 ;",
      "         wikibase:sitelinks ?sl .",
      "  FILTER(?sl >= 50)",
      '  SERVICE wikibase:label { bd:serviceParam wikibase:language "de,en" . }',
      "}",
      "ORDER BY DESC(?sl)",
      `LIMIT ${safeLimit}`
    ].join("\n");
  }

  function formatGenreDisplayLabel(raw) {
    let s = String(raw || "").trim().replace(/\s+/g, " ");
    if (!s || isRawQid(s)) return "";
    // Normalize common German/English Wikidata genre labels into concise chip labels
    const map = {
      "popmusik": "Pop",
      "rockmusik": "Rock",
      "elektronische musik": "Electronic",
      "elektronische tanzmusik": "EDM",
      "contemporary r&b": "R&B",
      "rhythm and blues": "R&B",
      "hip-hop": "Hip-Hop",
      "hip hop": "Hip-Hop",
      "synthiepop": "Synthpop",
      "alternative rock": "Alt-Rock",
      "indie-rock": "Indie-Rock",
      "heavy metal": "Metal",
      "hard rock": "Hard Rock",
      "punkrock": "Punk",
      "country-musik": "Country",
      "countrymusik": "Country",
      "schlager": "Schlager",
      "europop": "Europop",
      "dance-pop": "Dance-Pop",
      "elektropop": "Elektropop",
      "pop-rock": "Pop-Rock",
      "funk": "Funk",
      "soul": "Soul",
      "disco": "Disco",
      "reggae": "Reggae",
      "house": "House",
      "techno": "Techno",
      "trance": "Trance",
      "new wave": "New Wave"
    };
    const low = s.toLowerCase();
    if (map[low]) return map[low];
    // Capitalize first letter cleanly
    if (s.length > 24) return "";
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function isRawQid(value) {
    return /^Q\d+$/i.test(String(value || "").trim());
  }

  /**
   * Strips Wikipedia/Wikidata disambiguation suffixes like "(song)", "(Lied)",
   * "(Single)", "(Queen song)", "(Madonna-Lied)", "(1984 song)" from song titles.
   */
  function cleanSongTitle(rawTitle) {
    let s = String(rawTitle || "").trim();
    if (!s) return "";
    const disambigRe = /\s*\([^()]*(?:\b(?:song|lied|single|track|musikstück|musikstueck)\b|-(?:song|lied|single))\s*[^()]*\)\s*$/i;
    let guard = 0;
    while (disambigRe.test(s) && guard < 4) {
      s = s.replace(disambigRe, "").trim();
      guard += 1;
    }
    return s.replace(/\s+/g, " ").trim();
  }

  function stripWikitext(raw) {
    let s = String(raw || "");
    if (!s) return "";
    s = s.replace(/<!--[\s\S]*?-->/g, " ");
    s = s.replace(/<ref\b[^>]*\/>/gi, " ");
    s = s.replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/gi, " ");
    s = s.replace(/<br\s*\/?>/gi, " ");
    s = s.replace(/<small[^>]*>[\s\S]*?<\/small>/gi, " ");
    s = s.replace(/<[^>]+>/g, " ");
    // Unwrap closed wiki links: [[Ziel|Anzeige]] -> Anzeige, [[Artikel#Abschnitt]] -> Abschnitt (or Artikel if empty/generic)
    const genericSectionRe = /^(coverversion(en)?(\s+von\b.*)?|trivia|mitglieder|besetzung|rezeption|hintergrund|entstehung|musikvideo|geschichte|diskografie|chartplatzierungen|veröffentlichung|handlung|version\s+(von|aus|mit)\b.*|.*coverversion)$/i;
    const resolveWikiTarget = (target) => {
      const t = String(target || "").trim();
      const hashIdx = t.indexOf("#");
      if (hashIdx === -1) return t;
      const article = t.slice(0, hashIdx).trim();
      const section = t.slice(hashIdx + 1).trim();
      if (section && !genericSectionRe.test(section)) return section;
      return article || section;
    };
    const unwrapWikiInner = (inner) => {
      const pipeIdx = String(inner || "").indexOf("|");
      if (pipeIdx !== -1) {
        const label = inner.slice(pipeIdx + 1).trim();
        return label || resolveWikiTarget(inner.slice(0, pipeIdx));
      }
      return resolveWikiTarget(inner);
    };
    s = s.replace(/\[\[([^\]]+)\]\]/g, (_m, inner) => unwrapWikiInner(inner));
    // Unwrap truncated/unclosed wiki links like [[The E.N.D.#I Gotta Feeling or [[Satellite
    s = s.replace(/\[\[([^\]]+)$/g, (_m, inner) => unwrapWikiInner(inner));
    // Remove any remaining stray [[ or ]] tokens
    s = s.replace(/\[\[|\]\]/g, "");
    // Unwrap simple templates like {{lang|en|Text}} or {{nowrap|Text}}
    let guard = 0;
    while (/\{\{[^{}]*\}\}/.test(s) && guard < 4) {
      s = s.replace(/\{\{(?:nowrap|lang\|[^|]+|small|sortname\|[^|]+\|[^|]+)\|([^{}|]+)\}\}/gi, "$1");
      s = s.replace(/\{\{flatlist\|([\s\S]*?)\}\}/gi, "$1");
      s = s.replace(/\{\{hlist\|([\s\S]*?)\}\}/gi, "$1");
      s = s.replace(/\{\{[^{}]*\}\}/g, " ");
      guard += 1;
    }
    s = s.replace(/'''?/g, "");
    s = s.replace(/&nbsp;|&#160;/gi, " ");
    s = s.replace(/&#8209;/gi, "-");
    s = s.replace(/&amp;/gi, "&");
    s = s.replace(/&quot;/gi, '"');
    s = s.replace(/&#39;|&apos;/gi, "'");
    s = s.replace(/^["'„“”‚‘’]+|["'„“”‚‘’]+$/g, "");
    s = s.replace(/\s+/g, " ").trim();
    return s;
  }

  function normalizeTextKey(text) {
    return String(text || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "");
  }

  function normalizeDedupKey(artist, title) {
    return `${normalizeTextKey(artist)}::${normalizeTextKey(title)}`;
  }

  function extractQid(uri) {
    const m = String(uri || "").match(/\/(Q\d+)$/i);
    return m ? m[1].toUpperCase() : "";
  }

  function shuffleFisherYates(list, randomFn) {
    const rand = typeof randomFn === "function" ? randomFn : Math.random;
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  /**
   * Sanitizes raw Wikidata SPARQL bindings into a balanced, deduplicated, shuffled
   * TuneLine song deck where `year` is strictly the original first-release year.
   */
  function sanitizeAndBuildSongs(bindings, opts = {}) {
    const rows = Array.isArray(bindings) ? bindings : [];
    const maxYear = Number.isFinite(Number(opts.maxYear)) ? Number(opts.maxYear) : new Date().getFullYear();
    const minYear = 1950;
    const maxPerArtist = Number.isInteger(opts.maxPerArtist) && opts.maxPerArtist > 0
      ? opts.maxPerArtist
      : MAX_SONGS_PER_ARTIST;

    const dedupMap = new Map();

    for (const row of rows) {
      if (!row || typeof row !== "object") continue;
      const rawSongLabel = row.songLabel && row.songLabel.value != null ? String(row.songLabel.value).trim() : "";
      const rawArtistLabel = row.artistLabel && row.artistLabel.value != null ? String(row.artistLabel.value).trim() : "";
      const rawYear = row.year && row.year.value != null ? row.year.value : "";

      if (!rawSongLabel || !rawArtistLabel) continue;
      if (isRawQid(rawSongLabel) || isRawQid(rawArtistLabel)) continue;

      const title = cleanSongTitle(rawSongLabel);
      const artist = rawArtistLabel.replace(/\s+/g, " ").trim();
      if (!title || !artist || isRawQid(title) || isRawQid(artist)) continue;

      const year = parseInt(String(rawYear), 10);
      if (!Number.isFinite(year) || year < minYear || year > maxYear) continue;

      const key = normalizeDedupKey(artist, title);
      if (!key || key === "::") continue;

      const qid = extractQid(row.song && row.song.value);
      const popularity = Number(row.popularity && row.popularity.value) || 0;
      const rawDeezer = row.deezer && row.deezer.value != null ? String(row.deezer.value).trim() : "";
      const deezerId = /^\d+$/.test(rawDeezer) ? rawDeezer : null;
      const rawYoutube = row.youtube && row.youtube.value != null ? String(row.youtube.value).trim() : "";
      const youtubeId = /^[A-Za-z0-9_-]{6,20}$/.test(rawYoutube) ? rawYoutube : null;

      const candidate = {
        qid,
        title,
        artist,
        year,
        popularity,
        deezerId,
        youtubeId
      };

      const existing = dedupMap.get(key);
      if (!existing) {
        dedupMap.set(key, candidate);
      } else if (
        candidate.year < existing.year ||
        (candidate.year === existing.year && !existing.deezerId && !!candidate.deezerId) ||
        (candidate.year === existing.year && Boolean(existing.deezerId) === Boolean(candidate.deezerId) && candidate.popularity > existing.popularity)
      ) {
        dedupMap.set(key, candidate);
      }
    }

    const shuffled = shuffleFisherYates(Array.from(dedupMap.values()), opts.randomFn);

    // Balance: cap at max 3 songs per artist
    const artistCounts = Object.create(null);
    const balanced = [];
    let seq = 0;

    for (const item of shuffled) {
      const artistKey = normalizeTextKey(item.artist) || item.artist.toLowerCase();
      const count = artistCounts[artistKey] || 0;
      if (count >= maxPerArtist) continue;
      artistCounts[artistKey] = count + 1;
      seq += 1;

      const parsedDeezerNum = item.deezerId ? Number(item.deezerId) : null;
      const safeDeezerTrackId = Number.isSafeInteger(parsedDeezerNum) && parsedDeezerNum > 0
        ? parsedDeezerNum
        : null;

      balanced.push({
        id: item.qid ? `wd_${item.qid}_${seq}` : `wd_song_${seq}_${normalizeTextKey(item.title).slice(0, 12)}`,
        title: item.title,
        artist: item.artist,
        year: item.year,
        eraLabel: eraLabelForYear(item.year),
        eraHex: eraHexForYear(item.year),
        source: "wikidata-dynamic",
        wikidataId: item.qid || null,
        deezerId: item.deezerId,
        deezerTrackId: safeDeezerTrackId,
        youtubeId: item.youtubeId
      });
    }

    return balanced;
  }

  // =========================================================================
  // Chart-Hits Parser & Builder (Country + Top 10 / Top 30 / Top 100)
  // =========================================================================

  function buildRankRegex(minRank, maxRank) {
    if (minRank <= 1 && maxRank <= 10) return "([1-9]|10)";
    if (minRank <= 1 && maxRank <= 30) return "([1-9]|[12][0-9]|30)";
    if (minRank <= 1 && maxRank <= 100) return "([1-9]|[1-9][0-9]|100)";
    if (minRank === 11 && maxRank === 30) return "(1[1-9]|2[0-9]|30)";
    if (minRank === 21 && maxRank === 100) return "([2-9][0-9]|100)";
    if (minRank === 31 && maxRank === 100) return "(3[1-9]|[4-9][0-9]|100)";
    return "([1-9]|[1-9][0-9]|100)";
  }

  function buildChartSearchParams(countryMeta, decade, minRank, maxRank, offset = 0) {
    const yearPrefix = String(decade).slice(0, 3);
    const rankRe = buildRankRegex(minRank, maxRank);
    let gsrsearch;
    if (countryMeta.source === "enwiki") {
      gsrsearch = `hastemplate:"Infobox song" insource:/\\{\\{[Ss]ingle[ _]chart\\|${countryMeta.wikiCode}\\|${rankRe}[\\|\\}]/i insource:/[Rr]eleased[^\\n]*${yearPrefix}[0-9]/i`;
    } else {
      gsrsearch = `hastemplate:"Infobox Song" insource:/\\{\\{Charts\\|${countryMeta.wikiCode}\\|${rankRe}[\\|\\}]/i insource:/Veröffentlichung[^\\n]*${yearPrefix}[0-9]/i`;
    }
    const params = {
      action: "query",
      generator: "search",
      gsrsearch,
      gsrlimit: "20",
      prop: "revisions",
      rvprop: "content",
      rvslots: "main",
      format: "json",
      origin: "*"
    };
    if (offset > 0) params.gsroffset = String(offset);
    return params;
  }

  function extractReleaseYearFromWikitext(rawField) {
    const raw = String(rawField || "");
    if (!raw) return null;
    // Strip refs and comments first, while preserving {{Start date|YYYY|...}} years
    const withoutRefs = raw
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<ref\b[^>]*\/>/gi, " ")
      .replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/gi, " ");
    const startDateYears = [];
    const sdRe = /\{\{\s*(?:start\s*date|release\s*date|dts|date)[^}]*?\b(19[5-9]\d|20[0-2]\d)\b/gi;
    let m;
    while ((m = sdRe.exec(withoutRefs)) !== null) {
      const y = parseInt(m[1], 10);
      if (Number.isFinite(y)) startDateYears.push(y);
    }
    if (startDateYears.length > 0) {
      return Math.min.apply(null, startDateYears);
    }
    const text = stripWikitext(withoutRefs);
    if (!text) return null;
    const matches = text.match(/\b(19[5-9]\d|20[0-2]\d)\b/g);
    if (!matches || matches.length === 0) return null;
    const years = matches.map((y) => parseInt(y, 10)).filter((y) => Number.isFinite(y));
    if (years.length === 0) return null;
    return Math.min.apply(null, years);
  }

  /**
   * Parses a de.wikipedia.org song page with `{{Infobox Song}}` & `{{Charts|<CODE>|<RANK>}}`.
   * Reads peak chart rank strictly BEFORE `Jahrescharts` so weekly peak position is used.
   */
  function parseDeWikiChartPage(page, countryMeta) {
    if (!page || typeof page !== "object") return null;
    const wt = page.revisions && page.revisions[0] && page.revisions[0].slots && page.revisions[0].slots.main
      ? String(page.revisions[0].slots.main["*"] || "")
      : "";
    if (!wt) return null;

    const mTitle = wt.match(/\|\s*Titel\s*=\s*([^\n]+)/i);
    const mArtist = wt.match(/\|\s*Interpret\s*=\s*([^\n]+)/i);
    const mPub = wt.match(/\|\s*Veröffentlichung\s*=\s*([^\n]+)/i);

    const rawTitle = mTitle ? stripWikitext(mTitle[1]) : stripWikitext(page.title || "");
    const title = cleanSongTitle(rawTitle);
    const artist = mArtist ? stripWikitext(mArtist[1]).replace(/\s*\/\s*/g, ", ").trim() : "";
    if (!title || !artist || title.length > 100 || artist.length > 90) return null;
    if (/^\d+$/.test(title) || isRawQid(title) || isRawQid(artist)) return null;

    // Inspect peak chart section before Jahrescharts if present
    const jahresIdx = wt.search(/\|\s*Titel\s*=\s*Jahrescharts/i);
    const chartSearchZone = jahresIdx > 0 ? wt.slice(0, jahresIdx) : wt;

    // 1. Standard {{Charts|DEU-S|1|...}} and {{Charts|DE|1|...}} entries
    const chartRe = new RegExp(`\\{\\{\\s*Charts\\s*\\|\\s*${countryMeta.parseRe}\\s*\\|\\s*(\\d{1,3})\\s*(?:\\||\\})`, "gi");
    let bestRank = null;
    let m;
    while ((m = chartRe.exec(chartSearchZone)) !== null) {
      const r = parseInt(m[1], 10);
      if (Number.isFinite(r) && r >= 1 && r <= 100) {
        if (bestRank === null || r < bestRank) bestRank = r;
      }
    }

    // 2. Also support {{Chartplatzierungen}} / {{Charttabelle}} keyed parameters (e.g. |DE1=3 or |DE=3)
    const tableKey = countryMeta.tableKey || countryMeta.code;
    if (tableKey && /\{\{\s*Chart(?:platzierungen|tabelle)\b/i.test(chartSearchZone)) {
      const keyRe = new RegExp(`\\|\\s*${tableKey}\\d*\\s*=\\s*(\\d{1,3})(?:\\b|\\s*(?:\\||\\n|\\}|<))`, "gi");
      while ((m = keyRe.exec(chartSearchZone)) !== null) {
        const r = parseInt(m[1], 10);
        if (Number.isFinite(r) && r >= 1 && r <= 100) {
          if (bestRank === null || r < bestRank) bestRank = r;
        }
      }
    }

    if (bestRank === null) return null;

    let year = mPub ? extractReleaseYearFromWikitext(mPub[1]) : null;
    if (!year) {
      const mChartYear = chartSearchZone.match(new RegExp(`\\{\\{\\s*Charts\\s*\\|\\s*${countryMeta.parseRe}\\s*\\|\\s*\\d{1,3}[^\\n}]*?Jahr\\s*=\\s*(19[5-9]\\d|20[0-2]\\d)`, "i"));
      if (mChartYear) year = parseInt(mChartYear[1], 10);
    }
    if (!year) return null;

    return {
      pageId: page.pageid || null,
      title,
      artist,
      year,
      chartRank: bestRank,
      chartCountry: countryMeta.code
    };
  }

  /**
   * Parses an en.wikipedia.org song page with `{{Infobox song}}` & `{{Single chart|<Country>|<RANK>}}`.
   */
  function parseEnWikiChartPage(page, countryMeta) {
    if (!page || typeof page !== "object") return null;
    const wt = page.revisions && page.revisions[0] && page.revisions[0].slots && page.revisions[0].slots.main
      ? String(page.revisions[0].slots.main["*"] || "")
      : "";
    if (!wt) return null;

    const mTitle = wt.match(/\|\s*name\s*=\s*([^\n]+)/i);
    const mArtist = wt.match(/\|\s*artist\s*=\s*([^\n]+)/i);
    const mRel = wt.match(/\|\s*released\s*=\s*([^\n]+)/i);

    const rawTitle = mTitle ? stripWikitext(mTitle[1]) : stripWikitext(page.title || "");
    const title = cleanSongTitle(rawTitle);
    const artist = mArtist ? stripWikitext(mArtist[1]).trim() : "";
    if (!title || !artist || title.length > 100 || artist.length > 90) return null;
    if (/^\d+$/.test(title) || isRawQid(title) || isRawQid(artist)) return null;

    const chartRe = new RegExp(`\\{\\{Single chart\\|${countryMeta.parseRe}\\|(\\d{1,3})(?:\\||\\})`, "gi");
    let bestRank = null;
    let m;
    while ((m = chartRe.exec(wt)) !== null) {
      const r = parseInt(m[1], 10);
      if (Number.isFinite(r) && r >= 1 && r <= 100) {
        if (bestRank === null || r < bestRank) bestRank = r;
      }
    }
    if (bestRank === null) return null;

    const year = mRel ? extractReleaseYearFromWikitext(mRel[1]) : null;
    if (!year) return null;

    return {
      pageId: page.pageid || null,
      title,
      artist,
      year,
      chartRank: bestRank,
      chartCountry: countryMeta.code
    };
  }

  function sanitizeAndBuildChartSongs(rawItems, opts = {}) {
    const items = Array.isArray(rawItems) ? rawItems : [];
    const maxYear = Number.isFinite(Number(opts.maxYear)) ? Number(opts.maxYear) : new Date().getFullYear();
    const minYear = 1950;
    const maxRank = Number.isInteger(opts.maxRank) && opts.maxRank > 0 ? opts.maxRank : 30;
    const decades = normalizeDecades(opts.decades);
    const decadeSet = decades.length > 0 ? new Set(decades) : null;
    const maxPerArtist = Number.isInteger(opts.maxPerArtist) && opts.maxPerArtist > 0
      ? opts.maxPerArtist
      : MAX_SONGS_PER_ARTIST;

    const dedupMap = new Map();

    for (const item of items) {
      if (!item || typeof item !== "object") continue;
      const title = cleanSongTitle(item.title);
      const artist = String(item.artist || "").replace(/\s+/g, " ").trim();
      const year = parseInt(String(item.year || ""), 10);
      const rank = parseInt(String(item.chartRank || ""), 10);

      if (!title || !artist) continue;
      if (!Number.isFinite(year) || year < minYear || year > maxYear) continue;
      if (!Number.isFinite(rank) || rank < 1 || rank > maxRank) continue;
      if (decadeSet) {
        const decKey = Math.floor(year / 10) * 10;
        if (!decadeSet.has(decKey)) continue;
      }

      const key = normalizeDedupKey(artist, title);
      if (!key || key === "::") continue;

      const existing = dedupMap.get(key);
      if (!existing || year < existing.year || (year === existing.year && rank < existing.chartRank)) {
        dedupMap.set(key, {
          pageId: item.pageId || null,
          title,
          artist,
          year,
          chartRank: rank,
          chartCountry: item.chartCountry || "DE"
        });
      }
    }

    const shuffled = shuffleFisherYates(Array.from(dedupMap.values()), opts.randomFn);
    const artistCounts = Object.create(null);
    const balanced = [];
    let seq = 0;

    for (const item of shuffled) {
      const artistKey = normalizeTextKey(item.artist) || item.artist.toLowerCase();
      const count = artistCounts[artistKey] || 0;
      if (count >= maxPerArtist) continue;
      artistCounts[artistKey] = count + 1;
      seq += 1;

      balanced.push({
        id: item.pageId
          ? `chart_${item.chartCountry}_${item.pageId}_${seq}`
          : `chart_${item.chartCountry}_${seq}_${normalizeTextKey(item.title).slice(0, 12)}`,
        title: item.title,
        artist: item.artist,
        year: item.year,
        eraLabel: eraLabelForYear(item.year),
        eraHex: eraHexForYear(item.year),
        source: "wikidata-dynamic",
        chartCountry: item.chartCountry,
        chartRank: item.chartRank,
        wikidataId: null,
        deezerId: null,
        deezerTrackId: null,
        youtubeId: null
      });
    }

    return balanced;
  }

  // =========================================================================
  // Formatting, Cache Keys & Storage
  // =========================================================================

  function formatDecadesCompact(decades) {
    const clean = normalizeDecades(decades);
    if (clean.length === 0) return "Alle Jahre";
    const labelOf = (k) => {
      const found = DECADES.find((d) => d.key === k);
      return found ? found.label : `${k}er`;
    };
    if (clean.length === 1) return labelOf(clean[0]);

    let contiguous = true;
    for (let i = 1; i < clean.length; i++) {
      if (clean[i] - clean[i - 1] !== 10) {
        contiguous = false;
        break;
      }
    }
    if (contiguous) {
      return `${labelOf(clean[0])}–${labelOf(clean[clean.length - 1])}`;
    }
    if (clean.length <= 2) {
      return clean.map(labelOf).join(", ");
    }
    return `${labelOf(clean[0])}, ${labelOf(clean[1])} +${clean.length - 2}`;
  }

  function formatDecadesLong(decades) {
    const clean = normalizeDecades(decades);
    if (clean.length === 0) return "Alle Jahre";
    return clean.map((k) => {
      const found = DECADES.find((d) => d.key === k);
      return found ? found.label : `${k}er`;
    }).join(", ");
  }

  function extractSampleArtists(songs, limit = 3) {
    const list = Array.isArray(songs) ? songs : [];
    const out = [];
    const seen = new Set();
    for (const s of list) {
      if (!s || !s.artist) continue;
      const key = normalizeTextKey(s.artist);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(s.artist);
      if (out.length >= limit) break;
    }
    return out;
  }

  function buildThemesKey(themes) {
    const clean = normalizeThemes(themes);
    return clean.join("+");
  }

  function formatThemesCompact(themes, themeLabels) {
    const clean = normalizeThemes(themes);
    const labels = themeLabels && typeof themeLabels === "object" ? themeLabels : {};
    const names = clean.map((id) => getThemeMeta(id, labels[id]).label);
    if (names.length <= 1) return names[0] || "Mega-Hits";
    if (names.length === 2) return `${names[0]} & ${names[1]}`;
    return `${names[0]}, ${names[1]} +${names.length - 2}`;
  }

  function formatThemesLong(themes, themeLabels) {
    const clean = normalizeThemes(themes);
    const labels = themeLabels && typeof themeLabels === "object" ? themeLabels : {};
    return clean.map((id) => getThemeMeta(id, labels[id]).label).join(", ");
  }

  function buildDecadesKey(decades) {
    const clean = normalizeDecades(decades);
    return clean.length === 0 ? "all" : clean.join("-");
  }

  function buildCacheKey(rawFilters) {
    const filters = normalizeFilters(rawFilters);
    const themesKey = buildThemesKey(filters.themes);
    const countryPart = filters.theme === "charts" ? `_${filters.country}` : "";
    return `${CACHE_KEY_PREFIX}${themesKey}${countryPart}_${buildDecadesKey(filters.decades)}_${filters.difficulty}`;
  }

  function filtersSignature(rawFilters) {
    const filters = normalizeFilters(rawFilters);
    const themesKey = buildThemesKey(filters.themes);
    const countryPart = filters.theme === "charts" ? `|${filters.country}` : "";
    return `${themesKey}${countryPart}|${buildDecadesKey(filters.decades)}|${filters.difficulty}`;
  }

  function formatDynamicDeckMeta(rawFilters, songs) {
    const filters = normalizeFilters(rawFilters);
    const isCharts = filters.theme === "charts";
    const diff = getDifficultyMeta(filters.difficulty, filters.theme);
    const decadesCompact = formatDecadesCompact(filters.decades);
    const list = Array.isArray(songs) ? songs : [];
    const country = isCharts ? getCountryMeta(filters.country) : null;
    const themesKey = buildThemesKey(filters.themes);
    const themesCompact = formatThemesCompact(filters.themes, filters.themeLabels);
    const themesLong = formatThemesLong(filters.themes, filters.themeLabels);

    const id = isCharts
      ? `wd_live_charts_${country.code}_${buildDecadesKey(filters.decades)}_${filters.difficulty}`
      : `wd_live_${themesKey}_${buildDecadesKey(filters.decades)}_${filters.difficulty}`;

    const name = isCharts
      ? `Live: Charts ${country.shortLabel} (${diff.label}) · ${decadesCompact}`
      : `Live: ${themesCompact} · ${decadesCompact}`;

    const subtitle = isCharts
      ? `${list.length} Songs · ${diff.label} (${diff.badge})`
      : `${list.length} Songs · ${diff.label}`;

    const summaryTag = isCharts
      ? `Charts ${country.label} · ${diff.label} (${formatDecadesLong(filters.decades)})`
      : `${themesLong} (${formatDecadesLong(filters.decades)})`;

    const savedFilters = {
      theme: filters.theme,
      themes: filters.themes.slice(),
      decades: filters.decades.slice(),
      difficulty: filters.difficulty
    };
    if (isCharts) {
      savedFilters.country = country.code;
    }
    const savedLabels = {};
    for (const tid of filters.themes) {
      const m = getThemeMeta(tid, filters.themeLabels && filters.themeLabels[tid]);
      if (m && m.isDynamicCategory && m.label) {
        savedLabels[tid] = m.label;
      }
    }
    if (Object.keys(savedLabels).length > 0) {
      savedFilters.themeLabels = savedLabels;
      if (savedLabels[filters.theme]) {
        savedFilters.themeLabel = savedLabels[filters.theme];
      }
    }

    return {
      id,
      name,
      subtitle,
      summaryTag,
      isDynamic: true,
      source: "wikidata-dynamic",
      accentHex: "#F8245B",
      dynamicFilters: savedFilters,
      sampleArtists: extractSampleArtists(list, 3),
      songs: list
    };
  }

  function getDefaultStorage() {
    try {
      return typeof localStorage !== "undefined" ? localStorage : null;
    } catch (_) {
      return null;
    }
  }

  function readCachedDeck(rawFilters, storage = null, nowMs = Date.now()) {
    const store = storage || getDefaultStorage();
    if (!store || typeof store.getItem !== "function") return null;
    try {
      const raw = store.getItem(buildCacheKey(rawFilters));
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;
      const savedAt = Number(parsed.savedAt) || 0;
      if (!savedAt || (nowMs - savedAt) > CACHE_TTL_MS) return null;
      if (!parsed.deck || !Array.isArray(parsed.deck.songs) || parsed.deck.songs.length < MIN_VALID_SONGS) {
        return null;
      }
      return parsed.deck;
    } catch (_) {
      return null;
    }
  }

  function writeCachedDeck(rawFilters, deck, storage = null, nowMs = Date.now()) {
    const store = storage || getDefaultStorage();
    if (!store || typeof store.setItem !== "function") return false;
    try {
      store.setItem(buildCacheKey(rawFilters), JSON.stringify({
        savedAt: nowMs,
        deck
      }));
      return true;
    } catch (_) {
      return false;
    }
  }

  function readCachedCategories(storage = null, nowMs = Date.now()) {
    const store = storage || getDefaultStorage();
    if (!store || typeof store.getItem !== "function") return null;
    try {
      const raw = store.getItem(CATEGORIES_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.categories) || parsed.categories.length === 0) return null;
      const savedAt = Number(parsed.savedAt) || 0;
      if (!savedAt || (nowMs - savedAt) > CATEGORIES_CACHE_TTL_MS) return null;
      return parsed.categories;
    } catch (_) {
      return null;
    }
  }

  function writeCachedCategories(categories, storage = null, nowMs = Date.now()) {
    const store = storage || getDefaultStorage();
    if (!store || typeof store.setItem !== "function") return false;
    try {
      store.setItem(CATEGORIES_CACHE_KEY, JSON.stringify({
        savedAt: nowMs,
        categories
      }));
      return true;
    } catch (_) {
      return false;
    }
  }

  function saveLastDynamicDeck(deck, storage = null) {
    const store = storage || getDefaultStorage();
    if (!store || typeof store.setItem !== "function") return false;
    if (!deck || !deck.isDynamic || !Array.isArray(deck.songs) || deck.songs.length < MIN_VALID_SONGS) {
      return false;
    }
    const buildPayload = (maxSongs) => {
      const persistedDeck = deck.songs.length > maxSongs
        ? Object.assign({}, deck, { songs: deck.songs.slice(0, maxSongs) })
        : deck;
      return JSON.stringify({
        savedAt: Date.now(),
        deck: persistedDeck
      });
    };
    try {
      store.setItem(LAST_DYNAMIC_DECK_KEY, buildPayload(MAX_PERSISTED_LAST_DECK_SONGS));
      return true;
    } catch (_) {
      try {
        store.setItem(LAST_DYNAMIC_DECK_KEY, buildPayload(200));
        return true;
      } catch (__) {
        return false;
      }
    }
  }

  function loadLastDynamicDeck(storage = null, nowMs = Date.now()) {
    const store = storage || getDefaultStorage();
    if (!store || typeof store.getItem !== "function") return null;
    try {
      const raw = store.getItem(LAST_DYNAMIC_DECK_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.deck || !Array.isArray(parsed.deck.songs) || parsed.deck.songs.length < MIN_VALID_SONGS) {
        return null;
      }
      const savedAt = Number(parsed.savedAt) || 0;
      if (savedAt && (nowMs - savedAt) > 7 * CACHE_TTL_MS) return null;
      return parsed.deck;
    } catch (_) {
      return null;
    }
  }

  /**
   * Remaster Protection helper: attaches non-year transient audio metadata without
   * ever allowing an audio API year/album date to overwrite `song.year`.
   */
  function mergeAudioHintPreservingYear(song, audioMeta) {
    if (!song || typeof song !== "object") return song;
    const originalYear = song.year;
    const meta = audioMeta && typeof audioMeta === "object" ? audioMeta : {};
    const out = Object.assign({}, song);
    if (typeof meta.resolvedPreviewUrl === "string" && meta.resolvedPreviewUrl) {
      out._prefetchedPreviewUrl = meta.resolvedPreviewUrl;
      out._prefetchedAtMs = Number(meta.resolvedAtMs) || Date.now();
    }
    if (typeof meta.audioVerified === "boolean") {
      out._audioVerified = meta.audioVerified;
    }
    // Strictly preserve original first-release year
    out.year = originalYear;
    return out;
  }

  // =========================================================================
  // Network Layer (Zero-Preflight CORS Simple GET + Android Local Proxy)
  // =========================================================================

  function isLocalTuneLineOrigin() {
    try {
      if (typeof window === "undefined" || !window.location) return false;
      const proto = window.location.protocol;
      const host = window.location.hostname;
      if (proto !== "http:" && proto !== "https:") return false;
      return (
        host === "127.0.0.1" ||
        host === "localhost" ||
        /^10\./.test(host) ||
        /^192\.168\./.test(host) ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(host)
      );
    } catch (_) {
      return false;
    }
  }

  async function fetchJsonWithTimeout(fetchFn, url, timeoutMs) {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    let timedOut = false;
    let timer = null;

    if (controller) {
      timer = setTimeout(() => {
        timedOut = true;
        try { controller.abort(); } catch (_) {}
      }, timeoutMs);
    }

    try {
      // IMPORTANT: Zero custom headers on GET => pure CORS simple request (no OPTIONS preflight!)
      const response = await fetchFn(url, {
        method: "GET",
        signal: controller ? controller.signal : undefined
      });
      if (!response || !response.ok) {
        const status = response ? response.status : 0;
        const err = new Error(`HTTP ${status}`);
        err.status = status;
        err.code = status === 429 ? "RATE_LIMITED" : "HTTP_ERROR";
        throw err;
      }
      return await response.json();
    } catch (err) {
      if (timedOut || (err && err.name === "AbortError")) {
        const tErr = new Error("Zeitüberschreitung bei der Song-Suche.");
        tErr.code = "TIMEOUT";
        throw tErr;
      }
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function executeSparqlQuery(sparql, options = {}) {
    const fetchFn = typeof options.fetchFn === "function"
      ? options.fetchFn
      : (typeof fetch === "function" ? fetch.bind(root) : null);
    if (!fetchFn) {
      throw Object.assign(new Error("Keine Fetch-API verfügbar."), { code: "NETWORK_ERROR" });
    }

    const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : REQUEST_TIMEOUT_MS;
    const directUrl = `${WIKIDATA_SPARQL_ENDPOINT}?format=json&query=${encodeURIComponent(sparql)}`;
    const useLocalProxy = !options.fetchFn && options.preferLocalProxy !== false && isLocalTuneLineOrigin();

    let data = null;
    if (useLocalProxy) {
      const proxyUrl = `/__tuneline_wikidata?query=${encodeURIComponent(sparql)}`;
      try {
        data = await fetchJsonWithTimeout(fetchFn, proxyUrl, timeoutMs);
      } catch (proxyErr) {
        // If local server doesn't expose proxy (e.g., generic local static server) or failed, fall back to direct
        data = await fetchJsonWithTimeout(fetchFn, directUrl, timeoutMs);
      }
    } else {
      data = await fetchJsonWithTimeout(fetchFn, directUrl, timeoutMs);
    }

    return data && data.results && Array.isArray(data.results.bindings)
      ? data.results.bindings
      : [];
  }

  async function executeWikiApiQuery(lang, params, options = {}) {
    const fetchFn = typeof options.fetchFn === "function"
      ? options.fetchFn
      : (typeof fetch === "function" ? fetch.bind(root) : null);
    if (!fetchFn) {
      throw Object.assign(new Error("Keine Fetch-API verfügbar."), { code: "NETWORK_ERROR" });
    }

    const safeLang = lang === "en" ? "en" : "de";
    const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : REQUEST_TIMEOUT_MS;
    const qs = Object.keys(params)
      .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`)
      .join("&");

    const base = safeLang === "en" ? EN_WIKI_API_ENDPOINT : DE_WIKI_API_ENDPOINT;
    const directUrl = `${base}?${qs}`;
    const useLocalProxy = !options.fetchFn && options.preferLocalProxy !== false && isLocalTuneLineOrigin();

    if (useLocalProxy) {
      const proxyUrl = `/__tuneline_wiki?lang=${safeLang}&${qs}`;
      try {
        return await fetchJsonWithTimeout(fetchFn, proxyUrl, timeoutMs);
      } catch (_) {
        return await fetchJsonWithTimeout(fetchFn, directUrl, timeoutMs);
      }
    }
    return await fetchJsonWithTimeout(fetchFn, directUrl, timeoutMs);
  }

  // =========================================================================
  // Live Wikidata Genre Discovery (`fetchDynamicCategories`)
  // =========================================================================

  let pendingCategoriesPromise = null;

  async function fetchDynamicCategories(options = {}) {
    const nowMs = Number.isFinite(Number(options.nowMs)) ? Number(options.nowMs) : Date.now();
    const storage = options.storage !== undefined ? options.storage : getDefaultStorage();

    if (!options.forceRefresh) {
      const cached = readCachedCategories(storage, nowMs);
      if (cached && cached.length > 0) {
        return {
          ok: true,
          categories: registerDynamicCategories(cached),
          fromCache: true
        };
      }
    }

    if (pendingCategoriesPromise && !options.fetchFn && !options.forceRefresh) {
      return pendingCategoriesPromise;
    }

    const run = (async () => {
      try {
        const sparql = buildCategoriesSparqlQuery(options.limit || 28);
        const bindings = await executeSparqlQuery(sparql, options);
        const raw = [];
        for (const row of bindings) {
          if (!row || !row.genre || !row.genreLabel) continue;
          const qid = extractQid(row.genre.value);
          const label = String(row.genreLabel.value || "").trim();
          const count = parseInt(String(row.cnt && row.cnt.value || "0"), 10) || 0;
          if (!qid || !label || isRawQid(label)) continue;
          raw.push({ id: `genre_${qid}`, qid, label, count });
        }
        const registered = registerDynamicCategories(raw).slice(0, 14);
        if (registered.length > 0) {
          writeCachedCategories(registered, storage, nowMs);
        }
        return {
          ok: true,
          categories: registered,
          fromCache: false
        };
      } catch (err) {
        return {
          ok: false,
          categories: getDynamicCategories(),
          errorCode: (err && err.code) || "NETWORK_ERROR"
        };
      } finally {
        pendingCategoriesPromise = null;
      }
    })();

    if (!options.fetchFn) pendingCategoriesPromise = run;
    return run;
  }

  // =========================================================================
  // Chart-Hits Static Dataset Loader + Live Wikipedia Fallback
  // =========================================================================

  const chartDatasetCache = Object.create(null);

  function parseStaticChartTracks(tracks, countryCode) {
    if (!Array.isArray(tracks)) return [];
    const cc = normalizeCountry(countryCode);
    const out = [];
    for (const row of tracks) {
      if (!Array.isArray(row) || row.length < 4) continue;
      const title = stripWikitext(row[0] || "");
      const artist = stripWikitext(row[1] || "");
      const year = parseInt(String(row[2] || ""), 10);
      const peak = parseInt(String(row[3] || ""), 10);
      if (!title || !artist || !Number.isFinite(year) || !Number.isFinite(peak)) continue;
      out.push({
        pageId: null,
        title,
        artist,
        year,
        chartRank: peak,
        chartCountry: cc
      });
    }
    return out;
  }

  async function loadStaticChartDataset(countryMeta, options = {}) {
    const country = typeof countryMeta === "string"
      ? getCountryMeta(countryMeta)
      : (countryMeta && countryMeta.code ? countryMeta : getCountryMeta("DE"));
    const code = country.code;

    if (!options.bypassMemoryCache && Array.isArray(chartDatasetCache[code]) && chartDatasetCache[code].length > 0) {
      return chartDatasetCache[code];
    }

    const fetchFn = typeof options.fetchFn === "function"
      ? options.fetchFn
      : (typeof fetch === "function" ? fetch.bind(root) : null);
    if (!fetchFn) return null;

    const basePath = typeof options.chartDatasetBasePath === "string" && options.chartDatasetBasePath
      ? options.chartDatasetBasePath.replace(/\/+$/, "")
      : CHART_DATASET_BASE_PATH;
    const url = `${basePath}/${code.toLowerCase()}.json`;
    const timeoutMs = Number(options.timeoutMs) > 0 ? Math.min(Number(options.timeoutMs), 8000) : 6000;

    try {
      const data = await fetchJsonWithTimeout(fetchFn, url, timeoutMs);
      if (!data || !Array.isArray(data.tracks) || data.tracks.length === 0) {
        return null;
      }
      const parsed = parseStaticChartTracks(data.tracks, code);
      if (parsed.length === 0) return null;
      if (!options.bypassMemoryCache) {
        chartDatasetCache[code] = parsed;
      }
      return parsed;
    } catch (_) {
      return null;
    }
  }

  async function fetchChartHitsPlaylist(filters, options = {}, storage = null, nowMs = Date.now()) {
    const country = getCountryMeta(filters.country);
    const chartDiff = getDifficultyMeta(filters.difficulty, "charts");
    const maxRank = chartDiff.maxRank || 30;

    // 1. Primary path: instant offline-ready per-country Wikipedia Chart JSON (`web/decks/charts/<cc>.json`)
    const shouldTryStatic = !options.skipStaticCharts && (!options.fetchFn || options.useStaticCharts === true);
    if (shouldTryStatic) {
      const staticItems = await loadStaticChartDataset(country, options);
      if (staticItems && staticItems.length > 0) {
        const songs = sanitizeAndBuildChartSongs(staticItems, {
          maxYear: options.maxYear,
          maxRank,
          decades: filters.decades,
          maxPerArtist: MAX_CHART_SONGS_PER_ARTIST,
          randomFn: options.randomFn
        });

        if (songs.length >= MIN_VALID_SONGS) {
          const deck = formatDynamicDeckMeta(filters, songs);
          return {
            ok: true,
            deck,
            fromCache: false,
            fromStaticDataset: true,
            retriedWithLowerThreshold: false
          };
        }
        return {
          ok: false,
          errorCode: "TOO_FEW_SONGS",
          count: songs.length,
          fromStaticDataset: true,
          retriedWithLowerThreshold: false,
          errorMessage: `Zu wenige ${chartDiff.label}-Chart-Hits für ${country.label} in dieser Auswahl – wähle weitere Jahrzehnte oder Top 30 / Top 100.`
        };
      }
    }

    // 2. Fallback path: check 24h localStorage cache, then query live Wikipedia API
    if (!options.forceRefresh) {
      const cached = readCachedDeck(filters, storage, nowMs);
      if (cached) {
        const reshuffledSongs = shuffleFisherYates(cached.songs, options.randomFn);
        return {
          ok: true,
          deck: formatDynamicDeckMeta(filters, reshuffledSongs),
          fromCache: true,
          retriedWithLowerThreshold: false
        };
      }
    }

    const selectedDecades = filters.decades.length > 0
      ? filters.decades.slice()
      : [1960, 1970, 1980, 1990, 2000, 2010, 2020];

    // Build a balanced batch plan using gsrlimit=20 (avoids MediaWiki revision truncation)
    // and ALWAYS querying from minRank=1 so Top-10 hits are never skipped for any decade.
    const tasks = [];
    if (selectedDecades.length === 1) {
      const dec = selectedDecades[0];
      tasks.push({ decade: dec, minRank: 1, maxRank, offset: 0 });
      tasks.push({ decade: dec, minRank: 1, maxRank, offset: 20 });
      tasks.push({ decade: dec, minRank: 1, maxRank, offset: 40 });
    } else if (selectedDecades.length <= 3) {
      selectedDecades.forEach((dec) => {
        tasks.push({ decade: dec, minRank: 1, maxRank, offset: 0 });
        tasks.push({ decade: dec, minRank: 1, maxRank, offset: 20 });
      });
    } else {
      selectedDecades.slice(0, 7).forEach((dec) => {
        tasks.push({ decade: dec, minRank: 1, maxRank, offset: 0 });
      });
    }

    const lang = country.source === "enwiki" ? "en" : "de";
    const parser = country.source === "enwiki" ? parseEnWikiChartPage : parseDeWikiChartPage;

    const settled = await Promise.allSettled(
      tasks.map(async (task) => {
        const params = buildChartSearchParams(country, task.decade, task.minRank, task.maxRank, task.offset);
        const first = await executeWikiApiQuery(lang, params, options);
        const pagesMap = Object.assign({}, (first && first.query && first.query.pages) || {});
        // If MediaWiki truncated some page revisions and supplied rvcontinue, fetch one continuation batch
        if (first && first.continue && first.continue.rvcontinue) {
          try {
            const contParams = Object.assign({}, params, {
              continue: first.continue.continue || "||",
              rvcontinue: first.continue.rvcontinue
            });
            const second = await executeWikiApiQuery(lang, contParams, options);
            const morePages = (second && second.query && second.query.pages) || {};
            for (const [pid, page] of Object.entries(morePages)) {
              if (!pagesMap[pid] || (!pagesMap[pid].revisions && page.revisions)) {
                pagesMap[pid] = page;
              }
            }
          } catch (_) {
            // Keep first batch pages if continuation fails
          }
        }
        return pagesMap;
      })
    );

    let successCount = 0;
    let lastError = null;
    const rawItems = [];

    for (const outcome of settled) {
      if (outcome.status === "fulfilled" && outcome.value) {
        successCount += 1;
        const pages = Object.values(outcome.value);
        for (const page of pages) {
          const parsed = parser(page, country);
          if (parsed) rawItems.push(parsed);
        }
      } else if (outcome.status === "rejected") {
        lastError = outcome.reason;
      }
    }

    if (successCount === 0) {
      const code = (lastError && lastError.code) || "NETWORK_ERROR";
      const errorMessage = code === "TIMEOUT"
        ? "Die Chart-Suche hat zu lange gedauert – versuche es erneut oder wähle eine kuratierte Playlist."
        : "Keine Verbindung möglich – prüfe deine Internetverbindung oder wähle eine kuratierte Playlist.";
      return {
        ok: false,
        errorCode: code,
        retriedWithLowerThreshold: false,
        errorMessage
      };
    }

    const songs = sanitizeAndBuildChartSongs(rawItems, {
      maxYear: options.maxYear,
      maxRank,
      decades: filters.decades,
      maxPerArtist: MAX_CHART_SONGS_PER_ARTIST,
      randomFn: options.randomFn
    });

    if (songs.length < MIN_VALID_SONGS) {
      return {
        ok: false,
        errorCode: "TOO_FEW_SONGS",
        count: songs.length,
        retriedWithLowerThreshold: false,
        errorMessage: `Zu wenige ${chartDiff.label}-Chart-Hits für ${country.label} in dieser Auswahl – wähle weitere Jahrzehnte oder Top 30 / Top 100.`
      };
    }

    const deck = formatDynamicDeckMeta(filters, songs);
    writeCachedDeck(filters, deck, storage, nowMs);
    return {
      ok: true,
      deck,
      fromCache: false,
      retriedWithLowerThreshold: false
    };
  }

  /**
   * Main entry point for generating a dynamic playlist from Wikidata (or Wikipedia Charts for Chart-Hits).
   * Includes 24h localStorage caching, 16s AbortController timeout, and
   * 1 adaptive sitelink-threshold retry when < 25 valid songs are returned.
   */
  async function fetchDynamicPlaylist(rawFilters, options = {}) {
    const filters = normalizeFilters(rawFilters);
    const nowMs = Number.isFinite(Number(options.nowMs)) ? Number(options.nowMs) : Date.now();
    const storage = options.storage !== undefined ? options.storage : getDefaultStorage();

    if (filters.theme === "charts") {
      return fetchChartHitsPlaylist(filters, options, storage, nowMs);
    }

    if (!options.forceRefresh) {
      const cached = readCachedDeck(filters, storage, nowMs);
      if (cached) {
        const reshuffledSongs = shuffleFisherYates(cached.songs, options.randomFn);
        const freshDeck = formatDynamicDeckMeta(filters, reshuffledSongs);
        return {
          ok: true,
          deck: freshDeck,
          fromCache: true,
          retriedWithLowerThreshold: false
        };
      }
    }

    let retriedWithLowerThreshold = false;

    try {
      let songs = [];

      if (filters.themes.length > 1) {
        // Balanced multi-genre fetch: query each selected genre with its own proper
        // sitelink threshold (max 2 concurrent requests to avoid Wikidata rate limits)
        // so niche genres (e.g. Metal / Deutsch) aren't drowned out by mainstream Pop.
        const perGenreLimit = Math.max(160, Math.ceil(480 / filters.themes.length));
        const allBindings = [];
        let succeeded = 0;
        let lastErr = null;

        for (let i = 0; i < filters.themes.length; i += 2) {
          const batch = filters.themes.slice(i, i + 2);
          const outcomes = await Promise.allSettled(
            batch.map((tid) => {
              const singleFilter = {
                theme: tid,
                themes: [tid],
                decades: filters.decades,
                difficulty: filters.difficulty,
                themeLabels: filters.themeLabels
              };
              const q = buildSparqlQuery(singleFilter, {
                minSitelinksOverride: getMinSitelinks(tid, filters.difficulty),
                limit: perGenreLimit
              });
              return executeSparqlQuery(q, options);
            })
          );
          for (const o of outcomes) {
            if (o.status === "fulfilled" && Array.isArray(o.value)) {
              succeeded += 1;
              for (const row of o.value) allBindings.push(row);
            } else if (o.status === "rejected") {
              lastErr = o.reason;
            }
          }
        }

        if (succeeded === 0) {
          throw lastErr || Object.assign(new Error("Netzwerkfehler"), { code: "NETWORK_ERROR" });
        }

        songs = sanitizeAndBuildSongs(allBindings, {
          maxYear: options.maxYear,
          randomFn: options.randomFn
        });

        if (songs.length < RETRY_THRESHOLD_SONGS) {
          const baseCombined = getMinSitelinks(filters.themes, filters.difficulty);
          const halved = Math.max(1, Math.floor(baseCombined / 2));
          if (halved < baseCombined) {
            retriedWithLowerThreshold = true;
            try {
              const retryQuery = buildSparqlQuery(filters, { minSitelinksOverride: halved });
              const retryBindings = await executeSparqlQuery(retryQuery, options);
              const songs2 = sanitizeAndBuildSongs(allBindings.concat(retryBindings), {
                maxYear: options.maxYear,
                randomFn: options.randomFn
              });
              if (songs2.length > songs.length) songs = songs2;
            } catch (_) {
              // Keep initial results if retry fails
            }
          }
        }
      } else {
        const baseThreshold = getMinSitelinks(filters.theme, filters.difficulty);
        const query1 = buildSparqlQuery(filters, { minSitelinksOverride: baseThreshold });
        const bindings1 = await executeSparqlQuery(query1, options);
        songs = sanitizeAndBuildSongs(bindings1, {
          maxYear: options.maxYear,
          randomFn: options.randomFn
        });

        if (songs.length < RETRY_THRESHOLD_SONGS && baseThreshold > 1) {
          const halvedThreshold = Math.max(1, Math.floor(baseThreshold / 2));
          if (halvedThreshold < baseThreshold) {
            retriedWithLowerThreshold = true;
            try {
              const query2 = buildSparqlQuery(filters, { minSitelinksOverride: halvedThreshold });
              const bindings2 = await executeSparqlQuery(query2, options);
              const songs2 = sanitizeAndBuildSongs(bindings2, {
                maxYear: options.maxYear,
                randomFn: options.randomFn
              });
              if (songs2.length > songs.length) {
                songs = songs2;
              }
            } catch (_) {
              // Keep first attempt results if the adaptive retry fails
            }
          }
        }
      }

      if (songs.length < MIN_VALID_SONGS) {
        return {
          ok: false,
          errorCode: "TOO_FEW_SONGS",
          count: songs.length,
          retriedWithLowerThreshold,
          errorMessage: "Zu wenige Songs für diese Filter – wähle weitere Jahrzehnte oder eine niedrigere Bekanntheit."
        };
      }

      const deck = formatDynamicDeckMeta(filters, songs);
      writeCachedDeck(filters, deck, storage, nowMs);
      return {
        ok: true,
        deck,
        fromCache: false,
        retriedWithLowerThreshold
      };
    } catch (err) {
      const code = (err && err.code) || "NETWORK_ERROR";
      const errorMessage = code === "TIMEOUT"
        ? "Die Song-Suche hat zu lange gedauert – versuche es erneut oder wähle eine kuratierte Playlist."
        : "Keine Verbindung möglich – prüfe deine Internetverbindung oder wähle eine kuratierte Playlist.";
      return {
        ok: false,
        errorCode: code,
        retriedWithLowerThreshold,
        errorMessage
      };
    }
  }

  const exported = {
    WIKIDATA_SPARQL_ENDPOINT,
    DE_WIKI_API_ENDPOINT,
    EN_WIKI_API_ENDPOINT,
    CHART_DATASET_BASE_PATH,
    REQUEST_TIMEOUT_MS,
    MIN_VALID_SONGS,
    RETRY_THRESHOLD_SONGS,
    MAX_SONGS_PER_ARTIST,
    MAX_CHART_SONGS_PER_ARTIST,
    MAX_SELECTED_GENRES,
    MAX_PERSISTED_LAST_DECK_SONGS,
    CACHE_TTL_MS,
    CATEGORIES_CACHE_TTL_MS,
    CACHE_KEY_PREFIX,
    THEMES,
    CHART_COUNTRIES,
    DECADES,
    DIFFICULTIES,
    CHART_DIFFICULTIES,
    defaultFilters,
    isDynamicThemeId,
    isExclusiveTheme,
    extractDynamicGenreQid,
    normalizeTheme,
    normalizeThemes,
    normalizeCountry,
    normalizeDifficulty,
    normalizeDecades,
    normalizeFilters,
    registerDynamicCategories,
    getDynamicCategories,
    getAllThemes,
    getThemeMeta,
    getCountryMeta,
    getDifficultyMeta,
    getDifficultyOptions,
    getMinSitelinks,
    collapseDecadeRanges,
    buildYearFilter,
    buildThemeClauses,
    buildSparqlQuery,
    buildCategoriesSparqlQuery,
    buildRankRegex,
    buildChartSearchParams,
    formatGenreDisplayLabel,
    isRawQid,
    cleanSongTitle,
    stripWikitext,
    normalizeTextKey,
    normalizeDedupKey,
    shuffleFisherYates,
    sanitizeAndBuildSongs,
    parseDeWikiChartPage,
    parseEnWikiChartPage,
    parseStaticChartTracks,
    loadStaticChartDataset,
    sanitizeAndBuildChartSongs,
    formatThemesCompact,
    formatThemesLong,
    formatDecadesCompact,
    formatDecadesLong,
    extractSampleArtists,
    buildThemesKey,
    buildDecadesKey,
    buildCacheKey,
    filtersSignature,
    formatDynamicDeckMeta,
    readCachedDeck,
    writeCachedDeck,
    readCachedCategories,
    writeCachedCategories,
    saveLastDynamicDeck,
    loadLastDynamicDeck,
    mergeAudioHintPreservingYear,
    fetchDynamicCategories,
    fetchDynamicPlaylist
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  } else {
    root.TuneLineWikidataMusic = exported;
  }
})(typeof window !== "undefined" ? window : globalThis);
