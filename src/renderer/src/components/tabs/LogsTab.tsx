import { useMemo, useState } from 'react'
import type { CharacterKey } from '@shared/types'
import { parseColorText } from '@shared/wow'
import { dungeonParseStats } from '@shared/analysis/dungeons'
import { fmtAmount, fmtDateTime, fmtRelative } from '../../format'
import {
  useCharacter,
  useCurrentZones,
  useParseTimeline,
  useRecentReports,
  useZoneRankings
} from '../../hooks/queries'
import { roleMetrics } from '../../hooks/useAnalysis'
import { ChipGroup } from '../kit'
import {
  Card,
  EmptyState,
  ErrorBox,
  Skeleton,
  SortTh,
  Stat,
  StatRowSkeleton,
  TableCardSkeleton,
  useTableSort
} from '../ui'

function Pct({ value }: { value: number }): React.JSX.Element {
  return (
    <span className="font-mono font-semibold" style={{ color: parseColorText(value) }}>
      {value >= 99.95 ? '100' : value.toFixed(0)}
    </span>
  )
}

export function LogsTab({ charKey }: { charKey: CharacterKey }): React.JSX.Element {
  const character = useCharacter(charKey)
  const zones = useCurrentZones()
  const metrics = roleMetrics(character.data?.role)
  const [view, setView] = useState<'mplus' | 'raid'>('mplus')

  // zone rankings cost WCL points and only the raid view needs them — the M+
  // view is built entirely from the parse timeline (already fetched app-wide)
  const rankings = useZoneRankings(
    view === 'raid' ? charKey : null,
    zones.data?.raid?.id,
    zones.data?.raid?.name,
    metrics.raid
  )
  const reports = useRecentReports(charKey)
  const timeline = useParseTimeline(
    view === 'mplus' ? charKey : null,
    zones.data?.mplus?.id,
    metrics.mplus
  )
  const dungeonStats = useMemo(
    () => (timeline.data ? dungeonParseStats(timeline.data) : []),
    [timeline.data]
  )
  const dungeonSort = useTableSort(dungeonStats, {
    dungeon: (d) => d.encounterName,
    level: (d) => d.level,
    best: (d) => d.best,
    median: (d) => d.median,
    consistency: (d) => d.consistency,
    count: (d) => d.count
  })
  const encounters = rankings.data?.encounters ?? []
  const bossSort = useTableSort(encounters, {
    boss: (e) => e.encounterName,
    best: (e) => e.bestPercent,
    median: (e) => e.medianPercent,
    amount: (e) => e.bestAmount,
    kills: (e) => e.totalKills,
    spec: (e) => e.bestSpec
  })
  // M+ averages the way the WCL character page computes its top box: mean of
  // the per-dungeon bracket parses (zoneRankings averages are overall-percentile
  // based and would contradict the per-dungeon table below).
  const bracketAvg = useMemo(() => {
    if (!dungeonStats.length) return null
    const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length
    return {
      best: mean(dungeonStats.map((d) => d.best)),
      median: mean(dungeonStats.map((d) => d.median))
    }
  }, [dungeonStats])

  const role = character.data?.role
  const metricNote =
    role === 'healer'
      ? 'Healer — showing HPS-based rankings only.'
      : role === 'tank'
        ? view === 'mplus'
          ? 'Tank — M+ rankings use dungeon score; raid view uses DPS (WCL has no universal tank metric).'
          : 'Tank — raid rankings shown as DPS; interpret alongside survivability, not as a pure throughput race.'
        : 'DPS — showing damage-based rankings.'

  return (
    <div className="space-y-3">
      <div className="rise rise-1 flex items-center justify-between">
        <ChipGroup
          size="md"
          options={(['mplus', 'raid'] as const).map((v) => ({
            key: v,
            label: v === 'mplus' ? zones.data?.mplus?.name ?? 'Mythic+' : zones.data?.raid?.name ?? 'Raid',
            value: v as 'mplus' | 'raid'
          }))}
          value={view}
          onChange={setView}
        />
        <span className="text-[11px] text-zinc-600">{metricNote}</span>
      </div>

      {view === 'mplus' ? (
        timeline.isLoading ? (
          <div className="space-y-3">
            <StatRowSkeleton count={4} />
            <TableCardSkeleton rows={8} />
          </div>
        ) : timeline.isError ? (
          <ErrorBox error={timeline.error} />
        ) : (
          <>
            <div className="rise rise-2 grid grid-cols-4 gap-3">
              <Stat
                label="Best Average"
                help="Mean of each dungeon's best parse at its max logged key level — the same construction as the top box on the WCL character page. Derived from the parse timeline; no extra API call."
                value={bracketAvg ? <Pct value={bracketAvg.best} /> : '—'}
                sub={`per-dungeon best @ max key · ${metrics.mplus}`}
              />
              <Stat
                label="Median Average"
                help="Mean of each dungeon's median parse at its max logged key level — typical performance rather than best-case."
                value={bracketAvg ? <Pct value={bracketAvg.median} /> : '—'}
                sub="per-dungeon median @ max key"
              />
              <Stat
                label="Logged Runs"
                help="Every M+ parse in the Warcraft Logs timeline for the current season zone — one per completed, logged dungeon run."
                value={timeline.data?.length ?? 0}
                sub={`${dungeonStats.length} dungeons`}
              />
              <Stat
                label="Latest Log"
                value={
                  reports.data?.reports[0] ? fmtRelative(reports.data.reports[0].startTime) : '—'
                }
                sub={reports.data?.reports[0]?.zoneName ?? undefined}
              />
            </div>
            <Card
              title="Per-Dungeon Performance at Max Key"
              help="Every logged parse grouped per dungeon via Warcraft Logs encounterRankings; each row shows the highest key level with a log and the best/median percentile among players at that same level (byBracket, as WCL's character page shows)."
              className="rise rise-3"
              aside={
                <span className="text-[10.5px] text-zinc-600">
                  consistency = avg of parses within 2 levels of max
                </span>
              }
            >
              {dungeonStats.length === 0 ? (
                <EmptyState
                  title="No logged dungeon runs"
                  hint="Parses only exist for runs someone uploaded to Warcraft Logs."
                />
              ) : (
                <table className="w-full">
                  <thead>
                    <tr className="text-left font-display text-[9.5px] font-semibold tracking-[0.16em] text-zinc-600 uppercase">
                      <SortTh label="Dungeon" k="dungeon" sort={dungeonSort.sort} onSort={dungeonSort.toggle} align="left" />
                      <SortTh label="Max Key" k="level" sort={dungeonSort.sort} onSort={dungeonSort.toggle} />
                      <SortTh label="Best @ Max" k="best" sort={dungeonSort.sort} onSort={dungeonSort.toggle} />
                      <SortTh label="Median @ Max" k="median" sort={dungeonSort.sort} onSort={dungeonSort.toggle} />
                      <SortTh label="Consistency" k="consistency" sort={dungeonSort.sort} onSort={dungeonSort.toggle} />
                      <SortTh label="Runs @ Max" k="count" sort={dungeonSort.sort} onSort={dungeonSort.toggle} />
                    </tr>
                  </thead>
                  <tbody className="selectable text-[12.5px]">
                    {dungeonSort.sorted.map((d) => (
                      <tr key={d.encounterId} className="border-t border-line/60">
                        <td className="py-2 text-zinc-300">{d.encounterName}</td>
                        <td className="py-2 text-right font-mono font-semibold text-zinc-200">
                          +{d.level}
                        </td>
                        <td className="py-2 text-right text-[13px]">
                          <Pct value={d.best} />
                        </td>
                        <td className="py-2 text-right text-[13px]">
                          <Pct value={d.median} />
                        </td>
                        <td className="py-2 text-right text-[13px]">
                          <Pct value={d.consistency} />
                        </td>
                        <td className="py-2 text-right font-mono text-zinc-500">{d.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
          </>
        )
      ) : rankings.isLoading ? (
        <div className="space-y-3">
          <StatRowSkeleton count={4} />
          <TableCardSkeleton rows={8} />
        </div>
      ) : rankings.isError ? (
        <ErrorBox error={rankings.error} />
      ) : rankings.data ? (
        <>
          <div className="rise rise-2 grid grid-cols-4 gap-3">
            <Stat
              label="Best Average"
              help="bestPerformanceAverage from Warcraft Logs zone rankings — average of your best percentile per boss."
              value={
                rankings.data.bestPerformanceAverage != null ? (
                  <Pct value={rankings.data.bestPerformanceAverage} />
                ) : (
                  '—'
                )
              }
              sub={`metric: ${metrics.raid}`}
            />
            <Stat
              label="Median Average"
              help="medianPerformanceAverage from Warcraft Logs zone rankings — average of your median percentile per boss."
              value={
                rankings.data.medianPerformanceAverage != null ? (
                  <Pct value={rankings.data.medianPerformanceAverage} />
                ) : (
                  '—'
                )
              }
              sub="across all encounters"
            />
            <Stat
              label="Logged Kills"
              value={rankings.data.encounters.reduce((a, e) => a + e.totalKills, 0)}
              sub={`${rankings.data.encounters.length} encounters`}
            />
            <Stat
              label="Latest Log"
              value={
                reports.data?.reports[0] ? fmtRelative(reports.data.reports[0].startTime) : '—'
              }
              sub={reports.data?.reports[0]?.zoneName ?? undefined}
            />
          </div>
          <Card title="Per-Boss Performance" className="rise rise-3">
              {rankings.data.encounters.length === 0 ? (
                <EmptyState
                  title="No logged fights in this zone"
                  hint="Parses only exist for runs someone uploaded to Warcraft Logs."
                />
              ) : (
                <table className="w-full">
                  <thead>
                    <tr className="text-left font-display text-[9.5px] font-semibold tracking-[0.16em] text-zinc-600 uppercase">
                      <SortTh label="Boss" k="boss" sort={bossSort.sort} onSort={bossSort.toggle} align="left" />
                      <SortTh label="Best" k="best" sort={bossSort.sort} onSort={bossSort.toggle} />
                      <SortTh label="Median" k="median" sort={bossSort.sort} onSort={bossSort.toggle} />
                      <SortTh label={`Best ${metrics.label}`} k="amount" sort={bossSort.sort} onSort={bossSort.toggle} />
                      <SortTh label="Kills" k="kills" sort={bossSort.sort} onSort={bossSort.toggle} />
                      <SortTh label="Spec" k="spec" sort={bossSort.sort} onSort={bossSort.toggle} />
                    </tr>
                  </thead>
                  <tbody className="selectable text-[12.5px]">
                    {bossSort.sorted.map((e) => (
                      <tr key={e.encounterId} className="border-t border-line/60">
                        <td className="py-2 text-zinc-300">{e.encounterName}</td>
                        <td className="py-2 text-right text-[13px]">
                          <Pct value={e.bestPercent} />
                        </td>
                        <td className="py-2 text-right text-[13px]">
                          <Pct value={e.medianPercent} />
                        </td>
                        <td className="py-2 text-right font-mono text-zinc-400">
                          {fmtAmount(e.bestAmount)}
                        </td>
                        <td className="py-2 text-right font-mono text-zinc-500">{e.totalKills}</td>
                        <td className="py-2 text-right text-[11.5px] text-zinc-500">{e.bestSpec ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
        </>
      ) : null}

      <Card title="Recent Reports" className="rise rise-4">
        {reports.isLoading ? (
          <Skeleton className="h-16" />
        ) : reports.isError ? (
          <ErrorBox error={reports.error} compact />
        ) : !reports.data || reports.data.reports.length === 0 ? (
          <EmptyState title="No public reports found for this character" />
        ) : (
          <ul className="selectable divide-y divide-line/60">
            {reports.data.reports.slice(0, 10).map((r) => (
              <li key={r.code} className="flex items-center gap-3 py-2">
                <a
                  href={`https://www.warcraftlogs.com/reports/${r.code}`}
                  target="_blank"
                  rel="noreferrer"
                  className="truncate text-[12.5px] text-zinc-300 underline-offset-2 hover:text-gold-300 hover:underline"
                >
                  {r.title || r.code}
                </a>
                <span className="text-[11px] text-zinc-600">{r.zoneName}</span>
                <span className="ml-auto shrink-0 font-mono text-[11px] text-zinc-500">
                  {fmtDateTime(r.startTime)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
