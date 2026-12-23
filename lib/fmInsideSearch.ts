import { GoogleGenAI } from '@google/genai';

export interface FMInsideSearchFilters {
  position: string; // e.g. 'ST', 'CB', 'CM', 'GK', 'LW', 'RW', 'LB', 'RB', 'DM', 'AM'
  minOvr: number;
  maxOvr: number;
  minPot?: number;
  minAge?: number;
  maxAge?: number;
  nationality?: string;
  euOnly?: boolean;
  region?: string; // 'ALL' | 'europe' | 'baltic' | 'balkans' | 'north_america' | 'south_america' | 'asia'
  leagueKeyword?: string;
  limit?: number; // default 20
  page?: number; // default 1
  excludeNames?: string[]; // previously loaded player names for Load More
  forceRefresh?: boolean;
}

export interface FMInsideDiscoveredPlayer {
  name: string;
  age: number;
  nationality: string;
  euPassport: boolean;
  currentClub: string;
  league: string;
  position: string;
  secondaryPosition?: string;
  dominantFoot?: 'Right' | 'Left' | 'Both';
  ovr: number;
  pot: number;
  ratingVerified: boolean;
  estimatedMarketValue?: string;
  contractExpiryDate?: string;
  fminsideUrl?: string;
  summary?: string;
  relevancyScore: number; // 0-100 match to requested filters
  matchReasons: string[];
  // Optional extracted key attributes (1-100) if present on the FMInside page
  keyAttributes?: Partial<{
    pace: number;
    acceleration: number;
    finishing: number;
    passing: number;
    dribbling: number;
    firstTouch: number;
    tackling: number;
    marking: number;
    positioning: number;
    decisions: number;
    vision: number;
    composure: number;
    stamina: number;
    strength: number;
    workRate: number;
    technique: number;
    crossing: number;
    jumpingReach: number;
    reflexes: number;
    handling: number;
  }>;
}

export interface FMInsideSearchSource {
  title: string;
  url: string;
}

