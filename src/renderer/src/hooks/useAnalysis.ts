import { useMemo } from 'react'
import type { CharacterKey, WclMetric } from '@shared/types'
import { DEFAULT_WEIGHTS } from '@shared/types'
import { computeAbandonStats } from '@shared/analysis/abandon'
import { bracketMix, peakBestParses, peakConsistency } from '@shared/analysis/dungeons'
import { computeReliability, mergeVisibleRuns } from '@shared/analysis/reliability'
import { mean, median, parseTrend } from '@shared/analysis/trends'
import { computeRanking } from '@shared/analysis/ranking'
import { specMetricAvg, specMetricFor } from '@shared/analysis/specMetric'
import { generateSummary } from '@shared/analysis/summary'
import { playerTags } from '@shared/analysis/tags'
import {
  useCharacter,
  useCurrentZones,
  useFightStats,
  useKeyRuns,
  useParseTimeline,
  useRecentReports,
  useRioProfile,
  useWeights
} from './queries'

/**
 * Role-aware WCL metrics: never judge healers by DPS.
 * Tanks are judged by DPS on purpose — that IS the parse the WCL character
 * page shows for them in M+ (percentile among same-spec tanks at the same key
 * level). The old `playerscore` choice ranked the KEY's score against
 * same-level keys — mostly timing noise, wildly off the page's numbers
 * (verified live on a Guardian: +18 Algeth'ar dps=86 vs playerscore=20).
 */
export function roleMetrics(role: string | null | undefined): {
  raid: WclMetric
  mplus: WclMetric
  label: string
} {
  if (role === 'healer') return { raid: 'hps', mplus: 'hps', label: 'HPS' }
  return { raid: 'dps', mplus: 'dps', label: 'DPS' }
}

/**
 * Assembles every data source into reliability, trend, ranking and summary.
 * All underlying queries are cached/deduped by TanStack Query, so multiple
 * components can call this freely.
 */
export function useAnalysis(
  charKey: CharacterKey | null,
  opts: {
    /**
     * Compare-card mode: fetch ONLY what a card displays. Skips the reports30
     * list (it feeds nothing but the wclDegraded banner, which cards don't
     * show). Everything else on a card earns its fetch: rio + timeline drive
     * every stat, and fightStats carries both the spec metric AND the deaths
     * ranking factor in one call. wclDegraded is always false in lean mode.
     */
    lean?: boolean
  } = {}
) {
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
  // cheap reports30 list (shared with the WCL tab) — feeds the outage
  // detection below, deliberately NOT the expensive per-report key-run scan.
  // Lean (compare-card) mode skips it entirely — cards don't show the banner.
  const reports = useRecentReports(!opts.lean && character.data ? charKey : null)
  // WIP abandoned-runs scan: the hook is flag-gated and never fetches while
  // ABANDONED_RUNS_ENABLED is off (data stays undefined, abandon stays null)
  const keyRuns = useKeyRuns(character.data ? charKey : null)
  const { weights, saveWeights } = useWeights()

  // ONE best parse per dungeon at its best-key level (rio best run's level,
  // falling back to max logged) — the same points the scouting table shows.
  // Headline metrics, brackets and deaths/kicks all anchor here so a stray
  // depleted log at a higher key can't poison them.
  const peakBest = useMemo(
    () => (timeline.data ? peakBestParses(timeline.data, rio.data?.bestRuns ?? []) : null),
    [timeline.data, rio.data]
  )
  const peak = useMemo(
    () =>
      peakBest
        ?.filter((p) => p.reportCode && p.fightId != null)
        .map((p) => ({ reportCode: p.reportCode!, fightId: p.fightId! })) ?? null,
    [peakBest]
  )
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
    const bestParseAvg = peakBest?.length ? mean(peakBest.map((p) => p.rankPercent)) : null
    const bestKeyFights = fightStats.data?.length
      ? {
          fights: fightStats.data.length,
          avgDeaths:
            fightStats.data.reduce((a, f) => a + f.deaths, 0) / fightStats.data.length,
          avgInterrupts:
            fightStats.data.reduce((a, f) => a + f.interrupts, 0) / fightStats.data.length
        }
      : null
    // bracket mix over the 8 per-dungeon best parses only (not every repeat)
    const bracketProfile = peakBest?.length ? bracketMix(peakBest) : null
    const peakCons = timeline.data ? peakConsistency(timeline.data) : null
    // spec-defining stat over the same peak fights (EM uptime / stars per meta / active time)
    const specDef = specMetricFor(character.data?.activeSpec)
    const specAvg = fightStats.data?.length ? specMetricAvg(specDef, fightStats.data) : null
    const specMetric = specAvg
      ? {
          header: specDef.header,
          source: specDef.source,
          display: specDef.format(specAvg.avg),
          normalized: specDef.normalize(specAvg.avg),
          fights: specAvg.fights
        }
      : null
    // wclMedian + trend stay DISPLAY-only stats — no longer ranking factors
    const ranking = computeRanking(
      {
        mythicPlusScore: score,
        reliability,
        abandon,
        bestKeyFights,
        bracketProfile,
        peakConsistency: peakCons,
        specMetric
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
      trend,
      bestKeyFights,
      peakConsistency: peakCons,
      role: character.data?.role ?? null
    })
    return { reliability, abandon, trend, score, wclMedian, bestParseAvg, bestKeyFights, specDef, specMetric, ranking, summary, tags }
  }, [visibleRuns, keyRuns.data, timeline.data, rio.data, peakBest, fightStats.data, weights, character.data, metrics.label])

  // true while ANY data source is still on its first load — ranking/summary
  // numbers keep shifting until this settles
  // keyRuns.isLoading is always false while the flag is off (disabled query)
  const settling =
    character.isLoading ||
    rio.isLoading ||
    zones.isLoading ||
    timeline.isLoading ||
    keyRuns.isLoading ||
    fightStats.isLoading

  // WCL's rankings API intermittently returns null/[] without an error while
  // the rest of their API keeps working. Recent M+ reports existing with a
  // completely empty parse timeline is that outage — a player who logs runs
  // always has ranks. Cached players are unaffected (outage armor in the main
  // process serves their previous data).
  // isSuccess on BOTH queries: an ERROR also leaves data empty, and a network
  // failure must not masquerade as a WCL rankings outage
  const wclDegraded =
    timeline.isSuccess &&
    reports.isSuccess &&
    (timeline.data?.length ?? 0) === 0 &&
    (reports.data?.reports ?? []).some((r) => /mythic\+/i.test(r.zoneName ?? ''))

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
    settling,
    wclDegraded,
    ...analysis
  }
}
