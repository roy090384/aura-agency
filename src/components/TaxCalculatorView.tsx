import React, { useState, useMemo } from 'react';
import {
  Currency,
  Language,
  Player,
  PlayerGender,
  SalaryPeriod,
  TalkProspect,
  ForeignProspect
} from '../types/player';
import { CURRENCY_SYMBOLS, parseSalary } from '../utils/currency';
import {
  TAX_COUNTRIES,
  TaxCountryCode,
  TaxCalculationInput,
  TaxCalculationResult,
  TaxResidencyMode,
  TaxCalculationDirection,
  calculatePlayerTax,
  getTaxCountryConfig,
  buildTaxWhatsAppSummary,
  mapCountryNameToTaxCode
} from '../utils/taxCalculations';
import {
  ArrowLeftRight,
  BookOpen,
  Check,
  Copy,
  Globe,
  HelpCircle,
  Info,
  Percent,
  Scale,
  ShieldCheck
} from 'lucide-react';

interface TaxCalculatorViewProps {
  femalePlayers?: Player[];
  malePlayers?: Player[];
  prospects?: TalkProspect[];
  foreignProspects?: ForeignProspect[];
  language: Language;
  currency: Currency;
}

/**
 * Custom SVG Multi-Segment Paycheck Donut Chart
 */
