import React, { useState, useEffect } from 'react';
import { Player, AgentProfile, Language, Currency, TrackedPlayer, TrainingAgreementData, getPlayerParentClubName, getPlayerPlayingClubName } from '../types/player';
import { DEFAULT_AGENTS, findAgentProfile } from '../data/defaultAgents';
import { TrainingAgreementPanel } from './TrainingAgreementPanel';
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
  DollarSign, 
  Play, 
  Mail, 
  Phone, 
  Edit, 
  Clock, 
  Award,
  Sparkles,
  FileText,
  Trash2,
  Tag,
  Cake,
  UserCheck,
  Users,
  Save,
  Check,
  CalendarPlus
} from 'lucide-react';
import { findCountry } from '../data/countries';
import { getPlayerBirthdayInfo } from '../utils/birthdayAlerts';
import { ClubNameWatermark } from './ClubNameWatermark';

interface PlayerDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  player: Player | null;
  onEdit: (player: Player) => void;
  onQuickExtend: (player: Player) => void;
  onRequestDelete: (player: Player) => void;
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
  onNavigateToTracker?: () => void;
  canEditPlayers?: boolean;
  canDeletePlayers?: boolean;
}

export const PlayerDetailModal: React.FC<PlayerDetailModalProps> = ({
  isOpen,
  onClose,
  player,
  onEdit,
  onQuickExtend,
  onRequestDelete,
  onWatchVideo,
  language = 'en',
  currency = 'EUR',
  agents = DEFAULT_AGENTS,
  rosterType = 'female',
  nextTransferWindowDate = getDefaultNextTransferWindowDate(),
  trackedPlayers = [],
  onSaveTrainingAgreement,
  onSaveNotes,
  onNavigateToTracker,
  canEditPlayers = true,
  canDeletePlayers = true
}) => {
  const t = TRANSLATIONS[language];
  const isHe = language === 'he';
  const [activeTab, setActiveTab] = useState<'overview' | 'training-agreement' | 'contract' | 'notes'>('overview');
  const [notesDraft, setNotesDraft] = useState<string>(player?.notes || '');
  const [notesJustSaved, setNotesJustSaved] = useState<boolean>(false);

  useEffect(() => {
    setActiveTab('overview');
  }, [player?.id, isOpen]);

  useEffect(() => {
    setNotesDraft(player?.notes || '');
    setNotesJustSaved(false);
  }, [player?.id, player?.notes, isOpen]);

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 my-8 overflow-hidden">
        
        {/* Top Banner with Image and Quick Identity */}
        <div className="relative overflow-hidden bg-slate-900 text-white p-6 sm:p-8">
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="absolute right-4 top-4 rtl:right-auto rtl:left-4 z-20 p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="relative flex flex-col sm:flex-row items-start sm:items-center gap-5">
            {player.photoUrl ? (
              <img 
                src={player.photoUrl} 
                alt={player.name}
                referrerPolicy="no-referrer"
                className="relative z-10 w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-2 border-gold-400/60 shadow-lg shrink-0" 
              />
            ) : (
              <div className="relative z-10 w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gold-700 text-white font-extrabold flex items-center justify-center text-2xl border-2 border-gold-400/60 shrink-0">
                {player.name.slice(0, 2).toUpperCase()}
              </div>
            )}

            <div className="min-w-0 flex-1 relative py-1">
              <div className="pointer-events-none select-none absolute -inset-y-8 -inset-x-4">
                <ClubNameWatermark
                  clubName={getPlayerPlayingClubName(player)}
                  variant="banner"
                />
              </div>

              <div className="relative z-10">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded border ${
                    player.status === 'Injured'
                      ? 'bg-rose-500/20 text-rose-200 border-rose-500/40'
                      : player.status === 'Retired' || player.status === 'Left Agency'
                      ? 'bg-slate-700/70 text-slate-300 border-slate-600/60'
                      : player.status === 'On Loan'
                      ? 'bg-sky-500/20 text-sky-200 border-sky-500/40'
                      : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                  }`}>
                    {(rosterType === 'male' ? MALE_STATUS_TRANSLATIONS[language] : STATUS_TRANSLATIONS[language])[player.status] || player.status}
                  </span>

                  {/* Youth Category Badge */}
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${getYouthBadgeColor(youthCat)}`}>
                    {youthCat}
                  </span>

                  <span className="text-xs text-slate-400">
                    {POSITION_TRANSLATIONS[language][player.position] || player.position} {player.jerseyNumber > 0 && `· #${player.jerseyNumber}`}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight drop-shadow-[0_2px_10px_rgba(15,23,42,0.92)]">
                  {player.name}
                </h1>

                <div className="text-sm text-slate-300 mt-1 flex flex-wrap items-center gap-2 drop-shadow-[0_1px_6px_rgba(15,23,42,0.85)]">
                  <strong className="text-white">{getPlayerPlayingClubName(player)}</strong>
                  {player.isOnLoan && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-200 border border-sky-400/40">
                      <span>{t.onLoanBadge}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {isHe ? 'מועדון אם:' : 'Parent:'} {getPlayerParentClubName(player)}
                      </span>
                    </span>
                  )}
                  <span>·</span>
                  <span>{player.league}</span>
                  <span>·</span>
                  <span>{player.age} yrs ({player.nationality})</span>
                </div>
              </div>
            </div>

            {/* Contract countdown card */}
            <div className="relative z-10 bg-slate-800/80 border border-slate-700/80 rounded-xl p-3.5 text-right rtl:text-left shrink-0">
              <span className="text-[11px] text-slate-400 block">Agency Mandate Expiry:</span>
              <span className={`text-base font-bold font-mono-tabular block mt-0.5 ${
                is1MonthAlert ? 'text-amber-400' : 'text-emerald-400'
              }`}>
                {days < 0 ? `${Math.abs(days)}d Overdue` : `${days} Days Left`}
              </span>
              <div className="text-[11px] text-slate-400 font-mono-tabular mt-0.5">
                {formatDatePretty(player.contractExpiryDate)}
              </div>
            </div>
          </div>

          {/* 1-Month Critical Expiration Notification if active */}
          {is1MonthAlert && (
            <div className="mt-4 p-3 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-200 text-xs flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  <strong>1-Month Warning:</strong> Agency mandate expires in {days} days. Renew representation terms to secure exclusivity.
                </span>
              </div>
              {canEditPlayers && (
                <button
                  onClick={() => onQuickExtend(player)}
                  className="px-2.5 py-1 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded transition-colors whitespace-nowrap shrink-0"
                >
                  Renew Contract Now
                </button>
              )}
            </div>
          )}
        </div>

        {/* Tab navigation */}
        <div className="flex items-center overflow-x-auto scrollbar-none border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 bg-slate-50/50 dark:bg-slate-800/50 text-xs font-medium">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-3 px-3.5 sm:px-4 border-b-2 font-semibold whitespace-nowrap transition-colors ${
              activeTab === 'overview'
                ? 'border-gold-500 text-gold-700 dark:text-gold-300'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {language === 'he' ? 'סקירת שחקן/ית' : 'Player Overview & Vitals'}
          </button>
          <button
            onClick={() => setActiveTab('training-agreement')}
            className={`py-3 px-3.5 sm:px-4 border-b-2 font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
              activeTab === 'training-agreement'
                ? 'border-gold-500 text-gold-700 dark:text-gold-300'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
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
            className={`py-3 px-3.5 sm:px-4 border-b-2 font-semibold whitespace-nowrap transition-colors ${
              activeTab === 'contract'
                ? 'border-gold-500 text-gold-700 dark:text-gold-300'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {language === 'he' ? 'חוזה ייצוג סוכנות' : 'Agency Contract & Terms'}
          </button>
          <button
            onClick={() => setActiveTab('notes')}
            className={`py-3 px-3.5 sm:px-4 border-b-2 font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
              activeTab === 'notes'
                ? 'border-gold-500 text-gold-700 dark:text-gold-300'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <span>{isHe ? 'הערות ואסטרטגיה' : 'Notes & Strategy'}</span>
            {Boolean(player.notes && player.notes.trim()) && (
              <span
                className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"
                title={isHe ? 'יש הערות שמורות' : 'Has saved notes'}
              />
            )}
          </button>
        </div>

        {/* Tab Body */}
        <div className="p-6 space-y-5 max-h-[60vh] overflow-y-auto">
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 sm:col-span-2">
                  <span className="text-[11px] text-slate-500 block">Age Category</span>
                  <strong className="text-sm text-slate-900 dark:text-white">{youthCat}</strong>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 sm:col-span-2">
                  <span className="text-[11px] text-slate-500 block">Position</span>
                  <strong className="text-sm text-slate-900 dark:text-white">{POSITION_TRANSLATIONS[language][player.position] || player.position}</strong>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 col-span-2 sm:col-span-2">
                  <span className="text-[11px] text-slate-500 block">Dominant Foot</span>
                  <strong className="text-sm text-slate-900 dark:text-white">{player.dominantFoot}</strong>
                </div>

                {/* Market Valuation Box (includes Est. Training Compensation) */}
                {(() => {
                  const valResolved = resolvePlayerMarketValuation(
                    player,
                    rosterType,
                    nextTransferWindowDate,
                    currency,
                    undefined,
                    getSavedFemaleCpiPct()
                  );
                  const compEst = valResolved.compEst;
                  return (
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 col-span-2 sm:col-span-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[11px] text-slate-500 block">Market Valuation</span>
                        <strong className="text-sm text-emerald-700 dark:text-emerald-400 font-mono-tabular">
                          {valResolved.displayValue}
                        </strong>
                      </div>
                      <div className="mt-2 pt-2 border-t border-slate-200/80 dark:border-slate-700/70">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                            {t.estTrainingCompensation}:
                          </span>
                          {compEst.status === 'calculated' ? (
                            <strong className="text-sm text-emerald-700 dark:text-emerald-400 font-mono-tabular">
                              {formatCurrencyAmount(compEst.amountIls, 'ILS', currency)}
                              {currency !== 'ILS' && (
                                <span className="text-[10px] font-normal text-slate-500 ml-1 rtl:ml-0 rtl:mr-1">
                                  ({formatIls(compEst.amountIls)})
                                </span>
                              )}
                            </strong>
                          ) : (
                            <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                              {t.missingJoinedClubForComp}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5">
                          {t.estimatedAsOf.replace('{date}', formatDatePretty(compEst.targetDate))} ·{' '}
                          {rosterType === 'male' ? t.cat1GrossLabel : t.women50ThresholdLabel}
                        </span>
                        {player.isOnLoan && getPlayerParentClubName(player) && (
                          <span className="text-[10px] font-semibold text-sky-700 dark:text-sky-300 block mt-0.5">
                            {t.calculatedWithParentClubOnly}: {getPlayerParentClubName(player)}
                          </span>
                        )}
                        {compEst.status === 'calculated' && !compEst.isEligible && compEst.reason && (
                          <span className="text-[10px] text-rose-600 dark:text-rose-400 block mt-1 leading-snug">
                            {compEst.reason}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Birthday & Countdown Card */}
                <div className="p-3 rounded-lg bg-pink-50/60 dark:bg-pink-950/20 border border-pink-200/60 dark:border-pink-900/40 col-span-2 sm:col-span-3 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-pink-700 dark:text-pink-300 flex items-center gap-1">
                      <Cake className="w-3.5 h-3.5 text-pink-500" />
                      <span>Date of Birth / Birthday</span>
                    </span>
                    {bdayInfo && (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        bdayInfo.isToday
                          ? 'bg-rose-600 text-white animate-pulse'
                          : bdayInfo.isThisWeek
                          ? 'bg-pink-200 dark:bg-pink-900 text-pink-900 dark:text-pink-100'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}>
                        {bdayInfo.isToday ? 'TODAY! 🎉' : `in ${bdayInfo.daysUntil} days`}
                      </span>
                    )}
                  </div>
                  <strong className="text-sm text-slate-900 dark:text-white font-mono-tabular block mt-1">
                    {player.birthDate ? `${player.birthDate} (${player.age} yrs)` : `${player.age} yrs`}
                  </strong>
                </div>

                {/* Country Card */}
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 sm:col-span-3">
                  <span className="text-[11px] text-slate-500 block">Nationality & Country Code</span>
                  <strong className="text-sm text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5 mt-0.5">
                    <span>{player.nationality}</span>
                    {player.countryCode && (
                      <span className="text-xs text-slate-400 font-mono">({player.countryCode})</span>
                    )}
                    {country?.isEu && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                        {isHe ? 'דרכון אירופי (EU)' : 'EU Passport'}
                      </span>
                    )}
                  </strong>
                </div>

                {/* Joined Current Club Card */}
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 sm:col-span-3">
                  <span className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-emerald-600" />
                    <span>
                      {t.joinedCurrentClub}
                      {player.isOnLoan ? (isHe ? ' (מועדון אם)' : ' (Parent Club)') : ''}
                    </span>
                  </span>
                  <strong className="text-sm text-slate-900 dark:text-white font-mono-tabular block mt-0.5">
                    {formatJoinedClubDate(player.joinedCurrentClubDate) || (language === 'he' ? 'לא הוגדר' : 'Not specified')}
                  </strong>
                </div>

                {player.isOnLoan && (
                  <div className="p-3 rounded-lg bg-sky-50/70 dark:bg-sky-950/25 border border-sky-200/80 dark:border-sky-800/60 col-span-2 sm:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300 block">
                        {isHe ? 'מועדון האם (בעל הכרטיס · חישוב דמי השבחה)' : 'Parent Club (Rights Holder · Training Comp.)'}
                      </span>
                      <strong className="text-sm text-slate-900 dark:text-white">
                        {getPlayerParentClubName(player) || '—'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300 block">
                        {isHe ? 'קבוצה נוכחית בהשאלה' : 'Currently On Loan With'}
                      </span>
                      <strong className="text-sm text-slate-900 dark:text-white">
                        {player.loanClubName?.trim() || '—'}
                      </strong>
                    </div>
                  </div>
                )}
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

              {/* Video highlights reel */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-lg bg-emerald-600 text-white">
                    <Play className="w-4 h-4 fill-current" />
                  </div>
                  <div>
                    <strong className="text-sm text-slate-900 dark:text-white block">
                      Video Highlights Reel Available
                    </strong>
                    <span className="text-xs text-slate-500">
                      Match actions, defensive coverages, tactical analysis
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => onWatchVideo(
                    `${player.name} - Official Agency Reel`,
                    player.videoHighlightsUrl || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
                    player
                  )}
                  className="px-3.5 py-2 text-xs font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white transition-colors flex items-center gap-1.5 shrink-0"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{t.watchReel}</span>
                </button>
              </div>

              {/* Contact, Parent & Assigned Agent Info */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-3">
                <h4 className="font-bold uppercase tracking-wider text-slate-500 text-[11px]">
                  {language === 'he'
                    ? 'פרטי קשר, הורה מלווה וסוכן מטפל'
                    : 'Player Contact, Parent & Assigned Agent'}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-700 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <span className="text-[10px] text-slate-400 block">{t.playerPhone}</span>
                      <span className="font-mono-tabular font-semibold" dir="ltr">
                        {player.contactPhone || (language === 'he' ? 'לא הוזן' : 'Not provided')}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <span className="text-[10px] text-slate-400 block">{t.accompanyingParentName}</span>
                      <span className="font-semibold">
                        {player.parentName || (language === 'he' ? 'לא הוזן' : 'Not provided')}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <span className="text-[10px] text-slate-400 block">Email</span>
                      <span>{player.contactEmail || 'agency-rep@britsportgroup.com'}</span>
                    </div>
                  </div>

                  {(() => {
                    const agentObj = findAgentProfile(agents, player.assignedAgent);
                    return (
                      <div className="flex items-start gap-2">
                        <UserCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="text-[10px] text-slate-400 block">{t.assignedAgent}</span>
                          <strong className="text-slate-900 dark:text-white block">
                            {player.assignedAgent || t.unassigned}
                          </strong>
                          {agentObj && (agentObj.phone || agentObj.email) && (
                            <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-mono-tabular block mt-0.5">
                              {[agentObj.phone, agentObj.email].filter(Boolean).join(' · ')}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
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
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-3">
                <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                  Agency Representation Contract Breakdown
                </h4>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="text-slate-500 block">Representation Type:</span>
                    <strong className="text-slate-800 dark:text-slate-200 text-sm">
                      {player.representationType} Mandate
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Agency Commission Fee:</span>
                    <strong className="text-emerald-700 dark:text-emerald-400 text-sm font-mono-tabular">
                      {player.agencyFeePct}%
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Agreement Signed:</span>
                    <span className="font-mono-tabular text-slate-700 dark:text-slate-300">
                      {formatDatePretty(player.contractStartDate)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Agreement Expiration:</span>
                    <strong className="font-mono-tabular text-slate-900 dark:text-white">
                      {formatDatePretty(player.contractExpiryDate)}
                    </strong>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold ${badge.badgeClass}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClass}`}></span>
                      <span>{badge.label}</span>
                    </span>
                  </div>

                  {canEditPlayers && (
                    <button
                      onClick={() => onQuickExtend(player)}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs transition-colors"
                    >
                      {t.extend}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'notes' && (
            <div className="space-y-3 text-xs">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-3">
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
                      rows={6}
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
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 leading-relaxed resize-y"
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
        <div className="p-4 px-6 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 flex items-center justify-between">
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
            <div className="flex items-center gap-2">
              <button
                onClick={() => onEdit(player)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 transition-colors"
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
            </div>
          )}
        </div>

      </div>
    </div>
  );
};
