import React, { useMemo, useState } from 'react';
import {
  Search,
  ExternalLink,
  RefreshCw,
  Copy,
  Check,
  Plus,
  Bookmark,
  BookmarkCheck,
  Trash2,
  Edit3,
  ArrowUpRight,
  AlertTriangle,
  ShieldCheck,
  BookOpen,
  ListChecks,
  X,
  FileText,
  Compass,
  Link2
} from 'lucide-react';
import {
  Language,
  MaleScoutAgentCategory,
  MaleScoutDecisionTag,
  MaleScoutTarget,
  PlayerPosition,
  TalkProspect,
  YouthCategory
} from '../types/player';

type MaleScoutTier =
  | 'ALL'
  | 'leumit'
  | 'youth_premier'
  | 'youth_u17'
  | 'youth_u16'
  | 'youth_u14_u15'
  | 'national_youth';

type MaleScoutPositionFilter =
  | 'ALL'
  | 'GK'
  | 'CB'
  | 'FB'
  | 'DM'
  | 'CM'
  | 'AM'
  | 'W'
  | 'ST';

type MaleScoutTimeframe = '3m' | '6m' | 'season_26_27' | '12m';

interface DiscoveredLead {
  name: string;
  birthYearOrAge: string;
  position: string;
  clubAndLeague: string;
  scoutingReason: string;
  agentIndication: string;
  agentCategory: MaleScoutAgentCategory;
  sourceTitle: string;
  sourceUrl: string;
  sourceVerified: boolean;
}

interface DirectSearchLink {
  id: string;
  group: 'senior' | 'youth' | 'media';
  labelHe: string;
  labelEn: string;
  descriptionHe: string;
  descriptionEn: string;
  url: string;
}

interface CitationSource {
  title: string;
  url: string;
}

interface SearchApiResponse {
  leads: DiscoveredLead[];
  gapsAndRecommendations: string;
  sources: CitationSource[];
  directSearchLinks: DirectSearchLink[];
  cached: boolean;
  quotaLimited?: boolean;
  errorMessage?: string;
  fetchedAt: string;
}

export interface MaleScoutingViewProps {
  targets: MaleScoutTarget[];
  onSaveTarget: (target: MaleScoutTarget) => void;
  onDeleteTarget: (target: MaleScoutTarget) => void;
  onPromoteToRecruitment: (target: MaleScoutTarget) => void;
  canDeletePlayers: boolean;
  language: Language;
}

const BIRTH_YEARS = [2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013];

const TIER_OPTIONS: Array<{
  id: MaleScoutTier;
  labelHe: string;
  labelEn: string;
  queryHe: string;
  queryEn: string;
}> = [
  {
    id: 'ALL',
    labelHe: 'הכל (לאומית + נוער U14–U19)',
    labelEn: 'All (Liga Leumit + Youth U14–U19)',
    queryHe: '("ליגה לאומית" OR "ליגת העל לנוער" OR "נערים א\'" OR "נערים ב\'" OR "נערים ג\'")',
    queryEn: '("Liga Leumit" OR "Israel U19" OR "Israel U17")'
  },
  {
    id: 'leumit',
    labelHe: 'ליגה לאומית בוגרים',
    labelEn: 'Liga Leumit (Senior)',
    queryHe: '"ליגה לאומית"',
    queryEn: '"Liga Leumit" Israel'
  },
  {
    id: 'youth_premier',
    labelHe: 'ליגת העל לנוער (U19)',
    labelEn: 'Youth Premier League (U19)',
    queryHe: '"ליגת העל לנוער" OR "נוער על"',
    queryEn: 'Israel U19 Youth Premier League'
  },
  {
    id: 'youth_u17',
    labelHe: "נערים א' על (U17)",
    labelEn: "Na'arim A Premier (U17)",
    queryHe: `"נערים א'"`,
    queryEn: 'Israel U17 youth'
  },
  {
    id: 'youth_u16',
    labelHe: "נערים ב' (U16)",
    labelEn: "Na'arim B (U16)",
    queryHe: `"נערים ב'"`,
    queryEn: 'Israel U16 youth'
  },
  {
    id: 'youth_u14_u15',
    labelHe: "נערים ג' / ילדים א' (U14–U15)",
    labelEn: "Na'arim C / U14–U15",
    queryHe: `"נערים ג'" OR "ילדים א'"`,
    queryEn: 'Israel U14 U15 youth'
  },
  {
    id: 'national_youth',
    labelHe: 'נבחרות צעירות (סגל / זימונים)',
    labelEn: 'Israel Youth National Teams',
    queryHe: '"נבחרת הנוער" OR "נבחרת הנערים" OR "סגל מורחב"',
    queryEn: 'Israel U19 OR U17 OR U16 national team squad'
  }
];

const POSITION_OPTIONS: Array<{
  id: MaleScoutPositionFilter;
  labelHe: string;
  labelEn: string;
  queryHe: string;
}> = [
  { id: 'ALL', labelHe: 'כל העמדות', labelEn: 'All Positions', queryHe: '' },
  { id: 'GK', labelHe: 'שוער', labelEn: 'Goalkeeper (GK)', queryHe: 'שוער' },
  { id: 'CB', labelHe: 'בלם', labelEn: 'Centre-Back (CB)', queryHe: 'בלם' },
  { id: 'FB', labelHe: 'מגן (ימין/שמאל)', labelEn: 'Full-Back (LB/RB)', queryHe: 'מגן' },
  { id: 'DM', labelHe: 'קשר אחורי (6)', labelEn: 'Holding Midfielder (6)', queryHe: '"קשר אחורי" OR "קשר 6"' },
  { id: 'CM', labelHe: 'קשר מרכזי (6/8)', labelEn: 'Central Midfielder (6/8)', queryHe: 'קשר' },
  { id: 'AM', labelHe: 'קשר התקפי (10)', labelEn: 'Attacking Midfielder (10)', queryHe: '"קשר התקפי"' },
  { id: 'W', labelHe: 'כנף / קיצוני', labelEn: 'Winger (LW/RW)', queryHe: 'כנף OR קיצוני' },
  { id: 'ST', labelHe: 'חלוץ', labelEn: 'Striker (ST)', queryHe: 'חלוץ' }
];

const TIMEFRAME_OPTIONS: Array<{
  id: MaleScoutTimeframe;
  labelHe: string;
  labelEn: string;
  tbs: string;
}> = [
  { id: '3m', labelHe: '3 חודשים אחרונים', labelEn: 'Last 3 months', tbs: 'qdr:m3' },
  { id: '6m', labelHe: '6 חודשים אחרונים', labelEn: 'Last 6 months', tbs: 'qdr:m6' },
  { id: 'season_26_27', labelHe: 'עונת 2026/27', labelEn: '2026/27 Season', tbs: 'qdr:y' },
  { id: '12m', labelHe: '12 חודשים אחרונים', labelEn: 'Last 12 months', tbs: 'qdr:y' }
];

