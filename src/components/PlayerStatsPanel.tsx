import React, { useState, useEffect, useMemo } from 'react';
import {
  Player,
  PlayerSeasonStats,
  TrackedPlayer,
  Language,
  MAX_PLAYER_SEASON_STATS,
  getPlayerPlayingClubName
} from '../types/player';
import { findMatchingTrackedPlayer } from '../utils/trainingAgreementSync';
import {
  getCurrentFootballSeason,
  getDefaultSeasonOptions,
  getFutureSeasonOptions,
  sortSeasonStats,
  buildSeasonStatsFromTracker,
  computeSeasonComparisonMetrics
} from '../utils/seasonStats';
import { PlayerStatsBattleArena } from './PlayerStatsBattleArena';
import { PlayerShowcaseCardModal } from './PlayerShowcaseCardModal';
import { formatDatePretty } from '../utils/contractAlerts';
import {
  BarChart3,
  Plus,
  Minus,
  Save,
  Check,
  RefreshCw,
  Trash2,
  Activity,
  Target,
  Clock,
  ArrowUpRight,
  Trophy,
  Calendar,
  X
} from 'lucide-react';

interface PlayerStatsPanelProps {
  player: Player;
  rosterType: 'female' | 'male';
  trackedPlayers: TrackedPlayer[];
  onSaveSeasonStats?: (
    playerId: string,
    rosterType: 'female' | 'male',
    entry: PlayerSeasonStats,
    options?: { syncToTracker?: boolean }
  ) => void;
  onDeleteSeasonStats?: (playerId: string, rosterType: 'female' | 'male', season: string) => void;
  onSyncFromTracker?: (
    playerId: string,
    rosterType: 'female' | 'male',
    trackedId: string,
    season: string
  ) => void;
  onNavigateToTracker?: () => void;
  canEditPlayers?: boolean;
  canEditTracker?: boolean;
  language: Language;
}

