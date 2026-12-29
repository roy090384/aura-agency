import React, { useState, useEffect } from 'react';
import {
  TalkProspect,
  ForeignProspect,
  TalkStage,
  ForeignNegotiationStatus,
  ClubOfferEntry,
  ClubOfferStatus,
  WindowRelevance,
  Language,
  Currency
} from '../types/player';
import {
  TRANSLATIONS,
  POSITION_TRANSLATIONS,
  MALE_POSITION_TRANSLATIONS,
  getYouthBadgeColor
} from '../translations/translations';
import { isEuCountry } from '../data/countries';
import { formatSalary, CURRENCY_SYMBOLS } from '../utils/currency';
import { ISRAELI_WOMEN_CLUBS, formatWomenClubValue } from '../data/womenClubs';
import { ISRAELI_MALE_YOUTH_CLUBS, formatMaleClubValue, loadCustomMaleClubs } from '../data/maleClubs';
import {
  TARGET_MARKET_OPTIONS,
  FOREIGN_STATUS_OPTIONS,
  OFFER_STATUS_OPTIONS
} from './ForeignProspectModal';
import {
  WINDOW_RELEVANCE_OPTIONS,
  getDealType,
  getDealTypeMeta,
  getMoveTypeLabel,
  getWindowRelevanceMeta,
  getWindowRelevanceLabel,
  getClubOfferDaysElapsed,
  isOfferAwaitingResponse,
  getClubOfferCounterStyle,
  getForeignProspectOfferSummary,
  estimateOfferCommission,
  formatDealMoney
} from '../utils/foreignProspectUtils';
import { ClubCrestBadge } from './ClubNameWatermark';
import { PlayerAvatarCircle } from './DashboardVisuals';
import {
  ChevronLeft,
  ChevronRight,
  Edit,
  Trash2,
  Play,
  MessageSquare,
  UserCheck,
  UserPlus,
  RefreshCw,
  CheckCircle2,
  Building2,
  Plus,
  ExternalLink,
  Calendar,
  Clock,
  Globe,
  MapPin,
  Banknote,
  Video,
  RotateCcw,
  X
} from 'lucide-react';

export type RecruitmentInspectorItem =
  | { kind: 'candidate'; data: TalkProspect }
  | { kind: 'foreign'; data: ForeignProspect };

interface RecruitmentBriefingDrawerProps {
  item: RecruitmentInspectorItem | null;
  currentIndex: number;
  totalCount: number;
  onPrevious: () => void;
  onNext: () => void;
  onCloseMobileDrawer?: () => void;
  // Candidate callbacks
  onEditProspect?: (prospect: TalkProspect) => void;
  onUpdateProspect?: (prospect: TalkProspect) => void;
  onRequestDeleteProspect?: (prospect: TalkProspect) => void;
  onWatchVideo?: (prospect: TalkProspect) => void;
  onOpenConversationLog?: (prospect: TalkProspect) => void;
  onSignProspectToRoster?: (prospect: TalkProspect) => void;
  onUpdateProspectStage?: (prospect: TalkProspect, nextStage: TalkStage) => void;
  // Foreign placement / Deal callbacks
  onEditForeignProspect?: (prospect: ForeignProspect) => void;
  onUpdateForeignProspect?: (prospect: ForeignProspect) => void;
  onRequestDeleteForeignProspect?: (prospect: ForeignProspect) => void;
  onApplyDealToRoster?: (deal: ForeignProspect) => void;
  language: Language;
  currency: Currency;
}

const CANDIDATE_STAGES: TalkStage[] = [
  'Initial Contact',
  'Scouting & Video',
  'Meeting Scheduled',
  'Offer Proposed',
  'Contract Drafting',
  'Signed'
];

