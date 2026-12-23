import { GoogleGenAI } from '@google/genai';

export type MaleScoutTier =
  | 'ALL'
  | 'leumit'
  | 'youth_premier'
  | 'youth_u17'
  | 'youth_u16'
  | 'youth_u14_u15'
  | 'national_youth';

export type MaleScoutPositionFilter =
  | 'ALL'
  | 'GK'
  | 'CB'
  | 'FB'
  | 'DM'
  | 'CM'
  | 'AM'
  | 'W'
  | 'ST';

export type MaleScoutTimeframe = '3m' | '6m' | 'season_26_27' | '12m';

export type MaleScoutAgentCategory =
  | 'not_mentioned'
  | 'tm_blank'
  | 'needs_verification'
  | 'has_agent';

export interface MaleScoutingSearchFilters {
  birthYearFrom: number; // 2004..2013
  birthYearTo: number;   // 2004..2013
  tier: MaleScoutTier;
  position: MaleScoutPositionFilter;
  regionOrClubs?: string;
  timeframe: MaleScoutTimeframe;
  forceRefresh?: boolean;
}

export interface MaleScoutDiscoveredLead {
  name: string;
  birthYearOrAge: string;
  position: string;
  clubAndLeague: string;
  scoutingReason: string;
  agentIndication: string;
  agentCategory: MaleScoutAgentCategory;
  sourceTitle: string;
  sourceUrl: string;
  sourceVerified: boolean;
}

export interface MaleScoutDirectLink {
  id: string;
  group: 'senior' | 'youth' | 'media';
  labelHe: string;
  labelEn: string;
  descriptionHe: string;
  descriptionEn: string;
  url: string;
}

export interface MaleScoutCitationSource {
  title: string;
  url: string;
}

