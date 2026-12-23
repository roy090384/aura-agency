import React, { useState, useEffect, useMemo } from 'react';
import {
  Player,
  PlayerPosition,
  PlayerStatus,
  YouthCategory,
  Language,
  AgentProfile,
  Currency,
  FemalePlayerRegulationData,
  FemaleTrainingSeason,
  FemaleLoanPeriod,
  FemaleAgeBracket,
  FemaleParticipationTier,
  FemaleTransferTrigger,
  WomenLeagueTier,
  MalePlayerRegulationData,
  MaleTransferTrigger
} from '../types/player';
import { TRANSLATIONS, POSITION_TRANSLATIONS, STATUS_TRANSLATIONS, MALE_STATUS_TRANSLATIONS, getYouthBadgeColor } from '../translations/translations';
import { DEFAULT_AGENTS, findAgentProfile } from '../data/defaultAgents';
import { X, User, Calendar, Shield, DollarSign, Video, Mail, Phone, Check, Tag, Cake, UserCheck, Users, Calculator, ChevronDown, ChevronUp, Plus, Trash2, AlertTriangle, GraduationCap, Award, Sparkles, Globe } from 'lucide-react';
import { NationalitySelect } from './NationalitySelect';
import { WomenClubSelect } from './WomenClubSelect';
import { MaleClubSelect } from './MaleClubSelect';
import { calculateAgeFromBirthDate } from '../utils/birthdayAlerts';
import { formatDatePretty } from '../utils/contractAlerts';
import { formatCurrencyAmount } from '../utils/currency';
import { loadIfaClubs, lookupClubCategory } from '../data/ifaClubs';
import {
  estimatePlayerTrainingCompensation,
  resolvePlayerMarketValuation,
  hasCustomMarketValueOverride,
  formatIls,
  getDefaultNextTransferWindowDate,
  getSavedFemaleCpiPct,
  deriveFemaleSeasonsFromClubDates,
  evaluateFemaleMinorTransferEligibility,
  evaluateFemaleNationalTeamBonus,
  deriveParticipationTierFromPercentages,
  calculateExactAge,
  MALE_TRAINING_AGES,
  MALE_TRANSFER_TRIGGER_OPTIONS,
  FEMALE_AGE_BRACKETS,
  FEMALE_AGE_BRACKET_LABELS,
  FEMALE_PARTICIPATION_LABELS,
  FEMALE_TRANSFER_TRIGGER_OPTIONS,
  WOMEN_LEAGUE_LABELS
} from '../utils/trainingCompensation';

interface PlayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (player: Player) => void;
  playerToEdit?: Player | null;
  language?: Language;
  currency?: Currency;
  rosterType?: 'female' | 'male';
  agents?: AgentProfile[];
  nextTransferWindowDate?: string;
}

const POSITIONS: PlayerPosition[] = [
  'Goalkeeper (GK)',
  'Centre-Back (CB)',
  'Left-Back (LB)',
  'Right-Back (RB)',
  'Defensive Midfield (CDM)',
  'Central Midfield (CM)',
  'Attacking Midfield (CAM)',
  'Left Winger (LW)',
  'Right Winger (RW)',
  'Striker (ST)'
];

const STATUSES: PlayerStatus[] = [
  'Active',
  'Injured',
  'On Loan',
  'Free Agent',
  'Pending Renewal',
  'Negotiating',
  'Transferred',
  'Retired',
  'Left Agency'
];

const FEMALE_YOUTH_OPTIONS: YouthCategory[] = ['Senior', 'U19', 'U17', 'U15'];
const MALE_YOUTH_OPTIONS: YouthCategory[] = ['Senior', 'U19', 'U17', 'U16', 'U15', 'U14'];

const PRESET_AVATARS = [
  { label: 'Forward Portrait', url: '/src/assets/images/player_portrait_forward_1794074972306.jpg' },
  { label: 'Midfielder Portrait', url: '/src/assets/images/player_portrait_midfield_1794074972939.jpg' },
  { label: 'Defender Portrait', url: '/src/assets/images/player_portrait_defender_1794074973806.jpg' },
];

