import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Store } from '../src/main/cache/db'

const KEY = 'wcl:timeline4:eu/ravencrest/iari:47:dps'
const PLAYER = 'eu/ravencrest/iari'
const TTL = 1800
const MAX_STALE = 3 * 86_400

describe('Store cache (node:sqlite in-memory)', () => {
  let store: Store
  let now: number

  beforeEach(() => {
    store = new Store(':memory:')
    now = Date.UTC(2026, 6, 8, 12)
    vi.useFakeTimers()
    vi.setSystemTime(now)
  })
  afterEach(() => vi.useRealTimers())

  const advance = (ms: number): void => {
    now += ms
    vi.setSystemTime(now)
  }

  it('serves fresh entries without refetching', async () => {
    const fetcher = vi.fn(async () => ['data'])
    await store.cachedSince(KEY, TTL, null, MAX_STALE, fetcher)
    advance(60_000)
    const second = await store.cachedSince(KEY, TTL, null, MAX_STALE, fetcher)
    expect(second).toEqual(['data'])
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('caches EMPTY results with a short TTL so outage blanks heal quickly', async () => {
    const fetcher = vi.fn(async () => [])
    await store.cachedSince(KEY, TTL, null, MAX_STALE, fetcher)
    // within the short empty-TTL: served from cache
    advance(200_000)
    await store.cachedSince(KEY, TTL, null, MAX_STALE, fetcher)
    expect(fetcher).toHaveBeenCalledTimes(1)
    // past the short empty-TTL (but well within the normal TTL): refetched
    advance(200_000)
    await store.cachedSince(KEY, TTL, null, MAX_STALE, fetcher)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('outage armor: an empty refetch never replaces held non-empty data', async () => {
    await store.cachedSince(KEY, TTL, null, MAX_STALE, async () => ['real'])
    advance((TTL + 60) * 1000) // TTL expired → refetch happens
    const outage = vi.fn(async () => [])
    const served = await store.cachedSince(KEY, TTL, null, MAX_STALE, outage)
    expect(outage).toHaveBeenCalledTimes(1)
    expect(served).toEqual(['real'])
    // and the cache still holds the good payload for the next read
    const again = await store.cachedSince(KEY, TTL, null, MAX_STALE, async () => [])
    expect(again).toEqual(['real'])
  })

  it('activity extension: no run since fetch → served past TTL, but a new run refetches', async () => {
    const lastRun = now - 86_400_000 // ran yesterday; fetch is 2h+ after it
    await store.cachedSince(KEY, TTL, lastRun, MAX_STALE, async () => ['old'])
    advance((TTL + 600) * 1000)
    const fetcher = vi.fn(async () => ['new'])
    // no activity since fetch: cache extended
    expect(await store.cachedSince(KEY, TTL, lastRun, MAX_STALE, fetcher)).toEqual(['old'])
    expect(fetcher).not.toHaveBeenCalled()
    // player ran AFTER our fetch: extension off, refetch
    expect(await store.cachedSince(KEY, TTL, now - 60_000, MAX_STALE, fetcher)).toEqual(['new'])
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('forceRefresh bypasses fresh cache for that player only', async () => {
    const fetcher = vi.fn(async () => ['v1'])
    await store.cachedSince(KEY, TTL, null, MAX_STALE, fetcher)
    const otherFetcher = vi.fn(async () => ['other'])
    await store.cached('rio:profile:eu/kazzak/qldurtms', TTL, otherFetcher)

    advance(1000)
    store.forceRefresh(PLAYER)
    advance(1000)

    // the refreshed player refetches despite a fresh row…
    const fresh = vi.fn(async () => ['v2'])
    expect(await store.cachedSince(KEY, TTL, null, MAX_STALE, fresh)).toEqual(['v2'])
    expect(fresh).toHaveBeenCalledTimes(1)
    // …and the new row is served normally afterwards
    expect(await store.cachedSince(KEY, TTL, null, MAX_STALE, fresh)).toEqual(['v2'])
    expect(fresh).toHaveBeenCalledTimes(1)
    // the other player's cache was untouched
    await store.cached('rio:profile:eu/kazzak/qldurtms', TTL, otherFetcher)
    expect(otherFetcher).toHaveBeenCalledTimes(1)
  })

  it('forceRefresh is boundary-aware: iari does not force iarina', async () => {
    const other = 'wcl:timeline4:eu/ravencrest/iarina:47:dps'
    const otherFetcher = vi.fn(async () => ['iarina'])
    await store.cachedSince(other, TTL, null, MAX_STALE, otherFetcher)
    advance(1000)
    store.forceRefresh(PLAYER) // eu/ravencrest/iari — a PREFIX of iarina
    advance(1000)
    await store.cachedSince(other, TTL, null, MAX_STALE, otherFetcher)
    expect(otherFetcher).toHaveBeenCalledTimes(1) // still served from cache
  })

  it('isEmpty predicate: wrapped-empty payloads get the short TTL and the armor', async () => {
    const isEmpty = (d: { reports: string[] }): boolean => d.reports.length === 0
    // outage snapshot {reports: []} must NOT stick for the full TTL
    const empty = vi.fn(async () => ({ reports: [] as string[] }))
    await store.cachedSince(KEY, TTL, null, MAX_STALE, empty, isEmpty)
    advance(400_000) // past EMPTY_TTL, inside normal TTL
    await store.cachedSince(KEY, TTL, null, MAX_STALE, empty, isEmpty)
    expect(empty).toHaveBeenCalledTimes(2)
    // and a wrapped-empty refetch must not replace held real data
    advance(400_000) // past the empty row's short TTL so the real fetch runs
    await store.cachedSince(KEY, TTL, null, MAX_STALE, async () => ({ reports: ['r1'] }), isEmpty)
    advance((TTL + 60) * 1000)
    const served = await store.cachedSince(KEY, TTL, null, MAX_STALE, empty, isEmpty)
    expect(served).toEqual({ reports: ['r1'] })
  })

  it('coalesces concurrent identical fetches into one upstream request', async () => {
    let resolves: ((v: string[]) => void)[] = []
    const slow = vi.fn(
      () => new Promise<string[]>((res) => resolves.push(res))
    )
    const a = store.cached('rio:profile:eu/ravencrest/iari', TTL, slow)
    const b = store.cached('rio:profile:eu/ravencrest/iari', TTL, slow)
    expect(slow).toHaveBeenCalledTimes(1)
    resolves.forEach((r) => r(['profile']))
    expect(await a).toEqual(['profile'])
    expect(await b).toEqual(['profile'])
  })

  it('forceRefresh during an outage keeps serving the old data instead of blanking', async () => {
    await store.cachedSince(KEY, TTL, null, MAX_STALE, async () => ['good'])
    advance(1000)
    store.forceRefresh(PLAYER)
    advance(1000)
    const outage = vi.fn(async () => [])
    const served = await store.cachedSince(KEY, TTL, null, MAX_STALE, outage)
    expect(outage).toHaveBeenCalledTimes(1) // it DID retry
    expect(served).toEqual(['good']) // …but never destroyed the good data
  })

  it('reviews: ratings persist, legacy rows read as null, summaries aggregate per player', () => {
    store.addComment(PLAYER, 'carried the key', 'positive')
    advance(1000)
    store.addComment(PLAYER, 'left after one wipe', 'negative')
    advance(1000)
    store.addComment(PLAYER, 'plain note') // no verdict
    advance(1000)
    store.addComment(PLAYER, 'did the job, nothing special', 'meh')
    store.addComment('eu/kazzak/qldurtms', 'solid tank', 'positive')

    const comments = store.getComments(PLAYER)
    expect(comments.map((c) => c.rating)).toEqual(['meh', null, 'negative', 'positive']) // newest first
    // an invalid stored value must never leak out as a rating
    expect(comments.every((c) => [null, 'positive', 'meh', 'negative'].includes(c.rating))).toBe(true)

    const summaries = store.reviewSummaries()
    expect(summaries).toHaveLength(2)
    const iari = summaries.find((s) => s.playerId === PLAYER)!
    expect(iari).toMatchObject({ count: 4, positive: 1, meh: 1, negative: 1 })
    expect(iari.lastAt).toBe(now)
  })
})
