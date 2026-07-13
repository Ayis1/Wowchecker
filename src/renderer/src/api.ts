import type {
  CharacterKey,
  CharacterSummary,
  FavoritePlayer,
  KeystoneProfile,
  KeystoneSeasonDetails,
  RankingWeights,
  RealmInfo,
  RecentSearch,
  Region,
  Result,
  RioProfile,
  WclCharacterMeta,
  WclMetric,
  WclRankTimelinePoint,
  WclRecentReport,
  WclZone,
  WclZoneRankings
} from '@shared/types'

/**
 * Typed renderer-side API surface. Unwraps the Result envelope: resolves with
 * data, rejects with an ApiFailure carrying the typed ApiError.
 */
export class ApiFailure extends Error {
  constructor(public readonly error: import('@shared/types').ApiError) {
    super(error.message)
  }
}

/** True in the browser deployment (no preload bridge) — used for web-only chrome. */
export const isWeb = !window.api

/**
 * Avatar URLs route through the server's caching proxy on the web build
 * (Blizzard's render CDN sends no useful cache headers); Electron loads the
 * CDN directly — there's no server to proxy through.
 */
export const avatarSrc = (url: string): string =>
  isWeb ? `/avatar?u=${encodeURIComponent(url)}` : url

/**
 * Transport adapter: inside Electron the preload bridge exposes window.api; in
 * a plain browser (web deployment) the same channels are served by
 * POST /api/invoke. Renderer code above this line is identical in both.
 */
const invoke: (channel: string, ...args: unknown[]) => Promise<unknown> = window.api
  ? (channel, ...args) => window.api!.invoke(channel, ...args)
  : async (channel, ...args) => {
      const res = await fetch('/api/invoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel, args })
      })
      if (!res.ok && res.status !== 200) {
        return {
          ok: false,
          error: { code: 'NETWORK', source: 'app', message: `API server error (${res.status}).` }
        }
      }
      return res.json()
    }

async function call<T>(channel: string, ...args: unknown[]): Promise<T> {
  const res = (await invoke(channel, ...args)) as Result<T>
  if (!res.ok) throw new ApiFailure(res.error)
  return res.data
}

export const api = {
  getRealms: (region: Region) => call<RealmInfo[]>('realms:get', region),
  getCharacter: (key: CharacterKey) => call<CharacterSummary>('character:get', key),
  getKeystoneProfile: (key: CharacterKey) => call<KeystoneProfile>('mplus:profile', key),
  getKeystoneSeason: (key: CharacterKey, seasonId: number) =>
    call<KeystoneSeasonDetails>('mplus:season', key, seasonId),
  getRioProfile: (key: CharacterKey) => call<RioProfile>('rio:profile', key),
  getSpecIcon: (region: Region, className: string, specName: string) =>
    call<string | null>('blizzard:specIcon', region, className, specName),
  searchCharacters: (term: string, region?: Region) =>
    call<import('@shared/types').CharSearchResult[]>('rio:search', term, region),
  getCurrentZones: () => call<{ mplus: WclZone | null; raid: WclZone | null }>('wcl:currentZones'),
  getZoneRankings: (key: CharacterKey, zoneId: number, zoneName: string, metric: WclMetric) =>
    call<WclZoneRankings>('wcl:zoneRankings', key, zoneId, zoneName, metric),
  getParseTimeline: (key: CharacterKey, zoneId: number, metric: WclMetric) =>
    call<WclRankTimelinePoint[]>('wcl:timeline', key, zoneId, metric),
  getRecentReports: (key: CharacterKey) =>
    call<{ meta: WclCharacterMeta; reports: WclRecentReport[] }>('wcl:recentReports', key),
  getKeyRuns: (key: CharacterKey) =>
    call<import('@shared/types').WclKeyRun[]>('wcl:keyRuns', key),
  getFightStats: (key: CharacterKey, fights: { reportCode: string; fightId: number }[]) =>
    call<import('@shared/types').WclFightStats[]>('wcl:fightStats', key, fights),
  getWclRateLimit: () => call<import('@shared/types').WclRateLimit>('wcl:rateLimit'),

  parseScreenshot: (dataUrl: string) =>
    call<{ candidates: import('@shared/ocr').OcrCandidate[]; rawText: string }>(
      'ocr:parse',
      dataUrl
    ),

  refreshCharacter: (playerId: string) => call<void>('app:refreshCharacter', playerId),
  getCacheStats: () => call<{ rows: number; bytes: number }>('app:cache:stats'),
  clearCache: () => call<number>('app:cache:clear'),
  resetDatabase: () => call<void>('app:db:reset'),
  getRecentSearches: () => call<RecentSearch[]>('app:recentSearches:get'),
  addRecentSearch: (entry: RecentSearch) => call<void>('app:recentSearches:add', entry),
  getFavorites: () => call<FavoritePlayer[]>('app:favorites:get'),
  toggleFavorite: (entry: FavoritePlayer) => call<boolean>('app:favorites:toggle', entry),
  getBlacklist: () => call<import('@shared/types').BlacklistedPlayer[]>('app:blacklist:get'),
  toggleBlacklisted: (entry: import('@shared/types').BlacklistedPlayer) =>
    call<boolean>('app:blacklist:toggle', entry),
  getComments: (playerId: string) =>
    call<import('@shared/types').PlayerComment[]>('app:comments:get', playerId),
  addComment: (playerId: string, text: string, rating: import('@shared/types').ReviewRating = null) =>
    call<import('@shared/types').PlayerComment | null>('app:comments:add', playerId, text, rating),
  deleteComment: (commentId: string) => call<void>('app:comments:delete', commentId),
  getCommentedPlayerIds: () => call<string[]>('app:comments:playerIds'),
  getReviewSummaries: () => call<import('@shared/types').ReviewSummary[]>('app:reviews:summaries'),
  getWeights: () => call<RankingWeights>('app:weights:get'),
  setWeights: (w: RankingWeights) => call<void>('app:weights:set', w),
  getRegion: () => call<Region>('app:region:get'),
  setRegion: (r: Region) => call<void>('app:region:set', r)
}