export const PlayerStatsPanel: React.FC<PlayerStatsPanelProps> = ({
  player,
  rosterType,
  trackedPlayers,
  onSaveSeasonStats,
  onDeleteSeasonStats,
  onSyncFromTracker,
  onNavigateToTracker,
  canEditPlayers = true,
  canEditTracker = true,
  language
}) => {
  const isHe = language === 'he';
  const currentSeason = useMemo(() => getCurrentFootballSeason(), []);
  const defaultSeasons = useMemo(() => getDefaultSeasonOptions(2), []);

  const matchedTracker = useMemo(
    () => findMatchingTrackedPlayer(player, rosterType, trackedPlayers),
    [player, rosterType, trackedPlayers]
  );

  const savedList = useMemo(
    () => sortSeasonStats(Array.isArray(player.seasonStats) ? player.seasonStats : []),
    [player.seasonStats]
  );

  const [addedSeasons, setAddedSeasons] = useState<string[]>([]);

  const allSeasonOptions = useMemo(() => {
    const set = new Set<string>([
      ...defaultSeasons,
      ...savedList.map(s => s.season),
      ...addedSeasons
    ]);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [defaultSeasons, savedList, addedSeasons]);

  // Dropdown offers upcoming seasons not yet displayed in the season bar
  const dropdownSeasonOptions = useMemo(() => {
    const pool = getFutureSeasonOptions(currentSeason, 5);
    return pool.filter(season => !allSeasonOptions.includes(season));
  }, [currentSeason, allSeasonOptions]);

  const unsavedAddedCount = useMemo(
    () =>
      addedSeasons.filter(
        s => !savedList.some(saved => saved.season === s) && !defaultSeasons.includes(s)
      ).length,
    [addedSeasons, savedList, defaultSeasons]
  );

  const [selectedSeason, setSelectedSeason] = useState<string>(currentSeason);
  const [confirmDeleteSeason, setConfirmDeleteSeason] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [syncToTrackerOnSave, setSyncToTrackerOnSave] = useState(true);
  const [isShowcaseOpen, setIsShowcaseOpen] = useState(false);

  const buildDraftForSeason = (season: string): PlayerSeasonStats => {
    const saved = savedList.find(s => s.season === season);
    if (saved) {
      // For current season linked to Tracker: keep live tracker values when marked synced
      if (season === currentSeason && matchedTracker && saved.syncedFromTracker) {
        return buildSeasonStatsFromTracker(matchedTracker, player, season, saved);
      }
      return { ...saved };
    }
    if (season === currentSeason && matchedTracker) {
      return buildSeasonStatsFromTracker(matchedTracker, player, season);
    }
    return {
      season,
      goals: season === currentSeason ? player.goals || 0 : 0,
      assists: season === currentSeason ? player.assists || 0 : 0,
      appearances: 0,
      minutesPlayed: 0,
      goalInvolvementTarget: season === currentSeason ? player.goalInvolvementTarget : undefined,
      clubName: getPlayerPlayingClubName(player),
      syncedFromTracker: false,
      notes: ''
    };
  };

  const [draft, setDraft] = useState<PlayerSeasonStats>(() => buildDraftForSeason(currentSeason));

  // Reset when switching players
  useEffect(() => {
    setAddedSeasons([]);
    setSelectedSeason(currentSeason);
    setConfirmDeleteSeason(null);
    setJustSaved(false);
    setSyncToTrackerOnSave(true);
  }, [player.id, currentSeason]);

  // Reload draft when selectedSeason, saved stats, or matchedTracker updates
  useEffect(() => {
    setDraft(buildDraftForSeason(selectedSeason));
    setConfirmDeleteSeason(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    player.id,
    selectedSeason,
    player.seasonStats,
    matchedTracker?.goals,
    matchedTracker?.assists,
    matchedTracker?.matchesPlayed,
    matchedTracker?.minutesPlayed,
    matchedTracker?.goalInvolvementTarget
  ]);

  const savedForSelected = useMemo(
    () => savedList.find(s => s.season === selectedSeason),
    [savedList, selectedSeason]
  );

  const baselineEntry = useMemo(
    () => buildDraftForSeason(selectedSeason),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      player.id,
      selectedSeason,
      player.seasonStats,
      matchedTracker?.goals,
      matchedTracker?.assists,
      matchedTracker?.matchesPlayed,
      matchedTracker?.minutesPlayed,
      matchedTracker?.goalInvolvementTarget
    ]
  );

  const hasUnsavedChanges = useMemo(() => {
    return (
      (draft.goals || 0) !== (baselineEntry.goals || 0) ||
      (draft.assists || 0) !== (baselineEntry.assists || 0) ||
      (draft.appearances || 0) !== (baselineEntry.appearances || 0) ||
      (draft.minutesPlayed || 0) !== (baselineEntry.minutesPlayed || 0) ||
      (draft.goalInvolvementTarget ?? '') !== (baselineEntry.goalInvolvementTarget ?? '') ||
      (draft.clubName || '') !== (baselineEntry.clubName || '') ||
      (draft.notes || '') !== (baselineEntry.notes || '')
    );
  }, [draft, baselineEntry]);

  const isTrackerOutOfSync = useMemo(() => {
    if (!matchedTracker || selectedSeason !== currentSeason) return false;
    const saved = savedList.find(s => s.season === currentSeason);
    if (!saved) return true;
    return (
      saved.goals !== (matchedTracker.goals || 0) ||
      saved.assists !== (matchedTracker.assists || 0) ||
      (saved.appearances || 0) !== (matchedTracker.matchesPlayed || 0) ||
      (saved.minutesPlayed || 0) !== (matchedTracker.minutesPlayed || 0)
    );
  }, [matchedTracker, selectedSeason, currentSeason, savedList]);

  const careerTotals = useMemo(() => {
    const effectiveEntries = [...savedList];
    // Include live Tracker current season in totals if not yet persisted
    if (matchedTracker && !effectiveEntries.some(s => s.season === currentSeason)) {
      effectiveEntries.push(buildSeasonStatsFromTracker(matchedTracker, player, currentSeason));
    }
    return effectiveEntries.reduce(
      (acc, entry) => {
        const isCurrentLive = entry.season === currentSeason && matchedTracker && entry.syncedFromTracker;
        acc.goals += isCurrentLive ? matchedTracker.goals || 0 : entry.goals || 0;
        acc.assists += isCurrentLive ? matchedTracker.assists || 0 : entry.assists || 0;
        acc.appearances += isCurrentLive ? matchedTracker.matchesPlayed || 0 : entry.appearances || 0;
        acc.minutesPlayed += isCurrentLive ? matchedTracker.minutesPlayed || 0 : entry.minutesPlayed || 0;
        acc.seasons += 1;
        return acc;
      },
      { goals: 0, assists: 0, appearances: 0, minutesPlayed: 0, seasons: 0 }
    );
  }, [savedList, matchedTracker, currentSeason, player]);

  const updateNumberField = (
    field: 'goals' | 'assists' | 'appearances' | 'minutesPlayed',
    raw: number,
    max = 999
  ) => {
    const next = Number.isFinite(raw) ? Math.max(0, Math.min(max, Math.round(raw))) : 0;
    setDraft(prev => ({
      ...prev,
      [field]: next,
      syncedFromTracker: prev.syncedFromTracker && selectedSeason === currentSeason ? syncToTrackerOnSave : false
    }));
    setJustSaved(false);
  };

  const handleSave = () => {
    if (!onSaveSeasonStats || !canEditPlayers) return;
    const willSyncToTracker = Boolean(
      matchedTracker &&
        canEditTracker &&
        selectedSeason === currentSeason &&
        syncToTrackerOnSave
    );
    onSaveSeasonStats(
      player.id,
      rosterType,
      {
        ...draft,
        season: selectedSeason,
        syncedFromTracker: willSyncToTracker ? true : Boolean(draft.syncedFromTracker && !hasUnsavedChanges)
      },
      { syncToTracker: willSyncToTracker }
    );
    setAddedSeasons(prev => prev.filter(s => s !== selectedSeason));
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2500);
  };

  const handleDeleteSavedSeason = (season: string) => {
    if (!onDeleteSeasonStats) return;
    onDeleteSeasonStats(player.id, rosterType, season);
    setAddedSeasons(prev => prev.filter(s => s !== season));
    if (selectedSeason === season && !defaultSeasons.includes(season)) {
      setSelectedSeason(currentSeason);
    }
    setConfirmDeleteSeason(null);
  };

  const handleRemoveUnsavedSeason = (season: string) => {
    setAddedSeasons(prev => prev.filter(s => s !== season));
    if (selectedSeason === season) {
      setSelectedSeason(currentSeason);
    }
  };

  const handlePullFromTracker = () => {
    if (!matchedTracker || !onSyncFromTracker || !canEditPlayers) return;
    onSyncFromTracker(player.id, rosterType, matchedTracker.id, selectedSeason);
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2500);
  };

  const isAtSeasonLimit = !savedForSelected && savedList.length >= MAX_PLAYER_SEASON_STATS;
  const totalGA = (draft.goals || 0) + (draft.assists || 0);
  const targetGA = draft.goalInvolvementTarget || 0;
  const targetPct = targetGA > 0 ? Math.min(100, Math.round((totalGA / targetGA) * 100)) : 0;
  const goalContributionsPerGame =
    (draft.appearances || 0) > 0 ? (totalGA / (draft.appearances || 1)).toFixed(2) : null;

  const canEdit = Boolean(canEditPlayers && onSaveSeasonStats);
  const isSelectedUnsavedAdded =
    !savedForSelected && !defaultSeasons.includes(selectedSeason) && addedSeasons.includes(selectedSeason);

  // Only include seasons that actually have saved data in the comparison
  const savedSeasonNames = useMemo(
    () => savedList.map(s => s.season),
    [savedList]
  );

  // Live gamer comparison metrics: strictly compares the two newest SAVED seasons
  const comparisonMetrics = useMemo(() => {
    if (savedSeasonNames.length < 2) return null;
    const compCurrSeason = savedSeasonNames[0];
    const compPrevSeason = savedSeasonNames[1];

    const resolveSavedSeason = (season: string) => {
      // Animate live edits only when editing a season that is already saved
      if (season === selectedSeason && savedList.some(s => s.season === season)) {
        return draft;
      }
      const saved = savedList.find(s => s.season === season);
      if (saved && season === currentSeason && matchedTracker && saved.syncedFromTracker) {
        return buildSeasonStatsFromTracker(matchedTracker, player, season, saved);
      }
      return saved;
    };

    const currData = resolveSavedSeason(compCurrSeason);
    const prevData = resolveSavedSeason(compPrevSeason);
    if (!currData || !prevData) return null;

    return computeSeasonComparisonMetrics(compCurrSeason, compPrevSeason, currData, prevData);
  }, [savedSeasonNames, savedList, selectedSeason, draft, currentSeason, matchedTracker, player]);

  return (
    <div className="space-y-3.5 text-xs">
      {/* Season Selector Toolbar (Current + Previous Season) */}
      <div className="p-3 sm:p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-gold-100 dark:bg-gold-950/60 border border-gold-200 dark:border-gold-800/60 text-gold-700 dark:text-gold-400 flex items-center justify-center shrink-0">
            <Calendar className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
            {isHe ? 'בחירת עונה' : 'Season'}
          </span>
        </div>

        <div className="flex items-center flex-wrap gap-1.5 self-start sm:self-auto">
          <div className="inline-flex items-center p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex-wrap gap-0.5">
            {allSeasonOptions.map(season => {
              const active = selectedSeason === season;
              const isCurr = season === currentSeason;
              const isNext = season.localeCompare(currentSeason) > 0;
              const hasEntry = savedList.some(s => s.season === season);
              const isRemovableUnsaved =
                !hasEntry && !defaultSeasons.includes(season) && addedSeasons.includes(season);
              return (
                <div
                  key={season}
                  className={`inline-flex items-center rounded-md transition-colors shrink-0 ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedSeason(season)}
                    className={`py-1.5 text-xs font-bold font-mono-tabular whitespace-nowrap flex items-center gap-1.5 ${
                      isRemovableUnsaved ? 'pl-2.5 pr-1' : 'px-3'
                    }`}
                  >
                    <span>{season}</span>
                    <span
                      className={`text-[10px] font-sans font-semibold ${
                        isNext
                          ? 'text-amber-600 dark:text-amber-400'
                          : isCurr
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {isNext
                        ? isHe
                          ? 'הבאה'
                          : 'Next'
                        : isCurr
                        ? isHe
                          ? 'נוכחית'
                          : 'Current'
                        : isHe
                        ? 'קודמת'
                        : 'Last'}
                    </span>
                    {hasEntry && !isCurr && (
                      <span className="w-1.5 h-1.5 rounded-full bg-gold-500 shrink-0" />
                    )}
                  </button>
                  {isRemovableUnsaved && canEdit && (
                    <button
                      type="button"
                      onClick={() => handleRemoveUnsavedSeason(season)}
                      title={isHe ? `הסר עונת ${season}` : `Remove ${season}`}
                      aria-label={isHe ? `הסר עונת ${season}` : `Remove ${season}`}
                      className="pr-1.5 pl-0.5 py-1 text-slate-400 hover:text-rose-500 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {canEdit &&
            dropdownSeasonOptions.length > 0 &&
            savedList.length + unsavedAddedCount < MAX_PLAYER_SEASON_STATS && (
              <select
                value=""
                onChange={e => {
                  const chosen = e.target.value;
                  if (!chosen) return;
                  setAddedSeasons(prev => (prev.includes(chosen) ? prev : [...prev, chosen]));
                  setSelectedSeason(chosen);
                }}
                aria-label={isHe ? 'הוסף עונה מהרשימה' : 'Add season from list'}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-gold-500/40 cursor-pointer shrink-0"
              >
                <option value="">{isHe ? '+ הוסף עונה' : '+ Add season'}</option>
                {dropdownSeasonOptions.map(season => (
                  <option key={season} value={season}>
                    {season}
                  </option>
                ))}
              </select>
            )}
        </div>
      </div>

      {/* Linked Player Tracker Live Sync Banner */}
      {matchedTracker && (
        <div className="p-3.5 rounded-xl border border-emerald-200/80 dark:border-emerald-800/70 bg-emerald-50/60 dark:bg-emerald-950/25 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <strong className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    {isHe ? 'מחובר למעקב דקות ושערים (Tracker)' : 'Linked to Player Tracker'}
                  </strong>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-600 text-white">
                    <RefreshCw className="w-2.5 h-2.5" />
                    <span>{isTrackerOutOfSync ? (isHe ? 'מוכן לסנכרון' : 'Sync Ready') : (isHe ? 'מסונכרן' : 'Synced')}</span>
                  </span>
                </div>
                <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 font-mono-tabular mt-0.5">
                  {matchedTracker.goals || 0} {isHe ? 'שערים' : 'G'} · {matchedTracker.assists || 0}{' '}
                  {isHe ? 'בישולים' : 'A'} · {matchedTracker.matchesPlayed || 0}/{matchedTracker.matchesEligible || 0}{' '}
                  {isHe ? 'משחקים' : 'MP'} · {matchedTracker.minutesPlayed || 0} {isHe ? 'דק׳' : 'min'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
              {canEditPlayers && onSyncFromTracker && (
                <button
                  type="button"
                  onClick={handlePullFromTracker}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{isHe ? 'סנכרן מ-Tracker' : 'Sync from Tracker'}</span>
                </button>
              )}
              {onNavigateToTracker && (
                <button
                  type="button"
                  onClick={onNavigateToTracker}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 text-[11px] font-semibold transition-colors"
                >
                  <span>{isHe ? 'פתח במעקב' : 'Open Tracker'}</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {selectedSeason === currentSeason && canEdit && canEditTracker && (
            <label className="inline-flex items-center gap-2 text-[11px] font-medium text-emerald-900 dark:text-emerald-200 cursor-pointer select-none pt-1 border-t border-emerald-200/60 dark:border-emerald-800/50 w-full">
              <input
                type="checkbox"
                checked={syncToTrackerOnSave}
                onChange={e => setSyncToTrackerOnSave(e.target.checked)}
                className="rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500"
              />
              <span>
                {isHe
                  ? 'סנכרן עדכוני שערים ובישולים בחזרה ל-Player Tracker בעת שמירה'
                  : 'Sync Goals & Assists changes back to Player Tracker when saving'}
              </span>
            </label>
          )}
        </div>
      )}

      {/* Selected Season KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 block">
            {isHe ? 'שערים' : 'Goals'}
          </span>
          <div className="text-2xl font-extrabold font-mono-tabular text-slate-900 dark:text-white mt-0.5">
            {draft.goals || 0}
          </div>
          {canEdit && (
            <div className="flex items-center gap-1 mt-2">
              <button
                type="button"
                onClick={() => updateNumberField('goals', (draft.goals || 0) - 1)}
                disabled={(draft.goals || 0) <= 0}
                aria-label={isHe ? 'הפחת שער' : 'Decrease goals'}
                className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 flex items-center justify-center text-slate-700 dark:text-slate-200"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updateNumberField('goals', (draft.goals || 0) + 1)}
                className="flex-1 h-7 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition-colors"
              >
                <Plus className="w-3 h-3" />
                <span>{isHe ? 'שער' : 'Goal'}</span>
              </button>
            </div>
          )}
        </div>

        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 block">
            {isHe ? 'בישולים' : 'Assists'}
          </span>
          <div className="text-2xl font-extrabold font-mono-tabular text-slate-900 dark:text-white mt-0.5">
            {draft.assists || 0}
          </div>
          {canEdit && (
            <div className="flex items-center gap-1 mt-2">
              <button
                type="button"
                onClick={() => updateNumberField('assists', (draft.assists || 0) - 1)}
                disabled={(draft.assists || 0) <= 0}
                aria-label={isHe ? 'הפחת בישול' : 'Decrease assists'}
                className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 flex items-center justify-center text-slate-700 dark:text-slate-200"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updateNumberField('assists', (draft.assists || 0) + 1)}
                className="flex-1 h-7 rounded-md bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition-colors"
              >
                <Plus className="w-3 h-3" />
                <span>{isHe ? 'בישול' : 'Assist'}</span>
              </button>
            </div>
          )}
        </div>

        <div className="p-3 rounded-xl border border-gold-200/80 dark:border-gold-800/50 bg-gold-50/40 dark:bg-gold-950/15 flex flex-col justify-between">
          <div>
            <span className="text-[10px] uppercase tracking-wider font-semibold text-gold-700 dark:text-gold-400 flex items-center gap-1">
              <Trophy className="w-3 h-3" />
              <span>{isHe ? 'מעורבות (G+A)' : 'G+A Total'}</span>
            </span>
            <div className="text-2xl font-extrabold font-mono-tabular text-gold-800 dark:text-gold-300 mt-0.5">
              {totalGA}
            </div>
          </div>
          {goalContributionsPerGame ? (
            <span className="text-[10px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-2 block">
              {goalContributionsPerGame} {isHe ? 'למשחק' : 'per match'}
            </span>
          ) : (
            <span className="text-[10px] text-slate-400 mt-2 block">
              {selectedSeason}
            </span>
          )}
        </div>

        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{isHe ? 'הופעות ודקות' : 'Appearances & Min'}</span>
            </span>
            <div className="text-lg font-extrabold font-mono-tabular text-slate-900 dark:text-white mt-1">
              {draft.appearances || 0} <span className="text-xs font-semibold text-slate-400">{isHe ? 'מש׳' : 'MP'}</span>
            </div>
          </div>
          <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-1 block">
            {draft.minutesPlayed || 0} {isHe ? 'דק׳ משחק' : 'mins'}
          </span>
        </div>
      </div>

      {/* G+A Target Progress Bar */}
      {targetGA > 0 && (
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/35 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{isHe ? `יעד עונתי (${selectedSeason})` : `Season G+A Target (${selectedSeason})`}</span>
            </span>
            <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
              {totalGA} / {targetGA} ({targetPct}%)
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                targetPct >= 100 ? 'bg-emerald-500' : 'bg-gold-500'
              }`}
              style={{ width: `${targetPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Detailed Season Inputs Form */}
      {canEdit && (
        <div className="p-3.5 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/35 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>
                {isHe ? `עריכת נתוני עונת ${selectedSeason}` : `Edit ${selectedSeason} Season Numbers`}
              </span>
            </h4>
            {savedForSelected?.updatedAt && (
              <span className="text-[10px] font-mono-tabular text-slate-400">
                {isHe ? 'עודכן:' : 'Updated:'} {formatDatePretty(savedForSelected.updatedAt)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div>
              <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {isHe ? 'שערים' : 'Goals'}
              </label>
              <input
                type="number"
                min={0}
                max={999}
                value={draft.goals}
                onChange={e => updateNumberField('goals', Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500/40"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {isHe ? 'בישולים' : 'Assists'}
              </label>
              <input
                type="number"
                min={0}
                max={999}
                value={draft.assists}
                onChange={e => updateNumberField('assists', Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500/40"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {isHe ? 'הופעות' : 'Matches'}
              </label>
              <input
                type="number"
                min={0}
                max={500}
                value={draft.appearances ?? 0}
                onChange={e => updateNumberField('appearances', Number(e.target.value), 500)}
                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500/40"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {isHe ? 'דקות' : 'Minutes'}
              </label>
              <input
                type="number"
                min={0}
                max={50000}
                value={draft.minutesPlayed ?? 0}
                onChange={e => updateNumberField('minutesPlayed', Number(e.target.value), 50000)}
                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500/40"
              />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {isHe ? 'יעד G+A' : 'G+A Target'}
              </label>
              <input
                type="number"
                min={0}
                max={999}
                value={draft.goalInvolvementTarget ?? ''}
                placeholder="—"
                onChange={e => {
                  const val = e.target.value.trim();
                  setDraft(prev => ({
                    ...prev,
                    goalInvolvementTarget: val === '' ? undefined : Math.max(0, Math.min(999, Math.round(Number(val) || 0)))
                  }));
                  setJustSaved(false);
                }}
                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500/40"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {isHe ? 'מועדון בעונה זו' : 'Club This Season'}
              </label>
              <input
                type="text"
                maxLength={128}
                value={draft.clubName || ''}
                onChange={e => {
                  setDraft(prev => ({ ...prev, clubName: e.target.value }));
                  setJustSaved(false);
                }}
                placeholder={getPlayerPlayingClubName(player)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500/40"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {isHe ? 'הערה קצרה לעונה (אופציונלי)' : 'Season Note (Optional)'}
              </label>
              <input
                type="text"
                maxLength={512}
                value={draft.notes || ''}
                onChange={e => {
                  setDraft(prev => ({ ...prev, notes: e.target.value }));
                  setJustSaved(false);
                }}
                placeholder={isHe ? 'לדוגמה: מלכת שערים / כולל גביע המדינה' : 'e.g. League + State Cup combined'}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500/40"
              />
            </div>
          </div>

          {isAtSeasonLimit && (
            <div className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[11px] font-medium text-rose-700 dark:text-rose-300">
              {isHe
                ? `הגעת למגבלת ${MAX_PLAYER_SEASON_STATS} עונות. מחק/י עונה ישנה כדי לשמור עונה חדשה.`
                : `Maximum of ${MAX_PLAYER_SEASON_STATS} saved seasons reached. Remove an older season to add a new one.`}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              {savedForSelected && onDeleteSeasonStats ? (
                confirmDeleteSeason === selectedSeason ? (
                  <div className="inline-flex items-center gap-1.5">
                    <span className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                      {isHe ? 'למחוק עונה?' : 'Delete season?'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteSavedSeason(selectedSeason)}
                      className="px-2 py-1 text-[10px] font-bold rounded bg-rose-600 text-white"
                    >
                      {isHe ? 'כן' : 'Yes'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSeason(null)}
                      className="px-2 py-1 text-[10px] font-semibold text-slate-500"
                    >
                      {isHe ? 'לא' : 'No'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteSeason(selectedSeason)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isHe ? 'מחק עונה' : 'Delete'}</span>
                  </button>
                )
              ) : isSelectedUnsavedAdded ? (
                <button
                  type="button"
                  onClick={() => handleRemoveUnsavedSeason(selectedSeason)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isHe ? 'הסר עונה' : 'Remove'}</span>
                </button>
              ) : null}

              {justSaved && !hasUnsavedChanges && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                  <Check className="w-3.5 h-3.5" />
                  <span>{isHe ? 'נשמר' : 'Saved'}</span>
                </span>
              )}
              {hasUnsavedChanges && (
                <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                  {isHe ? 'יש שינויים שלא נשמרו' : 'Unsaved changes'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {hasUnsavedChanges && (
                <button
                  type="button"
                  onClick={() => setDraft(buildDraftForSeason(selectedSeason))}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {isHe ? 'בטל' : 'Discard'}
                </button>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={isAtSeasonLimit || (!hasUnsavedChanges && Boolean(savedForSelected))}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 text-white shadow-xs transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savedForSelected
                    ? isHe
                      ? 'שמור עונה'
                      : 'Save Season'
                    : isHe
                    ? 'הוסף ושמור עונה'
                    : 'Save Season'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multi-Season History & Career Totals Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {isHe ? 'סיכום לפי עונות' : 'Season-by-Season History'}
          </h4>
          <span className="text-[10px] font-mono-tabular text-slate-400">
            {careerTotals.seasons} {isHe ? 'עונות' : careerTotals.seasons === 1 ? 'season' : 'seasons'}
          </span>
        </div>

        {(() => {
          const rows = [...savedList];
          if (matchedTracker && !rows.some(s => s.season === currentSeason)) {
            rows.unshift(buildSeasonStatsFromTracker(matchedTracker, player, currentSeason));
          }
          if (rows.length === 0) {
            return (
              <div className="p-5 text-center text-xs text-slate-400">
                {isHe
                  ? 'אין עדיין עונות שמורות. הוסיפו שערים ובישולים למעלה ולחצו שמירה.'
                  : 'No seasons logged yet. Add goals and assists above and click Save Season.'}
              </div>
            );
          }

          return (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50/80 dark:bg-slate-800/50 text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-2 px-3 text-left rtl:text-right font-semibold">{isHe ? 'עונה' : 'Season'}</th>
                    <th className="py-2 px-3 text-left rtl:text-right font-semibold">{isHe ? 'מועדון' : 'Club'}</th>
                    <th className="py-2 px-2 text-center font-semibold">{isHe ? 'מש׳' : 'MP'}</th>
                    <th className="py-2 px-2 text-center font-semibold">{isHe ? 'דק׳' : 'Min'}</th>
                    <th className="py-2 px-2 text-center font-semibold">{isHe ? 'שערים' : 'G'}</th>
                    <th className="py-2 px-2 text-center font-semibold">{isHe ? 'בישולים' : 'A'}</th>
                    <th className="py-2 px-2 text-center font-semibold">G+A</th>
                    {canEdit && onDeleteSeasonStats && (
                      <th className="py-2 px-2 w-16 text-center font-semibold" aria-label={isHe ? 'פעולות' : 'Actions'} />
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {rows.map(row => {
                    const isSelected = row.season === selectedSeason;
                    const isSavedRow = savedList.some(s => s.season === row.season);
                    const isLive = row.season === currentSeason && Boolean(matchedTracker) && Boolean(row.syncedFromTracker);
                    const g = isLive && matchedTracker ? matchedTracker.goals || 0 : row.goals || 0;
                    const a = isLive && matchedTracker ? matchedTracker.assists || 0 : row.assists || 0;
                    const mp = isLive && matchedTracker ? matchedTracker.matchesPlayed || 0 : row.appearances || 0;
                    const min = isLive && matchedTracker ? matchedTracker.minutesPlayed || 0 : row.minutesPlayed || 0;
                    return (
                      <tr
                        key={row.season}
                        onClick={() => setSelectedSeason(row.season)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-gold-50/70 dark:bg-gold-950/25'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-2 px-3 font-mono-tabular font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span>{row.season}</span>
                            {isLive && (
                              <span className="px-1 py-0.2 rounded text-[9px] font-sans font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                                Tracker
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 px-3 text-slate-600 dark:text-slate-300 truncate max-w-[160px]">
                          {row.clubName || '—'}
                        </td>
                        <td className="py-2 px-2 text-center font-mono-tabular text-slate-600 dark:text-slate-300">{mp}</td>
                        <td className="py-2 px-2 text-center font-mono-tabular text-slate-500 dark:text-slate-400">{min}</td>
                        <td className="py-2 px-2 text-center font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">{g}</td>
                        <td className="py-2 px-2 text-center font-mono-tabular font-bold text-sky-700 dark:text-sky-400">{a}</td>
                        <td className="py-2 px-2 text-center font-mono-tabular font-extrabold text-slate-900 dark:text-white">{g + a}</td>
                        {canEdit && onDeleteSeasonStats && (
                          <td
                            className="py-2 px-2 text-center whitespace-nowrap"
                            onClick={e => e.stopPropagation()}
                          >
                            {isSavedRow ? (
                              confirmDeleteSeason === `row:${row.season}` ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSavedSeason(row.season)}
                                    className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-rose-600 text-white"
                                  >
                                    {isHe ? 'כן' : 'Yes'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteSeason(null)}
                                    className="px-1 py-0.5 text-[9px] font-semibold text-slate-500"
                                  >
                                    {isHe ? 'לא' : 'No'}
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSeason(`row:${row.season}`)}
                                  title={isHe ? `מחק עונת ${row.season}` : `Delete ${row.season}`}
                                  aria-label={isHe ? `מחק עונת ${row.season}` : `Delete ${row.season}`}
                                  className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )
                            ) : null}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
                {rows.length > 1 && (
                  <tfoot>
                    <tr className="bg-slate-50 dark:bg-slate-800/70 border-t border-slate-200 dark:border-slate-700 font-bold">
                      <td className="py-2 px-3 text-slate-900 dark:text-white" colSpan={2}>
                        {isHe ? 'סה״כ קריירה רשומה' : 'Career Totals'}
                      </td>
                      <td className="py-2 px-2 text-center font-mono-tabular text-slate-700 dark:text-slate-200">
                        {careerTotals.appearances}
                      </td>
                      <td className="py-2 px-2 text-center font-mono-tabular text-slate-600 dark:text-slate-300">
                        {careerTotals.minutesPlayed}
                      </td>
                      <td className="py-2 px-2 text-center font-mono-tabular text-emerald-700 dark:text-emerald-400">
                        {careerTotals.goals}
                      </td>
                      <td className="py-2 px-2 text-center font-mono-tabular text-sky-700 dark:text-sky-400">
                        {careerTotals.assists}
                      </td>
                      <td className="py-2 px-2 text-center font-mono-tabular text-gold-700 dark:text-gold-300">
                        {careerTotals.goals + careerTotals.assists}
                      </td>
                      {canEdit && onDeleteSeasonStats && <td />}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          );
        })()}
      </div>

      {/* Option 1: Gamer-Style Season Battle Bars + Option 3 Download Card Trigger (Only when 2+ seasons have saved data) */}
      {comparisonMetrics ? (
        <>
          <PlayerStatsBattleArena
            metrics={comparisonMetrics}
            language={language}
            currentCalendarSeason={currentSeason}
            onOpenShowcase={() => setIsShowcaseOpen(true)}
          />

          {/* Option 3: Shareable Pro Showcase Card Generator (Download PNG) */}
          <PlayerShowcaseCardModal
            isOpen={isShowcaseOpen}
            onClose={() => setIsShowcaseOpen(false)}
            player={player}
            metrics={comparisonMetrics}
            language={language}
          />
        </>
      ) : (
        <div className="px-3.5 py-2.5 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30 text-[11px] text-slate-500 dark:text-slate-400 text-center">
          {savedSeasonNames.length === 1
            ? isHe
              ? `נשמרה עונה אחת (${savedSeasonNames[0]}). שמרו עונה נוספת כדי להציג השוואת עונות.`
              : `1 season saved (${savedSeasonNames[0]}). Save one more season to unlock the Season Battle comparison.`
            : isHe
            ? 'שמרו נתונים עבור לפחות 2 עונות כדי להציג השוואת עונות.'
            : 'Save stats for at least 2 seasons to unlock the Season Battle comparison.'}
        </div>
      )}
    </div>
  );
};
