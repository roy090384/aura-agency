import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Player,
  AgentProfile,
  Language,
  getPlayerParentClubName,
  getPlayerPlayingClubName
} from '../types/player';
import {
  TRANSLATIONS,
  POSITION_TRANSLATIONS,
  MALE_POSITION_TRANSLATIONS
} from '../translations/translations';
import {
  getContractDaysRemaining,
  getContractUrgency,
  formatDatePretty
} from '../utils/contractAlerts';
import { getUpcomingBirthdays, getPlayerBirthdayInfo } from '../utils/birthdayAlerts';
import { ClubCrestBadge } from './ClubNameWatermark';
import { AlertActionBriefing, AlertTriageItem } from './AlertActionBriefing';
import {
  AlertTriangle,
  Cake,
  Download,
  Search,
  ChevronRight,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Calendar,
  CalendarPlus,
  Copy,
  Check
} from 'lucide-react';

interface AlertsHubViewProps {
  femalePlayers: Player[];
  malePlayers: Player[];
  agents: AgentProfile[];
  subTab: 'contracts' | 'birthdays';
  onSubTabChange: (tab: 'contracts' | 'birthdays') => void;
  onSelectPlayer: (player: Player, rosterType: 'female' | 'male') => void;
  onQuickExtend: (player: Player, rosterType: 'female' | 'male') => void;
  onEditPlayer: (player: Player, rosterType: 'female' | 'male') => void;
  language: Language;
  canEditPlayers?: boolean;
}

type HubScope = 'all' | 'contracts' | 'birthdays';
type ContractCategory = 'CRITICAL_1_MONTH' | 'APPROACHING_3_MONTHS' | 'EXPIRED' | 'ALL';

