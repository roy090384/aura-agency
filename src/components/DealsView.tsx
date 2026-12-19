import React, { useMemo } from 'react';
import { ForeignProspect, Language, Currency } from '../types/player';
import { TRANSLATIONS } from '../translations/translations';
import { ForeignProspectsSubView } from './ForeignProspectsSubView';
import {
  getClubOfferDaysElapsed,
  isOfferAwaitingResponse
} from '../utils/foreignProspectUtils';
import { Briefcase, Plus } from 'lucide-react';

interface DealsViewProps {
  foreignProspects: ForeignProspect[];
  onOpenAddDeal: () => void;
  onEditDeal: (prospect: ForeignProspect) => void;
  onUpdateDeal: (updated: ForeignProspect) => void;
  onRequestDeleteDeal: (prospect: ForeignProspect) => void;
  language: Language;
  currency?: Currency;
}

export const DealsView: React.FC<DealsViewProps> = ({
  foreignProspects,
  onOpenAddDeal,
  onEditDeal,
  onUpdateDeal,
  onRequestDeleteDeal,
  language,
  currency = 'EUR'
}) => {
  const t = TRANSLATIONS[language];
  const isHe = language === 'he';

  const { totalPitches, awaitingCount, overdueCount } = useMemo(() => {
    let pitches = 0;
    let awaiting = 0;
    let overdue = 0;
    for (const fp of foreignProspects) {
      const fallbackDate = fp.updatedAt || fp.createdAt;
      for (const offer of fp.clubsOfferedTo || []) {
        pitches++;
        if (isOfferAwaitingResponse(offer)) {
          awaiting++;
          if (getClubOfferDaysElapsed(offer, fallbackDate) >= 8) {
            overdue++;
          }
        }
      }
    }
    return { totalPitches: pitches, awaitingCount: awaiting, overdueCount: overdue };
  }, [foreignProspects]);

  return (
    <div className="space-y-4">
      {/* Deals Command Header */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-gold-600 dark:text-gold-400 shrink-0">
              <Briefcase className="w-4 h-4" />
            </span>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t.dealsTitle}
            </h1>
            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-[11px] font-semibold font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {foreignProspects.length}
            </span>
          </div>

          {/* Unboxed Live Telemetry */}
          <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>{t.dealsSubtitle}</span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                {totalPitches}
              </strong>{' '}
              {isHe ? 'הצעות לקבוצות' : 'club pitches'}
            </span>
            {awaitingCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 dark:text-amber-400 font-medium">
                  <strong className="font-mono tabular-nums">{awaitingCount}</strong>{' '}
                  {isHe ? 'ממתינות למענה מועדון' : 'awaiting club reply'}
                </span>
              </>
            )}
            {overdueCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-rose-600 dark:text-rose-400 font-semibold">
                  <strong className="font-mono tabular-nums">{overdueCount}</strong>{' '}
                  {isHe ? 'באיחור 8+ ימים' : '8d+ overdue'}
                </span>
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddDeal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-gold-600 dark:hover:bg-gold-500 text-white transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t.addDeal}</span>
        </button>
      </div>

      <ForeignProspectsSubView
        foreignProspects={foreignProspects}
        onOpenAdd={onOpenAddDeal}
        onEdit={onEditDeal}
        onUpdateProspect={onUpdateDeal}
        onRequestDelete={onRequestDeleteDeal}
        language={language}
        currency={currency}
      />
    </div>
  );
};
