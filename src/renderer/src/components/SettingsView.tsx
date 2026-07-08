import { useEffect, useState } from 'react'
import type { RankingWeights } from '@shared/types'
import { DEFAULT_WEIGHTS } from '@shared/types'
import { FACTOR_LABELS } from '@shared/analysis/ranking'
import { useWeights } from '../hooks/queries'
import { Card, Skeleton } from './ui'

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
            {(Object.keys(DEFAULT_WEIGHTS) as (keyof RankingWeights)[]).map((key) => (
              <label key={key} className="flex items-center gap-3 text-[12px]">
                <span className="w-36 shrink-0 text-zinc-400">{FACTOR_LABELS[key]}</span>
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
    </div>
  )
}
