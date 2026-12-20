import React, { useMemo, useState } from 'react';
import {
  Search,
  Globe,
  ExternalLink,
  Plus,
  Check,
  Loader2,
  AlertCircle,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import {
  BenchmarkPositionKey,
  FemaleScoutTarget,
  IsraeliPositionBenchmark,
  Language,
} from '../types/player';
import {
  createDefaultAttributes,
  getBenchmarkPositionKey,
  getRatingTier,
  normalizePlayerPosition,
  SCOUT_REGIONS,
  ScoutRegionKey,
} from '../utils/fmInsideScouting';
import { ClubCrestBadge } from './ClubNameWatermark';

interface DiscoveredPlayer {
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
  relevancyScore: number;
  matchReasons: string[];
  keyAttributes?: Record<string, number>;
}

interface SearchSource {
  title: string;
  url: string;
}

interface FMInsideSearchPanelProps {
  benchmarks: Record<BenchmarkPositionKey, IsraeliPositionBenchmark>;
  existingTargets: FemaleScoutTarget[];
  onSaveTarget: (target: FemaleScoutTarget) => void;
  onOpenPasteModal: () => void;
  language: Language;
}

const POSITION_BUTTONS = ['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'];

export const FMInsideSearchPanel: React.FC<FMInsideSearchPanelProps> = ({
  benchmarks,
  existingTargets,
  onSaveTarget,
  onOpenPasteModal,
  language,
}) => {
  const isHe = language === 'he';

  const [position, setPosition] = useState<string>('ST');
  const [minOvr, setMinOvr] = useState<number>(58);
  const [maxOvr, setMaxOvr] = useState<number>(74);
  const [minPot, setMinPot] = useState<number>(70);
  const [minAge, setMinAge] = useState<number>(18);
  const [maxAge, setMaxAge] = useState<number>(26);
  const [euOnly, setEuOnly] = useState<boolean>(false);
  const [region, setRegion] = useState<ScoutRegionKey>('ALL');
  const [nationality, setNationality] = useState<string>('');
  const [leagueKeyword, setLeagueKeyword] = useState<string>('');

  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [results, setResults] = useState<DiscoveredPlayer[]>([]);
  const [sources, setSources] = useState<SearchSource[]>([]);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [loadMoreMsg, setLoadMoreMsg] = useState<string>('');
  const [wasCached, setWasCached] = useState(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [justSavedNames, setJustSavedNames] = useState<Set<string>>(new Set());

  const SEARCH_BATCH_SIZE = 20;

  const currentIlBenchmark = useMemo(() => {
    const key = getBenchmarkPositionKey(position);
    return benchmarks[key];
  }, [position, benchmarks]);

  const selectedRegionOption = useMemo(
    () => SCOUT_REGIONS.find(r => r.key === region) || SCOUT_REGIONS[0],
    [region]
  );

  const googleSiteSearchUrl = useMemo(() => {
    const regionCountries =
      region !== 'ALL' && selectedRegionOption.countries.length > 0
        ? selectedRegionOption.countries.slice(0, 4).map(c => `"${c}"`).join(' OR ')
        : '';
    const parts = [
      'site:fminside.net/players',
      'women OR female',
      position,
      `rating ${Math.min(minOvr, maxOvr)}..${Math.max(minOvr, maxOvr)}`,
      regionCountries,
      nationality.trim(),
      leagueKeyword.trim(),
    ].filter(Boolean);
    return `https://www.google.com/search?q=${encodeURIComponent(parts.join(' '))}`;
  }, [position, minOvr, maxOvr, region, selectedRegionOption, nationality, leagueKeyword]);

  const existingNamesSet = useMemo(() => {
    const s = new Set<string>();
    for (const t of existingTargets) {
      s.add(t.name.trim().toLowerCase());
    }
    return s;
  }, [existingTargets]);

  const applyIlPreset = (preset: 'starter' | 'top3' | 'u21') => {
    const b = currentIlBenchmark;
    if (preset === 'starter') {
      setMinOvr(Math.max(45, b.avgOvr - 2));
      setMaxOvr(Math.min(90, b.avgOvr + 6));
      setMinPot(b.avgOvr + 4);
      setMinAge(18);
      setMaxAge(27);
    } else if (preset === 'top3') {
      setMinOvr(b.top3Ovr);
      setMaxOvr(Math.min(95, b.top3Ovr + 12));
      setMinPot(b.top3Ovr + 6);
      setMinAge(19);
      setMaxAge(28);
    } else {
      setMinOvr(Math.max(45, b.avgOvr - 4));
      setMaxOvr(Math.min(85, b.top3Ovr + 8));
      setMinPot(74);
      setMinAge(17);
      setMaxAge(21);
    }
  };

  const runSearch = async (forceRefresh = false) => {
    setIsLoading(true);
    setErrorMsg('');
    setLoadMoreMsg('');
    setHasSearched(true);
    setCurrentPage(1);
    setHasMore(false);
    try {
      const resp = await fetch('/api/fminside-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          position,
          minOvr: Math.min(minOvr, maxOvr),
          maxOvr: Math.max(minOvr, maxOvr),
          minPot,
          minAge: Math.min(minAge, maxAge),
          maxAge: Math.max(minAge, maxAge),
          euOnly,
          region,
          nationality: nationality.trim() || undefined,
          leagueKeyword: leagueKeyword.trim() || undefined,
          limit: SEARCH_BATCH_SIZE,
          page: 1,
          excludeNames: [],
          forceRefresh,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Search failed');
      }
      const nextPlayers: DiscoveredPlayer[] = Array.isArray(data?.players) ? data.players : [];
      setResults(nextPlayers);
      setSources(Array.isArray(data?.sources) ? data.sources : []);
      setWasCached(Boolean(data?.cached));
      setCurrentPage(1);
      setHasMore(Boolean(data?.hasMore));
      if (data?.errorMessage) {
        setErrorMsg(data.errorMessage);
      }
    } catch (err: any) {
      setResults([]);
      setHasMore(false);
      setErrorMsg(
        err?.message ||
          (isHe
            ? 'לא ניתן היה לבצע חיפוש ב-FMInside כרגע. ניתן לפתוח את האתר ולהדביק נתונים.'
            : 'Could not reach live FMInside search right now. Try opening fminside.net directly.')
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadMore = async () => {
    if (isLoading || isLoadingMore) return;
    setIsLoadingMore(true);
    setLoadMoreMsg('');
    const nextPage = currentPage + 1;
    const excludeNames = results.map(p => p.name);
    try {
      const resp = await fetch('/api/fminside-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          position,
          minOvr: Math.min(minOvr, maxOvr),
          maxOvr: Math.max(minOvr, maxOvr),
          minPot,
          minAge: Math.min(minAge, maxAge),
          maxAge: Math.max(minAge, maxAge),
          euOnly,
          region,
          nationality: nationality.trim() || undefined,
          leagueKeyword: leagueKeyword.trim() || undefined,
          limit: SEARCH_BATCH_SIZE,
          page: nextPage,
          excludeNames,
          forceRefresh: false,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Could not load more players');
      }
      if (data?.errorMessage) {
        setLoadMoreMsg(data.errorMessage);
        setHasMore(false);
        return;
      }

      const incoming: DiscoveredPlayer[] = Array.isArray(data?.players) ? data.players : [];
      const existingLower = new Set(results.map(p => p.name.trim().toLowerCase()));
      const uniqueIncoming = incoming.filter(p => !existingLower.has(p.name.trim().toLowerCase()));

      if (uniqueIncoming.length === 0) {
        setHasMore(false);
        setLoadMoreMsg(
          isHe
            ? 'לא נמצאו שחקניות נוספות שטרם הוצגו עבור פילטרים אלו.'
            : 'No additional unique players were found for these filters.'
        );
        return;
      }

      setResults(prev => [...prev, ...uniqueIncoming]);
      setSources(prev => {
        const seen = new Set(prev.map(s => s.url));
        const merged = [...prev];
        for (const s of Array.isArray(data?.sources) ? data.sources : []) {
          if (s?.url && !seen.has(s.url)) {
            seen.add(s.url);
            merged.push(s);
          }
        }
        return merged;
      });
      setCurrentPage(nextPage);
      setHasMore(Boolean(data?.hasMore));
    } catch (err: any) {
      setLoadMoreMsg(
        err?.message ||
          (isHe
            ? 'לא ניתן היה לטעון שחקניות נוספות כרגע.'
            : 'Could not load more players right now. Try again shortly.')
      );
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleAddToShortlist = (player: DiscoveredPlayer) => {
    const normalizedPos = normalizePlayerPosition(player.position || position);
    const defaultAttrs = createDefaultAttributes(player.ovr, normalizedPos);
    const mergedAttrs = {
      ...defaultAttrs,
      ...(player.keyAttributes || {}),
    };
    const now = new Date().toISOString();
    const record: FemaleScoutTarget = {
      id: `scout_fm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: player.name,
      age: player.age,
      nationality: player.nationality,
      euPassport: player.euPassport,
      currentClub: player.currentClub,
      league: player.league,
      position: normalizedPos,
      secondaryPosition: player.secondaryPosition,
      dominantFoot: player.dominantFoot || 'Right',
      contractExpiryDate: player.contractExpiryDate,
      estimatedMarketValue: player.estimatedMarketValue,
      ovr: player.ovr,
      pot: Math.max(player.ovr, player.pot),
      scaleSource: '1-100',
      fminsideUrl: player.fminsideUrl,
      attributes: mergedAttrs,
      decisionTag: player.ovr >= currentIlBenchmark.top3Ovr ? 'Top Priority' : 'Shortlisted',
      scoutNotes: [
        player.summary || '',
        player.ratingVerified
          ? 'Ratings pulled from live FMInside web search.'
          : 'Estimated FMInside 1–100 ratings from web search — confirm exact numbers on profile link.',
      ]
        .filter(Boolean)
        .join(' '),
      createdAt: now,
      updatedAt: now,
    };

    onSaveTarget(record);
    setJustSavedNames(prev => {
      const next = new Set(prev);
      next.add(player.name.trim().toLowerCase());
      return next;
    });
  };

  return (
    <div className="space-y-5">
      {/* Live Web Filter Console */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-500" />
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">
                {isHe ? 'חיפוש חי באתר FMInside (כדורגל נשים)' : 'Live FMInside Web Discovery (Women’s DB)'}
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isHe
                ? 'בחרי עמדה וטווח דירוג כדי לאתר שחקניות רלוונטיות מ-fminside.net ולהשוות אוטומטית לליגת העל.'
                : 'Filter by position and FMInside 1–100 rating to search fminside.net for relevant female targets and score IL league fit.'}
            </p>
          </div>
          <a
            href="https://fminside.net/players"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline shrink-0"
          >
            fminside.net/players <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        {/* Position Selector */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isHe ? 'עמדה' : 'Position'}
            </span>
            <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400 font-semibold">
              {isHe
                ? `ליגת העל (${currentIlBenchmark.key}): ממוצע ${currentIlBenchmark.avgOvr} · טופ-3 ${currentIlBenchmark.top3Ovr}`
                : `IL Benchmark (${currentIlBenchmark.key}): Avg ${currentIlBenchmark.avgOvr} · Top-3 ${currentIlBenchmark.top3Ovr}`}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {POSITION_BUTTONS.map(pos => (
              <button
                key={pos}
                type="button"
                onClick={() => setPosition(pos)}
                className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold border transition-colors ${
                  position === pos
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-emerald-600 dark:border-emerald-500'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {pos}
              </button>
            ))}
          </div>
        </div>

        {/* League Continent / Region Selector */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isHe ? 'יבשת / אזור ליגה' : 'League Continent / Region'}
            </span>
            {region !== 'ALL' && selectedRegionOption.leaguesHint && (
              <span className="text-[10px] text-slate-400 truncate max-w-md">
                {selectedRegionOption.leaguesHint}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SCOUT_REGIONS.map(opt => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setRegion(opt.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  region === opt.key
                    ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-500 dark:text-slate-950 dark:border-sky-500 font-bold'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {isHe ? opt.labelHe : opt.labelEn}
              </button>
            ))}
          </div>
        </div>

        {/* Quick IL Presets */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="text-[11px] font-semibold text-slate-400">
            {isHe ? 'פריסטים מהירים:' : 'IL Presets:'}
          </span>
          <button
            type="button"
            onClick={() => applyIlPreset('starter')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-300/60 dark:border-sky-700/60 bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[11px] font-semibold hover:bg-sky-500/20"
          >
            <Sparkles className="w-3 h-3" />
            {isHe ? 'הרכב ליגת העל' : 'IL Starter'}
          </button>
          <button
            type="button"
            onClick={() => applyIlPreset('top3')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-300/60 dark:border-emerald-700/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold hover:bg-emerald-500/20"
          >
            <Sparkles className="w-3 h-3" />
            {isHe ? 'שדרוג טופ-3' : 'IL Top-3 Upgrade'}
          </button>
          <button
            type="button"
            onClick={() => applyIlPreset('u21')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-300/60 dark:border-amber-700/60 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[11px] font-semibold hover:bg-amber-500/20"
          >
            <Sparkles className="w-3 h-3" />
            {isHe ? 'צעירה עד 21 (פוט׳ 74+)' : 'U21 Wonderkid (POT 74+)'}
          </button>
        </div>

        {/* Filter Inputs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {isHe ? 'OVR מינימום' : 'Min OVR'}
            </label>
            <input
              type="number"
              min={35}
              max={95}
              value={minOvr}
              onChange={e => setMinOvr(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {isHe ? 'OVR מקסימום' : 'Max OVR'}
            </label>
            <input
              type="number"
              min={40}
              max={100}
              value={maxOvr}
              onChange={e => setMaxOvr(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {isHe ? 'POT מינימום' : 'Min POT'}
            </label>
            <input
              type="number"
              min={40}
              max={100}
              value={minPot}
              onChange={e => setMinPot(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono font-bold text-amber-600 dark:text-amber-400"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {isHe ? 'גיל מינימום' : 'Min Age'}
            </label>
            <input
              type="number"
              min={15}
              max={40}
              value={minAge}
              onChange={e => setMinAge(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {isHe ? 'גיל מקסימום' : 'Max Age'}
            </label>
            <input
              type="number"
              min={15}
              max={45}
              value={maxAge}
              onChange={e => setMaxAge(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex items-end">
            <label className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={euOnly}
                onChange={e => setEuOnly(e.target.checked)}
                className="rounded accent-emerald-600"
              />
              {isHe ? 'דרכון EU' : 'EU Passport'}
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-4">
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {isHe ? 'אזור / אזרחות (אופציונלי)' : 'Nationality / Region (optional)'}
            </label>
            <input
              type="text"
              value={nationality}
              onChange={e => setNationality(e.target.value)}
              placeholder={isHe ? 'לדוגמה: Sweden, Poland, Brazil' : 'e.g. Sweden, Poland, Brazil'}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div className="sm:col-span-5">
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {isHe ? 'ליגה / מועדון (אופציונלי)' : 'League / Club Focus (optional)'}
            </label>
            <input
              type="text"
              value={leagueKeyword}
              onChange={e => setLeagueKeyword(e.target.value)}
              placeholder={isHe ? 'לדוגמה: Damallsvenskan, Liga BPI, WSL' : 'e.g. Damallsvenskan, Liga BPI, Ekstraliga'}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div className="sm:col-span-3 flex gap-2">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => runSearch(false)}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:opacity-90 disabled:opacity-60 text-white text-xs font-bold transition-opacity"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              {isLoading
                ? isHe
                  ? 'מחפש...'
                  : 'Searching...'
                : isHe
                ? 'חפש ב-FMInside'
                : 'Search FMInside'}
            </button>
            {hasSearched && !isLoading && (
              <button
                type="button"
                onClick={() => runSearch(true)}
                title={isHe ? 'רענן חיפוש' : 'Refresh search'}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Error / Quota Cooldown Banner with Direct Filtered FMInside Link */}
      {errorMsg && (
        <div className="rounded-xl border border-amber-300/70 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3.5 space-y-2.5 text-xs text-amber-900 dark:text-amber-100">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span>{errorMsg}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={googleSiteSearchUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-bold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {isHe ? 'פתח חיפוש FMInside מסונן' : 'Open Filtered FMInside Search'}
            </a>
            <a
              href="https://fminside.net/players"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-400/60 dark:border-amber-700 font-semibold hover:bg-amber-100/60 dark:hover:bg-amber-900/40"
            >
              fminside.net/players <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={onOpenPasteModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold underline"
            >
              {isHe ? 'הדביקי פרופיל שהעתקת' : 'Paste Copied Profile'}
            </button>
          </div>
        </div>
      )}

      {/* Results Area */}
      {isLoading ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2.5">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-500 mx-auto" />
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            {isHe ? 'סורק את fminside.net לשחקניות מתאימות...' : 'Searching fminside.net for matching female targets...'}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            {position} · OVR {minOvr}–{maxOvr} · POT {minPot}+ · Age {minAge}–{maxAge}
          </div>
        </div>
      ) : hasSearched && results.length === 0 && !errorMsg ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            {isHe ? 'לא נמצאו שחקניות מאומתות לפילטרים אלו' : 'No verified FMInside results matched these filters'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isHe
              ? 'נסי להרחיב את טווח ה-OVR או הגיל, או להסיר את סינון הליגה/מדינה.'
              : 'Try widening the OVR or age band, or clearing the league/nationality filter.'}
          </p>
        </div>
      ) : !hasSearched ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center space-y-2">
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            {isHe
              ? 'בחרי עמדה, טווח דירוג או פריסט ליגת העל ולחצי על "חפש ב-FMInside"'
              : 'Pick a position, rating band, or IL preset and click Search FMInside'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isHe
              ? 'התוצאות יחזרו מדורגות לפי רלוונטיות (%), פער מול ממוצע ליגת העל, עם קישור ישיר לפרופיל ושמירה בקליק לרשימה.'
              : 'Results are ranked by relevancy %, compared directly against Israeli Women’s Premier League ratings, and saved to your shortlist in one click.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              <strong className="text-slate-900 dark:text-white font-mono">{results.length}</strong>{' '}
              {isHe ? 'שחקניות הוצגו · מדורגות לפי רלוונטיות' : 'players shown · ranked by relevancy'}
              <span className="ms-2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                {isHe ? `עמוד ${currentPage}` : `Page ${currentPage}`} · 20/batch
              </span>
              {wasCached && (
                <span className="ms-1.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                  {isHe ? 'מהמטמון' : 'cached'}
                </span>
              )}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {results.map(player => {
              const ovrTier = getRatingTier(player.ovr);
              const potTier = getRatingTier(player.pot);
              const key = player.name.trim().toLowerCase();
              const isSaved = existingNamesSet.has(key) || justSavedNames.has(key);
              const ilDeltaAvg = player.ovr - currentIlBenchmark.avgOvr;
              const ilDeltaTop3 = player.ovr - currentIlBenchmark.top3Ovr;

              return (
                <div
                  key={`${player.name}-${player.currentClub}`}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    {/* Top Row: Ratings + Identity + Relevancy */}
                    <div className="flex items-start gap-3">
                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className={`w-11 h-11 rounded-lg border flex flex-col items-center justify-center font-mono ${ovrTier.boxClass}`}>
                          <span className="text-sm font-extrabold leading-none">{player.ovr}</span>
                          <span className="text-[8px] font-bold opacity-75">
                            {player.ratingVerified ? 'OVR' : 'EST'}
                          </span>
                        </div>
                        <div className={`w-11 h-11 rounded-lg border flex flex-col items-center justify-center font-mono ${potTier.boxClass}`}>
                          <span className="text-sm font-extrabold leading-none">{player.pot}</span>
                          <span className="text-[8px] font-bold opacity-75">POT</span>
                        </div>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {player.name}
                          </h4>
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {player.position}
                          </span>
                          {player.euPassport && (
                            <span className="font-mono text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                              EU
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
                          <ClubCrestBadge clubName={player.currentClub} sizeClass="w-3.5 h-3.5" />
                          <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                            {player.currentClub}
                          </span>
                          {player.league && (
                            <>
                              <span>·</span>
                              <span className="truncate">{player.league}</span>
                            </>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-slate-400 mt-0.5">
                          <span>{player.age} {isHe ? 'שנ׳' : 'y/o'}</span>
                          <span>·</span>
                          <span className="font-sans">{player.nationality}</span>
                          {player.dominantFoot && (
                            <>
                              <span>·</span>
                              <span>{player.dominantFoot}</span>
                            </>
                          )}
                          {player.estimatedMarketValue && (
                            <>
                              <span>·</span>
                              <span>{player.estimatedMarketValue}</span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Relevancy Score */}
                      <div className="text-end shrink-0">
                        <div className="font-mono text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                          {player.relevancyScore}%
                        </div>
                        <div className="text-[9px] font-bold uppercase text-slate-400">
                          {isHe ? 'רלוונטיות' : 'Match'}
                        </div>
                      </div>
                    </div>

                    {/* Summary */}
                    {player.summary && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {player.summary}
                      </p>
                    )}

                    {/* Match Reasons + IL Delta */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono">
                      <span
                        className={`font-bold ${
                          ilDeltaAvg >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {ilDeltaAvg >= 0 ? `+${ilDeltaAvg}` : ilDeltaAvg} vs IL Avg
                      </span>
                      <span className="text-slate-400">·</span>
                      <span
                        className={`font-semibold ${
                          ilDeltaTop3 >= 0
                            ? 'text-sky-600 dark:text-sky-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {ilDeltaTop3 >= 0 ? `+${ilDeltaTop3}` : ilDeltaTop3} vs Top-3
                      </span>
                      {player.matchReasons.slice(0, 2).map(reason => (
                        <React.Fragment key={reason}>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="font-sans text-slate-500 dark:text-slate-400">{reason}</span>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                    {player.fminsideUrl ? (
                      <a
                        href={player.fminsideUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                      >
                        {isHe ? 'פרופיל FMInside' : 'FMInside Profile'}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <a
                        href={`https://fminside.net/players`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      >
                        {isHe ? 'פתח FMInside' : 'Browse FMInside'}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}

                    <button
                      type="button"
                      disabled={isSaved}
                      onClick={() => handleAddToShortlist(player)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                        isSaved
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 cursor-default'
                          : 'bg-slate-900 dark:bg-emerald-600 hover:opacity-90 text-white'
                      }`}
                    >
                      {isSaved ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          {isHe ? 'ברשימה' : 'Shortlisted'}
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          {isHe ? 'הוסף לרשימה' : 'Add to Shortlist'}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Load More Batch Pagination */}
          {results.length > 0 && (
            <div className="flex flex-col items-center gap-2 pt-2">
              {loadMoreMsg && (
                <div className="w-full rounded-xl border border-amber-300/60 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-200 text-center">
                  {loadMoreMsg}
                </div>
              )}

              {hasMore && (
                <button
                  type="button"
                  disabled={isLoadingMore}
                  onClick={handleLoadMore}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 text-xs font-bold text-slate-800 dark:text-slate-100 transition-colors"
                >
                  {isLoadingMore ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                      {isHe ? 'טוען עוד 20 שחקניות...' : 'Loading 20 more players...'}
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4 text-emerald-500" />
                      {isHe ? 'טען עוד 20 תוצאות' : 'Load 20 More Results'}
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {/* Grounded Web Sources */}
          {sources.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-4 py-3 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {isHe ? 'מקורות אינטרנט מאומתים' : 'Verified Web Sources'}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                {sources.map(src => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 hover:underline max-w-[260px] truncate"
                  >
                    <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">{src.title}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
