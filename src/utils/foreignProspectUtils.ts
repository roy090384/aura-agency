import {
  ClubOfferEntry,
  ClubOfferStatus,
  Currency,
  DealMoveType,
  DealType,
  ForeignProspect,
  Language,
  WindowRelevance
} from '../types/player';
import { CURRENCY_SYMBOLS, convertCurrency } from './currency';

export const FOREIGN_STATUS_STALE_DAYS = 5;
export const CLUB_OFFER_FOLLOWUP_DAYS = 4;
export const CLUB_OFFER_OVERDUE_DAYS = 8;

export interface DealTypeOption {
  value: DealType;
  en: string;
  shortEn: string;
  he: string;
  shortHe: string;
  accentText: string;
  accentBar: string;
  badgeClass: string;
}

export const DEAL_TYPE_OPTIONS: DealTypeOption[] = [
  {
    value: 'inbound',
    en: 'Inbound Foreign',
    shortEn: 'Inbound',
    he: 'שחקנים זרים (ייבוא)',
    shortHe: 'זרים',
    accentText: 'text-sky-700 dark:text-sky-400',
    accentBar: 'bg-sky-500',
    badgeClass:
      'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800'
  },
  {
    value: 'client_move',
    en: 'Client Move',
    shortEn: 'Client Move',
    he: 'מעבר שחקנ/ית שלנו',
    shortHe: 'מעבר לקבוצה',
    accentText: 'text-amber-700 dark:text-gold-400',
    accentBar: 'bg-gold-500',
    badgeClass:
      'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
  },
  {
    value: 'renewal',
    en: 'Renewal / Offer',
    shortEn: 'Renewal',
    he: 'חידוש / הצעה נכנסת',
    shortHe: 'חידוש חוזה',
    accentText: 'text-emerald-700 dark:text-emerald-400',
    accentBar: 'bg-emerald-500',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
  }
];

export const DEAL_MOVE_TYPE_OPTIONS: { value: DealMoveType; en: string; he: string }[] = [
  { value: 'Permanent', en: 'Permanent', he: 'העברה קבועה' },
  { value: 'Loan', en: 'Loan', he: 'השאלה' },
  { value: 'Free', en: 'Free Agent', he: 'שחקנ/ית חופשית' },
  { value: 'Trial', en: 'Trial', he: 'מבחנים' },
  { value: 'Renewal', en: 'Renewal', he: 'חידוש חוזה' }
];

export function getDealType(prospect: Pick<ForeignProspect, 'dealType'>): DealType {
  if (prospect.dealType === 'client_move' || prospect.dealType === 'renewal') {
    return prospect.dealType;
  }
  return 'inbound';
}

export function getDealTypeMeta(value?: DealType): DealTypeOption {
  return DEAL_TYPE_OPTIONS.find(o => o.value === value) || DEAL_TYPE_OPTIONS[0];
}

export function getMoveTypeLabel(value: DealMoveType | undefined, language: Language): string {
  if (!value) return '';
  const found = DEAL_MOVE_TYPE_OPTIONS.find(m => m.value === value);
  return found ? (language === 'he' ? found.he : found.en) : value;
}

const OFFER_STATUS_RANK: Record<ClubOfferStatus, number> = {
  Signed: 6,
  'Terms Agreed': 5,
  'Offer Received': 4,
  Interested: 3,
  Reviewing: 2,
  Sent: 1,
  Declined: 0
};

export interface WindowRelevanceOption {
  value: WindowRelevance;
  en: string;
  shortEn: string;
  he: string;
  shortHe: string;
  badgeClass: string;
}

export const WINDOW_RELEVANCE_OPTIONS: WindowRelevanceOption[] = [
  {
    value: 'Immediate',
    en: 'Immediate / Free Agent',
    shortEn: 'Immediate',
    he: 'מיידי / חופשי',
    shortHe: 'מיידי',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
  },
  {
    value: 'Winter Window',
    en: 'Winter Window (Jan)',
    shortEn: 'Winter Window',
    he: 'חלון חורף (ינואר)',
    shortHe: 'חלון חורף',
    badgeClass:
      'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800'
  },
  {
    value: 'Summer Window',
    en: 'Summer Window (Jul)',
    shortEn: 'Summer Window',
    he: 'חלון קיץ (יולי)',
    shortHe: 'חלון קיץ',
    badgeClass:
      'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
  },
  {
    value: 'Next Season',
    en: 'Next Season / Long-Term',
    shortEn: 'Next Season',
    he: 'עונה הבאה / טווח ארוך',
    shortHe: 'עונה הבאה',
    badgeClass:
      'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
  }
];

