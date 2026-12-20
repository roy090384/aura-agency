import { Currency, Language, PlayerGender, SalaryPeriod } from '../types/player';
import { CURRENCY_SYMBOLS, EXCHANGE_RATES } from './currency';

export type TaxCountryCode =
  | 'IL'
  | 'GB'
  | 'ES'
  | 'DE'
  | 'FR'
  | 'NL'
  | 'IT'
  | 'CY'
  | 'US';

export type TaxResidencyMode = 'local' | 'foreign_special';
export type TaxCalculationDirection = 'gross_to_net' | 'net_to_gross';

export interface TaxRuleHighlight {
  id: string;
  titleEn: string;
  titleHe: string;
  summaryEn: string;
  summaryHe: string;
  tone: 'emerald' | 'sky' | 'amber' | 'slate';
}

export interface TaxBracketSlice {
  label: string;
  ratePct: number;
  taxableAmountLocal: number;
  taxAmountLocal: number;
  isActive: boolean;
}

export interface TaxCalculationInput {
  country: TaxCountryCode;
  age: number; // 14+
  gender: PlayerGender;
  residencyMode: TaxResidencyMode;
  direction: TaxCalculationDirection;
  amount: number; // entered in displayCurrency
  inputCurrency: Currency;
  period: SalaryPeriod;
  extraIsraelCreditPoints?: number; // e.g. discharged soldier, new immigrant, degree
  usStateTaxPct?: number; // 0, 5, 10 for USA
}

export interface TaxCalculationResult {
  country: TaxCountryCode;
  countryCurrencySymbol: string;
  countryCurrencyLabel: string;
  period: SalaryPeriod;
  age: number;
  residencyMode: TaxResidencyMode;
  // Monthly & Annual in displayCurrency
  grossMonthly: number;
  netMonthly: number;
  incomeTaxMonthly: number;
  socialSecurityMonthly: number;
  employerSocialMonthly: number;
  totalClubCostMonthly: number;
  grossAnnual: number;
  netAnnual: number;
  incomeTaxAnnual: number;
  socialSecurityAnnual: number;
  employerSocialAnnual: number;
  totalClubCostAnnual: number;
  // Effective rates
  effectiveIncomeTaxPct: number;
  effectiveSocialPct: number;
  effectiveTotalTaxPct: number;
  netKeepPct: number;
  // Detail breakdowns
  israelCreditPoints?: number;
  israelCreditValueMonthlyDisplay?: number;
  brackets: TaxBracketSlice[];
  activeRules: TaxRuleHighlight[];
  shortChecklistEn: string[];
  shortChecklistHe: string[];
}

export interface TaxCountryConfig {
  code: TaxCountryCode;
  flag: string;
  nameEn: string;
  nameHe: string;
  localCurrency: Currency;
  localSymbol: string;
  /** Exchange rate relative to 1 EUR for internal country tax threshold math */
  unitsPerEur: number;
  hasForeignSpecialRegime: boolean;
  foreignRegimeLabelEn: string;
  foreignRegimeLabelHe: string;
  headlineRuleEn: string;
  headlineRuleHe: string;
}

export const TAX_COUNTRIES: TaxCountryConfig[] = [
  {
    code: 'IL',
    flag: '🇮🇱',
    nameEn: 'Israel (Main)',
    nameHe: 'ישראל (ראשי)',
    localCurrency: 'ILS',
    localSymbol: '₪',
    unitsPerEur: EXCHANGE_RATES.ILS, // 4.05
    hasForeignSpecialRegime: true,
    foreignRegimeLabelEn: 'Foreign Sportsperson (25% Flat)',
    foreignRegimeLabelHe: 'ספורטאי חוץ (25% מס אחיד)',
    headlineRuleEn: 'Under 18 exempt from Bituach Leumi · Ages 16–17 get +1 Youth Credit Point · Foreign athletes 25% flat tax',
    headlineRuleHe: 'מתחת לגיל 18 פטור מביטוח לאומי · גילאי 16–17 זכאים לנקודת זיכוי נוספת · שחקן זר 25% מס אחיד',
  },
  {
    code: 'GB',
    flag: '🇬🇧',
    nameEn: 'United Kingdom',
    nameHe: 'אנגליה / בריטניה',
    localCurrency: 'EUR',
    localSymbol: '£',
    unitsPerEur: 0.85,
    hasForeignSpecialRegime: false,
    foreignRegimeLabelEn: 'Standard Non-Dom / Work Visa',
    foreignRegimeLabelHe: 'תושב חוץ / ויזת עבודה',
    headlineRuleEn: '£12,570 tax-free Personal Allowance · Under-16 zero NI · Under-21 Employer NI 0% up to £50,270',
    headlineRuleHe: 'פטור שנתי של £12,570 · מתחת לגיל 16 פטור מביטוח לאומי · מתחת לגיל 21 מעסיק פטור מדמי NI עד £50,270',
  },
  {
    code: 'ES',
    flag: '🇪🇸',
    nameEn: 'Spain',
    nameHe: 'ספרד',
    localCurrency: 'EUR',
    localSymbol: '€',
    unitsPerEur: 1.0,
    hasForeignSpecialRegime: true,
    foreignRegimeLabelEn: 'Beckham Law (24% Flat)',
    foreignRegimeLabelHe: 'חוק בקהאם (24% מס אחיד)',
    headlineRuleEn: 'Progressive IRPF (19%–47%) · Incoming foreign residents can opt for 24% Beckham flat tax (up to €600k)',
    headlineRuleHe: 'מדרגות מס 19%–47% · שחקנים זרים עשויים להיות זכאים למס אחיד 24% (חוק בקהאם)',
  },
  {
    code: 'DE',
    flag: '🇩🇪',
    nameEn: 'Germany',
    nameHe: 'גרמניה',
    localCurrency: 'EUR',
    localSymbol: '€',
    unitsPerEur: 1.0,
    hasForeignSpecialRegime: false,
    foreignRegimeLabelEn: 'Standard Foreign Player',
    foreignRegimeLabelHe: 'שחקן זר (כללי גרמניה)',
    headlineRuleEn: '€12,096 basic tax-free allowance · ~20.5% employee & employer social security split up to statutory caps',
    headlineRuleHe: '€12,096 פטורים ממס · הפרשות סוציאליות משותפות (~20.5% עובד / ~20.5% מועדון) עד תקרה',
  },
  {
    code: 'FR',
    flag: '🇫🇷',
    nameEn: 'France',
    nameHe: 'צרפת',
    localCurrency: 'EUR',
    localSymbol: '€',
    unitsPerEur: 1.0,
    hasForeignSpecialRegime: true,
    foreignRegimeLabelEn: 'Impatriate Regime (30% Exempt)',
    foreignRegimeLabelHe: 'משטר זרים (30% פטור ממס)',
    headlineRuleEn: 'Progressive brackets (0%–45%) + ~22% social contributions · Foreign signings may exempt 30% under Art. 155 B',
    headlineRuleHe: 'מדרגות 0%–45% + ~22% סוציאלי · שחקנים זרים עשויים לקבל פטור של 30% מהשכר למס',
  },
  {
    code: 'NL',
    flag: '🇳🇱',
    nameEn: 'Netherlands',
    nameHe: 'הולנד',
    localCurrency: 'EUR',
    localSymbol: '€',
    unitsPerEur: 1.0,
    hasForeignSpecialRegime: true,
    foreignRegimeLabelEn: '30% Ruling (Inbound Talent)',
    foreignRegimeLabelHe: 'הטבת 30% (שחקנים זרים)',
    headlineRuleEn: 'Combined Box 1 income tax + social insurance · Foreign recruits may exempt up to 27%–30% tax-free',
    headlineRuleHe: 'מיסוי משולב + סוציאלי · שחקנים זרים עשויים לקבל פטור על עד 27%–30% מההכנסה',
  },
  {
    code: 'IT',
    flag: '🇮🇹',
    nameEn: 'Italy',
    nameHe: 'איטליה',
    localCurrency: 'EUR',
    localSymbol: '€',
    unitsPerEur: 1.0,
    hasForeignSpecialRegime: true,
    foreignRegimeLabelEn: 'Impatriate Relief (50% Base)',
    foreignRegimeLabelHe: 'הטבת זרים (מיסוי על 50%)',
    headlineRuleEn: 'IRPEF 23%–43% + ~9.19% INPS · Qualifying inbound foreign players pay IRPEF on 50% of income (up to €600k)',
    headlineRuleHe: 'מדרגות 23%–43% + ~9.19% INPS · זכאים להטבת חוזרים/זרים משלמים מס הכנסה על 50% מהשכר בלבד',
  },
  {
    code: 'CY',
    flag: '🇨🇾',
    nameEn: 'Cyprus',
    nameHe: 'קפריסין',
    localCurrency: 'EUR',
    localSymbol: '€',
    unitsPerEur: 1.0,
    hasForeignSpecialRegime: true,
    foreignRegimeLabelEn: '50% First-Employment Relief',
    foreignRegimeLabelHe: 'פטור 50% לתושב חוץ',
    headlineRuleEn: 'First €19,500/yr at 0% tax! Over €55k/yr first employment qualifies for 50% income tax exemption',
    headlineRuleHe: '€19,500 ראשונים בשנה ב-0% מס! מעל €55,000 בשנה זכאות לפטור של 50% ממס ההכנסה',
  },
  {
    code: 'US',
    flag: '🇺🇸',
    nameEn: 'United States',
    nameHe: 'ארצות הברית',
    localCurrency: 'USD',
    localSymbol: '$',
    unitsPerEur: EXCHANGE_RATES.USD, // 1.08
    hasForeignSpecialRegime: false,
    foreignRegimeLabelEn: 'P-1 / O-1 Visa Athlete',
    foreignRegimeLabelHe: 'ויזת ספורטאי (P-1 / O-1)',
    headlineRuleEn: 'Federal brackets (10%–37%) after $15,000 standard deduction + 7.65% FICA + State Tax (0%–10%)',
    headlineRuleHe: 'מדרגות פדרליות (10%–37%) אחרי ניכוי בסיסי $15,000 + 7.65% FICA + מס מדינה (0%–10%)',
  },
];

