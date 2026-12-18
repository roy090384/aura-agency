import React, { useMemo, useState } from 'react';
import {
  Player,
  Language,
  SupportedYouthMatchTier,
  YouthMatchTimelineItem,
  getPlayerPlayingClubName
} from '../types/player';
import { MALE_POSITION_TRANSLATIONS } from '../translations/translations';
import { getClubVisualTheme, getClubLogoUrl } from '../utils/clubShields';
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Clock,
  ExternalLink,
  Navigation,
  Copy,
  Check,
  Trophy,
  AlertTriangle,
  Users,
  CalendarDays,
  X,
  ArrowUpRight,
  Phone
} from 'lucide-react';

interface MatchScoutBriefingProps {
  match: YouthMatchTimelineItem | null;
  currentIndex: number;
  totalCount: number;
  onPrevious: () => void;
  onNext: () => void;
  playerById: Map<string, Player>;
  onSelectPlayer: (player: Player, rosterType: 'female' | 'male') => void;
  isOverlap: boolean;
  isDoubleheader: boolean;
  isAgencyMatchup: boolean;
  overlappingMatches: YouthMatchTimelineItem[];
  doubleheaderMatches: YouthMatchTimelineItem[];
  onJumpToMatch: (matchId: string) => void;
  onCloseMobileDrawer?: () => void;
  language: Language;
}

function formatTimeHHMM(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

function formatMatchDatePretty(iso: string, locale: string, isHe: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);

  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  const formatted = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  }).format(d);

  if (sameDay(d, today)) return `${isHe ? 'היום' : 'Today'} · ${formatted}`;
  if (sameDay(d, tomorrow)) return `${isHe ? 'מחר' : 'Tomorrow'} · ${formatted}`;
  return formatted;
}

function getRelativeCountdown(
  iso: string,
  hasTime: boolean,
  isHe: boolean
): { label: string; isLive: boolean; isUrgent: boolean } {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return { label: '', isLive: false, isUrgent: false };
  const diffMs = ts - Date.now();

  if (hasTime && diffMs <= 0 && diffMs >= -2 * 60 * 60 * 1000) {
    return { label: isHe ? 'משחק חי' : 'LIVE', isLive: true, isUrgent: true };
  }
  if (diffMs < 0) {
    return { label: isHe ? 'היום' : 'Today', isLive: false, isUrgent: true };
  }

  const hours = diffMs / (1000 * 60 * 60);
  if (hours < 24) {
    const rounded = Math.max(1, Math.round(hours));
    return {
      label: isHe ? `בעוד ${rounded} ש׳` : `In ${rounded}h`,
      isLive: false,
      isUrgent: true
    };
  }

  const days = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
  return {
    label: days === 1 ? (isHe ? 'מחר' : 'Tomorrow') : isHe ? `בעוד ${days} ימים` : `In ${days}d`,
    isLive: false,
    isUrgent: days <= 2
  };
}

