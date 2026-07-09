import type { WclRankTimelinePoint } from '../types'

/** Parse stats for one dungeon at one key level (plus near-level consistency). */
export interface LevelParseStats {
  level: number
  best: number
  median: number
  /** average of ALL parses within 2 levels of `level` (e.g. 22 → 20–22) */
  consistency: number
  count: number
}

export interface DungeonParseStats extends LevelParseStats {
  encounterId: number
  encounterName: string
  parseCount: number // all leveled parses for this dungeon
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}
const avg = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length

/**
 * Stats at a key level for one dungeon's timeline points. Returns null when
 * that level has no parses (caller may retry with the dungeon's max level).
 */
export function levelParseStats(
  points: WclRankTimelinePoint[],
  level: number
): LevelParseStats | null {
  const at = points.filter((p) => p.keystoneLevel === level).map((p) => p.rankPercent)
  if (!at.length) return null
  const near = points
    .filter((p) => p.keystoneLevel != null && p.keystoneLevel >= level - 2 && p.keystoneLevel <= level)
    .map((p) => p.rankPercent)
  return { level, best: Math.max(...at), median: median(at), consistency: avg(near), count: at.length }
}

/** Group timeline points by dungeon (M+ parses only, i.e. with a key level). */
export function pointsByDungeon(points: WclRankTimelinePoint[]): Map<number, WclRankTimelinePoint[]> {
  const map = new Map<number, WclRankTimelinePoint[]>()
  for (const p of points) {
    if (p.keystoneLevel == null) continue
    const list = map.get(p.encounterId)
    if (list) list.push(p)
    else map.set(p.encounterId, [p])
  }
  return map
}

/** A linkable WCL fight: the best parse at a dungeon's peak logged key level. */
export interface PeakFight {
  reportCode: string
  fightId: number
  encounterId: number
  encounterName: string
  level: number
}

/**
 * For every dungeon, the best-parse fight at the character's MAX logged key
 * level — the runs the deaths/interrupts reliability metrics are measured on.
 * Fights without a report link are skipped (they can't be inspected).
 */
export function peakFights(points: WclRankTimelinePoint[]): PeakFight[] {
  const out: PeakFight[] = []
  for (const [encounterId, pts] of pointsByDungeon(points)) {
    const maxLevel = Math.max(...pts.map((p) => p.keystoneLevel!))
    const linkable = pts.filter(
      (p) => p.keystoneLevel === maxLevel && p.reportCode && p.fightId != null
    )
    if (!linkable.length) continue
    const best = linkable.reduce((a, b) => (b.rankPercent > a.rankPercent ? b : a))
    out.push({
      reportCode: best.reportCode!,
      fightId: best.fightId!,
      encounterId,
      encounterName: pts[0].encounterName,
      level: maxLevel
    })
  }
  return out.sort((a, b) => b.level - a.level || a.encounterName.localeCompare(b.encounterName))
}

/** Delivery reliability near peak keys — the consistency factor's sample. */
export interface PeakConsistency {
  /** share (0..1) of near-peak parses that hit the 50th percentile or better */
  share: number
  count: number
}

/**
 * Of every parse within 2 key levels of each dungeon's peak (peak−2 .. peak,
 * pooled), the share that landed blue or better (≥ 50th percentile). This is
 * deliberately NOT a standard deviation: stddev punishes volume loggers
 * (more runs = more spread, even when their delivery is elite) and even
 * punishes mixing 100s with 80s. "How often do they deliver at their
 * ceiling" is what a scout actually wants. Needs 5+ parses near peak.
 */
export function peakConsistency(points: WclRankTimelinePoint[]): PeakConsistency | null {
  const pooled: number[] = []
  for (const [, pts] of pointsByDungeon(points)) {
    const maxLevel = Math.max(...pts.map((p) => p.keystoneLevel!))
    for (const p of pts) {
      if (p.keystoneLevel != null && p.keystoneLevel >= maxLevel - 2) pooled.push(p.rankPercent)
    }
  }
  if (pooled.length < 5) return null
  return { share: pooled.filter((v) => v >= 50).length / pooled.length, count: pooled.length }
}

