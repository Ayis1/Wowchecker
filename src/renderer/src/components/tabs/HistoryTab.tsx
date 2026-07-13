import type { CharacterKey } from '@shared/types'
import { isTimed } from '@shared/analysis/reliability'
import { fmtDateTime, fmtDuration } from '../../format'
import { useAnalysis } from '../../hooks/useAnalysis'
import { Badge, Card, EmptyState, SortTh, TableCardSkeleton, useTableSort } from '../ui'

export function HistoryTab({ charKey }: { charKey: CharacterKey }): React.JSX.Element {
  const { rio, visibleRuns } = useAnalysis(charKey)

  const { sorted, sort, toggle } = useTableSort(visibleRuns, {
    completed: (r) => new Date(r.completedAt).getTime(),
    dungeon: (r) => r.dungeon,
    key: (r) => r.mythicLevel,
    result: (r) => (isTimed(r) ? r.numKeystoneUpgrades : -1),
    time: (r) => r.clearTimeMs,
    par: (r) => r.parTimeMs,
    score: (r) => r.score
  })

  if (rio.isLoading) return <TableCardSkeleton rows={12} className="rise rise-1" />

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
          <div className="overflow-x-auto">
          <table className="w-full min-w-[620px]">
            <thead>
              <tr className="text-left font-display text-[9.5px] font-semibold tracking-[0.16em] text-zinc-600 uppercase">
                <SortTh label="Completed" k="completed" sort={sort} onSort={toggle} align="left" />
                <SortTh label="Dungeon" k="dungeon" sort={sort} onSort={toggle} align="left" />
                <SortTh label="Key" k="key" sort={sort} onSort={toggle} align="right" />
                <SortTh label="Result" k="result" sort={sort} onSort={toggle} align="center" />
                <SortTh label="Time" k="time" sort={sort} onSort={toggle} align="right" />
                <SortTh label="Par" k="par" sort={sort} onSort={toggle} align="right" />
                <SortTh label="Score" k="score" sort={sort} onSort={toggle} align="right" />
              </tr>
            </thead>
            <tbody className="selectable text-[12.5px]">
              {sorted.map((run, i) => (
                <tr key={`${run.completedAt}-${run.dungeon}-${i}`} className="border-t border-line/60">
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
          </div>
          <p className="mt-3 text-[12px] text-zinc-600">
            Every run the Raider.IO public API exposes (best, alternate, recent and weekly lists,
            deduplicated). This is a sample of real activity, not an exhaustive log — Blizzard
            does not publish complete per-character run history.
          </p>
        </>
      )}
    </Card>
  )
}
