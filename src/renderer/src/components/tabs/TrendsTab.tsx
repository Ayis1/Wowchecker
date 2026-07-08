import { useMemo, useState } from 'react'
import type { CharacterKey } from '@shared/types'
import { parseColorText } from '@shared/wow'
import { parseTrend, weeklyBuckets } from '@shared/analysis/trends'
import { fmtRelative } from '../../format'
import { useAnalysis } from '../../hooks/useAnalysis'
import { ParseTimelineChart, SeasonScoreChart, WeeklyKeysChart } from '../charts'
import { Card, EmptyState, ErrorBox, Skeleton, Stat } from '../ui'

const TIMEFRAMES = [
  ['2w', '2 weeks', 14],
  ['1m', '1 month', 30],
  ['season', 'Season', null],
  ['all', 'All', null]
] as const
type Timeframe = (typeof TIMEFRAMES)[number][0]

const MIN_LEVELS = [null, 10, 15, 20] as const

function ChipGroup<T>({
  options,
  value,
  onChange
}: {
  options: { key: string; label: string; value: T }[]
  value: T
  onChange: (v: T) => void
}): React.JSX.Element {
  return (
    <div className="flex gap-1 rounded-lg border border-line bg-ink-850 p-1">
      {options.map((o) => (
        <button
          key={o.key}
          onClick={() => onChange(o.value)}
          className={`rounded-md px-2.5 py-1 font-display text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
            value === o.value ? 'bg-gold-400/15 text-gold-300' : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function TrendsTab({ charKey }: { charKey: CharacterKey }): React.JSX.Element {
  const { rio, timeline, metrics, visibleRuns, reliability } = useAnalysis(charKey)

  const [frame, setFrame] = useState<Timeframe>('season')
  const [minLevel, setMinLevel] = useState<number | null>(null)

  const cutoffDays = TIMEFRAMES.find(([k]) => k === frame)![2]
  const cutoff = cutoffDays != null ? Date.now() - cutoffDays * 86_400_000 : null

  const filteredPoints = useMemo(
    () =>
      (timeline.data ?? []).filter(
        (p) =>
          (cutoff == null || p.startTime >= cutoff) &&
          (minLevel == null || (p.keystoneLevel != null && p.keystoneLevel >= minLevel))
      ),
    [timeline.data, cutoff, minLevel]
  )
  const filteredRuns = useMemo(
    () =>
      visibleRuns.filter(
        (r) =>
          (cutoff == null || new Date(r.completedAt).getTime() >= cutoff) &&
          (minLevel == null || r.mythicLevel >= minLevel)
      ),
    [visibleRuns, cutoff, minLevel]
  )

  const weeks = frame === '2w' ? 2 : frame === '1m' ? 5 : frame === 'season' ? 10 : 26
  const buckets = useMemo(() => weeklyBuckets(filteredRuns, weeks), [filteredRuns, weeks])
  const filtered = cutoff != null || minLevel != null

  // summary cards follow the SAME filters as the charts — never season-wide
  // numbers next to a filtered chart
  const trend = useMemo(() => parseTrend(filteredPoints), [filteredPoints])

  const inactive =
    reliability?.lastRunAt != null &&
    Date.now() - new Date(reliability.lastRunAt).getTime() > 14 * 86_400_000

  return (
    <div className="space-y-3">
      {inactive && (
        <div className="rise rise-1 rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-2.5 text-[12.5px] text-amber-300">
          This player has not completed a visible Mythic+ run in over two weeks.
        </div>
      )}

      {/* filter chips — instant, apply to the charts below */}
      <div className="rise rise-1 flex items-center gap-3">
        <ChipGroup
          options={TIMEFRAMES.map(([key, label]) => ({ key, label, value: key as Timeframe }))}
          value={frame}
          onChange={setFrame}
        />
        <ChipGroup
          options={MIN_LEVELS.map((lv) => ({
            key: String(lv),
            label: lv == null ? 'All keys' : `${lv}+`,
            value: lv as number | null
          }))}
          value={minLevel}
          onChange={setMinLevel}
        />
        {filtered && (
          <span className="text-[11px] text-zinc-600">
            {filteredPoints.length} parses · {filteredRuns.length} runs in filter
          </span>
        )}
      </div>

      <div className="rise rise-1 grid grid-cols-4 gap-3">
        <Stat
          label="Parse Trend"
          help="Warcraft Logs parses (percentile vs the same key level) split into earlier two-thirds and recent third; the delta is recent average minus earlier average. Follows the filters above."
          value={
            trend ? (
              <span className={trend.delta >= 3 ? 'text-emerald-400' : trend.delta <= -3 ? 'text-red-400' : 'text-zinc-300'}>
                {trend.delta >= 0 ? '+' : ''}
                {trend.delta.toFixed(1)}
              </span>
            ) : (
              '—'
            )
          }
          sub={trend || !filtered ? 'recent vs earlier percentile' : 'needs 4+ runs in filter'}
        />
        <Stat
          label="Average Parse"
          help="Mean of every logged Warcraft Logs parse in the current filter. Each parse is the percentile among players who ran the dungeon at the SAME key level, as on the WCL character page."
          value={
            trend ? (
              <span style={{ color: parseColorText(trend.overallAvg) }}>{trend.overallAvg.toFixed(0)}</span>
            ) : (
              '—'
            )
          }
          sub={
            trend
              ? `${trend.count} logged fights${filtered ? ' in filter' : ''}`
              : filtered
                ? 'needs 4+ runs in filter'
                : 'no logged fights'
          }
        />
        <Stat
          label="Consistency"
          help="Standard deviation of the filtered parses — how much performance swings run to run. Lower is steadier."
          value={trend ? `±${trend.consistency.toFixed(1)}` : '—'}
          sub="std deviation (lower = steadier)"
        />
        <Stat
          label="Last Logged"
          help="Start time of the most recent fight in the filtered Warcraft Logs history. Unlogged keys are invisible here."
          value={trend?.lastLoggedAt ? fmtRelative(trend.lastLoggedAt) : '—'}
          sub="most recent WCL upload"
        />
      </div>

      <Card
        title={`${metrics.label} Parse Percentile Over Time — Mythic+`}
        className="rise rise-2"
        aside={<span className="text-[10.5px] text-zinc-600">dots: individual runs · line: rolling average</span>}
      >
        {timeline.isLoading ? (
          <Skeleton className="h-[260px]" />
        ) : timeline.isError ? (
          <ErrorBox error={timeline.error} compact />
        ) : filteredPoints.length < 4 ? (
          <EmptyState
            title={
              filtered && (timeline.data?.length ?? 0) >= 4
                ? 'Not enough runs match the filters'
                : 'Not enough logged runs to draw a trend'
            }
            hint={
              filtered && (timeline.data?.length ?? 0) >= 4
                ? 'Widen the timeframe or lower the key-level filter.'
                : 'Parse history requires runs uploaded to Warcraft Logs.'
            }
          />
        ) : (
          <ParseTimelineChart points={filteredPoints} metricLabel={metrics.label} />
        )}
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Card
          title="Keys Per Week"
          className="rise rise-3"
          aside={
            <span className="flex items-center gap-3 text-[10.5px] text-zinc-500">
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-sm bg-emerald-400" /> timed
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-sm bg-red-400" /> depleted
              </span>
            </span>
          }
        >
          {filteredRuns.length === 0 ? (
            <EmptyState title={filtered ? 'No runs match the filters' : 'No visible runs'} />
          ) : (
            <>
              <WeeklyKeysChart buckets={buckets} />
              <p className="mt-2 text-[10.5px] text-zinc-600">
                Counts only the runs exposed by the Raider.IO public API — real weekly totals may be higher.
              </p>
            </>
          )}
        </Card>

        <Card title="Season Score Progression" className="rise rise-4">
          {rio.data && rio.data.scoresBySeason.filter((s) => s.scores.all > 0).length >= 1 ? (
            <SeasonScoreChart seasons={rio.data.scoresBySeason} />
          ) : (
            <EmptyState title="No prior season scores" />
          )}
        </Card>
      </div>
    </div>
  )
}
