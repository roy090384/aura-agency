export type PlayerPosition = 
  | 'Goalkeeper (GK)'
  | 'Centre-Back (CB)'
  | 'Left-Back (LB)'
  | 'Right-Back (RB)'
  | 'Defensive Midfield (CDM)'
  | 'Central Midfield (CM)'
  | 'Attacking Midfield (CAM)'
  | 'Left Winger (LW)'
  | 'Right Winger (RW)'
  | 'Striker (ST)';

export type PlayerStatus = 
  | 'Active'
  | 'Injured'
  | 'On Loan'
  | 'Free Agent'
  | 'Pending Renewal'
  | 'Negotiating'
  | 'Transferred'
  | 'Retired'
  | 'Left Agency';

export const INACTIVE_AGENCY_STATUSES: ReadonlySet<PlayerStatus> = new Set([
  'Retired',
  'Left Agency',
]);

export function isPlayerActiveInAgency(player: Pick<Player, 'status'>): boolean {
  return !INACTIVE_AGENCY_STATUSES.has(player.status);
}

export function isPlayerEligibleForMatchCenter(player: Pick<Player, 'status'>): boolean {
  return player.status !== 'Injured' && isPlayerActiveInAgency(player);
}

export type ContractUrgency = 'EXPIRED' | 'CRITICAL_1_MONTH' | 'APPROACHING_3_MONTHS' | 'HEALTHY';

export type YouthCategory = 'Senior' | 'U19' | 'U17' | 'U16' | 'U15' | 'U14';

export type TrackerCategory = 'U15' | 'U16' | 'U17' | 'U19' | 'Womans';
export type PlayerGender = 'Female' | 'Male';

export type NavigationTab = 'dashboard' | 'roster' | 'male-roster' | 'youth-matches' | 'in-talk' | 'deals' | 'female-scouting' | 'male-scouting' | 'alerts' | 'tracker' | 'compensation' | 'tax-calculator' | 'agent-settings';

export interface AgentProfile {
  id: string;
  name: string;
  role?: string;
  phone: string;
  email: string;
  updatedAt?: string;
}

export type Currency = 'EUR' | 'USD' | 'ILS';
export type SalaryPeriod = 'Weekly' | 'Monthly' | 'Annual';

export type Language = 'en' | 'he';

export type MinutesClausePct = 30 | 40 | 50 | 55 | 60 | 70 | 80;
export type LeaveCheckpoint = 'Winter 27' | 'Summer 27' | 'Winter 28';
export type ContractOptionSide = 'None' | 'Club Option' | 'Player Option' | 'Mutual Option';

export interface ReleaseClubClause {
  id: string;
  clubName: string;
  amount: string;
  notes?: string;
}

export interface SeasonalSalaryEntry {
  id: string;
  season: string;
  amount: string;
  period: SalaryPeriod;
  notes?: string;
}

export type GoalsOrAssistsScope = 'Goals' | 'Assists' | 'Goals & Assists';

export interface TrainingAgreementBenefits {
  shoes?: boolean;
  shoesDetails?: string;
  nationalTeamBonus?: boolean;
  nationalTeamBonusAmount?: string;
  appearancesBonus?: boolean;
  appearancesBonusAmount?: string;
  appearancesThreshold?: string;
  goalsOrAssistsBonus?: boolean;
  goalsOrAssistsType?: GoalsOrAssistsScope;
  goalsOrAssistsThreshold?: string;
  goalsOrAssistsBonusAmount?: string;
  pointsBonus?: boolean;
  pointsThreshold?: string;
  pointsBonusAmount?: string;
}

export interface TrainingAgreementData {
  contractMode: 'contracted' | 'ifa_regulations';
  clubContractEndDate?: string;
  hasOneSideOption?: boolean;
  optionSide?: ContractOptionSide;
  optionNote?: string;
  salaryAmount?: string;
  salaryPeriod?: SalaryPeriod;
  hasSeasonalSalaries?: boolean;
  seasonalSalaries?: SeasonalSalaryEntry[];
  minutesClauseEnabled?: boolean;
  minutesThresholdPct?: MinutesClausePct;
  minutesCheckpoint?: LeaveCheckpoint;
  syncMinutesWithTracker?: boolean;
  benefits?: TrainingAgreementBenefits;
  releaseToBiggerClubsEnabled?: boolean;
  releaseClubs?: ReleaseClubClause[];
  ifaRegulationNote?: string;
  customNotes?: string;
  updatedAt?: string;
}

