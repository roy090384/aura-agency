import React from 'react';
import { ClubOfferStatus, DealMoveType, Language } from '../types/player';
import { getMoveTypeLabel } from '../utils/foreignProspectUtils';
import { ClubCrestBadge } from './ClubNameWatermark';
import { ArrowRight } from 'lucide-react';

export const STEPPER_STAGES: {
  status: ClubOfferStatus;
  shortEn: string;
  shortHe: string;
}[] = [
  { status: 'Sent', shortEn: 'Sent', shortHe: 'נשלח' },
  { status: 'Reviewing', shortEn: 'Rev', shortHe: 'בבדיקה' },
  { status: 'Offer Received', shortEn: 'Offer', shortHe: 'הצעה' },
  { status: 'Terms Agreed', shortEn: 'Agreed', shortHe: 'סוכם' },
  { status: 'Signed', shortEn: 'Signed', shortHe: 'נחתם' }
];

export function getStageStepIndex(status?: ClubOfferStatus): number {
  switch (status) {
    case 'Sent':
      return 0;
    case 'Reviewing':
    case 'Interested':
      return 1;
    case 'Offer Received':
      return 2;
    case 'Terms Agreed':
      return 3;
    case 'Signed':
      return 4;
    case 'Declined':
    default:
      return -1;
  }
}

interface DaysWaitingRingProps {
  days: number;
  maxDaysScale?: number;
  tone?: 'auto' | 'rose' | 'amber' | 'emerald' | 'slate';
  size?: 'sm' | 'md';
  label?: string;
}

export const DaysWaitingRing: React.FC<DaysWaitingRingProps> = ({
  days,
  maxDaysScale = 12,
  tone = 'auto',
  size = 'md',
  label
}) => {
  const effectiveTone =
    tone !== 'auto'
      ? tone
      : days >= 8
      ? 'rose'
      : days >= 4
      ? 'amber'
      : 'emerald';

  const dim = size === 'sm' ? 38 : 46;
  const stroke = size === 'sm' ? 3.5 : 4;
  const radius = (dim - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = Math.max(0.08, Math.min(1, days / Math.max(1, maxDaysScale)));
  const dashOffset = circumference * (1 - ratio);

  const colorStroke =
    effectiveTone === 'rose'
      ? '#f43f5e'
      : effectiveTone === 'amber'
      ? '#d97706'
      : effectiveTone === 'emerald'
      ? '#10b981'
      : '#94a3b8';

  const textClass =
    effectiveTone === 'rose'
      ? 'text-rose-600 dark:text-rose-400'
      : effectiveTone === 'amber'
      ? 'text-amber-700 dark:text-amber-400'
      : effectiveTone === 'emerald'
      ? 'text-emerald-700 dark:text-emerald-400'
      : 'text-slate-500 dark:text-slate-400';

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: dim, height: dim }}
      title={label || `${days}d`}
    >
      <svg width={dim} height={dim} className="-rotate-90">
        <circle
          cx={dim / 2}
          cy={dim / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-slate-200 dark:text-slate-800"
        />
        <circle
          cx={dim / 2}
          cy={dim / 2}
          r={radius}
          fill="none"
          stroke={colorStroke}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <span
        className={`absolute font-mono tabular-nums font-bold leading-none ${
          size === 'sm' ? 'text-[10px]' : 'text-[11px]'
        } ${textClass}`}
      >
        {label ?? `${days}d`}
      </span>
    </div>
  );
};

interface DealStageStepperProps {
  currentStatus?: ClubOfferStatus;
  onSelectStage?: (nextStatus: ClubOfferStatus) => void;
  language: Language;
  compact?: boolean;
  disabled?: boolean;
}

