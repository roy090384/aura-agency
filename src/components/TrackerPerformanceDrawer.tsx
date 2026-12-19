import React from 'react';
import { Player, TrackedPlayer, Language } from '../types/player';
import { TRANSLATIONS, getTrackerCategoryBadgeColor } from '../translations/translations';
import {
  getGameDurationMinutes,
  getTotalPossibleMinutes,
  calculatePlayTimePercentage,
  calculateGoalInvolvements,
  calculateTargetProgress,
  getPercentageColor,
  getTargetProgressColor
} from '../utils/trackerCalculations';
import { evaluateMinutesClauseStatus } from '../utils/trainingAgreementSync';
import { ClubCrestBadge } from './ClubNameWatermark';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit,
  Link2,
  Plus,
  Scale,
  Target,
  Trash2,
  X,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';

export interface ResolvedClauseInfo {
  minPct: number | null;
  checkpoint?: string;
  linkedPlayer?: Player;
  linkedRosterType?: 'female' | 'male';
  evalResult: ReturnType<typeof evaluateMinutesClauseStatus> | null;
}

interface TrackerPerformanceDrawerProps {
  player: TrackedPlayer | null;
  clauseInfo?: ResolvedClauseInfo;
  currentIndex: number;
  totalCount: number;
  onPrevious: () => void;
  onNext: () => void;
  onCloseMobileDrawer?: () => void;
  onOpenRosterPlayer?: (player: Player, rosterType: 'female' | 'male') => void;
  onEditPlayer: (player: TrackedPlayer) => void;
  onOpenManualMinutes: (player: TrackedPlayer) => void;
  onOpenEditTarget: (player: TrackedPlayer) => void;
  onRequestDeletePlayer: (player: TrackedPlayer) => void;
  onQuickAddGoal: (playerId: string) => void;
  onQuickAddAssist: (playerId: string) => void;
  onQuickAddMinutes: (playerId: string, minutes: number) => void;
  onQuickAddMatch: (playerId: string) => void;
  language: Language;
  canEditTracker?: boolean;
  canDeletePlayers?: boolean;
}

