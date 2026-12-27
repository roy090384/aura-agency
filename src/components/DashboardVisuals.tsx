import React, { useState } from 'react';
import { Cake, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Language } from '../types/player';

export type AvatarRingTone =
  | 'neutral'
  | 'gold'
  | 'emerald'
  | 'rose'
  | 'amber'
  | 'blue'
  | 'indigo'
  | 'sky';

const RING_CLASS_MAP: Record<AvatarRingTone, string> = {
  neutral: 'ring-2 ring-slate-200 dark:ring-slate-700',
  gold: 'ring-2 ring-gold-500/80 dark:ring-gold-400/80',
  emerald: 'ring-2 ring-emerald-500/85 dark:ring-emerald-400/85',
  rose: 'ring-2 ring-rose-500/85 dark:ring-rose-400/85',
  amber: 'ring-2 ring-amber-500/85 dark:ring-amber-400/85',
  blue: 'ring-2 ring-blue-500/85 dark:ring-blue-400/85',
  indigo: 'ring-2 ring-indigo-500/85 dark:ring-indigo-400/85',
  sky: 'ring-2 ring-sky-500/85 dark:ring-sky-400/85'
};

const INITIALS_BG_MAP: Record<AvatarRingTone, string> = {
  neutral: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  gold: 'bg-gold-100 text-gold-800 dark:bg-gold-950/70 dark:text-gold-300',
  emerald: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  rose: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  blue: 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300',
  indigo: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
  sky: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300'
};

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