export interface FMInsideSearchResponse {
  players: FMInsideDiscoveredPlayer[];
  sources: FMInsideSearchSource[];
  cached: boolean;
  quotaLimited?: boolean;
  errorMessage?: string;
  directSearchUrl: string;
  googleSiteSearchUrl: string;
  fetchedAt: string;
  page?: number;
  limit?: number;
  hasMore?: boolean;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const COOLDOWN_MS = 5 * 60 * 1000;
const searchCache = new Map<string, { expiresAt: number; payload: FMInsideSearchResponse }>();
let quotaCooldownUntil = 0;

const EU_COUNTRIES = new Set([
  'austria', 'belgium', 'bulgaria', 'croatia', 'cyprus', 'czechia', 'czech republic',
  'denmark', 'estonia', 'finland', 'france', 'germany', 'greece', 'hungary', 'ireland',
  'italy', 'latvia', 'lithuania', 'luxembourg', 'malta', 'netherlands', 'holland',
  'poland', 'portugal', 'romania', 'slovakia', 'slovenia', 'spain', 'sweden',
  // Common EEA / free-movement friendly note kept strictly EU above
]);

function isLikelyEu(nationality: string): boolean {
  const lower = (nationality || '').trim().toLowerCase();
  for (const c of EU_COUNTRIES) {
    if (lower.includes(c)) return true;
  }
  return false;
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function sanitizeText(val: unknown, maxLen = 120): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeHttpsUrl(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed.startsWith('https://')) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname.includes('fminside.net')) {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function getRegionContext(region?: string): { label: string; hint: string; countries: string[] } | null {
  switch ((region || '').toLowerCase()) {
    case 'europe':
      return {
        label: 'Europe',
        hint: 'European women leagues (WSL, Liga F, D1 Arkema, Frauen-Bundesliga, Serie A Femminile, Damallsvenskan, Toppserien, Elitedivisionen, Liga BPI, Ekstraliga, Eredivisie Vrouwen)',
        countries: ['england', 'spain', 'france', 'germany', 'italy', 'netherlands', 'portugal', 'sweden', 'norway', 'denmark', 'finland', 'poland', 'czech', 'austria', 'switzerland', 'belgium', 'scotland', 'ireland', 'hungary', 'slovakia'],
      };
    case 'baltic':
      return {
        label: 'Baltic States (Lithuania, Latvia, Estonia)',
        hint: 'Moterų A Lyga (Lithuania), Naiste Meistriliiga (Estonia), Sieviešu Futbola Līga (Latvia)',
        countries: ['lithuania', 'latvia', 'estonia'],
      };
    case 'balkans':
      return {
        label: 'Balkans',
        hint: 'Serbia, Croatia, Slovenia, Romania, Greece, Bulgaria, Bosnia, Montenegro, North Macedonia, Albania, Kosovo women leagues',
        countries: ['serbia', 'croatia', 'slovenia', 'bosnia', 'montenegro', 'macedonia', 'albania', 'kosovo', 'bulgaria', 'romania', 'greece'],
      };
    case 'north_america':
      return {
        label: 'North America',
        hint: 'NWSL, USL Super League, Liga MX Femenil, Northern Super League (Canada), NCAA D1',
        countries: ['usa', 'united states', 'canada', 'mexico', 'costa rica', 'jamaica', 'panama', 'haiti'],
      };
    case 'south_america':
      return {
        label: 'South America',
        hint: 'Brasileirão Feminino, Liga Femenina (Colombia), Argentina, Chile, Uruguay, Paraguay women leagues',
        countries: ['brazil', 'argentina', 'colombia', 'chile', 'uruguay', 'paraguay', 'ecuador', 'peru', 'venezuela'],
      };
    case 'asia':
      return {
        label: 'Asia (AFC)',
        hint: 'WE League (Japan), WK League (South Korea), A-League Women (Australia), China, Thailand, Vietnam, India, Uzbekistan',
        countries: ['japan', 'korea', 'china', 'australia', 'thailand', 'vietnam', 'philippines', 'india', 'uzbekistan', 'taiwan', 'kazakhstan'],
      };
    default:
      return null;
  }
}

function getCacheKey(f: FMInsideSearchFilters): string {
  const excludedSig = (f.excludeNames || [])
    .map(n => n.trim().toLowerCase())
    .sort()
    .join('|');
  return JSON.stringify({
    p: (f.position || 'CM').toUpperCase(),
    minO: clamp(f.minOvr, 35, 95),
    maxO: clamp(f.maxOvr, 40, 100),
    minP: f.minPot ? clamp(f.minPot, 40, 100) : 0,
    minA: f.minAge ? clamp(f.minAge, 14, 42) : 0,
    maxA: f.maxAge ? clamp(f.maxAge, 14, 45) : 0,
    nat: (f.nationality || '').trim().toLowerCase(),
    eu: Boolean(f.euOnly),
    rg: (f.region || 'ALL').toLowerCase(),
    lg: (f.leagueKeyword || '').trim().toLowerCase(),
    lim: clamp(f.limit ?? 20, 1, 40),
    pg: clamp(f.page ?? 1, 1, 20),
    ex: excludedSig,
  });
}

function positionLabelForPrompt(code: string): string {
  switch (code.toUpperCase()) {
    case 'GK': return 'Goalkeeper (GK)';
    case 'CB': return 'Centre-Back (D C / CB)';
    case 'LB': return 'Left-Back (D L / WB L / LB)';
    case 'RB': return 'Right-Back (D R / WB R / RB)';
    case 'DM': return 'Defensive Midfielder (DM / CDM)';
    case 'CM': return 'Central Midfielder (M C / CM)';
    case 'AM': return 'Attacking Midfielder (AM C / CAM)';
    case 'LW': return 'Left Winger (AM L / LW)';
    case 'RW': return 'Right Winger (AM R / RW)';
    case 'ST': return 'Striker (ST C / ST / Forward)';
    default: return code;
  }
}

function matchesPositionGroup(playerPos: string, targetPos: string): 'exact' | 'adjacent' | 'other' {
  const p = (playerPos || '').toUpperCase();
  const t = (targetPos || '').toUpperCase();
  if (p.includes(t)) return 'exact';
  if (t === 'CB' && (p.includes('D (C') || p.includes('DC') || p.includes('CENTRE'))) return 'exact';
  if (t === 'LB' && (p.includes('D (L') || p.includes('DL') || p.includes('WB (L'))) return 'exact';
  if (t === 'RB' && (p.includes('D (R') || p.includes('DR') || p.includes('WB (R'))) return 'exact';
  if (t === 'DM' && (p.includes('DM') || p.includes('CDM') || p.includes('M (C'))) return p.includes('DM') ? 'exact' : 'adjacent';
  if (t === 'CM' && (p.includes('M (C') || p.includes('MC') || p.includes('DM') || p.includes('AM (C'))) return p.includes('M (C') || p.includes('MC') ? 'exact' : 'adjacent';
  if (t === 'AM' && (p.includes('AM (C') || p.includes('AMC') || p.includes('M (C') || p.includes('ST'))) return p.includes('AM (C') || p.includes('AMC') ? 'exact' : 'adjacent';
  if (t === 'LW' && (p.includes('AM (L') || p.includes('AML') || p.includes('M (L') || p.includes('RW'))) return p.includes('AM (L') || p.includes('AML') ? 'exact' : 'adjacent';
  if (t === 'RW' && (p.includes('AM (R') || p.includes('AMR') || p.includes('M (R') || p.includes('LW'))) return p.includes('AM (R') || p.includes('AMR') ? 'exact' : 'adjacent';
  if (t === 'ST' && (p.includes('ST') || p.includes('FW') || p.includes('STRIKER') || p.includes('AM (L') || p.includes('AM (R'))) return p.includes('ST') || p.includes('STRIKER') ? 'exact' : 'adjacent';
  return 'other';
}

function scoreRelevancy(player: Omit<FMInsideDiscoveredPlayer, 'relevancyScore' | 'matchReasons'>, filters: FMInsideSearchFilters): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];

