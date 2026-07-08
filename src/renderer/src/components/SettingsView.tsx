import { useEffect, useState } from 'react'
import type { RankingWeights, ScoreRange, WclRateLimit } from '@shared/types'
import { DEFAULT_SCORE_RANGE, DEFAULT_WEIGHTS } from '@shared/types'
import { FACTOR_LABELS } from '@shared/analysis/ranking'
import { api } from '../api'
import { useScoreRange, useWeights } from '../hooks/queries'
import { Button, Input } from './kit'
import { Card, ErrorBox, HelpTip, Skeleton } from './ui'

/**
 * App-level settings. Ranking weights live here (not on individual profiles) —
 * they apply to every profile and to applicant ranking alike.
 */
export function SettingsView(): React.JSX.Element {
  const { weights, saveWeights } = useWeights()
  const [draft, setDraft] = useState<RankingWeights | null>(null)

  useEffect(() => {
    if (weights) setDraft(weights)
  }, [weights])

  const dirty = draft && weights && JSON.stringify(draft) !== JSON.stringify(weights)

  return (
    <div className="space-y-4 p-5">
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
          <div className="grid grid-cols-2 gap-x-8 gap-y-3">
            {(Object.keys(DEFAULT_WEIGHTS) as (keyof RankingWeights)[]).map((key) => (
              <label key={key} className="flex items-center gap-3 text-[12px]">
                <span className="w-40 shrink-0 text-zinc-400">{FACTOR_LABELS[key]}</span>
                <input
                  type="range"
                  min={0}
                  max={40}
                  value={draft[key]}
                  onChange={(e) => setDraft({ ...draft, [key]: Number(e.target.value) })}
                  className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-white/10 accent-[#e8b64a]"
                />
                <span className="w-6 text-right font-mono text-[11px] text-zinc-400">
                  {draft[key]}
                </span>
              </label>
            ))}
          </div>
        )}
        <p className="mt-3 text-[10.5px] text-zinc-600">
          Weights apply to every profile and to applicant ranking. Factors without data are
          skipped and the remaining weights renormalized — see any profile&apos;s Statistics tab
          for the resulting breakdown.
        </p>
      </Card>

      <ScoreRangeCard />
      <ApiUsageCard />
    </div>
  )
}

/** M+ score consideration range: below min scores 0, above max scores 100. */
function ScoreRangeCard(): React.JSX.Element {
  const { scoreRange, saveScoreRange } = useScoreRange()
  const [draft, setDraft] = useState<ScoreRange | null>(null)

  useEffect(() => {
    if (scoreRange) setDraft(scoreRange)
  }, [scoreRange])

  const valid = draft != null && draft.max > draft.min && draft.min >= 0
  const dirty =
    draft && scoreRange && (draft.min !== scoreRange.min || draft.max !== scoreRange.max)

  const num = (v: string): number => {
    const n = Number(v)
    return Number.isFinite(n) ? Math.round(n) : 0
  }

  return (
    <Card
      title="M+ Score Range"
      className="rise rise-2"
      aside={
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setDraft(DEFAULT_SCORE_RANGE)}>
            Reset default
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => draft && valid && saveScoreRange(draft)}
            disabled={!dirty || !valid}
          >
            Save
          </Button>
        </div>
      }
    >
      {!draft ? (
        <Skeleton className="h-12" />
      ) : (
        <div className="flex items-center gap-3 text-[12px]">
          <span className="flex items-center gap-1.5 text-zinc-400">
            Consideration range
            <HelpTip text="The M+ Score ranking factor maps a player's Raider.IO score onto this range: at or below the minimum scores 0, at or above the maximum scores 100, linear in between. Example: 3500–4300 means anyone under 3500 isn't considered at all and anyone over 4300 is maxed." />
          </span>
          <Input
            type="number"
            step={50}
            min={0}
            value={draft.min}
            onChange={(e) => setDraft({ ...draft, min: num(e.target.value) })}
            className="h-8 w-24 text-right"
          />
          <span className="text-zinc-600">to</span>
          <Input
            type="number"
            step={50}
            min={0}
            value={draft.max}
            onChange={(e) => setDraft({ ...draft, max: num(e.target.value) })}
            className="h-8 w-24 text-right"
          />
          {!valid && <span className="text-[11px] text-red-400">max must be above min</span>}
        </div>
      )}
      <p className="mt-3 text-[10.5px] text-zinc-600">
        Replaces the old fixed 3800 ceiling. Set it to the score band you actually recruit in —
        e.g. 3500–4300 — so differences inside the band matter and everyone above it is
        treated as equally maxed.
      </p>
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
        <p className="text-[10.5px] leading-relaxed text-zinc-600">
          Blizzard and Raider.IO don&apos;t offer a usage-query endpoint. Blizzard allows ~36,000
          requests/hour per client and answers 429 when exceeded; Raider.IO applies dynamic
          per-IP limits, also via 429. Both are far above what this app generates — Warcraft
          Logs&apos; point budget is the one that can realistically run out.
        </p>
      </div>
    </Card>
  )
}