export interface MaleScoutingSearchResponse {
  leads: MaleScoutDiscoveredLead[];
  gapsAndRecommendations: string;
  sources: MaleScoutCitationSource[];
  directSearchLinks: MaleScoutDirectLink[];
  cached: boolean;
  quotaLimited?: boolean;
  errorMessage?: string;
  fetchedAt: string;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const COOLDOWN_MS = 5 * 60 * 1000;
const searchCache = new Map<string, { expiresAt: number; payload: MaleScoutingSearchResponse }>();
let quotaCooldownUntil = 0;

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function sanitizeText(val: unknown, maxLen = 240): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeHttpsUrl(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed.startsWith('https://') && !trimmed.startsWith('http://')) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function isQuotaError(err: unknown): boolean {
  if (!err) return false;
  const raw = err instanceof Error ? `${(err as any).status || ''} ${(err as any).code || ''} ${err.message}` : String(err);
  const lower = raw.toLowerCase();
  return lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota');
}

function getTierMeta(tier: MaleScoutTier): { labelHe: string; labelEn: string; queryHe: string; queryEn: string } {
  switch (tier) {
    case 'leumit':
      return {
        labelHe: 'ליגה לאומית בוגרים',
        labelEn: 'Liga Leumit (Senior)',
        queryHe: '"ליגה לאומית"',
        queryEn: '"Liga Leumit" Israel',
      };
    case 'youth_premier':
      return {
        labelHe: 'ליגת העל לנוער (U19)',
        labelEn: 'Youth Premier League (U19)',
        queryHe: '"ליגת העל לנוער" OR "נוער על"',
        queryEn: 'Israel U19 Youth Premier League',
      };
    case 'youth_u17':
      return {
        labelHe: "נערים א' על (U17)",
        labelEn: "Na'arim A Premier (U17)",
        queryHe: `"נערים א'"`,
        queryEn: 'Israel U17 youth',
      };
    case 'youth_u16':
      return {
        labelHe: "נערים ב' (U16)",
        labelEn: "Na'arim B (U16)",
        queryHe: `"נערים ב'"`,
        queryEn: 'Israel U16 youth',
      };
    case 'youth_u14_u15':
      return {
        labelHe: "נערים ג' / ילדים א' (U14–U15)",
        labelEn: "Na'arim C / U14–U15",
        queryHe: `"נערים ג'" OR "ילדים א'"`,
        queryEn: 'Israel U14 U15 youth',
      };
    case 'national_youth':
      return {
        labelHe: 'נבחרות צעירות (סגל / זימונים)',
        labelEn: 'Israel Youth National Teams',
        queryHe: '"נבחרת הנוער" OR "נבחרת הנערים" OR "סגל מורחב"',
        queryEn: 'Israel U19 OR U17 OR U16 national team squad',
      };
    default:
      return {
        labelHe: 'ליגה לאומית + אקדמיות נוער (U14–U19)',
        labelEn: 'All (Liga Leumit + Youth U14–U19)',
        queryHe: '("ליגה לאומית" OR "ליגת העל לנוער" OR "נערים א\'" OR "נערים ב\'" OR "נערים ג\'")',
        queryEn: '("Liga Leumit" OR "Israel U19" OR "Israel U17")',
      };
  }
}

function getPositionMeta(position: MaleScoutPositionFilter): { labelHe: string; labelEn: string; queryHe: string } {
  switch (position) {
    case 'GK': return { labelHe: 'שוער', labelEn: 'Goalkeeper (GK)', queryHe: 'שוער' };
    case 'CB': return { labelHe: 'בלם', labelEn: 'Centre-Back (CB)', queryHe: 'בלם' };
    case 'FB': return { labelHe: 'מגן (ימין/שמאל)', labelEn: 'Full-Back (LB/RB)', queryHe: 'מגן' };
    case 'DM': return { labelHe: 'קשר אחורי (6)', labelEn: 'Holding Midfielder (6)', queryHe: '"קשר אחורי" OR "קשר 6"' };
    case 'CM': return { labelHe: 'קשר מרכזי (6/8)', labelEn: 'Central Midfielder (6/8)', queryHe: 'קשר' };
    case 'AM': return { labelHe: 'קשר התקפי (10)', labelEn: 'Attacking Midfielder (10)', queryHe: '"קשר התקפי"' };
    case 'W': return { labelHe: 'כנף / קיצוני', labelEn: 'Winger (LW/RW)', queryHe: 'כנף OR קיצוני' };
    case 'ST': return { labelHe: 'חלוץ', labelEn: 'Striker (ST)', queryHe: 'חלוץ' };
    default: return { labelHe: 'כל העמדות', labelEn: 'All Positions', queryHe: '' };
  }
}

function getTimeframeMeta(tf: MaleScoutTimeframe): { labelHe: string; labelEn: string; tbs?: string } {
  switch (tf) {
    case '3m': return { labelHe: '3 חודשים אחרונים', labelEn: 'Last 3 months', tbs: 'qdr:m3' };
    case '6m': return { labelHe: '6 חודשים אחרונים', labelEn: 'Last 6 months', tbs: 'qdr:m6' };
    case 'season_26_27': return { labelHe: 'עונת 2026/27', labelEn: '2026/27 Season', tbs: 'qdr:y' };
    default: return { labelHe: '12 חודשים אחרונים', labelEn: 'Last 12 months', tbs: 'qdr:y' };
  }
}

export function buildMaleScoutingDirectLinks(filters: MaleScoutingSearchFilters): MaleScoutDirectLink[] {
  const fromY = Math.min(filters.birthYearFrom, filters.birthYearTo);
  const toY = Math.max(filters.birthYearFrom, filters.birthYearTo);
  const tierMeta = getTierMeta(filters.tier);
  const posMeta = getPositionMeta(filters.position);
  const tfMeta = getTimeframeMeta(filters.timeframe);
  const region = (filters.regionOrClubs || '').trim();
  const yearsHint = fromY === toY ? `${fromY}` : `${fromY}..${toY}`;

  const googleUrl = (query: string, useTbs = true) => {
    const base = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    return useTbs && tfMeta.tbs ? `${base}&tbs=${tfMeta.tbs}` : base;
  };

  return [
    {
      id: 'tm_no_agent',
      group: 'senior',
      labelHe: 'Transfermarkt — שחקנים ללא סוכן / שדה ריק',
      labelEn: 'Transfermarkt — "No agent" / Blank Lead',
      descriptionHe: `חיפוש ישראלים (${yearsHint}) ב-${tierMeta.labelHe} עם אינדיקציה ראשונית ל-without agent`,
      descriptionEn: `Israeli leads (${yearsHint}) in ${tierMeta.labelEn} showing blank/"without agent" field`,
      url: googleUrl(`(site:transfermarkt.com OR site:transfermarkt.co.il) Israel ${tierMeta.queryEn} ("without agent" OR "no agent") ${posMeta.labelEn !== 'All Positions' ? posMeta.labelEn : ''} ${region}`, false),
    },
    {
      id: 'ifa_scorers',
      group: 'youth',
      labelHe: 'התאחדות לכדורגל (football.org.il) — מלכי שערים / סגלים',
      labelEn: 'IFA (football.org.il) — Top Scorers & Call-ups',
      descriptionHe: `דיווחי ליגות, מלכי שערים וזימוני נבחרות צעירות (${yearsHint})`,
      descriptionEn: `Official league reports, top scorers, and youth national team call-ups (${yearsHint})`,
      url: googleUrl(`site:football.org.il ${tierMeta.queryHe} ("מלכי שערים" OR "שער" OR "נבחרת" OR "סגל") ${region}`),
    },
    {
      id: 'one_signings',
      group: 'media',
      labelHe: 'ONE — החתמות והקפצות (ללא "באמצעות סוכנו")',
      labelEn: 'ONE — Signings & Promotions (Exclude Agent Phrase)',
      descriptionHe: 'חפש הודעות "חתם ב" / "הוקפץ לבוגרים" / "עלה מהנוער" ללא אזכור סוכן',
      descriptionEn: 'Filters out articles containing "באמצעות סוכנו" to surface unverified leads',
      url: googleUrl(`site:one.co.il ${tierMeta.queryHe} ("חתם ב" OR "האריך חוזה" OR "הוקפץ לבוגרים" OR "עלה מהנוער") -"באמצעות סוכנו" ${posMeta.queryHe} ${region}`),
    },
    {
      id: 'sport5_youth',
      group: 'media',
      labelHe: 'Sport5 — סיקור נוער ולאומית',
      labelEn: 'Sport5 — Youth & Liga Leumit Coverage',
      descriptionHe: 'חיפוש ידיעות החתמה, שלושערים וזימונים לנבחרות צעירות',
      descriptionEn: 'Signings, standout performances, and youth national call-ups',
      url: googleUrl(`site:sport5.co.il ${tierMeta.queryHe} ("חתם" OR "נבחרת" OR "נוער" OR "שלושער") -"באמצעות סוכנו" ${posMeta.queryHe} ${region}`),
    },
    {
      id: 'walla_israelhayom',
      group: 'media',
      labelHe: 'Walla & ישראל היום — אזכורים והודעות',
      labelEn: 'Walla & Israel Hayom — News & Signings',
      descriptionHe: 'מציאת קידומים מהנוער ושחקנים בולטים בלאומית',
      descriptionEn: 'Youth promotions and standout Liga Leumit performers',
      url: googleUrl(`(site:walla.co.il OR site:israelhayom.co.il) ${tierMeta.queryHe} ("חתם" OR "עלה מהנוער" OR "נבחרת" OR "מצטיין") -"באמצעות סוכנו" ${region}`),
    },
    {
      id: 'local_youth_sites',
      group: 'youth',
      labelHe: 'אתרי שטח (Davar1 / Goler1 / Emesh) — כדורגל ישראלי',
      labelEn: 'Local Media (Davar1 / Goler1 / Emesh)',
      descriptionHe: 'סיקור עומק של ליגות נוער, נערים וליגה לאומית',
      descriptionEn: 'Grassroots Israeli youth academies and lower-tier senior coverage',
      url: googleUrl(`(site:davar1.co.il OR site:goler1.co.il OR site:emesh.co.il) ${tierMeta.queryHe} ("חתם" OR "נוער" OR "נערים" OR "שער" OR "הוקפץ") ${region}`),
    },
  ];
}

function getCacheKey(f: MaleScoutingSearchFilters): string {
  return JSON.stringify({
    from: Math.min(f.birthYearFrom, f.birthYearTo),
    to: Math.max(f.birthYearFrom, f.birthYearTo),
    tier: f.tier,
    pos: f.position,
    reg: (f.regionOrClubs || '').trim().toLowerCase(),
    tf: f.timeframe,
  });
}

function normalizeAgentCategory(rawCat: unknown, rawText: string): MaleScoutAgentCategory {
  const c = String(rawCat || '').toLowerCase();
  const t = rawText.toLowerCase();
  if (c === 'has_agent' || t.includes('באמצעות סוכנ') || t.includes('מיוצג')) return 'has_agent';
  if (c === 'tm_blank' || t.includes('tm ריק') || t.includes('no agent') || t.includes('without agent') || t.includes('ריק')) return 'tm_blank';
  if (c === 'not_mentioned' || t.includes('לא צוין')) return 'not_mentioned';
  return 'needs_verification';
}

function buildDefaultGapsText(filters: MaleScoutingSearchFilters): string {
  const fromY = Math.min(filters.birthYearFrom, filters.birthYearTo);
  const toY = Math.max(filters.birthYearFrom, filters.birthYearTo);
  const tierMeta = getTierMeta(filters.tier);
  return [
    `עבור טווח השנתונים ${fromY}–${toY} ב${tierMeta.labelHe}, חלק גדול מהנתונים בליגות נערים (U14–U16) ודוחות הדקות המדויקים אינם מאונדקסים באופן מלא במנועי חיפוש ציבוריים.`,
    `צעדי המשך מומלצים: (1) לעבור ישירות על טבלאות מלכי השערים ודוחות המשחק באתר ההתאחדות (football.org.il) לפי מחוז וליגה; (2) לאמת כל שם מול שדה הסוכן ב-Transfermarkt ומול הודעות רשמיות של המועדון ("באמצעות סוכנו" vs ללא אזכור סוכן); (3) לצפות בתקצירים/משחקים מלאים ב-Veo / Pixellot או במגרש לפני פנייה ראשונית.`,
  ].join('\n');
}

export async function searchMaleIsraeliProspects(
  rawFilters: MaleScoutingSearchFilters
): Promise<MaleScoutingSearchResponse> {
  const y1 = clamp(Number(rawFilters.birthYearFrom) || 2006, 2004, 2013);
  const y2 = clamp(Number(rawFilters.birthYearTo) || 2009, 2004, 2013);
  const filters: MaleScoutingSearchFilters = {
    birthYearFrom: Math.min(y1, y2),
    birthYearTo: Math.max(y1, y2),
    tier: (['ALL', 'leumit', 'youth_premier', 'youth_u17', 'youth_u16', 'youth_u14_u15', 'national_youth'].includes(rawFilters.tier)
      ? rawFilters.tier
      : 'ALL') as MaleScoutTier,
    position: (['ALL', 'GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST'].includes(rawFilters.position)
      ? rawFilters.position
      : 'ALL') as MaleScoutPositionFilter,
    regionOrClubs: sanitizeText(rawFilters.regionOrClubs || '', 120) || undefined,
    timeframe: (['3m', '6m', 'season_26_27', '12m'].includes(rawFilters.timeframe)
      ? rawFilters.timeframe
      : '6m') as MaleScoutTimeframe,
    forceRefresh: Boolean(rawFilters.forceRefresh),
  };

  const directSearchLinks = buildMaleScoutingDirectLinks(filters);
  const cacheKey = getCacheKey(filters);
  const now = Date.now();

  if (!filters.forceRefresh) {
    const hit = searchCache.get(cacheKey);
    if (hit && hit.expiresAt > now) {
      return { ...hit.payload, cached: true };
    }
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      leads: [],
      gapsAndRecommendations: buildDefaultGapsText(filters),
      sources: [],
      directSearchLinks,
      cached: false,
      errorMessage: 'Server search key is not configured. Use the pre-filtered Transfermarkt, IFA, ONE, Sport5, and Walla research links below to gather verified leads, or add a lead manually to your shortlist.',
      fetchedAt: new Date().toISOString(),
    };
  }

