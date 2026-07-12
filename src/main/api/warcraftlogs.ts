import type {
  CharacterKey,
  WclCharacterMeta,
  WclFightStats,
  WclKeyRun,
  WclMetric,
  WclRankTimelinePoint,
  WclRateLimit,
  WclRecentReport,
  WclZone,
  WclZoneRankings
} from '@shared/types'
import { getStore } from '../cache/db'
import { AppError } from './errors'
import { fetchJson, OAuthToken } from './http'
import { getRioProfile } from './raiderio'

/**
 * Epoch ms of the player's newest visible run per Raider.IO (its own cheap,
 * separately rate-limited API). Used to extend WCL cache freshness: if the
 * player hasn't run since we last fetched, the WCL data cannot have changed.
 * Null (no rio data) falls back to plain TTL behavior.
 */
async function lastActivityMs(key: CharacterKey): Promise<number | null> {
  try {
    const p = await getRioProfile(key)
    const all = [
      ...p.bestRuns,
      ...p.alternateRuns,
      ...p.recentRuns,
      ...p.weeklyHighestRuns,
      ...p.previousWeeklyHighestRuns
    ]
    if (!all.length) return null
    return Math.max(...all.map((r) => new Date(r.completedAt).getTime()))
  } catch {
    return null
  }
}

/** How long a "no activity since fetch" cache entry may be served past its TTL. */
const MAX_STALE = 3 * 86_400

const TOKEN_URL = 'https://www.warcraftlogs.com/oauth/token'
const API_URL = 'https://www.warcraftlogs.com/api/v2/client'

let token: OAuthToken | null = null

function getToken(): OAuthToken {
  if (!token) {
    const id = process.env.WCL_CLIENT_ID
    const secret = process.env.WCL_CLIENT_SECRET
    if (!id || !secret)
      throw new AppError('AUTH_FAILED', 'wcl', 'Warcraft Logs API credentials missing from .env')
    token = new OAuthToken(TOKEN_URL, id, secret, 'wcl')
  }
  return token
}

interface GqlResponse<T> {
  data?: T
  errors?: { message: string }[]
}

async function gql<T>(query: string, variables: Record<string, unknown>, context: string): Promise<T> {
  const t = await getToken().get()
  const res = await fetchJson<GqlResponse<T>>(API_URL, 'wcl', context, {
    method: 'POST',
    headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables })
  })
  if (res.errors?.length) {
    throw new AppError('BAD_REQUEST', 'wcl', `Warcraft Logs: ${res.errors[0].message}`)
  }
  if (!res.data) throw new AppError('UNKNOWN', 'wcl', `Warcraft Logs returned no data (${context}).`)
  return res.data
}

// WCL uses its own region/server naming: serverSlug matches Blizzard realm slug.
const charArgs = (key: CharacterKey): Record<string, unknown> => ({
  name: key.name,
  serverSlug: key.realm,
  serverRegion: key.region
})

// ---------- zones ----------

interface ZonesData {
  worldData: {
    zones: {
      id: number
      name: string
      frozen: boolean
      expansion: { id: number; name: string }
    }[]
  }
}

export async function getZones(): Promise<WclZone[]> {
  return getStore().cached('wcl:zones', 86_400, async () => {
    const data = await gql<ZonesData>(
      `query { worldData { zones { id name frozen expansion { id name } } } }`,
      {},
      'Zone list'
    )
    return data.worldData.zones.map((z) => ({
      id: z.id,
      name: z.name,
      frozen: z.frozen,
      expansionName: z.expansion.name,
      isMythicPlus: /mythic\+/i.test(z.name)
    }))
  })
}

/** Latest (highest-id, unfrozen preferred) Mythic+ season zone and raid zone. */
export async function getCurrentZones(): Promise<{ mplus: WclZone | null; raid: WclZone | null }> {
  const zones = await getZones()
  const pick = (list: WclZone[]): WclZone | null => {
    const active = list.filter((z) => !z.frozen)
    const pool = active.length ? active : list
    return pool.reduce<WclZone | null>((best, z) => (!best || z.id > best.id ? z : best), null)
  }
  return {
    mplus: pick(zones.filter((z) => z.isMythicPlus)),
    raid: pick(zones.filter((z) => !z.isMythicPlus))
  }
}

