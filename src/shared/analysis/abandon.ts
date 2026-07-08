import type { AbandonStats, WclKeyRun } from '../types'

/**
 * Aggregate WCL-reconstructed key runs into abandoned-run stats. "Abandoned" =
 * the key never reached a completion fight in the log — the group gave up (or,
 * rarely, the logger stopped early; the stat can only ever cover LOGGED runs
 * and must be labeled that way in every surface).
 */
export function computeAbandonStats(runs: WclKeyRun[]): AbandonStats | null {
  if (!runs.length) return null
  const abandonedRuns = runs.filter((r) => !r.completed)
  const perLevel = new Map<number, { total: number; abandoned: number }>()
  for (const r of runs) {
    const e = perLevel.get(r.keystoneLevel) ?? { total: 0, abandoned: 0 }
    e.total++
    if (!r.completed) e.abandoned++
    perLevel.set(r.keystoneLevel, e)
  }
  return {
    totalRuns: runs.length,
    completed: runs.length - abandonedRuns.length,
    abandoned: abandonedRuns.length,
    abandonRate: abandonedRuns.length / runs.length,
    byLevel: [...perLevel.entries()]
      .map(([level, e]) => ({ level, ...e }))
      .sort((a, b) => b.level - a.level),
    lastAbandonedAt: abandonedRuns.length
      ? Math.max(...abandonedRuns.map((r) => r.startTime))
      : null
  }
}
