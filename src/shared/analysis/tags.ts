import type { ReliabilityStats, Role } from '../types'
import type { PeakConsistency } from './dungeons'
import type { BestKeyFightSummary } from './ranking'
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
    trend: ParseTrend | null
    /** deaths/interrupts over peak-key logs (optional — older callers) */
    bestKeyFights?: BestKeyFightSummary | null
    /** share of near-peak parses ≥ blue — basis of Consistent/Streaky */
    peakConsistency?: PeakConsistency | null
    /** used to skip kick-shaming healers, who rarely hold interrupt duty */
    role?: Role | null
  },
  now = Date.now()
): PlayerTag[] {
  const { reliability, trend, bestKeyFights, peakConsistency, role } = input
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

  // NOTE: no abandon-based tags — the abandoned-runs feature is WIP and
  // flag-disabled (the WCL-report reconstruction covers logged runs only, too
  // incomplete a dataset to badge a player with; see docs/abandoned-runs.md).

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
  }

  // delivery reliability near peak keys (share of parses ≥ blue) — NOT stddev,
  // which unfairly labels volume loggers streaky
  if (peakConsistency && peakConsistency.count >= 10) {
    const pctBlue = Math.round(peakConsistency.share * 100)
    if (peakConsistency.share >= 0.85)
      tags.push({
        label: 'Consistent',
        tone: 'good',
        detail: `${pctBlue}% of ${peakConsistency.count} near-peak parses were blue or better`
      })
    else if (peakConsistency.share < 0.5)
      tags.push({
        label: 'Streaky',
        tone: 'bad',
        detail: `Only ${pctBlue}% of ${peakConsistency.count} near-peak parses reached blue`
      })
  }

  // deaths/interrupts across the best-parse log of each dungeon's peak key
  if (bestKeyFights && bestKeyFights.fights >= 5) {
    const { fights, avgDeaths, avgInterrupts } = bestKeyFights
    // < 0.5 → rarely dies · 0.5–1 → no tag · > 1 → dies a lot
    if (avgDeaths < 0.5)
      tags.push({
        label: 'Rarely dies',
        tone: 'good',
        detail: `${avgDeaths.toFixed(1)} deaths per run across ${fights} peak-key logs`
      })
    else if (avgDeaths > 1)
      tags.push({
        label: 'Dies a lot',
        tone: 'bad',
        detail: `${avgDeaths.toFixed(1)} deaths per run across ${fights} peak-key logs`
      })
    if (avgInterrupts >= 15)
      tags.push({
        label: 'Active kicker',
        tone: 'good',
        detail: `${avgInterrupts.toFixed(1)} interrupts per run across ${fights} peak-key logs`
      })
    else if (avgInterrupts < 3 && role !== 'healer')
      tags.push({
        label: 'Never kicks',
        tone: 'bad',
        detail: `Only ${avgInterrupts.toFixed(1)} interrupts per run across ${fights} peak-key logs`
      })
  }

  // good first, then bad — scanning eyes read left to right
  return tags.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'good' ? -1 : 1))
}
