import {
  BenchmarkPositionKey,
  FemaleScoutTarget,
  FMInsideAttributes,
  ForeignProspect,
  IsraeliPositionBenchmark,
  Language,
  PlayerPosition,
  RadarAxisValues,
  ScoutPositionGroup,
  TalkProspect,
} from '../types/player';

export type ScoutRegionKey =
  | 'ALL'
  | 'europe'
  | 'baltic'
  | 'balkans'
  | 'north_america'
  | 'south_america'
  | 'asia';

export interface ScoutRegionOption {
  key: ScoutRegionKey;
  labelEn: string;
  labelHe: string;
  leaguesHint: string;
  countries: string[];
}

export const SCOUT_REGIONS: ScoutRegionOption[] = [
  { key: 'ALL', labelEn: 'All Regions', labelHe: 'כל האזורים', leaguesHint: '', countries: [] },
  {
    key: 'europe',
    labelEn: 'Europe',
    labelHe: 'אירופה',
    leaguesHint: 'WSL, Liga F, D1 Arkema, Frauen-Bundesliga, Serie A Femminile, Damallsvenskan, Elitedivisionen, Liga BPI, Ekstraliga, Eredivisie Vrouwen',
    countries: ['england', 'uk', 'spain', 'france', 'germany', 'italy', 'netherlands', 'holland', 'portugal', 'sweden', 'norway', 'denmark', 'finland', 'iceland', 'poland', 'czech', 'slovakia', 'austria', 'switzerland', 'belgium', 'scotland', 'ireland', 'wales', 'hungary', 'ukraine', 'israel'],
  },
  {
    key: 'baltic',
    labelEn: 'Baltic',
    labelHe: 'המדינות הבלטיות',
    leaguesHint: 'Moterų A Lyga (Lithuania), Naiste Meistriliiga (Estonia), Sieviešu Futbola Līga (Latvia)',
    countries: ['lithuania', 'latvia', 'estonia', 'gintra', 'tallinn', 'riga', 'vilnius'],
  },
  {
    key: 'balkans',
    labelEn: 'Balkans',
    labelHe: 'הבלקן',
    leaguesHint: 'Super Liga Žena (Serbia), 1. HNLŽ (Croatia), ŽNL (Slovenia), Liga 1 Feminin (Romania), Greek Women A Division, Bulgaria, Bosnia, Albania, Kosovo, North Macedonia, Montenegro',
    countries: ['serbia', 'croatia', 'slovenia', 'bosnia', 'montenegro', 'north macedonia', 'macedonia', 'albania', 'kosovo', 'bulgaria', 'romania', 'greece', 'osijek', 'spartak subotica', 'crvena zvezda', 'olympia cluj', 'paok'],
  },
  {
    key: 'north_america',
    labelEn: 'North America',
    labelHe: 'צפון אמריקה',
    leaguesHint: 'NWSL, USL Super League, Liga MX Femenil, Northern Super League (Canada), NCAA D1',
    countries: ['usa', 'united states', 'american', 'canada', 'canadian', 'mexico', 'mexican', 'costa rica', 'jamaica', 'panama', 'haiti', 'trinidad'],
  },
  {
    key: 'south_america',
    labelEn: 'South America',
    labelHe: 'דרום אמריקה',
    leaguesHint: 'Brasileirão Feminino, Liga Femenina (Colombia), Primera División (Argentina), Campeonato Femenino (Chile)',
    countries: ['brazil', 'argentina', 'colombia', 'chile', 'uruguay', 'paraguay', 'ecuador', 'peru', 'venezuela', 'bolivia'],
  },
  {
    key: 'asia',
    labelEn: 'Asia',
    labelHe: 'אסיה',
    leaguesHint: 'WE League (Japan), WK League (South Korea), A-League Women (Australia/AFC), Chinese Super League, Thai/Indian/Uzbek Women Leagues',
    countries: ['japan', 'south korea', 'korea', 'china', 'australia', 'thailand', 'vietnam', 'philippines', 'india', 'uzbekistan', 'taiwan', 'kazakhstan', 'jordan', 'iran'],
  },
];

export function detectPlayerRegion(nationality: string, league: string, club = ''): ScoutRegionKey {
  const hay = `${nationality || ''} ${league || ''} ${club || ''}`.toLowerCase();
  // Check Baltic & Balkans before broader Europe for precise sub-region filtering
  const priorityOrder: ScoutRegionKey[] = ['baltic', 'balkans', 'north_america', 'south_america', 'asia', 'europe'];
  for (const key of priorityOrder) {
    const def = SCOUT_REGIONS.find(r => r.key === key);
    if (!def) continue;
    if (def.countries.some(token => hay.includes(token))) {
      return key;
    }
  }
  return 'ALL';
}

export const IL_BENCHMARKS_STORAGE_KEY = 'aura_il_league_benchmarks_v1';

export function clampRating(value: number, min = 1, max = 100): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export interface RatingTierStyle {
  key: 'elite' | 'top5' | 'starter' | 'dev' | 'academy';
  labelEn: string;
  labelHe: string;
  boxClass: string;
  textClass: string;
  barClass: string;
  strokeHex: string;
  fillHex: string;
}

export function getRatingTier(value: number): RatingTierStyle {
  const v = clampRating(value);
  if (v >= 85) {
    return {
      key: 'elite',
      labelEn: 'Elite / UWCL',
      labelHe: 'עלית / ליגת אלופות',
      boxClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-400/50',
      textClass: 'text-amber-600 dark:text-amber-400',
      barClass: 'bg-amber-500',
      strokeHex: '#D97706',
      fillHex: 'rgba(217, 119, 6, 0.22)',
    };
  }
  if (v >= 75) {
    return {
      key: 'top5',
      labelEn: 'Top-5 Euro',
      labelHe: 'ליגות בכירות באירופה',
      boxClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-400/50',
      textClass: 'text-emerald-600 dark:text-emerald-400',
      barClass: 'bg-emerald-500',
      strokeHex: '#10B981',
      fillHex: 'rgba(16, 185, 129, 0.22)',
    };
  }
  if (v >= 60) {
    return {
      key: 'starter',
      labelEn: 'Top-Flight / IL',
      labelHe: 'ליגה ראשונה / ליגת העל',
      boxClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-400/50',
      textClass: 'text-sky-600 dark:text-sky-400',
      barClass: 'bg-sky-500',
      strokeHex: '#0EA5E9',
      fillHex: 'rgba(14, 165, 233, 0.20)',
    };
  }
  if (v >= 45) {
    return {
      key: 'dev',
      labelEn: 'Development',
      labelHe: 'פיתוח / צעירה',
      boxClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-400/50',
      textClass: 'text-orange-600 dark:text-orange-400',
      barClass: 'bg-orange-500',
      strokeHex: '#F97316',
      fillHex: 'rgba(249, 115, 22, 0.18)',
    };
  }
  return {
    key: 'academy',
    labelEn: 'Academy',
    labelHe: 'אקדמיה / נערות',
    boxClass: 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700',
    textClass: 'text-slate-500 dark:text-slate-400',
    barClass: 'bg-slate-400',
    strokeHex: '#64748B',
    fillHex: 'rgba(100, 116, 139, 0.18)',
  };
}

export function getShortPositionCode(position: string): string {
  const p = (position || '').toLowerCase();
  if (p.includes('gk') || p.includes('goalkeeper') || p.includes('שוער')) return 'GK';
  if (p.includes('cb') || p.includes('centre-back') || p.includes('center-back') || p.includes('בלמ')) return 'CB';
  if (p.includes('lb') || p.includes('left-back') || p.includes('מגן שמאל') || p.includes('מגנה שמאל')) return 'LB';
  if (p.includes('rb') || p.includes('right-back') || p.includes('מגן ימין') || p.includes('מגנה ימין')) return 'RB';
  if (p.includes('cdm') || p.includes('dm') || p.includes('defensive mid') || p.includes('קשרית אחורית')) return 'DM';
  if (p.includes('cam') || p.includes('am') || p.includes('attacking mid') || p.includes('קשרית התקפית')) return 'AM';
  if (p.includes('cm') || p.includes('central mid') || p.includes('קשרית מרכזית')) return 'CM';
  if (p.includes('lw') || p.includes('left wing') || p.includes('כנף שמאל')) return 'LW';
  if (p.includes('rw') || p.includes('right wing') || p.includes('כנף ימין')) return 'RW';
  if (p.includes('st') || p.includes('striker') || p.includes('forward') || p.includes('חלוצ')) return 'ST';
  return 'CM';
}

