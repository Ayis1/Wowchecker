import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import type { RioSeasonScore, WclRankTimelinePoint } from '@shared/types'
import { parseColor, scoreColor } from '@shared/wow'
import type { WeekBucket } from '@shared/analysis/trends'
import { rollingMean } from '@shared/analysis/trends'
import { fmtDate } from '../format'

const SURFACE = '#121216'
const GRID = 'rgba(255,255,255,0.05)'
const AXIS_INK = '#63636b'

const tooltipWrapStyle: React.CSSProperties = {
  background: '#1d1d23',
  border: '1px solid rgba(255,255,255,0.13)',
  borderRadius: 8,
  padding: '8px 10px',
  fontSize: 11.5,
  boxShadow: '0 8px 24px rgba(0,0,0,0.5)'
}

const axisProps = {
  stroke: 'transparent',
  tick: { fill: AXIS_INK, fontSize: 10.5 },
  tickLine: false as const,
  axisLine: false as const
}

/** Individual parse percents over time + rolling average line. */
export function ParseTimelineChart({
  points,
  metricLabel
}: {
  points: WclRankTimelinePoint[]
  metricLabel: string
}): React.JSX.Element {
  const data = points.map((p) => ({ x: p.startTime, y: p.rankPercent, name: p.encounterName, spec: p.spec }))
  const avg = rollingMean(
    data.map((d) => ({ x: d.x, y: d.y })),
    Math.max(5, Math.floor(data.length / 12))
  )
  const merged = data.map((d, i) => ({ ...d, avg: avg[i].y }))
  return (
    <ResponsiveContainer width="100%" height={260}>
      <ComposedChart data={merged} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis
          {...axisProps}
          dataKey="x"
          type="number"
          scale="time"
          domain={['dataMin', 'dataMax']}
          tickFormatter={(t: number) => fmtDate(t)}
          minTickGap={48}
        />
        <YAxis {...axisProps} domain={[0, 100]} ticks={[0, 25, 50, 75, 95, 100]} />
        <Tooltip
          contentStyle={tooltipWrapStyle}
          labelStyle={{ color: '#9a9aa3', marginBottom: 4 }}
          itemStyle={{ color: '#e7e7ea', padding: 0 }}
          labelFormatter={(t) => fmtDate(Number(t))}
          formatter={(value, key, item) => {
            if (key === 'avg') return [`${Number(value).toFixed(1)}`, 'rolling avg']
            const payload = item?.payload as { name?: string } | undefined
            return [`${Number(value).toFixed(0)} — ${payload?.name ?? ''}`, metricLabel]
          }}
        />
        <Scatter dataKey="y" isAnimationActive={false} shape={(props: { cx?: number; cy?: number; payload?: { y: number } }) => (
          <circle
            cx={props.cx}
            cy={props.cy}
            r={2.4}
            fill={parseColor(props.payload?.y ?? 0)}
            fillOpacity={0.55}
          />
        )} />
        <Line
          dataKey="avg"
          dot={false}
          stroke="#d4d4d8"
          strokeWidth={2}
          isAnimationActive={false}
          type="monotone"
        />
      </ComposedChart>
    </ResponsiveContainer>
  )
}

/** Stacked timed/depleted keys per week. Status colors + legend labels. */
export function WeeklyKeysChart({ buckets }: { buckets: WeekBucket[] }): React.JSX.Element {
  const data = buckets.map((b) => ({ ...b, label: fmtDate(b.weekStart) }))
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -22 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis {...axisProps} dataKey="label" />
        <YAxis {...axisProps} allowDecimals={false} />
        <Tooltip
          cursor={{ fill: 'rgba(255,255,255,0.04)' }}
          contentStyle={tooltipWrapStyle}
          labelStyle={{ color: '#9a9aa3', marginBottom: 4 }}
          itemStyle={{ padding: 0 }}
        />
        <Bar dataKey="timed" name="Timed" stackId="k" fill="#34d399" stroke={SURFACE} strokeWidth={2} isAnimationActive={false} />
        <Bar
          dataKey="depleted"
          name="Depleted"
          stackId="k"
          fill="#f87171"
          stroke={SURFACE}
          strokeWidth={2}
          radius={[3, 3, 0, 0]}
          isAnimationActive={false}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Season-over-season M+ score. */
export function SeasonScoreChart({ seasons }: { seasons: RioSeasonScore[] }): React.JSX.Element {
  const data = [...seasons]
    .reverse()
    .filter((s) => s.scores.all > 0)
    .map((s) => ({
      name: s.season.replace(/^season-/, '').replace(/-/g, ' ').toUpperCase(),
      score: Math.round(s.scores.all)
    }))
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 16, right: 8, bottom: 0, left: -18 }} barCategoryGap="30%">
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis {...axisProps} dataKey="name" />
        <YAxis {...axisProps} />
        <Tooltip
          cursor={{ fill: 'rgba(255,255,255,0.04)' }}
          contentStyle={tooltipWrapStyle}
          labelStyle={{ color: '#9a9aa3', marginBottom: 4 }}
          itemStyle={{ padding: 0 }}
        />
        <Bar dataKey="score" name="Score" radius={[3, 3, 0, 0]} isAnimationActive={false} label={{ position: 'top', fill: '#9a9aa3', fontSize: 10.5 }}>
          {data.map((d) => (
            <Cell key={d.name} fill={scoreColor(d.score)} fillOpacity={0.85} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