export function getTaxCountryConfig(code: TaxCountryCode): TaxCountryConfig {
  return TAX_COUNTRIES.find(c => c.code === code) || TAX_COUNTRIES[0];
}

function toAnnualAmount(amount: number, period: SalaryPeriod): number {
  if (period === 'Weekly') return amount * 52;
  if (period === 'Monthly') return amount * 12;
  return amount;
}

function convertDisplayToCountryLocal(
  amountInDisplay: number,
  displayCurrency: Currency,
  country: TaxCountryConfig
): number {
  const inEur = amountInDisplay / EXCHANGE_RATES[displayCurrency];
  return inEur * country.unitsPerEur;
}

function convertCountryLocalToDisplay(
  amountInLocal: number,
  country: TaxCountryConfig,
  displayCurrency: Currency
): number {
  const inEur = amountInLocal / country.unitsPerEur;
  return inEur * EXCHANGE_RATES[displayCurrency];
}

function evaluateProgressiveBrackets(
  taxableAnnualLocal: number,
  brackets: { upTo: number; rate: number; label: string }[],
  symbol: string
): { totalTax: number; slices: TaxBracketSlice[] } {
  let prevCap = 0;
  let totalTax = 0;
  const slices: TaxBracketSlice[] = [];

  for (const b of brackets) {
    const cap = b.upTo;
    const width = cap === Infinity ? Math.max(0, taxableAnnualLocal - prevCap) : Math.max(0, Math.min(taxableAnnualLocal, cap) - prevCap);
    const tax = width * b.rate;
    totalTax += tax;

    const rangeLabel =
      cap === Infinity
        ? `${symbol}${Math.round(prevCap).toLocaleString()}+`
        : `${symbol}${Math.round(prevCap).toLocaleString()}–${symbol}${Math.round(cap).toLocaleString()}`;

    slices.push({
      label: b.label || rangeLabel,
      ratePct: Math.round(b.rate * 100),
      taxableAmountLocal: width,
      taxAmountLocal: tax,
      isActive: width > 0,
    });

    prevCap = cap;
  }

  return { totalTax, slices };
}

interface LocalTaxComputation {
  grossAnnualLocal: number;
  netAnnualLocal: number;
  incomeTaxAnnualLocal: number;
  socialAnnualLocal: number;
  employerSocialAnnualLocal: number;
  brackets: TaxBracketSlice[];
  israelCreditPoints?: number;
  israelCreditValueAnnualLocal?: number;
  activeRules: TaxRuleHighlight[];
  shortChecklistEn: string[];
  shortChecklistHe: string[];
}

