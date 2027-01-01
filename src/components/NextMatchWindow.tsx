import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import {
  Player,
  Language,
  NextMatchInfo,
  UpcomingMatchFixture,
  SupportedYouthMatchTier,
  YouthMatchTimelineItem,
  YouthMatchesApiResponse,
  getPlayerPlayingClubName,
  isPlayerEligibleForMatchCenter
} from '../types/player';
import {
  CalendarClock,
  RefreshCw,
  Users,
  ExternalLink,
  X,
  Search,
  Check,
  Plus,
  Shield,
  Home,
  Plane,
  ChevronLeft,
  ChevronRight,
  Trophy,
  ArrowRight
} from 'lucide-react';
import { getClubLogoUrl } from '../utils/clubShields';

interface FemaleRosterOption {
  key: string; // `female:${player.id}`
  player: Player;
  rosterType: 'female';
}

interface TimelineMatchNode {
  nodeId: string;
  kind: 'female' | 'youth';
  player?: Player;
  playerName: string;
  allPlayerNames?: string[];
  playerPhotoUrl?: string;
  playerClubName: string;
  extraPlayersCount: number;
  rosterType: 'female' | 'male';
  watchKey?: string;
  youthTier?: SupportedYouthMatchTier;
  isCup?: boolean;
  fixture: UpcomingMatchFixture;
  kickoffMs: number;
  countdown: { label: string; isLive: boolean; isSoon: boolean };
}

interface NextMatchWindowProps {
  players: Player[];
  malePlayers: Player[];
  scope: 'all' | 'female' | 'male';
  watchedKeys: string[];
  onChangeWatchedKeys: (keys: string[]) => void;
  onSelectPlayer: (player: Player, rosterType: 'female' | 'male') => void;
  onNavigateYouthMatches?: () => void;
  language: Language;
}

const MATCH_CACHE_STORAGE_KEY = 'aura_next_match_cache_v2';
const YOUTH_MATCHES_CACHE_KEY = 'aura_youth_matches_jl_v5';
const CLIENT_CACHE_TTL_MS = 30 * 60 * 1000;
const YOUTH_CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_WATCHED_PLAYERS = 24;
const PAGE_SIZE = 4;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const LIVE_WINDOW_PAST_MS = 2 * 60 * 60 * 1000;
const FEMALE_FETCH_CHUNK_SIZE = 6;
const RETRYABLE_HTTP_STATUSES = new Set([502, 503, 504]);

async function fetchWithTransientRetry(
  url: string,
  init: RequestInit,
  maxRetries = 2
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, init);
      if (!RETRYABLE_HTTP_STATUSES.has(res.status) || attempt === maxRetries) {
        return res;
      }
    } catch (err) {
      lastError = err;
      if (attempt === maxRetries) {
        throw err;
      }
    }
    const delayMs = attempt === 0 ? 700 : 1600;
    await new Promise(resolve => setTimeout(resolve, delayMs));
  }
  throw lastError instanceof Error ? lastError : new Error('Network request failed');
}

function resolveYouthTier(player: Player): SupportedYouthMatchTier | null {
  const yc = player.youthCategory;
  if (yc === 'U14' || yc === 'U15' || yc === 'U16' || yc === 'U17' || yc === 'U19') {
    return yc;
  }
  if (yc === 'Senior') {
    return null;
  }
  if (typeof player.age === 'number' && Number.isFinite(player.age)) {
    if (player.age >= 12 && player.age <= 14) return 'U14';
    if (player.age === 15) return 'U15';
    if (player.age === 16) return 'U16';
    if (player.age === 17) return 'U17';
    if (player.age >= 18 && player.age <= 19) return 'U19';
  }
  return null;
}

function getTierTextColor(tier: SupportedYouthMatchTier): string {
  switch (tier) {
    case 'U14':
      return 'text-cyan-600 dark:text-cyan-400';
    case 'U15':
      return 'text-violet-600 dark:text-violet-400';
    case 'U16':
      return 'text-blue-600 dark:text-blue-400';
    case 'U17':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'U19':
      return 'text-amber-600 dark:text-amber-400';
  }
}