const normDungeon = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '')

/**
 * The single BEST parse per dungeon at that dungeon's best-key level — one
 * point per dungeon, up to 8. "Best key" is the raider.io best run's level
 * (a proven completion); when no log exists at that level, falls back to the
 * highest logged level. These are exactly the numbers the scouting table's
 * Best Parse column shows — a stray depleted log at a higher key must NOT
 * drag the player's headline metrics down.
 */
export function peakBestParses(
  points: WclRankTimelinePoint[],
  bestRuns: { dungeon: string; mythicLevel: number }[]
): WclRankTimelinePoint[] {
  const runLevel = new Map(bestRuns.map((r) => [normDungeon(r.dungeon), r.mythicLevel]))
  const out: WclRankTimelinePoint[] = []
  for (const [, pts] of pointsByDungeon(points)) {
    const rioLevel = runLevel.get(normDungeon(pts[0].encounterName))
    let candidates = rioLevel != null ? pts.filter((p) => p.keystoneLevel === rioLevel) : []
    if (!candidates.length) {
      const maxLevel = Math.max(...pts.map((p) => p.keystoneLevel!))
      candidates = pts.filter((p) => p.keystoneLevel === maxLevel)
    }
    out.push(candidates.reduce((a, b) => (b.rankPercent > a.rankPercent ? b : a)))
  }
  return out
}

/** Bracket mix of exactly the given points (no per-dungeon filtering). */
export function bracketMix(points: WclRankTimelinePoint[]): BracketProfile | null {
  const profile: BracketProfile = { total: 0, grey: 0, green: 0, blue: 0, purple: 0, orange: 0 }
  for (const p of points) {
    profile.total++
    if (p.rankPercent >= 95) profile.orange++
    else if (p.rankPercent >= 75) profile.purple++
    else if (p.rankPercent >= 50) profile.blue++
    else if (p.rankPercent >= 25) profile.green++
    else profile.grey++
  }
  return profile.total > 0 ? profile : null
}

/** How many peak-key parses land in each WCL color bracket. */
export interface BracketProfile {
  total: number
  grey: number // < 25
  green: number // 25–49
  blue: number // 50–74
  purple: number // 75–94
  orange: number // ≥ 95 (incl. pink/gold)
}

/**
 * Bracket mix of ALL parses at each dungeon's peak logged key level — the
 * sample the bracket-mix ranking factor judges. Peak keys only: low-key spam
 * shouldn't dilute how someone performs at their ceiling.
 */
export function peakBracketProfile(points: WclRankTimelinePoint[]): BracketProfile | null {
  const profile: BracketProfile = { total: 0, grey: 0, green: 0, blue: 0, purple: 0, orange: 0 }
  for (const [, pts] of pointsByDungeon(points)) {
    const maxLevel = Math.max(...pts.map((p) => p.keystoneLevel!))
    for (const p of pts) {
      if (p.keystoneLevel !== maxLevel) continue
      profile.total++
      if (p.rankPercent >= 95) profile.orange++
      else if (p.rankPercent >= 75) profile.purple++
      else if (p.rankPercent >= 50) profile.blue++
      else if (p.rankPercent >= 25) profile.green++
      else profile.grey++
    }
  }
  return profile.total > 0 ? profile : null
}

/**
 * Per-dungeon parse stats at the character's MAX logged key level per dungeon:
 * max key, best/median parse at that key, and consistency = average of all
 * parses within 2 levels of the max. Sorted by max level desc, then name.
 */
export function dungeonParseStats(points: WclRankTimelinePoint[]): DungeonParseStats[] {
  const rows: DungeonParseStats[] = []
  for (const [encounterId, pts] of pointsByDungeon(points)) {
    const maxLevel = Math.max(...pts.map((p) => p.keystoneLevel!))
    const stats = levelParseStats(pts, maxLevel)
    if (!stats) continue
    rows.push({ encounterId, encounterName: pts[0].encounterName, parseCount: pts.length, ...stats })
  }
  return rows.sort((a, b) => b.level - a.level || a.encounterName.localeCompare(b.encounterName))
}
