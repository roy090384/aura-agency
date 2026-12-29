import React, { useState, useEffect } from 'react';
import {
  ForeignProspect,
  ClubOfferEntry,
  ClubOfferStatus,
  DealMoveType,
  Currency,
  Language
} from '../types/player';
import {
  DEAL_MOVE_TYPE_OPTIONS,
  getDealType,
  getDealTypeMeta,
  getClubOfferDaysElapsed,
  isOfferAwaitingResponse,
  estimateOfferCommission,
  formatDealMoney
} from '../utils/foreignProspectUtils';
import { ISRAELI_WOMEN_CLUBS, formatWomenClubValue } from '../data/womenClubs';
import { ISRAELI_MALE_YOUTH_CLUBS, formatMaleClubValue, loadCustomMaleClubs } from '../data/maleClubs';
import { CURRENCY_SYMBOLS } from '../utils/currency';
import { PlayerAvatarCircle } from './DashboardVisuals';
import { DaysWaitingRing, ClubRouteGraphic } from './DealGraphicWidgets';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Edit,
  RotateCcw,
  Check,
  CheckCircle2,
  UserPlus,
  RefreshCw,
  Minus,
  X
} from 'lucide-react';

const QUICK_STAGE_BUTTONS: { value: ClubOfferStatus; en: string; he: string; activeClass: string }[] = [
  {
    value: 'Sent',
    en: 'Sent',
    he: 'נשלח',
    activeClass: 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
  },
  {
    value: 'Reviewing',
    en: 'Reviewing',
    he: 'בבדיקה',
    activeClass: 'bg-sky-600 text-white border-sky-600'
  },
  {
    value: 'Offer Received',
    en: 'Offer',
    he: 'התקבלה הצעה',
    activeClass: 'bg-gold-500 text-slate-950 border-gold-500'
  },
  {
    value: 'Terms Agreed',
    en: 'Agreed',
    he: 'תנאים סוכמו',
    activeClass: 'bg-emerald-600 text-white border-emerald-600'
  },
  {
    value: 'Signed',
    en: 'Signed',
    he: 'נחתם',
    activeClass: 'bg-emerald-700 text-white border-emerald-700'
  },
  {
    value: 'Declined',
    en: 'Declined',
    he: 'נדחה',
    activeClass: 'bg-rose-600 text-white border-rose-600'
  }
];

interface DealQuickUpdatePanelProps {
  deal: ForeignProspect | null;
  currentIndex: number;
  totalCount: number;
  onPrevious: () => void;
  onNext: () => void;
  onUpdateDeal: (updated: ForeignProspect) => void;
  onEditDeal: (deal: ForeignProspect) => void;
  onRequestDeleteDeal: (deal: ForeignProspect) => void;
  onApplyDealToRoster?: (deal: ForeignProspect) => void;
  onCloseMobileDrawer?: () => void;
  openAddOfferSignal?: number;
  language: Language;
  currency: Currency;
}