  // 1. Position match (35 pts)
  const posMatch = matchesPositionGroup(player.position, filters.position);
  if (posMatch === 'exact') {
    score += 35;
    reasons.push(`Exact ${filters.position}`);
  } else if (posMatch === 'adjacent') {
    score += 22;
    reasons.push(`Flexible ${player.position}`);
  } else {
    score += 8;
  }

  // 2. OVR range match (30 pts)
  if (player.ovr >= filters.minOvr && player.ovr <= filters.maxOvr) {
    score += 30;
    reasons.push(`OVR ${player.ovr} in band`);
  } else {
    const dist = player.ovr < filters.minOvr ? filters.minOvr - player.ovr : player.ovr - filters.maxOvr;
    score += Math.max(0, 30 - dist * 4);
    if (dist <= 3) reasons.push(`Near target OVR (${player.ovr})`);
  }

  // 3. Age fit (15 pts)
  const minA = filters.minAge ?? 16;
  const maxA = filters.maxAge ?? 35;
  if (player.age >= minA && player.age <= maxA) {
    score += 15;
    reasons.push(`Age ${player.age}`);
  } else {
    const dist = player.age < minA ? minA - player.age : player.age - maxA;
    score += Math.max(0, 15 - dist * 4);
  }

  // 4. Potential upside (10 pts)
  if (filters.minPot) {
    if (player.pot >= filters.minPot) {
      score += 10;
      reasons.push(`POT ${player.pot}`);
    } else {
      score += Math.max(0, 10 - (filters.minPot - player.pot) * 2);
    }
  } else {
    score += Math.min(10, Math.max(3, Math.round((player.pot - player.ovr) * 0.8 + 4)));
  }

