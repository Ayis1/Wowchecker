import { useMemo } from 'react'
import type { CharacterKey, WclMetric } from '@shared/types'
import { DEFAULT_WEIGHTS } from '@shared/types'
import { computeAbandonStats } from '@shared/analysis/abandon'
import { computeReliability, mergeVisibleRuns } from '@shared/analysis/reliability'
import { parseTrend } from '@shared/analysis/trends'
import { computeRanking } from '@shared/analysis/ranking'
import { generateSummary } from '@shared/analysis/summary'
import { playerTags } from '@shared/analysis/tags'
import {
  useCharacter,
  useCurrentZones,
  useKeyRuns,
  useParseTimeline,
  useRioProfile,
  useWeights,
  useZoneRankings
} from './queries'

/** Role-aware WCL metrics: never judge healers by DPS or vice versa. */
export function roleMetrics(role: string | null | undefined): {
  raid: WclMetric
  mplus: WclMetric
  label: string
} {
  if (role === 'healer') return { raid: 'hps', mplus: 'hps', label: 'HPS' }
  if (role === 'tank') return { raid: 'dps', mplus: 'playerscore', label: 'Score' }
  return { raid: 'dps', mplus: 'dps', label: 'DPS' }
}

/**
 * Assembles every data source into reliability, trend, ranking and summary.
 * All underlying queries are cached/deduped by TanStack Query, so multiple
 * components can call this freely.
 */
export function useAnalysis(charKey: CharacterKey | null) {
  const character = useCharacter(charKey)
  const rio = useRioProfile(charKey)
  const zones = useCurrentZones()
  const metrics = roleMetrics(character.data?.role)

  const raidRankings = useZoneRankings(
    character.data ? charKey : null,
    zones.data?.raid?.id,
    zones.data?.raid?.name,
    metrics.raid
  )
  const mplusRankings = useZoneRankings(
    character.data ? charKey : null,
    zones.data?.mplus?.id,
    zones.data?.mplus?.name,
    metrics.mplus
  )
  const timeline = useParseTimeline(
    character.data ? charKey : null,
    zones.data?.mplus?.id,
    metrics.mplus
  )
  const keyRuns = useKeyRuns(character.data ? charKey : null)
  const { weights, saveWeights } = useWeights()

  const visibleRuns = useMemo(
    () =>
      rio.data
        ? mergeVisibleRuns(
            rio.data.recentRuns,
            rio.data.bestRuns,
            rio.data.alternateRuns,
            rio.data.weeklyHighestRuns,
            rio.data.previousWeeklyHighestRuns
          )
        : [],
    [rio.data]
  )

  const analysis = useMemo(() => {
    const reliability = computeReliability(visibleRuns)
    const abandon = keyRuns.data ? computeAbandonStats(keyRuns.data) : null
    const trend = timeline.data ? parseTrend(timeline.data) : null
    const score = rio.data?.scoresBySeason[0]?.scores.all ?? null
    const wclMedian =
      raidRankings.data?.medianPerformanceAverage ??
      mplusRankings.data?.medianPerformanceAverage ??
      null
    const ranking = computeRanking(
      { mythicPlusScore: score, reliability, abandon, wclMedianParse: wclMedian, parseTrend: trend },
      weights ?? DEFAULT_WEIGHTS
    )
    const summary = character.data
      ? generateSummary({
          character: character.data,
          score,
          reliability,
          abandon,
          trend,
          metricLabel: metrics.label,
          ranking
        })
      : null
    const tags = playerTags({ reliability, abandon, trend })
    return { reliability, abandon, trend, score, wclMedian, ranking, summary, tags }
  }, [visibleRuns, keyRuns.data, timeline.data, rio.data, raidRankings.data, mplusRankings.data, weights, character.data, metrics.label])

  // true while ANY data source is still on its first load — ranking/summary
  // numbers keep shifting until this settles
  const settling =
    character.isLoading ||
    rio.isLoading ||
    zones.isLoading ||
    raidRankings.isLoading ||
    mplusRankings.isLoading ||
    timeline.isLoading ||
    keyRuns.isLoading

  return {
    character,
    rio,
    zones,
    raidRankings,
    mplusRankings,
    timeline,
    keyRuns,
    metrics,
    visibleRuns,
    weights,
    saveWeights,
    settling,
    ...analysis
  }
}