export interface TrackedPlayer {
  id: string;
  name: string;
  photoUrl?: string;
  gender: PlayerGender;
  category: TrackerCategory;
  age: number;
  clubName: string;
  league?: string;
  position: PlayerPosition | string;
  jerseyNumber?: number;
  // Match & Play Time tracking
  matchesEligible: number; // Games the team played / player was eligible for
  matchesPlayed: number;   // Games player actually made an appearance in
  minutesPlayed: number;   // Total actual minutes played
  // Output Stats
  goals: number;
  assists: number;
  goalInvolvementTarget?: number; // Target for Goal Involvements (Goals + Assists)
  // Live Training Agreement Minutes Clause sync
  linkedPlayerId?: string;
  linkedRosterType?: 'female' | 'male';
  minMinutesClausePct?: number;
  minutesCheckpoint?: string;
  notes?: string;
  createdAt: string;
}

export type FemaleAgeBracket = '12-13' | '13-15' | '16-17' | '18-28' | '28+';
export type FemaleParticipationTier = 'UNDER_20' | 'BETWEEN_20_50' | 'OVER_50';
export type WomenLeagueTier = 'TOP' | 'SECOND' | 'THIRD_FOURTH';
export type FemaleNationalTeamTier =
  | 'NONE'
  | 'SENIOR_10_RECENT'
  | 'SENIOR_14_CAREER'
  | 'YOUTH_4_RECENT';

export type FemaleTransferTrigger =
  | 'UNILATERAL_NOTICE'
  | 'END_OF_TRAINING_AGREEMENT'
  | 'END_OF_ADULT_AGREEMENT'
  | 'SPORTS_LAW'
  | 'CLUB_LIQUIDATION'
  | 'CLUB_FAILED_RENEWAL'
  | 'OTHER_EXEMPT';

export interface FemaleLoanPeriod {
  id: string;
  clubName?: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

export interface FemaleTrainingSeason {
  id: string;
  seasonLabel: string; // e.g. "2024/25"
  ageBracket: FemaleAgeBracket;
  overFiveMonths: boolean;
  isLoanSeason?: boolean; // Loan seasons at other clubs are excluded (0 ILS & excluded from tenure)
  primaryTeamAppearancePct?: number;   // 0-100 (League + State Cup only)
  secondaryTeamAppearancePct?: number; // 0-100 (League + State Cup only)
  participationTier: FemaleParticipationTier;
}

export interface FemalePlayerRegulationData {
  // Loan history away from transferring club
  loanPeriods?: FemaleLoanPeriod[];
  isLoanClubOnly?: boolean;

  // Training Agreement (הסכם הכשרה)
  hasTrainingAgreement?: boolean;
  trainingAgreementStartDate?: string;  // YYYY-MM-DD
  trainingAgreementExpiryDate?: string; // YYYY-MM-DD

  // Transfer timing & notice
  noticeSubmittedDate?: string;   // YYYY-MM-DD
  secondHalfStartDate?: string;   // YYYY-MM-DD
  transferTrigger?: FemaleTransferTrigger;

  // Minutes % (League + State Cup, excluding injury time & suspended/injured/ill missed games)
  // Evaluated separately per team, NEVER combined
  clubLacksMinutesRecords?: boolean;
  primaryTeamMinutesPct?: number;
  secondaryTeamMinutesPct?: number;
  primaryTeamAppearancesPct?: number;   // Fallback if clubLacksMinutesRecords
  secondaryTeamAppearancesPct?: number; // Fallback if clubLacksMinutesRecords
  // Mid-season transfer eligibility (Sec 13c: season start -> start of 2nd half of season)
  midSeasonPrimaryMinutesPct?: number;
  midSeasonSecondaryMinutesPct?: number;

  // Per-season training history (from season turning 12)
  seasonHistory?: FemaleTrainingSeason[];

