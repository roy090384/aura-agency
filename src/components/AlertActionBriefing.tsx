import React, { useMemo, useState } from 'react';
import {
  Player,
  AgentProfile,
  Language,
  getPlayerParentClubName,
  getPlayerPlayingClubName
} from '../types/player';
import { findAgentProfile } from '../data/defaultAgents';
import {
  getContractDaysRemaining,
  getContractUrgency,
  getUrgencyBadgeConfig,
  formatDatePretty
} from '../utils/contractAlerts';
import { getPlayerBirthdayInfo, BirthdayInfo } from '../utils/birthdayAlerts';
import {
  TRANSLATIONS,
  POSITION_TRANSLATIONS,
  MALE_POSITION_TRANSLATIONS,
  STATUS_TRANSLATIONS,
  MALE_STATUS_TRANSLATIONS,
  getYouthBadgeColor
} from '../translations/translations';
import { ClubCrestBadge, ClubNameWatermark } from './ClubNameWatermark';
import { getClubVisualTheme } from '../utils/clubShields';
import { normalizeSocialUrl } from '../utils/socialUrl';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Edit,
  Phone,
  User,
  UserCheck,
  CalendarPlus,
  Cake,
  AlertTriangle,
  Copy,
  Check,
  Globe,
  ArrowUpRight,
  BellRing,
  X,
  FileText
} from 'lucide-react';

export interface AlertTriageItem {
  key: string; // e.g. "contract:female:id" or "birthday:male:id"
  alertType: 'contract' | 'birthday';
  player: Player;
  rosterType: 'female' | 'male';
  contractDays: number;
  birthdayInfo: BirthdayInfo | null;
}

interface AlertActionBriefingProps {
  item: AlertTriageItem | null;
  currentIndex: number;
  totalCount: number;
  onPrevious: () => void;
  onNext: () => void;
  agents: AgentProfile[];
  onOpenFullDossier: (player: Player, rosterType: 'female' | 'male') => void;
  onQuickExtend: (player: Player, rosterType: 'female' | 'male') => void;
  onEditPlayer: (player: Player, rosterType: 'female' | 'male') => void;
  onCloseMobileDrawer?: () => void;
  language: Language;
  canEditPlayers: boolean;
}