export const DealStageStepper: React.FC<DealStageStepperProps> = ({
  currentStatus,
  onSelectStage,
  language,
  compact = false,
  disabled = false
}) => {
  const isHe = language === 'he';
  const activeIdx = getStageStepIndex(currentStatus);
  const isDeclined = currentStatus === 'Declined';

  const filledColor =
    activeIdx >= 4
      ? 'bg-emerald-500 border-emerald-500'
      : activeIdx >= 2
      ? 'bg-gold-500 border-gold-500'
      : 'bg-sky-500 border-sky-500';

  const lineColor =
    activeIdx >= 4
      ? 'bg-emerald-500'
      : activeIdx >= 2
      ? 'bg-gold-500'
      : 'bg-sky-500';

  return (
    <div className={`w-full ${compact ? 'max-w-[180px]' : 'max-w-[240px]'}`}>
      <div className="flex items-center w-full">
        {STEPPER_STAGES.map((step, idx) => {
          const filled = !isDeclined && idx <= activeIdx;
          const isCurrent = !isDeclined && idx === activeIdx;
          const isClickable = Boolean(onSelectStage) && !disabled;

          return (
            <React.Fragment key={step.status}>
              <button
                type="button"
                disabled={!isClickable}
                onClick={e => {
                  e.stopPropagation();
                  onSelectStage?.(step.status);
                }}
                title={isHe ? step.shortHe : step.status}
                aria-label={step.status}
                className={`relative shrink-0 rounded-full border-2 transition-transform ${
                  compact ? 'w-3 h-3' : 'w-3.5 h-3.5'
                } ${
                  isClickable ? 'hover:scale-125 cursor-pointer' : 'cursor-default'
                } ${
                  isDeclined
                    ? 'bg-rose-200 border-rose-300 dark:bg-rose-900/50 dark:border-rose-700'
                    : filled
                    ? filledColor
                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 hover:border-slate-400'
                } ${isCurrent ? 'ring-2 ring-offset-1 ring-slate-900/15 dark:ring-white/25 dark:ring-offset-slate-900' : ''}`}
              />
              {idx < STEPPER_STAGES.length - 1 && (
                <div
                  className={`flex-1 h-0.5 transition-colors ${
                    !isDeclined && idx < activeIdx
                      ? lineColor
                      : 'bg-slate-200 dark:bg-slate-700'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
      {!compact && (
        <div className="flex items-center justify-between mt-1 text-[9px] font-medium text-slate-400 dark:text-slate-500">
          {STEPPER_STAGES.map((step, idx) => (
            <span
              key={step.status}
              className={`whitespace-nowrap ${
                !isDeclined && idx === activeIdx
                  ? 'text-slate-900 dark:text-white font-bold'
                  : ''
              }`}
            >
              {isHe ? step.shortHe : step.shortEn}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

interface ClubRouteGraphicProps {
  fromClub: string;
  toClub?: string;
  moveType?: DealMoveType;
  extraOffersCount?: number;
  language: Language;
}

function abbreviateClub(name: string): string {
  const clean = name.trim();
  if (!clean) return 'TBD';
  if (clean.length <= 12) return clean;
  return clean.slice(0, 11) + '…';
}

export const ClubRouteGraphic: React.FC<ClubRouteGraphicProps> = ({
  fromClub,
  toClub,
  moveType,
  extraOffersCount = 0,
  language
}) => {
  const moveLabel = moveType ? getMoveTypeLabel(moveType, language) : '';
  const hasTarget = Boolean(toClub && toClub.trim());

  return (
    <div className="flex items-center gap-2 min-w-0">
      <div className="flex flex-col items-center gap-0.5 min-w-0 max-w-[78px]">
        <ClubCrestBadge clubName={fromClub || 'Free Agent'} sizeClass="w-7 h-7" />
        <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300 truncate max-w-[76px]">
          {abbreviateClub(fromClub || 'Free Agent')}
        </span>
      </div>

      {hasTarget ? (
        <>
          <div className="flex flex-col items-center justify-center shrink-0 min-w-[44px]">
            {moveLabel && (
              <span className="text-[9px] font-semibold text-slate-400 dark:text-slate-500 whitespace-nowrap leading-none mb-0.5">
                {moveLabel}
              </span>
            )}
            <div className="flex items-center w-full">
              <div className="flex-1 h-px bg-slate-300 dark:bg-slate-600" />
              <ArrowRight className="w-3 h-3 text-slate-400 dark:text-slate-500 -ml-1 rtl:-ml-0 rtl:-mr-1 rtl:rotate-180 shrink-0" />
            </div>
          </div>

          <div className="flex flex-col items-center gap-0.5 min-w-0 max-w-[82px]">
            <div className="relative">
              <ClubCrestBadge clubName={toClub!} sizeClass="w-7 h-7" />
              {extraOffersCount > 0 && (
                <span className="absolute -top-1 -right-2 px-1 min-w-[16px] h-4 rounded-full bg-slate-900 dark:bg-gold-500 text-white dark:text-slate-950 text-[9px] font-mono font-bold flex items-center justify-center">
                  +{extraOffersCount}
                </span>
              )}
            </div>
            <span className="text-[10px] font-bold text-slate-900 dark:text-white truncate max-w-[80px]">
              {abbreviateClub(toClub!)}
            </span>
          </div>
        </>
      ) : (
        <div className="text-[10px] text-slate-400 dark:text-slate-500 italic px-1">
          {language === 'he' ? 'ללא יעד' : 'No club'}
        </div>
      )}
    </div>
  );
};

interface StageSegmentBarProps {
  counts: {
    sent: number;
    reviewing: number;
    offer: number;
    agreed: number;
    signed: number;
  };
}

export const StageSegmentBar: React.FC<StageSegmentBarProps> = ({ counts }) => {
  const total =
    counts.sent + counts.reviewing + counts.offer + counts.agreed + counts.signed;
  if (total === 0) {
    return (
      <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden" />
    );
  }
  const segments = [
    { val: counts.signed, color: 'bg-emerald-500', label: 'Signed' },
    { val: counts.agreed, color: 'bg-emerald-400', label: 'Agreed' },
    { val: counts.offer, color: 'bg-gold-500', label: 'Offer' },
    { val: counts.reviewing, color: 'bg-sky-500', label: 'Reviewing' },
    { val: counts.sent, color: 'bg-slate-300 dark:bg-slate-600', label: 'Sent' }
  ];
  return (
    <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex gap-0.5">
      {segments
        .filter(s => s.val > 0)
        .map(s => (
          <div
            key={s.label}
            style={{ width: `${(s.val / total) * 100}%` }}
            className={`${s.color} h-full transition-all`}
            title={`${s.label}: ${s.val}`}
          />
        ))}
    </div>
  );
};