export function getPositionGroup(position: string): ScoutPositionGroup {
  const code = getShortPositionCode(position);
  if (code === 'GK') return 'GK';
  if (code === 'CB' || code === 'LB' || code === 'RB') return 'DEF';
  if (code === 'DM' || code === 'CM' || code === 'AM') return 'MID';
  return 'FWD';
}

export function getBenchmarkPositionKey(position: string): BenchmarkPositionKey {
  const code = getShortPositionCode(position);
  if (code === 'GK') return 'GK';
  if (code === 'CB') return 'CB';
  if (code === 'LB' || code === 'RB') return 'FB';
  if (code === 'DM') return 'DM';
  if (code === 'CM') return 'CM';
  if (code === 'AM') return 'AM';
  if (code === 'LW' || code === 'RW') return 'W';
  return 'ST';
}

export function normalizePlayerPosition(codeOrText: string): PlayerPosition {
  const code = getShortPositionCode(codeOrText);
  switch (code) {
    case 'GK': return 'Goalkeeper (GK)';
    case 'CB': return 'Centre-Back (CB)';
    case 'LB': return 'Left-Back (LB)';
    case 'RB': return 'Right-Back (RB)';
    case 'DM': return 'Defensive Midfield (CDM)';
    case 'CM': return 'Central Midfield (CM)';
    case 'AM': return 'Attacking Midfield (CAM)';
    case 'LW': return 'Left Winger (LW)';
    case 'RW': return 'Right Winger (RW)';
    case 'ST': return 'Striker (ST)';
    default: return 'Central Midfield (CM)';
  }
}

export function createDefaultAttributes(base = 60, position: string = 'CM'): FMInsideAttributes {
  const code = getShortPositionCode(position);
  const b = clampRating(base);
  const isGK = code === 'GK';
  const isDef = code === 'CB' || code === 'LB' || code === 'RB' || code === 'DM';
  const isFwd = code === 'ST' || code === 'LW' || code === 'RW';
  const isWide = code === 'LW' || code === 'RW' || code === 'LB' || code === 'RB';
  const isMid = code === 'CM' || code === 'DM' || code === 'AM';

  return {
    passing: clampRating(b + (isMid ? 5 : isGK ? -8 : 0)),
    firstTouch: clampRating(b + (isFwd || isMid ? 4 : isGK ? -10 : -2)),
    dribbling: clampRating(b + (isWide || isFwd ? 5 : isDef ? -6 : -2)),
    finishing: clampRating(b + (code === 'ST' ? 8 : isFwd ? 3 : isDef ? -15 : -6)),
    crossing: clampRating(b + (isWide ? 7 : isDef && !isWide ? -10 : -2)),
    tackling: clampRating(b + (isDef ? 8 : isFwd ? -16 : isGK ? -20 : 0)),
    marking: clampRating(b + (code === 'CB' || code === 'DM' ? 8 : isFwd ? -18 : -2)),
    technique: clampRating(b + (isMid || isFwd ? 4 : isGK ? -8 : 0)),
    decisions: clampRating(b + (isMid ? 3 : 0)),
    vision: clampRating(b + (isMid ? 5 : code === 'CB' ? -4 : 0)),
    composure: clampRating(b + (code === 'ST' || code === 'CB' ? 3 : 0)),
    workRate: clampRating(b + (isWide || code === 'CM' || code === 'DM' ? 5 : 2)),
    positioning: clampRating(b + (isDef || isGK ? 6 : -4)),
    offTheBall: clampRating(b + (isFwd ? 6 : isDef ? -8 : 0)),
    anticipation: clampRating(b + (isDef || code === 'ST' ? 4 : 1)),
    determination: clampRating(b + 3),
    pace: clampRating(b + (isWide ? 8 : code === 'ST' ? 4 : isGK ? -12 : -1)),
    acceleration: clampRating(b + (isWide ? 8 : code === 'ST' ? 4 : isGK ? -12 : 0)),
    stamina: clampRating(b + (isWide || code === 'CM' || code === 'DM' ? 6 : isGK ? -10 : 1)),
    strength: clampRating(b + (code === 'CB' || code === 'ST' ? 6 : isWide ? -5 : 0)),
    agility: clampRating(b + (isWide || isGK ? 6 : code === 'CB' ? -4 : 1)),
    balance: clampRating(b + (isMid || isWide ? 3 : 1)),
    jumpingReach: clampRating(b + (code === 'CB' || isGK ? 8 : isWide ? -6 : -2)),
    naturalFitness: clampRating(b + 3),
    reflexes: isGK ? clampRating(b + 5) : undefined,
    handling: isGK ? clampRating(b + 3) : undefined,
    aerialReach: isGK ? clampRating(b + 2) : undefined,
    commandOfArea: isGK ? clampRating(b + 1) : undefined,
    kicking: isGK ? clampRating(b + 2) : undefined,
    oneOnOnes: isGK ? clampRating(b + 3) : undefined,
  };
}

export interface PillarAverages {
  technical: number;
  mental: number;
  physical: number;
  goalkeeping: number | null;
}

export function getPillarAverages(attrs: FMInsideAttributes, isGK = false): PillarAverages {
  const avg = (nums: number[]) =>
    Math.round(nums.reduce((acc, n) => acc + clampRating(n), 0) / nums.length);

  const technical = avg([
    attrs.passing,
    attrs.firstTouch,
    attrs.dribbling,
    attrs.finishing,
    attrs.crossing,
    attrs.tackling,
    attrs.marking,
    attrs.technique,
  ]);

  const mental = avg([
    attrs.decisions,
    attrs.vision,
    attrs.composure,
    attrs.workRate,
    attrs.positioning,
    attrs.offTheBall,
    attrs.anticipation,
    attrs.determination,
  ]);

  const physical = avg([
    attrs.pace,
    attrs.acceleration,
    attrs.stamina,
    attrs.strength,
    attrs.agility,
    attrs.balance,
    attrs.jumpingReach,
    attrs.naturalFitness,
  ]);

  const goalkeeping =
    isGK || attrs.reflexes !== undefined
      ? avg([
          attrs.reflexes ?? 50,
          attrs.handling ?? 50,
          attrs.aerialReach ?? 50,
          attrs.commandOfArea ?? 50,
          attrs.kicking ?? 50,
          attrs.oneOnOnes ?? 50,
        ])
      : null;

  return { technical, mental, physical, goalkeeping };
}

export function getRadarValues(target: Pick<FemaleScoutTarget, 'position' | 'attributes'>): RadarAxisValues {
  const a = target.attributes;
  const isGK = getShortPositionCode(target.position) === 'GK';
  const r = (nums: number[]) =>
    Math.round(nums.reduce((sum, n) => sum + clampRating(n), 0) / nums.length);

  if (isGK && a.reflexes !== undefined) {
    return {
      pace: r([a.agility, a.acceleration]),
      shooting: r([a.kicking ?? a.passing, a.passing]),
      passing: r([a.passing, a.kicking ?? a.passing, a.firstTouch]),
      dribbling: r([a.handling ?? 55, a.firstTouch]),
      defending: r([a.reflexes ?? 55, a.oneOnOnes ?? 55, a.positioning]),
      physical: r([a.aerialReach ?? a.jumpingReach, a.jumpingReach, a.strength]),
      mental: r([a.commandOfArea ?? a.decisions, a.decisions, a.composure, a.anticipation]),
      technique: r([a.handling ?? 55, a.reflexes ?? 55, a.technique]),
    };
  }

  return {
    pace: r([a.pace, a.acceleration]),
    shooting: r([a.finishing, a.composure, a.offTheBall]),
    passing: r([a.passing, a.vision, a.crossing]),
    dribbling: r([a.dribbling, a.firstTouch, a.agility]),
    defending: r([a.tackling, a.marking, a.positioning, a.anticipation]),
    physical: r([a.stamina, a.strength, a.jumpingReach, a.balance, a.naturalFitness]),
    mental: r([a.decisions, a.vision, a.workRate, a.determination, a.anticipation]),
    technique: r([a.technique, a.firstTouch, a.passing]),
  };
}