// ---------- character rankings ----------

interface ZoneRankingsRaw {
  bestPerformanceAverage: number | null
  medianPerformanceAverage: number | null
  difficulty: number | null
  metric: string
  zone: number
  rankings?: {
    encounter: { id: number; name: string }
    rankPercent: number | null
    medianPercent: number | null
    totalKills: number
    bestAmount: number
    bestSpec?: string
  }[]
}

interface CharacterRankingsData {
  characterData: {
    character: {
      id: number
      hidden: boolean
      zoneRankings: ZoneRankingsRaw
    } | null
  }
}

export async function getZoneRankings(
  key: CharacterKey,
  zoneId: number,
  zoneName: string,
  metric: WclMetric
): Promise<WclZoneRankings> {
  return getStore().cached(
    `wcl:zoneRankings:${key.region}/${key.realm}/${key.name}:${zoneId}:${metric}`,
    1800,
    async () => {
      const data = await gql<CharacterRankingsData>(
        `query ($name: String!, $serverSlug: String!, $serverRegion: String!, $zoneID: Int!, $metric: CharacterPageRankingMetricType!) {
          characterData {
            character(name: $name, serverSlug: $serverSlug, serverRegion: $serverRegion) {
              id
              hidden
              zoneRankings(zoneID: $zoneID, metric: $metric)
            }
          }
        }`,
        { ...charArgs(key), zoneID: zoneId, metric },
        `Warcraft Logs rankings for "${key.name}"`
      )
      const char = data.characterData.character
      if (!char)
        throw new AppError(
          'NO_LOGS',
          'wcl',
          `No Warcraft Logs profile found for "${key.name}" on ${key.realm}.`
        )
      const zr = char.zoneRankings
      return {
        characterId: char.id,
        zoneId,
        zoneName,
        metric,
        bestPerformanceAverage: zr?.bestPerformanceAverage ?? null,
        medianPerformanceAverage: zr?.medianPerformanceAverage ?? null,
        difficulty: zr?.difficulty ?? null,
        encounters: (zr?.rankings ?? [])
          .filter((r) => r.totalKills > 0)
          .map((r) => ({
            encounterId: r.encounter.id,
            encounterName: r.encounter.name,
            bestPercent: r.rankPercent ?? 0,
            medianPercent: r.medianPercent ?? 0,
            totalKills: r.totalKills,
            bestAmount: r.bestAmount,
            bestSpec: r.bestSpec ?? null
          }))
      }
    }
  )
}

// ---------- parse timeline (per-encounter ranks across time) ----------

interface ZoneEncountersData {
  worldData: { zone: { encounters: { id: number; name: string }[] } | null }
}

async function getZoneEncounters(zoneId: number): Promise<{ id: number; name: string }[]> {
  return getStore().cached(`wcl:zoneEncounters:${zoneId}`, 86_400, async () => {
    const data = await gql<ZoneEncountersData>(
      `query ($id: Int!) { worldData { zone(id: $id) { encounters { id name } } } }`,
      { id: zoneId },
      'Zone encounters'
    )
    return data.worldData.zone?.encounters ?? []
  })
}

interface EncounterRanksRaw {
  ranks?: {
    startTime: number
    rankPercent: number | null
    amount: number
    spec?: string
    /** keystone level for M+ parses */
    bracketData?: number | null
    report?: { code: string; fightID: number } | null
  }[]
}

/**
 * All individual logged parses for every encounter in a zone, merged into a
 * single time-ordered list. Sent as ONE aliased GraphQL query to stay well
 * inside WCL rate limits.
 *
 * byBracket: true — rankPercent is computed within the run's bracket (the
 * keystone level for M+), which is exactly what the WCL character page shows
 * per dungeon. Without it rankPercent is the overall percentile across all
 * key levels. Verified vs character 109308183 zone 47: bracket ranks at the
 * page's key level match the page's Best %/Median % on all 8 dungeons.
 */
