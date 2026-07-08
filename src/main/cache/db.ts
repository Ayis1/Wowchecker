import { DatabaseSync } from 'node:sqlite'
import type { BlacklistedPlayer, FavoritePlayer, RecentSearch } from '@shared/types'

/**
 * Local persistence: API response cache with TTL, favorites, recent searches,
 * per-player notes and app settings. Uses node:sqlite (bundled with Electron's
 * Node — no native module rebuild needed).
 */
export class Store {
  private db: DatabaseSync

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
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `)
  }

  /** Fetch-through cache: returns cached payload when fresh, otherwise runs fetcher. */
  async cached<T>(key: string, ttlSeconds: number, fetcher: () => Promise<T>): Promise<T> {
    const row = this.db
      .prepare('SELECT payload, fetched_at, ttl_seconds FROM api_cache WHERE key = ?')
      .get(key) as { payload: string; fetched_at: number; ttl_seconds: number } | undefined
    const now = Date.now()
    if (row && now - row.fetched_at < row.ttl_seconds * 1000) {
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

  invalidate(prefix: string): void {
    this.db.prepare("DELETE FROM api_cache WHERE key LIKE ? || '%'").run(prefix)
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

  // --- notes ---
  getNote(playerId: string): string {
    const row = this.db.prepare('SELECT text FROM notes WHERE id = ?').get(playerId) as
      | { text: string }
      | undefined
    return row?.text ?? ''
  }

  setNote(playerId: string, text: string): void {
    if (!text.trim()) {
      this.db.prepare('DELETE FROM notes WHERE id = ?').run(playerId)
      return
    }
    this.db
      .prepare(
        'INSERT INTO notes (id, text, updated_at) VALUES (?, ?, ?) ' +
          'ON CONFLICT(id) DO UPDATE SET text=excluded.text, updated_at=excluded.updated_at'
      )
      .run(playerId, text, Date.now())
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
