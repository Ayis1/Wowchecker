export function fmtDuration(ms: number): string {
  const totalSec = Math.round(ms / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function fmtRelative(input: number | string | null): string {
  if (input == null) return '—'
  const t = typeof input === 'string' ? new Date(input).getTime() : input
  const diff = Date.now() - t
  const min = Math.floor(diff / 60_000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m ago`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  if (d < 14) return `${d}d ago`
  const w = Math.floor(d / 7)
  if (w < 9) return `${w}w ago`
  return new Date(t).toLocaleDateString()
}

export function fmtDate(input: number | string): string {
  const d = typeof input === 'string' ? new Date(input) : new Date(input)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function fmtDateTime(input: number | string): string {
  const d = typeof input === 'string' ? new Date(input) : new Date(input)
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

export const fmtPct = (v: number, digits = 0): string => `${(v * 100).toFixed(digits)}%`

/** Compact metric amounts: 1234567 → "1.23M", 45600 → "45.6K". */
export const fmtAmount = (v: number): string =>
  v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : v.toFixed(0)

export const capitalize = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s)