  // Modifiers & destination club tier
  destinationLeagueTier?: WomenLeagueTier;
  isAcademySquad?: boolean;
  seniorNtMatchesLast2Yrs?: number;
  seniorNtMatchesCareer?: number;
  youthNtMatchesLast2Yrs?: number;
}

export type MaleTransferTrigger =
  | 'END_OF_TRAINING_AGREEMENT'
  | 'UNILATERAL_NOTICE'
  | 'SPORTS_LAW'
  | 'CLUB_LIQUIDATION'
  | 'CLUB_CANCELLED_OR_FAILED_RENEWAL'
  | 'WRITTEN_WAIVER'
  | 'OTHER_EXEMPT';

export type MaleTariffCategory = 1 | 2 | 3 | 4 | 'ACADEMY';

export interface MaleYearSettings {
  manualDays: number;
  membershipFee: number;
  under50PctMinutes?: boolean;
  isAcademyYear?: boolean;
  historicalTransferringCategory?: 1 | 2 | 3 | 4;
  historicalReceivingCategory?: 1 | 2 | 3 | 4;
}

export interface MalePlayerRegulationData {
  transferTrigger?: MaleTransferTrigger;
  isLoanClubOnly?: boolean;
  hasTrainingAgreement?: boolean;
  trainingAgreementExpiryDate?: string;
  loanPeriods?: FemaleLoanPeriod[];
  clubLacksMinutesRecords?: boolean;
  primaryTeamMinutesPct?: number;
  secondaryTeamMinutesPct?: number;
  primaryTeamAppearancesPct?: number;
  secondaryTeamAppearancesPct?: number;
  yearOverrides?: Partial<Record<12 | 13 | 14 | 15 | 16 | 17, {
    under50PctMinutes?: boolean;
    isAcademyYear?: boolean;
    membershipFee?: number;
    historicalTransferringCategory?: 1 | 2 | 3 | 4;
    historicalReceivingCategory?: 1 | 2 | 3 | 4;
  }>>;
}

export interface Player {
  id: string;
  name: string;
  photoUrl: string;
  age: number;
  birthDate: string; // YYYY-MM-DD
  nationality: string;
  countryCode: string; // ISO 2-letter
  clubName: string;
  isOnLoan?: boolean;
  loanClubName?: string;
  league: string;
  position: PlayerPosition;
  secondaryPosition?: string;
  jerseyNumber: number;
  dominantFoot: 'Right' | 'Left' | 'Both';
  youthCategory?: YouthCategory;
  contractStartDate: string; // YYYY-MM-DD
  contractExpiryDate: string; // YYYY-MM-DD
  joinedCurrentClubDate?: string; // YYYY-MM-DD or YYYY-MM
  status: PlayerStatus;
  archiveReason?: string; // What happened when marked Retired / Left Agency
  archivedAt?: string;    // YYYY-MM-DD when moved to archive
  previousStatus?: PlayerStatus; // Last active status before archiving (for clean restore)
  marketValue: string; // e.g. "€450,000" or auto-synced ILS string
  marketValueManual?: boolean; // true only if user manually overrode Market Valuation for a player > 17
  agencyFeePct: number; // e.g. 10%
  representationType: 'Exclusive' | 'Co-representation' | 'Commercial Only';
  contactEmail?: string;
  contactPhone?: string;
  parentName?: string;
  assignedAgent?: string;
  socialMediaUrl?: string;
  notes?: string;
  talkLogs?: ConversationLog[];
  videoHighlightsUrl?: string;
  goals?: number;
  assists?: number;
  goalInvolvementTarget?: number;
  seasonStats?: PlayerSeasonStats[];
  trainingAgreement?: TrainingAgreementData;
  femaleRegData?: FemalePlayerRegulationData;
  maleRegData?: MalePlayerRegulationData;
  createdAt: string;
}

export interface PlayerSeasonStats {
  season: string; // e.g. "2026/27"
  goals: number;
  assists: number;
  appearances?: number;
  minutesPlayed?: number;
  goalInvolvementTarget?: number;
  clubName?: string;
  syncedFromTracker?: boolean;
  notes?: string;
  updatedAt?: string;
}

export const MAX_PLAYER_SEASON_STATS = 20;
export const MAX_PLAYER_TALK_LOGS = 50;

export function getLatestTalkLog(
  player: Pick<Player, 'talkLogs'> | null | undefined
): ConversationLog | null {
  const logs = player?.talkLogs;
  if (!Array.isArray(logs) || logs.length === 0) return null;
  // Sort by date descending, preserving later array items first on same-day tie
  return logs
    .map((entry, idx) => ({ entry, idx }))
    .sort((a, b) => {
      const cmp = (b.entry.date || '').localeCompare(a.entry.date || '');
      return cmp !== 0 ? cmp : b.idx - a.idx;
    })[0].entry;
}

export function getPlayerParentClubName(
  player: Pick<Player, 'clubName'>
): string {
  return (player.clubName || '').trim();
}

export function getPlayerPlayingClubName(
  player: Pick<Player, 'clubName' | 'isOnLoan' | 'loanClubName'>
): string {
  if (player.isOnLoan && player.loanClubName && player.loanClubName.trim()) {
    return player.loanClubName.trim();
  }
  return (player.clubName || '').trim();
}

export type ProspectScope = 'Local' | 'International';

export type TalkStage = 
  | 'Initial Contact'
  | 'Scouting & Video'
  | 'Meeting Scheduled'
  | 'Offer Proposed'
  | 'Contract Drafting'
  | 'Signed'
  | 'Declined';

export interface ConversationLog {
  id: string;
  date: string;
  channel: 'Phone' | 'In-Person' | 'Video Call' | 'WhatsApp' | 'Club Meeting';
  summary: string;
  nextAction: string;
  nextActionDueDate?: string;
  nextActionDone?: boolean;
  loggedBy: string;
}

export interface ScoutingReport {
  strengths: string[];
  areasToImprove: string[];
  tacticalFit: string;
  dominantFoot: 'Right' | 'Left' | 'Both';
  heightCm: number;
  internationalCaps: number;
  estimatedWageWeekly: string;
}

export type WindowRelevance =
  | 'Immediate'
  | 'Winter Window'
  | 'Summer Window'
  | 'Next Season';

export interface TalkProspect {
  id: string;
  name: string;
  gender?: PlayerGender;
  photoUrl: string;
  age: number;
  birthDate: string;
  nationality: string;
  countryCode: string;
  currentClub: string;
  league: string;
  position: PlayerPosition;
  youthCategory?: YouthCategory;
  scope: ProspectScope;
  talkStage: TalkStage;
  priority: 'High' | 'Medium' | 'Low';
  windowRelevance?: WindowRelevance;
  assignedAgent: string;
  videoUrl: string;
  videoTitle: string;
  videoDescription?: string;
  targetSalaryAmount?: number;
  targetSalaryCurrency?: Currency;
  targetSalaryPeriod?: SalaryPeriod;
  scoutingReport: ScoutingReport;
  conversationHistory: ConversationLog[];
  generalNotes: string;
  createdAt: string;
}

export type TargetMarketOption =
  | 'Israel - Premier League'
  | 'Israel - National League'
  | 'Europe';

export type DealType = 'inbound' | 'client_move' | 'renewal';

export type DealMoveType = 'Permanent' | 'Loan' | 'Free' | 'Trial' | 'Renewal';

export type ForeignNegotiationStatus =
  | 'Initial Contact'
  | 'In Talks to Sign'
  | 'Video/Data Review'
  | 'Representation Mandate Sent'
  | 'Signed with Agency'
  | 'Offered to Clubs';

export type ClubOfferStatus =
  | 'Sent'
  | 'Reviewing'
  | 'Interested'
  | 'Offer Received'
  | 'Terms Agreed'
  | 'Signed'
  | 'Declined';

export interface ClubOfferEntry {
  id: string;
  clubName: string;
  status: ClubOfferStatus;
  date?: string;
  notes?: string;
  moveType?: DealMoveType;
  salaryMonthly?: number;
  salaryCurrency?: Currency;
  contractMonths?: number;
  transferFee?: number;
  trainingCompensation?: number;
  commissionPct?: number;
  commissionAmount?: number;
  responseDeadline?: string;
}

export interface ForeignProspect {
  id: string;
  dealType?: DealType;
  linkedPlayerId?: string;
  linkedRosterType?: 'female' | 'male';
  photoUrl?: string;
  currentContractExpiryDate?: string;
  rosterApplied?: boolean;
  rosterAppliedAt?: string;
  fullName: string;
  gender?: PlayerGender;
  nationalityPassport: string;
  passportCategory?: string;
  age: number;
  birthDate?: string;
  primaryPosition: PlayerPosition | string;
  secondaryPosition?: PlayerPosition | string;
  currentClub: string;
  currentLeague: string;
  targetMarkets: TargetMarketOption[];
  negotiationStatus: ForeignNegotiationStatus;
  windowRelevance?: WindowRelevance;
  clubsOfferedTo: ClubOfferEntry[];
  salaryExpectations?: string;
  profileLink?: string;
  agentNotes?: string;
  createdAt: string;
  updatedAt?: string;
  statusUpdatedAt?: string;
}

export interface MatchSourceLink {
  title: string;
  url: string;
}

export interface UpcomingMatchFixture {
  id: string;
  homeTeam?: string;
  awayTeam?: string;
  opponent: string;
  opponentLogoUrl?: string;
  isHome?: boolean;
  kickoffIso: string;
  competition?: string;
  venue?: string;
  sourceName?: string;
  sourceUrl?: string;
}

export interface NextMatchInfo {
  key: string; // `${rosterType}:${playerId}`
  playerId: string;
  rosterType: 'female' | 'male';
  status: 'found' | 'not_found' | 'error';
  homeTeam?: string;
  awayTeam?: string;
  opponent?: string;
  opponentLogoUrl?: string;
  isHome?: boolean;
  kickoffIso?: string;
  competition?: string;
  venue?: string;
  matchedTeamName?: string;
  teamScopeNote?: string;
  sourceName?: string;
  sourceUrl?: string;
  sources?: MatchSourceLink[];
  upcomingMatches7d?: UpcomingMatchFixture[];
  lookupLinks: { label: string; url: string }[];
  fetchedAt: string;
  errorMessage?: string;
}

export type TeamUserRole = 'regular' | 'manager' | 'viewer';

export interface WorkspacePermissions {
  isOwner: boolean;
  canViewPlayers: boolean;
  canCreatePlayers: boolean;
  canEditPlayers: boolean;
  canDeletePlayers: boolean;
  canAccessScouting: boolean;
  canEditTracker: boolean;
}

export interface TeamMemberRule {
  uid: string;
  displayName: string;
  email?: string;
  role: TeamUserRole;
  active: boolean;
  canViewPlayers: boolean;
  canCreatePlayers: boolean;
  canEditPlayers: boolean;
  canDeletePlayers: boolean;
  canAccessScouting: boolean;
  canEditTracker: boolean;
  userId: string;
  createdAt?: string;
  updatedAt?: string;
}

export const AGENCY_OWNER_EMAIL = 'roy090384@gmail.com';
export const DEFAULT_APPROVED_TEAM_UID = 'SfddR4t71dWVcERYY1LCWVcWcTF3';

export function buildTeamMemberPreset(
  uid: string,
  ownerUid: string,
  role: TeamUserRole,
  displayName = 'Regular User',
  email = ''
): TeamMemberRule {
  const now = new Date().toISOString();
  if (role === 'manager') {
    return {
      uid,
      displayName,
      email,
      role,
      active: true,
      canViewPlayers: true,
      canCreatePlayers: true,
      canEditPlayers: true,
      canDeletePlayers: false,
      canAccessScouting: true,
      canEditTracker: true,
      userId: ownerUid,
      createdAt: now,
      updatedAt: now,
    };
  }
  if (role === 'viewer') {
    return {
      uid,
      displayName,
      email,
      role,
      active: true,
      canViewPlayers: true,
      canCreatePlayers: false,
      canEditPlayers: false,
      canDeletePlayers: false,
      canAccessScouting: false,
      canEditTracker: false,
      userId: ownerUid,
      createdAt: now,
      updatedAt: now,
    };
  }
  // 'regular' — watch/view & create players
  return {
    uid,
    displayName,
    email,
    role: 'regular',
    active: true,
    canViewPlayers: true,
    canCreatePlayers: true,
    canEditPlayers: false,
    canDeletePlayers: false,
    canAccessScouting: false,
    canEditTracker: false,
    userId: ownerUid,
    createdAt: now,
    updatedAt: now,
  };
}

export type SupportedYouthMatchTier = 'U14' | 'U15' | 'U16' | 'U17' | 'U19';

export interface YouthMatchParticipant {
  playerId: string;
  playerName: string;
  photoUrl?: string;
  position?: string;
  clubName: string;
  youthCategory: SupportedYouthMatchTier;
  side: 'home' | 'away';
}

export interface YouthMatchTimelineItem {
  id: string;
  tier: SupportedYouthMatchTier;
  competitionType?: 'league' | 'cup';
  ageGroupHe: string;
  leagueName: string;
  leagueUrl: string;
  round?: number;
  roundBoxName?: string;
  dateTime: string;
  hasTime: boolean;
  homeTeam: string;
  awayTeam: string;
  homeTeamLogoUrl?: string;
  awayTeamLogoUrl?: string;
  homeScore: number | null;
  awayScore: number | null;
  venue?: string;
  agencySides: ('home' | 'away')[];
  players: YouthMatchParticipant[];
}

export interface YouthPlayerCoverage {
  playerId: string;
  playerName: string;
  clubName: string;
  tier: SupportedYouthMatchTier;
  matchedTeamNames: string[];
  upcomingMatchCount: number;
  reason?: 'no_club' | 'no_team_match' | 'no_fixtures_7d';
}

export interface YouthMatchesApiResponse {
  matches: YouthMatchTimelineItem[];
  coverage: YouthPlayerCoverage[];
  scannedLeaguesCount: number;
  relevantClubsCount: number;
  daysAhead: number;
  fetchedAt: string;
}

// ==========================================
// Female Scouting Tool (FMInside 1-100 Scale)
// ==========================================

export type ScoutPositionGroup = 'GK' | 'DEF' | 'MID' | 'FWD';
export type BenchmarkPositionKey = 'GK' | 'CB' | 'FB' | 'DM' | 'CM' | 'AM' | 'W' | 'ST';
export type ScoutDecisionTag = 'Shortlisted' | 'Top Priority' | 'Monitor' | 'Pass' | 'Promoted';

export interface FMInsideAttributes {
  // Technical (1-100)
  passing: number;
  firstTouch: number;
  dribbling: number;
  finishing: number;
  crossing: number;
  tackling: number;
  marking: number;
  technique: number;
  // Mental (1-100)
  decisions: number;
  vision: number;
  composure: number;
  workRate: number;
  positioning: number;
  offTheBall: number;
  anticipation: number;
  determination: number;
  // Physical (1-100)
  pace: number;
  acceleration: number;
  stamina: number;
  strength: number;
  agility: number;
  balance: number;
  jumpingReach: number;
  naturalFitness: number;
  // Goalkeeping (optional, used for GK)
  reflexes?: number;
  handling?: number;
  aerialReach?: number;
  commandOfArea?: number;
  kicking?: number;
  oneOnOnes?: number;
}

export interface FemaleScoutTarget {
  id: string;
  name: string;
  age: number;
  birthDate?: string;
  nationality: string;
  countryCode?: string;
  euPassport: boolean;
  currentClub: string;
  league: string;
  position: PlayerPosition | string;
  secondaryPosition?: string;
  dominantFoot: 'Right' | 'Left' | 'Both';
  heightCm?: number;
  contractExpiryDate?: string;
  estimatedMarketValue?: string;
  estimatedWage?: string;
  ovr: number; // FMInside Current Ability (1-100)
  pot: number; // FMInside Potential Ability (1-100)
  scaleSource?: '1-100' | '1-20';
  fminsideUrl?: string;
  videoUrl?: string;
  attributes: FMInsideAttributes;
  decisionTag: ScoutDecisionTag;
  scoutNotes?: string;
  userId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface RadarAxisValues {
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
  mental: number;
  technique: number;
}

export interface IsraeliPositionBenchmark {
  key: BenchmarkPositionKey;
  labelEn: string;
  labelHe: string;
  avgOvr: number;
  top3Ovr: number;
  avgTechnical: number;
  avgMental: number;
  avgPhysical: number;
  top3Technical: number;
  top3Mental: number;
  top3Physical: number;
  avgRadar: RadarAxisValues;
  top3Radar: RadarAxisValues;
}

export type MaleScoutAgentCategory =
  | 'not_mentioned'
  | 'tm_blank'
  | 'needs_verification'
  | 'has_agent';

export type MaleScoutDecisionTag =
  | 'Lead'
  | 'Verify Agent'
  | 'Watchlist'
  | 'Top Priority'
  | 'Has Agent'
  | 'Pass'
  | 'Promoted';

export interface MaleScoutTarget {
  id: string;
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
  decisionTag: MaleScoutDecisionTag;
  notes?: string;
  userId?: string;
  createdAt: string;
  updatedAt?: string;
}