export async function getParseTimeline(
  key: CharacterKey,
  zoneId: number,
  metric: WclMetric
): Promise<WclRankTimelinePoint[]> {
  return getStore().cachedSince(
    // "timeline4": v4 = bracket (per-key-level) rank percents + report links
    `wcl:timeline4:${key.region}/${key.realm}/${key.name}:${zoneId}:${metric}`,
    1800,
    await lastActivityMs(key),
    MAX_STALE,
    async () => {
      const encounters = await getZoneEncounters(zoneId)
      if (!encounters.length) return []
      const fields = encounters
        .map((e, i) => `e${i}: encounterRankings(encounterID: ${e.id}, metric: $metric, byBracket: true)`)
        .join('\n')
      const data = await gql<{
        characterData: { character: Record<string, EncounterRanksRaw> | null }
      }>(
        `query ($name: String!, $serverSlug: String!, $serverRegion: String!, $metric: CharacterRankingMetricType!) {
          characterData {
            character(name: $name, serverSlug: $serverSlug, serverRegion: $serverRegion) {
              ${fields}
            }
          }
        }`,
        { ...charArgs(key), metric },
        `Parse history for "${key.name}"`
      )
      const char = data.characterData.character
      if (!char) return []
      const points: WclRankTimelinePoint[] = []
      encounters.forEach((enc, i) => {
        const ranks = char[`e${i}`]?.ranks ?? []
        for (const r of ranks) {
          if (r.rankPercent == null) continue
          points.push({
            startTime: r.startTime,
            rankPercent: r.rankPercent,
            amount: r.amount,
            spec: r.spec ?? null,
            encounterId: enc.id,
            encounterName: enc.name,
            keystoneLevel: r.bracketData ?? null,
            reportCode: r.report?.code ?? null,
            fightId: r.report?.fightID ?? null
          })
        }
      })
      points.sort((a, b) => a.startTime - b.startTime)
      return points
    }
  )
}

// ---------- recent reports (one fetch serves the WCL tab AND key-run scan) ----------

interface RecentReportsData {
  characterData: {
    character: {
      id: number
      hidden: boolean
      recentReports: {
        data: {
          code: string
          title: string
          startTime: number
          endTime: number
          zone: { name: string } | null
        }[]
      } | null
    } | null
  }
}

/**
 * The character's 30 most recent reports with full fields — fetched once and
 * shared by getRecentReports (WCL tab list + the renderer's outage detection)
 * and getKeyRuns (WIP-disabled abandon scan).
 */
async function getReportsRaw(
  key: CharacterKey
): Promise<{ meta: WclCharacterMeta; reports: WclRecentReport[] }> {
  return getStore().cachedSince(
    `wcl:reports30:${key.region}/${key.realm}/${key.name}`,
    900,
    await lastActivityMs(key),
    MAX_STALE,
    async () => {
      const data = await gql<RecentReportsData>(
        `query ($name: String!, $serverSlug: String!, $serverRegion: String!) {
          characterData {
            character(name: $name, serverSlug: $serverSlug, serverRegion: $serverRegion) {
              id
              hidden
              recentReports(limit: 30) {
                data { code title startTime endTime zone { name } }
              }
            }
          }
        }`,
        charArgs(key),
        `Recent reports for "${key.name}"`
      )
      const char = data.characterData.character
      if (!char) return { meta: { characterId: null, hidden: false }, reports: [] }
      return {
        meta: { characterId: char.id, hidden: char.hidden },
        reports: (char.recentReports?.data ?? []).map((r) => ({
          code: r.code,
          title: r.title,
          startTime: r.startTime,
          endTime: r.endTime,
          zoneName: r.zone?.name ?? null
        }))
      }
    },
    // shape-aware emptiness: an outage answering character=null produces
    // {meta, reports: []}, which plain string matching would treat as real
    // data (full TTL + 3-day extension) while hiding the wclDegraded banner
    (d) => d.reports.length === 0
  )
}

// ---------- key runs (abandoned-run detection) ----------
// WIP-DISABLED: nothing calls this while ABANDONED_RUNS_ENABLED
// (shared/flags.ts) is off — the ~24-point per-profile scan costs nothing.
// The wcl:keyRuns channel stays registered so flipping the flag is enough.