export const TrackerPerformanceDrawer: React.FC<TrackerPerformanceDrawerProps> = ({
  player,
  clauseInfo,
  currentIndex,
  totalCount,
  onPrevious,
  onNext,
  onCloseMobileDrawer,
  onOpenRosterPlayer,
  onEditPlayer,
  onOpenManualMinutes,
  onOpenEditTarget,
  onRequestDeletePlayer,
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

  if (!player) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center flex flex-col items-center justify-center min-h-[420px]">
        <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-3">
          <Activity className="w-6 h-6" />
        </div>
        <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">
          {isHe
            ? 'בחרו שחקן/ית מהרשימה לצפייה במדדי הדקות, תאימות לסעיף חוזה ועדכון מהיר של שערים ובישולים.'
            : 'Select a player from the telemetry feed to inspect play-time gauges, clause thresholds, and matchday stat controls.'}
        </p>
      </div>
    );
  }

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
  const targetStyle = getTargetProgressColor(targetProgress);
  const avgMinsPerApp =
    player.matchesPlayed > 0 ? Math.round(player.minutesPlayed / player.matchesPlayed) : 0;

  const evalRes = clauseInfo?.evalResult ?? null;
  const minClausePct = clauseInfo?.minPct ?? null;
  const clauseRequiredMins =
    minClausePct !== null ? Math.round((minClausePct / 100) * totalPossible) : 0;
  const clauseDeltaMins = player.minutesPlayed - clauseRequiredMins;

  // Radial SVG Donut calculation (r=44, C≈276.46)
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (Math.min(playPct, 100) / 100) * circumference;

  const strokeColor =
    evalRes && !evalRes.isMet
      ? evalRes.isClose
        ? '#f59e0b'
        : '#f43f5e'
      : playPct >= 80
      ? '#10b981'
      : playPct >= 50
      ? '#0ea5e9'
      : playPct >= 25
      ? '#f59e0b'
      : '#f43f5e';

  // Clause marker angle in SVG (-90deg top start)
  const clauseAngleRad =
    minClausePct !== null ? ((Math.min(minClausePct, 100) / 100) * 360 - 90) * (Math.PI / 180) : null;
  const cx = 56;
  const cy = 56;
  const tickInner = clauseAngleRad !== null ? { x: cx + (radius - 8) * Math.cos(clauseAngleRad), y: cy + (radius - 8) * Math.sin(clauseAngleRad) } : null;
  const tickOuter = clauseAngleRad !== null ? { x: cx + (radius + 8) * Math.cos(clauseAngleRad), y: cy + (radius + 8) * Math.sin(clauseAngleRad) } : null;

  // Stacked G+A bar geometry
  const scaleMax = Math.max(
    targetProgress.hasTarget ? targetProgress.target : 0,
    goalInvolvements,
    1
  );
  const goalsPctWidth = Math.min((player.goals / scaleMax) * 100, 100);
  const assistsPctWidth = Math.min((player.assists / scaleMax) * 100, 100 - goalsPctWidth);
  const targetMarkerLeft = targetProgress.hasTarget
    ? Math.min((targetProgress.target / scaleMax) * 100, 100)
    : null;

  const initials = player.name
    .split(' ')
    .map(p => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs flex flex-col">
      {/* Dark Executive #0F172A Header */}
      <div className="bg-[#0F172A] text-white px-5 py-4 space-y-3.5 border-b border-gold-500/30">
        {/* Top Console Navigation */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gold-300 whitespace-nowrap">
              <Activity className="w-3.5 h-3.5" />
              <span>{isHe ? 'קונסולת ביצועים' : 'Performance Console'}</span>
            </span>
            <span className="text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap">
              · {duration}m {isHe ? 'למשחק' : 'rule'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-mono tabular-nums text-slate-400 mr-1">
              {currentIndex + 1} / {totalCount}
            </span>
            <button
              type="button"
              onClick={onPrevious}
              disabled={totalCount <= 1}
              aria-label={t.previousPlayer}
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 disabled:opacity-35 transition-colors"
            >
              <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={totalCount <= 1}
              aria-label={t.nextPlayer}
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 disabled:opacity-35 transition-colors"
            >
              <ChevronRight className="w-4 h-4 rtl:rotate-180" />
            </button>
            {onCloseMobileDrawer && (
              <button
                type="button"
                onClick={onCloseMobileDrawer}
                aria-label={t.close}
                className="lg:hidden p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 ml-1"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Player Identity Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {player.photoUrl ? (
              <img
                src={player.photoUrl}
                alt={player.name}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-xl object-cover border border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700 text-gold-300 font-bold text-sm flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
                  {player.name}
                </h3>
                {player.jerseyNumber && (
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    #{player.jerseyNumber}
                  </span>
                )}
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${getTrackerCategoryBadgeColor(
                    player.category
                  )}`}
                >
                  {player.category === 'Womans' ? "Woman's" : player.category}
                </span>
              </div>

              <div className="text-xs text-slate-300 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="inline-flex items-center gap-1.5 font-medium text-white">
                  <ClubCrestBadge clubName={player.clubName} sizeClass="w-4 h-4" />
                  <span>{player.clubName}</span>
                </span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>{player.position}</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="font-mono tabular-nums">
                  {player.age} {isHe ? 'ש׳' : 'yrs'}
                </span>
              </div>
            </div>
          </div>

          {clauseInfo?.linkedPlayer && clauseInfo.linkedRosterType && onOpenRosterPlayer && (
            <button
              type="button"
              onClick={() =>
                onOpenRosterPlayer(clauseInfo.linkedPlayer!, clauseInfo.linkedRosterType!)
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/30 transition-colors shrink-0 whitespace-nowrap"
              title={isHe ? 'פתח תיק שחקן בסגל' : 'Open linked Roster Dossier'}
            >
              <Link2 className="w-3 h-3" />
              <span>{isHe ? 'תיק סגל' : 'Roster'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Console Body */}
      <div className="p-5 space-y-5 flex-1">
        {/* Hero Telemetry Section: Radial Play Time % Gauge + Clause Budget */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 flex flex-col sm:flex-row items-center gap-4">
          {/* Custom SVG Radial Play Time % Donut with Clause Marker */}
          <div className="relative w-28 h-28 shrink-0">
            <svg viewBox="0 0 112 112" className="w-full h-full">
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="10"
                className="text-slate-200 dark:text-slate-700"
              />
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke={strokeColor}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                transform={`rotate(-90 ${cx} ${cy})`}
                className="transition-all duration-500"
              />
              {tickInner && tickOuter && (
                <line
                  x1={tickInner.x}
                  y1={tickInner.y}
                  x2={tickOuter.x}
                  y2={tickOuter.y}
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  className="text-slate-900 dark:text-white"
                />
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className={`text-xl font-extrabold font-mono tabular-nums leading-none ${pctStyle.text}`}>
                {playPct}%
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-1">
                {isHe ? 'זמן משחק' : 'Play Time'}
              </span>
            </div>
          </div>

          {/* Right Clause & Minutes Utilization Readout */}
          <div className="flex-1 min-w-0 w-full space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                  {player.minutesPlayed.toLocaleString()}m{' '}
                  <span className="font-normal text-slate-400">
                    / {totalPossible.toLocaleString()}m {isHe ? 'אפשרי' : 'max'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {player.matchesPlayed}/{player.matchesEligible} {isHe ? 'משחקים' : 'apps'} ·{' '}
                  {avgMinsPerApp}m/{isHe ? 'משחק' : 'app'}
                </div>
              </div>

              {canEditTracker && (
                <button
                  type="button"
                  onClick={() => onOpenManualMinutes(player)}
                  className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                >
                  {isHe ? 'ערוך דקות' : 'Edit Mins'}
                </button>
              )}
            </div>

            {/* Linear Utilization Track + Clause Threshold Tick */}
            <div className="relative w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-visible">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(playPct, 100)}%`, backgroundColor: strokeColor }}
              />
              {minClausePct !== null && (
                <div
                  className="absolute -top-1 -bottom-1 w-0.5 bg-slate-900 dark:bg-white"
                  style={{ left: `${Math.min(minClausePct, 100)}%` }}
                  title={`Min Clause: ${minClausePct}%`}
                />
              )}
            </div>

            {/* Explicit Clause Compliance Callout */}
            {evalRes && minClausePct !== null ? (
              <div
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium ${
                  evalRes.isMet
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70'
                    : evalRes.isClose
                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/70'
                    : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800/70'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 font-bold">
                  {evalRes.isMet ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {evalRes.isMet
                      ? isHe
                        ? `עומד בסעיף ${minClausePct}%`
                        : `Clause ${minClausePct}% Met`
                      : isHe
                      ? `מתחת לסעיף ${minClausePct}%`
                      : `Below ${minClausePct}% Clause`}
                    {clauseInfo?.checkpoint ? ` · ${clauseInfo.checkpoint}` : ''}
                  </span>
                </span>
                <span className="font-mono tabular-nums font-bold whitespace-nowrap">
                  {clauseDeltaMins >= 0
                    ? `+${clauseDeltaMins}m`
                    : `${clauseDeltaMins}m`}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Scale className="w-3 h-3 shrink-0" />
                <span>
                  {isHe
                    ? 'לא הוגדר סעיף דקות מינימלי בהסכם אימון'
                    : 'No minimum minutes clause linked'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Stacked Goal Involvement Meter */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                {t.goalInvolvementTarget}
              </span>
            </div>

            {canEditTracker && (
              <button
                type="button"
                onClick={() => onOpenEditTarget(player)}
                className="text-[11px] font-bold text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1"
              >
                <Edit className="w-3 h-3" />
                <span>{targetProgress.hasTarget ? t.editTarget : `+ ${t.setTarget}`}</span>
              </button>
            )}
          </div>

          {/* Stacked Bar Chart: Emerald Goals + Sky Assists */}
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between text-xs font-mono tabular-nums">
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {goalInvolvements}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {targetProgress.hasTarget ? `/ ${targetProgress.target} ${t.targetShort}` : 'G+A'}
                </span>
              </div>

              {targetProgress.hasTarget && (
                <span
                  className={`px-2 py-0.5 text-[10px] font-bold rounded border ${targetStyle.badgeBg} ${targetStyle.badgeText} ${targetStyle.badgeBorder}`}
                >
                  {targetProgress.isReached
                    ? isHe
                      ? 'יעד הושג 🎯'
                      : 'Target Met 🎯'
                    : `${targetProgress.percentage}%`}
                </span>
              )}
            </div>

            <div className="relative w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-visible flex">
              {goalsPctWidth > 0 && (
                <div
                  className="h-full bg-emerald-500 first:rounded-l-full transition-all duration-300"
                  style={{ width: `${goalsPctWidth}%` }}
                  title={`${player.goals} Goals`}
                />
              )}
              {assistsPctWidth > 0 && (
                <div
                  className={`h-full bg-sky-500 transition-all duration-300 ${
                    goalsPctWidth === 0 ? 'rounded-l-full' : ''
                  } ${goalsPctWidth + assistsPctWidth >= 99 ? 'rounded-r-full' : ''}`}
                  style={{ width: `${assistsPctWidth}%` }}
                  title={`${player.assists} Assists`}
                />
              )}
              {targetMarkerLeft !== null && (
                <div
                  className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-amber-600 dark:bg-amber-400"
                  style={{ left: `${targetMarkerLeft}%` }}
                  title={`Target: ${targetProgress.target}`}
                />
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 text-center font-mono tabular-nums">
              <div className="rounded-lg bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 py-1.5 px-2">
                <span className="text-[10px] font-semibold uppercase text-emerald-700 dark:text-emerald-400 block">
                  {t.goals}
                </span>
                <span className="text-sm font-extrabold text-emerald-800 dark:text-emerald-300">
                  {player.goals}
                </span>
              </div>
              <div className="rounded-lg bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-900/50 py-1.5 px-2">
                <span className="text-[10px] font-semibold uppercase text-sky-700 dark:text-sky-400 block">
                  {t.assists}
                </span>
                <span className="text-sm font-extrabold text-sky-800 dark:text-sky-300">
                  {player.assists}
                </span>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 py-1.5 px-2">
                <span className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 block">
                  {isHe ? 'דק׳ / G+A' : 'Mins/G+A'}
                </span>
                <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {goalInvolvements > 0 ? Math.round(player.minutesPlayed / goalInvolvements) : '—'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Matchday Quick Stat Controls */}
        {canEditTracker && (
          <div className="space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
              {isHe ? 'עדכון מהיר מהמגרש' : 'Instant Matchday Controls'}
            </span>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onQuickAddGoal(player.id)}
                className="py-2 px-2.5 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.addGoalBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickAddAssist(player.id)}
                className="py-2 px-2.5 text-xs font-bold rounded-lg bg-sky-600 hover:bg-sky-700 text-white transition-colors flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.addAssistBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickAddMatch(player.id)}
                className="py-2 px-2.5 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white transition-colors flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isHe ? 'משחק מלא' : 'Full Match'}</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5 font-mono tabular-nums">
              <button
                type="button"
                onClick={() => onQuickAddMinutes(player.id, duration)}
                className="py-1.5 px-2 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-700 dark:text-slate-200 transition-colors"
              >
                +{duration}m
              </button>
              <button
                type="button"
                onClick={() => onQuickAddMinutes(player.id, 45)}
                className="py-1.5 px-2 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-sky-950/40 text-slate-700 dark:text-slate-200 transition-colors"
              >
                +45m
              </button>
              <button
                type="button"
                onClick={() => onQuickAddMinutes(player.id, 20)}
                className="py-1.5 px-2 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
              >
                +20m
              </button>
              <button
                type="button"
                onClick={() => onOpenManualMinutes(player)}
                className="py-1.5 px-2 text-[11px] font-bold rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 transition-colors flex items-center justify-center gap-1"
              >
                <Clock className="w-3 h-3" />
                <span>{isHe ? 'ידני' : 'Custom'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Notes */}
        {player.notes && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-400 block mb-1">
              {isHe ? 'הערות סקאוטינג' : 'Tracker Notes'}
            </span>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {player.notes}
            </p>
          </div>
        )}
      </div>

      {/* Console Footer */}
      {canEditTracker && (
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {player.league || (player.gender === 'Female' ? t.female : t.male)}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canDeletePlayers && (
              <button
                type="button"
                onClick={() => onRequestDeletePlayer(player)}
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                title={t.deletePlayer}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onEditPlayer(player)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-white transition-colors whitespace-nowrap"
            >
              <Edit className="w-3.5 h-3.5" />
              <span>{isHe ? 'ערוך פרופיל' : 'Edit Profile'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
