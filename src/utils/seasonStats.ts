import {
  MAX_PLAYER_SEASON_STATS,
  Player,
  PlayerSeasonStats,
  TrackedPlayer,
  getPlayerPlayingClubName
} from '../types/player';

/**
 * Returns the active European/Israeli football season label, e.g. "2026/27".
 * Seasons roll over on July 1.
 */
export function getCurrentFootballSeason(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = date.getMonth() + 1; // 1-12
  const startYear = month >= 7 ? year : year - 1;
  const endShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}/${endShort}`;
}

/**
 * Returns a descending list of recent football seasons starting from the current season.
 */
export function getDefaultSeasonOptions(count = 2, date: Date = new Date()): string[] {
  const current = getCurrentFootballSeason(date);
  const startYear = Number(current.split('/')[0]);
  const list: string[] = [];
  for (let i = 0; i < count; i++) {
    const sy = startYear - i;
    list.push(`${sy}/${String((sy + 1) % 100).padStart(2, '0')}`);
  }
  return list;
}

/**
 * Formats a starting year into a football season label, e.g. 2027 -> "2027/28".
 */
function formatSeasonFromStartYear(startYear: number): string {
  const endShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}/${endShort}`;
}

/**
 * Returns the season immediately following the given season label (e.g. "2026/27" -> "2027/28").
 */
export function getNextFootballSeason(season: string): string {
  const parsed = Number((season || '').split('/')[0]);
  const startYear = Number.isFinite(parsed) && parsed >= 1900 ? parsed : Number(getCurrentFootballSeason().split('/')[0]);
  return formatSeasonFromStartYear(startYear + 1);
}

/**
 * Returns the season immediately preceding the given season label (e.g. "2026/27" -> "2025/26").
 */
export function getPreviousFootballSeason(season: string): string {
  const parsed = Number((season || '').split('/')[0]);
  const startYear = Number.isFinite(parsed) && parsed >= 1900 ? parsed : Number(getCurrentFootballSeason().split('/')[0]);
  return formatSeasonFromStartYear(startYear - 1);
}

/**
 * Automatically picks the two newest seasons to compare:
 * the newest available season against the season directly before it.
 */
export function getComparisonSeasonPair(
  availableSeasons: string[],
  fallbackCurrentSeason: string = getCurrentFootballSeason()
): { currentSeason: string; previousSeason: string } {
  const sorted = Array.from(new Set(availableSeasons.filter(Boolean))).sort((a, b) =>
    b.localeCompare(a)
  );
  const currentSeason = sorted[0] || fallbackCurrentSeason;
  const previousSeason = sorted[1] || getPreviousFootballSeason(currentSeason);
  return { currentSeason, previousSeason };
}

/**
 * Returns an ascending list of upcoming football seasons starting right after the given season.
 */
export function getFutureSeasonOptions(
  baseSeason: string = getCurrentFootballSeason(),
  count = 5
): string[] {
  const parsed = Number((baseSeason || '').split('/')[0]);
  const startYear =
    Number.isFinite(parsed) && parsed >= 1900
      ? parsed
      : Number(getCurrentFootballSeason().split('/')[0]);
  const list: string[] = [];
  for (let i = 1; i <= count; i++) {
    list.push(formatSeasonFromStartYear(startYear + i));
  }
  return list;
}

/**
 * Sorts season entries newest-first (e.g. "2026/27" before "2025/26").
 */
export function sortSeasonStats(entries: PlayerSeasonStats[]): PlayerSeasonStats[] {
  return [...entries].sort((a, b) => (b.season || '').localeCompare(a.season || ''));
}

/**
 * Sanitizes and clamps a PlayerSeasonStats entry so it always obeys Firestore blueprint bounds.
 */