function getTierBadgeStyle(tier: SupportedYouthMatchTier): string {
  switch (tier) {
    case 'U14':
      return 'bg-cyan-500/20 text-cyan-200 border-cyan-400/35';
    case 'U15':
      return 'bg-violet-500/20 text-violet-200 border-violet-400/35';
    case 'U16':
      return 'bg-blue-500/20 text-blue-200 border-blue-400/35';
    case 'U17':
      return 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35';
    case 'U19':
      return 'bg-amber-500/20 text-amber-200 border-amber-400/35';
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'PL';
}

function getGoogleMapsUrl(venue: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue)}`;
}

const BriefingClubBadge: React.FC<{
  teamName: string;
  logoUrl?: string;
  highlighted?: boolean;
}> = ({ teamName, logoUrl, highlighted = false }) => {
  const theme = useMemo(() => getClubVisualTheme(teamName), [teamName]);
  const resolvedLogoUrl = useMemo(
    () => logoUrl || getClubLogoUrl(teamName),
    [logoUrl, teamName]
  );
  const [imgFailed, setImgFailed] = useState(false);

  if (resolvedLogoUrl && !imgFailed) {
    return (
      <div
        className={`w-12 h-12 rounded-2xl bg-white p-1.5 flex items-center justify-center shrink-0 shadow-md ${
          highlighted ? 'ring-2 ring-gold-400' : 'ring-1 ring-white/20'
        }`}
      >
        <img
          src={resolvedLogoUrl}
          alt={teamName}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div className="w-12 h-12 relative flex items-center justify-center shrink-0 select-none">
      <svg viewBox="0 0 36 40" className="w-full h-full" aria-hidden="true">
        <path
          d="M18 2 L33 7.5 V19 C33 28.5 26.2 35.4 18 38.5 C9.8 35.4 3 28.5 3 19 V7.5 L18 2 Z"
          fill={theme.primary}
          stroke={highlighted ? '#F59E0B' : theme.secondary}
          strokeWidth={highlighted ? 2.5 : 1.6}
        />
      </svg>
      <span
        style={{ color: theme.text }}
        className="absolute inset-0 flex items-center justify-center font-extrabold text-xs tracking-tight pb-0.5"
      >
        {theme.monogram}
      </span>
    </div>
  );
};

export const MatchScoutBriefing: React.FC<MatchScoutBriefingProps> = ({
  match,
  currentIndex,
  totalCount,
  onPrevious,
  onNext,
  playerById,
  onSelectPlayer,
  isOverlap,
  isDoubleheader,
  isAgencyMatchup,
  overlappingMatches,
  doubleheaderMatches,
  onJumpToMatch,
  onCloseMobileDrawer,
  language
}) => {
  const isHe = language === 'he';
  const locale = isHe ? 'he-IL' : 'en-GB';
  const [copiedSingle, setCopiedSingle] = useState(false);

  const primaryClub = useMemo(() => {
    if (!match) return 'FC';
    return match.players[0]?.clubName || match.homeTeam;
  }, [match]);

  const clubTheme = useMemo(() => getClubVisualTheme(primaryClub), [primaryClub]);

  if (!match) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center flex flex-col items-center justify-center min-h-[380px]">
        <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-3">
          <CalendarDays className="w-6 h-6" />
        </div>
        <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">
          {isHe
            ? 'בחרו משחק מהרשימה לצפייה בתדריך הסקאוטינג המלא ובשחקני הסוכנות הפעילים.'
            : 'Select a match from the schedule feed to inspect its full scout briefing and active agency players.'}
        </p>
      </div>
    );
  }

  const homeIsOurs = match.agencySides.includes('home');
  const awayIsOurs = match.agencySides.includes('away');
  const isCup = match.competitionType === 'cup';
  const countdown = getRelativeCountdown(match.dateTime, match.hasTime, isHe);
  const dateLabel = formatMatchDatePretty(match.dateTime, locale, isHe);
  const timeStr = match.hasTime ? formatTimeHHMM(match.dateTime) : isHe ? 'שעה טרם נקבעה' : 'TBD';

  const handleCopySingleMatch = async () => {
    const compTag = isCup ? `🏆 ${match.leagueName}` : match.leagueName;
    const playerNames = match.players.map((p) => p.playerName).join(', ');
    const text = [
      `📅 *${dateLabel}* · *${timeStr}*`,
      `• [${match.tier}] *${match.homeTeam}* vs *${match.awayTeam}*`,
      `  ${compTag}${match.venue ? ` · 📍 ${match.venue}` : ''}`,
      `  👤 ${playerNames}`
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedSingle(true);
      setTimeout(() => setCopiedSingle(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden flex flex-col">
      {/* Top Gold Hairline */}
      <div className="h-1 w-full bg-gradient-to-r from-gold-400 via-gold-500 to-amber-500 shrink-0" />

      {/* Top Stepper & Actions Bar */}
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-900/90 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrevious}
            disabled={totalCount <= 1}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors"
            title={isHe ? 'משחק קודם' : 'Previous match'}
          >
            <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
            <span className="hidden sm:inline">{isHe ? 'הקודם' : 'Prev'}</span>
          </button>

          <span className="px-2 text-[11px] font-mono-tabular font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {totalCount > 0 ? `${currentIndex + 1} / ${totalCount}` : '0 / 0'}
          </span>

          <button
            type="button"
            onClick={onNext}
            disabled={totalCount <= 1}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors"
            title={isHe ? 'משחק הבא' : 'Next match'}
          >
            <span className="hidden sm:inline">{isHe ? 'הבא' : 'Next'}</span>
            <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopySingleMatch}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
            title={isHe ? 'העתק פרטי משחק זה' : 'Copy this match brief'}
          >
            {copiedSingle ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-700 dark:text-emerald-300">
                  {isHe ? 'הועתק' : 'Copied'}
                </span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-400" />
                <span>{isHe ? 'העתק משחק' : 'Copy Match'}</span>
              </>
            )}
          </button>

          {onCloseMobileDrawer && (
            <button
              type="button"
              onClick={onCloseMobileDrawer}
              aria-label={isHe ? 'סגור' : 'Close'}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors lg:hidden"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Dark Navy Hero Matchup Card */}
      <div className="relative overflow-hidden bg-slate-950 text-white p-4 sm:p-5 border-b border-slate-800">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(ellipse at 50% 10%, ${clubTheme.primary}40 0%, rgba(15, 23, 42, 0.45) 58%, rgba(2, 6, 23, 0.96) 100%)`
          }}
        />

        <div className="relative z-10 space-y-4">
          {/* Top Metadata Line (Tier + League + Round + Countdown) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span
                className={`px-1.5 py-0.5 rounded border font-extrabold font-mono-tabular ${getTierBadgeStyle(
                  match.tier
                )}`}
              >
                {match.tier}
              </span>
              {isCup ? (
                <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                  <Trophy className="w-3 h-3" />
                  <span>{match.leagueName}</span>
                </span>
              ) : (
                <span className="text-slate-300 font-medium truncate max-w-[200px]">
                  {match.leagueName}
                </span>
              )}
              {(match.roundBoxName || typeof match.round === 'number') && (
                <span className="text-slate-400 font-mono-tabular">
                  · {match.roundBoxName || (isHe ? `מחזור ${match.round}` : `Rd ${match.round}`)}
                </span>
              )}
            </div>

            {countdown.label && (
              <span
                className={`text-[10px] font-extrabold font-mono-tabular px-2 py-0.5 rounded ${
                  countdown.isLive
                    ? 'bg-rose-500 text-white'
                    : countdown.isUrgent
                    ? 'bg-gold-500/20 text-gold-300 border border-gold-400/35'
                    : 'bg-white/10 text-slate-300'
                }`}
              >
                {countdown.label}
              </span>
            )}
          </div>

          {/* Clubs Faceoff Grid */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            {/* Home Club */}
            <div className="flex flex-col items-center text-center gap-2 min-w-0">
              <BriefingClubBadge
                teamName={match.homeTeam}
                logoUrl={match.homeTeamLogoUrl}
                highlighted={homeIsOurs}
              />
              <div className="min-w-0 w-full">
                <div
                  className={`text-xs sm:text-sm font-extrabold leading-snug break-words ${
                    homeIsOurs ? 'text-emerald-300' : 'text-white'
                  }`}
                >
                  {match.homeTeam}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {homeIsOurs
                    ? isHe
                      ? 'בית · שחקנינו'
                      : 'Home · Agency'
                    : isHe
                    ? 'מארחת'
                    : 'Home'}
                </div>
              </div>
            </div>

            {/* Score or Kickoff Center */}
            <div className="flex flex-col items-center justify-center px-1">
              {match.homeScore !== null && match.awayScore !== null ? (
                <div className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-base font-extrabold font-mono-tabular text-white">
                  {match.homeScore} - {match.awayScore}
                </div>
              ) : (
                <div className="text-lg sm:text-xl font-extrabold font-mono-tabular text-white tracking-tight">
                  {match.hasTime ? timeStr : 'TBD'}
                </div>
              )}
              <div className="text-[10px] text-slate-400 font-medium mt-1 whitespace-nowrap">
                {dateLabel}
              </div>
            </div>

            {/* Away Club */}
            <div className="flex flex-col items-center text-center gap-2 min-w-0">
              <BriefingClubBadge
                teamName={match.awayTeam}
                logoUrl={match.awayTeamLogoUrl}
                highlighted={awayIsOurs}
              />
              <div className="min-w-0 w-full">
                <div
                  className={`text-xs sm:text-sm font-extrabold leading-snug break-words ${
                    awayIsOurs ? 'text-emerald-300' : 'text-white'
                  }`}
                >
                  {match.awayTeam}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {awayIsOurs
                    ? isHe
                      ? 'חוץ · שחקנינו'
                      : 'Away · Agency'
                    : isHe
                    ? 'אורחת'
                    : 'Away'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Briefing Body */}
      <div className="p-4 space-y-4 text-xs">
        {/* Active Agency Players in This Match */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>
                {isHe
                  ? `שחקני הסוכנות במשחק (${match.players.length})`
                  : `Active Agency Players (${match.players.length})`}
              </span>
            </h4>
            {isAgencyMatchup && (
              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                {isHe ? 'דרבי סוכנות' : 'Agency vs Agency'}
              </span>
            )}
          </div>

          <div className="space-y-2">
            {match.players.map((participant) => {
              const fullPlayer = playerById.get(participant.playerId);
              const playingClub = fullPlayer
                ? getPlayerPlayingClubName(fullPlayer)
                : participant.clubName;
              const rawPos = fullPlayer?.position || participant.position || '';
              const localizedPos = rawPos
                ? MALE_POSITION_TRANSLATIONS[language][
                    rawPos as keyof (typeof MALE_POSITION_TRANSLATIONS)['en']
                  ] || rawPos.split('(')[0].trim()
                : '';

              return (
                <div
                  key={participant.playerId}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 flex items-center justify-between gap-3 hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => fullPlayer && onSelectPlayer(fullPlayer, 'male')}
                    className="flex items-center gap-3 min-w-0 flex-1 text-start group"
                  >
                    {participant.photoUrl ? (
                      <img
                        src={participant.photoUrl}
                        alt={participant.playerName}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700 bg-slate-200 dark:bg-slate-700"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-slate-900 dark:bg-slate-700 text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                        {getInitials(participant.playerName)}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-300 truncate">
                          {participant.playerName}
                        </span>
                        {fullPlayer?.jerseyNumber ? (
                          <span className="text-[11px] font-mono-tabular font-bold text-amber-600 dark:text-amber-400">
                            #{fullPlayer.jerseyNumber}
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {localizedPos && <span className="font-semibold text-slate-700 dark:text-slate-300">{localizedPos}</span>}
                        {localizedPos && <span aria-hidden="true">·</span>}
                        <span className="truncate">{playingClub}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {participant.side === 'home'
                            ? isHe
                              ? 'בית'
                              : 'Home'
                            : isHe
                            ? 'חוץ'
                            : 'Away'}
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {fullPlayer?.contactPhone && (
                      <a
                        href={`tel:${fullPlayer.contactPhone}`}
                        title={fullPlayer.contactPhone}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => fullPlayer && onSelectPlayer(fullPlayer, 'male')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-bold hover:opacity-90 transition-opacity"
                    >
                      <span>{isHe ? 'פרופיל' : 'Dossier'}</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Venue & External Match Link */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                {isHe ? 'מתחם ומגרש' : 'Venue & Pitch'}
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="break-words">
                  {match.venue || (isHe ? 'טרם עודכן מגרש' : 'Venue not published yet')}
                </span>
              </div>
            </div>

            <div className="text-right rtl:text-left shrink-0">
              <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                {isHe ? 'שעת פתיחה' : 'Kickoff'}
              </div>
              <div className="text-xs font-extrabold font-mono-tabular text-slate-900 dark:text-white mt-0.5 inline-flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-400" />
                <span>{timeStr}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
            {match.venue && (
              <a
                href={getGoogleMapsUrl(match.venue)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>{isHe ? 'ניווט למגרש' : 'Open Maps'}</span>
              </a>
            )}
            <a
              href={match.leagueUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{isHe ? 'צפה ב-JuniorLeague' : 'JuniorLeague Page'}</span>
            </a>
          </div>
        </div>

        {/* Schedule Intelligence Cross-Links (Overlaps & Doubleheaders) */}
        {(isOverlap || isDoubleheader) && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2.5 bg-slate-50/50 dark:bg-slate-800/30">
            {isDoubleheader && doubleheaderMatches.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isHe
                      ? `דאבל באותו מתחם (${doubleheaderMatches.length} משחקים נוספים)`
                      : `Same-Venue Doubleheader (${doubleheaderMatches.length} nearby)`}
                  </span>
                </div>
                <div className="space-y-1">
                  {doubleheaderMatches.map((other) => (
                    <button
                      key={other.id}
                      type="button"
                      onClick={() => onJumpToMatch(other.id)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 hover:border-blue-400 text-start flex items-center justify-between gap-2 transition-colors"
                    >
                      <div className="min-w-0 truncate text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                        <span className="font-mono-tabular font-bold me-1.5">
                          {other.hasTime ? formatTimeHHMM(other.dateTime) : 'TBD'}
                        </span>
                        <span className="text-slate-400 me-1.5">[{other.tier}]</span>
                        <span>
                          {other.homeTeam} - {other.awayTeam}
                        </span>
                      </div>
                      <ArrowUpRight className="w-3 h-3 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isOverlap && overlappingMatches.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isHe
                      ? `חפיפת שעות (±90 דק׳) עם ${overlappingMatches.length} משחקים`
                      : `Kickoff Overlap (±90m) with ${overlappingMatches.length} fixtures`}
                  </span>
                </div>
                <div className="space-y-1">
                  {overlappingMatches.map((other) => (
                    <button
                      key={other.id}
                      type="button"
                      onClick={() => onJumpToMatch(other.id)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 hover:border-amber-400 text-start flex items-center justify-between gap-2 transition-colors"
                    >
                      <div className="min-w-0 truncate text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                        <span className="font-mono-tabular font-bold me-1.5">
                          {other.hasTime ? formatTimeHHMM(other.dateTime) : 'TBD'}
                        </span>
                        <span className="text-slate-400 me-1.5">[{other.tier}]</span>
                        <span>
                          {other.players.map((p) => p.playerName).join(', ')}
                        </span>
                      </div>
                      <ArrowUpRight className="w-3 h-3 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