const DECISION_TAGS: MaleScoutDecisionTag[] = [
  'Lead',
  'Verify Agent',
  'Watchlist',
  'Top Priority',
  'Has Agent',
  'Pass',
  'Promoted'
];

function buildClientDirectLinks(
  birthYearFrom: number,
  birthYearTo: number,
  tier: MaleScoutTier,
  position: MaleScoutPositionFilter,
  regionOrClubs: string,
  timeframe: MaleScoutTimeframe
): DirectSearchLink[] {
  const fromY = Math.min(birthYearFrom, birthYearTo);
  const toY = Math.max(birthYearFrom, birthYearTo);
  const tierMeta = TIER_OPTIONS.find(t => t.id === tier) || TIER_OPTIONS[0];
  const posMeta = POSITION_OPTIONS.find(p => p.id === position) || POSITION_OPTIONS[0];
  const tfMeta = TIMEFRAME_OPTIONS.find(t => t.id === timeframe) || TIMEFRAME_OPTIONS[1];
  const region = regionOrClubs.trim();
  const yearsHint = fromY === toY ? `${fromY}` : `${fromY}..${toY}`;

  const googleUrl = (query: string, useTbs = true) => {
    const base = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    return useTbs && tfMeta.tbs ? `${base}&tbs=${tfMeta.tbs}` : base;
  };

  return [
    {
      id: 'tm_no_agent',
      group: 'senior',
      labelHe: 'Transfermarkt — ללא סוכן / שדה ריק',
      labelEn: 'Transfermarkt — "No agent" / Blank',
      descriptionHe: `ישראלים (${yearsHint}) ב-${tierMeta.labelHe} עם אינדיקציה ראשונית ל-without agent`,
      descriptionEn: `Israeli leads (${yearsHint}) in ${tierMeta.labelEn} showing blank or "without agent"`,
      url: googleUrl(
        `(site:transfermarkt.com OR site:transfermarkt.co.il) Israel ${tierMeta.queryEn} ("without agent" OR "no agent") ${posMeta.id !== 'ALL' ? posMeta.labelEn : ''} ${region}`,
        false
      )
    },
    {
      id: 'ifa_scorers',
      group: 'youth',
      labelHe: 'התאחדות (football.org.il) — מלכי שערים / סגלים',
      labelEn: 'IFA (football.org.il) — Scorers & Call-ups',
      descriptionHe: `דיווחי ליגות, מלכי שערים וזימוני נבחרות צעירות (${yearsHint})`,
      descriptionEn: `Official league reports, top scorers & youth national call-ups (${yearsHint})`,
      url: googleUrl(
        `site:football.org.il ${tierMeta.queryHe} ("מלכי שערים" OR "שער" OR "נבחרת" OR "סגל") ${region}`
      )
    },
    {
      id: 'one_signings',
      group: 'media',
      labelHe: 'ONE — החתמות והקפצות (ללא "באמצעות סוכנו")',
      labelEn: 'ONE — Signings (Exclude Agent Phrase)',
      descriptionHe: 'הודעות "חתם ב" / "הוקפץ לבוגרים" / "עלה מהנוער" ללא אזכור סוכן',
      descriptionEn: 'Excludes articles mentioning "באמצעות סוכנו" to surface leads to verify',
      url: googleUrl(
        `site:one.co.il ${tierMeta.queryHe} ("חתם ב" OR "האריך חוזה" OR "הוקפץ לבוגרים" OR "עלה מהנוער") -"באמצעות סוכנו" ${posMeta.queryHe} ${region}`
      )
    },
    {
      id: 'sport5_youth',
      group: 'media',
      labelHe: 'Sport5 — סיקור נוער ולאומית',
      labelEn: 'Sport5 — Youth & Liga Leumit',
      descriptionHe: 'ידיעות החתמה, שלושערים וזימונים לנבחרות צעירות',
      descriptionEn: 'Signings, standout performances, and youth national call-ups',
      url: googleUrl(
        `site:sport5.co.il ${tierMeta.queryHe} ("חתם" OR "נבחרת" OR "נוער" OR "שלושער") -"באמצעות סוכנו" ${posMeta.queryHe} ${region}`
      )
    },
    {
      id: 'walla_israelhayom',
      group: 'media',
      labelHe: 'Walla & ישראל היום — אזכורים והודעות',
      labelEn: 'Walla & Israel Hayom — News',
      descriptionHe: 'מציאת קידומים מהנוער ושחקנים בולטים בלאומית',
      descriptionEn: 'Youth promotions and standout Liga Leumit performers',
      url: googleUrl(
        `(site:walla.co.il OR site:israelhayom.co.il) ${tierMeta.queryHe} ("חתם" OR "עלה מהנוער" OR "נבחרת" OR "מצטיין") -"באמצעות סוכנו" ${region}`
      )
    },
    {
      id: 'local_youth_sites',
      group: 'youth',
      labelHe: 'אתרי שטח (Davar1 / Goler1 / Emesh)',
      labelEn: 'Local Media (Davar1 / Goler1 / Emesh)',
      descriptionHe: 'סיקור עומק של ליגות נוער, נערים וליגה לאומית',
      descriptionEn: 'Grassroots Israeli youth academies and lower-tier senior coverage',
      url: googleUrl(
        `(site:davar1.co.il OR site:goler1.co.il OR site:emesh.co.il) ${tierMeta.queryHe} ("חתם" OR "נוער" OR "נערים" OR "שער" OR "הוקפץ") ${region}`
      )
    }
  ];
}

function buildDefaultGapsText(fromY: number, toY: number, tier: MaleScoutTier): string {
  const tierMeta = TIER_OPTIONS.find(t => t.id === tier) || TIER_OPTIONS[0];
  return [
    `עבור טווח השנתונים ${Math.min(fromY, toY)}–${Math.max(fromY, toY)} ב${tierMeta.labelHe}, חלק גדול מהנתונים בליגות נערים (U14–U16) ודוחות הדקות המדויקים אינם מאונדקסים באופן מלא במנועי חיפוש ציבוריים.`,
    `צעדי המשך מומלצים: (1) לעבור ישירות על טבלאות מלכי השערים ודוחות המשחק באתר ההתאחדות (football.org.il) לפי מחוז וליגה; (2) לאמת כל שם מול שדה הסוכן ב-Transfermarkt ומול הודעות רשמיות של המועדון ("באמצעות סוכנו" לעומת ללא אזכור סוכן); (3) לצפות בתקצירים/משחקים מלאים ב-Veo / Pixellot או במגרש לפני פנייה ראשונית.`
  ].join('\n');
}