export function sanitizeSeasonStatsEntry(entry: PlayerSeasonStats): PlayerSeasonStats {
  const clampInt = (val: number | undefined, max = 99999): number => {
    if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
    return Math.max(0, Math.min(max, Math.round(val)));
  };

  const sanitized: PlayerSeasonStats = {
    season: (entry.season || getCurrentFootballSeason()).trim().slice(0, 16),
    goals: clampInt(entry.goals, 999),
    assists: clampInt(entry.assists, 999),
    updatedAt: (entry.updatedAt || new Date().toISOString().split('T')[0]).slice(0, 32)
  };

  if (entry.appearances !== undefined && Number.isFinite(entry.appearances)) {
    sanitized.appearances = clampInt(entry.appearances, 500);
  }
  if (entry.minutesPlayed !== undefined && Number.isFinite(entry.minutesPlayed)) {
    sanitized.minutesPlayed = clampInt(entry.minutesPlayed, 50000);
  }
  if (entry.goalInvolvementTarget !== undefined && Number.isFinite(entry.goalInvolvementTarget)) {
    sanitized.goalInvolvementTarget = clampInt(entry.goalInvolvementTarget, 999);
  }
  if (entry.clubName && entry.clubName.trim()) {
    sanitized.clubName = entry.clubName.trim().slice(0, 128);
  }
  if (entry.syncedFromTracker !== undefined) {
    sanitized.syncedFromTracker = Boolean(entry.syncedFromTracker);
  }
  if (entry.notes && entry.notes.trim()) {
    sanitized.notes = entry.notes.trim().slice(0, 512);
  }

  return sanitized;
}

/**
 * Upserts a single season entry into a player's seasonStats list, sorted newest-first and capped.
 */
export function upsertSeasonStats(
  existingList: PlayerSeasonStats[] | undefined,
  entry: PlayerSeasonStats
): PlayerSeasonStats[] {
  const sanitized = sanitizeSeasonStatsEntry(entry);
  const current = Array.isArray(existingList) ? existingList : [];
  const filtered = current.filter(item => item.season !== sanitized.season);
  return sortSeasonStats([sanitized, ...filtered]).slice(0, MAX_PLAYER_SEASON_STATS);
}

/**
 * Builds a PlayerSeasonStats entry from a linked TrackedPlayer for the specified season.
 */
export function buildSeasonStatsFromTracker(
  tracked: TrackedPlayer,
  player: Player,
  season: string = getCurrentFootballSeason(),
  existingEntry?: PlayerSeasonStats
): PlayerSeasonStats {
  return sanitizeSeasonStatsEntry({
    season,
    goals: tracked.goals || 0,
    assists: tracked.assists || 0,
    appearances: tracked.matchesPlayed || 0,
    minutesPlayed: tracked.minutesPlayed || 0,
    goalInvolvementTarget:
      tracked.goalInvolvementTarget !== undefined
        ? tracked.goalInvolvementTarget
        : existingEntry?.goalInvolvementTarget ?? player.goalInvolvementTarget,
    clubName: tracked.clubName || existingEntry?.clubName || getPlayerPlayingClubName(player),
    syncedFromTracker: true,
    notes: existingEntry?.notes,
    updatedAt: new Date().toISOString().split('T')[0]
  });
}

/**
 * Returns the best display snapshot for a player's current season statistics,
 * preferring live Tracker values when linked if no saved entry exists or when marked synced.
 */
export function getActiveSeasonStatsSnapshot(
  player: Player,
  matchedTracker?: TrackedPlayer
): {
  season: string;
  goals: number;
  assists: number;
  appearances: number;
  minutesPlayed: number;
  goalInvolvementTarget?: number;
  isLiveFromTracker: boolean;
  hasData: boolean;
} {
  const currentSeason = getCurrentFootballSeason();
  const list = Array.isArray(player.seasonStats) ? player.seasonStats : [];
  const currentEntry = list.find(s => s.season === currentSeason);

  if (matchedTracker && (!currentEntry || currentEntry.syncedFromTracker)) {
    return {
      season: currentSeason,
      goals: matchedTracker.goals || 0,
      assists: matchedTracker.assists || 0,
      appearances: matchedTracker.matchesPlayed || 0,
      minutesPlayed: matchedTracker.minutesPlayed || 0,
      goalInvolvementTarget:
        matchedTracker.goalInvolvementTarget ?? currentEntry?.goalInvolvementTarget ?? player.goalInvolvementTarget,
      isLiveFromTracker: true,
      hasData: true
    };
  }

  if (currentEntry) {
    return {
      season: currentSeason,
      goals: currentEntry.goals || 0,
      assists: currentEntry.assists || 0,
      appearances: currentEntry.appearances || 0,
      minutesPlayed: currentEntry.minutesPlayed || 0,
      goalInvolvementTarget: currentEntry.goalInvolvementTarget ?? player.goalInvolvementTarget,
      isLiveFromTracker: Boolean(currentEntry.syncedFromTracker && matchedTracker),
      hasData: true
    };
  }

  if (list.length > 0) {
    const latest = sortSeasonStats(list)[0];
    return {
      season: latest.season,
      goals: latest.goals || 0,
      assists: latest.assists || 0,
      appearances: latest.appearances || 0,
      minutesPlayed: latest.minutesPlayed || 0,
      goalInvolvementTarget: latest.goalInvolvementTarget ?? player.goalInvolvementTarget,
      isLiveFromTracker: false,
      hasData: true
    };
  }

  const hasLegacy =
    (player.goals ?? 0) > 0 ||
    (player.assists ?? 0) > 0 ||
    (player.goalInvolvementTarget ?? 0) > 0;

  return {
    season: currentSeason,
    goals: player.goals || 0,
    assists: player.assists || 0,
    appearances: 0,
    minutesPlayed: 0,
    goalInvolvementTarget: player.goalInvolvementTarget,
    isLiveFromTracker: false,
    hasData: hasLegacy
  };
}

