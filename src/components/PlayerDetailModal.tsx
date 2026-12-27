import React, { useState, useEffect, useMemo } from 'react';
import { Player, PlayerSeasonStats, AgentProfile, Language, Currency, TrackedPlayer, TrainingAgreementData, getPlayerParentClubName, getPlayerPlayingClubName, isPlayerActiveInAgency, getLatestTalkLog } from '../types/player';
import { getTalkChannelLabel, getPlayerStatusToneClass, getPlayerStatusDotClass, renderChannelIcon } from './PlayerTalkLogModal';
import { DEFAULT_AGENTS, findAgentProfile } from '../data/defaultAgents';
import { TrainingAgreementPanel } from './TrainingAgreementPanel';
import { PlayerStatsPanel } from './PlayerStatsPanel';
import { findMatchingTrackedPlayer } from '../utils/trainingAgreementSync';
import { getActiveSeasonStatsSnapshot } from '../utils/seasonStats';
import { 
  getContractDaysRemaining, 
  getContractUrgency, 
  getUrgencyBadgeConfig, 
  formatDatePretty,
  formatJoinedClubDate
} from '../utils/contractAlerts';
import { 
  TRANSLATIONS, 
  POSITION_TRANSLATIONS, 
  STATUS_TRANSLATIONS,
  MALE_STATUS_TRANSLATIONS,
  getYouthBadgeColor 
} from '../translations/translations';
import { formatCurrencyAmount } from '../utils/currency';
import {
  resolvePlayerMarketValuation,
  evaluateFemaleMinorTransferEligibility,
  formatIls,
  getDefaultNextTransferWindowDate,
  getSavedFemaleCpiPct
} from '../utils/trainingCompensation';
import { FemaleMinorEligibilityCard } from './FemaleMinorEligibilityCard';
import { 
  X, 
  Calendar, 
  AlertTriangle, 
  ShieldCheck, 
  Play, 
  Phone, 
  Edit, 
  Clock, 
  Award,
  FileText,
  Trash2,
  Cake,
  UserCheck,
  Users,
  Save,
  Check,
  CalendarPlus,
  User,
  Calculator,
  Globe,
  ArrowUpRight,
  Archive,
  RotateCcw,
  MessageSquarePlus,
  ArrowRight,
  BarChart3,
  RefreshCw
} from 'lucide-react';
import { findCountry } from '../data/countries';
import { getPlayerBirthdayInfo } from '../utils/birthdayAlerts';
import { getClubVisualTheme } from '../utils/clubShields';
import { ClubCrestBadge, ClubNameWatermark } from './ClubNameWatermark';
import { normalizeSocialUrl } from '../utils/socialUrl';

interface PlayerDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  player: Player | null;
  onEdit: (player: Player) => void;
  onQuickExtend: (player: Player) => void;
  onRequestDelete: (player: Player) => void;
  onArchive?: (player: Player) => void;
  onRestore?: (player: Player) => void;
  onOpenTalkLog?: (player: Player) => void;
  onWatchVideo: (title: string, videoUrl: string, player: Player) => void;
  language?: Language;
  currency?: Currency;
  agents?: AgentProfile[];
  rosterType?: 'female' | 'male';
  nextTransferWindowDate?: string;
  trackedPlayers?: TrackedPlayer[];
  onSaveTrainingAgreement?: (
    playerId: string,
    rosterType: 'female' | 'male',
    agreement: TrainingAgreementData,
    linkedTrackedPlayerId?: string
  ) => void;
  onSaveNotes?: (playerId: string, rosterType: 'female' | 'male', notes: string) => void;
  onSaveSeasonStats?: (
    playerId: string,
    rosterType: 'female' | 'male',
    entry: PlayerSeasonStats,
    options?: { syncToTracker?: boolean }
  ) => void;
  onDeleteSeasonStats?: (playerId: string, rosterType: 'female' | 'male', season: string) => void;
  onSyncStatsFromTracker?: (
    playerId: string,
    rosterType: 'female' | 'male',
    trackedId: string,
    season: string
  ) => void;
  onNavigateToTracker?: () => void;
  canEditPlayers?: boolean;
  canEditTracker?: boolean;
  canDeletePlayers?: boolean;
}

