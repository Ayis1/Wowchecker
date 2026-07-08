import type { AbandonStats, ReliabilityStats } from '../types'
import type { ParseTrend } from './trends'

export interface PlayerTag {
  label: string
  tone: 'good' | 'bad'
  /** one-line justification, shown as a tooltip */
  detail: string
}

const DAY_MS = 86_400_000

/**
 * Quick-overview badges derived from the same metrics the ranking uses.
 * Every tag needs a minimum sample so a single lucky/unlucky run never
 * labels a player; no data → no tag (never guess).
 */
export function playerTags(
  input: {
    reliability: ReliabilityStats | null
    abandon: AbandonStats | null
    trend: ParseTrend | null
  },
  now = Date.now()
): PlayerTag[] {
  const { reliability, abandon, trend } = input
  const tags: PlayerTag[] = []

  if (reliability && reliability.sampleSize >= 8) {
    if (reliability.completionRate >= 0.85)
      tags.push({
        label: 'Times keys',
        tone: 'good',
        detail: `${Math.round(reliability.completionRate * 100)}% of ${reliability.sampleSize} visible runs finished in time`
      })
    else if (reliability.completionRate < 0.5)
      tags.push({
        label: 'Depletes keys',
        tone: 'bad',
        detail: `Only ${Math.round(reliability.completionRate * 100)}% of ${reliability.sampleSize} visible runs were timed`
      })
  }

  if (reliability) {
    if (reliability.runsLast7Days >= 8)
      tags.push({
        label: 'Very active',
        tone: 'good',
        detail: `${reliability.runsLast7Days} keys in the last 7 days`
      })
    const last = reliability.lastRunAt ? new Date(reliability.lastRunAt).getTime() : null
    if (last != null && now - last > 14 * DAY_MS)
      tags.push({
        label: 'Inactive 2w+',
        tone: 'bad',
        detail: `No visible run since ${new Date(last).toLocaleDateString()}`
      })
  }

  if (abandon && abandon.totalRuns >= 5) {
    if (abandon.abandonRate <= 0.1)
      tags.push({
        label: 'Rarely abandons',
        tone: 'good',
        detail: `${abandon.abandoned} of ${abandon.totalRuns} logged keys abandoned midway`
      })
    else if (abandon.abandonRate >= 0.3)
      tags.push({
        label: 'Abandons keys',
        tone: 'bad',
        detail: `${abandon.abandoned} of ${abandon.totalRuns} logged keys abandoned midway (${Math.round(abandon.abandonRate * 100)}%)`
      })
  }

  if (trend && trend.count >= 10) {
    if (trend.overallAvg >= 75)
      tags.push({
        label: 'High parses',
        tone: 'good',
        detail: `Average parse ${trend.overallAvg.toFixed(0)} vs same key level over ${trend.count} logged fights`
      })
    else if (trend.overallAvg < 35)
      tags.push({
        label: 'Low parses',
        tone: 'bad',
        detail: `Average parse ${trend.overallAvg.toFixed(0)} vs same key level over ${trend.count} logged fights`
      })
    if (trend.delta >= 5)
      tags.push({
        label: 'Improving',
        tone: 'good',
        detail: `Recent parses ${trend.delta.toFixed(1)} percentile points above the earlier period`
      })
    else if (trend.delta <= -5)
      tags.push({
        label: 'Declining',
        tone: 'bad',
        detail: `Recent parses ${Math.abs(trend.delta).toFixed(1)} percentile points below the earlier period`
      })
    if (trend.consistency <= 12)
      tags.push({
        label: 'Consistent',
        tone: 'good',
        detail: `Parse std deviation ±${trend.consistency.toFixed(1)} — steady performer`
      })
    else if (trend.consistency >= 28)
      tags.push({
        label: 'Streaky',
        tone: 'bad',
        detail: `Parse std deviation ±${trend.consistency.toFixed(1)} — big swings between runs`
      })
  }

  // good first, then bad — scanning eyes read left to right
  return tags.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'good' ? -1 : 1))
}
