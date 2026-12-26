import React, { useMemo, useState } from 'react';
import {
  Player,
  TalkProspect,
  ForeignProspect,
  AgentProfile,
  TrackedPlayer,
  ConversationLog,
  Language,
  Currency,
  NavigationTab,
  WorkspacePermissions,
  getPlayerPlayingClubName,
  isPlayerActiveInAgency
} from '../types/player';
import { DEFAULT_AGENTS, findAgentProfile } from '../data/defaultAgents';
import {
  FOREIGN_STATUS_STALE_DAYS,
  getDaysSinceForeignStatusChange,
  isForeignProspectStatusStale
} from '../utils/foreignProspectUtils';
import {
  getContractDaysRemaining,
  formatDatePretty
} from '../utils/contractAlerts';
import {
  TRANSLATIONS,
  STATUS_TRANSLATIONS,
  MALE_STATUS_TRANSLATIONS
} from '../translations/translations';
import {
  AlertTriangle,
  BellRing,
  Users,
  MessageSquare,
  Clock,
  ArrowRight,
  Play,
  Globe,
  CheckCircle2,
  Check,
  Cake,
  UserPlus,
  Activity,
  Calculator,
  ClipboardList,
  CalendarClock
} from 'lucide-react';
import {
  getPlayerStatusToneClass,
  getPlayerStatusDotClass,
  getTalkChannelLabel,
  renderChannelIcon
} from './PlayerTalkLogModal';
import { getUpcomingBirthdays } from '../utils/birthdayAlerts';
import { loadIfaClubs } from '../data/ifaClubs';
import {
  estimatePlayerTrainingCompensation,
  formatIls,
  getDefaultNextTransferWindowDate,
  getSavedFemaleCpiPct
} from '../utils/trainingCompensation';
import { formatCurrencyAmount } from '../utils/currency';
import { NextMatchWindow } from './NextMatchWindow';

type DivisionScope = 'all' | 'female' | 'male';

interface ScopedPlayer {
  player: Player;
  rosterType: 'female' | 'male';
}

interface DashboardViewProps {
  players: Player[];
  malePlayers: Player[];
  prospects: TalkProspect[];
  foreignProspects: ForeignProspect[];
  trackedPlayers?: TrackedPlayer[];
  agents?: AgentProfile[];
  onNavigateTab: (tab: NavigationTab) => void;
  onNavigateAlertsHub?: (subTab: 'contracts' | 'birthdays') => void;
  onNavigateForeignProspects: () => void;
  onSelectPlayer: (player: Player, rosterType: 'female' | 'male') => void;
  onSelectProspect: (prospect: TalkProspect) => void;
  onSelectForeignProspect: (prospect: ForeignProspect) => void;
  onOpenQuickExtend: (player: Player, rosterType: 'female' | 'male') => void;
  onOpenAddPlayer: (rosterType: 'female' | 'male') => void;
  onOpenTalkLog?: (player: Player, rosterType: 'female' | 'male') => void;
  onTogglePlayerTalkActionDone?: (
    playerId: string,
    rosterType: 'female' | 'male',
    logId: string,
    done: boolean
  ) => void;
  onOpenProspectConversationLog?: (prospect: TalkProspect) => void;
  onToggleProspectTalkActionDone?: (prospectId: string, logId: string, done: boolean) => void;
  language: Language;
  currency?: Currency;
  nextTransferWindowDate?: string;
  watchedNextMatchKeys?: string[];
  onChangeWatchedNextMatchKeys?: (keys: string[]) => void;
  permissions?: WorkspacePermissions;
}