/**
 * Updates a roster player with the latest stats from a linked TrackedPlayer for the current season.
 */
export function applyTrackerStatsToPlayer(
  player: Player,
  tracked: TrackedPlayer,
  season: string = getCurrentFootballSeason()
): Player {
  const existingEntry = (player.seasonStats || []).find(s => s.season === season);
  const nextEntry = buildSeasonStatsFromTracker(tracked, player, season, existingEntry);
  const nextSeasonStats = upsertSeasonStats(player.seasonStats, nextEntry);

  return {
    ...player,
    goals: tracked.goals || 0,
    assists: tracked.assists || 0,
    ...(tracked.goalInvolvementTarget !== undefined
      ? { goalInvolvementTarget: tracked.goalInvolvementTarget }
      : {}),
    seasonStats: nextSeasonStats
  };
}

export type SeasonFormTier = 'ELITE' | 'ON_FIRE' | 'RISING' | 'ACTIVE' | 'READY';

export interface SeasonComparisonRow {
  key: 'goals' | 'assists' | 'ga' | 'matches' | 'minutes' | 'rate';
  prev: number;
  curr: number;
  prevBarPct: number;
  currBarPct: number;
  delta: number;
  deltaPct: number | null;
  winner: 'curr' | 'prev' | 'tie';
  isRate?: boolean;
  rateLabel?: '90' | 'MP';
}

export interface SeasonComparisonMetrics {
  currentSeason: string;
  previousSeason: string;
  prev: {
    goals: number;
    assists: number;
    ga: number;
    matches: number;
    minutes: number;
    rate: number;
    rateLabel: '90' | 'MP';
  };
  curr: {
    goals: number;
    assists: number;
    ga: number;
    matches: number;
    minutes: number;
    rate: number;
    rateLabel: '90' | 'MP';
    target: number;
    targetPct: number;
    targetUnlocked: boolean;
  };
  rows: SeasonComparisonRow[];
  radarPrev: number[]; // 0..1 normalized for [goals, assists, ga, rate, matches, minutes]
  radarCurr: number[]; // 0..1 normalized for [goals, assists, ga, rate, matches, minutes]
  gaDelta: number;
  gaDeltaPct: number | null;
  tier: SeasonFormTier;
}

