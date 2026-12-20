import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  ClipboardPaste,
  SlidersHorizontal,
  Upload,
  CheckCircle2,
  Sparkles,
  FileSpreadsheet,
} from 'lucide-react';
import {
  FemaleScoutTarget,
  FMInsideAttributes,
  Language,
  PlayerPosition,
  ScoutDecisionTag,
} from '../types/player';
import {
  clampRating,
  createDefaultAttributes,
  getPillarAverages,
  getRatingTier,
  getShortPositionCode,
  normalizePlayerPosition,
  parseFMInsideCsv,
  parseFMInsideText,
} from '../utils/fmInsideScouting';

interface FMInsideImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveSingle: (target: FemaleScoutTarget) => void;
  onSaveBatch: (targets: FemaleScoutTarget[]) => void;
  targetToEdit?: FemaleScoutTarget | null;
  language: Language;
}

const POSITION_OPTIONS: PlayerPosition[] = [
  'Goalkeeper (GK)',
  'Centre-Back (CB)',
  'Left-Back (LB)',
  'Right-Back (RB)',
  'Defensive Midfield (CDM)',
  'Central Midfield (CM)',
  'Attacking Midfield (CAM)',
  'Left Winger (LW)',
  'Right Winger (RW)',
  'Striker (ST)',
];

const DECISION_OPTIONS: Array<{ value: ScoutDecisionTag; en: string; he: string }> = [
  { value: 'Top Priority', en: 'Top Priority', he: 'עדיפות עליונה' },
  { value: 'Shortlisted', en: 'Shortlisted', he: 'ברשימה הקצרה' },
  { value: 'Monitor', en: 'Monitor', he: 'במעקב' },
  { value: 'Pass', en: 'Pass', he: 'לא רלוונטי' },
  { value: 'Promoted', en: 'Promoted', he: 'הועבר לגיוס/עסקאות' },
];

const ATTR_GROUPS: Array<{
  titleEn: string;
  titleHe: string;
  fields: Array<{ key: keyof FMInsideAttributes; en: string; he: string }>;
}> = [
  {
    titleEn: 'Technical (1–100)',
    titleHe: 'טכני (1–100)',
    fields: [
      { key: 'passing', en: 'Passing', he: 'מסירה' },
      { key: 'firstTouch', en: 'First Touch', he: 'נגיעה ראשונה' },
      { key: 'dribbling', en: 'Dribbling', he: 'כדרור' },
      { key: 'finishing', en: 'Finishing', he: 'סיומת' },
      { key: 'crossing', en: 'Crossing', he: 'הגבהות' },
      { key: 'tackling', en: 'Tackling', he: 'תיקול' },
      { key: 'marking', en: 'Marking', he: 'שמירה' },
      { key: 'technique', en: 'Technique', he: 'טכניקה' },
    ],
  },
  {
    titleEn: 'Mental (1–100)',
    titleHe: 'מנטלי (1–100)',
    fields: [
      { key: 'decisions', en: 'Decisions', he: 'קבלת החלטות' },
      { key: 'vision', en: 'Vision', he: 'ראיית משחק' },
      { key: 'composure', en: 'Composure', he: 'קור רוח' },
      { key: 'workRate', en: 'Work Rate', he: 'השקעה' },
      { key: 'positioning', en: 'Positioning', he: 'מיקום הגנתי' },
      { key: 'offTheBall', en: 'Off The Ball', he: 'תנועה ללא כדור' },
      { key: 'anticipation', en: 'Anticipation', he: 'קריאת משחק' },
      { key: 'determination', en: 'Determination', he: 'נחישות' },
    ],
  },
  {
    titleEn: 'Physical (1–100)',
    titleHe: 'פיזי (1–100)',
    fields: [
      { key: 'pace', en: 'Pace', he: 'מהירות' },
      { key: 'acceleration', en: 'Acceleration', he: 'תאוצה' },
      { key: 'stamina', en: 'Stamina', he: 'סיבולת' },
      { key: 'strength', en: 'Strength', he: 'כוח' },
      { key: 'agility', en: 'Agility', he: 'זריזות' },
      { key: 'balance', en: 'Balance', he: 'שיווי משקל' },
      { key: 'jumpingReach', en: 'Jumping Reach', he: 'ניתור' },
      { key: 'naturalFitness', en: 'Natural Fitness', he: 'כושר טבעי' },
    ],
  },
];

