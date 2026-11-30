import React from 'react';
import {
  ShieldAlert,
  Clock,
  CheckCircle2,
  Lock,
  Calendar,
  AlertTriangle,
  Users
} from 'lucide-react';
import { Language } from '../types/player';
import { FemaleMinorTransferEligibilityResult } from '../utils/trainingCompensation';

interface FemaleMinorEligibilityCardProps {
  result: FemaleMinorTransferEligibilityResult;
  language?: Language;
  variant?: 'compact' | 'full';
  showQuotaAlert?: boolean;
}

export const FemaleMinorEligibilityCard: React.FC<FemaleMinorEligibilityCardProps> = ({
  result,
  language = 'he',
  variant = 'full',
  showQuotaAlert = true
}) => {
  const isHe = language === 'he';

  // Only show compact badge for Minors (<17)
  if (!result.isMinor && variant === 'compact') {
    return null;
  }

  const getVisualTone = () => {
    if (!result.isMinor) {
      return {
        container:
          'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40',
        titleText: 'text-slate-900 dark:text-white',
        statusBadge:
          'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300',
        Icon: CheckCircle2,
        iconColor: 'text-slate-500 dark:text-slate-400'
      };
    }
    if (result.ruleCode === 'ACTIVE_TRAINING_AGREEMENT') {
      return {
        container:
          'border-amber-200 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/25',
        titleText: 'text-amber-950 dark:text-amber-200',
        statusBadge:
          'border-amber-300 dark:border-amber-700 bg-amber-100/80 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200',
        Icon: Lock,
        iconColor: 'text-amber-600 dark:text-amber-400'
      };
    }
    if (
      result.ruleCode === 'UNDER_15_ANYTIME_14D' ||
      result.ruleCode === 'AGE_15_17_OFFSEASON_14D' ||
      result.ruleCode === 'AGE_15_17_MIDSEASON_10D'
    ) {
      return {
        container:
          'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/60 dark:bg-emerald-950/25',
        titleText: 'text-emerald-950 dark:text-emerald-100',
        statusBadge:
          'border-emerald-300 dark:border-emerald-700 bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200',
        Icon: CheckCircle2,
        iconColor: 'text-emerald-600 dark:text-emerald-400'
      };
    }
    return {
      container:
        'border-blue-200 dark:border-blue-800/70 bg-blue-50/50 dark:bg-blue-950/25',
      titleText: 'text-blue-950 dark:text-blue-100',
      statusBadge:
        'border-blue-200 dark:border-blue-800 bg-blue-100/70 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200',
      Icon: Clock,
      iconColor: 'text-blue-600 dark:text-blue-400'
    };
  };

  const tone = getVisualTone();
  const StatusIcon = tone.Icon;

  if (variant === 'compact') {
    const label = isHe ? result.badgeLabelHe : result.badgeLabelEn;
    const summary = isHe ? result.timelineSummaryHe : result.timelineSummaryEn;
    return (
      <div
        className={`mt-1.5 px-2 py-1 rounded-md border text-[10px] font-semibold flex items-center gap-1.5 ${tone.statusBadge}`}
        title={summary}
      >
        <StatusIcon className={`w-3 h-3 shrink-0 ${tone.iconColor}`} />
        <span className="truncate">{label}</span>
        {result.eligibleRegistrationDate && (
          <span className="font-mono-tabular opacity-85 shrink-0">
            · {result.eligibleRegistrationDate}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      dir={isHe ? 'rtl' : 'ltr'}
      className={`rounded-xl border p-4 space-y-3 ${tone.container}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <StatusIcon className={`w-4 h-4 shrink-0 ${tone.iconColor}`} />
          <div>
            <h4 className={`text-xs sm:text-sm font-bold ${tone.titleText}`}>
              {isHe
                ? 'זכאות ולוחות זמנים להעברת קטינה (מתחת לגיל 17)'
                : 'Minor Transfer Eligibility & Timeline (Under 17)'}
            </h4>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {isHe
                ? `גיל מוערך במועד היעד: ${result.ageAtTarget ?? '-'} · תקנון נשים (ספט׳ 2026)`
                : `Age at target date: ${result.ageAtTarget ?? '-'} · IFA Women's Regs (Sep 2026)`}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-bold ${tone.statusBadge}`}
        >
          <span>{isHe ? result.badgeLabelHe : result.badgeLabelEn}</span>
        </span>
      </div>

      {/* Main Timeline Explanation */}
      <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
        {isHe ? result.timelineSummaryHe : result.timelineSummaryEn}
      </p>

      {/* Key Timeline Dates Row */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/60 text-[11px] text-slate-700 dark:text-slate-300">
        {result.waitingPeriodDays !== null && (
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>
              {isHe ? 'תקופת המתנה:' : 'Waiting Period:'}{' '}
              <strong className="font-mono-tabular">
                {result.waitingPeriodDays} {isHe ? 'ימים' : 'days'}
              </strong>
            </span>
          </div>
        )}

        {result.eligibleRegistrationDate && (
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {isHe ? 'מועד זכאות לרישום:' : 'Eligible Registration Date:'}{' '}
              <strong className="font-mono-tabular text-emerald-700 dark:text-emerald-300">
                {result.eligibleRegistrationDate}
              </strong>
            </span>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span>
            {isHe
              ? `פגרת הרישום (${result.offSeasonWindow.year}):`
              : `Off-Season (${result.offSeasonWindow.year}):`}{' '}
            <strong className="font-mono-tabular">
              {result.offSeasonWindow.startIso} – {result.offSeasonWindow.endIso}
            </strong>
            {(result.offSeasonWindow.wasStartShifted || result.offSeasonWindow.wasEndShifted) && (
              <span className="text-slate-500 dark:text-slate-400 mr-1 ml-1">
                ({isHe ? 'נדחה ליום א׳' : 'Sunday-adjusted'})
              </span>
            )}
          </span>
        </div>
      </div>

      {/* 3-Year Max Contract Length Warning for Under 18 */}
      {result.trainingAgreementOver3YearsWarning && (
        <div className="p-2.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 text-[11px] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <span>
            {isHe
              ? 'התראת חריגה מתקנון: תוקף הסכם הכשרה לשחקנית מתחת לגיל 18 מוגבל ל-3 שנים לכל היותר.'
              : 'Regulation Warning: Maximum Training Agreement duration for players under 18 is 3 years.'}
          </span>
        </div>
      )}

      {/* Transfer Quotas Alert */}
      {showQuotaAlert && result.isMinor && (
        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/70 text-[11px] text-slate-700 dark:text-slate-300 flex items-start gap-2">
          <Users className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <strong className="text-slate-900 dark:text-white">
              {isHe ? 'מכסות העברה עונתיות לקבוצה קולטת: ' : 'Transfer Quotas Alert: '}
            </strong>
            <span>{isHe ? result.quotaReminderHe : result.quotaReminderEn}</span>
          </div>
        </div>
      )}
    </div>
  );
};