function computeCountryTaxFromGrossLocal(
  grossAnnualLocal: number,
  input: TaxCalculationInput
): LocalTaxComputation {
  const age = Math.max(14, Math.min(45, Math.round(input.age || 18)));
  const isMinorUnder18 = age < 18;
  const isYouth16To17 = age === 16 || age === 17;
  const isYouth14To15 = age === 14 || age === 15;
  const isForeign = input.residencyMode === 'foreign_special';
  const rules: TaxRuleHighlight[] = [];
  const checklistEn: string[] = [];
  const checklistHe: string[] = [];

  // ==================== 1. ISRAEL (2026 RULES) ====================
  if (input.country === 'IL') {
    const monthlyGross = grossAnnualLocal / 12;

    // Credit points (Nekudot Zikuy) - 2026 value ₪242/month (₪2,904/yr)
    let creditPoints = input.gender === 'Female' ? 2.75 : 2.25;
    if (isYouth16To17) {
      creditPoints += 1.0; // Section 40B extra working youth credit point
    }
    if (input.extraIsraelCreditPoints && input.extraIsraelCreditPoints > 0) {
      creditPoints += input.extraIsraelCreditPoints;
    }

    const creditValueAnnual = isForeign ? 0 : creditPoints * 2904;

    let incomeTaxAnnual = 0;
    let brackets: TaxBracketSlice[] = [];

    if (isForeign) {
      // Foreign Sportsperson Regime: 25% flat tax on qualifying income
      incomeTaxAnnual = grossAnnualLocal * 0.25;
      brackets = [
        {
          label: 'Foreign Athlete 25% Flat',
          ratePct: 25,
          taxableAmountLocal: grossAnnualLocal,
          taxAmountLocal: incomeTaxAnnual,
          isActive: grossAnnualLocal > 0,
        },
      ];
      rules.push({
        id: 'il-foreign-25',
        titleEn: 'Foreign Sportsperson Regime (25% Flat Tax)',
        titleHe: 'תקנות ספורטאי חוץ — מס אחיד של 25%',
        summaryEn:
          'Qualifying foreign athletes playing for Israeli clubs are taxed at a flat 25% rate on their salary (after allowable deductions) instead of progressive brackets up to 50%.',
        summaryHe:
          'ספורטאי חוץ המועסקים במועדונים בישראל זכאים לשיעור מס אחיד של 25% על הכנסתם המזכה (לאחר ניכויים מותרים), במקום מדרגות מס רגילות עד 50%.',
        tone: 'amber',
      });
      checklistEn.push('Foreign athlete 25% flat income tax cap applied');
      checklistHe.push('חישוב לפי מס אחיד לספורטאי חוץ (25%)');
    } else {
      const ilBrackets = [
        { upTo: 7010 * 12, rate: 0.1, label: 'Up to ₪7,010/mo' },
        { upTo: 10060 * 12, rate: 0.14, label: '₪7,011–₪10,060' },
        { upTo: 19000 * 12, rate: 0.2, label: '₪10,061–₪19,000' },
        { upTo: 25100 * 12, rate: 0.31, label: '₪19,001–₪25,100' },
        { upTo: 46690 * 12, rate: 0.35, label: '₪25,101–₪46,690' },
        { upTo: 60130 * 12, rate: 0.47, label: '₪46,691–₪60,130' },
        { upTo: Infinity, rate: 0.5, label: 'Over ₪60,130 (+3%)' },
      ];
      const evalRes = evaluateProgressiveBrackets(grossAnnualLocal, ilBrackets, '₪');
      incomeTaxAnnual = Math.max(0, evalRes.totalTax - creditValueAnnual);
      brackets = evalRes.slices;

      rules.push({
        id: 'il-credit-points',
        titleEn: `${creditPoints.toFixed(2)} Tax Credit Points (₪${Math.round(creditValueAnnual / 12).toLocaleString()}/mo offset)`,
        titleHe: `${creditPoints.toFixed(2)} נקודות זיכוי (קיזוז ₪${Math.round(creditValueAnnual / 12).toLocaleString()} לחודש)`,
        summaryEn: isYouth16To17
          ? `Base Israeli resident points (${input.gender === 'Female' ? '2.75' : '2.25'}) PLUS +1.0 Working Youth credit point under Section 40B. Each point cuts ₪242/month directly from tax owed.`
          : `Israeli residents receive ${input.gender === 'Female' ? '2.75 points (Women)' : '2.25 points (Men)'}${input.extraIsraelCreditPoints ? ` + ${input.extraIsraelCreditPoints} extra` : ''}. Each point deducts ₪242/month directly from tax due.`,
        summaryHe: isYouth16To17
          ? `בסיס תושב/ת (${input.gender === 'Female' ? '2.75' : '2.25'}) בתוספת 1.0 נקודת זיכוי לנוער עובד (סעיף 40ב). כל נקודה מפחיתה ₪242 לחודש ישירות מהמס.`
          : `תושב/ת ישראל זכאי/ת ל-${input.gender === 'Female' ? '2.75 נק׳ (אישה)' : '2.25 נק׳ (גבר)'}${input.extraIsraelCreditPoints ? ` + ${input.extraIsraelCreditPoints} נוספות` : ''}. כל נקודה מקזזת ₪242/חודש ישירות מהמס לתשלום.`,
        tone: 'emerald',
      });
    }

    // Bituach Leumi & Health Tax (2026 monthly threshold ₪7,703, cap ₪51,910)
    let socialAnnual = 0;
    let employerSocialAnnual = 0;

    if (isMinorUnder18) {
      // Employee under 18 is exempt from employee Bituach Leumi & Health Tax
      socialAnnual = 0;
      const cappedMonthly = Math.min(monthlyGross, 51910);
      employerSocialAnnual = cappedMonthly * 0.0048 * 12; // Minimal minor employer NI contribution

      rules.push({
        id: 'il-minor-bl-exempt',
        titleEn: `Age ${age}: 0% Employee Bituach Leumi & Health Tax`,
        titleHe: `גיל ${age}: פטור מלא (0%) מדמי ביטוח לאומי ובריאות לעובד`,
        summaryEn:
          'Under Israeli law, players under age 18 are 100% exempt from paying employee National Insurance (Bituach Leumi) and Health Tax out of their salary.',
        summaryHe:
          'לפי החוק בישראל, שחקנים ושחקניות מתחת לגיל 18 פטורים לחלוטין מתשלום דמי ביטוח לאומי וביטוח בריאות מתוך שכרם.',
        tone: 'sky',
      });
      checklistEn.push(`Age ${age}: 0% employee Bituach Leumi & Health Tax`);
      checklistHe.push(`גיל ${age}: פטור מדמי ביטוח לאומי ובריאות`);
    } else {
      const cappedMonthly = Math.min(monthlyGross, 51910);
      const lowSlice = Math.min(cappedMonthly, 7703);
      const highSlice = Math.max(0, cappedMonthly - 7703);

      // Foreign athletes (non-residents) typically don't pay full resident health tax (simplified NI rate modeled with explanation)
      if (isForeign) {
        socialAnnual = (lowSlice * 0.0104 + highSlice * 0.07) * 12; // NI portion without resident Health Tax
        employerSocialAnnual = (lowSlice * 0.0451 + highSlice * 0.076) * 12;
        rules.push({
          id: 'il-foreign-bl',
          titleEn: 'Non-Resident Social Insurance & Private Health Coverage',
          titleHe: 'ביטוח לאומי לתושב חוץ וביטוח רפואי פרטי',
          summaryEn:
            'Foreign players on work permits usually pay reduced National Insurance employee rates (1.04% / 7.0% up to ₪51,910/mo ceiling), while clubs provide separate private health insurance.',
          summaryHe:
            'שחקנים זרים עם אשרת עבודה משלמים לרוב חלק ביטוח לאומי מופחת (1.04% / 7.0% עד תקרת ₪51,910) ללא מס בריאות ממלכתי, כשהמועדון מממן ביטוח רפואי פרטי.',
          tone: 'sky',
        });
      } else {
        socialAnnual = (lowSlice * 0.0427 + highSlice * 0.1217) * 12;
        employerSocialAnnual = (lowSlice * 0.0451 + highSlice * 0.076) * 12;
        rules.push({
          id: 'il-adult-bl',
          titleEn: 'Adult Bituach Leumi & Health Tax (4.27% / 12.17%)',
          titleHe: 'ביטוח לאומי וביטוח בריאות (4.27% / 12.17%)',
          summaryEn:
            'From age 18, employees pay 4.27% on the first ₪7,703/month and 12.17% on salary between ₪7,703 and the ₪51,910/month ceiling (0% above ceiling).',
          summaryHe:
            'מגיל 18 חלים ניכויי ביטוח לאומי ובריאות: 4.27% עד ₪7,703 בחודש, ו-12.17% על החלק שבין ₪7,703 לתקרת ₪51,910 (מעל התקרה 0%).',
          tone: 'slate',
        });
      }
    }

    if (isYouth14To15) {
      rules.push({
        id: 'il-age-14-15',
        titleEn: 'Age 14–15 Youth Labor & Academy Note',
        titleHe: 'הערת גיל 14–15: עבודת נוער ומלגות',
        summaryEn:
          'At ages 14–15, Youth Labor Law limits employment during school terms. Clubs often structure academy compensation as expense stipends or vacation-period youth contracts.',
        summaryHe:
          'בגילאי 14–15 חוק עבודת הנוער מגביל העסקה במהלך שנת הלימודים; מועדונים משלמים לרוב החזרי הוצאות/מלגה או העסקה מוגבלת לחופשות.',
        tone: 'amber',
      });
      checklistEn.push('Age 14–15: Check Youth Labor Law hours & stipend rules');
      checklistHe.push('גיל 14–15: יש לוודא עמידה בחוק עבודת הנוער');
    } else if (isYouth16To17) {
      checklistEn.push('Age 16–17: +1 Section 40B youth tax credit point active');
      checklistHe.push('גיל 16–17: תוספת נקודת זיכוי אחת לנוער עובד (40ב)');
    }

    return {
      grossAnnualLocal: grossAnnualLocal,
      netAnnualLocal: Math.max(0, grossAnnualLocal - incomeTaxAnnual - socialAnnual),
      incomeTaxAnnualLocal: incomeTaxAnnual,
      socialAnnualLocal: socialAnnual,
      employerSocialAnnualLocal: employerSocialAnnual,
      brackets,
      israelCreditPoints: isForeign ? 0 : creditPoints,
      israelCreditValueAnnualLocal: creditValueAnnual,
      activeRules: rules,
      shortChecklistEn: checklistEn,
      shortChecklistHe: checklistHe,
    };
  }

  // ==================== 2. UNITED KINGDOM ====================
  if (input.country === 'GB') {
    const personalAllowance = grossAnnualLocal > 100000 ? Math.max(0, 12570 - (grossAnnualLocal - 100000) / 2) : 12570;
    const taxable = Math.max(0, grossAnnualLocal - personalAllowance);
    const ukBrackets = [
      { upTo: 37700, rate: 0.2, label: 'Basic Rate (20%)' },
      { upTo: 125140 - 12570, rate: 0.4, label: 'Higher Rate (40%)' },
      { upTo: Infinity, rate: 0.45, label: 'Additional (45%)' },
    ];
    const evalRes = evaluateProgressiveBrackets(taxable, ukBrackets, '£');
    const incomeTaxAnnual = evalRes.totalTax;

    let socialAnnual = 0;
    let employerSocialAnnual = 0;
    if (age >= 16) {
      const niSlice1 = Math.max(0, Math.min(grossAnnualLocal, 50270) - 12570);
      const niSlice2 = Math.max(0, grossAnnualLocal - 50270);
      socialAnnual = niSlice1 * 0.08 + niSlice2 * 0.02;

      if (age < 21) {
        employerSocialAnnual = Math.max(0, grossAnnualLocal - 50270) * 0.15;
        rules.push({
          id: 'uk-u21-ni',
          titleEn: `Age ${age}: Under-21 Employer NI Relief Active`,
          titleHe: `גיל ${age}: הקלת ביטוח לאומי למעסיק מתחת לגיל 21`,
          summaryEn:
            'In the UK, clubs pay 0% Employer National Insurance on wages up to £50,270/yr for players under 21 (and 0% employee NI under age 16).',
          summaryHe:
            'באנגליה מועדונים פטורים מ-Employer NI עד £50,270 לשנה עבור שחקנים מתחת לגיל 21 (ומתחת לגיל 16 גם העובד פטור מ-NI).',
          tone: 'emerald',
        });
      } else {
        employerSocialAnnual = Math.max(0, grossAnnualLocal - 5000) * 0.15;
      }
    } else {
      rules.push({
        id: 'uk-u16',
        titleEn: 'Under 16: 0% Employee & Employer NI',
        titleHe: 'מתחת לגיל 16: 0% ביטוח לאומי (NI)',
        summaryEn: 'Players under 16 in the UK do not pay National Insurance contributions; £12,570 personal allowance still applies to income tax.',
        summaryHe: 'שחקנים מתחת לגיל 16 בבריטניה אינם משלמים National Insurance; פטור מס אישי שנתי של £12,570 תקף.',
        tone: 'sky',
      });
    }

    rules.push({
      id: 'uk-allowance',
      titleEn: `£${Math.round(personalAllowance).toLocaleString()} Tax-Free Personal Allowance`,
      titleHe: `פטור מס אישי שנתי של £${Math.round(personalAllowance).toLocaleString()}`,
      summaryEn: 'First £12,570 per year is 0% Income Tax (tapers off above £100k), followed by 20%, 40%, and 45% bands.',
      summaryHe: '£12,570 ראשונים בשנה פטורים ממס הכנסה, ולאחר מכן מדרגות 20%, 40% ו-45%.',
      tone: 'slate',
    });

    return {
      grossAnnualLocal,
      netAnnualLocal: Math.max(0, grossAnnualLocal - incomeTaxAnnual - socialAnnual),
      incomeTaxAnnualLocal: incomeTaxAnnual,
      socialAnnualLocal: socialAnnual,
      employerSocialAnnualLocal: employerSocialAnnual,
      brackets: evalRes.slices,
      activeRules: rules,
      shortChecklistEn: [
        age < 16 ? 'Under 16: 0% UK National Insurance' : age < 21 ? 'Under 21: Club pays 0% Employer NI up to £50,270' : 'Standard UK Class 1 NI applies',
      ],
      shortChecklistHe: [
        age < 16 ? 'מתחת לגיל 16: 0% ביטוח לאומי בבריטניה' : age < 21 ? 'מתחת לגיל 21: פטור למועדון מ-Employer NI עד £50,270' : 'חישוב ביטוח לאומי בריטי מלא',
      ],
    };
  }

  // ==================== 3. SPAIN ====================
  if (input.country === 'ES') {
    let incomeTaxAnnual = 0;
    let brackets: TaxBracketSlice[] = [];
    if (isForeign) {
      const slice24 = Math.min(grossAnnualLocal, 600000);
      const slice47 = Math.max(0, grossAnnualLocal - 600000);
      incomeTaxAnnual = slice24 * 0.24 + slice47 * 0.47;
      brackets = [
        { label: 'Beckham 24% (≤€600k)', ratePct: 24, taxableAmountLocal: slice24, taxAmountLocal: slice24 * 0.24, isActive: slice24 > 0 },
        { label: 'Excess 47% (>€600k)', ratePct: 47, taxableAmountLocal: slice47, taxAmountLocal: slice47 * 0.47, isActive: slice47 > 0 },
      ];
      rules.push({
        id: 'es-beckham',
        titleEn: 'Spain Beckham Law (24% Flat up to €600k)',
        titleHe: 'ספרד — חוק בקהאם (24% מס אחיד עד €600k)',
        summaryEn:
          'Qualifying players moving to Spain who were not Spanish tax residents in the previous 5 years can apply for a flat 24% tax rate on Spanish employment income up to €600,000.',
        summaryHe:
          'שחקנים העוברים לספרד (שלא היו תושבי מס ב-5 השנים הקודמות) עשויים ליהנות ממס אחיד של 24% עד הכנסה של €600,000.',
        tone: 'amber',
      });
    } else {
      const taxable = Math.max(0, grossAnnualLocal - 5550);
      const esBrackets = [
        { upTo: 12450, rate: 0.19, label: '19% Band' },
        { upTo: 20200, rate: 0.24, label: '24% Band' },
        { upTo: 35200, rate: 0.3, label: '30% Band' },
        { upTo: 60000, rate: 0.37, label: '37% Band' },
        { upTo: 300000, rate: 0.45, label: '45% Band' },
        { upTo: Infinity, rate: 0.47, label: '47% Band' },
      ];
      const evalRes = evaluateProgressiveBrackets(taxable, esBrackets, '€');
      incomeTaxAnnual = evalRes.totalTax;
      brackets = evalRes.slices;
      rules.push({
        id: 'es-irpf',
        titleEn: 'Spanish Progressive IRPF (19%–47%)',
        titleHe: 'מדרגות מס הכנסה בספרד (19%–47%)',
        summaryEn: 'Includes €5,550 personal allowance before progressive national + regional IRPF brackets.',
        summaryHe: 'כולל פטור אישי בסיסי של €5,550 ולאחר מכן מדרגות מס הכנסה פרוגרסיביות (19%–47%).',
        tone: 'slate',
      });
    }

    const ssCap = 58914;
    const ssBase = isMinorUnder18 && grossAnnualLocal < 12000 ? 0 : Math.min(grossAnnualLocal, ssCap);
    const socialAnnual = ssBase * 0.0645;
    const employerSocialAnnual = Math.min(grossAnnualLocal, ssCap) * 0.305;

    if (isMinorUnder18) {
      rules.push({
        id: 'es-minor',
        titleEn: `Age ${age}: Youth Contract & Scholarship Context`,
        titleHe: `גיל ${age}: חוזי נוער ומלגות בספרד`,
        summaryEn: 'Spanish clubs often compensate under-18 academy players via housing/education stipends below social security thresholds.',
        summaryHe: 'מועדונים בספרד מעניקים לעיתים קרובות לשחקנים מתחת לגיל 18 מלגות/כיסוי הוצאות אקדמיה עם חשיפת מס מופחתת.',
        tone: 'sky',
      });
    }

    return {
      grossAnnualLocal,
      netAnnualLocal: Math.max(0, grossAnnualLocal - incomeTaxAnnual - socialAnnual),
      incomeTaxAnnualLocal: incomeTaxAnnual,
      socialAnnualLocal: socialAnnual,
      employerSocialAnnualLocal: employerSocialAnnual,
      brackets,
      activeRules: rules,
      shortChecklistEn: [isForeign ? 'Beckham Law 24% option modeled' : 'Spanish resident IRPF modeled'],
      shortChecklistHe: [isForeign ? 'חושב לפי חוק בקהאם (24%)' : 'חושב לפי תושב ספרד רגיל'],
    };
  }

  // ==================== 4. GERMANY ====================
  if (input.country === 'DE') {
    const basicAllowance = 12096;
    const taxable = Math.max(0, grossAnnualLocal - basicAllowance);
    const deBrackets = [
      { upTo: 5600, rate: 0.14, label: 'Entry Zone (14%)' },
      { upTo: 56000, rate: 0.28, label: 'Mid Progression (~28%)' },
      { upTo: 265000, rate: 0.42, label: 'Top Rate (42%)' },
      { upTo: Infinity, rate: 0.45, label: 'Wealth Tax (45%)' },
    ];
    const evalRes = evaluateProgressiveBrackets(taxable, deBrackets, '€');
    const incomeTaxAnnual = evalRes.totalTax;
    // Minijob note under €6,672/yr
    const isMiniJob = grossAnnualLocal <= 6672;
    const socialAnnual = isMiniJob
      ? 0
      : Math.min(grossAnnualLocal, 96600) * 0.12 + Math.min(grossAnnualLocal, 66150) * 0.085;
    const employerSocialAnnual = isMiniJob
      ? grossAnnualLocal * 0.28
      : Math.min(grossAnnualLocal, 96600) * 0.12 + Math.min(grossAnnualLocal, 66150) * 0.085;

    rules.push({
      id: 'de-allowance',
      titleEn: isMiniJob ? 'German Minijob Rule (≤€556/mo)' : '€12,096 Tax-Free Basic Allowance + 50/50 Social Split',
      titleHe: isMiniJob ? 'גרמניה — חוזה Minijob (עד €556 לחודש)' : 'פטור בסיס €12,096 + חלוקה סוציאלית 50/50',
      summaryEn: isMiniJob
        ? 'Youth/academy earnings up to €556/month (€6,672/yr) qualify as a Minijob with 0% employee tax & social contributions.'
        : 'First €12,096/yr is tax-free. Health, pension, and unemployment contributions (~20.5% each) are split evenly between player and club up to statutory ceilings.',
      summaryHe: isMiniJob
        ? 'שכר נוער עד €556 לחודש נחשב כ-Minijob עם 0% ניכויי מס/סוציאלי מהשחקן.'
        : '€12,096 ראשונים בשנה פטורים ממס. הפרשות סוציאליות (~20.5%) מתחלקות שווה בשווה בין השחקן למועדון.',
      tone: 'emerald',
    });

    return {
      grossAnnualLocal,
      netAnnualLocal: Math.max(0, grossAnnualLocal - incomeTaxAnnual - socialAnnual),
      incomeTaxAnnualLocal: incomeTaxAnnual,
      socialAnnualLocal: socialAnnual,
      employerSocialAnnualLocal: employerSocialAnnual,
      brackets: evalRes.slices,
      activeRules: rules,
      shortChecklistEn: ['Germany 2026 allowance (€12,096) & social caps applied'],
      shortChecklistHe: ['חישוב לפי תקרת ביטוח סוציאלי ופטור €12,096 בגרמניה'],
    };
  }

  // ==================== 5. FRANCE ====================
  if (input.country === 'FR') {
    const taxableBase = isForeign ? grossAnnualLocal * 0.7 : grossAnnualLocal * 0.9;
    const frBrackets = [
      { upTo: 11497, rate: 0, label: '0% Band' },
      { upTo: 29315, rate: 0.11, label: '11% Band' },
      { upTo: 83823, rate: 0.3, label: '30% Band' },
      { upTo: 180294, rate: 0.41, label: '41% Band' },
      { upTo: Infinity, rate: 0.45, label: '45% Band' },
    ];
    const evalRes = evaluateProgressiveBrackets(taxableBase, frBrackets, '€');
    const incomeTaxAnnual = evalRes.totalTax;
    const socialAnnual = grossAnnualLocal * (isMinorUnder18 ? 0.1 : 0.215);
    const employerSocialAnnual = grossAnnualLocal * 0.42;

    rules.push({
      id: 'fr-regime',
      titleEn: isForeign ? 'France Impatriate Regime (30% Tax-Free)' : 'French Progressive Brackets + Social Charges',
      titleHe: isForeign ? 'צרפת — הטבת זרים (30% פטור ממס)' : 'מדרגות מס בצרפת + הפרשות סוציאליות',
      summaryEn: isForeign
        ? 'Incoming players to French clubs can exempt 30% of salary from French income tax under Article 155 B for up to 8 years.'
        : 'Includes 10% standard employment deduction before progressive brackets (0%–45%), plus ~21.5% employee social contributions.',
      summaryHe: isForeign
        ? 'שחקנים זרים בצרפת זכאים לרוב לפטור של 30% מהשכר ממס הכנסה למשך עד 8 שנים.'
        : 'כולל ניכוי הוצאות של 10% לפני מדרגות המס, ובנוסף הפרשות סוציאליות גבוהות יחסית (~21.5% עובד / ~42% מועדון).',
      tone: isForeign ? 'amber' : 'slate',
    });

    return {
      grossAnnualLocal,
      netAnnualLocal: Math.max(0, grossAnnualLocal - incomeTaxAnnual - socialAnnual),
      incomeTaxAnnualLocal: incomeTaxAnnual,
      socialAnnualLocal: socialAnnual,
      employerSocialAnnualLocal: employerSocialAnnual,
      brackets: evalRes.slices,
      activeRules: rules,
      shortChecklistEn: [isForeign ? '30% Impatriate exemption applied' : 'French resident brackets + CSG/CRDS modeled'],
      shortChecklistHe: [isForeign ? 'הופעלה הטבת 30% לזרים בצרפת' : 'חושב לפי מדרגות תושב בצרפת'],
    };
  }

  // ==================== 6. NETHERLANDS ====================
  if (input.country === 'NL') {
    const taxableGross = isForeign ? grossAnnualLocal * 0.7 : grossAnnualLocal;
    const nlBrackets = [
      { upTo: 38441, rate: 0.3582, label: 'Bracket 1 (35.8%)' },
      { upTo: 76817, rate: 0.3748, label: 'Bracket 2 (37.5%)' },
      { upTo: Infinity, rate: 0.495, label: 'Top (49.5%)' },
    ];
    const evalRes = evaluateProgressiveBrackets(taxableGross, nlBrackets, '€');
    const taxCredit = Math.max(0, 3068 - Math.max(0, taxableGross - 28406) * 0.063);
    const incomeTaxAnnual = Math.max(0, evalRes.totalTax - taxCredit);
    const socialAnnual = 0; // Included in Box 1 first bracket in NL
    const employerSocialAnnual = Math.min(grossAnnualLocal, 75864) * 0.19;

    rules.push({
      id: 'nl-ruling',
      titleEn: isForeign ? 'Netherlands 30% Ruling Active' : 'Dutch Combined Box 1 (Tax + Social Included)',
      titleHe: isForeign ? 'הולנד — הטבת 30% Ruling פעילה' : 'מיסוי Box 1 בהולנד (כולל ביטוח לאומי)',
      summaryEn: isForeign
        ? 'Qualifying foreign athletes moving to the Netherlands can receive up to 30% of salary tax-free (moving toward 27% cap in transitional rules).'
        : 'In the Netherlands, national social security is built directly into the first tax bracket alongside general tax credits.',
      summaryHe: isForeign
        ? 'שחקנים זרים בהולנד עשויים ליהנות מפטור ממס על 30% מהשכר תחת תנאי ה-30% Ruling.'
        : 'בהולנד, הביטוח הלאומי משולב כבר בתוך מדרגת המס הראשונה יחד עם זיכוי המס הכללי.',
      tone: isForeign ? 'amber' : 'slate',
    });

    return {
      grossAnnualLocal,
      netAnnualLocal: Math.max(0, grossAnnualLocal - incomeTaxAnnual),
      incomeTaxAnnualLocal: incomeTaxAnnual,
      socialAnnualLocal: socialAnnual,
      employerSocialAnnualLocal: employerSocialAnnual,
      brackets: evalRes.slices,
      activeRules: rules,
      shortChecklistEn: [isForeign ? 'NL 30% Ruling applied' : 'Dutch Box 1 combined rate modeled'],
      shortChecklistHe: [isForeign ? 'חושב לפי הטבת 30% Ruling בהולנד' : 'חושב לפי מס Box 1 ההולנדי'],
    };
  }

  // ==================== 7. ITALY ====================
  if (input.country === 'IT') {
    const taxableBase = isForeign ? grossAnnualLocal * 0.5 : grossAnnualLocal;
    const itBrackets = [
      { upTo: 28000, rate: 0.23, label: '23% Band' },
      { upTo: 50000, rate: 0.35, label: '35% Band' },
      { upTo: Infinity, rate: 0.43, label: '43% Band' },
    ];
    const evalRes = evaluateProgressiveBrackets(taxableBase, itBrackets, '€');
    const incomeTaxAnnual = evalRes.totalTax;
    const socialAnnual = Math.min(grossAnnualLocal, 120607) * 0.0919;
    const employerSocialAnnual = Math.min(grossAnnualLocal, 120607) * 0.30;

    rules.push({
      id: 'it-impatriati',
      titleEn: isForeign ? 'Italy Inbound Regime (50% Taxable Base)' : 'Italian IRPEF (23%–43%) + INPS 9.19%',
      titleHe: isForeign ? 'איטליה — הטבת זרים (מס על 50% מהשכר)' : 'איטליה — מדרגות IRPEF + ביטוח לאומי 9.19%',
      summaryEn: isForeign
        ? 'Qualifying incoming foreign workers to Italy may exclude 50% of employment income from IRPEF income tax (subject to cap & tenure conditions).'
        : 'Italy applies 23%, 35%, and 43% IRPEF bands plus ~9.19% employee INPS sports pension contributions.',
      summaryHe: isForeign
        ? 'זכאים להטבת Impatriati באיטליה משלמים מס הכנסה (IRPEF) על 50% מהשכר בלבד (בכפוף לתנאים).'
        : 'באיטליה חלות מדרגות 23%, 35% ו-43% בתוספת כ-9.19% INPS לעובד וכ-30% עלות מועדון.',
      tone: isForeign ? 'amber' : 'slate',
    });

    return {
      grossAnnualLocal,
      netAnnualLocal: Math.max(0, grossAnnualLocal - incomeTaxAnnual - socialAnnual),
      incomeTaxAnnualLocal: incomeTaxAnnual,
      socialAnnualLocal: socialAnnual,
      employerSocialAnnualLocal: employerSocialAnnual,
      brackets: evalRes.slices,
      activeRules: rules,
      shortChecklistEn: [isForeign ? '50% Inbound taxable base relief modeled' : 'Standard IRPEF + INPS modeled'],
      shortChecklistHe: [isForeign ? 'הופעלה הנחת בסיס מס 50% לזרים' : 'חושב לפי מדרגות איטליה רגילות'],
    };
  }

  // ==================== 8. CYPRUS ====================
  if (input.country === 'CY') {
    const socialAnnual = Math.min(grossAnnualLocal, 66612) * 0.088 + grossAnnualLocal * 0.0265;
    const employerSocialAnnual = Math.min(grossAnnualLocal, 66612) * 0.145 + grossAnnualLocal * 0.029;
    const afterSocial = Math.max(0, grossAnnualLocal - Math.min(grossAnnualLocal, 66612) * 0.088 - grossAnnualLocal * 0.0265);
    const taxableAfterExemption =
      isForeign && grossAnnualLocal >= 55000 ? afterSocial * 0.5 : afterSocial;

    const cyBrackets = [
      { upTo: 19500, rate: 0, label: '0% Tax-Free (≤€19.5k)' },
      { upTo: 28000, rate: 0.2, label: '20% Band' },
      { upTo: 36300, rate: 0.25, label: '25% Band' },
      { upTo: 60000, rate: 0.3, label: '30% Band' },
      { upTo: Infinity, rate: 0.35, label: '35% Band' },
    ];
    const evalRes = evaluateProgressiveBrackets(taxableAfterExemption, cyBrackets, '€');

    rules.push({
      id: 'cy-zero-band',
      titleEn: isForeign && grossAnnualLocal >= 55000 ? 'Cyprus €19.5k Tax-Free + 50% Foreign Exemption' : 'Cyprus €19,500 Tax-Free Threshold',
      titleHe: isForeign && grossAnnualLocal >= 55000 ? 'קפריסין: €19,500 פטורים + 50% פטור זרים' : 'קפריסין: €19,500 ראשונים ב-0% מס',
      summaryEn:
        'Very favorable for young Israeli players abroad: €19,500/year is completely exempt from Income Tax, and salaries ≥€55k/yr for non-residents qualify for a 50% tax reduction.',
      summaryHe:
        'מסלול אטרקטיבי מאוד לשחקנים ישראלים בחו״ל: €19,500 ראשונים בשנה פטורים ממס הכנסה, ומעל €55,000 לשנה תושבי חוץ זכאים לפטור של 50%.',
      tone: 'emerald',
    });

    return {
      grossAnnualLocal,
      netAnnualLocal: Math.max(0, grossAnnualLocal - evalRes.totalTax - socialAnnual),
      incomeTaxAnnualLocal: evalRes.totalTax,
      socialAnnualLocal: socialAnnual,
      employerSocialAnnualLocal: employerSocialAnnual,
      brackets: evalRes.slices,
      activeRules: rules,
      shortChecklistEn: ['Cyprus €19,500 0% threshold + GeSY/SI applied'],
      shortChecklistHe: ['חישוב לפי תקרת 0% (€19,500) + GeSY בקפריסין'],
    };
  }

  // ==================== 9. UNITED STATES ====================
  const stdDeduction = 15000;
  const taxable = Math.max(0, grossAnnualLocal - stdDeduction);
  const usBrackets = [
    { upTo: 11925, rate: 0.1, label: '10% Federal' },
    { upTo: 48475, rate: 0.12, label: '12% Federal' },
    { upTo: 103350, rate: 0.22, label: '22% Federal' },
    { upTo: 197300, rate: 0.24, label: '24% Federal' },
    { upTo: 250525, rate: 0.32, label: '32% Federal' },
    { upTo: Infinity, rate: 0.35, label: '35% Federal' },
  ];
  const evalRes = evaluateProgressiveBrackets(taxable, usBrackets, '$');
  const stateTaxRate = (input.usStateTaxPct ?? 5) / 100;
  const stateTaxAnnual = Math.max(0, grossAnnualLocal - 5000) * stateTaxRate;
  const incomeTaxAnnual = evalRes.totalTax + stateTaxAnnual;
  const ssBase = Math.min(grossAnnualLocal, 176100);
  const socialAnnual = ssBase * 0.062 + grossAnnualLocal * 0.0145;
  const employerSocialAnnual = socialAnnual;

  rules.push({
    id: 'us-federal-state',
    titleEn: `US Federal ($15k Deduction) + ${input.usStateTaxPct ?? 5}% State Tax + 7.65% FICA`,
    titleHe: `ארה״ב: ניכוי פדרלי ($15k) + ${input.usStateTaxPct ?? 5}% מס מדינה + 7.65% FICA`,
    summaryEn:
      'Players moving to NWSL / USL / MLS Next pay Federal brackets after a $15,000 standard deduction, 7.65% FICA, plus State Tax (0% in FL/TX, ~5% avg, ~10% in CA/NY).',
    summaryHe:
      'שחקנים בארה״ב משלמים מס פדרלי לאחר ניכוי $15,000, הפרשת FICA של 7.65%, ומס מדינה (0% בפלורידה/טקסס, ~5% ממוצע, ~10% בקליפורניה/ניו יורק).',
    tone: 'sky',
  });

  return {
    grossAnnualLocal,
    netAnnualLocal: Math.max(0, grossAnnualLocal - incomeTaxAnnual - socialAnnual),
    incomeTaxAnnualLocal: incomeTaxAnnual,
    socialAnnualLocal: socialAnnual,
    employerSocialAnnualLocal: employerSocialAnnual,
    brackets: evalRes.slices,
    activeRules: rules,
    shortChecklistEn: [`Federal + ${input.usStateTaxPct ?? 5}% State + FICA modeled`],
    shortChecklistHe: [`חישוב פדרלי + ${input.usStateTaxPct ?? 5}% מס מדינה + FICA`],
  };
}

