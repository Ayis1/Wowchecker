import type { CharacterKey } from '@shared/types'
import { isTimed } from '@shared/analysis/reliability'
import { fmtDateTime, fmtDuration } from '../../format'
import { useAnalysis } from '../../hooks/useAnalysis'
import { Badge, Card, EmptyState, Skeleton } from '../ui'

export function HistoryTab({ charKey }: { charKey: CharacterKey }): React.JSX.Element {
  const { rio, visibleRuns } = useAnalysis(charKey)

  if (rio.isLoading) return <Skeleton className="h-64" />

  return (
    <Card
      title="Dungeon Run History"
      className="rise rise-1"
      aside={<span className="font-mono text-[10.5px] text-zinc-600">{visibleRuns.length} visible runs</span>}
    >
      {visibleRuns.length === 0 ? (
        <EmptyState title="No visible runs" />
      ) : (
        <>
          <table className="w-full">
            <thead>
              <tr className="text-left font-display text-[9.5px] font-semibold tracking-[0.16em] text-zinc-600 uppercase">
                <th className="pb-2">Completed</th>
                <th className="pb-2">Dungeon</th>
                <th className="pb-2 text-right">Key</th>
                <th className="pb-2 text-center">Result</th>
                <th className="pb-2 text-right">Time</th>
                <th className="pb-2 text-right">Par</th>
                <th className="pb-2 text-right">Score</th>
              </tr>
            </thead>
            <tbody className="selectable text-[12.5px]">
              {visibleRuns.map((run, i) => (
                <tr key={i} className="border-t border-line/60">
                  <td className="py-1.5 text-[11.5px] text-zinc-500">{fmtDateTime(run.completedAt)}</td>
                  <td className="py-1.5 text-zinc-300">{run.dungeon}</td>
                  <td className="py-1.5 text-right font-mono font-semibold">+{run.mythicLevel}</td>
                  <td className="py-1.5 text-center">
                    {isTimed(run) ? <Badge tone="good">+{run.numKeystoneUpgrades}</Badge> : <Badge tone="bad">deplete</Badge>}
                  </td>
                  <td className="py-1.5 text-right font-mono text-[11.5px] text-zinc-400">{fmtDuration(run.clearTimeMs)}</td>
                  <td className="py-1.5 text-right font-mono text-[11.5px] text-zinc-600">{fmtDuration(run.parTimeMs)}</td>
                  <td className="py-1.5 text-right font-mono text-zinc-400">{run.score ? run.score.toFixed(1) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[10.5px] text-zinc-600">
            Every run the Raider.IO public API exposes (best, alternate, recent and weekly lists,
            deduplicated). This is a sample of real activity, not an exhaustive log — Blizzard
            does not publish complete per-character run history.
          </p>
        </>
      )}
    </Card>
  )
}
