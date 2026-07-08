import type { RioRun, WclRankTimelinePoint } from '../types'
import { isTimed } from './reliability'

export interface WeekBucket {
  weekStart: number // epoch ms (Monday 00:00 UTC)
  timed: number
  depleted: number
}

const WEEK_MS = 7 * 86_400_000

function mondayOf(t: number): number {
  const d = new Date(t)
  const day = (d.getUTCDay() + 6) % 7 // Mon=0
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)
}

/** Keys per ISO week over the trailing `weeks`, including empty weeks. */
export function weeklyBuckets(runs: RioRun[], weeks = 10, now = Date.now()): WeekBucket[] {
  const start = mondayOf(now) - (weeks - 1) * WEEK_MS
  const buckets = new Map<number, WeekBucket>()
  for (let i = 0; i < weeks; i++) {
    const ws = start + i * WEEK_MS
    buckets.set(ws, { weekStart: ws, timed: 0, depleted: 0 })
  }
  for (const run of runs) {
    const ws = mondayOf(new Date(run.completedAt).getTime())
    const b = buckets.get(ws)
    if (!b) continue
    if (isTimed(run)) b.timed++
    else b.depleted++
  }
  return [...buckets.values()]
}

export function mean(xs: number[]): number {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0
}

export function median(xs: number[]): number {
  if (!xs.length) return 0
  const s = [...xs].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

export function stddev(xs: number[]): number {
  if (xs.length < 2) return 0
  const m = mean(xs)
  return Math.sqrt(xs.reduce((acc, x) => acc + (x - m) ** 2, 0) / (xs.length - 1))
}

/** Rolling mean over the previous `window` points (inclusive). */
export function rollingMean(points: { x: number; y: number }[], window = 7): { x: number; y: number }[] {
  return points.map((p, i) => {
    const slice = points.slice(Math.max(0, i - window + 1), i + 1)
    return { x: p.x, y: mean(slice.map((s) => s.y)) }
  })
}

export interface ParseTrend {
  count: number
  overallAvg: number
  recentAvg: number // last third
  earlierAvg: number // first two thirds
  delta: number // recentAvg - earlierAvg (percentile points)
  consistency: number // stddev of all rank percents
  lastLoggedAt: number | null
}

/** Split-halves improvement measure over a parse timeline. */
export function parseTrend(points: WclRankTimelinePoint[]): ParseTrend | null {
  if (points.length < 4) return null
  const ys = points.map((p) => p.rankPercent)
  const cut = Math.floor(points.length * (2 / 3))
  const earlier = ys.slice(0, cut)
  const recent = ys.slice(cut)
  return {
    count: points.length,
    overallAvg: mean(ys),
    recentAvg: mean(recent),
    earlierAvg: mean(earlier),
    delta: mean(recent) - mean(earlier),
    consistency: stddev(ys),
    lastLoggedAt: points.length ? points[points.length - 1].startTime : null
  }
}