const REPORTS_TO_SCAN = 12

interface ReportFightsRaw {
  masterData: { actors: { id: number; name: string; server: string | null }[] } | null
  fights: {
    encounterID: number
    name: string
    kill: boolean | null
    keystoneLevel: number | null
    keystoneBonus: number | null
    startTime: number
    friendlyPlayers: number[] | null
  }[]
}

const normSlug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '')

/**
 * Reconstruct the character's recent keystone runs from WCL report fights.
 * Within a report, fights sharing (dungeon encounter, key level) belong to one
 * key; a key with no kill fight was abandoned midway (or the log was cut — we
 * can't tell those apart, hence "logged runs" labeling everywhere). Only
 * fights the character actually played in count.
 */
export async function getKeyRuns(key: CharacterKey): Promise<WclKeyRun[]> {
  return getStore().cachedSince(
    `wcl:keyRuns:${key.region}/${key.realm}/${key.name}`,
    1800,
    await lastActivityMs(key),
    MAX_STALE,
    async () => {
      const rr = await getReportsRaw(key)
      const reports = rr.reports
        .filter((r) => /mythic\+/i.test(r.zoneName ?? ''))
        .slice(0, REPORTS_TO_SCAN)
      if (!reports.length) return []

      const fields = reports
        .map(
          (r, i) => `r${i}: report(code: "${r.code.replace(/[^a-zA-Z0-9]/g, '')}") {
            masterData { actors(type: "Player") { id name server } }
            fights { encounterID name kill keystoneLevel keystoneBonus startTime friendlyPlayers }
          }`
        )
        .join('\n')
      const data = await gql<{ reportData: Record<string, ReportFightsRaw | null> }>(
        `query { reportData { ${fields} } }`,
        {},
        `Key runs for "${key.name}"`
      )

      const runs: WclKeyRun[] = []
      reports.forEach((rep, i) => {
        const report = data.reportData[`r${i}`]
        if (!report) return
        const actorIds = new Set(
          (report.masterData?.actors ?? [])
            .filter(
              (a) =>
                a.name.toLowerCase() === key.name.toLowerCase() &&
                (a.server == null || normSlug(a.server) === normSlug(key.realm))
            )
            .map((a) => a.id)
        )
        if (!actorIds.size) return
        const groups = new Map<
          string,
          { dungeon: string; encounterId: number; level: number; completed: boolean; timed: boolean; firstStart: number }
        >()
        for (const f of report.fights) {
          if (f.keystoneLevel == null) continue
          if (!f.friendlyPlayers?.some((p) => actorIds.has(p))) continue
          const gk = `${f.encounterID}|${f.keystoneLevel}`
          const g = groups.get(gk) ?? {
            dungeon: f.name,
            encounterId: f.encounterID,
            level: f.keystoneLevel,
            completed: false,
            timed: false,
            firstStart: f.startTime
          }
          g.firstStart = Math.min(g.firstStart, f.startTime)
          if (f.kill) {
            g.completed = true
            g.timed = g.timed || (f.keystoneBonus ?? 0) > 0
          }
          groups.set(gk, g)
        }
        for (const g of groups.values()) {
          runs.push({
            reportCode: rep.code,
            dungeon: g.dungeon,
            encounterId: g.encounterId,
            keystoneLevel: g.level,
            completed: g.completed,
            timed: g.completed ? g.timed : null,
            startTime: rep.startTime + g.firstStart
          })
        }
      })
      runs.sort((a, b) => b.startTime - a.startTime)
      return runs
    }
  )
}


// ---------- per-fight stats (deaths / interrupts) ----------

const MAX_FIGHTS = 24
const FIGHT_STATS_TTL = 30 * 86_400 // fights are immutable once logged

/** Loosely typed WCL report-table JSON — shapes differ per dataType. */
interface WclTableJson {
  data?: {
    entries?: unknown[]
    auras?: unknown[]
    totalTime?: number
  }
}

interface CastsEntry {
  name?: unknown
  total?: unknown
  activeTime?: unknown
  abilities?: { name?: unknown; total?: unknown }[]
}

