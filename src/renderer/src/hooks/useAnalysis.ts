import { useMemo } from 'react'
import type { CharacterKey, WclMetric } from '@shared/types'
import { DEFAULT_WEIGHTS } from '@shared/types'
import { computeAbandonStats } from '@shared/analysis/abandon'
import { dungeonParseStats, peakFights } from '@shared/analysis/dungeons'
import { computeReliability, mergeVisibleRuns } from '@shared/analysis/reliability'
import { mean, median, parseTrend } from '@shared/analysis/trends'
import { computeRanking } from '@shared/analysis/ranking'
import { generateSummary } from '@shared/analysis/summary'
import { playerTags } from '@shared/analysis/tags'
import {
  useCharacter,
  useCurrentZones,
  useFightStats,
  useKeyRuns,
  useParseTimeline,
  useRioProfile,
  useScoreRange,
  useWeights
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

  // NOTE: zone rankings (raid + M+ blobs) are deliberately NOT fetched here —
  // they cost ~11 WCL points per profile and everything the analysis needs is
  // derivable from the parse timeline. The WCL tab fetches raid rankings
  // lazily when its raid view is opened.
  const timeline = useParseTimeline(
    character.data ? charKey : null,
    zones.data?.mplus?.id,
    metrics.mplus
  )
  const keyRuns = useKeyRuns(character.data ? charKey : null)
  const { weights, saveWeights } = useWeights()
  const { scoreRange } = useScoreRange()

  // deaths/interrupts on the best-parse fight of each dungeon's peak key
  const peak = useMemo(() => (timeline.data ? peakFights(timeline.data) : null), [timeline.data])
  const fightStats = useFightStats(character.data && peak?.length ? charKey : null, peak)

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
    // both derived from the timeline (bracket parses) — no zoneRankings needed
    const wclMedian = timeline.data?.length
      ? median(timeline.data.map((p) => p.rankPercent))
      : null
    const perDungeon = timeline.data ? dungeonParseStats(timeline.data) : []
    const bestParseAvg = perDungeon.length ? mean(perDungeon.map((d) => d.best)) : null
    const bestKeyFights = fightStats.data?.length
      ? {
          fights: fightStats.data.length,
          avgDeaths:
            fightStats.data.reduce((a, f) => a + f.deaths, 0) / fightStats.data.length,
          avgInterrupts:
            fightStats.data.reduce((a, f) => a + f.interrupts, 0) / fightStats.data.length
        }
      : null
    const ranking = computeRanking(
      {
        mythicPlusScore: score,
        reliability,
        abandon,
        wclMedianParse: wclMedian,
        parseTrend: trend,
        bestKeyFights,
        scoreRange
      },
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
    const tags = playerTags({
      reliability,
      abandon,
      trend,
      bestKeyFights,
      role: character.data?.role ?? null
    })
    return { reliability, abandon, trend, score, wclMedian, bestParseAvg, ranking, summary, tags }
  }, [visibleRuns, keyRuns.data, timeline.data, rio.data, fightStats.data, scoreRange, weights, character.data, metrics.label])

  // true while ANY data source is still on its first load — ranking/summary
  // numbers keep shifting until this settles
  const settling =
    character.isLoading ||
    rio.isLoading ||
    zones.isLoading ||
    timeline.isLoading ||
    keyRuns.isLoading ||
    fightStats.isLoading

  // WCL's rankings API intermittently returns null/[] without an error while
  // the rest of their API keeps working. Logged keystone runs existing (from
  // the reports scan) with a completely empty parse timeline is that outage —
  // a player who logs runs always has ranks. Cached players are unaffected
  // (outage armor in the main process serves their previous data).
  const wclDegraded =
    !timeline.isLoading &&
    !keyRuns.isLoading &&
    (timeline.data?.length ?? 0) === 0 &&
    (keyRuns.data?.length ?? 0) > 0

  return {
    character,
    rio,
    zones,
    timeline,
    keyRuns,
    fightStats,
    metrics,
    visibleRuns,
    weights,
    saveWeights,
    scoreRange,
    settling,
    wclDegraded,
    ...analysis
  }
}
