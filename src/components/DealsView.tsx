import React, { useMemo } from 'react';
import { ForeignProspect, Language, Currency } from '../types/player';
import { TRANSLATIONS } from '../translations/translations';
import { ForeignProspectsSubView } from './ForeignProspectsSubView';
import { SparklineCurve } from './DashboardVisuals';
import { DaysWaitingRing, StageSegmentBar } from './DealGraphicWidgets';
import {
  getClubOfferDaysElapsed,
  isOfferAwaitingResponse,
  getForeignProspectOfferSummary,
  formatDealMoney
} from '../utils/foreignProspectUtils';
import { Briefcase, Plus } from 'lucide-react';

interface DealsViewProps {
  foreignProspects: ForeignProspect[];
  onOpenAddDeal: () => void;
  onEditDeal: (prospect: ForeignProspect) => void;
  onUpdateDeal: (updated: ForeignProspect) => void;
  onRequestDeleteDeal: (prospect: ForeignProspect) => void;
  onApplyDealToRoster?: (deal: ForeignProspect) => void;
  language: Language;
  currency?: Currency;
}

export const DealsView: React.FC<DealsViewProps> = ({
  foreignProspects,
  onOpenAddDeal,
  onEditDeal,
  onUpdateDeal,
  onRequestDeleteDeal,
  onApplyDealToRoster,
  language,
  currency = 'EUR'
}) => {
  const t = TRANSLATIONS[language];
  const isHe = language === 'he';

  const metrics = useMemo(() => {
    let awaitingCount = 0;
    let overdueCount = 0;
    let commTotal = 0;
    let maxOverdueDays = 0;
    const stageCounts = { sent: 0, reviewing: 0, offer: 0, agreed: 0, signed: 0 };
    const commSeries: number[] = [];

    for (const fp of foreignProspects) {
      const fallbackDate = fp.updatedAt || fp.createdAt;
      const summary = getForeignProspectOfferSummary(fp, new Date(), currency);
      if (summary.estimatedCommission > 0) {
        commTotal += summary.estimatedCommission;
        commSeries.push(summary.estimatedCommission);
      }

      const pStatus = summary.primaryOffer?.status;
      if (pStatus === 'Signed') stageCounts.signed++;
      else if (pStatus === 'Terms Agreed') stageCounts.agreed++;
      else if (pStatus === 'Offer Received') stageCounts.offer++;
      else if (pStatus === 'Reviewing' || pStatus === 'Interested') stageCounts.reviewing++;
      else stageCounts.sent++;

      for (const offer of fp.clubsOfferedTo || []) {
        if (isOfferAwaitingResponse(offer)) {
          awaitingCount++;
          const d = getClubOfferDaysElapsed(offer, fallbackDate);
          if (d > maxOverdueDays) maxOverdueDays = d;
          if (d >= 8) overdueCount++;
        }
      }
    }

    // Build smooth cumulative sparkline from real commission figures (or flat line when empty)
    const sparkValues =
      commSeries.length >= 2
        ? commSeries.reduce<number[]>((acc, v) => {
            acc.push((acc[acc.length - 1] || 0) + v);
            return acc;
          }, [])
        : commTotal > 0
        ? [0, Math.round(commTotal * 0.4), Math.round(commTotal * 0.72), commTotal]
        : [0, 0, 0, 0];

    return {
      activeDeals: foreignProspects.length,
      awaitingCount,
      overdueCount,
      maxOverdueDays,
      commTotal,
      stageCounts,
      sparkValues
    };
  }, [foreignProspects, currency]);

  return (
    <div className="space-y-4">
      {/* Clean Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-gold-600 dark:text-gold-400 shrink-0">
            <Briefcase className="w-4 h-4" />
          </span>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
            {t.dealsTitle}
          </h1>
          <span className="font-mono tabular-nums text-sm font-semibold text-slate-400 dark:text-slate-500">
            {metrics.activeDeals}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenAddDeal}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-gold-600 dark:hover:bg-gold-500 text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t.addDeal}</span>
        </button>
      </div>

      {/* Slim 3-Column Graphic KPI Strip */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x rtl:md:divide-x-reverse divide-slate-100 dark:divide-slate-800 overflow-hidden">
        {/* KPI 1: Active Deals + Stage Segment Bar */}
        <div className="px-5 py-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
                {metrics.activeDeals}
              </div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                {isHe ? 'עסקאות פעילות' : 'Active deals'}
              </div>
            </div>
            <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                {metrics.stageCounts.signed}
              </span>{' '}
              {isHe ? 'נחתמו' : 'signed'}
              {' · '}
              <span className="text-gold-600 dark:text-gold-400 font-bold">
                {metrics.stageCounts.offer + metrics.stageCounts.agreed}
              </span>{' '}
              {isHe ? 'בהצעה' : 'in offer'}
            </div>
          </div>
          <StageSegmentBar counts={metrics.stageCounts} />
        </div>

        {/* KPI 2: Needs Reply / Overdue 8d+ + Radial Ring */}
        <div className="px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
              {metrics.overdueCount > 0 ? metrics.overdueCount : metrics.awaitingCount}
            </div>
            <div
              className={`text-xs font-semibold mt-1 ${
                metrics.overdueCount > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : metrics.awaitingCount > 0
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {metrics.overdueCount > 0
                ? isHe ? 'באיחור 8+ ימים' : 'Overdue 8d+'
                : metrics.awaitingCount > 0
                ? isHe ? 'ממתינות למענה' : 'Awaiting reply'
                : isHe ? 'הכל מעודכן' : 'All up to date'}
            </div>
          </div>
          <DaysWaitingRing
            days={metrics.maxOverdueDays}
            tone={metrics.overdueCount > 0 ? 'rose' : metrics.awaitingCount > 0 ? 'amber' : 'emerald'}
            size="md"
            label={metrics.awaitingCount > 0 ? `${metrics.maxOverdueDays}d` : '✓'}
          />
        </div>

        {/* KPI 3: Est. Commission Pipeline + Sparkline */}
        <div className="px-5 py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-none truncate">
              {metrics.commTotal > 0
                ? formatDealMoney(metrics.commTotal, currency, currency)
                : '—'}
            </div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              {isHe ? 'עמלה משוערת' : 'Est. commission'}
            </div>
          </div>
          <SparklineCurve
            values={metrics.sparkValues}
            strokeColor="#10b981"
            gradientId="deals-comm-spark"
            width={116}
            height={42}
            className="shrink-0"
          />
        </div>
      </div>

      <ForeignProspectsSubView
        foreignProspects={foreignProspects}
        onOpenAdd={onOpenAddDeal}
        onEdit={onEditDeal}
        onUpdateProspect={onUpdateDeal}
        onRequestDelete={onRequestDeleteDeal}
        onApplyDealToRoster={onApplyDealToRoster}
        language={language}
        currency={currency}
      />
    </div>
  );
};
