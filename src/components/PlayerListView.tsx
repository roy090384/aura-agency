import React, { useState, useMemo, useEffect } from 'react';
import {
  Player,
  YouthCategory,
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
  getPlayerStatusDotClass
} from './PlayerTalkLogModal';
import { DEFAULT_AGENTS, findAgentProfile } from '../data/defaultAgents';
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
  MALE_POSITION_TRANSLATIONS,
  MALE_STATUS_TRANSLATIONS,
  getYouthBadgeColor
} from '../translations/translations';
import { formatCurrencyAmount } from '../utils/currency';
import { loadIfaClubs } from '../data/ifaClubs';
import { isEuCountry } from '../data/countries';
import {
  resolvePlayerMarketValuation,
  evaluateFemaleMinorTransferEligibility,
  formatIls,
  getDefaultNextTransferWindowDate,
  getSavedFemaleCpiPct
} from '../utils/trainingCompensation';
import { FemaleMinorEligibilityCard } from './FemaleMinorEligibilityCard';
import { ClubCrestBadge, ClubNameWatermark } from './ClubNameWatermark';
import { PlayerQuickInspector } from './PlayerQuickInspector';
import {
  Search,
  UserPlus,
  Download,
  LayoutGrid,
  List,
  PanelRight,
  AlertTriangle,
  Edit,
  Trash2,
  Eye,
  Calendar,
  UserCheck,
  Calculator,
  SlidersHorizontal,
  RotateCcw,
  Archive,
  MessageSquarePlus
} from 'lucide-react';

export type RosterDivision = 'female' | 'male' | 'all' | 'archive';

interface ScopedRosterEntry {
  key: string; // `${rosterType}:${player.id}`
  player: Player;
  rosterType: 'female' | 'male';
}

interface PlayerListViewProps {
  femalePlayers: Player[];
  malePlayers: Player[];
  division: RosterDivision;
  onChangeDivision: (division: RosterDivision) => void;
  onSelectPlayer: (player: Player, rosterType: 'female' | 'male') => void;
  onEditPlayer: (player: Player, rosterType: 'female' | 'male') => void;
  onRequestDeletePlayer: (player: Player, rosterType: 'female' | 'male') => void;
  onRequestDeleteMultiple: (items: { id: string; rosterType: 'female' | 'male' }[]) => void;
  onQuickExtend: (player: Player, rosterType: 'female' | 'male') => void;
  onArchivePlayer?: (player: Player, rosterType: 'female' | 'male') => void;
  onRestorePlayer?: (player: Player, rosterType: 'female' | 'male') => void;
  onOpenTalkLog?: (player: Player, rosterType: 'female' | 'male') => void;
  onOpenAddPlayer: (rosterType: 'female' | 'male') => void;
  onUpdateYouthCategory: (playerId: string, category: YouthCategory, rosterType: 'female' | 'male') => void;
  onWatchVideo?: (player: Player, rosterType: 'female' | 'male') => void;
  language: Language;
  currency?: Currency;
  agents?: AgentProfile[];
  nextTransferWindowDate?: string;
  onChangeNextTransferWindowDate?: (date: string) => void;
  canCreatePlayers?: boolean;
  canEditPlayers?: boolean;
  canDeletePlayers?: boolean;
}