/**
 * Computes full player tax breakdown in both Gross->Net and Net->Gross directions.
 */
export function calculatePlayerTax(input: TaxCalculationInput): TaxCalculationResult {
  const countryCfg = getTaxCountryConfig(input.country);
  const safeInputAmount = Math.max(0, Number.isFinite(input.amount) ? input.amount : 0);
  const annualInputDisplay = toAnnualAmount(safeInputAmount, input.period);
  const annualInputLocal = convertDisplayToCountryLocal(
    annualInputDisplay,
    input.inputCurrency,
    countryCfg
  );

  let computed: LocalTaxComputation;

  if (input.direction === 'gross_to_net') {
    computed = computeCountryTaxFromGrossLocal(annualInputLocal, input);
  } else {
    // Net -> Gross binary search so netMonthly/netAnnual matches entered target net exactly
    const targetNetLocal = annualInputLocal;
    if (targetNetLocal <= 0) {
      computed = computeCountryTaxFromGrossLocal(0, input);
    } else {
      let low = targetNetLocal;
      let high = targetNetLocal * 2.5 + 10000;
      for (let i = 0; i < 42; i++) {
        const mid = (low + high) / 2;
        const candidate = computeCountryTaxFromGrossLocal(mid, input);
        if (candidate.netAnnualLocal < targetNetLocal) {
          low = mid;
        } else {
          high = mid;
        }
      }
      computed = computeCountryTaxFromGrossLocal((low + high) / 2, input);
    }
  }

  const grossAnnual = Math.round(
    convertCountryLocalToDisplay(computed.grossAnnualLocal, countryCfg, input.inputCurrency)
  );
  const netAnnual = Math.round(
    convertCountryLocalToDisplay(computed.netAnnualLocal, countryCfg, input.inputCurrency)
  );
  const incomeTaxAnnual = Math.round(
    convertCountryLocalToDisplay(computed.incomeTaxAnnualLocal, countryCfg, input.inputCurrency)
  );
  const socialSecurityAnnual = Math.round(
    convertCountryLocalToDisplay(computed.socialAnnualLocal, countryCfg, input.inputCurrency)
  );
  const employerSocialAnnual = Math.round(
    convertCountryLocalToDisplay(computed.employerSocialAnnualLocal, countryCfg, input.inputCurrency)
  );
  const totalClubCostAnnual = grossAnnual + employerSocialAnnual;

  const grossMonthly = Math.round(grossAnnual / 12);
  const netMonthly = Math.round(netAnnual / 12);
  const incomeTaxMonthly = Math.round(incomeTaxAnnual / 12);
  const socialSecurityMonthly = Math.round(socialSecurityAnnual / 12);
  const employerSocialMonthly = Math.round(employerSocialAnnual / 12);
  const totalClubCostMonthly = grossMonthly + employerSocialMonthly;

  const effectiveIncomeTaxPct =
    grossAnnual > 0 ? Number(((incomeTaxAnnual / grossAnnual) * 100).toFixed(1)) : 0;
  const effectiveSocialPct =
    grossAnnual > 0 ? Number(((socialSecurityAnnual / grossAnnual) * 100).toFixed(1)) : 0;
  const effectiveTotalTaxPct = Number((effectiveIncomeTaxPct + effectiveSocialPct).toFixed(1));
  const netKeepPct =
    grossAnnual > 0 ? Math.max(0, Number((100 - effectiveTotalTaxPct).toFixed(1))) : 100;

  return {
    country: input.country,
    countryCurrencySymbol: countryCfg.localSymbol,
    countryCurrencyLabel: countryCfg.localCurrency,
    period: input.period,
    age: input.age,
    residencyMode: input.residencyMode,
    grossMonthly,
    netMonthly,
    incomeTaxMonthly,
    socialSecurityMonthly,
    employerSocialMonthly,
    totalClubCostMonthly,
    grossAnnual,
    netAnnual,
    incomeTaxAnnual,
    socialSecurityAnnual,
    employerSocialAnnual,
    totalClubCostAnnual,
    effectiveIncomeTaxPct,
    effectiveSocialPct,
    effectiveTotalTaxPct,
    netKeepPct,
    israelCreditPoints: computed.israelCreditPoints,
    israelCreditValueMonthlyDisplay: computed.israelCreditValueAnnualLocal
      ? Math.round(
          convertCountryLocalToDisplay(
            computed.israelCreditValueAnnualLocal / 12,
            countryCfg,
            input.inputCurrency
          )
        )
      : undefined,
    brackets: computed.brackets,
    activeRules: computed.activeRules,
    shortChecklistEn: computed.shortChecklistEn,
    shortChecklistHe: computed.shortChecklistHe,
  };
}