function loadCachedMatches(): Record<string, NextMatchInfo> {
  try {
    const raw = localStorage.getItem(MATCH_CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

function saveCachedMatches(cache: Record<string, NextMatchInfo>) {
  try {
    localStorage.setItem(MATCH_CACHE_STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage errors
  }
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return fullName.slice(0, 2).toUpperCase() || 'PL';
}

function getClubMonogram(clubName: string): string {
  const words = clubName
    .replace(/['"()\-]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 0 && !/^(fc|sc|wfc|u19|u17|w)$/i.test(w));
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  const clean = clubName.replace(/[^a-zA-Z0-9\u0590-\u05FF]/g, '');
  return clean.slice(0, 2).toUpperCase() || 'FC';
}

function getCompactCountdown(
  kickoffMs: number,
  nowMs: number,
  isHe: boolean
): { label: string; isLive: boolean; isSoon: boolean } {
  const diffMs = kickoffMs - nowMs;
  if (diffMs <= 0 && diffMs >= -LIVE_WINDOW_PAST_MS) {
    return { label: isHe ? 'שידור חי' : 'LIVE', isLive: true, isSoon: true };
  }

  const diffHours = diffMs / (1000 * 60 * 60);
  if (diffHours < 24) {
    const roundedH = Math.max(1, Math.round(diffHours));
    if (roundedH >= 24) {
      return { label: isHe ? 'בעוד יום' : 'in 1d', isLive: false, isSoon: true };
    }
    return {
      label: isHe ? `בעוד ${roundedH}ש׳` : `in ${roundedH}h`,
      isLive: false,
      isSoon: true
    };
  }

  const days = Math.min(7, Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24))));
  return {
    label: isHe ? (days === 1 ? 'מחר' : `בעוד ${days} י׳`) : `in ${days}d`,
    isLive: false,
    isSoon: days <= 2
  };
}

function formatCompactDayTime(kickoffIso: string, language: Language): string {
  const d = new Date(kickoffIso);
  if (Number.isNaN(d.getTime())) return '';
  const locale = language === 'he' ? 'he-IL' : 'en-GB';
  try {
    return new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(d);
  } catch {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  }
}

const OpponentCrest: React.FC<{ logoUrl?: string; opponentName: string }> = ({
  logoUrl,
  opponentName
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  if (logoUrl && !imgFailed) {
    return (
      <div className="w-9 h-9 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-1 flex items-center justify-center shrink-0 shadow-2xs">
        <img
          src={logoUrl}
          alt={opponentName}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain"
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div
      title={opponentName}
      className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center shrink-0 text-slate-600 dark:text-slate-300"
    >
      <Shield className="w-3 h-3 text-slate-400 -mb-0.5" />
      <span className="text-[8px] font-bold leading-none tracking-tighter">
        {getClubMonogram(opponentName)}
      </span>
    </div>
  );
};

export const NextMatchWindow: React.FC<NextMatchWindowProps> = ({
  players,
  malePlayers,
  scope,
  watchedKeys,
  onChangeWatchedKeys,
  onSelectPlayer,
  onNavigateYouthMatches,
  language
}) => {
  const isHe = language === 'he';

  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [showIdleList, setShowIdleList] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [feedFilter, setFeedFilter] = useState<'all' | 'female' | 'youth'>('all');
  const [matchMap, setMatchMap] = useState<Record<string, NextMatchInfo>>(() => loadCachedMatches());
  const [youthMatches, setYouthMatches] = useState<YouthMatchTimelineItem[]>([]);
  const [isLoadingFemale, setIsLoadingFemale] = useState(false);
  const [isLoadingYouth, setIsLoadingYouth] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const initialFetchDoneRef = useRef<Set<string>>(new Set());

  const isLoading = isLoadingFemale || isLoadingYouth;

  // Reset sub-filter & page when top-level Dashboard division scope changes
  useEffect(() => {
    setFeedFilter('all');
    setPageIndex(0);
  }, [scope]);

  // Women's Football selector index (only female roster uses Sofascore / 365Scores / FotMob / sports sites)
  const femaleRosterOptions = useMemo<FemaleRosterOption[]>(() => {
    return players.map(player => ({
      key: `female:${player.id}`,
      player,
      rosterType: 'female' as const
    }));
  }, [players]);

  const femaleRosterLookup = useMemo(() => {
    const map = new Map<string, FemaleRosterOption>();
    for (const item of femaleRosterOptions) {
      map.set(item.key, item);
    }
    return map;
  }, [femaleRosterOptions]);

  const selectedFemaleItems = useMemo(() => {
    return watchedKeys
      .filter(k => k.startsWith('female:'))
      .map(k => femaleRosterLookup.get(k))
      .filter((x): x is FemaleRosterOption => Boolean(x));
  }, [watchedKeys, femaleRosterLookup]);

  // Female watched players currently eligible to appear in Match Center (excludes Injured, Retired, Left Agency)
  const eligibleWatchedFemaleItems = useMemo(() => {
    return selectedFemaleItems.filter(item => isPlayerEligibleForMatchCenter(item.player));
  }, [selectedFemaleItems]);

  // Male Youth Roster players eligible for JuniorLeague fixtures (U14-U19; excludes Injured, Retired, Left Agency)
  const eligibleMaleYouthPlayers = useMemo(() => {
    return malePlayers
      .filter(p => isPlayerEligibleForMatchCenter(p))
      .map(p => {
        const tier = resolveYouthTier(p);
        return tier ? { player: p, tier } : null;
      })
      .filter((x): x is { player: Player; tier: SupportedYouthMatchTier } => Boolean(x));
  }, [malePlayers]);

  const malePlayerById = useMemo(() => {
    const map = new Map<string, Player>();
    for (const p of malePlayers) {
      map.set(p.id, p);
    }
    return map;
  }, [malePlayers]);

  const youthRosterFingerprint = useMemo(() => {
    return eligibleMaleYouthPlayers
      .map(({ player, tier }) => `${player.id}:${tier}:${getPlayerPlayingClubName(player)}:${player.league || ''}`)
      .sort()
      .join('|');
  }, [eligibleMaleYouthPlayers]);

  // Build unified 7-day timeline combining Women's Football (/api/next-match) & Youth Matches (/api/youth-matches)
  const { allNodes, femaleNodesCount, youthNodesCount, femaleIdleItems } = useMemo(() => {
    const nowMs = Date.now();
    const minCutoff = nowMs - LIVE_WINDOW_PAST_MS;
    const maxCutoff = nowMs + SEVEN_DAYS_MS;

    const nodes: TimelineMatchNode[] = [];
    const idleFemale: FemaleRosterOption[] = [];
    let fCount = 0;
    let yCount = 0;

    // 1) Women's Football (from Sofascore / 365Scores / FotMob / web sports sites)
    if (scope !== 'male') {
      for (const option of eligibleWatchedFemaleItems) {
        const match = matchMap[option.key];
        let addedForOption = 0;

        if (match?.status === 'found') {
          const candidates: UpcomingMatchFixture[] =
            Array.isArray(match.upcomingMatches7d) && match.upcomingMatches7d.length > 0
              ? match.upcomingMatches7d
              : match.kickoffIso && match.opponent
              ? [
                  {
                    id: `${option.key}-${match.kickoffIso}`,
                    homeTeam: match.homeTeam,
                    awayTeam: match.awayTeam,
                    opponent: match.opponent,
                    opponentLogoUrl: match.opponentLogoUrl,
                    isHome: match.isHome,
                    kickoffIso: match.kickoffIso,
                    competition: match.competition,
                    venue: match.venue,
                    sourceName: match.sourceName,
                    sourceUrl: match.sourceUrl
                  }
                ]
              : [];

          for (const fix of candidates) {
            const ts = Date.parse(fix.kickoffIso);
            if (Number.isNaN(ts) || ts < minCutoff || ts > maxCutoff) continue;
            nodes.push({
              nodeId: `${option.key}:${fix.id}`,
              kind: 'female',
              player: option.player,
              playerName: option.player.name,
              playerPhotoUrl: option.player.photoUrl,
              playerClubName: getPlayerPlayingClubName(option.player),
              extraPlayersCount: 0,
              rosterType: 'female',
              watchKey: option.key,
              fixture: fix,
              kickoffMs: ts,
              countdown: getCompactCountdown(ts, nowMs, isHe)
            });
            addedForOption += 1;
            fCount += 1;
          }
        }

        if (addedForOption === 0) {
          idleFemale.push(option);
        }
      }
    }

    // 2) Male Youth Matches (U14-U19 from JuniorLeague)
    if (scope !== 'female') {
      for (const ym of youthMatches) {
        const ts = Date.parse(ym.dateTime);
        if (Number.isNaN(ts) || ts < minCutoff || ts > maxCutoff) continue;

        const healthyParticipants = ym.players.filter(part => {
          const matched = malePlayerById.get(part.playerId);
          return matched ? isPlayerEligibleForMatchCenter(matched) : false;
        });
        const firstParticipant = healthyParticipants[0];
        if (!firstParticipant) continue;
        const matchedPlayer = malePlayerById.get(firstParticipant.playerId);

        const isHome = firstParticipant.side === 'home';
        const opponentName = isHome ? ym.awayTeam : ym.homeTeam;
        const rawLogo = isHome ? ym.awayTeamLogoUrl : ym.homeTeamLogoUrl;
        const opponentLogoUrl = rawLogo || getClubLogoUrl(opponentName);

        nodes.push({
          nodeId: `youth:${ym.id}`,
          kind: 'youth',
          player: matchedPlayer,
          playerName: matchedPlayer?.name || firstParticipant.playerName,
          allPlayerNames: healthyParticipants.map(p => p.playerName),
          playerPhotoUrl: matchedPlayer?.photoUrl || firstParticipant.photoUrl,
          playerClubName: (matchedPlayer && getPlayerPlayingClubName(matchedPlayer)) || firstParticipant.clubName,
          extraPlayersCount: Math.max(0, healthyParticipants.length - 1),
          rosterType: 'male',
          youthTier: ym.tier,
          isCup: ym.competitionType === 'cup',
          fixture: {
            id: ym.id,
            homeTeam: ym.homeTeam,
            awayTeam: ym.awayTeam,
            opponent: opponentName,
            opponentLogoUrl,
            isHome,
            kickoffIso: ym.dateTime,
            competition: ym.leagueName,
            venue: ym.venue,
            sourceName: 'JuniorLeague',
            sourceUrl: ym.leagueUrl
          },
          kickoffMs: ts,
          countdown: getCompactCountdown(ts, nowMs, isHe)
        });
        yCount += 1;
      }
    }

    nodes.sort((a, b) => a.kickoffMs - b.kickoffMs);
    return {
      allNodes: nodes,
      femaleNodesCount: fCount,
      youthNodesCount: yCount,
      femaleIdleItems: idleFemale
    };
  }, [scope, eligibleWatchedFemaleItems, matchMap, youthMatches, malePlayerById, isHe]);

  const timelineNodes = useMemo(() => {
    if (feedFilter === 'all') return allNodes;
    return allNodes.filter(n => n.kind === feedFilter);
  }, [allNodes, feedFilter]);

  const totalPages = Math.max(1, Math.ceil(timelineNodes.length / PAGE_SIZE));
  const safePageIndex = Math.min(pageIndex, totalPages - 1);
  const startIdx = safePageIndex * PAGE_SIZE;
  const visibleNodes = timelineNodes.slice(startIdx, startIdx + PAGE_SIZE);

  const fetchFemaleMatches = useCallback(
    async (itemsToFetch: FemaleRosterOption[], forceRefresh = false) => {
      if (itemsToFetch.length === 0) return;

      setIsLoadingFemale(true);
      setFetchError(null);
      try {
        const chunks: FemaleRosterOption[][] = [];
        for (let i = 0; i < itemsToFetch.length; i += FEMALE_FETCH_CHUNK_SIZE) {
          chunks.push(itemsToFetch.slice(i, i + FEMALE_FETCH_CHUNK_SIZE));
        }

        let anySuccess = false;
        let anyQuotaLimited = false;
        let anyNotFound = false;
        let lastErr: unknown = null;

        for (const chunk of chunks) {
          try {
            const res = await fetchWithTransientRetry('/api/next-match', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                forceRefresh,
                players: chunk.map(item => ({
                  key: item.key,
                  playerId: item.player.id,
                  rosterType: 'female',
                  playerName: item.player.name,
                  clubName: getPlayerPlayingClubName(item.player),
                  league: item.player.league,
                  youthCategory: item.player.youthCategory || 'Senior',
                  nationality: item.player.nationality
                }))
              })
            });

            if (!res.ok) {
              throw new Error(`HTTP ${res.status}`);
            }

            const data = await res.json();
            const results: NextMatchInfo[] = Array.isArray(data?.results) ? data.results : [];
            anySuccess = true;

            if (data?.geminiQuotaLimited && results.some(r => r.status === 'not_found')) {
              anyQuotaLimited = true;
              anyNotFound = true;
            }

            if (results.length > 0) {
              setMatchMap(prev => {
                const next = { ...prev };
                for (const r of results) {
                  if (r?.key) {
                    next[r.key] = r;
                  }
                }
                saveCachedMatches(next);
                return next;
              });
            }
          } catch (chunkErr) {
            lastErr = chunkErr;
          }
        }

        if (anyQuotaLimited && anyNotFound) {
          setFetchError(
            isHe
              ? 'מכסת החיפוש החכם הגיעה לתקרה הזמנית; מוצגים לוחות 365Scores, FotMob ו-TheSportsDB.'
              : 'AI search fallback reached quota limit; showing live 365Scores, FotMob & TheSportsDB feeds.'
          );
        } else if (!anySuccess && lastErr) {
          console.warn('Could not refresh next women matches after retries:', lastErr);
          setFetchError(
            isHe
              ? 'לא ניתן היה לעדכן את משחקי הנשים מאתרי הספורט כרגע.'
              : "Could not reach women's sports schedule lookup service right now."
          );
        }
      } finally {
        setIsLoadingFemale(false);
      }
    },
    [isHe]
  );

  const fetchYouthMatches = useCallback(
    async (forceRefresh = false) => {
      if (eligibleMaleYouthPlayers.length === 0) {
        setYouthMatches([]);
        return;
      }

      let staleCachedMatches: YouthMatchTimelineItem[] | null = null;
      try {
        const cachedRaw = localStorage.getItem(YOUTH_MATCHES_CACHE_KEY);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw) as {
            fingerprint: string;
            cachedAt: number;
            payload: YouthMatchesApiResponse;
          };
          if (parsed && parsed.fingerprint === youthRosterFingerprint && Array.isArray(parsed.payload?.matches)) {
            staleCachedMatches = parsed.payload.matches;
            if (!forceRefresh && Date.now() - parsed.cachedAt < YOUTH_CACHE_TTL_MS) {
              setYouthMatches(parsed.payload.matches);
              return;
            }
          }
        }
      } catch {
        // ignore cache read errors
      }

      const fetchYouthBatch = async (
        entries: Array<{ player: Player; tier: SupportedYouthMatchTier }>,
        refreshFlag: boolean
      ): Promise<YouthMatchesApiResponse> => {
        const res = await fetchWithTransientRetry('/api/youth-matches', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            daysAhead: 7,
            forceRefresh: refreshFlag,
            players: entries.map(({ player, tier }) => ({
              id: player.id,
              name: player.name,
              photoUrl: player.photoUrl,
              clubName: getPlayerPlayingClubName(player),
              league: player.league,
              position: player.position,
              age: player.age,
              youthCategory: tier
            }))
          })
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        return (await res.json()) as YouthMatchesApiResponse;
      };

      setIsLoadingYouth(true);
      try {
        let payload: YouthMatchesApiResponse | null = null;

        try {
          payload = await fetchYouthBatch(eligibleMaleYouthPlayers, forceRefresh);
        } catch (firstErr) {
          // Split by youth tier if the combined request still hits a gateway timeout
          const byTier = new Map<
            SupportedYouthMatchTier,
            Array<{ player: Player; tier: SupportedYouthMatchTier }>
          >();
          for (const entry of eligibleMaleYouthPlayers) {
            const list = byTier.get(entry.tier) || [];
            list.push(entry);
            byTier.set(entry.tier, list);
          }

          if (byTier.size > 1) {
            const settled = await Promise.allSettled(
              Array.from(byTier.values()).map(group => fetchYouthBatch(group, false))
            );
            const okPayloads = settled
              .filter(
                (r): r is PromiseFulfilledResult<YouthMatchesApiResponse> =>
                  r.status === 'fulfilled'
              )
              .map(r => r.value);

            if (okPayloads.length > 0) {
              const mergedMap = new Map<string, YouthMatchTimelineItem>();
              for (const p of okPayloads) {
                for (const m of p.matches || []) {
                  mergedMap.set(m.id, m);
                }
              }
              payload = {
                matches: Array.from(mergedMap.values()).sort(
                  (a, b) => Date.parse(a.dateTime) - Date.parse(b.dateTime)
                ),
                coverage: okPayloads.flatMap(p => p.coverage || []),
                scannedLeaguesCount: okPayloads.reduce((s, p) => s + (p.scannedLeaguesCount || 0), 0),
                relevantClubsCount: okPayloads.reduce((s, p) => s + (p.relevantClubsCount || 0), 0),
                daysAhead: 7,
                fetchedAt: new Date().toISOString()
              };
            } else {
              throw firstErr;
            }
          } else {
            throw firstErr;
          }
        }

        if (payload) {
          setYouthMatches(Array.isArray(payload.matches) ? payload.matches : []);
          try {
            localStorage.setItem(
              YOUTH_MATCHES_CACHE_KEY,
              JSON.stringify({
                fingerprint: youthRosterFingerprint,
                cachedAt: Date.now(),
                payload
              })
            );
          } catch {
            // ignore cache write errors
          }
        }
      } catch (err) {
        console.warn('Could not refresh JuniorLeague youth matches for dashboard after retries:', err);
        if (staleCachedMatches) {
          setYouthMatches(staleCachedMatches);
        }
      } finally {
        setIsLoadingYouth(false);
      }
    },
    [eligibleMaleYouthPlayers, youthRosterFingerprint]
  );

  // Auto-fetch missing or stale Women's fixtures (Sofascore / 365Scores / FotMob / sports sites)
  useEffect(() => {
    const now = Date.now();
    const needsFetch = eligibleWatchedFemaleItems.filter(item => {
      const cached = matchMap[item.key];
      if (!cached) {
        if (initialFetchDoneRef.current.has(item.key)) return false;
        initialFetchDoneRef.current.add(item.key);
        return true;
      }
      const fetchedTs = Date.parse(cached.fetchedAt || '');
      const missing7dArray = cached.status === 'found' && !Array.isArray(cached.upcomingMatches7d);
      const isStale = Number.isNaN(fetchedTs) || now - fetchedTs > CLIENT_CACHE_TTL_MS || missing7dArray;
      const isPastKickoff =
        cached.status === 'found' &&
        cached.kickoffIso &&
        Date.parse(cached.kickoffIso) < now - 3 * 60 * 60 * 1000;
      if ((isStale || isPastKickoff) && !initialFetchDoneRef.current.has(`${item.key}:refresh`)) {
        initialFetchDoneRef.current.add(`${item.key}:refresh`);
        return true;
      }
      return false;
    });

    if (needsFetch.length > 0) {
      fetchFemaleMatches(needsFetch, false);
    }
  }, [eligibleWatchedFemaleItems, matchMap, fetchFemaleMatches]);

  // Auto-fetch Youth Matches (JuniorLeague U14-U19)
  useEffect(() => {
    fetchYouthMatches(false);
  }, [fetchYouthMatches]);

  const handleToggleFemalePlayer = (key: string) => {
    const cleanFemaleKeys = watchedKeys.filter(k => k.startsWith('female:'));
    if (cleanFemaleKeys.includes(key)) {
      onChangeWatchedKeys(cleanFemaleKeys.filter(k => k !== key));
    } else {
      if (cleanFemaleKeys.length >= MAX_WATCHED_PLAYERS) return;
      onChangeWatchedKeys([...cleanFemaleKeys, key]);
    }
  };

  const handleRefreshAll = () => {
    if (scope !== 'male' && eligibleWatchedFemaleItems.length > 0) {
      fetchFemaleMatches(eligibleWatchedFemaleItems, true);
    }
    if (scope !== 'female' && eligibleMaleYouthPlayers.length > 0) {
      fetchYouthMatches(true);
    }
  };

  const pickerFilteredOptions = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return femaleRosterOptions.filter(item => {
      if (!q) return true;
      return (
        item.player.name.toLowerCase().includes(q) ||
        getPlayerPlayingClubName(item.player).toLowerCase().includes(q) ||
        item.player.clubName.toLowerCase().includes(q) ||
        (item.player.league || '').toLowerCase().includes(q)
      );
    });
  }, [femaleRosterOptions, pickerSearch]);

  const femaleSelectedCount = selectedFemaleItems.length;
  const canRefresh =
    (scope !== 'male' && eligibleWatchedFemaleItems.length > 0) ||
    (scope !== 'female' && eligibleMaleYouthPlayers.length > 0);
  const showSegmentedTabs =
    scope === 'all' && (eligibleWatchedFemaleItems.length > 0 || eligibleMaleYouthPlayers.length > 0);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col justify-between w-full h-full">
      <div className="flex-1 flex flex-col min-h-0">
        {/* Card Header — cohesive with Contract Alerts & Birthdays */}
        <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <CalendarClock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {isHe ? 'מרכז משחקים (7 ימים)' : 'Match Center (7d)'}
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
              · {timelineNodes.length}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {showSegmentedTabs && (
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80">
                {(
                  [
                    { id: 'all', label: isHe ? 'הכל' : 'All', count: allNodes.length },
                    { id: 'female', label: isHe ? 'נשים' : 'Women', count: femaleNodesCount },
                    { id: 'youth', label: isHe ? 'נוער' : 'Youth', count: youthNodesCount }
                  ] as const
                ).map(tab => {
                  const active = feedFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setFeedFilter(tab.id);
                        setPageIndex(0);
                      }}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 ${
                        active
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className="font-mono tabular-nums text-[10px] opacity-75">{tab.count}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {canRefresh && (
              <button
                type="button"
                disabled={isLoading}
                title={isHe ? 'רענן לוחות משחקים' : 'Refresh match schedules'}
                onClick={handleRefreshAll}
                className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-emerald-500' : ''}`} />
              </button>
            )}

            {scope !== 'male' && (
              <button
                type="button"
                onClick={() => setIsPickerOpen(true)}
                title={isHe ? 'בחירת שחקניות נשים מאתרי ספורט' : "Select Women's players (Sofascore & sports sites)"}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-gold-600 hover:bg-gold-700 text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Users className="w-3 h-3" />
                <span>{isHe ? 'נשים' : 'Women'}</span>
                {femaleSelectedCount > 0 && (
                  <span className="font-mono tabular-nums text-[10px] opacity-90">· {femaleSelectedCount}</span>
                )}
              </button>
            )}
          </div>
        </div>

        {fetchError && (
          <div className="px-5 py-1.5 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
            <span className="truncate">{fetchError}</span>
            <button
              type="button"
              onClick={() => setFetchError(null)}
              className="font-semibold hover:underline shrink-0"
            >
              {isHe ? 'סגור' : 'Dismiss'}
            </button>
          </div>
        )}

        {/* Collapsible Idle Female Players Drawer */}
        {showIdleList && femaleIdleItems.length > 0 && scope !== 'male' && (
          <div className="px-5 py-2 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 flex-wrap text-xs">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {isHe ? 'נשים ללא משחק ב-7 ימים:' : 'Watched women idle (7d):'}
            </span>
            {femaleIdleItems.map(option => {
              const cached = matchMap[option.key];
              const fallbackUrl =
                cached?.sourceUrl ||
                cached?.lookupLinks?.[0]?.url ||
                `https://www.fotmob.com/search?q=${encodeURIComponent(getPlayerPlayingClubName(option.player))}`;

              return (
                <span
                  key={option.key}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-0.5"
                >
                  <button
                    type="button"
                    onClick={() => onSelectPlayer(option.player, 'female')}
                    className="font-medium hover:text-emerald-600 dark:hover:text-emerald-400"
                  >
                    {option.player.name}
                  </button>
                  <a
                    href={fallbackUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={getPlayerPlayingClubName(option.player)}
                    className="text-slate-400 hover:text-emerald-500"
                  >
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleToggleFemalePlayer(option.key)}
                    title={isHe ? 'הסר' : 'Remove'}
                    className="text-slate-400 hover:text-rose-500"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              );
            })}
          </div>
        )}

        {/* Graphic Scoreboard Match Grid */}
        {visibleNodes.length > 0 ? (
          <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
            {visibleNodes.map(node => {
              const {
                kind,
                player,
                playerName,
                allPlayerNames,
                playerPhotoUrl,
                playerClubName,
                extraPlayersCount,
                rosterType,
                watchKey,
                youthTier,
                isCup,
                fixture,
                countdown
              } = node;
              const isFemale = kind === 'female';
              const playerTitle =
                allPlayerNames && allPlayerNames.length > 1
                  ? `${allPlayerNames.join(', ')} (${playerClubName})`
                  : `${playerName} (${playerClubName})`;

              const cardTone = countdown.isLive
                ? 'bg-rose-50/75 dark:bg-rose-950/30 border-rose-300 dark:border-rose-700/70'
                : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-gold-400/70 dark:hover:border-gold-500/50 hover:bg-white dark:hover:bg-slate-800/75';

              return (
                <div
                  key={node.nodeId}
                  className={`relative rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-all group/row ${cardTone}`}
                >
                  {/* Top Row: Countdown + Tier + Hover Actions */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono tabular-nums font-extrabold ${
                        countdown.isLive
                          ? 'bg-rose-600 text-white'
                          : countdown.isSoon
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200/80 dark:bg-slate-700 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {countdown.isLive && (
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                      )}
                      <span>{countdown.label}</span>
                    </span>

                    <div className="flex items-center gap-1">
                      <span
                        className={`text-[10px] font-bold ${
                          isFemale
                            ? 'text-rose-600 dark:text-rose-400'
                            : youthTier
                            ? getTierTextColor(youthTier)
                            : 'text-blue-600 dark:text-blue-400'
                        }`}
                      >
                        {isFemale ? (isHe ? 'נשים' : 'Women') : youthTier || (isHe ? 'נוער' : 'Youth')}
                      </span>
                      {isCup && <Trophy className="w-3 h-3 text-amber-500" />}
                      {fixture.sourceUrl && (
                        <a
                          href={fixture.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={fixture.competition || fixture.sourceName || 'View fixture'}
                          className="p-1 rounded text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {isFemale && watchKey && (
                        <button
                          type="button"
                          title={isHe ? 'הסר שחקנית' : `Remove ${playerName}`}
                          onClick={() => handleToggleFemalePlayer(watchKey)}
                          className="opacity-0 group-hover/row:opacity-100 p-0.5 rounded text-slate-400 hover:text-rose-500 transition-opacity"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Center Visual Face-Off: Player Portrait <-> Opponent Crest */}
                  <div className="flex items-center justify-between gap-2 px-1" dir="ltr">
                    <button
                      type="button"
                      onClick={() => player && onSelectPlayer(player, rosterType)}
                      title={playerTitle}
                      className="relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500"
                    >
                      {playerPhotoUrl ? (
                        <img
                          src={playerPhotoUrl}
                          alt={playerName}
                          referrerPolicy="no-referrer"
                          className={`w-11 h-11 rounded-full object-cover object-top ring-2 ${
                            isFemale
                              ? 'ring-rose-400/80 dark:ring-rose-500/70'
                              : 'ring-blue-400/80 dark:ring-blue-500/70'
                          }`}
                        />
                      ) : (
                        <div
                          className={`w-11 h-11 rounded-full flex items-center justify-center text-xs font-extrabold text-white ring-2 ${
                            isFemale
                              ? 'bg-rose-600 ring-rose-300/60 dark:ring-rose-500/40'
                              : 'bg-blue-600 ring-blue-300/60 dark:ring-blue-500/40'
                          }`}
                        >
                          {getInitials(playerName)}
                        </div>
                      )}
                      {extraPlayersCount > 0 && (
                        <span className="absolute -bottom-1 -right-1 px-1 py-0.2 rounded-full bg-emerald-600 text-white text-[9px] font-mono tabular-nums font-bold border border-white dark:border-slate-900">
                          +{extraPlayersCount}
                        </span>
                      )}
                    </button>

                    <div className="flex flex-col items-center gap-0.5 text-slate-400 shrink-0">
                      {fixture.isHome !== undefined ? (
                        fixture.isHome ? (
                          <Home className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Plane className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                        )
                      ) : null}
                      <span className="text-[10px] font-black tracking-widest">VS</span>
                    </div>

                    <OpponentCrest logoUrl={fixture.opponentLogoUrl} opponentName={fixture.opponent} />
                  </div>

                  {/* Minimal Footer: Player First/Short Name · Opponent · Kickoff */}
                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => player && onSelectPlayer(player, rosterType)}
                        title={playerTitle}
                        className="text-xs font-extrabold text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 truncate block text-left rtl:text-right max-w-full"
                      >
                        {playerName}
                      </button>
                      <div
                        title={fixture.opponent}
                        className="text-[10px] text-slate-500 dark:text-slate-400 truncate"
                      >
                        <bdi>{fixture.opponent}</bdi>
                      </div>
                    </div>

                    <span className="text-[10px] font-mono tabular-nums font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                      {formatCompactDayTime(fixture.kickoffIso, language)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : isLoading ? (
          <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
            {[1, 2, 3, 4].map(n => (
              <div
                key={n}
                className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/35 p-3.5 space-y-3 animate-pulse"
              >
                <div className="flex justify-between">
                  <div className="h-4 w-12 rounded-full bg-slate-200/70 dark:bg-slate-700/60" />
                  <div className="h-3 w-10 rounded bg-slate-200/60 dark:bg-slate-700/50" />
                </div>
                <div className="flex items-center justify-between px-1">
                  <div className="w-11 h-11 rounded-full bg-slate-200/70 dark:bg-slate-700/60" />
                  <div className="h-3 w-5 rounded bg-slate-200/50 dark:bg-slate-700/40" />
                  <div className="w-9 h-9 rounded-lg bg-slate-200/70 dark:bg-slate-700/60" />
                </div>
                <div className="h-3 w-24 rounded bg-slate-200/60 dark:bg-slate-700/50" />
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 text-center flex-1 flex flex-col items-center justify-center gap-3 min-h-[220px]">
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
              {feedFilter === 'female' || (scope === 'female' && femaleSelectedCount === 0)
                ? femaleSelectedCount === 0
                  ? isHe
                    ? 'בחרו שחקניות נשים לסנכרון משחקים מ-Sofascore ואתרי הספורט.'
                    : "Select Women's players to sync live fixtures from Sofascore & sports sites."
                  : isHe
                  ? 'אין משחקי נשים מתוזמנים ב-7 הימים הקרובים לשחקניות שנבחרו.'
                  : "No Women's fixtures scheduled in the next 7 days for selected players."
                : isHe
                ? 'אין משחקים מתוזמנים ב-7 הימים הקרובים.'
                : 'No upcoming fixtures scheduled within the next 7 days.'}
            </p>
            {scope !== 'male' && (feedFilter === 'female' || femaleSelectedCount === 0) && (
              <button
                type="button"
                onClick={() => setIsPickerOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-gold-600 hover:bg-gold-700 text-white transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isHe ? 'בחירת שחקניות נשים' : "Select Women's Players"}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Balanced Card Footer — aligns cleanly with Contract Alerts & Birthdays */}
      <div className="px-5 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between text-xs gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {timelineNodes.length > PAGE_SIZE ? (
            <div className="inline-flex items-center gap-1.5 font-mono tabular-nums text-slate-600 dark:text-slate-300">
              <button
                type="button"
                aria-label={isHe ? 'עמוד קודם' : 'Previous fixtures'}
                disabled={safePageIndex === 0}
                onClick={() => setPageIndex(p => Math.max(0, p - 1))}
                className="w-5 h-5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-3 h-3 rtl:rotate-180" />
              </button>
              <span className="text-[11px] font-semibold">
                {startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, timelineNodes.length)} / {timelineNodes.length}
              </span>
              <button
                type="button"
                aria-label={isHe ? 'עמוד הבא' : 'Next fixtures'}
                disabled={safePageIndex >= totalPages - 1}
                onClick={() => setPageIndex(p => Math.min(totalPages - 1, p + 1))}
                className="w-5 h-5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-3 h-3 rtl:rotate-180" />
              </button>
            </div>
          ) : (
            <span className="text-slate-500 dark:text-slate-400 truncate">
              {scope === 'female'
                ? isHe
                  ? 'מקור: Sofascore, 365Scores ו-FotMob'
                  : 'Source: Sofascore, 365Scores & FotMob'
                : isHe
                ? 'JuniorLeague (U14–U19) ואתרי ספורט לנשים'
                : "JuniorLeague (U14–U19) & Women's sites"}
            </span>
          )}

          {femaleIdleItems.length > 0 && scope !== 'male' && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <button
                type="button"
                onClick={() => setShowIdleList(prev => !prev)}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium whitespace-nowrap shrink-0 underline-offset-2 hover:underline"
              >
                {isHe ? `${femaleIdleItems.length} פנויות` : `${femaleIdleItems.length} idle`}
              </button>
            </>
          )}
        </div>

        {onNavigateYouthMatches && scope !== 'female' && (
          <button
            type="button"
            onClick={onNavigateYouthMatches}
            className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 flex items-center gap-1"
          >
            <span>{isHe ? 'כל משחקי הנוער' : 'Youth Matches'}</span>
            <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
          </button>
        )}
      </div>

      {/* Women's Football Player Selector Modal (Sofascore & Sports Sites) */}
      {isPickerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isHe ? 'בחירת שחקניות נשים למרכז המשחקים' : "Choose Women's Players for Match Center"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isHe
                    ? `נבחרו ${femaleSelectedCount} מתוך ${MAX_WATCHED_PLAYERS} (מ-Sofascore ואתרי הספורט · נוער U14–U19 מסונכרן אוטומטית מ-JuniorLeague)`
                    : `${femaleSelectedCount} of ${MAX_WATCHED_PLAYERS} selected from sports sites · Youth U14–U19 sync automatically from JuniorLeague`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPickerOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search & Quick Clear */}
            <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 space-y-2.5 bg-slate-50/70 dark:bg-slate-800/30">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 rtl:left-auto rtl:right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={pickerSearch}
                  onChange={e => setPickerSearch(e.target.value)}
                  placeholder={isHe ? 'חפש שם שחקנית, מועדון או ליגה...' : 'Search player name, club, or league...'}
                  className="w-full pl-9 pr-3 rtl:pl-3 rtl:pr-9 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:border-gold-500"
                />
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-rose-600 dark:text-rose-400">
                  {isHe
                    ? `סגל הנשים (${players.length})`
                    : `Women's Roster (${players.length})`}
                </span>

                {femaleSelectedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onChangeWatchedKeys([])}
                    className="font-semibold text-rose-600 dark:text-rose-400 hover:underline"
                  >
                    {isHe ? 'נקה בחירה' : 'Clear all'}
                  </button>
                )}
              </div>
            </div>

            {/* Scrollable Women's Player List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 p-2">
              {pickerFilteredOptions.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  {isHe ? 'לא נמצאו שחקניות מתאימות לחיפוש.' : 'No matching female players found.'}
                </div>
              ) : (
                pickerFilteredOptions.map(item => {
                  const selected = selectedFemaleItems.some(s => s.key === item.key);
                  const disabled = !selected && femaleSelectedCount >= MAX_WATCHED_PLAYERS;

                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleToggleFemalePlayer(item.key)}
                      className={`w-full px-3 py-2.5 rounded-lg flex items-center justify-between gap-3 text-left rtl:text-right transition-colors ${
                        selected
                          ? 'bg-gold-50/70 dark:bg-gold-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      } ${disabled ? 'opacity-45 cursor-not-allowed' : ''}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.player.photoUrl ? (
                          <img
                            src={item.player.photoUrl}
                            alt={item.player.name}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 bg-rose-600">
                            {item.player.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {item.player.name}
                            </span>
                            {item.player.status === 'Injured' && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 shrink-0">
                                {isHe ? 'פצועה · מוסתרת' : 'Injured · Hidden'}
                              </span>
                            )}
                            {(item.player.status === 'Retired' || item.player.status === 'Left Agency') && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                                {item.player.status}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
                            <span className="font-bold text-rose-600 dark:text-rose-400">
                              {isHe ? 'נשים' : 'Women'}
                            </span>
                            {item.player.league && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{item.player.league}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{getPlayerPlayingClubName(item.player)}</span>
                          </div>
                        </div>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          selected
                            ? 'bg-gold-600 border-gold-600 text-white'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isHe
                  ? 'משחקי הנשים נשלפים מ-Sofascore, 365Scores ו-FotMob (7 ימים קרובים)'
                  : "Women's fixtures fetched from Sofascore, 365Scores & FotMob (next 7 days)"}
              </span>
              <button
                type="button"
                onClick={() => setIsPickerOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-bold bg-gold-600 hover:bg-gold-700 text-white transition-colors"
              >
                {isHe ? 'שמור והצג' : 'Done'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
