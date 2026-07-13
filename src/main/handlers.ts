import type {
  ApiError,
  BlacklistedPlayer,
  CharacterKey,
  FavoritePlayer,
  RankingWeights,
  RecentSearch,
  Region,
  ReviewRating,
  WclMetric
} from '@shared/types'
import { DEFAULT_WEIGHTS } from '@shared/types'
import * as blizzard from './api/blizzard'
import * as rio from './api/raiderio'
import * as wcl from './api/warcraftlogs'
import { parseScreenshot } from './ocr/ocr'
import { getStore } from './cache/db'

export interface ChannelHandler {
  source: ApiError['source']
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  fn: (...args: any[]) => unknown
}

const h = <A extends unknown[], T>(
  source: ApiError['source'],
  fn: (...args: A) => T | Promise<T>
): ChannelHandler => ({ source, fn: fn as ChannelHandler['fn'] })

/** Every default weight set that ever shipped — used to detect "never customized". */
const LEGACY_DEFAULT_WEIGHT_SETS: Record<string, number>[] = [
  // 0.0.6–0.0.15 defaults (pre-volatility-rework: median/trend factors still
  // existed, M+ score at 30 / brackets 25 / consistency 20)
  { mythicPlusScore: 30, highestTimedKey: 5, recentActivity: 5, abandonRate: 3, wclMedianParse: 5, parseConsistency: 20, improvementTrend: 2, bestKeyDeaths: 15, bestKeyInterrupts: 3, parseBrackets: 25, specMetric: 8 },
  // 0.0.6 interlude: abandonRate was fully removed for one session before
  // coming back flag-disabled — sets stored then lack the key
  { mythicPlusScore: 30, highestTimedKey: 5, recentActivity: 5, wclMedianParse: 5, parseConsistency: 20, improvementTrend: 2, bestKeyDeaths: 15, bestKeyInterrupts: 3, parseBrackets: 25, specMetric: 8 },
  // 2026-07-09 session 21 (core-four defaults, pre-specMetric)
  { mythicPlusScore: 30, highestTimedKey: 5, recentActivity: 5, abandonRate: 3, wclMedianParse: 5, parseConsistency: 20, improvementTrend: 2, bestKeyDeaths: 15, bestKeyInterrupts: 3, parseBrackets: 25 },
  // 2026-07-09 session 20 (consistency/brackets at 25)
  { mythicPlusScore: 40, highestTimedKey: 10, recentActivity: 8, abandonRate: 5, wclMedianParse: 15, parseConsistency: 25, improvementTrend: 3, bestKeyDeaths: 15, bestKeyInterrupts: 5, parseBrackets: 25 },
  // session-20 in-place patch state (user's brackets tweak + consistency fix)
  { mythicPlusScore: 40, highestTimedKey: 10, recentActivity: 8, abandonRate: 5, wclMedianParse: 15, parseConsistency: 25, improvementTrend: 3, bestKeyDeaths: 15, bestKeyInterrupts: 5, parseBrackets: 30 },
  // 2026-07-09 session 18 (parseBrackets added at 10, consistency still 10)
  { mythicPlusScore: 40, highestTimedKey: 10, recentActivity: 8, abandonRate: 5, wclMedianParse: 15, parseConsistency: 10, improvementTrend: 3, bestKeyDeaths: 15, bestKeyInterrupts: 5, parseBrackets: 10 },
  // 2026-07-09 session 15 (averageKeyLevel removed, pre-parseBrackets)
  { mythicPlusScore: 40, highestTimedKey: 10, recentActivity: 8, abandonRate: 5, wclMedianParse: 15, parseConsistency: 10, improvementTrend: 3, bestKeyDeaths: 15, bestKeyInterrupts: 5 },
  // 2026-07-08 session 11 (incl. averageKeyLevel, deaths/kicks at 5)
  { mythicPlusScore: 35, highestTimedKey: 10, recentActivity: 15, abandonRate: 10, averageKeyLevel: 5, wclMedianParse: 15, parseConsistency: 5, improvementTrend: 5, bestKeyDeaths: 5, bestKeyInterrupts: 5 },
  // pre-session-11 (before deaths/kicks factors existed)
  { mythicPlusScore: 25, highestTimedKey: 15, recentActivity: 15, abandonRate: 15, averageKeyLevel: 5, wclMedianParse: 15, parseConsistency: 5, improvementTrend: 5 }
]

const sameWeights = (a: Record<string, unknown>, b: Record<string, number>): boolean => {
  const ak = Object.keys(a).sort()
  const bk = Object.keys(b).sort()
  return ak.length === bk.length && ak.every((k, i) => k === bk[i] && a[k] === b[k])
}

/**
 * The app's entire typed API surface, keyed by channel. Electron registers
 * these on ipcMain; the web server dispatches POST /api/invoke to the same map
 * — one implementation, two transports.
 */
