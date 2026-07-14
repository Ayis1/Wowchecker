import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { ApiError } from '@shared/types'
import { ApiFailure } from '../api'

/**
 * Pure-CSS hover tooltip: wraps any trigger and shows `tip` below it. One
 * bubble style for the whole app — "?" chips, tag badges, anything hoverable.
 */
export function HoverTip({
  tip,
  align = 'center',
  children
}: {
  tip: string
  align?: 'center' | 'right'
  children: ReactNode
}): React.JSX.Element {
  return (
    <span className="group/help relative inline-flex">
      {children}
      <span
        className={`pointer-events-none absolute top-full z-50 mt-1.5 w-72 rounded-md border border-line-strong bg-ink-850 p-2.5 text-left font-sans text-[12px] leading-relaxed font-normal tracking-normal normal-case text-zinc-300 normal-nums opacity-0 shadow-xl shadow-black/50 transition-opacity duration-100 group-hover/help:opacity-100 ${
          align === 'right' ? 'right-0' : 'left-1/2 -translate-x-1/2'
        }`}
      >
        {tip}
      </span>
    </span>
  )
}

/**
 * Hoverable "?" explaining how a value is fetched and processed. Keep `text`
 * to a couple of sentences.
 */
export function HelpTip({ text, align = 'center' }: { text: string; align?: 'center' | 'right' }): React.JSX.Element {
  return (
    <HoverTip tip={text} align={align}>
      {/* pb-px + leading-none optically center the glyph (it rendered too low
          with pt-px); tracking-normal kills inherited letter-spacing (Card
          titles use tracking-[0.14em], which adds phantom space after the "?"
          and shoves it left of center) */}
      <span className="flex h-3.5 w-3.5 cursor-help items-center justify-center rounded-full border border-line-strong pb-px font-sans text-[9px] font-medium leading-none tracking-normal text-zinc-500 transition-colors group-hover/help:border-gold-400/50 group-hover/help:text-gold-300">
        ?
      </span>
    </HoverTip>
  )
}

// ---------- sortable tables ----------

export type SortDir = 'asc' | 'desc'
export interface SortState<K extends string = string> {
  key: K
  dir: SortDir
}

/**
 * Header-click sorting for data tables. `accessors` maps a column key to the
 * sortable value of a row; null/undefined values always sort last. Clicking a
 * new column starts descending (best first); clicking again flips it.
 */
export function useTableSort<Row, K extends string>(
  rows: Row[],
  accessors: Record<K, (r: Row) => number | string | null | undefined>,
  initial: SortState<K> | null = null
): { sorted: Row[]; sort: SortState<K> | null; toggle: (key: K) => void } {
  const [sort, setSort] = useState<SortState<K> | null>(initial)
  const sorted = useMemo(() => {
    if (!sort) return rows
    const acc = accessors[sort.key]
    const mul = sort.dir === 'asc' ? 1 : -1
    return [...rows].sort((a, b) => {
      const va = acc(a)
      const vb = acc(b)
      if (va == null && vb == null) return 0
      if (va == null) return 1
      if (vb == null) return -1
      if (typeof va === 'string' || typeof vb === 'string')
        return String(va).localeCompare(String(vb)) * mul
      return (va - vb) * mul
    })
    // accessors is a fresh literal each render; sorting a screenful of rows is cheap
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sort])
  const toggle = (key: K): void =>
    setSort((s) => (s?.key === key ? { key, dir: s.dir === 'desc' ? 'asc' : 'desc' } : { key, dir: 'desc' }))
  return { sorted, sort, toggle }
}