  // 5. Verified FMInside URL + EU / nationality / league bonuses (10 pts)
  if (player.fminsideUrl) {
    score += 5;
    reasons.push('FMInside linked');
  }
  const regionCtx = getRegionContext(filters.region);
  if (filters.euOnly && player.euPassport) {
    score += 5;
    reasons.push('EU Passport');
  } else if (filters.nationality && player.nationality.toLowerCase().includes(filters.nationality.toLowerCase())) {
    score += 5;
    reasons.push(player.nationality);
  } else if (regionCtx && regionCtx.countries.some(c => `${player.nationality} ${player.league}`.toLowerCase().includes(c))) {
    score += 5;
    reasons.push(regionCtx.label.split(' ')[0]);
  } else if (!filters.euOnly && !filters.nationality && !regionCtx) {
    score += 5;
  }

  return { score: clamp(score, 10, 100), reasons: reasons.slice(0, 4) };
}

function isQuotaError(err: unknown): boolean {
  if (!err) return false;
  const raw = err instanceof Error ? `${(err as any).status || ''} ${(err as any).code || ''} ${err.message}` : String(err);
  const lower = raw.toLowerCase();
  return lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota');
}

export async function searchFMInsidePlayers(rawFilters: FMInsideSearchFilters): Promise<FMInsideSearchResponse> {
  const cleanExclude = Array.isArray(rawFilters.excludeNames)
    ? Array.from(
        new Set(
          rawFilters.excludeNames
            .map(n => sanitizeText(n, 100))
            .filter(Boolean)
        )
      ).slice(0, 120)
    : [];

  const filters: FMInsideSearchFilters = {
    position: sanitizeText(rawFilters.position || 'CM', 10).toUpperCase(),
    minOvr: clamp(Number(rawFilters.minOvr) || 55, 35, 95),
    maxOvr: clamp(Number(rawFilters.maxOvr) || 75, 40, 100),
    minPot: rawFilters.minPot ? clamp(Number(rawFilters.minPot), 40, 100) : undefined,
    minAge: rawFilters.minAge ? clamp(Number(rawFilters.minAge), 14, 42) : 17,
    maxAge: rawFilters.maxAge ? clamp(Number(rawFilters.maxAge), 14, 45) : 28,
    nationality: sanitizeText(rawFilters.nationality || '', 60) || undefined,
    euOnly: Boolean(rawFilters.euOnly),
    region: sanitizeText(rawFilters.region || 'ALL', 24).toLowerCase(),
    leagueKeyword: sanitizeText(rawFilters.leagueKeyword || '', 80) || undefined,
    limit: clamp(Number(rawFilters.limit) || 20, 1, 40),
    page: clamp(Number(rawFilters.page) || 1, 1, 20),
    excludeNames: cleanExclude,
    forceRefresh: Boolean(rawFilters.forceRefresh),
  };
  if (filters.maxOvr < filters.minOvr) {
    const tmp = filters.minOvr;
    filters.minOvr = filters.maxOvr;
    filters.maxOvr = tmp;
  }
  const targetLimit = filters.limit ?? 20;
  const currentPage = filters.page ?? 1;
  const excludedSet = new Set(cleanExclude.map(n => n.toLowerCase()));

  const regionCtx = getRegionContext(filters.region);
  const directSearchUrl = 'https://fminside.net/players';
  const qParts = [
    'site:fminside.net/players',
    'women OR female',
    filters.position,
    `rating OR OVR ${filters.minOvr}..${filters.maxOvr}`,
    regionCtx ? regionCtx.countries.slice(0, 4).map(c => `"${c}"`).join(' OR ') : '',
    filters.nationality || '',
    filters.leagueKeyword || '',
  ].filter(Boolean);
  const googleSiteSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(qParts.join(' '))}`;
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
      players: [],
      sources: [],
      cached: false,
      errorMessage: 'Server search key is not configured. Use the direct FMInside search link below and paste profiles into Import.',
      directSearchUrl,
      googleSiteSearchUrl,
      fetchedAt: new Date().toISOString(),
      page: currentPage,
      limit: targetLimit,
      hasMore: false,
    };
  }

  if (now < quotaCooldownUntil) {
    return {
      players: [],
      sources: [],
      cached: false,
      quotaLimited: true,
      errorMessage: 'Live automated search quota is temporarily reached. Use the pre-filtered FMInside search link below, then paste any player back here.',
      directSearchUrl,
      googleSiteSearchUrl,
      fetchedAt: new Date().toISOString(),
      page: currentPage,
      limit: targetLimit,
      hasMore: false,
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

  const posDesc = positionLabelForPrompt(filters.position);
  const ageRangeStr = `${filters.minAge}-${filters.maxAge}`;
  const constraints: string[] = [
    `Gender: WOMEN'S FOOTBALL ONLY (female footballers — NEVER include men's players!).`,
    `Primary position: ${posDesc}.`,
    `FMInside 1–100 rating range: OVR/Rating roughly between ${filters.minOvr} and ${filters.maxOvr}.`,
    filters.minPot ? `Minimum Potential (POT): around ${filters.minPot}+.` : '',
    `Age range: ${ageRangeStr} years old.`,
    filters.euOnly ? `Prefer players holding an EU passport (European Union nationality).` : '',
    regionCtx ? `League Continent / Region: ${regionCtx.label} — prioritize players competing in ${regionCtx.hint}.` : '',
    filters.nationality ? `Preferred nationality / region: ${filters.nationality}.` : '',
    filters.leagueKeyword ? `League / club / region focus: ${filters.leagueKeyword}.` : '',
  ].filter(Boolean);

  const excludeBlock =
    cleanExclude.length > 0
      ? [
          `- EXCLUDE these ${cleanExclude.length} already-shown players (do NOT repeat any of them; find ${targetLimit} NEW, different players from additional clubs/leagues): ${cleanExclude.join(', ')}.`,
        ]
      : [];

  const prompt = [
    `Search site:fminside.net/players using Google Search to find ${targetLimit} REAL, verified, distinct female football players (women's database on FMInside / FM26 women's players) matching these scouting filters (batch/page ${currentPage}):`,
    ...constraints.map(c => `- ${c}`),
    ...excludeBlock,
    ``,
    `STRICT VERIFICATION RULES:`,
    `1. Aim to return ${targetLimit} distinct REAL women's footballers that actually exist in real life and appear in FMInside / Football Manager women's database search results. Do not stop at 5–8 if more matching real players exist.`,
    `2. NEVER include male players. Verify each player plays women's football (WSL, Liga F, D1 Arkema, Frauen-Bundesliga, Serie A Femminile, Damallsvenskan, Liga BPI, Ekstraliga, Elitedivisionen, NWSL, Ligat Al Nashim, Eredivisie Vrouwen, Swiss/Austrian/Czech/Belgian women's leagues, etc.).`,
    `3. Use the real FMInside 1–100 Rating (OVR) and Potential (POT) when visible in search results. Set "ratingVerified": true ONLY when the exact FMInside rating/potential appeared in search results; otherwise provide a grounded best-estimate on the FMInside women's 1–100 scale and set "ratingVerified": false.`,
    `4. Only include "fminsideUrl" if you got a real https://fminside.net/players/... URL from search results — NEVER invent URLs.`,
    `5. Keep "summary" to one short sentence explaining why she fits the filter so all ${targetLimit} entries fit cleanly in valid JSON.`,
    `6. If available, include key numeric attributes (1–100) inside "keyAttributes".`,
    ``,
    `Respond ONLY with valid JSON (no markdown fences) matching this exact shape:`,
    `{`,
    `  "players": [`,
    `    {`,
    `      "name": "Player Full Name",`,
    `      "age": 21,`,
    `      "nationality": "Country",`,
    `      "euPassport": true,`,
    `      "currentClub": "Club Name",`,
    `      "league": "League Name",`,
    `      "position": "${filters.position}",`,
    `      "secondaryPosition": "optional",`,
    `      "dominantFoot": "Right",`,
    `      "ovr": 66,`,
    `      "pot": 76,`,
    `      "ratingVerified": true,`,
    `      "estimatedMarketValue": "€50K",`,
    `      "contractExpiryDate": "2027-06-30",`,
    `      "fminsideUrl": "https://fminside.net/players/...",`,
    `      "summary": "Brief scouting reason...",`,
    `      "keyAttributes": { "pace": 72, "passing": 68, "finishing": 64 }`,
    `    }`,
    `  ]`,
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

    // Extract grounded web citations pointing to fminside.net or other sports databases
    const sourcesMap = new Map<string, FMInsideSearchSource>();
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url && ann.url.startsWith('https://')) {
                const title = sanitizeText(ann.title || new URL(ann.url).hostname, 90);
                if (!sourcesMap.has(ann.url)) {
                  sourcesMap.set(ann.url, { url: ann.url, title });
                }
              }
            }
          }
        }
      }
    }

    const sources = Array.from(sourcesMap.values()).sort((a, b) => {
      const aFm = a.url.includes('fminside.net') ? 0 : 1;
      const bFm = b.url.includes('fminside.net') ? 0 : 1;
      return aFm - bFm;
    });

    // Parse JSON payload robustly
    const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    let parsedPlayers: any[] = [];
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (Array.isArray(parsed?.players)) {
        parsedPlayers = parsed.players;
      }
    }

    // Match citations to player URLs if missing or unverified
    const fmSourceUrls = sources.filter(s => s.url.includes('fminside.net/players'));

    const normalized: FMInsideDiscoveredPlayer[] = [];
    const seenNames = new Set<string>();

    for (const raw of parsedPlayers) {
      if (normalized.length >= targetLimit) break;
      const name = sanitizeText(raw?.name, 100);
      const keyName = name.toLowerCase();
      if (!name || seenNames.has(keyName) || excludedSet.has(keyName)) continue;
      seenNames.add(keyName);

      const nationality = sanitizeText(raw?.nationality, 60) || 'Unknown';
      const euPassport =
        typeof raw?.euPassport === 'boolean' ? raw.euPassport : isLikelyEu(nationality);
      const ovr = clamp(Number(raw?.ovr) || Math.round((filters.minOvr + filters.maxOvr) / 2), 30, 99);
      const pot = Math.max(ovr, clamp(Number(raw?.pot) || ovr + 8, 30, 99));
      const age = clamp(Number(raw?.age) || 22, 15, 42);
      const footRaw = String(raw?.dominantFoot || '').toLowerCase();
      const dominantFoot: 'Right' | 'Left' | 'Both' = footRaw.includes('left')
        ? 'Left'
        : footRaw.includes('both')
        ? 'Both'
        : 'Right';

      // Match player URL strictly to fminside.net/players
      let fminsideUrl = sanitizeHttpsUrl(raw?.fminsideUrl);
      if (!fminsideUrl && fmSourceUrls.length > 0) {
        const lastName = name.toLowerCase().split(/\s+/).pop() || '';
        if (lastName.length >= 3) {
          const hit = fmSourceUrls.find(s =>
            s.url.toLowerCase().includes(lastName) || s.title.toLowerCase().includes(lastName)
          );
          if (hit) fminsideUrl = hit.url;
        }
      }

      const keyAttrs: FMInsideDiscoveredPlayer['keyAttributes'] = {};
      if (raw?.keyAttributes && typeof raw.keyAttributes === 'object') {
        const allowedKeys = [
          'pace', 'acceleration', 'finishing', 'passing', 'dribbling', 'firstTouch',
          'tackling', 'marking', 'positioning', 'decisions', 'vision', 'composure',
          'stamina', 'strength', 'workRate', 'technique', 'crossing', 'jumpingReach',
          'reflexes', 'handling',
        ] as const;
        for (const k of allowedKeys) {
          const val = Number(raw.keyAttributes[k]);
          if (Number.isFinite(val) && val >= 1 && val <= 100) {
            keyAttrs[k] = Math.round(val);
          }
        }
      }

      const base: Omit<FMInsideDiscoveredPlayer, 'relevancyScore' | 'matchReasons'> = {
        name,
        age,
        nationality,
        euPassport,
        currentClub: sanitizeText(raw?.currentClub, 100) || 'Unknown Club',
        league: sanitizeText(raw?.league, 100) || '',
        position: sanitizeText(raw?.position || filters.position, 40) || filters.position,
        secondaryPosition: sanitizeText(raw?.secondaryPosition, 40) || undefined,
        dominantFoot,
        ovr,
        pot,
        ratingVerified: Boolean(raw?.ratingVerified),
        estimatedMarketValue: sanitizeText(raw?.estimatedMarketValue, 40) || undefined,
        contractExpiryDate: sanitizeText(raw?.contractExpiryDate, 24) || undefined,
        fminsideUrl,
        summary: sanitizeText(raw?.summary, 280) || undefined,
        keyAttributes: Object.keys(keyAttrs).length > 0 ? keyAttrs : undefined,
      };

      const { score, reasons } = scoreRelevancy(base, filters);
      normalized.push({
        ...base,
        relevancyScore: score,
        matchReasons: reasons,
      });
    }

    normalized.sort((a, b) => b.relevancyScore - a.relevancyScore || b.ovr - a.ovr);

    const payload: FMInsideSearchResponse = {
      players: normalized,
      sources: sources.slice(0, 16),
      cached: false,
      directSearchUrl,
      googleSiteSearchUrl,
      fetchedAt: new Date().toISOString(),
      page: currentPage,
      limit: targetLimit,
      hasMore: normalized.length >= Math.min(targetLimit, 10),
    };

    searchCache.set(cacheKey, { expiresAt: now + CACHE_TTL_MS, payload });
    return payload;
  } catch (err: any) {
    const status = err?.status ?? err?.code ?? '';
    const rawMsg = err instanceof Error ? err.message : String(err);
    const shortMsg = rawMsg.replace(/[\r\n]+/g, ' ').slice(0, 220);

    if (isQuotaError(err)) {
      console.warn(`[fminside-search] quota limit reached (${status || 429}): ${shortMsg}`);
      quotaCooldownUntil = Date.now() + COOLDOWN_MS;
      return {
        players: [],
        sources: [],
        cached: false,
        quotaLimited: true,
        errorMessage: 'Live automated search quota is temporarily reached. Use the pre-filtered FMInside search link below, then paste any player back here.',
        directSearchUrl,
        googleSiteSearchUrl,
        fetchedAt: new Date().toISOString(),
        page: currentPage,
        limit: targetLimit,
        hasMore: false,
      };
    }

    console.warn(`[fminside-search] search failed (${status || 'error'}): ${shortMsg}`);
    return {
      players: [],
      sources: [],
      cached: false,
      errorMessage:
        status === 400 || status === 403
          ? 'The server search API key was rejected or lacks permission. Check GEMINI_API_KEY in your host settings, or use the direct FMInside search link below.'
          : 'Could not complete live automated FMInside search right now. Use the pre-filtered FMInside search link below or paste a profile directly.',
      directSearchUrl,
      googleSiteSearchUrl,
      fetchedAt: new Date().toISOString(),
      page: currentPage,
      limit: targetLimit,
      hasMore: false,
    };
  }
}
