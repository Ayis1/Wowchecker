import { useMemo, useState } from 'react'
import type { CharacterKey } from '@shared/types'
import { parseColorText } from '@shared/wow'
import { dungeonParseStats } from '@shared/analysis/dungeons'
import { fmtDateTime, fmtRelative } from '../../format'
import {
  useCharacter,
  useCurrentZones,
  useParseTimeline,
  useRecentReports,
  useZoneRankings
} from '../../hooks/queries'
import { roleMetrics } from '../../hooks/useAnalysis'
import { Card, EmptyState, ErrorBox, Skeleton, Stat } from '../ui'

const fmtAmount = (v: number): string =>
  v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : v.toFixed(0)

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

  const zone = view === 'mplus' ? zones.data?.mplus : zones.data?.raid
  const metric = view === 'mplus' ? metrics.mplus : metrics.raid
  const rankings = useZoneRankings(charKey, zone?.id, zone?.name, metric)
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
        <div className="flex gap-1 rounded-lg border border-line bg-ink-850 p-1">
          {(['mplus', 'raid'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`rounded-md px-3 py-1.5 font-display text-[10.5px] font-semibold tracking-[0.14em] uppercase transition-colors ${
                view === v ? 'bg-gold-400/15 text-gold-300' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {v === 'mplus' ? zones.data?.mplus?.name ?? 'Mythic+' : zones.data?.raid?.name ?? 'Raid'}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-zinc-600">{metricNote}</span>
      </div>

      {rankings.isLoading ? (
        <div className="grid grid-cols-3 gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : rankings.isError ? (
        <ErrorBox error={rankings.error} />
      ) : rankings.data ? (
        <>
          <div className="rise rise-2 grid grid-cols-4 gap-3">
            <Stat
              label="Best Average"
              help={
                view === 'mplus'
                  ? 'Mean of each dungeon\'s best parse at its max logged key level — the same construction as the top box on the WCL character page.'
                  : 'bestPerformanceAverage from Warcraft Logs zone rankings — average of your best percentile per boss.'
              }
              value={
                view === 'mplus' ? (
                  bracketAvg ? <Pct value={bracketAvg.best} /> : '—'
                ) : rankings.data.bestPerformanceAverage != null ? (
                  <Pct value={rankings.data.bestPerformanceAverage} />
                ) : (
                  '—'
                )
              }
              sub={view === 'mplus' ? `per-dungeon best @ max key · ${metric}` : `metric: ${metric}`}
            />
            <Stat
              label="Median Average"
              help={
                view === 'mplus'
                  ? 'Mean of each dungeon\'s median parse at its max logged key level — typical performance rather than best-case.'
                  : 'medianPerformanceAverage from Warcraft Logs zone rankings — average of your median percentile per boss.'
              }
              value={
                view === 'mplus' ? (
                  bracketAvg ? <Pct value={bracketAvg.median} /> : '—'
                ) : rankings.data.medianPerformanceAverage != null ? (
                  <Pct value={rankings.data.medianPerformanceAverage} />
                ) : (
                  '—'
                )
              }
              sub={view === 'mplus' ? 'per-dungeon median @ max key' : 'across all encounters'}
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

          {view === 'mplus' ? (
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
              {timeline.isLoading ? (
                <Skeleton className="h-32" />
              ) : dungeonStats.length === 0 ? (
                <EmptyState
                  title="No logged dungeon runs"
                  hint="Parses only exist for runs someone uploaded to Warcraft Logs."
                />
              ) : (
                <table className="w-full">
                  <thead>
                    <tr className="text-left font-display text-[9.5px] font-semibold tracking-[0.16em] text-zinc-600 uppercase">
                      <th className="pb-2">Dungeon</th>
                      <th className="pb-2 text-right">Max Key</th>
                      <th className="pb-2 text-right">Best @ Max</th>
                      <th className="pb-2 text-right">Median @ Max</th>
                      <th className="pb-2 text-right">Consistency</th>
                      <th className="pb-2 text-right">Runs @ Max</th>
                    </tr>
                  </thead>
                  <tbody className="selectable text-[12.5px]">
                    {dungeonStats.map((d) => (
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
          ) : (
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
                      <th className="pb-2">Boss</th>
                      <th className="pb-2 text-right">Best</th>
                      <th className="pb-2 text-right">Median</th>
                      <th className="pb-2 text-right">Best {metrics.label}</th>
                      <th className="pb-2 text-right">Kills</th>
                      <th className="pb-2 text-right">Spec</th>
                    </tr>
                  </thead>
                  <tbody className="selectable text-[12.5px]">
                    {rankings.data.encounters.map((e) => (
                      <tr key={e.encounterId} className="border-t border-line/60">
                        <td className="py-2 text-zinc-300">{e.encounterName}</td>
                        <td className="py-2 text-right text-[13px]">
                          <Pct value={e.bestPercent} />
                        </td>
                        <td className="py-2 text-right text-[13px]">
                          <Pct value={e.medianPercent} />
                        </td>
                        <td className="py-2 text-right font-mono text-zinc-400">
                          {metric === 'playerscore' ? e.bestAmount.toFixed(0) : fmtAmount(e.bestAmount)}
                        </td>
                        <td className="py-2 text-right font-mono text-zinc-500">{e.totalKills}</td>
                        <td className="py-2 text-right text-[11.5px] text-zinc-500">{e.bestSpec ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
          )}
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
