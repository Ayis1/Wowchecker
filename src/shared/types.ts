export type Region = 'eu' | 'us' | 'kr' | 'tw'

export type Role = 'tank' | 'healer' | 'dps'

export interface CharacterKey {
  region: Region
  realm: string // slug, e.g. "tarren-mill"
  name: string // lowercase character name
}

export interface RealmInfo {
  slug: string
  name: string
}

/** Cross-realm character typeahead result (raider.io search). */
export interface CharSearchResult {
  name: string
  realmName: string
  realmSlug: string
  region: string
  className: string | null
  faction: string | null
}

/** Blizzard character profile summary, trimmed to what the app uses. */
export interface CharacterSummary {
  key: CharacterKey
  name: string
  realmName: string
  level: number
  faction: 'Alliance' | 'Horde' | 'Neutral'
  className: string
  classId: number
  activeSpec: string | null
  role: Role | null
  guild: string | null
  averageItemLevel: number
  equippedItemLevel: number
  achievementPoints: number
  lastLoginTimestamp: number | null
  avatarUrl: string | null
  mainRawUrl: string | null
}

export interface MythicRating {
  rating: number
  color: { r: number; g: number; b: number } | null
}

/** Blizzard mythic keystone profile. */
export interface KeystoneProfile {
  currentRating: MythicRating | null
  seasonIds: number[]
  currentSeasonId: number | null
}

export interface KeystoneRun {
  dungeon: string
  dungeonId: number | null
  level: number
  completedTimestamp: number
  durationMs: number
  isCompletedWithinTime: boolean
  keystoneUpgrades: number | null
  score: number | null
  affixes: string[]
}

export interface KeystoneSeasonDetails {
  seasonId: number
  bestRuns: KeystoneRun[]
  seasonRating: MythicRating | null
}

/** Raider.IO profile (trimmed). */
export interface RioSeasonScore {
  season: string
  scores: { all: number; dps: number; healer: number; tank: number }
  segments?: Record<string, { score: number; color: string }>
}

export interface RioRun {
  dungeon: string
  shortName: string
  mythicLevel: number
  completedAt: string // ISO
  clearTimeMs: number
  parTimeMs: number
  numKeystoneUpgrades: number // 0 = depleted
  score: number
  url: string
  affixes: string[]
}

export interface RioProfile {
  name: string
  realm: string
  region: string
  class: string
  activeSpec: string | null
  activeRole: string | null
  faction: string
  thumbnailUrl: string | null
  profileUrl: string
  guild: string | null
  itemLevel: number | null
  lastCrawledAt: string | null
  scoresBySeason: RioSeasonScore[]
  bestRuns: RioRun[]
  alternateRuns: RioRun[]
  recentRuns: RioRun[]
  weeklyHighestRuns: RioRun[]
  previousWeeklyHighestRuns: RioRun[]
}

/** Warcraft Logs. */
// 'playerscore' removed: it ranked the KEY, not the player (see roleMetrics)
export type WclMetric = 'dps' | 'hps'

export interface WclEncounterRanking {
  encounterId: number
  encounterName: string
  bestPercent: number
  medianPercent: number
  totalKills: number
  bestAmount: number
  bestSpec: string | null
}

export interface WclZoneRankings {
  characterId: number
  zoneId: number
  zoneName: string
  metric: WclMetric
  bestPerformanceAverage: number | null
  medianPerformanceAverage: number | null
  difficulty: number | null
  encounters: WclEncounterRanking[]
}

export interface WclRankTimelinePoint {
  startTime: number // epoch ms of the fight
  /** bracket parse: percentile within the run's key level (matches WCL character page) */
  rankPercent: number
  amount: number
  spec: string | null
  encounterId: number
  encounterName: string
  /** keystone level of the run (WCL bracketData); null for raid parses */
  keystoneLevel: number | null
  /** WCL report the parse came from — enables deep links to the log */
  reportCode: string | null
  fightId: number | null
}

export interface WclRecentReport {
  code: string
  title: string
  startTime: number
  endTime: number
  zoneName: string | null
}

export interface WclCharacterMeta {
  characterId: number | null
  hidden: boolean
}

/** Per-fight player stats pulled from a WCL report (Deaths/Interrupts tables). */
export interface WclFightStats {
  reportCode: string
  fightId: number
  /** times the character died in this fight */
  deaths: number
  /** interrupts the character landed in this fight */
  interrupts: number
  /** fight length in ms (fights endTime−startTime); null when unavailable */
  fightMs?: number | null
  /** the character's active (casting) time in ms from the Casts table */
  activeMs?: number | null
  /** the character's total casts in the fight */
  casts?: number | null
  /** Ebon Might union uptime % across the group (≈ the Aug's own uptime) */
  emUptimePct?: number | null
  /** the character's own Collapsing Star casts (null if not in their top abilities) */
  stars?: number | null
  /** Void Metamorphosis windows in the fight (longest-avg-duration aura's uses) */
  metas?: number | null
}

/** WCL GraphQL API quota, straight from the rateLimitData query. */
export interface WclRateLimit {
  limitPerHour: number
  pointsSpentThisHour: number
  pointsResetIn: number // seconds
}