const PaycheckDonutChart: React.FC<{
  netPct: number;
  incomeTaxPct: number;
  socialPct: number;
  netLabel: string;
  netValue: string;
}> = ({ netPct, incomeTaxPct, socialPct, netLabel, netValue }) => {
  const r = 46;
  const cx = 64;
  const cy = 64;
  const circumference = 2 * Math.PI * r;

  const safeNet = Math.max(0, Math.min(100, netPct));
  const safeTax = Math.max(0, Math.min(100 - safeNet, incomeTaxPct));
  const safeSocial = Math.max(0, Math.min(100 - safeNet - safeTax, socialPct));

  const netLen = (safeNet / 100) * circumference;
  const taxLen = (safeTax / 100) * circumference;
  const socialLen = (safeSocial / 100) * circumference;

  const netOffset = 0;
  const taxOffset = -netLen;
  const socialOffset = -(netLen + taxLen);

  return (
    <div className="relative w-36 h-36 sm:w-40 sm:h-40 shrink-0 mx-auto sm:mx-0">
      <svg viewBox="0 0 128 128" className="w-full h-full -rotate-90">
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="14"
          className="text-slate-100 dark:text-slate-800"
        />
        {safeNet > 0 && (
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="#10b981"
            strokeWidth="14"
            strokeDasharray={`${netLen} ${circumference}`}
            strokeDashoffset={netOffset}
            className="transition-all duration-300"
          />
        )}
        {safeTax > 0 && (
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="#f43f5e"
            strokeWidth="14"
            strokeDasharray={`${taxLen} ${circumference}`}
            strokeDashoffset={taxOffset}
            className="transition-all duration-300"
          />
        )}
        {safeSocial > 0 && (
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="#0ea5e9"
            strokeWidth="14"
            strokeDasharray={`${socialLen} ${circumference}`}
            strokeDashoffset={socialOffset}
            className="transition-all duration-300"
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2 pointer-events-none">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {netLabel}
        </span>
        <span className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-slate-900 dark:text-white leading-tight mt-0.5">
          {netValue}
        </span>
        <span className="text-[11px] font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
          {safeNet.toFixed(0)}%
        </span>
      </div>
    </div>
  );
};

export const TaxCalculatorView: React.FC<TaxCalculatorViewProps> = ({
  femalePlayers = [],
  malePlayers = [],
  prospects = [],
  foreignProspects = [],
  language,
  currency
}) => {
  const isHe = language === 'he';

  // Primary calculator state (Israel default, starting age 17 youth / 14+ supported)
  const [country, setCountry] = useState<TaxCountryCode>('IL');
  const [compareMode, setCompareMode] = useState(false);
  const [compareCountry, setCompareCountry] = useState<TaxCountryCode>('ES');

  const [age, setAge] = useState<number>(17);
  const [gender, setGender] = useState<PlayerGender>('Female');
  const [residencyMode, setResidencyMode] = useState<TaxResidencyMode>('local');
  const [direction, setDirection] = useState<TaxCalculationDirection>('gross_to_net');
  const [salaryAmount, setSalaryAmount] = useState<number>(12000);
  const [inputCurrency, setInputCurrency] = useState<Currency>('ILS');
  const [period, setPeriod] = useState<SalaryPeriod>('Monthly');
  const [extraCreditPoints, setExtraCreditPoints] = useState<number>(0);
  const [usStateTaxPct, setUsStateTaxPct] = useState<number>(5);

  const [selectedPlayerName, setSelectedPlayerName] = useState<string>('');
  const [selectedRosterKey, setSelectedRosterKey] = useState<string>('');
  const [activeGuideTab, setActiveGuideTab] = useState<'14-15' | '16-17' | '18+' | 'foreign'>('16-17');
  const [copiedSummary, setCopiedSummary] = useState(false);

  const countryCfg = useMemo(() => getTaxCountryConfig(country), [country]);
  const compareCountryCfg = useMemo(
    () => getTaxCountryConfig(compareCountry),
    [compareCountry]
  );

  const sym = CURRENCY_SYMBOLS[inputCurrency];
  const fmt = (val: number) => `${sym}${Math.round(val).toLocaleString()}`;

  const calcInput: TaxCalculationInput = useMemo(
    () => ({
      country,
      age,
      gender,
      residencyMode,
      direction,
      amount: salaryAmount,
      inputCurrency,
      period,
      extraIsraelCreditPoints: extraCreditPoints,
      usStateTaxPct
    }),
    [country, age, gender, residencyMode, direction, salaryAmount, inputCurrency, period, extraCreditPoints, usStateTaxPct]
  );

  const result: TaxCalculationResult = useMemo(
    () => calculatePlayerTax(calcInput),
    [calcInput]
  );

  const compareResult: TaxCalculationResult | null = useMemo(() => {
    if (!compareMode) return null;
    return calculatePlayerTax({
      ...calcInput,
      country: compareCountry
    });
  }, [compareMode, calcInput, compareCountry]);

  // Combined roster/prospect list for quick pre-fill
  const importOptions = useMemo(() => {
    const list: {
      key: string;
      label: string;
      age: number;
      gender: PlayerGender;
      nationality: string;
      salaryAmount?: number;
      salaryCurrency?: Currency;
      salaryPeriod?: SalaryPeriod;
      name: string;
    }[] = [];

    femalePlayers.forEach(p => {
      const parsed = p.trainingAgreement?.salaryAmount
        ? parseSalary(p.trainingAgreement.salaryAmount, currency)
        : null;
      list.push({
        key: `f:${p.id}`,
        label: `${p.name} (${p.age}y · ${p.clubName})`,
        name: p.name,
        age: Math.max(14, p.age || 18),
        gender: 'Female',
        nationality: p.nationality,
        salaryAmount: parsed?.amount,
        salaryCurrency: parsed?.currency,
        salaryPeriod: p.trainingAgreement?.salaryPeriod || parsed?.period
      });
    });

    malePlayers.forEach(p => {
      const parsed = p.trainingAgreement?.salaryAmount
        ? parseSalary(p.trainingAgreement.salaryAmount, currency)
        : null;
      list.push({
        key: `m:${p.id}`,
        label: `${p.name} (${p.age}y · ${p.clubName})`,
        name: p.name,
        age: Math.max(14, p.age || 18),
        gender: 'Male',
        nationality: p.nationality,
        salaryAmount: parsed?.amount,
        salaryCurrency: parsed?.currency,
        salaryPeriod: p.trainingAgreement?.salaryPeriod || parsed?.period
      });
    });

    prospects.forEach(p => {
      list.push({
        key: `p:${p.id}`,
        label: `${p.name} (${p.age}y · ${isHe ? 'מועמד/ת' : 'Recruitment'})`,
        name: p.name,
        age: Math.max(14, p.age || 18),
        gender: p.gender || 'Female',
        nationality: p.nationality,
        salaryAmount: p.targetSalaryAmount,
        salaryCurrency: p.targetSalaryCurrency,
        salaryPeriod: p.targetSalaryPeriod
      });
    });

    foreignProspects.forEach(fp => {
      const parsed = fp.salaryExpectations ? parseSalary(fp.salaryExpectations, 'EUR') : null;
      list.push({
        key: `fp:${fp.id}`,
        label: `${fp.fullName} (${fp.age}y · ${isHe ? 'עסקה' : 'Deal'})`,
        name: fp.fullName,
        age: Math.max(14, fp.age || 20),
        gender: fp.gender || 'Female',
        nationality: fp.nationalityPassport,
        salaryAmount: parsed?.amount,
        salaryCurrency: parsed?.currency,
        salaryPeriod: parsed?.period
      });
    });

    return list;
  }, [femalePlayers, malePlayers, prospects, foreignProspects, currency, isHe]);

  const handleSelectRosterPlayer = (key: string) => {
    setSelectedRosterKey(key);
    const found = importOptions.find(o => o.key === key);
    if (!found) {
      setSelectedPlayerName('');
      return;
    }
    setSelectedPlayerName(found.name);
    setAge(found.age);
    setGender(found.gender);

    // Automatically sync guide tab based on imported age
    if (found.age < 16) setActiveGuideTab('14-15');
    else if (found.age < 18) setActiveGuideTab('16-17');
    else setActiveGuideTab('18+');

    // Detect whether player is foreign when keeping Israel as main country
    const isIsraeli =
      !found.nationality ||
      found.nationality.toLowerCase().includes('israel') ||
      found.nationality.includes('ישראל');
    if (country === 'IL') {
      setResidencyMode(isIsraeli ? 'local' : 'foreign_special');
      if (!isIsraeli) setActiveGuideTab('foreign');
    } else {
      const mapped = mapCountryNameToTaxCode(found.nationality);
      if (mapped !== country) {
        setResidencyMode('foreign_special');
      }
    }

    if (found.salaryAmount && found.salaryAmount > 0) {
      setSalaryAmount(found.salaryAmount);
      if (found.salaryCurrency) setInputCurrency(found.salaryCurrency);
      if (found.salaryPeriod) setPeriod(found.salaryPeriod);
    }
  };

  const handleAgeChange = (nextAge: number) => {
    const clamped = Math.max(14, Math.min(45, nextAge));
    setAge(clamped);
    if (residencyMode !== 'foreign_special') {
      if (clamped < 16) setActiveGuideTab('14-15');
      else if (clamped < 18) setActiveGuideTab('16-17');
      else setActiveGuideTab('18+');
    }
  };

  const handleCountrySelect = (nextCode: TaxCountryCode) => {
    setCountry(nextCode);
    const cfg = getTaxCountryConfig(nextCode);
    if (nextCode === 'IL') setInputCurrency('ILS');
    else if (nextCode === 'US') setInputCurrency('USD');
    else if (cfg.localCurrency === 'EUR') setInputCurrency('EUR');
  };

  const handleCopySummary = async () => {
    const text = buildTaxWhatsAppSummary(result, calcInput, language, selectedPlayerName || undefined);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2200);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const salaryPresets =
    inputCurrency === 'ILS'
      ? [4500, 8000, 12000, 18000, 28000, 45000]
      : [1500, 3000, 5000, 8000, 12000, 20000];

  const maxWaterfall = Math.max(result.totalClubCostMonthly, result.grossMonthly, 1);

  return (
    <div className="space-y-5">
      {/* Clean Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isHe ? 'מחשבון מס ושכר נטו לשחקנים' : 'Player Tax & Net Pay Studio'}
            </h1>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isHe ? 'גילאי 14+ · ישראל ראשי · השוואת מדינות' : 'Ages 14+ · Israel Main · Country Rules'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {isHe
              ? 'חישוב שקוף של שכר ברוטו-לנטו ונטו-לברוטו, נקודות זיכוי לנוער (16–17), פטור ביטוח לאומי (מתחת ל-18) ומס ספורטאי זר (25%).'
              : 'Instant Gross ↔ Net calculations with Israeli youth credit points (16–17), under-18 Bituach Leumi exemption, and foreign athlete tax regimes.'}
          </p>
        </div>

        {/* Right Controls: Roster Pre-Fill + Mode Toggle + Copy Brief */}
        <div className="flex flex-wrap items-center gap-2">
          {importOptions.length > 0 && (
            <select
              value={selectedRosterKey}
              onChange={e => handleSelectRosterPlayer(e.target.value)}
              aria-label={isHe ? 'טען שחקן מהסגל' : 'Load player from agency'}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 max-w-[210px] truncate"
            >
              <option value="">{isHe ? '⚡ טען שחקן מהסגל...' : '⚡ Load Player...'}</option>
              {importOptions.map(opt => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}

          {/* Mode Toggle: Studio vs Country Compare */}
          <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setCompareMode(false)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                !compareMode
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {isHe ? 'מחשבון והסבר' : 'Tax Studio'}
            </button>
            <button
              type="button"
              onClick={() => setCompareMode(true)}
              className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                compareMode
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{isHe ? 'השוואת מדינות' : 'Compare Countries'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopySummary}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
              copiedSummary
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 hover:bg-slate-800 dark:bg-gold-600 dark:hover:bg-gold-500 text-white'
            }`}
          >
            {copiedSummary ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>
              {copiedSummary
                ? isHe
                  ? 'הועתק!'
                  : 'Copied!'
                : isHe
                ? 'העתק סיכום לשחקן'
                : 'Copy Player Summary'}
            </span>
          </button>
        </div>
      </div>

      {/* Country Quick Selector Strip (Israel Pinned First) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {TAX_COUNTRIES.map(c => {
            const isSelected = country === c.code;
            return (
              <button
                key={c.code}
                type="button"
                onClick={() => handleCountrySelect(c.code)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors shrink-0 border ${
                  isSelected
                    ? c.code === 'IL'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                    : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="text-sm leading-none">{c.flag}</span>
                <span>{isHe ? c.nameHe : c.nameEn}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <Info className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{isHe ? countryCfg.headlineRuleHe : countryCfg.headlineRuleEn}</span>
        </div>
      </div>

      {/* Main Layout: Split Tax Studio (Option 1) OR Country Comparison */}
      {!compareMode ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* ================= LEFT: INTERACTIVE TAX STUDIO (7 COLS) ================= */}
          <div className="lg:col-span-7 space-y-4">
            {/* Step 1: Age 14+, Gender, Residency & Salary Inputs */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
              {/* Age 14+ & Profile Row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Age Stepper + Quick Age Band Pills */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {isHe ? 'גיל השחקן/ית (14+)' : 'Player Age (14+)'}
                    </label>
                    <span className="text-xs font-mono tabular-nums font-extrabold text-emerald-700 dark:text-emerald-400">
                      {age} {isHe ? 'ש׳' : 'yrs'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={14}
                      max={38}
                      value={age}
                      onChange={e => handleAgeChange(Number(e.target.value))}
                      className="flex-1 accent-emerald-600 cursor-pointer"
                    />
                    <input
                      type="number"
                      min={14}
                      max={45}
                      value={age}
                      onChange={e => handleAgeChange(Number(e.target.value))}
                      className="w-14 px-2 py-1 text-center text-xs font-bold font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-1 mt-2">
                    {[
                      { label: '14–15', val: 15, active: age >= 14 && age <= 15 },
                      { label: '16–17', val: 17, active: age >= 16 && age <= 17 },
                      { label: '18+', val: 21, active: age >= 18 }
                    ].map(band => (
                      <button
                        key={band.label}
                        type="button"
                        onClick={() => handleAgeChange(band.val)}
                        className={`py-1 text-[11px] font-bold font-mono tabular-nums rounded-md border transition-colors ${
                          band.active
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {band.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Gender (Affects Credit Points in Israel) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    {isHe ? 'מגדר (משפיע על נק׳ זיכוי)' : 'Gender (Tax Credits)'}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setGender('Female')}
                      className={`py-2 text-xs font-bold rounded-md transition-colors ${
                        gender === 'Female'
                          ? 'bg-white dark:bg-slate-700 text-rose-700 dark:text-rose-300 shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isHe ? 'שחקנית' : 'Female'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setGender('Male')}
                      className={`py-2 text-xs font-bold rounded-md transition-colors ${
                        gender === 'Male'
                          ? 'bg-white dark:bg-slate-700 text-sky-700 dark:text-sky-300 shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isHe ? 'שחקן' : 'Male'}
                    </button>
                  </div>
                  {country === 'IL' && residencyMode === 'local' && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 font-mono tabular-nums">
                      {isHe
                        ? `${result.israelCreditPoints?.toFixed(2)} נק׳ זיכוי (${gender === 'Female' ? '2.75 בסיס' : '2.25 בסיס'})`
                        : `${result.israelCreditPoints?.toFixed(2)} credit pts (${gender === 'Female' ? '2.75 base' : '2.25 base'})`}
                    </div>
                  )}
                </div>

                {/* Residency & Special Athlete Tax Regime */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    {isHe ? 'מעמד מיסוי' : 'Player Tax Status'}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setResidencyMode('local')}
                      className={`py-2 px-1.5 text-xs font-bold rounded-md transition-colors truncate ${
                        residencyMode === 'local'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isHe ? 'תושב מקומי' : 'Local'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResidencyMode('foreign_special');
                        setActiveGuideTab('foreign');
                      }}
                      className={`py-2 px-1.5 text-xs font-bold rounded-md transition-colors truncate ${
                        residencyMode === 'foreign_special'
                          ? 'bg-amber-600 text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isHe ? 'שחקן זר' : 'Foreign'}
                    </button>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 truncate">
                    {residencyMode === 'foreign_special'
                      ? isHe
                        ? countryCfg.foreignRegimeLabelHe
                        : countryCfg.foreignRegimeLabelEn
                      : isHe
                      ? 'מדרגות מס רגילות + זיכויים'
                      : 'Standard progressive + credits'}
                  </div>
                </div>
              </div>

              {/* Country-Specific Optional Modifier Row */}
              {country === 'IL' && residencyMode === 'local' && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <span className="text-slate-600 dark:text-slate-300 font-medium">
                    {isHe
                      ? 'נקודות זיכוי נוספות (עולה חדש / שירות צבאי-לאומי / תואר):'
                      : 'Extra IL Credit Points (New Immigrant / Army Service / Degree):'}
                  </span>
                  <div className="flex items-center gap-1">
                    {[0, 1, 2, 3].map(pts => (
                      <button
                        key={pts}
                        type="button"
                        onClick={() => setExtraCreditPoints(pts)}
                        className={`px-2.5 py-1 rounded-md font-mono tabular-nums font-bold border transition-colors ${
                          extraCreditPoints === pts
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        +{pts}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {country === 'US' && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <span className="text-slate-600 dark:text-slate-300 font-medium">
                    {isHe ? 'מס מדינה בארה״ב (State Tax):' : 'US State Tax Preset:'}
                  </span>
                  <div className="flex items-center gap-1">
                    {[
                      { label: '0% (FL/TX)', val: 0 },
                      { label: '5% Avg', val: 5 },
                      { label: '10% (CA/NY)', val: 10 }
                    ].map(opt => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => setUsStateTaxPct(opt.val)}
                        className={`px-2.5 py-1 rounded-md font-mono tabular-nums font-bold border transition-colors ${
                          usStateTaxPct === opt.val
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Salary Input, Direction (Gross<->Net), Period & Currency */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* Gross <-> Net Switch */}
                  <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setDirection('gross_to_net')}
                      className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 ${
                        direction === 'gross_to_net'
                          ? 'bg-slate-900 dark:bg-emerald-600 text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <span>{isHe ? 'ברוטו ← נטו' : 'Gross → Net'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDirection('net_to_gross')}
                      className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 ${
                        direction === 'net_to_gross'
                          ? 'bg-amber-600 text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <ArrowLeftRight className="w-3 h-3" />
                      <span>{isHe ? 'נטו ← ברוטו' : 'Net → Gross'}</span>
                    </button>
                  </div>

                  {/* Period & Currency */}
                  <div className="flex items-center gap-2">
                    <select
                      value={period}
                      onChange={e => setPeriod(e.target.value as SalaryPeriod)}
                      aria-label="Salary period"
                      className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white"
                    >
                      <option value="Monthly">{isHe ? 'חודשי' : 'Monthly'}</option>
                      <option value="Annual">{isHe ? 'שנתי' : 'Annual'}</option>
                      <option value="Weekly">{isHe ? 'שבועי' : 'Weekly'}</option>
                    </select>

                    <select
                      value={inputCurrency}
                      onChange={e => setInputCurrency(e.target.value as Currency)}
                      aria-label="Currency"
                      className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white font-mono tabular-nums"
                    >
                      <option value="ILS">₪ ILS</option>
                      <option value="EUR">€ EUR</option>
                      <option value="USD">$ USD</option>
                    </select>
                  </div>
                </div>

                {/* Big Amount Input + Presets */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <div className="relative flex-1">
                    <span className="absolute left-3.5 rtl:left-auto rtl:right-3.5 top-1/2 -translate-y-1/2 text-lg font-extrabold text-slate-400 font-mono">
                      {sym}
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={salaryAmount}
                      onChange={e => setSalaryAmount(Math.max(0, Number(e.target.value)))}
                      className="w-full pl-9 pr-4 rtl:pl-4 rtl:pr-9 py-2.5 text-xl font-extrabold font-mono tabular-nums rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {salaryPresets.map(preset => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setSalaryAmount(preset)}
                        className={`px-2.5 py-2 text-xs font-bold font-mono tabular-nums rounded-lg border transition-colors ${
                          salaryAmount === preset
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {sym}
                        {preset >= 1000 ? `${preset / 1000}k` : preset}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Step 2: Visual Paycheck Donut + Waterfall Breakdown */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <PaycheckDonutChart
                  netPct={result.netKeepPct}
                  incomeTaxPct={result.effectiveIncomeTaxPct}
                  socialPct={result.effectiveSocialPct}
                  netLabel={isHe ? 'נטו ביד' : 'Net Keep'}
                  netValue={fmt(result.netMonthly)}
                />

                {/* 4 Clean Tabular Result Figures */}
                <div className="flex-1 w-full grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/50">
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 block">
                      {isHe ? 'שכר נטו חודשי' : 'Monthly Net Pay'}
                    </span>
                    <span className="text-xl font-extrabold font-mono tabular-nums text-emerald-800 dark:text-emerald-300 block mt-0.5">
                      {fmt(result.netMonthly)}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-emerald-700/80 dark:text-emerald-400/80">
                      {fmt(result.netAnnual)} / {isHe ? 'שנה' : 'yr'} · {result.netKeepPct}%
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                      {isHe ? 'שכר ברוטו בחוזה' : 'Contract Gross'}
                    </span>
                    <span className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white block mt-0.5">
                      {fmt(result.grossMonthly)}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {fmt(result.grossAnnual)} / {isHe ? 'שנה' : 'yr'}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/25 border border-rose-200/70 dark:border-rose-900/50">
                    <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-400 block">
                      {isHe ? 'מס הכנסה' : 'Income Tax'}
                    </span>
                    <span className="text-lg font-extrabold font-mono tabular-nums text-rose-800 dark:text-rose-300 block mt-0.5">
                      -{fmt(result.incomeTaxMonthly)}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-rose-600/80 dark:text-rose-400/80">
                      {result.effectiveIncomeTaxPct}% {isHe ? 'אפקטיבי' : 'effective'}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-sky-950/25 border border-sky-200/70 dark:border-sky-900/50">
                    <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-400 block">
                      {country === 'IL'
                        ? isHe
                          ? 'ביטוח לאומי ובריאות'
                          : 'Bituach Leumi & Health'
                        : isHe
                        ? 'ביטוח סוציאלי (עובד)'
                        : 'Social / NI (Employee)'}
                    </span>
                    <span className="text-lg font-extrabold font-mono tabular-nums text-sky-800 dark:text-sky-300 block mt-0.5">
                      {result.socialSecurityMonthly === 0 ? `${sym}0` : `-${fmt(result.socialSecurityMonthly)}`}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-sky-700/80 dark:text-sky-400/80">
                      {result.effectiveSocialPct}%{' '}
                      {country === 'IL' && age < 18
                        ? isHe
                          ? '· פטור מתחת ל-18'
                          : '· Under-18 Exempt'
                        : ''}
                    </span>
                  </div>
                </div>
              </div>

              {/* Gross-to-Net Waterfall & Club Employer Cost */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {isHe ? 'מפל חלוקת שכר ועלות מועדון חודשית' : 'Monthly Gross-to-Net & Club Cost Breakdown'}
                  </span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {isHe ? 'עלות מעביד למועדון:' : 'Total Club Cost:'}{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {fmt(result.totalClubCostMonthly)}
                    </strong>
                  </span>
                </div>

                {/* Stacked Bar 1: Employee Gross Split */}
                <div className="space-y-1.5">
                  <div className="w-full h-4 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                    {result.netKeepPct > 0 && (
                      <div
                        className="h-full bg-emerald-500 transition-all duration-300"
                        style={{
                          width: `${(result.netMonthly / maxWaterfall) * 100}%`
                        }}
                        title={`Net: ${fmt(result.netMonthly)}`}
                      />
                    )}
                    {result.incomeTaxMonthly > 0 && (
                      <div
                        className="h-full bg-rose-500 transition-all duration-300"
                        style={{
                          width: `${(result.incomeTaxMonthly / maxWaterfall) * 100}%`
                        }}
                        title={`Income Tax: ${fmt(result.incomeTaxMonthly)}`}
                      />
                    )}
                    {result.socialSecurityMonthly > 0 && (
                      <div
                        className="h-full bg-sky-500 transition-all duration-300"
                        style={{
                          width: `${(result.socialSecurityMonthly / maxWaterfall) * 100}%`
                        }}
                        title={`Social/NI: ${fmt(result.socialSecurityMonthly)}`}
                      />
                    )}
                    {result.employerSocialMonthly > 0 && (
                      <div
                        className="h-full bg-amber-400 dark:bg-amber-500 transition-all duration-300"
                        style={{
                          width: `${(result.employerSocialMonthly / maxWaterfall) * 100}%`
                        }}
                        title={`Employer Cost: ${fmt(result.employerSocialMonthly)}`}
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
                      {isHe ? 'נטו לשחקן' : 'Net Pay'} ({fmt(result.netMonthly)})
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />
                      {isHe ? 'מס הכנסה' : 'Income Tax'} ({fmt(result.incomeTaxMonthly)})
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-sky-500" />
                      {isHe ? 'סוציאלי עובד' : 'Employee Social'} ({fmt(result.socialSecurityMonthly)})
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-amber-400" />
                      {isHe ? 'הפרשת מעביד' : 'Club Employer Share'} (+{fmt(result.employerSocialMonthly)})
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Step 3: Interactive Marginal Tax Bracket Ladder */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Percent className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>
                      {isHe
                        ? `מדרגות מס הכנסה פעילות (${countryCfg.nameHe})`
                        : `Marginal Tax Bracket Breakdown (${countryCfg.nameEn})`}
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {isHe
                      ? 'המדרגות הירוקות מציגות אילו מדרגות חלות על השכר שהוזן.'
                      : 'Highlighted bars show which tax tiers apply to this contract salary.'}
                  </p>
                </div>
                {country === 'IL' && result.israelCreditValueMonthlyDisplay !== undefined && result.israelCreditValueMonthlyDisplay > 0 && (
                  <span className="text-[11px] font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                    -{fmt(result.israelCreditValueMonthlyDisplay)}/mo {isHe ? 'קיזוז נק׳ זיכוי' : 'credits offset'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2 pt-1">
                {result.brackets.map((b, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl border p-2.5 flex flex-col justify-between transition-colors ${
                      b.isActive
                        ? 'border-emerald-400/70 dark:border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/35'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 opacity-60'
                    }`}
                  >
                    <span
                      className={`text-sm font-extrabold font-mono tabular-nums ${
                        b.isActive
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {b.ratePct}%
                    </span>
                    <div className="mt-2">
                      <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-200 block leading-tight">
                        {b.label}
                      </span>
                      {b.isActive && b.taxAmountLocal > 0 && (
                        <span className="text-[10px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 block mt-0.5">
                          {result.countryCurrencySymbol}
                          {Math.round(b.taxAmountLocal / 12).toLocaleString()}/mo
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ================= RIGHT: DOCKED #0F172A PLAIN-ENGLISH RULES CONSOLE (5 COLS) ================= */}
          <div className="lg:col-span-5 lg:sticky lg:top-20 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
            {/* Dark Executive #0F172A Header */}
            <div className="bg-[#0F172A] text-white px-5 py-4 space-y-2.5 border-b border-gold-500/30">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gold-300">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{isHe ? 'מדריך חוקים בשפה פשוטה' : 'Plain-Language Tax Rules Guide'}</span>
                </span>
                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                  {countryCfg.flag} {countryCfg.code} · {isHe ? `גיל ${age}` : `Age ${age}`}
                </span>
              </div>

              <h2 className="text-base font-bold tracking-tight text-white">
                {isHe ? 'למה זה הסכום שמתקבל בנטו?' : 'Why You Get This Net Take-Home Pay'}
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                {isHe
                  ? 'סיכום אוטומטי של כללי המס, הזיכויים וההקלות שמופעלים כרגע לפי גיל השחקן/ית, המדינה ומעמד התושבות.'
                  : 'Automatic summary of the exact exemptions, credit points, and tax bands applied for this player’s age and residency.'}
              </p>
            </div>

            {/* Active Rules Applied to Current Calculation */}
            <div className="p-5 space-y-4">
              <div className="space-y-2.5">
                {result.activeRules.map(rule => (
                  <div
                    key={rule.id}
                    className={`rounded-xl border p-3.5 space-y-1 ${
                      rule.tone === 'emerald'
                        ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20'
                        : rule.tone === 'sky'
                        ? 'border-sky-200 dark:border-sky-900/60 bg-sky-50/50 dark:bg-sky-950/20'
                        : rule.tone === 'amber'
                        ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>{isHe ? rule.titleHe : rule.titleEn}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {isHe ? rule.summaryHe : rule.summaryEn}
                    </p>
                  </div>
                ))}
              </div>

              {/* Interactive Age & Status Cheat-Sheet Tabs for Players / Parents */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                  <HelpCircle className="w-3.5 h-3.5 text-gold-600 dark:text-gold-400" />
                  <span>
                    {isHe ? 'מדריך מהיר לפי גיל (החל מגיל 14)' : 'Quick Age Rules Reference (From Age 14)'}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-[11px] font-bold">
                  {(
                    [
                      { key: '14-15', label: '14–15' },
                      { key: '16-17', label: '16–17' },
                      { key: '18+', label: '18+' },
                      { key: 'foreign', label: isHe ? 'שחקן זר' : 'Foreign' }
                    ] as const
                  ).map(tab => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveGuideTab(tab.key)}
                      className={`py-1.5 rounded-md transition-colors ${
                        activeGuideTab === tab.key
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 text-xs text-slate-600 dark:text-slate-300 space-y-2 leading-relaxed">
                  {activeGuideTab === '14-15' && (
                    <>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {isHe ? 'גילאי 14–15 (נוער צעיר ואקדמיות)' : 'Ages 14–15 (Junior Academy Players)'}
                      </div>
                      <ul className="list-disc list-inside space-y-1">
                        <li>
                          {isHe
                            ? '0% ביטוח לאומי ומס בריאות לעובד (פטור מלא מתחת לגיל 18 בישראל).'
                            : '0% employee Bituach Leumi & Health Tax in Israel (exempt under 18).'}
                        </li>
                        <li>
                          {isHe
                            ? 'בישראל חל חוק עבודת הנוער המגביל העסקה בזמן לימודים; מועדונים מעניקים לרוב מלגה / החזרי הוצאות.'
                            : 'Youth Labor Law restricts work hours during school; clubs typically structure pay as academy expense stipends or holiday contracts.'}
                        </li>
                        <li>
                          {isHe
                            ? 'נקודות זיכוי רגילות (2.25 בנים / 2.75 בנות) מכסות בפועל שכר של עד ~₪5,500–₪6,600 ללא מס.'
                            : 'Base resident credits already shelter roughly ₪5,500–₪6,600/month from income tax.'}
                        </li>
                      </ul>
                    </>
                  )}

                  {activeGuideTab === '16-17' && (
                    <>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {isHe ? 'גילאי 16–17 (הטבת נוער עובד — סעיף 40ב)' : 'Ages 16–17 (Section 40B Youth Tax Credit)'}
                      </div>
                      <ul className="list-disc list-inside space-y-1">
                        <li>
                          {isHe
                            ? 'זכאות אוטומטית ל-+1 נקודת זיכוי נוספת! סה״כ 3.25 נק׳ לבנים ו-3.75 נק׳ לבנות.'
                            : 'Receives +1 extra Youth Credit Point automatically (3.25 total Male / 3.75 total Female).'}
                        </li>
                        <li>
                          {isHe
                            ? 'המשמעות: שכר חודשי של עד כ-₪7,600 (בן) או ~₪8,400 (בת) פטור כמעט לחלוטין ממס הכנסה.'
                            : 'In practice, roughly ~₪7,600/mo (male) or ~₪8,400/mo (female) is completely income-tax free.'}
                        </li>
                        <li>
                          {isHe
                            ? 'בנוסף: 0% ניכוי ביטוח לאומי ובריאות מתלוש השחקן/ית עד גיל 18.'
                            : 'Plus 0% employee Bituach Leumi & Health Insurance deductions until turning 18.'}
                        </li>
                      </ul>
                    </>
                  )}

                  {activeGuideTab === '18+' && (
                    <>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {isHe ? 'גיל 18 ומעלה (מעבר לשכר בוגרים)' : 'Age 18+ (Adult Pro Contracts)'}
                      </div>
                      <ul className="list-disc list-inside space-y-1">
                        <li>
                          {isHe
                            ? 'נקודת הזיכוי לנוער מסתיימת, ונכנסים לתוקף ניכויי ביטוח לאומי ובריאות (4.27% עד ₪7,703, ו-12.17% עד ₪51,910).'
                            : 'The Section 40B youth credit expires and adult Bituach Leumi + Health Tax begin (4.27% / 12.17% up to ₪51,910/mo cap).'}
                        </li>
                        <li>
                          {isHe
                            ? 'משוחררי צבא / שירות לאומי עשויים לקבל +1 עד +2 נקודות זיכוי למשך 36 חודשים (ניתן להוסיף למעלה).'
                            : 'Discharged IDF / National Service athletes often receive +1 to +2 extra credit points for 36 months (toggleable above).'}
                        </li>
                      </ul>
                    </>
                  )}

                  {activeGuideTab === 'foreign' && (
                    <>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {isHe ? 'מיסוי שחקנים זרים בישראל ובאירופה' : 'Foreign Player Regimes (Israel & Europe)'}
                      </div>
                      <ul className="list-disc list-inside space-y-1">
                        <li>
                          {isHe
                            ? 'בישראל (ספורטאי חוץ): מס הכנסה אחיד בשיעור 25% על השכר המזכה במקום מדרגות עד 50%.'
                            : 'Israel Foreign Sportsperson: Flat 25% income tax cap on qualifying salary instead of brackets up to 50%.'}
                        </li>
                        <li>
                          {isHe
                            ? 'באנגליה (U21): מועדונים חוסכים 15% Employer NI על שכר עד £50,270/שנה עבור שחקנים מתחת לגיל 21.'
                            : 'UK Under-21 Advantage: Clubs pay 0% Employer NI up to £50,270/yr for imported or local U21 signings.'}
                        </li>
                        <li>
                          {isHe
                            ? 'באירופה: חוק בקהאם בספרד (24%), 30% Ruling בהולנד, Impatriati באיטליה (50% בסיס) ו-50% פטור בקפריסין.'
                            : 'Europe offers inbound specials: Spain Beckham Law (24%), NL 30% Ruling, Italy 50% base, and Cyprus 0% first €19.5k.'}
                        </li>
                      </ul>
                    </>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-start gap-2 text-[11px] text-slate-400 leading-snug">
                <Scale className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
                <span>
                  {isHe
                    ? 'המחשבון מספק הערכת סוכנות מקצועית לפי תקנות 2026. לסגירת חוזה רשמי יש לאמת מול רו״ח / יועץ מס מוסמך במדינת היעד.'
                    : 'Estimates follow 2026 statutory rates for agency negotiation planning. Always confirm final net figures with a licensed sports CPA.'}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ================= COMPARISON MODE: ISRAEL VS FOREIGN COUNTRY ================= */
        <div className="space-y-4">
          {/* Quick Shared Comparison Bar */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <span className="text-[11px] font-semibold text-slate-400 block mb-1">
                  {isHe ? 'מדינת בסיס' : 'Baseline Country'}
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>{countryCfg.flag}</span>
                  <span>{isHe ? countryCfg.nameHe : countryCfg.nameEn}</span>
                </span>
              </div>

              <ArrowLeftRight className="w-4 h-4 text-slate-400" />

              <div>
                <span className="text-[11px] font-semibold text-slate-400 block mb-1">
                  {isHe ? 'מדינה להשוואה' : 'Compare With'}
                </span>
                <select
                  value={compareCountry}
                  onChange={e => setCompareCountry(e.target.value as TaxCountryCode)}
                  className="px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  {TAX_COUNTRIES.map(c => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {isHe ? c.nameHe : c.nameEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs">
                <span className="text-slate-500">{isHe ? 'גיל:' : 'Age:'}</span>
                <input
                  type="number"
                  min={14}
                  max={45}
                  value={age}
                  onChange={e => handleAgeChange(Number(e.target.value))}
                  className="w-12 bg-transparent font-bold font-mono tabular-nums text-slate-900 dark:text-white text-center focus:outline-hidden"
                />
              </div>

              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs">
                <span className="font-mono font-bold text-slate-400">{sym}</span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={salaryAmount}
                  onChange={e => setSalaryAmount(Math.max(0, Number(e.target.value)))}
                  className="w-24 bg-transparent font-extrabold font-mono tabular-nums text-slate-900 dark:text-white focus:outline-hidden"
                />
                <span className="text-slate-400">/{period === 'Annual' ? 'yr' : period === 'Weekly' ? 'wk' : 'mo'}</span>
              </div>

              <button
                type="button"
                onClick={() =>
                  setResidencyMode(prev => (prev === 'local' ? 'foreign_special' : 'local'))
                }
                className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors ${
                  residencyMode === 'foreign_special'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {residencyMode === 'foreign_special'
                  ? isHe
                    ? 'מעמד: שחקן זר'
                    : 'Status: Foreign'
                  : isHe
                  ? 'מעמד: תושב מקומי'
                  : 'Status: Local'}
              </button>
            </div>
          </div>

          {/* Side-by-Side Comparison Cards */}
          {compareResult && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[
                { cfg: countryCfg, res: result, isBaseline: true },
                { cfg: compareCountryCfg, res: compareResult, isBaseline: false }
              ].map(({ cfg, res, isBaseline }) => {
                const diffMonthly = res.netMonthly - result.netMonthly;
                return (
                  <div
                    key={`${cfg.code}-${isBaseline ? 'a' : 'b'}`}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xl">{cfg.flag}</span>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">
                            {isHe ? cfg.nameHe : cfg.nameEn}
                          </h3>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {residencyMode === 'foreign_special'
                            ? isHe
                              ? cfg.foreignRegimeLabelHe
                              : cfg.foreignRegimeLabelEn
                            : isHe
                            ? 'מסלול תושב מקומי'
                            : 'Local Resident Rules'}
                        </p>
                      </div>

                      {!isBaseline && diffMonthly !== 0 && (
                        <span
                          className={`text-xs font-extrabold font-mono tabular-nums px-2.5 py-1 rounded-lg border ${
                            diffMonthly > 0
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                              : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                          }`}
                        >
                          {diffMonthly > 0 ? `+${fmt(diffMonthly)}/mo net` : `${fmt(diffMonthly)}/mo net`}
                        </span>
                      )}
                    </div>

                    {/* Stacked Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="text-slate-500">{isHe ? 'נטו חודשי' : 'Monthly Net'}</span>
                        <span className="text-xl font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                          {fmt(res.netMonthly)}{' '}
                          <span className="text-xs font-bold text-slate-400">({res.netKeepPct}%)</span>
                        </span>
                      </div>

                      <div className="w-full h-3.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                        <div className="h-full bg-emerald-500" style={{ width: `${res.netKeepPct}%` }} />
                        <div className="h-full bg-rose-500" style={{ width: `${res.effectiveIncomeTaxPct}%` }} />
                        <div className="h-full bg-sky-500" style={{ width: `${res.effectiveSocialPct}%` }} />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center font-mono tabular-nums text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          {isHe ? 'מס הכנסה' : 'Income Tax'}
                        </span>
                        <strong className="text-rose-600 dark:text-rose-400">
                          -{fmt(res.incomeTaxMonthly)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          {isHe ? 'סוציאלי עובד' : 'Social/NI'}
                        </span>
                        <strong className="text-sky-600 dark:text-sky-400">
                          -{fmt(res.socialSecurityMonthly)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          {isHe ? 'עלות מועדון' : 'Club Cost'}
                        </span>
                        <strong className="text-slate-900 dark:text-white">
                          {fmt(res.totalClubCostMonthly)}
                        </strong>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3">
                      {res.activeRules[0]
                        ? isHe
                          ? res.activeRules[0].summaryHe
                          : res.activeRules[0].summaryEn
                        : isHe
                        ? cfg.headlineRuleHe
                        : cfg.headlineRuleEn}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
