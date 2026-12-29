import React, { useState, useMemo, useEffect } from 'react';
import {
  ForeignProspect,
  ClubOfferStatus,
  DealType,
  WindowRelevance,
  Currency,
  Language
} from '../types/player';
import { CURRENCY_SYMBOLS } from '../utils/currency';
import {
  TARGET_MARKET_OPTIONS,
  OFFER_STATUS_OPTIONS
} from './ForeignProspectModal';
import {
  DEAL_TYPE_OPTIONS,
  WINDOW_RELEVANCE_OPTIONS,
  getDealType,
  getDealTypeMeta,
  getClubOfferDaysElapsed,
  isOfferAwaitingResponse,
  getForeignProspectOfferSummary,
  getBestOfferBySalaryId,
  estimateOfferCommission,
  formatDealMoney,
  getMoveTypeLabel
} from '../utils/foreignProspectUtils';
import { PlayerAvatarCircle } from './DashboardVisuals';
import {
  ClubRouteGraphic,
  DaysWaitingRing,
  DealStageStepper
} from './DealGraphicWidgets';
import { DealQuickUpdatePanel } from './DealQuickUpdatePanel';
import {
  Globe,
  Plus,
  Search,
  Edit,
  Trash2,
  LayoutList,
  Table2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  CheckCircle2,
  UserPlus,
  RefreshCw
} from 'lucide-react';

interface ForeignProspectsSubViewProps {
  foreignProspects: ForeignProspect[];
  onOpenAdd: () => void;
  onEdit: (prospect: ForeignProspect) => void;
  onUpdateProspect: (updated: ForeignProspect) => void;
  onRequestDelete: (prospect: ForeignProspect) => void;
  onApplyDealToRoster?: (deal: ForeignProspect) => void;
  language: Language;
  currency?: Currency;
}

const getOfferStatusPillClass = (status: ClubOfferStatus) => {
  switch (status) {
    case 'Signed':
      return 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800';
    case 'Terms Agreed':
      return 'text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-200/80 dark:border-emerald-800/80';
    case 'Offer Received':
      return 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800';
    case 'Interested':
    case 'Reviewing':
      return 'text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800';
    case 'Declined':
      return 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800';
    case 'Sent':
    default:
      return 'text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700';
  }
};

function formatCompactMoney(amount: number, symbol: string): string {
  if (amount >= 1000) {
    const k = amount / 1000;
    return `${symbol}${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}k`;
  }
  return `${symbol}${amount.toLocaleString('en-US')}`;
}