function inferPlayerPosition(posText: string): PlayerPosition {
  const p = posText.toLowerCase();
  if (p.includes('gk') || p.includes('שוער')) return 'Goalkeeper (GK)';
  if (p.includes('cb') || p.includes('בלם')) return 'Centre-Back (CB)';
  if (p.includes('lb') || p.includes('מגן שמאל')) return 'Left-Back (LB)';
  if (p.includes('rb') || p.includes('מגן ימין') || p.includes('מגן')) return 'Right-Back (RB)';
  if (p.includes('dm') || p.includes('אחורי') || p.includes('6')) return 'Defensive Midfield (CDM)';
  if (p.includes('am') || p.includes('התקפי') || p.includes('10')) return 'Attacking Midfield (CAM)';
  if (p.includes('lw') || p.includes('כנף שמאל')) return 'Left Winger (LW)';
  if (p.includes('rw') || p.includes('כנף ימין') || p.includes('כנף') || p.includes('קיצוני')) return 'Right Winger (RW)';
  if (p.includes('st') || p.includes('חלוץ') || p.includes('cf')) return 'Striker (ST)';
  return 'Central Midfield (CM)';
}

function inferYouthCategory(birthYearOrAge: string, clubAndLeague: string): YouthCategory {
  const combined = `${birthYearOrAge} ${clubAndLeague}`;
  if (combined.includes('2012') || combined.includes('2013') || combined.includes('U14')) return 'U14';
  if (combined.includes('2011') || combined.includes('U15') || combined.includes("ילדים א'")) return 'U15';
  if (combined.includes('2010') || combined.includes('U16') || combined.includes("נערים ב'")) return 'U16';
  if (combined.includes('2009') || combined.includes('U17') || combined.includes("נערים א'")) return 'U17';
  if (combined.includes('2007') || combined.includes('2008') || combined.includes('U19') || combined.includes('נוער')) return 'U19';
  return 'Senior';
}

function inferAgeFromText(birthYearOrAge: string): number {
  const yearMatch = birthYearOrAge.match(/\b(200[4-9]|201[0-3])\b/);
  if (yearMatch) return Math.max(13, Math.min(22, 2026 - Number(yearMatch[1])));
  const ageMatch = birthYearOrAge.match(/\b(1[3-9]|2[0-2])\b/);
  if (ageMatch) return Number(ageMatch[1]);
  return 18;
}

