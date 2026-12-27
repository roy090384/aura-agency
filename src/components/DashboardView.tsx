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
  getContractDaysRemaining,
  formatDatePretty
} from '../utils/contractAlerts';
import { TRANSLATIONS } from '../translations/translations';
import {
  BellRing,
  Users,
  MessageSquare,
  ArrowRight,
  Globe,
  CheckCircle2,
  Check,
  UserPlus,
  Calculator,
  ClipboardList,
  CalendarClock,
  BarChart3
} from 'lucide-react';
import {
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
import {
  PlayerAvatarCircle,
  Timeline90DayTrack,
  TimelineEventNode,
  AvatarRingTone,
  SparklineCurve,
  GroupedColumnChart,
  DistributionColumnItem
} from './DashboardVisuals';

type DivisionScope = 'all' | 'female' | 'male';
type DistributionChartMode = 'clubs' | 'pool' | 'positions';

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

function shortenClubName(name: string): string {
  const clean = (name || '').trim();
  if (!clean) return '—';
  const stripped = clean
    .replace(/^(Hapoel|Maccabi|F\.C\.|FC|SC|WFC)\s+/i, '')
    .replace(/\s+(Women|W|U19|U17|U16|U15|U14|FC)$/i, '')
    .trim();
  return (stripped || clean).slice(0, 10);
}

function formatCompactMoney(amountIls: number, currency: Currency): string {
  const full = formatCurrencyAmount(amountIls, 'ILS', currency);
  // Extract symbol prefix for ultra-clean chart column labels
  const symbol = full.replace(/[0-9.,\s-]/g, '').slice(0, 2);
  const numeric = Number(full.replace(/[^0-9.]/g, '')) || 0;
  if (numeric >= 1_000_000) return `${symbol}${(numeric / 1_000_000).toFixed(1)}M`;
  if (numeric >= 1_000) return `${symbol}${Math.round(numeric / 1_000)}K`;
  return full;
}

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
  const [distChartMode, setDistChartMode] = useState<DistributionChartMode>('pool');
  const [followUpSource, setFollowUpSource] = useState<'all' | 'roster' | 'prospects'>('all');
  const [followUpAgentFilter, setFollowUpAgentFilter] = useState<string>('all');
  const [showAllFollowUps, setShowAllFollowUps] = useState(false);

  const clubs = useMemo(() => loadIfaClubs(), []);
  const femaleCpiPct = useMemo(() => getSavedFemaleCpiPct(), []);

  const allScopedPlayers = useMemo<ScopedPlayer[]>(() => {
    return [
      ...players.map(player => ({ player, rosterType: 'female' as const })),
      ...malePlayers.map(player => ({ player, rosterType: 'male' as const }))
    ];
  }, [players, malePlayers]);

  const visiblePlayers = useMemo<ScopedPlayer[]>(() => {
    if (scope === 'female') return players.map(player => ({ player, rosterType: 'female' as const }));
    if (scope === 'male') return malePlayers.map(player => ({ player, rosterType: 'male' as const }));
    return allScopedPlayers;
  }, [scope, players, malePlayers, allScopedPlayers]);

  // Roster KPI Counts
  const activeCount = visiblePlayers.filter(x => isPlayerActiveInAgency(x.player)).length;
  const youthCount = visiblePlayers.filter(
    x => x.player.youthCategory && x.player.youthCategory !== 'Senior'
  ).length;
  const seniorCount = visiblePlayers.length - youthCount;
  const femaleSharePct =
    visiblePlayers.length > 0 ? Math.round((players.length / Math.max(allScopedPlayers.length, 1)) * 100) : 0;
  const maleSharePct = 100 - femaleSharePct;

  const uniqueClubsCount = useMemo(
    () => new Set(visiblePlayers.map(x => getPlayerPlayingClubName(x.player)).filter(Boolean)).size,
    [visiblePlayers]
  );

  // Contracts & Birthdays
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

  const totalAlertsCount = criticalExpiring.length + scopedBirthdays.length;
  const contractsAlertPct =
    totalAlertsCount > 0 ? Math.round((criticalExpiring.length / totalAlertsCount) * 100) : 0;
  const birthdaysAlertPct = totalAlertsCount > 0 ? 100 - contractsAlertPct : 0;

  // Real bucket sparkline for Alerts (<=0d, 1-15d, 16-30d, 31-60d, 61-90d)
  const alertSparkline = useMemo(() => {
    const buckets = [0, 0, 0, 0, 0];
    for (const x of visiblePlayers) {
      const d = getContractDaysRemaining(x.player.contractExpiryDate);
      if (d <= 0) buckets[0] += 1;
      else if (d <= 15) buckets[1] += 1;
      else if (d <= 30) buckets[2] += 1;
      else if (d <= 60) buckets[3] += 1;
      else if (d <= 90) buckets[4] += 1;
    }
    return buckets;
  }, [visiblePlayers]);

  // 90-Day Visual Calendar Timeline Track Events
  const timelineEvents = useMemo<TimelineEventNode[]>(() => {
    const contractNodes: TimelineEventNode[] = [...criticalExpiring, ...upcoming90Days].map(
      ({ player, rosterType }) => {
        const days = getContractDaysRemaining(player.contractExpiryDate);
        return {
          key: `contract-${rosterType}-${player.id}`,
          kind: 'contract',
          daysOut: days,
          name: player.name,
          photoUrl: player.photoUrl,
          club: getPlayerPlayingClubName(player) || '',
          sublabel:
            days < 0
              ? `${Math.abs(days)}d ${t.expiredOverdue}`
              : isHe
              ? `חוזה בעוד ${days} ימ׳`
              : `Contract in ${days}d`,
          rosterType,
          isOverdue: days < 0,
          isToday: days === 0,
          onSelect: () => onSelectPlayer(player, rosterType)
        };
      }
    );

    const bdayNodes: TimelineEventNode[] = scopedBirthdays.map(b => ({
      key: `birthday-${b.rosterType}-${b.player.id}`,
      kind: 'birthday',
      daysOut: b.daysUntil,
      name: b.player.name,
      photoUrl: b.player.photoUrl,
      club: getPlayerPlayingClubName(b.player) || '',
      sublabel: b.isToday
        ? t.birthdayToday
        : `${t.turningAge.replace('{age}', String(b.upcomingAge))} · ${b.formattedDate}`,
      rosterType: b.rosterType,
      isToday: b.isToday,
      onSelect: () => onSelectPlayer(b.player, b.rosterType)
    }));

    return [...contractNodes, ...bdayNodes].sort((a, b) => {
      if (a.daysOut !== b.daysOut) return a.daysOut - b.daysOut;
      if (a.kind === b.kind) return 0;
      return a.kind === 'contract' ? -1 : 1;
    });
  }, [criticalExpiring, upcoming90Days, scopedBirthdays, onSelectPlayer, t, isHe]);

  // Training Compensation Summary + Real Club Breakdown
  const compensationSummary = useMemo(() => {
    let femaleTotalIls = 0;
    let maleTotalIls = 0;
    let calculatedCount = 0;
    const clubMap = new Map<
      string,
      { club: string; totalIls: number; femaleCount: number; maleCount: number }
    >();

    const register = (player: Player, rosterType: 'female' | 'male', amountIls: number) => {
      const clubName = getPlayerPlayingClubName(player) || (isHe ? 'חופשי' : 'Free Agent');
      const existing = clubMap.get(clubName) || {
        club: clubName,
        totalIls: 0,
        femaleCount: 0,
        maleCount: 0
      };
      existing.totalIls += amountIls;
      if (rosterType === 'female') existing.femaleCount += 1;
      else existing.maleCount += 1;
      clubMap.set(clubName, existing);
    };

    if (scope !== 'male') {
      for (const p of players) {
        const est = estimatePlayerTrainingCompensation(
          p,
          'female',
          nextTransferWindowDate,
          clubs,
          femaleCpiPct
        );
        const amt = est.status === 'calculated' ? est.amountIls : 0;
        if (est.status === 'calculated') {
          femaleTotalIls += amt;
          calculatedCount += 1;
        }
        register(p, 'female', amt);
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
        const amt = est.status === 'calculated' ? est.amountIls : 0;
        if (est.status === 'calculated') {
          maleTotalIls += amt;
          calculatedCount += 1;
        }
        register(p, 'male', amt);
      }
    }

    const totalIls = femaleTotalIls + maleTotalIls;
    const clubStats = Array.from(clubMap.values());
    const topClubsByPool = [...clubStats]
      .filter(c => c.totalIls > 0)
      .sort((a, b) => b.totalIls - a.totalIls)
      .slice(0, 6);
    const topClubsByCount = [...clubStats]
      .sort((a, b) => b.femaleCount + b.maleCount - (a.femaleCount + a.maleCount))
      .slice(0, 6);

    return {
      totalIls,
      femaleTotalIls,
      maleTotalIls,
      femalePct: totalIls > 0 ? Math.round((femaleTotalIls / totalIls) * 100) : 0,
      malePct: totalIls > 0 ? Math.round((maleTotalIls / totalIls) * 100) : 0,
      calculatedCount,
      topClubsByPool,
      topClubsByCount,
      poolSparkline:
        topClubsByPool.length >= 2
          ? [...topClubsByPool].reverse().map(c => c.totalIls)
          : [0, femaleTotalIls, totalIls]
    };
  }, [scope, players, malePlayers, nextTransferWindowDate, clubs, femaleCpiPct, isHe]);

  // Squad Position Breakdown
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

  // Real roster sparkline across positions
  const rosterSparkline = useMemo(
    () => [posCount.GK, posCount.DEF, posCount.MID, posCount.FWD, activeCount],
    [posCount, activeCount]
  );

  // Column Chart Data based on toggle
  const distributionColumns = useMemo<DistributionColumnItem[]>(() => {
    if (distChartMode === 'positions') {
      return [
        {
          key: 'GK',
          label: 'GK',
          primaryVal: posCount.GK,
          primaryColor: 'bg-amber-500',
          valueLabel: String(posCount.GK)
        },
        {
          key: 'DEF',
          label: 'DEF',
          primaryVal: posCount.DEF,
          primaryColor: 'bg-slate-900 dark:bg-slate-200',
          valueLabel: String(posCount.DEF)
        },
        {
          key: 'MID',
          label: 'MID',
          primaryVal: posCount.MID,
          primaryColor: 'bg-emerald-500',
          valueLabel: String(posCount.MID)
        },
        {
          key: 'FWD',
          label: 'FWD',
          primaryVal: posCount.FWD,
          primaryColor: 'bg-rose-500',
          valueLabel: String(posCount.FWD)
        }
      ];
    }

    if (distChartMode === 'clubs') {
      return compensationSummary.topClubsByCount.map(c => ({
        key: c.club,
        label: shortenClubName(c.club),
        tooltip: `${c.club}: ${c.femaleCount} F / ${c.maleCount} M`,
        primaryVal: c.femaleCount,
        secondaryVal: c.maleCount,
        primaryColor: 'bg-slate-900 dark:bg-slate-100',
        secondaryColor: 'bg-gold-500',
        valueLabel: String(c.femaleCount + c.maleCount)
      }));
    }

    return compensationSummary.topClubsByPool.map(c => ({
      key: c.club,
      label: shortenClubName(c.club),
      tooltip: `${c.club}: ${formatCurrencyAmount(c.totalIls, 'ILS', currency)}`,
      primaryVal: c.totalIls,
      primaryColor: 'bg-emerald-500',
      valueLabel: formatCompactMoney(c.totalIls, currency)
    }));
  }, [distChartMode, posCount, compensationSummary, currency]);

  // Agent Grouped Horizontal Bar Stats
  const agentStats = useMemo(() => {
    const rows = agents.map(agent => {
      const fCount =
        scope === 'male'
          ? 0
          : players.filter(p => !!findAgentProfile([agent], p.assignedAgent)).length;
      const mCount =
        scope === 'female'
          ? 0
          : malePlayers.filter(p => !!findAgentProfile([agent], p.assignedAgent)).length;
      return { agent, fCount, mCount, total: fCount + mCount };
    });
    const maxSingleBar = Math.max(...rows.flatMap(r => [r.fCount, r.mCount]), 1);
    return rows.map(r => ({
      ...r,
      fBarPct: r.fCount > 0 ? Math.max(8, Math.round((r.fCount / maxSingleBar) * 100)) : 0,
      mBarPct: r.mCount > 0 ? Math.max(8, Math.round((r.mCount / maxSingleBar) * 100)) : 0
    }));
  }, [agents, scope, players, malePlayers]);

  const unassignedCount = visiblePlayers.filter(
    x => !findAgentProfile(agents, x.player.assignedAgent)
  ).length;

  // Pending Follow-Ups from Talk Logs (4-Card Visual Deck)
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
      photoUrl?: string;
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
        photoUrl: player.photoUrl,
        club: getPlayerPlayingClubName(player) || (isHe ? 'חופשי/ת' : 'Free Agent'),
        assignedAgent: (player.assignedAgent || pending.loggedBy || '').trim(),
        log: pending,
        dueDiffDays: dueMs !== null ? Math.round((dueMs - todayMs) / MS_PER_DAY) : null,
        ageDays: logMs !== null ? Math.max(0, Math.round((todayMs - logMs) / MS_PER_DAY)) : null,
        player
      });
    }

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
          photoUrl: prospect.photoUrl,
          club: prospect.currentClub || (isHe ? 'מועמד/ת' : 'Prospect'),
          assignedAgent: (prospect.assignedAgent || pending.loggedBy || '').trim(),
          log: pending,
          dueDiffDays: dueMs !== null ? Math.round((dueMs - todayMs) / MS_PER_DAY) : null,
          ageDays: logMs !== null ? Math.max(0, Math.round((todayMs - logMs) / MS_PER_DAY)) : null,
          prospect
        });
      }
    }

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

    const overdueCount = allItems.filter(i => i.dueDiffDays !== null && i.dueDiffDays < 0).length;
    const dueTodayCount = allItems.filter(i => i.dueDiffDays === 0).length;
    const agentsInList = Array.from(
      new Set(allItems.map(i => i.assignedAgent).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));

    const effectiveSource =
      !perms.canAccessScouting && followUpSource === 'prospects' ? 'roster' : followUpSource;
    const filtered = allItems.filter(item => {
      if (effectiveSource === 'roster' && item.source !== 'roster') return false;
      if (effectiveSource === 'prospects' && item.source !== 'prospect') return false;
      if (followUpAgentFilter !== 'all' && item.assignedAgent !== followUpAgentFilter) return false;
      return true;
    });

    return { allItems, filtered, overdueCount, dueTodayCount, agentsInList };
  }, [visiblePlayers, prospects, scope, perms.canAccessScouting, followUpSource, followUpAgentFilter, isHe]);

  const effectiveFollowUpAgent =
    followUpAgentFilter !== 'all' && !pendingFollowUpsData.agentsInList.includes(followUpAgentFilter)
      ? 'all'
      : followUpAgentFilter;

  const visibleFollowUps = useMemo(() => {
    if (effectiveFollowUpAgent === followUpAgentFilter) return pendingFollowUpsData.filtered;
    return pendingFollowUpsData.allItems.filter(item => {
      if (followUpSource === 'roster' && item.source !== 'roster') return false;
      if (followUpSource === 'prospects' && item.source !== 'prospect') return false;
      return true;
    });
  }, [pendingFollowUpsData, effectiveFollowUpAgent, followUpAgentFilter, followUpSource]);

  const mostUrgentContract = criticalExpiring[0] || null;
  const followUpCardsToShow = showAllFollowUps ? visibleFollowUps : visibleFollowUps.slice(0, 4);

  return (
    <div className="space-y-4">
      {/* Slim Command Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              BRIT SPORT GROUP CRM
            </h1>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {uniqueClubsCount} {isHe ? 'מועדונים' : 'clubs'}
            </span>
          </div>

          <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
            {(
              [
                { id: 'all', label: isHe ? 'הכל' : 'All', count: players.length + malePlayers.length },
                { id: 'female', label: isHe ? 'נשים' : 'Female', count: players.length },
                { id: 'male', label: isHe ? 'בנים' : 'Male', count: malePlayers.length }
              ] as const
            ).map(option => {
              const active = scope === option.id;
              const activeCls =
                option.id === 'female'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-2xs'
                  : option.id === 'male'
                  ? 'bg-gold-600 text-white shadow-2xs'
                  : 'bg-emerald-700 text-white shadow-2xs';
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setScope(option.id)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    active
                      ? activeCls
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>{option.label}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      active ? 'opacity-85' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {option.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {perms.canAccessScouting && (
            <button
              type="button"
              onClick={onNavigateForeignProspects}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-sky-400 transition-colors whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span className="font-mono tabular-nums">{foreignProspects.length}</span>
              <span>{isHe ? 'עסקאות' : 'Deals'}</span>
            </button>
          )}

          {perms.canCreatePlayers && (
            <>
              {scope !== 'male' && (
                <button
                  type="button"
                  onClick={() => onOpenAddPlayer('female')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 transition-colors whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{isHe ? '+ שחקנית' : '+ Female'}</span>
                </button>
              )}
              {scope !== 'female' && (
                <button
                  type="button"
                  onClick={() => onOpenAddPlayer('male')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-gold-600 hover:bg-gold-700 text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{isHe ? '+ שחקן' : '+ Male'}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* ROW 1: 3 Bold Numeric Hero Tiles with Sparklines & Dual Meter Bars (Option 3) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Hero Tile 1: Roster */}
        <button
          type="button"
          onClick={() => onNavigateTab(scope === 'male' ? 'male-roster' : 'roster')}
          className="text-left rtl:text-right rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-gold-400/70 dark:hover:border-gold-500/50 p-5 flex flex-col justify-between gap-4 transition-colors"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                {isHe ? 'סגל פעיל' : 'Roster'}
              </span>
              <span className="text-4xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white leading-none mt-1.5 block">
                {activeCount}
              </span>
            </div>
            <SparklineCurve
              values={rosterSparkline}
              strokeColor="currentColor"
              className="text-slate-900 dark:text-gold-400"
              gradientId="spark-roster"
            />
          </div>

          <div className="space-y-1.5">
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
              {scope === 'all' ? (
                <>
                  <div className="h-full bg-slate-900 dark:bg-slate-100" style={{ width: `${femaleSharePct}%` }} />
                  <div className="h-full bg-gold-500" style={{ width: `${maleSharePct}%` }} />
                </>
              ) : (
                <>
                  <div
                    className="h-full bg-emerald-500"
                    style={{
                      width: `${Math.round((seniorCount / Math.max(visiblePlayers.length, 1)) * 100)}%`
                    }}
                  />
                  <div
                    className="h-full bg-gold-500"
                    style={{
                      width: `${Math.round((youthCount / Math.max(visiblePlayers.length, 1)) * 100)}%`
                    }}
                  />
                </>
              )}
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span>
                {scope === 'all'
                  ? `${isHe ? 'נ' : 'F'} ${players.length} · ${isHe ? 'ג' : 'M'} ${malePlayers.length}`
                  : `${isHe ? 'בוגרים' : 'SR'} ${seniorCount} · ${isHe ? 'נוער' : 'YTH'} ${youthCount}`}
              </span>
              <span className="font-bold text-slate-700 dark:text-slate-200">
                {activeCount} / {visiblePlayers.length}
              </span>
            </div>
          </div>
        </button>

        {/* Hero Tile 2: Critical Alerts */}
        <button
          type="button"
          onClick={() =>
            onNavigateAlertsHub
              ? onNavigateAlertsHub(criticalExpiring.length > 0 ? 'contracts' : 'birthdays')
              : onNavigateTab('alerts')
          }
          className="text-left rtl:text-right rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-rose-400/70 dark:hover:border-rose-500/50 p-5 flex flex-col justify-between gap-4 transition-colors"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {isHe ? 'התראות (30 יום)' : 'Alerts (30d)'}
                </span>
                {criticalExpiring.length > 0 && (
                  <BellRing className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                )}
              </div>
              <span className="text-4xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white leading-none mt-1.5 block">
                {totalAlertsCount}
              </span>
            </div>
            <SparklineCurve
              values={alertSparkline}
              strokeColor={criticalExpiring.length > 0 ? '#f43f5e' : '#10b981'}
              gradientId="spark-alerts"
            />
          </div>

          <div className="space-y-1.5">
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
              {contractsAlertPct > 0 && (
                <div className="h-full bg-rose-500" style={{ width: `${contractsAlertPct}%` }} />
              )}
              {birthdaysAlertPct > 0 && (
                <div className="h-full bg-indigo-500" style={{ width: `${birthdaysAlertPct}%` }} />
              )}
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span className={criticalExpiring.length > 0 ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''}>
                {isHe ? 'חוזים' : 'Contracts'} {criticalExpiring.length}
              </span>
              <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                {t.birthdays} {scopedBirthdays.length}
              </span>
            </div>
          </div>
        </button>

        {/* Hero Tile 3: Compensation Pool */}
        <button
          type="button"
          onClick={() => onNavigateTab('compensation')}
          className="text-left rtl:text-right rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-400/70 dark:hover:border-emerald-500/50 p-5 flex flex-col justify-between gap-4 transition-colors"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {isHe ? 'מאגר השבחה' : 'Compensation Pool'}
                </span>
                <Calculator className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              </div>
              <span className="text-3xl xl:text-4xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white leading-none mt-1.5 block truncate">
                {formatCompactMoney(compensationSummary.totalIls, currency)}
              </span>
              {currency !== 'ILS' && (
                <span className="text-[10px] font-mono tabular-nums text-slate-400 mt-1 block">
                  {formatIls(compensationSummary.totalIls)}
                </span>
              )}
            </div>
            <SparklineCurve
              values={compensationSummary.poolSparkline}
              strokeColor="#10b981"
              gradientId="spark-pool"
            />
          </div>

          <div className="space-y-1.5">
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
              {compensationSummary.femalePct > 0 && (
                <div className="h-full bg-gold-500" style={{ width: `${compensationSummary.femalePct}%` }} />
              )}
              {compensationSummary.malePct > 0 && (
                <div className="h-full bg-emerald-500" style={{ width: `${compensationSummary.malePct}%` }} />
              )}
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span>{formatDatePretty(nextTransferWindowDate)}</span>
              <span className="font-bold text-emerald-700 dark:text-emerald-400">
                {compensationSummary.calculatedCount} / {visiblePlayers.length}
              </span>
            </div>
          </div>
        </button>
      </div>

      {/* ROW 2: Full-Width 90-Day Calendar Timeline Track (Option 3 Centerpiece) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-4 sm:px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-slate-700 dark:text-slate-300 shrink-0" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white whitespace-nowrap">
                {isHe ? 'ציר זמן 90 יום' : 'Calendar Timeline Track'}
              </h2>
            </div>

            <div className="flex items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
                <span>{criticalExpiring.length + upcoming90Days.length} {isHe ? 'חוזים' : 'Contracts'}</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-indigo-500 inline-block" />
                <span>{scopedBirthdays.length} {t.birthdays}</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {mostUrgentContract && (
              <button
                type="button"
                onClick={() => onOpenQuickExtend(mostUrgentContract.player, mostUrgentContract.rosterType)}
                className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors whitespace-nowrap shrink-0"
              >
                {t.extend}: {mostUrgentContract.player.name.split(' ')[0]}
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab('alerts')}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 flex items-center gap-1"
            >
              <span>{t.alertsHub}</span>
              <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
            </button>
          </div>
        </div>

        <Timeline90DayTrack events={timelineEvents} language={language} />
      </div>

      {/* ROW 3: 50/50 Analytical Bar Charts (Option 3) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Left: Agent Portfolio Grouped Horizontal Bars */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <Users className="w-4 h-4 text-gold-600 dark:text-gold-400 shrink-0" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {isHe ? 'תיק סוכנים' : 'Agent Portfolio'}
              </h2>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2 rounded-xs bg-slate-900 dark:bg-slate-100 inline-block" />
                <span>{isHe ? 'נשים' : 'Female'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2 rounded-xs bg-gold-500 inline-block" />
                <span>{isHe ? 'בנים' : 'Male'}</span>
              </span>
            </div>
          </div>

          <div className="p-5 space-y-4 flex-1 flex flex-col justify-center">
            {agentStats.map(({ agent, fCount, mCount, total, fBarPct, mBarPct }) => (
              <div key={agent.id} className="flex items-center gap-3 min-w-0">
                <PlayerAvatarCircle name={agent.name} size="md" ring="gold" />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {agent.name}
                    </span>
                    <span className="text-xs font-mono tabular-nums font-extrabold text-slate-800 dark:text-slate-100 shrink-0">
                      {total}
                    </span>
                  </div>
                  <div className="space-y-1" dir="ltr">
                    {scope !== 'male' && (
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-slate-900 dark:bg-slate-100 transition-all duration-300"
                            style={{ width: `${fBarPct}%` }}
                          />
                        </div>
                        <span className="w-5 text-[10px] font-mono tabular-nums font-bold text-slate-600 dark:text-slate-300 text-right shrink-0">
                          {fCount}
                        </span>
                      </div>
                    )}
                    {scope !== 'female' && (
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gold-500 transition-all duration-300"
                            style={{ width: `${mBarPct}%` }}
                          />
                        </div>
                        <span className="w-5 text-[10px] font-mono tabular-nums font-bold text-gold-700 dark:text-gold-400 text-right shrink-0">
                          {mCount}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="px-5 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            <span>{t.unassigned}: {unassignedCount}</span>
            <span>{trackedPlayers.length} {isHe ? 'במעקב' : 'tracked'}</span>
          </div>
        </div>

        {/* Right: Vertical Column Chart (Pool / Clubs / Positions) */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {distChartMode === 'pool'
                  ? isHe
                    ? 'התפלגות מאגר השבחה'
                    : 'Pool by Club'
                  : distChartMode === 'clubs'
                  ? isHe
                    ? 'שחקנים לפי מועדון'
                    : 'Players by Club'
                  : isHe
                  ? 'מאזן עמדות'
                  : 'Squad Positions'}
              </h2>
            </div>

            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80">
              {(
                [
                  { id: 'pool', label: isHe ? 'מאגר' : 'Pool' },
                  { id: 'clubs', label: isHe ? 'מועדונים' : 'Clubs' },
                  { id: 'positions', label: isHe ? 'עמדות' : 'Pos' }
                ] as const
              ).map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDistChartMode(tab.id)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    distChartMode === tab.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="px-4 py-3 flex-1 flex flex-col justify-center">
            <GroupedColumnChart
              items={distributionColumns}
              emptyText={isHe ? 'אין נתוני מועדונים עדיין' : 'No club data yet'}
            />
          </div>

          <div className="px-5 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            <span>
              {distChartMode === 'clubs'
                ? `${isHe ? 'נשים' : 'F'} / ${isHe ? 'בנים' : 'M'}`
                : `${uniqueClubsCount} ${isHe ? 'מועדונים' : 'clubs'}`}
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('compensation')}
              className="font-sans font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
            >
              <span>{isHe ? 'מחשבון' : 'Calculator'}</span>
              <ArrowRight className="w-3 h-3 rtl:rotate-180" />
            </button>
          </div>
        </div>
      </div>

      {/* ROW 4: 4-Card Visual Follow-Up Action Deck (Option 3) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-4 sm:px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardList className="w-4 h-4 text-gold-600 dark:text-gold-400 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white whitespace-nowrap">
              {isHe ? 'פעולות המשך' : 'Follow-Up'}
            </h2>
            <span className="text-xs font-mono tabular-nums font-bold text-slate-500 dark:text-slate-400">
              {visibleFollowUps.length}
            </span>
            {pendingFollowUpsData.overdueCount > 0 && (
              <span className="text-[11px] font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                · {pendingFollowUpsData.overdueCount} {isHe ? 'באיחור' : 'overdue'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {perms.canAccessScouting && (
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80">
                {(
                  [
                    { id: 'all', label: isHe ? 'הכל' : 'All' },
                    { id: 'roster', label: isHe ? 'סגל' : 'Roster' },
                    { id: 'prospects', label: isHe ? 'גיוס' : 'Prospects' }
                  ] as const
                ).map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFollowUpSource(opt.id)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      followUpSource === opt.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {pendingFollowUpsData.agentsInList.length > 1 && (
              <select
                value={effectiveFollowUpAgent}
                onChange={e => setFollowUpAgentFilter(e.target.value)}
                aria-label={isHe ? 'סינון לפי סוכן' : 'Filter by agent'}
                className="px-2 py-1 text-[11px] font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-gold-500/40"
              >
                <option value="all">{isHe ? 'כל הסוכנים' : 'All Agents'}</option>
                {pendingFollowUpsData.agentsInList.map(agentName => (
                  <option key={agentName} value={agentName}>
                    {agentName}
                  </option>
                ))}
              </select>
            )}

            {visibleFollowUps.length > 4 && (
              <button
                type="button"
                onClick={() => setShowAllFollowUps(prev => !prev)}
                className="text-[11px] font-semibold text-gold-700 dark:text-gold-400 hover:underline whitespace-nowrap"
              >
                {showAllFollowUps
                  ? isHe
                    ? 'פחות'
                    : 'Less'
                  : isHe
                  ? `הכל (${visibleFollowUps.length})`
                  : `All (${visibleFollowUps.length})`}
              </button>
            )}
          </div>
        </div>

        {followUpCardsToShow.length > 0 ? (
          <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {followUpCardsToShow.map(item => {
              const isOverdue = item.dueDiffDays !== null && item.dueDiffDays < 0;
              const isToday = item.dueDiffDays === 0;
              const ringTone: AvatarRingTone = isOverdue
                ? 'rose'
                : isToday
                ? 'amber'
                : item.dueDiffDays === 1
                ? 'sky'
                : item.source === 'prospect'
                ? 'indigo'
                : 'emerald';

              const dayChip =
                item.dueDiffDays !== null
                  ? isOverdue
                    ? `-${Math.abs(item.dueDiffDays)}d`
                    : isToday
                    ? '0d'
                    : `${item.dueDiffDays}d`
                  : `${item.ageDays ?? 0}d`;

              const dayChipCls = isOverdue
                ? 'bg-rose-600 text-white'
                : isToday
                ? 'bg-amber-500 text-white'
                : item.dueDiffDays === 1
                ? 'bg-sky-500 text-white'
                : 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900';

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
                  if (onOpenTalkLog) onOpenTalkLog(item.player, item.rosterType);
                  else onSelectPlayer(item.player, item.rosterType);
                } else if (item.source === 'prospect' && item.prospect) {
                  if (onOpenProspectConversationLog) onOpenProspectConversationLog(item.prospect);
                  else onSelectProspect(item.prospect);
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
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/35 hover:bg-white dark:hover:bg-slate-800/70 px-3.5 py-3 flex items-center gap-3 transition-colors"
                >
                  <button
                    type="button"
                    onClick={handleOpenProfile}
                    title={`${item.name} · ${item.club}`}
                    className="relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/50"
                  >
                    <PlayerAvatarCircle
                      name={item.name}
                      photoUrl={item.photoUrl}
                      size="lg"
                      ring={ringTone}
                    />
                    <span
                      className={`absolute -top-1 -right-1 px-1 py-0.2 rounded-full text-[9px] font-mono tabular-nums font-extrabold border border-white dark:border-slate-900 leading-tight ${dayChipCls}`}
                    >
                      {dayChip}
                    </span>
                  </button>

                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={handleOpenProfile}
                      className="text-xs font-bold text-slate-900 dark:text-white hover:text-gold-600 dark:hover:text-gold-400 truncate block w-full text-left rtl:text-right"
                    >
                      {item.name}
                    </button>
                    <p
                      title={`${item.log.nextAction} · ${getTalkChannelLabel(item.log.channel, isHe)}`}
                      className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate mt-0.5"
                    >
                      {item.log.nextAction}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={handleOpenLog}
                      title={getTalkChannelLabel(item.log.channel, isHe)}
                      aria-label={isHe ? 'יומן שיחות' : 'Talk Log'}
                      className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-300 hover:border-gold-400 hover:text-gold-700 dark:hover:text-gold-300 flex items-center justify-center transition-colors"
                    >
                      {renderChannelIcon(item.log.channel, 'w-3.5 h-3.5')}
                    </button>
                    {canMarkDone ? (
                      <button
                        type="button"
                        onClick={handleMarkDone}
                        title={isHe ? 'בוצע' : 'Mark Done'}
                        aria-label={isHe ? 'בוצע' : 'Mark Done'}
                        className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-emerald-600 dark:bg-white dark:hover:bg-emerald-500 text-white dark:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleOpenLog}
                        aria-label={isHe ? 'פתח' : 'Open'}
                        className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 flex items-center justify-center"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="px-5 py-4 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              {isHe ? 'אין מעקבים פתוחים.' : 'All caught up — no pending follow-ups.'}
            </span>
          </div>
        )}
      </div>

      {/* ROW 5: Dedicated Standalone Graphic Match Center */}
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
  );
};
