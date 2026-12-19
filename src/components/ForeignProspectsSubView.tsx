import React, { useState, useMemo, useEffect } from 'react';
import {
  ForeignProspect,
  ForeignNegotiationStatus,
  ClubOfferStatus,
  WindowRelevance,
  Currency,
  Language
} from '../types/player';
import { POSITION_TRANSLATIONS, MALE_POSITION_TRANSLATIONS } from '../translations/translations';
import { isEuCountry } from '../data/countries';
import {
  TARGET_MARKET_OPTIONS,
  FOREIGN_STATUS_OPTIONS,
  OFFER_STATUS_OPTIONS
} from './ForeignProspectModal';
import {
  WINDOW_RELEVANCE_OPTIONS,
  getWindowRelevanceMeta,
  getWindowRelevanceLabel,
  getClubOfferDaysElapsed,
  isOfferAwaitingResponse,
  getClubOfferCounterStyle,
  getForeignProspectOfferSummary
} from '../utils/foreignProspectUtils';
import { RecruitmentBriefingDrawer } from './RecruitmentBriefingDrawer';
import {
  Globe,
  Plus,
  Search,
  Edit,
  Trash2,
  ExternalLink,
  Clock,
  LayoutList,
  Table2,
  ChevronRight
} from 'lucide-react';

interface ForeignProspectsSubViewProps {
  foreignProspects: ForeignProspect[];
  onOpenAdd: () => void;
  onEdit: (prospect: ForeignProspect) => void;
  onUpdateProspect: (updated: ForeignProspect) => void;
  onRequestDelete: (prospect: ForeignProspect) => void;
  language: Language;
  currency?: Currency;
}

const getOfferStatusBadgeClass = (status: ClubOfferStatus) => {
  switch (status) {
    case 'Interested':
      return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    case 'Reviewing':
      return 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    case 'Declined':
      return 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';
    case 'Sent':
    default:
      return 'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800';
  }
};

const getNegotiationBadgeClass = (status: ForeignNegotiationStatus) => {
  switch (status) {
    case 'Signed with Agency':
      return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    case 'Offered to Clubs':
      return 'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800';
    case 'Representation Mandate Sent':
      return 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    default:
      return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
  }
};