export function maleScoutToTalkProspectDraft(
  target: MaleScoutTarget,
  language: Language
): TalkProspect {
  const nowIso = new Date().toISOString();
  const [clubPart, ...leagueParts] = target.clubAndLeague.split(/[·|\-,]/).map(s => s.trim()).filter(Boolean);
  const age = inferAgeFromText(target.birthYearOrAge);
  const birthYearMatch = target.birthYearOrAge.match(/\b(200[4-9]|201[0-3])\b/);
  const notesLines = [
    language === 'he' ? `סיבה מקצועית למעקב: ${target.scoutingReason}` : `Scouting rationale: ${target.scoutingReason}`,
    language === 'he' ? `אינדיקציה לסוכן: ${target.agentIndication}` : `Agent indication: ${target.agentIndication}`,
    target.sourceUrl ? `${language === 'he' ? 'מקור מאומת' : 'Verified source'}: ${target.sourceUrl}` : '',
    target.notes || ''
  ].filter(Boolean);

  return {
    id: `prospect-m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: target.name,
    gender: 'Male',
    photoUrl: '',
    age,
    birthDate: birthYearMatch ? `${birthYearMatch[1]}-01-01` : '',
    nationality: 'Israel',
    countryCode: 'IL',
    currentClub: clubPart || target.clubAndLeague || (language === 'he' ? 'לא אומת ברשת' : 'Not verified online'),
    league: leagueParts.join(' · ') || (language === 'he' ? 'ישראל' : 'Israel'),
    position: inferPlayerPosition(target.position),
    youthCategory: inferYouthCategory(target.birthYearOrAge, target.clubAndLeague),
    scope: 'Local',
    talkStage: 'Scouting & Video',
    priority: target.decisionTag === 'Top Priority' ? 'High' : 'Medium',
    windowRelevance: 'Summer Window',
    assignedAgent: '',
    videoUrl: '',
    videoTitle: '',
    scoutingReport: {
      strengths: target.scoutingReason ? [target.scoutingReason] : [],
      areasToImprove: [],
      tacticalFit: target.position,
      dominantFoot: 'Right',
      heightCm: 0,
      internationalCaps: 0,
      estimatedWageWeekly: ''
    },
    conversationHistory: [
      {
        id: `log-${Date.now()}`,
        date: nowIso.slice(0, 10),
        channel: 'Phone',
        summary: language === 'he'
          ? `הועבר מסקאוטינג גברים. אינדיקציית סוכן: ${target.agentIndication}`
          : `Promoted from Male Scouting. Agent check: ${target.agentIndication}`,
        nextAction: language === 'he' ? 'אימות ייצוג סוכן וצפייה בוידאו (Veo/Pixellot)' : 'Verify agent status & review match video',
        loggedBy: 'Scouting Desk'
      }
    ],
    generalNotes: notesLines.join('\n'),
    createdAt: nowIso
  };
}

function getAgentBadgeClasses(cat: MaleScoutAgentCategory): string {
  switch (cat) {
    case 'not_mentioned':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30';
    case 'tm_blank':
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30';
    case 'has_agent':
      return 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  }
}

function getAgentCategoryLabel(cat: MaleScoutAgentCategory, isHe: boolean): string {
  switch (cat) {
    case 'not_mentioned': return isHe ? 'לא צוין סוכן' : 'Not Mentioned';
    case 'tm_blank': return isHe ? 'TM ריק / דורש אימות' : 'TM Blank (Verify)';
    case 'has_agent': return isHe ? 'צוין סוכן' : 'Has Agent';
    default: return isHe ? 'דורש בדיקה' : 'Needs Verification';
  }
}

function sanitizeSafeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '';
}

function buildHebrewMarkdownReport(
  rows: Array<Pick<DiscoveredLead, 'name' | 'birthYearOrAge' | 'position' | 'clubAndLeague' | 'scoutingReason' | 'agentIndication' | 'sourceTitle' | 'sourceUrl'>>,
  gapsText: string
): string {
  const cleanCell = (v: string) => (v || 'לא אומת ברשת').replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ').trim();
  const header = '| שם השחקן | שנתון / גיל | עמדה | קבוצה וליגה | סיבה מקצועית למעקב (שערים/דקות/קידום/נבחרת) | אינדיקציה לסוכן (לא צוין / TM ריק / דורש בדיקה) | קישור/מקור מאומת |';
  const sep = '| --- | --- | --- | --- | --- | --- | --- |';
  const body = rows.map(r => {
    const srcCell = r.sourceUrl ? `[${cleanCell(r.sourceTitle || 'מקור')}](${r.sourceUrl})` : 'לא אומת ברשת';
    return `| ${cleanCell(r.name)} | ${cleanCell(r.birthYearOrAge)} | ${cleanCell(r.position)} | ${cleanCell(r.clubAndLeague)} | ${cleanCell(r.scoutingReason)} | ${cleanCell(r.agentIndication)} | ${srcCell} |`;
  });
  return [
    header,
    sep,
    ...(body.length > 0 ? body : ['| לא נמצאו תוצאות מאומתות | — | — | — | — | — | — |']),
    '',
    '### פערים והמלצות להמשך סקאוטינג',
    gapsText.trim()
  ].join('\n');
}

export const MaleScoutingView: React.FC<MaleScoutingViewProps> = ({
  targets,
  onSaveTarget,
  onDeleteTarget,
  onPromoteToRecruitment,
  canDeletePlayers,
  language
}) => {
  const isHe = language === 'he';

  const [viewMode, setViewMode] = useState<'research' | 'shortlist' | 'rules'>('research');

  // Search parameters
  const [birthYearFrom, setBirthYearFrom] = useState<number>(2006);
  const [birthYearTo, setBirthYearTo] = useState<number>(2009);
  const [tier, setTier] = useState<MaleScoutTier>('ALL');
  const [position, setPosition] = useState<MaleScoutPositionFilter>('ALL');
  const [regionOrClubs, setRegionOrClubs] = useState<string>('');
  const [timeframe, setTimeframe] = useState<MaleScoutTimeframe>('6m');

  // Grounded search state
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [hasSearched, setHasSearched] = useState<boolean>(false);
  const [discoveredLeads, setDiscoveredLeads] = useState<DiscoveredLead[]>([]);
  const [sources, setSources] = useState<CitationSource[]>([]);
  const [gapsText, setGapsText] = useState<string>('');
  const [searchWarning, setSearchWarning] = useState<string | null>(null);
  const [lastFetchedAt, setLastFetchedAt] = useState<string | null>(null);
  const [copiedReport, setCopiedReport] = useState<boolean>(false);

  // Shortlist filtering
  const [shortlistQuery, setShortlistQuery] = useState<string>('');
  const [shortlistAgentFilter, setShortlistAgentFilter] = useState<'ALL' | MaleScoutAgentCategory>('ALL');

  // Add/Edit Lead modal
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingLeadId, setEditingLeadId] = useState<string | null>(null);
  const [formName, setFormName] = useState<string>('');
  const [formBirthYearOrAge, setFormBirthYearOrAge] = useState<string>('');
  const [formPosition, setFormPosition] = useState<string>('');
  const [formClubAndLeague, setFormClubAndLeague] = useState<string>('');
  const [formReason, setFormReason] = useState<string>('');
  const [formAgentIndication, setFormAgentIndication] = useState<string>('');
  const [formAgentCategory, setFormAgentCategory] = useState<MaleScoutAgentCategory>('needs_verification');
  const [formSourceTitle, setFormSourceTitle] = useState<string>('');
  const [formSourceUrl, setFormSourceUrl] = useState<string>('');
  const [formDecisionTag, setFormDecisionTag] = useState<MaleScoutDecisionTag>('Verify Agent');
  const [formNotes, setFormNotes] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  const directLinks = useMemo(
    () => buildClientDirectLinks(birthYearFrom, birthYearTo, tier, position, regionOrClubs, timeframe),
    [birthYearFrom, birthYearTo, tier, position, regionOrClubs, timeframe]
  );

  const activeGapsText = gapsText || buildDefaultGapsText(birthYearFrom, birthYearTo, tier);

  const savedLeadNamesSet = useMemo(
    () => new Set(targets.map(t => t.name.trim().toLowerCase())),
    [targets]
  );

  const filteredShortlist = useMemo(() => {
    const q = shortlistQuery.trim().toLowerCase();
    return targets
      .filter(t => shortlistAgentFilter === 'ALL' || t.agentCategory === shortlistAgentFilter)
      .filter(t => {
        if (!q) return true;
        return (
          t.name.toLowerCase().includes(q) ||
          t.clubAndLeague.toLowerCase().includes(q) ||
          t.position.toLowerCase().includes(q) ||
          t.scoutingReason.toLowerCase().includes(q) ||
          t.agentIndication.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));
  }, [targets, shortlistQuery, shortlistAgentFilter]);

  const handleRunSearch = async (forceRefresh = false) => {
    setIsSearching(true);
    setSearchWarning(null);
    setHasSearched(true);

    try {
      const response = await fetch('/api/male-scouting-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          birthYearFrom: Math.min(birthYearFrom, birthYearTo),
          birthYearTo: Math.max(birthYearFrom, birthYearTo),
          tier,
          position,
          regionOrClubs: regionOrClubs.trim() || undefined,
          timeframe,
          forceRefresh
        })
      });

      const data = (await response.json()) as SearchApiResponse;
      setDiscoveredLeads(Array.isArray(data?.leads) ? data.leads : []);
      setSources(Array.isArray(data?.sources) ? data.sources : []);
      if (data?.gapsAndRecommendations) {
        setGapsText(data.gapsAndRecommendations);
      } else {
        setGapsText(buildDefaultGapsText(birthYearFrom, birthYearTo, tier));
      }
      setLastFetchedAt(data?.fetchedAt || new Date().toISOString());

      if (data?.errorMessage) {
        setSearchWarning(data.errorMessage);
      } else if (!response.ok) {
        setSearchWarning(
          isHe
            ? 'לא ניתן היה להשלים חיפוש מאומת כרגע. השתמשו בקישורים הישירים למטה.'
            : 'Could not complete live grounded search right now. Use the direct research links below.'
        );
      }
    } catch {
      setDiscoveredLeads([]);
      setSources([]);
      setGapsText(buildDefaultGapsText(birthYearFrom, birthYearTo, tier));
      setSearchWarning(
        isHe
          ? 'שגיאת חיבור לשרת החיפוש. הקישורים הישירים למטה פעילים לעבודה ידנית.'
          : 'Could not reach the search endpoint. Direct research links below remain active.'
      );
    } finally {
      setIsSearching(false);
    }
  };

  const handleSaveDiscoveredLead = (lead: DiscoveredLead) => {
    const nowIso = new Date().toISOString();
    const newTarget: MaleScoutTarget = {
      id: `mscout-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: lead.name,
      birthYearOrAge: lead.birthYearOrAge,
      position: lead.position,
      clubAndLeague: lead.clubAndLeague,
      scoutingReason: lead.scoutingReason,
      agentIndication: lead.agentIndication,
      agentCategory: lead.agentCategory,
      sourceTitle: lead.sourceTitle,
      sourceUrl: lead.sourceUrl,
      sourceVerified: lead.sourceVerified,
      decisionTag: lead.agentCategory === 'has_agent' ? 'Has Agent' : 'Verify Agent',
      createdAt: nowIso,
      updatedAt: nowIso
    };
    onSaveTarget(newTarget);
  };

  const handleCopyMarkdown = async (mode: 'research' | 'shortlist') => {
    const rows = mode === 'research' ? discoveredLeads : filteredShortlist;
    const md = buildHebrewMarkdownReport(rows, activeGapsText);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2500);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const openAddModal = () => {
    setEditingLeadId(null);
    setFormName('');
    setFormBirthYearOrAge('');
    setFormPosition('');
    setFormClubAndLeague('');
    setFormReason('');
    setFormAgentIndication('');
    setFormAgentCategory('needs_verification');
    setFormSourceTitle('');
    setFormSourceUrl('');
    setFormDecisionTag('Verify Agent');
    setFormNotes('');
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (lead: MaleScoutTarget) => {
    setEditingLeadId(lead.id);
    setFormName(lead.name);
    setFormBirthYearOrAge(lead.birthYearOrAge);
    setFormPosition(lead.position);
    setFormClubAndLeague(lead.clubAndLeague);
    setFormReason(lead.scoutingReason);
    setFormAgentIndication(lead.agentIndication);
    setFormAgentCategory(lead.agentCategory);
    setFormSourceTitle(lead.sourceTitle);
    setFormSourceUrl(lead.sourceUrl);
    setFormDecisionTag(lead.decisionTag);
    setFormNotes(lead.notes || '');
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSubmitModal = (e: React.FormEvent) => {
    e.preventDefault();
    const name = formName.trim();
    const safeUrl = sanitizeSafeUrl(formSourceUrl);
    if (!name) {
      setFormError(isHe ? 'חובה להזין שם שחקן.' : 'Player name is required.');
      return;
    }
    if (formSourceUrl.trim() && !safeUrl) {
      setFormError(isHe ? 'קישור מקור חייב להתחיל ב-https:// או http://' : 'Source URL must start with https:// or http://');
      return;
    }

    const existing = editingLeadId ? targets.find(t => t.id === editingLeadId) : undefined;
    const nowIso = new Date().toISOString();
    let defaultHost = '';
    if (safeUrl) {
      try { defaultHost = new URL(safeUrl).hostname.replace(/^www\./, ''); } catch { /* ignore */ }
    }

    onSaveTarget({
      id: editingLeadId || `mscout-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      birthYearOrAge: formBirthYearOrAge.trim() || 'לא אומת ברשת',
      position: formPosition.trim() || 'לא אומת ברשת',
      clubAndLeague: formClubAndLeague.trim() || 'לא אומת ברשת',
      scoutingReason: formReason.trim() || 'לא אומת ברשת',
      agentIndication: formAgentIndication.trim() || 'דורש בדיקה',
      agentCategory: formAgentCategory,
      sourceTitle: formSourceTitle.trim() || defaultHost || (isHe ? 'מקור ידני' : 'Manual Source'),
      sourceUrl: safeUrl,
      sourceVerified: Boolean(safeUrl),
      decisionTag: formDecisionTag,
      notes: formNotes.trim() || undefined,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso
    });
    setIsModalOpen(false);
  };

  const applyPreset = (fromY: number, toY: number, nextTier: MaleScoutTier) => {
    setBirthYearFrom(fromY);
    setBirthYearTo(toY);
    setTier(nextTier);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto w-full space-y-5">
      {/* Top Title & Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {isHe ? 'סקאוטינג גברים — ישראל (גילאי 13–22)' : 'Male Scouting — Israel (Ages 13–22)'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {isHe
              ? 'איתור לידים ישראלים (שנתונים 2004–2013) מליגה לאומית ואקדמיות נוער U14–U19 על בסיס מקורות מאומתים בלבד.'
              : 'Verified Israeli prospect research (birth years 2004–2013) across Liga Leumit and U14–U19 academies using strictly indexed sources.'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-gold-500 text-white dark:text-slate-950 text-xs font-bold hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            {isHe ? 'הוסף ליד מאומת' : 'Add Verified Lead'}
          </button>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        {[
          {
            id: 'research' as const,
            label: isHe ? 'מחקר וחיפוש' : 'Research & Search',
            icon: Search,
            count: discoveredLeads.length > 0 ? discoveredLeads.length : undefined
          },
          {
            id: 'shortlist' as const,
            label: isHe ? 'מאגר לידים שמורים' : 'Saved Leads',
            icon: Bookmark,
            count: targets.length
          },
          {
            id: 'rules' as const,
            label: isHe ? 'כללי אימות וצ׳קליסט' : 'Rules & Verification',
            icon: ShieldCheck,
            count: undefined
          }
        ].map(tab => {
          const Icon = tab.icon;
          const active = viewMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition-colors whitespace-nowrap ${
                active
                  ? 'border-gold-500 text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className="text-[11px] font-mono-tabular px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* MODE 1: RESEARCH & SEARCH */}
      {viewMode === 'research' && (
        <div className="space-y-5">
          {/* Dark Research Command Panel */}
          <div className="bg-[#0F172A] text-white rounded-2xl border border-slate-800 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Compass className="w-5 h-5 text-emerald-400 shrink-0" />
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold">
                    {isHe ? 'פרמטרי חיפוש — סקאוטינג ישראל (2004–2013)' : 'Search Parameters — Israel Scouting (2004–2013)'}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {isHe
                      ? 'Transfermarkt · התאחדות (football.org.il) · ONE · Sport5 · Walla · ישראל היום · Davar1 / Goler1 / Emesh'
                      : 'Transfermarkt · IFA (football.org.il) · ONE · Sport5 · Walla · Israel Hayom · Davar1 / Goler1 / Emesh'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => applyPreset(2004, 2008, 'leumit')}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
                >
                  {isHe ? 'לאומית (2004–2008)' : 'Leumit (04–08)'}
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset(2007, 2009, 'youth_premier')}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
                >
                  {isHe ? 'נוער על (2007–2009)' : 'U19 Premier (07–09)'}
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset(2009, 2013, 'youth_u17')}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
                >
                  {isHe ? 'נערים (2009–2013)' : 'Youth (09–13)'}
                </button>
              </div>
            </div>

            {/* Filter Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  {isHe ? 'משנתון' : 'Birth Year From'}
                </label>
                <select
                  value={birthYearFrom}
                  onChange={e => setBirthYearFrom(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-400"
                >
                  {BIRTH_YEARS.map(y => (
                    <option key={y} value={y}>{y} ({2026 - y})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  {isHe ? 'עד שנתון' : 'Birth Year To'}
                </label>
                <select
                  value={birthYearTo}
                  onChange={e => setBirthYearTo(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-400"
                >
                  {BIRTH_YEARS.map(y => (
                    <option key={y} value={y}>{y} ({2026 - y})</option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-2">
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  {isHe ? 'ליגה / מסגרת' : 'League / Tier'}
                </label>
                <select
                  value={tier}
                  onChange={e => setTier(e.target.value as MaleScoutTier)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-400"
                >
                  {TIER_OPTIONS.map(opt => (
                    <option key={opt.id} value={opt.id}>{isHe ? opt.labelHe : opt.labelEn}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  {isHe ? 'עמדה' : 'Position'}
                </label>
                <select
                  value={position}
                  onChange={e => setPosition(e.target.value as MaleScoutPositionFilter)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-400"
                >
                  {POSITION_OPTIONS.map(opt => (
                    <option key={opt.id} value={opt.id}>{isHe ? opt.labelHe : opt.labelEn}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  {isHe ? 'טווח זמן' : 'Timeframe'}
                </label>
                <select
                  value={timeframe}
                  onChange={e => setTimeframe(e.target.value as MaleScoutTimeframe)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-400"
                >
                  {TIMEFRAME_OPTIONS.map(opt => (
                    <option key={opt.id} value={opt.id}>{isHe ? opt.labelHe : opt.labelEn}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
              <div className="flex-1">
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  {isHe ? 'אזור / מועדונים ספציפיים (אופציונלי)' : 'Region / Specific Clubs (optional)'}
                </label>
                <input
                  type="text"
                  value={regionOrClubs}
                  onChange={e => setRegionOrClubs(e.target.value)}
                  placeholder={isHe ? 'למשל: מרכז / שרון / צפון / הפועל כפר סבא, מכבי נתניה' : 'e.g. Center / Sharon / Hapoel Kfar Saba, Maccabi Netanya'}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSearching}
                  onClick={() => handleRunSearch(false)}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-extrabold text-xs sm:text-sm transition-colors"
                >
                  {isSearching ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                  {isSearching
                    ? (isHe ? 'מחפש מקורות מאומתים...' : 'Searching verified sources...')
                    : (isHe ? 'הרץ חיפוש מאומת' : 'Run Grounded Search')}
                </button>

                <button
                  type="button"
                  disabled={isSearching}
                  onClick={() => handleRunSearch(true)}
                  title={isHe ? 'רענן ללא מטמון' : 'Force refresh search'}
                  className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 disabled:opacity-50 transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {searchWarning && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-400/35 text-amber-200 text-xs">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                <div className="space-y-1">
                  <p className="font-semibold">{searchWarning}</p>
                  <p className="text-[11px] text-amber-200/80">
                    {isHe
                      ? 'לא הומצאו שמות שחקנים — כל ליד חייב להתבסס על מקור רשת אמיתי ומאומת.'
                      : 'No player names were fabricated — every lead must come from a real, verifiable online source.'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Structured 7-Column Hebrew Report Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-gold-600 dark:text-gold-400" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {isHe ? 'תוצאות חיפוש מאומתות (טבלת 7 עמודות)' : 'Verified Search Results (7-Column Hebrew Table)'}
                </h3>
                {lastFetchedAt && (
                  <span className="text-[11px] text-slate-400 font-mono-tabular">
                    · {new Date(lastFetchedAt).toLocaleTimeString(isHe ? 'he-IL' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleCopyMarkdown('research')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
              >
                {copiedReport ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedReport
                  ? (isHe ? 'הועתק דוח עברי!' : 'Copied Hebrew Report!')
                  : (isHe ? 'העתק דוח (Markdown)' : 'Copy Hebrew Report')}
              </button>
            </div>

            <div className="overflow-x-auto" dir="rtl">
              <table className="w-full text-right border-collapse min-w-[980px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
                    <th className="py-2.5 px-3">שם השחקן</th>
                    <th className="py-2.5 px-3">שנתון / גיל</th>
                    <th className="py-2.5 px-3">עמדה</th>
                    <th className="py-2.5 px-3">קבוצה וליגה</th>
                    <th className="py-2.5 px-3">סיבה מקצועית למעקב (שערים/דקות/קידום/נבחרת)</th>
                    <th className="py-2.5 px-3">אינדיקציה לסוכן (לא צוין / TM ריק / דורש בדיקה)</th>
                    <th className="py-2.5 px-3">קישור/מקור מאומת</th>
                    <th className="py-2.5 px-3 text-center">שמירה</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {discoveredLeads.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 px-4 text-center text-slate-500 dark:text-slate-400">
                        {hasSearched
                          ? 'לא נמצאו לידים מאומתים בריצה זו. השתמשו בקישורי המקור הישירים למטה (Transfermarkt, ההתאחדות, ONE, Sport5, Walla) ושמרו כל שחקן מאומת ידנית למאגר הלידים.'
                          : 'בחרו שנתונים, ליגה ועמדה ולחצו "הרץ חיפוש מאומת", או פתחו את קישורי המקור הישירים למטה כדי לאסוף לידים מאומתים.'}
                      </td>
                    </tr>
                  ) : (
                    discoveredLeads.map((lead, idx) => {
                      const alreadySaved = savedLeadNamesSet.has(lead.name.trim().toLowerCase());
                      return (
                        <tr key={`${lead.name}-${idx}`} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 align-top">
                          <td className="py-3 px-3 font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                            {lead.name}
                          </td>
                          <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap font-mono-tabular">
                            {lead.birthYearOrAge}
                          </td>
                          <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {lead.position}
                          </td>
                          <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                            {lead.clubAndLeague}
                          </td>
                          <td className="py-3 px-3 text-slate-700 dark:text-slate-300 max-w-[260px]">
                            {lead.scoutingReason}
                          </td>
                          <td className="py-3 px-3 max-w-[220px]">
                            <span className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-bold mb-1 ${getAgentBadgeClasses(lead.agentCategory)}`}>
                              {getAgentCategoryLabel(lead.agentCategory, true)}
                            </span>
                            <div className="text-[11px] text-slate-600 dark:text-slate-400">
                              {lead.agentIndication}
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <a
                              href={lead.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-bold"
                            >
                              <span className="truncate max-w-[140px]">{lead.sourceTitle}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </a>
                            {!lead.sourceVerified && (
                              <div className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5">
                                דורש פתיחה ואימות קישור
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <button
                              type="button"
                              disabled={alreadySaved}
                              onClick={() => handleSaveDiscoveredLead(lead)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                                alreadySaved
                                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30 cursor-default'
                                  : 'bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {alreadySaved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                              {alreadySaved ? 'נשמר' : 'שמור ליד'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Grounded Citations returned from search */}
          {sources.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-200">
                <Link2 className="w-4 h-4 text-blue-500" />
                {isHe ? 'מקורות רשת שנסרקו בריצה זו' : 'Indexed Sources Cited in This Run'}
              </div>
              <div className="flex flex-wrap gap-2">
                {sources.map(src => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline max-w-[260px]"
                  >
                    <span className="truncate">{src.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Direct Source Launcher Pack — Always Available */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {isHe ? 'קישורי מחקר ישירים ומסוננים מראש (פועלים תמיד)' : 'Direct Pre-Filtered Source Launchers (Always Available)'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isHe
                    ? 'מתעדכנים אוטומטית לפי השנתונים, הליגה, העמדה, האזור וטווח הזמן שבחרתם למעלה — כולל סינון -"באמצעות סוכנו".'
                    : 'Auto-built from your selected birth years, tier, position, region, and timeframe — including -"באמצעות סוכנו" filtering.'}
                </p>
              </div>
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                {isHe ? 'שמור ממצא מאומת' : 'Save verified finding'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {directLinks.map(link => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="group p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 hover:border-gold-400 dark:hover:border-gold-500/60 hover:bg-white dark:hover:bg-slate-800 transition-all flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white group-hover:text-gold-700 dark:group-hover:text-gold-300">
                        {isHe ? link.labelHe : link.labelEn}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-gold-600 shrink-0 mt-0.5" />
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      {isHe ? link.descriptionHe : link.descriptionEn}
                    </p>
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {link.group === 'senior'
                      ? (isHe ? 'לאומית / Transfermarkt' : 'Senior / Transfermarkt')
                      : link.group === 'youth'
                      ? (isHe ? 'נוער ואקדמיות' : 'Youth & Academies')
                      : (isHe ? 'תקשורת ספורט ישראלית' : 'Israeli Sports Media')}
                  </div>
                </a>
              ))}
            </div>
          </div>

          {/* Required Hebrew Section: פערים והמלצות להמשך סקאוטינג */}
          <div
            dir="rtl"
            className="bg-slate-50 dark:bg-slate-900/70 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-2"
          >
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              פערים והמלצות להמשך סקאוטינג
            </h3>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
              {activeGapsText}
            </p>
          </div>
        </div>
      )}

      {/* MODE 2: SAVED LEADS SHORTLIST */}
      {viewMode === 'shortlist' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                <input
                  type="text"
                  value={shortlistQuery}
                  onChange={e => setShortlistQuery(e.target.value)}
                  placeholder={isHe ? 'חפש לפי שם, קבוצה, עמדה או סוכן...' : 'Filter by name, club, position, or agent note...'}
                  className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-gold-500"
                />
              </div>
              <select
                value={shortlistAgentFilter}
                onChange={e => setShortlistAgentFilter(e.target.value as 'ALL' | MaleScoutAgentCategory)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                <option value="ALL">{isHe ? 'כל סטטוסי הסוכן' : 'All Agent Indications'}</option>
                <option value="not_mentioned">{isHe ? 'לא צוין סוכן' : 'Not Mentioned'}</option>
                <option value="tm_blank">{isHe ? 'TM ריק / דורש אימות' : 'TM Blank'}</option>
                <option value="needs_verification">{isHe ? 'דורש בדיקה' : 'Needs Verification'}</option>
                <option value="has_agent">{isHe ? 'צוין סוכן' : 'Has Agent'}</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => handleCopyMarkdown('shortlist')}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {copiedReport ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedReport ? (isHe ? 'הועתק!' : 'Copied!') : (isHe ? 'העתק טבלה עברית' : 'Copy Hebrew Table')}
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto" dir="rtl">
              <table className="w-full text-right border-collapse min-w-[1000px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
                    <th className="py-2.5 px-3">שם השחקן</th>
                    <th className="py-2.5 px-3">שנתון / גיל</th>
                    <th className="py-2.5 px-3">עמדה</th>
                    <th className="py-2.5 px-3">קבוצה וליגה</th>
                    <th className="py-2.5 px-3">סיבה מקצועית למעקב</th>
                    <th className="py-2.5 px-3">אינדיקציה לסוכן</th>
                    <th className="py-2.5 px-3">קישור/מקור מאומת</th>
                    <th className="py-2.5 px-3">פעולות</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {filteredShortlist.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 px-4 text-center text-slate-500 dark:text-slate-400">
                        עדיין אין לידים שמורים התואמים לסינון. הוסיפו שחקן מאומת דרך "הוסף ליד מאומת" או מתוצאות החיפוש.
                      </td>
                    </tr>
                  ) : (
                    filteredShortlist.map(lead => (
                      <tr key={lead.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 align-top">
                        <td className="py-3 px-3">
                          <div className="font-extrabold text-slate-900 dark:text-white">{lead.name}</div>
                          <div className="text-[10px] font-bold text-gold-700 dark:text-gold-400 mt-0.5">
                            {lead.decisionTag}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono-tabular whitespace-nowrap text-slate-700 dark:text-slate-300">
                          {lead.birthYearOrAge}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-slate-700 dark:text-slate-300">
                          {lead.position}
                        </td>
                        <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                          {lead.clubAndLeague}
                        </td>
                        <td className="py-3 px-3 max-w-[240px] text-slate-700 dark:text-slate-300">
                          {lead.scoutingReason}
                        </td>
                        <td className="py-3 px-3 max-w-[200px]">
                          <span className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-bold mb-1 ${getAgentBadgeClasses(lead.agentCategory)}`}>
                            {getAgentCategoryLabel(lead.agentCategory, true)}
                          </span>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400">
                            {lead.agentIndication}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {lead.sourceUrl ? (
                            <a
                              href={lead.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-bold"
                            >
                              <span className="truncate max-w-[140px]">{lead.sourceTitle || 'מקור'}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </a>
                          ) : (
                            <span className="text-slate-400">לא אומת ברשת</span>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(lead)}
                              title={isHe ? 'ערוך ליד' : 'Edit lead'}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onPromoteToRecruitment(lead)}
                              title={isHe ? 'העבר לגיוס מועמדים' : 'Promote to Recruitment'}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-900 dark:bg-gold-500 text-white dark:text-slate-950 text-[11px] font-bold hover:opacity-90"
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              גיוס
                            </button>
                            {canDeletePlayers && (
                              <button
                                type="button"
                                onClick={() => onDeleteTarget(lead)}
                                title={isHe ? 'מחק ליד' : 'Delete lead'}
                                className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: RULES & VERIFICATION CHECKLIST */}
      {viewMode === 'rules' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3" dir={isHe ? 'rtl' : 'ltr'}>
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              {isHe ? 'כללי חיפוש ואימות מחמירים (STRICT)' : 'Strict Search & Grounding Rules'}
            </div>
            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed list-disc ps-5">
              <li>
                {isHe
                  ? 'אין להמציא, לנחש או להוסיף שמות שחקנים, נתונים, שנתונים, קבוצות או סטטוס סוכן שאינם מגובים במקור ציבורי.'
                  : 'Never invent, guess, or hallucinate player names, stats, birth years, clubs, or agent statuses.'}
              </li>
              <li>
                {isHe
                  ? 'כל שחקן בטבלה חייב לכלול קישור ישיר ומאומת (כתבה, הודעת מועדון, ההתאחדות או Transfermarkt). פרט שלא אומת מסומן במפורש כ"לא אומת ברשת".'
                  : 'Every listed player must include a direct verifiable source URL. Unverified fields must explicitly say "Not verified online".'}
              </li>
              <li>
                {isHe
                  ? 'אין להניח ששחקן ללא סוכן רק כי Transfermarkt ריק או כותב "no agent" — זהו ליד לבדיקה בלבד.'
                  : 'Do not assume a player is unrepresented because Transfermarkt says "no agent" or is blank — treat it as a lead for verification only.'}
              </li>
              <li>
                {isHe
                  ? 'יש לבדוק בכל הודעת החתמה/הארכת חוזה האם מופיע הביטוי "באמצעות סוכנו" לעומת הודעה ללא אזכור סוכן.'
                  : 'Check every signing or extension announcement for "באמצעות סוכנו" (via his agent) vs. announcements with no agent mentioned.'}
              </li>
            </ul>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3" dir={isHe ? 'rtl' : 'ltr'}>
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
              <ListChecks className="w-4 h-4 text-gold-500" />
              {isHe ? 'צ׳קליסט אימות שוטף (לאומית ונוער U14–U19)' : 'Verification Workflow (Liga Leumit & U14–U19)'}
            </div>
            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed list-disc ps-5">
              <li>
                {isHe
                  ? 'בוגרים / לאומית (2004–2008): Transfermarkt + ONE / Sport5 / Walla / ישראל היום על הודעות "חתם ב", "האריך חוזה", "הוקפץ לבוגרים", "עלה מהנוער".'
                  : 'Senior / Liga Leumit (2004–2008): Transfermarkt plus ONE / Sport5 / Walla / Israel Hayom for signing, promotion, and loan-return reports.'}
              </li>
              <li>
                {isHe
                  ? 'נוער ואקדמיות (2007–2013): טבלאות מלכי שערים, דוחות משחקים וזימוני נבחרות צעירות באתר ההתאחדות (football.org.il) + Davar1 / Goler1 / Emesh.'
                  : 'Youth Academies (2007–2013): IFA (football.org.il) top scorers, match reports, and youth national team call-ups, plus Davar1 / Goler1 / Emesh.'}
              </li>
              <li>
                {isHe
                  ? 'שלב המשך לפני פנייה: צפייה בתקצירים / משחק מלא ב-Veo או Pixellot (או במגרש) ובדיקה מול ההורים לקטינים.'
                  : 'Before outreach: review full match footage or highlights on Veo / Pixellot (or live) and ensure compliant guardian contact for minors.'}
              </li>
            </ul>
            <div className="pt-2 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              {isHe ? 'העברת ליד לגיוס יוצרת מועמד מסוג Male בצינור הגיוס.' : 'Promoting a lead creates a Male candidate in Recruitment.'}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Verified Lead Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {editingLeadId
                  ? (isHe ? 'עריכת ליד סקאוטינג' : 'Edit Scouting Lead')
                  : (isHe ? 'הוספת ליד מאומת (גילאי 13–22)' : 'Add Verified Lead (Ages 13–22)')}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitModal} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs font-bold text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHe ? 'שם השחקן *' : 'Player Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={e => setFormName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHe ? 'שנתון / גיל' : 'Birth Year / Age'}
                  </label>
                  <input
                    type="text"
                    value={formBirthYearOrAge}
                    onChange={e => setFormBirthYearOrAge(e.target.value)}
                    placeholder={isHe ? 'למשל: 2007 / 19' : 'e.g. 2007 / 19'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHe ? 'עמדה' : 'Position'}
                  </label>
                  <input
                    type="text"
                    value={formPosition}
                    onChange={e => setFormPosition(e.target.value)}
                    placeholder={isHe ? 'למשל: קשר 6/8' : 'e.g. CM 6/8'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHe ? 'קבוצה וליגה' : 'Club & League'}
                  </label>
                  <input
                    type="text"
                    value={formClubAndLeague}
                    onChange={e => setFormClubAndLeague(e.target.value)}
                    placeholder={isHe ? 'למשל: הפועל כפר סבא · לאומית' : 'e.g. Hapoel Kfar Saba · Liga Leumit'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isHe ? 'סיבה מקצועית למעקב (שערים/דקות/קידום/נבחרת)' : 'Scouting Reason (goals/minutes/promotion/call-up)'}
                </label>
                <textarea
                  rows={2}
                  value={formReason}
                  onChange={e => setFormReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHe ? 'קטגוריית אינדיקציית סוכן' : 'Agent Status Category'}
                  </label>
                  <select
                    value={formAgentCategory}
                    onChange={e => setFormAgentCategory(e.target.value as MaleScoutAgentCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="not_mentioned">{isHe ? 'לא צוין סוכן בכתבה' : 'Not mentioned in article'}</option>
                    <option value="tm_blank">{isHe ? 'TM ריק / without agent (דורש בדיקה)' : 'TM blank / without agent (verify)'}</option>
                    <option value="needs_verification">{isHe ? 'דורש בדיקה' : 'Needs verification'}</option>
                    <option value="has_agent">{isHe ? 'צוין "באמצעות סוכנו"' : 'Has agent ("באמצעות סוכנו")'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHe ? 'פירוט אינדיקציה לסוכן' : 'Agent Indication Note'}
                  </label>
                  <input
                    type="text"
                    value={formAgentIndication}
                    onChange={e => setFormAgentIndication(e.target.value)}
                    placeholder={isHe ? 'למשל: לא צוין בהודעת המועדון' : 'e.g. No agent mentioned in club post'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHe ? 'שם מקור / כותרת' : 'Source Title'}
                  </label>
                  <input
                    type="text"
                    value={formSourceTitle}
                    onChange={e => setFormSourceTitle(e.target.value)}
                    placeholder="Transfermarkt / ONE / IFA"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHe ? 'קישור מקור מאומת (https://...)' : 'Verified Source URL (https://...)'}
                  </label>
                  <input
                    type="url"
                    value={formSourceUrl}
                    onChange={e => setFormSourceUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHe ? 'סטטוס החלטה' : 'Decision Tag'}
                  </label>
                  <select
                    value={formDecisionTag}
                    onChange={e => setFormDecisionTag(e.target.value as MaleScoutDecisionTag)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  >
                    {DECISION_TAGS.map(tag => (
                      <option key={tag} value={tag}>{tag}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHe ? 'הערות סקאוט' : 'Scout Notes'}
                  </label>
                  <input
                    type="text"
                    value={formNotes}
                    onChange={e => setFormNotes(e.target.value)}
                    placeholder={isHe ? 'קישור Veo / Pixellot, טלפון הורים...' : 'Veo/Pixellot link, next follow-up...'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {isHe ? 'ביטול' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-gold-500 text-white dark:text-slate-950 text-xs font-extrabold hover:opacity-90"
                >
                  {editingLeadId ? (isHe ? 'שמור שינויים' : 'Save Changes') : (isHe ? 'הוסף למאגר' : 'Add to Shortlist')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
