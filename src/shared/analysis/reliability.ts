import type { ReliabilityStats, RioRun } from '../types'

/**
 * Merge run lists from raider.io (best / alternate / recent / weekly) into a
 * deduplicated sample. NOTE: this is every run *visible* through the free API,
 * not the player's exhaustive history — callers must label stats accordingly.
 */
export function mergeVisibleRuns(...groups: (RioRun[] | undefined)[]): RioRun[] {
  const seen = new Map<string, RioRun>()
  for (const group of groups) {
    for (const run of group ?? []) {
      const k = `${run.completedAt}|${run.dungeon}|${run.mythicLevel}`
      if (!seen.has(k)) seen.set(k, run)
    }
  }
  return [...seen.values()].sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  )
}

export const isTimed = (run: RioRun): boolean => run.numKeystoneUpgrades > 0

export function computeReliability(runs: RioRun[], now = Date.now()): ReliabilityStats | null {
  if (!runs.length) return null
  const timed = runs.filter(isTimed).length
  const levels = runs.map((r) => r.mythicLevel)
  const timedLevels = runs.filter(isTimed).map((r) => r.mythicLevel)
  const within = (days: number): number =>
    runs.filter((r) => now - new Date(r.completedAt).getTime() < days * 86_400_000).length
  return {
    sampleSize: runs.length,
    timed,
    untimed: runs.length - timed,
    completionRate: timed / runs.length,
    averageKeyLevel: levels.reduce((a, b) => a + b, 0) / levels.length,
    highestTimedLevel: timedLevels.length ? Math.max(...timedLevels) : 0,
    runsLast7Days: within(7),
    runsLast14Days: within(14),
    lastRunAt: runs[0]?.completedAt ?? null
  }
}
