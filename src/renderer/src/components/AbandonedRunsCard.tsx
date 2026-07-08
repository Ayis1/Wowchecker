import type { AbandonStats } from '@shared/types'
import { fmtRelative } from '../format'
import { Card, EmptyState, ErrorBox, Skeleton } from './ui'

/**
 * Abandoned-run analysis over WCL-logged keys. Distinguishes "still checking
 * the logs" (skeleton) from "checked and found nothing" (empty state) — the
 * key-run reconstruction takes several seconds on first load.
 */
export function AbandonedRunsCard({
  abandon,
  loading,
  error,
  className
}: {
  abandon: AbandonStats | null
  loading: boolean
  error?: Error | null
  className?: string
}): React.JSX.Element {
  return (
    <Card
      title="Abandoned Runs"
      help="Recent Warcraft Logs M+ reports are scanned and fights grouped by dungeon + key level; a group with no completion counts as abandoned. Only logged runs are visible, and a log cut short is indistinguishable from a group giving up."
      className={className}
      aside={
        abandon && (
          <span className="font-mono text-[10px] text-zinc-600">
            n={abandon.totalRuns} logged
          </span>
        )
      }
    >
      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-8" />
          <Skeleton className="h-20" />
          <p className="text-[10.5px] text-zinc-600">Scanning Warcraft Logs reports for keystone runs…</p>
        </div>
      ) : error ? (
        <ErrorBox error={error} compact />
      ) : !abandon ? (
        <EmptyState
          title="No logged keys found"
          hint="Abandonment can only be measured for runs uploaded to Warcraft Logs."
        />
      ) : (
        <div className="space-y-3">
          <div>
            <div className="mb-1 flex justify-between text-[11.5px]">
              <span className="text-zinc-400">Finished vs abandoned</span>
              <span className="font-mono text-zinc-300">
                {abandon.completed} finished · {abandon.abandoned} abandoned
              </span>
            </div>
            <div className="flex h-2 overflow-hidden rounded-full bg-white/5">
              <div
                className="bg-emerald-400/80"
                style={{ width: `${(1 - abandon.abandonRate) * 100}%` }}
              />
              <div
                className="bg-red-400/60"
                style={{ width: `${abandon.abandonRate * 100}%` }}
              />
            </div>
          </div>
          <div className="space-y-1">
            {abandon.byLevel.slice(0, 5).map((lv) => (
              <div key={lv.level} className="flex items-center gap-2 text-[11.5px]">
                <span className="w-9 shrink-0 font-mono text-zinc-400">+{lv.level}</span>
                <div className="flex h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/5">
                  <div
                    className="bg-red-400/70"
                    style={{ width: `${(lv.abandoned / lv.total) * 100}%` }}
                  />
                </div>
                <span className="w-24 shrink-0 text-right font-mono text-[10.5px] text-zinc-500">
                  {lv.abandoned}/{lv.total} abandoned
                </span>
              </div>
            ))}
          </div>
          {abandon.lastAbandonedAt && (
            <div className="text-[11.5px] text-zinc-500">
              Last abandoned key {fmtRelative(abandon.lastAbandonedAt)}
            </div>
          )}
          <p className="text-[10.5px] leading-relaxed text-zinc-600">
            A key counts as abandoned when its Warcraft Logs report never reaches a completion
            for that dungeon and level. Only logged runs can be judged — unlogged keys are
            invisible, and a log cut short looks identical to a group giving up.
          </p>
        </div>
      )}
    </Card>
  )
}
