import React, { useMemo } from 'react';
import {
  Player,
  AgentProfile,
  Language,
  Currency,
  getPlayerParentClubName,
  getPlayerPlayingClubName,
  isPlayerActiveInAgency,
  getLatestTalkLog
} from '../types/player';
import {
  getTalkChannelLabel,
  getPlayerStatusToneClass,
  getPlayerStatusDotClass,
  renderChannelIcon
} from './PlayerTalkLogModal';
import { findAgentProfile } from '../data/defaultAgents';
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
  MALE_POSITION_TRANSLATIONS,
  STATUS_TRANSLATIONS,
  MALE_STATUS_TRANSLATIONS,
  getYouthBadgeColor
} from '../translations/translations';
import { formatCurrencyAmount } from '../utils/currency';
import {
  resolvePlayerMarketValuation,
  evaluateFemaleMinorTransferEligibility,
  formatIls,
  getSavedFemaleCpiPct
} from '../utils/trainingCompensation';
import { FemaleMinorEligibilityCard } from './FemaleMinorEligibilityCard';
import { ClubCrestBadge, ClubNameWatermark } from './ClubNameWatermark';
import { getClubVisualTheme } from '../utils/clubShields';
import { findCountry, isEuCountry } from '../data/countries';
import { normalizeSocialUrl } from '../utils/socialUrl';
import { IfaClub } from '../data/ifaClubs';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Edit,
  Trash2,
  Phone,
  User,
  UserCheck,
  Globe,
  ArrowUpRight,
  Play,
  Calculator,
  CalendarPlus,
  X,
  Users,
  Archive,
  RotateCcw,
  MessageSquarePlus,
  ArrowRight
} from 'lucide-react';

interface PlayerQuickInspectorProps {
  player: Player | null;
  rosterType: 'female' | 'male';
  currentIndex: number;
  totalCount: number;
  onPrevious: () => void;
  onNext: () => void;
  onOpenFullDossier: (player: Player, rosterType: 'female' | 'male') => void;
  onEditPlayer: (player: Player, rosterType: 'female' | 'male') => void;
  onQuickExtend: (player: Player, rosterType: 'female' | 'male') => void;
  onRequestDeletePlayer: (player: Player, rosterType: 'female' | 'male') => void;
  onArchivePlayer?: (player: Player, rosterType: 'female' | 'male') => void;
  onRestorePlayer?: (player: Player, rosterType: 'female' | 'male') => void;
  onOpenTalkLog?: (player: Player, rosterType: 'female' | 'male') => void;
  onWatchVideo?: (player: Player) => void;
  onCloseMobileDrawer?: () => void;
  language: Language;
  currency: Currency;
  agents: AgentProfile[];
  clubs?: IfaClub[];
  nextTransferWindowDate: string;
  canEditPlayers: boolean;
  canDeletePlayers: boolean;
}