export const PlayerListView: React.FC<PlayerListViewProps> = ({
  femalePlayers,
  malePlayers,
  division,
  onChangeDivision,
  onSelectPlayer,
  onEditPlayer,
  onRequestDeletePlayer,
  onRequestDeleteMultiple,
  onQuickExtend,
  onArchivePlayer,
  onRestorePlayer,
  onOpenTalkLog,
  onOpenAddPlayer,
  onUpdateYouthCategory,
  onWatchVideo,
  language,
  currency = 'EUR',
  agents = DEFAULT_AGENTS,
  nextTransferWindowDate = getDefaultNextTransferWindowDate(),
  onChangeNextTransferWindowDate,
  canCreatePlayers = true,
  canEditPlayers = true,
  canDeletePlayers = true
}) => {
  const t = TRANSLATIONS[language];
  const isHe = language === 'he';
  const clubs = useMemo(() => loadIfaClubs(), []);
  const femaleCpiPct = useMemo(() => getSavedFemaleCpiPct(), []);

  const [searchQuery, setSearchQuery] = useState('');
  const [positionFilter, setPositionFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [urgencyFilter, setUrgencyFilter] = useState<string>('ALL');
  const [youthFilter, setYouthFilter] = useState<string>('ALL');
  const [agentFilter, setAgentFilter] = useState<string>('ALL');
  const [loanOnlyFilter, setLoanOnlyFilter] = useState<boolean>(false);
  const [showMoreFilters, setShowMoreFilters] = useState<boolean>(false);

  const [viewMode, setViewMode] = useState<'split' | 'grid' | 'table'>('split');
  const [sortBy, setSortBy] = useState<'expiry' | 'name' | 'age'>('expiry');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [inspectedKey, setInspectedKey] = useState<string>('');
  const [isMobileInspectorOpen, setIsMobileInspectorOpen] = useState<boolean>(false);

  // Split active vs archived players (Retired / Left Agency are hidden from active roster tabs)
  const activeFemalePlayers = useMemo(
    () => femalePlayers.filter(p => isPlayerActiveInAgency(p)),
    [femalePlayers]
  );
  const activeMalePlayers = useMemo(
    () => malePlayers.filter(p => isPlayerActiveInAgency(p)),
    [malePlayers]
  );
  const archivedFemalePlayers = useMemo(
    () => femalePlayers.filter(p => !isPlayerActiveInAgency(p)),
    [femalePlayers]
  );
  const archivedMalePlayers = useMemo(
    () => malePlayers.filter(p => !isPlayerActiveInAgency(p)),
    [malePlayers]
  );
  const archivedTotalCount = archivedFemalePlayers.length + archivedMalePlayers.length;

  // Scoped base list according to active division (or Archive)
  const scopedEntries = useMemo<ScopedRosterEntry[]>(() => {
    if (division === 'archive') {
      return [
        ...archivedFemalePlayers.map(player => ({
          key: `female:${player.id}`,
          player,
          rosterType: 'female' as const
        })),
        ...archivedMalePlayers.map(player => ({
          key: `male:${player.id}`,
          player,
          rosterType: 'male' as const
        }))
      ];
    }

    const fEntries: ScopedRosterEntry[] =
      division === 'male'
        ? []
        : activeFemalePlayers.map(player => ({
            key: `female:${player.id}`,
            player,
            rosterType: 'female'
          }));
    const mEntries: ScopedRosterEntry[] =
      division === 'female'
        ? []
        : activeMalePlayers.map(player => ({
            key: `male:${player.id}`,
            player,
            rosterType: 'male'
          }));
    return [...fEntries, ...mEntries];
  }, [division, activeFemalePlayers, activeMalePlayers, archivedFemalePlayers, archivedMalePlayers]);

  // Clear U14/U16 filter cleanly when switching to Women, and clear status/urgency filters when switching to/from Archive
  useEffect(() => {
    if (division === 'female' && (youthFilter === 'U14' || youthFilter === 'U16')) {
      setYouthFilter('ALL');
    }
  }, [division, youthFilter]);

  useEffect(() => {
    setSelectedKeys([]);
    setStatusFilter('ALL');
    setUrgencyFilter('ALL');
    setLoanOnlyFilter(false);
  }, [division]);

  // Filtered & sorted entries
  const filteredEntries = useMemo(() => {
    return scopedEntries
      .filter(({ player }) => {
        const q = searchQuery.toLowerCase().trim();
        const matchesSearch =
          !q ||
          player.name.toLowerCase().includes(q) ||
          player.clubName.toLowerCase().includes(q) ||
          (player.loanClubName || '').toLowerCase().includes(q) ||
          player.nationality.toLowerCase().includes(q) ||
          player.position.toLowerCase().includes(q) ||
          (player.contactPhone || '').toLowerCase().includes(q) ||
          (player.parentName || '').toLowerCase().includes(q) ||
          (player.assignedAgent || '').toLowerCase().includes(q) ||
          (player.archiveReason || '').toLowerCase().includes(q);

        const matchesPosition = positionFilter === 'ALL' || player.position.includes(positionFilter);
        const matchesStatus = statusFilter === 'ALL' || player.status === statusFilter;
        const matchesYouth = youthFilter === 'ALL' || (player.youthCategory || 'Senior') === youthFilter;
        const matchesLoan = !loanOnlyFilter || Boolean(player.isOnLoan) || player.status === 'On Loan';
        const matchesAgent =
          agentFilter === 'ALL' ||
          (agentFilter === 'UNASSIGNED'
            ? !player.assignedAgent
            : (player.assignedAgent || '').toLowerCase() === agentFilter.toLowerCase());

        const urgency = getContractUrgency(player.contractExpiryDate);
        let matchesUrgency = true;
        if (urgencyFilter === 'CRITICAL_1_MONTH') {
          matchesUrgency = urgency === 'CRITICAL_1_MONTH';
        } else if (urgencyFilter === 'APPROACHING_3_MONTHS') {
          matchesUrgency = urgency === 'APPROACHING_3_MONTHS';
        } else if (urgencyFilter === 'EXPIRED') {
          matchesUrgency = urgency === 'EXPIRED';
        } else if (urgencyFilter === 'HEALTHY') {
          matchesUrgency = urgency === 'HEALTHY';
        }

        return (
          matchesSearch &&
          matchesPosition &&
          matchesStatus &&
          matchesYouth &&
          matchesLoan &&
          matchesAgent &&
          matchesUrgency
        );
      })
      .sort((a, b) => {
        if (division === 'archive' && sortBy === 'expiry') {
          const dateA = a.player.archivedAt || '';
          const dateB = b.player.archivedAt || '';
          return sortOrder === 'asc' ? dateB.localeCompare(dateA) : dateA.localeCompare(dateB);
        }
        if (sortBy === 'expiry') {
          const daysA = getContractDaysRemaining(a.player.contractExpiryDate);
          const daysB = getContractDaysRemaining(b.player.contractExpiryDate);
          return sortOrder === 'asc' ? daysA - daysB : daysB - daysA;
        }
        if (sortBy === 'name') {
          return sortOrder === 'asc'
            ? a.player.name.localeCompare(b.player.name)
            : b.player.name.localeCompare(a.player.name);
        }
        if (sortBy === 'age') {
          return sortOrder === 'asc' ? a.player.age - b.player.age : b.player.age - a.player.age;
        }
        return 0;
      });
  }, [
    division,
    scopedEntries,
    searchQuery,
    positionFilter,
    statusFilter,
    youthFilter,
    loanOnlyFilter,
    agentFilter,
    urgencyFilter,
    sortBy,
    sortOrder
  ]);

  // Keep inspected entry valid inside current filtered list
  const inspectedIndex = useMemo(() => {
    if (filteredEntries.length === 0) return -1;
    const idx = filteredEntries.findIndex(e => e.key === inspectedKey);
    return idx >= 0 ? idx : 0;
  }, [filteredEntries, inspectedKey]);

  const inspectedEntry = inspectedIndex >= 0 ? filteredEntries[inspectedIndex] : null;

  useEffect(() => {
    if (inspectedEntry && inspectedEntry.key !== inspectedKey) {
      setInspectedKey(inspectedEntry.key);
    } else if (!inspectedEntry && inspectedKey) {
      setInspectedKey('');
    }
  }, [inspectedEntry, inspectedKey]);

  const handlePreviousInspected = () => {
    if (filteredEntries.length <= 1 || inspectedIndex < 0) return;
    const nextIdx = (inspectedIndex - 1 + filteredEntries.length) % filteredEntries.length;
    setInspectedKey(filteredEntries[nextIdx].key);
  };

  const handleNextInspected = () => {
    if (filteredEntries.length <= 1 || inspectedIndex < 0) return;
    const nextIdx = (inspectedIndex + 1) % filteredEntries.length;
    setInspectedKey(filteredEntries[nextIdx].key);
  };

  // Bulk selection toggles
  const handleToggleSelectAll = () => {
    if (selectedKeys.length === filteredEntries.length) {
      setSelectedKeys([]);
    } else {
      setSelectedKeys(filteredEntries.map(e => e.key));
    }
  };

  const handleToggleSelectOne = (key: string) => {
    setSelectedKeys(prev => (prev.includes(key) ? prev.filter(item => item !== key) : [...prev, key]));
  };

  const handleDeleteSelected = () => {
    const items = selectedKeys
      .map(key => {
        const [rosterType, ...rest] = key.split(':');
        return {
          id: rest.join(':'),
          rosterType: (rosterType === 'male' ? 'male' : 'female') as 'female' | 'male'
        };
      })
      .filter(x => x.id);
    if (items.length > 0) {
      onRequestDeleteMultiple(items);
    }
  };

  // Export to CSV
  const handleExportCSV = () => {
    const headers = [
      'Division',
      'ID',
      'Name',
      'Age Category',
      'Age',
      'Nationality',
      'Active Club',
      'On Loan',
      'Parent Club',
      'League',
      'Joined Current Club',
      'Player Phone',
      'Accompanying Parent',
      'Assigned Agent',
      'Social Media',
      'Position',
      'Status',
      'Contract Expiry',
      'Days Remaining',
      'Market Value',
      `Est. Training Compensation (${nextTransferWindowDate})`,
      'Agency Fee %',
      ...(division === 'archive' ? ['Archived Date', 'Archive Reason'] : [])
    ];
    const rows = filteredEntries.map(({ player: p, rosterType }) => {
      const valResolved = resolvePlayerMarketValuation(
        p,
        rosterType,
        nextTransferWindowDate,
        currency,
        clubs,
        femaleCpiPct
      );
      const compEst = valResolved.compEst;
      const compStr =
        compEst.status === 'calculated'
          ? formatCurrencyAmount(compEst.amountIls, 'ILS', currency)
          : 'N/A';
      return [
        rosterType === 'male' ? 'Men & Youth' : 'Women',
        p.id,
        `"${p.name}"`,
        p.youthCategory || 'Senior',
        p.age,
        `"${p.nationality}"`,
        `"${getPlayerPlayingClubName(p)}"`,
        p.isOnLoan ? 'Yes' : 'No',
        `"${getPlayerParentClubName(p)}"`,
        `"${p.league}"`,
        `"${formatJoinedClubDate(p.joinedCurrentClubDate) || '-'}"`,
        `"${p.contactPhone || ''}"`,
        `"${p.parentName || ''}"`,
        `"${p.assignedAgent || ''}"`,
        `"${p.socialMediaUrl || ''}"`,
        `"${p.position}"`,
        p.status,
        p.contractExpiryDate,
        getContractDaysRemaining(p.contractExpiryDate),
        `"${valResolved.displayValue}"`,
        `"${compStr}"`,
        `${p.agencyFeePct}%`,
        ...(division === 'archive'
          ? [`"${p.archivedAt || ''}"`, `"${(p.archiveReason || '').replace(/"/g, '""')}"`]
          : [])
      ];
    });

    const csvContent =
      'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const divLabel =
      division === 'archive'
        ? 'Archive'
        : division === 'male'
        ? 'Male'
        : division === 'female'
        ? 'Female'
        : 'All_Divisions';
    link.setAttribute(
      'download',
      `BRIT_SPORT_GROUP_${divLabel}_Roster_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const criticalCount = scopedEntries.filter(
    ({ player }) => getContractUrgency(player.contractExpiryDate) === 'CRITICAL_1_MONTH'
  ).length;

  const secondaryFilterCount =
    (positionFilter !== 'ALL' ? 1 : 0) +
    (agentFilter !== 'ALL' ? 1 : 0) +
    (urgencyFilter !== 'ALL' && urgencyFilter !== 'CRITICAL_1_MONTH' ? 1 : 0) +
    (statusFilter !== 'ALL' && statusFilter !== 'Injured' ? 1 : 0);

  const hasAnyActiveFilter =
    Boolean(searchQuery.trim()) ||
    positionFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    urgencyFilter !== 'ALL' ||
    youthFilter !== 'ALL' ||
    loanOnlyFilter ||
    agentFilter !== 'ALL';

  const handleResetFilters = () => {
    setSearchQuery('');
    setPositionFilter('ALL');
    setStatusFilter('ALL');
    setUrgencyFilter('ALL');
    setYouthFilter('ALL');
    setLoanOnlyFilter(false);
    setAgentFilter('ALL');
  };

  const ageTierOptions: YouthCategory[] =
    division === 'female'
      ? ['Senior', 'U19', 'U17', 'U15']
      : ['Senior', 'U19', 'U17', 'U16', 'U15', 'U14'];

  const activeAddRosterType: 'female' | 'male' = division === 'male' ? 'male' : 'female';

  return (
    <div className="space-y-4">
      {/* Top Bar: Unified Segmented Division Switcher + Inline Target Date & Actions */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented Division Switcher (Women | Men & Youth | All Players) */}
          <div
            role="tablist"
            aria-label={t.unifiedRoster}
            className="inline-flex items-center p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={division === 'female'}
              onClick={() => onChangeDivision('female')}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
                division === 'female'
                  ? 'bg-slate-900 dark:bg-gold-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>{t.womenDivision}</span>
              <span
                className={`text-[11px] font-mono-tabular px-1.5 py-0.2 rounded ${
                  division === 'female'
                    ? 'bg-white/15 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {activeFemalePlayers.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={division === 'male'}
              onClick={() => onChangeDivision('male')}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
                division === 'male'
                  ? 'bg-slate-900 dark:bg-gold-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>{t.menYouthDivision}</span>
              <span
                className={`text-[11px] font-mono-tabular px-1.5 py-0.2 rounded ${
                  division === 'male'
                    ? 'bg-white/15 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {activeMalePlayers.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={division === 'all'}
              onClick={() => onChangeDivision('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
                division === 'all'
                  ? 'bg-slate-900 dark:bg-gold-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>{t.allDivisions}</span>
              <span
                className={`text-[11px] font-mono-tabular px-1.5 py-0.2 rounded ${
                  division === 'all'
                    ? 'bg-white/15 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {activeFemalePlayers.length + activeMalePlayers.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={division === 'archive'}
              onClick={() => onChangeDivision('archive')}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
                division === 'archive'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Archive className="w-3.5 h-3.5 shrink-0" />
              <span>{isHe ? 'ארכיון' : 'Archive'}</span>
              <span
                className={`text-[11px] font-mono-tabular px-1.5 py-0.2 rounded ${
                  division === 'archive'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {archivedTotalCount}
              </span>
            </button>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 hidden sm:flex items-center gap-2">
            <span className="font-mono-tabular font-semibold text-slate-700 dark:text-slate-200">
              {scopedEntries.length}
            </span>
            {division === 'archive' ? (
              <span>
                {isHe
                  ? 'שחקנים/ות שפרשו או עזבו (נשמרים למקרה של חזרה)'
                  : 'Retired or former players kept for potential return'}
              </span>
            ) : (
              <>
                <span>{division === 'male' ? t.maleRosterSubtitle : t.rosterSubtitle}</span>
                <span aria-hidden="true">·</span>
                <span className={criticalCount > 0 ? 'text-amber-700 dark:text-amber-400 font-semibold' : ''}>
                  <span className="font-mono-tabular">{criticalCount}</span> {t.contracts1MonthPriority}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right Controls: Target Window Date + View Switcher + Export & Add */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Compact Inline Transfer Window Target Date */}
          <div
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gold-300/80 dark:border-gold-700/50 bg-gold-50/70 dark:bg-gold-950/25 text-xs"
            title={t.nextTransferWindowDate}
          >
            <Calculator className="w-3.5 h-3.5 text-gold-700 dark:text-gold-300 shrink-0" />
            <span className="hidden md:inline font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
              {isHe ? 'חלון:' : 'Window:'}
            </span>
            <input
              type="date"
              value={nextTransferWindowDate}
              onChange={e => onChangeNextTransferWindowDate?.(e.target.value)}
              aria-label={t.nextTransferWindowDate}
              className="bg-transparent font-mono-tabular font-bold text-slate-900 dark:text-white text-xs focus:outline-hidden"
            />
          </div>

          {/* 3-Mode View Switcher (Split Inspector Default | Cards Grid | Table) */}
          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setViewMode('split')}
              title={t.splitView}
              className={`px-2 py-1 rounded-md text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap ${
                viewMode === 'split'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <PanelRight className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.splitView}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title={t.gridView}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              title={t.tableView}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>

          {canDeletePlayers && selectedKeys.length > 0 && (
            <button
              type="button"
              onClick={handleDeleteSelected}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-2xs transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {t.deleteSelected} ({selectedKeys.length})
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.exportCsv}</span>
          </button>

          {canCreatePlayers && (
            <button
              type="button"
              onClick={() => onOpenAddPlayer(activeAddRosterType)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-gold-600 dark:hover:bg-gold-500 text-white shadow-2xs transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{activeAddRosterType === 'male' ? t.addMalePlayer : t.addPlayer}</span>
            </button>
          )}
        </div>
      </div>

      {/* Streamlined Search + Quick Filter Chips + Expandable Secondary Filters */}
      <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 rtl:left-auto rtl:right-3" />
            <input
              type="text"
              placeholder={t.searchPlaceholder}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 rtl:pl-3 rtl:pr-9 py-1.5 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-gold-500/60"
            />
          </div>

          {/* Quick Clickable Age & Status Chips */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setYouthFilter('ALL')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                youthFilter === 'ALL'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              {isHe ? 'הכל' : 'All'}
            </button>

            {ageTierOptions.map(tier => (
              <button
                key={tier}
                type="button"
                onClick={() => setYouthFilter(prev => (prev === tier ? 'ALL' : tier))}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  youthFilter === tier
                    ? 'bg-slate-900 dark:bg-gold-600 text-white border-slate-900 dark:border-gold-600'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                {tier}
              </button>
            ))}

            <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 hidden sm:inline-block" />

            {division === 'archive' ? (
              <>
                <button
                  type="button"
                  onClick={() => setStatusFilter('ALL')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                    statusFilter === 'ALL'
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  {isHe ? 'כל הארכיון' : 'All Archived'}
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter(prev => (prev === 'Left Agency' ? 'ALL' : 'Left Agency'))}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                    statusFilter === 'Left Agency'
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  {t.leftAgency}
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter(prev => (prev === 'Retired' ? 'ALL' : 'Retired'))}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                    statusFilter === 'Retired'
                      ? 'bg-zinc-700 text-white border-zinc-700'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  {t.retired}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setUrgencyFilter(prev => (prev === 'CRITICAL_1_MONTH' ? 'ALL' : 'CRITICAL_1_MONTH'))
                  }
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                    urgencyFilter === 'CRITICAL_1_MONTH'
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800 hover:bg-amber-100/80'
                  }`}
                >
                  {isHe ? `≤ חודש (${criticalCount})` : `Expiring ≤ 30d (${criticalCount})`}
                </button>

                <button
                  type="button"
                  onClick={() => setLoanOnlyFilter(prev => !prev)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                    loanOnlyFilter
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  {t.onLoanBadge}
                </button>

                <button
                  type="button"
                  onClick={() => setStatusFilter(prev => (prev === 'Injured' ? 'ALL' : 'Injured'))}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                    statusFilter === 'Injured'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  {t.injured}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowMoreFilters(prev => !prev)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                showMoreFilters || secondaryFilterCount > 0
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border-slate-300 dark:border-slate-600'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{t.moreFilters}</span>
              {secondaryFilterCount > 0 && (
                <span className="px-1 rounded bg-slate-900 dark:bg-gold-500 text-white text-[10px] font-mono-tabular">
                  {secondaryFilterCount}
                </span>
              )}
            </button>

            {hasAnyActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-2 py-1 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t.resetFilters}</span>
              </button>
            )}
          </div>
        </div>

        {/* Expandable Secondary Filters & Sort Strip */}
        {showMoreFilters && (
          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <select
              value={positionFilter}
              onChange={e => setPositionFilter(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white"
            >
              <option value="ALL">{t.allPositions}</option>
              <option value="Goalkeeper">{isHe ? 'שוער/ת (GK)' : 'Goalkeepers (GK)'}</option>
              <option value="Back">{isHe ? 'הגנה (CB / LB / RB)' : 'Defenders (CB / LB / RB)'}</option>
              <option value="Midfield">{isHe ? 'קישור (CDM / CM / CAM)' : 'Midfielders (CDM / CM / CAM)'}</option>
              <option value="Winger">{isHe ? 'כנף (LW / RW)' : 'Wingers (LW / RW)'}</option>
              <option value="Striker">{isHe ? 'התקפה (ST)' : 'Strikers (ST)'}</option>
            </select>

            <select
              value={agentFilter}
              onChange={e => setAgentFilter(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white"
            >
              <option value="ALL">{t.allAgents}</option>
              {agents.map(ag => (
                <option key={ag.id} value={ag.name}>
                  {ag.name}
                </option>
              ))}
              <option value="UNASSIGNED">{t.unassigned}</option>
            </select>

            <select
              value={urgencyFilter}
              onChange={e => setUrgencyFilter(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white"
            >
              <option value="ALL">{t.allContractExpiries}</option>
              <option value="CRITICAL_1_MONTH">
                {t.critical1MonthOption} ({criticalCount})
              </option>
              <option value="APPROACHING_3_MONTHS">{t.approaching90dOption}</option>
              <option value="EXPIRED">{t.expiredOption}</option>
              <option value="HEALTHY">{t.healthyOption}</option>
            </select>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white"
            >
              <option value="ALL">{t.allStatuses}</option>
              <option value="Active">{t.active}</option>
              <option value="Injured">{t.injured}</option>
              <option value="On Loan">{t.onLoan}</option>
              <option value="Pending Renewal">{t.pendingRenewal}</option>
              <option value="Negotiating">{t.negotiating}</option>
              <option value="Free Agent">{t.freeAgent}</option>
              <option value="Transferred">{t.transferred}</option>
              {division === 'archive' && (
                <>
                  <option value="Retired">{t.retired}</option>
                  <option value="Left Agency">{t.leftAgency}</option>
                </>
              )}
            </select>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (sortBy === 'expiry') setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
                  else {
                    setSortBy('expiry');
                    setSortOrder('asc');
                  }
                }}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs border transition-colors ${
                  sortBy === 'expiry'
                    ? 'bg-slate-900 dark:bg-gold-600 text-white border-slate-900 dark:border-gold-600 font-semibold'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {t.sortExpiry} {sortBy === 'expiry' && (sortOrder === 'asc' ? '↑' : '↓')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (sortBy === 'name') setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
                  else {
                    setSortBy('name');
                    setSortOrder('asc');
                  }
                }}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs border transition-colors ${
                  sortBy === 'name'
                    ? 'bg-slate-900 dark:bg-gold-600 text-white border-slate-900 dark:border-gold-600 font-semibold'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {t.sortName} {sortBy === 'name' && (sortOrder === 'asc' ? '↑' : '↓')}
              </button>
            </div>
          </div>
        )}

        {/* Quiet Result Count Row */}
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            {t.showingCount}{' '}
            <strong className="text-slate-900 dark:text-white font-mono-tabular">
              {filteredEntries.length}
            </strong>{' '}
            {t.ofCount} <span className="font-mono-tabular">{scopedEntries.length}</span> {t.playersLabel}
          </span>

          {!showMoreFilters && (
            <div className="flex items-center gap-1.5">
              <span>{t.sortBy}</span>
              <button
                type="button"
                onClick={() => {
                  if (sortBy === 'expiry') setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
                  else {
                    setSortBy('expiry');
                    setSortOrder('asc');
                  }
                }}
                className={`px-2 py-0.5 rounded transition-colors ${
                  sortBy === 'expiry'
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                    : 'hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                {t.sortExpiry} {sortBy === 'expiry' && (sortOrder === 'asc' ? '↑' : '↓')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (sortBy === 'name') setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
                  else {
                    setSortBy('name');
                    setSortOrder('asc');
                  }
                }}
                className={`px-2 py-0.5 rounded transition-colors ${
                  sortBy === 'name'
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                    : 'hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                {t.sortName} {sortBy === 'name' && (sortOrder === 'asc' ? '↑' : '↓')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filteredEntries.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          {division === 'archive' ? (
            <Archive className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          ) : (
            <AlertTriangle className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          )}
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            {division === 'archive'
              ? isHe
                ? 'אין שחקנים/ות בארכיון'
                : 'No archived players yet'
              : isHe
              ? 'לא נמצאו שחקנים התואמים לסינון'
              : 'No players match the criteria'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-4">
            {division === 'archive'
              ? isHe
                ? 'שחקנים/ות שיסומנו כ"עזב/ה את הסוכנות" או "פרש/ה" יוסתרו מהסגל הפעיל ויישמרו כאן עם תיעוד של מה שקרה.'
                : 'Players marked as Left Agency or Retired are hidden from the active roster and stored here with a note on what happened.'
              : isHe
              ? 'נסה לשנות את החיפוש, שכבת הגיל או סינון החוזים.'
              : 'Try adjusting your search query, division filter, or urgency threshold.'}
          </p>
          <div className="flex items-center justify-center gap-2">
            {hasAnyActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
              >
                {t.resetFilters}
              </button>
            )}
            {canCreatePlayers && division !== 'archive' && (
              <button
                type="button"
                onClick={() => onOpenAddPlayer(activeAddRosterType)}
                className="px-3.5 py-1.5 text-xs font-bold rounded-lg bg-slate-900 dark:bg-gold-600 text-white"
              >
                {activeAddRosterType === 'male' ? t.addMalePlayer : t.addPlayer}
              </button>
            )}
          </div>
        </div>
      ) : viewMode === 'split' ? (
        /* OPTION 3: SPLIT MASTER-DETAIL WORKSPACE + DOCKED QUICK INSPECTOR */
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Master List */}
            <div className="lg:col-span-7 space-y-2">
              {filteredEntries.map(({ key, player, rosterType }) => {
                const isMale = rosterType === 'male';
                const posTranslations = isMale ? MALE_POSITION_TRANSLATIONS : POSITION_TRANSLATIONS;
                const statusTranslations = isMale ? MALE_STATUS_TRANSLATIONS : STATUS_TRANSLATIONS;
                const days = getContractDaysRemaining(player.contractExpiryDate);
                const urgency = getContractUrgency(player.contractExpiryDate);
                const badge = getUrgencyBadgeConfig(urgency, days);
                const youthCat = player.youthCategory || 'Senior';
                const isInspected = inspectedEntry?.key === key;
                const isChecked = selectedKeys.includes(key);
                const playingClub = getPlayerPlayingClubName(player);
                const valResolved = resolvePlayerMarketValuation(
                  player,
                  rosterType,
                  nextTransferWindowDate,
                  currency,
                  clubs,
                  femaleCpiPct
                );

                const barPct =
                  days < 0
                    ? 100
                    : Math.min(100, Math.max(8, Math.round((Math.min(365, days) / 365) * 100)));
                const barColor =
                  urgency === 'EXPIRED' || urgency === 'CRITICAL_1_MONTH'
                    ? 'bg-rose-500'
                    : urgency === 'APPROACHING_3_MONTHS'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500';

                return (
                  <div
                    key={key}
                    onClick={() => {
                      setInspectedKey(key);
                      setIsMobileInspectorOpen(true);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setInspectedKey(key);
                        setIsMobileInspectorOpen(true);
                      }
                    }}
                    className={`group rounded-xl border px-3.5 py-3 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isInspected
                        ? 'border-gold-400 dark:border-gold-500/80 bg-gold-50/45 dark:bg-gold-950/20 ring-1 ring-gold-400/30 shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {canDeletePlayers && (
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onClick={e => e.stopPropagation()}
                          onChange={() => handleToggleSelectOne(key)}
                          className="rounded border-slate-300 text-gold-600 focus:ring-gold-500 cursor-pointer shrink-0"
                          aria-label={`Select ${player.name}`}
                        />
                      )}

                      {/* Avatar */}
                      {player.photoUrl ? (
                        <img
                          src={player.photoUrl}
                          alt={player.name}
                          referrerPolicy="no-referrer"
                          className={`w-11 h-11 rounded-full object-cover shrink-0 border ${
                            isInspected
                              ? 'border-gold-400'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        />
                      ) : (
                        <div
                          className={`w-11 h-11 rounded-full font-extrabold text-xs flex items-center justify-center shrink-0 border ${
                            isInspected
                              ? 'bg-gold-500/15 text-gold-800 dark:text-gold-200 border-gold-400/60'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {player.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}

                      {/* Primary Info */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                            {player.name}
                          </span>
                          {player.jerseyNumber > 0 && (
                            <span className="text-[11px] font-mono-tabular text-slate-400">
                              #{player.jerseyNumber}
                            </span>
                          )}
                          {(division === 'all' || division === 'archive') && (
                            <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                              · {isMale ? t.menYouthDivision : t.womenDivision}
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${getPlayerStatusToneClass(
                              player.status
                            )}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${getPlayerStatusDotClass(player.status)}`} />
                            <span>{statusTranslations[language][player.status] || player.status}</span>
                          </span>
                        </div>

                        <div className="mt-1 flex items-center gap-1.5 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                          <ClubCrestBadge clubName={playingClub} sizeClass="w-4 h-4" />
                          <span className="font-semibold text-slate-700 dark:text-slate-200 truncate max-w-[160px]">
                            {playingClub || 'Free Agent'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{posTranslations[language][player.position] || player.position}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-slate-600 dark:text-slate-300">{youthCat}</span>
                          {division === 'archive' && player.archivedAt && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular text-[11px] text-amber-700 dark:text-amber-400">
                                {formatDatePretty(player.archivedAt)}
                              </span>
                            </>
                          )}
                          {division !== 'archive' && isEuCountry(player.nationality, player.countryCode) && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                                {isHe ? 'דרכון אירופי' : 'EU Passport'}
                              </span>
                            </>
                          )}
                        </div>
                        {division === 'archive' && player.archiveReason && (
                          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 line-clamp-1">
                            {player.archiveReason}
                          </p>
                        )}
                        {(() => {
                          const latestTalk = getLatestTalkLog(player);
                          if (!latestTalk) return null;
                          return (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                onOpenTalkLog?.(player, rosterType);
                              }}
                              className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 hover:text-gold-700 dark:hover:text-gold-300 text-left rtl:text-right max-w-full"
                              title={latestTalk.summary}
                            >
                              <MessageSquarePlus className="w-3 h-3 text-gold-600 dark:text-gold-400 shrink-0" />
                              <span className="font-mono-tabular text-[10px] text-slate-400 shrink-0">
                                {formatDatePretty(latestTalk.date)}
                              </span>
                              <span className="truncate">{latestTalk.summary}</span>
                            </button>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Right Quantitative Metrics (Contract Bar + Market Value + Quick Dossier) */}
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="hidden sm:block w-28 space-y-1">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="text-slate-400">
                            {isHe ? 'חוזה' : 'Contract'}
                          </span>
                          <span
                            className={`font-mono-tabular font-bold ${
                              urgency === 'EXPIRED' || urgency === 'CRITICAL_1_MONTH'
                                ? 'text-rose-600 dark:text-rose-400'
                                : urgency === 'APPROACHING_3_MONTHS'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {badge.shortLabel}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${barColor}`}
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="text-right rtl:text-left min-w-[72px]">
                        <div className="text-xs sm:text-sm font-extrabold font-mono-tabular text-slate-900 dark:text-white">
                          {valResolved.displayValue}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono-tabular sm:hidden">
                          {badge.shortLabel}
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        {onOpenTalkLog && (
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              onOpenTalkLog(player, rosterType);
                            }}
                            title={isHe ? 'יומן שיחות' : 'Talk Log'}
                            className="relative p-1.5 rounded-lg text-slate-400 hover:text-gold-700 dark:hover:text-gold-300 hover:bg-gold-50 dark:hover:bg-gold-950/40 transition-colors"
                          >
                            <MessageSquarePlus className="w-4 h-4" />
                            {Array.isArray(player.talkLogs) && player.talkLogs.length > 0 && (
                              <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-gold-600 text-white text-[9px] font-bold flex items-center justify-center font-mono-tabular">
                                {player.talkLogs.length}
                              </span>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            onSelectPlayer(player, rosterType);
                          }}
                          title={t.viewDossier}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right Docked Quick Preview Inspector Drawer (Desktop lg+) */}
            <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-20">
              <PlayerQuickInspector
                player={inspectedEntry?.player || null}
                rosterType={inspectedEntry?.rosterType || 'female'}
                currentIndex={inspectedIndex}
                totalCount={filteredEntries.length}
                onPrevious={handlePreviousInspected}
                onNext={handleNextInspected}
                onOpenFullDossier={onSelectPlayer}
                onEditPlayer={onEditPlayer}
                onQuickExtend={onQuickExtend}
                onRequestDeletePlayer={onRequestDeletePlayer}
                onArchivePlayer={onArchivePlayer}
                onRestorePlayer={onRestorePlayer}
                onOpenTalkLog={onOpenTalkLog}
                onWatchVideo={
                  onWatchVideo && inspectedEntry
                    ? p => onWatchVideo(p, inspectedEntry.rosterType)
                    : undefined
                }
                language={language}
                currency={currency}
                agents={agents}
                clubs={clubs}
                nextTransferWindowDate={nextTransferWindowDate}
                canEditPlayers={canEditPlayers}
                canDeletePlayers={canDeletePlayers}
              />
            </div>
          </div>

          {/* Mobile / Tablet Slide-Over Inspector Drawer (< lg) */}
          {isMobileInspectorOpen && inspectedEntry && (
            <div className="fixed inset-0 z-50 lg:hidden flex justify-end rtl:justify-start bg-slate-950/70 backdrop-blur-xs">
              <div
                className="flex-1"
                onClick={() => setIsMobileInspectorOpen(false)}
              />
              <div className="w-full max-w-md h-full overflow-y-auto bg-white dark:bg-slate-900 p-3 shadow-2xl">
                <PlayerQuickInspector
                  player={inspectedEntry.player}
                  rosterType={inspectedEntry.rosterType}
                  currentIndex={inspectedIndex}
                  totalCount={filteredEntries.length}
                  onPrevious={handlePreviousInspected}
                  onNext={handleNextInspected}
                  onOpenFullDossier={(p, rt) => {
                    setIsMobileInspectorOpen(false);
                    onSelectPlayer(p, rt);
                  }}
                  onEditPlayer={(p, rt) => {
                    setIsMobileInspectorOpen(false);
                    onEditPlayer(p, rt);
                  }}
                  onQuickExtend={(p, rt) => {
                    setIsMobileInspectorOpen(false);
                    onQuickExtend(p, rt);
                  }}
                  onRequestDeletePlayer={(p, rt) => {
                    setIsMobileInspectorOpen(false);
                    onRequestDeletePlayer(p, rt);
                  }}
                  onArchivePlayer={
                    onArchivePlayer
                      ? (p, rt) => {
                          setIsMobileInspectorOpen(false);
                          onArchivePlayer(p, rt);
                        }
                      : undefined
                  }
                  onRestorePlayer={
                    onRestorePlayer
                      ? (p, rt) => {
                          setIsMobileInspectorOpen(false);
                          onRestorePlayer(p, rt);
                        }
                      : undefined
                  }
                  onOpenTalkLog={
                    onOpenTalkLog
                      ? (p, rt) => {
                          setIsMobileInspectorOpen(false);
                          onOpenTalkLog(p, rt);
                        }
                      : undefined
                  }
                  onWatchVideo={
                    onWatchVideo
                      ? p => onWatchVideo(p, inspectedEntry.rosterType)
                      : undefined
                  }
                  onCloseMobileDrawer={() => setIsMobileInspectorOpen(false)}
                  language={language}
                  currency={currency}
                  agents={agents}
                  clubs={clubs}
                  nextTransferWindowDate={nextTransferWindowDate}
                  canEditPlayers={canEditPlayers}
                  canDeletePlayers={canDeletePlayers}
                />
              </div>
            </div>
          )}
        </>
      ) : viewMode === 'table' ? (
        /* COMPACT LEDGER TABLE VIEW */
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left rtl:text-right border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400 font-semibold text-[11px] uppercase tracking-wider">
                  {canDeletePlayers && (
                    <th className="py-3 px-3 w-8">
                      <input
                        type="checkbox"
                        checked={
                          selectedKeys.length > 0 && selectedKeys.length === filteredEntries.length
                        }
                        onChange={handleToggleSelectAll}
                        className="rounded border-slate-300 text-gold-600 focus:ring-gold-500 cursor-pointer"
                        title="Select all"
                      />
                    </th>
                  )}
                  <th className="py-3 px-4">{t.thPlayer}</th>
                  <th className="py-3 px-3">{t.thCategory}</th>
                  <th className="py-3 px-4">{t.thClub}</th>
                  <th className="py-3 px-4">{t.assignedAgent}</th>
                  <th className="py-3 px-4">{t.thPosition}</th>
                  <th className="py-3 px-4">{t.thContractExpiry}</th>
                  <th className="py-3 px-4">{t.thStatus}</th>
                  <th className="py-3 px-4 text-right rtl:text-left">{t.thMarketValue}</th>
                  <th className="py-3 px-4 text-center">{t.thActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredEntries.map(({ key, player, rosterType }) => {
                  const isMale = rosterType === 'male';
                  const posTranslations = isMale ? MALE_POSITION_TRANSLATIONS : POSITION_TRANSLATIONS;
                  const statusTranslations = isMale ? MALE_STATUS_TRANSLATIONS : STATUS_TRANSLATIONS;
                  const days = getContractDaysRemaining(player.contractExpiryDate);
                  const urgency = getContractUrgency(player.contractExpiryDate);
                  const badge = getUrgencyBadgeConfig(urgency, days);
                  const is1MonthAlert = urgency === 'CRITICAL_1_MONTH';
                  const isSelected = selectedKeys.includes(key);
                  const youthCat = player.youthCategory || 'Senior';

                  return (
                    <tr
                      key={key}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors ${
                        isSelected
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                          : is1MonthAlert
                          ? 'bg-amber-50/30 dark:bg-amber-950/20'
                          : ''
                      }`}
                    >
                      {canDeletePlayers && (
                        <td className="py-3 px-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelectOne(key)}
                            className="rounded border-slate-300 text-gold-600 focus:ring-gold-500 cursor-pointer"
                          />
                        </td>
                      )}

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {player.photoUrl ? (
                            <img
                              src={player.photoUrl}
                              alt={player.name}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold flex items-center justify-center text-xs shrink-0">
                              {player.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <button
                              onClick={() => onSelectPlayer(player, rosterType)}
                              className="font-bold text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 text-left rtl:text-right block"
                            >
                              {player.name}
                            </button>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span>
                                {player.age} {isHe ? 'שנים' : 'yrs'}
                              </span>
                              <span>·</span>
                              <span>{player.nationality}</span>
                              {isEuCountry(player.nationality, player.countryCode) && (
                                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-indigo-100 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                                  {isHe ? 'דרכון אירופי' : 'EU Passport'}
                                </span>
                              )}
                              {player.contactPhone && (
                                <>
                                  <span>·</span>
                                  <span
                                    className="font-mono-tabular text-emerald-700 dark:text-emerald-400"
                                    dir="ltr"
                                  >
                                    {player.contactPhone}
                                  </span>
                                </>
                              )}
                            </div>
                            {player.parentName && (
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                {isHe ? 'הורה מלווה:' : 'Parent:'} {player.parentName}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <select
                          value={youthCat}
                          disabled={!canEditPlayers}
                          onChange={e =>
                            onUpdateYouthCategory(
                              player.id,
                              e.target.value as YouthCategory,
                              rosterType
                            )
                          }
                          className={`text-xs font-bold px-2 py-0.5 rounded-md border focus:ring-1 focus:ring-emerald-500 ${
                            canEditPlayers ? 'cursor-pointer' : 'cursor-default opacity-80'
                          } ${getYouthBadgeColor(youthCat)}`}
                        >
                          <option value="Senior">Senior</option>
                          <option value="U19">U19</option>
                          <option value="U17">U17</option>
                          {(isMale || youthCat === 'U16') && <option value="U16">U16</option>}
                          <option value="U15">U15</option>
                          {(isMale || youthCat === 'U14') && <option value="U14">U14</option>}
                        </select>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-slate-900 dark:text-slate-200">
                            {getPlayerPlayingClubName(player)}
                          </span>
                          {player.isOnLoan && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                              {t.onLoanBadge}
                            </span>
                          )}
                        </div>
                        {player.isOnLoan && getPlayerParentClubName(player) && (
                          <div className="text-[11px] text-sky-700 dark:text-sky-300 font-medium truncate max-w-[200px]">
                            {isHe ? 'מועדון אם:' : 'Parent:'} {getPlayerParentClubName(player)}
                          </div>
                        )}
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                          {player.league}
                        </div>
                        {formatJoinedClubDate(player.joinedCurrentClubDate) && (
                          <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-mono-tabular mt-0.5 flex items-center gap-1">
                            <Calendar className="w-3 h-3 shrink-0" />
                            <span>
                              {t.joinedClubShort}:{' '}
                              {formatJoinedClubDate(player.joinedCurrentClubDate)}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {(() => {
                          const agentInfo = findAgentProfile(agents, player.assignedAgent);
                          if (!player.assignedAgent) {
                            return <span className="text-xs text-slate-400">—</span>;
                          }
                          return (
                            <div className="inline-flex flex-col">
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                                <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>{player.assignedAgent}</span>
                              </span>
                              {agentInfo?.phone && (
                                <span
                                  className="text-[10px] text-slate-500 dark:text-slate-400 font-mono-tabular mt-0.5"
                                  dir="ltr"
                                >
                                  {agentInfo.phone}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {posTranslations[language][player.position] || player.position}
                        </span>
                        {player.jerseyNumber > 0 && (
                          <span className="text-slate-400 text-xs ml-1 font-mono-tabular">
                            #{player.jerseyNumber}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex flex-col items-start rtl:items-end gap-1">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-semibold ${badge.badgeClass}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClass}`}></span>
                            <span>{badge.label}</span>
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                            {formatDatePretty(player.contractExpiryDate)}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex flex-col items-start rtl:items-end gap-1 max-w-[220px]">
                          <span
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap px-2 py-0.5 rounded-md border text-xs font-bold ${getPlayerStatusToneClass(
                              player.status
                            )}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${getPlayerStatusDotClass(player.status)}`} />
                            <span>{statusTranslations[language][player.status] || player.status}</span>
                          </span>
                          {division === 'archive' && (player.archivedAt || player.archiveReason) && (
                            <div className="text-[11px] leading-snug text-amber-800 dark:text-amber-300/90">
                              {player.archivedAt && (
                                <span className="block font-mono-tabular text-[10px] text-slate-500 dark:text-slate-400">
                                  {formatDatePretty(player.archivedAt)}
                                </span>
                              )}
                              {player.archiveReason && (
                                <span
                                  className="line-clamp-2 break-words"
                                  title={player.archiveReason}
                                >
                                  {player.archiveReason}
                                </span>
                              )}
                            </div>
                          )}
                          {(() => {
                            const latestTalk = getLatestTalkLog(player);
                            if (!latestTalk) return null;
                            return (
                              <button
                                type="button"
                                onClick={() => onOpenTalkLog?.(player, rosterType)}
                                className="text-[11px] leading-snug text-slate-600 dark:text-slate-300 hover:text-gold-700 dark:hover:text-gold-300 text-left rtl:text-right"
                                title={latestTalk.summary}
                              >
                                <span className="block font-mono-tabular text-[10px] text-slate-400">
                                  {formatDatePretty(latestTalk.date)} · {getTalkChannelLabel(latestTalk.channel, isHe)}
                                </span>
                                <span className="line-clamp-2 break-words">{latestTalk.summary}</span>
                              </button>
                            );
                          })()}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right rtl:text-left">
                        {(() => {
                          const valResolved = resolvePlayerMarketValuation(
                            player,
                            rosterType,
                            nextTransferWindowDate,
                            currency,
                            clubs,
                            femaleCpiPct
                          );
                          const compEst = valResolved.compEst;
                          return (
                            <>
                              <div className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                                {valResolved.displayValue}
                              </div>
                              {compEst.status !== 'calculated' ? (
                                <div className="text-[10px] text-slate-400 mt-0.5">
                                  {t.missingJoinedClubForComp}
                                </div>
                              ) : (
                                <div className="mt-1 inline-flex flex-col items-end rtl:items-start">
                                  <span className="text-[11px] font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">
                                    {t.estTrainingCompensation}:{' '}
                                    {formatCurrencyAmount(compEst.amountIls, 'ILS', currency)}
                                    {currency !== 'ILS' && (
                                      <span className="text-[10px] font-normal text-slate-400 ml-1 rtl:ml-0 rtl:mr-1">
                                        ({formatIls(compEst.amountIls)})
                                      </span>
                                    )}
                                  </span>
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </td>

                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          {onOpenTalkLog && (
                            <button
                              type="button"
                              onClick={() => onOpenTalkLog(player, rosterType)}
                              className="relative p-1.5 text-slate-500 dark:text-slate-400 hover:text-gold-700 dark:hover:text-gold-300 hover:bg-gold-50 dark:hover:bg-gold-950/40 rounded-md transition-colors"
                              title={isHe ? 'יומן שיחות' : 'Talk Log'}
                            >
                              <MessageSquarePlus className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => onSelectPlayer(player, rosterType)}
                            className="p-1.5 text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
                            title={t.viewDossier}
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {canEditPlayers && (
                            <>
                              {division === 'archive' && onRestorePlayer ? (
                                <button
                                  onClick={() => onRestorePlayer(player, rosterType)}
                                  className="px-2 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900 rounded-md transition-colors inline-flex items-center gap-1"
                                  title={isHe ? 'החזר לסוכנות' : 'Restore to Agency'}
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>{isHe ? 'החזר' : 'Restore'}</span>
                                </button>
                              ) : (
                                <button
                                  onClick={() => onQuickExtend(player, rosterType)}
                                  className="px-2 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900 rounded-md transition-colors"
                                  title="Extend Contract"
                                >
                                  {t.extend}
                                </button>
                              )}

                              <button
                                onClick={() => onEditPlayer(player, rosterType)}
                                className="p-1.5 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
                                title={t.editPlayer}
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                            </>
                          )}

                          {canDeletePlayers && (
                            <button
                              onClick={() => onRequestDeletePlayer(player, rosterType)}
                              className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-md transition-colors"
                              title={t.deletePlayer}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* GRID CARDS VIEW */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredEntries.map(({ key, player, rosterType }) => {
            const isMale = rosterType === 'male';
            const posTranslations = isMale ? MALE_POSITION_TRANSLATIONS : POSITION_TRANSLATIONS;
            const statusTranslations = isMale ? MALE_STATUS_TRANSLATIONS : STATUS_TRANSLATIONS;
            const days = getContractDaysRemaining(player.contractExpiryDate);
            const urgency = getContractUrgency(player.contractExpiryDate);
            const badge = getUrgencyBadgeConfig(urgency, days);
            const is1MonthAlert = urgency === 'CRITICAL_1_MONTH';
            const youthCat = player.youthCategory || 'Senior';

            return (
              <div
                key={key}
                className={`rounded-xl border bg-white dark:bg-slate-900 p-5 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between ${
                  is1MonthAlert
                    ? 'border-amber-300 dark:border-amber-800/70 bg-amber-50/20'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-md border font-bold ${getPlayerStatusToneClass(
                          player.status
                        )}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${getPlayerStatusDotClass(player.status)}`} />
                        <span>{statusTranslations[language][player.status] || player.status}</span>
                      </span>

                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded border ${getYouthBadgeColor(
                          youthCat
                        )}`}
                      >
                        {youthCat}
                      </span>
                    </div>

                    <div
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-semibold ${badge.badgeClass}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClass}`}></span>
                      <span>{badge.shortLabel}</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5 mb-3">
                    {player.photoUrl ? (
                      <img
                        src={player.photoUrl}
                        alt={player.name}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-extrabold flex items-center justify-center text-base border border-emerald-200 dark:border-emerald-800 shrink-0">
                        {player.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0 flex-1 relative overflow-hidden rounded-lg py-0.5">
                      <ClubNameWatermark
                        clubName={getPlayerPlayingClubName(player)}
                        variant="card"
                      />
                      <div className="relative z-10">
                        <h3
                          onClick={() => onSelectPlayer(player, rosterType)}
                          className="font-bold text-base text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer truncate"
                        >
                          {player.name}
                        </h3>
                        <div className="text-xs text-slate-600 dark:text-slate-400 font-medium mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span>{getPlayerPlayingClubName(player)}</span>
                          {player.isOnLoan && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                              {t.onLoanBadge}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span>
                            {posTranslations[language][player.position] || player.position} · {player.age}{' '}
                            {isHe ? 'שנים' : 'yrs'} · {player.nationality}
                          </span>
                          {isEuCountry(player.nationality, player.countryCode) && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-indigo-100 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                              {isHe ? 'דרכון אירופי' : 'EU Passport'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {division === 'archive' && (player.archivedAt || player.archiveReason) && (
                    <div className="mb-3 p-2.5 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 text-xs">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-amber-900 dark:text-amber-200 mb-1">
                        <span>{isHe ? 'סיבת הארכיון' : 'Archive Note'}</span>
                        {player.archivedAt && (
                          <span className="font-mono-tabular font-normal text-amber-700 dark:text-amber-400">
                            {formatDatePretty(player.archivedAt)}
                          </span>
                        )}
                      </div>
                      <p className="text-amber-800 dark:text-amber-100/90 leading-snug line-clamp-3 break-words">
                        {player.archiveReason || (isHe ? 'לא נרשמה הערה' : 'No note recorded')}
                      </p>
                    </div>
                  )}

                  {(() => {
                    const latestTalk = getLatestTalkLog(player);
                    const talkCount = Array.isArray(player.talkLogs) ? player.talkLogs.length : 0;
                    return (
                      <div className="mb-3 p-2.5 rounded-lg bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {isHe ? 'עדכון שיחה אחרון' : 'Latest Talk'}
                          </span>
                          {onOpenTalkLog && (
                            <button
                              type="button"
                              onClick={() => onOpenTalkLog(player, rosterType)}
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-gold-700 dark:text-gold-300 hover:underline"
                            >
                              <MessageSquarePlus className="w-3 h-3" />
                              <span>
                                {talkCount > 0
                                  ? isHe
                                    ? `(${talkCount}) פתח`
                                    : `Open (${talkCount})`
                                  : isHe
                                  ? 'הוסף'
                                  : 'Add'}
                              </span>
                            </button>
                          )}
                        </div>
                        {latestTalk ? (
                          <>
                            <div className="text-[10px] font-mono-tabular text-slate-500 dark:text-slate-400">
                              {formatDatePretty(latestTalk.date)} · {getTalkChannelLabel(latestTalk.channel, isHe)}
                            </div>
                            <p className="text-[11px] text-slate-700 dark:text-slate-200 leading-snug line-clamp-2 break-words">
                              {latestTalk.summary}
                            </p>
                          </>
                        ) : (
                          <p className="text-[11px] text-slate-400 italic">
                            {isHe ? 'אין שיחות רשומות עדיין' : 'No talk logged yet'}
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs space-y-1.5 mb-4">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                      <span>{t.joinedClubShort}:</span>
                      <strong className="text-slate-800 dark:text-slate-200 font-mono-tabular">
                        {formatJoinedClubDate(player.joinedCurrentClubDate) || '—'}
                      </strong>
                    </div>
                    {player.contactPhone && (
                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                        <span>{t.playerPhone}:</span>
                        <a
                          href={`tel:${player.contactPhone}`}
                          className="text-emerald-700 dark:text-emerald-400 font-semibold font-mono-tabular hover:underline"
                          dir="ltr"
                        >
                          {player.contactPhone}
                        </a>
                      </div>
                    )}
                    {player.assignedAgent && (() => {
                      const agentInfo = findAgentProfile(agents, player.assignedAgent);
                      return (
                        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                          <span>{t.assignedAgent}:</span>
                          <div className="text-right rtl:text-left">
                            <strong className="text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                              <UserCheck className="w-3 h-3" />
                              <span>{player.assignedAgent}</span>
                            </strong>
                            {agentInfo?.phone && (
                              <div className="text-[10px] text-slate-400 font-mono-tabular" dir="ltr">
                                {agentInfo.phone}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                      <span>{t.thContractExpiry}:</span>
                      <strong className="text-slate-800 dark:text-slate-200 font-mono-tabular">
                        {formatDatePretty(player.contractExpiryDate)}
                      </strong>
                    </div>
                    {(() => {
                      const valResolved = resolvePlayerMarketValuation(
                        player,
                        rosterType,
                        nextTransferWindowDate,
                        currency,
                        clubs,
                        femaleCpiPct
                      );
                      const compEst = valResolved.compEst;
                      return (
                        <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-1">
                          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                            <span>{t.thMarketValue}:</span>
                            <strong className="text-emerald-700 dark:text-emerald-400 font-mono-tabular">
                              {valResolved.displayValue}
                            </strong>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                              <Calculator className="w-3 h-3 text-emerald-600 shrink-0" />
                              <span>{t.estTrainingCompensation}:</span>
                            </span>
                            {compEst.status === 'calculated' ? (
                              <strong className="font-mono-tabular text-xs text-emerald-700 dark:text-emerald-400">
                                {formatCurrencyAmount(compEst.amountIls, 'ILS', currency)}
                              </strong>
                            ) : (
                              <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                                {t.missingJoinedClubForComp}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                    {rosterType === 'female' && (() => {
                      const reg = player.femaleRegData;
                      const minorRes = evaluateFemaleMinorTransferEligibility({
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
                      if (!minorRes.isMinor) return null;
                      return (
                        <FemaleMinorEligibilityCard
                          result={minorRes}
                          language={language}
                          variant="compact"
                        />
                      );
                    })()}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    onClick={() => onSelectPlayer(player, rosterType)}
                    className="flex-1 py-1.5 px-2 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-center transition-colors"
                  >
                    {t.viewDossier}
                  </button>

                  {onOpenTalkLog && (
                    <button
                      type="button"
                      onClick={() => onOpenTalkLog(player, rosterType)}
                      title={isHe ? 'יומן שיחות' : 'Talk Log'}
                      className="p-1.5 rounded-lg border border-gold-300/80 dark:border-gold-700/60 text-gold-700 dark:text-gold-300 hover:bg-gold-50 dark:hover:bg-gold-950/40 transition-colors"
                    >
                      <MessageSquarePlus className="w-4 h-4" />
                    </button>
                  )}

                  {canEditPlayers && (
                    <>
                      {division === 'archive' && onRestorePlayer ? (
                        <button
                          onClick={() => onRestorePlayer(player, rosterType)}
                          className="py-1.5 px-2.5 text-xs font-bold rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900 text-emerald-700 dark:text-emerald-300 transition-colors inline-flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{isHe ? 'החזר' : 'Restore'}</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => onQuickExtend(player, rosterType)}
                          className="py-1.5 px-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors"
                        >
                          {t.extend}
                        </button>
                      )}

                      <button
                        onClick={() => onEditPlayer(player, rosterType)}
                        className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        title={t.editPlayer}
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                    </>
                  )}

                  {canDeletePlayers && (
                    <button
                      onClick={() => onRequestDeletePlayer(player, rosterType)}
                      className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-md transition-colors"
                      title={t.deletePlayer}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