interface PlayerAvatarCircleProps {
  name: string;
  photoUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  ring?: AvatarRingTone;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<PlayerAvatarCircleProps['size']>, string> = {
  xs: 'w-6 h-6 text-[9px]',
  sm: 'w-8 h-8 text-[10px]',
  md: 'w-10 h-10 text-xs',
  lg: 'w-11 h-11 text-xs'
};

export const PlayerAvatarCircle: React.FC<PlayerAvatarCircleProps> = ({
  name,
  photoUrl,
  size = 'md',
  ring = 'neutral',
  className = ''
}) => {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(photoUrl && photoUrl.trim() && !failed);

  if (showImage) {
    return (
      <img
        src={photoUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover object-top bg-slate-100 dark:bg-slate-800 shrink-0 ${RING_CLASS_MAP[ring]} ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${SIZE_CLASSES[size]} rounded-full font-bold flex items-center justify-center shrink-0 select-none ${INITIALS_BG_MAP[ring]} ${RING_CLASS_MAP[ring]} ${className}`}
    >
      {getInitials(name)}
    </div>
  );
};

interface AvatarStackProps {
  items: { key: string; name: string; photoUrl?: string; ring?: AvatarRingTone }[];
  max?: number;
}

export const AvatarStack: React.FC<AvatarStackProps> = ({ items, max = 5 }) => {
  const shown = items.slice(0, max);
  const extra = Math.max(0, items.length - max);
  if (shown.length === 0) return null;

  return (
    <div className="flex items-center -space-x-2 rtl:space-x-reverse" dir="ltr">
      {shown.map(item => (
        <PlayerAvatarCircle
          key={item.key}
          name={item.name}
          photoUrl={item.photoUrl}
          size="xs"
          ring={item.ring || 'neutral'}
          className="ring-2 ring-white dark:ring-slate-900"
        />
      ))}
      {extra > 0 && (
        <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 border-2 border-white dark:border-slate-900 text-[9px] font-bold font-mono tabular-nums text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
          +{extra}
        </span>
      )}
    </div>
  );
};

interface RosterDonutGaugeProps {
  primaryCount: number;
  secondaryCount: number;
  centerValue: number;
  centerLabel: string;
  primaryColor?: string;
  secondaryColor?: string;
}

export const RosterDonutGauge: React.FC<RosterDonutGaugeProps> = ({
  primaryCount,
  secondaryCount,
  centerValue,
  centerLabel,
  primaryColor = '#f43f5e',
  secondaryColor = '#3b82f6'
}) => {
  const size = 84;
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = Math.max(primaryCount + secondaryCount, 0);
  const primaryLen = total > 0 ? (primaryCount / total) * circumference : 0;
  const secondaryLen = total > 0 ? (secondaryCount / total) * circumference : 0;

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-slate-100 dark:text-slate-800"
        />
        {primaryLen > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={primaryColor}
            strokeWidth={stroke}
            strokeDasharray={`${primaryLen} ${circumference}`}
            strokeDashoffset={0}
            strokeLinecap={secondaryLen > 0 ? 'butt' : 'round'}
          />
        )}
        {secondaryLen > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={secondaryColor}
            strokeWidth={stroke}
            strokeDasharray={`${secondaryLen} ${circumference}`}
            strokeDashoffset={-primaryLen}
            strokeLinecap={primaryLen > 0 ? 'butt' : 'round'}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
          {centerValue}
        </span>
        <span className="text-[9px] font-semibold text-slate-400 mt-0.5 leading-none">
          {centerLabel}
        </span>
      </div>
    </div>
  );
};

interface RadialCountdownGaugeProps {
  daysRemaining: number;
  maxDays?: number;
  centerLabel: string;
}

export const RadialCountdownGauge: React.FC<RadialCountdownGaugeProps> = ({
  daysRemaining,
  maxDays = 180,
  centerLabel
}) => {
  const size = 84;
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(maxDays, daysRemaining));
  // Closer to window = fuller gold/emerald arc
  const progress = daysRemaining <= 0 ? 1 : Math.max(0.08, 1 - clamped / maxDays);
  const arcLen = progress * circumference;
  const strokeColor =
    daysRemaining <= 14 ? '#f43f5e' : daysRemaining <= 45 ? '#d97706' : '#10b981';

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-slate-100 dark:text-slate-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={stroke}
          strokeDasharray={`${arcLen} ${circumference}`}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
          {daysRemaining < 0 ? '0' : daysRemaining}
        </span>
        <span className="text-[9px] font-semibold text-slate-400 mt-0.5 leading-none">
          {centerLabel}
        </span>
      </div>
    </div>
  );
};

interface ContractUrgencyBarsProps {
  criticalCount: number;
  approachingCount: number;
  safeCount: number;
  labels: [string, string, string];
}

export const ContractUrgencyBars: React.FC<ContractUrgencyBarsProps> = ({
  criticalCount,
  approachingCount,
  safeCount,
  labels
}) => {
  const maxVal = Math.max(criticalCount, approachingCount, safeCount, 1);
  const bars = [
    {
      label: labels[0],
      val: criticalCount,
      barCls: criticalCount > 0 ? 'bg-rose-500' : 'bg-rose-200 dark:bg-rose-900/40',
      textCls: criticalCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'
    },
    {
      label: labels[1],
      val: approachingCount,
      barCls: approachingCount > 0 ? 'bg-amber-500' : 'bg-amber-200 dark:bg-amber-900/40',
      textCls: approachingCount > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-400'
    },
    {
      label: labels[2],
      val: safeCount,
      barCls: 'bg-emerald-500',
      textCls: 'text-emerald-700 dark:text-emerald-400'
    }
  ];

  return (
    <div className="grid grid-cols-3 gap-2.5 items-end h-[64px] pt-1">
      {bars.map(bar => {
        const pct = bar.val > 0 ? Math.max(18, Math.round((bar.val / maxVal) * 100)) : 8;
        return (
          <div key={bar.label} className="flex flex-col items-center justify-end h-full gap-1">
            <span className={`text-xs font-extrabold font-mono tabular-nums leading-none ${bar.textCls}`}>
              {bar.val}
            </span>
            <div className="w-full max-w-[36px] flex-1 bg-slate-100 dark:bg-slate-800 rounded-md overflow-hidden flex items-end">
              <div
                className={`w-full rounded-md transition-all duration-300 ${bar.barCls}`}
                style={{ height: `${pct}%` }}
              />
            </div>
            <span className="text-[10px] font-semibold font-mono tabular-nums text-slate-500 dark:text-slate-400 leading-none">
              {bar.label}
            </span>
          </div>
        );
      })}
    </div>
  );
};

export interface TimelineEventNode {
  key: string;
  kind: 'contract' | 'birthday';
  daysOut: number;
  name: string;
  photoUrl?: string;
  club: string;
  sublabel: string;
  rosterType: 'female' | 'male';
  isToday?: boolean;
  isOverdue?: boolean;
  onSelect: () => void;
}

interface Timeline90DayTrackProps {
  events: TimelineEventNode[];
  language: Language;
}

export const Timeline90DayTrack: React.FC<Timeline90DayTrackProps> = ({
  events,
  language
}) => {
  const isHe = language === 'he';

  if (events.length === 0) {
    return (
      <div className="px-5 py-7 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>
          {isHe
            ? 'אין התראות חוזים או ימי הולדת ב-90 הימים הקרובים.'
            : 'Clear horizon — no contract expiries or birthdays in the next 90 days.'}
        </span>
      </div>
    );
  }

  // Group events into crisp proportional buckets along the 0–90 day horizontal track
  const markers = events.slice(0, 18);

  return (
    <div className="px-4 sm:px-5 pt-4 pb-3 overflow-x-auto" dir="ltr">
      <div className="min-w-[620px] relative">
        {/* Horizontal axis ticks */}
        <div className="flex items-center justify-between text-[10px] font-mono tabular-nums font-semibold text-slate-400 px-1 mb-2">
          <span>{isHe ? 'היום' : 'Today'}</span>
          <span>15d</span>
          <span>30d</span>
          <span>60d</span>
          <span>90d</span>
        </div>

        {/* Continuous track line + nodes */}
        <div className="relative pt-1">
          <div className="absolute left-0 right-0 top-[21px] h-[2px] bg-gradient-to-r from-rose-300 via-amber-300 to-emerald-300 dark:from-rose-700/70 dark:via-amber-700/70 dark:to-emerald-700/70 rounded-full" />

          <div className="relative grid auto-cols-[minmax(76px,1fr)] grid-flow-col gap-2 items-start">
            {markers.map(ev => {
              const isContract = ev.kind === 'contract';
              const badgeCls = isContract
                ? ev.isOverdue || ev.daysOut <= 14
                  ? 'bg-rose-500 text-white'
                  : 'bg-amber-500 text-white'
                : ev.isToday
                ? 'bg-rose-500 text-white'
                : 'bg-indigo-500 text-white';
              const ringTone: AvatarRingTone = isContract
                ? ev.isOverdue || ev.daysOut <= 14
                  ? 'rose'
                  : 'amber'
                : 'indigo';
              const dayText = ev.isOverdue
                ? `-${Math.abs(ev.daysOut)}d`
                : ev.daysOut === 0
                ? isHe
                  ? 'היום'
                  : 'Now'
                : `${ev.daysOut}d`;

              return (
                <button
                  key={ev.key}
                  type="button"
                  onClick={ev.onSelect}
                  title={`${ev.name} · ${ev.club} · ${ev.sublabel}`}
                  className="group flex flex-col items-center gap-1.5 px-1 py-0.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/50"
                >
                  {/* Icon node on timeline */}
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center shadow-xs border-2 border-white dark:border-slate-900 transition-transform group-hover:scale-110 ${badgeCls}`}
                  >
                    {isContract ? (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    ) : (
                      <Cake className="w-3.5 h-3.5" />
                    )}
                  </span>

                  {/* Thin vertical connector */}
                  <span
                    className={`w-[1.5px] h-2.5 ${
                      isContract
                        ? ev.isOverdue || ev.daysOut <= 14
                          ? 'bg-rose-400/70'
                          : 'bg-amber-400/70'
                        : 'bg-indigo-400/70'
                    }`}
                  />

                  {/* Player Avatar */}
                  <PlayerAvatarCircle
                    name={ev.name}
                    photoUrl={ev.photoUrl}
                    size="sm"
                    ring={ringTone}
                    className="transition-transform group-hover:scale-105"
                  />

                  {/* Minimal Label */}
                  <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate max-w-[74px] leading-tight">
                    {ev.name.split(' ')[0]}
                  </span>
                  <span
                    className={`text-[10px] font-mono tabular-nums font-bold leading-none ${
                      isContract
                        ? ev.isOverdue || ev.daysOut <= 14
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-700 dark:text-amber-400'
                        : ev.isToday
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-indigo-600 dark:text-indigo-400'
                    }`}
                  >
                    {dayText}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {events.length > markers.length && (
          <div className="text-right text-[10px] font-mono tabular-nums text-slate-400 mt-1.5">
            +{events.length - markers.length} {isHe ? 'נוספים בהתראות' : 'more in Alerts Hub'}
          </div>
        )}
      </div>
    </div>
  );
};

interface SparklineCurveProps {
  values: number[];
  strokeColor?: string;
  className?: string;
  gradientId: string;
  width?: number;
  height?: number;
}

export const SparklineCurve: React.FC<SparklineCurveProps> = ({
  values,
  strokeColor = '#0f172a',
  className = '',
  gradientId,
  width = 128,
  height = 44
}) => {
  const safeVals = values.length >= 2 ? values : [0, ...values, 0];
  const minVal = Math.min(...safeVals, 0);
  const maxVal = Math.max(...safeVals, minVal + 1);
  const padX = 3;
  const padY = 5;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const points = safeVals.map((val, idx) => {
    const x = padX + (idx / Math.max(safeVals.length - 1, 1)) * innerW;
    const norm = (val - minVal) / (maxVal - minVal || 1);
    const y = padY + (1 - norm) * innerH;
    return { x, y };
  });

  // Smooth quadratic path through midpoints
  let linePath = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const midX = (prev.x + curr.x) / 2;
    const midY = (prev.y + curr.y) / 2;
    if (i === 1) {
      linePath += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
    } else {
      linePath += ` T ${midX.toFixed(1)} ${midY.toFixed(1)}`;
    }
  }
  const last = points[points.length - 1];
  linePath += ` T ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;

  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${height} L ${points[0].x.toFixed(1)} ${height} Z`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={`shrink-0 overflow-visible ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: strokeColor, stopOpacity: 0.22 }} />
          <stop offset="100%" style={{ stopColor: strokeColor, stopOpacity: 0.01 }} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r="3" fill={strokeColor} />
    </svg>
  );
};

export interface DistributionColumnItem {
  key: string;
  label: string;
  tooltip?: string;
  primaryVal: number;
  secondaryVal?: number;
  primaryColor?: string;
  secondaryColor?: string;
  valueLabel: string;
}

interface GroupedColumnChartProps {
  items: DistributionColumnItem[];
  emptyText: string;
}

export const GroupedColumnChart: React.FC<GroupedColumnChartProps> = ({
  items,
  emptyText
}) => {
  if (items.length === 0) {
    return (
      <div className="h-[156px] flex items-center justify-center text-xs text-slate-400">
        {emptyText}
      </div>
    );
  }

  const maxVal = Math.max(
    ...items.map(item => Math.max(item.primaryVal, item.secondaryVal || 0)),
    1
  );

  return (
    <div className="h-[156px] flex items-end gap-2 sm:gap-3 pt-4 pb-1 px-1" dir="ltr">
      {items.map(item => {
        const pPct = item.primaryVal > 0 ? Math.max(12, Math.round((item.primaryVal / maxVal) * 100)) : 5;
        const hasSecond = item.secondaryVal !== undefined;
        const sPct =
          hasSecond && (item.secondaryVal || 0) > 0
            ? Math.max(12, Math.round(((item.secondaryVal || 0) / maxVal) * 100))
            : 5;

        return (
          <div
            key={item.key}
            title={item.tooltip || `${item.label}: ${item.valueLabel}`}
            className="flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-1.5 group"
          >
            <span className="text-[10px] font-mono tabular-nums font-bold text-slate-700 dark:text-slate-200 leading-none truncate max-w-full">
              {item.valueLabel}
            </span>

            <div className="w-full flex-1 flex items-end justify-center gap-1 border-b border-slate-200 dark:border-slate-800 pb-0.5">
              <div
                className={`${hasSecond ? 'w-3 sm:w-3.5' : 'w-6 sm:w-8'} rounded-t-md transition-all duration-300 group-hover:opacity-90 ${
                  item.primaryColor || 'bg-slate-900 dark:bg-slate-100'
                }`}
                style={{ height: `${pPct}%` }}
              />
              {hasSecond && (
                <div
                  className={`w-3 sm:w-3.5 rounded-t-md transition-all duration-300 group-hover:opacity-90 ${
                    item.secondaryColor || 'bg-gold-500'
                  }`}
                  style={{ height: `${sPct}%` }}
                />
              )}
            </div>

            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate max-w-full leading-tight">
              {item.label}
            </span>
          </div>
        );
      })}
    </div>
  );
};
