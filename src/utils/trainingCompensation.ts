import { ClubCategory, IfaClub, getCategoryLabelHe, loadIfaClubs, lookupClubCategory } from '../data/ifaClubs';
import { convertMarketValueString, formatCurrencyAmount } from './currency';
import {
  Player,
  Currency,
  FemaleAgeBracket,
  FemaleParticipationTier,
  WomenLeagueTier,
  FemaleNationalTeamTier,
  FemaleTransferTrigger,
  FemaleLoanPeriod,
  FemaleTrainingSeason,
  FemalePlayerRegulationData,
  MaleTransferTrigger,
  MaleTariffCategory,
  MaleYearSettings,
  MalePlayerRegulationData,
  getPlayerParentClubName
} from '../types/player';

export type {
  FemaleAgeBracket,
  FemaleParticipationTier,
  WomenLeagueTier,
  FemaleNationalTeamTier,
  FemaleTransferTrigger,
  FemaleLoanPeriod,
  FemaleTrainingSeason,
  FemalePlayerRegulationData,
  MaleTransferTrigger,
  MaleTariffCategory,
  MaleYearSettings,
  MalePlayerRegulationData
};

export type TrainingAgeMale = 12 | 13 | 14 | 15 | 16 | 17;

export const MALE_TRAINING_AGES: TrainingAgeMale[] = [12, 13, 14, 15, 16, 17];

/**
 * Second Schedule (תוספת שנייה - תקנון מעמד והעברות של שחקנים קטינים, מהדורת אוגוסט 2026)
 * Base Annual Tariffs in ILS (₪) by Category (1-4 + IFA Academy) and Calendar Age (12-17)
 */
export const MALE_ANNUAL_TARIFFS: Record<MaleTariffCategory, Record<TrainingAgeMale, number>> = {
  1: { 12: 7375, 13: 7375, 14: 28125, 15: 37500, 16: 48875, 17: 58250 },
  2: { 12: 5364, 13: 5364, 14: 16903, 15: 22538, 16: 28173, 17: 33807 },
  3: { 12: 2634, 13: 2634, 14: 7903, 15: 10538, 16: 13173, 17: 15807 },
  4: { 12: 1527, 13: 1527, 14: 4583, 15: 6111, 16: 7638, 17: 9166 },
  ACADEMY: { 12: 6369, 13: 6369, 14: 22514, 15: 30019, 16: 38524, 17: 46028 }
};

export const MALE_CUMULATIVE_MAX: Record<MaleTariffCategory, number> = {
  1: 187500,
  2: 112692,
  3: 52692,
  4: 30555,
  ACADEMY: 149823
};

export const MALE_TRANSFER_TRIGGER_OPTIONS: {
  value: MaleTransferTrigger;
  labelHe: string;
  labelEn: string;
  isCompensable: boolean;
}[] = [
  {
    value: 'UNILATERAL_NOTICE',
    labelHe: 'הודעת עזיבה חד-צדדית בכתב (סעיפים 11 / 12)',
    labelEn: 'Written Unilateral Departure Notice (Articles 11 / 12)',
    isCompensable: true
  },
  {
    value: 'END_OF_TRAINING_AGREEMENT',
    labelHe: 'פקיעת הסכם הכשרה לתקופה קצובה (בהיותו קטין)',
    labelEn: 'Expiration of Fixed-Term Training Agreement (while minor)',
    isCompensable: true
  },
  {
    value: 'SPORTS_LAW',
    labelHe: 'העברה מכוח חוק הספורט',
    labelEn: 'Transfer under the Israeli Sports Law',
    isCompensable: true
  },
  {
    value: 'CLUB_LIQUIDATION',
    labelHe: 'הפסקת פעילות המועדון עקב צו לפתיחת הליכים / פירוק',
    labelEn: 'Club Cessation via Insolvency / Liquidation Order',
    isCompensable: true
  },
  {
    value: 'CLUB_CANCELLED_OR_FAILED_RENEWAL',
    labelHe: 'המועדון ביטל רישום או לא חידש רישום במועד (פטור — 0 ₪)',
    labelEn: 'Club canceled or failed to renew registration on time (0 ILS)',
    isCompensable: false
  },
  {
    value: 'WRITTEN_WAIVER',
    labelHe: 'ויתור מפורש של המועדון המעביר בכתב (פטור — 0 ₪)',
    labelEn: 'Explicit Written Waiver by Releasing Club (0 ILS)',
    isCompensable: false
  },
  {
    value: 'OTHER_EXEMPT',
    labelHe: 'עילה אחרת ללא זכאות לדמי השבחה (0 ₪)',
    labelEn: 'Other Non-Qualifying Cause (0 ILS)',
    isCompensable: false
  }
];