export const PlayerDetailModal: React.FC<PlayerDetailModalProps> = ({
  isOpen,
  onClose,
  player,
  onEdit,
  onQuickExtend,
  onRequestDelete,
  onArchive,
  onRestore,
  onOpenTalkLog,
  onWatchVideo,
  language = 'en',
  currency = 'EUR',
  agents = DEFAULT_AGENTS,
  rosterType = 'female',
  nextTransferWindowDate = getDefaultNextTransferWindowDate(),
  trackedPlayers = [],
  onSaveTrainingAgreement,
  onSaveNotes,
  onSaveSeasonStats,
  onDeleteSeasonStats,
  onSyncStatsFromTracker,
  onNavigateToTracker,
  canEditPlayers = true,
  canEditTracker = true,
  canDeletePlayers = true
}) => {
  const t = TRANSLATIONS[language];
  const isHe = language === 'he';
  const [activeTab, setActiveTab] = useState<'overview' | 'stats' | 'training-agreement' | 'contract' | 'notes'>('overview');
  const [notesDraft, setNotesDraft] = useState<string>(player?.notes || '');
  const [notesJustSaved, setNotesJustSaved] = useState<boolean>(false);

  useEffect(() => {
    setActiveTab('overview');
  }, [player?.id, isOpen]);

  useEffect(() => {
    setNotesDraft(player?.notes || '');
    setNotesJustSaved(false);
  }, [player?.id, player?.notes, isOpen]);

  const playingClubName = player ? getPlayerPlayingClubName(player) : '';
  const clubTheme = useMemo(
    () => getClubVisualTheme(playingClubName || 'FC'),
    [playingClubName]
  );

  const matchedTrackerForStats = useMemo(
    () => (player ? findMatchingTrackedPlayer(player, rosterType, trackedPlayers) : undefined),
    [player, rosterType, trackedPlayers]
  );

  const statsSnapshot = useMemo(
    () => (player ? getActiveSeasonStatsSnapshot(player, matchedTrackerForStats) : null),
    [player, matchedTrackerForStats]
  );

  if (!isOpen || !player) return null;

  const hasUnsavedNotes = notesDraft !== (player.notes || '');

  const handleSaveInlineNotes = () => {
    if (!onSaveNotes || !canEditPlayers) return;
    const clamped = notesDraft.slice(0, 4096);
    onSaveNotes(player.id, rosterType, clamped);
    setNotesJustSaved(true);
    setTimeout(() => setNotesJustSaved(false), 2500);
  };

  const handleAddDatedNoteEntry = () => {
    const today = new Date().toISOString().split('T')[0];
    const prefix = `[${today}] `;
    setNotesDraft(prev => {
      const trimmed = prev.trim();
      const next = trimmed ? `${prefix}\n${trimmed}` : prefix;
      return next.slice(0, 4096);
    });
    setNotesJustSaved(false);
  };

  const days = getContractDaysRemaining(player.contractExpiryDate);
  const urgency = getContractUrgency(player.contractExpiryDate);
  const badge = getUrgencyBadgeConfig(urgency, days);
  const is1MonthAlert = urgency === 'CRITICAL_1_MONTH';
  const youthCat = player.youthCategory || 'Senior';
  const country = findCountry(player.nationality, player.countryCode);
  const bdayInfo = getPlayerBirthdayInfo(player);
  const statusLabel = (rosterType === 'male' ? MALE_STATUS_TRANSLATIONS[language] : STATUS_TRANSLATIONS[language])[player.status] || player.status;

  const statusDotClass =
    player.status === 'Injured'
      ? 'bg-rose-500'
      : player.status === 'On Loan'
      ? 'bg-sky-400'
      : player.status === 'Pending Renewal' || player.status === 'Negotiating'
      ? 'bg-amber-400'
      : player.status === 'Retired' || player.status === 'Left Agency'
      ? 'bg-slate-400'
      : 'bg-emerald-400';

  // Mandate timeline percentage (Signed -> Expiry)
  const mandateProgressPct = (() => {
    if (days < 0) return 100;
    const startMs = Date.parse(player.contractStartDate);
    const endMs = Date.parse(player.contractExpiryDate);
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      return Math.min(100, Math.max(12, Math.round(((365 - Math.min(365, days)) / 365) * 100)));
    }
    const pct = Math.round(((Date.now() - startMs) / (endMs - startMs)) * 100);
    return Math.min(100, Math.max(4, pct));
  })();

  const valResolved = resolvePlayerMarketValuation(
    player,
    rosterType,
    nextTransferWindowDate,
    currency,
    undefined,
    getSavedFemaleCpiPct()
  );
  const compEst = valResolved.compEst;
  const agentObj = findAgentProfile(agents, player.assignedAgent);
  const socialLink = normalizeSocialUrl(player.socialMediaUrl);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
      <div className="relative w-full max-w-3xl h-[90vh] sm:h-[86vh] max-h-[780px] flex flex-col bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">

        {/* Top Gold Hairline Accent */}
        <div className="h-1 w-full shrink-0 bg-gradient-to-r from-gold-400 via-gold-500 to-amber-500" />

        {/* Top Hero Banner with Club Glow, Avatar Frame & Identity */}
        <div className="relative shrink-0 overflow-hidden bg-slate-950 text-white p-5 sm:px-8 sm:py-6 border-b border-slate-800/80">
          {/* Dynamic Ambient Club Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(ellipse at 28% 20%, ${clubTheme.primary}38 0%, rgba(15, 23, 42, 0.25) 55%, rgba(2, 6, 23, 0.92) 100%)`
            }}
          />

          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="absolute right-4 top-4 rtl:right-auto rtl:left-4 z-20 p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="relative flex flex-col sm:flex-row items-start sm:items-center gap-5">
            {/* Framed Player Avatar + Live Status Indicator Dot */}
            <div className="relative z-10 shrink-0">
              <div className="p-0.5 rounded-2xl bg-gradient-to-br from-gold-300 via-gold-500 to-amber-700/70 shadow-lg">
                {player.photoUrl ? (
                  <img 
                    src={player.photoUrl} 
                    alt={player.name}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 sm:w-[88px] sm:h-[88px] rounded-[14px] object-cover bg-slate-900" 
                  />
                ) : (
                  <div className="w-20 h-20 sm:w-[88px] sm:h-[88px] rounded-[14px] bg-gradient-to-br from-gold-600 to-amber-800 text-white font-extrabold flex items-center justify-center text-2xl tracking-tight">
                    {player.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <span
                title={statusLabel}
                className={`absolute -bottom-1 -right-1 rtl:-right-auto rtl:-left-1 w-4 h-4 rounded-full border-2 border-slate-950 shadow-sm ${statusDotClass}`}
              />
            </div>

            {/* Center Identity Block with Transparent Club Watermark */}
            <div className="min-w-0 flex-1 relative py-1">
              <div className="pointer-events-none select-none absolute -inset-y-8 -inset-x-4">
                <ClubNameWatermark
                  clubName={playingClubName}
                  variant="banner"
                />
              </div>

              <div className="relative z-10">
                <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                    player.status === 'Injured'
                      ? 'bg-rose-500/20 text-rose-200 border-rose-500/40'
                      : player.status === 'Retired' || player.status === 'Left Agency'
                      ? 'bg-slate-700/70 text-slate-300 border-slate-600/60'
                      : player.status === 'On Loan'
                      ? 'bg-sky-500/20 text-sky-200 border-sky-500/40'
                      : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                  }`}>
                    {statusLabel}
                  </span>

                  {/* Youth Category Badge */}
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${getYouthBadgeColor(youthCat)}`}>
                    {youthCat}
                  </span>

                  <span className="text-xs text-slate-300 font-medium">
                    {POSITION_TRANSLATIONS[language][player.position] || player.position}
                    {player.jerseyNumber > 0 && (
                      <span className="ml-1.5 rtl:ml-0 rtl:mr-1.5 px-1.5 py-0.2 rounded bg-white/10 text-gold-200 font-mono-tabular text-[11px] font-bold">
                        #{player.jerseyNumber}
                      </span>
                    )}
                  </span>
                </div>

                <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight leading-tight drop-shadow-[0_2px_12px_rgba(2,6,23,0.95)]">
                  {player.name}
                </h1>

                <div className="text-[11px] sm:text-xs text-slate-300 mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 drop-shadow-[0_1px_6px_rgba(2,6,23,0.9)]">
                  <span className="inline-flex items-center gap-1.5">
                    <ClubCrestBadge clubName={playingClubName} sizeClass="w-4 h-4 sm:w-5 sm:h-5" />
                    <strong className="text-white font-semibold">{playingClubName}</strong>
                  </span>
                  {player.isOnLoan && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-200 border border-sky-400/40">
                      <span>{t.onLoanBadge}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {isHe ? 'מועדון אם:' : 'Parent:'} {getPlayerParentClubName(player)}
                      </span>
                    </span>
                  )}
                  <span className="text-slate-500">·</span>
                  <span>{player.league}</span>
                  <span className="text-slate-500">·</span>
                  <span>{player.age} {isHe ? 'שנים' : 'yrs'} ({player.nationality})</span>
                  {country?.isEu && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/25 text-indigo-200 border border-indigo-400/40">
                      {isHe ? 'דרכון אירופי' : 'EU Passport'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Mandate Expiry Glass Pill */}
            <div className={`relative z-10 rounded-xl px-3.5 py-2.5 text-right rtl:text-left shrink-0 backdrop-blur-xs border ${
              is1MonthAlert || days < 0
                ? 'bg-amber-950/45 border-amber-500/40'
                : 'bg-slate-900/75 border-slate-700/80'
            }`}>
              <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 block">
                {isHe ? 'תוקף מנדט סוכנות' : 'Agency Mandate Expiry'}
              </span>
              <span className={`text-sm sm:text-base font-extrabold font-mono-tabular block mt-0.5 ${
                days < 0
                  ? 'text-rose-400'
                  : is1MonthAlert
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }`}>
                {days < 0 ? `${Math.abs(days)}d Overdue` : `${days} Days Left`}
              </span>
              <div className="text-[10px] text-slate-400 font-mono-tabular mt-0.5">
                {formatDatePretty(player.contractExpiryDate)}
              </div>
            </div>
          </div>

          {/* Archive Status & Note Banner if archived */}
          {!isPlayerActiveInAgency(player) && (
            <div className="relative z-10 mt-4 p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-100 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-amber-200">
                  <Archive className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    {isHe ? 'בארכיון הסוכנות' : 'In Agency Archive'} · {statusLabel}
                  </span>
                </div>
                {player.archivedAt && (
                  <span className="text-[11px] font-mono-tabular text-amber-200/90">
                    {formatDatePretty(player.archivedAt)}
                  </span>
                )}
              </div>
              <p className="text-amber-50/95 leading-relaxed whitespace-pre-wrap">
                {player.archiveReason || (isHe ? 'לא נרשמה סיבת עזיבה/פרישה.' : 'No exit or retirement note recorded.')}
              </p>
            </div>
          )}

          {/* 1-Month Critical Expiration Notification if active */}
          {isPlayerActiveInAgency(player) && is1MonthAlert && (
            <div className="relative z-10 mt-4 p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  <strong>1-Month Warning:</strong> Agency mandate expires in {days} days. Renew representation terms to secure exclusivity.
                </span>
              </div>
              {canEditPlayers && (
                <button
                  onClick={() => onQuickExtend(player)}
                  className="px-2.5 py-1 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Renew Contract Now
                </button>
              )}
            </div>
          )}
        </div>

        {/* Modern Tab Navigation with Icons */}
        <div className="shrink-0 flex items-center overflow-x-auto scrollbar-none border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 bg-slate-50/80 dark:bg-slate-900/90 text-[11px] sm:text-xs font-medium">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-2.5 px-3 sm:px-3.5 border-b-2 font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
              activeTab === 'overview'
                ? 'border-gold-500 text-gold-700 dark:text-gold-300 bg-white/70 dark:bg-slate-800/40'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <User className="w-3.5 h-3.5 opacity-80" />
            <span>{language === 'he' ? 'סקירת שחקן/ית' : 'Player Overview & Vitals'}</span>
          </button>

          <button
            onClick={() => setActiveTab('stats')}
            className={`py-2.5 px-3 sm:px-3.5 border-b-2 font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
              activeTab === 'stats'
                ? 'border-gold-500 text-gold-700 dark:text-gold-300 bg-white/70 dark:bg-slate-800/40'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 opacity-80" />
            <span>{isHe ? 'סטטיסטיקות' : 'Stats'}</span>
            {statsSnapshot && (statsSnapshot.goals + statsSnapshot.assists > 0 || statsSnapshot.isLiveFromTracker) && (
              <span
                className={`text-[10px] font-bold font-mono-tabular px-1.5 py-0.2 rounded border ${
                  statsSnapshot.isLiveFromTracker
                    ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : 'bg-gold-100 dark:bg-gold-950/70 text-gold-800 dark:text-gold-300 border-gold-200 dark:border-gold-800'
                }`}
              >
                {statsSnapshot.goals + statsSnapshot.assists} G+A
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('training-agreement')}
            className={`py-2.5 px-3 sm:px-3.5 border-b-2 font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
              activeTab === 'training-agreement'
                ? 'border-gold-500 text-gold-700 dark:text-gold-300 bg-white/70 dark:bg-slate-800/40'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Award className="w-3.5 h-3.5 opacity-80" />
            <span>{language === 'he' ? 'הסכם אימון (מועדון)' : 'Training Agreement'}</span>
            {player.trainingAgreement?.contractMode === 'ifa_regulations' ? (
              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                {language === 'he' ? 'תקנון' : 'IFA'}
              </span>
            ) : player.trainingAgreement?.minutesClauseEnabled && player.trainingAgreement.minutesThresholdPct ? (
              <span className="text-[10px] font-bold font-mono-tabular px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                Min {player.trainingAgreement.minutesThresholdPct}%
              </span>
            ) : null}
          </button>

          <button
            onClick={() => setActiveTab('contract')}
            className={`py-2.5 px-3 sm:px-3.5 border-b-2 font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
              activeTab === 'contract'
                ? 'border-gold-500 text-gold-700 dark:text-gold-300 bg-white/70 dark:bg-slate-800/40'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 opacity-80" />
            <span>{language === 'he' ? 'חוזה ייצוג סוכנות' : 'Agency Contract & Terms'}</span>
          </button>

          <button
            onClick={() => setActiveTab('notes')}
            className={`py-2.5 px-3 sm:px-3.5 border-b-2 font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
              activeTab === 'notes'
                ? 'border-gold-500 text-gold-700 dark:text-gold-300 bg-white/70 dark:bg-slate-800/40'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5 opacity-80" />
            <span>{isHe ? 'הערות ואסטרטגיה' : 'Notes & Strategy'}</span>
            {Boolean(player.notes && player.notes.trim()) && (
              <span
                className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"
                title={isHe ? 'יש הערות שמורות' : 'Has saved notes'}
              />
            )}
          </button>
        </div>

        {/* Tab Body (Fixed Flex Height Across All Tabs) */}
        <div className="flex-1 min-h-0 p-4 sm:p-5 space-y-3.5 overflow-y-auto [scrollbar-gutter:stable]">
          {activeTab === 'overview' && (
            <div className="space-y-3.5">
              {/* Prominent Latest Status & Talk Log Banner */}
              {(() => {
                const latestTalk = getLatestTalkLog(player);
                const talkCount = Array.isArray(player.talkLogs) ? player.talkLogs.length : 0;
                return (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/50 p-3.5 space-y-2 shadow-2xs">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {isHe ? 'סטטוס עדכני' : 'Latest Status'}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-xs font-bold ${getPlayerStatusToneClass(
                            player.status
                          )}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${getPlayerStatusDotClass(player.status)}`} />
                          <span>{statusLabel}</span>
                        </span>
                      </div>

                      {onOpenTalkLog && (
                        <button
                          type="button"
                          onClick={() => onOpenTalkLog(player)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-gold-600 dark:hover:bg-gold-500 text-white text-xs font-bold transition-colors"
                        >
                          <MessageSquarePlus className="w-3.5 h-3.5" />
                          <span>
                            {talkCount > 0
                              ? isHe
                                ? `יומן שיחות (${talkCount})`
                                : `Talk Log (${talkCount})`
                              : isHe
                              ? 'הוסף שיחה'
                              : 'Add Talk Log'}
                          </span>
                        </button>
                      )}
                    </div>

                    {latestTalk ? (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-700/70 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                            {renderChannelIcon(latestTalk.channel, 'w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400')}
                            <span>{getTalkChannelLabel(latestTalk.channel, isHe)}</span>
                          </span>
                          <span className="font-mono-tabular">
                            {formatDatePretty(latestTalk.date)} · {latestTalk.loggedBy}
                          </span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
                          {latestTalk.summary}
                        </p>
                        {latestTalk.nextAction && (
                          <div className="inline-flex items-start gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/50 text-[11px] font-semibold text-amber-900 dark:text-amber-300">
                            <ArrowRight className="w-3.5 h-3.5 shrink-0 mt-0.5 rtl:rotate-180" />
                            <span>
                              {isHe ? 'צעד הבא: ' : 'Next: '}
                              {latestTalk.nextAction}
                            </span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="pt-1.5 border-t border-slate-100 dark:border-slate-700/70 text-[11px] text-slate-400 italic">
                        {isHe
                          ? 'אין עדיין רשומות שיחה עבור שחקן/ית זה.'
                          : 'No talk log entries recorded yet for this player.'}
                      </p>
                    )}
                  </div>
                );
              })()}

              {/* Compact 4-Column Quick Vitals Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 min-w-0">
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 block leading-tight">
                    {isHe ? 'קטגוריית גיל' : 'Age Category'}
                  </span>
                  <strong className="text-xs font-bold text-slate-900 dark:text-white mt-1 block leading-snug break-words">
                    {youthCat}
                  </strong>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 min-w-0">
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 block leading-tight">
                    {isHe ? 'עמדה' : 'Position'}
                  </span>
                  <strong className="text-xs font-bold text-slate-900 dark:text-white mt-1 block leading-snug break-words">
                    {POSITION_TRANSLATIONS[language][player.position] || player.position}
                  </strong>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 min-w-0">
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 block leading-tight">
                    {isHe ? 'רגל חזקה' : 'Dominant Foot'}
                  </span>
                  <strong className="text-xs font-bold text-slate-900 dark:text-white mt-1 block leading-snug break-words">
                    {player.dominantFoot}
                  </strong>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 min-w-0">
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 flex items-center gap-1 leading-tight">
                    <Calendar className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="break-words">
                      {t.joinedClubShort}
                      {player.isOnLoan ? (isHe ? ' (אם)' : ' (Parent)') : ''}
                    </span>
                  </span>
                  <strong className="text-xs font-bold text-slate-900 dark:text-white font-mono-tabular mt-1 block leading-snug break-words">
                    {formatJoinedClubDate(player.joinedCurrentClubDate) || (isHe ? 'לא הוגדר' : 'Not set')}
                  </strong>
                </div>
              </div>

              {/* Compact Season Statistics Strip */}
              {statsSnapshot && (
                <button
                  type="button"
                  onClick={() => setActiveTab('stats')}
                  className="w-full text-left rtl:text-right p-3 rounded-xl bg-white dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 hover:border-gold-400 dark:hover:border-gold-500/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-wrap">
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <BarChart3 className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-bold text-slate-900 dark:text-white">
                          {isHe ? `סטטיסטיקות ${statsSnapshot.season}` : `${statsSnapshot.season} Stats`}
                        </span>
                        {matchedTrackerForStats && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                            <RefreshCw className="w-2.5 h-2.5" />
                            <span>Tracker</span>
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">
                        {statsSnapshot.hasData
                          ? isHe
                            ? 'לחץ/י לצפייה, עריכה או בחירת עונה'
                            : 'Click to edit, switch season, or sync'
                          : isHe
                          ? 'לחץ/י להוספת שערים ובישולים לפי עונה'
                          : 'Click to log seasonal goals & assists'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:gap-4 shrink-0 font-mono-tabular">
                    <div className="text-center">
                      <span className="text-[9px] uppercase text-slate-400 block leading-none">{isHe ? 'שערים' : 'G'}</span>
                      <strong className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400">{statsSnapshot.goals}</strong>
                    </div>
                    <div className="text-center">
                      <span className="text-[9px] uppercase text-slate-400 block leading-none">{isHe ? 'בישולים' : 'A'}</span>
                      <strong className="text-sm font-extrabold text-sky-700 dark:text-sky-400">{statsSnapshot.assists}</strong>
                    </div>
                    <div className="text-center px-2 py-0.5 rounded-lg bg-gold-50 dark:bg-gold-950/40 border border-gold-200/70 dark:border-gold-800/50">
                      <span className="text-[9px] uppercase text-gold-700 dark:text-gold-400 block leading-none">G+A</span>
                      <strong className="text-sm font-extrabold text-gold-800 dark:text-gold-300">
                        {statsSnapshot.goals + statsSnapshot.assists}
                      </strong>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 rtl:rotate-180" />
                  </div>
                </button>
              )}

              {/* Parent vs Loan Ownership Strip (when on loan) */}
              {player.isOnLoan && (
                <div className="p-3.5 rounded-xl bg-sky-50/75 dark:bg-sky-950/25 border border-sky-200/80 dark:border-sky-800/60 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider font-bold text-sky-700 dark:text-sky-300 block">
                      {isHe ? 'מועדון האם (בעל הכרטיס · דמי השבחה)' : 'Parent Club (Rights Holder · Training Comp.)'}
                    </span>
                    <strong className="text-sm text-slate-900 dark:text-white mt-0.5 block">
                      {getPlayerParentClubName(player) || '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider font-bold text-sky-700 dark:text-sky-300 block">
                      {isHe ? 'קבוצה נוכחית בהשאלה' : 'Currently On Loan With'}
                    </span>
                    <strong className="text-sm text-slate-900 dark:text-white mt-0.5 block">
                      {player.loanClubName?.trim() || '—'}
                    </strong>
                  </div>
                </div>
              )}

              {/* Featured Valuation + Identity/Birthday Bento Row */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                {/* Financial & Training Compensation Card */}
                <div className="sm:col-span-7 p-3.5 rounded-xl bg-gradient-to-br from-emerald-50/60 via-white to-slate-50 dark:from-emerald-950/25 dark:via-slate-900 dark:to-slate-800/60 border border-emerald-200/70 dark:border-emerald-900/40 flex flex-col justify-between min-w-0">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-800">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Calculator className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>{isHe ? 'שווי שוק מוערך' : 'Market Valuation'}</span>
                    </span>
                    <strong className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 font-mono-tabular">
                      {valResolved.displayValue}
                    </strong>
                  </div>

                  <div className="pt-2 space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                        {t.estTrainingCompensation}:
                      </span>
                      {compEst.status === 'calculated' ? (
                        <strong className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 font-mono-tabular text-right rtl:text-left">
                          {formatCurrencyAmount(compEst.amountIls, 'ILS', currency)}
                          {currency !== 'ILS' && (
                            <span className="text-[10px] font-normal text-slate-500 ml-1 rtl:ml-0 rtl:mr-1">
                              ({formatIls(compEst.amountIls)})
                            </span>
                          )}
                        </strong>
                      ) : (
                        <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 text-right rtl:text-left">
                          {t.missingJoinedClubForComp}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block leading-snug break-words">
                      {t.estimatedAsOf.replace('{date}', formatDatePretty(compEst.targetDate))} ·{' '}
                      {rosterType === 'male' ? t.cat1GrossLabel : t.women50ThresholdLabel}
                    </span>
                    {player.isOnLoan && getPlayerParentClubName(player) && (
                      <span className="text-[10px] font-semibold text-sky-700 dark:text-sky-300 block leading-snug break-words">
                        {t.calculatedWithParentClubOnly}: {getPlayerParentClubName(player)}
                      </span>
                    )}
                    {compEst.status === 'calculated' && !compEst.isEligible && compEst.reason && (
                      <span className="text-[10px] text-rose-600 dark:text-rose-400 block pt-0.5 leading-snug break-words">
                        {compEst.reason}
                      </span>
                    )}
                  </div>
                </div>

                {/* Balanced Birthday + Nationality & Passport Card */}
                <div className="sm:col-span-5 p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between gap-2.5 min-w-0">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-pink-700 dark:text-pink-300 flex items-center gap-1.5">
                        <Cake className="w-3.5 h-3.5 text-pink-500 shrink-0" />
                        <span>{isHe ? 'תאריך לידה' : 'Date of Birth'}</span>
                      </span>
                      {bdayInfo && (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                          bdayInfo.isToday
                            ? 'bg-rose-600 text-white border-rose-500 animate-pulse'
                            : bdayInfo.isThisWeek
                            ? 'bg-pink-100 dark:bg-pink-950/70 text-pink-800 dark:text-pink-200 border-pink-200 dark:border-pink-800'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}>
                          {bdayInfo.isToday ? 'TODAY! 🎉' : `in ${bdayInfo.daysUntil}d`}
                        </span>
                      )}
                    </div>
                    <strong className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white font-mono-tabular block mt-1 leading-snug break-words">
                      {player.birthDate ? `${player.birthDate} (${player.age} yrs)` : `${player.age} yrs`}
                    </strong>
                  </div>

                  <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/70">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Globe className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>{isHe ? 'אזרחות ודרכון' : 'Nationality & Passport'}</span>
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <strong className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white leading-snug break-words">
                        {player.nationality}
                      </strong>
                      {player.countryCode && (
                        <span className="text-[11px] text-slate-400 font-mono">({player.countryCode})</span>
                      )}
                      {country?.isEu && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                          {isHe ? 'דרכון אירופי (EU)' : 'EU Passport'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Minor Female Player Transfer Eligibility & Timeline Card (<17) */}
              {rosterType === 'female' && (() => {
                const reg = player.femaleRegData;
                const minorResult = evaluateFemaleMinorTransferEligibility({
                  birthDate: player.birthDate,
                  exactAge: player.age,
                  targetDate: nextTransferWindowDate,
                  hasTrainingAgreement: reg?.hasTrainingAgreement,
                  trainingAgreementStartDate: reg?.trainingAgreementStartDate,
                  trainingAgreementExpiryDate: reg?.trainingAgreementExpiryDate,
                  noticeSubmittedDate: reg?.noticeSubmittedDate,
                  secondHalfStartDate: reg?.secondHalfStartDate,
                  midSeasonPrimaryMinutesPct: reg?.midSeasonPrimaryMinutesPct,
                  midSeasonSecondaryMinutesPct: reg?.midSeasonSecondaryMinutesPct
                });
                if (!minorResult.isMinor) return null;
                return (
                  <FemaleMinorEligibilityCard
                    result={minorResult}
                    language={language}
                    variant="full"
                    showQuotaAlert
                  />
                );
              })()}

              {/* Dark Media Banner for Video Highlights Reel */}
              <div className="relative overflow-hidden p-4 rounded-xl bg-gradient-to-r from-slate-900 via-slate-900 to-emerald-950/90 border border-slate-800 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center shrink-0">
                    <Play className="w-4 h-4 fill-current" />
                  </div>
                  <div>
                    <strong className="text-sm font-bold text-white block">
                      {isHe ? 'סרטון ביצועים זמין לצפייה' : 'Video Highlights Reel Available'}
                    </strong>
                    <span className="text-xs text-slate-300">
                      {isHe ? 'מהלכי משחק, סיקור הגנתי וניתוח טקטי' : 'Match actions, defensive coverages, tactical analysis'}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => onWatchVideo(
                    `${player.name} - Official Agency Reel`,
                    player.videoHighlightsUrl || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
                    player
                  )}
                  className="px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-colors flex items-center justify-center gap-1.5 shrink-0"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{t.watchReel}</span>
                </button>
              </div>

              {/* Contact, Parent, Social Media & Assigned Agent Action Tiles */}
              <div className="space-y-2">
                <h4 className="font-bold uppercase tracking-wider text-slate-400 text-[10px]">
                  {language === 'he'
                    ? 'פרטי קשר, הורה מלווה, סוכן ורשת חברתית'
                    : 'Player Contact, Parent, Agent & Social Media'}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {/* Player Phone Tile */}
                  {player.contactPhone ? (
                    <a
                      href={`tel:${player.contactPhone}`}
                      className="group p-2.5 sm:p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-emerald-400 dark:hover:border-emerald-700 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 transition-colors flex items-center justify-between gap-2 min-w-0"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                          <Phone className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10px] text-slate-400 block leading-tight">{t.playerPhone}</span>
                          <span className="font-mono-tabular text-xs font-semibold text-slate-900 dark:text-white leading-snug break-words block" dir="ltr">
                            {player.contactPhone}
                          </span>
                        </div>
                      </div>
                      <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 shrink-0" />
                    </a>
                  ) : (
                    <div className="p-2.5 sm:p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30 flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center shrink-0">
                        <Phone className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-slate-400 block leading-tight">{t.playerPhone}</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-snug block">
                          {isHe ? 'לא הוזן' : 'Not provided'}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Accompanying Parent Tile */}
                  <div className="p-2.5 sm:p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Users className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-slate-400 block leading-tight">{t.accompanyingParentName}</span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-white leading-snug break-words block">
                        {player.parentName || (isHe ? 'לא הוזן' : 'Not provided')}
                      </span>
                    </div>
                  </div>

                  {/* Assigned Agent Tile */}
                  <div className="p-2.5 sm:p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-gold-50 dark:bg-gold-950/60 border border-gold-200/70 dark:border-gold-800/50 text-gold-700 dark:text-gold-400 flex items-center justify-center shrink-0">
                        <UserCheck className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-slate-400 block leading-tight">{t.assignedAgent}</span>
                        <strong className="text-xs text-slate-900 dark:text-white leading-snug break-words block">
                          {player.assignedAgent || t.unassigned}
                        </strong>
                        {agentObj?.phone && (
                          <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-mono-tabular block" dir="ltr">
                            {agentObj.phone}
                          </span>
                        )}
                      </div>
                    </div>
                    {agentObj?.phone && (
                      <a
                        href={`tel:${agentObj.phone}`}
                        title={agentObj.phone}
                        className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-400 hover:border-emerald-500 transition-colors shrink-0"
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>

                  {/* Player Social Media Profile Link Tile */}
                  {socialLink ? (
                    <a
                      href={socialLink.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group p-2.5 sm:p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-emerald-400 dark:hover:border-emerald-700 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 transition-colors flex items-center justify-between gap-2 min-w-0"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/70 dark:border-indigo-800/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                          <Globe className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10px] text-slate-400 block leading-tight">{t.socialMediaProfile}</span>
                          <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 leading-snug break-all block" dir="ltr">
                            {socialLink.display}
                          </span>
                        </div>
                      </div>
                      <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 shrink-0" />
                    </a>
                  ) : (
                    <div className="p-2.5 sm:p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30 flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center shrink-0">
                        <Globe className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-slate-400 block leading-tight">{t.socialMediaProfile}</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-snug block">
                          {isHe ? 'לא הוזן' : 'Not provided'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'stats' && (
            <PlayerStatsPanel
              player={player}
              rosterType={rosterType}
              trackedPlayers={trackedPlayers}
              onSaveSeasonStats={onSaveSeasonStats}
              onDeleteSeasonStats={onDeleteSeasonStats}
              onSyncFromTracker={onSyncStatsFromTracker}
              onNavigateToTracker={onNavigateToTracker}
              canEditPlayers={canEditPlayers}
              canEditTracker={canEditTracker}
              language={language}
            />
          )}

          {activeTab === 'training-agreement' && onSaveTrainingAgreement && (
            <TrainingAgreementPanel
              player={player}
              rosterType={rosterType}
              trackedPlayers={trackedPlayers}
              onSaveTrainingAgreement={onSaveTrainingAgreement}
              onNavigateToTracker={onNavigateToTracker}
              language={language}
            />
          )}

          {activeTab === 'contract' && (
            <div className="space-y-4 text-xs">
              {/* Agency Contract Core Card */}
              <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                      {isHe ? 'פירוט חוזה ייצוג סוכנות' : 'Agency Representation Contract Breakdown'}
                    </h4>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isHe ? 'מעקב תוקף בלעדיות ועמלת ייצוג' : 'Representation mandate exclusivity and commission terms'}
                    </span>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold ${badge.badgeClass}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClass}`}></span>
                    <span>{badge.label}</span>
                  </span>
                </div>

                {/* Mandate Timeline Progress Bar */}
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-medium">
                    <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{isHe ? 'ציר זמן מנדט' : 'Mandate Timeline'}</span>
                    </span>
                    <span className={`font-bold font-mono-tabular ${
                      days < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : is1MonthAlert
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}>
                      {days < 0
                        ? isHe ? `באיחור של ${Math.abs(days)} ימים` : `${Math.abs(days)} days overdue`
                        : isHe ? `${days} ימים נותרו (${100 - mandateProgressPct}%)` : `${days} days remaining (${100 - mandateProgressPct}%)`}
                    </span>
                  </div>

                  <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        days < 0
                          ? 'bg-gradient-to-r from-rose-500 to-red-600'
                          : is1MonthAlert
                          ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                          : 'bg-gradient-to-r from-emerald-500 to-teal-500'
                      }`}
                      style={{ width: `${mandateProgressPct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                    <span>
                      {isHe ? 'חתימה:' : 'Signed:'}{' '}
                      <strong className="text-slate-800 dark:text-slate-200">{formatDatePretty(player.contractStartDate)}</strong>
                    </span>
                    <span>
                      {isHe ? 'סיום:' : 'Expiry:'}{' '}
                      <strong className="text-slate-800 dark:text-slate-200">{formatDatePretty(player.contractExpiryDate)}</strong>
                    </span>
                  </div>
                </div>

                {/* Mandate Terms Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                    <span className="text-[11px] text-slate-500 block">
                      {isHe ? 'סוג ייצוג' : 'Representation Type'}
                    </span>
                    <strong className="text-slate-900 dark:text-white text-sm mt-0.5 block">
                      {player.representationType} Mandate
                    </strong>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                    <span className="text-[11px] text-slate-500 block">
                      {isHe ? 'עמלת סוכנות' : 'Agency Commission Fee'}
                    </span>
                    <strong className="text-emerald-700 dark:text-emerald-400 text-sm font-mono-tabular mt-0.5 block">
                      {player.agencyFeePct}%
                    </strong>
                  </div>
                </div>

                {canEditPlayers && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 flex items-center justify-end">
                    <button
                      onClick={() => onQuickExtend(player)}
                      className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs transition-colors shadow-xs"
                    >
                      {t.extend}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'notes' && (
            <div className="space-y-3 text-xs h-full flex flex-col">
              <div className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 space-y-3 flex-1 flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>{isHe ? 'הערות ואסטרטגיית סוכנות' : 'Confidential Agent Notes & Strategy'}</span>
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {canEditPlayers && onSaveNotes
                        ? isHe
                          ? 'עדכנו הערות מעקב, מועדונים מתעניינים ואסטרטגיית העברה ישירות מכאן.'
                          : 'Add scouting observations, club interest, and transfer strategy directly from this tab.'
                        : isHe
                        ? 'הערות סוכנות שמורות לפרופיל זה.'
                        : 'Agency strategy notes recorded on this dossier.'}
                    </p>
                  </div>

                  {canEditPlayers && onSaveNotes && (
                    <button
                      type="button"
                      onClick={handleAddDatedNoteEntry}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      <CalendarPlus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{isHe ? 'הוסף שורה עם תאריך' : 'Add Dated Entry'}</span>
                    </button>
                  )}
                </div>

                {canEditPlayers && onSaveNotes ? (
                  <>
                    <textarea
                      rows={8}
                      maxLength={4096}
                      value={notesDraft}
                      onChange={e => {
                        setNotesDraft(e.target.value);
                        if (notesJustSaved) setNotesJustSaved(false);
                      }}
                      onKeyDown={e => {
                        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && hasUnsavedNotes) {
                          e.preventDefault();
                          handleSaveInlineNotes();
                        }
                      }}
                      placeholder={
                        isHe
                          ? 'כתבו כאן הערות מקצועיות, תוכנית קידום, מועדונים מתאימים, תנאי מעבר או משימות המשך...'
                          : 'Write scouting feedback, development plan, target clubs, contract strategy, or next steps...'
                      }
                      className="w-full flex-1 min-h-[180px] px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 leading-relaxed resize-none"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono-tabular">
                        <span>{notesDraft.length}/4096</span>
                        {notesJustSaved && !hasUnsavedNotes && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-sans font-bold">
                            <Check className="w-3.5 h-3.5" />
                            <span>{isHe ? 'נשמר' : 'Saved'}</span>
                          </span>
                        )}
                        {hasUnsavedNotes && (
                          <span className="text-amber-600 dark:text-amber-400 font-sans font-semibold">
                            {isHe ? 'יש שינויים שלא נשמרו' : 'Unsaved changes'}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {hasUnsavedNotes && (
                          <button
                            type="button"
                            onClick={() => setNotesDraft(player.notes || '')}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
                          >
                            {isHe ? 'בטל שינויים' : 'Discard'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleSaveInlineNotes}
                          disabled={!hasUnsavedNotes}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 disabled:hover:bg-emerald-700 text-white shadow-xs transition-colors"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{isHe ? 'שמור הערות' : 'Save Notes'}</span>
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {player.notes || (isHe ? 'טרם נרשמו הערות סוכנות לפרופיל זה.' : 'No confidential agency notes recorded yet.')}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions with Easy Delete Option */}
        <div className="shrink-0 p-4 px-6 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex items-center justify-between">
          {canDeletePlayers ? (
            <button
              onClick={() => {
                onClose();
                onRequestDelete(player);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors"
              title="Delete player from agency"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.deletePlayer}</span>
            </button>
          ) : (
            <span className="text-[11px] font-medium text-slate-400">
              {language === 'he' ? 'מצב צפייה בלבד בעריכת פרופיל' : 'Read-only player dossier'}
            </span>
          )}

          {canEditPlayers && (
            <div className="flex items-center gap-2 flex-wrap justify-end">
              {onOpenTalkLog && (
                <button
                  type="button"
                  onClick={() => onOpenTalkLog(player)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-gold-300/80 dark:border-gold-700/60 bg-gold-50/70 dark:bg-gold-950/30 hover:bg-gold-100 dark:hover:bg-gold-950/50 text-gold-900 dark:text-gold-200 transition-colors"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>
                    {Array.isArray(player.talkLogs) && player.talkLogs.length > 0
                      ? isHe
                        ? `שיחות (${player.talkLogs.length})`
                        : `Talk Log (${player.talkLogs.length})`
                      : isHe
                      ? 'הוסף שיחה'
                      : 'Talk Log'}
                  </span>
                </button>
              )}
              {isPlayerActiveInAgency(player) ? (
                <>
                  {onArchive && (
                    <button
                      onClick={() => onArchive(player)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-amber-300/80 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-950/60 text-amber-800 dark:text-amber-300 transition-colors"
                      title={isHe ? 'העבר לארכיון (עזב/ה או פרש/ה)' : 'Move to Archive (Left Agency or Retired)'}
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span>{isHe ? 'ארכיון' : 'Archive'}</span>
                    </button>
                  )}
                  <button
                    onClick={() => onEdit(player)}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 transition-colors"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    <span>{t.editPlayer}</span>
                  </button>
                  <button
                    onClick={() => onQuickExtend(player)}
                    className="px-4 py-1.5 text-xs font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs transition-colors"
                  >
                    {t.extend}
                  </button>
                </>
              ) : (
                <>
                  {onArchive && (
                    <button
                      onClick={() => onArchive(player)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      <Edit className="w-3.5 h-3.5" />
                      <span>{isHe ? 'ערוך הערת ארכיון' : 'Edit Archive Note'}</span>
                    </button>
                  )}
                  {onRestore && (
                    <button
                      onClick={() => onRestore(player)}
                      className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{isHe ? 'החזר לסוכנות' : 'Restore to Agency'}</span>
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>

      </div>
    </div>
  );
};