export const RADAR_AXES: Array<{ key: keyof RadarAxisValues; labelEn: string; labelHe: string }> = [
  { key: 'pace', labelEn: 'Pace', labelHe: 'מהירות' },
  { key: 'shooting', labelEn: 'Shooting', labelHe: 'סיומת' },
  { key: 'passing', labelEn: 'Passing', labelHe: 'מסירה' },
  { key: 'dribbling', labelEn: 'Dribbling', labelHe: 'כדרור' },
  { key: 'defending', labelEn: 'Defending', labelHe: 'הגנה' },
  { key: 'physical', labelEn: 'Physical', labelHe: 'פיזיות' },
  { key: 'mental', labelEn: 'Mental', labelHe: 'מנטלי' },
  { key: 'technique', labelEn: 'Technique', labelHe: 'טכניקה' },
];

// ==========================================
// Israeli Women's Premier League (ליגת העל לנשים)
// Default Position Benchmarks on FMInside 1-100 scale
// ==========================================

export const DEFAULT_ISRAELI_BENCHMARKS: Record<BenchmarkPositionKey, IsraeliPositionBenchmark> = {
  GK: {
    key: 'GK',
    labelEn: 'Goalkeeper (GK)',
    labelHe: 'שוערת (GK)',
    avgOvr: 57,
    top3Ovr: 66,
    avgTechnical: 53,
    avgMental: 57,
    avgPhysical: 58,
    top3Technical: 62,
    top3Mental: 66,
    top3Physical: 65,
    avgRadar: { pace: 50, shooting: 52, passing: 54, dribbling: 56, defending: 59, physical: 60, mental: 57, technique: 56 },
    top3Radar: { pace: 57, shooting: 61, passing: 63, dribbling: 65, defending: 69, physical: 67, mental: 66, technique: 65 },
  },
  CB: {
    key: 'CB',
    labelEn: 'Centre-Back (CB)',
    labelHe: 'בלמית (CB)',
    avgOvr: 58,
    top3Ovr: 67,
    avgTechnical: 52,
    avgMental: 59,
    avgPhysical: 62,
    top3Technical: 61,
    top3Mental: 68,
    top3Physical: 69,
    avgRadar: { pace: 56, shooting: 40, passing: 54, dribbling: 49, defending: 62, physical: 64, mental: 59, technique: 53 },
    top3Radar: { pace: 64, shooting: 46, passing: 64, dribbling: 57, defending: 72, physical: 71, mental: 68, technique: 61 },
  },
  FB: {
    key: 'FB',
    labelEn: 'Full-Back (LB / RB)',
    labelHe: 'מגנה (LB / RB)',
    avgOvr: 57,
    top3Ovr: 66,
    avgTechnical: 55,
    avgMental: 57,
    avgPhysical: 63,
    top3Technical: 64,
    top3Mental: 65,
    top3Physical: 71,
    avgRadar: { pace: 66, shooting: 44, passing: 56, dribbling: 57, defending: 59, physical: 62, mental: 57, technique: 55 },
    top3Radar: { pace: 74, shooting: 52, passing: 65, dribbling: 65, defending: 67, physical: 69, mental: 65, technique: 63 },
  },
  DM: {
    key: 'DM',
    labelEn: 'Defensive Midfield (DM)',
    labelHe: 'קשרית אחורית (DM)',
    avgOvr: 59,
    top3Ovr: 68,
    avgTechnical: 57,
    avgMental: 61,
    avgPhysical: 61,
    top3Technical: 66,
    top3Mental: 69,
    top3Physical: 68,
    avgRadar: { pace: 57, shooting: 48, passing: 60, dribbling: 56, defending: 62, physical: 62, mental: 61, technique: 58 },
    top3Radar: { pace: 64, shooting: 55, passing: 70, dribbling: 64, defending: 70, physical: 68, mental: 69, technique: 67 },
  },
  CM: {
    key: 'CM',
    labelEn: 'Central Midfield (CM)',
    labelHe: 'קשרית מרכזית (CM)',
    avgOvr: 59,
    top3Ovr: 68,
    avgTechnical: 60,
    avgMental: 60,
    avgPhysical: 60,
    top3Technical: 69,
    top3Mental: 69,
    top3Physical: 67,
    avgRadar: { pace: 59, shooting: 54, passing: 62, dribbling: 59, defending: 56, physical: 60, mental: 60, technique: 61 },
    top3Radar: { pace: 66, shooting: 62, passing: 72, dribbling: 68, defending: 63, physical: 67, mental: 69, technique: 70 },
  },
  AM: {
    key: 'AM',
    labelEn: 'Attacking Midfield (AM)',
    labelHe: 'קשרית התקפית (AM)',
    avgOvr: 60,
    top3Ovr: 69,
    avgTechnical: 62,
    avgMental: 60,
    avgPhysical: 58,
    top3Technical: 71,
    top3Mental: 68,
    top3Physical: 64,
    avgRadar: { pace: 62, shooting: 59, passing: 63, dribbling: 63, defending: 45, physical: 56, mental: 60, technique: 64 },
    top3Radar: { pace: 69, shooting: 68, passing: 72, dribbling: 72, defending: 51, physical: 63, mental: 68, technique: 72 },
  },
  W: {
    key: 'W',
    labelEn: 'Winger (LW / RW)',
    labelHe: 'כנף (LW / RW)',
    avgOvr: 59,
    top3Ovr: 69,
    avgTechnical: 60,
    avgMental: 57,
    avgPhysical: 63,
    top3Technical: 69,
    top3Mental: 65,
    top3Physical: 71,
    avgRadar: { pace: 69, shooting: 58, passing: 58, dribbling: 63, defending: 41, physical: 59, mental: 57, technique: 61 },
    top3Radar: { pace: 77, shooting: 67, passing: 67, dribbling: 73, defending: 47, physical: 66, mental: 65, technique: 70 },
  },
  ST: {
    key: 'ST',
    labelEn: 'Striker (ST)',
    labelHe: 'חלוצה (ST)',
    avgOvr: 59,
    top3Ovr: 69,
    avgTechnical: 59,
    avgMental: 58,
    avgPhysical: 62,
    top3Technical: 68,
    top3Mental: 66,
    top3Physical: 69,
    avgRadar: { pace: 65, shooting: 64, passing: 53, dribbling: 59, defending: 37, physical: 62, mental: 58, technique: 59 },
    top3Radar: { pace: 73, shooting: 73, passing: 61, dribbling: 68, defending: 43, physical: 69, mental: 66, technique: 68 },
  },
};

export const BENCHMARK_POSITION_KEYS: BenchmarkPositionKey[] = ['GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST'];

export function loadIsraeliBenchmarks(): Record<BenchmarkPositionKey, IsraeliPositionBenchmark> {
  if (typeof window === 'undefined') return DEFAULT_ISRAELI_BENCHMARKS;
  try {
    const raw = localStorage.getItem(IL_BENCHMARKS_STORAGE_KEY);
    if (!raw) return DEFAULT_ISRAELI_BENCHMARKS;
    const parsed = JSON.parse(raw) as Partial<Record<BenchmarkPositionKey, IsraeliPositionBenchmark>>;
    const merged: Record<BenchmarkPositionKey, IsraeliPositionBenchmark> = { ...DEFAULT_ISRAELI_BENCHMARKS };
    for (const key of BENCHMARK_POSITION_KEYS) {
      if (parsed[key] && typeof parsed[key]?.avgOvr === 'number') {
        merged[key] = {
          ...DEFAULT_ISRAELI_BENCHMARKS[key],
          ...parsed[key],
          avgRadar: {
            ...DEFAULT_ISRAELI_BENCHMARKS[key].avgRadar,
            ...(parsed[key]?.avgRadar || {}),
          },
          top3Radar: {
            ...DEFAULT_ISRAELI_BENCHMARKS[key].top3Radar,
            ...(parsed[key]?.top3Radar || {}),
          },
        };
      }
    }
    return merged;
  } catch {
    return DEFAULT_ISRAELI_BENCHMARKS;
  }
}

export function saveIsraeliBenchmarks(benchmarks: Record<BenchmarkPositionKey, IsraeliPositionBenchmark>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(IL_BENCHMARKS_STORAGE_KEY, JSON.stringify(benchmarks));
  } catch {
    // ignore storage errors
  }
}

export type ILComparisonMode = 'avg' | 'top3' | 'off';

export interface ILComparisonResult {
  positionKey: BenchmarkPositionKey;
  benchmark: IsraeliPositionBenchmark;
  referenceOvr: number;
  ovrDelta: number;
  techDelta: number;
  mentalDelta: number;
  physicalDelta: number;
  referenceRadar: RadarAxisValues;
  radarDeltas: RadarAxisValues;
  verdictKey: 'dominant' | 'upgrade' | 'starter' | 'rotation' | 'below';
  verdictEn: string;
  verdictHe: string;
  badgeClass: string;
}