export interface LoanPeriod {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

export interface MaleYearOverride {
  age: TrainingAgeMale;
  manualDays: number;
  membershipFee: number;
}

export interface MaleCalculationInput {
  transferringClubName: string;
  transferringCategory: ClubCategory;
  receivingClubName: string;
  receivingCategory: ClubCategory;
  ageInputMode: 'dob' | 'exact_age';
  birthDate: string; // YYYY-MM-DD
  exactAgeAtTransfer: number;
  transferDate: string; // YYYY-MM-DD (Determining Date)
  // Article 18 & 19 eligibility checks
  transferTrigger?: MaleTransferTrigger;
  isLoanClubOnly?: boolean;
  twoConsecutiveSeasons: boolean;
  playedAtLeast25PctMinutes: boolean;
  useMinutesPercentages?: boolean;
  clubLacksMinutesRecords?: boolean;
  primaryTeamMinutesPct?: number;
  secondaryTeamMinutesPct?: number;
  primaryTeamAppearancesPct?: number;
  secondaryTeamAppearancesPct?: number;
  cancelledOrWaivedInWriting: boolean;
  // Training periods
  periodInputMode: 'dates' | 'manual_days';
  registrationStartDate: string; // YYYY-MM-DD
  registrationEndDate: string;   // YYYY-MM-DD (typically transferDate)
  loanPeriods: LoanPeriod[];
  yearData: Record<TrainingAgeMale, MaleYearSettings>;
  // June 1 CPI adjustment %
  cpiAdjustmentPct?: number;
  // Article 31 (July 2026 Amendment): Bridge / Subsequent Transfer within 10 months
  hasSubsequentTransferWithin10Months?: boolean;
  subsequentTransferDate?: string;
  additionalClubName?: string;
  additionalClubCategory?: ClubCategory;
}

export type MaleAgeTrack = 'UNDER_12' | 'AGES_12_15' | 'AGES_15_17' | 'ADULT_17_PLUS' | 'UNKNOWN';

export interface MaleBreakdownRow {
  trainingAge: TrainingAgeMale;
  calendarYear: number;
  daysInCalendarYear: number; // 365 or 366
  governingCategory: MaleTariffCategory;
  annualTariff: number;
  daysInClub: number;
  effectiveRatioDays: number;
  baseProRataAmount: number;
  receivingMultiplier: number; // 1.0, 0.7, 0.35, or 0
  afterMultiplierAmount: number;
  under50PctMinutes: boolean;
  under50ReductionAmount: number;
  afterUnder50Amount: number;
  enteredMembershipFee: number;
  membershipFeeDeduction: number;
  netAmount: number;
}

export interface MaleBridgeTransferResult {
  enabled: boolean;
  within10Months: boolean | null;
  additionalClubName: string;
  additionalClubCategory: ClubCategory;
  directCompensation: number;
  initialCompensation: number;
  topUpDifference: number;
  noteHe: string;
}

export interface MaleCalculationResult {
  isEligible: boolean;
  disqualificationReasons: string[];
  ageAtTransfer: number | null;
  ageTrack: MaleAgeTrack;
  governingCategory: ClubCategory;
  receivingCategory: ClubCategory;
  receivingMultiplier: number;
  membershipFeeRule: 'ALL_YEARS' | 'CAT1_TO_CAT1_ONLY' | 'NONE';
  membershipFeeRuleReasonHe: string;
  bestPlayingTimePct: number | null;
  rows: MaleBreakdownRow[];
  totalBaseProRata: number;
  totalAfterMultiplier: number;
  totalUnder50Reduction: number;
  totalGrossBeforeFees: number;
  totalMembershipFees: number;
  subtotalBeforeCpi: number;
  cpiAdjustmentPct: number;
  cpiAdjustmentAmount: number;
  finalCompensation: number;
  bridgeTransfer?: MaleBridgeTransferResult;
}

// ---------- Date Helpers (UTC-safe calendar day arithmetic) ----------

export function isUtcLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getCalendarYearDays(year: number): number {
  return isUtcLeapYear(year) ? 366 : 365;
}

export function parseUtcDate(dateStr: string): Date | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function formatUtcDateIso(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addUtcDays(dateStr: string, days: number): string | null {
  const dt = parseUtcDate(dateStr);
  if (!dt) return null;
  const next = new Date(dt.getTime() + days * MS_PER_DAY);
  return formatUtcDateIso(next);
}

export function isWithinMonthsUtc(
  startIso: string,
  endIso: string,
  months: number
): boolean | null {
  const startDt = parseUtcDate(startIso);
  const endDt = parseUtcDate(endIso);
  if (!startDt || !endDt) return null;
  if (endDt.getTime() < startDt.getTime()) return false;

  const targetMonthIndex = startDt.getUTCMonth() + months;
  const targetYear = startDt.getUTCFullYear() + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(startDt.getUTCDate(), lastDayOfTargetMonth);
  const limitDt = new Date(Date.UTC(targetYear, normalizedMonth, clampedDay));

  return endDt.getTime() <= limitDt.getTime();
}

export function calculateExactAge(birthDateStr: string, targetDateStr: string): number | null {
  const birth = parseUtcDate(birthDateStr);
  const target = parseUtcDate(targetDateStr);
  if (!birth || !target) return null;

  let age = target.getUTCFullYear() - birth.getUTCFullYear();
  const mDiff = target.getUTCMonth() - birth.getUTCMonth();
  if (mDiff < 0 || (mDiff === 0 && target.getUTCDate() < birth.getUTCDate())) {
    age--;
  }
  return age;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Computes exact calendar days registered in the transferring club during a given calendarYear,
 * excluding any loan periods (also intersected cleanly so overlapping loans aren't double-counted).
 */
export function computeCalendarDaysInSpan(
  spanStart: Date,
  spanEnd: Date,
  regStartStr: string,
  regEndStr: string,
  transferDateStr: string,
  loanPeriods: LoanPeriod[]
): number {
  const regStart = parseUtcDate(regStartStr);
  const regEndRaw = parseUtcDate(regEndStr);
  const transferDt = parseUtcDate(transferDateStr);
  if (!regStart || !regEndRaw) return 0;

  const regEnd =
    transferDt && transferDt.getTime() < regEndRaw.getTime() ? transferDt : regEndRaw;

  if (regEnd.getTime() < regStart.getTime()) return 0;

  const activeStart = regStart.getTime() > spanStart.getTime() ? regStart : spanStart;
  const activeEnd = regEnd.getTime() < spanEnd.getTime() ? regEnd : spanEnd;

  if (activeEnd.getTime() < activeStart.getTime()) return 0;

  const totalRegDays = Math.floor((activeEnd.getTime() - activeStart.getTime()) / MS_PER_DAY) + 1;

  const validLoans = loanPeriods
    .map(lp => {
      const ls = parseUtcDate(lp.startDate);
      const le = parseUtcDate(lp.endDate);
      if (!ls || !le || le.getTime() < ls.getTime()) return null;
      const clampedStart = ls.getTime() > activeStart.getTime() ? ls : activeStart;
      const clampedEnd = le.getTime() < activeEnd.getTime() ? le : activeEnd;
      if (clampedEnd.getTime() < clampedStart.getTime()) return null;
      return { start: clampedStart.getTime(), end: clampedEnd.getTime() };
    })
    .filter((x): x is { start: number; end: number } => x !== null)
    .sort((a, b) => a.start - b.start);

  const mergedLoans: { start: number; end: number }[] = [];
  for (const interval of validLoans) {
    if (mergedLoans.length === 0) {
      mergedLoans.push({ ...interval });
    } else {
      const last = mergedLoans[mergedLoans.length - 1];
      if (interval.start <= last.end + MS_PER_DAY) {
        last.end = Math.max(last.end, interval.end);
      } else {
        mergedLoans.push({ ...interval });
      }
    }
  }

  let loanDays = 0;
  for (const m of mergedLoans) {
    loanDays += Math.floor((m.end - m.start) / MS_PER_DAY) + 1;
  }

  return Math.max(0, totalRegDays - loanDays);
}

export function computeCalendarDaysInYear(
  calendarYear: number,
  regStartStr: string,
  regEndStr: string,
  transferDateStr: string,
  loanPeriods: LoanPeriod[]
): number {
  const yearStart = new Date(Date.UTC(calendarYear, 0, 1));
  const yearEnd = new Date(Date.UTC(calendarYear, 11, 31));
  return computeCalendarDaysInSpan(
    yearStart,
    yearEnd,
    regStartStr,
    regEndStr,
    transferDateStr,
    loanPeriods
  );
}

export function getMaleTariffCategoryLabelHe(cat: MaleTariffCategory): string {
  if (cat === 'ACADEMY') return 'אקדמיית ההתאחדות';
  return getCategoryLabelHe(cat);
}

export function calculateMaleTrainingCompensation(
  input: MaleCalculationInput
): MaleCalculationResult {
  const transferDt = parseUtcDate(input.transferDate);
  const transferYear = transferDt ? transferDt.getUTCFullYear() : new Date().getUTCFullYear();

  const ageAtTransfer =
    input.ageInputMode === 'dob'
      ? calculateExactAge(input.birthDate, input.transferDate)
      : Number.isFinite(input.exactAgeAtTransfer)
      ? Math.floor(input.exactAgeAtTransfer)
      : null;

  const birthDt = parseUtcDate(input.birthDate);
  const birthYear =
    input.ageInputMode === 'dob' && birthDt
      ? birthDt.getUTCFullYear()
      : transferYear - Math.max(0, ageAtTransfer ?? 0);

  // Lower category between transferring & receiving club (Category 1 = highest, Category 4 = lowest)
  const governingCategory = Math.max(
    input.transferringCategory,
    input.receivingCategory
  ) as ClubCategory;

  // Step A: Determine age track on the determining date
  let ageTrack: MaleAgeTrack = 'UNKNOWN';
  if (ageAtTransfer !== null) {
    if (ageAtTransfer < 12) ageTrack = 'UNDER_12';
    else if (ageAtTransfer < 15) ageTrack = 'AGES_12_15';
    else if (ageAtTransfer < 17) ageTrack = 'AGES_15_17';
    else ageTrack = 'ADULT_17_PLUS';
  }

  // Receiving Club Multiplier & Membership Fee Deduction rules (Second Schedule Secs 7-11)
  let receivingMultiplier = 1.0;
  let membershipFeeRule: 'ALL_YEARS' | 'CAT1_TO_CAT1_ONLY' | 'NONE' = 'NONE';
  let membershipFeeRuleReasonHe = 'ללא ניכוי דמי חבר.';

  if (input.receivingCategory === 4) {
    receivingMultiplier = 0;
    membershipFeeRule = 'NONE';
    membershipFeeRuleReasonHe = 'הקבוצה הקולטת בקטגוריה 4 — פטור מלא מתשלום (0 ₪).';
  } else if (ageTrack === 'AGES_12_15') {
    receivingMultiplier = 1.0;
    membershipFeeRule = 'ALL_YEARS';
    membershipFeeRuleReasonHe =
      'גיל 12–15 (סעיפים 7–8 לתוספת): 100% מתעריף הקטגוריה הנמוכה בניכוי דמי חבר ששולמו בכל שנת אימון.';
  } else if (ageTrack === 'AGES_15_17') {
    if (input.receivingCategory === 1) {
      receivingMultiplier = 1.0;
      if (input.transferringCategory === 1) {
        membershipFeeRule = 'CAT1_TO_CAT1_ONLY';
        membershipFeeRuleReasonHe =
          'גיל 15–17 (קטגוריה 1 לקטגוריה 1): 100% מהתעריף בניכוי דמי חבר בפועל (חובת ההוכחה על הקולטת).';
      } else {
        membershipFeeRule = 'NONE';
        membershipFeeRuleReasonHe =
          'גיל 15–17 (קטגוריה 2/3/4 לקטגוריה 1): 100% מתעריף הקטגוריה הנמוכה — ללא ניכוי דמי חבר.';
      }
    } else if (input.receivingCategory === 2) {
      receivingMultiplier = 0.7;
      membershipFeeRule = 'NONE';
      membershipFeeRuleReasonHe =
        'גיל 15–17 (קולטת קטגוריה 2): 70% מתעריף הקטגוריה הנמוכה — ללא ניכוי דמי חבר.';
    } else if (input.receivingCategory === 3) {
      receivingMultiplier = 0.35;
      membershipFeeRule = 'NONE';
      membershipFeeRuleReasonHe =
        'גיל 15–17 (קולטת קטגוריה 3): 35% מתעריף הקטגוריה הנמוכה — ללא ניכוי דמי חבר.';
    }
  } else if (ageTrack === 'UNDER_12' || ageTrack === 'ADULT_17_PLUS') {
    receivingMultiplier = 0;
  }

  // Section 1: Eligibility & Threshold Validation
  const disqualificationReasons: string[] = [];
  const trigger: MaleTransferTrigger = input.transferTrigger || 'UNILATERAL_NOTICE';

  if (ageAtTransfer !== null && ageAtTransfer < 12) {
    disqualificationReasons.push(
      'סעיף 19: השחקן טרם מלאו לו 12 במועד הקובע — אין זכאות לדמי השבחה (0 ₪).'
    );
  }
  if (ageAtTransfer !== null && ageAtTransfer >= 17) {
    disqualificationReasons.push(
      'תחולת התקנון: השחקן בגיל 17 ומעלה במועד הקובע — תקנון העברת קטינים (בנים מתחת לגיל 17) אינו חל (0 ₪).'
    );
  }

  if (trigger === 'CLUB_CANCELLED_OR_FAILED_RENEWAL') {
    disqualificationReasons.push(
      'סעיף 18: המועדון המעביר ביטל את רישום השחקן או לא חידש את רישומו במועד — פטור מתשלום (0 ₪).'
    );
  } else if (trigger === 'WRITTEN_WAIVER' || input.cancelledOrWaivedInWriting) {
    disqualificationReasons.push(
      'סעיף 19: המועדון המעביר ויתר בכתב על הפיצוי או ביטל/לא חידש את הרישום — פטור מתשלום (0 ₪).'
    );
  } else if (trigger === 'OTHER_EXEMPT') {
    disqualificationReasons.push(
      'סעיף 18: ההעברה אינה נובעת מהסכם הכשרה, הודעת עזיבה חד-צדדית (סעיפים 11–12), חוק הספורט או צו פירוק — 0 ₪.'
    );
  }

  if (input.isLoanClubOnly) {
    disqualificationReasons.push(
      'סעיף 20: מועדון שבו השחקן היה רשום בהשאלה בלבד אינו זכאי לדמי השבחה (0 ₪).'
    );
  }

  if (input.receivingCategory === 4) {
    disqualificationReasons.push(
      'סעיף 19: הקבוצה הקולטת מדורגת בקטגוריה 4 — פטור מלא מתשלום דמי השבחה (0 ₪).'
    );
  }

  if (!input.twoConsecutiveSeasons) {
    disqualificationReasons.push(
      'סעיף 19: השחקן לא היה רשום במועדון המעביר (כולל בהשאלה) לפחות 2 עונות משחק רצופות נכון למועד ההעברה (0 ₪).'
    );
  }

  let bestPlayingTimePct: number | null = null;
  let meets25PctThreshold = input.playedAtLeast25PctMinutes;
  if (input.useMinutesPercentages) {
    bestPlayingTimePct = input.clubLacksMinutesRecords
      ? getSeparateBestTeamPct(input.primaryTeamAppearancesPct, input.secondaryTeamAppearancesPct)
      : getSeparateBestTeamPct(input.primaryTeamMinutesPct, input.secondaryTeamMinutesPct);
    meets25PctThreshold = (bestPlayingTimePct ?? 0) >= 25;
  }

  if (!meets25PctThreshold) {
    const pctDetail =
      bestPlayingTimePct !== null ? ` (${bestPlayingTimePct}% בקבוצה הרלוונטית)` : '';
    const metricLabel = input.clubLacksMinutesRecords
      ? 'משחקים רשמיים (בהעדר רישומי דקות)'
      : 'דקות המשחק בליגה (ללא תוספת זמן וזמן פציעות)';
    disqualificationReasons.push(
      `סעיף 19: השחקן השתתף בפחות מ-25% מ${metricLabel} ב-30 משחקי הליגה האחרונים${pctDetail} — פטור מתשלום (0 ₪).`
    );
  }

  const isEligible = disqualificationReasons.length === 0;

  // Step B, C & D: Calculate Year-by-Year Breakdown
  const rows: MaleBreakdownRow[] = MALE_TRAINING_AGES.map(trainingAge => {
    const calendarYear = birthYear + trainingAge;
    const daysInCalendarYear = getCalendarYearDays(calendarYear);
    const yearEntry: MaleYearSettings = input.yearData[trainingAge] || {
      manualDays: 0,
      membershipFee: 0
    };

    const yearTransferringCat =
      yearEntry.historicalTransferringCategory ?? input.transferringCategory;
    const yearReceivingCat =
      yearEntry.historicalReceivingCategory ?? input.receivingCategory;
    const lowerYearCat = Math.max(yearTransferringCat, yearReceivingCat) as ClubCategory;

    // Section 5 Academy exception: Academy tariff applies unless transferring between two Category 1 clubs
    const yearGoverningCategory: MaleTariffCategory =
      yearEntry.isAcademyYear && !(yearTransferringCat === 1 && yearReceivingCat === 1)
        ? 'ACADEMY'
        : lowerYearCat;

    const annualTariff = MALE_ANNUAL_TARIFFS[yearGoverningCategory][trainingAge];

    const rawDays =
      input.periodInputMode === 'dates'
        ? computeCalendarDaysInYear(
            calendarYear,
            input.registrationStartDate,
            input.registrationEndDate,
            input.transferDate,
            input.loanPeriods
          )
        : Math.max(0, Math.min(daysInCalendarYear, Math.floor(Number(yearEntry.manualDays) || 0)));

    const effectiveRatioDays = Math.min(rawDays, daysInCalendarYear);
    const baseProRataAmount = isEligible
      ? Math.round((effectiveRatioDays / daysInCalendarYear) * annualTariff)
      : 0;

    const afterMultiplierAmount = isEligible
      ? Math.round(baseProRataAmount * receivingMultiplier)
      : 0;

    // Step D (Second Schedule Sec 4): 50% reduction if <50% league minutes in this specific year
    const under50PctMinutes = Boolean(yearEntry.under50PctMinutes);
    const under50ReductionAmount =
      isEligible && under50PctMinutes ? Math.round(afterMultiplierAmount * 0.5) : 0;
    const afterUnder50Amount = isEligible
      ? Math.max(0, afterMultiplierAmount - under50ReductionAmount)
      : 0;

    const enteredMembershipFee = Math.max(0, Math.round(Number(yearEntry.membershipFee) || 0));
    const applyFeeDeduction = isEligible && membershipFeeRule !== 'NONE';
    const membershipFeeDeduction = applyFeeDeduction
      ? Math.min(afterUnder50Amount, enteredMembershipFee)
      : 0;

    const netAmount = isEligible ? Math.max(0, afterUnder50Amount - membershipFeeDeduction) : 0;

    return {
      trainingAge,
      calendarYear,
      daysInCalendarYear,
      governingCategory: yearGoverningCategory,
      annualTariff,
      daysInClub: rawDays,
      effectiveRatioDays,
      baseProRataAmount,
      receivingMultiplier,
      afterMultiplierAmount,
      under50PctMinutes,
      under50ReductionAmount,
      afterUnder50Amount,
      enteredMembershipFee,
      membershipFeeDeduction,
      netAmount
    };
  });

  const totalBaseProRata = rows.reduce((sum, r) => sum + r.baseProRataAmount, 0);
  const totalAfterMultiplier = rows.reduce((sum, r) => sum + r.afterMultiplierAmount, 0);
  const totalUnder50Reduction = rows.reduce((sum, r) => sum + r.under50ReductionAmount, 0);
  const totalGrossBeforeFees = rows.reduce((sum, r) => sum + r.afterUnder50Amount, 0);
  const totalMembershipFees = rows.reduce((sum, r) => sum + r.membershipFeeDeduction, 0);
  const subtotalBeforeCpi = isEligible ? rows.reduce((sum, r) => sum + r.netAmount, 0) : 0;

  const cpiPct = Number.isFinite(input.cpiAdjustmentPct) ? (input.cpiAdjustmentPct as number) : 0;
  const cpiAdjustmentAmount = isEligible ? Math.round(subtotalBeforeCpi * (cpiPct / 100)) : 0;
  const finalCompensation = isEligible ? Math.max(0, subtotalBeforeCpi + cpiAdjustmentAmount) : 0;

  // Step E (Article 31 – July 2026 Amendment): Bridge / Subsequent Transfer within 10 months
  let bridgeTransfer: MaleBridgeTransferResult | undefined;
  if (input.hasSubsequentTransferWithin10Months && input.additionalClubCategory) {
    const within10Months = input.subsequentTransferDate
      ? isWithinMonthsUtc(input.transferDate, input.subsequentTransferDate, 10)
      : true;
    const directRes = calculateMaleTrainingCompensation({
      ...input,
      receivingClubName: input.additionalClubName || `קטגוריה ${input.additionalClubCategory}`,
      receivingCategory: input.additionalClubCategory,
      hasSubsequentTransferWithin10Months: false
    });
    const directCompensation = directRes.finalCompensation;
    const topUpDifference =
      within10Months === true ? Math.max(0, directCompensation - finalCompensation) : 0;

    let noteHe = '';
    if (within10Months === false) {
      noteHe =
        'מועד ההעברה הנוספת חורג מ-10 חודשים ממועד ההעברה הראשונה — לא חלה תוספת השלמה לפי סעיף 31.';
    } else if (topUpDifference > 0) {
      noteHe = `המועדון הנוסף (${input.additionalClubName || getCategoryLabelHe(input.additionalClubCategory)}) חייב להשלים למועדון המשחרר המקורי את ההפרש בסך ${formatIls(topUpDifference)} (${formatIls(directCompensation)} בהעברה ישירה פחות ${formatIls(finalCompensation)} בהעברה הראשונה).`;
    } else {
      noteHe =
        'לא נוצר הפרש חיובי בהעברה ישירה למועדון הנוסף (סכום ההעברה הישירה אינו גבוה מהסכום הראשוני).';
    }

    bridgeTransfer = {
      enabled: true,
      within10Months,
      additionalClubName: input.additionalClubName || getCategoryLabelHe(input.additionalClubCategory),
      additionalClubCategory: input.additionalClubCategory,
      directCompensation,
      initialCompensation: finalCompensation,
      topUpDifference,
      noteHe
    };
  }

  return {
    isEligible,
    disqualificationReasons,
    ageAtTransfer,
    ageTrack,
    governingCategory,
    receivingCategory: input.receivingCategory,
    receivingMultiplier,
    membershipFeeRule,
    membershipFeeRuleReasonHe,
    bestPlayingTimePct,
    rows,
    totalBaseProRata,
    totalAfterMultiplier,
    totalUnder50Reduction,
    totalGrossBeforeFees,
    totalMembershipFees,
    subtotalBeforeCpi,
    cpiAdjustmentPct: cpiPct,
    cpiAdjustmentAmount,
    finalCompensation,
    bridgeTransfer
  };
}

export function formatIls(amount: number): string {
  return `${new Intl.NumberFormat('he-IL').format(Math.round(amount))} ₪`;
}

export function buildMaleSummaryText(
  input: MaleCalculationInput,
  result: MaleCalculationResult
): string {
  const lines: string[] = [];
  lines.push('=== סיכום חישוב דמי השבחה (בנים קטינים <17 — תקנון אוגוסט 2026 ותיקון יולי 2026) ===');
  lines.push(`מועדון משחרר (מעביר): ${input.transferringClubName || 'לא צוין'} (${getCategoryLabelHe(input.transferringCategory)})`);
  lines.push(`מועדון קולט: ${input.receivingClubName || 'לא צוין'} (${getCategoryLabelHe(input.receivingCategory)})`);
  lines.push(`קטגוריית בסיס נמוכה מבין השתיים: ${getCategoryLabelHe(result.governingCategory)}`);
  const trackLabel =
    result.ageTrack === 'AGES_12_15'
      ? 'מסלול 1: גיל 12–15 (סעיפים 7–8 לתוספת)'
      : result.ageTrack === 'AGES_15_17'
      ? `מסלול 2: גיל 15–17 (מקדם קולטת ${Math.round(result.receivingMultiplier * 100)}%)`
      : result.ageTrack === 'ADULT_17_PLUS'
      ? 'גיל 17+ (מחוץ לתחולת תקנון קטינים)'
      : 'מתחת לגיל 12';
  lines.push(`גיל במועד הקובע: ${result.ageAtTransfer ?? 'לא ידוע'} (${trackLabel}) | מועד קובע: ${input.transferDate}`);
  lines.push(`כלל ניכוי דמי חבר: ${result.membershipFeeRuleReasonHe}`);
  lines.push('');

  if (!result.isEligible) {
    lines.push('סטטוס זכאות: פטור / אין זכאות לדמי השבחה (0 ₪)');
    result.disqualificationReasons.forEach(r => lines.push(`• ${r}`));
  } else {
    lines.push('פירוט לפי שנות אימון קלנדריות (1 בינואר – 31 בדצמבר):');
    result.rows.forEach(r => {
      if (r.daysInClub > 0 || r.netAmount > 0 || r.enteredMembershipFee > 0) {
        const u50Note = r.under50PctMinutes ? ` | הפחתת 50% (<50% דק'): -${formatIls(r.under50ReductionAmount)}` : '';
        lines.push(
          `• ${r.calendarYear} (גיל ${r.trainingAge}): ${r.daysInClub}/${r.daysInCalendarYear} ימים | ${getMaleTariffCategoryLabelHe(r.governingCategory)} | בסיס ${formatIls(r.baseProRataAmount)} | מקדם ${Math.round(r.receivingMultiplier * 100)}% (${formatIls(r.afterMultiplierAmount)})${u50Note} | ניכוי חבר -${formatIls(r.membershipFeeDeduction)} | נטו ${formatIls(r.netAmount)}`
        );
      }
    });
    lines.push('');
    lines.push(`סה"כ בסיס יחסי: ${formatIls(result.totalBaseProRata)}`);
    lines.push(`לאחר מקדם קולטת (${Math.round(result.receivingMultiplier * 100)}%): ${formatIls(result.totalAfterMultiplier)}`);
    if (result.totalUnder50Reduction > 0) {
      lines.push(`הפחתת 50% (<50% דקות בשנה): -${formatIls(result.totalUnder50Reduction)}`);
    }
    lines.push(`ניכוי דמי חבר בפועל: -${formatIls(result.totalMembershipFees)}`);
    if (result.cpiAdjustmentPct !== 0) {
      lines.push(`הצמדה למדד 1 ביוני (${result.cpiAdjustmentPct}%): ${formatIls(result.cpiAdjustmentAmount)}`);
    }
  }

  lines.push('');
  lines.push(`סכום דמי השבחה סופי לתשלום: ${formatIls(result.finalCompensation)}`);

  if (result.bridgeTransfer?.enabled) {
    lines.push('');
    lines.push('--- סעיף 31 (תיקון יולי 2026): העברה נוספת / העברת גשר בתוך 10 חודשים ---');
    lines.push(`מועדון נוסף: ${result.bridgeTransfer.additionalClubName} (${getCategoryLabelHe(result.bridgeTransfer.additionalClubCategory)})`);
    lines.push(`פיצוי בהעברה ישירה למועדון הנוסף: ${formatIls(result.bridgeTransfer.directCompensation)}`);
    lines.push(`הפרש השלמה לתשלום על ידי המועדון הנוסף: ${formatIls(result.bridgeTransfer.topUpDifference)}`);
    lines.push(result.bridgeTransfer.noteHe);
  }

  lines.push('');
  lines.push('הערה: התעריפים צמודים מדי שנה ב-1 ביוני למדד המחירים לצרכן.');
  return lines.join('\n');
}

// =====================================================================
// TRACK 2: FEMALE (חישוב לבנות - תקנון מעמד והעברות שחקניות כדורגל, ספטמבר 2026)
// =====================================================================

export const FEMALE_AGE_BRACKETS: FemaleAgeBracket[] = [
  '12-13',
  '13-15',
  '16-17',
  '18-28',
  '28+'
];

export const FEMALE_AGE_BRACKET_LABELS: Record<FemaleAgeBracket, string> = {
  '12-13': 'גיל 12–13',
  '13-15': 'גיל 13–15',
  '16-17': 'גיל 16–17',
  '18-28': 'גיל 18–28',
  '28+': 'גיל 28+'
};

export const WOMEN_LEAGUE_LABELS: Record<WomenLeagueTier, string> = {
  TOP: 'ליגת הנשים הבכירה (100%)',
  SECOND: 'ליגת הנשים השנייה (50%)',
  THIRD_FOURTH: 'ליגת הנשים השלישית או הרביעית (25%)'
};

export const FEMALE_PARTICIPATION_LABELS: Record<FemaleParticipationTier, string> = {
  UNDER_20: 'פחות מ-20%',
  BETWEEN_20_50: '20% עד 50%',
  OVER_50: 'למעלה מ-50%'
};

export const FEMALE_TRANSFER_TRIGGER_OPTIONS: {
  value: FemaleTransferTrigger;
  labelHe: string;
  labelEn: string;
  isCompensable: boolean;
}[] = [
  {
    value: 'UNILATERAL_NOTICE',
    labelHe: 'הודעת עזיבה חד-צדדית (סעיפים 12 / 13)',
    labelEn: 'Unilateral Transfer Notice (Sections 12/13)',
    isCompensable: true
  },
  {
    value: 'END_OF_TRAINING_AGREEMENT',
    labelHe: 'סיום הסכם הכשרה (הגעה לתום חוזה)',
    labelEn: 'End of Training Agreement',
    isCompensable: true
  },
  {
    value: 'END_OF_ADULT_AGREEMENT',
    labelHe: 'סיום הסכם שחקנית בוגרת',
    labelEn: 'End of Adult Player Agreement',
    isCompensable: true
  },
  {
    value: 'SPORTS_LAW',
    labelHe: 'העברה לפי חוק הספורט',
    labelEn: 'Transfer under Sports Law',
    isCompensable: true
  },
  {
    value: 'CLUB_LIQUIDATION',
    labelHe: 'פירוק / חדלות פירעון של המועדון',
    labelEn: 'Club Liquidation / Insolvency',
    isCompensable: true
  },
  {
    value: 'CLUB_FAILED_RENEWAL',
    labelHe: 'המועדון לא חידש רישום במועד / ביטל רישום (פטור - 0 ₪)',
    labelEn: 'Club failed to renew / canceled registration (Exempt - 0 ₪)',
    isCompensable: false
  },
  {
    value: 'OTHER_EXEMPT',
    labelHe: 'עילה אחרת / ויתור מועדון ללא זכאות לדמי השבחה (0 ₪)',
    labelEn: 'No qualifying trigger / Club waiver (0 ₪)',
    isCompensable: false
  }
];

export const FEMALE_NATIONAL_TEAM_OPTIONS: {
  value: FemaleNationalTeamTier;
  label: string;
  bonusPct: number;
}[] = [
  { value: 'NONE', label: 'ללא תוספת נבחרת (0%)', bonusPct: 0 },
  {
    value: 'SENIOR_10_RECENT',
    label: 'נבחרת בוגרת: ≥ 10 משחקים בינלאומיים רשמיים בשנתיים שלפני ההעברה (+20%)',
    bonusPct: 20
  },
  {
    value: 'SENIOR_14_CAREER',
    label: 'נבחרת בוגרת: ≥ 14 משחקים בינלאומיים רשמיים לאורך הקריירה (+10%)',
    bonusPct: 10
  },
  {
    value: 'YOUTH_4_RECENT',
    label: 'נבחרת נערות/צעירה: ≥ 4 משחקים בינלאומיים רשמיים בשנתיים שלפני ההעברה (+10%)',
    bonusPct: 10
  }
];

/**
 * September 2026 IFA Female Players Regulations — Chapter 4 & First Addendum
 * Base annual amounts in ILS (₪) for seasons > 5 months (excluding loan seasons)
 */
export const FEMALE_SEASON_TARIFFS: Record<
  FemaleAgeBracket,
  Record<FemaleParticipationTier, number>
> = {
  '12-13': { UNDER_20: 0, BETWEEN_20_50: 2000, OVER_50: 4000 },
  '13-15': { UNDER_20: 0, BETWEEN_20_50: 3000, OVER_50: 6000 },
  '16-17': { UNDER_20: 0, BETWEEN_20_50: 4000, OVER_50: 8000 },
  '18-28': { UNDER_20: 0, BETWEEN_20_50: 3000, OVER_50: 6000 },
  '28+': { UNDER_20: 0, BETWEEN_20_50: 2000, OVER_50: 4000 }
};

export const FEMALE_OVER_24_MULTIPLIER: Record<WomenLeagueTier, number> = {
  TOP: 1.0,
  SECOND: 0.5,
  THIRD_FOURTH: 0.25
};

export function normalizeFemaleAgeBracket(raw: string): FemaleAgeBracket {
  if (raw === '12-15') return '13-15';
  if (raw === '15-17') return '16-17';
  if (
    raw === '12-13' ||
    raw === '13-15' ||
    raw === '16-17' ||
    raw === '18-28' ||
    raw === '28+'
  ) {
    return raw;
  }
  return '18-28';
}

export function mapFemaleSeasonAgeBracket(age: number): FemaleAgeBracket | null {
  if (age < 12) return null;
  if (age === 12) return '12-13';
  if (age <= 15) return '13-15';
  if (age <= 17) return '16-17';
  if (age <= 28) return '18-28';
  return '28+';
}

/**
 * Evaluates Primary vs Secondary team percentage separately (NEVER combined).
 * Returns the higher valid percentage, or null if neither is specified.
 */
export function getSeparateBestTeamPct(
  primaryPct?: number,
  secondaryPct?: number
): number | null {
  const vals: number[] = [];
  if (typeof primaryPct === 'number' && Number.isFinite(primaryPct)) {
    vals.push(Math.max(0, Math.min(100, primaryPct)));
  }
  if (typeof secondaryPct === 'number' && Number.isFinite(secondaryPct)) {
    vals.push(Math.max(0, Math.min(100, secondaryPct)));
  }
  if (vals.length === 0) return null;
  return Math.max(...vals);
}

export function deriveParticipationTierFromPercentages(
  primaryPct?: number,
  secondaryPct?: number
): FemaleParticipationTier | null {
  const best = getSeparateBestTeamPct(primaryPct, secondaryPct);
  if (best === null) return null;
  if (best < 20) return 'UNDER_20';
  if (best <= 50) return 'BETWEEN_20_50';
  return 'OVER_50';
}

export interface AdjustedOffSeasonWindow {
  year: number;
  startIso: string;
  endIso: string;
  wasStartShifted: boolean;
  wasEndShifted: boolean;
}

/**
 * Registration Off-Season (פגרת הרישום): June 1 – July 15.
 * Automatically shifts forward to Sunday if falling on Friday (day 5) or Saturday (day 6).
 */
export function getAdjustedRegistrationOffSeason(year: number): AdjustedOffSeasonWindow {
  const rawStart = new Date(Date.UTC(year, 5, 1)); // June 1
  const startDow = rawStart.getUTCDay();
  const startShift = startDow === 5 ? 2 : startDow === 6 ? 1 : 0;
  const adjStart = new Date(rawStart.getTime() + startShift * MS_PER_DAY);

  const rawEnd = new Date(Date.UTC(year, 6, 15)); // July 15
  const endDow = rawEnd.getUTCDay();
  const endShift = endDow === 5 ? 2 : endDow === 6 ? 1 : 0;
  const adjEnd = new Date(rawEnd.getTime() + endShift * MS_PER_DAY);

  return {
    year,
    startIso: formatUtcDateIso(adjStart),
    endIso: formatUtcDateIso(adjEnd),
    wasStartShifted: startShift > 0,
    wasEndShifted: endShift > 0
  };
}

export interface NationalTeamBonusEvaluation {
  tier: FemaleNationalTeamTier;
  bonusPct: number;
  reasonHe: string;
  reasonEn: string;
}

export function evaluateFemaleNationalTeamBonus(params: {
  seniorNtMatchesLast2Yrs?: number;
  seniorNtMatchesCareer?: number;
  youthNtMatchesLast2Yrs?: number;
  fallbackTier?: FemaleNationalTeamTier;
}): NationalTeamBonusEvaluation {
  const s2 = Math.max(0, Number(params.seniorNtMatchesLast2Yrs) || 0);
  const sCareer = Math.max(0, Number(params.seniorNtMatchesCareer) || 0);
  const y2 = Math.max(0, Number(params.youthNtMatchesLast2Yrs) || 0);

  if (s2 >= 10) {
    return {
      tier: 'SENIOR_10_RECENT',
      bonusPct: 20,
      reasonHe: `נבחרת בוגרת (${s2} משחקים בשנתיים האחרונות ≥ 10) → +20%`,
      reasonEn: `Senior NT (${s2} matches in last 2 yrs ≥ 10) → +20%`
    };
  }
  if (sCareer >= 14) {
    return {
      tier: 'SENIOR_14_CAREER',
      bonusPct: 10,
      reasonHe: `נבחרת בוגרת (${sCareer} משחקים בקריירה ≥ 14) → +10%`,
      reasonEn: `Senior NT (${sCareer} career matches ≥ 14) → +10%`
    };
  }
  if (y2 >= 4) {
    return {
      tier: 'YOUTH_4_RECENT',
      bonusPct: 10,
      reasonHe: `נבחרת צעירה/נערות (${y2} משחקים בשנתיים האחרונות ≥ 4) → +10%`,
      reasonEn: `Youth NT (${y2} matches in last 2 yrs ≥ 4) → +10%`
    };
  }
  if (params.fallbackTier && params.fallbackTier !== 'NONE') {
    const opt = FEMALE_NATIONAL_TEAM_OPTIONS.find(o => o.value === params.fallbackTier);
    if (opt && opt.bonusPct > 0) {
      return {
        tier: opt.value,
        bonusPct: opt.bonusPct,
        reasonHe: opt.label,
        reasonEn: `+${opt.bonusPct}% National Team bonus`
      };
    }
  }
  return {
    tier: 'NONE',
    bonusPct: 0,
    reasonHe: 'ללא תוספת נבחרת (0%)',
    reasonEn: 'No National Team bonus (0%)'
  };
}

export type FemaleMinorRuleCode =
  | 'ADULT_17_PLUS'
  | 'ACTIVE_TRAINING_AGREEMENT'
  | 'UNDER_15_ANYTIME_14D'
  | 'AGE_15_17_OFFSEASON_14D'
  | 'AGE_15_17_MIDSEASON_10D'
  | 'AGE_15_17_END_OF_SEASON';

export interface FemaleMinorTransferEligibilityResult {
  ageAtTarget: number | null;
  isMinor: boolean; // < 17
  isUnder18: boolean; // < 18
  trainingAgreementActive: boolean;
  trainingAgreementOver3YearsWarning: boolean;
  offSeasonWindow: AdjustedOffSeasonWindow;
  ruleCode: FemaleMinorRuleCode;
  canTransferViaUnilateralNotice: boolean;
  waitingPeriodDays: number | null;
  eligibleRegistrationDate: string | null;
  bestMidSeasonMinutesPct: number | null;
  badgeLabelHe: string;
  badgeLabelEn: string;
  timelineSummaryHe: string;
  timelineSummaryEn: string;
  quotaReminderHe: string;
  quotaReminderEn: string;
}

export function evaluateFemaleMinorTransferEligibility(params: {
  birthDate?: string;
  exactAge?: number;
  targetDate: string;
  hasTrainingAgreement?: boolean;
  trainingAgreementStartDate?: string;
  trainingAgreementExpiryDate?: string;
  noticeSubmittedDate?: string;
  secondHalfStartDate?: string;
  midSeasonPrimaryMinutesPct?: number;
  midSeasonSecondaryMinutesPct?: number;
}): FemaleMinorTransferEligibilityResult {
  const safeTarget = parseUtcDate(params.targetDate)
    ? params.targetDate
    : formatUtcDateIso(new Date());
  const targetDt = parseUtcDate(safeTarget)!;

  const ageAtTarget =
    params.birthDate && parseUtcDate(params.birthDate)
      ? calculateExactAge(params.birthDate, safeTarget)
      : typeof params.exactAge === 'number' && Number.isFinite(params.exactAge)
      ? Math.floor(params.exactAge)
      : null;

  const isMinor = ageAtTarget !== null && ageAtTarget < 17;
  const isUnder18 = ageAtTarget !== null && ageAtTarget < 18;

  const hasAgreement = Boolean(params.hasTrainingAgreement);
  const expiryDt = params.trainingAgreementExpiryDate
    ? parseUtcDate(params.trainingAgreementExpiryDate)
    : null;
  const trainingAgreementActive =
    hasAgreement && (!expiryDt || targetDt.getTime() <= expiryDt.getTime());

  // Max contract length for players under 18 is 3 years
  let trainingAgreementOver3YearsWarning = false;
  if (isUnder18 && hasAgreement && expiryDt) {
    const startDt =
      (params.trainingAgreementStartDate && parseUtcDate(params.trainingAgreementStartDate)) ||
      targetDt;
    const durationDays = Math.floor((expiryDt.getTime() - startDt.getTime()) / MS_PER_DAY);
    if (durationDays > 3 * 365 + 1) {
      trainingAgreementOver3YearsWarning = true;
    }
  }

  // Relevant Registration Off-Season year (based on notice date if set, else target date)
  const noticeDt = params.noticeSubmittedDate ? parseUtcDate(params.noticeSubmittedDate) : null;
  const refDt = noticeDt || targetDt;
  const offSeasonWindow = getAdjustedRegistrationOffSeason(refDt.getUTCFullYear());

  // Determine which playing season end applies if transferring at end of season:
  // Season ends May 31 / Off-Season opens June 1 (Sunday-adjusted)
  const seasonEndYear =
    refDt.getUTCMonth() >= 6 ? refDt.getUTCFullYear() + 1 : refDt.getUTCFullYear();
  const endOfSeasonOffSeason = getAdjustedRegistrationOffSeason(seasonEndYear);

  const bestMidSeasonMinutesPct = getSeparateBestTeamPct(
    params.midSeasonPrimaryMinutesPct,
    params.midSeasonSecondaryMinutesPct
  );

  const quotaReminderHe =
    'מגבלת מכסות לקבוצה קולטת: עד 3 שחקניות בעונה בהודעת עזיבה חד-צדדית / חוק הספורט בכל המחלקות, ועד שחקנית 1 לשנתון (נערות/ילדות) מאותו מועדון מעביר.';
  const quotaReminderEn =
    'Receiving club quota: max 3 players per season via unilateral notice / Sports Law across all units, and max 1 player per youth unit (Na\'arot/Yeladot) from the same transferring club.';

  if (!isMinor) {
    return {
      ageAtTarget,
      isMinor: false,
      isUnder18,
      trainingAgreementActive,
      trainingAgreementOver3YearsWarning,
      offSeasonWindow,
      ruleCode: 'ADULT_17_PLUS',
      canTransferViaUnilateralNotice: false,
      waitingPeriodDays: null,
      eligibleRegistrationDate: null,
      bestMidSeasonMinutesPct,
      badgeLabelHe: 'שחקנית בוגרת (17+)',
      badgeLabelEn: 'Adult Player (17+)',
      timelineSummaryHe:
        'שחקנית מגיל 17 ומעלה אינה כפופה לכללי העברת קטינות (חלים כללי סיום הסכם בוגרות / הסכם הכשרה).',
      timelineSummaryEn:
        'Player is 17 or older — minor transfer notice timelines do not apply (governed by adult contract/registration rules).',
      quotaReminderHe,
      quotaReminderEn
    };
  }

  // Minor (< 17) with active Training Agreement
  if (trainingAgreementActive) {
    return {
      ageAtTarget,
      isMinor: true,
      isUnder18: true,
      trainingAgreementActive: true,
      trainingAgreementOver3YearsWarning,
      offSeasonWindow,
      ruleCode: 'ACTIVE_TRAINING_AGREEMENT',
      canTransferViaUnilateralNotice: false,
      waitingPeriodDays: null,
      eligibleRegistrationDate: expiryDt ? formatUtcDateIso(expiryDt) : null,
      bestMidSeasonMinutesPct,
      badgeLabelHe: 'הסכם הכשרה בתוקף · חסום להודעה חד-צדדית',
      badgeLabelEn: 'Active Training Agreement · Unilateral Blocked',
      timelineSummaryHe: expiryDt
        ? `קיים הסכם הכשרה בתוקף עד ${formatUtcDateIso(expiryDt)} — הודעות עזיבה חד-צדדיות (סעיפים 12 ו-13) אינן חלות; ניתן לעבור רק בסיום ההסכם או בהתאם לתנאיו.`
        : 'קיים הסכם הכשרה בתוקף — הודעות עזיבה חד-צדדיות (סעיפים 12 ו-13) אינן חלות; ניתן לעבור רק בסיום ההסכם או בהתאם לתנאיו.',
      timelineSummaryEn: expiryDt
        ? `Active Training Agreement until ${formatUtcDateIso(expiryDt)} — unilateral notices (Secs 12 & 13) do not apply; transfer only at contract end or per contract terms.`
        : 'Active Training Agreement — unilateral notices (Secs 12 & 13) do not apply; transfer only at contract end or per contract terms.',
      quotaReminderHe,
      quotaReminderEn
    };
  }

  // Minor < 15 years old
  if (ageAtTarget !== null && ageAtTarget < 15) {
    const eligibleDate = params.noticeSubmittedDate
      ? addUtcDays(params.noticeSubmittedDate, 14)
      : null;

    return {
      ageAtTarget,
      isMinor: true,
      isUnder18: true,
      trainingAgreementActive: false,
      trainingAgreementOver3YearsWarning,
      offSeasonWindow,
      ruleCode: 'UNDER_15_ANYTIME_14D',
      canTransferViaUnilateralNotice: true,
      waitingPeriodDays: 14,
      eligibleRegistrationDate: eligibleDate,
      bestMidSeasonMinutesPct,
      badgeLabelHe: 'מתחת לגיל 15 · המתנה 14 יום מהודעה',
      badgeLabelEn: 'Under 15 · 14-Day Wait from Notice',
      timelineSummaryHe: eligibleDate
        ? `מתחת לגיל 15: רשאית להגיש הודעת עזיבה בדוא"ל להתאחדות ולמועדון בכל עת (בכפוף לחלונות הרישום) ותהיה זכאית לרישום ב-${eligibleDate} (14 ימים ממועד ההודעה).`
        : 'מתחת לגיל 15: רשאית להגיש הודעת עזיבה בדוא"ל להתאחדות ולמועדון בכל עת (בכפוף לחלונות הרישום). זכאית לרישום במועדון החדש 14 ימים מיום הגשת ההודעה.',
      timelineSummaryEn: eligibleDate
        ? `Under 15: can email departure notice to IFA & club anytime (subject to active windows); eligible to register on ${eligibleDate} (14 days after notice).`
        : 'Under 15: can email departure notice to IFA & club anytime (subject to active windows); eligible to register 14 days after submitting notice.',
      quotaReminderHe,
      quotaReminderEn
    };
  }

  // Ages 15 to 17
  const noticeIso = noticeDt ? formatUtcDateIso(noticeDt) : null;
  const isNoticeInOffSeason =
    noticeIso !== null &&
    noticeIso >= offSeasonWindow.startIso &&
    noticeIso <= offSeasonWindow.endIso;

  if (isNoticeInOffSeason && noticeIso) {
    const eligibleDate = addUtcDays(noticeIso, 14);
    return {
      ageAtTarget,
      isMinor: true,
      isUnder18: true,
      trainingAgreementActive: false,
      trainingAgreementOver3YearsWarning,
      offSeasonWindow,
      ruleCode: 'AGE_15_17_OFFSEASON_14D',
      canTransferViaUnilateralNotice: true,
      waitingPeriodDays: 14,
      eligibleRegistrationDate: eligibleDate,
      bestMidSeasonMinutesPct,
      badgeLabelHe: 'גיל 15–17 · הודעה בפגרת הרישום (14 יום)',
      badgeLabelEn: 'Ages 15–17 · Off-Season Notice (14d Wait)',
      timelineSummaryHe: `הוגשה הודעה במהלך פגרת הרישום (${offSeasonWindow.startIso} – ${offSeasonWindow.endIso}): זכאית לרישום במועדון החדש ב-${eligibleDate} (לאחר תקופת המתנה של 14 ימים).`,
      timelineSummaryEn: `Notice submitted during Registration Off-Season (${offSeasonWindow.startIso} – ${offSeasonWindow.endIso}): eligible to register on ${eligibleDate} (14-day waiting period).`,
      quotaReminderHe,
      quotaReminderEn
    };
  }

  // Mid-Season Exception (<25% minutes in Primary OR Secondary separately, from season start -> start of 2nd half)
  if (bestMidSeasonMinutesPct !== null && bestMidSeasonMinutesPct < 25) {
    const eligibleDate = params.secondHalfStartDate
      ? addUtcDays(params.secondHalfStartDate, 10)
      : null;

    return {
      ageAtTarget,
      isMinor: true,
      isUnder18: true,
      trainingAgreementActive: false,
      trainingAgreementOver3YearsWarning,
      offSeasonWindow,
      ruleCode: 'AGE_15_17_MIDSEASON_10D',
      canTransferViaUnilateralNotice: true,
      waitingPeriodDays: 10,
      eligibleRegistrationDate: eligibleDate,
      bestMidSeasonMinutesPct,
      badgeLabelHe: `חריג אמצע עונה (<25% דקות) · 10 ימים ממחצית 2`,
      badgeLabelEn: `Mid-Season <25% Exception · 10d after 2nd Half`,
      timelineSummaryHe: eligibleDate
        ? `שיחקה ${bestMidSeasonMinutesPct}% (< 25% בכל קבוצה בנפרד) מפתיחת העונה עד המחצית השנייה: זכאית לרישום במועדון החדש ב-${eligibleDate} (10 ימים מתחילת המחצית השנייה, סעיף 13ג).`
        : `שיחקה ${bestMidSeasonMinutesPct}% (< 25% בכל קבוצה בנפרד) מפתיחת העונה עד המחצית השנייה: זכאית לרישום במועדון החדש 10 ימים מתחילת המחצית השנייה של העונה (סעיף 13ג).`,
      timelineSummaryEn: eligibleDate
        ? `Played ${bestMidSeasonMinutesPct}% (<25% in Primary/Secondary separately) up to 2nd half start: eligible to register on ${eligibleDate} (10 days after 2nd half start).`
        : `Played ${bestMidSeasonMinutesPct}% (<25% in Primary/Secondary separately) up to 2nd half start: eligible 10 days after start of the 2nd half of the season.`,
      quotaReminderHe,
      quotaReminderEn
    };
  }

  // Ages 15–17 outside off-season without mid-season exception -> End of Current Playing Season
  return {
    ageAtTarget,
    isMinor: true,
    isUnder18: true,
    trainingAgreementActive: false,
    trainingAgreementOver3YearsWarning,
    offSeasonWindow,
    ruleCode: 'AGE_15_17_END_OF_SEASON',
    canTransferViaUnilateralNotice: true,
    waitingPeriodDays: null,
    eligibleRegistrationDate: endOfSeasonOffSeason.startIso,
    bestMidSeasonMinutesPct,
    badgeLabelHe: 'גיל 15–17 · זכאית בסיום העונה הנוכחית',
    badgeLabelEn: 'Ages 15–17 · Eligible End of Season',
    timelineSummaryHe: `הודעה מחוץ לפגרת הרישום (${offSeasonWindow.startIso} – ${offSeasonWindow.endIso}) וללא חריג דקות (<25%): השחקנית תוכל להירשם במועדון חדש בסיום עונת המשחקים הנוכחית (פתיחת פגרה: ${endOfSeasonOffSeason.startIso}).`,
    timelineSummaryEn: `Notice outside Registration Off-Season (${offSeasonWindow.startIso} – ${offSeasonWindow.endIso}) without <25% exception: eligible to register at the end of the current playing season (${endOfSeasonOffSeason.startIso}).`,
    quotaReminderHe,
    quotaReminderEn
  };
}

/**
 * Derives per-season female training rows (age 12+, >5 months = >152 active non-loan days)
 * from joinedCurrentClubDate, birthDate, targetDate, and loanPeriods.
 */
export function deriveFemaleSeasonsFromClubDates(params: {
  birthDate: string;
  joinedCurrentClubDate: string;
  targetDate: string;
  loanPeriods?: FemaleLoanPeriod[];
}): {
  seasons: FemaleTrainingSeason[];
  consecutiveNonLoanSeasons: number;
} {
  const joinedIso = normalizeJoinedClubDate(params.joinedCurrentClubDate);
  const joinedDt = joinedIso ? parseUtcDate(joinedIso) : null;
  const targetDt = parseUtcDate(params.targetDate);
  const birthDt = parseUtcDate(params.birthDate);
  if (!joinedDt || !targetDt || !birthDt || joinedDt.getTime() > targetDt.getTime()) {
    return { seasons: [], consecutiveNonLoanSeasons: 0 };
  }

  const loanPeriods: LoanPeriod[] = (params.loanPeriods || []).map(lp => ({
    id: lp.id,
    startDate: lp.startDate,
    endDate: lp.endDate
  }));

  const seasonStartYears = getPlayingSeasonYearRange(joinedDt, targetDt);
  const seasons: FemaleTrainingSeason[] = [];
  let trailingConsecutive = 0;

  for (const y of seasonStartYears) {
    // Active season span ~ Jul 1 (Y) to May 31 (Y+1)
    const seasonStart = new Date(Date.UTC(y, 6, 1));
    const seasonEnd = new Date(Date.UTC(y + 1, 4, 31));

    const totalOverlap = computeCalendarDaysInSpan(
      seasonStart,
      seasonEnd,
      joinedIso!,
      params.targetDate,
      params.targetDate,
      []
    );
    if (totalOverlap <= 0) continue;

    const activeNonLoanDays = computeCalendarDaysInSpan(
      seasonStart,
      seasonEnd,
      joinedIso!,
      params.targetDate,
      params.targetDate,
      loanPeriods
    );

    const isLoanSeason = totalOverlap > 0 && activeNonLoanDays === 0;
    if (isLoanSeason) {
      // Loan seasons at another club do not count toward consecutive tenure at transferring club
      trailingConsecutive = 0;
    } else if (activeNonLoanDays > 0) {
      trailingConsecutive += 1;
    }

    const evalDateDt =
      targetDt.getTime() < new Date(Date.UTC(y + 1, 0, 1)).getTime()
        ? targetDt
        : new Date(Date.UTC(y + 1, 0, 1));
    const evalIso = formatUtcDateIso(evalDateDt);
    const seasonAge = calculateExactAge(params.birthDate, evalIso);
    if (seasonAge === null) continue;

    const bracket = mapFemaleSeasonAgeBracket(seasonAge);
    if (!bracket) continue;

    seasons.push({
      id: `est-fs-${y}`,
      seasonLabel: `${y}/${String((y + 1) % 100).padStart(2, '0')}`,
      ageBracket: bracket,
      overFiveMonths: !isLoanSeason && activeNonLoanDays > 152,
      isLoanSeason,
      participationTier: 'OVER_50'
    });
  }

  return {
    seasons,
    consecutiveNonLoanSeasons: trailingConsecutive
  };
}

export interface FemaleCalculationInput {
  ageInputMode: 'dob' | 'exact_age';
  birthDate: string;
  transferDate: string;
  exactAgeAtTransfer: number;
  joinedCurrentClubDate?: string;
  loanPeriods: FemaleLoanPeriod[];
  isLoanClubOnly: boolean;

  // Transfer timing & trigger
  transferTrigger: FemaleTransferTrigger;
  hasTrainingAgreement: boolean;
  trainingAgreementStartDate?: string;
  trainingAgreementExpiryDate?: string;
  noticeSubmittedDate?: string;
  secondHalfStartDate?: string;

  receivingLeagueTier: WomenLeagueTier;

  // Step A checks
  twoConsecutiveSeasons: boolean;
  clubLacksMinutesRecords: boolean;
  primaryTeamMinutesPct: number;
  secondaryTeamMinutesPct?: number;
  primaryTeamAppearancesPct?: number;
  secondaryTeamAppearancesPct?: number;
  // Mid-season exception for Minors 15-17 (Sec 13c)
  midSeasonPrimaryMinutesPct?: number;
  midSeasonSecondaryMinutesPct?: number;

  // Training seasons
  seasons: FemaleTrainingSeason[];

  // Modifiers & CPI
  isAcademySquad: boolean;
  seniorNtMatchesLast2Yrs: number;
  seniorNtMatchesCareer: number;
  youthNtMatchesLast2Yrs: number;
  nationalTeamTier?: FemaleNationalTeamTier;
  cpiAdjustmentPct: number;
}

export interface FemaleBreakdownRow extends FemaleTrainingSeason {
  effectiveTier: FemaleParticipationTier;
  baseTariff: number;
  seasonSubtotal: number;
}

export interface FemaleCalculationResult {
  isEligible: boolean;
  disqualificationReasons: string[];
  ageAtTransfer: number | null;
  isMinor: boolean;
  minorEligibility: FemaleMinorTransferEligibilityResult;
  bestPlayingTimePct: number | null;
  requiredPlayingTimePct: number;
  rows: FemaleBreakdownRow[];
  sumOfSeasonBaseAmounts: number;
  ageOver24Multiplier: number;
  afterAge24Multiplier: number;
  nationalTeamBonusPct: number;
  nationalTeamBonusTier: FemaleNationalTeamTier;
  nationalTeamReasonHe: string;
  nationalTeamBonusAmount: number;
  academyBonusAmount: number;
  subtotalBeforeCpi: number;
  cpiAdjustmentPct: number;
  cpiAdjustmentAmount: number;
  finalCompensation: number;
}

export function calculateFemaleTrainingCompensation(
  input: FemaleCalculationInput
): FemaleCalculationResult {
  const ageAtTransfer =
    input.ageInputMode === 'dob'
      ? calculateExactAge(input.birthDate, input.transferDate)
      : Number.isFinite(input.exactAgeAtTransfer)
      ? Math.floor(input.exactAgeAtTransfer)
      : null;

  const isMinor = ageAtTransfer !== null && ageAtTransfer < 17;

  const minorEligibility = evaluateFemaleMinorTransferEligibility({
    birthDate: input.ageInputMode === 'dob' ? input.birthDate : undefined,
    exactAge: ageAtTransfer ?? input.exactAgeAtTransfer,
    targetDate: input.transferDate,
    hasTrainingAgreement: input.hasTrainingAgreement,
    trainingAgreementStartDate: input.trainingAgreementStartDate,
    trainingAgreementExpiryDate: input.trainingAgreementExpiryDate,
    noticeSubmittedDate: input.noticeSubmittedDate,
    secondHalfStartDate: input.secondHalfStartDate,
    midSeasonPrimaryMinutesPct: input.midSeasonPrimaryMinutesPct,
    midSeasonSecondaryMinutesPct: input.midSeasonSecondaryMinutesPct
  });

  const disqualificationReasons: string[] = [];

  // Step A (5): Loan-only club
  if (input.isLoanClubOnly) {
    disqualificationReasons.push(
      'מועדון השאלה: מועדון שבו השחקנית הייתה רשומה בהשאלה בלבד אינו זכאי לדמי השבחה (0 ₪).'
    );
  }

  // Step A (1): Qualifying transfer trigger check
  if (input.transferTrigger === 'CLUB_FAILED_RENEWAL') {
    disqualificationReasons.push(
      'פטור: המועדון לא חידש את רישום השחקנית במועד או ביטל את רישומה — פטור מלא מדמי השבחה (0 ₪).'
    );
  } else if (input.transferTrigger === 'OTHER_EXEMPT') {
    disqualificationReasons.push(
      'פטור: ההעברה אינה נובעת מסיום הסכם הכשרה/בוגרות, הודעת עזיבה חד-צדדית (סעיפים 12–13), חוק הספורט או פירוק מועדון (0 ₪).'
    );
  } else if (
    input.transferTrigger === 'UNILATERAL_NOTICE' &&
    isMinor &&
    minorEligibility.trainingAgreementActive
  ) {
    disqualificationReasons.push(
      'הסכם הכשרה בתוקף: הודעת עזיבה חד-צדדית אינה חלה כל עוד קיים הסכם הכשרה בתוקף (ניתן להעביר רק בסיום ההסכם או לפי תנאיו).'
    );
  }

  // Step A (2): Under Age 12
  if (ageAtTransfer !== null && ageAtTransfer < 12) {
    disqualificationReasons.push(
      'סעיף 23(א): השחקנית מתחת לגיל 12 במועד ההעברה — אין זכאות לדמי השבחה (0 ₪).'
    );
  }

  // Step A (3): Tenure < 2 Consecutive Seasons (excluding loan seasons)
  if (!input.twoConsecutiveSeasons) {
    disqualificationReasons.push(
      'סעיף 23(ג): השחקנית הייתה רשומה במועדון המעביר פחות מ-2 עונות משחק רצופות (לא כולל עונות השאלה) — 0 ₪.'
    );
  }

  // Step A (4): Low Playing Time Exemption (evaluated SEPARATELY per Primary/Secondary team)
  const requiredPlayingTimePct = isMinor ? 25 : 20;
  const bestPlayingTimePct = input.clubLacksMinutesRecords
    ? getSeparateBestTeamPct(input.primaryTeamAppearancesPct, input.secondaryTeamAppearancesPct)
    : getSeparateBestTeamPct(input.primaryTeamMinutesPct, input.secondaryTeamMinutesPct);

  const effectivePctForCheck = bestPlayingTimePct ?? 0;
  if (effectivePctForCheck < requiredPlayingTimePct) {
    if (isMinor) {
      const metricLabel = input.clubLacksMinutesRecords
        ? '% השתתפות במשחקים רשמיים (בהעדר נתוני דקות בהתאחדות)'
        : '% מדקות המשחק הרשמיות (ליגה + גביע המדינה)';
      disqualificationReasons.push(
        `סעיף 23(ד): שחקנית קטינה (<17) ששיחקה פחות מ-25% (${effectivePctForCheck}%) ב-${metricLabel} ב-30 המשחקים האחרונים בכל אחת מהקבוצות בנפרד (ראשית/משנית) — פטור מתשלום (0 ₪).`
      );
    } else {
      const metricLabel = input.clubLacksMinutesRecords
        ? '% השתתפות במשחקים רשמיים'
        : '% מדקות המשחק';
      disqualificationReasons.push(
        `סעיף 23(ה): שחקנית בוגרת (17+) ששיחקה פחות מ-20% (${effectivePctForCheck}%) ב-${metricLabel} בשתי העונות הרצופות שקדמו להעברה בכל אחת מהקבוצות בנפרד — פטור מתשלום (0 ₪).`
      );
    }
  }

  const isEligible = disqualificationReasons.length === 0;

  // Step B: Calculate Base Compensation per Full Training Season (>5 months, non-loan, age 12+)
  const rows: FemaleBreakdownRow[] = input.seasons.map(season => {
    const normalizedBracket = normalizeFemaleAgeBracket(season.ageBracket);
    const derivedTier = deriveParticipationTierFromPercentages(
      season.primaryTeamAppearancePct,
      season.secondaryTeamAppearancePct
    );
    const effectiveTier = derivedTier ?? season.participationTier;
    const baseTariff = FEMALE_SEASON_TARIFFS[normalizedBracket][effectiveTier];
    const seasonEligible = isEligible && season.overFiveMonths && !season.isLoanSeason;
    const seasonSubtotal = seasonEligible ? baseTariff : 0;

    return {
      ...season,
      ageBracket: normalizedBracket,
      effectiveTier,
      baseTariff,
      seasonSubtotal
    };
  });

  const sumOfSeasonBaseAmounts = isEligible
    ? rows.reduce((sum, r) => sum + r.seasonSubtotal, 0)
    : 0;

  // Step C (1): Over Age 24 Club Tier Multiplier
  const isOver24 = ageAtTransfer !== null && ageAtTransfer > 24;
  const ageOver24Multiplier = isOver24
    ? FEMALE_OVER_24_MULTIPLIER[input.receivingLeagueTier]
    : 1.0;

  const afterAge24Multiplier = Math.round(sumOfSeasonBaseAmounts * ageOver24Multiplier);

  // Step C (2): National Team Bonus (non-cumulative, highest qualifying only)
  const ntEval = evaluateFemaleNationalTeamBonus({
    seniorNtMatchesLast2Yrs: input.seniorNtMatchesLast2Yrs,
    seniorNtMatchesCareer: input.seniorNtMatchesCareer,
    youthNtMatchesLast2Yrs: input.youthNtMatchesLast2Yrs,
    fallbackTier: input.nationalTeamTier
  });
  const nationalTeamBonusPct = ntEval.bonusPct;
  const nationalTeamBonusAmount = Math.round(
    afterAge24Multiplier * (nationalTeamBonusPct / 100)
  );

  // Step C (3): IFA Football Academy Flat Addition (+10,000 ILS)
  const academyBonusAmount = isEligible && input.isAcademySquad ? 10000 : 0;

  const subtotalBeforeCpi =
    afterAge24Multiplier + nationalTeamBonusAmount + academyBonusAmount;

  const cpiPct = Number.isFinite(input.cpiAdjustmentPct) ? input.cpiAdjustmentPct : 0;
  const cpiAdjustmentAmount = isEligible
    ? Math.round(subtotalBeforeCpi * (cpiPct / 100))
    : 0;

  const finalCompensation = isEligible
    ? Math.max(0, subtotalBeforeCpi + cpiAdjustmentAmount)
    : 0;

  return {
    isEligible,
    disqualificationReasons,
    ageAtTransfer,
    isMinor,
    minorEligibility,
    bestPlayingTimePct,
    requiredPlayingTimePct,
    rows,
    sumOfSeasonBaseAmounts,
    ageOver24Multiplier,
    afterAge24Multiplier,
    nationalTeamBonusPct,
    nationalTeamBonusTier: ntEval.tier,
    nationalTeamReasonHe: ntEval.reasonHe,
    nationalTeamBonusAmount,
    academyBonusAmount,
    subtotalBeforeCpi,
    cpiAdjustmentPct: cpiPct,
    cpiAdjustmentAmount,
    finalCompensation
  };
}

export function buildFemaleSummaryText(
  input: FemaleCalculationInput,
  result: FemaleCalculationResult
): string {
  const lines: string[] = [];
  lines.push('=== סיכום חישוב דמי השבחה (בנות — תקנון כדורגל נשים, ספטמבר 2026) ===');
  lines.push(`ליגת הקבוצה הקולטת: ${WOMEN_LEAGUE_LABELS[input.receivingLeagueTier]}`);
  const triggerOpt = FEMALE_TRANSFER_TRIGGER_OPTIONS.find(o => o.value === input.transferTrigger);
  if (triggerOpt) {
    lines.push(`עילת ההעברה: ${triggerOpt.labelHe}`);
  }
  lines.push(
    `גיל במועד ההעברה: ${result.ageAtTransfer ?? 'לא ידוע'} (${result.isMinor ? 'קטינה <17' : 'בוגרת 17+'}) | תאריך העברה: ${input.transferDate}`
  );

  if (result.isMinor) {
    lines.push('');
    lines.push('--- זכאות ולוחות זמנים להעברת קטינה (<17) ---');
    lines.push(`סטטוס: ${result.minorEligibility.badgeLabelHe}`);
    lines.push(result.minorEligibility.timelineSummaryHe);
    lines.push(result.minorEligibility.quotaReminderHe);
  }

  lines.push('');

  if (!result.isEligible) {
    lines.push('סטטוס דמי השבחה: פטור מתשלום / לא זכאית (0 ₪)');
    result.disqualificationReasons.forEach(r => lines.push(`• ${r}`));
  } else {
    lines.push('פירוט לפי עונות אימון (החל מגיל 12, ללא עונות השאלה):');
    result.rows.forEach(r => {
      const loanNote = r.isLoanSeason ? ' [השאלה — מוחרג]' : '';
      lines.push(
        `• עונה ${r.seasonLabel || '-'} | ${FEMALE_AGE_BRACKET_LABELS[r.ageBracket]} | מעל 5 חודשים: ${r.overFiveMonths ? 'כן' : 'לא'}${loanNote} | השתתפות: ${FEMALE_PARTICIPATION_LABELS[r.effectiveTier]} | סכום: ${formatIls(r.seasonSubtotal)}`
      );
    });
    lines.push('');
    lines.push(`סכום בסיס מצטבר מעונות: ${formatIls(result.sumOfSeasonBaseAmounts)}`);
    lines.push(
      `מקדם ליגה (שחקנית מעל גיל 24): ${Math.round(result.ageOver24Multiplier * 100)}% (${formatIls(result.afterAge24Multiplier)})`
    );
    if (result.nationalTeamBonusPct > 0) {
      lines.push(
        `תוספת נבחרת ישראל (+${result.nationalTeamBonusPct}% — לא מצטבר): ${formatIls(result.nationalTeamBonusAmount)}`
      );
    }
    if (result.academyBonusAmount > 0) {
      lines.push(
        `תוספת סגל אקדמיית ההתאחדות (סעיף 31(ב)): +${formatIls(result.academyBonusAmount)}`
      );
    }
    if (result.cpiAdjustmentPct !== 0) {
      lines.push(
        `התאמת מדד (${result.cpiAdjustmentPct}%): ${formatIls(result.cpiAdjustmentAmount)}`
      );
    }
  }

  lines.push('');
  lines.push(`סכום פיצוי סופי לתשלום: ${formatIls(result.finalCompensation)}`);
  lines.push('הערה משפטית: חובת התשלום חלה על הקבוצה הקולטת בלבד, ואי-תשלום דמי ההשבחה אינו מהווה תנאי מוקדם לרישום ההעברה.');
  return lines.join('\n');
}

// =====================================================================
// ROSTER PLAYER CARD ESTIMATOR (Reuses Female Sept 2026 & Male Engines Above)
// =====================================================================

export const FEMALE_CPI_STORAGE_KEY = 'aura_female_cpi_pct_v1';
export const MALE_CPI_STORAGE_KEY = 'aura_male_cpi_pct_v1';

export function getSavedFemaleCpiPct(): number {
  try {
    const raw = localStorage.getItem(FEMALE_CPI_STORAGE_KEY);
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) ? num : 0;
  } catch {
    return 0;
  }
}

export function getSavedMaleCpiPct(): number {
  try {
    const raw = localStorage.getItem(MALE_CPI_STORAGE_KEY);
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) ? num : 0;
  } catch {
    return 0;
  }
}

export function getDefaultNextTransferWindowDate(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1; // 1..12
  const day = now.getUTCDate();

  // Standard winter window (~Jan 1) and summer Registration Off-Season (June 1 – July 15)
  if (month === 1 && day === 1) {
    return `${year}-01-01`;
  }
  if (month < 6 || (month === 6 && day <= 15)) {
    return getAdjustedRegistrationOffSeason(year).startIso;
  }
  return `${year + 1}-01-01`;
}

export function normalizeJoinedClubDate(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return parseUtcDate(trimmed) ? trimmed : null;
  }
  if (/^\d{4}-\d{2}$/.test(trimmed)) {
    const normalized = `${trimmed}-01`;
    return parseUtcDate(normalized) ? normalized : null;
  }
  return null;
}

function getPlayingSeasonYearRange(joinedDate: Date, targetDate: Date): number[] {
  // Football seasons run Jul 1 (Y) to Jun 30 (Y+1)
  const firstSeasonStartYear =
    joinedDate.getUTCMonth() >= 6 ? joinedDate.getUTCFullYear() : joinedDate.getUTCFullYear() - 1;
  const lastSeasonStartYear =
    targetDate.getUTCMonth() >= 6 ? targetDate.getUTCFullYear() : targetDate.getUTCFullYear() - 1;

  const years: number[] = [];
  for (let y = firstSeasonStartYear; y <= lastSeasonStartYear; y++) {
    years.push(y);
  }
  return years;
}

export interface PlayerCompensationEstimate {
  status: 'calculated' | 'missing_joined_date' | 'missing_birthdate';
  amountIls: number;
  governingCategory?: ClubCategory;
  parentClubUsed?: string;
  isEligible: boolean;
  reason?: string;
  targetDate: string;
  seasonsCount?: number;
  minorEligibility?: FemaleMinorTransferEligibilityResult;
}

/**
 * Estimates training compensation due at targetWindowDate directly via the
 * Sept 2026 calculateFemaleTrainingCompensation / calculateMaleTrainingCompensation engines.
 */
export function estimatePlayerTrainingCompensation(
  player: Player,
  rosterType: 'female' | 'male',
  targetWindowDate: string,
  clubs?: IfaClub[],
  femaleCpiPct?: number
): PlayerCompensationEstimate {
  const targetDt = parseUtcDate(targetWindowDate);
  const safeTargetDate = targetDt ? targetWindowDate : getDefaultNextTransferWindowDate();
  const effectiveTargetDt = parseUtcDate(safeTargetDate)!;

  const regData = player.femaleRegData;
  const hasManualFemaleSeasons =
    rosterType === 'female' && Array.isArray(regData?.seasonHistory) && regData.seasonHistory.length > 0;

  const joinedIso = normalizeJoinedClubDate(player.joinedCurrentClubDate);
  const joinedDt = joinedIso ? parseUtcDate(joinedIso) : null;

  if (!joinedIso || !joinedDt) {
    if (!hasManualFemaleSeasons) {
      return {
        status: 'missing_joined_date',
        amountIls: 0,
        isEligible: false,
        targetDate: safeTargetDate
      };
    }
  }

  const birthDt = parseUtcDate(player.birthDate);
  if (!birthDt) {
    return {
      status: 'missing_birthdate',
      amountIls: 0,
      isEligible: false,
      targetDate: safeTargetDate
    };
  }

  if (joinedDt && joinedDt.getTime() > effectiveTargetDt.getTime() && !hasManualFemaleSeasons) {
    return {
      status: 'calculated',
      amountIls: 0,
      isEligible: false,
      targetDate: safeTargetDate
    };
  }

  if (rosterType === 'female') {
    const derived = joinedIso
      ? deriveFemaleSeasonsFromClubDates({
          birthDate: player.birthDate,
          joinedCurrentClubDate: joinedIso,
          targetDate: safeTargetDate,
          loanPeriods: regData?.loanPeriods
        })
      : { seasons: [], consecutiveNonLoanSeasons: 0 };

    const seasons: FemaleTrainingSeason[] = hasManualFemaleSeasons
      ? regData!.seasonHistory!
      : derived.seasons;

    const qualifyingNonLoanSeasons = seasons.filter(s => s.overFiveMonths && !s.isLoanSeason).length;
    const totalNonLoanRegisteredSeasons = hasManualFemaleSeasons
      ? seasons.filter(s => !s.isLoanSeason).length
      : derived.consecutiveNonLoanSeasons;

    const cpiPct = femaleCpiPct !== undefined ? femaleCpiPct : getSavedFemaleCpiPct();

    const hasMinutesData =
      regData?.primaryTeamMinutesPct !== undefined ||
      regData?.secondaryTeamMinutesPct !== undefined;
    const hasAppData =
      regData?.primaryTeamAppearancesPct !== undefined ||
      regData?.secondaryTeamAppearancesPct !== undefined;

    const parentClub = getPlayerParentClubName(player);
    const femaleInput: FemaleCalculationInput = {
      ageInputMode: 'dob',
      birthDate: player.birthDate,
      transferDate: safeTargetDate,
      exactAgeAtTransfer: player.age,
      joinedCurrentClubDate: joinedIso || undefined,
      loanPeriods: regData?.loanPeriods || [],
      isLoanClubOnly: player.isOnLoan ? false : Boolean(regData?.isLoanClubOnly),
      transferTrigger:
        regData?.transferTrigger ||
        (regData?.hasTrainingAgreement ? 'END_OF_TRAINING_AGREEMENT' : 'UNILATERAL_NOTICE'),
      hasTrainingAgreement: Boolean(regData?.hasTrainingAgreement),
      trainingAgreementStartDate: regData?.trainingAgreementStartDate,
      trainingAgreementExpiryDate: regData?.trainingAgreementExpiryDate,
      noticeSubmittedDate: regData?.noticeSubmittedDate,
      secondHalfStartDate: regData?.secondHalfStartDate,
      receivingLeagueTier: regData?.destinationLeagueTier || 'TOP',
      twoConsecutiveSeasons: totalNonLoanRegisteredSeasons >= 2,
      clubLacksMinutesRecords: Boolean(regData?.clubLacksMinutesRecords),
      primaryTeamMinutesPct: hasMinutesData ? (regData?.primaryTeamMinutesPct ?? 0) : 100,
      secondaryTeamMinutesPct: hasMinutesData ? regData?.secondaryTeamMinutesPct : undefined,
      primaryTeamAppearancesPct: hasAppData ? (regData?.primaryTeamAppearancesPct ?? 0) : 100,
      secondaryTeamAppearancesPct: hasAppData ? regData?.secondaryTeamAppearancesPct : undefined,
      midSeasonPrimaryMinutesPct: regData?.midSeasonPrimaryMinutesPct,
      midSeasonSecondaryMinutesPct: regData?.midSeasonSecondaryMinutesPct,
      seasons,
      isAcademySquad: Boolean(regData?.isAcademySquad),
      seniorNtMatchesLast2Yrs: regData?.seniorNtMatchesLast2Yrs ?? 0,
      seniorNtMatchesCareer: regData?.seniorNtMatchesCareer ?? 0,
      youthNtMatchesLast2Yrs: regData?.youthNtMatchesLast2Yrs ?? 0,
      cpiAdjustmentPct: cpiPct
    };

    const res = calculateFemaleTrainingCompensation(femaleInput);
    return {
      status: 'calculated',
      amountIls: res.finalCompensation,
      parentClubUsed: parentClub || undefined,
      isEligible: res.isEligible,
      reason: res.disqualificationReasons[0],
      targetDate: safeTargetDate,
      seasonsCount: qualifyingNonLoanSeasons,
      minorEligibility: res.minorEligibility
    };
  }

  // Male Roster Estimation (August 2026 IFA Minors <17 Regulations):
  // Always calculate using Parent Club algorithm even when player is currently on loan elsewhere
  const activeClubs = clubs ?? loadIfaClubs();
  const parentClub = getPlayerParentClubName(player);
  const transferringCategory = lookupClubCategory(parentClub, activeClubs);
  const seasonStartYears = getPlayingSeasonYearRange(joinedDt!, effectiveTargetDt);
  const mReg = player.maleRegData;

  const registeredSeasons = seasonStartYears.filter(y => {
    const sStart = Date.UTC(y, 6, 1);
    const sEnd = Date.UTC(y + 1, 5, 30);
    return Math.min(effectiveTargetDt.getTime(), sEnd) >= Math.max(joinedDt!.getTime(), sStart);
  }).length;

  const loanPeriods: LoanPeriod[] = (mReg?.loanPeriods || []).map(lp => ({
    id: lp.id,
    startDate: lp.startDate,
    endDate: lp.endDate
  }));

  const hasMinutesData =
    mReg?.primaryTeamMinutesPct !== undefined || mReg?.secondaryTeamMinutesPct !== undefined;
  const hasAppData =
    mReg?.primaryTeamAppearancesPct !== undefined || mReg?.secondaryTeamAppearancesPct !== undefined;
  const useMinutesPercentages = Boolean(mReg && (hasMinutesData || hasAppData));

  const buildYearEntry = (age: TrainingAgeMale): MaleYearSettings => {
    const ov = mReg?.yearOverrides?.[age];
    return {
      manualDays: 0,
      membershipFee: ov?.membershipFee ?? 0,
      under50PctMinutes: Boolean(ov?.under50PctMinutes),
      isAcademyYear: Boolean(ov?.isAcademyYear)
    };
  };

  const maleInput: MaleCalculationInput = {
    transferringClubName: parentClub,
    transferringCategory,
    receivingClubName: 'קטגוריה 1',
    receivingCategory: 1,
    ageInputMode: 'dob',
    birthDate: player.birthDate,
    exactAgeAtTransfer: player.age,
    transferDate: safeTargetDate,
    transferTrigger:
      mReg?.transferTrigger ||
      (mReg?.hasTrainingAgreement ? 'END_OF_TRAINING_AGREEMENT' : 'UNILATERAL_NOTICE'),
    isLoanClubOnly: player.isOnLoan ? false : Boolean(mReg?.isLoanClubOnly),
    twoConsecutiveSeasons: registeredSeasons >= 2,
    playedAtLeast25PctMinutes: true,
    useMinutesPercentages,
    clubLacksMinutesRecords: Boolean(mReg?.clubLacksMinutesRecords),
    primaryTeamMinutesPct: mReg?.primaryTeamMinutesPct,
    secondaryTeamMinutesPct: mReg?.secondaryTeamMinutesPct,
    primaryTeamAppearancesPct: mReg?.primaryTeamAppearancesPct,
    secondaryTeamAppearancesPct: mReg?.secondaryTeamAppearancesPct,
    cancelledOrWaivedInWriting: false,
    periodInputMode: 'dates',
    registrationStartDate: joinedIso!,
    registrationEndDate: safeTargetDate,
    loanPeriods,
    cpiAdjustmentPct: getSavedMaleCpiPct(),
    yearData: {
      12: buildYearEntry(12),
      13: buildYearEntry(13),
      14: buildYearEntry(14),
      15: buildYearEntry(15),
      16: buildYearEntry(16),
      17: buildYearEntry(17)
    }
  };

  const res = calculateMaleTrainingCompensation(maleInput);
  return {
    status: 'calculated',
    amountIls: res.finalCompensation,
    governingCategory: res.governingCategory,
    parentClubUsed: parentClub || undefined,
    isEligible: res.isEligible,
    reason: res.disqualificationReasons[0],
    targetDate: safeTargetDate,
    seasonsCount: registeredSeasons
  };
}

// =====================================================================
// MARKET VALUATION AUTO-SYNC & AGE > 17 OVERRIDE RESOLVER
// =====================================================================

const LEGACY_PLACEHOLDER_MARKET_VALUES = new Set([
  '',
  '€150,000',
  '€300,000',
  '€350,000',
  '€450,000',
  '€500,000'
]);

export function getEffectivePlayerAge(
  player: { birthDate?: string; age?: number },
  referenceDateIso?: string
): number {
  const refIso = referenceDateIso || new Date().toISOString().split('T')[0];
  if (player.birthDate) {
    const exact = calculateExactAge(player.birthDate, refIso);
    if (exact !== null) return exact;
  }
  return Number.isFinite(player.age) ? Number(player.age) : 0;
}

/**
 * Only players strictly over 17 years old (18+) may have a manually customized Market Valuation.
 * Players age 17 and under automatically show the estimated training compensation.
 */
export function canCustomizeMarketValue(
  player: { birthDate?: string; age?: number },
  referenceDateIso?: string
): boolean {
  return getEffectivePlayerAge(player, referenceDateIso) > 17;
}

export function isLegacyPlaceholderMarketValue(raw?: string): boolean {
  return LEGACY_PLACEHOLDER_MARKET_VALUES.has((raw || '').trim());
}

export function hasCustomMarketValueOverride(player: {
  birthDate?: string;
  age?: number;
  marketValue?: string;
  marketValueManual?: boolean;
}): boolean {
  if (!canCustomizeMarketValue(player)) return false;
  if (player.marketValueManual !== undefined) {
    return Boolean(player.marketValueManual);
  }
  return !isLegacyPlaceholderMarketValue(player.marketValue);
}

export interface ResolvedMarketValuation {
  effectiveAge: number;
  canCustomize: boolean;
  isManual: boolean;
  displayValue: string;
  rawIlsString: string;
  compEst: PlayerCompensationEstimate;
}

export function resolvePlayerMarketValuation(
  player: Player,
  rosterType: 'female' | 'male',
  targetWindowDate: string,
  currency: Currency = 'EUR',
  clubs?: IfaClub[],
  femaleCpiPct?: number,
  precomputedCompEst?: PlayerCompensationEstimate
): ResolvedMarketValuation {
  const compEst =
    precomputedCompEst ??
    estimatePlayerTrainingCompensation(player, rosterType, targetWindowDate, clubs, femaleCpiPct);
  const effectiveAge = getEffectivePlayerAge(player);
  const canCustomize = effectiveAge > 17;
  const isManual = hasCustomMarketValueOverride(player);

  if (isManual && player.marketValue && player.marketValue.trim()) {
    return {
      effectiveAge,
      canCustomize,
      isManual: true,
      displayValue: convertMarketValueString(player.marketValue, currency),
      rawIlsString: player.marketValue.trim(),
      compEst
    };
  }

  if (compEst.status === 'calculated') {
    return {
      effectiveAge,
      canCustomize,
      isManual: false,
      displayValue: formatCurrencyAmount(compEst.amountIls, 'ILS', currency),
      rawIlsString: formatIls(compEst.amountIls),
      compEst
    };
  }

  return {
    effectiveAge,
    canCustomize,
    isManual: false,
    displayValue: '—',
    rawIlsString: '0 ₪',
    compEst
  };
}
