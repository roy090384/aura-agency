import React, { useState, useMemo } from 'react';
import {
  Calculator,
  Copy,
  Check,
  RotateCcw,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Database,
  Settings2,
  Calendar,
  Award,
  GraduationCap,
  ChevronDown,
  ChevronUp,
  Info,
  Users,
  Shield,
  Sparkles
} from 'lucide-react';
import {
  IfaClub,
  ClubCategory,
  loadIfaClubs,
  saveIfaClubs,
  resetIfaClubsToDefault,
  lookupClubCategory,
  getCategoryLabelHe,
  getCategoryBadgeClasses
} from '../data/ifaClubs';
import { Player, Language, getPlayerParentClubName } from '../types/player';
import {
  MALE_TRAINING_AGES,
  MALE_ANNUAL_TARIFFS,
  MALE_CUMULATIVE_MAX,
  MALE_TRANSFER_TRIGGER_OPTIONS,
  MALE_CPI_STORAGE_KEY,
  FEMALE_CPI_STORAGE_KEY,
  getSavedMaleCpiPct,
  getSavedFemaleCpiPct,
  getMaleTariffCategoryLabelHe,
  getCalendarYearDays,
  normalizeJoinedClubDate,
  TrainingAgeMale,
  LoanPeriod,
  MaleCalculationInput,
  MaleTransferTrigger,
  MaleTariffCategory,
  MaleYearSettings,
  FemaleCalculationInput,
  FemaleTrainingSeason,
  FemaleAgeBracket,
  FemaleParticipationTier,
  FemaleTransferTrigger,
  FemaleLoanPeriod,
  WomenLeagueTier,
  FEMALE_AGE_BRACKETS,
  FEMALE_AGE_BRACKET_LABELS,
  WOMEN_LEAGUE_LABELS,
  FEMALE_PARTICIPATION_LABELS,
  FEMALE_TRANSFER_TRIGGER_OPTIONS,
  FEMALE_SEASON_TARIFFS,
  calculateMaleTrainingCompensation,
  calculateFemaleTrainingCompensation,
  deriveFemaleSeasonsFromClubDates,
  deriveParticipationTierFromPercentages,
  getAdjustedRegistrationOffSeason,
  evaluateFemaleNationalTeamBonus,
  buildMaleSummaryText,
  buildFemaleSummaryText,
  formatIls
} from '../utils/trainingCompensation';
import { ClubSearchSelect } from './ClubSearchSelect';
import { ClubDatabaseModal } from './ClubDatabaseModal';
import { FemaleMinorEligibilityCard } from './FemaleMinorEligibilityCard';

const getTodayIso = () => new Date().toISOString().split('T')[0];

const createDefaultMaleInput = (
  clubs: IfaClub[],
  savedMaleCpi: number,
  defaultTransferDate?: string
): MaleCalculationInput => {
  const transferringName = 'הפועל כפר סבא';
  const receivingName = 'מכבי תל אביב';
  const tDate = defaultTransferDate || getTodayIso();
  return {
    transferringClubName: transferringName,
    transferringCategory: lookupClubCategory(transferringName, clubs),
    receivingClubName: receivingName,
    receivingCategory: lookupClubCategory(receivingName, clubs),
    ageInputMode: 'dob',
    birthDate: '2010-03-15',
    exactAgeAtTransfer: 16,
    transferDate: tDate,
    transferTrigger: 'UNILATERAL_NOTICE',
    isLoanClubOnly: false,
    twoConsecutiveSeasons: true,
    playedAtLeast25PctMinutes: true,
    useMinutesPercentages: false,
    clubLacksMinutesRecords: false,
    primaryTeamMinutesPct: 60,
    secondaryTeamMinutesPct: undefined,
    primaryTeamAppearancesPct: 70,
    secondaryTeamAppearancesPct: undefined,
    cancelledOrWaivedInWriting: false,
    periodInputMode: 'dates',
    registrationStartDate: '2022-09-01',
    registrationEndDate: tDate,
    loanPeriods: [],
    cpiAdjustmentPct: savedMaleCpi,
    hasSubsequentTransferWithin10Months: false,
    subsequentTransferDate: '',
    additionalClubName: 'מכבי חיפה',
    additionalClubCategory: lookupClubCategory('מכבי חיפה', clubs),
    yearData: {
      12: { manualDays: 120, membershipFee: 0, under50PctMinutes: false, isAcademyYear: false },
      13: { manualDays: 365, membershipFee: 0, under50PctMinutes: false, isAcademyYear: false },
      14: { manualDays: 366, membershipFee: 0, under50PctMinutes: false, isAcademyYear: false },
      15: { manualDays: 365, membershipFee: 0, under50PctMinutes: false, isAcademyYear: false },
      16: { manualDays: 180, membershipFee: 0, under50PctMinutes: false, isAcademyYear: false },
      17: { manualDays: 0, membershipFee: 0, under50PctMinutes: false, isAcademyYear: false }
    }
  };
};

const createDefaultFemaleInput = (
  savedCpi: number,
  defaultTransferDate?: string
): FemaleCalculationInput => ({
  ageInputMode: 'dob',
  birthDate: '2009-04-15',
  transferDate: defaultTransferDate || getTodayIso(),
  exactAgeAtTransfer: 17,
  joinedCurrentClubDate: '2023-08-01',
  loanPeriods: [],
  isLoanClubOnly: false,
  transferTrigger: 'UNILATERAL_NOTICE',
  hasTrainingAgreement: false,
  trainingAgreementStartDate: '',
  trainingAgreementExpiryDate: '',
  noticeSubmittedDate: getTodayIso(),
  secondHalfStartDate: `${new Date().getUTCFullYear()}-01-15`,
  receivingLeagueTier: 'TOP',
  twoConsecutiveSeasons: true,
  clubLacksMinutesRecords: false,
  primaryTeamMinutesPct: 60,
  secondaryTeamMinutesPct: undefined,
  primaryTeamAppearancesPct: 70,
  secondaryTeamAppearancesPct: undefined,
  midSeasonPrimaryMinutesPct: 60,
  midSeasonSecondaryMinutesPct: undefined,
  seasons: [
    {
      id: 'fs-1',
      seasonLabel: '2023/24',
      ageBracket: '13-15',
      overFiveMonths: true,
      isLoanSeason: false,
      participationTier: 'OVER_50'
    },
    {
      id: 'fs-2',
      seasonLabel: '2024/25',
      ageBracket: '13-15',
      overFiveMonths: true,
      isLoanSeason: false,
      participationTier: 'OVER_50'
    },
    {
      id: 'fs-3',
      seasonLabel: '2025/26',
      ageBracket: '16-17',
      overFiveMonths: true,
      isLoanSeason: false,
      participationTier: 'BETWEEN_20_50'
    }
  ],
  isAcademySquad: false,
  seniorNtMatchesLast2Yrs: 0,
  seniorNtMatchesCareer: 0,
  youthNtMatchesLast2Yrs: 0,
  nationalTeamTier: 'NONE',
  cpiAdjustmentPct: savedCpi
});

interface TrainingCompensationViewProps {
  femalePlayers?: Player[];
  malePlayers?: Player[];
  defaultTransferDate?: string;
  language?: Language;
}

