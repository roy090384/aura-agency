import React, { useState, useMemo, useEffect } from 'react';
import { Player, TrackedPlayer, TrackerCategory, PlayerGender, Language } from '../types/player';
import { TRANSLATIONS, getTrackerCategoryBadgeColor } from '../translations/translations';
import {
  getGameDurationMinutes,
  calculatePlayTimePercentage,
  getTotalPossibleMinutes,
  calculateGoalInvolvements,
  calculateTargetProgress,
  getTargetProgressColor,
  getPercentageColor
} from '../utils/trackerCalculations';
import {
  resolveTrackedPlayerMinutesClause,
  evaluateMinutesClauseStatus
} from '../utils/trainingAgreementSync';
import { ClubCrestBadge } from './ClubNameWatermark';
import {
  TrackerPerformanceDrawer,
  ResolvedClauseInfo
} from './TrackerPerformanceDrawer';
import {
  Activity,
  Plus,
  Search,
  Clock,
  Edit,
  Trash2,
  LayoutGrid,
  BarChart3,
  Columns2,
  AlertTriangle,
  ChevronDown,
  Target,
  Check,
  X,
  Scale,
  RefreshCw,
  Link2
} from 'lucide-react';

interface PlayerTrackerViewProps {
  players: TrackedPlayer[];
  femalePlayers?: Player[];
  malePlayers?: Player[];
  onOpenRosterPlayer?: (player: Player, rosterType: 'female' | 'male') => void;
  onSyncWithRosters?: () => void;
  onOpenAddPlayer: (defaultCategory?: TrackerCategory) => void;
  onEditPlayer: (player: TrackedPlayer) => void;
  onOpenManualMinutes: (player: TrackedPlayer) => void;
  onUpdateTarget?: (playerId: string, target: number) => void;
  onRequestDeletePlayer: (player: TrackedPlayer) => void;
  onRequestDeleteMultiple: (playerIds: string[]) => void;
  onQuickAddGoal: (playerId: string) => void;
  onQuickAddAssist: (playerId: string) => void;
  onQuickAddMinutes: (playerId: string, minutes: number) => void;
  onQuickAddMatch: (playerId: string) => void;
  language: Language;
  canEditTracker?: boolean;
  canDeletePlayers?: boolean;
}

type TrackerViewMode = 'split' | 'analytics' | 'grid';

/**
 * Compact SVG circular Play Time % gauge with optional Training Agreement Clause tick mark
 */