export const ForeignProspectsSubView: React.FC<ForeignProspectsSubViewProps> = ({
  foreignProspects,
  onOpenAdd,
  onEdit,
  onUpdateProspect,
  onRequestDelete,
  onApplyDealToRoster,
  language,
  currency = 'EUR'
}) => {
  const isHe = language === 'he';

  const [dealTypeFilter, setDealTypeFilter] = useState<'ALL' | DealType>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [windowFilter, setWindowFilter] = useState<'ALL' | WindowRelevance>('ALL');
  const [marketFilter, setMarketFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'action' | 'commission' | 'recent' | 'name'>('action');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const [selectedId, setSelectedId] = useState<string>('');
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState<boolean>(false);
  const [expandedDealIds, setExpandedDealIds] = useState<Record<string, boolean>>({});
  const [openAddOfferSignal, setOpenAddOfferSignal] = useState(0);

  const dealTypeCounts = useMemo(() => {
    const counts = { ALL: foreignProspects.length, inbound: 0, client_move: 0, renewal: 0 };
    for (const p of foreignProspects) counts[getDealType(p)]++;
    return counts;
  }, [foreignProspects]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = foreignProspects.filter(p => {
      if (dealTypeFilter !== 'ALL' && getDealType(p) !== dealTypeFilter) return false;
      const effectiveWindow: WindowRelevance = p.windowRelevance || 'Immediate';
      if (windowFilter !== 'ALL' && effectiveWindow !== windowFilter) return false;
      if (marketFilter !== 'ALL' && !(p.targetMarkets || []).includes(marketFilter as any)) return false;
      if (q) {
        const offeredStr = (p.clubsOfferedTo || []).map(c => c.clubName).join(' ').toLowerCase();
        const match =
          p.fullName.toLowerCase().includes(q) ||
          p.nationalityPassport.toLowerCase().includes(q) ||
          p.currentClub.toLowerCase().includes(q) ||
          p.primaryPosition.toLowerCase().includes(q) ||
          offeredStr.includes(q);
        if (!match) return false;
      }
      return true;
    });

    const now = new Date();
    return [...list].sort((a, b) => {
      if (sortBy === 'commission') {
        const commA = getForeignProspectOfferSummary(a, now, currency).estimatedCommission;
        const commB = getForeignProspectOfferSummary(b, now, currency).estimatedCommission;
        if (commB !== commA) return commB - commA;
        return a.fullName.localeCompare(b.fullName);
      }
      if (sortBy === 'name') return a.fullName.localeCompare(b.fullName);
      if (sortBy === 'recent') {
        return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
      }
      // action priority: longest awaiting days first
      const sumA = getForeignProspectOfferSummary(a, now, currency);
      const sumB = getForeignProspectOfferSummary(b, now, currency);
      if (sumB.maxDays !== sumA.maxDays) return sumB.maxDays - sumA.maxDays;
      return a.fullName.localeCompare(b.fullName);
    });
  }, [foreignProspects, dealTypeFilter, windowFilter, marketFilter, searchQuery, sortBy, currency]);

  // Action-Grouped Sections
  const groupedDeals = useMemo(() => {
    const now = new Date();
    const followUp: ForeignProspect[] = [];
    const active: ForeignProspect[] = [];
    const signed: ForeignProspect[] = [];

    for (const p of filtered) {
      const sum = getForeignProspectOfferSummary(p, now, currency);
      if (sum.hasSigned) {
        signed.push(p);
      } else if (sum.awaitingCount > 0 && sum.maxDays >= 4) {
        followUp.push(p);
      } else {
        active.push(p);
      }
    }

    return [
      {
        key: 'follow_up',
        labelEn: 'Needs Follow-Up',
        labelHe: 'דורש פולואפ',
        dotClass: 'bg-rose-500',
        items: followUp
      },
      {
        key: 'active',
        labelEn: 'Active Negotiations',
        labelHe: 'במשא ומתן פעיל',
        dotClass: 'bg-gold-500',
        items: active
      },
      {
        key: 'signed',
        labelEn: 'Signed — Sync to Roster',
        labelHe: 'נחתם — סנכרון לסגל',
        dotClass: 'bg-emerald-500',
        items: signed
      }
    ].filter(g => g.items.length > 0);
  }, [filtered, currency]);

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
  const selectedProspect = selectedIndex >= 0 ? filtered[selectedIndex] : filtered[0] || null;

  const handleStepClick = (deal: ForeignProspect, nextStatus: ClubOfferStatus) => {
    const summary = getForeignProspectOfferSummary(deal, new Date(), currency);
    const primary = summary.primaryOffer;
    if (!primary) {
      setSelectedId(deal.id);
      setOpenAddOfferSignal(s => s + 1);
      setIsMobileDrawerOpen(true);
      return;
    }
    const today = new Date().toISOString().split('T')[0];
    onUpdateProspect({
      ...deal,
      clubsOfferedTo: (deal.clubsOfferedTo || []).map(o =>
        o.id === primary.id ? { ...o, status: nextStatus } : o
      ),
      updatedAt: today
    });
  };

  const handleQuickFollowUp = (deal: ForeignProspect, e: React.MouseEvent) => {
    e.stopPropagation();
    const fallbackDate = deal.updatedAt || deal.createdAt;
    const today = new Date().toISOString().split('T')[0];
    const updatedOffers = (deal.clubsOfferedTo || []).map(o => {
      if (isOfferAwaitingResponse(o) && getClubOfferDaysElapsed(o, fallbackDate) >= 4) {
        return { ...o, date: today };
      }
      return o;
    });
    onUpdateProspect({ ...deal, clubsOfferedTo: updatedOffers, updatedAt: today });
  };

  const toggleExpandOffers = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedDealIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const getOfferStatusLabel = (val: ClubOfferStatus) => {
    const found = OFFER_STATUS_OPTIONS.find(o => o.value === val);
    return found ? (isHe ? found.he : found.en) : val;
  };

  return (
    <div className="space-y-4">
      {/* Compact Filter Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200/70 dark:border-slate-700/70 self-start">
          <button
            type="button"
            onClick={() => setDealTypeFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              dealTypeFilter === 'ALL'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {isHe ? `הכל (${dealTypeCounts.ALL})` : `All (${dealTypeCounts.ALL})`}
          </button>
          {DEAL_TYPE_OPTIONS.map(opt => {
            const active = dealTypeFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDealTypeFilter(opt.value)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isHe ? opt.shortHe : opt.shortEn} ({dealTypeCounts[opt.value]})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-52">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 rtl:left-auto rtl:right-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={isHe ? 'חיפוש...' : 'Search...'}
              className="w-full pl-8 pr-3 rtl:pl-3 rtl:pr-8 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <select
            value={windowFilter}
            onChange={e => setWindowFilter(e.target.value as 'ALL' | WindowRelevance)}
            aria-label="Window filter"
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium text-xs"
          >
            <option value="ALL">{isHe ? 'כל החלונות' : 'All Windows'}</option>
            {WINDOW_RELEVANCE_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>
                {isHe ? opt.shortHe : opt.shortEn}
              </option>
            ))}
          </select>

          <select
            value={marketFilter}
            onChange={e => setMarketFilter(e.target.value)}
            aria-label="Market filter"
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium text-xs"
          >
            <option value="ALL">{isHe ? 'כל השווקים' : 'All Markets'}</option>
            {TARGET_MARKET_OPTIONS.map(m => (
              <option key={m.value} value={m.value}>
                {isHe ? m.he : m.en}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as 'action' | 'commission' | 'recent' | 'name')}
            aria-label="Sort deals"
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium text-xs"
          >
            <option value="action">{isHe ? 'מיון: דחוף' : 'Sort: Priority'}</option>
            <option value="commission">{isHe ? 'מיון: עמלה' : 'Sort: Commission'}</option>
            <option value="recent">{isHe ? 'מיון: עדכני' : 'Sort: Recent'}</option>
            <option value="name">{isHe ? 'מיון: שם' : 'Sort: Name'}</option>
          </select>

          <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/70 dark:border-slate-700/70 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-label="Graphic cards view"
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'cards'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          <Globe className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">
            {foreignProspects.length === 0
              ? isHe ? 'אין עדיין עסקאות' : 'No deals yet'
              : isHe ? 'לא נמצאו התאמות' : 'No matching deals'}
          </h3>
          <button
            type="button"
            onClick={
              foreignProspects.length === 0
                ? onOpenAdd
                : () => {
                    setDealTypeFilter('ALL');
                    setSearchQuery('');
                    setWindowFilter('ALL');
                    setMarketFilter('ALL');
                  }
            }
            className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 text-white"
          >
            {foreignProspects.length === 0 && <Plus className="w-3.5 h-3.5" />}
            <span>
              {foreignProspects.length === 0
                ? isHe ? 'הוסף עסקה ראשונה' : 'Add First Deal'
                : isHe ? 'אפס סינון' : 'Reset Filters'}
            </span>
          </button>
        </div>
      ) : viewMode === 'table' ? (
        /* COMPACT GRAPHIC TABLE VIEW */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left rtl:text-right">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-semibold">{isHe ? 'שחקנ/ית' : 'Player'}</th>
                  <th className="py-3 px-4 font-semibold">{isHe ? 'מסלול' : 'Route'}</th>
                  <th className="py-3 px-4 font-semibold">{isHe ? 'שלב (לחיצה לעדכון)' : 'Stage (1-Click)'}</th>
                  <th className="py-3 px-4 font-semibold">{isHe ? 'שכר / עמלה' : 'Offer / Comm.'}</th>
                  <th className="py-3 px-4 font-semibold">{isHe ? 'המתנה' : 'Days'}</th>
                  <th className="py-3 px-4 font-semibold text-right rtl:text-left">{isHe ? 'פעולות' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map(p => {
                  const dealType = getDealType(p);
                  const dtMeta = getDealTypeMeta(dealType);
                  const sum = getForeignProspectOfferSummary(p, new Date(), currency);
                  const primary = sum.primaryOffer;
                  const curr = primary?.salaryCurrency || currency;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => {
                        setSelectedId(p.id);
                        setViewMode('cards');
                      }}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <PlayerAvatarCircle
                            name={p.fullName}
                            photoUrl={p.photoUrl}
                            size="sm"
                            ring={dealType === 'renewal' ? 'emerald' : dealType === 'client_move' ? 'gold' : 'sky'}
                          />
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">{p.fullName}</div>
                            <div className={`text-[10px] font-semibold ${dtMeta.accentText}`}>
                              {isHe ? dtMeta.shortHe : dtMeta.shortEn}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <ClubRouteGraphic
                          fromClub={p.currentClub}
                          toClub={primary?.clubName}
                          moveType={primary?.moveType}
                          extraOffersCount={Math.max(0, (p.clubsOfferedTo?.length || 0) - 1)}
                          language={language}
                        />
                      </td>
                      <td className="py-3 px-4">
                        <DealStageStepper
                          currentStatus={primary?.status}
                          onSelectStage={st => handleStepClick(p, st)}
                          language={language}
                          compact
                        />
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {primary?.salaryMonthly
                            ? `${formatCompactMoney(primary.salaryMonthly, CURRENCY_SYMBOLS[curr])}/mo`
                            : '—'}
                        </div>
                        {sum.estimatedCommission > 0 && (
                          <div className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                            {formatDealMoney(sum.estimatedCommission, currency, currency)} comm.
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {sum.awaitingCount > 0 ? (
                          <DaysWaitingRing days={sum.maxDays} size="sm" />
                        ) : (
                          <span className="text-[11px] font-semibold text-slate-400">
                            {primary ? getOfferStatusLabel(primary.status) : '—'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right rtl:text-left whitespace-nowrap">
                        <div className="inline-flex items-center gap-1" onClick={e => e.stopPropagation()}>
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
        /* MIX: ACTION-GROUPED GRAPHIC STEPPER ROWS + DOCKED QUICK-UPDATE PANEL */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left: Action-Grouped Graphic Deal Cards */}
          <div className="xl:col-span-8 space-y-5">
            {groupedDeals.map(group => (
              <section key={group.key} className="space-y-2.5">
                <div className="flex items-center gap-2 px-1">
                  <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${group.dotClass}`} />
                  <h2 className="text-xs font-bold text-slate-800 dark:text-slate-200 tracking-tight">
                    {isHe ? group.labelHe : group.labelEn}
                  </h2>
                  <span className="font-mono tabular-nums text-xs font-semibold text-slate-400">
                    {group.items.length}
                  </span>
                </div>

                <div className="space-y-2">
                  {group.items.map(p => {
                    const isSelected = selectedProspect?.id === p.id;
                    const dealType = getDealType(p);
                    const dtMeta = getDealTypeMeta(dealType);
                    const sum = getForeignProspectOfferSummary(p, new Date(), currency);
                    const primary = sum.primaryOffer;
                    const offers = p.clubsOfferedTo || [];
                    const hasMultiple = offers.length >= 2;
                    const isExpanded = Boolean(expandedDealIds[p.id]);
                    const bestOfferId = getBestOfferBySalaryId(offers);
                    const isLinked = Boolean(p.linkedPlayerId && p.linkedRosterType);
                    const fallbackDate = p.updatedAt || p.createdAt;
                    const curr = primary?.salaryCurrency || currency;
                    const isOverdueGroup = group.key === 'follow_up';
                    const isSignedGroup = group.key === 'signed';

                    return (
                      <div
                        key={p.id}
                        onClick={() => {
                          setSelectedId(p.id);
                          setIsMobileDrawerOpen(true);
                        }}
                        className={`bg-white dark:bg-slate-900 rounded-2xl border transition-colors cursor-pointer overflow-hidden ${
                          isSelected
                            ? 'border-slate-900 dark:border-gold-400'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="px-4 py-3.5 flex flex-wrap md:flex-nowrap items-center justify-between gap-4">
                          {/* Zone 1: Avatar + Name + Deal Type */}
                          <div className="flex items-center gap-3 min-w-[165px] flex-1 md:flex-none md:w-[190px]">
                            <PlayerAvatarCircle
                              name={p.fullName}
                              photoUrl={p.photoUrl}
                              size="md"
                              ring={
                                dealType === 'renewal'
                                  ? 'emerald'
                                  : dealType === 'client_move'
                                  ? 'gold'
                                  : 'sky'
                              }
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                {p.fullName}
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] whitespace-nowrap">
                                <span className={`font-semibold ${dtMeta.accentText}`}>
                                  {isHe ? dtMeta.shortHe : dtMeta.shortEn}
                                </span>
                                {isLinked && (
                                  <span className="text-slate-400">· {isHe ? 'סגל' : 'Roster'}</span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Zone 2: Club-to-Club Visual Route */}
                          <div className="min-w-[150px] flex justify-center shrink-0">
                            <ClubRouteGraphic
                              fromClub={p.currentClub}
                              toClub={primary?.clubName}
                              moveType={primary?.moveType}
                              extraOffersCount={Math.max(0, offers.length - 1)}
                              language={language}
                            />
                          </div>

                          {/* Zone 3: Clickable 5-Dot Stage Stepper */}
                          <div className="flex-1 min-w-[170px] flex flex-col items-center justify-center">
                            <DealStageStepper
                              currentStatus={primary?.status}
                              onSelectStage={st => handleStepClick(p, st)}
                              language={language}
                            />
                          </div>

                          {/* Zone 4: Radial Days Ring + Bold Figures + Quick Action */}
                          <div className="flex items-center gap-3 shrink-0 ml-auto md:ml-0">
                            {sum.awaitingCount > 0 && (
                              <DaysWaitingRing days={sum.maxDays} size="sm" />
                            )}

                            <div className="text-right rtl:text-left min-w-[68px]">
                              <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-tight">
                                {primary?.salaryMonthly
                                  ? formatCompactMoney(primary.salaryMonthly, CURRENCY_SYMBOLS[curr])
                                  : '—'}
                              </div>
                              <div className="text-[10px] font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 leading-tight mt-0.5">
                                {sum.estimatedCommission > 0
                                  ? `${formatCompactMoney(sum.estimatedCommission, CURRENCY_SYMBOLS[currency])} ${isHe ? 'עמ׳' : 'comm'}`
                                  : primary?.contractMonths
                                  ? `${primary.contractMonths}m`
                                  : ''}
                              </div>
                            </div>

                            <div
                              className="flex items-center gap-1.5 shrink-0"
                              onClick={e => e.stopPropagation()}
                            >
                              {isSignedGroup && !p.rosterApplied && onApplyDealToRoster ? (
                                <button
                                  type="button"
                                  onClick={() => onApplyDealToRoster(p)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white whitespace-nowrap"
                                >
                                  {isLinked ? (
                                    <RefreshCw className="w-3 h-3" />
                                  ) : (
                                    <UserPlus className="w-3 h-3" />
                                  )}
                                  <span>{isHe ? 'סנכרן' : 'Sync'}</span>
                                </button>
                              ) : isSignedGroup && p.rosterApplied ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 px-2">
                                  <CheckCircle2 className="w-4 h-4" />
                                </span>
                              ) : isOverdueGroup ? (
                                <button
                                  type="button"
                                  onClick={e => handleQuickFollowUp(p, e)}
                                  title={isHe ? 'סמן פולואפ היום' : 'Follow up today'}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>{isHe ? 'היום' : 'Follow Up'}</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedId(p.id);
                                    setOpenAddOfferSignal(s => s + 1);
                                    setIsMobileDrawerOpen(true);
                                  }}
                                  title={isHe ? 'הוסף הצעה מקבוצה' : 'Add club offer'}
                                  className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => onEdit(p)}
                                title={isHe ? 'ערוך תיק מלא' : 'Edit full deal'}
                                className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Subtle Expand Bar for Multi-Club Deals */}
                        {hasMultiple && (
                          <div
                            className="border-t border-slate-100 dark:border-slate-800 px-4 py-1.5 bg-slate-50/60 dark:bg-slate-900/50"
                            onClick={e => toggleExpandOffers(p.id, e)}
                          >
                            <button
                              type="button"
                              className="w-full flex items-center justify-between text-[11px] font-semibold text-sky-700 dark:text-sky-400"
                            >
                              <span>
                                {isExpanded
                                  ? isHe ? 'הסתר השוואת קבוצות' : 'Hide club comparison'
                                  : isHe
                                  ? `השווה ${offers.length} קבוצות (${offers.map(o => o.clubName).join(' · ')})`
                                  : `Compare ${offers.length} clubs (${offers.map(o => o.clubName).join(' · ')})`}
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                              )}
                            </button>

                            {isExpanded && (
                              <div
                                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 pb-1.5"
                                onClick={e => e.stopPropagation()}
                              >
                                {offers.map(o => {
                                  const isBest = o.id === bestOfferId;
                                  const oCurr = o.salaryCurrency || currency;
                                  const oComm = estimateOfferCommission(o, currency);
                                  const oDays = getClubOfferDaysElapsed(o, fallbackDate);
                                  const oWait = isOfferAwaitingResponse(o);
                                  return (
                                    <div
                                      key={o.id}
                                      className={`rounded-xl p-2.5 border text-[11px] space-y-1 ${
                                        isBest
                                          ? 'bg-amber-50/60 dark:bg-amber-950/20 border-gold-400/80'
                                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-bold text-slate-900 dark:text-white truncate">
                                          {o.clubName}
                                        </span>
                                        <span
                                          className={`px-1.5 py-0.5 rounded border text-[9px] font-bold shrink-0 ${getOfferStatusPillClass(
                                            o.status
                                          )}`}
                                        >
                                          {getOfferStatusLabel(o.status)}
                                        </span>
                                      </div>
                                      <div className="font-mono tabular-nums text-slate-700 dark:text-slate-300 flex items-center justify-between">
                                        <span className="font-bold">
                                          {o.salaryMonthly
                                            ? `${CURRENCY_SYMBOLS[oCurr]}${o.salaryMonthly.toLocaleString('en-US')}/mo`
                                            : '—'}
                                        </span>
                                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                          {oComm > 0
                                            ? formatDealMoney(oComm, currency, currency)
                                            : o.moveType
                                            ? getMoveTypeLabel(o.moveType, language)
                                            : ''}
                                        </span>
                                      </div>
                                      {oWait && (
                                        <div
                                          className={`text-[10px] font-mono tabular-nums font-bold ${
                                            oDays >= 8
                                              ? 'text-rose-600 dark:text-rose-400'
                                              : 'text-amber-600 dark:text-amber-400'
                                          }`}
                                        >
                                          {isHe ? `${oDays} י׳ ללא מענה` : `${oDays}d waiting`}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          {/* Right: Sticky Quick-Update Panel (Desktop) */}
          <div className="hidden xl:block xl:col-span-4 xl:sticky xl:top-20">
            <DealQuickUpdatePanel
              deal={selectedProspect}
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
              onUpdateDeal={onUpdateProspect}
              onEditDeal={onEdit}
              onRequestDeleteDeal={onRequestDelete}
              onApplyDealToRoster={onApplyDealToRoster}
              openAddOfferSignal={openAddOfferSignal}
              language={language}
              currency={currency}
            />
          </div>

          {/* Slide-Over Quick-Update Drawer (Tablet / Mobile) */}
          {isMobileDrawerOpen && selectedProspect && (
            <div
              className="fixed inset-0 z-50 xl:hidden flex justify-end bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setIsMobileDrawerOpen(false)}
            >
              <div
                className="w-full max-w-md h-full overflow-y-auto bg-white dark:bg-slate-900 p-3"
                onClick={e => e.stopPropagation()}
              >
                <DealQuickUpdatePanel
                  deal={selectedProspect}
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
                  onUpdateDeal={onUpdateProspect}
                  onEditDeal={onEdit}
                  onRequestDeleteDeal={onRequestDelete}
                  onApplyDealToRoster={onApplyDealToRoster}
                  onCloseMobileDrawer={() => setIsMobileDrawerOpen(false)}
                  openAddOfferSignal={openAddOfferSignal}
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
