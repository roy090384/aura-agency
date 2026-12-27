import React from 'react';
import { Language } from '../types/player';
import {
  SeasonComparisonMetrics,
  SeasonComparisonRow,
  SeasonFormTier,
  getCurrentFootballSeason
} from '../utils/seasonStats';
import {
  Flame,
  Crown,
  TrendingUp,
  Zap,
  Shield,
  Download,
  Trophy
} from 'lucide-react';

interface PlayerStatsBattleArenaProps {
  metrics: SeasonComparisonMetrics;
  language: Language;
  onOpenShowcase: () => void;
  currentCalendarSeason?: string;
}

const getTierConfig = (tier: SeasonFormTier, isHe: boolean) => {
  switch (tier) {
    case 'ELITE':
      return {
        label: isHe ? 'רמת עילית' : 'ELITE TIER',
        cls: 'bg-amber-500/15 text-amber-300 border-amber-400/60 shadow-[0_0_16px_rgba(245,158,11,0.28)]',
        icon: <Crown className="w-3.5 h-3.5 text-amber-300" />
      };
    case 'ON_FIRE':
      return {
        label: isHe ? 'בכושר שיא' : 'ON FIRE',
        cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/60 shadow-[0_0_16px_rgba(16,185,129,0.28)]',
        icon: <Flame className="w-3.5 h-3.5 text-emerald-300" />
      };
    case 'RISING':
      return {
        label: isHe ? 'בעלייה' : 'RISING',
        cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/50 shadow-[0_0_14px_rgba(6,182,212,0.22)]',
        icon: <TrendingUp className="w-3.5 h-3.5 text-cyan-300" />
      };
    case 'ACTIVE':
      return {
        label: isHe ? 'פעיל' : 'IN ACTION',
        cls: 'bg-slate-500/20 text-slate-200 border-slate-400/40',
        icon: <Zap className="w-3.5 h-3.5 text-slate-300" />
      };
    default:
      return {
        label: isHe ? 'מוכן לנתונים' : 'READY',
        cls: 'bg-slate-800 text-slate-400 border-slate-700',
        icon: <Shield className="w-3.5 h-3.5 text-slate-400" />
      };
  }
};