export function getWindowRelevanceMeta(value?: WindowRelevance): WindowRelevanceOption {
  return (
    WINDOW_RELEVANCE_OPTIONS.find(opt => opt.value === value) ||
    WINDOW_RELEVANCE_OPTIONS[0]
  );
}

export function getWindowRelevanceLabel(
  value: WindowRelevance | undefined,
  language: Language,
  short = true
): string {
  const meta = getWindowRelevanceMeta(value);
  if (language === 'he') return short ? meta.shortHe : meta.he;
  return short ? meta.shortEn : meta.en;
}

export function calculateDaysElapsedFromDate(
  dateStr?: string,
  referenceDate: Date = new Date()
): number {
  if (!dateStr) return 0;

  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())
    ? new Date(`${dateStr.trim()}T00:00:00`)
    : new Date(dateStr);

  if (isNaN(parsed.getTime())) return 0;

  const refDayStart = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const parsedDayStart = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  );

  const diffMs = refDayStart.getTime() - parsedDayStart.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

/**
 * Parses a date string (YYYY-MM-DD or full ISO timestamp) and returns
 * whole days elapsed since the prospect's negotiation status was last set/changed.
 */
export function getDaysSinceForeignStatusChange(
  prospect: ForeignProspect,
  referenceDate: Date = new Date()
): number {
  const refStr = prospect.statusUpdatedAt || prospect.updatedAt || prospect.createdAt;
  return calculateDaysElapsedFromDate(refStr, referenceDate);
}

export function isForeignProspectStatusStale(
  prospect: ForeignProspect,
  thresholdDays: number = FOREIGN_STATUS_STALE_DAYS,
  referenceDate: Date = new Date()
): boolean {
  return getDaysSinceForeignStatusChange(prospect, referenceDate) >= thresholdDays;
}

/**
 * Returns true while an offer is waiting on a club reply ('Sent' or 'Reviewing').
 */
export function isOfferAwaitingResponse(offer: ClubOfferEntry): boolean {
  return offer.status === 'Sent' || offer.status === 'Reviewing';
}

export function isOfferPositive(offer: ClubOfferEntry): boolean {
  return (
    offer.status === 'Interested' ||
    offer.status === 'Offer Received' ||
    offer.status === 'Terms Agreed' ||
    offer.status === 'Signed'
  );
}

/**
 * Whole days elapsed since a specific club offer was sent.
 * Falls back to prospect.updatedAt / prospect.createdAt for legacy records lacking offer.date.
 */
export function getClubOfferDaysElapsed(
  offer: ClubOfferEntry,
  prospectFallbackDate?: string,
  referenceDate: Date = new Date()
): number {
  const refStr = offer.date || prospectFallbackDate;
  return calculateDaysElapsedFromDate(refStr, referenceDate);
}

/**
 * Picks the strongest / furthest-along offer on a deal for summary display or comparison highlighting.
 */
export function getPrimaryClubOffer(prospect: ForeignProspect): ClubOfferEntry | null {
  const offers = prospect.clubsOfferedTo || [];
  if (offers.length === 0) return null;
  return [...offers].sort((a, b) => {
    const rankDiff = (OFFER_STATUS_RANK[b.status] ?? 0) - (OFFER_STATUS_RANK[a.status] ?? 0);
    if (rankDiff !== 0) return rankDiff;
    const salA = a.salaryMonthly ? convertCurrency(a.salaryMonthly, a.salaryCurrency || 'EUR', 'EUR') : 0;
    const salB = b.salaryMonthly ? convertCurrency(b.salaryMonthly, b.salaryCurrency || 'EUR', 'EUR') : 0;
    if (salB !== salA) return salB - salA;
    return (b.date || '').localeCompare(a.date || '');
  })[0];
}

export function getSignedClubOffer(prospect: ForeignProspect): ClubOfferEntry | null {
  const offers = prospect.clubsOfferedTo || [];
  return offers.find(o => o.status === 'Signed') || null;
}

/**
 * Returns estimated agent commission in the requested display currency.
 */
export function estimateOfferCommission(
  offer: ClubOfferEntry,
  displayCurrency: Currency = 'EUR'
): number {
  const offerCurr: Currency = offer.salaryCurrency || 'EUR';
  if (typeof offer.commissionAmount === 'number' && offer.commissionAmount > 0) {
    return convertCurrency(offer.commissionAmount, offerCurr, displayCurrency);
  }
  const pct = typeof offer.commissionPct === 'number' && offer.commissionPct > 0
    ? offer.commissionPct
    : 0;
  if (pct === 0) return 0;

  const months = typeof offer.contractMonths === 'number' && offer.contractMonths > 0
    ? offer.contractMonths
    : 12;
  const totalSalary = (offer.salaryMonthly || 0) * months;
  const fee = offer.transferFee || 0;
  const grossBasis = totalSalary + fee;
  if (grossBasis <= 0) return 0;
  return convertCurrency(Math.round((grossBasis * pct) / 100), offerCurr, displayCurrency);
}

