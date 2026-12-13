import { build365ScoresClubLogoUrl, getClubLogoUrl } from '../src/utils/clubShields.ts';

const LOGO_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const clubLogoCache = new Map<string, { expiresAt: number; logoUrl: string | null }>();

const NON_CLUB_PATTERNS = /^(other|free agent|other \/ free agent|unattached|ללא קבוצה|שחקן חופשי|אחר)$/i;

function normalizeClubSearchTerms(rawName: string): string[] {
  const trimmed = (rawName || '').trim();
  if (!trimmed || NON_CLUB_PATTERNS.test(trimmed)) return [];

  const parenMatch = trimmed.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  const candidates: string[] = [];
  if (parenMatch) {
    const primary = parenMatch[1].trim();
    const secondary = parenMatch[2].trim();
    if (primary) candidates.push(primary);
    if (secondary && secondary.toLowerCase() !== primary.toLowerCase()) {
      candidates.push(secondary);
    }
  } else {
    candidates.push(trimmed);
  }

  return candidates.map((c) =>
    c
      .replace(/\s*\((?:W|Women|נשים|נוער)\)\s*/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  ).filter((c) => c.length >= 2);
}

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/["'״׳().]/g, ' ')
    .replace(/\b(fc|sc|cf|ac|fk|kff|wfc|afc|m\.?s\.?|m\.?c\.?|women|w)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreNameSimilarity(query: string, candidate: string): number {
  const qNorm = normalizeToken(query);
  const cNorm = normalizeToken(candidate);
  if (!qNorm || !cNorm) return 0;
  if (qNorm === cNorm) return 100;
  if (cNorm.includes(qNorm) || qNorm.includes(cNorm)) return 88;

  const qTokens = new Set(qNorm.split(' ').filter((w) => w.length >= 2));
  const cTokens = new Set(cNorm.split(' ').filter((w) => w.length >= 2));
  if (qTokens.size === 0 || cTokens.size === 0) return 0;

  let overlap = 0;
  for (const t of qTokens) {
    if (cTokens.has(t)) overlap++;
  }
  const union = new Set([...qTokens, ...cTokens]).size;
  return Math.round((overlap / Math.max(1, union)) * 85);
}

export async function resolveClubLogoForName(clubName: string): Promise<string | null> {
  const clean = (clubName || '').trim();
  if (!clean || NON_CLUB_PATTERNS.test(clean)) return null;

  const curated = getClubLogoUrl(clean, 256);
  if (curated) return curated;

  const cacheKey = clean.toLowerCase();
  const cached = clubLogoCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.logoUrl;
  }

  const searchTerms = normalizeClubSearchTerms(clean);
  if (searchTerms.length === 0) {
    clubLogoCache.set(cacheKey, { expiresAt: Date.now() + LOGO_CACHE_TTL_MS, logoUrl: null });
    return null;
  }

  let bestMatch: { id: number; version: number; score: number } | null = null;

  for (const term of searchTerms.slice(0, 2)) {
    const isHebrew = /[\u0590-\u05FF]/.test(term);
    const langId = isHebrew ? 2 : 1;
    try {
      const res = await fetch(
        `https://webws.365scores.com/web/search/?query=${encodeURIComponent(term)}&langId=${langId}`,
        { signal: AbortSignal.timeout(3500) }
      );
      if (!res.ok) continue;
      const data = await res.json();
      const competitors: Array<{
        id?: number;
        name?: string;
        sportId?: number;
        imageVersion?: number;
      }> = Array.isArray(data?.competitors) ? data.competitors : [];

      for (const comp of competitors) {
        if (Number(comp?.sportId) !== 1 || typeof comp?.id !== 'number' || typeof comp?.name !== 'string') {
          continue;
        }
        const score = scoreNameSimilarity(term, comp.name);
        if (score >= 60 && (!bestMatch || score > bestMatch.score)) {
          bestMatch = {
            id: comp.id,
            version: Number(comp.imageVersion) || 1,
            score,
          };
        }
      }
      if (bestMatch && bestMatch.score >= 88) break;
    } catch {
      // ignore network timeout
    }
  }

  let verifiedUrl: string | null = null;
  if (bestMatch) {
    const candidateUrl = build365ScoresClubLogoUrl(bestMatch.id, bestMatch.version, 256);
    try {
      const headRes = await fetch(candidateUrl, {
        method: 'HEAD',
        signal: AbortSignal.timeout(2500),
      });
      if (headRes.ok) {
        verifiedUrl = candidateUrl;
      }
    } catch {
      // ignore HEAD error
    }
  }

  clubLogoCache.set(cacheKey, {
    expiresAt: Date.now() + LOGO_CACHE_TTL_MS,
    logoUrl: verifiedUrl,
  });

  return verifiedUrl;
}
