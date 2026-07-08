import type { ReactNode } from 'react'
import type { ApiError } from '@shared/types'
import { ApiFailure } from '../api'

export function Card({
  children,
  className = '',
  title,
  aside
}: {
  children: ReactNode
  className?: string
  title?: string
  aside?: ReactNode
}): React.JSX.Element {
  return (
    <section
      className={`rounded-lg border border-line bg-ink-850/80 ${className}`}
    >
      {title !== undefined && (
        <header className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <h3 className="font-display text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase">
            {title}
          </h3>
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
  color
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  color?: string
}): React.JSX.Element {
  return (
    <div className="rounded-lg border border-line bg-ink-800 px-4 py-3">
      <div className="font-display text-[10px] font-medium tracking-[0.16em] text-zinc-500 uppercase">
        {label}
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

export function EmptyState({ title, hint }: { title: string; hint?: string }): React.JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-line-strong py-10 text-center">
      <p className="text-sm text-zinc-400">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-[11.5px] text-zinc-600">{hint}</p>}
    </div>
  )
}