export function compareToIsraeliLeague(
  target: Pick<FemaleScoutTarget, 'position' | 'ovr' | 'attributes'>,
  benchmarks: Record<BenchmarkPositionKey, IsraeliPositionBenchmark>,
  mode: Exclude<ILComparisonMode, 'off'> = 'avg'
): ILComparisonResult {
  const positionKey = getBenchmarkPositionKey(target.position);
  const benchmark = benchmarks[positionKey] || DEFAULT_ISRAELI_BENCHMARKS.CM;
  const pillars = getPillarAverages(target.attributes, positionKey === 'GK');
  const radar = getRadarValues(target);

  const isTop3 = mode === 'top3';
  const referenceOvr = isTop3 ? benchmark.top3Ovr : benchmark.avgOvr;
  const refTech = isTop3 ? benchmark.top3Technical : benchmark.avgTechnical;
  const refMental = isTop3 ? benchmark.top3Mental : benchmark.avgMental;
  const refPhysical = isTop3 ? benchmark.top3Physical : benchmark.avgPhysical;
  const referenceRadar = isTop3 ? benchmark.top3Radar : benchmark.avgRadar;

  const ovrDelta = Math.round(target.ovr - referenceOvr);
  const techDelta = Math.round(pillars.technical - refTech);
  const mentalDelta = Math.round(pillars.mental - refMental);
  const physicalDelta = Math.round(pillars.physical - refPhysical);

  const radarDeltas: RadarAxisValues = {
    pace: Math.round(radar.pace - referenceRadar.pace),
    shooting: Math.round(radar.shooting - referenceRadar.shooting),
    passing: Math.round(radar.passing - referenceRadar.passing),
    dribbling: Math.round(radar.dribbling - referenceRadar.dribbling),
    defending: Math.round(radar.defending - referenceRadar.defending),
    physical: Math.round(radar.physical - referenceRadar.physical),
    mental: Math.round(radar.mental - referenceRadar.mental),
    technique: Math.round(radar.technique - referenceRadar.technique),
  };

  // Absolute verdict against Israeli Women's Premier League tier
  const deltaVsAvg = target.ovr - benchmark.avgOvr;
  const deltaVsTop3 = target.ovr - benchmark.top3Ovr;

  if (deltaVsTop3 >= 6) {
    return {
      positionKey,
      benchmark,
      referenceOvr,
      ovrDelta,
      techDelta,
      mentalDelta,
      physicalDelta,
      referenceRadar,
      radarDeltas,
      verdictKey: 'dominant',
      verdictEn: 'IL Dominant · Star Upgrade',
      verdictHe: 'שדרוג ענק · כוכבת לליגת העל',
      badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    };
  }
  if (deltaVsTop3 >= 0) {
    return {
      positionKey,
      benchmark,
      referenceOvr,
      ovrDelta,
      techDelta,
      mentalDelta,
      physicalDelta,
      referenceRadar,
      radarDeltas,
      verdictKey: 'upgrade',
      verdictEn: 'IL Top-3 Contender Level',
      verdictHe: 'רמת צמרת ליגת העל (טופ 3)',
      badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
    };
  }
  if (deltaVsAvg >= 0) {
    return {
      positionKey,
      benchmark,
      referenceOvr,
      ovrDelta,
      techDelta,
      mentalDelta,
      physicalDelta,
      referenceRadar,
      radarDeltas,
      verdictKey: 'starter',
      verdictEn: 'IL League Starter Level',
      verdictHe: 'רמת הרכב ראשון בליגת העל',
      badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
    };
  }
  if (deltaVsAvg >= -5) {
    return {
      positionKey,
      benchmark,
      referenceOvr,
      ovrDelta,
      techDelta,
      mentalDelta,
      physicalDelta,
      referenceRadar,
      radarDeltas,
      verdictKey: 'rotation',
      verdictEn: 'IL Rotation / Prospect',
      verdictHe: 'סגל / רוטציה / פרוספקטית',
      badgeClass: 'bg-orange-500/20 text-orange-300 border-orange-400/40',
    };
  }
  return {
    positionKey,
    benchmark,
    referenceOvr,
    ovrDelta,
    techDelta,
    mentalDelta,
    physicalDelta,
    referenceRadar,
    radarDeltas,
    verdictKey: 'below',
    verdictEn: 'Below IL Avg · Development',
    verdictHe: 'מתחת לממוצע הליגה · לפיתוח',
    badgeClass: 'bg-slate-600/40 text-slate-300 border-slate-500/40',
  };
}

// ==========================================
// Weighted Tactical Role Suitability (1-100)
// ==========================================

export interface TacticalRoleScore {
  code: string;
  nameEn: string;
  nameHe: string;
  score: number;
  group: ScoutPositionGroup;
}

const ROLE_WEIGHTS: Array<{
  code: string;
  nameEn: string;
  nameHe: string;
  group: ScoutPositionGroup;
  weights: Partial<Record<keyof FMInsideAttributes, number>>;
}> = [
  {
    code: 'SK',
    nameEn: 'Sweeper Keeper',
    nameHe: 'שוערת-מנקה',
    group: 'GK',
    weights: { reflexes: 0.24, handling: 0.16, oneOnOnes: 0.16, kicking: 0.16, decisions: 0.14, passing: 0.14 },
  },
  {
    code: 'BPD',
    nameEn: 'Ball-Playing Defender',
    nameHe: 'בלמית בונה משחק',
    group: 'DEF',
    weights: { tackling: 0.2, marking: 0.18, positioning: 0.16, passing: 0.16, composure: 0.15, jumpingReach: 0.15 },
  },
  {
    code: 'FB',
    nameEn: 'Attacking Full-Back',
    nameHe: 'מגנה תוקפת',
    group: 'DEF',
    weights: { pace: 0.2, stamina: 0.18, crossing: 0.18, tackling: 0.18, positioning: 0.13, dribbling: 0.13 },
  },
  {
    code: 'DM',
    nameEn: 'Holding Midfielder',
    nameHe: 'קשרית מחזיקה (6)',
    group: 'MID',
    weights: { tackling: 0.2, positioning: 0.2, decisions: 0.16, passing: 0.16, stamina: 0.14, strength: 0.14 },
  },
  {
    code: 'DLP',
    nameEn: 'Deep-Lying Playmaker',
    nameHe: 'מנהלת משחק אחורית',
    group: 'MID',
    weights: { passing: 0.26, vision: 0.22, firstTouch: 0.16, composure: 0.16, decisions: 0.1, technique: 0.1 },
  },
  {
    code: 'BBM',
    nameEn: 'Box-to-Box Midfielder',
    nameHe: 'קשרית מרחבה לרחבה (8)',
    group: 'MID',
    weights: { stamina: 0.2, workRate: 0.18, passing: 0.18, tackling: 0.14, offTheBall: 0.15, decisions: 0.15 },
  },
  {
    code: 'AM',
    nameEn: 'Attacking Playmaker',
    nameHe: 'קשרית התקפית (10)',
    group: 'MID',
    weights: { vision: 0.22, passing: 0.2, dribbling: 0.18, firstTouch: 0.15, finishing: 0.13, composure: 0.12 },
  },
  {
    code: 'IW',
    nameEn: 'Inverted Winger',
    nameHe: 'כנף נכנסת',
    group: 'FWD',
    weights: { pace: 0.2, acceleration: 0.16, dribbling: 0.22, finishing: 0.16, crossing: 0.12, offTheBall: 0.14 },
  },
  {
    code: 'PF',
    nameEn: 'Pressing Forward',
    nameHe: 'חלוצת לחץ',
    group: 'FWD',
    weights: { workRate: 0.2, stamina: 0.18, finishing: 0.18, strength: 0.16, offTheBall: 0.14, determination: 0.14 },
  },
  {
    code: 'AF',
    nameEn: 'Advanced Forward',
    nameHe: 'חלוצה מרכזית (9)',
    group: 'FWD',
    weights: { finishing: 0.24, pace: 0.18, offTheBall: 0.18, composure: 0.16, firstTouch: 0.12, dribbling: 0.12 },
  },
];

