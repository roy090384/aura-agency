import React, { useState, useEffect, useMemo } from 'react';
import {
  ForeignProspect,
  TargetMarketOption,
  ForeignNegotiationStatus,
  ClubOfferEntry,
  ClubOfferStatus,
  DealMoveType,
  DealType,
  Currency,
  Player,
  PlayerPosition,
  PlayerGender,
  WindowRelevance,
  Language
} from '../types/player';
import {
  DEAL_TYPE_OPTIONS,
  DEAL_MOVE_TYPE_OPTIONS,
  WINDOW_RELEVANCE_OPTIONS,
  getDealType,
  getClubOfferDaysElapsed,
  isOfferAwaitingResponse,
  getClubOfferCounterStyle,
  estimateOfferCommission,
  formatDealMoney,
  getMoveTypeLabel
} from '../utils/foreignProspectUtils';
import { ISRAELI_WOMEN_CLUBS, formatWomenClubValue } from '../data/womenClubs';
import { ISRAELI_MALE_YOUTH_CLUBS, formatMaleClubValue, loadCustomMaleClubs } from '../data/maleClubs';
import { isEuCountry } from '../data/countries';
import { POSITION_TRANSLATIONS, MALE_POSITION_TRANSLATIONS } from '../translations/translations';
import { calculateAgeFromBirthDate } from '../utils/birthdayAlerts';
import { CURRENCY_SYMBOLS } from '../utils/currency';
import { NationalitySelect } from './NationalitySelect';
import { PlayerAvatarCircle } from './DashboardVisuals';
import {
  X,
  Globe,
  Plus,
  Trash2,
  Building2,
  Link as LinkIcon,
  Banknote,
  ShieldCheck,
  Users,
  Calendar,
  ArrowLeftRight,
  RefreshCw,
  SlidersHorizontal,
  Unlink
} from 'lucide-react';

interface ForeignProspectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (prospect: ForeignProspect) => void;
  prospectToEdit?: ForeignProspect | null;
  players?: Player[];
  malePlayers?: Player[];
  defaultCurrency?: Currency;
  language?: Language;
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

export const TARGET_MARKET_OPTIONS: { value: TargetMarketOption; en: string; he: string }[] = [
  { value: 'Israel - Premier League', en: 'Israel - Premier League', he: 'ישראל - ליגת העל' },
  { value: 'Israel - National League', en: 'Israel - National League', he: 'ישראל - ליגה לאומית' },
  { value: 'Europe', en: 'Europe', he: 'אירופה' }
];

export const FOREIGN_STATUS_OPTIONS: { value: ForeignNegotiationStatus; en: string; he: string }[] = [
  { value: 'Initial Contact', en: 'Initial Contact', he: 'יצירת קשר ראשונית' },
  { value: 'In Talks to Sign', en: 'In Talks to Sign', he: 'בשיחות להחתמה בסוכנות' },
  { value: 'Video/Data Review', en: 'Video/Data Review', he: 'בדיקת וידאו ונתונים' },
  { value: 'Representation Mandate Sent', en: 'Representation Mandate Sent', he: 'נשלח מנדט ייצוג' },
  { value: 'Signed with Agency', en: 'Signed with Agency', he: 'חתומה בסוכנות' },
  { value: 'Offered to Clubs', en: 'Offered to Clubs', he: 'מוצעת לקבוצות' }
];

export const OFFER_STATUS_OPTIONS: { value: ClubOfferStatus; en: string; he: string }[] = [
  { value: 'Sent', en: 'Sent', he: 'נשלח' },
  { value: 'Reviewing', en: 'Reviewing', he: 'בבדיקה' },
  { value: 'Interested', en: 'Interested', he: 'מעוניינת' },
  { value: 'Offer Received', en: 'Offer Received', he: 'התקבלה הצעה' },
  { value: 'Terms Agreed', en: 'Terms Agreed', he: 'תנאים סוכמו' },
  { value: 'Signed', en: 'Signed', he: 'נחתם' },
  { value: 'Declined', en: 'Declined', he: 'נדחה' }
];

const PASSPORT_CATEGORIES = [
  { value: 'EU Passport', en: 'EU Passport', he: 'דרכון אירופי (EU)' },
  { value: 'Israeli', en: 'Israeli / Local', he: 'ישראלי/ת / מקומי' },
  { value: 'US / North America', en: 'US / North America', he: 'ארה"ב / צפון אמריקה' },
  { value: 'South America', en: 'South America', he: 'דרום אמריקה' },
  { value: 'Africa', en: 'Africa', he: 'אפריקה' },
  { value: 'UK / Europe (Non-EU)', en: 'UK / Europe (Non-EU)', he: 'בריטניה / אירופה (לא EU)' },
  { value: 'Asia / Oceania', en: 'Asia / Oceania', he: 'אסיה / אוקיאניה' },
  { value: 'Other', en: 'Other', he: 'אחר' }
];

function parsePositiveNum(raw: string): number | undefined {
  if (!raw.trim()) return undefined;
  const n = Number(raw);
  return isNaN(n) || n <= 0 ? undefined : n;
}

