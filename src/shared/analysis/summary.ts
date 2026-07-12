import type { AbandonStats, CharacterSummary, RankingResult, ReliabilityStats } from '../types'
import { parseBracketName } from '../wow'
import type { ParseTrend } from './trends'

export interface SummaryInputs {
  character: CharacterSummary
  score: number | null
  reliability: ReliabilityStats | null
  /** WIP — null while ABANDONED_RUNS_ENABLED is off (sentence skipped) */
  abandon?: AbandonStats | null
  trend: ParseTrend | null
  metricLabel: string // "DPS" | "HPS" | ...
  ranking: RankingResult | null
  now?: number
}

/**
 * Deterministic profile summary assembled from real metrics only.
 * Every sentence is traceable to a number shown elsewhere in the UI.
 */
export function generateSummary(inp: SummaryInputs): string[] {
  const { character, score, reliability: rel, abandon, trend, metricLabel, ranking, now = Date.now() } = inp
  const out: string[] = []

  // activity + identity
  const daysSince = rel?.lastRunAt
    ? (now - new Date(rel.lastRunAt).getTime()) / 86_400_000
    : null
  const activity =
    daysSince == null
      ? 'No visible Mythic+ activity'
      : daysSince <= 3
        ? 'Active'
        : daysSince <= 14
          ? 'Semi-active'
          : `Inactive (last key ${Math.floor(daysSince)} days ago)`
  out.push(
    `${activity} ${character.activeSpec ?? ''} ${character.className}`.trim() +
      (score != null ? ` with a ${Math.round(score)} Mythic+ score.` : '.')
  )

  if (rel) {
    out.push(
      `Averaging +${rel.averageKeyLevel.toFixed(1)} across ${rel.sampleSize} visible keys` +
        (rel.highestTimedLevel ? ` with a best of +${rel.highestTimedLevel} in time.` : '.')
    )
    if (rel.runsLast7Days > 0) out.push(`${rel.runsLast7Days} keys in the last 7 days.`)
  }

  if (abandon && abandon.totalRuns > 0) {
    const rate = Math.round(abandon.abandonRate * 100)
    out.push(
      abandon.abandoned === 0
        ? `No abandoned keys across ${abandon.totalRuns} logged runs.`
        : `Abandoned ${abandon.abandoned} of ${abandon.totalRuns} logged keys midway (${rate}% of logged runs).`
    )
  }

  if (trend) {
    const bracket = parseBracketName(trend.overallAvg)
    const dir =
      trend.delta > 3
        ? `improving (+${trend.delta.toFixed(1)} percentile vs the earlier period)`
        : trend.delta < -3
          ? `declining (${trend.delta.toFixed(1)} percentile vs the earlier period)`
          : 'stable'
    out.push(
      `${metricLabel} parses average ${trend.overallAvg.toFixed(0)} (${bracket}) across ${trend.count} logged fights, ${dir}.`
    )
  } else {
    out.push('Not enough public Warcraft Logs data to judge parse performance.')
  }

  if (ranking) {
    out.push(
      `Recommendation ${ranking.score}/100 based on the weighted factors below` +
        (ranking.dataCoverage < 1
          ? ` (${Math.round(ranking.dataCoverage * 100)}% of configured weight had data).`
          : '.')
    )
  }
  return out
}
