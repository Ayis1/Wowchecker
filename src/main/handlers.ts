import type {
  ApiError,
  BlacklistedPlayer,
  CharacterKey,
  FavoritePlayer,
  RankingWeights,
  RecentSearch,
  Region,
  ScoreRange,
  WclMetric
} from '@shared/types'
import { DEFAULT_SCORE_RANGE, DEFAULT_WEIGHTS } from '@shared/types'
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
  'app:comments:get': h('app', (playerId: string) => getStore().getComments(playerId)),
  'app:comments:add': h('app', (playerId: string, text: string) =>
    getStore().addComment(playerId, text)
  ),
  'app:comments:delete': h('app', (commentId: string) => getStore().deleteComment(commentId)),
  'app:comments:playerIds': h('app', () => getStore().commentedPlayerIds()),
  'app:weights:get': h('app', () => {
    // merge over defaults so factor renames/additions never yield undefined weights
    const stored = getStore().getSetting<Partial<RankingWeights>>('rankingWeights', DEFAULT_WEIGHTS)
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
  'app:region:set': h('app', (region: Region) => getStore().setSetting('region', region)),
  'app:scoreRange:get': h('app', () => {
    const stored = getStore().getSetting<Partial<ScoreRange>>('scoreRange', DEFAULT_SCORE_RANGE)
    return typeof stored.min === 'number' && typeof stored.max === 'number' && stored.max > stored.min
      ? { min: stored.min, max: stored.max }
      : DEFAULT_SCORE_RANGE
  }),
  'app:scoreRange:set': h('app', (range: ScoreRange) => getStore().setSetting('scoreRange', range))
}