/**
 * Returns the strongest competing offer ID by normalized salary (EUR) when 2+ offers carry salary data.
 */
export function getBestOfferBySalaryId(offers: ClubOfferEntry[]): string | null {
  let bestId: string | null = null;
  let bestVal = 0;
  let countWithSalary = 0;
  for (const o of offers) {
    if (o.status === 'Declined') continue;
    if (typeof o.salaryMonthly === 'number' && o.salaryMonthly > 0) {
      countWithSalary++;
      const eurVal = convertCurrency(o.salaryMonthly, o.salaryCurrency || 'EUR', 'EUR');
      if (eurVal > bestVal) {
        bestVal = eurVal;
        bestId = o.id;
      }
    }
  }
  return countWithSalary >= 2 ? bestId : null;
}

export function formatDealMoney(
  amount: number | undefined,
  fromCurrency: Currency = 'EUR',
  displayCurrency: Currency = 'EUR'
): string {
  if (!amount || amount <= 0 || isNaN(amount)) return '';
  const converted = convertCurrency(amount, fromCurrency, displayCurrency);
  return `${CURRENCY_SYMBOLS[displayCurrency]}${new Intl.NumberFormat('en-US').format(converted)}`;
}

export interface AwaitingOfferSummary {
  awaitingCount: number;
  maxDays: number;
  stalledClub: ClubOfferEntry | null;
  totalOffers: number;
  interestedCount: number;
  activeOfferCount: number;
  hasSigned: boolean;
  primaryOffer: ClubOfferEntry | null;
  estimatedCommission: number;
}

/**
 * Summarizes per-club awaiting response status across all clubs offered to for a deal.
 */
export function getForeignProspectOfferSummary(
  prospect: ForeignProspect,
  referenceDate: Date = new Date(),
  displayCurrency: Currency = 'EUR'
): AwaitingOfferSummary {
  const offers = prospect.clubsOfferedTo || [];
  const fallbackDate = prospect.updatedAt || prospect.createdAt;
  let awaitingCount = 0;
  let maxDays = 0;
  let stalledClub: ClubOfferEntry | null = null;
  let interestedCount = 0;
  let activeOfferCount = 0;
  let hasSigned = false;

  for (const offer of offers) {
    if (offer.status === 'Signed') {
      hasSigned = true;
    }
    if (isOfferPositive(offer)) {
      interestedCount++;
    }
    if (offer.status === 'Offer Received' || offer.status === 'Terms Agreed') {
      activeOfferCount++;
    }
    if (isOfferAwaitingResponse(offer)) {
      awaitingCount++;
      const days = getClubOfferDaysElapsed(offer, fallbackDate, referenceDate);
      if (!stalledClub || days > maxDays) {
        maxDays = days;
        stalledClub = offer;
      }
    }
  }

  const primaryOffer = getPrimaryClubOffer(prospect);
  const estimatedCommission =
    primaryOffer && primaryOffer.status !== 'Declined'
      ? estimateOfferCommission(primaryOffer, displayCurrency)
      : 0;

  return {
    awaitingCount,
    maxDays,
    stalledClub,
    totalOffers: offers.length,
    interestedCount,
    activeOfferCount,
    hasSigned,
    primaryOffer,
    estimatedCommission
  };
}

export function getClubOfferCounterStyle(days: number): string {
  if (days >= CLUB_OFFER_OVERDUE_DAYS) {
    return 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';
  }
  if (days >= CLUB_OFFER_FOLLOWUP_DAYS) {
    return 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800';
  }
  return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
}

export function addMonthsToIsoDate(months: number, fromDateStr?: string): string {
  const base = fromDateStr && /^\d{4}-\d{2}-\d{2}$/.test(fromDateStr)
    ? new Date(`${fromDateStr}T00:00:00`)
    : new Date();
  if (isNaN(base.getTime())) {
    const fallback = new Date();
    fallback.setMonth(fallback.getMonth() + months);
    return fallback.toISOString().split('T')[0];
  }
  const d = new Date(base.getTime());
  d.setMonth(d.getMonth() + months);
  return d.toISOString().split('T')[0];
}