export const DealQuickUpdatePanel: React.FC<DealQuickUpdatePanelProps> = ({
  deal,
  currentIndex,
  totalCount,
  onPrevious,
  onNext,
  onUpdateDeal,
  onEditDeal,
  onRequestDeleteDeal,
  onApplyDealToRoster,
  onCloseMobileDrawer,
  openAddOfferSignal = 0,
  language,
  currency
}) => {
  const isHe = language === 'he';
  const [activeOfferId, setActiveOfferId] = useState<string>('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newClubName, setNewClubName] = useState('');
  const [newMoveType, setNewMoveType] = useState<DealMoveType>('Permanent');

  // Local editable numeric/term draft for active offer
  const [draftMoveType, setDraftMoveType] = useState<DealMoveType>('Permanent');
  const [draftSalary, setDraftSalary] = useState<number>(0);
  const [draftCurrency, setDraftCurrency] = useState<Currency>(currency);
  const [draftMonths, setDraftMonths] = useState<number>(12);
  const [draftCommPct, setDraftCommPct] = useState<number>(10);
  const [draftFee, setDraftFee] = useState<string>('');
  const [draftDeadline, setDraftDeadline] = useState<string>('');
  const [savedFlash, setSavedFlash] = useState(false);

  const offers = deal?.clubsOfferedTo || [];
  const activeOffer: ClubOfferEntry | null =
    offers.find(o => o.id === activeOfferId) || offers[0] || null;

  useEffect(() => {
    if (!deal) return;
    const list = deal.clubsOfferedTo || [];
    if (list.length > 0 && !list.some(o => o.id === activeOfferId)) {
      setActiveOfferId(list[0].id);
    } else if (list.length === 0) {
      setActiveOfferId('');
      setShowAddForm(true);
    }
    setNewMoveType(getDealType(deal) === 'renewal' ? 'Renewal' : 'Permanent');
  }, [deal?.id]);

  useEffect(() => {
    if (openAddOfferSignal > 0 && deal) {
      setShowAddForm(true);
    }
  }, [openAddOfferSignal, deal?.id]);

  useEffect(() => {
    if (!activeOffer) return;
    setDraftMoveType(
      activeOffer.moveType || (deal && getDealType(deal) === 'renewal' ? 'Renewal' : 'Permanent')
    );
    setDraftSalary(activeOffer.salaryMonthly || 0);
    setDraftCurrency(activeOffer.salaryCurrency || currency);
    setDraftMonths(activeOffer.contractMonths || 12);
    setDraftCommPct(activeOffer.commissionPct ?? 10);
    setDraftFee(activeOffer.transferFee ? String(activeOffer.transferFee) : '');
    setDraftDeadline(activeOffer.responseDeadline || '');
    setSavedFlash(false);
  }, [activeOffer?.id, activeOffer?.salaryMonthly, activeOffer?.contractMonths, activeOffer?.commissionPct, activeOffer?.moveType, activeOffer?.transferFee, activeOffer?.responseDeadline, currency]);

  if (!deal) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-400">
        {isHe ? 'בחר שחקנ/ית לעדכון מהיר של העסקה.' : 'Select a deal to quick-update stage and terms.'}
      </div>
    );
  }

  const dealType = getDealType(deal);
  const dealTypeMeta = getDealTypeMeta(dealType);
  const isMale = deal.gender === 'Male';
  const isLinked = Boolean(deal.linkedPlayerId && deal.linkedRosterType);
  const hasSigned = offers.some(o => o.status === 'Signed');
  const fallbackDate = deal.updatedAt || deal.createdAt;
  const customMaleClubs = isMale ? loadCustomMaleClubs() : [];
  const maleSuggestions = isMale ? [...ISRAELI_MALE_YOUTH_CLUBS, ...customMaleClubs] : [];

  const handleSetOfferStatus = (offerId: string, nextStatus: ClubOfferStatus) => {
    const today = new Date().toISOString().split('T')[0];
    onUpdateDeal({
      ...deal,
      clubsOfferedTo: offers.map(o => (o.id === offerId ? { ...o, status: nextStatus } : o)),
      updatedAt: today
    });
  };

  const handleFollowUpToday = (offerId: string) => {
    const today = new Date().toISOString().split('T')[0];
    onUpdateDeal({
      ...deal,
      clubsOfferedTo: offers.map(o => (o.id === offerId ? { ...o, date: today } : o)),
      updatedAt: today
    });
  };

  const handleRemoveOffer = (offerId: string) => {
    const today = new Date().toISOString().split('T')[0];
    const nextList = offers.filter(o => o.id !== offerId);
    onUpdateDeal({
      ...deal,
      clubsOfferedTo: nextList,
      updatedAt: today
    });
    if (activeOfferId === offerId) {
      setActiveOfferId(nextList[0]?.id || '');
    }
  };

  const handleQuickAddOffer = (e: React.FormEvent) => {
    e.preventDefault();
    const club = newClubName.trim();
    if (!club) return;
    const today = new Date().toISOString().split('T')[0];
    const newEntry: ClubOfferEntry = {
      id: `offer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      clubName: club,
      status: 'Sent',
      date: today,
      moveType: newMoveType
    };
    onUpdateDeal({
      ...deal,
      clubsOfferedTo: [...offers, newEntry],
      negotiationStatus:
        deal.negotiationStatus === 'Initial Contact' ? 'Offered to Clubs' : deal.negotiationStatus,
      updatedAt: today
    });
    setActiveOfferId(newEntry.id);
    setNewClubName('');
    setShowAddForm(false);
  };

  const handleSaveTerms = () => {
    if (!activeOffer) return;
    const today = new Date().toISOString().split('T')[0];
    const feeNum = draftFee.trim() ? Number(draftFee) : undefined;
    const updatedOffer: ClubOfferEntry = {
      ...activeOffer,
      moveType: draftMoveType,
      salaryMonthly: draftSalary > 0 ? draftSalary : undefined,
      salaryCurrency: draftSalary > 0 || (feeNum && feeNum > 0) ? draftCurrency : undefined,
      contractMonths: draftMonths > 0 ? draftMonths : undefined,
      commissionPct: draftCommPct > 0 ? draftCommPct : undefined,
      transferFee: feeNum && feeNum > 0 ? feeNum : undefined,
      responseDeadline: draftDeadline || undefined
    };
    onUpdateDeal({
      ...deal,
      clubsOfferedTo: offers.map(o => (o.id === activeOffer.id ? updatedOffer : o)),
      updatedAt: today
    });
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1600);
  };

  const liveEstCommission = estimateOfferCommission(
    {
      id: 'preview',
      clubName: '',
      status: 'Offer Received',
      salaryMonthly: draftSalary > 0 ? draftSalary : undefined,
      salaryCurrency: draftCurrency,
      contractMonths: draftMonths > 0 ? draftMonths : undefined,
      transferFee: draftFee.trim() ? Number(draftFee) : undefined,
      commissionPct: draftCommPct > 0 ? draftCommPct : undefined
    },
    currency
  );

  const activeDays = activeOffer ? getClubOfferDaysElapsed(activeOffer, fallbackDate) : 0;
  const activeAwaiting = activeOffer ? isOfferAwaitingResponse(activeOffer) : false;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
      {/* Dark Executive Header */}
      <div className="bg-[#0F172A] text-white px-4 py-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-[11px] font-semibold text-gold-300 truncate">
            {isHe ? 'עדכון מהיר' : 'Quick Update'} · {isHe ? dealTypeMeta.shortHe : dealTypeMeta.shortEn}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[11px] font-mono tabular-nums text-slate-400 mr-1">
              {currentIndex + 1}/{totalCount}
            </span>
            <button
              type="button"
              onClick={onPrevious}
              disabled={totalCount <= 1}
              aria-label="Previous deal"
              className="p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-35"
            >
              <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={totalCount <= 1}
              aria-label="Next deal"
              className="p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-35"
            >
              <ChevronRight className="w-4 h-4 rtl:rotate-180" />
            </button>
            {onCloseMobileDrawer && (
              <button
                type="button"
                onClick={onCloseMobileDrawer}
                aria-label="Close drawer"
                className="lg:hidden p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 ml-1"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <PlayerAvatarCircle
              name={deal.fullName}
              photoUrl={deal.photoUrl}
              size="lg"
              ring={dealType === 'renewal' ? 'emerald' : dealType === 'client_move' ? 'gold' : 'sky'}
            />
            <div className="min-w-0">
              <h3 className="text-base font-bold text-white truncate">{deal.fullName}</h3>
              <p className="text-[11px] text-slate-300 truncate">
                {deal.currentClub} · {deal.age}
                {deal.currentContractExpiryDate ? ` · exp ${deal.currentContractExpiryDate}` : ''}
              </p>
            </div>
          </div>
          {activeOffer && activeAwaiting && (
            <DaysWaitingRing days={activeDays} size="md" />
          )}
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Sync to Roster Banner (Signed) */}
        {hasSigned && onApplyDealToRoster && (
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
            <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {deal.rosterApplied
                ? isHe ? 'עודכן בסגל' : 'Synced to Roster'
                : isHe ? 'נחתם — מוכן לסנכרון' : 'Signed — Ready to Sync'}
            </span>
            {!deal.rosterApplied && (
              <button
                type="button"
                onClick={() => onApplyDealToRoster(deal)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white whitespace-nowrap"
              >
                {isLinked ? <RefreshCw className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                <span>{isLinked ? (isHe ? 'עדכן סגל' : 'Sync Roster') : isHe ? 'הוסף לסגל' : 'Add Player'}</span>
              </button>
            )}
          </div>
        )}

        {/* Club Offer Tabs + Quick Add Trigger */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {isHe ? `קבוצות (${offers.length})` : `Clubs (${offers.length})`}
            </span>
            <button
              type="button"
              onClick={() => setShowAddForm(prev => !prev)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 dark:text-sky-400 hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isHe ? 'קבוצה חדשה' : 'Add Club'}</span>
            </button>
          </div>

          {offers.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {offers.map(o => {
                const selected = activeOffer?.id === o.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setActiveOfferId(o.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap max-w-[160px] truncate ${
                      selected
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {o.clubName}
                  </button>
                );
              })}
            </div>
          )}

          {showAddForm && (
            <form
              onSubmit={handleQuickAddOffer}
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2"
            >
              <input
                type="text"
                required
                list="quick-panel-clubs"
                value={newClubName}
                onChange={e => setNewClubName(e.target.value)}
                placeholder={isHe ? 'שם קבוצה...' : 'Club name...'}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <datalist id="quick-panel-clubs">
                {isMale
                  ? maleSuggestions.map(c => (
                      <option key={c.id} value={formatMaleClubValue(c, language)} />
                    ))
                  : ISRAELI_WOMEN_CLUBS.map(c => (
                      <option key={c.id} value={formatWomenClubValue(c, language)} />
                    ))}
              </datalist>
              <div className="flex items-center gap-2">
                <select
                  value={newMoveType}
                  onChange={e => setNewMoveType(e.target.value as DealMoveType)}
                  className="flex-1 px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  {DEAL_MOVE_TYPE_OPTIONS.map(m => (
                    <option key={m.value} value={m.value}>
                      {isHe ? m.he : m.en}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 text-white whitespace-nowrap"
                >
                  {isHe ? 'הוסף' : 'Add'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Active Club Offer Quick Controls */}
        {activeOffer ? (
          <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <ClubRouteGraphic
                fromClub={deal.currentClub}
                toClub={activeOffer.clubName}
                moveType={draftMoveType}
                language={language}
              />
              <div className="flex items-center gap-1 shrink-0">
                {activeAwaiting && (
                  <button
                    type="button"
                    onClick={() => handleFollowUpToday(activeOffer.id)}
                    title={isHe ? 'סמן פולואפ היום (אפס ימים)' : 'Followed up today (reset timer)'}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{isHe ? 'היום' : 'Follow Up'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleRemoveOffer(activeOffer.id)}
                  title={isHe ? 'הסר הצעה' : 'Remove offer'}
                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Big Clickable Stage Buttons */}
            <div className="grid grid-cols-3 gap-1.5">
              {QUICK_STAGE_BUTTONS.map(btn => {
                const isActive =
                  activeOffer.status === btn.value ||
                  (btn.value === 'Reviewing' && activeOffer.status === 'Interested');
                return (
                  <button
                    key={btn.value}
                    type="button"
                    onClick={() => handleSetOfferStatus(activeOffer.id, btn.value)}
                    className={`py-2 px-1.5 text-xs font-bold rounded-lg border transition-colors whitespace-nowrap ${
                      isActive
                        ? btn.activeClass
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isHe ? btn.he : btn.en}
                  </button>
                );
              })}
            </div>

            {/* Numeric Steppers for Fast Term Updates */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {isHe ? 'סוג מעבר' : 'Move Type'}
                </span>
                <select
                  value={draftMoveType}
                  onChange={e => setDraftMoveType(e.target.value as DealMoveType)}
                  className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  {DEAL_MOVE_TYPE_OPTIONS.map(m => (
                    <option key={m.value} value={m.value}>
                      {isHe ? m.he : m.en}
                    </option>
                  ))}
                </select>
              </div>

              {/* Salary / mo stepper */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    {isHe ? 'שכר/חודש' : 'Salary/mo'}
                  </span>
                  <select
                    value={draftCurrency}
                    onChange={e => setDraftCurrency(e.target.value as Currency)}
                    aria-label="Currency"
                    className="px-1.5 py-0.5 text-[10px] font-bold rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300"
                  >
                    <option value="EUR">€</option>
                    <option value="USD">$</option>
                    <option value="ILS">₪</option>
                  </select>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDraftSalary(v => Math.max(0, v - 250))}
                    className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={draftSalary || ''}
                    placeholder="0"
                    onChange={e => setDraftSalary(Math.max(0, Number(e.target.value) || 0))}
                    className="w-20 text-center py-1 text-xs font-mono tabular-nums font-bold rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setDraftSalary(v => v + 250)}
                    className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Contract Months stepper */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {isHe ? 'חודשי חוזה' : 'Months'}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDraftMonths(v => Math.max(1, v - 6))}
                    className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={72}
                    value={draftMonths}
                    onChange={e => setDraftMonths(Math.max(1, Number(e.target.value) || 12))}
                    className="w-20 text-center py-1 text-xs font-mono tabular-nums font-bold rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setDraftMonths(v => Math.min(72, v + 6))}
                    className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Commission % stepper */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {isHe ? 'עמלה %' : 'Commission %'}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDraftCommPct(v => Math.max(0, v - 1))}
                    className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    step="0.5"
                    value={draftCommPct}
                    onChange={e => setDraftCommPct(Math.max(0, Number(e.target.value) || 0))}
                    className="w-20 text-center py-1 text-xs font-mono tabular-nums font-bold rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setDraftCommPct(v => Math.min(30, v + 1))}
                    className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Compact Transfer Fee & Deadline */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="text-[10px] font-semibold text-slate-400 block mb-0.5">
                    {isHe ? `דמי העברה (${CURRENCY_SYMBOLS[draftCurrency]})` : `Fee (${CURRENCY_SYMBOLS[draftCurrency]})`}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={draftFee}
                    onChange={e => setDraftFee(e.target.value)}
                    placeholder="0"
                    className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-slate-400 block mb-0.5">
                    {isHe ? 'דדליין' : 'Deadline'}
                  </label>
                  <input
                    type="date"
                    value={draftDeadline}
                    onChange={e => setDraftDeadline(e.target.value)}
                    className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Live Est. Commission Preview + Save */}
              <div className="flex items-center justify-between gap-2 pt-2">
                <div className="text-[11px] font-mono tabular-nums">
                  <span className="text-slate-400 font-sans block text-[10px]">
                    {isHe ? 'עמלה משוערת' : 'Est. Commission'}
                  </span>
                  <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                    {liveEstCommission > 0
                      ? formatDealMoney(liveEstCommission, currency, currency)
                      : '—'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleSaveTerms}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                    savedFlash
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-white'
                  }`}
                >
                  {savedFlash && <Check className="w-3.5 h-3.5" />}
                  <span>
                    {savedFlash
                      ? isHe ? 'נשמר' : 'Saved'
                      : isHe ? 'שמור תנאים' : 'Save Terms'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-400">
            {isHe ? 'הוסף קבוצה למעלה כדי לעדכן שלב ותנאים.' : 'Add a club above to update stage and terms.'}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onRequestDeleteDeal(deal)}
          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
          title={isHe ? 'מחק עסקה' : 'Delete deal'}
        >
          <Trash2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => onEditDeal(deal)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <Edit className="w-3.5 h-3.5" />
          <span>{isHe ? 'ערוך תיק מלא' : 'Full Dossier'}</span>
        </button>
      </div>
    </div>
  );
};