export interface WclZone {
  id: number
  name: string
  frozen: boolean
  expansionName: string
  isMythicPlus: boolean
}

/**
 * One keystone run reconstructed from a WCL report: fights sharing a dungeon
 * and key level within a report, with the character present.
 * WIP — only fetched when ABANDONED_RUNS_ENABLED (shared/flags.ts) is on.
 */
export interface WclKeyRun {
  reportCode: string
  dungeon: string
  encounterId: number
  keystoneLevel: number
  /** a kill fight exists for this key with the character present */
  completed: boolean
  /** timed (keystone upgrade) — null when not completed */
  timed: boolean | null
  /** epoch ms of the first fight of the run */
  startTime: number
}

/** Abandoned-run stats over WCL-logged keys ONLY — never the full history. */
export interface AbandonStats {
  totalRuns: number
  completed: number
  abandoned: number
  abandonRate: number // 0..1
  byLevel: { level: number; total: number; abandoned: number }[] // desc by level
  lastAbandonedAt: number | null // epoch ms
}

/** Reliability stats computed over runs visible to us (NOT exhaustive history). */
export interface ReliabilityStats {
  sampleSize: number
  timed: number
  untimed: number
  completionRate: number // 0..1 over sample
  averageKeyLevel: number
  highestTimedLevel: number
  runsLast7Days: number
  runsLast14Days: number
  lastRunAt: string | null
}

/** Ranking engine. */
export interface RankingWeights {
  mythicPlusScore: number
  highestTimedKey: number
  recentActivity: number
  /** inert while ABANDONED_RUNS_ENABLED is off (factor + slider hidden) */
  abandonRate: number
  parseConsistency: number
  bestKeyDeaths: number
  bestKeyInterrupts: number
  parseBrackets: number
  specMetric: number
}

// Removed factors: averageKeyLevel (tells nothing the score doesn't),
// wclMedianParse + improvementTrend (2026-07-13 volatility rework — they
// dampened the spread and rewarded farming low keys / mere recency).
// abandonRate is WIP-disabled via ABANDONED_RUNS_ENABLED (its weight stays
// stored but the factor, slider and UI are hidden while the flag is off).
// app:weights:get merges stored weights over these keys only, so removed
// factors drop out of old installs automatically.
// Weight order (user-defined): Peak Parse Brackets is THE top factor,
// Parse Consistency second, M+ Score demoted below both — parses over rating.
export const DEFAULT_WEIGHTS: RankingWeights = {
  mythicPlusScore: 15,
  highestTimedKey: 5,
  recentActivity: 5,
  abandonRate: 3,
  parseConsistency: 25,
  bestKeyDeaths: 15,
  bestKeyInterrupts: 3,
  parseBrackets: 30,
  specMetric: 8
}

export interface RankingFactor {
  key: keyof RankingWeights
  label: string
  /** normalized 0..100, null when data unavailable */
  value: number | null
  weight: number
  /** weighted contribution to the final score */
  contribution: number
  explanation: string
  /** which API/processing the factor's data comes from — for "?" tooltips */
  source: string
}

export interface RankingResult {
  score: number // 0..100
  factors: RankingFactor[]
  dataCoverage: number // 0..1 share of weight backed by real data
}

/** App-level persisted bits. */
export interface RecentSearch extends CharacterKey {
  displayName: string
  realmName: string
  className: string | null
  searchedAt: number
  /** M+ rating at search time (Raider.IO) — shown on the landing page's recent list */
  score?: number | null
  /** portrait at search time (Blizzard render) — landing page rows */
  avatarUrl?: string | null
}

export interface FavoritePlayer extends CharacterKey {
  displayName: string
  realmName: string
  className: string | null
  addedAt: number
}

/** Review verdict — legacy comments carry null (plain note, no judgement). */
export type ReviewRating = 'positive' | 'meh' | 'negative' | null

/** One locally stored review about a player (replaces free-form notes). */
export interface PlayerComment {
  id: string
  playerId: string // region/realm/name
  text: string
  createdAt: number
  rating: ReviewRating
}

/** Per-player review aggregate — drives the Players overview and indicators. */
export interface ReviewSummary {
  playerId: string
  count: number
  lastAt: number
  positive: number
  meh: number
  negative: number
}

/** Locally blacklisted player — rendered with a warning treatment everywhere. */
export interface BlacklistedPlayer extends CharacterKey {
  displayName: string
  realmName: string
  className: string | null
  addedAt: number
}

/** IPC envelope: every main-process call resolves to this. */
export type ApiErrorCode =
  | 'NOT_FOUND'
  | 'NO_LOGS'
  | 'RATE_LIMITED'
  | 'AUTH_FAILED'
  | 'NETWORK'
  | 'BAD_REQUEST'
  | 'UNKNOWN'

export interface ApiError {
  code: ApiErrorCode
  message: string
  source: 'blizzard' | 'wcl' | 'raiderio' | 'app'
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: ApiError }

export interface OcrApplicant {
  rawText: string
  cleanedName: string
  confidence: number
}