/** Clickable table header cell wired to useTableSort. */
export function SortTh<K extends string>({
  label,
  k,
  sort,
  onSort,
  align = 'left',
  className = ''
}: {
  label: string
  k: K
  sort: SortState<K> | null
  onSort: (key: K) => void
  /** default left: values sit directly under the header text (incl. numbers) */
  align?: 'left' | 'center' | 'right'
  className?: string
}): React.JSX.Element {
  const active = sort?.key === k
  const alignCls = align === 'left' ? 'text-left' : align === 'center' ? 'text-center' : 'text-right'
  const justify = align === 'left' ? 'justify-start' : align === 'center' ? 'justify-center' : 'justify-end'
  const chevron =
    active && sort!.dir === 'asc' ? (
      <ChevronUp className="h-3 w-3 shrink-0 self-center" strokeWidth={2.5} />
    ) : (
      <ChevronDown
        className={`h-3 w-3 shrink-0 self-center ${active ? '' : 'opacity-0'}`}
        strokeWidth={2.5}
      />
    )
  return (
    <th className={`pb-1 ${alignCls} ${className}`}>
      {/* full-width button + padding: the whole header cell is the sort hitbox.
          For right-aligned columns the chevron goes BEFORE the label so the
          label's right edge stays flush with the column edge — matching the
          right-aligned values below it. (With the chevron trailing, it ate the
          rightmost slot and shoved every header label 16px left of its numbers,
          which read as "off-centered".) */}
      <button
        onClick={() => onSort(k)}
        title="Sort by this column"
        className={`flex w-full items-baseline gap-1 py-1.5 uppercase transition-colors ${justify} ${
          active ? 'text-gold-300' : 'hover:text-zinc-400'
        }`}
      >
        {align === 'right' ? (
          <>
            {chevron}
            {label}
          </>
        ) : (
          <>
            {label}
            {chevron}
          </>
        )}
      </button>
    </th>
  )
}

// ---------- skeletons that mirror the loaded layout ----------

// varied widths so placeholder lines resemble real labels/values instead of
// uniform bars (uniform bars read as "broken", varied ones read as "loading")
const SKEL_LABEL_W = ['w-20', 'w-16', 'w-24', 'w-14', 'w-20', 'w-16']
const SKEL_VALUE_W = ['w-14', 'w-10', 'w-16', 'w-12', 'w-9', 'w-14']
const SKEL_ROW_W = ['w-full', 'w-[92%]', 'w-[97%]', 'w-[85%]', 'w-[95%]', 'w-[89%]']

/** Skeleton for a row of Stat tiles — same grid the loaded stats use. */
export function StatRowSkeleton({ count }: { count: number }): React.JSX.Element {
  return (
    <div className="stat-skel" style={{ ['--cols' as string]: count } as React.CSSProperties}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-lg border border-line bg-ink-800 px-4 py-3">
          <Skeleton className={`h-2.5 ${SKEL_LABEL_W[i % SKEL_LABEL_W.length]}`} />
          <Skeleton className={`mt-2 h-6 ${SKEL_VALUE_W[i % SKEL_VALUE_W.length]}`} />
          <Skeleton className={`mt-1.5 h-2.5 ${SKEL_LABEL_W[(i + 2) % SKEL_LABEL_W.length]}`} />
        </div>
      ))}
    </div>
  )
}

/** Skeleton for a titled Card containing a table — header bar + row lines. */
export function TableCardSkeleton({
  rows = 6,
  className = ''
}: {
  rows?: number
  className?: string
}): React.JSX.Element {
  return (
    <section className={`rounded-lg border border-line bg-ink-850/80 ${className}`}>
      <header className="flex items-center border-b border-line px-4 py-2.5">
        <Skeleton className="h-3 w-48" />
      </header>
      <div className="space-y-2.5 p-4">
        <Skeleton className="h-2.5 w-full opacity-60" />
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} className={`h-4 ${SKEL_ROW_W[i % SKEL_ROW_W.length]}`} />
        ))}
      </div>
    </section>
  )
}

