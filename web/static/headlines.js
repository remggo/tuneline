/**
 * TuneLine Headline Data Source, Sanitizer, Category Classifier & Live Wikipedia Fetcher.
 * - Loads bundled German Wikipedia dataset (./decks/headlines_de.json) for instant offline play.
 * - Optionally enriches decks online via de.wikipedia.org REST OnThisDay API (CORS-free, no API key).
 * - Strictly sanitizes headline text to strip spoiler years, month names, and explicit dates.
 * - Caches live events per MM-DD in localStorage (24h TTL) and falls back cleanly when offline.
 */
(function (root) {
  "use strict";

  const CACHE_KEY = "tuneline_wiki_onthisday_cache_v1";
  const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
  const DEFAULT_MIN_YEAR = 1950;
  const MAX_HEADLINE_LEN = 165;
  const MIN_HEADLINE_LEN = 22;
  const MAX_SUMMARY_LEN = 170;
  const MIN_SUMMARY_LEN = 18;

  const DECK_ORDER = ["WORLD", "POLITICS", "SCIENCE", "CULTURE", "SPORT"];

  const GERMAN_MONTH_RE = /\b(?:Januar|Jänner|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\b/gi;
  const GERMAN_YEAR_RE = /\b(?:18|19|20)\d{2}\b/g;
  const DATE_PREFIX_RE = /^(?:Am\s+\d{1,2}\.\s*(?:[A-Za-zÄÖÜäöüß]+\s*)?(?:\d{4}\s*)?|Im\s+(?:Jahr(?:e)?\s+)?(?:\d{4}\s*)?|In\s+den\s+\d{4}er\s*(?:Jahren)?\s*|Seit\s+\d{4}\s*[,:]?\s*)/i;

  const SPORT_KEYWORDS = [
    "fußball", "weltmeister", "europameister", "olympia", "olympisch", "wm", "em",
    "bundesliga", "formel 1", "formel-1", "champions league", "wimbledon", "tour de france",
    "grand slam", "weltrekord", "basketball", "handball", "tennis", "boxen", "stadion",
    "ski", "leichtathletik", "medaille", "dfb", "nba", "fifa", "uefa", "pokalsieger"
  ];
  const SCIENCE_KEYWORDS = [
    "nasa", "esa", "raumfahrt", "mond", "mars", "satellit", "rakete", "raumstation",
    "teleskop", "cern", "physik", "chemie", "medizin", "impfstoff", "genom", "dna",
    "computer", "internet", "website", "software", "smartphone", "iphone", "apple",
    "microsoft", "google", "ki", "künstliche intelligenz", "algorithmus", "laser",
    "nobelpreis für", "entdeckt", "patent", "technik", "elektron", "virus", "pandemie",
    "komet", "sonde", "roboter", "konsole", "app", "e-mail", "sms", "web"
  ];
  const CULTURE_KEYWORDS = [
    "film", "kino", "oscar", "fernsehen", "tv", "serie", "zdf", "ard", "radio",
    "roman", "buch", "literatur", "autor", "musik", "album", "konzert", "festival",
    "eurovision", "song contest", "oper", "theater", "museum", "kunst", "ausstellung",
    "berlinale", "disney", "netflix", "premiere", "sendung", "popkultur", "band",
    "kathedrale", "architektur", "komponist", "regisseur", "schauspieler"
  ];

  function pressIcons() {
    return root.TuneLinePressIcons || null;
  }

  function validateWikiUrl(rawUrl) {
    const icons = pressIcons();
    if (icons && typeof icons.validateWikiUrl === "function") {
      return icons.validateWikiUrl(rawUrl);
    }
    if (typeof rawUrl !== "string") return "";
    try {
      const parsed = new URL(rawUrl.trim());
      return parsed.protocol === "https:" && parsed.hostname === "de.wikipedia.org" ? parsed.toString() : "";
    } catch (_) {
      return "";
    }
  }

  function monthLabelFor(month) {
    const icons = pressIcons();
    if (icons && typeof icons.monthLabelFor === "function") return icons.monthLabelFor(month);
    const list = ["", "Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
    const m = Number(month);
    return Number.isInteger(m) && m >= 1 && m <= 12 ? list[m] : "";
  }

  function getCategoryMeta(catId) {
    const icons = pressIcons();
    if (icons && typeof icons.getCategoryMeta === "function") return icons.getCategoryMeta(catId);
    return {
      id: "WORLD",
      deckId: "hl_world",
      label: "Weltgeschehen",
      deckName: "Alle Schlagzeilen",
      subtitle: "Politik, Technik, Kultur & Sport gemischt",
      accentHex: "#F8245B"
    };
  }

  function normalizeCategory(raw) {
    const upper = String(raw || "").toUpperCase();
    if (upper === "POLITICS" || upper === "SCIENCE" || upper === "CULTURE" || upper === "SPORT") {
      return upper;
    }
    return "POLITICS";
  }

  /**
   * Anti-spoiler sanitizer: removes 4-digit years, German month names, and explicit date prefixes.
   * Returns "" if the remaining text is too short, awkward, or still contains spoiler years.
   */
  function sanitizeHeadline(rawText, eventYear = null) {
    if (typeof rawText !== "string") return "";
    let text = rawText
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (!text) return "";

    // Remove leading date phrases like "Am 9. November 1989:" or "Im Jahr 1969"
    text = text.replace(DATE_PREFIX_RE, "");
    // Remove bare day-month patterns like "9. November" or "12. Mai"
    text = text.replace(/\b\d{1,2}\.\s*(?:Januar|Jänner|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\b/gi, "");
    // Remove bare parenthetical years or event year mentions
    text = text.replace(/\(\s*(?:18|19|20)\d{2}(?:\s*[-–/]\s*(?:18|19|20)?\d{2})?\s*\)/g, "");
    if (eventYear) {
      const yrRe = new RegExp(`\\b${String(eventYear)}\\b`, "g");
      text = text.replace(yrRe, "");
    }
    // Reject if another 4-digit year still appears in the body (avoids broken "auf  und" gaps)
    if (GERMAN_YEAR_RE.test(text)) {
      return "";
    }
    // Strip any remaining German month names
    text = text.replace(GERMAN_MONTH_RE, "");

    // Clean orphaned punctuation / prepositions created by stripping
    text = text
      .replace(/\s*[,;:]\s*[,;:]+/g, ", ")
      .replace(/^\s*(?:[:,;–—.-]|im\s+Jahr(?:e)?|im|am|an\s+einem|seit|von|in)\s+/i, "")
      .replace(/\s{2,}/g, " ")
      .replace(/\s+([,.;:!?])/g, "$1")
      .replace(/\(\s*\)/g, "")
      .trim();

    // Trim trailing stray punctuation or incomplete ellipsis
    text = text.replace(/[:;,]+$/, "").trim();

    if (text.length < MIN_HEADLINE_LEN) return "";
    if (text.length > MAX_HEADLINE_LEN) {
      const cut = text.slice(0, MAX_HEADLINE_LEN);
      const lastSpace = cut.lastIndexOf(" ");
      text = (lastSpace > 60 ? cut.slice(0, lastSpace) : cut).replace(/[,;:–—-]+$/, "").trim() + "…";
    }

    // Capitalize first letter if lowercased after stripping prefix
    if (text.length > 0 && /[a-zäöüß]/.test(text[0])) {
      text = text[0].toUpperCase() + text.slice(1);
    }

    // Final hard anti-spoiler guard
    if (/\b(?:18|19|20)\d{2}\b/.test(text)) return "";
    return text;
  }

  const SUMMARY_ABBREV_RE = /(?:\b(?:z\.\s*B|u\.\s*a|d\.\s*h|v\.\s*Chr|n\.\s*Chr|K\.\s*o|bzw|ca|Dr|Prof|Nr|St|Mio|Mrd|Jh|usw|inkl|max|min|geb|gest|engl|franz|lat|dt|Jan|Feb|Mär|Apr|Jun|Jul|Aug|Sep|Sept|Okt|Nov|Dez|S|V|II|III|IV|VI|VII|VIII|IX|XI|XII|XIII|XIV|XV|XVI|XVII|XVIII|XIX|XX|XXI)|(?:\b\d{1,3}))\.$/i;
  const SUMMARY_INITIAL_RE = /(?:^|[\s(])[A-ZÄÖÜ]\.$/;

  function decodeBasicEntities(str) {
    return str
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&ndash;/gi, "–")
      .replace(/&mdash;/gi, "—");
  }

  /**
   * Produces a clean, concise 1-sentence plain-text summary (max 170 chars) for the Reveal Modal.
   * Strips HTML, Wikipedia IPA/birth-death parentheticals, and avoids repeating the headline verbatim.
   */
  function sanitizeSummary(rawExtract, headline = "") {
    if (typeof rawExtract !== "string") return "";
    let text = decodeBasicEntities(rawExtract.replace(/<[^>]*>/g, " "))
      .replace(/[\r\n\t]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (!text) return "";

    // Remove square-bracket pronunciation / IPA notes like "[kaˈsiːni]"
    text = text.replace(/\s*\[[^\]]{1,80}\]/g, "");

    // Strip typical Wikipedia leading parentheticals (birth/death dates, IPA, language notes, official aliases)
    for (let pass = 0; pass < 3; pass++) {
      const next = text.replace(
        /\s*\(([^()]{1,120})\)/g,
        (match, inner, offset) => {
          if (offset > 95) return match;
          const looksMeta = /[*†/]|geb\.|gest\.|engl\.|englisch|franz\.|französisch|lat\.|lateinisch|altgr\.|griech\.|dt\.|deutsch|kurz|abgekürzt|Aussprache|offiziell|span\.|ital\.|russ\.|arab\.|chin\.|jap\./i.test(inner);
          return looksMeta ? "" : match;
        }
      );
      if (next === text) break;
      text = next;
    }

    text = text
      .replace(/\s+/g, " ")
      .replace(/\s+([,.;:!?])/g, "$1")
      .replace(/\(\s*\)/g, "")
      .trim();

    if (!text) return "";

    // Extract first complete sentence while respecting German abbreviations, initials & ordinal dates
    let firstSentence = text;
    const endRe = /([.!?])(?:\s+|$)/g;
    let m;
    while ((m = endRe.exec(text)) !== null) {
      const endIdx = m.index + 1;
      const prefix = text.slice(0, endIdx);
      const after = text.slice(endIdx).trimStart();
      if (m[1] === "." && (SUMMARY_ABBREV_RE.test(prefix) || (after.length > 0 && SUMMARY_INITIAL_RE.test(prefix)))) {
        continue;
      }
      // Also guard ordinal month dates like "9. November" or "113. Minute"
      if (m[1] === "." && /\b\d{1,3}\.$/.test(prefix) && /^(?:Januar|Jänner|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|Jahrhundert|Jh\.|Platz|Rang|Weltkrieg|Staffel|Teil|Minute)\b/i.test(after)) {
        continue;
      }
      if (prefix.length >= MIN_SUMMARY_LEN) {
        firstSentence = prefix;
        break;
      }
    }

    firstSentence = firstSentence.trim();
    if (firstSentence.length > MAX_SUMMARY_LEN) {
      const cut = firstSentence.slice(0, MAX_SUMMARY_LEN - 5); // <= 165 chars before ellipsis
      const lastSpace = cut.lastIndexOf(" ");
      firstSentence = (lastSpace > 60 ? cut.slice(0, lastSpace) : cut)
        .replace(/[,;:–—-]+$/, "")
        .trim() + "…";
    }

    if (firstSentence.length < MIN_SUMMARY_LEN) return "";

    // Suppress summary if it essentially just repeats the headline text
    if (headline) {
      const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9äöüß]+/g, "");
      const nh = norm(headline);
      const ns = norm(firstSentence);
      if (nh && ns && (ns === nh || (ns.length <= nh.length + 12 && (ns.includes(nh) || nh.includes(ns))))) {
        return "";
      }
    }

    return firstSentence;
  }

  function classifyHeadlineCategory(text, pages) {
    const pageTitles = Array.isArray(pages)
      ? pages.map((p) => String((p && (p.normalizedtitle || p.title || p.extract)) || "")).join(" ")
      : "";
    const hay = `${text || ""} ${pageTitles}`.toLowerCase();

    const score = (keywords) => {
      let s = 0;
      for (const kw of keywords) {
        if (hay.includes(kw)) s += 1;
      }
      return s;
    };

    const sportScore = score(SPORT_KEYWORDS);
    const scienceScore = score(SCIENCE_KEYWORDS);
    const cultureScore = score(CULTURE_KEYWORDS);

    if (sportScore > 0 && sportScore >= scienceScore && sportScore >= cultureScore) return "SPORT";
    if (scienceScore > 0 && scienceScore >= cultureScore) return "SCIENCE";
    if (cultureScore > 0) return "CULTURE";
    return "POLITICS";
  }

  function normalizeHeadlineItem(raw, fallbackMonth = 1, source = "bundled") {
    if (!raw || typeof raw !== "object") return null;
    const year = Number(raw.y != null ? raw.y : raw.year);
    if (!Number.isInteger(year) || year < DEFAULT_MIN_YEAR || year > 2030) return null;

    const rawMonth = Number(raw.m != null ? raw.m : (raw.month != null ? raw.month : fallbackMonth));
    const month = Number.isInteger(rawMonth) && rawMonth >= 1 && rawMonth <= 12 ? rawMonth : 1;

    const rawHeadline = raw.h != null ? raw.h : (raw.headline != null ? raw.headline : raw.title);
    const headline = sanitizeHeadline(rawHeadline, year);
    if (!headline) return null;

    const category = normalizeCategory(raw.c != null ? raw.c : raw.category);
    const wikiTitle = String(raw.w != null ? raw.w : (raw.wikiTitle || "")).trim();
    const wikiUrl = validateWikiUrl(raw.u != null ? raw.u : (raw.wikiUrl || ""));
    const rawSummary = raw.s != null ? raw.s : (raw.summary != null ? raw.summary : "");
    const summary = sanitizeSummary(rawSummary, headline);

    const id = String(raw.id || `hl_${year}_${month}_${headline.slice(0, 12).replace(/[^a-z0-9]/gi, "").toLowerCase()}`);

    const item = {
      id,
      contentType: "HEADLINES",
      headline,
      title: headline,
      artist: getCategoryMeta(category).label,
      year,
      month,
      monthLabel: monthLabelFor(month),
      category,
      wikiTitle,
      wikiUrl,
      source
    };
    if (summary) item.summary = summary;
    return item;
  }

  function dedupeHeadlines(items) {
    const seen = new Set();
    const out = [];
    for (const item of items) {
      if (!item || !item.headline) continue;
      const key = `${item.year}|${item.headline.toLowerCase().replace(/[^a-z0-9äöüß]+/g, "").slice(0, 48)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out;
  }

  function buildHeadlineDecks(items) {
    const normalized = (Array.isArray(items) ? items : [])
      .map((item) => (item && item.headline && item.contentType === "HEADLINES" ? item : normalizeHeadlineItem(item)))
      .filter(Boolean);
    const clean = dedupeHeadlines(normalized);
    return DECK_ORDER.map((catId) => {
      const meta = getCategoryMeta(catId);
      const songs = catId === "WORLD"
        ? clean.slice()
        : clean.filter((item) => item.category === catId);
      return {
        id: meta.deckId,
        contentType: "HEADLINES",
        category: catId,
        name: meta.deckName,
        subtitle: meta.subtitle,
        accentHex: meta.accentHex,
        songs
      };
    });
  }

  function readCache() {
    try {
      if (typeof localStorage === "undefined") return {};
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function writeCache(cache) {
    try {
      if (typeof localStorage === "undefined") return;
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch (_) {}
  }

  function parseOnThisDayPayload(payload, month, minYear = DEFAULT_MIN_YEAR) {
    const events = payload && Array.isArray(payload.events) ? payload.events : [];
    const results = [];
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const year = Number(ev && ev.year);
      if (!Number.isInteger(year) || year < minYear || year > 2030) continue;

      const cleanText = sanitizeHeadline(ev.text || "", year);
      if (!cleanText) continue;

      const pages = Array.isArray(ev.pages) ? ev.pages : [];
      const firstPage = pages.find((p) => p && p.content_urls && p.content_urls.desktop && p.content_urls.desktop.page) || pages[0] || null;
      const rawUrl = firstPage && firstPage.content_urls && firstPage.content_urls.desktop
        ? firstPage.content_urls.desktop.page
        : "";
      const wikiUrl = validateWikiUrl(rawUrl);
      const wikiTitle = firstPage ? String(firstPage.normalizedtitle || firstPage.title || "").trim() : "";
      let summary = sanitizeSummary((firstPage && firstPage.extract) || "", cleanText);
      if (!summary && pages.length > 1) {
        for (let pi = 0; pi < pages.length && !summary; pi++) {
          const cand = pages[pi];
          if (cand && cand !== firstPage && cand.extract) {
            summary = sanitizeSummary(cand.extract, cleanText);
          }
        }
      }
      if (!summary && firstPage && firstPage.description) {
        const desc = String(firstPage.description).trim();
        if (desc.length >= 12) {
          summary = sanitizeSummary(wikiTitle ? `${wikiTitle}: ${desc}.` : `${desc}.`, cleanText);
        }
      }
      const category = classifyHeadlineCategory(ev.text || cleanText, pages);

      const entry = {
        id: `wiki_${month}_${year}_${i}`,
        contentType: "HEADLINES",
        headline: cleanText,
        title: cleanText,
        artist: getCategoryMeta(category).label,
        year,
        month,
        monthLabel: monthLabelFor(month),
        category,
        wikiTitle,
        wikiUrl,
        source: "live"
      };
      if (summary) entry.summary = summary;
      results.push(entry);
    }
    return results;
  }

  async function fetchWithTimeout(url, timeoutMs, fetchFn) {
    const fn = fetchFn || (typeof fetch === "function" ? fetch : null);
    if (!fn) throw new Error("Fetch API nicht verfügbar");
    if (typeof AbortController === "undefined") {
      return fn(url, { headers: { Accept: "application/json" } });
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      return await fn(url, {
        headers: { Accept: "application/json" },
        signal: ctrl.signal
      });
    } finally {
      clearTimeout(timer);
    }
  }

  function pickTargetDates(count = 3, baseDate = new Date()) {
    const out = [];
    const seen = new Set();
    const addDate = (d) => {
      const m = d.getMonth() + 1;
      const day = d.getDate();
      const key = `${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ month: m, day, key });
    };
    addDate(baseDate);
    for (let i = 1; i < count; i++) {
      const d = new Date(baseDate.getTime());
      d.setDate(d.getDate() - (i * 37 + Math.floor(Math.random() * 14)));
      addDate(d);
    }
    return out;
  }

  async function loadBundledHeadlines(options = {}) {
    const fetchFn = options.fetchFn || (typeof fetch === "function" ? fetch : null);
    if (!fetchFn) {
      return { items: [], decks: buildHeadlineDecks([]) };
    }
    const res = await fetchFn("./decks/headlines_de.json", { cache: "no-cache" });
    if (!res || !res.ok) {
      throw new Error("Bundled headline deck konnte nicht geladen werden.");
    }
    const rawList = await res.json();
    const items = [];
    if (Array.isArray(rawList)) {
      for (const raw of rawList) {
        const norm = normalizeHeadlineItem(raw, 1, "bundled");
        if (norm) items.push(norm);
      }
    }
    const clean = dedupeHeadlines(items);
    return { items: clean, decks: buildHeadlineDecks(clean) };
  }

  async function fetchLiveWikipediaEvents(options = {}) {
    const daysCount = Math.max(1, Math.min(6, Number(options.daysCount) || 3));
    const timeoutMs = Number(options.timeoutMs) || 6500;
    const minYear = Number(options.minYear) || DEFAULT_MIN_YEAR;
    const forceRefresh = !!options.forceRefresh;
    const nowMs = typeof options.nowMs === "number" ? options.nowMs : Date.now();
    const fetchFn = options.fetchFn || (typeof fetch === "function" ? fetch : null);
    const dates = Array.isArray(options.dates) && options.dates.length > 0
      ? options.dates
      : pickTargetDates(daysCount, options.baseDate || new Date(nowMs));

    const cache = readCache();
    let cacheChanged = false;
    let fetchedAny = false;
    let failedCount = 0;
    const collected = [];

    for (const dt of dates) {
      const mm = String(dt.month).padStart(2, "0");
      const dd = String(dt.day).padStart(2, "0");
      const key = `${mm}-${dd}`;
      const cachedEntry = cache[key];
      if (!forceRefresh && cachedEntry && Array.isArray(cachedEntry.items) && (nowMs - Number(cachedEntry.ts || 0)) < CACHE_TTL_MS) {
        collected.push(...cachedEntry.items);
        fetchedAny = true;
        continue;
      }

      const url = `https://de.wikipedia.org/api/rest_v1/feed/onthisday/events/${mm}/${dd}`;
      try {
        const res = await fetchWithTimeout(url, timeoutMs, fetchFn);
        if (!res || !res.ok) throw new Error(`HTTP ${res ? res.status : "ERR"}`);
        const json = await res.json();
        const parsed = parseOnThisDayPayload(json, dt.month, minYear);
        if (parsed.length > 0) {
          cache[key] = { ts: nowMs, items: parsed };
          cacheChanged = true;
          collected.push(...parsed);
          fetchedAny = true;
        }
      } catch (_) {
        failedCount += 1;
        // Use stale cache if available for this day
        if (cachedEntry && Array.isArray(cachedEntry.items)) {
          collected.push(...cachedEntry.items);
        }
      }
    }

    if (cacheChanged) writeCache(cache);

    const unique = dedupeHeadlines(collected);
    if (!fetchedAny && unique.length === 0) {
      return {
        ok: false,
        offline: true,
        addedItems: [],
        failedCount
      };
    }

    return {
      ok: true,
      offline: failedCount > 0 && !fetchedAny,
      addedItems: unique,
      failedCount
    };
  }

  function mergeHeadlineItems(baseItems, liveItems) {
    return dedupeHeadlines((Array.isArray(baseItems) ? baseItems : []).concat(Array.isArray(liveItems) ? liveItems : []));
  }

  const exported = {
    CACHE_KEY,
    DECK_ORDER,
    sanitizeHeadline,
    sanitizeSummary,
    classifyHeadlineCategory,
    normalizeHeadlineItem,
    dedupeHeadlines,
    buildHeadlineDecks,
    parseOnThisDayPayload,
    loadBundledHeadlines,
    fetchLiveWikipediaEvents,
    mergeHeadlineItems
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  } else {
    root.TuneLineHeadlines = exported;
  }
})(typeof window !== "undefined" ? window : globalThis);