export function calculateTacticalRoles(target: Pick<FemaleScoutTarget, 'position' | 'attributes'>): TacticalRoleScore[] {
  const isGK = getShortPositionCode(target.position) === 'GK';
  const attrs = target.attributes;
  const relevant = isGK
    ? ROLE_WEIGHTS.filter(r => r.group === 'GK')
    : ROLE_WEIGHTS.filter(r => r.group !== 'GK');

  return relevant
    .map(role => {
      let weightedSum = 0;
      let totalWeight = 0;
      for (const [k, w] of Object.entries(role.weights)) {
        const key = k as keyof FMInsideAttributes;
        const val = attrs[key] ?? 50;
        weightedSum += clampRating(val) * (w || 0);
        totalWeight += w || 0;
      }
      return {
        code: role.code,
        nameEn: role.nameEn,
        nameHe: role.nameHe,
        group: role.group,
        score: totalWeight > 0 ? clampRating(weightedSum / totalWeight) : 50,
      };
    })
    .sort((a, b) => b.score - a.score);
}

// ==========================================
// League Fit Benchmarks
// ==========================================

export interface LeagueFitLevel {
  id: string;
  labelEn: string;
  labelHe: string;
  minOvr: number;
  maxOvr: number;
  status: 'ready' | 'borderline' | 'target';
}

export function getLeagueFitLevels(ovr: number): LeagueFitLevel[] {
  const tiers = [
    { id: 'uwcl', labelEn: 'UWCL / Elite', labelHe: 'ליגת אלופות / עלית', minOvr: 82, maxOvr: 100 },
    { id: 'top5', labelEn: 'WSL / Liga F / D1 / Bundesliga', labelHe: 'טופ 5 אירופה (WSL / ליגה F)', minOvr: 72, maxOvr: 81 },
    { id: 'mid_euro', labelEn: 'Mid-Euro / Top Nordic', labelHe: 'אירופה דרג ב׳ / סקנדינביה', minOvr: 63, maxOvr: 71 },
    { id: 'il_premier', labelEn: "Israeli Women's Premier", labelHe: 'ליגת העל לנשים (ישראל)', minOvr: 55, maxOvr: 68 },
  ];

  return tiers.map(t => ({
    ...t,
    status: ovr >= t.minOvr ? 'ready' : ovr >= t.minOvr - 4 ? 'borderline' : 'target',
  }));
}

// ==========================================
// Smart Paste Parser (FMInside 1-100 & FM 1-20)
// ==========================================

const ATTRIBUTE_ALIAS_MAP: Record<string, keyof FMInsideAttributes> = {
  passing: 'passing',
  'first touch': 'firstTouch',
  firsttouch: 'firstTouch',
  dribbling: 'dribbling',
  finishing: 'finishing',
  crossing: 'crossing',
  tackling: 'tackling',
  marking: 'marking',
  technique: 'technique',
  decisions: 'decisions',
  vision: 'vision',
  composure: 'composure',
  'work rate': 'workRate',
  workrate: 'workRate',
  positioning: 'positioning',
  'off the ball': 'offTheBall',
  offtheball: 'offTheBall',
  anticipation: 'anticipation',
  determination: 'determination',
  pace: 'pace',
  acceleration: 'acceleration',
  stamina: 'stamina',
  strength: 'strength',
  agility: 'agility',
  balance: 'balance',
  'jumping reach': 'jumpingReach',
  jumping: 'jumpingReach',
  'natural fitness': 'naturalFitness',
  reflexes: 'reflexes',
  handling: 'handling',
  'aerial reach': 'aerialReach',
  'command of area': 'commandOfArea',
  kicking: 'kicking',
  'one on ones': 'oneOnOnes',
};

export interface ParsedFMInsideResult {
  draft: Partial<FemaleScoutTarget>;
  detectedScale: '1-100' | '1-20';
  matchedAttributesCount: number;
}

export function parseFMInsideText(rawText: string): ParsedFMInsideResult {
  const lines = rawText
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  const rawAttrs: Partial<Record<keyof FMInsideAttributes, number>> = {};
  let name = '';
  let club = '';
  let league = '';
  let nationality = '';
  let position = '';
  let age: number | undefined;
  let ovr: number | undefined;
  let pot: number | undefined;
  let contractExpiryDate = '';
  let heightCm: number | undefined;
  let dominantFoot: 'Right' | 'Left' | 'Both' = 'Right';
  let estimatedMarketValue = '';
  let estimatedWage = '';

  for (const line of lines) {
    const clean = line.replace(/\t+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    const lower = clean.toLowerCase();

    // Direct metadata extraction
    const metaMatch = clean.match(/^([a-zA-Z\s/]+?)[:=]\s*(.+)$/);
    if (metaMatch) {
      const k = metaMatch[1].trim().toLowerCase();
      const v = metaMatch[2].trim();
      if (k === 'name' || k === 'player') name = v;
      else if (k === 'club' || k === 'team') club = v;
      else if (k === 'league' || k === 'division') league = v;
      else if (k === 'nation' || k === 'nationality' || k === 'country') nationality = v;
      else if (k === 'pos' || k === 'position' || k === 'positions') position = v;
      else if (k === 'age') age = parseInt(v, 10);
      else if (k === 'ovr' || k === 'rating' || k === 'ca' || k === 'current ability') ovr = parseInt(v, 10);
      else if (k === 'pot' || k === 'potential' || k === 'pa' || k === 'potential ability') pot = parseInt(v, 10);
      else if (k === 'contract' || k === 'expires' || k === 'contract expiry') contractExpiryDate = v;
      else if (k === 'value' || k === 'market value') estimatedMarketValue = v;
      else if (k === 'wage' || k === 'salary') estimatedWage = v;
      else if (k === 'height') {
        const cm = v.match(/(\d{3})/);
        if (cm) heightCm = parseInt(cm[1], 10);
      } else if (k === 'foot' || k === 'preferred foot') {
        if (v.toLowerCase().includes('left')) dominantFoot = 'Left';
        else if (v.toLowerCase().includes('both') || v.toLowerCase().includes('either')) dominantFoot = 'Both';
        else dominantFoot = 'Right';
      }
    }

    // Inline OVR / POT tokens (e.g., "OVR 68 POT 78" or "68 / 78")
    const ovrMatch = lower.match(/\b(?:ovr|rating|ca)\s*[:\-]?\s*(\d{1,3})\b/);
    if (ovrMatch && ovr === undefined) ovr = parseInt(ovrMatch[1], 10);
    const potMatch = lower.match(/\b(?:pot|potential|pa)\s*[:\-]?\s*(\d{1,3})\b/);
    if (potMatch && pot === undefined) pot = parseInt(potMatch[1], 10);
    const ageMatch = lower.match(/\bage\s*[:\-]?\s*(\d{2})\b|\b(\d{2})\s*(?:y\/o|yrs|yo)\b/);
    if (ageMatch && age === undefined) age = parseInt(ageMatch[1] || ageMatch[2], 10);

    // Match attributes: e.g. "Passing 72" or "First Touch: 14"
    for (const [alias, attrKey] of Object.entries(ATTRIBUTE_ALIAS_MAP)) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(?:^|[\\s,|;])${escaped}\\s*[:=\\-]?\\s*(\\d{1,3})(?:\\b|$)`, 'i');
      const match = clean.match(regex);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num >= 1 && num <= 100) {
          rawAttrs[attrKey] = num;
        }
      }
    }
  }

  // Fallback for first non-metadata line as player name
  if (!name && lines.length > 0 && !lines[0].includes(':') && lines[0].length <= 60) {
    name = lines[0].replace(/\s+\d{1,3}$/, '').trim();
  }

  const values = Object.values(rawAttrs).filter((n): n is number => typeof n === 'number');
  const maxVal = values.length > 0 ? Math.max(...values) : ovr ?? 60;
  const detectedScale: '1-100' | '1-20' = values.length >= 3 && maxVal <= 20 ? '1-20' : '1-100';
  const multiplier = detectedScale === '1-20' ? 5 : 1;

  const baseForDefaults = ovr !== undefined
    ? clampRating(ovr <= 20 && detectedScale === '1-20' ? ovr * 5 : ovr)
    : values.length > 0
    ? clampRating((values.reduce((a, b) => a + b, 0) / values.length) * multiplier)
    : 62;

  const scaledDefaults = createDefaultAttributes(baseForDefaults, position || 'CM');
  const mergedAttrs: FMInsideAttributes = { ...scaledDefaults };
  for (const [k, v] of Object.entries(rawAttrs)) {
    if (typeof v === 'number') {
      mergedAttrs[k as keyof FMInsideAttributes] = clampRating(v * multiplier);
    }
  }

  const finalOvr = ovr !== undefined
    ? clampRating(ovr <= 20 && detectedScale === '1-20' ? ovr * 5 : ovr)
    : baseForDefaults;

  const finalPot = pot !== undefined
    ? clampRating(pot <= 20 && detectedScale === '1-20' ? pot * 5 : pot)
    : clampRating(finalOvr + (age && age <= 21 ? 12 : age && age <= 24 ? 6 : 2));

  return {
    draft: {
      name: name || '',
      age: age && age >= 12 && age <= 50 ? age : 21,
      nationality: nationality || '',
      currentClub: club || '',
      league: league || '',
      position: normalizePlayerPosition(position || 'CM'),
      dominantFoot,
      heightCm,
      contractExpiryDate: contractExpiryDate || undefined,
      estimatedMarketValue: estimatedMarketValue || undefined,
      estimatedWage: estimatedWage || undefined,
      ovr: finalOvr,
      pot: Math.max(finalOvr, finalPot),
      scaleSource: detectedScale,
      attributes: mergedAttrs,
    },
    detectedScale,
    matchedAttributesCount: values.length,
  };
}

export function parseFMInsideCsv(csvText: string): FemaleScoutTarget[] {
  const lines = csvText
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/^"|"$/g, ''));
  const results: FemaleScoutTarget[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map(c => c.trim().replace(/^"|"$/g, ''));
    const get = (...names: string[]) => {
      for (const n of names) {
        const idx = headers.indexOf(n);
        if (idx >= 0 && cols[idx] !== undefined && cols[idx] !== '') return cols[idx];
      }
      return '';
    };

    const name = get('name', 'player', 'fullname', 'full name');
    if (!name) continue;
    const rawOvr = parseFloat(get('ovr', 'rating', 'ca') || '62');
    const rawPot = parseFloat(get('pot', 'potential', 'pa') || String(rawOvr + 8));
    const is20 = rawOvr <= 20 && rawPot <= 20;
    const ovr = clampRating(is20 ? rawOvr * 5 : rawOvr);
    const pot = Math.max(ovr, clampRating(is20 ? rawPot * 5 : rawPot));
    const pos = normalizePlayerPosition(get('position', 'pos', 'best pos') || 'CM');
    const age = Math.max(12, Math.min(50, parseInt(get('age') || '21', 10) || 21));
    const euRaw = get('eu', 'eu passport', 'eupassport').toLowerCase();
    const euPassport = euRaw === 'true' || euRaw === 'yes' || euRaw === '1';

    results.push({
      id: `scout_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      age,
      nationality: get('nationality', 'nation', 'country') || 'Unknown',
      euPassport,
      currentClub: get('club', 'team', 'current club') || 'Free Agent',
      league: get('league', 'division') || '',
      position: pos,
      dominantFoot: get('foot').toLowerCase().includes('left') ? 'Left' : get('foot').toLowerCase().includes('both') ? 'Both' : 'Right',
      contractExpiryDate: get('contract', 'contract expiry', 'expires') || undefined,
      estimatedMarketValue: get('value', 'market value') || undefined,
      estimatedWage: get('wage', 'salary') || undefined,
      ovr,
      pot,
      scaleSource: is20 ? '1-20' : '1-100',
      attributes: createDefaultAttributes(ovr, pos),
      decisionTag: 'Shortlisted',
      createdAt: new Date().toISOString(),
    });
  }

  return results;
}

