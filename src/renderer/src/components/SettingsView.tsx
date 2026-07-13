import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { RankingWeights, WclRateLimit } from '@shared/types'
import { DEFAULT_WEIGHTS } from '@shared/types'
import { FACTOR_LABELS } from '@shared/analysis/ranking'
import { api } from '../api'
import { useWeights } from '../hooks/queries'
import { Button } from './kit'
import { Card, ErrorBox, HelpTip, Skeleton } from './ui'

/**
 * App-level settings. Ranking weights live here (not on individual profiles) —
 * they apply to every profile and to applicant ranking alike.
 */
export function SettingsView(): React.JSX.Element {
  const { weights, saveWeights } = useWeights()
  const [draft, setDraft] = useState<RankingWeights | null>(null)
  // numbers-first UX: weights render as plain numbers; exactly one factor at a
  // time expands into a slider (click its row to edit, click again to close)
  const [editing, setEditing] = useState<keyof RankingWeights | null>(null)

  useEffect(() => {
    if (weights) setDraft(weights)
  }, [weights])

  const dirty = draft && weights && JSON.stringify(draft) !== JSON.stringify(weights)

  return (
    <div className="space-y-4 py-5">
      <Card
        title="Ranking Weights"
        className="rise rise-1"
        aside={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setDraft(DEFAULT_WEIGHTS)}>
              Reset defaults
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => draft && saveWeights(draft)}
              disabled={!dirty}
            >
              Save
            </Button>
          </div>
        }
      >
        {!draft ? (
          <Skeleton className="h-24" />
        ) : (
          <div className="grid grid-cols-1 gap-x-6 gap-y-1 md:grid-cols-2">
            {/* FACTOR_LABELS (not DEFAULT_WEIGHTS) so flag-disabled factors
                (abandonRate WIP) don't render an orphan slider */}
            {(Object.keys(FACTOR_LABELS) as (keyof RankingWeights)[]).map((key) => {
              const active = editing === key
              return (
                <div key={key} className="text-[12px]">
                  <button
                    onClick={() => setEditing(active ? null : key)}
                    title={active ? 'Close the slider' : 'Click to adjust this weight'}
                    className={`flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-left transition-colors ${
                      active
                        ? 'border-gold-400/40 bg-gold-400/5'
                        : 'border-transparent hover:border-line-strong hover:bg-white/[0.02]'
                    }`}
                  >
                    <span className="text-zinc-400">{FACTOR_LABELS[key]}</span>
                    <span
                      className={`font-mono text-[12.5px] font-semibold ${
                        active ? 'text-gold-300' : 'text-zinc-300'
                      }`}
                    >
                      {draft[key]}
                    </span>
                  </button>
                  {active && (
                    <div className="pop px-2.5 pt-1.5 pb-1">
                      <input
                        type="range"
                        min={0}
                        max={40}
                        autoFocus
                        value={draft[key]}
                        onChange={(e) => setDraft({ ...draft, [key]: Number(e.target.value) })}
                        className="h-1 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-[#e8b64a]"
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
        <p className="mt-3 text-[12px] text-zinc-600">
          Click a factor to adjust its weight. Weights apply to every profile and to applicant
          ranking. Factors without data are skipped and the remaining weights renormalized — see
          any profile&apos;s Statistics tab for the resulting breakdown.
        </p>
      </Card>

      <ApiUsageCard />
      <DataCacheCard />
    </div>
  )
}

/** Local API-cache footprint + a clear button (favorites/comments untouched). */
function DataCacheCard(): React.JSX.Element {
  const qc = useQueryClient()
  const stats = useQuery({ queryKey: ['cacheStats'], queryFn: api.getCacheStats })
  const [cleared, setCleared] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  // full-DB reset: confirm button is locked behind a live 5s countdown
  const [resetOpen, setResetOpen] = useState(false)
  const [countdown, setCountdown] = useState(5)
  const [resetDone, setResetDone] = useState(false)

  useEffect(() => {
    if (!resetOpen || countdown <= 0) return
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [resetOpen, countdown])

  const openReset = (): void => {
    setResetOpen(true)
    setCountdown(5)
    setResetDone(false)
  }

  const doReset = async (): Promise<void> => {
    setBusy(true)
    try {
      await api.resetDatabase()
      qc.invalidateQueries()
      setResetOpen(false)
      setResetDone(true)
    } finally {
      setBusy(false)
    }
  }

  const clear = async (): Promise<void> => {
    setBusy(true)
    try {
      const n = await api.clearCache()
      setCleared(n)
      // renderer-side query cache would otherwise keep serving the old data
      qc.invalidateQueries()
    } finally {
      setBusy(false)
    }
  }

  const fmtBytes = (b: number): string =>
    b >= 1_048_576 ? `${(b / 1_048_576).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`

  return (
    <Card
      title="Data & Cache"
      className="rise rise-4"
      aside={
        <Button variant="danger" size="sm" onClick={clear} disabled={busy}>
          {busy ? 'Clearing…' : 'Clear cached API data'}
        </Button>
      }
    >
      <div className="flex items-center gap-1.5 text-[12px] text-zinc-400">
        <span>
          {stats.data
            ? `${stats.data.rows} cached API responses · ${fmtBytes(stats.data.bytes)} on disk`
            : 'Reading cache…'}
        </span>
        <HelpTip text="Every Blizzard / Raider.IO / Warcraft Logs response is cached locally with a TTL so repeat scouting is instant and cheap. Clearing forces fresh fetches on the next profile open — favorites, comments, blacklist and settings are never touched." />
      </div>
      {cleared != null && (
        <p className="mt-2 text-[11px] text-emerald-400">
          Cleared {cleared} cached responses — profiles refetch fresh data on next open.
        </p>
      )}
      <p className="mt-3 text-[12px] leading-relaxed text-zinc-600">
        Clearing is useful after an upstream outage (stale empty snapshots heal immediately) or
        when a profile looks obviously wrong. Day-to-day you never need it — TTLs and the
        per-player ↻ button handle freshness.
      </p>

      {/* danger zone: full wipe incl. comments/favorites/blacklist/settings */}
      <div className="mt-4 border-t border-line pt-3">
        {!resetOpen ? (
          <div className="flex items-center justify-between gap-3">
            <span className="text-[12px] text-zinc-500">
              Reset database — wipes EVERYTHING: cache, comments, favorites, blacklist and
              settings. Mainly for a hosted deployment that needs a clean slate.
            </span>
            <Button variant="danger" size="sm" onClick={openReset} disabled={busy}>
              Reset database
            </Button>
          </div>
        ) : (
          <div className="pop flex items-center justify-between gap-3 rounded-md border border-red-500/30 bg-red-500/5 px-3 py-2">
            <span className="text-[12px] text-red-300">
              This deletes comments, favorites, blacklist and settings permanently. Sure?
            </span>
            <div className="flex shrink-0 items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setResetOpen(false)}>
                Cancel
              </Button>
              <button
                onClick={doReset}
                disabled={countdown > 0 || busy}
                className="rounded border border-red-500/50 bg-red-500/15 px-2.5 py-1 font-display text-[10px] font-bold tracking-[0.12em] text-red-300 uppercase transition-colors disabled:cursor-not-allowed disabled:border-line-strong disabled:bg-ink-800 disabled:text-zinc-600"
              >
                {countdown > 0 ? `Confirm in ${countdown}…` : busy ? 'Wiping…' : 'Confirm wipe'}
              </button>
            </div>
          </div>
        )}
        {resetDone && (
          <p className="mt-2 text-[11px] text-emerald-400">
            Database reset — the app is back to a clean slate.
          </p>
        )}
      </div>
    </Card>
  )
}

/** On-demand API quota check. Only Warcraft Logs exposes a usage query. */
function ApiUsageCard(): React.JSX.Element {
  const [state, setState] = useState<
    | { phase: 'idle' }
    | { phase: 'loading' }
    | { phase: 'done'; data: WclRateLimit; at: number }
    | { phase: 'error'; error: unknown }
  >({ phase: 'idle' })

  const check = async (): Promise<void> => {
    setState({ phase: 'loading' })
    try {
      const data = await api.getWclRateLimit()
      setState({ phase: 'done', data, at: Date.now() })
    } catch (error) {
      setState({ phase: 'error', error })
    }
  }

  const fmtReset = (sec: number): string => {
    const m = Math.ceil(sec / 60)
    return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`
  }

  return (
    <Card
      title="API Usage"
      className="rise rise-3"
      aside={
        <Button variant="primary" size="sm" onClick={check} disabled={state.phase === 'loading'}>
          {state.phase === 'loading' ? 'Checking…' : 'Check now'}
        </Button>
      }
    >
      <div className="space-y-3">
        <div>
          <div className="mb-1 flex items-baseline justify-between text-[12px]">
            <span className="flex items-center gap-1.5 text-zinc-300">
              Warcraft Logs
              <HelpTip text="Live quota from the WCL GraphQL rateLimitData query. Every request costs points based on complexity; the budget resets hourly." />
            </span>
            {state.phase === 'done' && (
              <span className="font-mono text-[11px] text-zinc-400">
                {Math.round(state.data.pointsSpentThisHour)} / {state.data.limitPerHour} points ·
                resets in {fmtReset(state.data.pointsResetIn)}
              </span>
            )}
            {state.phase === 'idle' && (
              <span className="text-[11px] text-zinc-600">not checked yet</span>
            )}
          </div>
          {state.phase === 'done' && (
            <div className="flex h-2 overflow-hidden rounded-full bg-white/5">
              <div
                className={
                  state.data.pointsSpentThisHour / state.data.limitPerHour > 0.8
                    ? 'bg-red-400/80'
                    : state.data.pointsSpentThisHour / state.data.limitPerHour > 0.5
                      ? 'bg-gold-400/80'
                      : 'bg-emerald-400/80'
                }
                style={{
                  width: `${Math.min(100, (state.data.pointsSpentThisHour / state.data.limitPerHour) * 100)}%`
                }}
              />
            </div>
          )}
          {state.phase === 'error' && <ErrorBox error={state.error} compact />}
        </div>
        <p className="text-[12px] leading-relaxed text-zinc-600">
          Blizzard and Raider.IO don&apos;t offer a usage-query endpoint. Blizzard allows ~36,000
          requests/hour per client and answers 429 when exceeded; Raider.IO applies dynamic
          per-IP limits, also via 429. Both are far above what this app generates — Warcraft
          Logs&apos; point budget is the one that can realistically run out.
        </p>
      </div>
    </Card>
  )
}