export function Card({
  children,
  className = '',
  title,
  aside,
  help
}: {
  children: ReactNode
  className?: string
  title?: string
  aside?: ReactNode
  /** "?" tooltip next to the title: how the card's data is fetched/processed */
  help?: string
}): React.JSX.Element {
  return (
    <section
      className={`rounded-lg border border-line bg-ink-850/80 ${className}`}
    >
      {title !== undefined && (
        <header className="flex items-center justify-between border-b border-line px-4 py-2.5">
          {/* h2: card titles sit directly under the view's h1 — sequential
              heading order is an accessibility/SEO audit requirement */}
          <h2 className="flex items-center gap-1.5 font-display text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase">
            {title}
            {help && <HelpTip text={help} />}
          </h2>
          {aside}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  )
}

export function Stat({
  label,
  value,
  sub,
  color,
  help
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  color?: string
  /** "?" tooltip next to the label: how the value is fetched/processed */
  help?: string
}): React.JSX.Element {
  return (
    <div className="rounded-lg border border-line bg-ink-800 px-4 py-3">
      <div className="flex items-center gap-1.5 font-display text-[10px] font-medium tracking-[0.16em] text-zinc-500 uppercase">
        {label}
        {help && <HelpTip text={help} />}
      </div>
      <div className="mt-1 font-mono text-xl font-semibold" style={color ? { color } : undefined}>
        {value}
      </div>
      {sub != null && <div className="mt-0.5 text-[11.5px] text-zinc-500">{sub}</div>}
    </div>
  )
}

export function Badge({
  children,
  tone = 'neutral'
}: {
  children: ReactNode
  tone?: 'good' | 'bad' | 'neutral' | 'gold'
}): React.JSX.Element {
  const tones = {
    good: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
    bad: 'bg-red-500/10 text-red-400 border-red-500/25',
    neutral: 'bg-white/5 text-zinc-400 border-line-strong',
    gold: 'bg-gold-400/10 text-gold-300 border-gold-400/30'
  }
  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-px font-mono text-[10.5px] font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  )
}

export function Skeleton({ className = '' }: { className?: string }): React.JSX.Element {
  return <div className={`skeleton ${className}`} />
}

const ERROR_HINTS: Record<ApiError['code'], string> = {
  NOT_FOUND: 'Check the spelling of the name and realm — Blizzard needs an exact match.',
  NO_LOGS: 'This player has no public Warcraft Logs data. Their logs may be private or absent.',
  RATE_LIMITED: 'Too many requests right now. Wait a few seconds and try again.',
  AUTH_FAILED: 'API credentials were rejected. Verify the values in your .env file.',
  NETWORK: 'Could not reach the server. Check your internet connection.',
  BAD_REQUEST: 'The service rejected this request.',
  UNKNOWN: 'Something unexpected happened.'
}

export function ErrorBox({
  error,
  compact = false
}: {
  error: unknown
  compact?: boolean
}): React.JSX.Element {
  const apiError: ApiError =
    error instanceof ApiFailure
      ? error.error
      : { code: 'UNKNOWN', message: error instanceof Error ? error.message : String(error), source: 'app' }
  return (
    <div
      className={`rounded-lg border border-red-500/25 bg-red-500/5 ${compact ? 'px-3 py-2' : 'px-4 py-3'}`}
    >
      <div className="flex items-center gap-2">
        <span className="font-display text-[10px] font-semibold tracking-[0.14em] text-red-400 uppercase">
          {apiError.source} · {apiError.code.replace('_', ' ')}
        </span>
      </div>
      <p className="mt-1 text-[12.5px] text-zinc-300">{apiError.message}</p>
      {!compact && <p className="mt-1 text-[11.5px] text-zinc-500">{ERROR_HINTS[apiError.code]}</p>}
    </div>
  )
}

/** Amber notice shown when WCL's rankings API is down but the player demonstrably has logged runs. */
export function WclOutageNotice({ className = '' }: { className?: string }): React.JSX.Element {
  return (
    <div
      className={`rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-2.5 text-[12.5px] leading-relaxed text-amber-300 ${className}`}
    >
      Warcraft Logs is not returning parse rankings right now (an upstream outage — this player
      has logged runs, so percentiles should exist). Previously viewed players keep their cached
      parses. The data recovers automatically; ↻ in the header retries immediately.
    </div>
  )
}

export function EmptyState({ title, hint }: { title: string; hint?: string }): React.JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-line-strong py-10 text-center">
      <p className="text-sm text-zinc-400">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-[12px] text-zinc-500">{hint}</p>}
    </div>
  )
}
