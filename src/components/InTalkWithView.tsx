import React, { useState, useMemo, useEffect } from 'react';
import {
  TalkProspect,
  TalkStage,
  WindowRelevance,
  Language,
  Currency
} from '../types/player';
import { RecruitmentBriefingDrawer } from './RecruitmentBriefingDrawer';
import {
  TRANSLATIONS,
  POSITION_TRANSLATIONS,
  MALE_POSITION_TRANSLATIONS,
  getYouthBadgeColor
} from '../translations/translations';
import { isEuCountry } from '../data/countries';
import {
  WINDOW_RELEVANCE_OPTIONS,
  getWindowRelevanceMeta,
  getWindowRelevanceLabel
} from '../utils/foreignProspectUtils';
import { formatSalary } from '../utils/currency';
import {
  Globe,
  MapPin,
  Play,
  MessageSquare,
  Plus,
  Search,
  UserCheck,
  ChevronRight,
  ChevronLeft,
  GripVertical,
  Columns3,
  LayoutList,
  Edit,
  Trash2
} from 'lucide-react';

interface InTalkWithViewProps {
  prospects: TalkProspect[];
  onOpenAddProspect: () => void;
  onEditProspect: (prospect: TalkProspect) => void;
  onUpdateProspect?: (prospect: TalkProspect) => void;
  onRequestDeleteProspect: (prospect: TalkProspect) => void;
  onWatchVideo: (prospect: TalkProspect) => void;
  onOpenConversationLog: (prospect: TalkProspect) => void;
  onSignProspectToRoster: (prospect: TalkProspect) => void;
  onUpdateProspectStage?: (prospect: TalkProspect, nextStage: TalkStage) => void;
  language: Language;
  currency: Currency;
}