interface AuraEntry {
  name?: unknown
  totalUptime?: unknown
  totalUses?: unknown
}

/**
 * Spec-metric ingredients from the Casts + Buffs tables of one fight
 * (verified against live report JSON on this server):
 * - Casts entries are one per PLAYER (total, activeTime, top-5 abilities).
 * - Buffs `data.auras` are group-wide unions: Ebon Might's union uptime ≈ the
 *   Aug's own uptime (allies mirror the Aug's windows). "Void Metamorphosis"
 *   appears twice — the real meta windows are the same-named aura with the
 *   LONGEST average duration per use (the other is a sub-second tick aura).
 * Exported for tests.
 */
export function parseFightExtras(
  casts: WclTableJson | null | undefined,
  buffs: WclTableJson | null | undefined,
  fightMs: number | null,
  player: string
): Pick<WclFightStats, 'fightMs' | 'activeMs' | 'casts' | 'emUptimePct' | 'stars' | 'metas'> {
  const me = ((casts?.data?.entries ?? []) as CastsEntry[]).find((e) => sameName(e.name, player))
  const auras = (buffs?.data?.auras ?? []) as AuraEntry[]
  const totalTime = typeof buffs?.data?.totalTime === 'number' ? buffs.data.totalTime : fightMs

  const em = auras
    .filter((a) => typeof a.name === 'string' && a.name.toLowerCase() === 'ebon might')
    .map((a) => (typeof a.totalUptime === 'number' ? a.totalUptime : 0))
  const emUptimePct = em.length && totalTime ? Math.min(100, (Math.max(...em) / totalTime) * 100) : null

  const metaWindows = auras
    .filter((a) => typeof a.name === 'string' && /^void metamorphosis$/i.test(a.name))
    .map((a) => ({
      uses: typeof a.totalUses === 'number' ? a.totalUses : 0,
      up: typeof a.totalUptime === 'number' ? a.totalUptime : 0
    }))
    .filter((a) => a.uses > 0)
    .sort((a, b) => b.up / b.uses - a.up / a.uses)[0]

  const starsAbility = me?.abilities?.find(
    (a) => typeof a.name === 'string' && a.name.toLowerCase() === 'collapsing star'
  )

  return {
    fightMs,
    activeMs: typeof me?.activeTime === 'number' ? me.activeTime : null,
    casts: typeof me?.total === 'number' ? me.total : null,
    emUptimePct,
    stars: typeof starsAbility?.total === 'number' ? starsAbility.total : null,
    metas: metaWindows ? metaWindows.uses : null
  }
}

/**
 * Match a report-table player name against the character. Cross-realm players
 * can appear realm-suffixed ("Mekø-Ravencrest"), so the part before a dash
 * also counts as a match.
 */
const sameName = (a: unknown, b: string): boolean => {
  if (typeof a !== 'string') return false
  const want = b.toLowerCase()
  const got = a.toLowerCase()
  return got === want || got.split('-')[0] === want
}

/** Deaths table entries are one row per death event, named by the dying player. */
function countDeaths(table: WclTableJson | null | undefined, player: string): number {
  const entries = (table?.data?.entries ?? []) as { name?: unknown }[]
  return entries.filter((e) => sameName(e.name, player)).length
}

/**
 * Interrupts table (verified against live report JSON): `data.entries` holds
 * nested groups (`entries` inside `entries`) that bottom out in interrupted-
 * ability rows, each carrying a per-player `details` breakdown with a `total`.
 * The player's kick count is the sum of their `details` totals across every
 * group — only `entries` chains are walked, so nothing is double-counted.
 */
function countInterrupts(table: WclTableJson | null | undefined, player: string): number {
  let total = 0
  const walk = (nodes: unknown[]): void => {
    for (const node of nodes) {
      if (!node || typeof node !== 'object') continue
      const o = node as { entries?: unknown[]; details?: { name?: unknown; total?: unknown }[] }
      if (Array.isArray(o.details)) {
        for (const d of o.details) {
          if (sameName(d.name, player) && typeof d.total === 'number') total += d.total
        }
      }
      if (Array.isArray(o.entries)) walk(o.entries)
    }
  }
  walk(table?.data?.entries ?? [])
  return total
}

