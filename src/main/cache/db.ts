import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import type {
  BlacklistedPlayer,
  FavoritePlayer,
  PlayerComment,
  RecentSearch,
  ReviewRating,
  ReviewSummary
} from '@shared/types'

/**
 * Local persistence: API response cache with TTL, favorites, recent searches,
 * per-player notes and app settings. Uses node:sqlite (bundled with Electron's
 * Node — no native module rebuild needed).
 */
export class Store {
  private db: DatabaseSync
  /**
   * playerId → epoch ms of the user's last "refresh character" click. Cache
   * rows fetched BEFORE that moment are not served (forcing a refetch) but are
   * kept on disk so the outage armor in cachedSince can still fall back to
   * them — deleting rows instead would blank a working profile whenever the
   * user refreshes during a WCL outage. In-memory on purpose: a restart
   * clearing pending refreshes is fine.
   */
  private refreshedAt = new Map<string, number>()
  /** In-flight fetchers by cache key — concurrent callers share one upstream request. */
  private inflight = new Map<string, Promise<unknown>>()

  constructor(dbPath: string) {
    this.db = new DatabaseSync(dbPath)
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS api_cache (
        key TEXT PRIMARY KEY,
        payload TEXT NOT NULL,
        fetched_at INTEGER NOT NULL,
        ttl_seconds INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS recent_searches (
        id TEXT PRIMARY KEY,
        payload TEXT NOT NULL,
        searched_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS favorites (
        id TEXT PRIMARY KEY,
        payload TEXT NOT NULL,
        added_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS blacklist (
        id TEXT PRIMARY KEY,
        payload TEXT NOT NULL,
        added_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS notes (
        id TEXT PRIMARY KEY,
        text TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS comments (
        id TEXT PRIMARY KEY,
        player_id TEXT NOT NULL,
        text TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS comments_player ON comments (player_id, created_at);
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `)
    // one-time migration: each legacy free-form note becomes the player's first comment
    this.db.exec(`
      INSERT OR IGNORE INTO comments (id, player_id, text, created_at)
      SELECT 'note-' || id, id, text, updated_at FROM notes WHERE trim(text) != '';
      DELETE FROM notes;
    `)
    // reviews migration: comments gained an optional verdict (old rows stay NULL)
    const cols = this.db.prepare('PRAGMA table_info(comments)').all() as { name: string }[]
    if (!cols.some((c) => c.name === 'rating')) {
      this.db.exec('ALTER TABLE comments ADD COLUMN rating TEXT')
    }
  }

  /** Mark every cache row of this player as not-servable until refetched. */
  forceRefresh(playerId: string): void {
    const now = Date.now()
    // prune stale entries — refetched rows carry a newer fetched_at anyway,
    // so day-old markers only cost iteration time on every cache read
    for (const [id, t] of this.refreshedAt) if (now - t > 86_400_000) this.refreshedAt.delete(id)
    this.refreshedAt.set(playerId, now)
  }

  /** True when the row predates a pending force-refresh for its player. */
  private isForced(key: string, fetchedAt: number): boolean {
    for (const [id, t] of this.refreshedAt) {
      if (fetchedAt >= t) continue
      // boundary-aware match: cache keys embed the id as ":region/realm/name"
      // followed by ":" or end-of-key — a plain includes() would also force
      // players whose name merely starts with this one (iari vs iarina)
      const idx = key.indexOf(id)
      if (idx === -1) continue
      if (idx > 0 && key[idx - 1] !== ':') continue
      const after = key[idx + id.length]
      if (after === undefined || after === ':') return true
    }
    return false
  }

  /** Coalesce concurrent identical fetches: one upstream request, shared result. */
  private dedupe<T>(key: string, run: () => Promise<T>): Promise<T> {
    const existing = this.inflight.get(key)
    if (existing) return existing as Promise<T>
    const p = run().finally(() => this.inflight.delete(key))
    this.inflight.set(key, p)
    return p
  }

  /** Fetch-through cache: returns cached payload when fresh, otherwise runs fetcher. */
  async cached<T>(key: string, ttlSeconds: number, fetcher: () => Promise<T>): Promise<T> {
    return this.dedupe(key, () => this.cachedInner(key, ttlSeconds, fetcher))
  }

  private async cachedInner<T>(key: string, ttlSeconds: number, fetcher: () => Promise<T>): Promise<T> {
    const row = this.db
      .prepare('SELECT payload, fetched_at, ttl_seconds FROM api_cache WHERE key = ?')
      .get(key) as { payload: string; fetched_at: number; ttl_seconds: number } | undefined
    const now = Date.now()
    if (row && now - row.fetched_at < row.ttl_seconds * 1000 && !this.isForced(key, row.fetched_at)) {
      return JSON.parse(row.payload) as T
    }
    try {
      const data = await fetcher()
      this.db
        .prepare(
          'INSERT INTO api_cache (key, payload, fetched_at, ttl_seconds) VALUES (?, ?, ?, ?) ' +
            'ON CONFLICT(key) DO UPDATE SET payload=excluded.payload, fetched_at=excluded.fetched_at, ttl_seconds=excluded.ttl_seconds'
        )
        .run(key, JSON.stringify(data ?? null), now, ttlSeconds)
      return data
    } catch (err) {
      // Serve stale data on failure rather than nothing.
      if (row) return JSON.parse(row.payload) as T
      throw err
    }
  }

  /**
   * Fetch-through cache with activity-based freshness extension. Beyond the
   * normal TTL, a cached entry is still served (up to `maxStaleSeconds`) when
   * it was fetched at least UPLOAD_GRACE after the player's last known run
   * (`freshAfterMs`) — if they haven't played since we fetched, the upstream
   * data cannot have changed. The grace window covers logs uploaded a while
   * after the run finished.
   */
  async cachedSince<T>(
    key: string,
    ttlSeconds: number,
    freshAfterMs: number | null,
    maxStaleSeconds: number,
    fetcher: () => Promise<T>,
    /**
     * Optional shape-aware emptiness test for payloads that wrap their lists
     * (e.g. reports30's `{meta, reports: []}`) — string matching alone would
     * treat an outage snapshot of that shape as REAL data and extend it for
     * days while also blocking the empty-refetch armor.
     */
    isEmpty?: (data: T) => boolean
  ): Promise<T> {
    return this.dedupe(key, () =>
      this.cachedSinceInner(key, ttlSeconds, freshAfterMs, maxStaleSeconds, fetcher, isEmpty)
    )
  }

  private async cachedSinceInner<T>(
    key: string,
    ttlSeconds: number,
    freshAfterMs: number | null,
    maxStaleSeconds: number,
    fetcher: () => Promise<T>,
    isEmpty?: (data: T) => boolean
  ): Promise<T> {
    const UPLOAD_GRACE = 2 * 3600_000
    // empty results are re-checked quickly: during a WCL rankings outage the
    // API returns null/[] WITHOUT an error, and a fresh character must not be
    // stuck with a cached empty timeline for the full TTL after recovery
    const EMPTY_TTL = 300
    const emptyData = (data: T): boolean => {
      const s = JSON.stringify(data ?? null)
      return s === '[]' || s === 'null' || s === '{}' || (isEmpty?.(data) ?? false)
    }
    const emptyish = (payload: string): boolean => {
      if (payload === '[]' || payload === 'null' || payload === '{}') return true
      if (!isEmpty) return false
      try {
        return isEmpty(JSON.parse(payload) as T)
      } catch {
        return false
      }
    }
    const row = this.db
      .prepare('SELECT payload, fetched_at, ttl_seconds FROM api_cache WHERE key = ?')
      .get(key) as { payload: string; fetched_at: number; ttl_seconds: number } | undefined
    const age = row ? Date.now() - row.fetched_at : Infinity
    if (row && !this.isForced(key, row.fetched_at)) {
      const withinTtl = age < row.ttl_seconds * 1000
      // empty payloads never get the extension: WCL outages return null/[]
      // without an error, and an outage snapshot must not stick for days
      const noActivitySinceFetch =
        !emptyish(row.payload) &&
        freshAfterMs != null &&
        row.fetched_at >= freshAfterMs + UPLOAD_GRACE &&
        age < maxStaleSeconds * 1000
      if (withinTtl || noActivitySinceFetch) return JSON.parse(row.payload) as T
    }
    try {
      const data = await fetcher()
      const gotEmpty = emptyData(data)
      // a refetch that comes back EMPTY while we hold non-empty data is far
      // more likely an upstream outage than real (rankings don't vanish
      // mid-season) — serve the old data and leave the cache untouched
      if (row && !emptyish(row.payload) && gotEmpty && age < maxStaleSeconds * 1000) {
        return JSON.parse(row.payload) as T
      }
      this.cachePut(key, data, gotEmpty ? Math.min(ttlSeconds, EMPTY_TTL) : ttlSeconds)
      return data
    } catch (err) {
      if (row) return JSON.parse(row.payload) as T // serve stale over nothing
      throw err
    }
  }

  /** Raw cache read (fresh entries only) — for batched fetchers that check many keys. */
  cacheGet<T>(key: string): T | null {
    const row = this.db
      .prepare('SELECT payload, fetched_at, ttl_seconds FROM api_cache WHERE key = ?')
      .get(key) as { payload: string; fetched_at: number; ttl_seconds: number } | undefined
    if (!row || Date.now() - row.fetched_at >= row.ttl_seconds * 1000) return null
    return JSON.parse(row.payload) as T
  }

  /** Raw cache write — counterpart of cacheGet for batched fetchers. */
  cachePut(key: string, value: unknown, ttlSeconds: number): void {
    this.db
      .prepare(
        'INSERT INTO api_cache (key, payload, fetched_at, ttl_seconds) VALUES (?, ?, ?, ?) ' +
          'ON CONFLICT(key) DO UPDATE SET payload=excluded.payload, fetched_at=excluded.fetched_at, ttl_seconds=excluded.ttl_seconds'
      )
      .run(key, JSON.stringify(value ?? null), Date.now(), ttlSeconds)
  }

  invalidate(prefix: string): void {
    this.db.prepare("DELETE FROM api_cache WHERE key LIKE ? || '%'").run(prefix)
  }

  /** Row count + payload bytes of the API cache — for the Settings data card. */
  cacheStats(): { rows: number; bytes: number } {
    const row = this.db
      .prepare('SELECT COUNT(*) AS rows, COALESCE(SUM(LENGTH(payload)), 0) AS bytes FROM api_cache')
      .get() as { rows: number; bytes: number }
    return { rows: Number(row.rows), bytes: Number(row.bytes) }
  }

  /** Drop every cached API response (favorites/comments/settings untouched). */
  clearCache(): number {
    const res = this.db.prepare('DELETE FROM api_cache').run()
    return Number(res.changes)
  }

  /** FULL reset: cache, comments, favorites, blacklist, recents AND settings. */
  resetAll(): void {
    this.db.exec(
      'DELETE FROM api_cache; DELETE FROM comments; DELETE FROM favorites; ' +
        'DELETE FROM blacklist; DELETE FROM recent_searches; DELETE FROM settings;'
    )
    this.refreshedAt.clear()
  }

  // --- recent searches ---
  addRecentSearch(entry: RecentSearch): void {
    const id = `${entry.region}/${entry.realm}/${entry.name}`
    this.db
      .prepare(
        'INSERT INTO recent_searches (id, payload, searched_at) VALUES (?, ?, ?) ' +
          'ON CONFLICT(id) DO UPDATE SET payload=excluded.payload, searched_at=excluded.searched_at'
      )
      .run(id, JSON.stringify(entry), entry.searchedAt)
    // keep the 25 most recent
    this.db.exec(
      'DELETE FROM recent_searches WHERE id NOT IN (SELECT id FROM recent_searches ORDER BY searched_at DESC LIMIT 25)'
    )
  }

  getRecentSearches(): RecentSearch[] {
    const rows = this.db
      .prepare('SELECT payload FROM recent_searches ORDER BY searched_at DESC')
      .all() as { payload: string }[]
    return rows.map((r) => JSON.parse(r.payload) as RecentSearch)
  }

  // --- favorites ---
  toggleFavorite(entry: FavoritePlayer): boolean {
    const id = `${entry.region}/${entry.realm}/${entry.name}`
    const exists = this.db.prepare('SELECT 1 FROM favorites WHERE id = ?').get(id)
    if (exists) {
      this.db.prepare('DELETE FROM favorites WHERE id = ?').run(id)
      return false
    }
    this.db
      .prepare('INSERT INTO favorites (id, payload, added_at) VALUES (?, ?, ?)')
      .run(id, JSON.stringify(entry), entry.addedAt)
    return true
  }

  getFavorites(): FavoritePlayer[] {
    const rows = this.db
      .prepare('SELECT payload FROM favorites ORDER BY added_at DESC')
      .all() as { payload: string }[]
    return rows.map((r) => JSON.parse(r.payload) as FavoritePlayer)
  }

  // --- blacklist ---
  toggleBlacklisted(entry: BlacklistedPlayer): boolean {
    const id = `${entry.region}/${entry.realm}/${entry.name}`
    const exists = this.db.prepare('SELECT 1 FROM blacklist WHERE id = ?').get(id)
    if (exists) {
      this.db.prepare('DELETE FROM blacklist WHERE id = ?').run(id)
      return false
    }
    this.db
      .prepare('INSERT INTO blacklist (id, payload, added_at) VALUES (?, ?, ?)')
      .run(id, JSON.stringify(entry), entry.addedAt)
    return true
  }

  getBlacklist(): BlacklistedPlayer[] {
    const rows = this.db
      .prepare('SELECT payload FROM blacklist ORDER BY added_at DESC')
      .all() as { payload: string }[]
    return rows.map((r) => JSON.parse(r.payload) as BlacklistedPlayer)
  }

  // --- reviews (nee comments) ---
  getComments(playerId: string): PlayerComment[] {
    const rows = this.db
      .prepare('SELECT id, player_id, text, created_at, rating FROM comments WHERE player_id = ? ORDER BY created_at DESC')
      .all(playerId) as { id: string; player_id: string; text: string; created_at: number; rating: string | null }[]
    return rows.map((r) => ({
      id: r.id,
      playerId: r.player_id,
      text: r.text,
      createdAt: r.created_at,
      rating: (r.rating === 'positive' || r.rating === 'meh' || r.rating === 'negative'
        ? r.rating
        : null) as ReviewRating
    }))
  }

  addComment(playerId: string, text: string, rating: ReviewRating = null): PlayerComment | null {
    if (!text.trim()) return null
    const comment: PlayerComment = {
      id: randomUUID(),
      playerId,
      text: text.trim(),
      createdAt: Date.now(),
      rating: rating === 'positive' || rating === 'meh' || rating === 'negative' ? rating : null
    }
    this.db
      .prepare('INSERT INTO comments (id, player_id, text, created_at, rating) VALUES (?, ?, ?, ?, ?)')
      .run(comment.id, comment.playerId, comment.text, comment.createdAt, comment.rating)
    return comment
  }

  deleteComment(commentId: string): void {
    this.db.prepare('DELETE FROM comments WHERE id = ?').run(commentId)
  }

  /** playerIds that have at least one review — cheap indicator lookup. */
  commentedPlayerIds(): string[] {
    const rows = this.db.prepare('SELECT DISTINCT player_id FROM comments').all() as {
      player_id: string
    }[]
    return rows.map((r) => r.player_id)
  }

  /** Per-player review aggregates — one row per reviewed player. */
  reviewSummaries(): ReviewSummary[] {
    const rows = this.db
      .prepare(
        `SELECT player_id, COUNT(*) AS count, MAX(created_at) AS last_at,
                SUM(CASE WHEN rating = 'positive' THEN 1 ELSE 0 END) AS positive,
                SUM(CASE WHEN rating = 'meh' THEN 1 ELSE 0 END) AS meh,
                SUM(CASE WHEN rating = 'negative' THEN 1 ELSE 0 END) AS negative
         FROM comments GROUP BY player_id`
      )
      .all() as { player_id: string; count: number; last_at: number; positive: number; meh: number; negative: number }[]
    return rows.map((r) => ({
      playerId: r.player_id,
      count: Number(r.count),
      lastAt: Number(r.last_at),
      positive: Number(r.positive),
      meh: Number(r.meh),
      negative: Number(r.negative)
    }))
  }

  // --- settings ---
  getSetting<T>(key: string, fallback: T): T {
    const row = this.db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
      | { value: string }
      | undefined
    if (!row) return fallback
    try {
      return JSON.parse(row.value) as T
    } catch {
      return fallback
    }
  }

  setSetting(key: string, value: unknown): void {
    this.db
      .prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ' +
          'ON CONFLICT(key) DO UPDATE SET value=excluded.value'
      )
      .run(key, JSON.stringify(value))
  }
}

let store: Store | null = null

export function initStore(dbPath: string): Store {
  store = new Store(dbPath)
  return store
}

export function getStore(): Store {
  if (!store) throw new Error('Store not initialized — call initStore() first')
  return store
}