// ==========================================
// 1-Click Promotion Draft Converters
// ==========================================

export function scoutToTalkProspectDraft(target: FemaleScoutTarget, language: Language): TalkProspect {
  const bestRole = calculateTacticalRoles(target)[0];
  const upside = Math.max(0, target.pot - target.ovr);
  return {
    id: `prospect_fm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: target.name,
    gender: 'Female',
    photoUrl: '',
    age: target.age,
    birthDate: target.birthDate || '',
    nationality: target.nationality,
    countryCode: target.countryCode || '',
    currentClub: target.currentClub,
    league: target.league,
    position: normalizePlayerPosition(target.position),
    scope: target.nationality.toLowerCase().includes('israel') ? 'Local' : 'International',
    talkStage: 'Scouting & Video',
    priority: target.decisionTag === 'Top Priority' || target.ovr >= 68 ? 'High' : 'Medium',
    windowRelevance: 'Summer Window',
    assignedAgent: '',
    videoUrl: target.videoUrl || target.fminsideUrl || '',
    videoTitle: `${target.name} — FMInside ${target.ovr}/${target.pot}`,
    scoutingReport: {
      strengths: [
        `FMInside OVR ${target.ovr} / POT ${target.pot} (+${upside})`,
        bestRole ? `${language === 'he' ? bestRole.nameHe : bestRole.nameEn} (${bestRole.score})` : 'All-round profile',
      ],
      areasToImprove: [],
      tacticalFit: bestRole ? (language === 'he' ? bestRole.nameHe : bestRole.nameEn) : '',
      dominantFoot: target.dominantFoot,
      heightCm: target.heightCm || 168,
      internationalCaps: 0,
      estimatedWageWeekly: target.estimatedWage || '',
    },
    conversationHistory: [],
    generalNotes: [
      `Imported from Female Scouting (FMInside 1–100: OVR ${target.ovr} / POT ${target.pot}).`,
      target.euPassport ? 'EU Passport holder.' : '',
      target.scoutNotes || '',
    ]
      .filter(Boolean)
      .join(' '),
    createdAt: new Date().toISOString(),
  };
}

export function scoutToForeignProspectDraft(target: FemaleScoutTarget): ForeignProspect {
  const upside = Math.max(0, target.pot - target.ovr);
  return {
    id: `foreign_fm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    fullName: target.name,
    gender: 'Female',
    nationalityPassport: target.euPassport ? `${target.nationality} (EU)` : target.nationality,
    passportCategory: target.euPassport ? 'EU Passport' : 'Non-EU',
    age: target.age,
    birthDate: target.birthDate || undefined,
    primaryPosition: normalizePlayerPosition(target.position),
    secondaryPosition: target.secondaryPosition,
    currentClub: target.currentClub,
    currentLeague: target.league,
    targetMarkets: ['Israel - Premier League'],
    negotiationStatus: 'Video/Data Review',
    windowRelevance: 'Summer Window',
    clubsOfferedTo: [],
    salaryExpectations: target.estimatedWage || undefined,
    profileLink: target.fminsideUrl || target.videoUrl || undefined,
    agentNotes: [
      `Promoted from Female Scouting — FMInside ${target.ovr}/${target.pot} (+${upside} upside).`,
      target.scoutNotes || '',
    ]
      .filter(Boolean)
      .join(' '),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    statusUpdatedAt: new Date().toISOString(),
  };
}

// ==========================================
// Optional Sample Targets (user button only)
// Never auto-seeded to Firestore
// ==========================================