export function computeSeasonComparisonMetrics(
  currentSeason: string,
  previousSeason: string,
  currInput: Pick<PlayerSeasonStats, 'goals' | 'assists' | 'appearances' | 'minutesPlayed' | 'goalInvolvementTarget'>,
  prevInput?: Pick<PlayerSeasonStats, 'goals' | 'assists' | 'appearances' | 'minutesPlayed'>
): SeasonComparisonMetrics {
  const cGoals = Math.max(0, currInput.goals || 0);
  const cAssists = Math.max(0, currInput.assists || 0);
  const cGA = cGoals + cAssists;
  const cMatches = Math.max(0, currInput.appearances || 0);
  const cMinutes = Math.max(0, currInput.minutesPlayed || 0);
  const cTarget = Math.max(0, currInput.goalInvolvementTarget || 0);

  const pGoals = Math.max(0, prevInput?.goals || 0);
  const pAssists = Math.max(0, prevInput?.assists || 0);
  const pGA = pGoals + pAssists;
  const pMatches = Math.max(0, prevInput?.appearances || 0);
  const pMinutes = Math.max(0, prevInput?.minutesPlayed || 0);

  // Use G+A per 90 whenever either season has minutes logged; otherwise G+A per match
  const usePer90 = cMinutes > 0 || pMinutes > 0;
  const cRate = usePer90
    ? cMinutes > 0
      ? Number(((cGA / cMinutes) * 90).toFixed(2))
      : 0
    : cMatches > 0
    ? Number((cGA / cMatches).toFixed(2))
    : 0;
  const pRate = usePer90
    ? pMinutes > 0
      ? Number(((pGA / pMinutes) * 90).toFixed(2))
      : 0
    : pMatches > 0
    ? Number((pGA / pMatches).toFixed(2))
    : 0;
  const rateLabel: '90' | 'MP' = usePer90 ? '90' : 'MP';

  const makeRow = (
    key: SeasonComparisonRow['key'],
    prev: number,
    curr: number,
    isRate = false
  ): SeasonComparisonRow => {
    const maxVal = Math.max(prev, curr, 0);
    const prevBarPct = maxVal > 0 ? Math.max(prev > 0 ? 10 : 0, Math.round((prev / maxVal) * 100)) : 0;
    const currBarPct = maxVal > 0 ? Math.max(curr > 0 ? 10 : 0, Math.round((curr / maxVal) * 100)) : 0;
    const delta = isRate ? Number((curr - prev).toFixed(2)) : Math.round(curr - prev);
    const deltaPct = prev > 0 ? Math.round(((curr - prev) / prev) * 100) : null;
    const winner: 'curr' | 'prev' | 'tie' = curr > prev ? 'curr' : prev > curr ? 'prev' : 'tie';
    return { key, prev, curr, prevBarPct, currBarPct, delta, deltaPct, winner, isRate, rateLabel: isRate ? rateLabel : undefined };
  };

  const rows: SeasonComparisonRow[] = [
    makeRow('goals', pGoals, cGoals),
    makeRow('assists', pAssists, cAssists),
    makeRow('ga', pGA, cGA),
    makeRow('matches', pMatches, cMatches),
    makeRow('minutes', pMinutes, cMinutes),
    makeRow('rate', pRate, cRate, true)
  ];

  // Radar normalization: keep a subtle floor so even low values draw a crisp polygon shape
  const normalizeAxis = (val: number, other: number, minScale: number): number => {
    const ceiling = Math.max(val, other, minScale);
    if (val <= 0) return 0.1;
    return Math.min(1, Math.max(0.18, (val / ceiling) * 0.92 + 0.08));
  };

  const radarPrev = [
    normalizeAxis(pGoals, cGoals, 5),
    normalizeAxis(pAssists, cAssists, 5),
    normalizeAxis(pGA, cGA, 8),
    normalizeAxis(pRate, cRate, 1),
    normalizeAxis(pMatches, cMatches, 10),
    normalizeAxis(pMinutes, cMinutes, 900)
  ];
  const radarCurr = [
    normalizeAxis(cGoals, pGoals, 5),
    normalizeAxis(cAssists, pAssists, 5),
    normalizeAxis(cGA, pGA, 8),
    normalizeAxis(cRate, pRate, 1),
    normalizeAxis(cMatches, pMatches, 10),
    normalizeAxis(cMinutes, pMinutes, 900)
  ];

  const gaDelta = cGA - pGA;
  const gaDeltaPct = pGA > 0 ? Math.round(((cGA - pGA) / pGA) * 100) : null;
  const targetPct = cTarget > 0 ? Math.round((cGA / cTarget) * 100) : 0;
  const targetUnlocked = cTarget > 0 && cGA >= cTarget;

  let tier: SeasonFormTier = 'READY';
  if (targetUnlocked || (gaDeltaPct !== null && gaDeltaPct >= 50 && cGA >= 5)) {
    tier = 'ELITE';
  } else if ((gaDeltaPct !== null && gaDeltaPct >= 20 && cGA >= 3) || cGA >= 10) {
    tier = 'ON_FIRE';
  } else if (gaDelta > 0) {
    tier = 'RISING';
  } else if (cGA > 0 || cMatches > 0) {
    tier = 'ACTIVE';
  }

  return {
    currentSeason,
    previousSeason,
    prev: { goals: pGoals, assists: pAssists, ga: pGA, matches: pMatches, minutes: pMinutes, rate: pRate, rateLabel },
    curr: {
      goals: cGoals,
      assists: cAssists,
      ga: cGA,
      matches: cMatches,
      minutes: cMinutes,
      rate: cRate,
      rateLabel,
      target: cTarget,
      targetPct,
      targetUnlocked
    },
    rows,
    radarPrev,
    radarCurr,
    gaDelta,
    gaDeltaPct,
    tier
  };
}