export const channelHandlers: Record<string, ChannelHandler> = {
  // Blizzard
  'realms:get': h('blizzard', (region: Region) => blizzard.getRealms(region)),
  'character:get': h('blizzard', (key: CharacterKey) => blizzard.getCharacter(key)),
  'mplus:profile': h('blizzard', (key: CharacterKey) => blizzard.getKeystoneProfile(key)),
  'mplus:season': h('blizzard', (key: CharacterKey, seasonId: number) =>
    blizzard.getKeystoneSeason(key, seasonId)
  ),
  'blizzard:specIcon': h('blizzard', (region: Region, className: string, specName: string) =>
    blizzard.getSpecIcon(region, className, specName)
  ),

  // Raider.IO
  'rio:profile': h('raiderio', (key: CharacterKey) => rio.getRioProfile(key)),
  'rio:search': h('raiderio', (term: string, region?: string) =>
    rio.searchCharacters(term, region)
  ),

  // Warcraft Logs
  'wcl:currentZones': h('wcl', () => wcl.getCurrentZones()),
  'wcl:zoneRankings': h(
    'wcl',
    (key: CharacterKey, zoneId: number, zoneName: string, metric: WclMetric) =>
      wcl.getZoneRankings(key, zoneId, zoneName, metric)
  ),
  'wcl:timeline': h('wcl', (key: CharacterKey, zoneId: number, metric: WclMetric) =>
    wcl.getParseTimeline(key, zoneId, metric)
  ),
  'wcl:recentReports': h('wcl', (key: CharacterKey) => wcl.getRecentReports(key)),
  // WIP: only invoked when ABANDONED_RUNS_ENABLED (shared/flags.ts) is on
  'wcl:keyRuns': h('wcl', (key: CharacterKey) => wcl.getKeyRuns(key)),
  'wcl:fightStats': h('wcl', (key: CharacterKey, fights: { reportCode: string; fightId: number }[]) =>
    wcl.getFightStats(key, fights)
  ),
  'wcl:rateLimit': h('wcl', () => wcl.getRateLimit()),

  // OCR
  'ocr:parse': h('app', (dataUrl: string) => parseScreenshot(dataUrl)),

  // Local app state
  'app:recentSearches:get': h('app', () => getStore().getRecentSearches()),
  'app:recentSearches:add': h('app', (entry: RecentSearch) => getStore().addRecentSearch(entry)),
  'app:favorites:get': h('app', () => getStore().getFavorites()),
  'app:favorites:toggle': h('app', (entry: FavoritePlayer) => getStore().toggleFavorite(entry)),
  'app:blacklist:get': h('app', () => getStore().getBlacklist()),
  'app:blacklist:toggle': h('app', (entry: BlacklistedPlayer) =>
    getStore().toggleBlacklisted(entry)
  ),
  // Force-refresh: rows fetched before this moment stop being served but stay
  // on disk as the outage-armor fallback (see Store.forceRefresh).
  'app:refreshCharacter': h('app', (playerId: string) => getStore().forceRefresh(playerId)),
  'app:cache:stats': h('app', () => getStore().cacheStats()),
  'app:cache:clear': h('app', () => getStore().clearCache()),
  'app:db:reset': h('app', () => getStore().resetAll()),
  'app:comments:get': h('app', (playerId: string) => getStore().getComments(playerId)),
  'app:comments:add': h('app', (playerId: string, text: string, rating?: ReviewRating) =>
    getStore().addComment(playerId, text, rating ?? null)
  ),
  'app:comments:delete': h('app', (commentId: string) => getStore().deleteComment(commentId)),
  'app:comments:playerIds': h('app', () => getStore().commentedPlayerIds()),
  'app:reviews:summaries': h('app', () => getStore().reviewSummaries()),
  'app:weights:get': h('app', () => {
    // merge over defaults so factor renames/additions never yield undefined weights
    const stored = getStore().getSetting<Record<string, number>>('rankingWeights', {
      ...DEFAULT_WEIGHTS
    })
    // stored sets that exactly equal a PREVIOUS default set were never really
    // customized — upgrade them to the current defaults (real edits stay put)
    if (LEGACY_DEFAULT_WEIGHT_SETS.some((l) => sameWeights(stored, l))) {
      return { ...DEFAULT_WEIGHTS }
    }
    const merged = { ...DEFAULT_WEIGHTS }
    for (const k of Object.keys(DEFAULT_WEIGHTS) as (keyof RankingWeights)[]) {
      if (typeof stored[k] === 'number') merged[k] = stored[k]
    }
    return merged
  }),
  'app:weights:set': h('app', (weights: RankingWeights) =>
    getStore().setSetting('rankingWeights', weights)
  ),
  'app:region:get': h('app', () => getStore().getSetting<Region>('region', 'eu')),
  'app:region:set': h('app', (region: Region) => getStore().setSetting('region', region))
  // NOTE: app:scoreRange:* removed — the M+ score factor uses a fixed 0–4500
  // top-heavy curve now (everyone judged on the same scale).
}