export function buildSampleFemaleScouts(): FemaleScoutTarget[] {
  const now = new Date().toISOString();
  return [
    {
      id: `sample_scout_st_${Date.now()}_1`,
      name: 'Nadia Kowalski',
      age: 20,
      nationality: 'Poland',
      countryCode: 'PL',
      euPassport: true,
      currentClub: 'Górnik Łęczna',
      league: 'Ekstraliga Kobiet',
      position: 'Striker (ST)',
      secondaryPosition: 'LW',
      dominantFoot: 'Right',
      heightCm: 171,
      contractExpiryDate: '2027-06-30',
      estimatedMarketValue: '€45K',
      estimatedWage: '€2,400/mo',
      ovr: 65,
      pot: 78,
      scaleSource: '1-100',
      decisionTag: 'Top Priority',
      scoutNotes: 'Explosive channel runner. Already ahead of Israeli Premier League striker average with huge resale upside (+13).',
      createdAt: now,
      attributes: {
        passing: 59, firstTouch: 66, dribbling: 68, finishing: 72, crossing: 57, tackling: 34, marking: 30, technique: 65,
        decisions: 61, vision: 58, composure: 68, workRate: 69, positioning: 42, offTheBall: 73, anticipation: 67, determination: 74,
        pace: 76, acceleration: 78, stamina: 67, strength: 62, agility: 71, balance: 66, jumpingReach: 59, naturalFitness: 70,
      },
    },
    {
      id: `sample_scout_cm_${Date.now()}_2`,
      name: 'Sofia Marques',
      age: 22,
      nationality: 'Portugal',
      countryCode: 'PT',
      euPassport: true,
      currentClub: 'SC Braga B',
      league: 'Liga BPI',
      position: 'Central Midfield (CM)',
      secondaryPosition: 'CDM',
      dominantFoot: 'Left',
      heightCm: 166,
      contractExpiryDate: '2027-05-31',
      estimatedMarketValue: '€60K',
      estimatedWage: '€2,800/mo',
      ovr: 68,
      pot: 77,
      scaleSource: '1-100',
      decisionTag: 'Shortlisted',
      scoutNotes: 'Left-footed tempo setter. Matches Top-3 Israeli Women’s Premier League midfield standards immediately.',
      createdAt: now,
      attributes: {
        passing: 74, firstTouch: 72, dribbling: 68, finishing: 54, crossing: 63, tackling: 62, marking: 58, technique: 73,
        decisions: 70, vision: 74, composure: 71, workRate: 70, positioning: 63, offTheBall: 64, anticipation: 66, determination: 72,
        pace: 62, acceleration: 63, stamina: 73, strength: 58, agility: 67, balance: 69, jumpingReach: 52, naturalFitness: 71,
      },
    },
    {
      id: `sample_scout_cb_${Date.now()}_3`,
      name: 'Amina Mensah',
      age: 19,
      nationality: 'Ghana',
      countryCode: 'GH',
      euPassport: false,
      currentClub: 'Nordsjælland U19',
      league: 'Elitedivisionen',
      position: 'Centre-Back (CB)',
      secondaryPosition: 'CDM',
      dominantFoot: 'Right',
      heightCm: 176,
      contractExpiryDate: '2026-12-31',
      estimatedMarketValue: '€35K',
      estimatedWage: '€1,900/mo',
      ovr: 61,
      pot: 79,
      scaleSource: '1-100',
      decisionTag: 'Monitor',
      scoutNotes: 'Dominant aerial profile for age 19. High-ceiling long-term asset (+18 POT gap), Non-EU slot required.',
      createdAt: now,
      attributes: {
        passing: 58, firstTouch: 56, dribbling: 51, finishing: 36, crossing: 42, tackling: 68, marking: 65, technique: 55,
        decisions: 60, vision: 53, composure: 61, workRate: 66, positioning: 66, offTheBall: 41, anticipation: 65, determination: 75,
        pace: 67, acceleration: 65, stamina: 68, strength: 74, agility: 59, balance: 63, jumpingReach: 77, naturalFitness: 74,
      },
    },
    {
      id: `sample_scout_gk_${Date.now()}_4`,
      name: 'Tereza Nováková',
      age: 23,
      nationality: 'Czechia',
      countryCode: 'CZ',
      euPassport: true,
      currentClub: 'Slovácko',
      league: '1. Liga Žen',
      position: 'Goalkeeper (GK)',
      dominantFoot: 'Right',
      heightCm: 178,
      contractExpiryDate: '2027-06-30',
      estimatedMarketValue: '€40K',
      estimatedWage: '€2,100/mo',
      ovr: 64,
      pot: 72,
      scaleSource: '1-100',
      decisionTag: 'Shortlisted',
      scoutNotes: 'Reliable shot-stopper with strong distribution. Clear upgrade over Israeli league GK average (+7).',
      createdAt: now,
      attributes: {
        passing: 60, firstTouch: 54, dribbling: 40, finishing: 22, crossing: 30, tackling: 25, marking: 25, technique: 58,
        decisions: 64, vision: 58, composure: 66, workRate: 64, positioning: 68, offTheBall: 35, anticipation: 66, determination: 70,
        pace: 52, acceleration: 54, stamina: 56, strength: 64, agility: 67, balance: 62, jumpingReach: 69, naturalFitness: 68,
        reflexes: 70, handling: 66, aerialReach: 68, commandOfArea: 63, kicking: 65, oneOnOnes: 67,
      },
    },
  ];
}

// ==========================================
// Israeli League 6-Club Cohort Helpers
// (FMInside does not index these 6 women's clubs directly;
// sortitoutsi.net tracks them via community FM updates.)
// ==========================================

export interface ILClubReference {
  id: string;
  nameEn: string;
  nameHe: string;
  searchQuery: string;
  sortitoutsiUrl: string;
  fminsideGoogleUrl: string;
  googleUrl: string;
}

export interface ILClubCohortDefinition {
  tier: 'top3' | 'avg';
  titleEn: string;
  titleHe: string;
  shortClubsEn: string;
  shortClubsHe: string;
  subtitleEn: string;
  subtitleHe: string;
  clubs: ILClubReference[];
}

function buildClubRef(id: string, nameEn: string, nameHe: string, searchQuery: string): ILClubReference {
  const qSort = encodeURIComponent(`site:sortitoutsi.net ${searchQuery}`);
  const qFm = encodeURIComponent(`site:fminside.net ${searchQuery}`);
  const qGoogle = encodeURIComponent(`${searchQuery} football manager women ratings`);
  return {
    id,
    nameEn,
    nameHe,
    searchQuery,
    sortitoutsiUrl: `https://www.google.com/search?q=${qSort}`,
    fminsideGoogleUrl: `https://www.google.com/search?q=${qFm}`,
    googleUrl: `https://www.google.com/search?q=${qGoogle}`,
  };
}

export const IL_CLUB_COHORTS: Record<'top3' | 'avg', ILClubCohortDefinition> = {
  top3: {
    tier: 'top3',
    titleEn: 'IL Top-3 / Title Contenders',
    titleHe: 'ממוצע צמרת ליגת העל (טופ 3)',
    shortClubsEn: 'Kiryat Gat · H. Jerusalem · ASA TA',
    shortClubsHe: 'קריית גת · ה. ירושלים · אס״א ת״א',
    subtitleEn: 'Reference cohort: M.S. Kiryat Gat, Hapoel Jerusalem & Maccabi ASA Tel Aviv',
    subtitleHe: 'קבוצות הייחוס: מ.ס. קריית גת, הפועל ירושלים ומכבי אס״א תל אביב',
    clubs: [
      buildClubRef('kiryat_gat', 'M.S. Kiryat Gat', 'מ.ס. קריית גת', 'Kiryat Gat women'),
      buildClubRef('hapoel_jerusalem', 'Hapoel Jerusalem', 'הפועל ירושלים', 'Hapoel Katamon Jerusalem women'),
      buildClubRef('asa_tel_aviv', 'Maccabi ASA Tel Aviv', 'מכבי אס״א ת״א', 'Maccabi ASA Tel Aviv women'),
    ],
  },
  avg: {
    tier: 'avg',
    titleEn: 'IL Starters Baseline',
    titleHe: 'ממוצע שחקניות הרכב (ליגת העל)',
    shortClubsEn: 'M. Holon · H. Ra\'anana · H. Tel Aviv',
    shortClubsHe: 'מ. חולון · ה. רעננה · ה. ת״א',
    subtitleEn: "Reference cohort: Maccabi Holon, Hapoel Ra'anana & Hapoel Tel Aviv",
    subtitleHe: 'קבוצות הייחוס: מכבי חולון, הפועל רעננה והפועל תל אביב',
    clubs: [
      buildClubRef('maccabi_holon', 'Maccabi Holon', 'מכבי חולון', 'Maccabi Holon women'),
      buildClubRef('hapoel_raanana', "Hapoel Ra'anana", 'הפועל רעננה', 'Hapoel Raanana women'),
      buildClubRef('hapoel_tel_aviv', 'Hapoel Tel Aviv', 'הפועל תל אביב', 'Hapoel Tel Aviv women'),
    ],
  },
};

export interface ClubSquadParsedRow {
  line: string;
  label: string;
  positionKey: BenchmarkPositionKey;
  rawRating: number;
  scaledRating: number;
}

export interface ClubSquadPositionAverage {
  positionKey: BenchmarkPositionKey;
  count: number;
  avgOvr: number;
  minOvr: number;
  maxOvr: number;
}

export interface ClubSquadParseResult {
  rows: ClubSquadParsedRow[];
  byPosition: Partial<Record<BenchmarkPositionKey, ClubSquadPositionAverage>>;
  detectedScale: '1-100' | '1-20';
  unmatchedCount: number;
}