export const RecruitmentBriefingDrawer: React.FC<RecruitmentBriefingDrawerProps> = ({
  item,
  currentIndex,
  totalCount,
  onPrevious,
  onNext,
  onCloseMobileDrawer,
  onEditProspect,
  onUpdateProspect,
  onRequestDeleteProspect,
  onWatchVideo,
  onOpenConversationLog,
  onSignProspectToRoster,
  onUpdateProspectStage,
  onEditForeignProspect,
  onUpdateForeignProspect,
  onRequestDeleteForeignProspect,
  onApplyDealToRoster,
  language,
  currency
}) => {
  const t = TRANSLATIONS[language];
  const isHe = language === 'he';

  // Inline quick-add club offer state (for foreign placements)
  const [showAddOffer, setShowAddOffer] = useState(false);
  const [newClubName, setNewClubName] = useState('');
  const [newOfferStatus, setNewOfferStatus] = useState<ClubOfferStatus>('Sent');
  const [newOfferDate, setNewOfferDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [newOfferNotes, setNewOfferNotes] = useState('');

  useEffect(() => {
    setShowAddOffer(false);
    setNewClubName('');
    setNewOfferStatus('Sent');
    setNewOfferDate(new Date().toISOString().split('T')[0]);
    setNewOfferNotes('');
  }, [item?.kind, item?.data.id]);

  if (!item) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center flex flex-col items-center justify-center min-h-[380px]">
        <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-3">
          <Building2 className="w-6 h-6" />
        </div>
        <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">
          {isHe
            ? 'בחרו מועמד/ת מהרשימה לצפייה בפרטי המגעים, חלון ההעברות ומעקב ההצעות מול קבוצות.'
            : 'Select a player from the list to inspect window relevance, per-club offer timers, and next actions.'}
        </p>
      </div>
    );
  }

  // ==================== FOREIGN PLACEMENT INSPECTOR ====================
  if (item.kind === 'foreign') {
    const fp = item.data;
    const isMale = fp.gender === 'Male';
    const posMap = isMale ? MALE_POSITION_TRANSLATIONS : POSITION_TRANSLATIONS;
    const posLabel =
      posMap[language][fp.primaryPosition as keyof typeof POSITION_TRANSLATIONS['en']] ||
      fp.primaryPosition;
    const secondaryLabel = fp.secondaryPosition
      ? posMap[language][fp.secondaryPosition as keyof typeof POSITION_TRANSLATIONS['en']] ||
        fp.secondaryPosition
      : '';
    const isEu =
      isEuCountry(fp.nationalityPassport) || fp.passportCategory === 'EU Passport';
    const windowMeta = getWindowRelevanceMeta(fp.windowRelevance);
    const dealType = getDealType(fp);
    const dealTypeMeta = getDealTypeMeta(dealType);
    const isLinked = Boolean(fp.linkedPlayerId && fp.linkedRosterType);
    const offerSummary = getForeignProspectOfferSummary(fp, new Date(), currency);
    const customMaleClubs = isMale ? loadCustomMaleClubs() : [];
    const maleSuggestions = isMale ? [...ISRAELI_MALE_YOUTH_CLUBS, ...customMaleClubs] : [];

    const getMarketLabel = (val: string) => {
      const found = TARGET_MARKET_OPTIONS.find(m => m.value === val);
      return found ? (isHe ? found.he : found.en) : val;
    };

    const handleQuickAddOffer = (e: React.FormEvent) => {
      e.preventDefault();
      if (!newClubName.trim() || !onUpdateForeignProspect) return;
      const entry: ClubOfferEntry = {
        id: `offer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        clubName: newClubName.trim(),
        status: newOfferStatus,
        date: newOfferDate || new Date().toISOString().split('T')[0],
        notes: newOfferNotes.trim() || undefined
      };
      const today = new Date().toISOString().split('T')[0];
      onUpdateForeignProspect({
        ...fp,
        clubsOfferedTo: [...(fp.clubsOfferedTo || []), entry],
        negotiationStatus:
          fp.negotiationStatus === 'Initial Contact'
            ? 'Offered to Clubs'
            : fp.negotiationStatus,
        updatedAt: today
      });
      setNewClubName('');
      setNewOfferStatus('Sent');
      setNewOfferDate(today);
      setNewOfferNotes('');
      setShowAddOffer(false);
    };

    const handleOfferStatusChange = (offerId: string, nextStatus: ClubOfferStatus) => {
      if (!onUpdateForeignProspect) return;
      const today = new Date().toISOString().split('T')[0];
      onUpdateForeignProspect({
        ...fp,
        clubsOfferedTo: (fp.clubsOfferedTo || []).map(o =>
          o.id === offerId ? { ...o, status: nextStatus } : o
        ),
        updatedAt: today
      });
    };

    const handleOfferDateChange = (offerId: string, nextDate: string) => {
      if (!onUpdateForeignProspect) return;
      const today = new Date().toISOString().split('T')[0];
      onUpdateForeignProspect({
        ...fp,
        clubsOfferedTo: (fp.clubsOfferedTo || []).map(o =>
          o.id === offerId ? { ...o, date: nextDate } : o
        ),
        updatedAt: today
      });
    };

    const handleFollowUpToday = (offerId: string) => {
      const today = new Date().toISOString().split('T')[0];
      handleOfferDateChange(offerId, today);
    };

    const handleRemoveOffer = (offerId: string) => {
      if (!onUpdateForeignProspect) return;
      const today = new Date().toISOString().split('T')[0];
      onUpdateForeignProspect({
        ...fp,
        clubsOfferedTo: (fp.clubsOfferedTo || []).filter(o => o.id !== offerId),
        updatedAt: today
      });
    };

    const handleWindowChange = (nextWindow: WindowRelevance) => {
      if (!onUpdateForeignProspect) return;
      onUpdateForeignProspect({
        ...fp,
        windowRelevance: nextWindow,
        updatedAt: new Date().toISOString().split('T')[0]
      });
    };

    const handleStatusChange = (nextStatus: ForeignNegotiationStatus) => {
      if (!onUpdateForeignProspect) return;
      const today = new Date().toISOString().split('T')[0];
      onUpdateForeignProspect({
        ...fp,
        negotiationStatus: nextStatus,
        updatedAt: today,
        statusUpdatedAt:
          nextStatus !== fp.negotiationStatus
            ? today
            : fp.statusUpdatedAt || fp.updatedAt || fp.createdAt
      });
    };

    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs flex flex-col">
        {/* Dark Executive #0F172A Header */}
        <div className="bg-[#0F172A] text-white px-5 py-4 space-y-3.5 border-b border-gold-500/30">
          {/* Top Navigation Bar */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gold-300 whitespace-nowrap">
                {dealType === 'renewal' ? (
                  <RefreshCw className="w-3.5 h-3.5" />
                ) : (
                  <Globe className="w-3.5 h-3.5" />
                )}
                <span>{isHe ? dealTypeMeta.he : dealTypeMeta.en}</span>
              </span>
              {offerSummary.awaitingCount > 0 && (
                <span className="text-[11px] font-mono tabular-nums text-amber-300 whitespace-nowrap">
                  · {offerSummary.awaitingCount} {isHe ? 'ממתינות' : 'awaiting'} · max{' '}
                  {offerSummary.maxDays}d
                </span>
              )}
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
                  aria-label="Close drawer"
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
              <PlayerAvatarCircle
                name={fp.fullName}
                photoUrl={fp.photoUrl}
                size="lg"
                ring={dealType === 'renewal' ? 'emerald' : dealType === 'client_move' ? 'gold' : 'sky'}
              />

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
                    {fp.fullName}
                  </h3>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      isMale
                        ? 'bg-sky-500/20 text-sky-200 border border-sky-400/30'
                        : 'bg-rose-500/20 text-rose-200 border border-rose-400/30'
                    }`}
                  >
                    {isMale ? (isHe ? 'גברים' : 'Male') : isHe ? 'נשים' : 'Female'}
                  </span>
                </div>
                <div className="text-xs text-slate-300 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span>{posLabel}</span>
                  {secondaryLabel && <span className="text-slate-400">/ {secondaryLabel}</span>}
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="font-mono tabular-nums">{fp.age} {isHe ? 'ש׳' : 'y/o'}</span>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span>{fp.nationalityPassport}</span>
                  {isEu && (
                    <>
                      <span aria-hidden="true" className="text-slate-500">·</span>
                      <span className="text-emerald-300 font-semibold">EU Passport</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Quick Controls inside Navy Header: Status & Transfer Window Relevance */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                {isHe ? 'סטטוס מו״מ' : 'Negotiation Stage'}
              </span>
              <select
                value={fp.negotiationStatus}
                onChange={e => handleStatusChange(e.target.value as ForeignNegotiationStatus)}
                className="w-full px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-800/90 border border-slate-700 text-white focus:outline-hidden focus:ring-1 focus:ring-gold-400"
              >
                {FOREIGN_STATUS_OPTIONS.map(s => (
                  <option key={s.value} value={s.value}>
                    {isHe ? s.he : s.en}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                {isHe ? 'רלוונטיות לחלון' : 'Window Relevance'}
              </span>
              <select
                value={fp.windowRelevance || 'Immediate'}
                onChange={e => handleWindowChange(e.target.value as WindowRelevance)}
                className="w-full px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-800/90 border border-slate-700 text-gold-200 focus:outline-hidden focus:ring-1 focus:ring-gold-400"
              >
                {WINDOW_RELEVANCE_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>
                    {isHe ? opt.he : opt.en}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="p-5 space-y-5 flex-1">
          {/* Player Club, Target Markets & Salary Info */}
          <div className="grid grid-cols-2 gap-3 text-xs pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-[11px] text-slate-400 dark:text-slate-500 block">
                {isHe ? 'קבוצה נוכחית / אחרונה' : 'Current / Last Club'}
              </span>
              <span className="font-semibold text-slate-900 dark:text-white block mt-0.5 truncate">
                {fp.currentClub}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate block">
                {fp.currentLeague}
                {fp.currentContractExpiryDate && (
                  <>
                    {' '}· {isHe ? 'סיום חוזה' : 'Exp.'}{' '}
                    <span className="font-mono tabular-nums">{fp.currentContractExpiryDate}</span>
                  </>
                )}
              </span>
            </div>

            <div>
              <span className="text-[11px] text-slate-400 dark:text-slate-500 block">
                {isHe ? 'יעדי שיבוץ ועמלה משוערת' : 'Targets & Est. Commission'}
              </span>
              <span className="font-semibold text-slate-900 dark:text-white block mt-0.5 truncate">
                {(fp.targetMarkets || []).map(getMarketLabel).join(' · ')}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 block">
                {offerSummary.estimatedCommission > 0
                  ? `${isHe ? 'עמלה משוערת ' : 'Est. comm. '}${formatDealMoney(offerSummary.estimatedCommission, currency, currency)}`
                  : fp.salaryExpectations || (isHe ? 'ציפיות שכר לא הוזנו' : 'Salary TBD')}
              </span>
            </div>
          </div>

          {offerSummary.hasSigned && onApplyDealToRoster && (
            <div className="flex items-center justify-between gap-2 p-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30">
              <div className="min-w-0">
                <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {fp.rosterApplied
                      ? isHe ? 'הסגל עודכן מהעסקה' : 'Synced to Roster'
                      : isHe ? 'עסקה נחתמה — מוכן לעדכון סגל' : 'Deal Signed — Ready to Sync'}
                  </span>
                </div>
                {fp.rosterAppliedAt && (
                  <span className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {fp.rosterAppliedAt}
                  </span>
                )}
              </div>
              {!fp.rosterApplied && (
                <button
                  type="button"
                  onClick={() => onApplyDealToRoster(fp)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white shrink-0 whitespace-nowrap"
                >
                  {isLinked ? (
                    <RefreshCw className="w-3.5 h-3.5" />
                  ) : (
                    <UserPlus className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isLinked
                      ? isHe ? 'עדכן סגל' : 'Update Roster'
                      : isHe ? 'הוסף לסגל' : 'Add to Roster'}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Clubs Offered To & Per-Club Response Tracker */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>
                    {isHe ? 'הצעות לקבוצות ומעקב ימים' : 'Clubs Offered To & Response Tracker'}
                  </span>
                  <span className="font-mono tabular-nums text-slate-400 font-semibold">
                    ({fp.clubsOfferedTo?.length || 0})
                  </span>
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isHe
                    ? 'מונה ימים נפרד לכל קבוצה מרגע שליחת ההצעה'
                    : 'Live elapsed days per club while awaiting a response'}
                </p>
              </div>

              {onUpdateForeignProspect && (
                <button
                  type="button"
                  onClick={() => setShowAddOffer(prev => !prev)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-500 text-white transition-colors shrink-0 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isHe ? 'הוסף הצעה לקבוצה' : 'Add Club Offer'}</span>
                </button>
              )}
            </div>

            {/* Quick Inline Add Club Offer Form */}
            {showAddOffer && onUpdateForeignProspect && (
              <form
                onSubmit={handleQuickAddOffer}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {isHe ? 'שם קבוצה' : 'Club Name'}
                    </label>
                    <input
                      type="text"
                      required
                      list="drawer-club-suggestions"
                      value={newClubName}
                      onChange={e => setNewClubName(e.target.value)}
                      placeholder={isHe ? 'לדוגמה: מכבי חיפה / Braga' : 'e.g. Kiryat Gat / FC Basel'}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                    <datalist id="drawer-club-suggestions">
                      {isMale
                        ? maleSuggestions.map(c => (
                            <option key={c.id} value={formatMaleClubValue(c, language)} />
                          ))
                        : ISRAELI_WOMEN_CLUBS.map(c => (
                            <option key={c.id} value={formatWomenClubValue(c, language)} />
                          ))}
                    </datalist>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        {isHe ? 'תאריך הצעה' : 'Offer Date'}
                      </label>
                      <input
                        type="date"
                        value={newOfferDate}
                        onChange={e => setNewOfferDate(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        {isHe ? 'סטטוס' : 'Status'}
                      </label>
                      <select
                        value={newOfferStatus}
                        onChange={e => setNewOfferStatus(e.target.value as ClubOfferStatus)}
                        className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      >
                        {OFFER_STATUS_OPTIONS.map(o => (
                          <option key={o.value} value={o.value}>
                            {isHe ? o.he : o.en}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newOfferNotes}
                    onChange={e => setNewOfferNotes(e.target.value)}
                    placeholder={isHe ? 'הערה אופציונלית (לדוגמה: נשלח למנהל המקצועי)' : 'Optional note (e.g. sent to sporting director)'}
                    className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAddOffer(false)}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white"
                  >
                    {isHe ? 'שמור הצעה' : 'Save'}
                  </button>
                </div>
              </form>
            )}

            {/* Club Offer Rows */}
            {(fp.clubsOfferedTo || []).length > 0 ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                {fp.clubsOfferedTo.map(offer => {
                  const daysElapsed = getClubOfferDaysElapsed(
                    offer,
                    fp.updatedAt || fp.createdAt
                  );
                  const awaiting = isOfferAwaitingResponse(offer);
                  return (
                    <div
                      key={offer.id}
                      className="p-3 bg-white dark:bg-slate-900/80 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ClubCrestBadge
                            clubName={offer.clubName}
                            sizeClass="w-7 h-7"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {offer.clubName}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums flex items-center gap-1.5">
                              <span>
                                {offer.date
                                  ? `${isHe ? 'הוגשה ב-' : 'Sent'} ${offer.date}`
                                  : isHe
                                  ? 'ללא תאריך הצעה'
                                  : 'No date set'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Per-Club Elapsed Counter Badge */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          {awaiting ? (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-mono tabular-nums font-bold whitespace-nowrap ${getClubOfferCounterStyle(
                                daysElapsed
                              )}`}
                            >
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>
                                {isHe ? `${daysElapsed} י׳ ללא מענה` : `${daysElapsed}d no response`}
                              </span>
                            </span>
                          ) : (
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap ${
                                offer.status === 'Signed' || offer.status === 'Terms Agreed'
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                  : offer.status === 'Offer Received'
                                  ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                  : offer.status === 'Interested'
                                  ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {OFFER_STATUS_OPTIONS.find(o => o.value === offer.status)?.[isHe ? 'he' : 'en'] || offer.status}
                            </span>
                          )}
                        </div>
                      </div>

                      {(offer.moveType || offer.salaryMonthly || offer.contractMonths || offer.transferFee || offer.trainingCompensation || offer.commissionPct || offer.responseDeadline) && (
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {offer.moveType && (
                            <span className="font-sans font-semibold text-slate-600 dark:text-slate-400">
                              {getMoveTypeLabel(offer.moveType, language)}
                            </span>
                          )}
                          {offer.salaryMonthly ? (
                            <span>
                              {CURRENCY_SYMBOLS[offer.salaryCurrency || currency]}
                              {offer.salaryMonthly.toLocaleString('en-US')}/mo
                            </span>
                          ) : null}
                          {offer.contractMonths ? <span>· {offer.contractMonths}m</span> : null}
                          {offer.transferFee ? (
                            <span>· {isHe ? 'העברה' : 'Fee'} {formatDealMoney(offer.transferFee, offer.salaryCurrency || currency, currency)}</span>
                          ) : null}
                          {offer.trainingCompensation ? (
                            <span>· {isHe ? 'הכשרה' : 'Comp.'} {formatDealMoney(offer.trainingCompensation, offer.salaryCurrency || currency, currency)}</span>
                          ) : null}
                          {offer.commissionPct ? (
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                              · {offer.commissionPct}%
                              {estimateOfferCommission(offer, currency) > 0
                                ? ` (${formatDealMoney(estimateOfferCommission(offer, currency), currency, currency)})`
                                : ''}
                            </span>
                          ) : null}
                          {offer.responseDeadline && (
                            <span className="text-amber-700 dark:text-amber-400">
                              · {isHe ? 'דדליין' : 'Due'} {offer.responseDeadline}
                            </span>
                          )}
                        </div>
                      )}

                      {offer.notes && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                          {offer.notes}
                        </p>
                      )}

                      {/* Inline Controls: Editable Date, Follow-up Reset, Status Select, Delete */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="date"
                            value={offer.date || ''}
                            onChange={e => handleOfferDateChange(offer.id, e.target.value)}
                            aria-label="Offer date"
                            className="px-2 py-1 text-[11px] font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                          />
                          {awaiting && daysElapsed >= 3 && (
                            <button
                              type="button"
                              onClick={() => handleFollowUpToday(offer.id)}
                              title={isHe ? 'רענן תאריך הצעה להיום (תזכורת נשלחה)' : 'Reset timer to today (followed up)'}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>{isHe ? 'פולואפ היום' : 'Followed up'}</span>
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <select
                            value={offer.status}
                            onChange={e =>
                              handleOfferStatusChange(offer.id, e.target.value as ClubOfferStatus)
                            }
                            className="px-2 py-1 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                          >
                            {OFFER_STATUS_OPTIONS.map(o => (
                              <option key={o.value} value={o.value}>
                                {isHe ? o.he : o.en}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleRemoveOffer(offer.id)}
                            title={isHe ? 'הסר הצעה' : 'Remove offer'}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                {isHe
                  ? 'עדיין לא נשלחו הצעות לקבוצות. לחץ על "הוסף הצעה לקבוצה" למעקב זמנים.'
                  : 'No clubs pitched yet. Add a club offer above to start tracking response time.'}
              </div>
            )}
          </div>

          {/* Agent Notes & Profile Link */}
          {(fp.agentNotes || fp.profileLink) && (
            <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              {fp.agentNotes && (
                <div>
                  <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 block mb-1">
                    {isHe ? 'הערות סוכן' : 'Agent Notes'}
                  </span>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {fp.agentNotes}
                  </p>
                </div>
              )}

              {fp.profileLink && (
                <a
                  href={fp.profileLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isHe ? 'פתח פרופיל / וידאו חיצוני' : 'Open Highlight / Profile Link'}</span>
                </a>
              )}
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span className={`px-2 py-0.5 rounded-md border font-semibold ${windowMeta.badgeClass}`}>
              {getWindowRelevanceLabel(fp.windowRelevance, language, true)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {onRequestDeleteForeignProspect && (
              <button
                type="button"
                onClick={() => onRequestDeleteForeignProspect(fp)}
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                title={isHe ? 'מחק מועמד/ת' : 'Delete Prospect'}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            {onEditForeignProspect && (
              <button
                type="button"
                onClick={() => onEditForeignProspect(fp)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-white transition-colors whitespace-nowrap"
              >
                <Edit className="w-3.5 h-3.5" />
                <span>{isHe ? 'ערוך תיק מלא' : 'Edit Dossier'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== AGENCY CANDIDATE INSPECTOR ====================
  const prospect = item.data;
  const isMale = prospect.gender === 'Male';
  const posMap = isMale ? MALE_POSITION_TRANSLATIONS : POSITION_TRANSLATIONS;
  const posLabel = posMap[language][prospect.position] || prospect.position;
  const youthCat = prospect.youthCategory || 'Senior';
  const hasVideo = Boolean(prospect.videoUrl && prospect.videoUrl.trim().length > 0);
  const windowMeta = getWindowRelevanceMeta(prospect.windowRelevance);
  const isEu = isEuCountry(prospect.nationality, prospect.countryCode);

  const initials = prospect.name
    .split(' ')
    .map(part => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleCandidateWindowChange = (nextWindow: WindowRelevance) => {
    if (!onUpdateProspect) return;
    onUpdateProspect({
      ...prospect,
      windowRelevance: nextWindow
    });
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs flex flex-col">
      {/* Dark Executive #0F172A Header */}
      <div className="bg-[#0F172A] text-white px-5 py-4 space-y-3.5 border-b border-gold-500/30">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gold-300 whitespace-nowrap">
              {prospect.scope === 'International' ? (
                <Globe className="w-3.5 h-3.5" />
              ) : (
                <MapPin className="w-3.5 h-3.5" />
              )}
              <span>{isHe ? 'מועמד/ת לגיוס בסוכנות' : 'Candidate Deal Briefing'}</span>
            </span>
            <span className="text-[11px] text-slate-400 truncate">
              · {prospect.assignedAgent}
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
                aria-label="Close drawer"
                className="lg:hidden p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 ml-1"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Profile Row */}
        <div className="flex items-center gap-3 min-w-0">
          {prospect.photoUrl ? (
            <img
              src={prospect.photoUrl}
              alt={prospect.name}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl object-cover border border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700 text-gold-300 font-bold text-sm flex items-center justify-center shrink-0">
              {initials}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
                {prospect.name}
              </h3>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  isMale
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-400/30'
                    : 'bg-rose-500/20 text-rose-200 border border-rose-400/30'
                }`}
              >
                {isMale ? (isHe ? 'גברים' : 'Male') : isHe ? 'נשים' : 'Female'}
              </span>
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${getYouthBadgeColor(youthCat)}`}>
                {youthCat}
              </span>
            </div>

            <div className="text-xs text-slate-300 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span>{posLabel}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="font-mono tabular-nums">{prospect.age} {isHe ? 'ש׳' : 'y/o'}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>{prospect.nationality}</span>
              {isEu && (
                <>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="text-emerald-300 font-semibold">EU</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Stage & Window / Priority Quick Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
              {isHe ? 'שלב בשיחות' : 'Pipeline Stage'}
            </span>
            <select
              value={prospect.talkStage}
              onChange={e => onUpdateProspectStage?.(prospect, e.target.value as TalkStage)}
              className="w-full px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-800/90 border border-slate-700 text-white focus:outline-hidden focus:ring-1 focus:ring-gold-400"
            >
              {CANDIDATE_STAGES.map(st => (
                <option key={st} value={st}>
                  {st === 'Signed' ? t.signToAgency : st}
                </option>
              ))}
            </select>
          </div>

          {prospect.scope === 'International' ? (
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                {isHe ? 'רלוונטיות לחלון' : 'Window Relevance'}
              </span>
              <select
                value={prospect.windowRelevance || 'Immediate'}
                onChange={e => handleCandidateWindowChange(e.target.value as WindowRelevance)}
                className="w-full px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-800/90 border border-slate-700 text-gold-200 focus:outline-hidden focus:ring-1 focus:ring-gold-400"
              >
                {WINDOW_RELEVANCE_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>
                    {isHe ? opt.he : opt.en}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                {isHe ? 'עדיפות גיוס' : 'Agency Priority'}
              </span>
              <select
                value={prospect.priority}
                onChange={e =>
                  onUpdateProspect?.({
                    ...prospect,
                    priority: e.target.value as 'High' | 'Medium' | 'Low'
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-800/90 border border-slate-700 text-gold-200 focus:outline-hidden focus:ring-1 focus:ring-gold-400"
              >
                <option value="High">{isHe ? 'עדיפות גבוהה (High)' : 'High Priority'}</option>
                <option value="Medium">{isHe ? 'עדיפות בינונית (Medium)' : 'Medium Priority'}</option>
                <option value="Low">{isHe ? 'עדיפות נמוכה (Low)' : 'Low Priority'}</option>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Candidate Body */}
      <div className="p-5 space-y-4 flex-1">
        {/* Club, Priority & Target Wage */}
        <div className="grid grid-cols-2 gap-3 text-xs pb-3.5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <span className="text-[11px] text-slate-400 block">
              {isHe ? 'מועדון וליגה' : 'Current Club & League'}
            </span>
            <span className="font-semibold text-slate-900 dark:text-white block mt-0.5 truncate">
              {prospect.currentClub}
            </span>
            <span className="text-[11px] text-slate-500 truncate block">{prospect.league}</span>
          </div>

          <div>
            <span className="text-[11px] text-slate-400 block">
              {isHe ? 'עדיפות ושכר יעד' : 'Priority & Target'}
            </span>
            <span
              className={`font-bold block mt-0.5 ${
                prospect.priority === 'High'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {prospect.priority} Priority · {prospect.scope}
            </span>
            {prospect.targetSalaryAmount && prospect.targetSalaryAmount > 0 ? (
              <span className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 flex items-center gap-1 mt-0.5">
                <Banknote className="w-3 h-3" />
                {formatSalary(
                  prospect.targetSalaryAmount,
                  prospect.targetSalaryCurrency || currency,
                  currency,
                  prospect.targetSalaryPeriod || 'Monthly',
                  language
                )}
              </span>
            ) : (
              <span className="text-[11px] text-slate-400 block">
                {isHe ? 'לא הוזן יעד שכר' : 'No salary target'}
              </span>
            )}
          </div>
        </div>

        {/* Video Reel */}
        {hasVideo ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-white p-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-lg bg-emerald-600 text-white shrink-0">
                <Play className="w-3.5 h-3.5 fill-current" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-semibold block truncate">
                  {prospect.videoTitle || 'Scouting Video Reel'}
                </span>
                <span className="text-[11px] text-slate-400 block truncate">
                  {prospect.videoDescription || (isHe ? 'צפה בקטע הווידאו' : 'Match footage & highlights')}
                </span>
              </div>
            </div>
            {onWatchVideo && (
              <button
                type="button"
                onClick={() => onWatchVideo(prospect)}
                className="px-3 py-1.5 text-xs font-bold bg-white text-slate-900 rounded-lg hover:bg-emerald-400 transition-colors shrink-0 whitespace-nowrap"
              >
                {t.watchVideo}
              </button>
            )}
          </div>
        ) : (
          <div className="px-3 py-2 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5 text-[11px]">
              <Video className="w-3.5 h-3.5" />
              {t.noVideoAttached}
            </span>
            {onEditProspect && (
              <button
                type="button"
                onClick={() => onEditProspect(prospect)}
                className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                + {isHe ? 'הוסף וידאו' : 'Add Video'}
              </button>
            )}
          </div>
        )}

        {/* Scouting Intelligence */}
        <div className="space-y-2 text-xs pb-3.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              {t.dominantFoot}{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {prospect.scoutingReport.dominantFoot}
              </strong>
            </span>
            <span>
              {t.height}{' '}
              <strong className="text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                {prospect.scoutingReport.heightCm} cm
              </strong>
            </span>
            <span>
              {t.intlCaps}{' '}
              <strong className="text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                {prospect.scoutingReport.internationalCaps}
              </strong>
            </span>
          </div>

          {prospect.scoutingReport.tacticalFit && (
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {prospect.scoutingReport.tacticalFit}
            </p>
          )}

          {prospect.scoutingReport.strengths?.length > 0 && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {isHe ? 'חוזקות:' : 'Strengths:'}{' '}
              </span>
              {prospect.scoutingReport.strengths.join(' · ')}
            </div>
          )}
        </div>

        {/* Conversation Log Timeline */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
              <span>{t.talkHistory}</span>
              <span className="font-mono tabular-nums text-slate-400">
                ({prospect.conversationHistory.length})
              </span>
            </h4>
            {onOpenConversationLog && (
              <button
                type="button"
                onClick={() => onOpenConversationLog(prospect)}
                className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
              >
                + {isHe ? 'תעד שיחה' : 'Log Talk'}
              </button>
            )}
          </div>

          {prospect.conversationHistory.length > 0 ? (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {[...prospect.conversationHistory]
                .reverse()
                .slice(0, 4)
                .map(entry => (
                  <div
                    key={entry.id}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {entry.channel} · {entry.loggedBy}
                      </span>
                      <span className="font-mono tabular-nums">{entry.date}</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 text-[11px] leading-snug">
                      {entry.summary}
                    </p>
                    {entry.nextAction && (
                      <div className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                        {t.nextAction} {entry.nextAction}
                      </div>
                    )}
                  </div>
                ))}
            </div>
          ) : (
            <div className="text-[11px] text-slate-400 italic">
              {isHe ? 'אין שיחות מתועדות עדיין.' : 'No conversation logs recorded yet.'}
            </div>
          )}
        </div>
      </div>

      {/* Candidate Footer Actions */}
      <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        {prospect.scope === 'International' ? (
          <span className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${windowMeta.badgeClass}`}>
            {getWindowRelevanceLabel(prospect.windowRelevance, language, true)}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <MapPin className="w-3.5 h-3.5" />
            <span>{isHe ? 'החתמה מקומית בסוכנות' : 'Local Agency Signing'}</span>
          </span>
        )}

        <div className="flex items-center gap-2">
          {onRequestDeleteProspect && (
            <button
              type="button"
              onClick={() => onRequestDeleteProspect(prospect)}
              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
              title={isHe ? 'מחק מועמד/ת' : 'Delete Candidate'}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          {onEditProspect && (
            <button
              type="button"
              onClick={() => onEditProspect(prospect)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Edit className="w-3.5 h-3.5" />
              <span>{isHe ? 'ערוך' : 'Edit'}</span>
            </button>
          )}
          {onSignProspectToRoster && (
            <button
              type="button"
              onClick={() => onSignProspectToRoster(prospect)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white transition-colors whitespace-nowrap"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>{t.signToAgency}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
