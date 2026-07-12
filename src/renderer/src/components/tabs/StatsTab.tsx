import type { CharacterKey } from '@shared/types'
import { ABANDONED_RUNS_ENABLED } from '@shared/flags'
import { useAnalysis } from '../../hooks/useAnalysis'
import { AbandonedRunsCard } from '../AbandonedRunsCard'
import { Card, HelpTip, Skeleton, TableCardSkeleton } from '../ui'

const scoreTone = (v: number): string =>
  v >= 75 ? '#34d399' : v >= 50 ? '#e8b64a' : v >= 25 ? '#fb923c' : '#f87171'

export function StatsTab({ charKey }: { charKey: CharacterKey }): React.JSX.Element {
  const { character, ranking, summary, abandon, keyRuns } = useAnalysis(charKey)

  if (character.isLoading || !ranking)
    return (
      <div className="space-y-3">
        {/* mirrors the loaded layout: summary card, breakdown card */}
        <TableCardSkeleton rows={4} />
        <section className="rounded-lg border border-line bg-ink-850/80">
          <header className="flex items-center border-b border-line px-4 py-2.5">
            <Skeleton className="h-3 w-56" />
          </header>
          <div className="flex items-start gap-6 p-4">
            <Skeleton className="h-16 w-24 shrink-0" />
            <div className="min-w-0 flex-1 space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i}>
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="mt-1.5 h-1.5 w-full" />
                </div>
              ))}
            </div>
          </div>
        </section>
        {ABANDONED_RUNS_ENABLED && <TableCardSkeleton rows={5} />}
      </div>
    )

  return (
    <div className="space-y-3">
      {/* generated summary */}
      <Card
        title="Player Summary"
        help="Sentences generated deterministically from the numbers on this profile (Raider.IO runs, Warcraft Logs parses) — every claim traces to a metric shown in the app."
        className="rise rise-1"
      >
        {summary ? (
          <ul className="selectable space-y-1.5">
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
        <p className="mt-3 text-[12px] text-zinc-600">
          Generated deterministically from the metrics on this profile — no opinions, only numbers.
        </p>
      </Card>

      {/* ranking breakdown */}
      <Card
        title="Recommendation Breakdown"
        help="Every factor gets a 0–100 grade from its data. The final score is simply the weighted average of the graded factors — a factor worth 25% of the weight contributes a quarter of its grade. Factors without data are left out and the rest split the pie."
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
          <div className="min-w-0 flex-1 space-y-2.5">
            {(() => {
              const usedWeight = ranking.factors.reduce(
                (a, f) => a + (f.value != null ? f.weight : 0),
                0
              )
              // biggest movers first; factors without data sink to the bottom
              const ordered = [...ranking.factors].sort((a, b) => {
                if ((a.value == null) !== (b.value == null)) return a.value == null ? 1 : -1
                return b.contribution - a.contribution
              })
              return ordered.map((f) => {
                const share = usedWeight > 0 ? Math.round((f.weight / usedWeight) * 100) : 0
                return (
                  <div key={f.key} className="group">
                    <div className="flex items-baseline justify-between gap-3 text-[12px]">
                      <span className="flex items-center gap-1.5 text-zinc-300">
                        {f.label}
                        <HelpTip text={f.source} />
                        {f.value != null && (
                          <span className="text-[10px] text-zinc-600">{share}% of weight</span>
                        )}
                      </span>
                      {f.value != null ? (
                        <span className="shrink-0 font-mono text-[11.5px]">
                          <span style={{ color: scoreTone(f.value) }}>{Math.round(f.value)}</span>
                          <span className="text-zinc-600">/100 · </span>
                          <span className="font-semibold text-zinc-200">
                            +{f.contribution.toFixed(1)} pts
                          </span>
                        </span>
                      ) : (
                        <span className="shrink-0 font-mono text-[11px] text-zinc-600">no data</span>
                      )}
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/5">
                      {f.value != null && (
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${f.value}%`, background: scoreTone(f.value), opacity: 0.8 }}
                        />
                      )}
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-zinc-600">{f.explanation}</p>
                  </div>
                )
              })
            })()}
          </div>
        </div>
        <p className="mt-3 text-[12px] text-zinc-600">
          How it works: each factor is graded 0–100 from the APIs, the grades are averaged using
          the weights from Settings, and that average IS the score — nothing else is added.
          Sorted by contribution, biggest movers first.
        </p>
      </Card>

      {/* abandoned-run analysis — WIP feature, flag-disabled (shared/flags.ts) */}
      {ABANDONED_RUNS_ENABLED && (
        <AbandonedRunsCard
          abandon={abandon}
          loading={keyRuns.isLoading}
          error={keyRuns.error}
          className="rise rise-3"
        />
      )}
    </div>
  )
}
