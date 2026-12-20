import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  RotateCcw,
  ExternalLink,
  Calculator,
  SlidersHorizontal,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  BenchmarkPositionKey,
  IsraeliPositionBenchmark,
  Language,
} from '../types/player';
import {
  applyCohortAveragesToBenchmarks,
  BENCHMARK_POSITION_KEYS,
  clampRating,
  DEFAULT_ISRAELI_BENCHMARKS,
  IL_CLUB_COHORTS,
  parseClubSquadRatings,
  RADAR_AXES,
} from '../utils/fmInsideScouting';

interface IsraeliBenchmarkModalProps {
  isOpen: boolean;
  onClose: () => void;
  benchmarks: Record<BenchmarkPositionKey, IsraeliPositionBenchmark>;
  onSave: (next: Record<BenchmarkPositionKey, IsraeliPositionBenchmark>) => void;
  language: Language;
  initialPositionKey?: BenchmarkPositionKey;
}

type ModalTab = 'clubs' | 'manual';

export const IsraeliBenchmarkModal: React.FC<IsraeliBenchmarkModalProps> = ({
  isOpen,
  onClose,
  benchmarks,
  onSave,
  language,
  initialPositionKey = 'CM',
}) => {
  const isHe = language === 'he';
  const [draft, setDraft] = useState<Record<BenchmarkPositionKey, IsraeliPositionBenchmark>>(benchmarks);
  const [selectedPos, setSelectedPos] = useState<BenchmarkPositionKey>(initialPositionKey);
  const [activeTab, setActiveTab] = useState<ModalTab>('manual');

  // 6-club cohort importer state
  const [top3Paste, setTop3Paste] = useState('');
  const [avgPaste, setAvgPaste] = useState('');
  const [top3Scale, setTop3Scale] = useState<'auto' | '1-100' | '1-20'>('auto');
  const [avgScale, setAvgScale] = useState<'auto' | '1-100' | '1-20'>('auto');
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(JSON.parse(JSON.stringify(benchmarks)));
      setSelectedPos(initialPositionKey);
      setAppliedNotice(null);
    }
  }, [isOpen, benchmarks, initialPositionKey]);

  const parsedTop3 = useMemo(
    () => parseClubSquadRatings(top3Paste, top3Scale),
    [top3Paste, top3Scale]
  );
  const parsedAvg = useMemo(
    () => parseClubSquadRatings(avgPaste, avgScale),
    [avgPaste, avgScale]
  );

  if (!isOpen) return null;

  const current = draft[selectedPos];
  const top3Cohort = IL_CLUB_COHORTS.top3;
  const avgCohort = IL_CLUB_COHORTS.avg;

  const updateCurrent = (patch: Partial<IsraeliPositionBenchmark>) => {
    setDraft(prev => ({
      ...prev,
      [selectedPos]: {
        ...prev[selectedPos],
        ...patch,
      },
    }));
  };

  const updateRadar = (tier: 'avgRadar' | 'top3Radar', key: keyof IsraeliPositionBenchmark['avgRadar'], val: number) => {
    setDraft(prev => ({
      ...prev,
      [selectedPos]: {
        ...prev[selectedPos],
        [tier]: {
          ...prev[selectedPos][tier],
          [key]: clampRating(val),
        },
      },
    }));
  };

  const shiftAllForPos = (tier: 'avg' | 'top3', newOvr: number) => {
    const base = tier === 'avg' ? current.avgOvr : current.top3Ovr;
    const delta = newOvr - base;
    if (tier === 'avg') {
      const nextRadar = { ...current.avgRadar };
      for (const a of RADAR_AXES) nextRadar[a.key] = clampRating(nextRadar[a.key] + delta);
      updateCurrent({
        avgOvr: clampRating(newOvr),
        avgTechnical: clampRating(current.avgTechnical + delta),
        avgMental: clampRating(current.avgMental + delta),
        avgPhysical: clampRating(current.avgPhysical + delta),
        avgRadar: nextRadar,
      });
    } else {
      const nextRadar = { ...current.top3Radar };
      for (const a of RADAR_AXES) nextRadar[a.key] = clampRating(nextRadar[a.key] + delta);
      updateCurrent({
        top3Ovr: clampRating(newOvr),
        top3Technical: clampRating(current.top3Technical + delta),
        top3Mental: clampRating(current.top3Mental + delta),
        top3Physical: clampRating(current.top3Physical + delta),
        top3Radar: nextRadar,
      });
    }
  };

  const handleApplyCohort = (tier: 'top3' | 'avg') => {
    const parsed = tier === 'top3' ? parsedTop3 : parsedAvg;
    const matchedKeys = BENCHMARK_POSITION_KEYS.filter(k => Boolean(parsed.byPosition[k]));
    if (matchedKeys.length === 0) return;
    setDraft(prev => applyCohortAveragesToBenchmarks(prev, tier, parsed.byPosition));
    setSelectedPos(matchedKeys[0]);
    const cohortLabel =
      tier === 'top3'
        ? isHe
          ? top3Cohort.shortClubsHe
          : top3Cohort.shortClubsEn
        : isHe
        ? avgCohort.shortClubsHe
        : avgCohort.shortClubsEn;
    setAppliedNotice(
      isHe
        ? `עודכנו ${matchedKeys.length} עמדות (${matchedKeys.join(', ')}) מתוך ${parsed.rows.length} שחקניות · ${cohortLabel}`
        : `Updated ${matchedKeys.length} position(s) (${matchedKeys.join(', ')}) from ${parsed.rows.length} players · ${cohortLabel}`
    );
  };

  const renderCohortCard = (
    tier: 'top3' | 'avg',
    pasteValue: string,
    setPasteValue: (v: string) => void,
    scaleMode: 'auto' | '1-100' | '1-20',
    setScaleMode: (v: 'auto' | '1-100' | '1-20') => void,
    parsed: ReturnType<typeof parseClubSquadRatings>
  ) => {
    const cohort = IL_CLUB_COHORTS[tier];
    const isTop = tier === 'top3';
    const matchedPosKeys = BENCHMARK_POSITION_KEYS.filter(k => Boolean(parsed.byPosition[k]));

    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full ${isTop ? 'bg-sky-500' : 'bg-amber-500'}`}
              />
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                {isHe ? cohort.titleHe : cohort.titleEn}
              </h4>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isHe ? cohort.subtitleHe : cohort.subtitleEn}
            </p>
          </div>
          <span
            className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
              isTop
                ? 'border-sky-400/50 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                : 'border-amber-400/50 bg-amber-500/10 text-amber-700 dark:text-amber-300'
            }`}
          >
            {isTop ? 'Top-3 Slot' : 'Starters Slot'}
          </span>
        </div>

        {/* Direct Club Lookup Links */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {cohort.clubs.map(club => (
            <div
              key={club.id}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 space-y-1.5"
            >
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                {isHe ? club.nameHe : club.nameEn}
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] font-semibold">
                <a
                  href={club.sortitoutsiUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  sortitoutsi <ExternalLink className="w-2.5 h-2.5" />
                </a>
                <a
                  href={club.fminsideGoogleUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 text-sky-600 dark:text-sky-400 hover:underline"
                >
                  FMInside <ExternalLink className="w-2.5 h-2.5" />
                </a>
                <a
                  href={club.googleUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 text-slate-500 dark:text-slate-400 hover:underline"
                >
                  Web <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
            </div>
          ))}
        </div>

        {/* Scale Control + Paste Input */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <label className="font-semibold text-slate-700 dark:text-slate-200">
              {isHe
                ? 'הדביקי רשימת שחקניות (שורה לכל שחקנית: שם, עמדה, ציון):'
                : 'Paste squad players (one per line: Name, Position, Rating):'}
            </label>
            <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 p-0.5 text-[10px] font-mono">
              {(['auto', '1-100', '1-20'] as const).map(opt => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setScaleMode(opt)}
                  className={`px-2 py-0.5 rounded transition-colors ${
                    scaleMode === opt
                      ? 'bg-slate-900 text-white dark:bg-slate-200 dark:text-slate-950 font-bold'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                  }`}
                >
                  {opt === 'auto' ? 'Auto' : opt}
                </button>
              ))}
            </div>
          </div>
          <textarea
            rows={4}
            value={pasteValue}
            onChange={e => setPasteValue(e.target.value)}
            dir="ltr"
            placeholder={
              isTop
                ? 'Example:\nNoa Levi, CM, 66\nMaya Cohen, ST, 69\nTamar Mizrahi, CB, 13'
                : 'Example:\nYael Sharon, GK, 57\nRoni Ben-Ari, LB, 56\nShira Katz, ST, 12'
            }
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              {parsed.rows.length > 0 ? (
                <>
                  {isHe
                    ? `זוהו ${parsed.rows.length} שחקניות · סקאלה: ${parsed.detectedScale}${parsed.detectedScale === '1-20' ? ' (הומר ×5)' : ''}`
                    : `Detected ${parsed.rows.length} player(s) · Scale: ${parsed.detectedScale}${parsed.detectedScale === '1-20' ? ' (scaled ×5)' : ''}`}
                  {parsed.unmatchedCount > 0 && (
                    <span className="text-amber-600 dark:text-amber-400 ms-2">
                      ({parsed.unmatchedCount} {isHe ? 'שורות לא זוהו' : 'skipped'})
                    </span>
                  )}
                </>
              ) : isHe ? (
                'תומך בהדבקה מ-sortitoutsi / FM / אקסל (עמדות: GK, CB, LB/RB, DM, CM, AM, LW/RW, ST).'
              ) : (
                'Supports pasting from sortitoutsi / FM / Excel (positions: GK, CB, LB/RB, DM, CM, AM, LW/RW, ST).'
              )}
            </span>

            {matchedPosKeys.length > 0 && (
              <button
                type="button"
                onClick={() => handleApplyCohort(tier)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  isTop
                    ? 'bg-sky-600 hover:bg-sky-500 text-white'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                {isHe ? 'חשב והחל ממוצעים' : 'Apply Club Averages'}
              </button>
            )}
          </div>
        </div>

        {/* Calculated Per-Position Averages Preview */}
        {matchedPosKeys.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            {matchedPosKeys.map(posKey => {
              const stat = parsed.byPosition[posKey]!;
              const prevVal = isTop ? draft[posKey].top3Ovr : draft[posKey].avgOvr;
              const delta = stat.avgOvr - prevVal;
              return (
                <div
                  key={posKey}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-2"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="font-bold text-slate-700 dark:text-slate-200">{posKey}</span>
                    <span className="text-slate-400">n={stat.count}</span>
                  </div>
                  <div className="flex items-baseline justify-between mt-0.5 font-mono">
                    <span
                      className={`text-base font-extrabold ${
                        isTop
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {stat.avgOvr}
                    </span>
                    <span
                      className={`text-[10px] font-bold ${
                        delta === 0
                          ? 'text-slate-400'
                          : delta > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {delta === 0 ? `=${prevVal}` : delta > 0 ? `+${delta}` : delta}
                    </span>
                  </div>
                  <div className="text-[9px] font-mono text-slate-400 mt-0.5">
                    {stat.minOvr}–{stat.maxOvr}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-xs">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
              {isHe ? 'ממוצעי ליגת העל לנשים (ישראל)' : "Israeli Women's Premier League Benchmarks"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isHe
                ? 'טופ-3: מ.ס. קריית גת / ה. ירושלים / אס״א ת״א · הרכב: מ. חולון / ה. רעננה / ה. ת״א'
                : "Top-3: M.S. Kiryat Gat / H. Jerusalem / ASA TA · Starters: M. Holon / H. Ra'anana / H. Tel Aviv"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50 dark:bg-slate-950/40">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('manual')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors ${
                activeTab === 'manual'
                  ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {isHe ? 'כיול לפי עמדה' : 'Position Calibration'}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('clubs')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors ${
                activeTab === 'clubs'
                  ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              {isHe ? 'חישוב מ-6 קבוצות ליגת העל' : 'Compute from 6 IL Clubs'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setDraft(JSON.parse(JSON.stringify(DEFAULT_ISRAELI_BENCHMARKS)));
              setAppliedNotice(null);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {isHe ? 'אפס לברירת מחדל' : 'Reset Defaults'}
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Honest FMInside Data Availability Banner */}
          <div className="rounded-xl border border-amber-300/60 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 text-xs text-slate-700 dark:text-slate-200 flex items-start gap-2.5 leading-relaxed">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold text-amber-800 dark:text-amber-300">
                {isHe
                  ? 'סטטוס נתוני FMInside עבור 6 קבוצות הנשים הישראליות'
                  : 'FMInside Coverage Note for the 6 Israeli Clubs'}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                {isHe
                  ? 'באתר fminside.net לא קיימים דפים מאונדקסים לקבוצות הנשים של מ.ס. קריית גת, הפועל ירושלים, אס״א ת״א, מכבי חולון, הפועל רעננה או הפועל ת״א — ולכן לא הוזנו מספרים בדויים. ניתן להיעזר בקישורים ל-sortitoutsi (שם הקבוצות מופיעות בעדכוני קהילה של FM) ולהדביק כאן את הציונים האמיתיים לחישוב ממוצע מדויק לכל עמדה.'
                  : 'fminside.net does not index women’s squads for M.S. Kiryat Gat, Hapoel Jerusalem, Maccabi ASA Tel Aviv, Maccabi Holon, Hapoel Ra’anana, or Hapoel Tel Aviv, so no fabricated ratings were inserted. Use the sortitoutsi / web links inside "Compute from 6 IL Clubs" to paste real player ratings (1–100 or 1–20) and auto-calculate exact position averages.'}
              </p>
            </div>
          </div>

          {appliedNotice && (
            <div className="rounded-xl border border-emerald-400/50 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {appliedNotice}
              </span>
              <span className="text-[10px] font-mono opacity-80">
                {isHe ? 'לחצי שמור למטה' : 'Click Save below'}
              </span>
            </div>
          )}

          {activeTab === 'clubs' ? (
            <div className="space-y-4">
              {renderCohortCard('top3', top3Paste, setTop3Paste, top3Scale, setTop3Scale, parsedTop3)}
              {renderCohortCard('avg', avgPaste, setAvgPaste, avgScale, setAvgScale, parsedAvg)}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Position Selector Pills */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {BENCHMARK_POSITION_KEYS.map(key => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedPos(key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-colors ${
                        selectedPos === key
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {key}
                    </button>
                  ))}
                </div>
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {isHe ? current.labelHe : current.labelEn}
                </span>
              </div>

              {/* OVR Quick Shift */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        {isHe ? avgCohort.titleHe : avgCohort.titleEn}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {isHe ? avgCohort.shortClubsHe : avgCohort.shortClubsEn}
                      </div>
                    </div>
                    <span className="font-mono text-sm font-extrabold text-amber-600 dark:text-amber-400">
                      {current.avgOvr}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={35}
                    max={85}
                    value={current.avgOvr}
                    onChange={e => shiftAllForPos('avg', Number(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                  <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
                    <div className="text-center">
                      <div className="text-slate-400">TEC</div>
                      <div className="font-bold text-slate-900 dark:text-white">{current.avgTechnical}</div>
                    </div>
                    <div className="text-center">
                      <div className="text-slate-400">MEN</div>
                      <div className="font-bold text-slate-900 dark:text-white">{current.avgMental}</div>
                    </div>
                    <div className="text-center">
                      <div className="text-slate-400">PHY</div>
                      <div className="font-bold text-slate-900 dark:text-white">{current.avgPhysical}</div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        {isHe ? top3Cohort.titleHe : top3Cohort.titleEn}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {isHe ? top3Cohort.shortClubsHe : top3Cohort.shortClubsEn}
                      </div>
                    </div>
                    <span className="font-mono text-sm font-extrabold text-sky-600 dark:text-sky-400">
                      {current.top3Ovr}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={92}
                    value={current.top3Ovr}
                    onChange={e => shiftAllForPos('top3', Number(e.target.value))}
                    className="w-full accent-sky-500"
                  />
                  <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
                    <div className="text-center">
                      <div className="text-slate-400">TEC</div>
                      <div className="font-bold text-slate-900 dark:text-white">{current.top3Technical}</div>
                    </div>
                    <div className="text-center">
                      <div className="text-slate-400">MEN</div>
                      <div className="font-bold text-slate-900 dark:text-white">{current.top3Mental}</div>
                    </div>
                    <div className="text-center">
                      <div className="text-slate-400">PHY</div>
                      <div className="font-bold text-slate-900 dark:text-white">{current.top3Physical}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 8-Axis Fine Tuning */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 grid grid-cols-3 text-[11px] font-bold text-slate-500 uppercase">
                  <span>{isHe ? 'ציר רדאר' : 'Radar Axis'}</span>
                  <span className="text-center">{isHe ? 'הרכב (חולון/רעננה/הפ׳ ת״א)' : 'IL Starters'}</span>
                  <span className="text-center">{isHe ? 'צמרת (ק״ג/יר׳/אס״א)' : 'IL Top-3'}</span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {RADAR_AXES.map(axis => (
                    <div key={axis.key} className="px-4 py-2 grid grid-cols-3 items-center gap-3 text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {isHe ? axis.labelHe : axis.labelEn}
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={current.avgRadar[axis.key]}
                        onChange={e => updateRadar('avgRadar', axis.key, Number(e.target.value))}
                        className="mx-auto w-16 text-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 py-1 font-mono font-bold text-amber-600 dark:text-amber-400"
                      />
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={current.top3Radar[axis.key]}
                        onChange={e => updateRadar('top3Radar', axis.key, Number(e.target.value))}
                        className="mx-auto w-16 text-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 py-1 font-mono font-bold text-sky-600 dark:text-sky-400"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 bg-slate-50/70 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            {isHe ? 'ביטול' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="px-5 py-2 rounded-lg bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 text-xs font-bold hover:opacity-90"
          >
            {isHe ? 'שמור מדדי ייחוס' : 'Save Benchmarks'}
          </button>
        </div>
      </div>
    </div>
  );
};