const FULL_PERMISSIONS: WorkspacePermissions = {
  canViewPlayers: true,
  canCreatePlayers: true,
  canEditPlayers: true,
  canDeletePlayers: true,
  canAccessScouting: true,
  canEditTracker: true,
  isOwner: true
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  players,
  malePlayers,
  prospects,
  foreignProspects,
  trackedPlayers = [],
  agents = DEFAULT_AGENTS,
  onNavigateTab,
  onNavigateAlertsHub,
  onNavigateForeignProspects,
  onSelectPlayer,
  onSelectProspect,
  onSelectForeignProspect,
  onOpenQuickExtend,
  onOpenAddPlayer,
  onOpenTalkLog,
  onTogglePlayerTalkActionDone,
  onOpenProspectConversationLog,
  onToggleProspectTalkActionDone,
  language,
  currency = 'EUR',
  nextTransferWindowDate = getDefaultNextTransferWindowDate(),
  watchedNextMatchKeys = [],
  onChangeWatchedNextMatchKeys,
  permissions
}) => {
  const t = TRANSLATIONS[language];
  const isHe = language === 'he';
  const perms = permissions || FULL_PERMISSIONS;

  const [scope, setScope] = useState<DivisionScope>('all');
  const [pipelinePanelTab, setPipelinePanelTab] = useState<'foreign' | 'in-talk'>('foreign');
  const [followUpSource, setFollowUpSource] = useState<'all' | 'roster' | 'prospects'>('all');
  const [followUpAgentFilter, setFollowUpAgentFilter] = useState<string>('all');
  const [showAllFollowUps, setShowAllFollowUps] = useState(false);

  const clubs = useMemo(() => loadIfaClubs(), []);
  const femaleCpiPct = useMemo(() => getSavedFemaleCpiPct(), []);

  // Combined roster tagged with division
  const allScopedPlayers = useMemo<ScopedPlayer[]>(() => {
    return [
      ...players.map(player => ({ player, rosterType: 'female' as const })),
      ...malePlayers.map(player => ({ player, rosterType: 'male' as const }))
    ];
  }, [players, malePlayers]);

  const visiblePlayers = useMemo<ScopedPlayer[]>(() => {
    if (scope === 'female') {
      return players.map(player => ({ player, rosterType: 'female' as const }));
    }
    if (scope === 'male') {
      return malePlayers.map(player => ({ player, rosterType: 'male' as const }));
    }
    return allScopedPlayers;
  }, [scope, players, malePlayers, allScopedPlayers]);

  // Division & Active Counts (all players active unless Retired or Left Agency)
  const activeCount = visiblePlayers.filter(x => isPlayerActiveInAgency(x.player)).length;
  const femaleActiveCount = players.filter(p => isPlayerActiveInAgency(p)).length;
  const maleActiveCount = malePlayers.filter(p => isPlayerActiveInAgency(p)).length;
  const youthCount = visiblePlayers.filter(
    x => x.player.youthCategory && x.player.youthCategory !== 'Senior'
  ).length;
  const seniorCount = visiblePlayers.length - youthCount;
  const uniqueClubsCount = useMemo(
    () => new Set(visiblePlayers.map(x => getPlayerPlayingClubName(x.player)).filter(Boolean)).size,
    [visiblePlayers]
  );

  // Critical Contracts (<= 30 days) & Approaching (31-90 days)
  const criticalExpiring = useMemo(() => {
    return visiblePlayers
      .filter(x => getContractDaysRemaining(x.player.contractExpiryDate) <= 30)
      .sort(
        (a, b) =>
          getContractDaysRemaining(a.player.contractExpiryDate) -
          getContractDaysRemaining(b.player.contractExpiryDate)
      );
  }, [visiblePlayers]);

  const upcoming90Days = useMemo(() => {
    return visiblePlayers
      .filter(x => {
        const days = getContractDaysRemaining(x.player.contractExpiryDate);
        return days > 30 && days <= 90;
      })
      .sort(
        (a, b) =>
          getContractDaysRemaining(a.player.contractExpiryDate) -
          getContractDaysRemaining(b.player.contractExpiryDate)
      );
  }, [visiblePlayers]);

  // Upcoming Birthdays (Next 30 days) across filtered scope
  const scopedBirthdays = useMemo(() => {
    const fBirthdays =
      scope === 'male'
        ? []
        : getUpcomingBirthdays(players, 30).map(b => ({ ...b, rosterType: 'female' as const }));
    const mBirthdays =
      scope === 'female'
        ? []
        : getUpcomingBirthdays(malePlayers, 30).map(b => ({ ...b, rosterType: 'male' as const }));

    return [...fBirthdays, ...mBirthdays].sort((a, b) => a.daysUntil - b.daysUntil);
  }, [scope, players, malePlayers]);

  const todayBdayCount = scopedBirthdays.filter(b => b.isToday).length;

  // Combined Contract Alerts + Birthdays feed (no toggle, explicitly tagged by alert type)
  const unifiedAlerts = useMemo(() => {
    const contractItems = criticalExpiring.map(({ player, rosterType }) => {
      const days = getContractDaysRemaining(player.contractExpiryDate);
      return {
        kind: 'contract' as const,
        key: `contract-${rosterType}-${player.id}`,
        sortDays: days,
        days,
        player,
        rosterType
      };
    });

    const birthdayItems = scopedBirthdays.map(b => ({
      kind: 'birthday' as const,
      key: `birthday-${b.rosterType}-${b.player.id}`,
      sortDays: b.daysUntil,
      birthday: b
    }));

    return [...contractItems, ...birthdayItems].sort((a, b) => {
      if (a.sortDays !== b.sortDays) return a.sortDays - b.sortDays;
      if (a.kind === b.kind) return 0;
      return a.kind === 'contract' ? -1 : 1;
    });
  }, [criticalExpiring, scopedBirthdays]);

  // Combined Estimated Training Compensation Pool (reusing existing engine)
  const compensationSummary = useMemo(() => {
    let femaleTotalIls = 0;
    let maleTotalIls = 0;
    let calculatedCount = 0;

    if (scope !== 'male') {
      for (const p of players) {
        const est = estimatePlayerTrainingCompensation(
          p,
          'female',
          nextTransferWindowDate,
          clubs,
          femaleCpiPct
        );
        if (est.status === 'calculated') {
          femaleTotalIls += est.amountIls;
          calculatedCount += 1;
        }
      }
    }

    if (scope !== 'female') {
      for (const p of malePlayers) {
        const est = estimatePlayerTrainingCompensation(
          p,
          'male',
          nextTransferWindowDate,
          clubs,
          femaleCpiPct
        );
        if (est.status === 'calculated') {
          maleTotalIls += est.amountIls;
          calculatedCount += 1;
        }
      }
    }

    return {
      totalIls: femaleTotalIls + maleTotalIls,
      femaleTotalIls,
      maleTotalIls,
      calculatedCount
    };
  }, [scope, players, malePlayers, nextTransferWindowDate, clubs, femaleCpiPct]);

  // Squad Positions Balance across visible scope
  const posCount = useMemo(
    () => ({
      GK: visiblePlayers.filter(x => x.player.position.includes('Goalkeeper')).length,
      DEF: visiblePlayers.filter(x => x.player.position.includes('Back')).length,
      MID: visiblePlayers.filter(x => x.player.position.includes('Midfield')).length,
      FWD: visiblePlayers.filter(
        x => x.player.position.includes('Striker') || x.player.position.includes('Winger')
      ).length
    }),
    [visiblePlayers]
  );

  // Agent Distribution across Female + Male (with division split for dual-color progress bar)
  const agentStats = useMemo(() => {
    const totalVisible = visiblePlayers.length;
    return agents.map(agent => {
      const fCount =
        scope === 'male'
          ? 0
          : players.filter(p => !!findAgentProfile([agent], p.assignedAgent)).length;
      const mCount =
        scope === 'female'
          ? 0
          : malePlayers.filter(p => !!findAgentProfile([agent], p.assignedAgent)).length;
      const total = fCount + mCount;
      const femalePct = totalVisible > 0 ? Math.round((fCount / totalVisible) * 100) : 0;
      const malePct = totalVisible > 0 ? Math.round((mCount / totalVisible) * 100) : 0;
      const sharePct = totalVisible > 0 ? Math.round((total / totalVisible) * 100) : 0;

      return {
        agent,
        fCount,
        mCount,
        total,
        femalePct,
        malePct,
        sharePct
      };
    });
  }, [agents, scope, players, malePlayers, visiblePlayers.length]);

  const unassignedCount = visiblePlayers.filter(
    x => !findAgentProfile(agents, x.player.assignedAgent)
  ).length;

  // Foreign Prospects & Scouting Tracker
  const staleForeignProspects = useMemo(
    () =>
      foreignProspects
        .filter(fp => isForeignProspectStatusStale(fp, FOREIGN_STATUS_STALE_DAYS))
        .sort(
          (a, b) =>
            getDaysSinceForeignStatusChange(b) - getDaysSinceForeignStatusChange(a)
        ),
    [foreignProspects]
  );
  const totalForeignClubOffers = useMemo(
    () => foreignProspects.reduce((sum, fp) => sum + (fp.clubsOfferedTo?.length || 0), 0),
    [foreignProspects]
  );
  const maleTrackedCount = trackedPlayers.filter(tp => tp.gender === 'Male').length;
  const femaleTrackedCount = trackedPlayers.filter(tp => tp.gender === 'Female').length;
  const localProspectsCount = prospects.filter(p => p.scope === 'Local').length;
  const intlProspectsCount = prospects.filter(p => p.scope === 'International').length;

  const divisionLabel = (rosterType: 'female' | 'male') =>
    rosterType === 'female' ? (isHe ? 'נשים' : 'Female') : isHe ? 'גברים/נוער' : 'Male';

  const prioritizedForeignProspects = useMemo(() => {
    if (staleForeignProspects.length > 0) return staleForeignProspects;
    return foreignProspects;
  }, [staleForeignProspects, foreignProspects]);

  // Pending Follow-Ups from Talk Logs (Active Roster + optional Recruitment Prospects)
  const pendingFollowUpsData = useMemo(() => {
    const parseIsoDayMs = (iso?: string): number | null => {
      if (!iso) return null;
      const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
      if (!match) return null;
      return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    };

    const now = new Date();
    const todayMs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const MS_PER_DAY = 86_400_000;

    type FollowUpItem = {
      key: string;
      source: 'roster' | 'prospect';
      rosterType: 'female' | 'male';
      name: string;
      club: string;
      assignedAgent: string;
      log: ConversationLog;
      dueDiffDays: number | null;
      ageDays: number | null;
      player?: Player;
      prospect?: TalkProspect;
    };

    const findLatestPendingLog = (logs: ConversationLog[] | undefined): ConversationLog | null => {
      if (!Array.isArray(logs) || logs.length === 0) return null;
      const ordered = logs
        .map((entry, idx) => ({ entry, idx }))
        .sort((a, b) => {
          const cmp = (b.entry.date || '').localeCompare(a.entry.date || '');
          return cmp !== 0 ? cmp : b.idx - a.idx;
        });
      const match = ordered.find(
        x => Boolean(x.entry.nextAction && x.entry.nextAction.trim()) && !x.entry.nextActionDone
      );
      return match ? match.entry : null;
    };

    const allItems: FollowUpItem[] = [];

    // 1. Active roster players in current division scope
    for (const { player, rosterType } of visiblePlayers) {
      if (!isPlayerActiveInAgency(player)) continue;
      const pending = findLatestPendingLog(player.talkLogs);
      if (!pending) continue;
      const dueMs = parseIsoDayMs(pending.nextActionDueDate);
      const logMs = parseIsoDayMs(pending.date);
      allItems.push({
        key: `roster-${rosterType}-${player.id}-${pending.id}`,
        source: 'roster',
        rosterType,
        name: player.name,
        club: getPlayerPlayingClubName(player) || (isHe ? 'שחקן/ית חופשי/ת' : 'Free Agent'),
        assignedAgent: (player.assignedAgent || pending.loggedBy || '').trim(),
        log: pending,
        dueDiffDays: dueMs !== null ? Math.round((dueMs - todayMs) / MS_PER_DAY) : null,
        ageDays: logMs !== null ? Math.max(0, Math.round((todayMs - logMs) / MS_PER_DAY)) : null,
        player
      });
    }

    // 2. Recruitment prospects (excluding Signed / Declined), gated by scouting access
    if (perms.canAccessScouting) {
      for (const prospect of prospects) {
        if (prospect.talkStage === 'Signed' || prospect.talkStage === 'Declined') continue;
        const pRosterType: 'female' | 'male' = prospect.gender === 'Male' ? 'male' : 'female';
        if (scope === 'female' && pRosterType !== 'female') continue;
        if (scope === 'male' && pRosterType !== 'male') continue;
        const pending = findLatestPendingLog(prospect.conversationHistory);
        if (!pending) continue;
        const dueMs = parseIsoDayMs(pending.nextActionDueDate);
        const logMs = parseIsoDayMs(pending.date);
        allItems.push({
          key: `prospect-${prospect.id}-${pending.id}`,
          source: 'prospect',
          rosterType: pRosterType,
          name: prospect.name,
          club: prospect.currentClub || (isHe ? 'מועמד/ת' : 'Prospect'),
          assignedAgent: (prospect.assignedAgent || pending.loggedBy || '').trim(),
          log: pending,
          dueDiffDays: dueMs !== null ? Math.round((dueMs - todayMs) / MS_PER_DAY) : null,
          ageDays: logMs !== null ? Math.max(0, Math.round((todayMs - logMs) / MS_PER_DAY)) : null,
          prospect
        });
      }
    }

    // Sort: items with due dates first (overdue/earliest first), then undated items oldest-first
    allItems.sort((a, b) => {
      const aHasDue = a.dueDiffDays !== null;
      const bHasDue = b.dueDiffDays !== null;
      if (aHasDue && bHasDue) {
        if (a.dueDiffDays! !== b.dueDiffDays!) return a.dueDiffDays! - b.dueDiffDays!;
        return (a.log.date || '').localeCompare(b.log.date || '');
      }
      if (aHasDue !== bHasDue) return aHasDue ? -1 : 1;
      return (a.log.date || '').localeCompare(b.log.date || '');
    });

    const rosterCount = allItems.filter(i => i.source === 'roster').length;
    const prospectCount = allItems.filter(i => i.source === 'prospect').length;
    const overdueCount = allItems.filter(i => i.dueDiffDays !== null && i.dueDiffDays < 0).length;
    const dueTodayCount = allItems.filter(i => i.dueDiffDays === 0).length;

    const agentsInList = Array.from(
      new Set(allItems.map(i => i.assignedAgent).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));

    const effectiveSource = !perms.canAccessScouting && followUpSource === 'prospects' ? 'roster' : followUpSource;
    const filtered = allItems.filter(item => {
      if (effectiveSource === 'roster' && item.source !== 'roster') return false;
      if (effectiveSource === 'prospects' && item.source !== 'prospect') return false;
      if (followUpAgentFilter !== 'all' && item.assignedAgent !== followUpAgentFilter) return false;
      return true;
    });

    return {
      allItems,
      filtered,
      rosterCount,
      prospectCount,
      overdueCount,
      dueTodayCount,
      agentsInList
    };
  }, [visiblePlayers, prospects, scope, perms.canAccessScouting, followUpSource, followUpAgentFilter, isHe]);

  const effectiveFollowUpAgent =
    followUpAgentFilter !== 'all' && !pendingFollowUpsData.agentsInList.includes(followUpAgentFilter)
      ? 'all'
      : followUpAgentFilter;

  const visibleFollowUps = useMemo(() => {
    const base =
      effectiveFollowUpAgent === followUpAgentFilter
        ? pendingFollowUpsData.filtered
        : pendingFollowUpsData.allItems.filter(item => {
            if (followUpSource === 'roster' && item.source !== 'roster') return false;
            if (followUpSource === 'prospects' && item.source !== 'prospect') return false;
            return true;
          });
    return base;
  }, [pendingFollowUpsData, effectiveFollowUpAgent, followUpAgentFilter, followUpSource]);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Unified Command Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5">
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              BRIT SPORT GROUP CRM
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isHe
                ? `${players.length} שחקניות נשים · ${malePlayers.length} שחקני בנים ונוער · ${uniqueClubsCount} מועדונים`
                : `${players.length} Female · ${malePlayers.length} Male & Youth · ${uniqueClubsCount} clubs represented`}
            </p>
          </div>

          {/* Interactive Division Filter: All | Female | Male */}
          <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
            {(
              [
                { id: 'all', label: isHe ? 'הכל' : 'All', count: players.length + malePlayers.length },
                { id: 'female', label: isHe ? 'נשים' : 'Female', count: players.length },
                { id: 'male', label: isHe ? 'בנים/נוער' : 'Male', count: malePlayers.length }
              ] as const
            ).map(option => {
              const active = scope === option.id;
              const activeCls =
                option.id === 'female'
                  ? 'bg-rose-500 text-white shadow-2xs'
                  : option.id === 'male'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-gold-600 text-white shadow-2xs';
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setScope(option.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    active
                      ? activeCls
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>{option.label}</span>
                  <span className={`font-mono tabular-nums text-[11px] ${active ? 'text-white/90' : 'text-slate-500 dark:text-slate-400'}`}>
                    {option.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Actions */}
        {perms.canCreatePlayers && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {scope !== 'male' && (
              <button
                type="button"
                onClick={() => onOpenAddPlayer('female')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-700 text-white transition-colors whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{isHe ? '+ שחקנית' : '+ Female Player'}</span>
              </button>
            )}

            {scope !== 'female' && (
              <button
                type="button"
                onClick={() => onOpenAddPlayer('male')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{isHe ? '+ שחקן' : '+ Male Player'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* ROW 1: 3 Unified Executive KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Total Represented Roster (Brushed Gold + Female/Male Split) */}
        <div
          onClick={() => onNavigateTab(scope === 'male' ? 'male-roster' : 'roster')}
          className="relative overflow-hidden rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-gold-400/70 dark:hover:border-gold-500/50 cursor-pointer transition-all"
        >
          <div className="h-1 w-full bg-gradient-to-r from-gold-400 via-gold-500 to-amber-500" />
          <div className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {isHe ? 'סגל מיוצג פעיל' : 'Represented Roster'}
              </span>
              <Users className="w-4 h-4 text-gold-600 dark:text-gold-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 dark:text-white font-mono tabular-nums">
                {activeCount}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isHe ? `פעילים מתוך ${visiblePlayers.length}` : `active of ${visiblePlayers.length}`}
              </span>
            </div>
            {scope === 'all' && visiblePlayers.length > 0 && (
              <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                <div
                  className="h-full bg-rose-500 transition-all"
                  style={{ width: `${Math.round((players.length / Math.max(visiblePlayers.length, 1)) * 100)}%` }}
                />
                <div
                  className="h-full bg-blue-500 transition-all"
                  style={{ width: `${Math.round((malePlayers.length / Math.max(visiblePlayers.length, 1)) * 100)}%` }}
                />
              </div>
            )}
            <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
              {scope === 'all' ? (
                <>
                  <span className="text-rose-600 dark:text-rose-400 font-semibold">
                    {isHe ? 'נשים' : 'Female'}: {femaleActiveCount}/{players.length}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-blue-600 dark:text-blue-400 font-semibold">
                    {isHe ? 'גברים' : 'Male'}: {maleActiveCount}/{malePlayers.length}
                  </span>
                </>
              ) : (
                <>
                  <span>Senior: {seniorCount}</span>
                  <span aria-hidden="true">·</span>
                  <span>Youth: {youthCount}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Card 2: Unified Contracts & Birthdays Hub */}
        <div
          onClick={() => (onNavigateAlertsHub ? onNavigateAlertsHub(criticalExpiring.length > 0 ? 'contracts' : 'birthdays') : onNavigateTab('alerts'))}
          className={`relative overflow-hidden rounded-xl border cursor-pointer transition-all ${
            criticalExpiring.length > 0
              ? 'bg-rose-50/35 dark:bg-rose-950/15 border-rose-300/80 dark:border-rose-800/70 hover:border-rose-400'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-indigo-400/60'
          }`}
        >
          <div className="h-1 w-full bg-gradient-to-r from-rose-500 via-amber-500 to-indigo-500" />
          <div className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isHe ? 'חוזים וימי הולדת (30 יום)' : 'Contracts & Birthdays (30d)'}
              </span>
              <BellRing className={`w-4 h-4 ${criticalExpiring.length > 0 ? 'text-rose-500 dark:text-rose-400' : 'text-indigo-500 dark:text-indigo-400'}`} />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 dark:text-white font-mono tabular-nums">
                {unifiedAlerts.length}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {todayBdayCount > 0
                  ? isHe
                    ? `${todayBdayCount} ימי הולדת היום`
                    : `${todayBdayCount} birthday today`
                  : isHe
                  ? 'התראות וציוני דרך פעילים'
                  : 'active alerts & milestones'}
              </span>
            </div>
            <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
              <span className={criticalExpiring.length > 0 ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''}>
                {isHe ? 'חוזים' : 'Contracts'}: {criticalExpiring.length}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                {t.birthdays}: {scopedBirthdays.length}
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Est. Training Compensation Pool (Pitch Emerald / Cyan) */}
        <div
          onClick={() => onNavigateTab('compensation')}
          className="relative overflow-hidden rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-400/70 dark:hover:border-emerald-500/50 cursor-pointer transition-all"
        >
          <div className="h-1 w-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-500" />
          <div className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {t.estTrainingCompensation}
              </span>
              <Calculator className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                {formatCurrencyAmount(compensationSummary.totalIls, 'ILS', currency)}
              </span>
              {currency !== 'ILS' && (
                <span className="text-xs text-slate-400 font-mono tabular-nums">
                  ({formatIls(compensationSummary.totalIls)})
                </span>
              )}
            </div>
            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums gap-2">
              <span className="truncate">
                {t.estimatedAsOf.replace('{date}', formatDatePretty(nextTransferWindowDate))}
              </span>
              <span className="shrink-0">
                {compensationSummary.calculatedCount}/{visiblePlayers.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Next Actions & Follow-Ups Strip (from Talk Logs) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-4 sm:px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <ClipboardList className="w-4 h-4 text-gold-600 dark:text-gold-400 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {isHe ? 'פעולות הבאות ומעקבים' : 'Next Actions & Follow-Ups'}
            </h2>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold font-mono tabular-nums ${
                pendingFollowUpsData.overdueCount > 0
                  ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70'
                  : visibleFollowUps.length > 0
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70'
              }`}
            >
              {visibleFollowUps.length}
            </span>
            {pendingFollowUpsData.overdueCount > 0 && (
              <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                {isHe
                  ? `${pendingFollowUpsData.overdueCount} באיחור`
                  : `${pendingFollowUpsData.overdueCount} overdue`}
              </span>
            )}
            {pendingFollowUpsData.dueTodayCount > 0 && (
              <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
                {isHe
                  ? `${pendingFollowUpsData.dueTodayCount} להיום`
                  : `${pendingFollowUpsData.dueTodayCount} due today`}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {perms.canAccessScouting && (
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80">
                {(
                  [
                    { id: 'all', label: isHe ? 'הכל' : 'All', count: pendingFollowUpsData.allItems.length },
                    { id: 'roster', label: isHe ? 'סגל' : 'Roster', count: pendingFollowUpsData.rosterCount },
                    { id: 'prospects', label: isHe ? 'גיוס' : 'Prospects', count: pendingFollowUpsData.prospectCount }
                  ] as const
                ).map(opt => {
                  const active = followUpSource === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFollowUpSource(opt.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 ${
                        active
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span className="font-mono tabular-nums text-[10px] text-slate-400">
                        {opt.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {pendingFollowUpsData.agentsInList.length > 1 && (
              <select
                value={effectiveFollowUpAgent}
                onChange={e => setFollowUpAgentFilter(e.target.value)}
                aria-label={isHe ? 'סינון לפי סוכן' : 'Filter by agent'}
                className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-gold-500/40"
              >
                <option value="all">{isHe ? 'כל הסוכנים' : 'All Agents'}</option>
                {pendingFollowUpsData.agentsInList.map(agentName => (
                  <option key={agentName} value={agentName}>
                    {agentName}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {visibleFollowUps.length > 0 ? (
          <>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {(showAllFollowUps ? visibleFollowUps : visibleFollowUps.slice(0, 6)).map(item => {
                const statusTranslations =
                  item.rosterType === 'male' ? MALE_STATUS_TRANSLATIONS : STATUS_TRANSLATIONS;
                const statusLabel = item.player
                  ? statusTranslations[language][item.player.status] || item.player.status
                  : item.prospect?.talkStage || '';

                const urgencyBadge = (() => {
                  if (item.dueDiffDays !== null) {
                    if (item.dueDiffDays < 0) {
                      return {
                        label: isHe
                          ? `איחור ${Math.abs(item.dueDiffDays)} ימ'`
                          : `Overdue ${Math.abs(item.dueDiffDays)}d`,
                        cls: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70'
                      };
                    }
                    if (item.dueDiffDays === 0) {
                      return {
                        label: isHe ? 'להיום' : 'Due Today',
                        cls: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800/70'
                      };
                    }
                    if (item.dueDiffDays === 1) {
                      return {
                        label: isHe ? 'מחר' : 'Due Tomorrow',
                        cls: 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/70'
                      };
                    }
                    return {
                      label: isHe
                        ? `יעד ${formatDatePretty(item.log.nextActionDueDate || '')}`
                        : `Due ${formatDatePretty(item.log.nextActionDueDate || '')}`,
                      cls: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    };
                  }
                  if (item.ageDays === 0) {
                    return {
                      label: isHe ? 'מהיום' : 'Today',
                      cls: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    };
                  }
                  if (item.ageDays === 1) {
                    return {
                      label: isHe ? 'לפני יום' : '1d ago',
                      cls: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    };
                  }
                  return {
                    label: isHe ? `לפני ${item.ageDays ?? 0} ימ'` : `${item.ageDays ?? 0}d ago`,
                    cls:
                      (item.ageDays ?? 0) >= 7
                        ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/70'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  };
                })();

                const canMarkDone =
                  item.source === 'roster'
                    ? Boolean(perms.canEditPlayers && onTogglePlayerTalkActionDone && item.player)
                    : Boolean(perms.canAccessScouting && onToggleProspectTalkActionDone && item.prospect);

                const handleOpenProfile = () => {
                  if (item.source === 'roster' && item.player) {
                    onSelectPlayer(item.player, item.rosterType);
                  } else if (item.source === 'prospect' && item.prospect) {
                    onSelectProspect(item.prospect);
                  }
                };

                const handleOpenLog = () => {
                  if (item.source === 'roster' && item.player) {
                    if (onOpenTalkLog) {
                      onOpenTalkLog(item.player, item.rosterType);
                    } else {
                      onSelectPlayer(item.player, item.rosterType);
                    }
                  } else if (item.source === 'prospect' && item.prospect) {
                    if (onOpenProspectConversationLog) {
                      onOpenProspectConversationLog(item.prospect);
                    } else {
                      onSelectProspect(item.prospect);
                    }
                  }
                };

                const handleMarkDone = () => {
                  if (item.source === 'roster' && item.player && onTogglePlayerTalkActionDone) {
                    onTogglePlayerTalkActionDone(item.player.id, item.rosterType, item.log.id, true);
                  } else if (item.source === 'prospect' && item.prospect && onToggleProspectTalkActionDone) {
                    onToggleProspectTalkActionDone(item.prospect.id, item.log.id, true);
                  }
                };

                return (
                  <div
                    key={item.key}
                    className={`px-4 sm:px-5 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 transition-colors ${
                      item.dueDiffDays !== null && item.dueDiffDays < 0
                        ? 'bg-rose-50/25 dark:bg-rose-950/10 hover:bg-rose-50/45 dark:hover:bg-rose-950/20'
                        : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={handleOpenProfile}
                          className="text-sm font-bold text-slate-900 dark:text-white hover:text-gold-600 dark:hover:text-gold-400 truncate max-w-[220px]"
                        >
                          {item.name}
                        </button>

                        {item.source === 'roster' && item.player ? (
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${getPlayerStatusToneClass(
                              item.player.status
                            )}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${getPlayerStatusDotClass(item.player.status)}`} />
                            <span>{statusLabel}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold shrink-0">
                            {isHe ? 'גיוס' : 'Prospect'} · {statusLabel}
                          </span>
                        )}

                        <span
                          className={`text-[10px] font-semibold ${
                            item.rosterType === 'female'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-blue-600 dark:text-blue-400'
                          }`}
                        >
                          {divisionLabel(item.rosterType)}
                        </span>

                        <span className="text-xs text-slate-400 hidden sm:inline">·</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {item.club}
                        </span>
                      </div>

                      <div className="flex items-start gap-2 text-xs text-slate-800 dark:text-slate-200">
                        <ArrowRight className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 rtl:rotate-180" />
                        <span className="font-medium leading-snug break-words">
                          {item.log.nextAction}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          {renderChannelIcon(item.log.channel, 'w-3 h-3')}
                          <span>{getTalkChannelLabel(item.log.channel, isHe)}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatDatePretty(item.log.date)}
                        </span>
                        {item.assignedAgent && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{item.assignedAgent}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-start lg:self-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold font-mono tabular-nums whitespace-nowrap ${urgencyBadge.cls}`}
                      >
                        <CalendarClock className="w-3 h-3 shrink-0" />
                        <span>{urgencyBadge.label}</span>
                      </span>

                      {canMarkDone && (
                        <button
                          type="button"
                          onClick={handleMarkDone}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 text-[11px] font-bold transition-colors whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isHe ? 'בוצע' : 'Mark Done'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleOpenLog}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-gold-400 hover:text-gold-700 dark:hover:text-gold-300 text-[11px] font-semibold transition-colors whitespace-nowrap"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{isHe ? 'יומן שיחות' : 'Talk Log'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {visibleFollowUps.length > 6 && (
              <div className="px-4 sm:px-5 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAllFollowUps(prev => !prev)}
                  className="text-xs font-semibold text-gold-700 dark:text-gold-400 hover:underline"
                >
                  {showAllFollowUps
                    ? isHe
                      ? 'הצג פחות'
                      : 'Show less'
                    : isHe
                    ? `הצג הכל (${visibleFollowUps.length})`
                    : `Show all (${visibleFollowUps.length})`}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="px-5 py-5 text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              {isHe
                ? 'אין פעולות המשך פתוחות מיומני השיחות.'
                : 'All caught up — no pending follow-ups from talk logs.'}
            </span>
          </div>
        )}
      </div>

      {/* ROW 2: 50/50 Match Center (L) & Combined Unified Alerts Feed (R) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Left: Live Next Match Center */}
        <div className="flex">
          <NextMatchWindow
            players={players}
            malePlayers={malePlayers}
            scope={scope}
            watchedKeys={watchedNextMatchKeys}
            onChangeWatchedKeys={keys => onChangeWatchedNextMatchKeys?.(keys)}
            onSelectPlayer={onSelectPlayer}
            onNavigateYouthMatches={() => onNavigateTab('youth-matches')}
            language={language}
          />
        </div>

        {/* Right: Unified Alerts Feed (Contracts & Birthdays together, no toggle) */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col justify-between">
          <div>
            <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <BellRing className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {isHe ? 'התראות חוזים וימי הולדת' : 'Contract Alerts & Birthdays'}
                </h2>
              </div>

              <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 flex items-center gap-2 shrink-0">
                <span className={criticalExpiring.length > 0 ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''}>
                  {isHe ? 'חוזים' : 'Contracts'}: {criticalExpiring.length}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                  {t.birthdays}: {scopedBirthdays.length}
                </span>
              </div>
            </div>

            {unifiedAlerts.length > 0 ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {unifiedAlerts.slice(0, 5).map(item => {
                  if (item.kind === 'contract') {
                    const { player, rosterType, days } = item;
                    return (
                      <div
                        key={item.key}
                        className="px-5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors flex items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectPlayer(player, rosterType)}
                          className="min-w-0 flex-1 text-left rtl:text-right"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400 shrink-0" />
                            <span className="text-sm font-semibold text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 truncate">
                              {player.name}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 truncate">
                            <span className="font-semibold text-rose-600 dark:text-rose-400 shrink-0">
                              {isHe ? 'התראת חוזה' : 'Contract Alert'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-semibold ${
                                rosterType === 'female'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-blue-600 dark:text-blue-400'
                              }`}
                            >
                              {divisionLabel(rosterType)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{getPlayerPlayingClubName(player)}</span>
                          </div>
                        </button>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="text-xs font-mono tabular-nums font-bold text-amber-700 dark:text-amber-400">
                            {days < 0 ? `${Math.abs(days)}d ${t.expiredOverdue}` : `${days}d`}
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenQuickExtend(player, rosterType)}
                            className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors whitespace-nowrap shrink-0"
                          >
                            {t.extend}
                          </button>
                        </div>
                      </div>
                    );
                  }

                  const b = item.birthday;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => onSelectPlayer(b.player, b.rosterType)}
                      className="w-full px-5 py-2.5 text-left rtl:text-right hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <Cake className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
                          <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {b.player.name}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 truncate">
                          <span className="font-semibold text-indigo-600 dark:text-indigo-400 shrink-0">
                            {isHe ? 'יום הולדת' : 'Birthday'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              b.rosterType === 'female'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-blue-600 dark:text-blue-400'
                            }`}
                          >
                            {divisionLabel(b.rosterType)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{t.turningAge.replace('{age}', String(b.upcomingAge))}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{b.formattedDate}</span>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-mono tabular-nums font-bold shrink-0 ${
                          b.isToday ? 'text-rose-600 dark:text-rose-400' : 'text-indigo-600 dark:text-indigo-400'
                        }`}
                      >
                        {b.isToday ? t.birthdayToday : t.birthdayInDays.replace('{days}', String(b.daysUntil))}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2 min-h-[140px]">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {isHe
                    ? 'אין התראות חוזים או ימי הולדת ב-30 הימים הקרובים.'
                    : 'No contract alerts or birthdays in the next 30 days.'}
                </span>
              </div>
            )}
          </div>

          <div className="px-5 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between text-xs gap-2">
            <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
              {isHe
                ? `חוזים מתקרבים (31–90 יום): ${upcoming90Days.length}`
                : `Approaching contracts (31–90d): ${upcoming90Days.length}`}
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('alerts')}
              className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 flex items-center gap-1"
            >
              <span>{t.alertsHub}</span>
              <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
            </button>
          </div>
        </div>
      </div>

      {/* ROW 3: 50/50 Scouting Pipeline (L) & Agent Portfolio & Squad Balance (R) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Left: Unified Scouting Pipeline (Foreign Prospects <-> In Talk & Tracker) */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between overflow-hidden">
          <div>
            <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                {pipelinePanelTab === 'foreign' ? (
                  <Globe className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                ) : (
                  <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {isHe ? 'עסקאות וגיוס מועמדים' : 'Deals & Recruitment'}
                </h2>
              </div>

              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80">
                <button
                  type="button"
                  onClick={() => setPipelinePanelTab('foreign')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    pipelinePanelTab === 'foreign'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>{isHe ? 'עסקאות' : 'Deals'}</span>
                  <span className={`font-mono tabular-nums text-[11px] ${
                    staleForeignProspects.length > 0 ? 'text-amber-600 dark:text-amber-400 font-bold' : 'text-slate-400'
                  }`}>
                    {foreignProspects.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPipelinePanelTab('in-talk')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    pipelinePanelTab === 'in-talk'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>{isHe ? 'גיוס' : 'Recruitment'}</span>
                  <span className="font-mono tabular-nums text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                    {prospects.length}
                  </span>
                </button>
              </div>
            </div>

            {pipelinePanelTab === 'foreign' ? (
              <>
                <div className="grid grid-cols-3 divide-x rtl:divide-x-reverse divide-slate-100 dark:divide-slate-800 border-b border-slate-100 dark:border-slate-800 text-center">
                  <div className="py-2.5 px-2">
                    <div className={`text-base font-extrabold font-mono tabular-nums ${
                      staleForeignProspects.length > 0
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-900 dark:text-white'
                    }`}>
                      {staleForeignProspects.length}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isHe ? 'ללא שינוי 5+ ימים' : 'Stale 5+ Days'}
                    </div>
                  </div>
                  <div className="py-2.5 px-2">
                    <div className="text-base font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                      {foreignProspects.length}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isHe ? 'מאגר זרות' : 'Foreign Pool'}
                    </div>
                  </div>
                  <div className="py-2.5 px-2">
                    <div className="text-base font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {totalForeignClubOffers}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isHe ? 'הצעות לקבוצות' : 'Club Offers'}
                    </div>
                  </div>
                </div>

                {prioritizedForeignProspects.length > 0 ? (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {prioritizedForeignProspects.slice(0, 4).map(fp => {
                      const daysStale = getDaysSinceForeignStatusChange(fp);
                      const isStale = daysStale >= FOREIGN_STATUS_STALE_DAYS;
                      return (
                        <button
                          key={fp.id}
                          type="button"
                          onClick={() => onSelectForeignProspect(fp)}
                          className={`w-full px-5 py-2.5 text-left rtl:text-right transition-colors flex items-center justify-between gap-2 ${
                            isStale
                              ? 'hover:bg-amber-50/40 dark:hover:bg-amber-950/20'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {fp.fullName}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {fp.nationalityPassport} · {fp.currentClub} · {fp.negotiationStatus}
                            </div>
                          </div>
                          <span className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums font-bold shrink-0 ${
                            isStale ? 'text-amber-700 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'
                          }`}>
                            <Clock className="w-3.5 h-3.5" />
                            <span>{daysStale}d</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-400">
                    {isHe ? 'אין כרגע שחקניות זרות במעקב.' : 'No foreign prospects logged yet.'}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="grid grid-cols-3 divide-x rtl:divide-x-reverse divide-slate-100 dark:divide-slate-800 border-b border-slate-100 dark:border-slate-800 text-center">
                  <div className="py-2.5 px-2">
                    <div className="text-base font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                      {localProspectsCount}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isHe ? 'שיחות מקומיות' : 'Local Talks'}
                    </div>
                  </div>
                  <div className="py-2.5 px-2">
                    <div className="text-base font-extrabold font-mono tabular-nums text-sky-700 dark:text-sky-400">
                      {intlProspectsCount}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isHe ? 'בינלאומיות' : 'International'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('tracker')}
                    className="py-2.5 px-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div className="text-base font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {trackedPlayers.length}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isHe ? `מעקב (${femaleTrackedCount}נ / ${maleTrackedCount}ג)` : `Tracked (F:${femaleTrackedCount} / M:${maleTrackedCount})`}
                    </div>
                  </button>
                </div>

                {prospects.length > 0 ? (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {prospects.slice(0, 4).map(prospect => (
                      <div
                        key={prospect.id}
                        className="px-5 py-2.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onSelectProspect(prospect)}
                            className="text-sm font-semibold text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 truncate block text-left rtl:text-right"
                          >
                            {prospect.name}
                          </button>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {prospect.scope} · {prospect.currentClub} · {prospect.talkStage}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onSelectProspect(prospect)}
                          className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 shrink-0"
                        >
                          {prospect.videoUrl?.trim() && <Play className="w-3 h-3" />}
                          <span>{isHe ? 'פתיחה' : 'Open'}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-400">
                    {isHe ? 'אין מועמדות פעילות בשיחות.' : 'No active talks in pipeline.'}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="px-5 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between text-xs gap-2">
            {pipelinePanelTab === 'foreign' ? (
              <>
                <span className="text-slate-500 dark:text-slate-400 truncate">
                  {isHe ? 'עסקאות מועדונים ושיבוץ בישראל ובאירופה' : 'Israel & Europe club deals & placements'}
                </span>
                <button
                  type="button"
                  onClick={onNavigateForeignProspects}
                  className="font-semibold text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 flex items-center gap-1"
                >
                  <span>{isHe ? 'פתח עסקאות' : 'Open Deals'}</span>
                  <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onNavigateTab('tracker')}
                  className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 truncate"
                >
                  <Activity className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">
                    {isHe ? `${trackedPlayers.length} במעקב דקות` : `${trackedPlayers.length} in Match Tracker`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('in-talk')}
                  className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 flex items-center gap-1"
                >
                  <span>{t.exploreAll}</span>
                  <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Right: Agent Portfolio & Squad Balance */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between overflow-hidden">
          <div>
            <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <Users className="w-4 h-4 text-gold-600 dark:text-gold-400 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {isHe ? 'תיק סוכנים ומאזן עמדות' : 'Agent Portfolio & Squad Balance'}
                </h2>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-xs bg-rose-500 inline-block" />
                  <span>{isHe ? 'נשים' : 'Female'}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-xs bg-blue-500 inline-block" />
                  <span>{isHe ? 'גברים/נוער' : 'Male'}</span>
                </span>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {agentStats.map(({ agent, fCount, mCount, total, femalePct, malePct, sharePct }) => (
                <div key={agent.id} className="px-5 py-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {agent.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
                        {isHe ? 'נשים' : 'Female'}: {fCount} · {isHe ? 'גברים' : 'Male'}: {mCount}
                      </div>
                    </div>
                    <div className="text-right rtl:text-left shrink-0 flex items-baseline gap-1.5 font-mono tabular-nums">
                      <span className="text-lg font-extrabold text-gold-600 dark:text-gold-400">
                        {total}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        ({sharePct}%)
                      </span>
                    </div>
                  </div>

                  {/* Dual-division stacked progress bar */}
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                    {femalePct > 0 && (
                      <div
                        className="h-full bg-rose-500 transition-all"
                        style={{ width: `${femalePct}%` }}
                      />
                    )}
                    {malePct > 0 && (
                      <div
                        className="h-full bg-blue-500 transition-all"
                        style={{ width: `${malePct}%` }}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Squad Position Balance Strip */}
          <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
            <div className="px-5 py-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800/70">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {t.metricBalanceTitle}
              </span>
              <span className="font-mono tabular-nums">
                {isHe ? 'מועדונים' : 'Clubs'}: <strong className="text-slate-700 dark:text-slate-200">{uniqueClubsCount}</strong>
                <span aria-hidden="true"> · </span>
                {t.unassigned}: <strong className="text-slate-700 dark:text-slate-200">{unassignedCount}</strong>
              </span>
            </div>
            <div className="grid grid-cols-4 divide-x rtl:divide-x-reverse divide-slate-100 dark:divide-slate-800 text-center font-mono tabular-nums">
              {[
                { label: 'GK', val: posCount.GK, tone: 'text-amber-600 dark:text-amber-400' },
                { label: 'DEF', val: posCount.DEF, tone: 'text-blue-600 dark:text-blue-400' },
                { label: 'MID', val: posCount.MID, tone: 'text-emerald-600 dark:text-emerald-400' },
                { label: 'FWD', val: posCount.FWD, tone: 'text-rose-600 dark:text-rose-400' }
              ].map(pos => (
                <div key={pos.label} className="py-2.5 px-2">
                  <span className={`block text-[10px] font-bold ${pos.tone}`}>{pos.label}</span>
                  <span className="text-sm font-extrabold text-slate-900 dark:text-white">{pos.val}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