const GK_FIELDS: Array<{ key: keyof FMInsideAttributes; en: string; he: string }> = [
  { key: 'reflexes', en: 'Reflexes', he: 'רפלקסים' },
  { key: 'handling', en: 'Handling', he: 'תפיסת כדור' },
  { key: 'aerialReach', en: 'Aerial Reach', he: 'שליטה בגובה' },
  { key: 'commandOfArea', en: 'Command of Area', he: 'שליטה ברחבה' },
  { key: 'kicking', en: 'Kicking', he: 'בעיטות שוערת' },
  { key: 'oneOnOnes', en: 'One on Ones', he: 'אחד על אחד' },
];

export const FMInsideImportModal: React.FC<FMInsideImportModalProps> = ({
  isOpen,
  onClose,
  onSaveSingle,
  onSaveBatch,
  targetToEdit,
  language,
}) => {
  const isHe = language === 'he';
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<'paste' | 'manual' | 'csv'>('paste');
  const [rawPaste, setRawPaste] = useState('');
  const [csvPreview, setCsvPreview] = useState<FemaleScoutTarget[]>([]);

  // Form state
  const [name, setName] = useState('');
  const [age, setAge] = useState(21);
  const [nationality, setNationality] = useState('');
  const [euPassport, setEuPassport] = useState(true);
  const [currentClub, setCurrentClub] = useState('');
  const [league, setLeague] = useState('');
  const [position, setPosition] = useState<string>('Central Midfield (CM)');
  const [dominantFoot, setDominantFoot] = useState<'Right' | 'Left' | 'Both'>('Right');
  const [contractExpiryDate, setContractExpiryDate] = useState('');
  const [estimatedMarketValue, setEstimatedMarketValue] = useState('');
  const [estimatedWage, setEstimatedWage] = useState('');
  const [ovr, setOvr] = useState(64);
  const [pot, setPot] = useState(74);
  const [scaleSource, setScaleSource] = useState<'1-100' | '1-20'>('1-100');
  const [fminsideUrl, setFminsideUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [decisionTag, setDecisionTag] = useState<ScoutDecisionTag>('Shortlisted');
  const [scoutNotes, setScoutNotes] = useState('');
  const [attributes, setAttributes] = useState<FMInsideAttributes>(() => createDefaultAttributes(64, 'CM'));
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setCsvPreview([]);
    setRawPaste('');
    if (targetToEdit) {
      setMode('manual');
      setName(targetToEdit.name);
      setAge(targetToEdit.age);
      setNationality(targetToEdit.nationality);
      setEuPassport(Boolean(targetToEdit.euPassport));
      setCurrentClub(targetToEdit.currentClub);
      setLeague(targetToEdit.league || '');
      setPosition(normalizePlayerPosition(targetToEdit.position));
      setDominantFoot(targetToEdit.dominantFoot || 'Right');
      setContractExpiryDate(targetToEdit.contractExpiryDate || '');
      setEstimatedMarketValue(targetToEdit.estimatedMarketValue || '');
      setEstimatedWage(targetToEdit.estimatedWage || '');
      setOvr(targetToEdit.ovr);
      setPot(targetToEdit.pot);
      setScaleSource(targetToEdit.scaleSource || '1-100');
      setFminsideUrl(targetToEdit.fminsideUrl || '');
      setVideoUrl(targetToEdit.videoUrl || '');
      setDecisionTag(targetToEdit.decisionTag || 'Shortlisted');
      setScoutNotes(targetToEdit.scoutNotes || '');
      setAttributes({ ...createDefaultAttributes(targetToEdit.ovr, targetToEdit.position), ...targetToEdit.attributes });
    } else {
      setMode('paste');
      setName('');
      setAge(21);
      setNationality('');
      setEuPassport(true);
      setCurrentClub('');
      setLeague('');
      setPosition('Central Midfield (CM)');
      setDominantFoot('Right');
      setContractExpiryDate('');
      setEstimatedMarketValue('');
      setEstimatedWage('');
      setOvr(64);
      setPot(74);
      setScaleSource('1-100');
      setFminsideUrl('');
      setVideoUrl('');
      setDecisionTag('Shortlisted');
      setScoutNotes('');
      setAttributes(createDefaultAttributes(64, 'CM'));
    }
  }, [isOpen, targetToEdit]);

  const parsedPreview = useMemo(() => {
    if (!rawPaste.trim()) return null;
    return parseFMInsideText(rawPaste);
  }, [rawPaste]);

  const applyParsedToForm = () => {
    if (!parsedPreview) return;
    const d = parsedPreview.draft;
    if (d.name) setName(d.name);
    if (d.age) setAge(d.age);
    if (d.nationality) setNationality(d.nationality);
    if (d.currentClub) setCurrentClub(d.currentClub);
    if (d.league) setLeague(d.league);
    if (d.position) setPosition(normalizePlayerPosition(d.position));
    if (d.dominantFoot) setDominantFoot(d.dominantFoot);
    if (d.contractExpiryDate) setContractExpiryDate(d.contractExpiryDate);
    if (d.estimatedMarketValue) setEstimatedMarketValue(d.estimatedMarketValue);
    if (d.estimatedWage) setEstimatedWage(d.estimatedWage);
    if (d.ovr !== undefined) setOvr(d.ovr);
    if (d.pot !== undefined) setPot(d.pot);
    setScaleSource(parsedPreview.detectedScale);
    if (d.attributes) setAttributes(d.attributes);
    setMode('manual');
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const parsed = parseFMInsideCsv(text);
      setCsvPreview(parsed);
      if (parsed.length === 0) {
        setErrorMsg(
          isHe
            ? 'לא נמצאו שורות תקינות בקובץ CSV. ודאי שיש כותרות Name, OVR, POT, Position, Age, Club.'
            : 'No valid rows found in CSV. Ensure headers include Name, OVR, POT, Position, Age, Club.'
        );
      } else {
        setErrorMsg('');
      }
    };
    reader.readAsText(file);
  };

  const handleAutoGenerateAttrs = () => {
    setAttributes(createDefaultAttributes(ovr, position));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg(isHe ? 'נא להזין את שם השחקנית.' : 'Please enter player name.');
      return;
    }
    const cleanOvr = clampRating(ovr);
    const cleanPot = Math.max(cleanOvr, clampRating(pot));
    const cleanAge = Math.max(12, Math.min(50, Number(age) || 21));
    const now = new Date().toISOString();
    const record: FemaleScoutTarget = {
      id: targetToEdit?.id || `scout_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim(),
      age: cleanAge,
      nationality: nationality.trim() || 'Unknown',
      euPassport,
      currentClub: currentClub.trim() || 'Free Agent',
      league: league.trim(),
      position: normalizePlayerPosition(position),
      dominantFoot,
      contractExpiryDate: contractExpiryDate.trim() || undefined,
      estimatedMarketValue: estimatedMarketValue.trim() || undefined,
      estimatedWage: estimatedWage.trim() || undefined,
      ovr: cleanOvr,
      pot: cleanPot,
      scaleSource,
      fminsideUrl: fminsideUrl.trim() || undefined,
      videoUrl: videoUrl.trim() || undefined,
      attributes: {
        ...attributes,
        ...(getShortPositionCode(position) === 'GK'
          ? {
              reflexes: attributes.reflexes ?? cleanOvr,
              handling: attributes.handling ?? cleanOvr,
              aerialReach: attributes.aerialReach ?? cleanOvr,
              commandOfArea: attributes.commandOfArea ?? cleanOvr,
              kicking: attributes.kicking ?? cleanOvr,
              oneOnOnes: attributes.oneOnOnes ?? cleanOvr,
            }
          : {}),
      },
      decisionTag,
      scoutNotes: scoutNotes.trim() || undefined,
      createdAt: targetToEdit?.createdAt || now,
      updatedAt: now,
    };
    onSaveSingle(record);
    onClose();
  };

  if (!isOpen) return null;

  const isGK = getShortPositionCode(position) === 'GK';
  const pillars = getPillarAverages(attributes, isGK);
  const ovrTier = getRatingTier(ovr);
  const potTier = getRatingTier(pot);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-xs">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              {targetToEdit
                ? isHe
                  ? 'עריכת מועמדת · FMInside 1–100'
                  : 'Edit Scout Target · FMInside 1–100'
                : isHe
                ? 'ייבוא או הוספת שחקנית סקאוטינג'
                : 'Import or Add Scout Target'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isHe
                ? 'תמיכה בסקאלת 1–100 של FMInside והמרה אוטומטית מ-1–20 של Football Manager'
                : 'Supports FMInside 1–100 ratings and auto-converts classic FM 1–20 tables (×5)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        {!targetToEdit && (
          <div className="px-5 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMode('paste')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'paste'
                  ? 'bg-slate-900 text-white dark:bg-emerald-600'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              {isHe ? 'הדבקה מ-FMInside' : 'Paste from FMInside'}
            </button>
            <button
              type="button"
              onClick={() => setMode('manual')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'manual'
                  ? 'bg-slate-900 text-white dark:bg-emerald-600'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {isHe ? 'טופס ידני וסליידרים' : 'Manual & Sliders'}
            </button>
            <button
              type="button"
              onClick={() => setMode('csv')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'csv'
                  ? 'bg-slate-900 text-white dark:bg-emerald-600'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              {isHe ? 'ייבוא CSV' : 'CSV Upload'}
            </button>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          {/* PASTE MODE */}
          {mode === 'paste' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  {isHe
                    ? 'הדביקי נתוני שחקנית מ-FMInside (או טבלה מ-Football Manager בסקאלת 1–20)'
                    : 'Paste player data from FMInside (or classic FM 1–20 attribute list)'}
                </label>
                <textarea
                  value={rawPaste}
                  onChange={e => setRawPaste(e.target.value)}
                  rows={8}
                  placeholder={`Name: Elena Lindqvist\nClub: BK Häcken\nLeague: Damallsvenskan\nNation: Sweden\nPosition: CM\nAge: 21\nOVR: 69\nPOT: 81\nPassing 76\nFirst Touch 74\nDribbling 70\nFinishing 56\nDecisions 72\nVision 77\nStamina 75\nPace 67`}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-3 text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>

              {parsedPreview && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      {isHe ? 'זוהה בהצלחה:' : 'Live Parse Preview:'}
                    </div>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-400/30">
                      {parsedPreview.detectedScale === '1-20'
                        ? isHe
                          ? 'זוהה 1–20 → הומר אוטומטית ×5'
                          : 'Detected 1–20 → Auto-scaled ×5'
                        : isHe
                        ? 'זוהה 1–100 FMInside'
                        : 'Detected 1–100 FMInside'}
                      {' · '}
                      {parsedPreview.matchedAttributesCount}{' '}
                      {isHe ? 'תכונות' : 'attrs'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase">{isHe ? 'שם' : 'Name'}</div>
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        {parsedPreview.draft.name || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase">{isHe ? 'עמדה / גיל' : 'Pos / Age'}</div>
                      <div className="font-semibold text-slate-900 dark:text-white font-mono">
                        {getShortPositionCode(parsedPreview.draft.position || 'CM')} · {parsedPreview.draft.age}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase">OVR / POT</div>
                      <div className="font-bold font-mono text-emerald-600 dark:text-emerald-400">
                        {parsedPreview.draft.ovr} / {parsedPreview.draft.pot}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase">{isHe ? 'מועדון' : 'Club'}</div>
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        {parsedPreview.draft.currentClub || '—'}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={applyParsedToForm}
                    className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:opacity-90 text-white text-xs font-bold transition-opacity"
                  >
                    {isHe ? 'המשך לבדיקה ועריכה לפני שמירה' : 'Continue to Review & Fine-Tune'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* CSV MODE */}
          {mode === 'csv' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 p-6 text-center space-y-3">
                <FileSpreadsheet className="w-8 h-8 text-emerald-500 mx-auto" />
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {isHe ? 'העלי קובץ CSV של רשימת שחקניות' : 'Upload a CSV shortlist'}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {isHe
                      ? 'עמודות נתמכות: Name, Age, Nationality, EU, Club, League, Position, OVR, POT, Foot, Contract, Value'
                      : 'Supported columns: Name, Age, Nationality, EU, Club, League, Position, OVR, POT, Foot, Contract, Value'}
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-xs font-semibold hover:opacity-90"
                >
                  {isHe ? 'בחרי קובץ CSV' : 'Choose CSV File'}
                </button>
              </div>

              {csvPreview.length > 0 && (
                <div className="space-y-3">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {isHe ? `נמצאו ${csvPreview.length} שחקניות לייבוא:` : `Ready to import ${csvPreview.length} targets:`}
                  </div>
                  <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                    {csvPreview.map(item => (
                      <div key={item.id} className="px-3.5 py-2 flex items-center justify-between text-xs">
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-900 dark:text-white">{item.name}</span>
                          <span className="text-slate-400 mx-1.5">·</span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {getShortPositionCode(item.position)} · {item.currentClub}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                          {item.ovr} / {item.pot}
                        </span>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSaveBatch(csvPreview);
                      onClose();
                    }}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    {isHe ? `ייבא ${csvPreview.length} שחקניות` : `Import ${csvPreview.length} Targets`}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* MANUAL FORM MODE */}
          {mode === 'manual' && (
            <form id="fm-scout-form" onSubmit={handleSubmit} className="space-y-5">
              {/* Identity Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {isHe ? 'שם השחקנית *' : 'Player Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="e.g. Nadia Kowalski"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {isHe ? 'גיל' : 'Age'}
                  </label>
                  <input
                    type="number"
                    min={12}
                    max={50}
                    value={age}
                    onChange={e => setAge(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {isHe ? 'מועדון נוכחי' : 'Current Club'}
                  </label>
                  <input
                    type="text"
                    value={currentClub}
                    onChange={e => setCurrentClub(e.target.value)}
                    placeholder="Club name"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {isHe ? 'ליגה' : 'League'}
                  </label>
                  <input
                    type="text"
                    value={league}
                    onChange={e => setLeague(e.target.value)}
                    placeholder="e.g. Liga BPI"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {isHe ? 'אזרחות / מדינה' : 'Nationality'}
                  </label>
                  <input
                    type="text"
                    value={nationality}
                    onChange={e => setNationality(e.target.value)}
                    placeholder="e.g. Poland"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {isHe ? 'עמדה ראשית' : 'Primary Position'}
                  </label>
                  <select
                    value={position}
                    onChange={e => setPosition(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    {POSITION_OPTIONS.map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {isHe ? 'רגל חזקה' : 'Dominant Foot'}
                  </label>
                  <select
                    value={dominantFoot}
                    onChange={e => setDominantFoot(e.target.value as 'Right' | 'Left' | 'Both')}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="Right">{isHe ? 'ימין' : 'Right'}</option>
                    <option value="Left">{isHe ? 'שמאל' : 'Left'}</option>
                    <option value="Both">{isHe ? 'דו-רגלית' : 'Both'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {isHe ? 'סטטוס סקאוטינג' : 'Decision Tag'}
                  </label>
                  <select
                    value={decisionTag}
                    onChange={e => setDecisionTag(e.target.value as ScoutDecisionTag)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    {DECISION_OPTIONS.map(d => (
                      <option key={d.value} value={d.value}>{isHe ? d.he : d.en}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* FMInside OVR / POT Hero Strip */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {isHe ? 'ציון נוכחי (OVR)' : 'Current Rating (OVR)'}
                    </span>
                    <span className={`font-mono text-sm font-extrabold px-2 py-0.5 rounded-md border ${ovrTier.boxClass}`}>
                      {ovr}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={100}
                    value={ovr}
                    onChange={e => {
                      const val = Number(e.target.value);
                      setOvr(val);
                      if (pot < val) setPot(val);
                    }}
                    className="w-full accent-emerald-600"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {isHe ? 'פוטנציאל (POT)' : 'Potential Rating (POT)'}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        +{Math.max(0, pot - ovr)}
                      </span>
                      <span className={`font-mono text-sm font-extrabold px-2 py-0.5 rounded-md border ${potTier.boxClass}`}>
                        {pot}
                      </span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={100}
                    value={pot}
                    onChange={e => setPot(Math.max(ovr, Number(e.target.value)))}
                    className="w-full accent-amber-500"
                  />
                </div>
              </div>

              {/* Passport & Contract row */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <label className="inline-flex items-center gap-2 py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={euPassport}
                    onChange={e => setEuPassport(e.target.checked)}
                    className="rounded accent-emerald-600"
                  />
                  {isHe ? 'דרכון אירופי (EU)' : 'EU Passport'}
                </label>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {isHe ? 'סיום חוזה' : 'Contract Expiry'}
                  </label>
                  <input
                    type="text"
                    value={contractExpiryDate}
                    onChange={e => setContractExpiryDate(e.target.value)}
                    placeholder="2027-06-30"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {isHe ? 'שווי משוער' : 'Est. Value'}
                  </label>
                  <input
                    type="text"
                    value={estimatedMarketValue}
                    onChange={e => setEstimatedMarketValue(e.target.value)}
                    placeholder="€50K"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {isHe ? 'שכר משוער' : 'Est. Wage'}
                  </label>
                  <input
                    type="text"
                    value={estimatedWage}
                    onChange={e => setEstimatedWage(e.target.value)}
                    placeholder="€2,500/mo"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Attribute Sliders */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    {isHe ? 'תכונות FMInside (1–100)' : 'FMInside Attributes (1–100)'}
                    <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      T {pillars.technical} · M {pillars.mental} · P {pillars.physical}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAutoGenerateAttrs}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {isHe ? 'התאם תכונות ל-OVR ולעמדה' : 'Auto-balance from OVR & Position'}
                  </button>
                </div>

                {isGK && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
                    <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase mb-2.5">
                      {isHe ? 'שוערות (1–100)' : 'Goalkeeping (1–100)'}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5">
                      {GK_FIELDS.map(f => {
                        const val = attributes[f.key] ?? ovr;
                        return (
                          <div key={f.key}>
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-600 dark:text-slate-300">{isHe ? f.he : f.en}</span>
                              <span className="font-mono font-bold text-slate-900 dark:text-white">{val}</span>
                            </div>
                            <input
                              type="range"
                              min={1}
                              max={100}
                              value={val}
                              onChange={e =>
                                setAttributes(prev => ({ ...prev, [f.key]: Number(e.target.value) }))
                              }
                              className="w-full accent-amber-500 h-1.5"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {ATTR_GROUPS.map(group => (
                    <div key={group.titleEn} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                      <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wide">
                        {isHe ? group.titleHe : group.titleEn}
                      </div>
                      {group.fields.map(f => {
                        const val = attributes[f.key] ?? 55;
                        return (
                          <div key={f.key}>
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-500 dark:text-slate-400">{isHe ? f.he : f.en}</span>
                              <span className="font-mono font-bold text-slate-900 dark:text-white">{val}</span>
                            </div>
                            <input
                              type="range"
                              min={1}
                              max={100}
                              value={val}
                              onChange={e =>
                                setAttributes(prev => ({ ...prev, [f.key]: Number(e.target.value) }))
                              }
                              className="w-full accent-emerald-600 h-1.5"
                            />
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              {/* Links & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {isHe ? 'קישור FMInside' : 'FMInside Profile URL'}
                  </label>
                  <input
                    type="url"
                    value={fminsideUrl}
                    onChange={e => setFminsideUrl(e.target.value)}
                    placeholder="https://fminside.net/..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {isHe ? 'קישור וידאו' : 'Video Highlights URL'}
                  </label>
                  <input
                    type="url"
                    value={videoUrl}
                    onChange={e => setVideoUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {isHe ? 'הערות סקאוטינג' : 'Scout Notes'}
                </label>
                <textarea
                  rows={3}
                  value={scoutNotes}
                  onChange={e => setScoutNotes(e.target.value)}
                  placeholder={isHe ? 'חוזקות, התאמה לליגת העל, התרשמות מוידאו...' : 'Strengths, Israeli league fit, video takeaways...'}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        {mode === 'manual' && (
          <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 shrink-0 bg-slate-50/70 dark:bg-slate-950/60">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {isHe ? 'ביטול' : 'Cancel'}
            </button>
            <button
              type="submit"
              form="fm-scout-form"
              className="px-5 py-2 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:opacity-90 text-white text-xs font-bold"
            >
              {targetToEdit
                ? isHe
                  ? 'שמור שינויים'
                  : 'Save Changes'
                : isHe
                ? 'שמור ברשימת הסקאוטינג'
                : 'Save Scout Target'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
