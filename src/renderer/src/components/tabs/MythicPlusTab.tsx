import { useMemo } from 'react'
import { ExternalLink } from 'lucide-react'
import type { CharacterKey, RioRun, WclFightStats, WclRankTimelinePoint } from '@shared/types'
import { parseColorText, scoreColor } from '@shared/wow'
import { isTimed } from '@shared/analysis/reliability'
import type { LevelParseStats } from '@shared/analysis/dungeons'
import { levelParseStats } from '@shared/analysis/dungeons'
import { ABANDONED_RUNS_ENABLED } from '@shared/flags'
import { fmtAmount, fmtDuration, fmtPct, fmtRelative } from '../../format'
import { useAnalysis } from '../../hooks/useAnalysis'
import { useFightStats } from '../../hooks/queries'
import {
  Badge,
  Card,
  EmptyState,
  ErrorBox,
  Skeleton,
  SortTh,
  Stat,
  StatRowSkeleton,
  TableCardSkeleton,
  useTableSort,
  WclOutageNotice
} from '../ui'

function RunBadge({ run }: { run: RioRun }): React.JSX.Element {
  if (isTimed(run)) return <Badge tone="good">+{run.numKeystoneUpgrades} timed</Badge>
  return <Badge tone="bad">depleted</Badge>
}

const normName = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '')

const logUrl = (p: WclRankTimelinePoint): string | null =>
  p.reportCode
    ? `https://www.warcraftlogs.com/reports/${p.reportCode}${p.fightId != null ? `#fight=${p.fightId}` : ''}`
    : null

/** Best-parse point at a key level — the run the "Best Parse" cell shows. */
function bestPointAt(pts: WclRankTimelinePoint[], level: number): WclRankTimelinePoint | null {
  const at = pts.filter((x) => x.keystoneLevel === level)
  return at.length ? at.reduce((a, b) => (b.rankPercent > a.rankPercent ? b : a)) : null
}

/** Match a raider.io run to its logged WCL fight: same dungeon+level, closest in time. */
function matchRunPoint(pts: WclRankTimelinePoint[], run: RioRun): WclRankTimelinePoint | null {
  const t = new Date(run.completedAt).getTime()
  let best: WclRankTimelinePoint | null = null
  let bestDt = 3 * 3_600_000 // fight start and rio completion must be within 3h
  for (const p of pts) {
    if (p.keystoneLevel !== run.mythicLevel) continue
    const dt = Math.abs(p.startTime - t)
    if (dt < bestDt) {
      best = p
      bestDt = dt
    }
  }
  return best
}

/** Row that opens a WCL log in the browser when one could be identified. */
function LogRow({ url, children }: { url: string | null; children: React.ReactNode }): React.JSX.Element {
  return (
    <tr
      className={`border-t border-line/60 ${url ? 'cursor-pointer transition-colors hover:bg-white/[0.04]' : ''}`}
      title={url ? 'Open this run on Warcraft Logs' : undefined}
      onClick={url ? () => window.open(url, '_blank') : undefined}
    >
      {children}
    </tr>
  )
}

interface ScoutRow {
  run: RioRun
  stats: LevelParseStats | null
  offLevel: boolean
  bestPoint: WclRankTimelinePoint | null
  url: string | null
  /** full per-fight stats for the linked best-parse fight, once loaded */
  fight: WclFightStats | null
}

