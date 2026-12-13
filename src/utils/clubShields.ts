export interface ClubVisualTheme {
  primary: string;
  secondary: string;
  text: string;
  monogram: string;
}

export function build365ScoresClubLogoUrl(competitorId: number, imageVersion = 1, size = 96): string {
  const safeSize = Number.isFinite(size) && size > 0 ? Math.round(size) : 96;
  const quality = safeSize >= 180 ? 'q_auto:good' : 'q_auto:eco';
  return `https://imagecache.365scores.com/image/upload/f_png,w_${safeSize},h_${safeSize},c_limit,${quality},dpr_2/v${imageVersion}/Competitors/${competitorId}`;
}

/**
 * Curated Israeli club crest lookup (ordered from most-specific to general).
 * Uses verified 365Scores competitor IDs (no default placeholder fallback so missing
 * crests return 404 and trigger the SVG ClubShield fallback cleanly).
 */
const CLUB_LOGO_RULES: Array<{
  pattern: RegExp;
  competitorId: number;
  imageVersion: number;
}> = [
  // Israeli Women's Premier & National League specific crests (matched before generic men's rules)
  { pattern: /אס["'״׳]?א|asa[\s-]*tel[\s-]*aviv/i, competitorId: 26400, imageVersion: 3 },
  { pattern: /כישרונות\s*חדרה|kishronot\s*hadera/i, competitorId: 67613, imageVersion: 3 },
  { pattern: /בנות\s*נתניה|bnot\s*netanya/i, competitorId: 67605, imageVersion: 3 },
  { pattern: /מכבי\s*חולון|maccabi\s*holon/i, competitorId: 67611, imageVersion: 3 },
  { pattern: /פנתרות\s*אשדוד|panterot\s*ashdod/i, competitorId: 89993, imageVersion: 2 },
  { pattern: /מ\.?\s*ס\.?\s*קרי?ית[\s-]?גת|sc\s*kiryat\s*gat|kiryat\s*gat.*\(w\)/i, competitorId: 67612, imageVersion: 3 },
  { pattern: /מ\.?\s*כ\.?\s*רמת[\s-]*השרון|fc\s*ramat\s*hasharon|ramat\s*hasharon.*\(w\)/i, competitorId: 67609, imageVersion: 3 },
  { pattern: /קטמון|katamon/i, competitorId: 72175, imageVersion: 5 },

  // Specific multi-word / distinguisher clubs first
  { pattern: /עמישב|amishav/i, competitorId: 625, imageVersion: 2 },
  { pattern: /רובי שפירא|robi shapira/i, competitorId: 22140, imageVersion: 1 },
  { pattern: /מחנה יהודה|mahane yehuda/i, competitorId: 7930, imageVersion: 2 },
  { pattern: /גדנ["'״׳]?ע|גדנע|gadna/i, competitorId: 85840, imageVersion: 2 },
  { pattern: /שמשון\s*(?:פזטל\s*)?(?:ת["'״׳]?א|תל[\s-]?אביב)|shimshon tel aviv/i, competitorId: 22838, imageVersion: 1 },
  { pattern: /כפר[\s-]?שלם|kfar shalem/i, competitorId: 594, imageVersion: 2 },
  { pattern: /(?:בני|בנות)[\s-]+יהודה|(?:bnei|bnot) yehuda/i, competitorId: 570, imageVersion: 4 },
  { pattern: /טוברוק|tubruk|tobruk/i, competitorId: 8185, imageVersion: 1 },
  { pattern: /הכח|hakoah/i, competitorId: 572, imageVersion: 1 },
  { pattern: /נורדיה|nordia/i, competitorId: 22410, imageVersion: 1 },

  // Top Premier & National League clubs
  { pattern: /מכבי\s*(?:ת["'״׳]?א|תל[\s-]?אביב)|מ\.?\s*ת["'״׳]?א|maccabi tel aviv/i, competitorId: 566, imageVersion: 11 },
  { pattern: /הפועל\s*(?:ת["'״׳]?א|תל[\s-]?אביב)|הפ['"״׳]?\s*ת["'״׳]?א|hapoel tel aviv/i, competitorId: 567, imageVersion: 5 },
  { pattern: /מכבי\s*חיפה|מ\.?\s*חיפה|maccabi haifa/i, competitorId: 562, imageVersion: 9 },
  { pattern: /הפועל\s*חיפה|הפ['"״׳]?\s*חיפה|hapoel haifa/i, competitorId: 575, imageVersion: 1 },
  { pattern: /בית["'״׳]?ר\s*חיפה|beitar haifa/i, competitorId: 607, imageVersion: 2 },
  { pattern: /בית["'״׳]?ר\s*(?:י["'״׳]?ם|ירושלים)|beitar jerusalem/i, competitorId: 559, imageVersion: 2 },
  { pattern: /הפועל\s*(?:י["'״׳\-]?ם|ירושלים)|הפ['"״׳]?\s*(?:י["'״׳\-]?ם|ירושלים)|hapoel jerusalem/i, competitorId: 614, imageVersion: 9 },
  { pattern: /מכבי\s*(?:פ["'״׳]?ת|פתח[\s-]?תקו?וה)|maccabi petah|maccabi petach/i, competitorId: 564, imageVersion: 3 },
  { pattern: /הפועל\s*(?:פ["'״׳]?ת|פתח[\s-]?תקו?וה)|הפ['"״׳]?\s*(?:פ["'״׳]?ת|פתח[\s-]?תקו?וה)|hapoel petah|hapoel petach/i, competitorId: 571, imageVersion: 4 },
  { pattern: /הפועל\s*(?:ב["'״׳]?ש|באר[\s-]?שבע)|הפ['"״׳]?\s*(?:ב["'״׳]?ש|באר[\s-]?שבע)|hapoel be.?er sheva/i, competitorId: 579, imageVersion: 3 },
  { pattern: /מכבי\s*(?:ב["'״׳]?ש|באר[\s-]?שבע)|maccabi be.?er sheva/i, competitorId: 8819, imageVersion: 2 },
  { pattern: /מכבי\s*נתניה|netanya/i, competitorId: 560, imageVersion: 7 },
  { pattern: /אשדוד|ashdod/i, competitorId: 569, imageVersion: 1 },
  { pattern: /בני\s*סכנין|סכנין|sakhnin/i, competitorId: 561, imageVersion: 2 },
  { pattern: /קרי?ית[\s-]?שמונה|הפ['"״׳]?\s*ק["'״׳]?ש|kiryat shmona/i, competitorId: 563, imageVersion: 1 },
  { pattern: /הפועל\s*חדרה|הפ['"״׳]?\s*חדרה|חדרה|hadera/i, competitorId: 627, imageVersion: 2 },
  { pattern: /הפועל\s*רעננה|הפ['"״׳]?\s*רעננה|רעננה|ra.?anana/i, competitorId: 573, imageVersion: 1 },
  { pattern: /הפועל\s*(?:כפ["'״׳]?ס|כפר[\s-]*סבא)|הפ['"״׳]?\s*כפ["'״׳]?ס|hapoel kfar[\s-]?saba/i, competitorId: 565, imageVersion: 1 },
  { pattern: /הפועל\s*(?:ראשל["'״׳]?צ|ראשון[\s-]*לציון)|הפ['"״׳]?\s*ראשל["'״׳]?צ|ראשון[\s-]*לציון|rishon/i, competitorId: 578, imageVersion: 1 },
  { pattern: /הפועל\s*(?:ר["'״׳]?ג|רמת[\s-]*גן)|הפ['"״׳]?\s*ר["'״׳]?ג|hapoel ramat gan/i, competitorId: 574, imageVersion: 3 },
  { pattern: /רמת[\s-]*השרון|רמה["'״׳]?ש|ramat hasharon/i, competitorId: 580, imageVersion: 2 },
  { pattern: /מכבי\s*הרצליה|maccabi herzliya/i, competitorId: 568, imageVersion: 2 },
  { pattern: /הפועל\s*הרצליה|הפ['"״׳]?\s*הרצליה|hapoel herzliya/i, competitorId: 601, imageVersion: 1 },
  { pattern: /נס[\s-]*ציונה|סקציה|nes tziona|ness ziona/i, competitorId: 5770, imageVersion: 1 },
  { pattern: /הפועל\s*עכו|הפ['"״׳]?\s*עכו|hapoel acre|hapoel akko/i, competitorId: 581, imageVersion: 2 },
  { pattern: /נוף[\s-]*הגליל|nof hagalil/i, competitorId: 582, imageVersion: 1 },
  { pattern: /מודיעין|modiin/i, competitorId: 7871, imageVersion: 4 },
  { pattern: /הפועל\s*עפולה|עפולה|afula/i, competitorId: 602, imageVersion: 2 },
  { pattern: /מכבי\s*יבנה|יבנה|yavne/i, competitorId: 623, imageVersion: 2 },
  { pattern: /מכבי\s*(?:קביליו\s*)?יפו|kabilio|jaffa/i, competitorId: 671, imageVersion: 1 },
  { pattern: /אום\s*אל[\s-]*פחם|umm al.?fahm/i, competitorId: 595, imageVersion: 4 },
  { pattern: /קרי?ית[\s-]?ים|kiryat yam/i, competitorId: 71360, imageVersion: 2 },
  { pattern: /קרי?ית[\s-]?גת|kiryat gat/i, competitorId: 7954, imageVersion: 6 },
  { pattern: /צור[\s-]*שלום|אתא[\s-]*ביאליק|קרי?ית[\s-]*אתא|kiryat ata/i, competitorId: 599, imageVersion: 2 },
  { pattern: /טבריה|tiberias/i, competitorId: 606, imageVersion: 3 },
  { pattern: /ריינה|reineh/i, competitorId: 45617, imageVersion: 3 },
  { pattern: /כפר[\s-]*קאסם|kfar qasim|kfar kasem/i, competitorId: 7959, imageVersion: 1 },

  // Regional / Youth / Liga Alef clubs
  { pattern: /בית["'״׳]?ר\s*נהריה|נהריה|nahariya/i, competitorId: 661, imageVersion: 4 },
  { pattern: /הוד[\s-]*השרון|hod hasharon/i, competitorId: 7864, imageVersion: 1 },
  { pattern: /עמק[\s-]*חפר|emek hefer/i, competitorId: 67610, imageVersion: 3 },
  { pattern: /מכבי\s*אשקלון|maccabi ashkelon/i, competitorId: 54397, imageVersion: 2 },
  { pattern: /אשקלון|ashkelon/i, competitorId: 589, imageVersion: 4 },
  { pattern: /כפר[\s-]*יונה|kfar yona/i, competitorId: 615, imageVersion: 5 },
  { pattern: /קרי?ית[\s-]*אונו|kiryat ono/i, competitorId: 7931, imageVersion: 1 },
  { pattern: /אור[\s-]*יהודה|or yehuda/i, competitorId: 667, imageVersion: 1 },
  { pattern: /עירוני\s*נשר|נשר|nesher/i, competitorId: 7966, imageVersion: 1 },
  { pattern: /ירמיהו\s*חולון|חולון|holon/i, competitorId: 7970, imageVersion: 1 },
  { pattern: /שדרות|sderot/i, competitorId: 7968, imageVersion: 2 },
  { pattern: /מרמורק|marmorek/i, competitorId: 586, imageVersion: 1 },
  { pattern: /שעריים|sha.?arayim/i, competitorId: 7944, imageVersion: 1 },
  { pattern: /אילת|eilat/i, competitorId: 7757, imageVersion: 3 },
];

export function getClubLogoUrl(teamName: string, size = 96): string | undefined {
  const clean = (teamName || '').trim();
  if (!clean) return undefined;
  for (const rule of CLUB_LOGO_RULES) {
    if (rule.pattern.test(clean)) {
      return build365ScoresClubLogoUrl(rule.competitorId, rule.imageVersion, size);
    }
  }
  return undefined;
}

const CLUB_COLOR_RULES: Array<{
  pattern: RegExp;
  primary: string;
  secondary: string;
  text: string;
}> = [
  // Maccabi Haifa (Green & White)
  { pattern: /מכבי חיפה|מ\.?\s*חיפה|maccabi haifa/i, primary: '#047857', secondary: '#FFFFFF', text: '#FFFFFF' },
  // Maccabi Tel Aviv (Yellow & Royal Blue)
  { pattern: /מכבי ת["'״׳]?א|מכבי תל אביב|maccabi tel aviv/i, primary: '#1D4ED8', secondary: '#FACC15', text: '#FEF08A' },
  // Beitar Jerusalem / Maccabi Netanya / Kiryat Ata (Black & Gold/Yellow)
  { pattern: /בית["'״׳]?ר י|בית["'״׳]?ר|beitar/i, primary: '#18181B', secondary: '#FACC15', text: '#FDE047' },
  { pattern: /מכבי נתניה|netanya/i, primary: '#FACC15', secondary: '#18181B', text: '#18181B' },
  // Bnei Yehuda (Orange & Black)
  { pattern: /בני יהודה|bnei yehuda/i, primary: '#EA580C', secondary: '#18181B', text: '#FFFFFF' },
  // Maccabi Petah Tikva / Hapoel Petah Tikva (Royal / Sky Blue)
  { pattern: /מכבי פ["'״׳]?ת|מכבי פתח|maccabi petah/i, primary: '#1E40AF', secondary: '#FFFFFF', text: '#FFFFFF' },
  { pattern: /הפועל פ["'״׳]?ת|הפועל פתח|הפ['"״׳]?\s*פ["'״׳]?ת|hapoel petah/i, primary: '#0284C7', secondary: '#FFFFFF', text: '#FFFFFF' },
  // Hapoel Rishon LeZion (Orange-Red)
  { pattern: /ראשל["'״׳]?צ|ראשון לציון|rishon/i, primary: '#EA580C', secondary: '#FFFFFF', text: '#FFFFFF' },
  // Hapoel Kfar Saba (Green & White)
  { pattern: /הפועל\s*כפ["'״׳]?ס|הפ['"״׳]?\s*כפ["'״׳]?ס|כפר סבא|kfar saba/i, primary: '#15803D', secondary: '#FFFFFF', text: '#FFFFFF' },
  // Hapoel Ra'anana (Red & Black)
  { pattern: /רעננה|ra.?anana/i, primary: '#B91C1C', secondary: '#18181B', text: '#FFFFFF' },
  // FC Ashdod (Red & Gold)
  { pattern: /אשדוד|ashdod/i, primary: '#DC2626', secondary: '#FACC15', text: '#FEF08A' },
  // Hapoel clubs (Crimson Red & White: Tel Aviv, Be'er Sheva, Haifa, Jerusalem, Hadera, Acre, Nof HaGalil, Afula, Ramat Gan, Ramat HaSharon, Kiryat Shmona)
  { pattern: /הפועל|הפ['"״׳]\s|hapoel/i, primary: '#DC2626', secondary: '#FFFFFF', text: '#FFFFFF' },
  // Bnei Sakhnin (Crimson & White)
  { pattern: /סכנין|sakhnin/i, primary: '#BE123C', secondary: '#FFFFFF', text: '#FFFFFF' },
  // Maccabi Herzliya / Maccabi Yavne / Maccabi Jaffa / Maccabi clubs (Blue/Navy & White)
  { pattern: /מכבי|מ\.?\s*הרצליה|maccabi/i, primary: '#2563EB', secondary: '#FFFFFF', text: '#FFFFFF' },
  // Ironi clubs (Indigo & White)
  { pattern: /עירוני|ironi|מודיעין|טבריה/i, primary: '#4338CA', secondary: '#FFFFFF', text: '#FFFFFF' },
  // Shimshon / Hakoah / Sektzia (Purple / Violet / Navy)
  { pattern: /שמשון|הכח|סקציה|נס ציונה/i, primary: '#6D28D9', secondary: '#FFFFFF', text: '#FFFFFF' },
];

const FALLBACK_PALETTES: Array<{ primary: string; secondary: string; text: string }> = [
  { primary: '#0F766E', secondary: '#CCFBF1', text: '#FFFFFF' },
  { primary: '#1E3A8A', secondary: '#DBEAFE', text: '#FFFFFF' },
  { primary: '#9F1239', secondary: '#FFE4E6', text: '#FFFFFF' },
  { primary: '#B45309', secondary: '#FEF3C7', text: '#FFFFFF' },
  { primary: '#334155', secondary: '#E2E8F0', text: '#FFFFFF' },
  { primary: '#4F46E5', secondary: '#E0E7FF', text: '#FFFFFF' },
];

export function getClubMonogram(teamName: string): string {
  const cleaned = (teamName || '')
    .replace(/["'״׳().]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'FC';

  const stopWords = new Set(['מועדון', 'ספורט', 'מס', 'מכ', 'fc', 'sc']);
  const words = cleaned
    .split(' ')
    .map((w) => w.trim())
    .filter((w) => w.length > 0 && !stopWords.has(w.toLowerCase()));

  if (words.length >= 2) {
    // Prefer meaningful pair e.g. "הפ ירושלים" -> "הי", "מכבי חיפה" -> "מח"
    const first = words[0] === 'הפ' ? 'ה' : words[0][0];
    const second = words[1][0];
    return `${first}${second}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function getClubVisualTheme(teamName: string): ClubVisualTheme {
  const monogram = getClubMonogram(teamName);

  for (const rule of CLUB_COLOR_RULES) {
    if (rule.pattern.test(teamName)) {
      return {
        primary: rule.primary,
        secondary: rule.secondary,
        text: rule.text,
        monogram,
      };
    }
  }

  let hash = 0;
  for (let i = 0; i < teamName.length; i++) {
    hash = (hash * 31 + teamName.charCodeAt(i)) >>> 0;
  }
  const palette = FALLBACK_PALETTES[hash % FALLBACK_PALETTES.length];
  return {
    ...palette,
    monogram,
  };
}