export const PlayerQuickInspector: React.FC<PlayerQuickInspectorProps> = ({
  player,
  rosterType,
  currentIndex,
  totalCount,
  onPrevious,
  onNext,
  onOpenFullDossier,
  onEditPlayer,
  onQuickExtend,
  onRequestDeletePlayer,
  onArchivePlayer,
  onRestorePlayer,
  onOpenTalkLog,
  onWatchVideo,
  onCloseMobileDrawer,
  language,
  currency,
  agents,
  clubs,
  nextTransferWindowDate,
  canEditPlayers,
  canDeletePlayers
}) => {
  const t = TRANSLATIONS[language];
  const isHe = language === 'he';
  const isMale = rosterType === 'male';
  const posTranslations = isMale ? MALE_POSITION_TRANSLATIONS : POSITION_TRANSLATIONS;
  const statusTranslations = isMale ? MALE_STATUS_TRANSLATIONS : STATUS_TRANSLATIONS;
  const femaleCpiPct = useMemo(() => getSavedFemaleCpiPct(), []);

  const playingClubName = player ? getPlayerPlayingClubName(player) : '';
  const clubTheme = useMemo(
    () => getClubVisualTheme(playingClubName || 'FC'),
    [playingClubName]
  );

  if (!player) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center flex flex-col items-center justify-center min-h-[380px]">
        <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-3">
          <Users className="w-6 h-6" />
        </div>
        <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">
          {t.selectPlayerHint}
        </p>
      </div>
    );
  }

  const days = getContractDaysRemaining(player.contractExpiryDate);
  const urgency = getContractUrgency(player.contractExpiryDate);
  const badge = getUrgencyBadgeConfig(urgency, days);
  const youthCat = player.youthCategory || 'Senior';
  const statusLabel = statusTranslations[language][player.status] || player.status;
  const country = findCountry(player.nationality, player.countryCode);
  const hasEuPassport = isEuCountry(player.nationality, player.countryCode);
  const agentObj = findAgentProfile(agents, player.assignedAgent);
  const socialLink = normalizeSocialUrl(player.socialMediaUrl);
  const latestTalk = getLatestTalkLog(player);
  const talkCount = Array.isArray(player.talkLogs) ? player.talkLogs.length : 0;

  const valResolved = resolvePlayerMarketValuation(
    player,
    rosterType,
    nextTransferWindowDate,
    currency,
    clubs,
    femaleCpiPct
  );
  const compEst = valResolved.compEst;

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

  const progressColorClass =
    urgency === 'EXPIRED' || urgency === 'CRITICAL_1_MONTH'
      ? 'bg-rose-500'
      : urgency === 'APPROACHING_3_MONTHS'
      ? 'bg-amber-500'
      : 'bg-emerald-500';

  const femaleMinorResult =
    rosterType === 'female'
      ? evaluateFemaleMinorTransferEligibility({
          birthDate: player.birthDate,
          exactAge: player.age,
          targetDate: nextTransferWindowDate,
          hasTrainingAgreement: player.femaleRegData?.hasTrainingAgreement,
          trainingAgreementStartDate: player.femaleRegData?.trainingAgreementStartDate,
          trainingAgreementExpiryDate: player.femaleRegData?.trainingAgreementExpiryDate,
          noticeSubmittedDate: player.femaleRegData?.noticeSubmittedDate,
          secondHalfStartDate: player.femaleRegData?.secondHalfStartDate,
          midSeasonPrimaryMinutesPct: player.femaleRegData?.midSeasonPrimaryMinutesPct,
          midSeasonSecondaryMinutesPct: player.femaleRegData?.midSeasonSecondaryMinutesPct
        })
      : null;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden flex flex-col">
      {/* Top Gold Hairline */}
      <div className="h-1 w-full bg-gradient-to-r from-gold-400 via-gold-500 to-amber-500 shrink-0" />

      {/* Top Navigation & Primary Open Dossier Bar */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPrevious}
              disabled={totalCount <= 1}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors"
              title={t.previousPlayer}
            >
              <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
              <span>{t.previousPlayer}</span>
            </button>

            <span className="px-2 text-[11px] font-mono-tabular font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {totalCount > 0 ? `${currentIndex + 1} / ${totalCount}` : '0 / 0'}
            </span>

            <button
              type="button"
              onClick={onNext}
              disabled={totalCount <= 1}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors"
              title={t.nextPlayer}
            >
              <span>{t.nextPlayer}</span>
              <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
            </button>
          </div>

          {onCloseMobileDrawer && (
            <button
              type="button"
              onClick={onCloseMobileDrawer}
              aria-label={t.close}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors lg:hidden"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpenFullDossier(player, rosterType)}
          className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-gold-600 dark:hover:bg-gold-500 text-white text-xs font-bold shadow-2xs transition-colors flex items-center justify-center gap-2"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{t.openFullDossier}</span>
        </button>
      </div>

      {/* Dark Navy Hero Identity Banner with Club Watermark */}
      <div className="relative overflow-hidden bg-slate-950 text-white p-4 sm:p-5 border-b border-slate-800">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(ellipse at 25% 20%, ${clubTheme.primary}38 0%, rgba(15, 23, 42, 0.3) 58%, rgba(2, 6, 23, 0.94) 100%)`
          }}
        />

        <div className="relative flex items-center gap-3.5">
          {/* Gold Framed Avatar + Live Dot */}
          <div className="relative z-10 shrink-0">
            <div className="p-0.5 rounded-2xl bg-gradient-to-br from-gold-300 via-gold-500 to-amber-700/70 shadow-md">
              {player.photoUrl ? (
                <img
                  src={player.photoUrl}
                  alt={player.name}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-[14px] object-cover bg-slate-900"
                />
              ) : (
                <div className="w-16 h-16 rounded-[14px] bg-gradient-to-br from-gold-600 to-amber-800 text-white font-extrabold flex items-center justify-center text-lg">
                  {player.name.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>
            <span
              title={statusLabel}
              className={`absolute -bottom-1 -right-1 rtl:-right-auto rtl:-left-1 w-3.5 h-3.5 rounded-full border-2 border-slate-950 ${statusDotClass}`}
            />
          </div>

          {/* Name + Club Watermark */}
          <div className="min-w-0 flex-1 relative py-0.5">
            <div className="pointer-events-none select-none absolute -inset-y-6 -inset-x-3">
              <ClubNameWatermark clubName={playingClubName} variant="banner" />
            </div>

            <div className="relative z-10">
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                <span
                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                    player.status === 'Injured'
                      ? 'bg-rose-500/20 text-rose-200 border-rose-500/40'
                      : player.status === 'Retired' || player.status === 'Left Agency'
                      ? 'bg-slate-700/70 text-slate-300 border-slate-600/60'
                      : player.status === 'On Loan'
                      ? 'bg-sky-500/20 text-sky-200 border-sky-500/40'
                      : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                  }`}
                >
                  {statusLabel}
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-slate-200 border border-white/15">
                  {youthCat}
                </span>
                <span className="text-[10px] font-semibold text-slate-300">
                  {isMale ? t.menYouthDivision : t.womenDivision}
                </span>
                {player.jerseyNumber > 0 && (
                  <span className="text-[10px] font-mono-tabular font-bold text-gold-300">
                    #{player.jerseyNumber}
                  </span>
                )}
              </div>

              <h3 className="text-lg font-extrabold text-white tracking-tight leading-snug break-words">
                {player.name}
              </h3>

              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-200">
                <ClubCrestBadge clubName={playingClubName} sizeClass="w-4 h-4" />
                <span className="font-semibold text-white break-words">
                  {playingClubName || 'Free Agent'}
                </span>
                {player.isOnLoan && getPlayerParentClubName(player) && (
                  <span className="text-[10px] text-sky-300 font-medium">
                    ({isHe ? 'מושאל/ת מ-' : 'Loan from '}
                    {getPlayerParentClubName(player)})
                  </span>
                )}
              </div>

              <div className="mt-1 text-[11px] text-slate-400 flex flex-wrap items-center gap-1.5">
                <span className="truncate max-w-[170px]">{player.league}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {player.age} {isHe ? 'שנים' : 'yrs'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{country ? (isHe ? country.hebrewName : country.name) : player.nationality}</span>
                {hasEuPassport && (
                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-200 border border-indigo-400/35">
                    {isHe ? 'דרכון אירופי' : 'EU'}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="p-4 space-y-3.5 text-xs">
        {!isPlayerActiveInAgency(player) && (
          <div className="rounded-xl border border-amber-300/80 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/30 p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-900 dark:text-amber-200">
                <Archive className="w-3.5 h-3.5 shrink-0" />
                <span>{isHe ? 'בארכיון הסוכנות' : 'Archived Player'}</span>
              </span>
              {player.archivedAt && (
                <span className="text-[10px] font-mono-tabular text-amber-800 dark:text-amber-300">
                  {formatDatePretty(player.archivedAt)}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
              {player.archiveReason || (isHe ? 'לא נרשמה סיבת עזיבה/פרישה.' : 'No exit or retirement note recorded.')}
            </p>
          </div>
        )}

        {/* Prominent Latest Status & Talk Log Card */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/45 p-3 space-y-2 shadow-2xs">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {isHe ? 'סטטוס עדכני' : 'Latest Status'}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-bold ${getPlayerStatusToneClass(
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
                onClick={() => onOpenTalkLog(player, rosterType)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-gold-600 dark:hover:bg-gold-500 text-white text-[11px] font-bold transition-colors shrink-0"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>
                  {talkCount > 0
                    ? isHe
                      ? `יומן שיחות (${talkCount})`
                      : `Talk Log (${talkCount})`
                    : isHe
                    ? 'הוסף שיחה'
                    : 'Log Talk'}
                </span>
              </button>
            )}
          </div>

          {latestTalk ? (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                  {renderChannelIcon(latestTalk.channel, 'w-3 h-3 text-emerald-600 dark:text-emerald-400')}
                  <span>{getTalkChannelLabel(latestTalk.channel, isHe)}</span>
                </span>
                <span className="font-mono-tabular">
                  {formatDatePretty(latestTalk.date)} · {latestTalk.loggedBy}
                </span>
              </div>
              <p className="text-[11px] text-slate-700 dark:text-slate-200 leading-relaxed line-clamp-3 break-words">
                {latestTalk.summary}
              </p>
              {latestTalk.nextAction && (
                <div className="flex items-start gap-1 text-[10px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/35 px-2 py-1 rounded-md">
                  <ArrowRight className="w-3 h-3 shrink-0 mt-0.5 rtl:rotate-180" />
                  <span className="line-clamp-1">
                    {isHe ? 'צעד הבא: ' : 'Next: '}
                    {latestTalk.nextAction}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <p className="pt-1.5 border-t border-slate-100 dark:border-slate-700/60 text-[11px] text-slate-400 italic">
              {isHe
                ? 'עדיין לא נרשמו שיחות. לחץ/י על "הוסף שיחה" לתיעוד העדכון האחרון.'
                : 'No talk entries logged yet. Click "Log Talk" to record the latest update.'}
            </p>
          )}
        </div>

        {/* 3-Column Vitals Strip */}
        <div className="grid grid-cols-3 divide-x rtl:divide-x-reverse divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="p-2.5 min-w-0">
            <div className="text-[10px] text-slate-500 dark:text-slate-400">{t.youthCategory}</div>
            <div className="font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1">
              <span className={`px-1.5 py-0.2 rounded text-[10px] border ${getYouthBadgeColor(youthCat)}`}>
                {youthCat}
              </span>
            </div>
          </div>
          <div className="p-2.5 min-w-0">
            <div className="text-[10px] text-slate-500 dark:text-slate-400">{t.thPosition}</div>
            <div className="font-bold text-slate-900 dark:text-white mt-0.5 leading-snug break-words text-[11px]">
              {posTranslations[language][player.position] || player.position}
            </div>
          </div>
          <div className="p-2.5 min-w-0">
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              {isHe ? 'רגל' : 'Foot'}
            </div>
            <div className="font-bold text-slate-900 dark:text-white mt-0.5">
              {player.dominantFoot}
            </div>
          </div>
        </div>

        {/* Mandate Timeline Bar */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t.thContractExpiry}
            </span>
            <div className="flex items-center gap-1.5">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${badge.badgeClass}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClass}`} />
                <span className="font-mono-tabular">{badge.label}</span>
              </span>
              {canEditPlayers && (
                <button
                  type="button"
                  onClick={() => onQuickExtend(player, rosterType)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900 font-bold text-[10px] transition-colors"
                >
                  <CalendarPlus className="w-3 h-3" />
                  <span>{t.extend}</span>
                </button>
              )}
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${progressColorClass}`}
              style={{ width: `${mandateProgressPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-500 dark:text-slate-400">
            <span>{formatDatePretty(player.contractStartDate)}</span>
            {formatJoinedClubDate(player.joinedCurrentClubDate) && (
              <span>
                {t.joinedClubShort}: {formatJoinedClubDate(player.joinedCurrentClubDate)}
              </span>
            )}
            <span>{formatDatePretty(player.contractExpiryDate)}</span>
          </div>
        </div>

        {/* Valuation & Est. Training Compensation */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">{t.thMarketValue}</div>
              <div className="text-sm font-extrabold text-slate-900 dark:text-white font-mono-tabular mt-0.5">
                {valResolved.displayValue}
              </div>
            </div>

            <div className="min-w-0 text-right rtl:text-left">
              <div className="text-[10px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 justify-end rtl:justify-start">
                <Calculator className="w-3 h-3 text-emerald-600 shrink-0" />
                <span>{t.estTrainingCompensation}</span>
              </div>
              {compEst.status === 'calculated' ? (
                <div className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 font-mono-tabular mt-0.5">
                  {formatCurrencyAmount(compEst.amountIls, 'ILS', currency)}
                  {currency !== 'ILS' && (
                    <span className="block text-[10px] font-normal text-slate-400">
                      ({formatIls(compEst.amountIls)})
                    </span>
                  )}
                </div>
              ) : (
                <div className="text-[11px] font-medium text-amber-600 dark:text-amber-400 mt-0.5">
                  {t.missingJoinedClubForComp}
                </div>
              )}
            </div>
          </div>

          {player.isOnLoan && getPlayerParentClubName(player) && (
            <div className="text-[10px] font-semibold text-sky-700 dark:text-sky-300 pt-1 border-t border-slate-100 dark:border-slate-800">
              {t.calculatedWithParentClubOnly}: {getPlayerParentClubName(player)}
            </div>
          )}

          {femaleMinorResult?.isMinor && (
            <div className="pt-1">
              <FemaleMinorEligibilityCard
                result={femaleMinorResult}
                language={language}
                variant="compact"
              />
            </div>
          )}
        </div>

        {/* Highlights Reel Action */}
        {player.videoHighlightsUrl && onWatchVideo ? (
          <button
            type="button"
            onClick={() => onWatchVideo(player)}
            className="w-full py-2 px-3 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white border border-slate-800 dark:border-slate-700 text-xs font-bold transition-colors flex items-center justify-center gap-2"
          >
            <Play className="w-3.5 h-3.5 text-emerald-400 fill-current" />
            <span>{t.watchReel}</span>
          </button>
        ) : null}

        {/* 2x2 Contact & Social Profile Tiles (No Agency Email) */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 min-w-0">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Phone className="w-3 h-3 text-emerald-600 shrink-0" />
              <span className="truncate">{t.playerPhone}</span>
            </div>
            {player.contactPhone ? (
              <a
                href={`tel:${player.contactPhone}`}
                dir="ltr"
                className="mt-0.5 block text-[11px] font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400 hover:underline break-all"
              >
                {player.contactPhone}
              </a>
            ) : (
              <span className="mt-0.5 block text-[11px] text-slate-400">—</span>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 min-w-0">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <User className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate">{t.accompanyingParentName}</span>
            </div>
            <div className="mt-0.5 text-[11px] font-bold text-slate-800 dark:text-slate-200 break-words leading-snug">
              {player.parentName || '—'}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 min-w-0">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <UserCheck className="w-3 h-3 text-emerald-600 shrink-0" />
              <span className="truncate">{t.assignedAgent}</span>
            </div>
            <div className="mt-0.5 text-[11px] font-bold text-slate-800 dark:text-slate-200 break-words leading-snug">
              {player.assignedAgent || '—'}
            </div>
            {agentObj?.phone && (
              <a
                href={`tel:${agentObj.phone}`}
                dir="ltr"
                className="text-[10px] font-mono-tabular text-emerald-700 dark:text-emerald-400 hover:underline block"
              >
                {agentObj.phone}
              </a>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 min-w-0">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Globe className="w-3 h-3 text-sky-600 shrink-0" />
              <span className="truncate">{t.socialMediaProfile}</span>
            </div>
            {socialLink ? (
              <a
                href={socialLink.href}
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 dark:text-sky-400 hover:underline break-all leading-snug max-w-full"
              >
                <span className="break-all">{socialLink.display}</span>
                <ArrowUpRight className="w-3 h-3 shrink-0" />
              </a>
            ) : (
              <span className="mt-0.5 block text-[11px] text-slate-400">—</span>
            )}
          </div>
        </div>

        {/* Bottom Quick Edit / Archive / Restore / Delete Bar */}
        {(canEditPlayers || canDeletePlayers) && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            {canEditPlayers && !isPlayerActiveInAgency(player) && onRestorePlayer && (
              <button
                type="button"
                onClick={() => onRestorePlayer(player, rosterType)}
                className="flex-1 py-1.5 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors inline-flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isHe ? 'החזר לסוכנות' : 'Restore to Agency'}</span>
              </button>
            )}
            {canEditPlayers && (
              <button
                type="button"
                onClick={() => onEditPlayer(player, rosterType)}
                className="flex-1 py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors inline-flex items-center justify-center gap-1.5"
              >
                <Edit className="w-3.5 h-3.5" />
                <span>{t.editPlayer}</span>
              </button>
            )}
            {canEditPlayers && isPlayerActiveInAgency(player) && onArchivePlayer && (
              <button
                type="button"
                onClick={() => onArchivePlayer(player, rosterType)}
                title={isHe ? 'העבר לארכיון (פרש/ה או עזב/ה)' : 'Move to Archive (Left Agency / Retired)'}
                className="py-1.5 px-3 rounded-lg border border-amber-300/80 dark:border-amber-800/70 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-xs font-semibold text-amber-800 dark:text-amber-300 transition-colors inline-flex items-center justify-center gap-1.5"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>{isHe ? 'ארכיון' : 'Archive'}</span>
              </button>
            )}
            {canDeletePlayers && (
              <button
                type="button"
                onClick={() => onRequestDeletePlayer(player, rosterType)}
                className="py-1.5 px-3 rounded-lg border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold text-rose-600 dark:text-rose-400 transition-colors inline-flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.quickDelete}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
