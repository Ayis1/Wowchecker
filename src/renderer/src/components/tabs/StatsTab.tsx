import { useEffect, useState } from 'react'
import type { CharacterKey, RankingWeights } from '@shared/types'
import { DEFAULT_WEIGHTS } from '@shared/types'
import { useAnalysis } from '../../hooks/useAnalysis'
import { Card, Skeleton } from '../ui'

const scoreTone = (v: number): string =>
  v >= 75 ? '#34d399' : v >= 50 ? '#e8b64a' : v >= 25 ? '#fb923c' : '#f87171'

export function StatsTab({ charKey }: { charKey: CharacterKey }): React.JSX.Element {
  const { character, ranking, summary, weights, saveWeights } = useAnalysis(charKey)
  const [draft, setDraft] = useState<RankingWeights | null>(null)

  useEffect(() => {
    if (weights) setDraft(weights)
  }, [weights])

  if (character.isLoading || !ranking)
    return <Skeleton className="h-40" />

  const dirty = draft && weights && JSON.stringify(draft) !== JSON.stringify(weights)

  return (
    <div className="space-y-3">
      {/* generated summary */}
      <Card title="Player Summary" className="rise rise-1">
        {summary ? (
          <ul className="space-y-1.5">
            {summary.map((line, i) => (
              <li key={i} className="flex gap-2.5 text-[13px] leading-relaxed text-zinc-300">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-gold-400/70" />
                {line}
              </li>
            ))}
          </ul>
        ) : (
          <Skeleton className="h-16" />
        )}
        <p className="mt-3 text-[10.5px] text-zinc-600">
          Generated deterministically from the metrics on this profile — no opinions, only numbers.
        </p>
      </Card>

      {/* ranking breakdown */}
      <Card
        title="Recommendation Breakdown"
        className="rise rise-2"
        aside={
          <span className="font-mono text-[10.5px] text-zinc-500">
            data coverage {Math.round(ranking.dataCoverage * 100)}%
          </span>
        }
      >
        <div className="flex items-start gap-6">
          <div className="shrink-0 text-center">
            <div
              className="font-display text-[56px] font-bold leading-none"
              style={{ color: scoreTone(ranking.score), textShadow: `0 0 32px ${scoreTone(ranking.score)}44` }}
            >
              {ranking.score}
            </div>
            <div className="mt-1 font-display text-[10px] font-semibold tracking-[0.2em] text-zinc-500 uppercase">
              / 100 weighted
            </div>
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            {ranking.factors.map((f) => (
              <div key={f.key} className="group">
                <div className="flex items-baseline justify-between text-[12px]">
                  <span className="text-zinc-300">{f.label}</span>
                  <span className="font-mono text-[11px] text-zinc-500">
                    {f.value != null ? (
                      <>
                        {Math.round(f.value)} × w{f.weight} →{' '}
                        <span className="text-zinc-300">{f.contribution.toFixed(1)}</span>
                      </>
                    ) : (
                      'no data'
                    )}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/5">
                  {f.value != null && (
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${f.value}%`, background: scoreTone(f.value), opacity: 0.8 }}
                    />
                  )}
                </div>
                <p className="mt-0.5 text-[10.5px] text-zinc-600">{f.explanation}</p>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* weights */}
      <Card
        title="Ranking Weights"
        className="rise rise-3"
        aside={
          <div className="flex gap-2">
            <button
              onClick={() => setDraft(DEFAULT_WEIGHTS)}
              className="text-[10.5px] text-zinc-500 hover:text-zinc-300"
            >
              Reset defaults
            </button>
            <button
              onClick={() => draft && saveWeights(draft)}
              disabled={!dirty}
              className="rounded bg-gold-400 px-2.5 py-1 font-display text-[10px] font-bold tracking-[0.14em] text-ink-950 uppercase disabled:bg-ink-700 disabled:text-zinc-600"
            >
              Save
            </button>
          </div>
        }
      >
        {!draft ? (
          <Skeleton className="h-24" />
        ) : (
          <div className="grid grid-cols-2 gap-x-8 gap-y-3">
            {ranking.factors.map((f) => (
              <label key={f.key} className="flex items-center gap-3 text-[12px]">
                <span className="w-36 shrink-0 text-zinc-400">{f.label}</span>
                <input
                  type="range"
                  min={0}
                  max={40}
                  value={draft[f.key]}
                  onChange={(e) =>
                    setDraft({ ...draft, [f.key]: Number(e.target.value) })
                  }
                  className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-white/10 accent-[#e8b64a]"
                />
                <span className="w-6 text-right font-mono text-[11px] text-zinc-400">
                  {draft[f.key]}
                </span>
              </label>
            ))}
          </div>
        )}
        <p className="mt-3 text-[10.5px] text-zinc-600">
          Weights apply to every profile and to applicant ranking. Factors without data are
          skipped and the remaining weights renormalized.
        </p>
      </Card>
    </div>
  )
}