export const AlertActionBriefing: React.FC<AlertActionBriefingProps> = ({
  item,
  currentIndex,
  totalCount,
  onPrevious,
  onNext,
  agents,
  onOpenFullDossier,
  onQuickExtend,
  onEditPlayer,
  onCloseMobileDrawer,
  language,
  canEditPlayers
}) => {
  const t = TRANSLATIONS[language];
  const isHe = language === 'he';
  const [copiedWish, setCopiedWish] = useState(false);
  const [copiedAlert, setCopiedAlert] = useState(false);

  const player = item?.player || null;
  const playingClubName = player ? getPlayerPlayingClubName(player) : '';
  const clubTheme = useMemo(
    () => getClubVisualTheme(playingClubName || 'FC'),
    [playingClubName]
  );

  if (!item || !player) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center flex flex-col items-center justify-center min-h-[380px]">
        <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-3">
          <BellRing className="w-6 h-6" />
        </div>
        <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">
          {isHe
            ? 'בחרו התראה מהרשימה לצפייה בפרטי החוזה, יום ההולדת ופעולות הטיפול המהירות.'
            : 'Select an alert from the triage queue to inspect contract details, birthday milestones, and quick actions.'}
        </p>
      </div>
    );
  }

  const isMale = item.rosterType === 'male';
  const posTranslations = isMale ? MALE_POSITION_TRANSLATIONS : POSITION_TRANSLATIONS;
  const statusTranslations = isMale ? MALE_STATUS_TRANSLATIONS : STATUS_TRANSLATIONS;
  const youthCat = player.youthCategory || 'Senior';
  const statusLabel = statusTranslations[language][player.status] || player.status;
  const posLabel = posTranslations[language][player.position] || player.position;

  const contractDays = getContractDaysRemaining(player.contractExpiryDate);
  const urgency = getContractUrgency(player.contractExpiryDate);
  const badge = getUrgencyBadgeConfig(urgency, contractDays);
  const birthdayInfo = item.birthdayInfo || getPlayerBirthdayInfo(player);
  const agentObj = findAgentProfile(agents, player.assignedAgent);
  const socialLink = normalizeSocialUrl(player.socialMediaUrl);

  const mandateProgressPct = (() => {
    if (contractDays < 0) return 100;
    const startMs = Date.parse(player.contractStartDate);
    const endMs = Date.parse(player.contractExpiryDate);
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      return Math.min(100, Math.max(12, Math.round(((365 - Math.min(365, contractDays)) / 365) * 100)));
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

  const handleCopyBirthdayMessage = async () => {
    if (!birthdayInfo) return;
    const firstName = player.name.split(' ')[0] || player.name;
    const msg = isHe
      ? `המון מזל טוב ${firstName}! 🎂 מאחלים לך יום הולדת ${birthdayInfo.upcomingAge} שמח, בריאות, הצלחה גדולה על המגרש והמשך דרך מוצלחת יחד — צוות BRIT SPORT GROUP.`
      : `Happy ${birthdayInfo.upcomingAge}th Birthday ${firstName}! 🎂 Wishing you a great year ahead on and off the pitch — BRIT SPORT GROUP.`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedWish(true);
      setTimeout(() => setCopiedWish(false), 2000);
    } catch {
      // ignore clipboard error
    }
  };

  const handleCopySingleAlert = async () => {
    const expiryStatus =
      contractDays < 0
        ? isHe
          ? `פג לפני ${Math.abs(contractDays)} ימים`
          : `${Math.abs(contractDays)}d overdue`
        : contractDays === 0
        ? t.expiresToday
        : isHe
        ? `פוקע בעוד ${contractDays} ימים`
        : `Expires in ${contractDays}d`;

    const lines: string[] = [];
    lines.push(
      isHe
        ? `*BRIT SPORT GROUP — התראת שחקן*`
        : `*BRIT SPORT GROUP — Player Alert Brief*`
    );
    lines.push(
      `• *${player.name}* (${playingClubName || 'Free Agent'}${youthCat !== 'Senior' ? ` · ${youthCat}` : ''})`
    );
    lines.push(
      `  📄 ${isHe ? 'חוזה:' : 'Contract:'} ${expiryStatus} (${formatDatePretty(player.contractExpiryDate)})`
    );
    if (birthdayInfo && (item.alertType === 'birthday' || birthdayInfo.daysUntil <= 30)) {
      const bdayWhen = birthdayInfo.isToday
        ? t.birthdayToday
        : t.birthdayInDays.replace('{days}', String(birthdayInfo.daysUntil));
      lines.push(
        `  🎂 ${bdayWhen} · ${t.turningAge.replace('{age}', String(birthdayInfo.upcomingAge))} (${birthdayInfo.formattedDate})`
      );
    }
    if (player.assignedAgent) {
      lines.push(`  👤 ${isHe ? 'סוכן:' : 'Agent:'} ${player.assignedAgent}`);
    }
    if (player.contactPhone) {
      lines.push(`  📞 ${player.contactPhone}`);
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedAlert(true);
      setTimeout(() => setCopiedAlert(false), 2000);
    } catch {
      // ignore clipboard error
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden flex flex-col">
      {/* Top Gold Hairline */}
      <div className="h-1 w-full bg-gradient-to-r from-gold-400 via-gold-500 to-amber-500 shrink-0" />

      {/* Top Navigation & Open Full Dossier Bar */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-900/90 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPrevious}
              disabled={totalCount <= 1}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors"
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
            >
              <span>{t.nextPlayer}</span>
              <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopySingleAlert}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
              title={isHe ? 'העתק התראה זו' : 'Copy this alert'}
            >
              {copiedAlert ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-emerald-700 dark:text-emerald-300">
                    {isHe ? 'הועתק' : 'Copied'}
                  </span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                  <span>{isHe ? 'העתק התראה' : 'Copy Alert'}</span>
                </>
              )}
            </button>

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
        </div>

        <button
          type="button"
          onClick={() => onOpenFullDossier(player, item.rosterType)}
          className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-gold-600 dark:hover:bg-gold-500 text-white text-xs font-bold shadow-2xs transition-colors flex items-center justify-center gap-2"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{t.openFullDossier}</span>
        </button>
      </div>

      {/* Dark Navy Hero Banner */}
      <div className="relative overflow-hidden bg-slate-950 text-white p-4 sm:p-5 border-b border-slate-800">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(ellipse at 25% 20%, ${clubTheme.primary}38 0%, rgba(15, 23, 42, 0.35) 58%, rgba(2, 6, 23, 0.95) 100%)`
          }}
        />

        <div className="relative flex items-center gap-3.5">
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
          </div>

          <div className="min-w-0 flex-1 relative py-0.5">
            <div className="pointer-events-none select-none absolute -inset-y-6 -inset-x-3">
              <ClubNameWatermark clubName={playingClubName} variant="banner" />
            </div>

            <div className="relative z-10">
              <div className="flex flex-wrap items-center gap-1.5 mb-1 text-[11px] font-semibold text-slate-300">
                <span
                  className={`font-bold ${
                    item.alertType === 'birthday'
                      ? 'text-pink-300'
                      : urgency === 'EXPIRED'
                      ? 'text-rose-300'
                      : 'text-amber-300'
                  }`}
                >
                  {item.alertType === 'birthday'
                    ? isHe
                      ? 'התראת יום הולדת'
                      : 'Birthday Alert'
                    : isHe
                    ? 'התראת חוזה'
                    : 'Contract Alert'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{isMale ? t.menYouthDivision : t.womenDivision}</span>
                {youthCat !== 'Senior' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular text-white font-bold">{youthCat}</span>
                  </>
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
                <span>{posLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{statusLabel}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Action Briefing Body */}
      <div className="p-4 space-y-3.5 text-xs">
        {/* Contract Mandate Countdown + Primary Quick Extend CTA */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
              <AlertTriangle
                className={`w-3.5 h-3.5 shrink-0 ${
                  urgency === 'EXPIRED'
                    ? 'text-rose-500'
                    : urgency === 'CRITICAL_1_MONTH'
                    ? 'text-amber-500'
                    : 'text-emerald-600'
                }`}
              />
              <span>{t.thContractExpiry}</span>
            </div>

            <span className={`font-mono-tabular text-xs font-extrabold ${badge.textClass}`}>
              {badge.label}
            </span>
          </div>

          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${progressColorClass}`}
              style={{ width: `${mandateProgressPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
            <span>{formatDatePretty(player.contractStartDate)}</span>
            <span className="font-sans text-[10px]">
              {player.representationType} ({player.agencyFeePct}%)
            </span>
            <span className="font-bold text-slate-800 dark:text-slate-200">
              {formatDatePretty(player.contractExpiryDate)}
            </span>
          </div>

          {canEditPlayers && (
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onQuickExtend(player, item.rosterType)}
                className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors inline-flex items-center justify-center gap-1.5 shadow-2xs"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>{isHe ? 'הארך הסכם ייצוג' : 'Extend Contract'}</span>
              </button>
              <button
                type="button"
                onClick={() => onEditPlayer(player, item.rosterType)}
                title={t.editPlayer}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
              >
                <Edit className="w-3.5 h-3.5" />
                <span>{t.editPlayer}</span>
              </button>
            </div>
          )}
        </div>

        {/* Birthday Milestone Card (highlighted on Birthday Alerts or upcoming <= 30d) */}
        {birthdayInfo && (
          <div
            className={`rounded-xl border p-3.5 space-y-2.5 ${
              birthdayInfo.isToday
                ? 'border-pink-300 dark:border-pink-700 bg-pink-50/50 dark:bg-pink-950/25'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/35'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                <Cake className="w-3.5 h-3.5 text-pink-600 dark:text-pink-400 shrink-0" />
                <span>{t.birthdays}</span>
              </div>

              <span className="font-mono-tabular text-xs font-extrabold text-pink-700 dark:text-pink-300">
                {birthdayInfo.isToday
                  ? t.birthdayToday
                  : t.birthdayInDays.replace('{days}', String(birthdayInfo.daysUntil))}
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
              <span>
                {t.turningAge.replace('{age}', String(birthdayInfo.upcomingAge))}
              </span>
              <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                {birthdayInfo.formattedDate} ({birthdayInfo.birthDate})
              </span>
            </div>

            <button
              type="button"
              onClick={handleCopyBirthdayMessage}
              className="w-full py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold transition-colors inline-flex items-center justify-center gap-1.5"
            >
              {copiedWish ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-emerald-700 dark:text-emerald-300">
                    {isHe ? 'ברכת יום הולדת הועתקה!' : 'Birthday Greeting Copied!'}
                  </span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-pink-500" />
                  <span>{isHe ? 'העתק ברכת יום הולדת לוואטסאפ' : 'Copy Birthday Greeting'}</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Direct Contacts & Social (2x2 Grid, No Agency Email) */}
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

        {/* Agent Strategy / Notes */}
        {player.notes && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1">
            <div className="text-[10px] font-semibold text-slate-400 flex items-center gap-1 uppercase tracking-wider">
              <FileText className="w-3 h-3" />
              <span>{t.thAgentStrategy}</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {player.notes}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