export const ForeignProspectsSubView: React.FC<ForeignProspectsSubViewProps> = ({
  foreignProspects,
  onOpenAdd,
  onEdit,
  onUpdateProspect,
  onRequestDelete,
  language,
  currency = 'EUR'
}) => {
  const isHe = language === 'he';

  const [searchQuery, setSearchQuery] = useState('');
  const [windowFilter, setWindowFilter] = useState<'ALL' | WindowRelevance>('ALL');
  const [marketFilter, setMarketFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [offeredClubFilter, setOfferedClubFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'stalled' | 'recent' | 'name'>('stalled');
  const [viewMode, setViewMode] = useState<'split' | 'table'>('split');

  const [selectedId, setSelectedId] = useState<string>('');
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState<boolean>(false);

  // Distinct clubs offered across all foreign prospects for filtering
  const allOfferedClubs = useMemo(() => {
    const set = new Set<string>();
    foreignProspects.forEach(p => {
      (p.clubsOfferedTo || []).forEach(c => {
        if (c.clubName.trim()) set.add(c.clubName.trim());
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [foreignProspects]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = foreignProspects.filter(p => {
      const effectiveWindow: WindowRelevance = p.windowRelevance || 'Immediate';
      if (windowFilter !== 'ALL' && effectiveWindow !== windowFilter) {
        return false;
      }
      if (marketFilter !== 'ALL' && !(p.targetMarkets || []).includes(marketFilter as any)) {
        return false;
      }
      if (statusFilter !== 'ALL' && p.negotiationStatus !== statusFilter) {
        return false;
      }
      if (
        offeredClubFilter !== 'ALL' &&
        !(p.clubsOfferedTo || []).some(c => c.clubName.trim() === offeredClubFilter)
      ) {
        return false;
      }
      if (q) {
        const offeredStr = (p.clubsOfferedTo || []).map(c => c.clubName).join(' ').toLowerCase();
        const match =
          p.fullName.toLowerCase().includes(q) ||
          p.nationalityPassport.toLowerCase().includes(q) ||
          (p.passportCategory || '').toLowerCase().includes(q) ||
          p.currentClub.toLowerCase().includes(q) ||
          p.currentLeague.toLowerCase().includes(q) ||
          p.primaryPosition.toLowerCase().includes(q) ||
          (p.secondaryPosition || '').toLowerCase().includes(q) ||
          offeredStr.includes(q) ||
          (p.agentNotes || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'stalled') {
        const sumA = getForeignProspectOfferSummary(a);
        const sumB = getForeignProspectOfferSummary(b);
        if (sumB.maxDays !== sumA.maxDays) return sumB.maxDays - sumA.maxDays;
        if (sumB.awaitingCount !== sumA.awaitingCount) {
          return sumB.awaitingCount - sumA.awaitingCount;
        }
        return a.fullName.localeCompare(b.fullName);
      }
      if (sortBy === 'name') {
        return a.fullName.localeCompare(b.fullName);
      }
      return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
    });
  }, [
    foreignProspects,
    windowFilter,
    searchQuery,
    marketFilter,
    statusFilter,
    offeredClubFilter,
    sortBy
  ]);

  // Keep selectedId synced with filtered list
  useEffect(() => {
    if (filtered.length === 0) {
      if (selectedId) setSelectedId('');
      return;
    }
    if (!filtered.some(p => p.id === selectedId)) {
      setSelectedId(filtered[0].id);
    }
  }, [filtered, selectedId]);

  const selectedIndex = useMemo(
    () => filtered.findIndex(p => p.id === selectedId),
    [filtered, selectedId]
  );
  const selectedProspect =
    selectedIndex >= 0 ? filtered[selectedIndex] : filtered[0] || null;

  // Compact unboxed summary counts
  const { totalPitches, awaitingClubsTotal, overdueClubsCount } = useMemo(() => {
    let pitches = 0;
    let awaiting = 0;
    let overdue = 0;
    for (const p of filtered) {
      const fallbackDate = p.updatedAt || p.createdAt;
      for (const offer of p.clubsOfferedTo || []) {
        pitches++;
        if (isOfferAwaitingResponse(offer)) {
          awaiting++;
          if (getClubOfferDaysElapsed(offer, fallbackDate) >= 8) {
            overdue++;
          }
        }
      }
    }
    return {
      totalPitches: pitches,
      awaitingClubsTotal: awaiting,
      overdueClubsCount: overdue
    };
  }, [filtered]);

  const handleQuickNegotiationStatusChange = (
    prospect: ForeignProspect,
    nextStatus: ForeignNegotiationStatus
  ) => {
    const today = new Date().toISOString().split('T')[0];
    const statusChanged = nextStatus !== prospect.negotiationStatus;
    onUpdateProspect({
      ...prospect,
      negotiationStatus: nextStatus,
      updatedAt: today,
      statusUpdatedAt: statusChanged
        ? today
        : prospect.statusUpdatedAt || prospect.updatedAt || prospect.createdAt
    });
  };

  const getMarketLabel = (val: string) => {
    const found = TARGET_MARKET_OPTIONS.find(m => m.value === val);
    return found ? (isHe ? found.he : found.en) : val;
  };

  const getOfferStatusLabel = (val: ClubOfferStatus) => {
    const found = OFFER_STATUS_OPTIONS.find(o => o.value === val);
    return found ? (isHe ? found.he : found.en) : val;
  };

  return (
    <div className="space-y-4">
      {/* Compact Unified Filter & Window Relevance Strip */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Window Relevance Segmented Tabs */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/70 dark:border-slate-700/70 self-start">
            <button
              type="button"
              onClick={() => setWindowFilter('ALL')}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                windowFilter === 'ALL'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {isHe ? `כל החלונות (${foreignProspects.length})` : `All Windows (${foreignProspects.length})`}
            </button>
            {WINDOW_RELEVANCE_OPTIONS.map(opt => {
              const active = windowFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setWindowFilter(opt.value)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {isHe ? opt.shortHe : opt.shortEn}
                </button>
              );
            })}
          </div>

          {/* Right: Search + View Mode */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 rtl:left-auto rtl:right-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={
                  isHe
                    ? 'חיפוש שם, דרכון, קבוצה מוצעת...'
                    : 'Search player, passport, club...'
                }
                className="w-full pl-8 pr-3 rtl:pl-3 rtl:pr-8 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/70 dark:border-slate-700/70 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'split'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>{isHe ? 'מפוצלת' : 'Split'}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>{isHe ? 'טבלה' : 'Table'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Secondary Compact Filter & Unboxed Telemetry Line */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={marketFilter}
              onChange={e => setMarketFilter(e.target.value)}
              aria-label="Target market filter"
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium text-xs"
            >
              <option value="ALL">{isHe ? 'כל השווקים' : 'All Markets'}</option>
              {TARGET_MARKET_OPTIONS.map(m => (
                <option key={m.value} value={m.value}>
                  {isHe ? m.he : m.en}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              aria-label="Negotiation status filter"
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium text-xs"
            >
              <option value="ALL">{isHe ? 'כל הסטטוסים' : 'All Stages'}</option>
              {FOREIGN_STATUS_OPTIONS.map(s => (
                <option key={s.value} value={s.value}>
                  {isHe ? s.he : s.en}
                </option>
              ))}
            </select>

            <select
              value={offeredClubFilter}
              onChange={e => setOfferedClubFilter(e.target.value)}
              aria-label="Offered club filter"
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium text-xs max-w-[180px]"
            >
              <option value="ALL">{isHe ? 'כל הקבוצות שהוצעו' : 'All Offered Clubs'}</option>
              {allOfferedClubs.map(club => (
                <option key={club} value={club}>
                  {club}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as 'stalled' | 'recent' | 'name')}
              aria-label="Sort foreign prospects"
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium text-xs"
            >
              <option value="stalled">
                {isHe ? 'מיון: הכי הרבה זמן ללא מענה' : 'Sort: Longest No Response'}
              </option>
              <option value="recent">{isHe ? 'מיון: עודכן לאחרונה' : 'Sort: Recently Updated'}</option>
              <option value="name">{isHe ? 'מיון: שם' : 'Sort: Name'}</option>
            </select>
          </div>

          {/* Unboxed Inline Operational Counters */}
          <div className="flex items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
            <span>
              <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                {totalPitches}
              </strong>{' '}
              {isHe ? 'הצעות לקבוצות' : 'club pitches'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono tabular-nums text-amber-600 dark:text-amber-400">
                {awaitingClubsTotal}
              </strong>{' '}
              {isHe ? 'ממתינות לתשובה' : 'awaiting reply'}
            </span>
            {overdueClubsCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-rose-600 dark:text-rose-400 font-semibold">
                  <strong className="font-mono tabular-nums">{overdueClubsCount}</strong>{' '}
                  {isHe ? 'באיחור 8+ ימים' : 'overdue 8d+'}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
          <Globe className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            {foreignProspects.length === 0
              ? isHe
                ? 'אין עדיין שחקנים זרים במעקב'
                : 'No foreign placements yet'
              : isHe
              ? 'לא נמצאו תוצאות התואמות לסינון'
              : 'No matching foreign prospects found'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-4">
            {isHe
              ? 'הוסף שחקנים זרים למעקב, בחר חלון העברות רלוונטי ותעד אילו קבוצות קיבלו הצעה.'
              : 'Add international players, tag transfer window relevance, and track club pitches with per-club response timers.'}
          </p>
          {foreignProspects.length === 0 ? (
            <button
              type="button"
              onClick={onOpenAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white"
            >
              <Plus className="w-4 h-4" />
              <span>{isHe ? 'הוסף שחקן/ית זר/ה' : 'Add Foreign Prospect'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setWindowFilter('ALL');
                setMarketFilter('ALL');
                setStatusFilter('ALL');
                setOfferedClubFilter('ALL');
              }}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
            >
              {isHe ? 'אפס סינון' : 'Reset Filters'}
            </button>
          )}
        </div>
      ) : viewMode === 'table' ? (
        /* CLEAN EXECUTIVE TABLE VIEW WITH PER-CLUB COUNTERS */
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left rtl:text-right">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-semibold">{isHe ? 'שחקן/ית' : 'Player'}</th>
                  <th className="py-3 px-4 font-semibold">{isHe ? 'דרכון' : 'Passport'}</th>
                  <th className="py-3 px-4 font-semibold">{isHe ? 'רלוונטיות חלון' : 'Window'}</th>
                  <th className="py-3 px-4 font-semibold">{isHe ? 'שוק יעד' : 'Target Market'}</th>
                  <th className="py-3 px-4 font-semibold">{isHe ? 'סטטוס' : 'Stage'}</th>
                  <th className="py-3 px-4 font-semibold">{isHe ? 'קבוצות והמתנה למענה' : 'Clubs Offered & Days'}</th>
                  <th className="py-3 px-4 font-semibold text-right rtl:text-left">{isHe ? 'פעולות' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map(p => {
                  const isMale = p.gender === 'Male';
                  const posMap = isMale ? MALE_POSITION_TRANSLATIONS : POSITION_TRANSLATIONS;
                  const winMeta = getWindowRelevanceMeta(p.windowRelevance);
                  const fallbackDate = p.updatedAt || p.createdAt;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(p.id);
                            setViewMode('split');
                          }}
                          className="font-bold text-slate-900 dark:text-white hover:text-emerald-700 dark:hover:text-emerald-400 text-left rtl:text-right block"
                        >
                          {p.fullName}
                        </button>
                        <div className="text-[11px] text-slate-500">
                          {posMap[language][p.primaryPosition as keyof typeof POSITION_TRANSLATIONS['en']] ||
                            p.primaryPosition}{' '}
                          · {p.age} {isHe ? 'ש׳' : 'y/o'} · {p.currentClub}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {p.nationalityPassport}
                        </div>
                        {(isEuCountry(p.nationalityPassport) || p.passportCategory === 'EU Passport') && (
                          <span className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                            EU Passport
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap ${winMeta.badgeClass}`}>
                          {getWindowRelevanceLabel(p.windowRelevance, language, true)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[11px] text-slate-700 dark:text-slate-300">
                        {(p.targetMarkets || []).map(getMarketLabel).join(' · ')}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={p.negotiationStatus}
                          onChange={e =>
                            handleQuickNegotiationStatusChange(
                              p,
                              e.target.value as ForeignNegotiationStatus
                            )
                          }
                          className={`px-2 py-1 text-[11px] font-semibold rounded-md border ${getNegotiationBadgeClass(
                            p.negotiationStatus
                          )}`}
                        >
                          {FOREIGN_STATUS_OPTIONS.map(s => (
                            <option key={s.value} value={s.value}>
                              {isHe ? s.he : s.en}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        {(p.clubsOfferedTo || []).length > 0 ? (
                          <div className="space-y-1">
                            {p.clubsOfferedTo.map(o => {
                              const days = getClubOfferDaysElapsed(o, fallbackDate);
                              const awaiting = isOfferAwaitingResponse(o);
                              return (
                                <div key={o.id} className="flex items-center justify-between gap-2 text-[11px]">
                                  <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                                    {o.clubName}
                                  </span>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {awaiting && (
                                      <span className={`px-1.5 py-0.5 rounded border font-mono tabular-nums text-[10px] font-bold ${getClubOfferCounterStyle(days)}`}>
                                        {days}d
                                      </span>
                                    )}
                                    <span
                                      className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${getOfferStatusBadgeClass(
                                        o.status
                                      )}`}
                                    >
                                      {getOfferStatusLabel(o.status)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">
                            {isHe ? 'טרם הוצעה' : 'None yet'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right rtl:text-left whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {p.profileLink && (
                            <a
                              href={p.profileLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded-md"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => onEdit(p)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDelete(p)}
                            className="p-1.5 text-rose-500 hover:text-rose-700 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* OPTION 1: SPLIT MASTER-DETAIL PLACEMENT INSPECTOR */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Prospect List (58% / 7 cols) */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map(p => {
              const isSelected = selectedProspect?.id === p.id;
              const isMale = p.gender === 'Male';
              const posMap = isMale ? MALE_POSITION_TRANSLATIONS : POSITION_TRANSLATIONS;
              const posLabel =
                posMap[language][p.primaryPosition as keyof typeof POSITION_TRANSLATIONS['en']] ||
                p.primaryPosition;
              const winMeta = getWindowRelevanceMeta(p.windowRelevance);
              const offerSummary = getForeignProspectOfferSummary(p);
              const isEu =
                isEuCountry(p.nationalityPassport) || p.passportCategory === 'EU Passport';
              const initials = p.fullName
                .split(' ')
                .map(s => s[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();

              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(p.id);
                    setIsMobileDrawerOpen(true);
                  }}
                  className={`w-full px-4 py-3.5 text-left rtl:text-right flex items-center justify-between gap-3 transition-colors ${
                    isSelected
                      ? 'bg-slate-50 dark:bg-slate-800/80 ring-1 ring-inset ring-gold-400/50'
                      : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border ${
                        isSelected
                          ? 'bg-[#0F172A] text-gold-300 border-gold-500/40'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {initials}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {p.fullName}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-md border text-[10px] font-semibold whitespace-nowrap ${winMeta.badgeClass}`}
                        >
                          {getWindowRelevanceLabel(p.windowRelevance, language, true)}
                        </span>
                      </div>

                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
                        <span>{posLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{p.age}</span>
                        <span aria-hidden="true">·</span>
                        <span>{p.nationalityPassport}</span>
                        {isEu && <span className="text-indigo-600 dark:text-indigo-400 font-semibold">(EU)</span>}
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{p.currentClub}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right Side: Per-Club No-Response Summary + Chevron */}
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right rtl:text-left">
                      {offerSummary.awaitingCount > 0 ? (
                        <div
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-mono tabular-nums font-bold whitespace-nowrap ${getClubOfferCounterStyle(
                            offerSummary.maxDays
                          )}`}
                        >
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>
                            {offerSummary.awaitingCount}{' '}
                            {isHe ? 'ממתינות' : offerSummary.awaitingCount === 1 ? 'club' : 'clubs'}{' '}
                            · max {offerSummary.maxDays}d
                          </span>
                        </div>
                      ) : offerSummary.interestedCount > 0 ? (
                        <span className="inline-block px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold whitespace-nowrap">
                          {offerSummary.interestedCount} {isHe ? 'מעוניינות' : 'interested'}
                        </span>
                      ) : offerSummary.totalOffers > 0 ? (
                        <span className="text-[11px] text-slate-400 font-medium whitespace-nowrap">
                          {offerSummary.totalOffers} {isHe ? 'הצעות' : 'closed'}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400 whitespace-nowrap">
                          {isHe ? 'ללא הצעות' : 'No offers'}
                        </span>
                      )}

                      <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 truncate max-w-[140px]">
                        {p.negotiationStatus}
                      </div>
                    </div>

                    <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 rtl:rotate-180 shrink-0" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Column: Docked Deal & Placement Briefing (Desktop sticky) */}
          <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-20">
            <RecruitmentBriefingDrawer
              item={selectedProspect ? { kind: 'foreign', data: selectedProspect } : null}
              currentIndex={selectedIndex >= 0 ? selectedIndex : 0}
              totalCount={filtered.length}
              onPrevious={() => {
                if (filtered.length <= 1) return;
                const prevIdx = selectedIndex <= 0 ? filtered.length - 1 : selectedIndex - 1;
                setSelectedId(filtered[prevIdx].id);
              }}
              onNext={() => {
                if (filtered.length <= 1) return;
                const nextIdx = selectedIndex >= filtered.length - 1 ? 0 : selectedIndex + 1;
                setSelectedId(filtered[nextIdx].id);
              }}
              onEditForeignProspect={onEdit}
              onUpdateForeignProspect={onUpdateProspect}
              onRequestDeleteForeignProspect={onRequestDelete}
              language={language}
              currency={currency}
            />
          </div>

          {/* Mobile Slide-Over Briefing Drawer */}
          {isMobileDrawerOpen && selectedProspect && (
            <div className="fixed inset-0 z-50 lg:hidden flex justify-end bg-slate-950/60 backdrop-blur-xs">
              <div className="w-full max-w-md h-full overflow-y-auto bg-white dark:bg-slate-900 p-3">
                <RecruitmentBriefingDrawer
                  item={{ kind: 'foreign', data: selectedProspect }}
                  currentIndex={selectedIndex >= 0 ? selectedIndex : 0}
                  totalCount={filtered.length}
                  onPrevious={() => {
                    if (filtered.length <= 1) return;
                    const prevIdx = selectedIndex <= 0 ? filtered.length - 1 : selectedIndex - 1;
                    setSelectedId(filtered[prevIdx].id);
                  }}
                  onNext={() => {
                    if (filtered.length <= 1) return;
                    const nextIdx = selectedIndex >= filtered.length - 1 ? 0 : selectedIndex + 1;
                    setSelectedId(filtered[nextIdx].id);
                  }}
                  onCloseMobileDrawer={() => setIsMobileDrawerOpen(false)}
                  onEditForeignProspect={onEdit}
                  onUpdateForeignProspect={onUpdateProspect}
                  onRequestDeleteForeignProspect={onRequestDelete}
                  language={language}
                  currency={currency}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
