import { ClubOfferEntry, ForeignProspect, Language, WindowRelevance } from '../types/player';

export const FOREIGN_STATUS_STALE_DAYS = 5;
export const CLUB_OFFER_FOLLOWUP_DAYS = 4;
export const CLUB_OFFER_OVERDUE_DAYS = 8;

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

export interface AwaitingOfferSummary {
  awaitingCount: number;
  maxDays: number;
  stalledClub: ClubOfferEntry | null;
  totalOffers: number;
  interestedCount: number;
}

/**
 * Summarizes per-club awaiting response status across all clubs offered to for a foreign prospect.
 */
export function getForeignProspectOfferSummary(
  prospect: ForeignProspect,
  referenceDate: Date = new Date()
): AwaitingOfferSummary {
  const offers = prospect.clubsOfferedTo || [];
  const fallbackDate = prospect.updatedAt || prospect.createdAt;
  let awaitingCount = 0;
  let maxDays = 0;
  let stalledClub: ClubOfferEntry | null = null;
  let interestedCount = 0;

  for (const offer of offers) {
    if (offer.status === 'Interested') {
      interestedCount++;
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

  return {
    awaitingCount,
    maxDays,
    stalledClub,
    totalOffers: offers.length,
    interestedCount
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