export const PlayerModal: React.FC<PlayerModalProps> = ({
  isOpen,
  onClose,
  onSave,
  playerToEdit,
  language = 'en',
  currency = 'EUR',
  rosterType = 'female',
  agents = DEFAULT_AGENTS,
  nextTransferWindowDate = getDefaultNextTransferWindowDate()
}) => {
  const t = TRANSLATIONS[language];
  const isMale = rosterType === 'male';
  const youthOptions = isMale ? MALE_YOUTH_OPTIONS : FEMALE_YOUTH_OPTIONS;
  const clubs = useMemo(() => loadIfaClubs(), []);
  const femaleCpiPct = useMemo(() => getSavedFemaleCpiPct(), []);
  const [name, setName] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [age, setAge] = useState<number>(isMale ? 17 : 22);
  const [birthDate, setBirthDate] = useState(isMale ? '2009-01-01' : '2004-01-01');
  const [nationality, setNationality] = useState(isMale ? 'Israel' : 'England');
  const [countryCode, setCountryCode] = useState(isMale ? 'IL' : 'GB');
  const [clubName, setClubName] = useState('');
  const [isOnLoan, setIsOnLoan] = useState(false);
  const [loanClubName, setLoanClubName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [league, setLeague] = useState(isMale ? 'Israeli Youth Premier League' : "Barclays Women's Super League");
  const [position, setPosition] = useState<PlayerPosition>('Central Midfield (CM)');
  const [youthCategory, setYouthCategory] = useState<YouthCategory>(isMale ? 'U17' : 'Senior');
  const [jerseyNumber, setJerseyNumber] = useState<number>(10);
  const [dominantFoot, setDominantFoot] = useState<'Right' | 'Left' | 'Both'>('Right');
  const [contractStartDate, setContractStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [joinedCurrentClubDate, setJoinedCurrentClubDate] = useState('');
  
  // Set default expiry to 1 year from now
  const defaultExpiry = new Date();
  defaultExpiry.setFullYear(defaultExpiry.getFullYear() + 1);
  const [contractExpiryDate, setContractExpiryDate] = useState(defaultExpiry.toISOString().split('T')[0]);

  const [status, setStatus] = useState<PlayerStatus>('Active');
  const [archiveReason, setArchiveReason] = useState('');
  const [archivedAt, setArchivedAt] = useState('');
  const [marketValue, setMarketValue] = useState('');
  const [marketValueManual, setMarketValueManual] = useState(false);
  const [agencyFeePct, setAgencyFeePct] = useState<number>(10);
  const [representationType, setRepresentationType] = useState<'Exclusive' | 'Co-representation' | 'Commercial Only'>('Exclusive');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [parentName, setParentName] = useState('');
  const [assignedAgent, setAssignedAgent] = useState(agents[0]?.name || 'Roy Shpitalnik');
  const [socialMediaUrl, setSocialMediaUrl] = useState('');
  const [videoHighlightsUrl, setVideoHighlightsUrl] = useState('https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4');
  const [notes, setNotes] = useState('');
  const [showFemaleRegPanel, setShowFemaleRegPanel] = useState(false);
  const [femaleRegData, setFemaleRegData] = useState<FemalePlayerRegulationData>({});
  const [showMaleRegPanel, setShowMaleRegPanel] = useState(false);
  const [maleRegData, setMaleRegData] = useState<MalePlayerRegulationData>({});

  useEffect(() => {
    if (playerToEdit) {
      const hasManualOverride = hasCustomMarketValueOverride(playerToEdit);
      setName(playerToEdit.name);
      setPhotoUrl(playerToEdit.photoUrl || '');
      setAge(playerToEdit.age);
      setBirthDate(playerToEdit.birthDate);
      setNationality(playerToEdit.nationality);
      setCountryCode(playerToEdit.countryCode);
      setClubName(playerToEdit.clubName);
      setIsOnLoan(Boolean(playerToEdit.isOnLoan));
      setLoanClubName(playerToEdit.loanClubName || '');
      setFormError(null);
      setLeague(playerToEdit.league);
      setPosition(playerToEdit.position);
      setYouthCategory(playerToEdit.youthCategory || (isMale ? 'U17' : 'Senior'));
      setJerseyNumber(playerToEdit.jerseyNumber);
      setDominantFoot(playerToEdit.dominantFoot);
      setContractStartDate(playerToEdit.contractStartDate);
      setJoinedCurrentClubDate(playerToEdit.joinedCurrentClubDate || '');
      setContractExpiryDate(playerToEdit.contractExpiryDate);
      setStatus(playerToEdit.status);
      setArchiveReason(playerToEdit.archiveReason || '');
      setArchivedAt(playerToEdit.archivedAt || '');
      setMarketValueManual(hasManualOverride);
      setMarketValue(hasManualOverride ? playerToEdit.marketValue : '');
      setAgencyFeePct(playerToEdit.agencyFeePct);
      setRepresentationType(playerToEdit.representationType);
      setContactEmail(playerToEdit.contactEmail || '');
      setContactPhone(playerToEdit.contactPhone || '');
      setParentName(playerToEdit.parentName || '');
      setAssignedAgent(playerToEdit.assignedAgent || '');
      setSocialMediaUrl(playerToEdit.socialMediaUrl || '');
      setVideoHighlightsUrl(playerToEdit.videoHighlightsUrl || '');
      setNotes(playerToEdit.notes || '');
      setFemaleRegData(playerToEdit.femaleRegData || {});
      setShowFemaleRegPanel(false);
      setMaleRegData(playerToEdit.maleRegData || {});
      setShowMaleRegPanel(false);
    } else {
      setName('');
      setPhotoUrl('');
      setAge(isMale ? 17 : 22);
      setBirthDate(isMale ? '2009-01-01' : '2004-01-01');
      setNationality(isMale ? 'Israel' : 'England');
      setCountryCode(isMale ? 'IL' : 'GB');
      setClubName('');
      setIsOnLoan(false);
      setLoanClubName('');
      setFormError(null);
      setLeague(isMale ? 'Israeli Youth Premier League' : "Barclays Women's Super League");
      setPosition('Central Midfield (CM)');
      setYouthCategory(isMale ? 'U17' : 'Senior');
      setJerseyNumber(10);
      setDominantFoot('Right');
      setContractStartDate(new Date().toISOString().split('T')[0]);
      setJoinedCurrentClubDate('');
      const nextYear = new Date();
      nextYear.setFullYear(nextYear.getFullYear() + 2);
      setContractExpiryDate(nextYear.toISOString().split('T')[0]);
      setStatus('Active');
      setArchiveReason('');
      setArchivedAt('');
      setMarketValueManual(false);
      setMarketValue('');
      setAgencyFeePct(10);
      setRepresentationType('Exclusive');
      setContactEmail('');
      setContactPhone('');
      setParentName('');
      setAssignedAgent(agents[0]?.name || 'Roy Shpitalnik');
      setSocialMediaUrl('');
      setVideoHighlightsUrl('https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4');
      setNotes('');
      setFemaleRegData({});
      setShowFemaleRegPanel(false);
      setMaleRegData({});
      setShowMaleRegPanel(false);
    }
  }, [playerToEdit, isOpen, isMale, agents]);

  const draftPlayerForValuation = useMemo<Player>(
    () => ({
      id: playerToEdit?.id || 'draft',
      name,
      photoUrl,
      age: Number(age) || 0,
      birthDate,
      nationality,
      countryCode,
      clubName,
      isOnLoan,
      loanClubName,
      league,
      position,
      youthCategory,
      jerseyNumber: Number(jerseyNumber) || 0,
      dominantFoot,
      contractStartDate,
      contractExpiryDate,
      joinedCurrentClubDate,
      status,
      marketValue,
      marketValueManual,
      agencyFeePct: Number(agencyFeePct) || 10,
      representationType,
      contactEmail,
      contactPhone,
      parentName,
      assignedAgent,
      socialMediaUrl,
      videoHighlightsUrl,
      notes,
      femaleRegData: !isMale ? femaleRegData : undefined,
      maleRegData: isMale ? maleRegData : undefined,
      createdAt: playerToEdit?.createdAt || new Date().toISOString()
    }),
    [
      playerToEdit,
      name,
      photoUrl,
      age,
      birthDate,
      nationality,
      countryCode,
      clubName,
      isOnLoan,
      loanClubName,
      league,
      position,
      youthCategory,
      jerseyNumber,
      dominantFoot,
      contractStartDate,
      contractExpiryDate,
      joinedCurrentClubDate,
      status,
      marketValue,
      marketValueManual,
      agencyFeePct,
      representationType,
      contactEmail,
      contactPhone,
      parentName,
      assignedAgent,
      socialMediaUrl,
      videoHighlightsUrl,
      notes,
      isMale,
      femaleRegData,
      maleRegData
    ]
  );

  const resolvedValuation = useMemo(
    () =>
      resolvePlayerMarketValuation(
        draftPlayerForValuation,
        rosterType,
        nextTransferWindowDate,
        currency,
        clubs,
        femaleCpiPct
      ),
    [draftPlayerForValuation, rosterType, nextTransferWindowDate, currency, clubs, femaleCpiPct]
  );

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !clubName.trim()) {
      setFormError(
        language === 'he'
          ? isOnLoan
            ? 'יש למלא שם מלא ומועדון אם.'
            : 'יש למלא שם מלא וקבוצה נוכחית.'
          : isOnLoan
          ? 'Please fill in the player name and parent club.'
          : 'Please fill in the player name and current club.'
      );
      return;
    }
    if (isOnLoan && !loanClubName.trim()) {
      setFormError(
        language === 'he'
          ? 'יש לבחור את המועדון אליו השחקן/ית מושאל/ת כעת.'
          : 'Please select the club the player is currently on loan with.'
      );
      return;
    }
    const isNowArchived = status === 'Retired' || status === 'Left Agency';
    if (isNowArchived && !archiveReason.trim()) {
      setFormError(
        language === 'he'
          ? 'יש לכתוב בקצרה מה קרה לפני סימון כפרישה או עזיבת הסוכנות.'
          : 'Please add a short note on what happened before marking as Retired or Left Agency.'
      );
      return;
    }
    setFormError(null);

    const wasPreviouslyArchived =
      playerToEdit?.status === 'Retired' || playerToEdit?.status === 'Left Agency';
    const todayIso = new Date().toISOString().split('T')[0];

    let nextNotes = notes.trim();
    if (wasPreviouslyArchived && !isNowArchived && playerToEdit) {
      const returnPrefix =
        language === 'he'
          ? `[חזר/ה לסוכנות ${todayIso}] ארכיון קודם (${playerToEdit.status}${playerToEdit.archivedAt ? `, ${playerToEdit.archivedAt}` : ''}): ${playerToEdit.archiveReason || 'ללא פירוט'}`
          : `[Returned to agency ${todayIso}] Previous archive (${playerToEdit.status}${playerToEdit.archivedAt ? `, ${playerToEdit.archivedAt}` : ''}): ${playerToEdit.archiveReason || 'No note'}`;
      nextNotes = (nextNotes ? `${returnPrefix}\n\n${nextNotes}` : returnPrefix).slice(0, 4096);
    }

    const useCustomValue =
      resolvedValuation.canCustomize && marketValueManual && Boolean(marketValue.trim());

    const savedPlayer: Player = {
      id: playerToEdit ? playerToEdit.id : `${isMale ? 'mply' : 'ply'}-${Date.now()}`,
      name: name.trim(),
      photoUrl,
      age: Number(age) || 20,
      birthDate,
      nationality: nationality.trim() || (isMale ? 'Israel' : 'England'),
      countryCode: countryCode.trim() || (isMale ? 'IL' : 'GB'),
      clubName: clubName.trim(),
      isOnLoan: isOnLoan ? true : false,
      loanClubName: isOnLoan && loanClubName.trim() ? loanClubName.trim() : '',
      league: league.trim() || 'Top Flight',
      position,
      youthCategory,
      jerseyNumber: Number(jerseyNumber) || 0,
      dominantFoot,
      contractStartDate,
      contractExpiryDate,
      joinedCurrentClubDate: joinedCurrentClubDate.trim() || undefined,
      status,
      archiveReason: isNowArchived ? archiveReason.trim().slice(0, 1024) : '',
      archivedAt: isNowArchived ? archivedAt.trim() || todayIso : '',
      previousStatus: isNowArchived
        ? wasPreviouslyArchived
          ? playerToEdit?.previousStatus || 'Active'
          : playerToEdit?.status || 'Active'
        : undefined,
      marketValue: useCustomValue ? marketValue.trim() : resolvedValuation.rawIlsString,
      marketValueManual: useCustomValue,
      agencyFeePct: Number(agencyFeePct) || 10,
      representationType,
      contactEmail: contactEmail.trim(),
      contactPhone: contactPhone.trim(),
      parentName: parentName.trim(),
      assignedAgent: assignedAgent.trim(),
      socialMediaUrl: socialMediaUrl.trim(),
      videoHighlightsUrl: videoHighlightsUrl.trim(),
      notes: nextNotes,
      secondaryPosition: playerToEdit?.secondaryPosition,
      goals: playerToEdit?.goals,
      assists: playerToEdit?.assists,
      goalInvolvementTarget: playerToEdit?.goalInvolvementTarget,
      trainingAgreement: playerToEdit?.trainingAgreement,
      femaleRegData: !isMale && Object.keys(femaleRegData).length > 0 ? femaleRegData : playerToEdit?.femaleRegData,
      maleRegData: isMale && Object.keys(maleRegData).length > 0 ? maleRegData : playerToEdit?.maleRegData,
      createdAt: playerToEdit ? playerToEdit.createdAt : new Date().toISOString().split('T')[0],
    };

    onSave(savedPlayer);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 my-8 overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {playerToEdit
                ? isMale
                  ? language === 'he'
                    ? 'עריכת תיק שחקן'
                    : 'Edit Male Player Representation Dossier'
                  : language === 'he'
                  ? 'עריכת תיק שחקנית'
                  : 'Edit Player Representation Dossier'
                : isMale
                ? language === 'he'
                  ? 'הוספת שחקן חדש לסגל בנים ונוער'
                  : 'Add New Male / Youth Player to Agency'
                : language === 'he'
                ? 'הוספת שחקנית חדשה לסוכנות'
                : 'Add New Female Player to Agency'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Maintain agency mandate dates, club contracts, and age tier ({isMale ? 'Senior, U19, U17, U16, U15, U14' : 'Senior, U19, U17, U15'}).
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {formError && (
            <div className="p-3 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Age Tier Selector */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-emerald-600" />
                <span>Player Age Category ({isMale ? 'Senior / U19 / U17 / U16 / U15 / U14' : 'Senior / U19 / U17 / U15'}) *</span>
              </label>
              <span className="text-[11px] text-slate-500">
                Categorize for academy & senior tracking
              </span>
            </div>

            <div className={`grid gap-2 ${isMale ? 'grid-cols-3 sm:grid-cols-6' : 'grid-cols-4'}`}>
              {youthOptions.map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setYouthCategory(cat)}
                  className={`py-2 px-3 text-xs font-bold rounded-lg border transition-all text-center ${
                    youthCategory === cat
                      ? `${getYouthBadgeColor(cat)} ring-2 ring-emerald-500 shadow-xs`
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Basic Info */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Player Identity & Club
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Full Player Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Lauren James"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                {isMale ? (
                  <MaleClubSelect
                    value={clubName}
                    onChange={(selectedClub, suggestedLeague) => {
                      setClubName(selectedClub);
                      setFormError(null);
                      if (suggestedLeague && !isOnLoan) {
                        setLeague(suggestedLeague);
                      }
                    }}
                    language={language}
                    label={
                      isOnLoan
                        ? language === 'he'
                          ? 'מועדון האם (בעל הכרטיס)'
                          : 'Parent Club (Holding Rights)'
                        : language === 'he'
                        ? 'קבוצה / מחלקת נוער נוכחית'
                        : 'Current Club / Youth Dept'
                    }
                    required
                  />
                ) : (
                  <WomenClubSelect
                    value={clubName}
                    onChange={(selectedClub, suggestedLeague) => {
                      setClubName(selectedClub);
                      setFormError(null);
                      if (suggestedLeague && !isOnLoan) {
                        setLeague(suggestedLeague);
                      }
                    }}
                    language={language}
                    label={
                      isOnLoan
                        ? language === 'he'
                          ? 'מועדון האם (בעל הכרטיס)'
                          : 'Parent Club (Holding Rights)'
                        : language === 'he'
                        ? 'קבוצה נוכחית'
                        : 'Current Club'
                    }
                    required
                  />
                )}
              </div>
            </div>

            {/* On Loan from Parent Club Option & Loan Club Selector */}
            <div className={`p-3.5 rounded-xl border transition-colors space-y-3 ${
              isOnLoan
                ? 'border-sky-300 dark:border-sky-800 bg-sky-50/60 dark:bg-sky-950/25'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30'
            }`}>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isOnLoan}
                  onChange={e => {
                    const checked = e.target.checked;
                    setIsOnLoan(checked);
                    setFormError(null);
                    if (checked && status === 'Active') {
                      setStatus('On Loan');
                    } else if (!checked && status === 'On Loan') {
                      setStatus('Active');
                    }
                  }}
                  className="mt-0.5 w-4 h-4 accent-sky-600 rounded shrink-0 cursor-pointer"
                />
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {language === 'he'
                      ? isMale
                        ? 'השחקן מושאל ממועדון האם'
                        : 'השחקנית מושאלת ממועדון האם'
                      : t.onLoanFromParentClub}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {language === 'he'
                      ? 'סמן/י אם השחקן/ית שייך/ת למועדון האם ומשחק/ת כעת בהשאלה במועדון אחר. חישוב דמי ההשבחה יתבצע אך ורק לפי מועדון האם.'
                      : 'Check if currently on loan from parent club. Training compensation will be calculated using the parent club algorithm only.'}
                  </p>
                </div>
              </label>

              {isOnLoan && (
                <div className="pt-1 border-t border-sky-200/80 dark:border-sky-800/60">
                  {isMale ? (
                    <MaleClubSelect
                      value={loanClubName}
                      onChange={(selectedLoanClub, suggestedLeague) => {
                        setLoanClubName(selectedLoanClub);
                        setFormError(null);
                        if (suggestedLeague) {
                          setLeague(suggestedLeague);
                        }
                      }}
                      language={language}
                      label={language === 'he' ? 'המועדון אליו השחקן מושאל כעת' : t.loanClubLabel}
                      required
                    />
                  ) : (
                    <WomenClubSelect
                      value={loanClubName}
                      onChange={(selectedLoanClub, suggestedLeague) => {
                        setLoanClubName(selectedLoanClub);
                        setFormError(null);
                        if (suggestedLeague) {
                          setLeague(suggestedLeague);
                        }
                      }}
                      language={language}
                      label={language === 'he' ? 'המועדון אליו השחקנית מושאלת כעת' : t.loanClubLabel}
                      required
                    />
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'he' ? 'ליגה' : 'League'}
                </label>
                <input
                  type="text"
                  placeholder={isMale ? 'e.g. Israeli Youth Premier League' : 'e.g. WSL, NWSL, Liga F'}
                  value={league}
                  onChange={e => setLeague(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{t.joinedCurrentClub}</span>
                </label>
                <input
                  type="date"
                  max={new Date().toISOString().split('T')[0]}
                  value={joinedCurrentClubDate}
                  onChange={e => setJoinedCurrentClubDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono-tabular"
                />
                {isOnLoan && (
                  <p className="text-[10px] text-sky-700 dark:text-sky-300 mt-1 leading-snug">
                    {language === 'he'
                      ? 'תאריך הצטרפות למועדון האם (לצורך חישוב דמי ההשבחה)'
                      : 'Date joined Parent Club (used for training compensation)'}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'he' ? 'עמדה *' : 'Playing Position *'}
                </label>
                <select
                  value={position}
                  onChange={e => setPosition(e.target.value as PlayerPosition)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  {POSITIONS.map(pos => (
                    <option key={pos} value={pos}>{pos}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'he' ? 'מספר חולצה' : 'Jersey #'}
                </label>
                <input
                  type="number"
                  min="1"
                  max="99"
                  value={jerseyNumber}
                  onChange={e => setJerseyNumber(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Birthday Date Field */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                  <Cake className="w-3.5 h-3.5 text-pink-500" />
                  <span>Birthday (Date of Birth) *</span>
                </label>
                <input
                  type="date"
                  required
                  max={new Date().toISOString().split('T')[0]}
                  value={birthDate}
                  onChange={e => {
                    const newDate = e.target.value;
                    setBirthDate(newDate);
                    if (newDate) {
                      const computedAge = calculateAgeFromBirthDate(newDate);
                      setAge(computedAge);
                      // Auto suggest youth category based on age
                      if (isMale && computedAge <= 14) setYouthCategory('U14');
                      else if (computedAge <= 15) setYouthCategory('U15');
                      else if (isMale && computedAge === 16) setYouthCategory('U16');
                      else if (computedAge <= 17) setYouthCategory('U17');
                      else if (computedAge <= 19) setYouthCategory('U19');
                      else setYouthCategory('Senior');
                    }
                  }}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono-tabular"
                />
              </div>

              {/* Age Field (Auto-calculated, with manual override) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Current Age (Years) *
                </label>
                <input
                  type="number"
                  min="11"
                  max="45"
                  value={age}
                  onChange={e => {
                    const val = Number(e.target.value);
                    setAge(val);
                    if (isMale && val <= 14 && youthCategory === 'Senior') setYouthCategory('U14');
                    else if (val <= 15 && youthCategory === 'Senior') setYouthCategory('U15');
                    else if (isMale && val === 16 && youthCategory === 'Senior') setYouthCategory('U16');
                    else if (val <= 17 && val > 15 && youthCategory === 'Senior') setYouthCategory('U17');
                    else if (val <= 19 && val > 17 && youthCategory === 'Senior') setYouthCategory('U19');
                  }}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-emerald-600 dark:text-emerald-400 font-mono-tabular"
                />
              </div>

              {/* Nationality Dropdown */}
              <div>
                <NationalitySelect
                  value={nationality}
                  countryCode={countryCode}
                  onChange={(selectedName, selectedCode) => {
                    setNationality(selectedName);
                    setCountryCode(selectedCode);
                  }}
                  language={language}
                  label="Nationality"
                />
              </div>

              {/* Dominant Foot */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Dominant Foot
                </label>
                <select
                  value={dominantFoot}
                  onChange={e => setDominantFoot(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="Right">Right</option>
                  <option value="Left">Left</option>
                  <option value="Both">Both (Ambidextrous)</option>
                </select>
              </div>
            </div>

            {/* Player Contact, Accompanying Parent & Assigned Agent */}
            <div className="p-4 rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>
                    {language === 'he'
                      ? 'פרטי קשר, הורה מלווה, סוכן ורשת חברתית'
                      : 'Player Contact, Parent, Agent & Social Media'}
                  </span>
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{t.playerPhone}</span>
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    placeholder="+972 50-000-0000"
                    value={contactPhone}
                    onChange={e => setContactPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono-tabular"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{t.accompanyingParentName}</span>
                  </label>
                  <input
                    type="text"
                    placeholder={language === 'he' ? 'שם מלא של ההורה המלווה' : 'Parent / Guardian full name'}
                    value={parentName}
                    onChange={e => setParentName(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{t.assignedAgent}</span>
                  </label>
                  <select
                    value={assignedAgent}
                    onChange={e => setAssignedAgent(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                  >
                    <option value="">{t.unassigned}</option>
                    {agents.map(ag => (
                      <option key={ag.id} value={ag.name}>
                        {ag.name}
                      </option>
                    ))}
                  </select>
                  {(() => {
                    const selectedAgentObj = findAgentProfile(agents, assignedAgent);
                    if (!selectedAgentObj || !selectedAgentObj.phone) return null;
                    return (
                      <div className="text-[10px] text-emerald-700 dark:text-emerald-400 mt-1 truncate font-mono-tabular">
                        {selectedAgentObj.phone}
                      </div>
                    );
                  })()}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{t.socialMediaProfile}</span>
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    placeholder="https://instagram.com/username"
                    value={socialMediaUrl}
                    onChange={e => setSocialMediaUrl(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Contract with Agency Dates (CRITICAL REQUIREMENT) */}
          <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">
                Agency Representation Agreement & Expiration
              </h3>
              <span className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                Powers automated 1-month alerts
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Contract Start Date
                </label>
                <input
                  type="date"
                  value={contractStartDate}
                  onChange={e => setContractStartDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono-tabular"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-amber-900 dark:text-amber-300 mb-1">
                  Contract Expiration Date *
                </label>
                <input
                  type="date"
                  required
                  value={contractExpiryDate}
                  onChange={e => setContractExpiryDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border-2 border-amber-400 dark:border-amber-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono-tabular font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Player Status *
                </label>
                <select
                  value={status}
                  onChange={e => {
                    const nextStatus = e.target.value as PlayerStatus;
                    setStatus(nextStatus);
                    if (nextStatus === 'On Loan') {
                      setIsOnLoan(true);
                    }
                    if ((nextStatus === 'Retired' || nextStatus === 'Left Agency') && !archivedAt) {
                      setArchivedAt(new Date().toISOString().split('T')[0]);
                    }
                    setFormError(null);
                  }}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                >
                  {STATUSES.map(st => {
                    const statusLabelMap = isMale ? MALE_STATUS_TRANSLATIONS[language] : STATUS_TRANSLATIONS[language];
                    return (
                      <option key={st} value={st}>
                        {statusLabelMap[st] || st}
                      </option>
                    );
                  })}
                </select>
                {status === 'Injured' && (
                  <p className="mt-1 text-[10px] font-medium text-rose-600 dark:text-rose-400">
                    {language === 'he'
                      ? 'השחקן/ית לא יוצג/תוצג במרכז המשחקים בזמן פציעה'
                      : 'Hidden from Match Center while marked as injured'}
                  </p>
                )}
                {(status === 'Retired' || status === 'Left Agency') && (
                  <div className="mt-2.5 p-3 rounded-xl border border-amber-300/80 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 space-y-2.5">
                    <p className="text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                      {language === 'he'
                        ? 'השחקן/ית יוסתר/תוסתר מרשימת הסגל הפעיל ויישמר/תישמר בארכיון למקרה של חזרה לסוכנות.'
                        : 'Hidden from the active roster and saved in the Archive in case they return to the agency.'}
                    </p>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'he' ? 'תאריך עזיבה / פרישה' : 'Exit / Retirement Date'}
                      </label>
                      <input
                        type="date"
                        value={archivedAt}
                        onChange={e => setArchivedAt(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono-tabular"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300">
                          {language === 'he' ? 'מה קרה? (סיבה והערות) *' : 'What happened? (Reason & Notes) *'}
                        </label>
                        <span className="text-[10px] font-mono-tabular text-slate-400">
                          {archiveReason.length}/1024
                        </span>
                      </div>
                      <textarea
                        rows={3}
                        maxLength={1024}
                        value={archiveReason}
                        onChange={e => {
                          setArchiveReason(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        placeholder={
                          status === 'Retired'
                            ? language === 'he'
                              ? 'לדוגמה: פרשה עקב פציעה / לימודים / החלטה אישית...'
                              : 'e.g. Retired due to injury / studies / personal decision...'
                            : language === 'he'
                            ? 'לדוגמה: עבר/ה לסוכן אחר, סיום ייצוג בהסכמה הדדית...'
                            : 'e.g. Signed with another agency, mutual exit...'
                        }
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white resize-none focus:outline-hidden focus:ring-2 focus:ring-amber-500/50"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Market Valuation
                  </label>
                  {resolvedValuation.canCustomize && marketValueManual && (
                    <button
                      type="button"
                      onClick={() => {
                        setMarketValueManual(false);
                        setMarketValue('');
                      }}
                      className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      {language === 'he' ? 'אפס להערכת דמי השבחה' : 'Reset to Auto'}
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  placeholder={resolvedValuation.displayValue}
                  value={
                    !resolvedValuation.canCustomize || !marketValueManual
                      ? resolvedValuation.displayValue
                      : marketValue
                  }
                  disabled={!resolvedValuation.canCustomize}
                  readOnly={!resolvedValuation.canCustomize}
                  onChange={e => {
                    if (!resolvedValuation.canCustomize) return;
                    setMarketValueManual(true);
                    setMarketValue(e.target.value);
                  }}
                  className={`w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 font-mono-tabular ${
                    resolvedValuation.canCustomize
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                      : 'bg-slate-100 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 cursor-not-allowed'
                  }`}
                />
                <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                  {!resolvedValuation.canCustomize
                    ? language === 'he'
                      ? 'אוטומטי מדמי השבחה (ניתן לשינוי ידני רק מעל גיל 17)'
                      : 'Auto-synced to Est. Training Compensation (editable only over age 17)'
                    : marketValueManual
                    ? language === 'he'
                      ? 'ערך מותאם אישית (מעל גיל 17)'
                      : 'Custom valuation (over age 17)'
                    : language === 'he'
                    ? 'ברירת מחדל מדמי השבחה — ניתן לשנות מעל גיל 17'
                    : 'Defaulting to Est. Training Compensation — editable (over 17)'}
                </div>
                {(() => {
                  const liveEstimate = resolvedValuation.compEst;
                  return (
                    <div className="mt-1.5 px-2.5 py-1.5 rounded-md bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 text-[11px] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                          <Calculator className="w-3 h-3 shrink-0" />
                          <span className="truncate">{t.estTrainingCompensation}:</span>
                        </span>
                        {liveEstimate.status === 'calculated' ? (
                          <>
                            <div className="font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">
                              {formatCurrencyAmount(liveEstimate.amountIls, 'ILS', currency)}
                              {currency !== 'ILS' && (
                                <span className="text-[10px] font-normal text-slate-500 ml-1 rtl:ml-0 rtl:mr-1">
                                  ({formatIls(liveEstimate.amountIls)})
                                </span>
                              )}
                            </div>
                            {!liveEstimate.isEligible && liveEstimate.reason && (
                              <div className="text-[10px] text-amber-700 dark:text-amber-400 leading-snug mt-0.5">
                                {liveEstimate.reason}
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="text-[10px] text-amber-600 dark:text-amber-400">
                            {t.missingJoinedClubForComp}
                          </div>
                        )}
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {t.estimatedAsOf.replace('{date}', formatDatePretty(liveEstimate.targetDate))}
                        </div>
                        {isOnLoan && clubName.trim() && (
                          <div className="text-[10px] font-semibold text-sky-700 dark:text-sky-300 mt-0.5 truncate">
                            {t.calculatedWithParentClubOnly}: {clubName.trim()}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Agency Fee %
                </label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={agencyFeePct}
                  onChange={e => setAgencyFeePct(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono-tabular"
                />
              </div>
            </div>
          </div>

          {/* IFA Sept 2026 Female Regulations Profile (Female Roster Only) */}
          {!isMale && (() => {
            const isHe = language === 'he';
            const minorEval = evaluateFemaleMinorTransferEligibility({
              birthDate,
              exactAge: age,
              targetDate: nextTransferWindowDate,
              hasTrainingAgreement: femaleRegData.hasTrainingAgreement,
              trainingAgreementStartDate: femaleRegData.trainingAgreementStartDate,
              trainingAgreementExpiryDate: femaleRegData.trainingAgreementExpiryDate,
              noticeSubmittedDate: femaleRegData.noticeSubmittedDate,
              secondHalfStartDate: femaleRegData.secondHalfStartDate,
              midSeasonPrimaryMinutesPct: femaleRegData.midSeasonPrimaryMinutesPct,
              midSeasonSecondaryMinutesPct: femaleRegData.midSeasonSecondaryMinutesPct
            });
            const ntEval = evaluateFemaleNationalTeamBonus({
              seniorNtMatchesLast2Yrs: femaleRegData.seniorNtMatchesLast2Yrs,
              seniorNtMatchesCareer: femaleRegData.seniorNtMatchesCareer,
              youthNtMatchesLast2Yrs: femaleRegData.youthNtMatchesLast2Yrs
            });
            const loans = femaleRegData.loanPeriods || [];
            const seasons = femaleRegData.seasonHistory || [];

            const handleAutoPopulateSeasons = () => {
              if (!birthDate || !joinedCurrentClubDate) return;
              const derived = deriveFemaleSeasonsFromClubDates({
                birthDate,
                joinedCurrentClubDate,
                targetDate: nextTransferWindowDate,
                loanPeriods: loans
              });
              setFemaleRegData(prev => ({
                ...prev,
                seasonHistory: derived.seasons
              }));
            };

            return (
              <div
                dir={isHe ? 'rtl' : 'ltr'}
                className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/30 dark:bg-emerald-950/15 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setShowFemaleRegPanel(prev => !prev)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left rtl:text-right hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 transition-colors"
                >
                  <div>
                    <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        {isHe
                          ? 'פרופיל תקנון נשים (ספט׳ 2026) — הסכם הכשרה, השאלות, דקות והיסטוריית עונות'
                          : 'IFA Female Regulations (Sep 2026) — Training Agreement, Loans, Minutes & Seasons'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {minorEval.isMinor
                        ? isHe
                          ? `קטינה (${minorEval.ageAtTarget ?? age}) · ${minorEval.badgeLabelHe}`
                          : `Minor (${minorEval.ageAtTarget ?? age}) · ${minorEval.badgeLabelEn}`
                        : isHe
                        ? `בוגרת (${minorEval.ageAtTarget ?? age}+) · ${seasons.length} עונות מוזנות · בונוס נבחרת +${ntEval.bonusPct}%`
                        : `Adult (${minorEval.ageAtTarget ?? age}+) · ${seasons.length} seasons logged · NT bonus +${ntEval.bonusPct}%`}
                    </div>
                  </div>
                  {showFemaleRegPanel ? (
                    <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                </button>

                {showFemaleRegPanel && (
                  <div className="p-4 pt-3 border-t border-emerald-200/70 dark:border-emerald-900/50 space-y-4 text-xs">
                    {/* Training Agreement & Trigger */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <label className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(femaleRegData.hasTrainingAgreement)}
                            onChange={e =>
                              setFemaleRegData(prev => ({
                                ...prev,
                                hasTrainingAgreement: e.target.checked
                              }))
                            }
                            className="w-4 h-4 accent-emerald-600 rounded"
                          />
                          <span>
                            {isHe
                              ? 'קיים הסכם הכשרה (חוסם עזיבה חד-צדדית; מקסימום 3 שנים לקטינה <18)'
                              : 'Active Training Agreement (הסכם הכשרה — max 3 yrs if <18)'}
                          </span>
                        </label>

                        {femaleRegData.hasTrainingAgreement && (
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                                {isHe ? 'תחילת הסכם' : 'Agreement Start'}
                              </label>
                              <input
                                type="date"
                                value={femaleRegData.trainingAgreementStartDate || ''}
                                onChange={e =>
                                  setFemaleRegData(prev => ({
                                    ...prev,
                                    trainingAgreementStartDate: e.target.value || undefined
                                  }))
                                }
                                className="w-full px-2 py-1.5 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                                {isHe ? 'תאריך סיום הסכם' : 'Agreement Expiry'}
                              </label>
                              <input
                                type="date"
                                value={femaleRegData.trainingAgreementExpiryDate || ''}
                                onChange={e =>
                                  setFemaleRegData(prev => ({
                                    ...prev,
                                    trainingAgreementExpiryDate: e.target.value || undefined
                                  }))
                                }
                                className="w-full px-2 py-1.5 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                              />
                            </div>
                          </div>
                        )}

                        {minorEval.trainingAgreementOver3YearsWarning && (
                          <div className="p-2 rounded border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 text-[11px] flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {isHe
                                ? 'חריגה: מקסימום הסכם לשחקנית מתחת לגיל 18 הוא 3 שנים.'
                                : 'Max Training Agreement length under age 18 is 3 years.'}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                            {isHe ? 'עילת העברה / תרחיש' : 'Transfer Trigger / Scenario'}
                          </label>
                          <select
                            value={femaleRegData.transferTrigger || 'UNILATERAL_NOTICE'}
                            onChange={e =>
                              setFemaleRegData(prev => ({
                                ...prev,
                                transferTrigger: e.target.value as FemaleTransferTrigger
                              }))
                            }
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          >
                            {FEMALE_TRANSFER_TRIGGER_OPTIONS.map(opt => (
                              <option key={opt.value} value={opt.value}>
                                {isHe ? opt.labelHe : opt.labelEn}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              {isHe ? 'מועד הודעת עזיבה' : 'Notice Date'}
                            </label>
                            <input
                              type="date"
                              value={femaleRegData.noticeSubmittedDate || ''}
                              onChange={e =>
                                setFemaleRegData(prev => ({
                                  ...prev,
                                  noticeSubmittedDate: e.target.value || undefined
                                }))
                              }
                              className="w-full px-2 py-1.5 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              {isHe ? 'תחילת מחצית שנייה' : '2nd Half Start Date'}
                            </label>
                            <input
                              type="date"
                              value={femaleRegData.secondHalfStartDate || ''}
                              onChange={e =>
                                setFemaleRegData(prev => ({
                                  ...prev,
                                  secondHalfStartDate: e.target.value || undefined
                                }))
                              }
                              className="w-full px-2 py-1.5 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Minutes Played % (Primary vs Secondary separately) */}
                    <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {isHe
                            ? `דקות משחק רשמיות (ליגה + גביע המדינה, בנפרד לראשית/משנית — סף ${minorEval.isMinor ? '25% ב-30 משחקים אחרונים' : '20% ב-2 עונות קודמות'})`
                            : `Official Minutes % (League + State Cup, Primary vs Secondary separately — ${minorEval.isMinor ? '25% last 30 games' : '20% last 2 seasons'})`}
                        </span>
                        <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(femaleRegData.clubLacksMinutesRecords)}
                            onChange={e =>
                              setFemaleRegData(prev => ({
                                ...prev,
                                clubLacksMinutesRecords: e.target.checked
                              }))
                            }
                            className="accent-emerald-600 rounded"
                          />
                          <span>
                            {isHe
                              ? 'אין נתוני דקות בהתאחדות (השתמש ב-% הופעות)'
                              : 'No IFA minutes records (use match %)'}
                          </span>
                        </label>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                            {femaleRegData.clubLacksMinutesRecords
                              ? isHe
                                ? '% הופעות — קבוצה ראשית'
                                : 'Primary Team App. %'
                              : isHe
                              ? '% דקות — קבוצה ראשית'
                              : 'Primary Team Min %'}
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            placeholder="e.g. 65"
                            value={
                              femaleRegData.clubLacksMinutesRecords
                                ? femaleRegData.primaryTeamAppearancesPct ?? ''
                                : femaleRegData.primaryTeamMinutesPct ?? ''
                            }
                            onChange={e => {
                              const v = e.target.value === '' ? undefined : Number(e.target.value);
                              setFemaleRegData(prev =>
                                prev.clubLacksMinutesRecords
                                  ? { ...prev, primaryTeamAppearancesPct: v }
                                  : { ...prev, primaryTeamMinutesPct: v }
                              );
                            }}
                            className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                            {femaleRegData.clubLacksMinutesRecords
                              ? isHe
                                ? '% הופעות — קבוצה משנית'
                                : 'Secondary Team App. %'
                              : isHe
                              ? '% דקות — קבוצה משנית'
                              : 'Secondary Team Min %'}
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            placeholder="0 / N/A"
                            value={
                              femaleRegData.clubLacksMinutesRecords
                                ? femaleRegData.secondaryTeamAppearancesPct ?? ''
                                : femaleRegData.secondaryTeamMinutesPct ?? ''
                            }
                            onChange={e => {
                              const v = e.target.value === '' ? undefined : Number(e.target.value);
                              setFemaleRegData(prev =>
                                prev.clubLacksMinutesRecords
                                  ? { ...prev, secondaryTeamAppearancesPct: v }
                                  : { ...prev, secondaryTeamMinutesPct: v }
                              );
                            }}
                            className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                        </div>

                        {minorEval.isMinor && (
                          <>
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                                {isHe ? 'חצי עונה א׳ % דקות (ראשית)' : 'Mid-Season Primary %'}
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                placeholder="<25% exception"
                                value={femaleRegData.midSeasonPrimaryMinutesPct ?? ''}
                                onChange={e =>
                                  setFemaleRegData(prev => ({
                                    ...prev,
                                    midSeasonPrimaryMinutesPct:
                                      e.target.value === '' ? undefined : Number(e.target.value)
                                  }))
                                }
                                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                                {isHe ? 'חצי עונה א׳ % דקות (משנית)' : 'Mid-Season Secondary %'}
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                placeholder="<25% exception"
                                value={femaleRegData.midSeasonSecondaryMinutesPct ?? ''}
                                onChange={e =>
                                  setFemaleRegData(prev => ({
                                    ...prev,
                                    midSeasonSecondaryMinutesPct:
                                      e.target.value === '' ? undefined : Number(e.target.value)
                                  }))
                                }
                                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                              />
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Loan History */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {isHe
                            ? 'היסטוריית השאלות למועדונים אחרים (מוחרגות מספירת העונות ומדמי השבחה)'
                            : 'Loan History Away from Club (Excluded from seasons & compensation)'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setFemaleRegData(prev => ({
                              ...prev,
                              loanPeriods: [
                                ...(prev.loanPeriods || []),
                                {
                                  id: `flp-${Date.now()}`,
                                  clubName: '',
                                  startDate: '2024-07-01',
                                  endDate: '2025-05-31'
                                }
                              ]
                            }))
                          }
                          className="px-2 py-1 text-[11px] font-bold rounded bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{isHe ? 'הוסף השאלה' : 'Add Loan'}</span>
                        </button>
                      </div>

                      <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(femaleRegData.isLoanClubOnly)}
                          onChange={e =>
                            setFemaleRegData(prev => ({
                              ...prev,
                              isLoanClubOnly: e.target.checked
                            }))
                          }
                          className="accent-emerald-600 rounded"
                        />
                        <span>
                          {isHe
                            ? 'המועדון הנוכחי הוא מועדון השאלה בלבד (זכאי ל-0 ₪)'
                            : 'Current club is a loan club only (entitled to 0 ₪)'}
                        </span>
                      </label>

                      {loans.map(lp => (
                        <div key={lp.id} className="grid grid-cols-12 gap-2 items-center">
                          <input
                            type="text"
                            placeholder={isHe ? 'קבוצת השאלה' : 'Loan club'}
                            value={lp.clubName || ''}
                            onChange={e =>
                              setFemaleRegData(prev => ({
                                ...prev,
                                loanPeriods: (prev.loanPeriods || []).map(x =>
                                  x.id === lp.id ? { ...x, clubName: e.target.value } : x
                                )
                              }))
                            }
                            className="col-span-4 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                          <input
                            type="date"
                            value={lp.startDate}
                            onChange={e =>
                              setFemaleRegData(prev => ({
                                ...prev,
                                loanPeriods: (prev.loanPeriods || []).map(x =>
                                  x.id === lp.id ? { ...x, startDate: e.target.value } : x
                                )
                              }))
                            }
                            className="col-span-3 px-2 py-1 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                          <input
                            type="date"
                            value={lp.endDate}
                            onChange={e =>
                              setFemaleRegData(prev => ({
                                ...prev,
                                loanPeriods: (prev.loanPeriods || []).map(x =>
                                  x.id === lp.id ? { ...x, endDate: e.target.value } : x
                                )
                              }))
                            }
                            className="col-span-4 px-2 py-1 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setFemaleRegData(prev => ({
                                ...prev,
                                loanPeriods: (prev.loanPeriods || []).filter(x => x.id !== lp.id)
                              }))
                            }
                            className="col-span-1 p-1 text-slate-400 hover:text-rose-600 justify-self-end"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Per-Season Training History (Age 12+, >5 months, Appearance %) */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {isHe
                            ? 'היסטוריית עונות אימון (מגיל 12+, מעל 5 חודשים, % הופעות)'
                            : 'Per-Season Training History (Age 12+, >5m, Match Appearance %)'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleAutoPopulateSeasons}
                            disabled={!birthDate || !joinedCurrentClubDate}
                            className="px-2 py-1 text-[11px] font-bold rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 disabled:opacity-40 flex items-center gap-1"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>{isHe ? 'מלא עונות אוטומטית' : 'Auto-Populate Seasons'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setFemaleRegData(prev => ({
                                ...prev,
                                seasonHistory: [
                                  ...(prev.seasonHistory || []),
                                  {
                                    id: `fsh-${Date.now()}`,
                                    seasonLabel: '2025/26',
                                    ageBracket: '16-17',
                                    overFiveMonths: true,
                                    isLoanSeason: false,
                                    participationTier: 'OVER_50'
                                  }
                                ]
                              }))
                            }
                            className="px-2 py-1 text-[11px] font-bold rounded bg-emerald-700 hover:bg-emerald-800 text-white flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3" />
                            <span>{isHe ? 'הוסף עונה' : 'Add Season'}</span>
                          </button>
                        </div>
                      </div>

                      {seasons.length === 0 ? (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {isHe
                            ? 'טרם הוזנו עונות מפורטות — באין פירוט, המחשבון מעריך עונות אוטומטית מתאריך ההצטרפות למועדון.'
                            : 'No custom season rows saved yet — estimator derives seasons automatically from Joined Club date.'}
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {seasons.map(s => (
                            <div
                              key={s.id}
                              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 grid grid-cols-12 gap-2 items-center"
                            >
                              <input
                                type="text"
                                value={s.seasonLabel}
                                placeholder="2024/25"
                                onChange={e =>
                                  setFemaleRegData(prev => ({
                                    ...prev,
                                    seasonHistory: (prev.seasonHistory || []).map(x =>
                                      x.id === s.id ? { ...x, seasonLabel: e.target.value } : x
                                    )
                                  }))
                                }
                                className="col-span-2 px-2 py-1 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                              />
                              <select
                                value={s.ageBracket}
                                onChange={e =>
                                  setFemaleRegData(prev => ({
                                    ...prev,
                                    seasonHistory: (prev.seasonHistory || []).map(x =>
                                      x.id === s.id
                                        ? { ...x, ageBracket: e.target.value as FemaleAgeBracket }
                                        : x
                                    )
                                  }))
                                }
                                className="col-span-3 px-1.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                              >
                                {FEMALE_AGE_BRACKETS.map(b => (
                                  <option key={b} value={b}>
                                    {FEMALE_AGE_BRACKET_LABELS[b]}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={s.participationTier}
                                onChange={e =>
                                  setFemaleRegData(prev => ({
                                    ...prev,
                                    seasonHistory: (prev.seasonHistory || []).map(x =>
                                      x.id === s.id
                                        ? {
                                            ...x,
                                            participationTier: e.target.value as FemaleParticipationTier,
                                            primaryTeamAppearancePct: undefined,
                                            secondaryTeamAppearancePct: undefined
                                          }
                                        : x
                                    )
                                  }))
                                }
                                className="col-span-3 px-1.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                              >
                                <option value="UNDER_20">{FEMALE_PARTICIPATION_LABELS.UNDER_20}</option>
                                <option value="BETWEEN_20_50">{FEMALE_PARTICIPATION_LABELS.BETWEEN_20_50}</option>
                                <option value="OVER_50">{FEMALE_PARTICIPATION_LABELS.OVER_50}</option>
                              </select>
                              <label className="col-span-2 flex items-center gap-1 text-[10px] text-slate-700 dark:text-slate-300 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={s.overFiveMonths}
                                  onChange={e =>
                                    setFemaleRegData(prev => ({
                                      ...prev,
                                      seasonHistory: (prev.seasonHistory || []).map(x =>
                                        x.id === s.id ? { ...x, overFiveMonths: e.target.checked } : x
                                      )
                                    }))
                                  }
                                  className="accent-emerald-600"
                                />
                                <span>{isHe ? '>5 חו׳' : '>5m'}</span>
                              </label>
                              <label className="col-span-1 flex items-center gap-1 text-[10px] text-slate-500 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(s.isLoanSeason)}
                                  onChange={e =>
                                    setFemaleRegData(prev => ({
                                      ...prev,
                                      seasonHistory: (prev.seasonHistory || []).map(x =>
                                        x.id === s.id ? { ...x, isLoanSeason: e.target.checked } : x
                                      )
                                    }))
                                  }
                                  className="accent-amber-600"
                                />
                                <span>{isHe ? 'השא׳' : 'Loan'}</span>
                              </label>
                              <button
                                type="button"
                                onClick={() =>
                                  setFemaleRegData(prev => ({
                                    ...prev,
                                    seasonHistory: (prev.seasonHistory || []).filter(x => x.id !== s.id)
                                  }))
                                }
                                className="col-span-1 p-1 text-slate-400 hover:text-rose-600 justify-self-end"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Academy, National Team & Destination League Tier */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-emerald-200/70 dark:border-emerald-900/50">
                      <div className="space-y-2">
                        <label className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(femaleRegData.isAcademySquad)}
                            onChange={e =>
                              setFemaleRegData(prev => ({
                                ...prev,
                                isAcademySquad: e.target.checked
                              }))
                            }
                            className="w-4 h-4 accent-emerald-600 rounded"
                          />
                          <GraduationCap className="w-3.5 h-3.5 text-emerald-600" />
                          <span>
                            {isHe
                              ? 'סגל האקדמיה לכדורגל של ההתאחדות (+10,000 ₪)'
                              : 'IFA Academy Squad Member (+10,000 ₪)'}
                          </span>
                        </label>

                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                            {isHe ? 'ליגת קבוצת יעד (רלוונטי מעל גיל 24)' : 'Destination Club Tier (Age >24)'}
                          </label>
                          <select
                            value={femaleRegData.destinationLeagueTier || 'TOP'}
                            onChange={e =>
                              setFemaleRegData(prev => ({
                                ...prev,
                                destinationLeagueTier: e.target.value as WomenLeagueTier
                              }))
                            }
                            className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          >
                            <option value="TOP">{WOMEN_LEAGUE_LABELS.TOP}</option>
                            <option value="SECOND">{WOMEN_LEAGUE_LABELS.SECOND}</option>
                            <option value="THIRD_FOURTH">{WOMEN_LEAGUE_LABELS.THIRD_FOURTH}</option>
                          </select>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                          <Award className="w-3.5 h-3.5 text-emerald-600" />
                          <span>
                            {isHe
                              ? `הופעות נבחרת (${ntEval.bonusPct > 0 ? `+${ntEval.bonusPct}%` : '0%'})`
                              : `National Team Matches (${ntEval.bonusPct > 0 ? `+${ntEval.bonusPct}%` : '0%'})`}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[10px] text-slate-500 mb-0.5">
                              {isHe ? 'בוגרת (2 שנ׳)' : 'Senior (2yr)'}
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={femaleRegData.seniorNtMatchesLast2Yrs ?? 0}
                              onChange={e =>
                                setFemaleRegData(prev => ({
                                  ...prev,
                                  seniorNtMatchesLast2Yrs: Number(e.target.value) || 0
                                }))
                              }
                              className="w-full px-2 py-1 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-500 mb-0.5">
                              {isHe ? 'בוגרת (קריירה)' : 'Senior (Career)'}
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={femaleRegData.seniorNtMatchesCareer ?? 0}
                              onChange={e =>
                                setFemaleRegData(prev => ({
                                  ...prev,
                                  seniorNtMatchesCareer: Number(e.target.value) || 0
                                }))
                              }
                              className="w-full px-2 py-1 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-500 mb-0.5">
                              {isHe ? 'צעירה (2 שנ׳)' : 'Youth (2yr)'}
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={femaleRegData.youthNtMatchesLast2Yrs ?? 0}
                              onChange={e =>
                                setFemaleRegData(prev => ({
                                  ...prev,
                                  youthNtMatchesLast2Yrs: Number(e.target.value) || 0
                                }))
                              }
                              className="w-full px-2 py-1 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* IFA August 2026 Male Minors (<17) Regulations Profile (Male Roster Only) */}
          {isMale && (() => {
            const isHe = language === 'he';
            const ageAtTarget = calculateExactAge(birthDate, nextTransferWindowDate) ?? age;
            const trackText =
              ageAtTarget < 12
                ? isHe
                  ? `מתחת לגיל 12 (${ageAtTarget}) · פטור`
                  : `Under 12 (${ageAtTarget}) · Exempt`
                : ageAtTarget < 15
                ? isHe
                  ? `גיל ${ageAtTarget} · מסלול 1 (12–15, ניכוי דמי חבר)`
                  : `Age ${ageAtTarget} · Track 1 (12–15)`
                : ageAtTarget < 17
                ? isHe
                  ? `גיל ${ageAtTarget} · מסלול 2 (15–17, מקדם 100%/70%/35%)`
                  : `Age ${ageAtTarget} · Track 2 (15–17)`
                : isHe
                ? `גיל ${ageAtTarget} (17+) · מחוץ לתחולת תקנון קטינים`
                : `Age ${ageAtTarget} (17+) · Outside <17 Minors Regs`;
            const loans = maleRegData.loanPeriods || [];

            return (
              <div
                dir={isHe ? 'rtl' : 'ltr'}
                className="rounded-xl border border-sky-200 dark:border-sky-900/60 bg-sky-50/30 dark:bg-sky-950/15 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setShowMaleRegPanel(prev => !prev)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left rtl:text-right hover:bg-sky-50/70 dark:hover:bg-sky-950/30 transition-colors"
                >
                  <div>
                    <div className="text-xs font-bold text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                      <span>
                        {isHe
                          ? 'פרופיל תקנון קטינים בנים (אוג׳ 2026) — עילה, השאלות, דקות, אקדמיה ודמי חבר'
                          : 'IFA Male Minors Regulations (Aug 2026) — Trigger, Loans, Minutes, Academy & Fees'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {trackText}
                    </div>
                  </div>
                  {showMaleRegPanel ? (
                    <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                </button>

                {showMaleRegPanel && (
                  <div className="p-4 pt-3 border-t border-sky-200/70 dark:border-sky-900/50 space-y-4 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {isHe ? 'עילת העברה (סעיף 18)' : 'Transfer Trigger (Article 18)'}
                        </label>
                        <select
                          value={maleRegData.transferTrigger || 'UNILATERAL_NOTICE'}
                          onChange={e =>
                            setMaleRegData(prev => ({
                              ...prev,
                              transferTrigger: e.target.value as MaleTransferTrigger
                            }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        >
                          {MALE_TRANSFER_TRIGGER_OPTIONS.map(opt => (
                            <option key={opt.value} value={opt.value}>
                              {isHe ? opt.labelHe : opt.labelEn}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-col justify-end gap-2">
                        <label className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(maleRegData.isLoanClubOnly)}
                            onChange={e =>
                              setMaleRegData(prev => ({
                                ...prev,
                                isLoanClubOnly: e.target.checked
                              }))
                            }
                            className="w-4 h-4 accent-sky-600 rounded"
                          />
                          <span>
                            {isHe
                              ? 'רשום במועדון בהשאלה בלבד (סעיף 20 — 0 ₪)'
                              : 'Registered on loan only at this club (Art. 20 — 0 ILS)'}
                          </span>
                        </label>
                      </div>
                    </div>

                    {/* Minutes % over last 30 league matches */}
                    <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {isHe
                            ? 'סף 25% דקות ב-30 משחקי הליגה האחרונים (ראשית או משנית בנפרד)'
                            : '25% Threshold in Last 30 League Matches (Primary or Secondary separately)'}
                        </span>
                        <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(maleRegData.clubLacksMinutesRecords)}
                            onChange={e =>
                              setMaleRegData(prev => ({
                                ...prev,
                                clubLacksMinutesRecords: e.target.checked
                              }))
                            }
                            className="accent-sky-600 rounded"
                          />
                          <span>
                            {isHe ? 'אין רישומי דקות (השתמש בהופעות)' : 'No official minute logs (use appearances)'}
                          </span>
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                            {maleRegData.clubLacksMinutesRecords
                              ? isHe ? '% הופעות קבוצה ראשית' : 'Primary Appearances %'
                              : isHe ? '% דקות קבוצה ראשית' : 'Primary Minutes %'}
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            placeholder="100"
                            value={
                              maleRegData.clubLacksMinutesRecords
                                ? maleRegData.primaryTeamAppearancesPct ?? ''
                                : maleRegData.primaryTeamMinutesPct ?? ''
                            }
                            onChange={e => {
                              const v = e.target.value === '' ? undefined : Math.max(0, Math.min(100, Number(e.target.value) || 0));
                              setMaleRegData(prev =>
                                prev.clubLacksMinutesRecords
                                  ? { ...prev, primaryTeamAppearancesPct: v }
                                  : { ...prev, primaryTeamMinutesPct: v }
                              );
                            }}
                            className="w-full px-2 py-1 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                            {maleRegData.clubLacksMinutesRecords
                              ? isHe ? '% הופעות קבוצה משנית' : 'Secondary Appearances %'
                              : isHe ? '% דקות קבוצה משנית' : 'Secondary Minutes %'}
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            placeholder="-"
                            value={
                              maleRegData.clubLacksMinutesRecords
                                ? maleRegData.secondaryTeamAppearancesPct ?? ''
                                : maleRegData.secondaryTeamMinutesPct ?? ''
                            }
                            onChange={e => {
                              const v = e.target.value === '' ? undefined : Math.max(0, Math.min(100, Number(e.target.value) || 0));
                              setMaleRegData(prev =>
                                prev.clubLacksMinutesRecords
                                  ? { ...prev, secondaryTeamAppearancesPct: v }
                                  : { ...prev, secondaryTeamMinutesPct: v }
                              );
                            }}
                            className="w-full px-2 py-1 text-xs font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Loan periods out */}
                    <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {isHe ? 'תקופות השאלה למועדון אחר (סעיף 32 — מנוכות)' : 'Loan-Out Periods (Art. 32 — Excluded)'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setMaleRegData(prev => ({
                              ...prev,
                              loanPeriods: [
                                ...(prev.loanPeriods || []),
                                { id: `mlp-${Date.now()}`, clubName: '', startDate: '2024-07-01', endDate: '2025-05-31' }
                              ]
                            }))
                          }
                          className="px-2 py-1 text-[11px] font-bold rounded bg-sky-700 hover:bg-sky-800 text-white flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{isHe ? 'הוסף השאלה' : 'Add Loan'}</span>
                        </button>
                      </div>
                      {loans.map(lp => (
                        <div key={lp.id} className="grid grid-cols-12 gap-1.5 items-center">
                          <input
                            type="text"
                            placeholder={isHe ? 'מועדון משאיל' : 'Loan club'}
                            value={lp.clubName || ''}
                            onChange={e =>
                              setMaleRegData(prev => ({
                                ...prev,
                                loanPeriods: (prev.loanPeriods || []).map(x =>
                                  x.id === lp.id ? { ...x, clubName: e.target.value } : x
                                )
                              }))
                            }
                            className="col-span-4 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                          <input
                            type="date"
                            value={lp.startDate}
                            onChange={e =>
                              setMaleRegData(prev => ({
                                ...prev,
                                loanPeriods: (prev.loanPeriods || []).map(x =>
                                  x.id === lp.id ? { ...x, startDate: e.target.value } : x
                                )
                              }))
                            }
                            className="col-span-3 px-1.5 py-1 text-[11px] font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                          <input
                            type="date"
                            value={lp.endDate}
                            onChange={e =>
                              setMaleRegData(prev => ({
                                ...prev,
                                loanPeriods: (prev.loanPeriods || []).map(x =>
                                  x.id === lp.id ? { ...x, endDate: e.target.value } : x
                                )
                              }))
                            }
                            className="col-span-4 px-1.5 py-1 text-[11px] font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setMaleRegData(prev => ({
                                ...prev,
                                loanPeriods: (prev.loanPeriods || []).filter(x => x.id !== lp.id)
                              }))
                            }
                            className="col-span-1 p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Per-Age 12-17 Yearly Flags (<50% minutes reduction, IFA Academy, Membership Fee) */}
                    <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 space-y-2">
                      <div className="font-bold text-slate-800 dark:text-slate-200">
                        {isHe
                          ? 'הגדרות לפי שנת גיל (אקדמיית ההתאחדות, הפחתת <50% דקות ודמי חבר)'
                          : 'Per-Age Settings (IFA Academy, <50% Minutes Reduction & Membership Fees)'}
                      </div>
                      {lookupClubCategory(clubName, clubs) === 1 && (
                        <div className="text-[10px] text-amber-700 dark:text-amber-400">
                          {isHe
                            ? 'שים לב: המועדון הנוכחי מסווג בקטגוריה 1 — באומדן המהיר (מול יעד קטגוריה 1), תעריף האקדמיה מוחרג בהעברות מקט׳ 1 לקט׳ 1, אך יחול במחשבון המלא בהעברה לקט׳ 2–3.'
                            : 'Note: Current club is Category 1 — quick estimate assumes a Category 1 destination where Academy tariff is excluded (Cat 1 → Cat 1); it still applies to Cat 2–3 transfers in the full calculator.'}
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {MALE_TRAINING_AGES.map(yrAge => {
                          const ov = maleRegData.yearOverrides?.[yrAge] || {};
                          return (
                            <div
                              key={yrAge}
                              className="p-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                            >
                              <span className="font-bold text-slate-800 dark:text-slate-200">
                                {isHe ? `גיל ${yrAge}` : `Age ${yrAge}`}
                              </span>
                              <label className="flex items-center gap-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(ov.isAcademyYear)}
                                  onChange={e =>
                                    setMaleRegData(prev => ({
                                      ...prev,
                                      yearOverrides: {
                                        ...(prev.yearOverrides || {}),
                                        [yrAge]: { ...ov, isAcademyYear: e.target.checked }
                                      }
                                    }))
                                  }
                                  className="accent-sky-600 rounded"
                                />
                                <span>{isHe ? 'אקדמיה' : 'Academy'}</span>
                              </label>
                              <label className="flex items-center gap-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(ov.under50PctMinutes)}
                                  onChange={e =>
                                    setMaleRegData(prev => ({
                                      ...prev,
                                      yearOverrides: {
                                        ...(prev.yearOverrides || {}),
                                        [yrAge]: { ...ov, under50PctMinutes: e.target.checked }
                                      }
                                    }))
                                  }
                                  className="accent-amber-600 rounded"
                                />
                                <span>{isHe ? '<50% דק׳' : '<50% min'}</span>
                              </label>
                              <input
                                type="number"
                                min={0}
                                step={100}
                                placeholder={isHe ? 'דמי חבר ₪' : 'Fee ₪'}
                                value={ov.membershipFee ?? ''}
                                onChange={e =>
                                  setMaleRegData(prev => ({
                                    ...prev,
                                    yearOverrides: {
                                      ...(prev.yearOverrides || {}),
                                      [yrAge]: {
                                        ...ov,
                                        membershipFee: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value) || 0)
                                      }
                                    }
                                  }))
                                }
                                className="w-20 px-1.5 py-0.5 text-[11px] font-mono-tabular rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Photo & Media */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Media & High-Res Portrait
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Choose Studio Portrait or Enter Image URL
              </label>
              <div className="flex flex-wrap items-center gap-3 mb-2">
                {PRESET_AVATARS.map(preset => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setPhotoUrl(preset.url)}
                    className={`flex items-center gap-2 p-1.5 rounded-lg border text-xs transition-all ${
                      photoUrl === preset.url 
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 font-semibold text-emerald-800 dark:text-emerald-300' 
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <img 
                      src={preset.url} 
                      alt={preset.label}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-md object-cover" 
                    />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
              <input
                type="text"
                placeholder="Or paste custom image URL..."
                value={photoUrl}
                onChange={e => setPhotoUrl(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Video Highlights Link (YouTube, Vimeo, MP4, Hudl)
              </label>
              <input
                type="text"
                placeholder="https://..."
                value={videoHighlightsUrl}
                onChange={e => setVideoHighlightsUrl(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Agent Strategy Notes & Action Items
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Contract renewal schedule, commercial boot sponsor renegotiation, international call-up status..."
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          {/* Actions */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs sm:text-sm font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs transition-colors"
            >
              {playerToEdit ? 'Save Changes' : 'Add Player to Agency'}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