/**
 * Deaths + interrupts for the character in specific report fights (the
 * best-parse runs shown in the scouting table). One aliased query fetches the
 * Deaths and Interrupts tables of every uncached fight; results are cached
 * per fight for 30 days since logged fights never change.
 */
export async function getFightStats(
  key: CharacterKey,
  fights: { reportCode: string; fightId: number }[]
): Promise<WclFightStats[]> {
  const store = getStore()
  const wanted = fights
    .filter((f) => f.reportCode && f.fightId != null)
    .slice(0, MAX_FIGHTS)
    .map((f) => ({ code: f.reportCode.replace(/[^a-zA-Z0-9]/g, ''), fightId: f.fightId }))

  const cacheKey = (f: { code: string; fightId: number }): string =>
    // v5: adds Casts/Buffs-derived spec-metric extras to the cached shape
    `wcl:fightStats5:${f.code}:${f.fightId}:${key.name.toLowerCase()}`

  const results = new Map<string, WclFightStats>()
  const misses: { code: string; fightId: number }[] = []
  for (const f of wanted) {
    const id = `${f.code}:${f.fightId}`
    if (results.has(id)) continue
    const hit = store.cacheGet<WclFightStats>(cacheKey(f))
    if (hit) results.set(id, hit)
    else if (!misses.some((m) => m.code === f.code && m.fightId === f.fightId)) misses.push(f)
  }

  if (misses.length) {
    const fields = misses
      .map(
        (f, i) => `f${i}: report(code: "${f.code}") {
          fights(fightIDs: [${f.fightId}]) { startTime endTime }
          deaths: table(dataType: Deaths, fightIDs: [${f.fightId}])
          interrupts: table(dataType: Interrupts, fightIDs: [${f.fightId}])
          casts: table(dataType: Casts, fightIDs: [${f.fightId}])
          buffs: table(dataType: Buffs, fightIDs: [${f.fightId}])
        }`
      )
      .join('\n')
    const data = await gql<{
      reportData: Record<
        string,
        {
          fights?: { startTime: number; endTime: number }[]
          deaths?: WclTableJson
          interrupts?: WclTableJson
          casts?: WclTableJson
          buffs?: WclTableJson
        } | null
      >
    }>(`query { reportData { ${fields} } }`, {}, `Fight stats for "${key.name}"`)
    misses.forEach((f, i) => {
      const rep = data.reportData[`f${i}`]
      const fight = rep?.fights?.[0]
      const fightMs = fight ? fight.endTime - fight.startTime : null
      const stats: WclFightStats = {
        reportCode: f.code,
        fightId: f.fightId,
        deaths: countDeaths(rep?.deaths, key.name),
        interrupts: countInterrupts(rep?.interrupts, key.name),
        ...parseFightExtras(rep?.casts, rep?.buffs, fightMs, key.name)
      }
      // Only cache when the report actually answered with both tables — a null
      // report/table (private, deleted, WCL hiccup) would otherwise write 0/0
      // for 30 days: the exact poisoning that forced the fightStats3→4 bump.
      if (rep?.deaths?.data && rep?.interrupts?.data) {
        store.cachePut(cacheKey(f), stats, FIGHT_STATS_TTL)
      }
      results.set(`${f.code}:${f.fightId}`, stats)
    })
  }

  // return in request order
  return wanted
    .map((f) => results.get(`${f.code}:${f.fightId}`))
    .filter((s): s is WclFightStats => !!s)
}

// ---------- rate limit ----------

/** Live API quota — never cached; each call reflects the moment it runs. */
export async function getRateLimit(): Promise<WclRateLimit> {
  const data = await gql<{ rateLimitData: WclRateLimit }>(
    `query { rateLimitData { limitPerHour pointsSpentThisHour pointsResetIn } }`,
    {},
    'API rate limit'
  )
  return data.rateLimitData
}

export async function getRecentReports(
  key: CharacterKey
): Promise<{ meta: WclCharacterMeta; reports: WclRecentReport[] }> {
  const raw = await getReportsRaw(key)
  return { meta: raw.meta, reports: raw.reports.slice(0, 15) }
}