export const InTalkWithView: React.FC<InTalkWithViewProps> = ({
  prospects,
  onOpenAddProspect,
  onEditProspect,
  onUpdateProspect,
  onRequestDeleteProspect,
  onWatchVideo,
  onOpenConversationLog,
  onSignProspectToRoster,
  onUpdateProspectStage,
  language,
  currency
}) => {
  const t = TRANSLATIONS[language];
  const isHe = language === 'he';

  const [windowFilter, setWindowFilter] = useState<'ALL' | WindowRelevance>('ALL');
  const [scopeFilter, setScopeFilter] = useState<'ALL' | 'Local' | 'International'>('ALL');
  const [genderFilter, setGenderFilter] = useState<'ALL' | 'Female' | 'Male'>('ALL');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [youthFilter, setYouthFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeView, setActiveView] = useState<'split' | 'stages'>('split');

  const [selectedCandidateId, setSelectedCandidateId] = useState<string>('');
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState<boolean>(false);

  const [draggedProspectId, setDraggedProspectId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<TalkStage | null>(null);

  const stages: TalkStage[] = [
    'Initial Contact',
    'Scouting & Video',
    'Meeting Scheduled',
    'Offer Proposed',
    'Contract Drafting',
    'Signed'
  ];

  const STAGE_ACCENTS: Record<TalkStage, { bar: string; labelHe: string }> = {
    'Initial Contact': { bar: 'bg-slate-400 dark:bg-slate-500', labelHe: 'פנייה ראשונית' },
    'Scouting & Video': { bar: 'bg-sky-500', labelHe: 'סקאוטינג ווידאו' },
    'Meeting Scheduled': { bar: 'bg-indigo-500', labelHe: 'פגישה מתוכננת' },
    'Offer Proposed': { bar: 'bg-amber-500', labelHe: 'הצעה הוגשה' },
    'Contract Drafting': { bar: 'bg-gold-500', labelHe: 'טיוטת חוזה' },
    'Signed': { bar: 'bg-emerald-500', labelHe: 'הוחתם בסוכנות' },
    'Declined': { bar: 'bg-rose-500', labelHe: 'נדחה / בוטל' }
  };

  const localCandidatesCount = useMemo(
    () => prospects.filter(p => p.scope === 'Local').length,
    [prospects]
  );
  const intlCandidatesCount = useMemo(
    () => prospects.filter(p => p.scope === 'International').length,
    [prospects]
  );

  // Filtered agency candidates
  const filteredProspects = useMemo(() => {
    return prospects.filter(p => {
      if (windowFilter !== 'ALL') {
        if (p.scope !== 'International') return false;
        const effectiveWindow: WindowRelevance = p.windowRelevance || 'Immediate';
        if (effectiveWindow !== windowFilter) return false;
      }
      if (genderFilter !== 'ALL' && (p.gender || 'Female') !== genderFilter) return false;
      if (scopeFilter !== 'ALL' && p.scope !== scopeFilter) return false;
      if (stageFilter !== 'ALL' && p.talkStage !== stageFilter) return false;
      if (priorityFilter !== 'ALL' && p.priority !== priorityFilter) return false;
      if (youthFilter !== 'ALL' && (p.youthCategory || 'Senior') !== youthFilter) return false;

      const q = searchQuery.toLowerCase().trim();
      if (q) {
        const match =
          p.name.toLowerCase().includes(q) ||
          p.currentClub.toLowerCase().includes(q) ||
          p.nationality.toLowerCase().includes(q) ||
          p.position.toLowerCase().includes(q) ||
          p.assignedAgent.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [
    prospects,
    windowFilter,
    genderFilter,
    scopeFilter,
    stageFilter,
    priorityFilter,
    youthFilter,
    searchQuery
  ]);

  // Keep selectedCandidateId synced
  useEffect(() => {
    if (filteredProspects.length === 0) {
      if (selectedCandidateId) setSelectedCandidateId('');
      return;
    }
    if (!filteredProspects.some(p => p.id === selectedCandidateId)) {
      setSelectedCandidateId(filteredProspects[0].id);
    }
  }, [filteredProspects, selectedCandidateId]);

  const selectedCandidateIndex = useMemo(
    () => filteredProspects.findIndex(p => p.id === selectedCandidateId),
    [filteredProspects, selectedCandidateId]
  );
  const selectedCandidate =
    selectedCandidateIndex >= 0
      ? filteredProspects[selectedCandidateIndex]
      : filteredProspects[0] || null;

  return (
    <div className="space-y-4">
      {/* Agency Recruitment Command Header */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-emerald-600 dark:text-emerald-400 shrink-0">
              <UserCheck className="w-4 h-4" />
            </span>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t.talkTitle}
            </h1>
            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-[11px] font-semibold font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {prospects.length}
            </span>
          </div>

          {/* Unboxed Live Telemetry */}
          <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>{t.talkSubtitle}</span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                {localCandidatesCount}
              </strong>{' '}
              {isHe ? 'מקומיים' : 'local'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono tabular-nums text-sky-700 dark:text-sky-400">
                {intlCandidatesCount}
              </strong>{' '}
              {isHe ? 'בינלאומיים' : 'international'}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddProspect}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-gold-600 dark:hover:bg-gold-500 text-white transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t.addTalkProspect}</span>
        </button>
      </div>

      {/* Compact Territory Scope & Filter Strip */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Territory Scope Segmented Tabs */}
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/70 dark:border-slate-700/70 self-start">
                <button
                  type="button"
                  onClick={() => setScopeFilter('ALL')}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    scopeFilter === 'ALL'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {isHe ? `כל המועמדים (${prospects.length})` : `All Candidates (${prospects.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScopeFilter('Local');
                    setWindowFilter('ALL');
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    scopeFilter === 'Local'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    {isHe
                      ? `מקומי · סוכנות (${prospects.filter(p => p.scope === 'Local').length})`
                      : `Local · Agency (${prospects.filter(p => p.scope === 'Local').length})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setScopeFilter('International')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    scopeFilter === 'International'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>
                    {isHe
                      ? `בינלאומי (${prospects.filter(p => p.scope === 'International').length})`
                      : `International (${prospects.filter(p => p.scope === 'International').length})`}
                  </span>
                </button>
              </div>

              {/* Search & View Switcher */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 rtl:left-auto rtl:right-3 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    placeholder={t.searchPlaceholder}
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 rtl:pl-3 rtl:pr-8 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/70 dark:border-slate-700/70 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveView('split')}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      activeView === 'split'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <LayoutList className="w-3.5 h-3.5" />
                    <span>{isHe ? 'מפוצלת' : 'Split'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView('stages')}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      activeView === 'stages'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <Columns3 className="w-3.5 h-3.5" />
                    <span>{isHe ? 'לוח שלבים' : 'Board'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Secondary Inline Filter Row */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs">
              {/* Division (Gender) */}
              <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md">
                {(['ALL', 'Female', 'Male'] as const).map(g => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGenderFilter(g)}
                    className={`px-2 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap ${
                      genderFilter === g
                        ? g === 'Female'
                          ? 'bg-rose-600 text-white shadow-2xs'
                          : g === 'Male'
                          ? 'bg-sky-600 text-white shadow-2xs'
                          : 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {g === 'ALL'
                      ? isHe ? 'נשים + בנים' : 'All'
                      : g === 'Female'
                      ? isHe ? 'נשים' : 'Women'
                      : isHe ? 'בנים/נוער' : 'Men & Youth'}
                  </button>
                ))}
              </div>

              <select
                value={youthFilter}
                onChange={e => setYouthFilter(e.target.value)}
                aria-label={t.youthCategory}
                className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium text-xs"
              >
                <option value="ALL">{t.allAges}</option>
                <option value="Senior">{t.senior}</option>
                <option value="U19">{t.u19}</option>
                <option value="U17">{t.u17}</option>
                <option value="U16">{t.u16}</option>
                <option value="U15">{t.u15}</option>
                <option value="U14">{t.u14}</option>
              </select>

              <select
                value={stageFilter}
                onChange={e => setStageFilter(e.target.value)}
                aria-label={t.stageLabel}
                className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs"
              >
                <option value="ALL">{t.allStages}</option>
                {stages.map(st => (
                  <option key={st} value={st}>
                    {st === 'Signed' ? t.signToAgency : st}
                  </option>
                ))}
              </select>

              <select
                value={priorityFilter}
                onChange={e => setPriorityFilter(e.target.value)}
                aria-label={t.priorityLabel}
                className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs"
              >
                <option value="ALL">{t.allPriorities}</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>

              {scopeFilter === 'International' && (
                <select
                  value={windowFilter}
                  onChange={e => setWindowFilter(e.target.value as 'ALL' | WindowRelevance)}
                  aria-label={isHe ? 'רלוונטיות לחלון' : 'Window Relevance'}
                  className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs"
                >
                  <option value="ALL">{isHe ? 'כל החלונות' : 'All Windows'}</option>
                  {WINDOW_RELEVANCE_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {isHe ? opt.he : opt.en}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Empty State or Workspace */}
          {filteredProspects.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
              <MessageSquare className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
                {isHe ? 'לא נמצאו מועמדים לגיוס' : 'No agency candidates found'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-4">
                {isHe
                  ? 'נסה לאפס את המסננים או הוסף מועמד/ת חדש/ה לייצוג בסוכנות.'
                  : 'Try resetting your filters or add a new candidate being considered for agency representation.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setWindowFilter('ALL');
                  setGenderFilter('ALL');
                  setScopeFilter('ALL');
                  setStageFilter('ALL');
                  setPriorityFilter('ALL');
                  setYouthFilter('ALL');
                  setSearchQuery('');
                }}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
              >
                {isHe ? 'אפס סינון' : 'Reset Filters'}
              </button>
            </div>
          ) : activeView === 'split' ? (
            /* OPTION 1: SPLIT MASTER-DETAIL CANDIDATE INSPECTOR */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Queue (7 cols) */}
              <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
                {filteredProspects.map(prospect => {
                  const isSelected = selectedCandidate?.id === prospect.id;
                  const isMaleProspect = prospect.gender === 'Male';
                  const posMap = isMaleProspect
                    ? MALE_POSITION_TRANSLATIONS
                    : POSITION_TRANSLATIONS;
                  const posLabel = posMap[language][prospect.position] || prospect.position;
                  const youthCat = prospect.youthCategory || 'Senior';
                  const winMeta = getWindowRelevanceMeta(prospect.windowRelevance);
                  const latestConvo =
                    prospect.conversationHistory[prospect.conversationHistory.length - 1];
                  const isEu = isEuCountry(prospect.nationality, prospect.countryCode);
                  const initials = prospect.name
                    .split(' ')
                    .map(part => part[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase();

                  return (
                    <button
                      key={prospect.id}
                      type="button"
                      onClick={() => {
                        setSelectedCandidateId(prospect.id);
                        setIsMobileDrawerOpen(true);
                      }}
                      className={`w-full px-4 py-3.5 text-left rtl:text-right flex items-center justify-between gap-3 transition-colors ${
                        isSelected
                          ? 'bg-slate-50 dark:bg-slate-800/80 ring-1 ring-inset ring-gold-400/50'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {prospect.photoUrl ? (
                          <img
                            src={prospect.photoUrl}
                            alt={prospect.name}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                        ) : (
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border ${
                              isSelected
                                ? 'bg-[#0F172A] text-gold-300 border-gold-500/40'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {initials}
                          </div>
                        )}

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {prospect.name}
                            </span>
                            {prospect.scope === 'International' ? (
                              <span
                                className={`px-1.5 py-0.5 rounded-md border text-[10px] font-semibold whitespace-nowrap ${winMeta.badgeClass}`}
                              >
                                {getWindowRelevanceLabel(prospect.windowRelevance, language, true)}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 text-[10px] font-semibold whitespace-nowrap">
                                <MapPin className="w-2.5 h-2.5" />
                                {isHe ? 'מקומי' : 'Local'}
                              </span>
                            )}
                          </div>

                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
                            <span>{posLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{prospect.age}</span>
                            <span aria-hidden="true">·</span>
                            <span>{youthCat}</span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{prospect.currentClub}</span>
                            {isEu && (
                              <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                                (EU)
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="text-right rtl:text-left">
                          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {isHe
                              ? STAGE_ACCENTS[prospect.talkStage]?.labelHe || prospect.talkStage
                              : prospect.talkStage}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono tabular-nums whitespace-nowrap mt-0.5">
                            {latestConvo
                              ? `${latestConvo.date}`
                              : prospect.priority}
                          </div>
                        </div>

                        <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 rtl:rotate-180 shrink-0" />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right Column: Docked Candidate Briefing (Desktop sticky) */}
              <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-20">
                <RecruitmentBriefingDrawer
                  item={selectedCandidate ? { kind: 'candidate', data: selectedCandidate } : null}
                  currentIndex={selectedCandidateIndex >= 0 ? selectedCandidateIndex : 0}
                  totalCount={filteredProspects.length}
                  onPrevious={() => {
                    if (filteredProspects.length <= 1) return;
                    const prevIdx =
                      selectedCandidateIndex <= 0
                        ? filteredProspects.length - 1
                        : selectedCandidateIndex - 1;
                    setSelectedCandidateId(filteredProspects[prevIdx].id);
                  }}
                  onNext={() => {
                    if (filteredProspects.length <= 1) return;
                    const nextIdx =
                      selectedCandidateIndex >= filteredProspects.length - 1
                        ? 0
                        : selectedCandidateIndex + 1;
                    setSelectedCandidateId(filteredProspects[nextIdx].id);
                  }}
                  onEditProspect={onEditProspect}
                  onUpdateProspect={onUpdateProspect}
                  onRequestDeleteProspect={onRequestDeleteProspect}
                  onWatchVideo={onWatchVideo}
                  onOpenConversationLog={onOpenConversationLog}
                  onSignProspectToRoster={onSignProspectToRoster}
                  onUpdateProspectStage={onUpdateProspectStage}
                  language={language}
                  currency={currency}
                />
              </div>

              {/* Mobile Slide-Over Candidate Drawer */}
              {isMobileDrawerOpen && selectedCandidate && (
                <div className="fixed inset-0 z-50 lg:hidden flex justify-end bg-slate-950/60 backdrop-blur-xs">
                  <div className="w-full max-w-md h-full overflow-y-auto bg-white dark:bg-slate-900 p-3">
                    <RecruitmentBriefingDrawer
                      item={{ kind: 'candidate', data: selectedCandidate }}
                      currentIndex={selectedCandidateIndex >= 0 ? selectedCandidateIndex : 0}
                      totalCount={filteredProspects.length}
                      onPrevious={() => {
                        if (filteredProspects.length <= 1) return;
                        const prevIdx =
                          selectedCandidateIndex <= 0
                            ? filteredProspects.length - 1
                            : selectedCandidateIndex - 1;
                        setSelectedCandidateId(filteredProspects[prevIdx].id);
                      }}
                      onNext={() => {
                        if (filteredProspects.length <= 1) return;
                        const nextIdx =
                          selectedCandidateIndex >= filteredProspects.length - 1
                            ? 0
                            : selectedCandidateIndex + 1;
                        setSelectedCandidateId(filteredProspects[nextIdx].id);
                      }}
                      onCloseMobileDrawer={() => setIsMobileDrawerOpen(false)}
                      onEditProspect={onEditProspect}
                      onUpdateProspect={onUpdateProspect}
                      onRequestDeleteProspect={onRequestDeleteProspect}
                      onWatchVideo={onWatchVideo}
                      onOpenConversationLog={onOpenConversationLog}
                      onSignProspectToRoster={onSignProspectToRoster}
                      onUpdateProspectStage={onUpdateProspectStage}
                      language={language}
                      currency={currency}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* INTERACTIVE CRM KANBAN DEAL BOARD */
            <div className="overflow-x-auto pb-3 -mx-1 px-1">
              <div className="flex items-stretch gap-3 min-w-[1480px]">
                {stages.map((st, stageIdx) => {
                  const inThisStage = filteredProspects.filter(p => p.talkStage === st);
                  const stageDisplay = st === 'Signed' ? t.signToAgency : st;
                  const isDropTarget = dragOverStage === st;
                  const isSignStage = st === 'Signed';
                  const accent = STAGE_ACCENTS[st];

                  const moveCardToStage = (prospect: TalkProspect, target: TalkStage) => {
                    if (onUpdateProspectStage) {
                      onUpdateProspectStage(prospect, target);
                    } else if (target === 'Signed') {
                      onSignProspectToRoster(prospect);
                    }
                  };

                  return (
                    <div
                      key={st}
                      onDragOver={e => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverStage !== st) setDragOverStage(st);
                      }}
                      onDragLeave={e => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                          setDragOverStage(null);
                        }
                      }}
                      onDrop={e => {
                        e.preventDefault();
                        setDragOverStage(null);
                        const prospectId = e.dataTransfer.getData('text/plain') || draggedProspectId;
                        setDraggedProspectId(null);
                        if (!prospectId) return;
                        const dropped = prospects.find(p => p.id === prospectId);
                        if (!dropped || dropped.talkStage === st) return;
                        moveCardToStage(dropped, st);
                      }}
                      className={`flex-1 min-w-[242px] rounded-xl border transition-all flex flex-col min-h-[420px] overflow-hidden ${
                        isDropTarget
                          ? isSignStage
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-400 dark:border-emerald-500 ring-2 ring-emerald-500/20'
                            : 'bg-slate-100/90 dark:bg-slate-800/70 border-slate-400 dark:border-slate-500 ring-2 ring-slate-400/20'
                          : isSignStage
                          ? 'bg-emerald-50/30 dark:bg-emerald-950/10 border-emerald-200/80 dark:border-emerald-900/50'
                          : 'bg-slate-50/80 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className={`h-0.5 w-full ${accent.bar}`} />

                      <div className="px-3.5 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[11px] font-mono tabular-nums text-slate-400">
                            0{stageIdx + 1}
                          </span>
                          <span
                            className={`text-xs font-bold truncate ${
                              isSignStage
                                ? 'text-emerald-800 dark:text-emerald-300'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {isHe ? accent.labelHe : stageDisplay}
                          </span>
                        </div>
                        <span className="text-xs font-mono tabular-nums font-bold text-slate-500 shrink-0">
                          {inThisStage.length}
                        </span>
                      </div>

                      <div className="p-2.5 space-y-2.5 flex-1">
                        {inThisStage.map(prospect => {
                          const youthCat = prospect.youthCategory || 'Senior';
                          const hasVideo = Boolean(prospect.videoUrl && prospect.videoUrl.trim().length > 0);
                          const isMaleProspect = prospect.gender === 'Male';
                          const posMap = isMaleProspect ? MALE_POSITION_TRANSLATIONS : POSITION_TRANSLATIONS;
                          const winMeta = getWindowRelevanceMeta(prospect.windowRelevance);
                          const latestConvo = prospect.conversationHistory[prospect.conversationHistory.length - 1];
                          const isDraggingThis = draggedProspectId === prospect.id;
                          const prevStage = stageIdx > 0 ? stages[stageIdx - 1] : null;
                          const nextStage = stageIdx < stages.length - 1 ? stages[stageIdx + 1] : null;
                          const initials = prospect.name
                            .split(' ')
                            .map(part => part[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase();

                          return (
                            <div
                              key={prospect.id}
                              draggable
                              onDragStart={e => {
                                setDraggedProspectId(prospect.id);
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/plain', prospect.id);
                              }}
                              onDragEnd={() => {
                                setDraggedProspectId(null);
                                setDragOverStage(null);
                              }}
                              className={`group rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-all cursor-grab active:cursor-grabbing space-y-2 ${
                                isDraggingThis ? 'opacity-45 scale-[0.98]' : ''
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-[11px] flex items-center justify-center shrink-0">
                                    {initials}
                                  </div>
                                  <div className="min-w-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedCandidateId(prospect.id);
                                        setActiveView('split');
                                      }}
                                      className="text-left rtl:text-right text-xs font-bold text-slate-900 dark:text-white hover:text-emerald-700 truncate block w-full"
                                    >
                                      {prospect.name}
                                    </button>
                                    <div className="text-[11px] text-slate-500 truncate">
                                      {prospect.currentClub || 'Free Agent'}
                                    </div>
                                  </div>
                                </div>
                                <GripVertical className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                              </div>

                              <div className="flex items-center justify-between gap-1.5">
                                {prospect.scope === 'International' ? (
                                  <span className={`px-1.5 py-0.5 rounded-md border text-[10px] font-semibold ${winMeta.badgeClass}`}>
                                    {getWindowRelevanceLabel(prospect.windowRelevance, language, true)}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                                    <MapPin className="w-2.5 h-2.5" />
                                    {isHe ? 'מקומי · סוכנות' : 'Local · Agency'}
                                  </span>
                                )}
                                <span className={`text-[10px] font-bold ${prospect.priority === 'High' ? 'text-amber-600' : 'text-slate-400'}`}>
                                  {prospect.priority}
                                </span>
                              </div>

                              <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                                {posMap[language][prospect.position] || prospect.position} · {prospect.age} · {youthCat}
                              </div>

                              {prospect.targetSalaryAmount && prospect.targetSalaryAmount > 0 && (
                                <div className="text-[11px] font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                                  {formatSalary(
                                    prospect.targetSalaryAmount,
                                    prospect.targetSalaryCurrency || currency,
                                    currency,
                                    prospect.targetSalaryPeriod || 'Monthly',
                                    language
                                  )}
                                </div>
                              )}

                              <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-1">
                                <div className="flex items-center gap-1">
                                  {hasVideo && (
                                    <button
                                      type="button"
                                      onClick={() => onWatchVideo(prospect)}
                                      className="p-1 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 rounded"
                                    >
                                      <Play className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => onOpenConversationLog(prospect)}
                                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
                                    title={latestConvo?.date || t.talkHistory}
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onEditProspect(prospect)}
                                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onRequestDeleteProspect(prospect)}
                                    className="p-1 text-slate-400 hover:text-rose-600 rounded"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                <div className="flex items-center gap-1">
                                  {prevStage && (
                                    <button
                                      type="button"
                                      onClick={() => moveCardToStage(prospect, prevStage)}
                                      className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900"
                                    >
                                      <ChevronLeft className="w-3 h-3 rtl:rotate-180" />
                                    </button>
                                  )}
                                  {nextStage ? (
                                    <button
                                      type="button"
                                      onClick={() => moveCardToStage(prospect, nextStage)}
                                      className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                                    >
                                      <span>{nextStage === 'Signed' ? (isHe ? 'החתם' : 'Sign') : (isHe ? 'קדם' : 'Next')}</span>
                                      <ChevronRight className="w-3 h-3 rtl:rotate-180" />
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => onSignProspectToRoster(prospect)}
                                      className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-700 text-white"
                                    >
                                      {t.signToAgency}
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}

                        {inThisStage.length === 0 && (
                          <div className="h-24 rounded-lg border border-dashed border-slate-200 dark:border-slate-800 flex items-center justify-center text-center px-3 text-[11px] text-slate-400">
                            {isHe ? 'גרור מועמד/ת לכאן' : 'Drop candidate here'}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
    </div>
  );
};