export function buildTaxWhatsAppSummary(
  result: TaxCalculationResult,
  input: TaxCalculationInput,
  language: Language,
  playerName?: string
): string {
  const sym = CURRENCY_SYMBOLS[input.inputCurrency];
  const cfg = getTaxCountryConfig(result.country);
  const fmt = (n: number) => `${sym}${Math.round(n).toLocaleString()}`;

  if (language === 'he') {
    return [
      `📊 *הערכת שכר נטו ומס${playerName ? ` — ${playerName}` : ''}*`,
      `🌍 מדינה: ${cfg.flag} ${cfg.nameHe} | גיל: ${input.age} | מעמד: ${
        input.residencyMode === 'foreign_special' ? cfg.foreignRegimeLabelHe : 'תושב מקומי'
      }`,
      ``,
      `💰 *שכר ברוטו חודשי:* ${fmt(result.grossMonthly)} (${fmt(result.grossAnnual)} שנתי)`,
      `✅ *נטו ביד לחודש:* ${fmt(result.netMonthly)} (${result.netKeepPct}% מהברוטו)`,
      `🏛️ *מס הכנסה:* ${fmt(result.incomeTaxMonthly)}/חודש (${result.effectiveIncomeTaxPct}%)`,
      `🛡️ *ביטוח לאומי ובריאות (עובד):* ${fmt(result.socialSecurityMonthly)}/חודש (${result.effectiveSocialPct}%)`,
      `🏢 *עלות מעביד כוללת למועדון:* ${fmt(result.totalClubCostMonthly)}/חודש`,
      ``,
      result.shortChecklistHe.length > 0 ? `📌 *כללים שהוחלו:* ${result.shortChecklistHe.join(' · ')}` : '',
      `_(הערכה אינפורמטיבית לסוכנות; לא מהווה ייעוץ מס מחייב)_`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `📊 *Player Tax & Net Pay Estimate${playerName ? ` — ${playerName}` : ''}*`,
    `🌍 Country: ${cfg.flag} ${cfg.nameEn} | Age: ${input.age} | Regime: ${
      input.residencyMode === 'foreign_special' ? cfg.foreignRegimeLabelEn : 'Local Resident'
    }`,
    ``,
    `💰 *Gross Salary:* ${fmt(result.grossMonthly)}/mo (${fmt(result.grossAnnual)}/yr)`,
    `✅ *Net Take-Home:* ${fmt(result.netMonthly)}/mo (${result.netKeepPct}% kept)`,
    `🏛️ *Income Tax:* ${fmt(result.incomeTaxMonthly)}/mo (${result.effectiveIncomeTaxPct}%)`,
    `🛡️ *Social / National Ins.:* ${fmt(result.socialSecurityMonthly)}/mo (${result.effectiveSocialPct}%)`,
    `🏢 *Total Club Cost:* ${fmt(result.totalClubCostMonthly)}/mo`,
    ``,
    result.shortChecklistEn.length > 0 ? `📌 *Active Rules:* ${result.shortChecklistEn.join(' · ')}` : '',
    `_(Agency estimate for negotiation planning — confirm final figures with a licensed CPA)_`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function mapCountryNameToTaxCode(countryName?: string): TaxCountryCode {
  const lower = (countryName || '').trim().toLowerCase();
  if (!lower || lower === 'israel' || lower === 'ישראל') return 'IL';
  if (lower.includes('united kingdom') || lower.includes('england') || lower.includes('britain') || lower.includes('scotland') || lower.includes('wales')) return 'GB';
  if (lower.includes('spain') || lower === 'ספרד') return 'ES';
  if (lower.includes('germany') || lower === 'גרמניה') return 'DE';
  if (lower.includes('france') || lower === 'צרפת') return 'FR';
  if (lower.includes('netherlands') || lower.includes('holland') || lower === 'הולנד') return 'NL';
  if (lower.includes('italy') || lower === 'איטליה') return 'IT';
  if (lower.includes('cyprus') || lower === 'קפריסין') return 'CY';
  if (lower.includes('united states') || lower === 'usa' || lower.includes('america') || lower.includes('ארצות הברית')) return 'US';
  return 'IL';
}
