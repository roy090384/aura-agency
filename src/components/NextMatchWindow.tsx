import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import {
  Player,
  Language,
  NextMatchInfo,
  UpcomingMatchFixture,
  SupportedYouthMatchTier,
  YouthMatchTimelineItem,
  YouthMatchesApiResponse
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
  ArrowUpRight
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
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const LIVE_WINDOW_PAST_MS = 2 * 60 * 60 * 1000;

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

function getTierBadgeClasses(tier: SupportedYouthMatchTier): string {
  switch (tier) {
    case 'U14':
      return 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40';
    case 'U15':
      return 'bg-violet-500/20 text-violet-300 border-violet-500/40';
    case 'U16':
      return 'bg-blue-500/20 text-blue-300 border-blue-500/40';
    case 'U17':
      return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
    case 'U19':
      return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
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

function getPlayerLastName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return fullName.trim();
  const last = parts[parts.length - 1];
  if (parts.length >= 3 && /^(jr\.?|sr\.?|ii|iii)$/i.test(last)) {
    return `${parts[parts.length - 2]} ${last}`;
  }
  return last;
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
    return { label: isHe ? 'חי' : 'LIVE', isLive: true, isSoon: true };
  }

  const diffHours = diffMs / (1000 * 60 * 60);
  if (diffHours < 24) {
    const roundedH = Math.max(1, Math.round(diffHours));
    if (roundedH >= 24) {
      return { label: isHe ? '1 י׳' : '1d', isLive: false, isSoon: true };
    }
    return {
      label: isHe ? `${roundedH}ש׳` : `${roundedH}h`,
      isLive: false,
      isSoon: true
    };
  }

  const days = Math.min(7, Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24))));
  return {
    label: isHe ? `${days} י׳` : `${days}d`,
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

const OpponentCrest: React.FC<{ logoUrl?: string; opponentName: string; sizeClass?: string }> = ({
  logoUrl,
  opponentName,
  sizeClass = 'w-7 h-7'
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  if (logoUrl && !imgFailed) {
    return (
      <div className={`${sizeClass} rounded-full bg-white ring-2 ring-slate-900 p-0.5 flex items-center justify-center shrink-0 shadow-xs`}>
        <img
          src={logoUrl}
          alt={opponentName}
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
      className={`${sizeClass} rounded-full bg-slate-800 ring-2 ring-slate-900 border border-slate-700 flex flex-col items-center justify-center shrink-0 text-slate-200`}
    >
      <Shield className="w-2.5 h-2.5 text-slate-400 -mb-0.5" />
      <span className="text-[7px] font-extrabold leading-none tracking-tighter">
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
  const [matchMap, setMatchMap] = useState<Record<string, NextMatchInfo>>(() => loadCachedMatches());
  const [youthMatches, setYouthMatches] = useState<YouthMatchTimelineItem[]>([]);
  const [isLoadingFemale, setIsLoadingFemale] = useState(false);
  const [isLoadingYouth, setIsLoadingYouth] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const initialFetchDoneRef = useRef<Set<string>>(new Set());

  const isLoading = isLoadingFemale || isLoadingYouth;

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

  // Male Youth Roster players eligible for JuniorLeague fixtures (U14-U19)
  const eligibleMaleYouthPlayers = useMemo(() => {
    return malePlayers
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
      .map(({ player, tier }) => `${player.id}:${tier}:${player.clubName}:${player.league || ''}`)
      .sort()
      .join('|');
  }, [eligibleMaleYouthPlayers]);

  // Build unified 7-day timeline combining Women's Football (/api/next-match) & Youth Matches (/api/youth-matches)
  const { timelineNodes, femaleIdleItems } = useMemo(() => {
    const nowMs = Date.now();
    const minCutoff = nowMs - LIVE_WINDOW_PAST_MS;
    const maxCutoff = nowMs + SEVEN_DAYS_MS;

    const nodes: TimelineMatchNode[] = [];
    const idleFemale: FemaleRosterOption[] = [];

    // 1) Women's Football (from Sofascore / 365Scores / FotMob / web sports sites)
    if (scope !== 'male') {
      for (const option of selectedFemaleItems) {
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
              playerClubName: option.player.clubName,
              extraPlayersCount: 0,
              rosterType: 'female',
              watchKey: option.key,
              fixture: fix,
              kickoffMs: ts,
              countdown: getCompactCountdown(ts, nowMs, isHe)
            });
            addedForOption += 1;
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

        const firstParticipant = ym.players[0];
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
          playerPhotoUrl: matchedPlayer?.photoUrl || firstParticipant.photoUrl,
          playerClubName: matchedPlayer?.clubName || firstParticipant.clubName,
          extraPlayersCount: Math.max(0, ym.players.length - 1),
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
      }
    }

    nodes.sort((a, b) => a.kickoffMs - b.kickoffMs);
    return { timelineNodes: nodes, femaleIdleItems: idleFemale };
  }, [scope, selectedFemaleItems, matchMap, youthMatches, malePlayerById, isHe]);

  const MAX_VISIBLE_GAMES = 3;
  const maxCarouselIndex = Math.max(0, timelineNodes.length - MAX_VISIBLE_GAMES);
  const safeCarouselIndex = Math.min(carouselIndex, maxCarouselIndex);
  const visibleCarouselNodes = timelineNodes.slice(
    safeCarouselIndex,
    safeCarouselIndex + MAX_VISIBLE_GAMES
  );
  const hasCarousel = timelineNodes.length > MAX_VISIBLE_GAMES;

  const fetchFemaleMatches = useCallback(
    async (itemsToFetch: FemaleRosterOption[], forceRefresh = false) => {
      if (itemsToFetch.length === 0) return;

      setIsLoadingFemale(true);
      setFetchError(null);
      try {
        const res = await fetch('/api/next-match', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            forceRefresh,
            players: itemsToFetch.map(item => ({
              key: item.key,
              playerId: item.player.id,
              rosterType: 'female',
              playerName: item.player.name,
              clubName: item.player.clubName,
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

        if (data?.geminiQuotaLimited && results.some(r => r.status === 'not_found')) {
          setFetchError(
            isHe
              ? 'מכסת החיפוש החכם הגיעה לתקרה הזמנית; מוצגים לוחות 365Scores, FotMob ו-TheSportsDB.'
              : 'AI search fallback reached quota limit; showing live 365Scores, FotMob & TheSportsDB feeds.'
          );
        }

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
      } catch (err) {
        console.error('Failed to fetch next women matches:', err);
        setFetchError(
          isHe
            ? 'לא ניתן היה לעדכן את משחקי הנשים מאתרי הספורט כרגע.'
            : "Could not reach women's sports schedule lookup service right now."
        );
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

      if (!forceRefresh) {
        try {
          const cachedRaw = localStorage.getItem(YOUTH_MATCHES_CACHE_KEY);
          if (cachedRaw) {
            const parsed = JSON.parse(cachedRaw) as {
              fingerprint: string;
              cachedAt: number;
              payload: YouthMatchesApiResponse;
            };
            if (
              parsed &&
              parsed.fingerprint === youthRosterFingerprint &&
              Date.now() - parsed.cachedAt < YOUTH_CACHE_TTL_MS &&
              Array.isArray(parsed.payload?.matches)
            ) {
              setYouthMatches(parsed.payload.matches);
              return;
            }
          }
        } catch {
          // ignore cache read errors
        }
      }

      setIsLoadingYouth(true);
      try {
        const res = await fetch('/api/youth-matches', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            daysAhead: 7,
            forceRefresh,
            players: eligibleMaleYouthPlayers.map(({ player, tier }) => ({
              id: player.id,
              name: player.name,
              photoUrl: player.photoUrl,
              clubName: player.clubName,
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

        const payload = (await res.json()) as YouthMatchesApiResponse;
        setYouthMatches(Array.isArray(payload?.matches) ? payload.matches : []);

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
      } catch (err) {
        console.error('Failed to load JuniorLeague youth matches for dashboard:', err);
      } finally {
        setIsLoadingYouth(false);
      }
    },
    [eligibleMaleYouthPlayers, youthRosterFingerprint]
  );

  // Auto-fetch missing or stale Women's fixtures (Sofascore / 365Scores / FotMob / sports sites)
  useEffect(() => {
    const now = Date.now();
    const needsFetch = selectedFemaleItems.filter(item => {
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
  }, [selectedFemaleItems, matchMap, fetchFemaleMatches]);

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
    if (scope !== 'male' && selectedFemaleItems.length > 0) {
      fetchFemaleMatches(selectedFemaleItems, true);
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
        item.player.clubName.toLowerCase().includes(q) ||
        (item.player.league || '').toLowerCase().includes(q)
      );
    });
  }, [femaleRosterOptions, pickerSearch]);

  const femaleSelectedCount = selectedFemaleItems.length;
  const canRefresh =
    (scope !== 'male' && femaleSelectedCount > 0) ||
    (scope !== 'female' && eligibleMaleYouthPlayers.length > 0);

  return (
    <div className="relative overflow-hidden rounded-xl bg-slate-950 text-white border border-slate-800/90 shadow-md w-full h-full flex flex-col">
      {/* Top Broadcast Hairline */}
      <div className="h-0.5 w-full bg-gradient-to-r from-emerald-500 via-gold-400 to-sky-500" />
      {/* Subtle Ambient Broadcast Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -left-10 w-44 h-28 rounded-full bg-emerald-500/10 blur-2xl"
      />

      {/* Compact Single-Line Header */}
      <div className="relative px-3 py-2 border-b border-white/10 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-md bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
            <CalendarClock className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <h2 className="text-xs font-bold tracking-tight text-white truncate">
            {isHe ? 'מרכז משחקים' : 'Match Center'}
          </h2>
          <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-bold font-mono tabular-nums text-emerald-300 shrink-0">
            {hasCarousel
              ? `${safeCarouselIndex + 1}–${safeCarouselIndex + visibleCarouselNodes.length}/${timelineNodes.length}`
              : `${timelineNodes.length} · 7d`}
          </span>

          {femaleIdleItems.length > 0 && scope !== 'male' && (
            <button
              type="button"
              onClick={() => setShowIdleList(prev => !prev)}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium border transition-colors shrink-0 ${
                showIdleList
                  ? 'bg-slate-800 border-gold-400/50 text-gold-300'
                  : 'bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:border-white/20'
              }`}
              title={isHe ? 'שחקניות ללא משחק ב-7 הימים הקרובים' : 'Watched female players with no match in the next 7 days'}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
              <span className="font-mono tabular-nums">
                {femaleIdleItems.length} {isHe ? 'פנויות' : 'idle'}
              </span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {hasCarousel && (
            <div className="inline-flex items-center gap-0.5 bg-white/5 border border-white/10 rounded-md p-0.5">
              <button
                type="button"
                aria-label={isHe ? 'משחק קודם' : 'Previous matches'}
                disabled={safeCarouselIndex === 0}
                onClick={() => setCarouselIndex(prev => Math.max(0, Math.min(prev, maxCarouselIndex) - 1))}
                className="w-5 h-5 rounded flex items-center justify-center text-slate-300 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
              </button>
              <button
                type="button"
                aria-label={isHe ? 'משחק הבא' : 'Next matches'}
                disabled={safeCarouselIndex >= maxCarouselIndex}
                onClick={() => setCarouselIndex(prev => Math.min(maxCarouselIndex, prev + 1))}
                className="w-5 h-5 rounded flex items-center justify-center text-slate-300 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
              </button>
            </div>
          )}

          {canRefresh && (
            <button
              type="button"
              disabled={isLoading}
              title={isHe ? 'רענן לוחות משחקים' : 'Refresh match schedules'}
              onClick={handleRefreshAll}
              className="w-6 h-6 rounded-md bg-white/5 border border-white/10 hover:bg-white/10 flex items-center justify-center text-emerald-400 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          )}

          {onNavigateYouthMatches && scope !== 'female' && eligibleMaleYouthPlayers.length > 0 && (
            <button
              type="button"
              onClick={onNavigateYouthMatches}
              title={isHe ? 'פתח מרכז משחקי נוער המלא' : 'Open full Youth Match Center'}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-md bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 transition-colors whitespace-nowrap"
            >
              <span>{isHe ? 'נוער' : 'Youth'}</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          )}

          {scope !== 'male' && (
            <button
              type="button"
              onClick={() => setIsPickerOpen(true)}
              title={isHe ? 'בחירת שחקניות נשים מאתרי ספורט' : "Select Women's players (Sofascore & sports sites)"}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-md bg-gold-600 hover:bg-gold-500 text-white transition-colors whitespace-nowrap"
            >
              <Users className="w-3 h-3" />
              <span>{isHe ? 'נשים' : 'Women'}</span>
              {femaleSelectedCount > 0 && (
                <span className="px-1 rounded bg-black/25 text-[10px] font-mono tabular-nums">
                  {femaleSelectedCount}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {fetchError && (
        <div className="px-3 py-1 bg-amber-950/60 border-b border-amber-500/30 text-[11px] text-amber-200 flex items-center justify-between gap-2">
          <span className="truncate">{fetchError}</span>
          <button
            type="button"
            onClick={() => setFetchError(null)}
            className="text-amber-300 hover:underline font-semibold shrink-0"
          >
            {isHe ? 'סגור' : 'Dismiss'}
          </button>
        </div>
      )}

      {/* Collapsible Idle Female Players Drawer (Only when clicked) */}
      {showIdleList && femaleIdleItems.length > 0 && scope !== 'male' && (
        <div className="px-3 py-2 bg-slate-900/95 border-b border-white/10 flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1 rtl:mr-0 rtl:ml-1">
            {isHe ? 'נשים ללא משחק ב-7 ימים:' : 'Women no match in 7d:'}
          </span>
          {femaleIdleItems.map(option => {
            const lastName = getPlayerLastName(option.player.name);
            const cached = matchMap[option.key];
            const fallbackUrl =
              cached?.sourceUrl ||
              cached?.lookupLinks?.[0]?.url ||
              `https://www.fotmob.com/search?q=${encodeURIComponent(option.player.clubName)}`;

            return (
              <span
                key={option.key}
                className="inline-flex items-center gap-1 pl-1.5 pr-1 py-0.5 rounded bg-white/5 border border-white/10 text-[11px] text-slate-200"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                <button
                  type="button"
                  onClick={() => onSelectPlayer(option.player, 'female')}
                  title={`${option.player.name} · ${option.player.clubName}`}
                  className="font-semibold hover:text-gold-300"
                >
                  {lastName}
                </button>
                <a
                  href={fallbackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={option.player.clubName}
                  className="text-slate-400 hover:text-emerald-400"
                >
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
                <button
                  type="button"
                  onClick={() => handleToggleFemalePlayer(option.key)}
                  title={isHe ? 'הסר' : 'Remove'}
                  className="text-slate-500 hover:text-rose-400"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      {/* Compact Bento Dock Body */}
      <div className="px-3.5 py-3 flex-1 flex flex-col justify-center">
        {timelineNodes.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
            {visibleCarouselNodes.map(node => {
              const {
                kind,
                player,
                playerName,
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
              const lastName = getPlayerLastName(playerName);

              const cardTone = countdown.isLive
                ? 'border-rose-500/70 bg-gradient-to-br from-rose-950/60 via-slate-900 to-slate-900 shadow-[0_0_14px_-4px_rgba(244,63,94,0.6)]'
                : countdown.isSoon
                ? isFemale
                  ? 'border-gold-500/45 bg-gradient-to-br from-rose-950/25 via-slate-900 to-slate-900 hover:border-gold-400/75'
                  : 'border-emerald-500/45 bg-gradient-to-br from-emerald-950/35 via-slate-900 to-slate-900 hover:border-emerald-400/75'
                : 'border-white/10 bg-slate-900/90 hover:border-white/25';

              return (
                <div
                  key={node.nodeId}
                  className={`relative group/node rounded-lg border p-2 transition-all flex flex-col justify-between gap-1.5 min-w-0 ${cardTone}`}
                >
                  {/* Top Row: Overlapping Avatar + Crest Lockup & Tier / Countdown */}
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center min-w-0">
                      <button
                        type="button"
                        onClick={() => player && onSelectPlayer(player, rosterType)}
                        title={`${playerName} · ${playerClubName}`}
                        className="relative z-10 shrink-0 focus:outline-hidden"
                      >
                        {playerPhotoUrl ? (
                          <img
                            src={playerPhotoUrl}
                            alt={playerName}
                            className={`w-7 h-7 rounded-full object-cover ring-2 transition-transform group-hover/node:scale-105 ${
                              isFemale ? 'ring-rose-500' : 'ring-sky-500'
                            }`}
                          />
                        ) : (
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-extrabold text-white ring-2 ${
                              isFemale ? 'bg-rose-600 ring-rose-400' : 'bg-sky-600 ring-sky-400'
                            }`}
                          >
                            {lastName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                      </button>

                      <div className="-ml-2 rtl:ml-0 rtl:-mr-2 relative z-0 shrink-0">
                        <OpponentCrest
                          logoUrl={fixture.opponentLogoUrl}
                          opponentName={fixture.opponent}
                          sizeClass="w-7 h-7"
                        />
                      </div>

                      {fixture.isHome !== undefined && (
                        <span
                          title={fixture.isHome ? (isHe ? 'בית' : 'Home') : isHe ? 'חוץ' : 'Away'}
                          className={`ml-1 rtl:ml-0 rtl:mr-1 w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                            fixture.isHome
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
                          }`}
                        >
                          {fixture.isHome ? <Home className="w-2.5 h-2.5" /> : <Plane className="w-2.5 h-2.5" />}
                        </span>
                      )}

                      {youthTier && (
                        <span
                          className={`ml-1 rtl:ml-0 rtl:mr-1 px-1 py-0.5 rounded border text-[9px] font-extrabold font-mono leading-none shrink-0 ${getTierBadgeClasses(
                            youthTier
                          )}`}
                        >
                          {youthTier}
                        </span>
                      )}

                      {isCup && (
                        <Trophy
                          aria-label={isHe ? 'גביע' : 'Cup'}
                          className="ml-1 rtl:ml-0 rtl:mr-1 w-3 h-3 text-amber-400 shrink-0"
                        />
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold font-mono tabular-nums shrink-0 ${
                        countdown.isLive
                          ? 'bg-rose-600 text-white'
                          : countdown.isSoon
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-white/10 text-slate-200 border border-white/10'
                      }`}
                    >
                      {countdown.isLive && (
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                      )}
                      {countdown.label}
                    </span>
                  </div>

                  {/* Bottom Row: Last Name (+extra teammates) + Opponent + Kickoff */}
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => player && onSelectPlayer(player, rosterType)}
                        title={`${playerName} (${playerClubName})`}
                        className="text-left rtl:text-right text-xs font-extrabold text-white hover:text-gold-300 truncate transition-colors"
                      >
                        {lastName}
                        {extraPlayersCount > 0 && (
                          <span className="ml-1 rtl:ml-0 rtl:mr-1 text-[10px] font-bold text-emerald-300">
                            +{extraPlayersCount}
                          </span>
                        )}
                      </button>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {fixture.sourceUrl && (
                          <a
                            href={fixture.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={fixture.competition || fixture.sourceName || 'View match'}
                            className="p-0.5 rounded text-slate-400 hover:text-emerald-400 transition-colors"
                          >
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                        {isFemale && watchKey && (
                          <button
                            type="button"
                            title={isHe ? 'הסר שחקנית' : `Remove ${playerName}`}
                            onClick={() => handleToggleFemalePlayer(watchKey)}
                            className="opacity-0 group-hover/node:opacity-100 p-0.5 rounded text-slate-500 hover:text-rose-400 transition-opacity"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1 text-[10px] text-slate-400 min-w-0 mt-0.5">
                      <span title={fixture.opponent} className="truncate font-medium">
                        {fixture.isHome === false ? '@ ' : 'vs '}
                        {fixture.opponent}
                      </span>
                      <span className="font-mono tabular-nums text-[9.5px] text-slate-500 shrink-0">
                        {formatCompactDayTime(fixture.kickoffIso, language)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : scope === 'female' && femaleSelectedCount === 0 ? (
          <div className="flex items-center justify-between gap-2.5 rounded-lg border border-dashed border-white/15 bg-white/5 px-3 py-2">
            <span className="text-[11px] text-slate-300">
              {isHe
                ? 'בחרו שחקניות נשים לסנכרון משחקים מ-Sofascore ואתרי הספורט.'
                : "Select Women's players to sync live fixtures from Sofascore & sports sites."}
            </span>
            <button
              type="button"
              onClick={() => setIsPickerOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-md bg-gold-600 hover:bg-gold-500 text-white transition-colors shrink-0"
            >
              <Plus className="w-3 h-3" />
              <span>{isHe ? 'בחר שחקניות' : 'Select'}</span>
            </button>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-white/15 bg-white/5 px-3 py-2 text-xs text-slate-300 flex items-center justify-between gap-2">
            <span>
              {isLoading
                ? isHe
                  ? 'טוען משחקי נשים ונוער ב-7 הימים הקרובים...'
                  : 'Syncing Women & Youth fixtures for the next 7 days...'
                : isHe
                ? 'אין משחקים מתוזמנים ב-7 הימים הקרובים.'
                : 'No Women or Youth fixtures scheduled within the next 7 days.'}
            </span>
            {scope !== 'male' && femaleSelectedCount === 0 && (
              <button
                type="button"
                onClick={() => setIsPickerOpen(true)}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-md bg-gold-600 hover:bg-gold-500 text-white transition-colors shrink-0"
              >
                <Plus className="w-3 h-3" />
                <span>{isHe ? 'בחר נשים' : 'Women'}</span>
              </button>
            )}
          </div>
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
                  {isHe ? "בחירת שחקניות נשים למרכז המשחקים" : "Choose Women's Players for Match Center"}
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
                            className="w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 bg-rose-600">
                            {item.player.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {item.player.name}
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
                            <span className="truncate">{item.player.clubName}</span>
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
