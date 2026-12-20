import React, { useMemo, useState, useEffect } from 'react';
import {
  Search,
  Plus,
  ClipboardPaste,
  SlidersHorizontal,
  GitCompareArrows,
  LayoutList,
  Map as MapIcon,
  Edit3,
  Trash2,
  UserPlus,
  Briefcase,
  Sparkles,
  ExternalLink,
  Globe,
  X,
} from 'lucide-react';
import {
  BenchmarkPositionKey,
  FemaleScoutTarget,
  IsraeliPositionBenchmark,
  Language,
  ScoutPositionGroup,
} from '../types/player';
import {
  buildSampleFemaleScouts,
  calculateTacticalRoles,
  compareToIsraeliLeague,
  getLeagueFitLevels,
  getPillarAverages,
  getPositionGroup,
  getRadarValues,
  getRatingTier,
  getShortPositionCode,
  ILComparisonMode,
  loadIsraeliBenchmarks,
  RADAR_AXES,
  saveIsraeliBenchmarks,
  SCOUT_REGIONS,
  ScoutRegionKey,
  detectPlayerRegion,
} from '../utils/fmInsideScouting';
import { FMInsideRadarChart } from './FMInsideRadarChart';
import { FMInsideImportModal } from './FMInsideImportModal';
import { IsraeliBenchmarkModal } from './IsraeliBenchmarkModal';
import { FMInsideSearchPanel } from './FMInsideSearchPanel';
import { ClubCrestBadge } from './ClubNameWatermark';

interface FemaleScoutingViewProps {
  targets: FemaleScoutTarget[];
  onSaveTarget: (target: FemaleScoutTarget) => void;
  onSaveBatchTargets: (targets: FemaleScoutTarget[]) => void;
  onDeleteTarget: (target: FemaleScoutTarget) => void;
  onPromoteToRecruitment: (target: FemaleScoutTarget) => void;
  onPromoteToDeals: (target: FemaleScoutTarget) => void;
  canDeletePlayers: boolean;
  language: Language;
}

type ViewMode = 'split' | 'discover' | 'compare' | 'pitch';
type SortKey = 'ovr' | 'pot' | 'ilDelta' | 'upside' | 'age';

const RadialGauge: React.FC<{
  value: number;
  label: string;
  stroke: string;
  sublabel?: string;
}> = ({ value, label, stroke, sublabel }) => {
  const size = 68;
  const r = 27;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value)) / 100;
  const offset = c * (1 - pct);

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-[68px] h-[68px]">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="rgba(148,163,184,0.18)"
            strokeWidth={5}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={stroke}
            strokeWidth={5}
            strokeDasharray={c}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-lg font-extrabold text-white leading-none">{value}</span>
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">{label}</span>
        </div>
      </div>
      {sublabel && <span className="text-[10px] font-mono text-slate-400 mt-1">{sublabel}</span>}
    </div>
  );
};