export const ForeignProspectModal: React.FC<ForeignProspectModalProps> = ({
  isOpen,
  onClose,
  onSave,
  prospectToEdit,
  players = [],
  malePlayers = [],
  defaultCurrency = 'EUR',
  language = 'en'
}) => {
  const isHe = language === 'he';

  const [dealType, setDealType] = useState<DealType>('inbound');
  const [linkedPlayerId, setLinkedPlayerId] = useState<string>('');
  const [linkedRosterType, setLinkedRosterType] = useState<'female' | 'male' | ''>('');
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [currentContractExpiryDate, setCurrentContractExpiryDate] = useState<string>('');
  const [rosterSearch, setRosterSearch] = useState('');

  const [gender, setGender] = useState<PlayerGender>('Female');
  const [fullName, setFullName] = useState('');
  const [passportCategory, setPassportCategory] = useState('EU Passport');
  const [nationalityPassport, setNationalityPassport] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [age, setAge] = useState<number>(23);
  const [primaryPosition, setPrimaryPosition] = useState<string>('Striker (ST)');
  const [secondaryPosition, setSecondaryPosition] = useState<string>('');
  const [currentClub, setCurrentClub] = useState('');
  const [currentLeague, setCurrentLeague] = useState('');
  const [targetMarkets, setTargetMarkets] = useState<TargetMarketOption[]>(['Israel - Premier League']);
  const [negotiationStatus, setNegotiationStatus] = useState<ForeignNegotiationStatus>('Initial Contact');
  const [windowRelevance, setWindowRelevance] = useState<WindowRelevance>('Immediate');
  const [clubsOfferedTo, setClubsOfferedTo] = useState<ClubOfferEntry[]>([]);
  const [salaryExpectations, setSalaryExpectations] = useState('');
  const [profileLink, setProfileLink] = useState('');
  const [agentNotes, setAgentNotes] = useState('');

  // Draft club offer row inputs
  const [draftClubName, setDraftClubName] = useState('');
  const [draftOfferStatus, setDraftOfferStatus] = useState<ClubOfferStatus>('Sent');
  const [draftOfferDate, setDraftOfferDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [draftOfferNotes, setDraftOfferNotes] = useState('');
  const [draftMoveType, setDraftMoveType] = useState<DealMoveType>('Permanent');
  const [draftSalaryMonthly, setDraftSalaryMonthly] = useState('');
  const [draftSalaryCurrency, setDraftSalaryCurrency] = useState<Currency>(defaultCurrency);
  const [draftContractMonths, setDraftContractMonths] = useState('');
  const [draftTransferFee, setDraftTransferFee] = useState('');
  const [draftTrainingComp, setDraftTrainingComp] = useState('');
  const [draftCommissionPct, setDraftCommissionPct] = useState('');
  const [draftResponseDeadline, setDraftResponseDeadline] = useState('');
  const [showDraftTerms, setShowDraftTerms] = useState(false);
  const [expandedOfferEditId, setExpandedOfferEditId] = useState<string | null>(null);

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    if (prospectToEdit) {
      const nextDealType = getDealType(prospectToEdit);
      setDealType(nextDealType);
      setLinkedPlayerId(prospectToEdit.linkedPlayerId || '');
      setLinkedRosterType(prospectToEdit.linkedRosterType || '');
      setPhotoUrl(prospectToEdit.photoUrl || '');
      setCurrentContractExpiryDate(prospectToEdit.currentContractExpiryDate || '');
      setGender(prospectToEdit.gender === 'Male' ? 'Male' : 'Female');
      setFullName(prospectToEdit.fullName);
      setPassportCategory(prospectToEdit.passportCategory || 'EU Passport');
      setNationalityPassport(prospectToEdit.nationalityPassport);
      setBirthDate(prospectToEdit.birthDate || '');
      setAge(prospectToEdit.age || 23);
      setPrimaryPosition(prospectToEdit.primaryPosition || 'Striker (ST)');
      setSecondaryPosition(prospectToEdit.secondaryPosition || '');
      setCurrentClub(prospectToEdit.currentClub || '');
      setCurrentLeague(prospectToEdit.currentLeague || '');
      setTargetMarkets(
        prospectToEdit.targetMarkets && prospectToEdit.targetMarkets.length > 0
          ? prospectToEdit.targetMarkets
          : ['Israel - Premier League']
      );
      setNegotiationStatus(prospectToEdit.negotiationStatus || 'Initial Contact');
      setWindowRelevance(prospectToEdit.windowRelevance || 'Immediate');
      setClubsOfferedTo(prospectToEdit.clubsOfferedTo || []);
      setSalaryExpectations(prospectToEdit.salaryExpectations || '');
      setProfileLink(prospectToEdit.profileLink || '');
      setAgentNotes(prospectToEdit.agentNotes || '');
      setDraftMoveType(nextDealType === 'renewal' ? 'Renewal' : 'Permanent');
    } else {
      setDealType('inbound');
      setLinkedPlayerId('');
      setLinkedRosterType('');
      setPhotoUrl('');
      setCurrentContractExpiryDate('');
      setGender('Female');
      setFullName('');
      setPassportCategory('EU Passport');
      setNationalityPassport('');
      setBirthDate('');
      setAge(23);
      setPrimaryPosition('Striker (ST)');
      setSecondaryPosition('');
      setCurrentClub('');
      setCurrentLeague('');
      setTargetMarkets(['Israel - Premier League']);
      setNegotiationStatus('Initial Contact');
      setWindowRelevance('Immediate');
      setClubsOfferedTo([]);
      setSalaryExpectations('');
      setProfileLink('');
      setAgentNotes('');
      setDraftMoveType('Permanent');
    }
    setRosterSearch('');
    setDraftClubName('');
    setDraftOfferStatus('Sent');
    setDraftOfferDate(today);
    setDraftOfferNotes('');
    setDraftSalaryMonthly('');
    setDraftSalaryCurrency(defaultCurrency);
    setDraftContractMonths('');
    setDraftTransferFee('');
    setDraftTrainingComp('');
    setDraftCommissionPct('');
    setDraftResponseDeadline('');
    setShowDraftTerms(false);
    setExpandedOfferEditId(null);
  }, [prospectToEdit, isOpen, defaultCurrency]);

  const rosterOptions = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    const combine = [
      ...players.map(p => ({ player: p, rosterType: 'female' as const })),
      ...malePlayers.map(p => ({ player: p, rosterType: 'male' as const }))
    ];
    return combine
      .filter(({ player }) => player.status !== 'Retired' && player.status !== 'Left Agency')
      .filter(({ player }) => {
        if (!q) return true;
        return (
          player.name.toLowerCase().includes(q) ||
          player.clubName.toLowerCase().includes(q) ||
          player.position.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.player.name.localeCompare(b.player.name));
  }, [players, malePlayers, rosterSearch]);

  if (!isOpen) return null;

  const isMale = gender === 'Male';
  const posTranslations = isMale ? MALE_POSITION_TRANSLATIONS : POSITION_TRANSLATIONS;
  const customMaleClubs = isMale ? loadCustomMaleClubs() : [];
  const maleOfferSuggestions = isMale ? [...ISRAELI_MALE_YOUTH_CLUBS, ...customMaleClubs] : [];

  const handleDealTypeSwitch = (nextType: DealType) => {
    setDealType(nextType);
    if (nextType === 'renewal') {
      setDraftMoveType('Renewal');
      if (currentClub && !draftClubName) {
        setDraftClubName(currentClub);
      }
      setNegotiationStatus(prev =>
        prev === 'Initial Contact' ? 'Signed with Agency' : prev
      );
    } else if (nextType === 'client_move') {
      setDraftMoveType(prev => (prev === 'Renewal' ? 'Permanent' : prev));
      setNegotiationStatus(prev =>
        prev === 'Initial Contact' ? 'Signed with Agency' : prev
      );
    } else {
      setDraftMoveType(prev => (prev === 'Renewal' ? 'Permanent' : prev));
    }
  };

  const handleLinkRosterPlayer = (compositeValue: string) => {
    if (!compositeValue) {
      setLinkedPlayerId('');
      setLinkedRosterType('');
      setPhotoUrl('');
      setCurrentContractExpiryDate('');
      return;
    }
    const [rType, pId] = compositeValue.split(':');
    const source = rType === 'male' ? malePlayers : players;
    const found = source.find(p => p.id === pId);
    if (!found) return;

    setLinkedPlayerId(found.id);
    setLinkedRosterType(rType === 'male' ? 'male' : 'female');
    setPhotoUrl(found.photoUrl || '');
    setGender(rType === 'male' ? 'Male' : 'Female');
    setFullName(found.name);
    setNationalityPassport(found.nationality || '');
    if (found.nationality?.toLowerCase().includes('israel')) {
      setPassportCategory('Israeli');
    } else if (isEuCountry(found.nationality || '', found.countryCode)) {
      setPassportCategory('EU Passport');
    }
    setBirthDate(found.birthDate || '');
    setAge(found.age || (found.birthDate ? calculateAgeFromBirthDate(found.birthDate) : 22));
    setPrimaryPosition(found.position || 'Striker (ST)');
    setSecondaryPosition(found.secondaryPosition || '');
    setCurrentClub(found.clubName || '');
    setCurrentLeague(found.league || '');
    setCurrentContractExpiryDate(found.contractExpiryDate || '');
    if (found.videoHighlightsUrl && !profileLink) {
      setProfileLink(found.videoHighlightsUrl);
    }
    if (found.agencyFeePct && !draftCommissionPct) {
      setDraftCommissionPct(String(found.agencyFeePct));
    }
    if (dealType === 'renewal' && found.clubName) {
      setDraftClubName(found.clubName);
      setDraftMoveType('Renewal');
    }
    setNegotiationStatus('Signed with Agency');
  };

  const handleUnlinkPlayer = () => {
    setLinkedPlayerId('');
    setLinkedRosterType('');
    setPhotoUrl('');
    setCurrentContractExpiryDate('');
  };

  const toggleMarket = (market: TargetMarketOption) => {
    setTargetMarkets(prev =>
      prev.includes(market) ? prev.filter(m => m !== market) : [...prev, market]
    );
  };

  const buildDraftOffer = (): ClubOfferEntry | null => {
    const trimmed = draftClubName.trim();
    if (!trimmed) return null;
    const entry: ClubOfferEntry = {
      id: `offer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      clubName: trimmed,
      status: draftOfferStatus,
      date: draftOfferDate || new Date().toISOString().split('T')[0],
      notes: draftOfferNotes.trim() || undefined,
      moveType: draftMoveType,
      salaryMonthly: parsePositiveNum(draftSalaryMonthly),
      salaryCurrency: parsePositiveNum(draftSalaryMonthly) || parsePositiveNum(draftTransferFee) || parsePositiveNum(draftTrainingComp)
        ? draftSalaryCurrency
        : undefined,
      contractMonths: parsePositiveNum(draftContractMonths),
      transferFee: parsePositiveNum(draftTransferFee),
      trainingCompensation: parsePositiveNum(draftTrainingComp),
      commissionPct: parsePositiveNum(draftCommissionPct),
      responseDeadline: draftResponseDeadline || undefined
    };
    return entry;
  };

  const handleAddClubOffer = () => {
    const entry = buildDraftOffer();
    if (!entry) return;
    setClubsOfferedTo(prev => [...prev, entry]);
    setDraftClubName('');
    setDraftOfferStatus('Sent');
    setDraftOfferDate(new Date().toISOString().split('T')[0]);
    setDraftOfferNotes('');
    setDraftSalaryMonthly('');
    setDraftContractMonths('');
    setDraftTransferFee('');
    setDraftTrainingComp('');
    setDraftResponseDeadline('');
  };

  const handleUpdateOfferField = <K extends keyof ClubOfferEntry>(
    offerId: string,
    field: K,
    value: ClubOfferEntry[K]
  ) => {
    setClubsOfferedTo(prev =>
      prev.map(o => (o.id === offerId ? { ...o, [field]: value } : o))
    );
  };

  const handleRemoveOffer = (offerId: string) => {
    setClubsOfferedTo(prev => prev.filter(o => o.id !== offerId));
    if (expandedOfferEditId === offerId) setExpandedOfferEditId(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !nationalityPassport.trim()) return;

    const finalOffers = [...clubsOfferedTo];
    const pendingDraft = buildDraftOffer();
    if (pendingDraft) {
      finalOffers.push(pendingDraft);
    }

    const nowIso = new Date().toISOString().split('T')[0];
    const statusChanged =
      !prospectToEdit || prospectToEdit.negotiationStatus !== negotiationStatus;
    const nextStatusUpdatedAt = statusChanged
      ? nowIso
      : prospectToEdit.statusUpdatedAt || prospectToEdit.updatedAt || prospectToEdit.createdAt;

    const saved: ForeignProspect = {
      id: prospectToEdit ? prospectToEdit.id : `fpros-${Date.now()}`,
      dealType,
      linkedPlayerId: linkedPlayerId || undefined,
      linkedRosterType: linkedRosterType ? linkedRosterType : undefined,
      photoUrl: photoUrl || undefined,
      currentContractExpiryDate: currentContractExpiryDate || undefined,
      rosterApplied: prospectToEdit?.rosterApplied,
      rosterAppliedAt: prospectToEdit?.rosterAppliedAt,
      fullName: fullName.trim(),
      gender,
      nationalityPassport: nationalityPassport.trim(),
      passportCategory,
      age: Number(age) || 22,
      birthDate: birthDate || undefined,
      primaryPosition,
      secondaryPosition: secondaryPosition || undefined,
      currentClub: currentClub.trim() || (isHe ? (isMale ? 'שחקן חופשי' : 'שחקנית חופשית') : 'Free Agent'),
      currentLeague: currentLeague.trim() || '-',
      targetMarkets: targetMarkets.length > 0 ? targetMarkets : ['Israel - Premier League'],
      negotiationStatus,
      windowRelevance,
      clubsOfferedTo: finalOffers,
      salaryExpectations: salaryExpectations.trim() || undefined,
      profileLink: profileLink.trim() || undefined,
      agentNotes: agentNotes.trim() || undefined,
      createdAt: prospectToEdit ? prospectToEdit.createdAt : nowIso,
      updatedAt: nowIso,
      statusUpdatedAt: nextStatusUpdatedAt
    };

    onSave(saved);
    onClose();
  };

  const modalTitle = prospectToEdit
    ? isHe
      ? dealType === 'client_move'
        ? 'עריכת עסקת מעבר שחקן/ית'
        : dealType === 'renewal'
        ? 'עריכת חידוש / הצעה נכנסת'
        : 'עריכת עסקת שחקנ/ית זרה'
      : dealType === 'client_move'
      ? 'Edit Client Move Deal'
      : dealType === 'renewal'
      ? 'Edit Renewal / Incoming Offer'
      : 'Edit Inbound Foreign Deal'
    : isHe
    ? dealType === 'client_move'
      ? 'עסקת מעבר חדשה לשחקנ/ית שלנו'
      : dealType === 'renewal'
      ? 'חידוש חוזה / הצעה נכנסת'
      : 'עסקת שחקנ/ית זרה מחו״ל'
    : dealType === 'client_move'
    ? 'New Client Move Deal'
    : dealType === 'renewal'
    ? 'New Renewal / Incoming Offer'
    : 'New Inbound Foreign Deal';

  const HeaderIcon =
    dealType === 'client_move' ? ArrowLeftRight : dealType === 'renewal' ? RefreshCw : Globe;
  const headerIconBg =
    dealType === 'client_move'
      ? 'bg-gold-600'
      : dealType === 'renewal'
      ? 'bg-emerald-600'
      : 'bg-sky-600';

  const isLinkedRosterDeal = Boolean(linkedPlayerId && linkedRosterType);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 my-6 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`p-2 rounded-xl text-white shrink-0 ${headerIconBg}`}>
              <HeaderIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                {modalTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isHe
                  ? 'נהל עסקאות זרים, מעברי שחקני הסגל והצעות חידוש עם תנאי חוזה ועמלות.'
                  : 'Track foreign placements, roster client moves, and renewals with real offer terms and commission.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
          {/* Deal Type Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
              {isHe ? 'סוג עסקה' : 'Deal Type'}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {DEAL_TYPE_OPTIONS.map(opt => {
                const active = dealType === opt.value;
                const Icon =
                  opt.value === 'inbound'
                    ? Globe
                    : opt.value === 'client_move'
                    ? ArrowLeftRight
                    : RefreshCw;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleDealTypeSwitch(opt.value)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left rtl:text-right transition-colors ${
                      active
                        ? 'bg-slate-900 dark:bg-slate-100 border-slate-900 dark:border-slate-100 text-white dark:text-slate-900'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-gold-400 dark:text-gold-600' : opt.accentText
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">
                        {isHe ? opt.he : opt.en}
                      </div>
                      <div
                        className={`text-[10px] truncate ${
                          active ? 'text-slate-300 dark:text-slate-600' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {opt.value === 'inbound'
                          ? isHe ? 'שחקנ/ית מחו״ל למועדונים' : 'Abroad → clubs'
                          : opt.value === 'client_move'
                          ? isHe ? 'שחקנ/ית סגל לקבוצה חדשה' : 'Roster player → new club'
                          : isHe ? 'הארכת חוזה / הצעה נכנסת' : 'Extend or incoming bid'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Link to Roster Player (for Client Move & Renewal) */}
          {dealType !== 'inbound' && (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{isHe ? 'קישור לשחקנ/ית מהסגל' : 'Link Existing Roster Player'}</span>
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                    {isHe
                      ? 'ממלא אוטומטית תמונה, קבוצה נוכחית, עמדה ותוקף חוזה.'
                      : 'Auto-fills photo, club, position, nationality, and contract expiry.'}
                  </span>
                </div>
                {isLinkedRosterDeal && (
                  <button
                    type="button"
                    onClick={handleUnlinkPlayer}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800"
                  >
                    <Unlink className="w-3 h-3" />
                    <span>{isHe ? 'נתק קישור' : 'Unlink'}</span>
                  </button>
                )}
              </div>

              {isLinkedRosterDeal ? (
                <div className="flex items-center gap-3 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <PlayerAvatarCircle
                    name={fullName}
                    photoUrl={photoUrl || undefined}
                    size="md"
                    ring={linkedRosterType === 'male' ? 'sky' : 'gold'}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {fullName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {currentClub} · {primaryPosition}
                      {currentContractExpiryDate && (
                        <>
                          {' '}· {isHe ? 'סיום חוזה' : 'Contract ends'}{' '}
                          <span className="font-mono tabular-nums">{currentContractExpiryDate}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                    {linkedRosterType === 'male'
                      ? isHe ? 'סגל גברים' : 'Male Roster'
                      : isHe ? 'סגל נשים' : 'Female Roster'}
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={rosterSearch}
                    onChange={e => setRosterSearch(e.target.value)}
                    placeholder={isHe ? 'סינון שחקנים לפי שם או מועדון...' : 'Filter roster by name or club...'}
                    className="sm:col-span-5 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                  <select
                    value={isLinkedRosterDeal ? `${linkedRosterType}:${linkedPlayerId}` : ''}
                    onChange={e => handleLinkRosterPlayer(e.target.value)}
                    className="sm:col-span-7 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">
                      {isHe ? '-- בחר שחקן/ית מהסגל (אופציונלי) --' : '-- Select roster player to auto-fill --'}
                    </option>
                    {rosterOptions.map(({ player, rosterType }) => (
                      <option
                        key={`${rosterType}:${player.id}`}
                        value={`${rosterType}:${player.id}`}
                      >
                        {player.name} — {player.clubName} ({rosterType === 'male' ? (isHe ? 'גברים' : 'M') : isHe ? 'נשים' : 'F'})
                        {player.contractExpiryDate ? ` · exp ${player.contractExpiryDate}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Gender Toggle: Female vs Male */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-sky-600" />
                <span>{isHe ? 'מגזר שחקן (נשים / גברים)' : 'Player Category (Female / Male)'}</span>
              </span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                {isHe
                  ? 'בחירת גברים תעדכן את הצעות הקבוצות בישראל למועדוני גברים'
                  : 'Selecting Male switches Israeli club suggestions to Men clubs'}
              </span>
            </div>
            <div className="flex items-center p-1 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0">
              <button
                type="button"
                onClick={() => setGender('Female')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                  !isMale ? 'bg-rose-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isHe ? 'נשים' : 'Female'}
              </button>
              <button
                type="button"
                onClick={() => setGender('Male')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                  isMale ? 'bg-sky-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isHe ? 'גברים' : 'Male'}
              </button>
            </div>
          </div>

          {/* 1. Identity & Passport */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {isHe ? 'פרטי שחקנ/ית ודרכון' : 'Player Identity & Passport'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isHe ? 'שם מלא *' : 'Player Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  placeholder={isHe ? 'לדוגמה: Maria Gonzalez' : 'e.g. Maria Gonzalez'}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isHe ? 'אזור / סוג דרכון' : 'Passport Region / Quota Type'}
                </label>
                <select
                  value={passportCategory}
                  onChange={e => setPassportCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  {PASSPORT_CATEGORIES.map(p => (
                    <option key={p.value} value={p.value}>
                      {isHe ? p.he : p.en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <NationalitySelect
                  value={nationalityPassport}
                  onChange={(selectedCountryName, _code, country) => {
                    setNationalityPassport(selectedCountryName);
                    if (country?.isEu) {
                      setPassportCategory('EU Passport');
                    } else if (selectedCountryName.toLowerCase().includes('israel')) {
                      setPassportCategory('Israeli');
                    }
                  }}
                  language={language}
                  label={isHe ? 'אזרחות / דרכון' : 'Nationality / Passport'}
                  placeholder={isHe ? 'בחר מדינה או חפש...' : 'Select nationality...'}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isHe ? 'תאריך לידה (אופציונלי)' : 'Date of Birth (Optional)'}
                </label>
                <input
                  type="date"
                  value={birthDate}
                  onChange={e => {
                    const val = e.target.value;
                    setBirthDate(val);
                    if (val) {
                      setAge(calculateAgeFromBirthDate(val));
                    }
                  }}
                  className="w-full px-3 py-2 text-xs sm:text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isHe ? 'גיל' : 'Age'}
                </label>
                <input
                  type="number"
                  min={15}
                  max={45}
                  value={age}
                  onChange={e => setAge(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs sm:text-sm font-mono tabular-nums font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400"
                />
              </div>
            </div>
          </div>

          {/* 2. Positions & Current Club / League */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isHe ? 'עמדה ראשית *' : 'Primary Position *'}
              </label>
              <select
                value={primaryPosition}
                onChange={e => setPrimaryPosition(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                {POSITIONS.map(pos => (
                  <option key={pos} value={pos}>
                    {isHe ? (posTranslations.he[pos] || pos) : pos}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isHe ? 'עמדה משנית' : 'Secondary Position'}
              </label>
              <select
                value={secondaryPosition}
                onChange={e => setSecondaryPosition(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="">{isHe ? 'ללא' : 'None'}</option>
                {POSITIONS.map(pos => (
                  <option key={pos} value={pos}>
                    {isHe ? (posTranslations.he[pos] || pos) : pos}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isHe ? 'קבוצה נוכחית / אחרונה' : 'Current / Last Club'}
              </label>
              <input
                type="text"
                value={currentClub}
                onChange={e => setCurrentClub(e.target.value)}
                placeholder={isHe ? 'לדוגמה: Sporting CP' : 'e.g. Sporting CP'}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isHe ? 'ליגה נוכחית / אחרונה' : 'Current / Last League'}
              </label>
              <input
                type="text"
                value={currentLeague}
                onChange={e => setCurrentLeague(e.target.value)}
                placeholder={isHe ? 'לדוגמה: Liga BPI / NCAA D1' : 'e.g. Liga BPI, NCAA D1'}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* 3. Target Market, Window Relevance & Agency Status */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                  {isHe ? 'שוק יעד (ניתן לבחור יותר מאחד):' : 'Target Market (Multi-select):'}
                </label>
                <div className="flex flex-wrap gap-2">
                  {TARGET_MARKET_OPTIONS.map(opt => {
                    const active = targetMarkets.includes(opt.value);
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => toggleMarket(opt.value)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          active
                            ? 'bg-emerald-700 border-emerald-700 text-white shadow-2xs'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                        }`}
                      >
                        {isHe ? opt.he : opt.en}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{isHe ? 'סטטוס מו"מ *' : 'Deal Status *'}</span>
                  </label>
                  <select
                    value={negotiationStatus}
                    onChange={e =>
                      setNegotiationStatus(e.target.value as ForeignNegotiationStatus)
                    }
                    className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    {FOREIGN_STATUS_OPTIONS.map(st => (
                      <option key={st.value} value={st.value}>
                        {isHe ? `${st.he}` : st.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-sky-600" />
                    <span>{isHe ? 'רלוונטיות לחלון' : 'Window Relevance'}</span>
                  </label>
                  <select
                    value={windowRelevance}
                    onChange={e => setWindowRelevance(e.target.value as WindowRelevance)}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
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
          </div>

          {/* 4. Clubs Offered To & Real Offer Terms */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>
                    {isHe
                      ? 'הצעות לקבוצות, תנאי חוזה ועמלות'
                      : 'Club Offers, Contract Terms & Commission'}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {isHe
                    ? 'הוסף קבוצות עם סוג מעבר, שכר חודשי, אורך חוזה, דמי העברה/הכשרה ואחוז עמלה.'
                    : 'Log each club with move type, monthly salary, duration, fee/training comp, and commission %.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDraftTerms(prev => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>
                  {showDraftTerms
                    ? isHe ? 'הסתר תנאים' : 'Hide Terms'
                    : isHe ? 'הוסף תנאי הצעה' : 'Offer Terms'}
                </span>
              </button>
            </div>

            {/* Add new club offer row */}
            <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isHe ? 'שם הקבוצה' : 'Club Name'}
                  </label>
                  <input
                    type="text"
                    list="foreign-clubs-offer-suggestions"
                    value={draftClubName}
                    onChange={e => setDraftClubName(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddClubOffer();
                      }
                    }}
                    placeholder={
                      isMale
                        ? isHe ? 'לדוגמה: מכבי חיפה / FC Basel' : 'e.g. Maccabi Haifa / FC Basel'
                        : isHe ? 'לדוגמה: מ.ס. קריית גת / Braga' : 'e.g. Kiryat Gat / FC Basel'
                    }
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                  <datalist id="foreign-clubs-offer-suggestions">
                    {isMale
                      ? maleOfferSuggestions.map(c => (
                          <option key={c.id} value={formatMaleClubValue(c, language)} />
                        ))
                      : ISRAELI_WOMEN_CLUBS.map(c => (
                          <option key={c.id} value={formatWomenClubValue(c, language)} />
                        ))}
                  </datalist>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isHe ? 'סוג מעבר' : 'Move Type'}
                  </label>
                  <select
                    value={draftMoveType}
                    onChange={e => setDraftMoveType(e.target.value as DealMoveType)}
                    className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {DEAL_MOVE_TYPE_OPTIONS.map(m => (
                      <option key={m.value} value={m.value}>
                        {isHe ? m.he : m.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isHe ? 'תאריך' : 'Date'}
                  </label>
                  <input
                    type="date"
                    value={draftOfferDate}
                    onChange={e => setDraftOfferDate(e.target.value)}
                    className="w-full px-2 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isHe ? 'סטטוס' : 'Status'}
                  </label>
                  <select
                    value={draftOfferStatus}
                    onChange={e => setDraftOfferStatus(e.target.value as ClubOfferStatus)}
                    className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {OFFER_STATUS_OPTIONS.map(o => (
                      <option key={o.value} value={o.value}>
                        {isHe ? o.he : o.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddClubOffer}
                    className="w-full flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-500 text-white transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isHe ? 'הוסף' : 'Add'}</span>
                  </button>
                </div>
              </div>

              {showDraftTerms && (
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      {isHe ? 'שכר חודשי' : 'Salary / mo'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={draftSalaryMonthly}
                      onChange={e => setDraftSalaryMonthly(e.target.value)}
                      placeholder="3000"
                      className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      {isHe ? 'מטבע' : 'Currency'}
                    </label>
                    <select
                      value={draftSalaryCurrency}
                      onChange={e => setDraftSalaryCurrency(e.target.value as Currency)}
                      className="w-full px-2 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      <option value="EUR">EUR (€)</option>
                      <option value="USD">USD ($)</option>
                      <option value="ILS">ILS (₪)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      {isHe ? 'חודשי חוזה' : 'Months'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={72}
                      value={draftContractMonths}
                      onChange={e => setDraftContractMonths(e.target.value)}
                      placeholder="12"
                      className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      {isHe ? 'דמי העברה' : 'Transfer Fee'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={draftTransferFee}
                      onChange={e => setDraftTransferFee(e.target.value)}
                      placeholder="0"
                      className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      {isHe ? 'דמי הכשרה' : 'Training Comp'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={draftTrainingComp}
                      onChange={e => setDraftTrainingComp(e.target.value)}
                      placeholder="0"
                      className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      {isHe ? 'עמלה %' : 'Comm. %'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      step="0.5"
                      value={draftCommissionPct}
                      onChange={e => setDraftCommissionPct(e.target.value)}
                      placeholder="10"
                      className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-2">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      {isHe ? 'דדליין לתשובה' : 'Response Deadline'}
                    </label>
                    <input
                      type="date"
                      value={draftResponseDeadline}
                      onChange={e => setDraftResponseDeadline(e.target.value)}
                      className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-4">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      {isHe ? 'הערה להצעה' : 'Offer Note'}
                    </label>
                    <input
                      type="text"
                      value={draftOfferNotes}
                      onChange={e => setDraftOfferNotes(e.target.value)}
                      placeholder={isHe ? 'לדוגמה: כולל דירה ורכב' : 'e.g. Housing included, option for 2nd year'}
                      className="w-full px-2 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Existing logged club offers */}
            {clubsOfferedTo.length > 0 ? (
              <div className="space-y-2">
                {clubsOfferedTo.map(offer => {
                  const daysElapsed = getClubOfferDaysElapsed(
                    offer,
                    prospectToEdit?.updatedAt || prospectToEdit?.createdAt
                  );
                  const awaiting = isOfferAwaitingResponse(offer);
                  const isExpanded = expandedOfferEditId === offer.id;
                  const estComm = estimateOfferCommission(offer, defaultCurrency);
                  const curr = offer.salaryCurrency || defaultCurrency;

                  return (
                    <div
                      key={offer.id}
                      className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs overflow-hidden"
                    >
                      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {offer.clubName}
                            </span>
                            {offer.moveType && (
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                {getMoveTypeLabel(offer.moveType, language)}
                              </span>
                            )}
                            {awaiting && (
                              <span
                                className={`px-1.5 py-0.5 rounded border text-[10px] font-mono tabular-nums font-bold ${getClubOfferCounterStyle(
                                  daysElapsed
                                )}`}
                              >
                                {isHe ? `${daysElapsed} י׳ ללא מענה` : `${daysElapsed}d`}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums flex flex-wrap items-center gap-x-1.5 mt-0.5">
                            {offer.salaryMonthly ? (
                              <span>
                                {CURRENCY_SYMBOLS[curr]}
                                {offer.salaryMonthly.toLocaleString('en-US')}
                                {isHe ? '/חודש' : '/mo'}
                              </span>
                            ) : null}
                            {offer.contractMonths ? (
                              <span>· {offer.contractMonths}m</span>
                            ) : null}
                            {offer.commissionPct ? (
                              <span>· {offer.commissionPct}%</span>
                            ) : null}
                            {estComm > 0 ? (
                              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                ({isHe ? 'עמלה משוערת ' : 'est. '}
                                {formatDealMoney(estComm, defaultCurrency, defaultCurrency)})
                              </span>
                            ) : null}
                            {offer.responseDeadline && (
                              <span>· {isHe ? 'דדליין' : 'Due'} {offer.responseDeadline}</span>
                            )}
                            {offer.notes && (
                              <span className="font-sans truncate max-w-[200px]">· {offer.notes}</span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedOfferEditId(prev => (prev === offer.id ? null : offer.id))
                            }
                            className={`px-2 py-1 text-[11px] font-semibold rounded border transition-colors ${
                              isExpanded
                                ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {isHe ? 'תנאים' : 'Terms'}
                          </button>

                          <input
                            type="date"
                            value={offer.date || ''}
                            onChange={e => handleUpdateOfferField(offer.id, 'date', e.target.value)}
                            title={isHe ? 'תאריך שליחת הצעה' : 'Offer Sent Date'}
                            className="px-2 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                          />

                          <select
                            value={offer.status}
                            onChange={e =>
                              handleUpdateOfferField(
                                offer.id,
                                'status',
                                e.target.value as ClubOfferStatus
                              )
                            }
                            className="px-2 py-1 text-[11px] font-semibold rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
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
                            className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title={isHe ? 'הסר הצעה' : 'Remove offer'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="px-3 py-2.5 bg-slate-50/70 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-6 gap-2">
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              {isHe ? 'סוג מעבר' : 'Move Type'}
                            </label>
                            <select
                              value={offer.moveType || 'Permanent'}
                              onChange={e =>
                                handleUpdateOfferField(
                                  offer.id,
                                  'moveType',
                                  e.target.value as DealMoveType
                                )
                              }
                              className="w-full px-1.5 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            >
                              {DEAL_MOVE_TYPE_OPTIONS.map(m => (
                                <option key={m.value} value={m.value}>
                                  {isHe ? m.he : m.en}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              {isHe ? 'שכר חודשי' : 'Salary / mo'}
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={offer.salaryMonthly ?? ''}
                              onChange={e =>
                                handleUpdateOfferField(
                                  offer.id,
                                  'salaryMonthly',
                                  parsePositiveNum(e.target.value)
                                )
                              }
                              className="w-full px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              {isHe ? 'מטבע' : 'Currency'}
                            </label>
                            <select
                              value={offer.salaryCurrency || defaultCurrency}
                              onChange={e =>
                                handleUpdateOfferField(
                                  offer.id,
                                  'salaryCurrency',
                                  e.target.value as Currency
                                )
                              }
                              className="w-full px-1.5 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            >
                              <option value="EUR">EUR</option>
                              <option value="USD">USD</option>
                              <option value="ILS">ILS</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              {isHe ? 'חודשים' : 'Months'}
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={72}
                              value={offer.contractMonths ?? ''}
                              onChange={e =>
                                handleUpdateOfferField(
                                  offer.id,
                                  'contractMonths',
                                  parsePositiveNum(e.target.value)
                                )
                              }
                              className="w-full px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              {isHe ? 'דמי העברה' : 'Transfer Fee'}
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={offer.transferFee ?? ''}
                              onChange={e =>
                                handleUpdateOfferField(
                                  offer.id,
                                  'transferFee',
                                  parsePositiveNum(e.target.value)
                                )
                              }
                              className="w-full px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              {isHe ? 'עמלה %' : 'Comm. %'}
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={30}
                              step="0.5"
                              value={offer.commissionPct ?? ''}
                              onChange={e =>
                                handleUpdateOfferField(
                                  offer.id,
                                  'commissionPct',
                                  parsePositiveNum(e.target.value)
                                )
                              }
                              className="w-full px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            />
                          </div>
                          <div className="col-span-1 sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              {isHe ? 'דמי הכשרה' : 'Training Comp'}
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={offer.trainingCompensation ?? ''}
                              onChange={e =>
                                handleUpdateOfferField(
                                  offer.id,
                                  'trainingCompensation',
                                  parsePositiveNum(e.target.value)
                                )
                              }
                              className="w-full px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            />
                          </div>
                          <div className="col-span-1 sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              {isHe ? 'דדליין' : 'Deadline'}
                            </label>
                            <input
                              type="date"
                              value={offer.responseDeadline || ''}
                              onChange={e =>
                                handleUpdateOfferField(
                                  offer.id,
                                  'responseDeadline',
                                  e.target.value || undefined
                                )
                              }
                              className="w-full px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            />
                          </div>
                          <div className="col-span-2 sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              {isHe ? 'הערה' : 'Note'}
                            </label>
                            <input
                              type="text"
                              value={offer.notes || ''}
                              onChange={e =>
                                handleUpdateOfferField(
                                  offer.id,
                                  'notes',
                                  e.target.value || undefined
                                )
                              }
                              className="w-full px-1.5 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                {isHe
                  ? 'טרם תועדו הצעות לקבוצות. ניתן להוסיף קבוצה למעלה.'
                  : 'No club offers logged yet. Add a club above to track status and terms.'}
              </div>
            )}
          </div>

          {/* 5. Financial Terms & Highlight/Profile Link */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <Banknote className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  {isHe
                    ? 'ציפיות שכר / תנאים כלליים (אופציונלי)'
                    : 'Salary Expectations / General Terms (Optional)'}
                </span>
              </label>
              <input
                type="text"
                value={salaryExpectations}
                onChange={e => setSalaryExpectations(e.target.value)}
                placeholder={isHe ? 'לדוגמה: €2,200 נטו + דירה' : 'e.g. €2,200/mo net + housing'}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <LinkIcon className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  {isHe
                    ? 'קישור וידאו / Transfermarkt / Soccerway'
                    : 'Highlight Video / Transfermarkt / Soccerway Link'}
                </span>
              </label>
              <input
                type="url"
                value={profileLink}
                onChange={e => setProfileLink(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* 6. Agent Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {isHe
                ? 'הערות סוכן (צעדים הבאים, חלון זמינות, וכו׳)'
                : 'Agent Notes (Next steps, availability window, etc.)'}
            </label>
            <textarea
              rows={2}
              value={agentNotes}
              onChange={e => setAgentNotes(e.target.value)}
              placeholder={
                isHe
                  ? 'לדוגמה: פנויה בחלון הקיץ, ממתינים לסרטון מלא ממשחקי העונה...'
                  : 'e.g. Available for summer window, waiting on full 90-min match footage...'
              }
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          {/* Footer Buttons */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {isHe ? 'ביטול' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs sm:text-sm font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs transition-colors"
            >
              {prospectToEdit
                ? isHe ? 'שמור שינויים' : 'Save Changes'
                : isHe ? 'שמור עסקה' : 'Save Deal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
