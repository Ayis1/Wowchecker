import { useMemo } from 'react'
import type { CharacterKey, RioRun, WclRankTimelinePoint } from '@shared/types'
import { parseColorText, scoreColor } from '@shared/wow'
import { isTimed } from '@shared/analysis/reliability'
import { levelParseStats } from '@shared/analysis/dungeons'
import { fmtDuration, fmtPct, fmtRelative } from '../../format'
import { useAnalysis } from '../../hooks/useAnalysis'
import { Badge, Card, EmptyState, ErrorBox, Skeleton, Stat } from '../ui'

function RunBadge({ run }: { run: RioRun }): React.JSX.Element {
  if (isTimed(run)) return <Badge tone="good">+{run.numKeystoneUpgrades} timed</Badge>
  return <Badge tone="bad">depleted</Badge>
}

const normName = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '')

export function MythicPlusTab({ charKey }: { charKey: CharacterKey }): React.JSX.Element {
  const { rio, timeline, abandon, reliability } = useAnalysis(charKey)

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

  if (rio.isLoading)
    return (
      <div className="grid grid-cols-4 gap-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    )
  if (rio.isError) return <ErrorBox error={rio.error} />
  if (!rio.data) return <EmptyState title="No Mythic+ data" />

  const p = rio.data
  const score = p.scoresBySeason[0]?.scores.all ?? 0
  const weekly = p.weeklyHighestRuns.length
  const prevWeekly = p.previousWeeklyHighestRuns.length

  // Best per dungeon: primary bestRuns list already holds best per dungeon
  const bestByDungeon = [...p.bestRuns].sort((a, b) => b.mythicLevel - a.mythicLevel)

  return (
    <div className="space-y-3">
      {/* headline stats */}
      <div className="rise rise-1 grid grid-cols-5 gap-3">
        <Stat
          label="Season Score"
          value={Math.round(score)}
          color={scoreColor(score)}
          sub={
            p.scoresBySeason[1] && p.scoresBySeason[1].scores.all > 0
              ? `prev season: ${Math.round(p.scoresBySeason[1].scores.all)}`
              : undefined
          }
        />
        <Stat
          label="Highest Timed"
          value={reliability?.highestTimedLevel ? `+${reliability.highestTimedLevel}` : '—'}
          sub="within timer"
        />
        <Stat
          label="Keys This Week"
          value={weekly}
          sub={`last week: ${prevWeekly}`}
        />
        <Stat
          label="Abandon Rate"
          value={abandon ? fmtPct(abandon.abandonRate) : '—'}
          color={
            abandon
              ? abandon.abandonRate <= 0.1
                ? '#34d399'
                : abandon.abandonRate <= 0.25
                  ? '#e8b64a'
                  : '#f87171'
              : undefined
          }
          sub={abandon ? `${abandon.abandoned}/${abandon.totalRuns} logged keys` : 'needs logged runs'}
        />
        <Stat
          label="Avg Key Level"
          value={reliability ? reliability.averageKeyLevel.toFixed(1) : '—'}
          sub={reliability ? `last run ${fmtRelative(reliability.lastRunAt)}` : undefined}
        />
      </div>

      {/* per-dungeon scouting table: raider.io best runs joined to WCL parses */}
      <Card
        title="Per-Dungeon Scouting Table"
        className="rise rise-2"
        aside={
          <span className="text-[10.5px] text-zinc-600">
            parses from Warcraft Logs at the best-run key level · consistency = avg within 2 levels
          </span>
        }
      >
        {bestByDungeon.length === 0 ? (
          <EmptyState title="No runs recorded this season" />
        ) : (
          <table className="w-full">
            <thead>
              <tr className="text-left font-display text-[9.5px] font-semibold tracking-[0.16em] text-zinc-600 uppercase">
                <th className="pb-2">Dungeon</th>
                <th className="pb-2 text-right">Best Key</th>
                <th className="pb-2 text-center">Result</th>
                <th className="pb-2 text-right">Time</th>
                <th className="pb-2 text-right">Best Parse</th>
                <th className="pb-2 text-right">Median Parse</th>
                <th className="pb-2 text-right">Consistency</th>
              </tr>
            </thead>
            <tbody className="text-[12.5px]">
              {bestByDungeon.map((run) => {
                const pts = parsesByDungeon.get(normName(run.dungeon))
                let stats = pts ? levelParseStats(pts, run.mythicLevel) : null
                if (!stats && pts?.length) {
                  stats = levelParseStats(pts, Math.max(...pts.map((p) => p.keystoneLevel!)))
                }
                const offLevel = stats != null && stats.level !== run.mythicLevel
                const pct = (v: number): React.JSX.Element => (
                  <span className="font-mono font-semibold" style={{ color: parseColorText(v) }}>
                    {v >= 99.95 ? '100' : v.toFixed(0)}
                  </span>
                )
                return (
                  <tr key={run.dungeon} className="border-t border-line/60">
                    <td className="py-2 text-zinc-300">{run.dungeon}</td>
                    <td
                      className="py-2 text-right font-display text-[15px] font-bold"
                      style={{ color: isTimed(run) ? scoreColor(score) : '#71717a' }}
                    >
                      +{run.mythicLevel}
                    </td>
                    <td className="py-2 text-center">
                      <RunBadge run={run} />
                    </td>
                    <td className="py-2 text-right font-mono text-[11.5px] text-zinc-500">
                      {fmtDuration(run.clearTimeMs)} / {fmtDuration(run.parTimeMs)}
                    </td>
                    <td className="py-2 text-right">
                      {stats ? pct(stats.best) : <span className="text-zinc-600">—</span>}
                      {offLevel && <span className="ml-1 text-[10px] text-zinc-600">@+{stats!.level}</span>}
                    </td>
                    <td className="py-2 text-right">
                      {stats ? pct(stats.median) : <span className="text-zinc-600">—</span>}
                    </td>
                    <td className="py-2 text-right">
                      {stats ? pct(stats.consistency) : <span className="text-zinc-600">—</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>

      <div className="grid grid-cols-5 gap-3">
        {/* recent runs */}
        <Card title="Recent Runs" className="rise rise-3 col-span-3">
          {p.recentRuns.length === 0 ? (
            <EmptyState title="No recent runs visible" />
          ) : (
            <table className="w-full">
              <thead>
                <tr className="text-left font-display text-[9.5px] font-semibold tracking-[0.16em] text-zinc-600 uppercase">
                  <th className="pb-2">Dungeon</th>
                  <th className="pb-2 text-right">Key</th>
                  <th className="pb-2 text-center">Result</th>
                  <th className="pb-2 text-right">Time</th>
                  <th className="pb-2 text-right">Score</th>
                  <th className="pb-2 text-right">When</th>
                </tr>
              </thead>
              <tbody className="text-[12.5px]">
                {p.recentRuns.map((run, i) => (
                  <tr key={i} className="border-t border-line/60">
                    <td className="py-1.5 text-zinc-300">{run.dungeon}</td>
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
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        {/* abandoned runs */}
        <Card
          title="Abandoned Runs"
          className="rise rise-4 col-span-2"
          aside={
            abandon && (
              <span className="font-mono text-[10px] text-zinc-600">
                n={abandon.totalRuns} logged
              </span>
            )
          }
        >
          {!abandon ? (
            <EmptyState
              title="No logged keys found"
              hint="Abandonment can only be measured for runs uploaded to Warcraft Logs."
            />
          ) : (
            <div className="space-y-3">
              <div>
                <div className="mb-1 flex justify-between text-[11.5px]">
                  <span className="text-zinc-400">Finished vs abandoned</span>
                  <span className="font-mono text-zinc-300">
                    {abandon.completed} finished · {abandon.abandoned} abandoned
                  </span>
                </div>
                <div className="flex h-2 overflow-hidden rounded-full bg-white/5">
                  <div
                    className="bg-emerald-400/80"
                    style={{ width: `${(1 - abandon.abandonRate) * 100}%` }}
                  />
                  <div
                    className="bg-red-400/60"
                    style={{ width: `${abandon.abandonRate * 100}%` }}
                  />
                </div>
              </div>
              <div className="space-y-1">
                {abandon.byLevel.slice(0, 5).map((lv) => (
                  <div key={lv.level} className="flex items-center gap-2 text-[11.5px]">
                    <span className="w-9 shrink-0 font-mono text-zinc-400">+{lv.level}</span>
                    <div className="flex h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/5">
                      <div
                        className="bg-red-400/70"
                        style={{ width: `${(lv.abandoned / lv.total) * 100}%` }}
                      />
                    </div>
                    <span className="w-24 shrink-0 text-right font-mono text-[10.5px] text-zinc-500">
                      {lv.abandoned}/{lv.total} abandoned
                    </span>
                  </div>
                ))}
              </div>
              {abandon.lastAbandonedAt && (
                <div className="text-[11.5px] text-zinc-500">
                  Last abandoned key {fmtRelative(abandon.lastAbandonedAt)}
                </div>
              )}
              <p className="text-[10.5px] leading-relaxed text-zinc-600">
                A key counts as abandoned when its Warcraft Logs report never reaches a completion
                for that dungeon and level. Only logged runs can be judged — unlogged keys are
                invisible, and a log cut short looks identical to a group giving up.
              </p>
            </div>
          )}
        </Card>
      </div>

    </div>
  )
}