function detectBenchmarkPosFromToken(text: string): BenchmarkPositionKey | null {
  const clean = text.toUpperCase().replace(/[^A-Z0-9/\s-]/g, ' ').trim();
  if (!clean) return null;

  // Check exact / multi-word roles first
  if (/\b(GOALKEEPER|GK|KEEPER)\b/.test(clean)) return 'GK';
  if (/\b(CENTRE[- ]?BACK|CENTER[- ]?BACK|CB|DC|SW|LIBERO)\b/.test(clean)) return 'CB';
  if (/\b(LEFT[- ]?BACK|RIGHT[- ]?BACK|FULL[- ]?BACK|WING[- ]?BACK|LB|RB|FB|DL|DR|WBL|WBR|WB)\b/.test(clean)) return 'FB';
  if (/\b(DEFENSIVE\s+MID|CDM|DM|ANCHOR)\b/.test(clean)) return 'DM';
  if (/\b(ATTACKING\s+MID|CAM|AMC|AM|TREQUARTISTA)\b/.test(clean)) return 'AM';
  if (/\b(CENTRAL\s+MID|CENTER\s+MID|CM|MC|BBM|MIDFIELDER|MID)\b/.test(clean)) return 'CM';
  if (/\b(WINGER|LEFT\s+WING|RIGHT\s+WING|LW|RW|LM|RM|ML|MR|AML|AMR|W)\b/.test(clean)) return 'W';
  if (/\b(STRIKER|FORWARD|CENTRE[- ]?FORWARD|CENTER[- ]?FORWARD|ST|CF|SS|FW)\b/.test(clean)) return 'ST';
  return null;
}

export function parseClubSquadRatings(
  rawText: string,
  scaleOverride: 'auto' | '1-100' | '1-20' = 'auto'
): ClubSquadParseResult {
  const lines = rawText
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  interface TempRow {
    line: string;
    label: string;
    positionKey: BenchmarkPositionKey;
    rawRating: number;
  }

  const tempRows: TempRow[] = [];
  let unmatchedCount = 0;

  for (const line of lines) {
    // Skip obvious CSV header lines
    if (/^(name|player|pos|position)\s*[,|\t]/i.test(line) && !/\d/.test(line)) {
      continue;
    }

    const parts = line
      .split(/[\t,|;]+/)
      .map(p => p.trim())
      .filter(Boolean);

    let posKey: BenchmarkPositionKey | null = null;
    let rawRating: number | null = null;
    let label = '';

    // Check explicit labeled rating first (e.g. "OVR 63", "CA: 12")
    const labeledMatch = line.match(/\b(?:ovr|rating|ca|score)\s*[:=-]?\s*(\d{1,3}(?:\.\d{1,2})?)\b/i);

    if (parts.length >= 2) {
      let posIdx = -1;
      for (let i = 0; i < parts.length; i++) {
        const candidate = detectBenchmarkPosFromToken(parts[i]);
        if (candidate && posKey === null) {
          posKey = candidate;
          posIdx = i;
          break;
        }
      }

      if (labeledMatch) {
        const val = parseFloat(labeledMatch[1]);
        if (val >= 1 && val <= 100) rawRating = val;
      } else {
        // Prefer the first numeric column AFTER the position column (avoids confusing age column)
        const searchOrder = [
          ...parts.slice(posIdx + 1),
          ...parts.slice(0, Math.max(0, posIdx)),
        ];
        for (const p of searchOrder) {
          const numMatch = p.match(/^(\d{1,3}(?:\.\d{1,2})?)$/);
          if (numMatch) {
            const val = parseFloat(numMatch[1]);
            if (val >= 1 && val <= 100) {
              rawRating = val;
              break;
            }
          }
        }
      }

      const namePart = parts.find((p, i) => i !== posIdx && !/^\d{1,3}(?:\.\d{1,2})?$/.test(p));
      label = namePart || parts[0];
    } else {
      // Unstructured single line: e.g. "Noa Levi CM 63" or "Dana Cohen ST 12"
      const posTokenMatch = line.match(
        /\b(GOALKEEPER|CENTRE[- ]?BACK|CENTER[- ]?BACK|LEFT[- ]?BACK|RIGHT[- ]?BACK|FULL[- ]?BACK|DEFENSIVE\s+MID|ATTACKING\s+MID|CENTRAL\s+MID|WINGER|STRIKER|FORWARD|GK|CB|DC|LB|RB|FB|DL|DR|WBL|WBR|WB|CDM|DM|CAM|AMC|AM|CM|MC|AML|AMR|LW|RW|LM|RM|ST|CF|FW)\b/i
      );
      if (posTokenMatch) {
        posKey = detectBenchmarkPosFromToken(posTokenMatch[0]);
        if (labeledMatch) {
          const val = parseFloat(labeledMatch[1]);
          if (val >= 1 && val <= 100) rawRating = val;
        } else {
          const afterPos = line.slice((posTokenMatch.index ?? 0) + posTokenMatch[0].length);
          const afterNum = afterPos.match(/(\d{1,3}(?:\.\d{1,2})?)/);
          if (afterNum) {
            const val = parseFloat(afterNum[1]);
            if (val >= 1 && val <= 100) rawRating = val;
          } else {
            const allNums = line.match(/(\d{1,3}(?:\.\d{1,2})?)/g);
            if (allNums && allNums.length > 0) {
              const val = parseFloat(allNums[allNums.length - 1]);
              if (val >= 1 && val <= 100) rawRating = val;
            }
          }
        }
        label = line.slice(0, posTokenMatch.index ?? 0).replace(/[-–:|]+$/, '').trim() || line;
      }
    }

    if (posKey && rawRating !== null) {
      tempRows.push({
        line,
        label: label.slice(0, 40),
        positionKey: posKey,
        rawRating,
      });
    } else {
      unmatchedCount += 1;
    }
  }

  const maxRaw = tempRows.length > 0 ? Math.max(...tempRows.map(r => r.rawRating)) : 60;
  const detectedScale: '1-100' | '1-20' =
    scaleOverride !== 'auto'
      ? scaleOverride
      : tempRows.length > 0 && maxRaw <= 20
      ? '1-20'
      : '1-100';

  const multiplier = detectedScale === '1-20' ? 5 : 1;

  const rows: ClubSquadParsedRow[] = tempRows.map(r => ({
    ...r,
    scaledRating: clampRating(r.rawRating * multiplier),
  }));

  const grouped: Partial<Record<BenchmarkPositionKey, number[]>> = {};
  for (const row of rows) {
    if (!grouped[row.positionKey]) grouped[row.positionKey] = [];
    grouped[row.positionKey]!.push(row.scaledRating);
  }

  const byPosition: Partial<Record<BenchmarkPositionKey, ClubSquadPositionAverage>> = {};
  for (const key of BENCHMARK_POSITION_KEYS) {
    const vals = grouped[key];
    if (!vals || vals.length === 0) continue;
    const sum = vals.reduce((acc, v) => acc + v, 0);
    byPosition[key] = {
      positionKey: key,
      count: vals.length,
      avgOvr: clampRating(sum / vals.length),
      minOvr: Math.min(...vals),
      maxOvr: Math.max(...vals),
    };
  }

  return {
    rows,
    byPosition,
    detectedScale,
    unmatchedCount,
  };
}

export function applyCohortAveragesToBenchmarks(
  current: Record<BenchmarkPositionKey, IsraeliPositionBenchmark>,
  tier: 'top3' | 'avg',
  byPosition: Partial<Record<BenchmarkPositionKey, ClubSquadPositionAverage>>
): Record<BenchmarkPositionKey, IsraeliPositionBenchmark> {
  const next: Record<BenchmarkPositionKey, IsraeliPositionBenchmark> = JSON.parse(JSON.stringify(current));

  for (const key of BENCHMARK_POSITION_KEYS) {
    const avg = byPosition[key];
    if (!avg) continue;
    const item = next[key];
    const base = tier === 'avg' ? item.avgOvr : item.top3Ovr;
    const delta = avg.avgOvr - base;

    if (tier === 'avg') {
      const nextRadar = { ...item.avgRadar };
      for (const a of RADAR_AXES) nextRadar[a.key] = clampRating(nextRadar[a.key] + delta);
      next[key] = {
        ...item,
        avgOvr: clampRating(avg.avgOvr),
        avgTechnical: clampRating(item.avgTechnical + delta),
        avgMental: clampRating(item.avgMental + delta),
        avgPhysical: clampRating(item.avgPhysical + delta),
        avgRadar: nextRadar,
      };
    } else {
      const nextRadar = { ...item.top3Radar };
      for (const a of RADAR_AXES) nextRadar[a.key] = clampRating(nextRadar[a.key] + delta);
      next[key] = {
        ...item,
        top3Ovr: clampRating(avg.avgOvr),
        top3Technical: clampRating(item.top3Technical + delta),
        top3Mental: clampRating(item.top3Mental + delta),
        top3Physical: clampRating(item.top3Physical + delta),
        top3Radar: nextRadar,
      };
    }
  }

  return next;
}