export function MythicPlusTab({ charKey }: { charKey: CharacterKey }): React.JSX.Element {
  const { character, rio, timeline, abandon, keyRuns, wclDegraded, bestParseAvg, bestKeyFights, specDef, specMetric, metrics, fightStats: fightStatsQuery } =
    useAnalysis(charKey)

  // M+ timeline points grouped per dungeon for the scouting table join
  const parsesByDungeon = useMemo(() => {
    const map = new Map<string, WclRankTimelinePoint[]>()
    for (const p of timeline.data ?? []) {
      if (p.keystoneLevel == null) continue
      const k = normName(p.encounterName)
      const list = map.get(k)
      if (list) list.push(p)
      else map.set(k, [p])
    }
    return map
  }, [timeline.data])

  // scouting rows: rio best run per dungeon ⋈ WCL parses at that key level
  const baseRows = useMemo(() => {
    const best = [...(rio.data?.bestRuns ?? [])].sort((a, b) => b.mythicLevel - a.mythicLevel)
    return best.map((run) => {
      const pts = parsesByDungeon.get(normName(run.dungeon))
      let stats = pts ? levelParseStats(pts, run.mythicLevel) : null
      if (!stats && pts?.length) {
        stats = levelParseStats(pts, Math.max(...pts.map((p) => p.keystoneLevel!)))
      }
      const offLevel = stats != null && stats.level !== run.mythicLevel
      const bestPoint = stats && pts ? bestPointAt(pts, stats.level) : null
      return { run, stats, offLevel, bestPoint, url: bestPoint ? logUrl(bestPoint) : null }
    })
  }, [rio.data, parsesByDungeon])

  // deaths/interrupts for exactly the fights the rows link to
  const rowFights = useMemo(
    () =>
      baseRows
        .filter((r) => r.bestPoint?.reportCode && r.bestPoint.fightId != null)
        .map((r) => ({ reportCode: r.bestPoint!.reportCode!, fightId: r.bestPoint!.fightId! })),
    [baseRows]
  )
  const fightStats = useFightStats(rowFights.length ? charKey : null, rowFights)
  const scoutRows = useMemo<ScoutRow[]>(() => {
    const m = new Map<string, WclFightStats>()
    for (const s of fightStats.data ?? []) m.set(`${s.reportCode}:${s.fightId}`, s)
    return baseRows.map((r) => ({
      ...r,
      fight: r.bestPoint ? (m.get(`${r.bestPoint.reportCode}:${r.bestPoint.fightId}`) ?? null) : null
    }))
  }, [baseRows, fightStats.data])

  const scoutSort = useTableSort(scoutRows, {
    dungeon: (r) => r.run.dungeon,
    key: (r) => r.run.mythicLevel,
    amount: (r) => r.bestPoint?.amount,
    best: (r) => r.stats?.best,
    consistency: (r) => r.stats?.consistency,
    deaths: (r) => r.fight?.deaths,
    interrupts: (r) => r.fight?.interrupts,
    spec: (r) => (r.fight ? specDef.compute(r.fight) : null)
  })

  const recentRuns = rio.data?.recentRuns ?? []
  const recentSort = useTableSort(recentRuns, {
    dungeon: (r) => r.dungeon,
    key: (r) => r.mythicLevel,
    result: (r) => (isTimed(r) ? r.numKeystoneUpgrades : -1),
    time: (r) => r.clearTimeMs,
    score: (r) => r.score,
    when: (r) => new Date(r.completedAt).getTime()
  })

  if (rio.isLoading)
    return (
      <div className="space-y-3">
        <StatRowSkeleton count={ABANDONED_RUNS_ENABLED ? 5 : 4} />
        <TableCardSkeleton rows={8} />
        <TableCardSkeleton rows={6} />
      </div>
    )
  if (rio.isError) return <ErrorBox error={rio.error} />
  if (!rio.data) return <EmptyState title="No Mythic+ data" />

  const p = rio.data
  const score = p.scoresBySeason[0]?.scores.all ?? 0
  const weekly = p.weeklyHighestRuns.length
  const prevWeekly = p.previousWeeklyHighestRuns.length

  // third headline tile is role/spec-aware: signature-stat specs (Aug/Dev)
  // show that stat's average; healers show nothing (kicks aren't their job);
  // everyone else keeps Avg Interrupts
  const thirdTile: 'specMetric' | 'interrupts' | null = specDef.colored
    ? 'specMetric'
    : character.data?.role === 'healer'
      ? null
      : 'interrupts'
  const tileCount = 3 + (thirdTile ? 1 : 0) + (ABANDONED_RUNS_ENABLED ? 1 : 0)

  const pct = (v: number): React.JSX.Element => (
    <span className="font-mono text-[14.5px] font-semibold" style={{ color: parseColorText(v) }}>
      {v >= 99.95 ? '100' : v.toFixed(0)}
    </span>
  )
  const fightCell = (r: ScoutRow, field: 'deaths' | 'interrupts'): React.ReactNode => {
    if (!r.bestPoint) return <span className="text-zinc-600">—</span>
    if (!r.fight)
      return fightStats.isLoading ? (
        // ml-auto: the skeleton is a block div (ignores text-right), so push it
        // to the cell's right edge to match where the loaded number lands
        <Skeleton className="ml-auto h-3.5 w-6" />
      ) : (
        <span className="text-zinc-600">—</span>
      )
    const v = r.fight[field]
    const color =
      field === 'deaths'
        ? v === 0
          ? '#34d399'
          : v <= 2
            ? '#e8b64a'
            : '#f87171'
        : v === 0
          ? '#71717a'
          : '#d4d4d8'
    return (
      <span className="font-mono text-[14px] font-semibold" style={{ color }}>
        {v}
      </span>
    )
  }

  return (
    <div className="space-y-3">
      {wclDegraded && <WclOutageNotice className="rise rise-1" />}

      {/* headline stats — season score lives in the header, not repeated here */}
      <div
        className={`rise rise-1 grid grid-cols-2 gap-3 sm:grid-cols-3 ${
          tileCount >= 5 ? 'lg:grid-cols-5' : tileCount === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
        }`}
      >
        <Stat
          label="Best Avg Parse"
          help="Mean of each dungeon's best Warcraft Logs parse at its peak logged key level — the same construction as the WCL character page's top box (percentile vs the same key level)."
          value={
            timeline.isLoading ? (
              <Skeleton className="h-6 w-12" />
            ) : bestParseAvg != null ? (
              bestParseAvg.toFixed(1)
            ) : (
              '—'
            )
          }
          color={bestParseAvg != null ? parseColorText(bestParseAvg) : undefined}
          sub={
            timeline.isLoading
              ? 'reading logs…'
              : parsesByDungeon.size
                ? `across ${parsesByDungeon.size} dungeons' peak keys`
                : 'needs logged peak keys'
          }
        />
        <Stat
          label="Avg Deaths"
          help="Average of the character's own deaths in the best-parse log of each dungeon's peak key (WCL Deaths tables). Fewer is better; healers and tanks naturally differ from DPS."
          value={
            fightStatsQuery.isLoading ? (
              <Skeleton className="h-6 w-12" />
            ) : bestKeyFights ? (
              bestKeyFights.avgDeaths.toFixed(1)
            ) : (
              '—'
            )
          }
          color={
            bestKeyFights
              ? bestKeyFights.avgDeaths < 0.5
                ? '#34d399'
                : bestKeyFights.avgDeaths <= 1
                  ? '#e8b64a'
                  : '#f87171'
              : undefined
          }
          sub={
            fightStatsQuery.isLoading
              ? 'counting deaths…'
              : bestKeyFights
                ? `across ${bestKeyFights.fights} peak-key logs`
                : 'needs logged peak keys'
          }
        />
        {thirdTile === 'specMetric' && (
          <Stat
            label={specDef.header}
            help={specDef.source}
            value={
              fightStatsQuery.isLoading ? (
                <Skeleton className="h-6 w-12" />
              ) : specMetric ? (
                specMetric.display
              ) : (
                '—'
              )
            }
            color={specMetric ? parseColorText(specMetric.normalized) : undefined}
            sub={
              fightStatsQuery.isLoading
                ? 'reading logs…'
                : specMetric
                  ? `avg across ${specMetric.fights} peak-key logs`
                  : 'needs logged peak keys'
            }
          />
        )}
        {thirdTile === 'interrupts' && (
          <Stat
            label="Avg Interrupts"
            help="Average of the character's own interrupts in the best-parse log of each dungeon's peak key (WCL Interrupts tables). Kick counts vary a lot by spec — healers don't get this card at all."
            value={
              fightStatsQuery.isLoading ? (
                <Skeleton className="h-6 w-12" />
              ) : bestKeyFights ? (
                bestKeyFights.avgInterrupts.toFixed(1)
              ) : (
                '—'
              )
            }
            color={bestKeyFights && bestKeyFights.avgInterrupts >= 15 ? '#34d399' : undefined}
            sub={
              fightStatsQuery.isLoading
                ? 'counting kicks…'
                : bestKeyFights
                  ? `across ${bestKeyFights.fights} peak-key logs`
                  : 'needs logged peak keys'
            }
          />
        )}
        {/* WIP feature, flag-disabled — see shared/flags.ts */}
        {ABANDONED_RUNS_ENABLED && (
          <Stat
            label="Abandon Rate"
            help="Keystone runs reconstructed from recent Warcraft Logs reports: a key whose report never reaches a completion for that dungeon+level counts as abandoned. Only logged runs can be judged — a log cut short looks identical to a group giving up."
            value={keyRuns.isLoading ? <Skeleton className="h-6 w-14" /> : abandon ? fmtPct(abandon.abandonRate) : '—'}
            color={
              abandon
                ? abandon.abandonRate <= 0.1
                  ? '#34d399'
                  : abandon.abandonRate <= 0.25
                    ? '#e8b64a'
                    : '#f87171'
                : undefined
            }
            sub={
              keyRuns.isLoading
                ? 'scanning logs…'
                : abandon
                  ? `${abandon.abandoned}/${abandon.totalRuns} logged keys`
                  : 'needs logged runs'
            }
          />
        )}
        <Stat
          label="Keys This Week"
          help="Count of this week's highest runs reported by Raider.IO. Only the runs its API exposes — real totals can be higher."
          value={weekly}
          sub={`last week: ${prevWeekly}`}
        />
      </div>

      {/* per-dungeon scouting table: raider.io best runs joined to WCL parses */}
      <Card
        title="Per-Dungeon Scouting Table"
        help="Raider.IO best run per dungeon, joined with Warcraft Logs parses at that same key level (exactly like the WCL character page — percentile vs other players in the same bracket). Consistency averages all parses within 2 levels below. Deaths and Interrupts count the character's own in the linked best-parse log. Click a row to open it."
        className="rise rise-2"
        aside={
          <span className="text-[11.5px] text-zinc-600">
            parses vs the same key level, as on WCL · deaths/kicks from the linked log
          </span>
        }
      >
        {scoutRows.length === 0 ? (
          <EmptyState title="No runs recorded this season" />
        ) : (
          <div className="overflow-x-auto">
          {/* table-fixed + colgroup: auto layout sized columns by header length,
              which starved the DPS/HPS column (short header, WIDEST values) to
              ~60px while short-value columns ballooned. Fixed widths give an even,
              intentional grid — every numeric column has room and consistent
              gutters. Dungeon (no width) absorbs the remainder. */}
          <table className="w-full min-w-[940px] table-fixed">
            <colgroup>
              <col />
              <col className="w-[92px]" />
              <col className="w-[96px]" />
              <col className="w-[112px]" />
              <col className="w-[140px]" />
              <col className="w-[92px]" />
              <col className="w-[128px]" />
              <col className="w-[128px]" />
            </colgroup>
            <thead>
              <tr className="text-left font-display text-[9.5px] font-semibold tracking-[0.16em] text-zinc-600 uppercase">
                <SortTh label="Dungeon" k="dungeon" sort={scoutSort.sort} onSort={scoutSort.toggle} align="left" />
                <SortTh label="Best Key" k="key" sort={scoutSort.sort} onSort={scoutSort.toggle} align="right" />
                {/* role-aware throughput of the linked best-parse fight
                    (replaces the timed/depleted badge — Best Key color already
                    carries timed-ness) */}
                <SortTh label={metrics.label} k="amount" sort={scoutSort.sort} onSort={scoutSort.toggle} align="right" />
                <SortTh label="Best Parse" k="best" sort={scoutSort.sort} onSort={scoutSort.toggle} align="right" />
                <SortTh label="Consistency" k="consistency" sort={scoutSort.sort} onSort={scoutSort.toggle} align="right" />
                <SortTh label="Deaths" k="deaths" sort={scoutSort.sort} onSort={scoutSort.toggle} align="right" />
                <SortTh label="Interrupts" k="interrupts" sort={scoutSort.sort} onSort={scoutSort.toggle} align="right" />
                <SortTh label={specDef.header} k="spec" sort={scoutSort.sort} onSort={scoutSort.toggle} align="right" />
              </tr>
            </thead>
            <tbody className="selectable text-[12.5px]">
              {scoutSort.sorted.map((row) => {
                const { run, stats, offLevel, url } = row
                return (
                  <LogRow key={run.dungeon} url={url}>
                    <td className="truncate py-2 whitespace-nowrap text-zinc-300">
                      <span className="mr-1 inline-flex w-4 align-middle">{url && <ExternalLink className="h-3 w-3 text-zinc-600" />}</span>
                      {run.dungeon}
                    </td>
                    <td
                      className="py-2 text-right font-display text-[15px] font-bold"
                      style={{ color: isTimed(run) ? scoreColor(score) : '#71717a' }}
                      title={isTimed(run) ? `timed (+${run.numKeystoneUpgrades})` : 'depleted'}
                    >
                      +{run.mythicLevel}
                    </td>
                    <td className="py-2 text-right font-mono text-[13px] font-semibold text-zinc-300">
                      {row.bestPoint ? fmtAmount(row.bestPoint.amount) : <span className="text-zinc-600">—</span>}
                    </td>
                    <td className="py-2 text-right">
                      {/* off-level marker LEADS so the numbers stay right-anchored */}
                      {offLevel && (
                        <span className="mr-1.5 text-[10px] text-zinc-600">@+{stats!.level}</span>
                      )}
                      {stats ? pct(stats.best) : <span className="text-zinc-600">—</span>}
                    </td>
                    <td className="py-2 text-right">
                      {stats ? pct(stats.consistency) : <span className="text-zinc-600">—</span>}
                    </td>
                    <td className="py-2 text-right">{fightCell(row, 'deaths')}</td>
                    <td className="py-2 text-right">{fightCell(row, 'interrupts')}</td>
                    <td className="py-2 text-right">
                      {(() => {
                        if (!row.fight)
                          return fightStats.isLoading && row.bestPoint ? (
                            <Skeleton className="ml-auto h-3.5 w-8" />
                          ) : (
                            <span className="text-zinc-600">—</span>
                          )
                        const v = specDef.compute(row.fight)
                        return v == null ? (
                          <span className="text-zinc-600">—</span>
                        ) : (
                          <span
                            className="font-mono text-[13px] font-semibold"
                            style={{
                              // parse-style gradient driven by the SAME grading
                              // curve Statistics uses (activity stays neutral)
                              color: specDef.colored
                                ? parseColorText(specDef.normalize(v))
                                : '#d4d4d8'
                            }}
                          >
                            {specDef.format(v)}
                          </span>
                        )
                      })()}
                    </td>
                  </LogRow>
                )
              })}
            </tbody>
          </table>
          </div>
        )}
      </Card>

      {/* recent runs */}
      <Card
        title="Recent Runs"
        help="Most recent runs from the Raider.IO API. Rows with a link icon were matched to a Warcraft Logs report (same dungeon, level and time) — click to open the log."
        className="rise rise-3"
      >
        {recentRuns.length === 0 ? (
          <EmptyState title="No recent runs visible" />
        ) : (
          <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] table-fixed">
            <colgroup>
              <col />
              <col className="w-[92px]" />
              <col className="w-[120px]" />
              <col className="w-[104px]" />
              <col className="w-[104px]" />
              <col className="w-[112px]" />
            </colgroup>
            <thead>
              <tr className="text-left font-display text-[9.5px] font-semibold tracking-[0.16em] text-zinc-600 uppercase">
                <SortTh label="Dungeon" k="dungeon" sort={recentSort.sort} onSort={recentSort.toggle} align="left" />
                <SortTh label="Key" k="key" sort={recentSort.sort} onSort={recentSort.toggle} align="right" />
                <SortTh label="Result" k="result" sort={recentSort.sort} onSort={recentSort.toggle} align="center" />
                <SortTh label="Time" k="time" sort={recentSort.sort} onSort={recentSort.toggle} align="right" />
                <SortTh label="Score" k="score" sort={recentSort.sort} onSort={recentSort.toggle} align="right" />
                <SortTh label="When" k="when" sort={recentSort.sort} onSort={recentSort.toggle} align="right" />
              </tr>
            </thead>
            <tbody className="selectable text-[12.5px]">
              {recentSort.sorted.map((run, i) => {
                const point = matchRunPoint(parsesByDungeon.get(normName(run.dungeon)) ?? [], run)
                const url = point ? logUrl(point) : null
                return (
                  <LogRow key={`${run.completedAt}-${i}`} url={url}>
                    <td className="truncate py-1.5 whitespace-nowrap text-zinc-300">
                      <span className="mr-1 inline-flex w-4 align-middle">{url && <ExternalLink className="h-3 w-3 text-zinc-600" />}</span>
                      {run.dungeon}
                    </td>
                    <td className="py-1.5 text-right font-mono font-semibold text-zinc-200">
                      +{run.mythicLevel}
                    </td>
                    <td className="py-1.5 text-center">
                      <RunBadge run={run} />
                    </td>
                    <td className="py-1.5 text-right font-mono text-[11.5px] text-zinc-500">
                      {fmtDuration(run.clearTimeMs)}
                    </td>
                    <td className="py-1.5 text-right font-mono text-zinc-400">
                      {run.score ? run.score.toFixed(1) : '—'}
                    </td>
                    <td className="py-1.5 text-right text-[11.5px] text-zinc-500">
                      {fmtRelative(run.completedAt)}
                    </td>
                  </LogRow>
                )
              })}
            </tbody>
          </table>
          </div>
        )}
      </Card>

    </div>
  )
}