const MiniRadialPlayGauge: React.FC<{
  percentage: number;
  clausePct?: number | null;
  strokeColor: string;
  size?: number;
}> = ({ percentage, clausePct, strokeColor, size = 44 }) => {
  const cx = 22;
  const cy = 22;
  const r = 17;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(percentage, 100) / 100) * c;

  const angleRad =
    clausePct !== null && clausePct !== undefined
      ? ((Math.min(clausePct, 100) / 100) * 360 - 90) * (Math.PI / 180)
      : null;

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      title={
        clausePct !== null && clausePct !== undefined
          ? `${percentage}% Play Time (Clause: ${clausePct}%)`
          : `${percentage}% Play Time`
      }
    >
      <svg viewBox="0 0 44 44" className="w-full h-full">
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="4.5"
          className="text-slate-200 dark:text-slate-700"
        />
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${cx} ${cy})`}
          className="transition-all duration-300"
        />
        {angleRad !== null && (
          <line
            x1={cx + (r - 3.5) * Math.cos(angleRad)}
            y1={cy + (r - 3.5) * Math.sin(angleRad)}
            x2={cx + (r + 3.5) * Math.cos(angleRad)}
            y2={cy + (r + 3.5) * Math.sin(angleRad)}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="text-slate-900 dark:text-white"
          />
        )}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <span className="text-[10px] font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
          {percentage}%
        </span>
      </div>
    </div>
  );
};

export const PlayerTrackerView: React.FC<PlayerTrackerViewProps> = ({
  players,
  femalePlayers = [],
  malePlayers = [],
  onOpenRosterPlayer,
  onSyncWithRosters,
  onOpenAddPlayer,
  onEditPlayer,
  onOpenManualMinutes,
  onUpdateTarget,
  onRequestDeletePlayer,
  onRequestDeleteMultiple,
  onQuickAddGoal,
  onQuickAddAssist,
  onQuickAddMinutes,
  onQuickAddMatch,
  language,
  canEditTracker = true,
  canDeletePlayers = true
}) => {
  const t = TRANSLATIONS[language];
  const isHe = language === 'he';

  // Filters state
  const [selectedCategory, setSelectedCategory] = useState<TrackerCategory | 'ALL'>('ALL');
  const [selectedGender, setSelectedGender] = useState<PlayerGender | 'ALL'>('ALL');
  const [belowClauseOnly, setBelowClauseOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<TrackerViewMode>('split');
  const [sortBy, setSortBy] = useState<'playTimePct' | 'minutes' | 'involvements' | 'targetPct' | 'name'>('playTimePct');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Split Console active selection + mobile drawer
  const [activePlayerId, setActivePlayerId] = useState<string | null>(null);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  // Quick target adjustment modal
  const [editingTargetPlayer, setEditingTargetPlayer] = useState<TrackedPlayer | null>(null);
  const [newTargetValue, setNewTargetValue] = useState<number>(10);

  // Multi-select for deletion
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Minutes dropdown open state for a player
  const [openMinutesMenuId, setOpenMinutesMenuId] = useState<string | null>(null);

  // Live resolution of Training Agreement minimum minutes clauses against female & male rosters
  const clauseMap = useMemo(() => {
    const map = new Map<string, ResolvedClauseInfo>();
    players.forEach(tp => {
      const resolved = resolveTrackedPlayerMinutesClause(tp, femalePlayers, malePlayers);
      const evalResult =
        resolved.minPct !== null ? evaluateMinutesClauseStatus(tp, resolved.minPct) : null;
      map.set(tp.id, { ...resolved, evalResult });
    });
    return map;
  }, [players, femalePlayers, malePlayers]);

  const belowClauseCount = useMemo(() => {
    let count = 0;
    clauseMap.forEach(entry => {
      if (entry.evalResult && !entry.evalResult.isMet) {
        count++;
      }
    });
    return count;
  }, [clauseMap]);

  // Filtered and sorted players
  const filteredPlayers = useMemo(() => {
    return players
      .filter(p => {
        if (selectedCategory !== 'ALL' && p.category !== selectedCategory) return false;
        if (selectedGender !== 'ALL' && p.gender !== selectedGender) return false;
        if (belowClauseOnly) {
          const clause = clauseMap.get(p.id);
          if (!clause?.evalResult || clause.evalResult.isMet) return false;
        }
        const q = searchQuery.toLowerCase().trim();
        if (q) {
          const matches =
            p.name.toLowerCase().includes(q) ||
            p.clubName.toLowerCase().includes(q) ||
            p.position.toLowerCase().includes(q) ||
            (p.league && p.league.toLowerCase().includes(q));
          if (!matches) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'playTimePct') {
          const pctA = calculatePlayTimePercentage(a.minutesPlayed, a.matchesEligible, a.category);
          const pctB = calculatePlayTimePercentage(b.minutesPlayed, b.matchesEligible, b.category);
          return sortOrder === 'desc' ? pctB - pctA : pctA - pctB;
        }
        if (sortBy === 'minutes') {
          return sortOrder === 'desc' ? b.minutesPlayed - a.minutesPlayed : a.minutesPlayed - b.minutesPlayed;
        }
        if (sortBy === 'involvements') {
          const invA = calculateGoalInvolvements(a.goals, a.assists);
          const invB = calculateGoalInvolvements(b.goals, b.assists);
          return sortOrder === 'desc' ? invB - invA : invA - invB;
        }
        if (sortBy === 'targetPct') {
          const tA = calculateTargetProgress(a.goals, a.assists, a.goalInvolvementTarget).percentage;
          const tB = calculateTargetProgress(b.goals, b.assists, b.goalInvolvementTarget).percentage;
          return sortOrder === 'desc' ? tB - tA : tA - tB;
        }
        if (sortBy === 'name') {
          return sortOrder === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
        }
        return 0;
      });
  }, [players, selectedCategory, selectedGender, belowClauseOnly, clauseMap, searchQuery, sortBy, sortOrder]);

  // Keep active selection synchronized with filtered list
  useEffect(() => {
    if (filteredPlayers.length === 0) {
      setActivePlayerId(null);
      setIsMobileDrawerOpen(false);
      return;
    }
    if (!activePlayerId || !filteredPlayers.some(p => p.id === activePlayerId)) {
      setActivePlayerId(filteredPlayers[0].id);
    }
  }, [filteredPlayers, activePlayerId]);

  const activeIndex = useMemo(() => {
    if (!activePlayerId) return 0;
    const idx = filteredPlayers.findIndex(p => p.id === activePlayerId);
    return idx >= 0 ? idx : 0;
  }, [filteredPlayers, activePlayerId]);

  const activePlayer = filteredPlayers[activeIndex] ?? null;
  const activeClauseInfo = activePlayer ? clauseMap.get(activePlayer.id) : undefined;

  const handleSelectPlayer = (player: TrackedPlayer) => {
    setActivePlayerId(player.id);
    setOpenMinutesMenuId(null);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setIsMobileDrawerOpen(true);
    }
  };

  const handlePrevious = () => {
    if (filteredPlayers.length <= 1) return;
    const prevIdx = (activeIndex - 1 + filteredPlayers.length) % filteredPlayers.length;
    setActivePlayerId(filteredPlayers[prevIdx].id);
  };

  const handleNext = () => {
    if (filteredPlayers.length <= 1) return;
    const nextIdx = (activeIndex + 1) % filteredPlayers.length;
    setActivePlayerId(filteredPlayers[nextIdx].id);
  };

  // Overall metric totals across filtered view
  const metrics = useMemo(() => {
    const totalPlayers = filteredPlayers.length;
    const totalMinutes = filteredPlayers.reduce((sum, p) => sum + p.minutesPlayed, 0);
    const totalGoals = filteredPlayers.reduce((sum, p) => sum + p.goals, 0);
    const totalAssists = filteredPlayers.reduce((sum, p) => sum + p.assists, 0);
    const totalInvolvements = totalGoals + totalAssists;

    const playersWithTargetCount = filteredPlayers.filter(p => (p.goalInvolvementTarget ?? 0) > 0).length;
    const targetsMetCount = filteredPlayers.filter(p => {
      const prog = calculateTargetProgress(p.goals, p.assists, p.goalInvolvementTarget);
      return prog.hasTarget && prog.isReached;
    }).length;

    const avgPct =
      totalPlayers > 0
        ? Math.round(
            filteredPlayers.reduce(
              (sum, p) => sum + calculatePlayTimePercentage(p.minutesPlayed, p.matchesEligible, p.category),
              0
            ) / totalPlayers
          )
        : 0;

    let filteredBelowClause = 0;
    filteredPlayers.forEach(p => {
      const c = clauseMap.get(p.id);
      if (c?.evalResult && !c.evalResult.isMet) filteredBelowClause++;
    });

    return {
      totalPlayers,
      totalMinutes,
      totalGoals,
      totalAssists,
      totalInvolvements,
      avgPct,
      playersWithTargetCount,
      targetsMetCount,
      filteredBelowClause
    };
  }, [filteredPlayers, clauseMap]);

  // Analytics view derived chart data
  const categoryBreakdown = useMemo(() => {
    const cats: TrackerCategory[] = ['U15', 'U16', 'U17', 'U19', 'Womans'];
    const maxCatMins = Math.max(
      ...cats.map(cat =>
        filteredPlayers.filter(p => p.category === cat).reduce((s, p) => s + p.minutesPlayed, 0)
      ),
      1
    );
    return cats.map(cat => {
      const list = filteredPlayers.filter(p => p.category === cat);
      const mins = list.reduce((s, p) => s + p.minutesPlayed, 0);
      const avg =
        list.length > 0
          ? Math.round(
              list.reduce(
                (s, p) => s + calculatePlayTimePercentage(p.minutesPlayed, p.matchesEligible, p.category),
                0
              ) / list.length
            )
          : 0;
      return {
        category: cat,
        label: cat === 'Womans' ? "Woman's" : cat,
        count: list.length,
        minutes: mins,
        avgPct: avg,
        sharePct: Math.round((mins / maxCatMins) * 100)
      };
    });
  }, [filteredPlayers]);

  // Bulk selection toggles
  const handleToggleSelectAll = () => {
    if (selectedIds.length === filteredPlayers.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredPlayers.map(p => p.id));
    }
  };

  const handleToggleSelectOne = (id: string) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]));
  };

  const getStrokeHex = (player: TrackedPlayer, evalRes: ResolvedClauseInfo['evalResult'], playPct: number) => {
    if (evalRes && !evalRes.isMet) {
      return evalRes.isClose ? '#f59e0b' : '#f43f5e';
    }
    if (playPct >= 80) return '#10b981';
    if (playPct >= 50) return '#0ea5e9';
    if (playPct >= 25) return '#f59e0b';
    return '#f43f5e';
  };

  return (
    <div className="space-y-5">
      {/* Compact Command Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t.playerTracker}
            </h1>
            <span className="text-xs font-mono tabular-nums font-semibold text-slate-500 dark:text-slate-400">
              {players.length} {t.playersLabel}
            </span>
            <span className="hidden md:inline text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
              · U15/U16: 80m · U17/U19/Woman&apos;s: 90m
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t.trackerSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEditTracker && canDeletePlayers && selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => onRequestDeleteMultiple(selectedIds)}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-700 text-white transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {t.deleteSelected} ({selectedIds.length})
              </span>
            </button>
          )}

          {canEditTracker && onSyncWithRosters && (
            <button
              type="button"
              onClick={onSyncWithRosters}
              className="flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
              title={
                isHe
                  ? 'סנכרן את השחקנים הקיימים בלבד עם סגל הבנים והבנות'
                  : 'Sync existing tracked players with Female & Male Rosters'
              }
            >
              <RefreshCw className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{isHe ? 'סנכרן מסגלים' : 'Sync Rosters'}</span>
            </button>
          )}

          {canEditTracker && (
            <button
              type="button"
              onClick={() => onOpenAddPlayer(selectedCategory !== 'ALL' ? selectedCategory : undefined)}
              className="flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{t.trackPlayerBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Unified Hairline Telemetry Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x rtl:lg:divide-x-reverse divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
            {t.trackerSummaryTotalPlayers}
          </span>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white font-mono tabular-nums">
              {metrics.totalPlayers}
            </span>
            {metrics.filteredBelowClause > 0 && (
              <button
                type="button"
                onClick={() => setBelowClauseOnly(prev => !prev)}
                className="text-[11px] font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1"
              >
                <AlertTriangle className="w-3 h-3" />
                <span>
                  {metrics.filteredBelowClause} {isHe ? 'מתחת לסעיף' : 'below clause'}
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="p-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
            {t.trackerSummaryTotalMinutes}
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
              {metrics.totalMinutes.toLocaleString()}
            </span>
            <span className="text-xs text-slate-400">{isHe ? 'דק׳' : 'mins'}</span>
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
              {t.trackerSummaryTotalInvolvements}
            </span>
            {metrics.targetsMetCount > 0 && (
              <span className="text-[10px] font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {metrics.targetsMetCount} {isHe ? 'יעדים' : 'Targets Met'}
              </span>
            )}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white font-mono tabular-nums">
              {metrics.totalInvolvements}
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{metrics.totalGoals}G</span>
              {' · '}
              <span className="text-sky-600 dark:text-sky-400 font-semibold">{metrics.totalAssists}A</span>
            </span>
          </div>
        </div>

        <div className="p-4 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
              {t.trackerSummaryAvgPlayPct}
            </span>
            <span className="mt-1 text-2xl font-extrabold text-sky-600 dark:text-sky-400 font-mono tabular-nums block">
              {metrics.avgPct}%
            </span>
          </div>
          <MiniRadialPlayGauge
            percentage={metrics.avgPct}
            strokeColor={metrics.avgPct >= 75 ? '#10b981' : metrics.avgPct >= 50 ? '#0ea5e9' : '#f59e0b'}
            size={46}
          />
        </div>
      </div>

      {/* Category Switcher & Filter Bar */}
      <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none border-b border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap transition-colors ${
              selectedCategory === 'ALL'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {t.allCategories} ({players.length})
          </button>

          {(['U15', 'U16', 'U17', 'U19', 'Womans'] as TrackerCategory[]).map(cat => {
            const count = players.filter(p => p.category === cat).length;
            const duration = getGameDurationMinutes(cat);
            const isSelected = selectedCategory === cat;
            return (
              <button
                type="button"
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <span>{cat === 'Womans' ? "Woman's" : cat}</span>
                <span
                  className={`text-[10px] font-mono tabular-nums ${
                    isSelected ? 'text-emerald-100' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {count} · {duration}m
                </span>
              </button>
            );
          })}
        </div>

        {/* Search, Gender, Alert, Sort & View Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
            <div className="relative flex-1 min-w-[190px] max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 rtl:left-auto rtl:right-3" />
              <input
                type="text"
                placeholder={t.searchPlaceholder}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 rtl:pl-3 rtl:pr-9 py-1.5 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs font-semibold">
              <button
                type="button"
                onClick={() => setSelectedGender('ALL')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  selectedGender === 'ALL'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isHe ? 'כולם' : 'All'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedGender('Female')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  selectedGender === 'Female'
                    ? 'bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t.femaleLabel}
              </button>
              <button
                type="button"
                onClick={() => setSelectedGender('Male')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  selectedGender === 'Male'
                    ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t.maleLabel}
              </button>
            </div>

            {(belowClauseCount > 0 || belowClauseOnly) && (
              <button
                type="button"
                onClick={() => setBelowClauseOnly(prev => !prev)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors flex items-center gap-1.5 ${
                  belowClauseOnly
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 hover:bg-rose-100'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isHe ? `מתחת לסעיף (${belowClauseCount})` : `Below Clause (${belowClauseCount})`}
                </span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-400 hidden sm:inline">{t.sortBy}</span>
            <button
              type="button"
              onClick={() => {
                if (sortBy === 'playTimePct') setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
                else {
                  setSortBy('playTimePct');
                  setSortOrder('desc');
                }
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                sortBy === 'playTimePct'
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              Play % {sortBy === 'playTimePct' && (sortOrder === 'desc' ? '↓' : '↑')}
            </button>
            <button
              type="button"
              onClick={() => {
                if (sortBy === 'involvements') setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
                else {
                  setSortBy('involvements');
                  setSortOrder('desc');
                }
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                sortBy === 'involvements'
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              G+A {sortBy === 'involvements' && (sortOrder === 'desc' ? '↓' : '↑')}
            </button>
            <button
              type="button"
              onClick={() => {
                if (sortBy === 'targetPct') setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
                else {
                  setSortBy('targetPct');
                  setSortOrder('desc');
                }
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1 ${
                sortBy === 'targetPct'
                  ? 'bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              <Target className="w-3 h-3 text-amber-600 dark:text-amber-400" />
              <span>Target {sortBy === 'targetPct' && (sortOrder === 'desc' ? '↓' : '↑')}</span>
            </button>

            <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />

            {/* 3-Way View Switcher: Split Console (Default) | Analytics & Table | Cards */}
            <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition-colors ${
                  viewMode === 'split'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
                title={isHe ? 'קונסולה מפוצלת' : 'Split Console'}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{isHe ? 'קונסולה' : 'Console'}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('analytics')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition-colors ${
                  viewMode === 'analytics'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
                title={isHe ? 'גרפים וטבלת דירוג' : 'Analytics & Table'}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{isHe ? 'אנליטיקס' : 'Charts'}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
                title={t.gridView}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{isHe ? 'כרטיסים' : 'Cards'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {filteredPlayers.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
          <Activity className="w-10 h-10 text-slate-400 mx-auto mb-3 opacity-60" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">
            {isHe ? 'לא נמצאו שחקנים בקטגוריה זו' : 'No players found in this view'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-4">
            {isHe
              ? 'נסו לשנות את סינון הקטגוריה או המגדר, או הוסיפו שחקן/ית למעקב.'
              : 'Adjust your category, gender, or clause filters, or add a player to track.'}
          </p>
          {canEditTracker && (
            <button
              type="button"
              onClick={() => onOpenAddPlayer(selectedCategory !== 'ALL' ? selectedCategory : undefined)}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {t.trackPlayerBtn}
            </button>
          )}
        </div>
      ) : viewMode === 'split' ? (
        /* ================= OPTION 1: SPLIT TELEMETRY DECK + DOCKED PERFORMANCE CONSOLE ================= */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Telemetry Feed */}
          <div className="lg:col-span-7 space-y-2.5">
            {canEditTracker && canDeletePlayers && (
              <div className="flex items-center justify-between px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 text-xs">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedIds.length > 0 && selectedIds.length === filteredPlayers.length}
                    onChange={handleToggleSelectAll}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <span>
                    {isHe ? 'בחר הכל למחיקה מרוכזת' : 'Select all'} ({filteredPlayers.length})
                  </span>
                </label>

                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                  {isHe ? 'לחצו על שחקן לפתיחה בקונסולה' : 'Click any row to inspect'}
                </span>
              </div>
            )}

            {filteredPlayers.map(player => {
              const duration = getGameDurationMinutes(player.category);
              const totalPossible = getTotalPossibleMinutes(
                player.matchesEligible,
                player.category,
                player.minutesPlayed
              );
              const playPct = calculatePlayTimePercentage(
                player.minutesPlayed,
                player.matchesEligible,
                player.category
              );
              const clause = clauseMap.get(player.id);
              const evalRes = clause?.evalResult ?? null;
              const strokeHex = getStrokeHex(player, evalRes, playPct);

              const goalInvolvements = calculateGoalInvolvements(player.goals, player.assists);
              const targetProgress = calculateTargetProgress(
                player.goals,
                player.assists,
                player.goalInvolvementTarget
              );
              const scaleMax = Math.max(
                targetProgress.hasTarget ? targetProgress.target : 0,
                goalInvolvements,
                1
              );
              const goalsW = Math.min((player.goals / scaleMax) * 100, 100);
              const assistsW = Math.min((player.assists / scaleMax) * 100, 100 - goalsW);

              const isActive = activePlayer?.id === player.id;
              const isChecked = selectedIds.includes(player.id);
              const isMenuOpen = openMinutesMenuId === player.id;
              const initials = player.name
                .split(' ')
                .map(s => s[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();

              return (
                <div
                  key={player.id}
                  onClick={() => handleSelectPlayer(player)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectPlayer(player);
                    }
                  }}
                  className={`rounded-xl border bg-white dark:bg-slate-900 p-3.5 transition-all cursor-pointer ${
                    isActive
                      ? 'border-slate-900 dark:border-emerald-500 ring-1 ring-slate-900/10 dark:ring-emerald-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    {/* Left Identity Cluster */}
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {canEditTracker && canDeletePlayers && (
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleSelectOne(player.id)}
                          onClick={e => e.stopPropagation()}
                          aria-label={`Select ${player.name}`}
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                        />
                      )}

                      {player.photoUrl ? (
                        <img
                          src={player.photoUrl}
                          alt={player.name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center justify-center shrink-0">
                          {initials}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                            {player.name}
                          </span>
                          {player.jerseyNumber && (
                            <span className="text-[11px] font-mono tabular-nums text-slate-400">
                              #{player.jerseyNumber}
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${getTrackerCategoryBadgeColor(
                              player.category
                            )}`}
                          >
                            {player.category === 'Womans' ? "Woman's" : player.category}
                          </span>
                          {clause?.linkedPlayer && clause.linkedRosterType && onOpenRosterPlayer && (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                onOpenRosterPlayer(clause.linkedPlayer!, clause.linkedRosterType!);
                              }}
                              className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                              title={isHe ? 'פתח תיק שחקן בסגל' : 'Open linked Roster Dossier'}
                            >
                              <Link2 className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          <ClubCrestBadge clubName={player.clubName} sizeClass="w-3.5 h-3.5" />
                          <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                            {player.clubName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{player.position}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{player.age}y</span>
                        </div>
                      </div>
                    </div>

                    {/* Graphic Telemetry Center: Radial Ring + Dual Bars */}
                    <div className="flex items-center gap-3.5 shrink-0">
                      <MiniRadialPlayGauge
                        percentage={playPct}
                        clausePct={clause?.minPct}
                        strokeColor={strokeHex}
                      />

                      <div className="w-36 sm:w-40 space-y-1.5">
                        {/* Minutes & Clause micro-bar */}
                        <div>
                          <div className="flex items-center justify-between text-[10px] font-mono tabular-nums mb-0.5">
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {player.minutesPlayed}/{totalPossible}m
                            </span>
                            {evalRes && clause?.minPct ? (
                              <span
                                className={`font-bold ${
                                  evalRes.isMet
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : evalRes.isClose
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {evalRes.isMet ? `✓${evalRes.minPct}%` : `<${evalRes.minPct}%`}
                              </span>
                            ) : (
                              <span className="text-slate-400">
                                {player.matchesPlayed}/{player.matchesEligible} apps
                              </span>
                            )}
                          </div>
                          <div className="relative w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-visible">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${Math.min(playPct, 100)}%`,
                                backgroundColor: strokeHex
                              }}
                            />
                            {clause?.minPct !== null && clause?.minPct !== undefined && (
                              <div
                                className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-slate-900 dark:bg-white"
                                style={{ left: `${Math.min(clause.minPct, 100)}%` }}
                              />
                            )}
                          </div>
                        </div>

                        {/* Stacked Goals + Assists micro-bar */}
                        <div>
                          <div className="flex items-center justify-between text-[10px] font-mono tabular-nums mb-0.5">
                            <span className="text-slate-600 dark:text-slate-300">
                              <strong className="text-emerald-600 dark:text-emerald-400">
                                {player.goals}G
                              </strong>
                              {' + '}
                              <strong className="text-sky-600 dark:text-sky-400">
                                {player.assists}A
                              </strong>
                            </span>
                            <span className="text-slate-400">
                              {targetProgress.hasTarget
                                ? `${goalInvolvements}/${targetProgress.target}`
                                : `${goalInvolvements} G+A`}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                            {goalsW > 0 && (
                              <div className="h-full bg-emerald-500" style={{ width: `${goalsW}%` }} />
                            )}
                            {assistsW > 0 && (
                              <div className="h-full bg-sky-500" style={{ width: `${assistsW}%` }} />
                            )}
                          </div>
                        </div>
                      </div>

                      {/* 1-Click Quick Stat Actions */}
                      {canEditTracker && (
                        <div
                          className="flex items-center gap-1 shrink-0"
                          onClick={e => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => onQuickAddGoal(player.id)}
                            className="px-2 py-1 text-[11px] font-bold rounded-md bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 transition-colors"
                            title={t.addGoalBtn}
                          >
                            +1G
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickAddAssist(player.id)}
                            className="px-2 py-1 text-[11px] font-bold rounded-md bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/60 dark:hover:bg-sky-900 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 transition-colors"
                            title={t.addAssistBtn}
                          >
                            +1A
                          </button>

                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => setOpenMinutesMenuId(isMenuOpen ? null : player.id)}
                              className="px-2 py-1 text-[11px] font-semibold rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-0.5 transition-colors"
                              title={t.addMinutesBtn}
                            >
                              <span>+m</span>
                              <ChevronDown className="w-3 h-3" />
                            </button>

                            {isMenuOpen && (
                              <div className="absolute right-0 rtl:right-auto rtl:left-0 z-30 mt-1 w-44 rounded-xl bg-white dark:bg-slate-800 shadow-xl border border-slate-200 dark:border-slate-700 p-1.5 text-xs space-y-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onQuickAddMinutes(player.id, duration);
                                    setOpenMinutesMenuId(null);
                                  }}
                                  className="w-full px-2.5 py-1.5 text-xs rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold flex items-center justify-between"
                                >
                                  <span>{isHe ? 'משחק מלא' : 'Full Game'}</span>
                                  <span className="font-mono tabular-nums text-emerald-600 font-bold">
                                    +{duration}m
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onQuickAddMinutes(player.id, 45);
                                    setOpenMinutesMenuId(null);
                                  }}
                                  className="w-full px-2.5 py-1.5 text-xs rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 flex items-center justify-between"
                                >
                                  <span>{isHe ? 'מחצית' : 'Half Match'}</span>
                                  <span className="font-mono tabular-nums text-sky-600 font-bold">
                                    +45m
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onQuickAddMinutes(player.id, 20);
                                    setOpenMinutesMenuId(null);
                                  }}
                                  className="w-full px-2.5 py-1.5 text-xs rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 flex items-center justify-between"
                                >
                                  <span>{isHe ? 'חילוף' : 'Sub Appearance'}</span>
                                  <span className="font-mono tabular-nums text-slate-500 font-bold">
                                    +20m
                                  </span>
                                </button>
                                <div className="border-t border-slate-100 dark:border-slate-700 my-1" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    onOpenManualMinutes(player);
                                    setOpenMinutesMenuId(null);
                                  }}
                                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900 text-emerald-800 dark:text-emerald-300 font-bold flex items-center justify-between"
                                >
                                  <span>{isHe ? 'הזנה ידנית...' : 'Enter Manually...'}</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Docked Console (Desktop Sticky) */}
          <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-20">
            <TrackerPerformanceDrawer
              player={activePlayer}
              clauseInfo={activeClauseInfo}
              currentIndex={activeIndex}
              totalCount={filteredPlayers.length}
              onPrevious={handlePrevious}
              onNext={handleNext}
              onOpenRosterPlayer={onOpenRosterPlayer}
              onEditPlayer={onEditPlayer}
              onOpenManualMinutes={onOpenManualMinutes}
              onOpenEditTarget={p => {
                setEditingTargetPlayer(p);
                setNewTargetValue(p.goalInvolvementTarget ?? 10);
              }}
              onRequestDeletePlayer={onRequestDeletePlayer}
              onQuickAddGoal={onQuickAddGoal}
              onQuickAddAssist={onQuickAddAssist}
              onQuickAddMinutes={onQuickAddMinutes}
              onQuickAddMatch={onQuickAddMatch}
              language={language}
              canEditTracker={canEditTracker}
              canDeletePlayers={canDeletePlayers}
            />
          </div>

          {/* Mobile / Tablet Slide-Over Performance Console */}
          {isMobileDrawerOpen && activePlayer && (
            <div className="fixed inset-0 z-50 lg:hidden flex justify-end bg-slate-950/60 backdrop-blur-xs">
              <div className="w-full max-w-md h-full overflow-y-auto bg-white dark:bg-slate-900 p-3">
                <TrackerPerformanceDrawer
                  player={activePlayer}
                  clauseInfo={activeClauseInfo}
                  currentIndex={activeIndex}
                  totalCount={filteredPlayers.length}
                  onPrevious={handlePrevious}
                  onNext={handleNext}
                  onCloseMobileDrawer={() => setIsMobileDrawerOpen(false)}
                  onOpenRosterPlayer={onOpenRosterPlayer}
                  onEditPlayer={onEditPlayer}
                  onOpenManualMinutes={onOpenManualMinutes}
                  onOpenEditTarget={p => {
                    setEditingTargetPlayer(p);
                    setNewTargetValue(p.goalInvolvementTarget ?? 10);
                  }}
                  onRequestDeletePlayer={onRequestDeletePlayer}
                  onQuickAddGoal={onQuickAddGoal}
                  onQuickAddAssist={onQuickAddAssist}
                  onQuickAddMinutes={onQuickAddMinutes}
                  onQuickAddMatch={onQuickAddMatch}
                  language={language}
                  canEditTracker={canEditTracker}
                  canDeletePlayers={canDeletePlayers}
                />
              </div>
            </div>
          )}
        </div>
      ) : viewMode === 'analytics' ? (
        /* ================= OPTION 3: ANALYTICS STUDIO + GRAPHIC LEADERBOARD TABLE ================= */
        <div className="space-y-5">
          {/* 3-Panel Graphic SVG Analytics Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Panel 1: Play Time % vs Clause Bar Chart */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    {isHe ? 'אחוז דקות מול סעיף חוזה' : 'Play Time % vs Clause'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {isHe ? 'השוואה בין המובילים ברשימה' : 'Top tracked players in active filter'}
                  </p>
                </div>
                <span className="text-[10px] font-mono tabular-nums text-slate-400">0–100%</span>
              </div>

              <div className="space-y-2">
                {filteredPlayers.slice(0, 6).map(player => {
                  const playPct = calculatePlayTimePercentage(
                    player.minutesPlayed,
                    player.matchesEligible,
                    player.category
                  );
                  const clause = clauseMap.get(player.id);
                  const strokeHex = getStrokeHex(player, clause?.evalResult ?? null, playPct);

                  return (
                    <div key={player.id} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-700 dark:text-slate-200 truncate max-w-[160px]">
                          {player.name}
                        </span>
                        <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                          {playPct}%
                          {clause?.minPct ? (
                            <span className="text-slate-400 font-normal"> / {clause.minPct}%</span>
                          ) : null}
                        </span>
                      </div>
                      <div className="relative w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-visible">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${Math.min(playPct, 100)}%`, backgroundColor: strokeHex }}
                        />
                        {clause?.minPct !== null && clause?.minPct !== undefined && (
                          <div
                            className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-slate-900 dark:bg-white"
                            style={{ left: `${Math.min(clause.minPct, 100)}%` }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Panel 2: Stacked Goals + Assists Funnel */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    {isHe ? 'תפוקת שערים ובישולים (G+A)' : 'Goal Involvement Funnel'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {isHe ? 'שערים (ירוק) + בישולים (כחול) מול יעד' : 'Goals (emerald) + Assists (sky) vs target'}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-[10px] font-semibold">
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                    <span className="w-2 h-2 rounded-xs bg-emerald-500" />G
                  </span>
                  <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400">
                    <span className="w-2 h-2 rounded-xs bg-sky-500" />A
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {[...filteredPlayers]
                  .sort(
                    (a, b) =>
                      calculateGoalInvolvements(b.goals, b.assists) -
                      calculateGoalInvolvements(a.goals, a.assists)
                  )
                  .slice(0, 6)
                  .map(player => {
                    const ga = calculateGoalInvolvements(player.goals, player.assists);
                    const tgt = player.goalInvolvementTarget ?? 0;
                    const maxScale = Math.max(ga, tgt, 1);
                    const gW = (player.goals / maxScale) * 100;
                    const aW = (player.assists / maxScale) * 100;

                    return (
                      <div key={player.id} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-slate-700 dark:text-slate-200 truncate max-w-[160px]">
                            {player.name}
                          </span>
                          <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                            {ga}
                            {tgt > 0 ? <span className="text-slate-400 font-normal"> / {tgt}</span> : ' G+A'}
                          </span>
                        </div>
                        <div className="relative w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-visible flex">
                          {gW > 0 && (
                            <div
                              className="h-full bg-emerald-500 first:rounded-l-full"
                              style={{ width: `${gW}%` }}
                            />
                          )}
                          {aW > 0 && (
                            <div
                              className={`h-full bg-sky-500 ${
                                gW === 0 ? 'rounded-l-full' : ''
                              } rounded-r-full`}
                              style={{ width: `${aW}%` }}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* Panel 3: Category Minutes Distribution */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    {isHe ? 'חלוקת דקות לפי קטגוריה' : 'Minutes by Category'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {isHe ? 'כמות שחקנים וממוצע שיתוף בכל שכבה' : 'Players, total minutes & avg play %'}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {categoryBreakdown.map(row => (
                  <div key={row.category} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {row.label}{' '}
                        <span className="font-mono tabular-nums font-normal text-slate-400">
                          ({row.count})
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        <strong>{row.minutes.toLocaleString()}m</strong> · {row.avgPct}% avg
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-slate-800 dark:bg-emerald-500 transition-all"
                        style={{ width: `${row.count > 0 ? Math.max(row.sharePct, 6) : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Graphic Leaderboard Table */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left rtl:text-right border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400 font-semibold text-[11px] uppercase tracking-wider">
                    {canEditTracker && canDeletePlayers && (
                      <th className="py-3 px-3 w-8">
                        <input
                          type="checkbox"
                          checked={selectedIds.length > 0 && selectedIds.length === filteredPlayers.length}
                          onChange={handleToggleSelectAll}
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                      </th>
                    )}
                    <th className="py-3 px-4">{t.thPlayer}</th>
                    <th className="py-3 px-3">{t.thCategory}</th>
                    <th className="py-3 px-4">{t.thClub}</th>
                    <th className="py-3 px-4 text-center">{t.appearances}</th>
                    <th className="py-3 px-4 text-center">{t.minutesPlayed}</th>
                    <th className="py-3 px-4 text-center min-w-[160px]">{t.playTimePercentage}</th>
                    <th className="py-3 px-4 text-center min-w-[150px]">G + A &amp; {t.gaTarget}</th>
                    {canEditTracker && (
                      <>
                        <th className="py-3 px-4 text-center min-w-[180px]">{t.quickStatsAction}</th>
                        <th className="py-3 px-3 text-center">{t.thActions}</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredPlayers.map(player => {
                    const duration = getGameDurationMinutes(player.category);
                    const totalPossible = getTotalPossibleMinutes(
                      player.matchesEligible,
                      player.category,
                      player.minutesPlayed
                    );
                    const playPct = calculatePlayTimePercentage(
                      player.minutesPlayed,
                      player.matchesEligible,
                      player.category
                    );
                    const pctStyle = getPercentageColor(playPct);
                    const goalInvolvements = calculateGoalInvolvements(player.goals, player.assists);
                    const targetProgress = calculateTargetProgress(
                      player.goals,
                      player.assists,
                      player.goalInvolvementTarget
                    );
                    const isSelected = selectedIds.includes(player.id);
                    const isMenuOpen = openMinutesMenuId === player.id;
                    const clause = clauseMap.get(player.id);
                    const evalRes = clause?.evalResult;

                    const scaleMax = Math.max(
                      targetProgress.hasTarget ? targetProgress.target : 0,
                      goalInvolvements,
                      1
                    );
                    const gW = (player.goals / scaleMax) * 100;
                    const aW = (player.assists / scaleMax) * 100;

                    return (
                      <tr
                        key={player.id}
                        className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors ${
                          isSelected ? 'bg-emerald-50/40 dark:bg-emerald-950/20' : ''
                        }`}
                      >
                        {canEditTracker && canDeletePlayers && (
                          <td className="py-3 px-3">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelectOne(player.id)}
                              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                            />
                          </td>
                        )}

                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            {player.photoUrl ? (
                              <img
                                src={player.photoUrl}
                                alt={player.name}
                                referrerPolicy="no-referrer"
                                className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold flex items-center justify-center text-xs shrink-0">
                                {player.name
                                  .split(' ')
                                  .map(s => s[0])
                                  .join('')
                                  .slice(0, 2)
                                  .toUpperCase()}
                              </div>
                            )}

                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {player.name}
                                </span>
                                {player.jerseyNumber && (
                                  <span className="text-slate-400 text-xs font-mono tabular-nums">
                                    #{player.jerseyNumber}
                                  </span>
                                )}
                                {clause?.linkedPlayer && clause.linkedRosterType && onOpenRosterPlayer && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenRosterPlayer(clause.linkedPlayer!, clause.linkedRosterType!)
                                    }
                                    className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                                    title={isHe ? 'פתח תיק שחקן בסגל' : 'Open linked Roster Dossier'}
                                  >
                                    <Link2 className="w-2.5 h-2.5" />
                                  </button>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {player.position} · {player.age} yrs
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`text-xs font-bold px-2 py-0.5 rounded-md border ${getTrackerCategoryBadgeColor(
                              player.category
                            )}`}
                          >
                            {player.category === 'Womans' ? "Woman's" : player.category}
                          </span>
                          <div className="text-[10px] text-slate-400 font-mono tabular-nums mt-0.5">
                            {duration}m / game
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <ClubCrestBadge clubName={player.clubName} sizeClass="w-5 h-5" />
                            <div>
                              <div className="font-semibold text-slate-800 dark:text-slate-200">
                                {player.clubName}
                              </div>
                              {player.league && (
                                <div className="text-[11px] text-slate-400 truncate max-w-[140px]">
                                  {player.league}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4 text-center whitespace-nowrap font-mono tabular-nums">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {player.matchesPlayed}
                          </span>
                          <span className="text-slate-400 text-xs"> / {player.matchesEligible}</span>
                        </td>

                        <td className="py-3 px-4 text-center whitespace-nowrap font-mono tabular-nums">
                          <button
                            type="button"
                            disabled={!canEditTracker}
                            onClick={() => canEditTracker && onOpenManualMinutes(player)}
                            className={`group/min inline-flex flex-col items-center p-1 rounded-lg transition-colors ${
                              canEditTracker
                                ? 'hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 cursor-pointer'
                                : 'cursor-default'
                            }`}
                          >
                            <div className="font-bold text-slate-900 dark:text-white group-hover/min:text-emerald-600 flex items-center gap-1">
                              <span>{player.minutesPlayed}m</span>
                              {canEditTracker && (
                                <Clock className="w-3 h-3 opacity-0 group-hover/min:opacity-100 text-emerald-600" />
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400">of {totalPossible}m</div>
                          </button>
                        </td>

                        <td className="py-3 px-4 text-center whitespace-nowrap min-w-[165px]">
                          <div className="flex items-center justify-between text-xs font-bold mb-1">
                            <span className={`font-mono tabular-nums ${pctStyle.text}`}>{playPct}%</span>
                            {evalRes && clause?.minPct ? (
                              <span
                                className={`text-[10px] font-mono tabular-nums ${
                                  evalRes.isMet
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : evalRes.isClose
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                <Scale className="w-2.5 h-2.5 inline mr-0.5" />
                                {evalRes.isMet ? `✓${evalRes.minPct}%` : `<${evalRes.minPct}%`}
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-mono tabular-nums font-normal">
                                {player.minutesPlayed}/{totalPossible}
                              </span>
                            )}
                          </div>
                          <div className="relative w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-visible">
                            <div
                              className={`h-full rounded-full ${pctStyle.barColor} transition-all duration-300`}
                              style={{ width: `${Math.min(playPct, 100)}%` }}
                            />
                            {clause?.minPct !== null && clause?.minPct !== undefined && (
                              <div
                                className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-slate-900 dark:bg-white"
                                style={{ left: `${Math.min(clause.minPct, 100)}%` }}
                              />
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap min-w-[150px]">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTargetPlayer(player);
                              setNewTargetValue(player.goalInvolvementTarget ?? 10);
                            }}
                            className="w-full text-left rtl:text-right p-1 rounded-lg hover:bg-amber-50/70 dark:hover:bg-amber-950/30 transition-colors space-y-1"
                          >
                            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                              <span>
                                <strong className="text-emerald-600 dark:text-emerald-400">
                                  {player.goals}G
                                </strong>
                                {' + '}
                                <strong className="text-sky-600 dark:text-sky-400">
                                  {player.assists}A
                                </strong>
                              </span>
                              <span className="font-bold text-slate-700 dark:text-slate-200">
                                {targetProgress.hasTarget
                                  ? `${goalInvolvements}/${targetProgress.target}`
                                  : `+ ${t.setTarget}`}
                              </span>
                            </div>
                            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden flex">
                              {gW > 0 && <div className="h-full bg-emerald-500" style={{ width: `${gW}%` }} />}
                              {aW > 0 && <div className="h-full bg-sky-500" style={{ width: `${aW}%` }} />}
                            </div>
                          </button>
                        </td>

                        {canEditTracker && (
                          <>
                            <td className="py-3 px-4 text-center whitespace-nowrap">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onQuickAddGoal(player.id)}
                                  className="px-2 py-1 text-xs font-bold rounded bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                                >
                                  +1 G
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onQuickAddAssist(player.id)}
                                  className="px-2 py-1 text-xs font-bold rounded bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800"
                                >
                                  +1 A
                                </button>
                                <div className="relative inline-block text-left">
                                  <button
                                    type="button"
                                    onClick={() => setOpenMinutesMenuId(isMenuOpen ? null : player.id)}
                                    className="px-2 py-1 text-xs font-semibold rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-1"
                                  >
                                    <span>+Mins</span>
                                    <ChevronDown className="w-3 h-3" />
                                  </button>

                                  {isMenuOpen && (
                                    <div className="absolute right-0 rtl:right-auto rtl:left-0 z-30 mt-1 w-44 rounded-xl bg-white dark:bg-slate-800 shadow-xl border border-slate-200 dark:border-slate-700 p-1.5 text-xs space-y-1">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onQuickAddMinutes(player.id, duration);
                                          setOpenMinutesMenuId(null);
                                        }}
                                        className="w-full px-2.5 py-1.5 text-xs rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold flex items-center justify-between"
                                      >
                                        <span>Full Game</span>
                                        <span className="font-mono tabular-nums text-emerald-600 font-bold">
                                          +{duration}m
                                        </span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onQuickAddMinutes(player.id, 45);
                                          setOpenMinutesMenuId(null);
                                        }}
                                        className="w-full px-2.5 py-1.5 text-xs rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 flex items-center justify-between"
                                      >
                                        <span>Half Match</span>
                                        <span className="font-mono tabular-nums text-sky-600 font-bold">
                                          +45m
                                        </span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onOpenManualMinutes(player);
                                          setOpenMinutesMenuId(null);
                                        }}
                                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold flex items-center justify-between"
                                      >
                                        <span>{isHe ? 'הזן ידנית...' : 'Enter Manually...'}</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onEditPlayer(player)}
                                  className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md"
                                  title={t.editPlayer}
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                {canDeletePlayers && (
                                  <button
                                    type="button"
                                    onClick={() => onRequestDeletePlayer(player)}
                                    className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-md"
                                    title={t.deletePlayer}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* ================= OPTION 2: VISUAL SCOUTING CARDS GRID ================= */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPlayers.map(player => {
            const duration = getGameDurationMinutes(player.category);
            const totalPossible = getTotalPossibleMinutes(
              player.matchesEligible,
              player.category,
              player.minutesPlayed
            );
            const playPct = calculatePlayTimePercentage(
              player.minutesPlayed,
              player.matchesEligible,
              player.category
            );
            const goalInvolvements = calculateGoalInvolvements(player.goals, player.assists);
            const targetProgress = calculateTargetProgress(
              player.goals,
              player.assists,
              player.goalInvolvementTarget
            );
            const targetStyle = getTargetProgressColor(targetProgress);
            const clause = clauseMap.get(player.id);
            const evalRes = clause?.evalResult ?? null;
            const strokeHex = getStrokeHex(player, evalRes, playPct);

            const scaleMax = Math.max(
              targetProgress.hasTarget ? targetProgress.target : 0,
              goalInvolvements,
              1
            );
            const gW = (player.goals / scaleMax) * 100;
            const aW = (player.assists / scaleMax) * 100;

            return (
              <div
                key={player.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-4">
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {player.photoUrl ? (
                        <img
                          src={player.photoUrl}
                          alt={player.name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold flex items-center justify-center text-sm shrink-0">
                          {player.name
                            .split(' ')
                            .map(s => s[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                            {player.name}
                          </h3>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${getTrackerCategoryBadgeColor(
                              player.category
                            )}`}
                          >
                            {player.category === 'Womans' ? "Woman's" : player.category}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          <ClubCrestBadge clubName={player.clubName} sizeClass="w-3.5 h-3.5" />
                          <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                            {player.clubName}
                          </span>
                          <span>·</span>
                          <span>{player.position}</span>
                        </div>
                      </div>
                    </div>

                    <MiniRadialPlayGauge
                      percentage={playPct}
                      clausePct={clause?.minPct}
                      strokeColor={strokeHex}
                      size={48}
                    />
                  </div>

                  {/* Clause & Minutes Status */}
                  <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {player.minutesPlayed}m / {totalPossible}m
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {player.matchesPlayed}/{player.matchesEligible} apps · {duration}m
                      </span>
                    </div>

                    {evalRes && clause?.minPct && (
                      <div
                        className={`text-[11px] font-bold flex items-center justify-between ${
                          evalRes.isMet
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : evalRes.isClose
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        <span>
                          {evalRes.isMet
                            ? `✓ Clause ${evalRes.minPct}% Met`
                            : `⚠ Below ${evalRes.minPct}% (-${Math.abs(evalRes.deltaPct)}%)`}
                        </span>
                        {clause.checkpoint && <span className="font-normal">{clause.checkpoint}</span>}
                      </div>
                    )}
                  </div>

                  {/* Stacked G+A Target Block */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono tabular-nums">
                        <strong className="text-emerald-600 dark:text-emerald-400">
                          {player.goals}G
                        </strong>
                        {' + '}
                        <strong className="text-sky-600 dark:text-sky-400">
                          {player.assists}A
                        </strong>
                        <span className="text-slate-400 ml-1.5">({goalInvolvements} G+A)</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTargetPlayer(player);
                          setNewTargetValue(player.goalInvolvementTarget ?? 10);
                        }}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded border ${targetStyle.badgeBg} ${targetStyle.badgeText} ${targetStyle.badgeBorder}`}
                      >
                        {targetProgress.hasTarget
                          ? `${goalInvolvements}/${player.goalInvolvementTarget}`
                          : `+ ${t.setTarget}`}
                      </button>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                      {gW > 0 && <div className="h-full bg-emerald-500" style={{ width: `${gW}%` }} />}
                      {aW > 0 && <div className="h-full bg-sky-500" style={{ width: `${aW}%` }} />}
                    </div>
                  </div>
                </div>

                {canEditTracker && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onQuickAddGoal(player.id)}
                        className="px-2 py-1 text-xs font-bold rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                      >
                        +1G
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickAddAssist(player.id)}
                        className="px-2 py-1 text-xs font-bold rounded bg-sky-50 hover:bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300 border border-sky-200 dark:border-sky-800"
                      >
                        +1A
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickAddMinutes(player.id, duration)}
                        className="px-2 py-1 text-xs font-semibold rounded bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 font-mono tabular-nums"
                      >
                        +{duration}m
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenManualMinutes(player)}
                        className="p-1.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                        title={t.customMinutes}
                      >
                        <Clock className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditPlayer(player)}
                        className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        title={t.editPlayer}
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      {canDeletePlayers && (
                        <button
                          type="button"
                          onClick={() => onRequestDeletePlayer(player)}
                          className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-md"
                          title={t.deletePlayer}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Goal Involvement Target Modal */}
      {editingTargetPlayer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-amber-600 text-white">
                  <Target className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {t.goalInvolvementTarget}
                  </h3>
                  <p className="text-[11px] text-slate-400">{editingTargetPlayer.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingTargetPlayer(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">{t.manualTargetHelp}</p>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">Current G+A:</span>
              <strong className="font-mono tabular-nums text-amber-600 dark:text-amber-400 text-sm">
                {calculateGoalInvolvements(editingTargetPlayer.goals, editingTargetPlayer.assists)} (
                {editingTargetPlayer.goals}G + {editingTargetPlayer.assists}A)
              </strong>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Set Target Number (Goals + Assists):
              </label>

              <div className="flex items-center gap-2 mb-2">
                {[5, 10, 15, 20, 25].map(val => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setNewTargetValue(val)}
                    className={`flex-1 py-1 text-xs font-bold rounded-lg transition-colors ${
                      newTargetValue === val
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>

              <input
                type="number"
                min="0"
                value={newTargetValue}
                onChange={e => setNewTargetValue(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2 text-center text-lg font-extrabold font-mono tabular-nums rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-100"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingTargetPlayer(null)}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onUpdateTarget) {
                    onUpdateTarget(editingTargetPlayer.id, newTargetValue);
                  }
                  setEditingTargetPlayer(null);
                }}
                className="px-4 py-1.5 text-xs font-bold rounded-lg bg-amber-600 hover:bg-amber-700 text-white shadow-xs flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Target</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
