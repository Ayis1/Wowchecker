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