export const PlayerStatsBattleArena: React.FC<PlayerStatsBattleArenaProps> = ({
  metrics,
  language,
  onOpenShowcase,
  currentCalendarSeason
}) => {
  const isHe = language === 'he';
  const calendarSeason = currentCalendarSeason || getCurrentFootballSeason();
  const isFutureTopSeason = metrics.currentSeason.localeCompare(calendarSeason) > 0;
  const isCurrentCalendarTopSeason = metrics.currentSeason === calendarSeason;
  const topSeasonTag = isFutureTopSeason
    ? isHe
      ? 'הבאה'
      : 'NEXT'
    : isCurrentCalendarTopSeason
    ? isHe
      ? 'נוכחית'
      : 'THIS'
    : isHe
    ? 'אחרונה'
    : 'LATEST';
  const prevSeasonTag = isFutureTopSeason
    ? isHe
      ? 'קודמת'
      : 'PREV'
    : isHe
    ? 'קודמת'
    : 'LAST';
  const tierCfg = getTierConfig(metrics.tier, isHe);

  const rowLabel = (row: SeasonComparisonRow) => {
    switch (row.key) {
      case 'goals':
        return isHe ? 'שערים' : 'GOALS';
      case 'assists':
        return isHe ? 'בישולים' : 'ASSISTS';
      case 'ga':
        return isHe ? 'סה״כ G+A' : 'G+A TOTAL';
      case 'matches':
        return isHe ? 'משחקים' : 'MATCHES';
      case 'minutes':
        return isHe ? 'דקות' : 'MINUTES';
      case 'rate':
        return row.rateLabel === '90'
          ? isHe
            ? 'G+A ל-90׳'
            : 'G+A / 90'
          : isHe
          ? 'G+A למש׳'
          : 'G+A / MP';
    }
  };

  const formatVal = (row: SeasonComparisonRow, val: number) => {
    if (row.isRate) return val.toFixed(2);
    if (row.key === 'minutes') return val.toLocaleString();
    return String(val);
  };

  const formatDeltaPill = (row: SeasonComparisonRow) => {
    if (row.delta === 0) return null;
    if (row.key === 'ga' && row.curr > row.prev && row.prev > 0) {
      return {
        text: isHe ? 'שיא חדש' : 'NEW PEAK',
        cls: 'bg-amber-400/20 text-amber-200 border-amber-400/60 shadow-[0_0_12px_rgba(250,204,21,0.2)]'
      };
    }
    if (row.delta > 0) {
      if (row.isRate && row.deltaPct !== null) {
        return {
          text: `+${row.deltaPct}%`,
          cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
        };
      }
      return {
        text: `+${row.isRate ? row.delta.toFixed(2) : row.delta.toLocaleString()} ▲`,
        cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
      };
    }
    return {
      text: `${row.isRate ? row.delta.toFixed(2) : row.delta.toLocaleString()} ▼`,
      cls: 'bg-rose-500/15 text-rose-300 border-rose-500/40'
    };
  };

  const xpSegments = 12;
  const clampedTargetPct = Math.min(100, Math.max(0, metrics.curr.targetPct));
  const filledSegments =
    metrics.curr.target > 0
      ? Math.round((clampedTargetPct / 100) * xpSegments)
      : 0;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#090D16] border border-slate-800 text-white shadow-xl">
      {/* Subtle Stadium Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -left-20 w-56 h-56 rounded-full bg-cyan-500/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-16 w-56 h-56 rounded-full bg-emerald-500/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 left-1/2 -translate-x-1/2 w-64 h-28 rounded-full bg-amber-500/10 blur-3xl"
      />

      {/* Top Gradient Hairline */}
      <div className="h-[2px] w-full bg-gradient-to-r from-cyan-500/70 via-amber-400 to-emerald-400" />

      {/* Header */}
      <div className="relative px-3 py-2 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <div className="flex items-center gap-1 text-[11px] sm:text-xs font-black tracking-wide uppercase">
            <span className="text-white">{isHe ? 'קרב עונות:' : 'SEASON BATTLE:'}</span>
            <span className="text-cyan-400 font-mono-tabular">{metrics.previousSeason}</span>
            <span className="text-slate-500 text-[10px]">VS</span>
            <span className="text-amber-300 font-mono-tabular">{metrics.currentSeason}</span>
          </div>

          <span
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-black tracking-wider uppercase ${tierCfg.cls}`}
          >
            {tierCfg.icon}
            <span>{tierCfg.label}</span>
          </span>
        </div>

        {/* Option 3 Download Card Trigger */}
        <button
          type="button"
          onClick={onOpenShowcase}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 text-[10px] font-black uppercase tracking-wider shadow-[0_0_12px_rgba(245,158,11,0.24)] transition-all whitespace-nowrap shrink-0"
        >
          <Download className="w-3 h-3" />
          <span>{isHe ? 'כרטיס להורדה' : 'Generate Card'}</span>
        </button>
      </div>

      {/* Mirrored Tug-of-War Season Battle Bars */}
      <div className="relative px-3 py-2.5 space-y-1.5" dir="ltr">
        <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest px-1">
          <span className="text-cyan-400 font-mono-tabular">
            {metrics.previousSeason} {prevSeasonTag}
          </span>
          <span className="text-amber-300 font-mono-tabular">
            {metrics.currentSeason} {topSeasonTag}
          </span>
        </div>

        <div className="space-y-1">
          {metrics.rows.map(row => {
            const pill = formatDeltaPill(row);
            const isGA = row.key === 'ga';
            const prevStrong = row.winner === 'prev';
            const currStrong = row.winner === 'curr';

            return (
              <div
                key={row.key}
                className={`grid grid-cols-[1fr_68px_1fr] sm:grid-cols-[1fr_80px_1fr] items-center gap-1.5 sm:gap-2 px-2 py-1 rounded-md border transition-colors ${
                  isGA
                    ? 'bg-slate-900/95 border-amber-400/40 shadow-[inset_0_0_18px_rgba(245,158,11,0.08)]'
                    : 'bg-slate-900/55 border-slate-800/80'
                }`}
              >
                {/* Left Side: Previous Season (Cyan) */}
                <div className="flex items-center justify-end gap-1.5 min-w-0">
                  <span
                    className={`text-[11px] sm:text-xs font-mono-tabular font-extrabold shrink-0 ${
                      prevStrong ? 'text-cyan-300' : 'text-slate-400'
                    }`}
                  >
                    {formatVal(row, row.prev)}
                  </span>
                  <div className="flex-1 h-3.5 rounded-[3px] bg-slate-950/90 border border-slate-800 overflow-hidden flex justify-end">
                    <div
                      className={`h-full transition-all duration-500 ease-out rounded-l-[2px] ${
                        prevStrong
                          ? 'bg-gradient-to-l from-cyan-400 to-sky-600 shadow-[0_0_10px_rgba(34,211,238,0.5)]'
                          : 'bg-gradient-to-l from-cyan-500/70 to-sky-800/60'
                      }`}
                      style={{ width: `${row.prevBarPct}%` }}
                    />
                  </div>
                </div>

                {/* Center Axis Metric Label */}
                <div className="text-center">
                  <span
                    className={`text-[9px] font-black tracking-wider uppercase leading-none block ${
                      isGA ? 'text-amber-300' : 'text-slate-300'
                    }`}
                  >
                    {rowLabel(row)}
                  </span>
                </div>

                {/* Right Side: Current Season (Emerald / Gold) */}
                <div className="flex items-center justify-start gap-1.5 min-w-0">
                  <div className="flex-1 h-3.5 rounded-[3px] bg-slate-950/90 border border-slate-800 overflow-hidden flex justify-start">
                    <div
                      className={`h-full transition-all duration-500 ease-out rounded-r-[2px] ${
                        isGA
                          ? 'bg-gradient-to-r from-amber-500 to-yellow-300 shadow-[0_0_12px_rgba(250,204,21,0.5)]'
                          : currStrong
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-300 shadow-[0_0_10px_rgba(16,185,129,0.5)]'
                          : 'bg-gradient-to-r from-emerald-700/75 to-emerald-500/65'
                      }`}
                      style={{ width: `${row.currBarPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[11px] sm:text-xs font-mono-tabular font-extrabold shrink-0 ${
                      isGA ? 'text-amber-300' : currStrong ? 'text-emerald-300' : 'text-slate-300'
                    }`}
                  >
                    {formatVal(row, row.curr)}
                  </span>
                  {pill && (
                    <span
                      className={`hidden sm:inline-flex items-center px-1 py-0.2 rounded border text-[8px] font-black font-mono-tabular whitespace-nowrap shrink-0 ${pill.cls}`}
                    >
                      {pill.text}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom XP-Style Segmented Target Progress Bar */}
      <div className="relative px-3 pb-2.5 pt-0.5">
        {metrics.curr.target > 0 ? (
          <div className="px-2.5 py-2 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[9px] font-black uppercase tracking-wider text-slate-300 font-mono-tabular flex items-center gap-1">
                <Trophy className="w-3 h-3 text-amber-400" />
                <span>
                  {isHe
                    ? `יעד עונתי: ${metrics.curr.ga} / ${metrics.curr.target} (${metrics.curr.targetPct}%)`
                    : `SEASON G+A TARGET: ${metrics.curr.ga} / ${metrics.curr.target} (${metrics.curr.targetPct}%)`}
                </span>
              </span>
              {metrics.curr.targetUnlocked && (
                <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 text-[8px] font-black uppercase tracking-wider">
                  {isHe ? 'יעד הושג!' : 'TARGET UNLOCKED'}
                </span>
              )}
            </div>
            <div className="grid grid-cols-12 gap-1 h-2" dir="ltr">
              {Array.from({ length: xpSegments }).map((_, idx) => {
                const active = idx < filledSegments;
                return (
                  <div
                    key={idx}
                    className={`rounded-[2px] -skew-x-12 transition-all duration-300 ${
                      active
                        ? metrics.curr.targetUnlocked
                          ? 'bg-gradient-to-r from-emerald-400 to-teal-300 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
                          : 'bg-gradient-to-r from-amber-500 to-emerald-400 shadow-[0_0_6px_rgba(245,158,11,0.45)]'
                        : 'bg-slate-800'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 font-mono-tabular px-1">
            <span>
              {isHe
                ? `פער מעורבות בשערים (G+A): ${metrics.gaDelta >= 0 ? '+' : ''}${metrics.gaDelta}${metrics.gaDeltaPct !== null ? ` (${metrics.gaDeltaPct >= 0 ? '+' : ''}${metrics.gaDeltaPct}%)` : ''}`
                : `G+A Delta: ${metrics.gaDelta >= 0 ? '+' : ''}${metrics.gaDelta}${metrics.gaDeltaPct !== null ? ` (${metrics.gaDeltaPct >= 0 ? '+' : ''}${metrics.gaDeltaPct}%)` : ''}`}
            </span>
            <span>
              {isHe
                ? 'הזינו יעד G+A למטה כדי להפעיל מד XP'
                : 'Set a G+A Target below to unlock the XP bar'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