  if (now < quotaCooldownUntil) {
    return {
      leads: [],
      gapsAndRecommendations: buildDefaultGapsText(filters),
      sources: [],
      directSearchLinks,
      cached: false,
      quotaLimited: true,
      errorMessage: 'Live automated search grounding quota is temporarily reached. Use the direct pre-filtered source links below (Transfermarkt / IFA / ONE / Sport5 / Walla / Davar1 / Goler1), and save verified leads to your shortlist.',
      fetchedAt: new Date().toISOString(),
    };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const tierMeta = getTierMeta(filters.tier);
  const posMeta = getPositionMeta(filters.position);
  const tfMeta = getTimeframeMeta(filters.timeframe);
  const currentYear = 2026;
  const ageMin = currentYear - filters.birthYearTo;
  const ageMax = currentYear - filters.birthYearFrom;

  const prompt = [
    `Role: You are an elite Israeli football scout and research analyst working for a licensed football agency in Israel.`,
    `Objective: Identify promising, potentially unrepresented Israeli MALE football players using ONLY publicly indexed, verifiable online sources returned by Google Search.`,
    ``,
    `Search Parameters:`,
    `- Birth Year(s) / Age: ${filters.birthYearFrom}–${filters.birthYearTo} (approx. ages ${ageMin}–${ageMax}).`,
    `- League / Tier: ${tierMeta.labelHe} (${tierMeta.labelEn}).`,
    `- Position(s): ${posMeta.labelHe} (${posMeta.labelEn}).`,
    filters.regionOrClubs ? `- Region / Specific Clubs: ${filters.regionOrClubs}.` : `- Region / Specific Clubs: All regions in Israel.`,
    `- Timeframe for news/reports: ${tfMeta.labelHe} (${tfMeta.labelEn}).`,
    ``,
    `Target Sources to Search:`,
    `- Senior / Liga Leumit: site:transfermarkt.com OR site:transfermarkt.co.il (Israeli Liga Leumit players with "no agent", "without agent", or blank agent fields, youth promotions, loan returns).`,
    `- Israeli sports media: site:one.co.il, site:sport5.co.il, site:walla.co.il, site:israelhayom.co.il ("חתם ב", "האריך חוזה", "הוקפץ לבוגרים", "עלה מהנוער") checking specifically for "באמצעות סוכנו" (has agent) vs no agent mentioned.`,
    `- Youth / Academies: site:football.org.il (top scorers / מלכי שערים, U14-U19 match reports, Israel youth national team call-ups), plus ONE/Sport5/Walla/davar1.co.il/goler1.co.il/emesh.co.il.`,
    ``,
    `STRICT SEARCH & GROUNDING RULES:`,
    `1. Do NOT invent, guess, or hallucinate ANY player names, stats, birth years, clubs, URLs, or agent statuses.`,
    `2. Every player listed MUST include a direct verifiable https URL from Google Search results. If you cannot verify a specific detail (like birth year, position, or agent status), explicitly write "Not verified online" / "לא אומת ברשת".`,
    `3. Do NOT assume a player is without an agent just because Transfermarkt says "no agent" or is blank — treat it as a lead for verification only, and flag news mentions of "באמצעות סוכנו".`,
    `4. If fewer than 3–10 verifiable Israeli male leads are found in search results, return ONLY the ones you actually verified — NEVER pad the list.`,
    `5. All player table fields and "gapsAndRecommendations" MUST be written in clean professional Hebrew.`,
    ``,
    `Respond ONLY with valid JSON (no markdown fences) matching this exact shape:`,
    `{`,
    `  "leads": [`,
    `    {`,
    `      "name": "שם השחקן",`,
    `      "birthYearOrAge": "2007 / 19 (או לא אומת ברשת)",`,
    `      "position": "קשר 6/8 (או לא אומת ברשת)",`,
    `      "clubAndLeague": "שם הקבוצה · שם הליגה",`,
    `      "scoutingReason": "סיבה מקצועית למעקב (שערים/דקות/קידום/נבחרת)",`,
    `      "agentIndication": "לא צוין בהודעה / TM ריק - דורש בדיקה / צוין באמצעות סוכנו",`,
    `      "agentCategory": "not_mentioned | tm_blank | needs_verification | has_agent",`,
    `      "sourceTitle": "שם האתר / הכותרת",`,
    `      "sourceUrl": "https://..."`,
    `    }`,
    `  ],`,
    `  "gapsAndRecommendations": "פערים והמלצות להמשך סקאוטינג בעברית: אילו שנתונים/ליגות חסרו מידע מאונדקס ברשת ומהם צעדי ההמשך הישירים (טבלאות IFA, Veo/Pixellot וכו')."`,
    `}`,
  ].join('\n');

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const rawText = (interaction.output_text || '').trim();

    // Extract grounded web citations
    const sourcesMap = new Map<string, MaleScoutCitationSource>();
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url) {
                const safeUrl = sanitizeHttpsUrl(ann.url);
                if (safeUrl && !sourcesMap.has(safeUrl)) {
                  let fallbackHost = 'Source';
                  try { fallbackHost = new URL(safeUrl).hostname; } catch { /* ignore */ }
                  sourcesMap.set(safeUrl, {
                    url: safeUrl,
                    title: sanitizeText(ann.title || fallbackHost, 90),
                  });
                }
              }
            }
          }
        }
      }
    }

    const sources = Array.from(sourcesMap.values());
    const groundedUrlSet = new Set(sources.map(s => s.url));

    const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    let parsedLeads: any[] = [];
    let gapsAndRecommendations = '';

    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (Array.isArray(parsed?.leads)) {
        parsedLeads = parsed.leads;
      }
      if (typeof parsed?.gapsAndRecommendations === 'string') {
        gapsAndRecommendations = parsed.gapsAndRecommendations.trim().slice(0, 2000);
      }
    }

    const seenNames = new Set<string>();
    const leads: MaleScoutDiscoveredLead[] = [];

    for (const raw of parsedLeads) {
      const name = sanitizeText(raw?.name, 100);
      const safeUrl = sanitizeHttpsUrl(raw?.sourceUrl);
      // Strict anti-hallucination rule: require both a name AND a real URL
      if (!name || !safeUrl) continue;
      const lowerName = name.toLowerCase();
      if (seenNames.has(lowerName)) continue;
      seenNames.add(lowerName);

      const agentIndication =
        sanitizeText(raw?.agentIndication, 160) || 'דורש בדיקה (לא אומת ברשת)';
      const agentCategory = normalizeAgentCategory(raw?.agentCategory, agentIndication);

      let sourceHost = 'Source';
      try { sourceHost = new URL(safeUrl).hostname.replace(/^www\./, ''); } catch { /* ignore */ }

      leads.push({
        name,
        birthYearOrAge: sanitizeText(raw?.birthYearOrAge, 60) || 'לא אומת ברשת',
        position: sanitizeText(raw?.position, 60) || 'לא אומת ברשת',
        clubAndLeague: sanitizeText(raw?.clubAndLeague, 120) || 'לא אומת ברשת',
        scoutingReason: sanitizeText(raw?.scoutingReason, 320) || 'לא אומת ברשת',
        agentIndication,
        agentCategory,
        sourceTitle: sanitizeText(raw?.sourceTitle, 90) || sourceHost,
        sourceUrl: safeUrl,
        sourceVerified: groundedUrlSet.has(safeUrl),
      });
    }

    const payload: MaleScoutingSearchResponse = {
      leads,
      gapsAndRecommendations: gapsAndRecommendations || buildDefaultGapsText(filters),
      sources: sources.slice(0, 16),
      directSearchLinks,
      cached: false,
      fetchedAt: new Date().toISOString(),
    };

    searchCache.set(cacheKey, { expiresAt: now + CACHE_TTL_MS, payload });
    return payload;
  } catch (err: any) {
    const status = err?.status ?? err?.code ?? '';
    const rawMsg = err instanceof Error ? err.message : String(err);
    const shortMsg = rawMsg.replace(/[\r\n]+/g, ' ').slice(0, 220);

    if (isQuotaError(err)) {
      console.warn(`[male-scouting-search] quota limit reached (${status || 429}): ${shortMsg}`);
      quotaCooldownUntil = Date.now() + COOLDOWN_MS;
      return {
        leads: [],
        gapsAndRecommendations: buildDefaultGapsText(filters),
        sources: [],
        directSearchLinks,
        cached: false,
        quotaLimited: true,
        errorMessage: 'Live automated search grounding quota is temporarily reached. Use the direct pre-filtered source links below (Transfermarkt / IFA / ONE / Sport5 / Walla / Davar1 / Goler1), and add verified leads directly to your shortlist.',
        fetchedAt: new Date().toISOString(),
      };
    }

    console.warn(`[male-scouting-search] search failed (${status || 'error'}): ${shortMsg}`);
    return {
      leads: [],
      gapsAndRecommendations: buildDefaultGapsText(filters),
      sources: [],
      directSearchLinks,
      cached: false,
      errorMessage:
        status === 400 || status === 403
          ? 'The server search API key was rejected or lacks permission. Check GEMINI_API_KEY in your host settings, or use the direct research links below.'
          : 'Could not complete live grounded Male Scouting search right now. Use the direct research links below or add verified leads manually.',
      fetchedAt: new Date().toISOString(),
    };
  }
}