export const TrainingCompensationView: React.FC<TrainingCompensationViewProps> = ({
  femalePlayers = [],
  malePlayers = [],
  defaultTransferDate,
  language = 'he'
}) => {
  const [track, setTrack] = useState<'male' | 'female'>('female');
  const [clubs, setClubs] = useState<IfaClub[]>(() => loadIfaClubs());
  const [isClubModalOpen, setIsClubModalOpen] = useState(false);
  const [selectedFemalePlayerId, setSelectedFemalePlayerId] = useState<string>('');
  const [selectedMalePlayerId, setSelectedMalePlayerId] = useState<string>('');

  // Manual overrides for clubs (null = automatic lookup)
  const [transferringCatOverride, setTransferringCatOverride] = useState<ClubCategory | null>(null);
  const [receivingCatOverride, setReceivingCatOverride] = useState<ClubCategory | null>(null);
  const [additionalCatOverride, setAdditionalCatOverride] = useState<ClubCategory | null>(null);

  // CPI settings (June 1 annual indexation)
  const [savedMaleCpiPct, setSavedMaleCpiPct] = useState<number>(() => getSavedMaleCpiPct());
  const [savedCpiPct, setSavedCpiPct] = useState<number>(() => getSavedFemaleCpiPct());

  // Track 1: Male Input State
  const [maleInput, setMaleInput] = useState<MaleCalculationInput>(() =>
    createDefaultMaleInput(loadIfaClubs(), getSavedMaleCpiPct(), defaultTransferDate)
  );

  // Track 2: Female Input State
  const [femaleInput, setFemaleInput] = useState<FemaleCalculationInput>(() =>
    createDefaultFemaleInput(getSavedFemaleCpiPct(), defaultTransferDate)
  );

  const [showAdminCpiPanel, setShowAdminCpiPanel] = useState(false);
  const [showMaleTariffTable, setShowMaleTariffTable] = useState(false);
  const [showFemaleTariffTable, setShowFemaleTariffTable] = useState(false);
  const [copied, setCopied] = useState(false);

  // Effective Male Input with manual category overrides applied
  const effectiveMaleInput = useMemo<MaleCalculationInput>(() => {
    const tCat =
      transferringCatOverride ?? lookupClubCategory(maleInput.transferringClubName, clubs);
    const rCat =
      receivingCatOverride ?? lookupClubCategory(maleInput.receivingClubName, clubs);
    const aCat =
      additionalCatOverride ??
      (maleInput.additionalClubName
        ? lookupClubCategory(maleInput.additionalClubName, clubs)
        : maleInput.additionalClubCategory);
    return {
      ...maleInput,
      transferringCategory: tCat,
      receivingCategory: rCat,
      additionalClubCategory: aCat
    };
  }, [maleInput, transferringCatOverride, receivingCatOverride, additionalCatOverride, clubs]);

  const maleResult = useMemo(
    () => calculateMaleTrainingCompensation(effectiveMaleInput),
    [effectiveMaleInput]
  );

  const femaleResult = useMemo(
    () => calculateFemaleTrainingCompensation(femaleInput),
    [femaleInput]
  );

  const handleSaveClubs = (updated: IfaClub[]) => {
    setClubs(updated);
    saveIfaClubs(updated);
  };

  const handleResetClubs = () => {
    const defaults = resetIfaClubsToDefault();
    setClubs(defaults);
  };

  const handleResetCurrentTrack = () => {
    if (track === 'male') {
      setSelectedMalePlayerId('');
      setTransferringCatOverride(null);
      setReceivingCatOverride(null);
      setAdditionalCatOverride(null);
      setMaleInput(createDefaultMaleInput(clubs, savedMaleCpiPct, defaultTransferDate));
    } else {
      setSelectedFemalePlayerId('');
      setFemaleInput(createDefaultFemaleInput(savedCpiPct, defaultTransferDate));
    }
  };

  const handleCopySummary = async () => {
    const text =
      track === 'male'
        ? buildMaleSummaryText(effectiveMaleInput, maleResult)
        : buildFemaleSummaryText(femaleInput, femaleResult);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback textarea copy
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  // Male loan handlers
  const handleAddLoanPeriod = () => {
    const newLoan: LoanPeriod = {
      id: `loan-${Date.now()}`,
      startDate: '2024-07-01',
      endDate: '2025-05-31'
    };
    setMaleInput(prev => ({
      ...prev,
      loanPeriods: [...prev.loanPeriods, newLoan]
    }));
  };

  const handleUpdateLoanPeriod = (id: string, field: 'startDate' | 'endDate', val: string) => {
    setMaleInput(prev => ({
      ...prev,
      loanPeriods: prev.loanPeriods.map(lp => (lp.id === id ? { ...lp, [field]: val } : lp))
    }));
  };

  const handleRemoveLoanPeriod = (id: string) => {
    setMaleInput(prev => ({
      ...prev,
      loanPeriods: prev.loanPeriods.filter(lp => lp.id !== id)
    }));
  };

  const handleUpdateMaleYearField = <K extends keyof MaleYearSettings>(
    age: TrainingAgeMale,
    field: K,
    value: MaleYearSettings[K]
  ) => {
    setMaleInput(prev => ({
      ...prev,
      yearData: {
        ...prev.yearData,
        [age]: {
          ...prev.yearData[age],
          [field]: value
        }
      }
    }));
  };

  const handleLoadMalePlayer = (playerId: string) => {
    setSelectedMalePlayerId(playerId);
    const p = malePlayers.find(item => item.id === playerId);
    if (!p) return;

    const reg = p.maleRegData;
    const tDate = defaultTransferDate || maleInput.transferDate || getTodayIso();
    const joinedIso = normalizeJoinedClubDate(p.joinedCurrentClubDate) || maleInput.registrationStartDate;
    const loans: LoanPeriod[] = (reg?.loanPeriods || []).map(lp => ({
      id: lp.id,
      startDate: lp.startDate,
      endDate: lp.endDate
    }));
    const hasMinutes =
      reg?.primaryTeamMinutesPct !== undefined || reg?.secondaryTeamMinutesPct !== undefined;
    const hasApps =
      reg?.primaryTeamAppearancesPct !== undefined || reg?.secondaryTeamAppearancesPct !== undefined;

    const parentClub = getPlayerParentClubName(p) || maleInput.transferringClubName;
    setTransferringCatOverride(null);
    setMaleInput(prev => {
      const nextYearData = { ...prev.yearData };
      for (const age of MALE_TRAINING_AGES) {
        const ov = reg?.yearOverrides?.[age];
        nextYearData[age] = {
          ...prev.yearData[age],
          membershipFee: ov?.membershipFee ?? 0,
          under50PctMinutes: Boolean(ov?.under50PctMinutes),
          isAcademyYear: Boolean(ov?.isAcademyYear),
          historicalTransferringCategory: ov?.historicalTransferringCategory,
          historicalReceivingCategory: ov?.historicalReceivingCategory
        };
      }
      return {
        ...prev,
        transferringClubName: parentClub,
        transferringCategory: lookupClubCategory(parentClub, clubs),
        ageInputMode: p.birthDate ? 'dob' : 'exact_age',
        birthDate: p.birthDate || prev.birthDate,
        exactAgeAtTransfer: p.age,
        transferDate: tDate,
        transferTrigger:
          reg?.transferTrigger ||
          (reg?.hasTrainingAgreement ? 'END_OF_TRAINING_AGREEMENT' : 'UNILATERAL_NOTICE'),
        isLoanClubOnly: p.isOnLoan ? false : Boolean(reg?.isLoanClubOnly),
        useMinutesPercentages: Boolean(reg && (hasMinutes || hasApps)),
        clubLacksMinutesRecords: Boolean(reg?.clubLacksMinutesRecords),
        primaryTeamMinutesPct: hasMinutes ? (reg?.primaryTeamMinutesPct ?? 0) : 60,
        secondaryTeamMinutesPct: hasMinutes ? reg?.secondaryTeamMinutesPct : undefined,
        primaryTeamAppearancesPct: hasApps ? (reg?.primaryTeamAppearancesPct ?? 0) : 70,
        secondaryTeamAppearancesPct: hasApps ? reg?.secondaryTeamAppearancesPct : undefined,
        cancelledOrWaivedInWriting: false,
        periodInputMode: 'dates',
        registrationStartDate: joinedIso,
        registrationEndDate: tDate,
        loanPeriods: loans,
        yearData: nextYearData
      };
    });
  };

  // Female season, loan & roster-load handlers
  const handleLoadFemalePlayer = (playerId: string) => {
    setSelectedFemalePlayerId(playerId);
    const p = femalePlayers.find(item => item.id === playerId);
    if (!p) return;

    const reg = p.femaleRegData;
    const tDate = defaultTransferDate || femaleInput.transferDate || getTodayIso();
    const loans = reg?.loanPeriods || [];
    const derived = p.joinedCurrentClubDate
      ? deriveFemaleSeasonsFromClubDates({
          birthDate: p.birthDate,
          joinedCurrentClubDate: p.joinedCurrentClubDate,
          targetDate: tDate,
          loanPeriods: loans
        })
      : { seasons: [], consecutiveNonLoanSeasons: 0 };

    const seasonsToUse =
      reg?.seasonHistory && reg.seasonHistory.length > 0
        ? reg.seasonHistory
        : derived.seasons.length > 0
        ? derived.seasons
        : femaleInput.seasons;

    const nonLoanCount =
      reg?.seasonHistory && reg.seasonHistory.length > 0
        ? reg.seasonHistory.filter(s => !s.isLoanSeason).length
        : derived.consecutiveNonLoanSeasons;

    const hasMinutes =
      reg?.primaryTeamMinutesPct !== undefined || reg?.secondaryTeamMinutesPct !== undefined;
    const hasApps =
      reg?.primaryTeamAppearancesPct !== undefined || reg?.secondaryTeamAppearancesPct !== undefined;

    setFemaleInput(prev => ({
      ...prev,
      ageInputMode: p.birthDate ? 'dob' : 'exact_age',
      birthDate: p.birthDate || prev.birthDate,
      exactAgeAtTransfer: p.age,
      transferDate: tDate,
      joinedCurrentClubDate: p.joinedCurrentClubDate || '',
      loanPeriods: loans,
      isLoanClubOnly: p.isOnLoan ? false : Boolean(reg?.isLoanClubOnly),
      transferTrigger:
        reg?.transferTrigger ||
        (reg?.hasTrainingAgreement ? 'END_OF_TRAINING_AGREEMENT' : 'UNILATERAL_NOTICE'),
      hasTrainingAgreement: Boolean(reg?.hasTrainingAgreement),
      trainingAgreementStartDate: reg?.trainingAgreementStartDate || '',
      trainingAgreementExpiryDate: reg?.trainingAgreementExpiryDate || '',
      noticeSubmittedDate: reg?.noticeSubmittedDate || prev.noticeSubmittedDate,
      secondHalfStartDate: reg?.secondHalfStartDate || prev.secondHalfStartDate,
      receivingLeagueTier: reg?.destinationLeagueTier || 'TOP',
      twoConsecutiveSeasons: p.joinedCurrentClubDate || (reg?.seasonHistory?.length ?? 0) > 0 ? nonLoanCount >= 2 : prev.twoConsecutiveSeasons,
      clubLacksMinutesRecords: Boolean(reg?.clubLacksMinutesRecords),
      primaryTeamMinutesPct: hasMinutes ? (reg?.primaryTeamMinutesPct ?? 0) : 60,
      secondaryTeamMinutesPct: hasMinutes ? reg?.secondaryTeamMinutesPct : undefined,
      primaryTeamAppearancesPct: hasApps ? (reg?.primaryTeamAppearancesPct ?? 0) : 70,
      secondaryTeamAppearancesPct: hasApps ? reg?.secondaryTeamAppearancesPct : undefined,
      midSeasonPrimaryMinutesPct: reg?.midSeasonPrimaryMinutesPct ?? 60,
      midSeasonSecondaryMinutesPct: reg?.midSeasonSecondaryMinutesPct,
      seasons: seasonsToUse,
      isAcademySquad: Boolean(reg?.isAcademySquad),
      seniorNtMatchesLast2Yrs: reg?.seniorNtMatchesLast2Yrs ?? 0,
      seniorNtMatchesCareer: reg?.seniorNtMatchesCareer ?? 0,
      youthNtMatchesLast2Yrs: reg?.youthNtMatchesLast2Yrs ?? 0,
      nationalTeamTier: 'NONE'
    }));
  };

  const handleAutoDeriveFemaleSeasons = () => {
    if (!femaleInput.birthDate || !femaleInput.joinedCurrentClubDate) return;
    const derived = deriveFemaleSeasonsFromClubDates({
      birthDate: femaleInput.birthDate,
      joinedCurrentClubDate: femaleInput.joinedCurrentClubDate,
      targetDate: femaleInput.transferDate,
      loanPeriods: femaleInput.loanPeriods
    });
    if (derived.seasons.length > 0) {
      setFemaleInput(prev => ({
        ...prev,
        seasons: derived.seasons,
        twoConsecutiveSeasons: derived.consecutiveNonLoanSeasons >= 2
      }));
    }
  };

  const handleAddFemaleLoan = () => {
    const newLoan: FemaleLoanPeriod = {
      id: `flp-${Date.now()}`,
      clubName: '',
      startDate: '2024-07-01',
      endDate: '2025-05-31'
    };
    setFemaleInput(prev => ({
      ...prev,
      loanPeriods: [...prev.loanPeriods, newLoan]
    }));
  };

  const handleUpdateFemaleLoan = (
    id: string,
    field: 'clubName' | 'startDate' | 'endDate',
    val: string
  ) => {
    setFemaleInput(prev => ({
      ...prev,
      loanPeriods: prev.loanPeriods.map(lp => (lp.id === id ? { ...lp, [field]: val } : lp))
    }));
  };

  const handleRemoveFemaleLoan = (id: string) => {
    setFemaleInput(prev => ({
      ...prev,
      loanPeriods: prev.loanPeriods.filter(lp => lp.id !== id)
    }));
  };

  const handleAddFemaleSeason = () => {
    const lastSeason = femaleInput.seasons[femaleInput.seasons.length - 1];
    let nextLabel = '2025/26';
    if (lastSeason && /^\d{4}\/\d{2}$/.test(lastSeason.seasonLabel)) {
      const startYear = Number(lastSeason.seasonLabel.slice(0, 4)) + 1;
      const endShort = String((startYear + 1) % 100).padStart(2, '0');
      nextLabel = `${startYear}/${endShort}`;
    }

    const newSeason: FemaleTrainingSeason = {
      id: `fs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      seasonLabel: nextLabel,
      ageBracket: lastSeason?.ageBracket || '16-17',
      overFiveMonths: true,
      isLoanSeason: false,
      participationTier: 'OVER_50'
    };

    setFemaleInput(prev => ({
      ...prev,
      seasons: [...prev.seasons, newSeason]
    }));
  };

  const handleUpdateFemaleSeason = <K extends keyof FemaleTrainingSeason>(
    id: string,
    field: K,
    value: FemaleTrainingSeason[K]
  ) => {
    setFemaleInput(prev => ({
      ...prev,
      seasons: prev.seasons.map(s => (s.id === id ? { ...s, [field]: value } : s))
    }));
  };

  const handleRemoveFemaleSeason = (id: string) => {
    setFemaleInput(prev => ({
      ...prev,
      seasons: prev.seasons.filter(s => s.id !== id)
    }));
  };

  const handleUpdateCpiSetting = (val: number) => {
    const safe = Number.isFinite(val) ? val : 0;
    setSavedCpiPct(safe);
    try {
      localStorage.setItem(FEMALE_CPI_STORAGE_KEY, String(safe));
    } catch {
      // ignore storage errors
    }
    setFemaleInput(prev => ({ ...prev, cpiAdjustmentPct: safe }));
  };

  const handleUpdateMaleCpiSetting = (val: number) => {
    const safe = Number.isFinite(val) ? val : 0;
    setSavedMaleCpiPct(safe);
    try {
      localStorage.setItem(MALE_CPI_STORAGE_KEY, String(safe));
    } catch {
      // ignore storage errors
    }
    setMaleInput(prev => ({ ...prev, cpiAdjustmentPct: safe }));
  };

  const activeResult = track === 'male' ? maleResult : femaleResult;

  return (
    <div dir="rtl" className="space-y-6 animate-in fade-in duration-300">
      {/* Top Page Header & Track Toggle */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <Calculator className="w-5 h-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                מחשבון דמי השבחה
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              חישוב מדויק של דמי אימון והשבחה בשקלים (₪) בהתאם לתקנון מעמד והעברות שחקנים קטינים ושחקניות כדורגל של ההתאחדות לכדורגל בישראל.
            </p>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            {track === 'male' && (
              <button
                type="button"
                onClick={() => setIsClubModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>עדכון רשימת קבוצות שנתית</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowAdminCpiPanel(prev => !prev)}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border transition-colors ${
                showAdminCpiPanel
                  ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>הגדרות מדד שנתי (1 ביוני)</span>
            </button>

            <button
              type="button"
              onClick={handleCopySummary}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'הסיכום הועתק!' : 'העתק סיכום'}</span>
            </button>

            <button
              type="button"
              onClick={handleResetCurrentTrack}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>איפוס</span>
            </button>
          </div>
        </div>

        {/* Track Segmented Mode Switcher */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2 p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
          <button
            type="button"
            onClick={() => setTrack('female')}
            className={`py-2.5 px-4 rounded-lg text-right transition-all flex items-center justify-between gap-3 ${
              track === 'female'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs border border-emerald-200 dark:border-emerald-800'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <div>
              <div className="text-xs sm:text-sm font-extrabold flex items-center gap-2">
                <span>חישוב לבנות</span>
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  כדורגל נשים · ספטמבר 2026
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                תקנון מעמד והעברות של שחקניות כדורגל (סעיפים 12–13, פרק 4 ותוספת ראשונה)
              </div>
            </div>
            <div
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                track === 'female' ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => setTrack('male')}
            className={`py-2.5 px-4 rounded-lg text-right transition-all flex items-center justify-between gap-3 ${
              track === 'male'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs border border-emerald-200 dark:border-emerald-800'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <div>
              <div className="text-xs sm:text-sm font-extrabold flex items-center gap-2">
                <span>חישוב לבנים</span>
                <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-400">
                  קטינים (&lt;17) · אוגוסט 2026
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                תקנון מעמד והעברות שחקנים קטינים — מהדורת אוג׳ 2026 ותיקון מס׳ 1 (יולי 2026)
              </div>
            </div>
            <div
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                track === 'male' ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            />
          </button>
        </div>

        {/* Optional Admin CPI Setting Panel (June 1 Annual Indexation) */}
        {showAdminCpiPanel && (
          <div className="mt-4 p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {track === 'male'
                  ? 'הגדרות מדד — הצמדה שנתית ב-1 ביוני (בנים קטינים אוג׳ 2026)'
                  : 'הגדרות מנהל — עדכון מדד שנתי מ-1 ביוני (כדורגל נשים)'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                ניתן להזין אחוז הצמדה מצטבר למדד המחירים לצרכן החל מ-1 ביוני (0% = תעריפי בסיס ללא תוספת מדד). הערך נשמר בדפדפן.
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                שיעור הצמדה (%):
              </label>
              <input
                type="number"
                step="0.1"
                value={track === 'male' ? (maleInput.cpiAdjustmentPct ?? 0) : femaleInput.cpiAdjustmentPct}
                onChange={e =>
                  track === 'male'
                    ? handleUpdateMaleCpiSetting(Number(e.target.value))
                    : handleUpdateCpiSetting(Number(e.target.value))
                }
                className="w-24 px-2.5 py-1.5 text-xs font-mono-tabular font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>
          </div>
        )}
      </div>

      {/* Main Split Grid: Form Inputs (7 cols) & Summary/Results (5 cols) on XL */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT/RIGHT MAIN INPUT COLUMN */}
        <div className="xl:col-span-7 space-y-6">
          {track === 'male' ? (
            /* ================= TRACK 1: MALE INPUTS (AUG 2026 MINORS <17 EDITION) ================= */
            <>
              {/* Quick-Load from Male Youth Roster */}
              {malePlayers.length > 0 && (() => {
                const selectedMale = malePlayers.find(item => item.id === selectedMalePlayerId);
                return (
                  <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Users className="w-4 h-4 text-emerald-600 shrink-0" />
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            טעינת נתונים משחקן בסגל הבנים
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            טוען תאריך לידה, מועדון אם משחרר, תאריך הצטרפות, השאלות, עילת העברה, דקות והגדרות שנים
                          </div>
                        </div>
                      </div>
                      <select
                        value={selectedMalePlayerId}
                        onChange={e => handleLoadMalePlayer(e.target.value)}
                        className="sm:w-72 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        <option value="">בחר שחקן מהסגל (אופציונלי)...</option>
                        {malePlayers.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name} — {p.clubName}{p.isOnLoan && p.loanClubName ? ` (מושאל ב-${p.loanClubName})` : ''} ({p.age})
                          </option>
                        ))}
                      </select>
                    </div>
                    {selectedMale?.isOnLoan && (
                      <div className="px-3 py-2 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/70 text-[11px] font-semibold text-sky-800 dark:text-sky-300">
                        השחקן מושאל ממועדון האם <strong>{selectedMale.clubName}</strong>
                        {selectedMale.loanClubName ? ` אל ${selectedMale.loanClubName}` : ''} — החישוב מתבצע אך ורק לפי מועדון האם.
                      </div>
                    )}
                  </section>
                );
              })()}

              {/* Card 1: Clubs, Governing Category & Bridge Transfer (Art. 31) */}
              <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-5 shadow-xs">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      1. מועדון משחרר ומועדון קולט (סיווג {clubs.length} קבוצות)
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      תעריף הבסיס נקבע לפי הקטגוריה הנמוכה מבין שתי הקבוצות בכל שנת אימון. קבוצה קולטת בקטגוריה 4 פטורה מתשלום (סעיף 19).
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <ClubSearchSelect
                    label="מועדון משחרר / מעביר (זכאי לפיצוי)"
                    clubs={clubs}
                    clubName={maleInput.transferringClubName}
                    manualOverride={transferringCatOverride}
                    onChangeClub={(name, cat) =>
                      setMaleInput(prev => ({
                        ...prev,
                        transferringClubName: name,
                        transferringCategory: cat
                      }))
                    }
                    onChangeManualOverride={setTransferringCatOverride}
                  />

                  <ClubSearchSelect
                    label="מועדון קולט (משלם)"
                    clubs={clubs}
                    clubName={maleInput.receivingClubName}
                    manualOverride={receivingCatOverride}
                    onChangeClub={(name, cat) =>
                      setMaleInput(prev => ({
                        ...prev,
                        receivingClubName: name,
                        receivingCategory: cat
                      }))
                    }
                    onChangeManualOverride={setReceivingCatOverride}
                  />
                </div>

                {/* Governing Category & Multiplier Summary Bar */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      קטגוריית בסיס נמוכה מבין השתיים (תוספת שנייה סעיפים 7 ו-9):
                    </span>
                    <span
                      className={`font-bold px-2.5 py-0.5 rounded border ${getCategoryBadgeClasses(
                        maleResult.governingCategory
                      )}`}
                    >
                      {getCategoryLabelHe(maleResult.governingCategory)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    {maleResult.membershipFeeRuleReasonHe}
                  </div>
                </div>

                {/* Step E: Article 31 Bridge / Subsequent Transfer within 10 Months */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={Boolean(maleInput.hasSubsequentTransferWithin10Months)}
                      onChange={e =>
                        setMaleInput(prev => ({
                          ...prev,
                          hasSubsequentTransferWithin10Months: e.target.checked
                        }))
                      }
                      className="mt-0.5 w-4 h-4 accent-emerald-600 rounded shrink-0"
                    />
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        העברה נוספת / העברת גשר בתוך 10 חודשים (סעיף 31 — תיקון יולי 2026)
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        אם השחקן עובר בתוך 10 חודשים ממועדון קולט א׳ למועדון נוסף ב׳, המועדון הנוסף חייב בהשלמת ההפרש למועדון המשחרר המקורי (גם אם קולט א׳ היה בקטגוריה 4 פטורה).
                      </p>
                    </div>
                  </label>

                  {maleInput.hasSubsequentTransferWithin10Months && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20">
                      <ClubSearchSelect
                        label="מועדון נוסף (קולט ב׳ בהעברה הנוספת)"
                        clubs={clubs}
                        clubName={maleInput.additionalClubName || ''}
                        manualOverride={additionalCatOverride}
                        onChangeClub={(name, cat) =>
                          setMaleInput(prev => ({
                            ...prev,
                            additionalClubName: name,
                            additionalClubCategory: cat
                          }))
                        }
                        onChangeManualOverride={setAdditionalCatOverride}
                      />

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                          תאריך ההעברה הנוספת (אופציונלי לבדיקת 10 חודשים)
                        </label>
                        <input
                          type="date"
                          value={maleInput.subsequentTransferDate || ''}
                          onChange={e =>
                            setMaleInput(prev => ({
                              ...prev,
                              subsequentTransferDate: e.target.value
                            }))
                          }
                          className="w-full px-3 py-2 text-xs sm:text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* Card 2: Age Track, Determining Date & Article 18/19/20 Eligibility */}
              <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-emerald-600" />
                    <span>2. המועד הקובע, מסלול גיל ובדיקת זכאות (סעיפים 18–20)</span>
                  </h2>

                  <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setMaleInput(prev => ({ ...prev, ageInputMode: 'dob' }))}
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        maleInput.ageInputMode === 'dob'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500'
                      }`}
                    >
                      תאריך לידה
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setMaleInput(prev => ({ ...prev, ageInputMode: 'exact_age' }))
                      }
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        maleInput.ageInputMode === 'exact_age'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500'
                      }`}
                    >
                      גיל מדויק
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {maleInput.ageInputMode === 'dob' ? (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        תאריך לידה של השחקן
                      </label>
                      <input
                        type="date"
                        value={maleInput.birthDate}
                        onChange={e =>
                          setMaleInput(prev => ({ ...prev, birthDate: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-xs sm:text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        גיל השחקן במועד הקובע (שנים שלמות)
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={25}
                        value={maleInput.exactAgeAtTransfer}
                        onChange={e =>
                          setMaleInput(prev => ({
                            ...prev,
                            exactAgeAtTransfer: Number(e.target.value)
                          }))
                        }
                        className="w-full px-3 py-2 text-xs sm:text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      המועד הקובע (הגשת הודעה / פקיעת הסכם / צו פירוק)
                    </label>
                    <input
                      type="date"
                      value={maleInput.transferDate}
                      onChange={e =>
                        setMaleInput(prev => ({
                          ...prev,
                          transferDate: e.target.value,
                          registrationEndDate: e.target.value
                        }))
                      }
                      className="w-full px-3 py-2 text-xs sm:text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                {/* Auto Age Track Indicator */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    מסלול גיל קובע (בנים מתחת לגיל 17 בלבד):
                  </span>
                  <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                    {maleResult.ageTrack === 'AGES_12_15'
                      ? `גיל ${maleResult.ageAtTransfer} — מסלול 1: גיל 12–15 (100% בניכוי דמי חבר)`
                      : maleResult.ageTrack === 'AGES_15_17'
                      ? `גיל ${maleResult.ageAtTransfer} — מסלול 2: גיל 15–17 (מקדם ${Math.round(maleResult.receivingMultiplier * 100)}%)`
                      : maleResult.ageTrack === 'UNDER_12'
                      ? `גיל ${maleResult.ageAtTransfer} — מתחת לגיל 12 (פטור - 0 ₪)`
                      : maleResult.ageTrack === 'ADULT_17_PLUS'
                      ? `גיל ${maleResult.ageAtTransfer} — גיל 17+ (מחוץ לתקנון קטינים - 0 ₪)`
                      : 'תאריך לא תקין'}
                  </span>
                </div>

                {/* Article 18 Transfer Trigger */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    עילת ההעברה (סעיף 18 לתקנון):
                  </label>
                  <select
                    value={maleInput.transferTrigger || 'UNILATERAL_NOTICE'}
                    onChange={e =>
                      setMaleInput(prev => ({
                        ...prev,
                        transferTrigger: e.target.value as MaleTransferTrigger
                      }))
                    }
                    className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {MALE_TRANSFER_TRIGGER_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>
                        {opt.labelHe}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Article 19 & 20 Eligibility Checks */}
                <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    תנאי סף והחרגות (סעיפים 19 ו-20):
                  </div>

                  <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={maleInput.twoConsecutiveSeasons}
                      onChange={e =>
                        setMaleInput(prev => ({
                          ...prev,
                          twoConsecutiveSeasons: e.target.checked
                        }))
                      }
                      className="mt-0.5 w-4 h-4 accent-emerald-600 rounded shrink-0"
                    />
                    <span className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      השחקן היה רשום במועדון המשחרר (כולל תקופות השאלה) לפחות <strong>2 עונות משחק רצופות</strong> נכון למועד ההעברה.
                    </span>
                  </label>

                  {/* 25% Threshold in last 30 league matches */}
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        רף 25% השתתפות ב-30 משחקי הליגה האחרונים (סעיף 19):
                      </span>
                      <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={() =>
                            setMaleInput(prev => ({ ...prev, useMinutesPercentages: false }))
                          }
                          className={`px-2 py-0.5 rounded-md transition-colors ${
                            !maleInput.useMinutesPercentages
                              ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                              : 'text-slate-500'
                          }`}
                        >
                          סימון כן/לא
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setMaleInput(prev => ({ ...prev, useMinutesPercentages: true }))
                          }
                          className={`px-2 py-0.5 rounded-md transition-colors ${
                            maleInput.useMinutesPercentages
                              ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                              : 'text-slate-500'
                          }`}
                        >
                          חישוב % מדויק
                        </button>
                      </div>
                    </div>

                    {!maleInput.useMinutesPercentages ? (
                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={maleInput.playedAtLeast25PctMinutes}
                          onChange={e =>
                            setMaleInput(prev => ({
                              ...prev,
                              playedAtLeast25PctMinutes: e.target.checked
                            }))
                          }
                          className="mt-0.5 w-4 h-4 accent-emerald-600 rounded shrink-0"
                        />
                        <span className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                          השחקן שיחק לפחות <strong>25% מסך דקות הליגה</strong> (או הופעות כשאין רישום דקות) ב-30 משחקי הליגה האחרונים בקבוצה ראשית או משנית בנפרד (ללא תוספת זמן, פציעות, הרחקות והשאלות).
                        </span>
                      </label>
                    ) : (
                      <div className="space-y-2.5 pt-1">
                        <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(maleInput.clubLacksMinutesRecords)}
                            onChange={e =>
                              setMaleInput(prev => ({
                                ...prev,
                                clubLacksMinutesRecords: e.target.checked
                              }))
                            }
                            className="w-3.5 h-3.5 accent-emerald-600 rounded"
                          />
                          <span>אין רישומי דקות רשמיים בליגה (בדיקה לפי 25% הופעות במשחקים)</span>
                        </label>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                              {maleInput.clubLacksMinutesRecords
                                ? '% הופעות בקבוצה ראשית (לא משולב)'
                                : '% דקות בקבוצה ראשית (לא משולב)'}
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={
                                maleInput.clubLacksMinutesRecords
                                  ? (maleInput.primaryTeamAppearancesPct ?? '')
                                  : (maleInput.primaryTeamMinutesPct ?? '')
                              }
                              onChange={e => {
                                const val =
                                  e.target.value === ''
                                    ? undefined
                                    : Math.max(0, Math.min(100, Number(e.target.value) || 0));
                                setMaleInput(prev =>
                                  prev.clubLacksMinutesRecords
                                    ? { ...prev, primaryTeamAppearancesPct: val }
                                    : { ...prev, primaryTeamMinutesPct: val }
                                );
                              }}
                              className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                              {maleInput.clubLacksMinutesRecords
                                ? '% הופעות בקבוצה משנית (אופציונלי)'
                                : '% דקות בקבוצה משנית (אופציונלי)'}
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              placeholder="אופציונלי"
                              value={
                                maleInput.clubLacksMinutesRecords
                                  ? (maleInput.secondaryTeamAppearancesPct ?? '')
                                  : (maleInput.secondaryTeamMinutesPct ?? '')
                              }
                              onChange={e => {
                                const val =
                                  e.target.value === ''
                                    ? undefined
                                    : Math.max(0, Math.min(100, Number(e.target.value) || 0));
                                setMaleInput(prev =>
                                  prev.clubLacksMinutesRecords
                                    ? { ...prev, secondaryTeamAppearancesPct: val }
                                    : { ...prev, secondaryTeamMinutesPct: val }
                                );
                              }}
                              className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-rose-200/70 dark:border-rose-900/40 bg-rose-50/30 dark:bg-rose-950/10 hover:bg-rose-50/60 dark:hover:bg-rose-950/20 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={Boolean(maleInput.isLoanClubOnly)}
                      onChange={e =>
                        setMaleInput(prev => ({
                          ...prev,
                          isLoanClubOnly: e.target.checked
                        }))
                      }
                      className="mt-0.5 w-4 h-4 accent-rose-600 rounded shrink-0"
                    />
                    <span className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      המועדון המעביר החזיק בשחקן <strong>בהשאלה בלבד</strong> (סעיף 20 — אינו זכאי לדמי השבחה).
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-rose-200/70 dark:border-rose-900/40 bg-rose-50/30 dark:bg-rose-950/10 hover:bg-rose-50/60 dark:hover:bg-rose-950/20 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={maleInput.cancelledOrWaivedInWriting}
                      onChange={e =>
                        setMaleInput(prev => ({
                          ...prev,
                          cancelledOrWaivedInWriting: e.target.checked
                        }))
                      }
                      className="mt-0.5 w-4 h-4 accent-rose-600 rounded shrink-0"
                    />
                    <span className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      הקבוצה המעבירה ויתרה על הפיצוי בכתב או ביטלה/לא חידשה רישום במועד (סימון = פיצוי 0 ₪).
                    </span>
                  </label>
                </div>
              </section>

              {/* Card 3: Calendar Training Years (Ages 12-17), Academy, <50% Reduction & Membership Fees */}
              <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      3. שנות אימון קלנדריות (גיל 12–17), אקדמיה, הפחתת &lt;50% ודמי חבר
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      חישוב לפי שנים קלנדריות (1 בינואר – 31 בדצמבר): ימים במועדון ללא השאלה חלקי 365 (או 366 בשנה מעוברת) × תעריף קטגוריה נמוכה / אקדמיה.
                    </p>
                  </div>

                  <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() =>
                        setMaleInput(prev => ({ ...prev, periodInputMode: 'dates' }))
                      }
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        maleInput.periodInputMode === 'dates'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500'
                      }`}
                    >
                      לפי תאריכי רישום
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setMaleInput(prev => ({ ...prev, periodInputMode: 'manual_days' }))
                      }
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        maleInput.periodInputMode === 'manual_days'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500'
                      }`}
                    >
                      הזנת ימים ידנית
                    </button>
                  </div>
                </div>

                {maleInput.periodInputMode === 'dates' ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                          תאריך תחילת רישום במועדון המשחרר
                        </label>
                        <input
                          type="date"
                          value={maleInput.registrationStartDate}
                          onChange={e =>
                            setMaleInput(prev => ({
                              ...prev,
                              registrationStartDate: e.target.value
                            }))
                          }
                          className="w-full px-3 py-2 text-xs sm:text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                          תאריך סיום רישום במועדון המשחרר
                        </label>
                        <input
                          type="date"
                          value={maleInput.registrationEndDate}
                          onChange={e =>
                            setMaleInput(prev => ({
                              ...prev,
                              registrationEndDate: e.target.value
                            }))
                          }
                          className="w-full px-3 py-2 text-xs sm:text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    {/* Loan periods exclusion (Article 32) */}
                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          תקופות השאלה החוצה (סעיף 32 — מנוכות מספירת הימים הקלנדריים):
                        </span>
                        <button
                          type="button"
                          onClick={handleAddLoanPeriod}
                          className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>הוסף תקופת השאלה</span>
                        </button>
                      </div>

                      {maleInput.loanPeriods.length === 0 ? (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          לא הוגדרו תקופות השאלה. לחץ על "הוסף תקופת השאלה" אם השחקן הושאל למועדון אחר.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {maleInput.loanPeriods.map((lp, idx) => (
                            <div
                              key={lp.id}
                              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200 dark:border-slate-700"
                            >
                              <span className="text-[11px] font-bold text-slate-500 px-1 shrink-0">
                                השאלה #{idx + 1}
                              </span>
                              <input
                                type="date"
                                value={lp.startDate}
                                onChange={e =>
                                  handleUpdateLoanPeriod(lp.id, 'startDate', e.target.value)
                                }
                                className="flex-1 px-2 py-1 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                              />
                              <span className="text-xs text-slate-400 text-center">עד</span>
                              <input
                                type="date"
                                value={lp.endDate}
                                onChange={e =>
                                  handleUpdateLoanPeriod(lp.id, 'endDate', e.target.value)
                                }
                                className="flex-1 px-2 py-1 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveLoanPeriod(lp.id)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 self-end sm:self-auto"
                                title="הסר השאלה"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                    הזן מטה את מספר הימים הקלנדריים המדויק (0 עד 365/366) עבור כל שנת אימון מגיל 12 עד גיל 17.
                  </div>
                )}

                {/* Per-year Calendar Settings Table */}
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                  <table className="w-full text-xs text-right">
                    <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2.5 px-2.5 font-semibold">שנה (גיל)</th>
                        <th className="py-2.5 px-2.5 font-semibold">
                          ימים {maleInput.periodInputMode === 'dates' ? '(מחושב)' : '(ידני)'}
                        </th>
                        <th className="py-2.5 px-2.5 font-semibold">קטגוריה / אקדמיה</th>
                        <th className="py-2.5 px-2.5 font-semibold text-center">&lt;50% דק׳</th>
                        <th className="py-2.5 px-2.5 font-semibold">דמי חבר (₪)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {MALE_TRAINING_AGES.map(age => {
                        const row = maleResult.rows.find(r => r.trainingAge === age);
                        const entry = maleInput.yearData[age];
                        const calYear = row?.calendarYear;
                        const yearDays = calYear ? getCalendarYearDays(calYear) : 365;
                        const feeDisabled = maleResult.membershipFeeRule === 'NONE';
                        const yearTransferringCat =
                          entry.historicalTransferringCategory ?? effectiveMaleInput.transferringCategory;
                        const yearReceivingCat =
                          entry.historicalReceivingCategory ?? effectiveMaleInput.receivingCategory;
                        const isAcademyExemptCat1To1 =
                          yearTransferringCat === 1 && yearReceivingCat === 1;
                        return (
                          <tr key={age} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="py-2 px-2.5 font-mono-tabular whitespace-nowrap">
                              <div className="font-bold text-slate-800 dark:text-slate-200">
                                {calYear ?? '-'} <span className="font-sans font-normal text-slate-500">(גיל {age})</span>
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {yearDays === 366 ? '366 י׳ (מעוברת)' : '365 י׳'}
                              </div>
                            </td>
                            <td className="py-2 px-2.5">
                              {maleInput.periodInputMode === 'manual_days' ? (
                                <input
                                  type="number"
                                  min={0}
                                  max={yearDays}
                                  value={entry.manualDays}
                                  onChange={e =>
                                    handleUpdateMaleYearField(
                                      age,
                                      'manualDays',
                                      Math.max(0, Number(e.target.value) || 0)
                                    )
                                  }
                                  className="w-20 px-2 py-1 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                                />
                              ) : (
                                <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                  {row?.daysInClub ?? 0} / {yearDays}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2.5 space-y-1">
                              <select
                                value={entry.historicalTransferringCategory ?? ''}
                                onChange={e =>
                                  handleUpdateMaleYearField(
                                    age,
                                    'historicalTransferringCategory',
                                    e.target.value === ''
                                      ? undefined
                                      : (Number(e.target.value) as ClubCategory)
                                  )
                                }
                                title="קטגוריית המועדון המשחרר בשנה זו (ברירת מחדל: נוכחית)"
                                className="w-28 px-1.5 py-1 text-[11px] font-semibold rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                              >
                                <option value="">סיווג נוכחי</option>
                                <option value="1">משחרר קט׳ 1</option>
                                <option value="2">משחרר קט׳ 2</option>
                                <option value="3">משחרר קט׳ 3</option>
                                <option value="4">משחרר קט׳ 4</option>
                              </select>
                              <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap">
                                <input
                                  type="checkbox"
                                  checked={Boolean(entry.isAcademyYear)}
                                  onChange={e =>
                                    handleUpdateMaleYearField(
                                      age,
                                      'isAcademyYear',
                                      e.target.checked
                                    )
                                  }
                                  className="w-3.5 h-3.5 accent-emerald-600 rounded"
                                />
                                <span>אקדמיית ההתאחדות</span>
                              </label>
                              {entry.isAcademyYear && isAcademyExemptCat1To1 && (
                                <div className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                                  מוחרג בקט׳ 1 ← קט׳ 1 (נשאר קט׳ 1)
                                </div>
                              )}
                              {entry.isAcademyYear && !isAcademyExemptCat1To1 && (
                                <div className="text-[10px] font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                                  תעריף אקדמיה פעיל ({formatIls(MALE_ANNUAL_TARIFFS.ACADEMY[age])})
                                </div>
                              )}
                              {!entry.isAcademyYear && isAcademyExemptCat1To1 && (
                                <div className="text-[10px] text-slate-400 whitespace-nowrap">
                                  בקט׳ 1←1 חל תעריף קט׳ 1
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={Boolean(entry.under50PctMinutes)}
                                onChange={e =>
                                  handleUpdateMaleYearField(
                                    age,
                                    'under50PctMinutes',
                                    e.target.checked
                                  )
                                }
                                title="שלב ד׳: הפחתת 50% בשנה זו אם שיחק מתחת ל-50% מדקות הליגה"
                                className="w-4 h-4 accent-amber-600 rounded cursor-pointer"
                              />
                            </td>
                            <td className="py-2 px-2.5">
                              <input
                                type="number"
                                min={0}
                                step={50}
                                disabled={feeDisabled}
                                value={entry.membershipFee}
                                onChange={e =>
                                  handleUpdateMaleYearField(
                                    age,
                                    'membershipFee',
                                    Math.max(0, Number(e.target.value) || 0)
                                  )
                                }
                                title={
                                  feeDisabled
                                    ? 'ללא ניכוי דמי חבר במסלול/קטגוריה זו'
                                    : 'דמי חבר ששולמו בפועל בשנה זו'
                                }
                                placeholder="0"
                                className="w-24 px-2 py-1 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-45 disabled:cursor-not-allowed"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Collapsible Male Tariff Reference (Second Schedule Aug 2026: Cat 1-4 + Academy + Cumulative Max) */}
                <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowMaleTariffTable(prev => !prev)}
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300"
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span>טבלת תעריפים שנתית רשמית — אוגוסט 2026 (תוספת שנייה, בש&quot;ח)</span>
                    {showMaleTariffTable ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {showMaleTariffTable && (
                    <div className="mt-3 space-y-2">
                      <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                        <table className="w-full text-[11px] text-right font-mono-tabular">
                          <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                            <tr>
                              <th className="py-2 px-2.5 font-sans">קטגוריה</th>
                              {MALE_TRAINING_AGES.map(a => (
                                <th key={a} className="py-2 px-2.5">
                                  גיל {a}
                                </th>
                              ))}
                              <th className="py-2 px-2.5 font-sans">תקרה מצטברת</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {([1, 2, 3, 4, 'ACADEMY'] as MaleTariffCategory[]).map(cat => (
                              <tr
                                key={String(cat)}
                                className={
                                  cat === maleResult.governingCategory
                                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 font-bold'
                                    : ''
                                }
                              >
                                <td className="py-1.5 px-2.5 font-sans font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                  {getMaleTariffCategoryLabelHe(cat)}
                                </td>
                                {MALE_TRAINING_AGES.map(age => (
                                  <td key={age} className="py-1.5 px-2.5 text-slate-700 dark:text-slate-300">
                                    {new Intl.NumberFormat('he-IL').format(
                                      MALE_ANNUAL_TARIFFS[cat][age]
                                    )}
                                  </td>
                                ))}
                                <td className="py-1.5 px-2.5 font-bold text-emerald-700 dark:text-emerald-400">
                                  {formatIls(MALE_CUMULATIVE_MAX[cat])}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        הערה: התעריפים צמודים מדי שנה ב-1 ביוני למדד המחירים לצרכן. בתעריף אקדמיה נעשה שימוש אלא אם מדובר בהעברה בין שני מועדונים בקטגוריה 1.
                      </p>
                    </div>
                  )}
                </div>
              </section>
            </>
          ) : (
            /* ================= TRACK 2: FEMALE INPUTS (SEPT 2026 REGULATIONS) ================= */
            <>
              {/* Quick-Load from Female Roster */}
              {femalePlayers.length > 0 && (() => {
                const selectedFemale = femalePlayers.find(item => item.id === selectedFemalePlayerId);
                return (
                  <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Users className="w-4 h-4 text-emerald-600 shrink-0" />
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            טעינת נתונים משחקנית בסגל הנשים
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            טוען תאריך לידה, תאריך הצטרפות למועדון האם, השאלות, דקות, הסכם הכשרה, נבחרת ועונות אימון
                          </div>
                        </div>
                      </div>
                      <select
                        value={selectedFemalePlayerId}
                        onChange={e => handleLoadFemalePlayer(e.target.value)}
                        className="sm:w-72 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        <option value="">בחרי שחקנית מהסגל (אופציונלי)...</option>
                        {femalePlayers.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name} — {p.clubName}{p.isOnLoan && p.loanClubName ? ` (מושאלת ב-${p.loanClubName})` : ''} ({p.age})
                          </option>
                        ))}
                      </select>
                    </div>
                    {selectedFemale?.isOnLoan && (
                      <div className="px-3 py-2 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/70 text-[11px] font-semibold text-sky-800 dark:text-sky-300">
                        השחקנית מושאלת ממועדון האם <strong>{selectedFemale.clubName}</strong>
                        {selectedFemale.loanClubName ? ` אל ${selectedFemale.loanClubName}` : ''} — החישוב מתבצע אך ורק לפי מועדון האם.
                      </div>
                    )}
                  </section>
                );
              })()}

              {/* Card 1: Age (Minor <17 / Adult 17+), Training Agreement, Timing & Playing Time Exemptions */}
              <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-emerald-600" />
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      1. פרופיל גיל, תזמון העברה, הסכם הכשרה ותנאי פטור (סעיפים 12–13, פרק 4)
                    </h2>
                  </div>

                  <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() =>
                        setFemaleInput(prev => ({ ...prev, ageInputMode: 'dob' }))
                      }
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        femaleInput.ageInputMode === 'dob'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500'
                      }`}
                    >
                      תאריך לידה
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFemaleInput(prev => ({ ...prev, ageInputMode: 'exact_age' }))
                      }
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        femaleInput.ageInputMode === 'exact_age'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500'
                      }`}
                    >
                      גיל מדויק
                    </button>
                  </div>
                </div>

                {/* Row A: Birth date / Age, Target Transfer Date, Destination League Tier */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {femaleInput.ageInputMode === 'dob' ? (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        תאריך לידה של השחקנית
                      </label>
                      <input
                        type="date"
                        value={femaleInput.birthDate}
                        onChange={e =>
                          setFemaleInput(prev => ({ ...prev, birthDate: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-xs sm:text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        גיל השחקנית במועד ההעברה
                      </label>
                      <input
                        type="number"
                        min={6}
                        max={45}
                        value={femaleInput.exactAgeAtTransfer}
                        onChange={e =>
                          setFemaleInput(prev => ({
                            ...prev,
                            exactAgeAtTransfer: Number(e.target.value)
                          }))
                        }
                        className="w-full px-3 py-2 text-xs sm:text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      תאריך יעד להעברה
                    </label>
                    <input
                      type="date"
                      value={femaleInput.transferDate}
                      onChange={e =>
                        setFemaleInput(prev => ({ ...prev, transferDate: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs sm:text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      ליגת הקבוצה הקולטת (מעל גיל 24)
                    </label>
                    <select
                      value={femaleInput.receivingLeagueTier}
                      onChange={e =>
                        setFemaleInput(prev => ({
                          ...prev,
                          receivingLeagueTier: e.target.value as WomenLeagueTier
                        }))
                      }
                      className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      <option value="TOP">{WOMEN_LEAGUE_LABELS.TOP}</option>
                      <option value="SECOND">{WOMEN_LEAGUE_LABELS.SECOND}</option>
                      <option value="THIRD_FOURTH">{WOMEN_LEAGUE_LABELS.THIRD_FOURTH}</option>
                    </select>
                  </div>
                </div>

                {/* Auto-detected Minor vs Adult strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-bold text-slate-900 dark:text-white">
                      סיווג אוטומטי במועד ההעברה:{' '}
                      {femaleResult.isMinor ? 'שחקנית קטינה (מתחת לגיל 17)' : 'שחקנית בוגרת (גיל 17 ומעלה)'}
                    </span>
                  </div>
                  <span className="font-mono-tabular text-slate-600 dark:text-slate-400">
                    גיל מחושב: {femaleResult.ageAtTransfer ?? 'לא ידוע'} · סף דקות מינימלי:{' '}
                    <strong>{femaleResult.requiredPlayingTimePct}%</strong>
                  </span>
                </div>

                {/* Row B: Transfer Trigger & Timing (Notice Date, 2nd Half Start, Auto Sunday-Adjusted Off-Season) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      עילת ההעברה (תנאי סף פרק 4)
                    </label>
                    <select
                      value={femaleInput.transferTrigger}
                      onChange={e =>
                        setFemaleInput(prev => ({
                          ...prev,
                          transferTrigger: e.target.value as FemaleTransferTrigger
                        }))
                      }
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      {FEMALE_TRANSFER_TRIGGER_OPTIONS.map(opt => (
                        <option key={opt.value} value={opt.value}>
                          {opt.labelHe}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      תאריך הגשת הודעת עזיבה בדוא"ל
                    </label>
                    <input
                      type="date"
                      value={femaleInput.noticeSubmittedDate || ''}
                      onChange={e =>
                        setFemaleInput(prev => ({ ...prev, noticeSubmittedDate: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs sm:text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      תחילת המחצית השנייה של העונה
                    </label>
                    <input
                      type="date"
                      value={femaleInput.secondHalfStartDate || ''}
                      onChange={e =>
                        setFemaleInput(prev => ({ ...prev, secondHalfStartDate: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs sm:text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                {/* Sunday-adjusted Off-Season Info Strip */}
                {(() => {
                  const off = femaleResult.minorEligibility.offSeasonWindow;
                  return (
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span>
                        פגרת הרישום ({off.year}):{' '}
                        <strong className="font-mono-tabular text-slate-900 dark:text-white">
                          {off.startIso} – {off.endIso}
                        </strong>{' '}
                        (1 ביוני – 15 ביולי, נדחה אוטומטית ליום א׳ אם חל בשישי/שבת)
                      </span>
                    </div>
                  );
                })()}

                {/* Row C: Training Agreement Status (הסכם הכשרה) */}
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 space-y-3">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={femaleInput.hasTrainingAgreement}
                      onChange={e =>
                        setFemaleInput(prev => ({
                          ...prev,
                          hasTrainingAgreement: e.target.checked
                        }))
                      }
                      className="mt-0.5 w-4 h-4 accent-emerald-600 rounded shrink-0"
                    />
                    <div className="text-xs text-slate-800 dark:text-slate-200">
                      <strong>קיים הסכם הכשרה בתוקף (הסכם הכשרה)</strong>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        כאשר קיים הסכם הכשרה, הודעות עזיבה חד-צדדיות (סעיפים 12–13) אינן חלות. תוקף מירבי מתחת לגיל 18: 3 שנים.
                      </div>
                    </div>
                  </label>

                  {femaleInput.hasTrainingAgreement && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          תאריך תחילת הסכם הכשרה
                        </label>
                        <input
                          type="date"
                          value={femaleInput.trainingAgreementStartDate || ''}
                          onChange={e =>
                            setFemaleInput(prev => ({
                              ...prev,
                              trainingAgreementStartDate: e.target.value
                            }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          תאריך סיום הסכם הכשרה
                        </label>
                        <input
                          type="date"
                          value={femaleInput.trainingAgreementExpiryDate || ''}
                          onChange={e =>
                            setFemaleInput(prev => ({
                              ...prev,
                              trainingAgreementExpiryDate: e.target.value
                            }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  )}

                  {femaleResult.minorEligibility.trainingAgreementOver3YearsWarning && (
                    <div className="p-2.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        <strong>התראת תקנון:</strong> אורך ההסכם חורג מ-3 שנים — התקנון מגביל הסכם הכשרה לשחקנית מתחת לגיל 18 ל-3 שנים לכל היותר.
                      </span>
                    </div>
                  )}
                </div>

                {/* Row D: Joined Club Date, Loan Periods & Tenure Check */}
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      ותק במועדון המעביר, השאלות ורציפות עונות (סעיף 23(ג)):
                    </div>
                    <button
                      type="button"
                      onClick={handleAutoDeriveFemaleSeasons}
                      disabled={!femaleInput.birthDate || !femaleInput.joinedCurrentClubDate}
                      className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 disabled:opacity-40"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>חשב רציפות ועונות מתאריך הצטרפות</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        תאריך הצטרפות למועדון המעביר
                      </label>
                      <input
                        type="date"
                        value={femaleInput.joinedCurrentClubDate || ''}
                        onChange={e =>
                          setFemaleInput(prev => ({
                            ...prev,
                            joinedCurrentClubDate: e.target.value
                          }))
                        }
                        className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={femaleInput.twoConsecutiveSeasons}
                        onChange={e =>
                          setFemaleInput(prev => ({
                            ...prev,
                            twoConsecutiveSeasons: e.target.checked
                          }))
                        }
                        className="w-4 h-4 accent-emerald-600 rounded shrink-0"
                      />
                      <span className="text-xs text-slate-700 dark:text-slate-300">
                        רשומה לפחות <strong>2 עונות משחק רצופות</strong> (ללא עונות השאלה)
                      </span>
                    </label>
                  </div>

                  <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={femaleInput.isLoanClubOnly}
                      onChange={e =>
                        setFemaleInput(prev => ({
                          ...prev,
                          isLoanClubOnly: e.target.checked
                        }))
                      }
                      className="w-4 h-4 accent-amber-600 rounded shrink-0"
                    />
                    <span className="text-xs text-slate-700 dark:text-slate-300">
                      הקבוצה המעבירה היא <strong>מועדון השאלה בלבד</strong> (פטור מלא — 0 ₪)
                    </span>
                  </label>

                  {/* Loan History List */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        תקופות השאלה למועדונים אחרים (מנוכות מרצף העונות ואינן מזכות בפיצוי):
                      </span>
                      <button
                        type="button"
                        onClick={handleAddFemaleLoan}
                        className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                      >
                        <Plus className="w-3 h-3" />
                        <span>הוסף השאלה</span>
                      </button>
                    </div>
                    {femaleInput.loanPeriods.map(lp => (
                      <div key={lp.id} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          placeholder="שם מועדון ההשאלה"
                          value={lp.clubName || ''}
                          onChange={e => handleUpdateFemaleLoan(lp.id, 'clubName', e.target.value)}
                          className="col-span-4 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                        <input
                          type="date"
                          value={lp.startDate}
                          onChange={e => handleUpdateFemaleLoan(lp.id, 'startDate', e.target.value)}
                          className="col-span-3 px-2 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                        <input
                          type="date"
                          value={lp.endDate}
                          onChange={e => handleUpdateFemaleLoan(lp.id, 'endDate', e.target.value)}
                          className="col-span-4 px-2 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveFemaleLoan(lp.id)}
                          className="col-span-1 p-1.5 text-slate-400 hover:text-rose-600 justify-self-end"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Row E: Playing Time % (Primary vs Secondary SEPARATELY, NEVER combined) */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        אחוז דקות משחק רשמיות (ליגה + גביע המדינה בלבד — בנפרד לכל קבוצה, ללא חיבור)
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {femaleResult.isMinor
                          ? 'לפטור מדמי השבחה (סעיף 23ד): נבדקים 30 המשחקים הרשמיים האחרונים (סף 25%). לזכאות אמצע עונה (סעיף 13ג): מפתיחת העונה עד המחצית השנייה.'
                          : 'לפטור לשחקנית בוגרת (17+): נבדקות שתי העונות הרצופות שקדמו להעברה (סף 20%). לא כולל תוספת זמן והיעדרות מהרחקה/פציעה/מחלה.'}
                      </div>
                    </div>

                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={femaleInput.clubLacksMinutesRecords}
                        onChange={e =>
                          setFemaleInput(prev => ({
                            ...prev,
                            clubLacksMinutesRecords: e.target.checked
                          }))
                        }
                        className="accent-emerald-600 rounded"
                      />
                      <span>אין נתוני דקות בהתאחדות (השתמש ב-% השתתפות במשחקים)</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {femaleInput.clubLacksMinutesRecords
                          ? '% משחקים רשמיים — קבוצה ראשית (30 אחרונים / 2 עונות)'
                          : '% דקות משחק — קבוצה ראשית (30 אחרונים / 2 עונות)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={
                          femaleInput.clubLacksMinutesRecords
                            ? femaleInput.primaryTeamAppearancesPct ?? 0
                            : femaleInput.primaryTeamMinutesPct
                        }
                        onChange={e => {
                          const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                          setFemaleInput(prev =>
                            prev.clubLacksMinutesRecords
                              ? { ...prev, primaryTeamAppearancesPct: val }
                              : { ...prev, primaryTeamMinutesPct: val }
                          );
                        }}
                        className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {femaleInput.clubLacksMinutesRecords
                          ? '% משחקים רשמיים — קבוצה משנית (אופציונלי, ללא חיבור)'
                          : '% דקות משחק — קבוצה משנית (אופציונלי, ללא חיבור)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        placeholder="לא רשומה / 0%"
                        value={
                          femaleInput.clubLacksMinutesRecords
                            ? femaleInput.secondaryTeamAppearancesPct ?? ''
                            : femaleInput.secondaryTeamMinutesPct ?? ''
                        }
                        onChange={e => {
                          const val =
                            e.target.value === ''
                              ? undefined
                              : Math.max(0, Math.min(100, Number(e.target.value) || 0));
                          setFemaleInput(prev =>
                            prev.clubLacksMinutesRecords
                              ? { ...prev, secondaryTeamAppearancesPct: val }
                              : { ...prev, secondaryTeamMinutesPct: val }
                          );
                        }}
                        className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Mid-Season Minutes Inputs for Minor 15-17 Transfer Eligibility (Section 13c) */}
                  {femaleResult.isMinor && (
                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          חצי עונה א׳ (לבדיקת חריג אמצע עונה סעיף 13ג) — קבוצה ראשית (%)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          placeholder="0-100"
                          value={femaleInput.midSeasonPrimaryMinutesPct ?? ''}
                          onChange={e =>
                            setFemaleInput(prev => ({
                              ...prev,
                              midSeasonPrimaryMinutesPct:
                                e.target.value === ''
                                  ? undefined
                                  : Math.max(0, Math.min(100, Number(e.target.value) || 0))
                            }))
                          }
                          className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          חצי עונה א׳ — קבוצה משנית (%, ללא חיבור)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          placeholder="לא רשומה / 0%"
                          value={femaleInput.midSeasonSecondaryMinutesPct ?? ''}
                          onChange={e =>
                            setFemaleInput(prev => ({
                              ...prev,
                              midSeasonSecondaryMinutesPct:
                                e.target.value === ''
                                  ? undefined
                                  : Math.max(0, Math.min(100, Number(e.target.value) || 0))
                            }))
                          }
                          className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* Card 2: Per-Season Training History (from Season turning 12, >5m, non-loan) */}
              <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      2. פירוט עונות אימון במועדון המעביר (החל מהעונה שבה מלאו לה 12)
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      נחשבות עונות של מעל 5 חודשים (לא כולל עונות השאלה). % ההשתתפות במשחקים (ליגה + גביע המדינה, לא גביע אתנה/ידידות) נקבע לפי הגבוה בין ראשית או משנית (ללא חיבור).
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddFemaleSeason}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>הוסף עונה</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {femaleInput.seasons.map((season, idx) => {
                    const hasExactPct =
                      season.primaryTeamAppearancePct !== undefined ||
                      season.secondaryTeamAppearancePct !== undefined;
                    const derivedTier = deriveParticipationTierFromPercentages(
                      season.primaryTeamAppearancePct,
                      season.secondaryTeamAppearancePct
                    );
                    const displayedTier = derivedTier ?? season.participationTier;

                    return (
                      <div
                        key={season.id}
                        className={`p-3 rounded-xl border space-y-2.5 ${
                          season.isLoanSeason
                            ? 'border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30'
                        }`}
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                              עונה #{idx + 1}
                            </label>
                            <input
                              type="text"
                              value={season.seasonLabel}
                              onChange={e =>
                                handleUpdateFemaleSeason(season.id, 'seasonLabel', e.target.value)
                              }
                              placeholder="2024/25"
                              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                            />
                          </div>

                          <div className="sm:col-span-3">
                            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                              גיל בעונת האימון
                            </label>
                            <select
                              value={season.ageBracket}
                              onChange={e =>
                                handleUpdateFemaleSeason(
                                  season.id,
                                  'ageBracket',
                                  e.target.value as FemaleAgeBracket
                                )
                              }
                              className="w-full px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                            >
                              {FEMALE_AGE_BRACKETS.map(b => (
                                <option key={b} value={b}>
                                  {FEMALE_AGE_BRACKET_LABELS[b]}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-3">
                            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                              תקופה במועדון
                            </label>
                            <select
                              value={season.isLoanSeason ? 'loan' : season.overFiveMonths ? 'yes' : 'no'}
                              onChange={e => {
                                const val = e.target.value;
                                if (val === 'loan') {
                                  handleUpdateFemaleSeason(season.id, 'isLoanSeason', true);
                                } else {
                                  setFemaleInput(prev => ({
                                    ...prev,
                                    seasons: prev.seasons.map(s =>
                                      s.id === season.id
                                        ? { ...s, isLoanSeason: false, overFiveMonths: val === 'yes' }
                                        : s
                                    )
                                  }));
                                }
                              }}
                              className={`w-full px-2.5 py-1.5 text-xs font-semibold rounded-lg border bg-white dark:bg-slate-800 ${
                                season.isLoanSeason
                                  ? 'border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300'
                                  : season.overFiveMonths
                                  ? 'border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white'
                                  : 'border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                              }`}
                            >
                              <option value="yes">מעל 5 חודשים במועדון</option>
                              <option value="no">≤ 5 חודשים (0 ₪)</option>
                              <option value="loan">עונת השאלה (מוחרג - 0 ₪)</option>
                            </select>
                          </div>

                          <div className="sm:col-span-3">
                            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                              מדרגת הופעות (הגבוהה מבין 2 הקבוצות)
                            </label>
                            <select
                              value={displayedTier}
                              disabled={hasExactPct}
                              onChange={e =>
                                handleUpdateFemaleSeason(
                                  season.id,
                                  'participationTier',
                                  e.target.value as FemaleParticipationTier
                                )
                              }
                              className="w-full px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-75"
                            >
                              <option value="UNDER_20">{FEMALE_PARTICIPATION_LABELS.UNDER_20}</option>
                              <option value="BETWEEN_20_50">
                                {FEMALE_PARTICIPATION_LABELS.BETWEEN_20_50}
                              </option>
                              <option value="OVER_50">{FEMALE_PARTICIPATION_LABELS.OVER_50}</option>
                            </select>
                          </div>

                          <div className="sm:col-span-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleRemoveFemaleSeason(season.id)}
                              disabled={femaleInput.seasons.length <= 1}
                              title="הסר עונה"
                              className="p-2 text-slate-400 hover:text-rose-600 disabled:opacity-30 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Optional exact Primary / Secondary Appearance % inputs (whichever is higher, NEVER combined) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-slate-200/60 dark:border-slate-700/50 text-[11px]">
                          <div className="flex items-center gap-2">
                            <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              % הופעות ראשית (אופציונלי):
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              placeholder="לפי מדרגה"
                              value={season.primaryTeamAppearancePct ?? ''}
                              onChange={e =>
                                handleUpdateFemaleSeason(
                                  season.id,
                                  'primaryTeamAppearancePct',
                                  e.target.value === ''
                                    ? undefined
                                    : Math.max(0, Math.min(100, Number(e.target.value) || 0))
                                )
                              }
                              className="w-24 px-2 py-1 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              % הופעות משנית (אופציונלי):
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              placeholder="לפי מדרגה"
                              value={season.secondaryTeamAppearancePct ?? ''}
                              onChange={e =>
                                handleUpdateFemaleSeason(
                                  season.id,
                                  'secondaryTeamAppearancePct',
                                  e.target.value === ''
                                    ? undefined
                                    : Math.max(0, Math.min(100, Number(e.target.value) || 0))
                                )
                              }
                              className="w-24 px-2 py-1 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Collapsible Female Tariff Reference (Sept 2026 5-Bracket Table) */}
                <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowFemaleTariffTable(prev => !prev)}
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300"
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span>טבלת תעריפי בסיס לעונה מלאה (ספטמבר 2026 — תוספת ראשונה, בש"ח)</span>
                    {showFemaleTariffTable ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {showFemaleTariffTable && (
                    <div className="mt-3 overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                      <table className="w-full text-xs text-right font-mono-tabular">
                        <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-sans">
                          <tr>
                            <th className="py-2 px-3">גיל בעונת האימון</th>
                            <th className="py-2 px-3">פחות מ-20% הופעות</th>
                            <th className="py-2 px-3">20% – 50% הופעות</th>
                            <th className="py-2 px-3">מעל 50% הופעות</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {FEMALE_AGE_BRACKETS.map(b => (
                            <tr key={b}>
                              <td className="py-1.5 px-3 font-sans font-bold text-slate-800 dark:text-slate-200">
                                {FEMALE_AGE_BRACKET_LABELS[b]}
                              </td>
                              <td className="py-1.5 px-3 text-slate-500">
                                {formatIls(FEMALE_SEASON_TARIFFS[b].UNDER_20)}
                              </td>
                              <td className="py-1.5 px-3 text-slate-700 dark:text-slate-300">
                                {formatIls(FEMALE_SEASON_TARIFFS[b].BETWEEN_20_50)}
                              </td>
                              <td className="py-1.5 px-3 font-bold text-emerald-700 dark:text-emerald-400">
                                {formatIls(FEMALE_SEASON_TARIFFS[b].OVER_50)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </section>

              {/* Card 3: Special Bonuses & Modifiers */}
              <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-xs">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <Award className="w-4 h-4 text-emerald-600" />
                  <span>3. תוספות ומקדמים (אקדמיית ההתאחדות, נבחרת ישראל ומקדם גיל 24+)</span>
                </h2>

                {/* IFA Football Academy Checkbox */}
                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors">
                  <input
                    type="checkbox"
                    checked={femaleInput.isAcademySquad}
                    onChange={e =>
                      setFemaleInput(prev => ({ ...prev, isAcademySquad: e.target.checked }))
                    }
                    className="mt-0.5 w-4 h-4 accent-emerald-600 rounded shrink-0"
                  />
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <GraduationCap className="w-3.5 h-3.5 text-emerald-600" />
                      <span>סגל האקדמיה לכדורגל של ההתאחדות (סעיף 31(ב))</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      השחקנית משתייכת לסגל האקדמיה במועד ההעברה — מוסיף סכום קבוע של{' '}
                      <strong className="font-mono-tabular text-emerald-700 dark:text-emerald-300">
                        +10,000 ₪
                      </strong>{' '}
                      לסכום הפיצוי הסופי.
                    </p>
                  </div>
                </label>

                {/* National Team Exact Match Counters */}
                {(() => {
                  const ntEval = evaluateFemaleNationalTeamBonus({
                    seniorNtMatchesLast2Yrs: femaleInput.seniorNtMatchesLast2Yrs,
                    seniorNtMatchesCareer: femaleInput.seniorNtMatchesCareer,
                    youthNtMatchesLast2Yrs: femaleInput.youthNtMatchesLast2Yrs,
                    fallbackTier: femaleInput.nationalTeamTier
                  });
                  return (
                    <div className="space-y-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          הופעות בינלאומיות רשמיות בנבחרת ישראל (לא מצטבר — חל רק האחוז הגבוה ביותר):
                        </span>
                        <span className="font-mono-tabular text-xs font-bold text-emerald-700 dark:text-emerald-400">
                          תוספת נבחרת מחושבת: +{ntEval.bonusPct}%
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            בוגרת ב-2 שנים אחרונות (≥10 = +20%)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={femaleInput.seniorNtMatchesLast2Yrs}
                            onChange={e =>
                              setFemaleInput(prev => ({
                                ...prev,
                                seniorNtMatchesLast2Yrs: Math.max(0, Number(e.target.value) || 0),
                                nationalTeamTier: 'NONE'
                              }))
                            }
                            className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            בוגרת בכל הקריירה (≥14 = +10%)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={femaleInput.seniorNtMatchesCareer}
                            onChange={e =>
                              setFemaleInput(prev => ({
                                ...prev,
                                seniorNtMatchesCareer: Math.max(0, Number(e.target.value) || 0),
                                nationalTeamTier: 'NONE'
                              }))
                            }
                            className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            נערות/צעירה ב-2 שנים (≥4 = +10%)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={femaleInput.youthNtMatchesLast2Yrs}
                            onChange={e =>
                              setFemaleInput(prev => ({
                                ...prev,
                                youthNtMatchesLast2Yrs: Math.max(0, Number(e.target.value) || 0),
                                nationalTeamTier: 'NONE'
                              }))
                            }
                            className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>

                      <div className="text-[11px] text-slate-600 dark:text-slate-400">
                        קביעה פעילה: <strong className="text-slate-900 dark:text-white">{ntEval.reasonHe}</strong>
                      </div>
                    </div>
                  );
                })()}
              </section>
            </>
          )}
        </div>

        {/* RESULTS & BREAKDOWN COLUMN (Sticky on XL) */}
        <div className="xl:col-span-5 space-y-5 xl:sticky xl:top-20">
          {/* Prominent Final Compensation Card */}
          <div
            className={`rounded-2xl p-6 border shadow-sm transition-colors ${
              activeResult.isEligible
                ? 'bg-emerald-900 dark:bg-emerald-950 border-emerald-700 text-white'
                : 'bg-slate-900 dark:bg-slate-950 border-rose-500/60 text-white'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-200/90">
              <span>סכום פיצוי סופי לתשלום</span>
              <span className="font-mono-tabular px-2 py-0.5 rounded bg-white/10 text-white">
                {track === 'male'
                  ? maleResult.ageTrack === 'AGES_12_15'
                    ? 'בנים אוג׳ 2026 · גיל 12–15'
                    : maleResult.ageTrack === 'AGES_15_17'
                    ? `בנים אוג׳ 2026 · גיל 15–17 (${Math.round(maleResult.receivingMultiplier * 100)}%)`
                    : 'בנים אוג׳ 2026 · קטינים (<17)'
                  : femaleResult.isMinor
                  ? 'נשים ספט׳ 2026 · קטינה (<17)'
                  : 'נשים ספט׳ 2026 · בוגרת (17+)'}
              </span>
            </div>

            <div className="mt-3 text-3xl sm:text-4xl font-extrabold font-mono-tabular tracking-tight">
              {formatIls(activeResult.finalCompensation)}
            </div>

            <div className="mt-4 pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                {activeResult.isEligible ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span className="text-emerald-100 font-semibold">
                      {track === 'male'
                        ? 'עומד בתנאי הזכאות לדמי השבחה'
                        : 'עומדת בתנאי הזכאות לדמי השבחה'}
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span className="text-rose-200 font-semibold">
                      פטור מדמי השבחה (0 ₪)
                    </span>
                  </>
                )}
              </div>

              <span className="font-mono-tabular text-white/80">
                גיל בהעברה: {activeResult.ageAtTransfer ?? 'לא תקין'}
              </span>
            </div>
          </div>

          {/* Article 31 Bridge / Subsequent Transfer Summary (Male Track, July 2026 Amendment) */}
          {track === 'male' && maleResult.bridgeTransfer?.enabled && (
            <div className="p-4 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-emerald-900 dark:text-emerald-200">
                  סעיף 31 (תיקון יולי 2026) — העברת גשר בתוך 10 חודשים
                </span>
                <span className="font-mono-tabular font-extrabold text-emerald-700 dark:text-emerald-300">
                  השלמה: {formatIls(maleResult.bridgeTransfer.topUpDifference)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-tabular pt-1">
                <div className="text-slate-600 dark:text-slate-300">
                  העברה ראשונה: <strong>{formatIls(maleResult.bridgeTransfer.initialCompensation)}</strong>
                </div>
                <div className="text-slate-600 dark:text-slate-300">
                  העברה ישירה ל-{maleResult.bridgeTransfer.additionalClubName}:{' '}
                  <strong>{formatIls(maleResult.bridgeTransfer.directCompensation)}</strong>
                </div>
              </div>
              <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                {maleResult.bridgeTransfer.noteHe}
              </p>
            </div>
          )}

          {/* Minor Transfer Eligibility & Timeline + Quotas Card (Female < 17) */}
          {track === 'female' && femaleResult.isMinor && (
            <FemaleMinorEligibilityCard
              result={femaleResult.minorEligibility}
              language="he"
              variant="full"
              showQuotaAlert
            />
          )}

          {/* Eligibility / Disqualification Reasons Box */}
          {!activeResult.isEligible && (
            <div className="p-4 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 space-y-2">
              <div className="text-xs font-bold text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>סיבות לאי-זכאות / פטור מתשלום על פי התקנון:</span>
              </div>
              <ul className="space-y-1.5 text-xs text-rose-700 dark:text-rose-200 list-disc pr-5">
                {activeResult.disqualificationReasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Detailed Breakdown Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                טבלת פירוט חישוב
              </h3>
              <span className="text-[11px] font-mono-tabular text-slate-500">ILS (₪)</span>
            </div>

            {track === 'male' ? (
              /* MALE BREAKDOWN (AUG 2026) */
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] text-right">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2 px-2 font-semibold">שנה (גיל)</th>
                        <th className="py-2 px-2 font-semibold">ימים</th>
                        <th className="py-2 px-2 font-semibold">קטגוריה</th>
                        <th className="py-2 px-2 font-semibold">בסיס יחסי</th>
                        <th className="py-2 px-2 font-semibold">מקדם</th>
                        <th className="py-2 px-2 font-semibold">-50%</th>
                        <th className="py-2 px-2 font-semibold">דמי חבר</th>
                        <th className="py-2 px-2 font-semibold">נטו</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono-tabular">
                      {maleResult.rows.map(row => (
                        <tr
                          key={row.trainingAge}
                          className={
                            row.daysInClub === 0
                              ? 'text-slate-400 dark:text-slate-600'
                              : 'text-slate-800 dark:text-slate-200'
                          }
                        >
                          <td className="py-2 px-2 font-semibold whitespace-nowrap">
                            {row.calendarYear}{' '}
                            <span className="font-sans text-[10px] font-normal text-slate-400">
                              ({row.trainingAge})
                            </span>
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            {row.daysInClub}/{row.daysInCalendarYear}
                          </td>
                          <td
                            className={`py-2 px-2 font-sans whitespace-nowrap ${
                              row.governingCategory === 'ACADEMY'
                                ? 'font-bold text-emerald-700 dark:text-emerald-400'
                                : ''
                            }`}
                          >
                            {row.governingCategory === 'ACADEMY'
                              ? 'אקדמיה'
                              : `קט׳ ${row.governingCategory}`}
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            {formatIls(row.baseProRataAmount)}
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            {Math.round(row.receivingMultiplier * 100)}%
                          </td>
                          <td className="py-2 px-2 text-amber-600 dark:text-amber-400 whitespace-nowrap">
                            {row.under50ReductionAmount > 0
                              ? `-${formatIls(row.under50ReductionAmount)}`
                              : '—'}
                          </td>
                          <td className="py-2 px-2 text-rose-600 dark:text-rose-400 whitespace-nowrap">
                            {row.membershipFeeDeduction > 0
                              ? `-${formatIls(row.membershipFeeDeduction)}`
                              : '0 ₪'}
                          </td>
                          <td className="py-2 px-2 font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                            {formatIls(row.netAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="p-4 bg-slate-50/70 dark:bg-slate-800/40 space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">
                      קטגוריית בסיס (נמוכה מבין השתיים):
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {getCategoryLabelHe(maleResult.governingCategory)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">
                      סה&quot;כ בסיס יחסי (לפני מקדם קולטת):
                    </span>
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                      {formatIls(maleResult.totalBaseProRata)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">
                      לאחר מקדם קולטת ({Math.round(maleResult.receivingMultiplier * 100)}%):
                    </span>
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                      {formatIls(maleResult.totalAfterMultiplier)}
                    </span>
                  </div>
                  {maleResult.totalUnder50Reduction > 0 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-400">
                        הפחתת 50% (שנים עם &lt;50% דקות):
                      </span>
                      <span className="font-mono-tabular font-semibold text-amber-600 dark:text-amber-400">
                        -{formatIls(maleResult.totalUnder50Reduction)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">
                      סה&quot;כ ניכוי דמי חבר בפועל:
                    </span>
                    <span className="font-mono-tabular font-semibold text-rose-600 dark:text-rose-400">
                      -{formatIls(maleResult.totalMembershipFees)}
                    </span>
                  </div>
                  {maleResult.cpiAdjustmentPct !== 0 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-400">
                        הצמדה למדד 1 ביוני ({maleResult.cpiAdjustmentPct}%):
                      </span>
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                        {maleResult.cpiAdjustmentAmount >= 0 ? '+' : ''}
                        {formatIls(maleResult.cpiAdjustmentAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-700 text-sm font-extrabold">
                    <span className="text-slate-900 dark:text-white">סה&quot;כ סופי לתשלום:</span>
                    <span className="font-mono-tabular text-emerald-700 dark:text-emerald-400">
                      {formatIls(maleResult.finalCompensation)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    התעריפים בתוספת השנייה צמודים מדי שנה ב-1 ביוני למדד המחירים לצרכן.
                  </div>
                </div>
              </div>
            ) : (
              /* FEMALE BREAKDOWN */
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-right">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2 px-3 font-semibold">עונה</th>
                        <th className="py-2 px-3 font-semibold">גיל</th>
                        <th className="py-2 px-3 font-semibold">&gt;5 חו׳ / השאלה</th>
                        <th className="py-2 px-3 font-semibold">השתתפות</th>
                        <th className="py-2 px-3 font-semibold">סכום עונה</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {femaleResult.rows.map(row => (
                        <tr key={row.id} className="text-slate-800 dark:text-slate-200">
                          <td className="py-2 px-3 font-mono-tabular font-semibold">
                            {row.seasonLabel || '-'}
                          </td>
                          <td className="py-2 px-3 font-mono-tabular">{row.ageBracket}</td>
                          <td className="py-2 px-3">
                            {row.isLoanSeason ? (
                              <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                השאלה (מוחרג)
                              </span>
                            ) : row.overFiveMonths ? (
                              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                כן (&gt;5 חו׳)
                              </span>
                            ) : (
                              <span className="text-rose-600 dark:text-rose-400 font-semibold">
                                לא (≤5 חו׳)
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-[11px]">
                            {FEMALE_PARTICIPATION_LABELS[row.effectiveTier]}
                          </td>
                          <td className="py-2 px-3 font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">
                            {formatIls(row.seasonSubtotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="p-4 bg-slate-50/70 dark:bg-slate-800/40 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">
                      סכום בסיס מצטבר מעונות אימון:
                    </span>
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                      {formatIls(femaleResult.sumOfSeasonBaseAmounts)}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">
                      מקדם ליגת קבוצת יעד (מעל גיל 24):
                    </span>
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                      {Math.round(femaleResult.ageOver24Multiplier * 100)}% (
                      {formatIls(femaleResult.afterAge24Multiplier)})
                    </span>
                  </div>

                  <div className="flex justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">
                      תוספת נבחרת ישראל (+{femaleResult.nationalTeamBonusPct}% · לא מצטבר):
                    </span>
                    <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                      +{formatIls(femaleResult.nationalTeamBonusAmount)}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">
                      תוספת אקדמיית ההתאחדות (סעיף 31(ב)):
                    </span>
                    <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                      +{formatIls(femaleResult.academyBonusAmount)}
                    </span>
                  </div>

                  {femaleResult.cpiAdjustmentPct !== 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-600 dark:text-slate-400">
                        הצמדה למדד ({femaleResult.cpiAdjustmentPct}%):
                      </span>
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                        {femaleResult.cpiAdjustmentAmount >= 0 ? '+' : ''}
                        {formatIls(femaleResult.cpiAdjustmentAmount)}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-700 text-sm font-extrabold">
                    <span className="text-slate-900 dark:text-white">סה"כ סופי לתשלום:</span>
                    <span className="font-mono-tabular text-emerald-700 dark:text-emerald-400">
                      {formatIls(femaleResult.finalCompensation)}
                    </span>
                  </div>

                  {/* Legal Payment & Non-Precondition Reminder */}
                  <div className="mt-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed flex items-start gap-2">
                    <Info className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-slate-900 dark:text-white block">
                        הבהרה משפטית (פרק 4 לתקנון):
                      </strong>
                      <span>
                        החובה לשלם את דמי ההשבחה חלה על <strong>הקבוצה הקולטת בלבד</strong>, ותשלום דמי ההשבחה <strong>אינו מהווה תנאי מוקדם</strong> לרישום ההעברה בהתאחדות לכדורגל.
                      </span>
                      {language === 'en' && (
                        <span className="block text-[10px] text-slate-400 mt-0.5">
                          Payment is due from the receiving club and is NOT a precondition for registering the transfer.
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Annual IFA Clubs Update Modal */}
      <ClubDatabaseModal
        isOpen={isClubModalOpen}
        onClose={() => setIsClubModalOpen(false)}
        clubs={clubs}
        onSaveClubs={handleSaveClubs}
        onResetDefault={handleResetClubs}
      />
    </div>
  );
};