export const FemaleScoutingView: React.FC<FemaleScoutingViewProps> = ({
  targets,
  onSaveTarget,
  onSaveBatchTargets,
  onDeleteTarget,
  onPromoteToRecruitment,
  onPromoteToDeals,
  canDeletePlayers,
  language,
}) => {
  const isHe = language === 'he';

  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [searchQuery, setSearchQuery] = useState('');
  const [posGroup, setPosGroup] = useState<'ALL' | ScoutPositionGroup>('ALL');
  const [regionFilter, setRegionFilter] = useState<ScoutRegionKey>('ALL');
  const [ageBand, setAgeBand] = useState<'ALL' | 'U19' | '20-23' | '24+'>('ALL');
  const [euOnly, setEuOnly] = useState(false);
  const [minOvr, setMinOvr] = useState(40);
  const [sortBy, setSortBy] = useState<SortKey>('ovr');

  // Israeli League Benchmark State (persisted locally for agency calibration)
  const [benchmarks, setBenchmarks] = useState<Record<BenchmarkPositionKey, IsraeliPositionBenchmark>>(() =>
    loadIsraeliBenchmarks()
  );
  const [ilCompareMode, setIlCompareMode] = useState<ILComparisonMode>('avg');
  const [isBenchmarkModalOpen, setIsBenchmarkModalOpen] = useState(false);
  const [benchmarkModalPos, setBenchmarkModalPos] = useState<BenchmarkPositionKey>('CM');

  // Selection & Modals
  const [selectedId, setSelectedId] = useState<string | null>(targets[0]?.id || null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [targetToEdit, setTargetToEdit] = useState<FemaleScoutTarget | null>(null);

  // Compare Lab State
  const [compareAId, setCompareAId] = useState<string>('');
  const [compareBMode, setCompareBMode] = useState<'il_avg' | 'il_top3' | string>('il_avg');

  const handleSaveBenchmarks = (next: Record<BenchmarkPositionKey, IsraeliPositionBenchmark>) => {
    setBenchmarks(next);
    saveIsraeliBenchmarks(next);
  };

  // Filtered & sorted targets
  const filteredTargets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return targets
      .filter(t => {
        if (posGroup !== 'ALL' && getPositionGroup(t.position) !== posGroup) return false;
        if (regionFilter !== 'ALL') {
          const detected = detectPlayerRegion(t.nationality, t.league, t.currentClub);
          // Baltic & Balkans also match broader Europe if the user selects Europe
          const matchesRegion =
            detected === regionFilter ||
            (regionFilter === 'europe' && (detected === 'baltic' || detected === 'balkans'));
          if (!matchesRegion) return false;
        }
        if (euOnly && !t.euPassport) return false;
        if (t.ovr < minOvr) return false;
        if (ageBand === 'U19' && t.age > 19) return false;
        if (ageBand === '20-23' && (t.age < 20 || t.age > 23)) return false;
        if (ageBand === '24+' && t.age < 24) return false;
        if (q) {
          const hay = `${t.name} ${t.currentClub} ${t.league} ${t.nationality} ${t.position}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'pot') return b.pot - a.pot;
        if (sortBy === 'upside') return (b.pot - b.ovr) - (a.pot - a.ovr);
        if (sortBy === 'age') return a.age - b.age;
        if (sortBy === 'ilDelta') {
          const da = compareToIsraeliLeague(a, benchmarks, ilCompareMode === 'top3' ? 'top3' : 'avg').ovrDelta;
          const db = compareToIsraeliLeague(b, benchmarks, ilCompareMode === 'top3' ? 'top3' : 'avg').ovrDelta;
          return db - da;
        }
        return b.ovr - a.ovr;
      });
  }, [targets, searchQuery, posGroup, regionFilter, ageBand, euOnly, minOvr, sortBy, benchmarks, ilCompareMode]);

  useEffect(() => {
    if (filteredTargets.length > 0 && !filteredTargets.some(t => t.id === selectedId)) {
      setSelectedId(filteredTargets[0].id);
    } else if (filteredTargets.length === 0) {
      setSelectedId(null);
    }
  }, [filteredTargets, selectedId]);

  useEffect(() => {
    if (targets.length > 0 && !targets.some(t => t.id === compareAId)) {
      setCompareAId(targets[0].id);
    }
  }, [targets, compareAId]);

  const selectedTarget = useMemo(
    () => filteredTargets.find(t => t.id === selectedId) || targets.find(t => t.id === selectedId) || null,
    [filteredTargets, targets, selectedId]
  );

  // KPI summary
  const stats = useMemo(() => {
    if (targets.length === 0) {
      return { count: 0, avgOvr: 0, avgPot: 0, aboveIL: 0, highUpside: 0, euCount: 0 };
    }
    const avgOvr = Math.round(targets.reduce((s, t) => s + t.ovr, 0) / targets.length);
    const avgPot = Math.round(targets.reduce((s, t) => s + t.pot, 0) / targets.length);
    const aboveIL = targets.filter(
      t => compareToIsraeliLeague(t, benchmarks, 'avg').ovrDelta >= 0
    ).length;
    const highUpside = targets.filter(t => t.pot - t.ovr >= 10).length;
    const euCount = targets.filter(t => t.euPassport).length;
    return { count: targets.length, avgOvr, avgPot, aboveIL, highUpside, euCount };
  }, [targets, benchmarks]);

  const openBenchmarkForTarget = (target: FemaleScoutTarget) => {
    const comp = compareToIsraeliLeague(target, benchmarks, 'avg');
    setBenchmarkModalPos(comp.positionKey);
    setIsBenchmarkModalOpen(true);
  };

  // Reusable Dossier Console content (docked on desktop + slide-over on mobile)
  const renderDossierConsole = (target: FemaleScoutTarget, inMobileDrawer = false) => {
    const ovrTier = getRatingTier(target.ovr);
    const potTier = getRatingTier(target.pot);
    const upside = Math.max(0, target.pot - target.ovr);
    const isGK = getShortPositionCode(target.position) === 'GK';
    const pillars = getPillarAverages(target.attributes, isGK);
    const radarValues = getRadarValues(target);
    const roles = calculateTacticalRoles(target).slice(0, 3);
    const leagueFit = getLeagueFitLevels(target.ovr);

    const activeIlMode = ilCompareMode === 'off' ? 'avg' : ilCompareMode;
    const ilComp = compareToIsraeliLeague(target, benchmarks, activeIlMode);
    const showOverlay = ilCompareMode !== 'off';

    const refTech = activeIlMode === 'top3' ? ilComp.benchmark.top3Technical : ilComp.benchmark.avgTechnical;
    const refMental = activeIlMode === 'top3' ? ilComp.benchmark.top3Mental : ilComp.benchmark.avgMental;
    const refPhysical = activeIlMode === 'top3' ? ilComp.benchmark.top3Physical : ilComp.benchmark.avgPhysical;

    return (
      <div className="bg-[#0F172A] text-white rounded-2xl border border-slate-800 p-5 space-y-5">
        {/* Header Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-extrabold tracking-tight text-white truncate">
                {target.name}
              </h3>
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                {getShortPositionCode(target.position)}
              </span>
              {target.euPassport && (
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  EU
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400 mt-1">
              <ClubCrestBadge clubName={target.currentClub} sizeClass="w-3.5 h-3.5" />
              <span className="text-slate-200 font-medium">{target.currentClub}</span>
              {target.league && (
                <>
                  <span>·</span>
                  <span>{target.league}</span>
                </>
              )}
              <span>·</span>
              <span className="font-mono">{target.age} {isHe ? 'שנ׳' : 'y/o'}</span>
              <span>·</span>
              <span>{target.nationality}</span>
            </div>
          </div>

          {inMobileDrawer && (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Dual OVR / POT Radial Gauges + IL Position Comparison Summary */}
        <div className="flex items-center justify-between gap-4 rounded-xl bg-slate-900/90 border border-slate-800 p-3.5">
          <div className="flex items-center gap-3 shrink-0">
            <RadialGauge
              value={target.ovr}
              label="OVR"
              stroke={ovrTier.strokeHex}
              sublabel={isHe ? ovrTier.labelHe : ovrTier.labelEn}
            />
            <RadialGauge
              value={target.pot}
              label="POT"
              stroke={potTier.strokeHex}
              sublabel={`+${upside} ${isHe ? 'פוט׳' : 'upside'}`}
            />
          </div>

          <div className="min-w-0 flex-1 text-end">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {isHe ? `vs ליגת העל (${ilComp.positionKey})` : `vs IL League (${ilComp.positionKey})`}
            </div>
            <div
              className={`font-mono text-2xl font-extrabold leading-tight mt-0.5 ${
                ilComp.ovrDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {ilComp.ovrDelta >= 0 ? `+${ilComp.ovrDelta}` : ilComp.ovrDelta}
              <span className="text-xs font-medium text-slate-400 ms-1.5">
                ({isHe ? 'מול' : 'vs'} {ilComp.referenceOvr})
              </span>
            </div>
            <div className={`mt-1.5 inline-block text-[10px] font-semibold px-2 py-0.5 rounded-md border truncate max-w-full ${ilComp.badgeClass}`}>
              {isHe ? ilComp.verdictHe : ilComp.verdictEn}
            </div>
          </div>
        </div>

        {/* Israeli League Overlay Mode Switcher */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {isHe ? 'רדאר והשוואה לליגת העל' : 'Radar & IL Position Benchmark'}
            </span>
            <button
              type="button"
              onClick={() => openBenchmarkForTarget(target)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 hover:text-amber-300"
            >
              <SlidersHorizontal className="w-3 h-3" />
              {isHe ? 'ערוך ממוצע ליגת העל' : 'Tune IL Avg'}
            </button>
          </div>

          <div className="inline-flex w-full rounded-lg bg-slate-900 border border-slate-800 p-0.5 text-[11px] font-semibold">
            {(
              [
                {
                  id: 'avg',
                  en: `IL Starters (${ilComp.benchmark.avgOvr})`,
                  he: `הרכב IL (${ilComp.benchmark.avgOvr})`,
                  title: isHe
                    ? 'מכבי חולון · הפועל רעננה · הפועל תל אביב'
                    : "Maccabi Holon · Hapoel Ra'anana · Hapoel Tel Aviv",
                },
                {
                  id: 'top3',
                  en: `IL Top-3 (${ilComp.benchmark.top3Ovr})`,
                  he: `צמרת IL (${ilComp.benchmark.top3Ovr})`,
                  title: isHe
                    ? 'מ.ס. קריית גת · הפועל ירושלים · מכבי אס״א ת״א'
                    : 'M.S. Kiryat Gat · Hapoel Jerusalem · Maccabi ASA Tel Aviv',
                },
                { id: 'off', en: 'Player Only', he: 'שחקנית בלבד', title: '' },
              ] as Array<{ id: ILComparisonMode; en: string; he: string; title: string }>
            ).map(opt => (
              <button
                key={opt.id}
                type="button"
                title={opt.title}
                onClick={() => setIlCompareMode(opt.id)}
                className={`flex-1 py-1.5 px-2 rounded-md transition-colors ${
                  ilCompareMode === opt.id
                    ? opt.id === 'top3'
                      ? 'bg-sky-500 text-slate-950 font-bold'
                      : opt.id === 'avg'
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'bg-slate-700 text-white font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {isHe ? opt.he : opt.en}
              </button>
            ))}
          </div>

          <div className="pt-1 flex justify-center">
            <FMInsideRadarChart
              primaryValues={radarValues}
              primaryLabel={target.name}
              primaryColor="#10B981"
              primaryFill="rgba(16, 185, 129, 0.25)"
              overlayValues={showOverlay ? ilComp.referenceRadar : null}
              overlayLabel={
                showOverlay
                  ? isHe
                    ? `ליגת העל ${activeIlMode === 'top3' ? 'טופ 3' : 'ממוצע'} (${ilComp.positionKey})`
                    : `IL ${activeIlMode === 'top3' ? 'Top-3' : 'Avg'} (${ilComp.positionKey})`
                  : undefined
              }
              overlayColor={activeIlMode === 'top3' ? '#38BDF8' : '#F59E0B'}
              overlayFill={activeIlMode === 'top3' ? 'rgba(56, 189, 248, 0.10)' : 'rgba(245, 158, 11, 0.10)'}
              overlayDashed={true}
              darkSurface={true}
              size={268}
              language={language}
            />
          </div>
        </div>

        {/* Pillar Comparison Bars with IL Reference Marker */}
        <div className="space-y-2.5">
          {[
            { label: isHe ? 'טכני' : 'Technical', value: pillars.technical, ref: refTech, delta: ilComp.techDelta, barColor: 'bg-emerald-500' },
            { label: isHe ? 'מנטלי' : 'Mental', value: pillars.mental, ref: refMental, delta: ilComp.mentalDelta, barColor: 'bg-sky-500' },
            { label: isHe ? 'פיזי' : 'Physical', value: pillars.physical, ref: refPhysical, delta: ilComp.physicalDelta, barColor: 'bg-amber-500' },
          ].map(p => (
            <div key={p.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300">{p.label}</span>
                <div className="flex items-center gap-2 font-mono">
                  <span className="font-bold text-white">{p.value}</span>
                  {showOverlay && (
                    <span
                      className={`text-[11px] font-bold ${
                        p.delta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {p.delta >= 0 ? `+${p.delta}` : p.delta} {isHe ? 'מול' : 'vs'} {p.ref}
                    </span>
                  )}
                </div>
              </div>
              <div className="relative h-2 rounded-full bg-slate-800 overflow-visible">
                <div
                  className={`h-full rounded-full ${p.barColor}`}
                  style={{ width: `${Math.min(100, Math.max(0, p.value))}%` }}
                />
                {showOverlay && (
                  <div
                    className="absolute top-[-3px] bottom-[-3px] w-0.5 bg-white/90 rounded-full"
                    style={{ left: `${Math.min(99, Math.max(1, p.ref))}%` }}
                    title={`IL ${activeIlMode === 'top3' ? 'Top-3' : 'Avg'}: ${p.ref}`}
                  />
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Best Tactical Roles */}
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {isHe ? 'תפקידים טקטיים מתאימים' : 'Best Tactical Roles'}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {roles.map((r, i) => (
              <div
                key={r.code}
                className={`rounded-xl border px-2.5 py-2 ${
                  i === 0
                    ? 'bg-emerald-500/10 border-emerald-500/35'
                    : 'bg-slate-900 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-xs font-bold">
                  <span className={i === 0 ? 'text-emerald-300' : 'text-slate-300'}>{r.code}</span>
                  <span className="text-white">{r.score}</span>
                </div>
                <div className="text-[10px] text-slate-400 truncate mt-0.5">
                  {isHe ? r.nameHe : r.nameEn}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* League Fit Strip */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {isHe ? 'התאמת רמת ליגה' : 'League Fit Readiness'}
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            {leagueFit.map(tier => (
              <div
                key={tier.id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800"
              >
                <span className="truncate text-slate-300">{isHe ? tier.labelHe : tier.labelEn}</span>
                <span
                  className={`font-mono font-bold text-[10px] shrink-0 ${
                    tier.status === 'ready'
                      ? 'text-emerald-400'
                      : tier.status === 'borderline'
                      ? 'text-amber-400'
                      : 'text-slate-500'
                  }`}
                >
                  {tier.status === 'ready' ? 'FIT' : tier.status === 'borderline' ? 'CLOSE' : `${tier.minOvr}+`}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Scout Notes */}
        {target.scoutNotes && (
          <div className="text-xs text-slate-300 leading-relaxed rounded-xl bg-slate-900/70 border border-slate-800 p-3">
            {target.scoutNotes}
          </div>
        )}

        {/* Quick Metadata Line */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-400 pt-1 border-t border-slate-800">
          <span>{isHe ? 'רגל:' : 'Foot:'} {target.dominantFoot}</span>
          {target.contractExpiryDate && (
            <span>{isHe ? 'חוזה:' : 'Exp:'} {target.contractExpiryDate}</span>
          )}
          {target.estimatedMarketValue && <span>{target.estimatedMarketValue}</span>}
          {target.estimatedWage && <span>{target.estimatedWage}</span>}
          {target.fminsideUrl && (
            <a
              href={target.fminsideUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sky-400 hover:underline"
            >
              FMInside <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => onPromoteToRecruitment(target)}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5" />
            {isHe ? 'העבר לגיוס' : 'To Recruitment'}
          </button>
          <button
            type="button"
            onClick={() => onPromoteToDeals(target)}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors"
          >
            <Briefcase className="w-3.5 h-3.5" />
            {isHe ? 'העבר לעסקאות' : 'To Deals'}
          </button>
          <button
            type="button"
            onClick={() => {
              setCompareAId(target.id);
              setCompareBMode('il_avg');
              setViewMode('compare');
              setMobileDrawerOpen(false);
            }}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700"
          >
            <GitCompareArrows className="w-3.5 h-3.5" />
            {isHe ? 'השוואה' : 'Compare Lab'}
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setTargetToEdit(target);
                setIsImportModalOpen(true);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {isHe ? 'ערוך' : 'Edit'}
            </button>
            {canDeletePlayers && (
              <button
                type="button"
                onClick={() => onDeleteTarget(target)}
                aria-label="Delete"
                className="inline-flex items-center justify-center p-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Pitch Formation Slot Definitions (4-3-3)
  const PITCH_SLOTS: Array<{ code: string; matchCodes: string[]; x: number; y: number }> = [
    { code: 'ST', matchCodes: ['ST'], x: 50, y: 15 },
    { code: 'LW', matchCodes: ['LW'], x: 20, y: 24 },
    { code: 'RW', matchCodes: ['RW'], x: 80, y: 24 },
    { code: 'CM', matchCodes: ['CM', 'AM'], x: 32, y: 46 },
    { code: 'CM', matchCodes: ['AM', 'CM'], x: 68, y: 46 },
    { code: 'DM', matchCodes: ['DM', 'CM'], x: 50, y: 60 },
    { code: 'LB', matchCodes: ['LB'], x: 16, y: 74 },
    { code: 'CB', matchCodes: ['CB'], x: 38, y: 77 },
    { code: 'CB', matchCodes: ['CB'], x: 62, y: 77 },
    { code: 'RB', matchCodes: ['RB'], x: 84, y: 74 },
    { code: 'GK', matchCodes: ['GK'], x: 50, y: 91 },
  ];

  // Compare Lab resolution
  const compareA = targets.find(t => t.id === compareAId) || targets[0] || null;
  const compareBTarget =
    compareBMode !== 'il_avg' && compareBMode !== 'il_top3'
      ? targets.find(t => t.id === compareBMode) || null
      : null;

  const compareData = useMemo(() => {
    if (!compareA) return null;
    const isGK = getShortPositionCode(compareA.position) === 'GK';
    const aPillars = getPillarAverages(compareA.attributes, isGK);
    const aRadar = getRadarValues(compareA);

    if (compareBTarget) {
      const bGK = getShortPositionCode(compareBTarget.position) === 'GK';
      const bPillars = getPillarAverages(compareBTarget.attributes, bGK);
      return {
        bLabel: `${compareBTarget.name} (${getShortPositionCode(compareBTarget.position)})`,
        bOvr: compareBTarget.ovr,
        bPot: compareBTarget.pot,
        bRadar: getRadarValues(compareBTarget),
        bTech: bPillars.technical,
        bMental: bPillars.mental,
        bPhysical: bPillars.physical,
        aPillars,
        aRadar,
        isIL: false,
      };
    }

    const ilMode: 'avg' | 'top3' = compareBMode === 'il_top3' ? 'top3' : 'avg';
    const comp = compareToIsraeliLeague(compareA, benchmarks, ilMode);
    return {
      bLabel: isHe
        ? `ליגת העל ${ilMode === 'top3' ? 'צמרת טופ-3' : 'ממוצע'} (${comp.positionKey})`
        : `IL ${ilMode === 'top3' ? 'Top-3' : 'League Avg'} (${comp.positionKey})`,
      bOvr: comp.referenceOvr,
      bPot: null,
      bRadar: comp.referenceRadar,
      bTech: ilMode === 'top3' ? comp.benchmark.top3Technical : comp.benchmark.avgTechnical,
      bMental: ilMode === 'top3' ? comp.benchmark.top3Mental : comp.benchmark.avgMental,
      bPhysical: ilMode === 'top3' ? comp.benchmark.top3Physical : comp.benchmark.avgPhysical,
      aPillars,
      aRadar,
      isIL: true,
    };
  }, [compareA, compareBTarget, compareBMode, benchmarks, isHe]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {isHe ? 'סקאוטינג נשים · FMInside 1–100' : 'Female Scouting · FMInside 1–100'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isHe
              ? 'הערכת שחקניות בסקאלת הנשים 1–100 עם השוואה ישירה לממוצע ולצמרת ליגת העל באותה העמדה.'
              : "Evaluate targets on the women's 1–100 scale with live comparisons to Israeli Premier League ratings for the exact same position."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setBenchmarkModalPos(
                selectedTarget ? compareToIsraeliLeague(selectedTarget, benchmarks, 'avg').positionKey : 'CM'
              );
              setIsBenchmarkModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-amber-500" />
            {isHe ? 'ממוצעי ליגת העל' : 'IL Benchmarks'}
          </button>

          <button
            type="button"
            onClick={() => {
              setTargetToEdit(null);
              setIsImportModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ClipboardPaste className="w-3.5 h-3.5 text-emerald-500" />
            {isHe ? 'ייבוא / הדבקה' : 'Paste / Import'}
          </button>

          <button
            type="button"
            onClick={() => {
              setTargetToEdit(null);
              setIsImportModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-bold hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            {isHe ? 'שחקנית חדשה' : 'Add Target'}
          </button>
        </div>
      </div>

      {/* KPI Summary Strip + View Switcher */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 flex-1">
          {[
            { label: isHe ? 'מועמדות' : 'Targets', val: stats.count, cls: 'text-slate-900 dark:text-white' },
            { label: isHe ? 'ממוצע OVR' : 'Avg OVR', val: stats.avgOvr || '—', cls: 'text-sky-600 dark:text-sky-400' },
            { label: isHe ? 'ממוצע POT' : 'Avg POT', val: stats.avgPot || '—', cls: 'text-amber-600 dark:text-amber-400' },
            { label: isHe ? 'מעל ממוצע IL' : 'Above IL Avg', val: stats.aboveIL, cls: 'text-emerald-600 dark:text-emerald-400' },
            { label: isHe ? 'פוטנציאל +10' : 'Upside +10', val: stats.highUpside, cls: 'text-emerald-600 dark:text-emerald-400' },
            { label: isHe ? 'דרכון EU' : 'EU Passport', val: stats.euCount, cls: 'text-slate-900 dark:text-white' },
          ].map(k => (
            <div
              key={k.label}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2.5"
            >
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400 truncate">
                {k.label}
              </div>
              <div className={`font-mono text-lg font-extrabold leading-tight mt-0.5 ${k.cls}`}>
                {k.val}
              </div>
            </div>
          ))}
        </div>

        {/* 4-Way View Switcher */}
        <div className="inline-flex flex-wrap rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 shrink-0 self-start xl:self-auto">
          {(
            [
              { id: 'split', en: 'Shortlist & Dossier', he: 'רשימה ותיק', icon: LayoutList },
              { id: 'discover', en: 'Search FMInside', he: 'חיפוש ב-FMInside', icon: Globe },
              { id: 'compare', en: 'Compare Lab', he: 'מעבדת השוואה', icon: GitCompareArrows },
              { id: 'pitch', en: 'Pitch Map', he: 'מפת מערך', icon: MapIcon },
            ] as Array<{ id: ViewMode; en: string; he: string; icon: React.ComponentType<{ className?: string }> }>
          ).map(tab => {
            const Icon = tab.icon;
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-emerald-600'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="whitespace-nowrap">{isHe ? tab.he : tab.en}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live FMInside Web Discovery Mode (works even with empty shortlist) */}
      {viewMode === 'discover' ? (
        <FMInsideSearchPanel
          benchmarks={benchmarks}
          existingTargets={targets}
          onSaveTarget={onSaveTarget}
          onOpenPasteModal={() => {
            setTargetToEdit(null);
            setIsImportModalOpen(true);
          }}
          language={language}
        />
      ) : targets.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <ClipboardPaste className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {isHe ? 'עדיין אין שחקניות ברשימת הסקאוטינג' : 'Your Female Scouting shortlist is empty'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isHe
                ? 'הדביקי נתונים מ-FMInside (1–100) או מ-FM (1–20), העלי קובץ CSV, או טעני שחקניות לדוגמה כדי לבדוק את ההשוואה לליגת העל.'
                : 'Paste ratings from FMInside (1–100) or classic FM (1–20), import a CSV, or load sample targets to test Israeli league comparisons.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setViewMode('discover')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-bold"
            >
              <Globe className="w-3.5 h-3.5" />
              {isHe ? 'חפש שחקניות ב-FMInside' : 'Search FMInside Live'}
            </button>
            <button
              type="button"
              onClick={() => {
                setTargetToEdit(null);
                setIsImportModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              {isHe ? 'הדבק מ-FMInside' : 'Paste from FMInside'}
            </button>
            <button
              type="button"
              onClick={() => onSaveBatchTargets(buildSampleFemaleScouts())}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              {isHe ? 'טען 4 שחקניות לדוגמה' : 'Load 4 Sample Targets'}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Filter Bar */}
          {viewMode === 'split' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder={isHe ? 'חיפוש לפי שם, מועדון, ליגה...' : 'Search name, club, league...'}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 ps-8 pe-3 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 text-[11px] font-bold">
                {(['ALL', 'GK', 'DEF', 'MID', 'FWD'] as Array<'ALL' | ScoutPositionGroup>).map(g => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setPosGroup(g)}
                    className={`px-2.5 py-1 rounded-md transition-colors ${
                      posGroup === g
                        ? 'bg-slate-900 text-white dark:bg-emerald-600'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>

              <select
                value={regionFilter}
                onChange={e => setRegionFilter(e.target.value as ScoutRegionKey)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {SCOUT_REGIONS.map(opt => (
                  <option key={opt.key} value={opt.key}>
                    {isHe ? opt.labelHe : opt.labelEn}
                  </option>
                ))}
              </select>

              <select
                value={ageBand}
                onChange={e => setAgeBand(e.target.value as any)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <option value="ALL">{isHe ? 'כל הגילאים' : 'All Ages'}</option>
                <option value="U19">U19</option>
                <option value="20-23">20–23</option>
                <option value="24+">24+</option>
              </select>

              <button
                type="button"
                onClick={() => setEuOnly(prev => !prev)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  euOnly
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                EU Only
              </button>

              <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-500">
                <span>OVR≥{minOvr}</span>
                <input
                  type="range"
                  min={40}
                  max={85}
                  step={1}
                  value={minOvr}
                  onChange={e => setMinOvr(Number(e.target.value))}
                  className="w-16 accent-emerald-600"
                />
              </div>

              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value as SortKey)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <option value="ovr">{isHe ? 'מיון: OVR' : 'Sort: OVR'}</option>
                <option value="ilDelta">{isHe ? 'מיון: פער מול IL' : 'Sort: IL Gap'}</option>
                <option value="pot">{isHe ? 'מיון: POT' : 'Sort: POT'}</option>
                <option value="upside">{isHe ? 'מיון: פוטנציאל' : 'Sort: Upside'}</option>
                <option value="age">{isHe ? 'מיון: גיל' : 'Sort: Age'}</option>
              </select>
            </div>
          )}

          {/* OPTION 1: SPLIT SHORTLIST + DOCKED #0F172A DOSSIER CONSOLE */}
          {viewMode === 'split' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Shortlist */}
              <div className="lg:col-span-7 space-y-2">
                {filteredTargets.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
                    {isHe ? 'אין שחקניות התואמות לסינון הנוכחי.' : 'No targets match the current filters.'}
                  </div>
                ) : (
                  filteredTargets.map(target => {
                    const isSelected = target.id === selectedId;
                    const ovrTier = getRatingTier(target.ovr);
                    const potTier = getRatingTier(target.pot);
                    const upside = Math.max(0, target.pot - target.ovr);
                    const isGK = getShortPositionCode(target.position) === 'GK';
                    const pillars = getPillarAverages(target.attributes, isGK);
                    const ilMode = ilCompareMode === 'top3' ? 'top3' : 'avg';
                    const ilComp = compareToIsraeliLeague(target, benchmarks, ilMode);

                    return (
                      <button
                        key={target.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(target.id);
                          if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                            setMobileDrawerOpen(true);
                          }
                        }}
                        className={`w-full text-start rounded-xl border p-3.5 transition-all flex flex-col sm:flex-row sm:items-center gap-3 ${
                          isSelected
                            ? 'bg-slate-900/5 dark:bg-slate-800/80 border-emerald-500/70'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        {/* OVR & POT Rating Squares */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className={`w-10 h-10 rounded-lg border flex flex-col items-center justify-center font-mono ${ovrTier.boxClass}`}>
                            <span className="text-sm font-extrabold leading-none">{target.ovr}</span>
                            <span className="text-[8px] font-bold opacity-75">OVR</span>
                          </div>
                          <div className={`w-10 h-10 rounded-lg border flex flex-col items-center justify-center font-mono ${potTier.boxClass}`}>
                            <span className="text-sm font-extrabold leading-none">{target.pot}</span>
                            <span className="text-[8px] font-bold opacity-75">POT</span>
                          </div>
                        </div>

                        {/* Player Core Metadata */}
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {target.name}
                            </span>
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {getShortPositionCode(target.position)}
                            </span>
                            {target.euPassport && (
                              <span className="font-mono text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                EU
                              </span>
                            )}
                            {target.decisionTag === 'Top Priority' && (
                              <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                ★ {isHe ? 'עדיפות' : 'Top'}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
                            <ClubCrestBadge clubName={target.currentClub} sizeClass="w-3.5 h-3.5" />
                            <span className="truncate">{target.currentClub}</span>
                            <span>·</span>
                            <span className="font-mono">{target.age}</span>
                            <span>·</span>
                            <span>{target.nationality}</span>
                            <span>·</span>
                            <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                              +{upside}
                            </span>
                          </div>
                        </div>

                        {/* Pillar Micro-Bars + IL Position Delta */}
                        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800 pt-2 sm:pt-0">
                          <div className="flex items-center gap-2 text-[10px] font-mono">
                            {[
                              { k: 'T', v: pillars.technical, c: 'bg-emerald-500' },
                              { k: 'M', v: pillars.mental, c: 'bg-sky-500' },
                              { k: 'P', v: pillars.physical, c: 'bg-amber-500' },
                            ].map(bar => (
                              <div key={bar.k} className="w-8">
                                <div className="flex justify-between text-slate-500 dark:text-slate-400">
                                  <span>{bar.k}</span>
                                  <span className="font-bold text-slate-800 dark:text-slate-200">{bar.v}</span>
                                </div>
                                <div className="h-1 rounded-full bg-slate-100 dark:bg-slate-800 mt-0.5 overflow-hidden">
                                  <div className={`h-full rounded-full ${bar.c}`} style={{ width: `${bar.v}%` }} />
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="text-end min-w-[68px]">
                            <div
                              className={`font-mono text-sm font-extrabold leading-none ${
                                ilComp.ovrDelta >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {ilComp.ovrDelta >= 0 ? `+${ilComp.ovrDelta}` : ilComp.ovrDelta} IL
                            </div>
                            <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                              {ilMode === 'top3' ? 'T3' : 'Avg'} {ilComp.referenceOvr}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Right Sticky #0F172A Dossier Console (Desktop) */}
              <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-20">
                {selectedTarget && renderDossierConsole(selectedTarget, false)}
              </div>
            </div>
          )}

          {/* OPTION 2: COMPARE LAB (Player vs IL League OR Player vs Player) */}
          {viewMode === 'compare' && compareA && compareData && (
            <div className="space-y-5">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-emerald-600 dark:text-emerald-400 mb-1.5">
                    {isHe ? 'שחקנית א׳' : 'Target A'}
                  </label>
                  <select
                    value={compareA.id}
                    onChange={e => setCompareAId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    {targets.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.name} · {getShortPositionCode(t.position)} · OVR {t.ovr} / POT {t.pot}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-amber-600 dark:text-amber-400 mb-1.5">
                    {isHe ? 'השווה מול (ליגת העל או שחקנית ב׳)' : 'Compare Against (IL League or Target B)'}
                  </label>
                  <select
                    value={compareBMode}
                    onChange={e => setCompareBMode(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    <option value="il_avg">
                      {isHe
                        ? `IL הרכב: חולון / רעננה / הפ׳ ת״א (${getShortPositionCode(compareA.position)})`
                        : `IL Starters: Holon / Ra'anana / H. TA (${getShortPositionCode(compareA.position)})`}
                    </option>
                    <option value="il_top3">
                      {isHe
                        ? `IL צמרת: ק״ג / ירושלים / אס״א ת״א (${getShortPositionCode(compareA.position)})`
                        : `IL Top-3: Kiryat Gat / H. Jer / ASA TA (${getShortPositionCode(compareA.position)})`}
                    </option>
                    {targets
                      .filter(t => t.id !== compareA.id)
                      .map(t => (
                        <option key={t.id} value={t.id}>
                          {t.name} · {getShortPositionCode(t.position)} · OVR {t.ovr} / POT {t.pot}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-5 bg-[#0F172A] rounded-2xl border border-slate-800 p-5 flex flex-col items-center justify-center">
                  <FMInsideRadarChart
                    primaryValues={compareData.aRadar}
                    primaryLabel={`${compareA.name} (${compareA.ovr})`}
                    primaryColor="#10B981"
                    primaryFill="rgba(16, 185, 129, 0.25)"
                    overlayValues={compareData.bRadar}
                    overlayLabel={compareData.bLabel}
                    overlayColor={compareData.isIL ? '#F59E0B' : '#38BDF8'}
                    overlayFill={compareData.isIL ? 'rgba(245, 158, 11, 0.14)' : 'rgba(56, 189, 248, 0.20)'}
                    overlayDashed={compareData.isIL}
                    darkSurface={true}
                    size={296}
                    language={language}
                  />
                </div>

                <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
                  <div className="grid grid-cols-3 text-center pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 truncate">
                        {compareA.name}
                      </div>
                      <div className="font-mono text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                        {compareA.ovr}
                      </div>
                    </div>
                    <div className="flex flex-col items-center justify-center">
                      <span className="text-[10px] font-bold uppercase text-slate-400">OVR Gap</span>
                      <span
                        className={`font-mono text-lg font-extrabold ${
                          compareA.ovr - compareData.bOvr >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {compareA.ovr - compareData.bOvr >= 0
                          ? `+${compareA.ovr - compareData.bOvr}`
                          : compareA.ovr - compareData.bOvr}
                      </span>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-amber-600 dark:text-amber-400 truncate">
                        {compareData.bLabel}
                      </div>
                      <div className="font-mono text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                        {compareData.bOvr}
                      </div>
                    </div>
                  </div>

                  {/* Axis-by-Axis Breakdown */}
                  <div className="space-y-2.5">
                    {RADAR_AXES.map(axis => {
                      const aVal = Math.round(compareData.aRadar[axis.key]);
                      const bVal = Math.round(compareData.bRadar[axis.key]);
                      const diff = aVal - bVal;
                      return (
                        <div key={axis.key} className="grid grid-cols-12 items-center gap-2 text-xs">
                          <span className="col-span-2 font-mono font-bold text-end text-emerald-600 dark:text-emerald-400">
                            {aVal}
                          </span>
                          <div className="col-span-8 flex flex-col gap-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">
                                {isHe ? axis.labelHe : axis.labelEn}
                              </span>
                              <span
                                className={`font-mono font-bold ${
                                  diff >= 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {diff >= 0 ? `+${diff}` : diff}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-1 h-1.5">
                              <div className="bg-slate-100 dark:bg-slate-800 rounded-full flex justify-end overflow-hidden">
                                <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${aVal}%` }} />
                              </div>
                              <div className="bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${compareData.isIL ? 'bg-amber-500' : 'bg-sky-500'}`}
                                  style={{ width: `${bVal}%` }}
                                />
                              </div>
                            </div>
                          </div>
                          <span className="col-span-2 font-mono font-bold text-start text-slate-600 dark:text-slate-300">
                            {bVal}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* OPTION 3: PITCH MAP VIEW */}
          {viewMode === 'pitch' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0F172A] p-4 sm:p-6">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    {isHe ? 'מפת מערך 4-3-3 · שחקניות מובילות לכל עמדה' : '4-3-3 Shortlist Map · Top Target per Slot'}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    {isHe ? 'לחצי על שחקנית לפתיחת תיק' : 'Click node to inspect'}
                  </span>
                </div>
                <div className="relative w-full aspect-[4/4.6] max-w-[520px] mx-auto rounded-xl bg-emerald-950/60 border border-emerald-500/30 overflow-hidden">
                  {/* Minimal pitch lines */}
                  <div className="absolute inset-x-0 top-1/2 h-px bg-emerald-400/20" />
                  <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border border-emerald-400/20" />
                  <div className="absolute left-1/2 top-0 -translate-x-1/2 w-44 h-16 border-b border-x border-emerald-400/20" />
                  <div className="absolute left-1/2 bottom-0 -translate-x-1/2 w-44 h-16 border-t border-x border-emerald-400/20" />

                  {(() => {
                    const usedIds = new Set<string>();
                    return PITCH_SLOTS.map((slot, idx) => {
                      const match = targets
                        .filter(t => !usedIds.has(t.id) && slot.matchCodes.includes(getShortPositionCode(t.position)))
                        .sort((a, b) => b.ovr - a.ovr)[0];
                      if (match) usedIds.add(match.id);
                      const ilDelta = match
                        ? compareToIsraeliLeague(match, benchmarks, 'avg').ovrDelta
                        : null;

                      return (
                        <div
                          key={`${slot.code}-${idx}`}
                          className="absolute -translate-x-1/2 -translate-y-1/2 text-center"
                          style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                        >
                          {match ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedId(match.id);
                                if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                                  setMobileDrawerOpen(true);
                                }
                              }}
                              className={`group flex flex-col items-center focus:outline-none`}
                            >
                              <div
                                className={`w-10 h-10 rounded-full flex items-center justify-center font-mono text-xs font-extrabold border-2 transition-transform group-hover:scale-110 ${
                                  selectedId === match.id
                                    ? 'bg-emerald-500 text-slate-950 border-white'
                                    : 'bg-slate-900 text-white border-emerald-400/80'
                                }`}
                              >
                                {match.ovr}
                              </div>
                              <div className="mt-1 px-1.5 py-0.5 rounded bg-slate-950/90 border border-slate-700 text-[10px] font-semibold text-white whitespace-nowrap max-w-[100px] truncate">
                                {match.name.split(' ')[0]}
                                {ilDelta !== null && (
                                  <span
                                    className={`ms-1 font-mono ${
                                      ilDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                    }`}
                                  >
                                    {ilDelta >= 0 ? `+${ilDelta}` : ilDelta}
                                  </span>
                                )}
                              </div>
                            </button>
                          ) : (
                            <div className="w-8 h-8 rounded-full border border-dashed border-emerald-400/35 bg-slate-950/40 flex items-center justify-center text-[9px] font-mono text-emerald-300/60">
                              {slot.code}
                            </div>
                          )}
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              <div className="hidden lg:block lg:col-span-5">
                {selectedTarget && renderDossierConsole(selectedTarget, false)}
              </div>
            </div>
          )}

          {/* Mobile Dossier Slide-Over Drawer */}
          {mobileDrawerOpen && selectedTarget && (
            <div className="fixed inset-0 z-50 lg:hidden flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-xs p-2 sm:p-4">
              <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl">
                {renderDossierConsole(selectedTarget, true)}
              </div>
            </div>
          )}
        </>
      )}

      {/* Import / Edit Modal */}
      <FMInsideImportModal
        isOpen={isImportModalOpen}
        onClose={() => {
          setIsImportModalOpen(false);
          setTargetToEdit(null);
        }}
        onSaveSingle={onSaveTarget}
        onSaveBatch={onSaveBatchTargets}
        targetToEdit={targetToEdit}
        language={language}
      />

      {/* Israeli League Benchmark Calibration Modal */}
      <IsraeliBenchmarkModal
        isOpen={isBenchmarkModalOpen}
        onClose={() => setIsBenchmarkModalOpen(false)}
        benchmarks={benchmarks}
        onSave={handleSaveBenchmarks}
        language={language}
        initialPositionKey={benchmarkModalPos}
      />
    </div>
  );
};