export const AlertsHubView: React.FC<AlertsHubViewProps> = ({
  femalePlayers,
  malePlayers,
  agents,
  subTab,
  onSubTabChange,
  onSelectPlayer,
  onQuickExtend,
  onEditPlayer,
  language,
  canEditPlayers = true
}) => {
  const t = TRANSLATIONS[language];
  const isHe = language === 'he';

  // Default to unified 'all' priorities unless caller explicitly opened 'birthdays'
  const [scope, setScope] = useState<HubScope>(() =>
    subTab === 'birthdays' ? 'birthdays' : 'all'
  );
  const prevSubTabRef = useRef(subTab);

  useEffect(() => {
    if (prevSubTabRef.current !== subTab) {
      prevSubTabRef.current = subTab;
      setScope(subTab);
    }
  }, [subTab]);

  const [rosterFilter, setRosterFilter] = useState<'ALL' | 'female' | 'male'>('ALL');
  const [agentFilter, setAgentFilter] = useState<string>('ALL');
  const [contractCategory, setContractCategory] = useState<ContractCategory>('ALL');
  const [customThresholdDays, setCustomThresholdDays] = useState<number>(30);
  const [birthdayWindowDays, setBirthdayWindowDays] = useState<number>(30);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [selectedItemKey, setSelectedItemKey] = useState<string>('');
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState<boolean>(false);
  const [copiedAlerts, setCopiedAlerts] = useState<boolean>(false);

  // Scoped combined players
  const scopedRoster = useMemo(() => {
    const fItems =
      rosterFilter === 'male'
        ? []
        : femalePlayers.map((player) => ({ player, rosterType: 'female' as const }));
    const mItems =
      rosterFilter === 'female'
        ? []
        : malePlayers.map((player) => ({ player, rosterType: 'male' as const }));
    return [...fItems, ...mItems];
  }, [femalePlayers, malePlayers, rosterFilter]);

  // Distinct assigned agents across agents directory + roster
  const { agentOptions, hasUnassignedPlayers } = useMemo(() => {
    const map = new Map<string, string>();
    for (const ag of agents) {
      const name = (ag.name || '').trim();
      if (name) map.set(name.toLowerCase(), name);
    }
    let unassigned = false;
    for (const p of [...femalePlayers, ...malePlayers]) {
      const name = (p.assignedAgent || '').trim();
      if (name) {
        if (!map.has(name.toLowerCase())) map.set(name.toLowerCase(), name);
      } else {
        unassigned = true;
      }
    }
    return {
      agentOptions: Array.from(map.values()).sort((a, b) => a.localeCompare(b)),
      hasUnassignedPlayers: unassigned
    };
  }, [agents, femalePlayers, malePlayers]);

  const matchesAgent = (player: Player) => {
    if (agentFilter === 'ALL') return true;
    const assigned = (player.assignedAgent || '').trim();
    if (agentFilter === 'UNASSIGNED') return !assigned;
    return assigned.toLowerCase() === agentFilter.trim().toLowerCase();
  };

  const matchesSearch = (player: Player) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      player.name.toLowerCase().includes(q) ||
      player.clubName.toLowerCase().includes(q) ||
      (player.loanClubName || '').toLowerCase().includes(q) ||
      (player.assignedAgent || '').toLowerCase().includes(q) ||
      (player.parentName || '').toLowerCase().includes(q) ||
      player.position.toLowerCase().includes(q)
    );
  };

  // Contract buckets across scopedRoster (with search applied)
  const {
    expiredItems,
    criticalItems,
    approachingItems,
    secureItems,
    urgentCountTotal,
    expiredCountTotal
  } = useMemo(() => {
    const exp: AlertTriageItem[] = [];
    const crit: AlertTriageItem[] = [];
    const app: AlertTriageItem[] = [];
    const sec: AlertTriageItem[] = [];
    let urgentAll = 0;
    let expiredAll = 0;

    for (const { player, rosterType } of scopedRoster) {
      if (!matchesAgent(player)) continue;

      const days = getContractDaysRemaining(player.contractExpiryDate);
      if (days < 0) expiredAll++;
      else if (days <= customThresholdDays) urgentAll++;

      if (!matchesSearch(player)) continue;

      const item: AlertTriageItem = {
        key: `contract:${rosterType}:${player.id}`,
        alertType: 'contract',
        player,
        rosterType,
        contractDays: days,
        birthdayInfo: getPlayerBirthdayInfo(player)
      };

      if (days < 0) exp.push(item);
      else if (days <= customThresholdDays) crit.push(item);
      else if (days <= 90) app.push(item);
      else sec.push(item);
    }

    const byDaysAsc = (a: AlertTriageItem, b: AlertTriageItem) => a.contractDays - b.contractDays;
    return {
      expiredItems: exp.sort(byDaysAsc),
      criticalItems: crit.sort(byDaysAsc),
      approachingItems: app.sort(byDaysAsc),
      secureItems: sec.sort(byDaysAsc),
      urgentCountTotal: urgentAll,
      expiredCountTotal: expiredAll
    };
  }, [scopedRoster, customThresholdDays, searchQuery, agentFilter]);

  // Visible Contract Items depending on scope & category
  const visibleContractItems = useMemo(() => {
    if (scope === 'birthdays') return [];
    if (scope === 'all') {
      // In unified All Priorities mode, show Expired + Critical + (Approaching if category set) cleanly
      if (contractCategory === 'CRITICAL_1_MONTH') return criticalItems;
      if (contractCategory === 'APPROACHING_3_MONTHS') return approachingItems;
      if (contractCategory === 'EXPIRED') return expiredItems;
      // Default 'ALL' in All Priorities surfaces Urgent + Expired + Approaching (keeps queue prioritized!)
      const prioritized = [...expiredItems, ...criticalItems, ...approachingItems];
      return prioritized.length > 0 ? prioritized : secureItems;
    }

    // Scope === 'contracts'
    if (contractCategory === 'CRITICAL_1_MONTH') return criticalItems;
    if (contractCategory === 'APPROACHING_3_MONTHS') return approachingItems;
    if (contractCategory === 'EXPIRED') return expiredItems;
    return [...expiredItems, ...criticalItems, ...approachingItems, ...secureItems];
  }, [scope, contractCategory, expiredItems, criticalItems, approachingItems, secureItems]);

  // Visible Birthday Items
  const { visibleBirthdayItems, birthdaysThisWeekTotal, upcomingBirthdaysTotal } = useMemo(() => {
    const fInfo =
      rosterFilter === 'male'
        ? []
        : getUpcomingBirthdays(femalePlayers, birthdayWindowDays)
            .filter((info) => matchesAgent(info.player))
            .map((info) => ({
              info,
              rosterType: 'female' as const
            }));
    const mInfo =
      rosterFilter === 'female'
        ? []
        : getUpcomingBirthdays(malePlayers, birthdayWindowDays)
            .filter((info) => matchesAgent(info.player))
            .map((info) => ({
              info,
              rosterType: 'male' as const
            }));

    const combined = [...fInfo, ...mInfo].sort((a, b) => a.info.daysUntil - b.info.daysUntil);
    const weekCount = combined.filter((x) => x.info.isToday || x.info.isThisWeek).length;

    const items: AlertTriageItem[] =
      scope === 'contracts'
        ? []
        : combined
            .filter(({ info }) => matchesSearch(info.player))
            .map(({ info, rosterType }) => ({
              key: `birthday:${rosterType}:${info.player.id}`,
              alertType: 'birthday' as const,
              player: info.player,
              rosterType,
              contractDays: getContractDaysRemaining(info.player.contractExpiryDate),
              birthdayInfo: info
            }));

    return {
      visibleBirthdayItems: items,
      birthdaysThisWeekTotal: weekCount,
      upcomingBirthdaysTotal: combined.length
    };
  }, [
    femalePlayers,
    malePlayers,
    rosterFilter,
    birthdayWindowDays,
    scope,
    searchQuery,
    agentFilter
  ]);

  // Flat ordered queue for Prev / Next navigation in Action Briefing
  const flatQueue = useMemo<AlertTriageItem[]>(() => {
    return [...visibleContractItems, ...visibleBirthdayItems];
  }, [visibleContractItems, visibleBirthdayItems]);

  // Keep selectedItemKey synced with flatQueue
  useEffect(() => {
    if (flatQueue.length === 0) {
      if (selectedItemKey) setSelectedItemKey('');
      return;
    }
    const exists = flatQueue.some((item) => item.key === selectedItemKey);
    if (!exists) {
      setSelectedItemKey(flatQueue[0].key);
    }
  }, [flatQueue, selectedItemKey]);

  const selectedIndex = useMemo(() => {
    if (flatQueue.length === 0) return -1;
    const idx = flatQueue.findIndex((item) => item.key === selectedItemKey);
    return idx >= 0 ? idx : 0;
  }, [flatQueue, selectedItemKey]);

  const selectedItem = selectedIndex >= 0 ? flatQueue[selectedIndex] || null : null;

  const handlePrevious = () => {
    if (flatQueue.length <= 1) return;
    const prevIdx = selectedIndex <= 0 ? flatQueue.length - 1 : selectedIndex - 1;
    setSelectedItemKey(flatQueue[prevIdx].key);
  };

  const handleNext = () => {
    if (flatQueue.length <= 1) return;
    const nextIdx = selectedIndex >= flatQueue.length - 1 ? 0 : selectedIndex + 1;
    setSelectedItemKey(flatQueue[nextIdx].key);
  };

  const handleScopeChange = (nextScope: HubScope) => {
    setScope(nextScope);
    if (nextScope === 'contracts' || nextScope === 'birthdays') {
      prevSubTabRef.current = nextScope;
      onSubTabChange(nextScope);
    }
  };

  // Copy WhatsApp-ready Alerts Brief (filtered by active agent, division, scope & threshold)
  const handleCopyAlertsBrief = async () => {
    if (flatQueue.length === 0) return;

    const lines: string[] = [];
    const agentHeading =
      agentFilter === 'ALL'
        ? ''
        : agentFilter === 'UNASSIGNED'
        ? isHe
          ? ' · ללא סוכן משויך'
          : ' · Unassigned'
        : ` · ${agentFilter}`;

    lines.push(
      isHe
        ? `*BRIT SPORT GROUP — תקציר התראות${agentHeading} (${flatQueue.length})*`
        : `*BRIT SPORT GROUP — Alerts Brief${agentHeading} (${flatQueue.length})*`
    );
    lines.push('');

    if (visibleContractItems.length > 0) {
      lines.push(
        isHe
          ? `⚠️ *התראות חוזים (${visibleContractItems.length})*`
          : `⚠️ *Contract Alerts (${visibleContractItems.length})*`
      );
      for (const item of visibleContractItems) {
        const { player, contractDays } = item;
        const club = getPlayerPlayingClubName(player) || 'Free Agent';
        const youthCat = player.youthCategory || 'Senior';
        const tierSuffix = youthCat !== 'Senior' ? ` · ${youthCat}` : '';
        const statusStr =
          contractDays < 0
            ? isHe
              ? `פג לפני ${Math.abs(contractDays)} י׳`
              : `${Math.abs(contractDays)}d overdue`
            : contractDays === 0
            ? t.expiresToday
            : isHe
            ? `בעוד ${contractDays} י׳`
            : `${contractDays}d left`;
        const agentPart =
          agentFilter === 'ALL' && player.assignedAgent ? ` · 👤 ${player.assignedAgent}` : '';

        lines.push(`• *${player.name}* (${club}${tierSuffix})`);
        lines.push(
          `  ${statusStr} · ${formatDatePretty(player.contractExpiryDate)}${agentPart}`
        );
      }
      lines.push('');
    }

    if (visibleBirthdayItems.length > 0) {
      lines.push(
        isHe
          ? `🎂 *ימי הולדת קרובים (${visibleBirthdayItems.length})*`
          : `🎂 *Upcoming Birthdays (${visibleBirthdayItems.length})*`
      );
      for (const item of visibleBirthdayItems) {
        const { player, birthdayInfo } = item;
        if (!birthdayInfo) continue;
        const club = getPlayerPlayingClubName(player) || 'Free Agent';
        const whenStr = birthdayInfo.isToday
          ? t.birthdayToday
          : t.birthdayInDays.replace('{days}', String(birthdayInfo.daysUntil));
        const ageStr = t.turningAge.replace('{age}', String(birthdayInfo.upcomingAge));
        const agentPart =
          agentFilter === 'ALL' && player.assignedAgent ? ` · 👤 ${player.assignedAgent}` : '';

        lines.push(`• *${player.name}* (${club})`);
        lines.push(
          `  ${whenStr} · ${ageStr} (${birthdayInfo.formattedDate})${agentPart}`
        );
      }
      lines.push('');
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n').trim());
      setCopiedAlerts(true);
      setTimeout(() => setCopiedAlerts(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  // Unified CSV Audit Export
  const handleExportAudit = () => {
    const headers = [
      'Roster',
      'Player ID',
      'Name',
      'Age Category',
      'Active Club',
      'Parent Club',
      'Assigned Agent',
      'Position',
      'Contract Expiration Date',
      'Days Remaining',
      'Alert Level',
      'Player Status',
      'Notes'
    ];
    const rows = scopedRoster
      .filter(({ player }) => matchesAgent(player))
      .map(({ player: p, rosterType }) => {
        const days = getContractDaysRemaining(p.contractExpiryDate);
        const urgency = getContractUrgency(p.contractExpiryDate);
        return [
          rosterType === 'male' ? 'Male' : 'Female',
          p.id,
          `"${p.name}"`,
          p.youthCategory || 'Senior',
          `"${getPlayerPlayingClubName(p)}"`,
          `"${p.isOnLoan ? getPlayerParentClubName(p) : ''}"`,
          `"${p.assignedAgent || ''}"`,
          `"${p.position}"`,
          p.contractExpiryDate,
          days,
          urgency,
          p.status,
          `"${p.notes || ''}"`
        ];
      });

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `BRIT_SPORT_GROUP_Contract_Expiration_Audit_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderTriageRow = (item: AlertTriageItem) => {
    const { player, rosterType, alertType, contractDays, birthdayInfo } = item;
    const isSelected = selectedItem?.key === item.key;
    const isMale = rosterType === 'male';
    const posMap = isMale ? MALE_POSITION_TRANSLATIONS : POSITION_TRANSLATIONS;
    const playingClub = getPlayerPlayingClubName(player);
    const youthCat = player.youthCategory || 'Senior';

    const urgency = getContractUrgency(player.contractExpiryDate);

    return (
      <div
        key={item.key}
        role="button"
        tabIndex={0}
        onClick={() => {
          setSelectedItemKey(item.key);
          setIsMobileDrawerOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setSelectedItemKey(item.key);
            setIsMobileDrawerOpen(true);
          }
        }}
        className={`w-full text-start rounded-2xl border p-3 sm:px-4 transition-all cursor-pointer flex items-center justify-between gap-3 ${
          isSelected
            ? 'bg-white dark:bg-slate-900 border-slate-900 dark:border-gold-400 ring-1 ring-slate-900 dark:ring-gold-400 shadow-sm'
            : 'bg-white dark:bg-slate-900 border-slate-200/85 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
        }`}
      >
        {/* Avatar + Player & Club Identity */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {player.photoUrl ? (
            <img
              src={player.photoUrl}
              alt={player.name}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100 dark:bg-slate-800"
            />
          ) : (
            <div className="w-11 h-11 rounded-full bg-slate-900 dark:bg-slate-800 text-white font-bold flex items-center justify-center text-xs shrink-0">
              {player.name.slice(0, 2).toUpperCase()}
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                {player.name}
              </span>
              <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                · {isMale ? t.maleLabel : t.femaleLabel}
                {youthCat !== 'Senior' ? ` · ${youthCat}` : ''}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 min-w-0">
              <ClubCrestBadge clubName={playingClub} sizeClass="w-4 h-4" />
              <span className="font-semibold text-slate-700 dark:text-slate-200 truncate max-w-[160px]">
                {playingClub || 'Free Agent'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate hidden sm:inline">
                {posMap[language][player.position] || player.position}
              </span>
              {player.assignedAgent && (
                <>
                  <span aria-hidden="true" className="hidden md:inline">
                    ·
                  </span>
                  <span className="truncate hidden md:inline text-emerald-700 dark:text-emerald-400 font-medium">
                    {player.assignedAgent}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Countdown + Quick Action + Chevron */}
        <div className="flex items-center gap-2.5 shrink-0">
          {alertType === 'contract' ? (
            <>
              <div className="text-right rtl:text-left">
                <div
                  className={`text-xs font-extrabold font-mono-tabular ${
                    contractDays < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : contractDays <= customThresholdDays
                      ? 'text-amber-700 dark:text-amber-400'
                      : urgency === 'APPROACHING_3_MONTHS'
                      ? 'text-sky-700 dark:text-sky-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {contractDays < 0
                    ? isHe
                      ? `פג לפני ${Math.abs(contractDays)} י׳`
                      : `${Math.abs(contractDays)}d overdue`
                    : contractDays === 0
                    ? t.expiresToday
                    : isHe
                    ? `בעוד ${contractDays} י׳`
                    : `${contractDays}d left`}
                </div>
                <div className="text-[10px] font-mono-tabular text-slate-400 dark:text-slate-500 hidden sm:block">
                  {formatDatePretty(player.contractExpiryDate)}
                </div>
              </div>

              {canEditPlayers && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickExtend(player, rosterType);
                  }}
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 text-slate-700 dark:text-slate-200 text-[11px] font-bold transition-colors whitespace-nowrap"
                >
                  <CalendarPlus className="w-3 h-3" />
                  <span>{t.extend}</span>
                </button>
              )}
            </>
          ) : (
            <div className="text-right rtl:text-left">
              <div
                className={`text-xs font-extrabold font-mono-tabular ${
                  birthdayInfo?.isToday
                    ? 'text-pink-600 dark:text-pink-400'
                    : birthdayInfo?.isThisWeek
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                {birthdayInfo?.isToday
                  ? t.birthdayToday
                  : birthdayInfo
                  ? t.birthdayInDays.replace('{days}', String(birthdayInfo.daysUntil))
                  : ''}
              </div>
              {birthdayInfo && (
                <div className="text-[10px] text-slate-400 dark:text-slate-500 font-mono-tabular hidden sm:block">
                  {t.turningAge.replace('{age}', String(birthdayInfo.upcomingAge))} ·{' '}
                  {birthdayInfo.formattedDate}
                </div>
              )}
            </div>
          )}

          <ChevronRight
            className={`w-4 h-4 rtl:rotate-180 transition-colors ${
              isSelected
                ? 'text-slate-900 dark:text-gold-400'
                : 'text-slate-300 dark:text-slate-600'
            }`}
          />
        </div>
      </div>
    );
  };

  const totalRosterCount = femalePlayers.length + malePlayers.length;

  return (
    <div dir={isHe ? 'rtl' : 'ltr'} className="space-y-4 animate-in fade-in duration-200">
      {/* Compact Unified Command Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/85 dark:border-slate-800 p-4 sm:p-5 shadow-2xs space-y-3.5">
        {/* Top Row: Title + Unboxed Live Counts + Scope Tabs + CSV Export */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {t.alertsHub}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                <span className={urgentCountTotal > 0 ? 'text-amber-700 dark:text-amber-400 font-bold' : ''}>
                  {urgentCountTotal} {isHe ? `דחופים ≤${customThresholdDays} י׳` : `critical ≤${customThresholdDays}d`}
                </span>
                <span aria-hidden="true">·</span>
                <span className={expiredCountTotal > 0 ? 'text-rose-600 dark:text-rose-400 font-bold' : ''}>
                  {expiredCountTotal} {isHe ? 'פגי תוקף' : 'expired'}
                </span>
                <span aria-hidden="true">·</span>
                <span className={birthdaysThisWeekTotal > 0 ? 'text-pink-600 dark:text-pink-400 font-bold' : ''}>
                  {birthdaysThisWeekTotal} {isHe ? 'ימי הולדת השבוע' : 'birthdays this week'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Segmented Mode Switcher: All Priorities | Contracts | Birthdays */}
            <div className="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
              <button
                type="button"
                onClick={() => handleScopeChange('all')}
                className={`h-8 px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  scope === 'all'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isHe ? 'כל העדיפויות' : 'All Priorities'}
              </button>
              <button
                type="button"
                onClick={() => handleScopeChange('contracts')}
                className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  scope === 'contracts'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                <span>{t.contractAlerts}</span>
                <span className="font-mono-tabular text-[11px] opacity-75">
                  ({urgentCountTotal + expiredCountTotal})
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleScopeChange('birthdays')}
                className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  scope === 'birthdays'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Cake className="w-3.5 h-3.5 text-pink-500" />
                <span>{t.birthdays}</span>
                <span className="font-mono-tabular text-[11px] opacity-75">
                  ({upcomingBirthdaysTotal})
                </span>
              </button>
            </div>

            {/* Copy Alerts Brief */}
            <button
              type="button"
              onClick={handleCopyAlertsBrief}
              disabled={flatQueue.length === 0}
              className="h-9 px-3.5 rounded-xl bg-slate-900 dark:bg-white hover:opacity-90 text-white dark:text-slate-900 text-xs font-bold transition-opacity inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              {copiedAlerts ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
                  <span>{isHe ? 'ההתראות הועתקו!' : 'Copied Alerts!'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>{isHe ? 'העתק התראות' : 'Copy Alerts'}</span>
                </>
              )}
            </button>

            {/* Export Audit CSV */}
            <button
              type="button"
              onClick={handleExportAudit}
              className="h-9 px-3.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>{t.exportAuditCsv}</span>
            </button>
          </div>
        </div>

        {/* Compact Filter Rail */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-200/75 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            {/* Division Filter: All | Women | Men & Youth */}
            <div className="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setRosterFilter('ALL')}
                className={`h-7 px-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  rosterFilter === 'ALL'
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.rosterFilterAll} ({totalRosterCount})
              </button>
              <button
                type="button"
                onClick={() => setRosterFilter('female')}
                className={`h-7 px-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  rosterFilter === 'female'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.femaleLabel} ({femalePlayers.length})
              </button>
              <button
                type="button"
                onClick={() => setRosterFilter('male')}
                className={`h-7 px-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  rosterFilter === 'male'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.maleLabel} ({malePlayers.length})
              </button>
            </div>

            {/* Contract Urgency Filter Tabs */}
            {scope !== 'birthdays' && (
              <div className="inline-flex flex-wrap items-center gap-1 p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setContractCategory('ALL')}
                  className={`h-7 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                    contractCategory === 'ALL'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Calendar className="w-3 h-3" />
                  <span>{isHe ? 'עדיפות גבוהה' : scope === 'all' ? 'Priority' : t.tabAll}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setContractCategory('CRITICAL_1_MONTH')}
                  className={`h-7 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                    contractCategory === 'CRITICAL_1_MONTH'
                      ? 'bg-amber-500 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <AlertTriangle className="w-3 h-3" />
                  <span>
                    {t.tab1Month} ({criticalItems.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setContractCategory('APPROACHING_3_MONTHS')}
                  className={`h-7 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                    contractCategory === 'APPROACHING_3_MONTHS'
                      ? 'bg-sky-600 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  <span>
                    {t.tab90Days} ({approachingItems.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setContractCategory('EXPIRED')}
                  className={`h-7 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                    contractCategory === 'EXPIRED'
                      ? 'bg-rose-600 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <ShieldAlert className="w-3 h-3" />
                  <span>
                    {t.tabExpired} ({expiredItems.length})
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Right Controls: Agent Filter + Window/Threshold Select + Search */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={agentFilter}
              onChange={(e) => setAgentFilter(e.target.value)}
              aria-label={t.assignedAgent}
              className="h-9 px-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="ALL">
                {isHe ? 'כל הסוכנים' : 'All Agents'}
              </option>
              {agentOptions.map((ag) => (
                <option key={ag} value={ag}>
                  {ag}
                </option>
              ))}
              {hasUnassignedPlayers && (
                <option value="UNASSIGNED">
                  {isHe ? 'ללא סוכן משויך' : 'Unassigned'}
                </option>
              )}
            </select>

            {scope !== 'birthdays' && (
              <select
                value={customThresholdDays}
                onChange={(e) => setCustomThresholdDays(Number(e.target.value))}
                aria-label={t.alertWindow}
                className="h-9 px-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value={15}>{isHe ? 'סף: 15 ימים' : 'Threshold: 15d'}</option>
                <option value={30}>{isHe ? 'סף: 30 ימים' : 'Threshold: 30d'}</option>
                <option value={45}>{isHe ? 'סף: 45 ימים' : 'Threshold: 45d'}</option>
                <option value={60}>{isHe ? 'סף: 60 ימים' : 'Threshold: 60d'}</option>
                <option value={90}>{isHe ? 'סף: 90 ימים' : 'Threshold: 90d'}</option>
              </select>
            )}

            {scope !== 'contracts' && (
              <select
                value={birthdayWindowDays}
                onChange={(e) => setBirthdayWindowDays(Number(e.target.value))}
                aria-label={isHe ? 'חלון ימי הולדת' : 'Birthday window'}
                className="h-9 px-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value={7}>{isHe ? 'ימי הולדת: 7 ימים' : 'Birthdays: 7d'}</option>
                <option value={30}>{isHe ? 'ימי הולדת: 30 ימים' : 'Birthdays: 30d'}</option>
                <option value={90}>{isHe ? 'ימי הולדת: 90 ימים' : 'Birthdays: 90d'}</option>
                <option value={366}>{isHe ? 'ימי הולדת: כל השנה' : 'Birthdays: Full Year'}</option>
              </select>
            )}

            <div className="relative flex-1 sm:flex-initial">
              <Search
                className={`w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                  isHe ? 'right-3' : 'left-3'
                }`}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className={`h-9 w-full sm:w-52 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                  isHe ? 'pr-8.5 pl-3' : 'pl-8.5 pr-3'
                }`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Split Triage Workspace */}
      {flatQueue.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/85 dark:border-slate-800 p-12 text-center space-y-2.5">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            {isHe ? 'אין כרגע התראות פתוחות בסינון זה' : 'No Active Alerts Matching Current Filters'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {isHe
              ? 'נסו להרחיב את חלון הזמן או לעבור ללשונית העדיפויות המלאה.'
              : 'Try expanding the day window or clearing the active search filter.'}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Chronological / Urgency Priority Queue */}
            <div className="lg:col-span-7 space-y-5">
              {/* Contract Alerts Section */}
              {visibleContractItems.length > 0 && (
                <section className="space-y-2">
                  <div className="flex items-center justify-between gap-3 px-1">
                    <h2 className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                      <span>
                        {contractCategory === 'EXPIRED'
                          ? t.tabExpired
                          : contractCategory === 'APPROACHING_3_MONTHS'
                          ? t.tab90Days
                          : contractCategory === 'CRITICAL_1_MONTH'
                          ? isHe
                            ? `חידושים דחופים (≤${customThresholdDays} ימים)`
                            : `Urgent Renewals (≤${customThresholdDays} Days)`
                          : isHe
                          ? 'מעקב חוזי ייצוג'
                          : 'Contract Renewals & Expirations'}
                      </span>
                    </h2>
                    <div className="flex-1 h-px bg-slate-200/80 dark:bg-slate-800" />
                    <span className="text-[11px] font-bold font-mono-tabular text-slate-400 dark:text-slate-500">
                      {visibleContractItems.length}
                    </span>
                  </div>

                  <div className="space-y-2">{visibleContractItems.map(renderTriageRow)}</div>
                </section>
              )}

              {/* Birthdays Section */}
              {visibleBirthdayItems.length > 0 && (
                <section className="space-y-2">
                  <div className="flex items-center justify-between gap-3 px-1">
                    <h2 className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Cake className="w-3.5 h-3.5 text-pink-500" />
                      <span>
                        {isHe
                          ? `ימי הולדת קרובים (${birthdayWindowDays >= 365 ? 'שנה' : `${birthdayWindowDays} ימים`})`
                          : `Upcoming Birthdays (Next ${birthdayWindowDays >= 365 ? 'Year' : `${birthdayWindowDays}d`})`}
                      </span>
                    </h2>
                    <div className="flex-1 h-px bg-slate-200/80 dark:bg-slate-800" />
                    <span className="text-[11px] font-bold font-mono-tabular text-slate-400 dark:text-slate-500">
                      {visibleBirthdayItems.length}
                    </span>
                  </div>

                  <div className="space-y-2">{visibleBirthdayItems.map(renderTriageRow)}</div>
                </section>
              )}
            </div>

            {/* Right Column: Docked Alert Action Briefing Drawer (Desktop lg+) */}
            <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-20">
              <AlertActionBriefing
                item={selectedItem}
                currentIndex={selectedIndex}
                totalCount={flatQueue.length}
                onPrevious={handlePrevious}
                onNext={handleNext}
                agents={agents}
                onOpenFullDossier={onSelectPlayer}
                onQuickExtend={onQuickExtend}
                onEditPlayer={onEditPlayer}
                language={language}
                canEditPlayers={canEditPlayers}
              />
            </div>
          </div>

          {/* Mobile / Tablet Slide-Over Drawer (< lg) */}
          {isMobileDrawerOpen && selectedItem && (
            <div className="fixed inset-0 z-50 lg:hidden flex justify-end rtl:justify-start bg-slate-950/70 backdrop-blur-xs">
              <div
                className="flex-1"
                onClick={() => setIsMobileDrawerOpen(false)}
              />
              <div className="w-full max-w-md h-full overflow-y-auto bg-white dark:bg-slate-900 p-3 shadow-2xl">
                <AlertActionBriefing
                  item={selectedItem}
                  currentIndex={selectedIndex}
                  totalCount={flatQueue.length}
                  onPrevious={handlePrevious}
                  onNext={handleNext}
                  agents={agents}
                  onOpenFullDossier={(p, rt) => {
                    setIsMobileDrawerOpen(false);
                    onSelectPlayer(p, rt);
                  }}
                  onQuickExtend={(p, rt) => {
                    setIsMobileDrawerOpen(false);
                    onQuickExtend(p, rt);
                  }}
                  onEditPlayer={(p, rt) => {
                    setIsMobileDrawerOpen(false);
                    onEditPlayer(p, rt);
                  }}
                  onCloseMobileDrawer={() => setIsMobileDrawerOpen(false)}
                  language={language}
                  canEditPlayers={canEditPlayers}
                />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
