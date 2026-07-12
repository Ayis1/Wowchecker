import type { CharacterKey } from './types'
import { lfgPlayerId } from './lfg'

/**
 * Ordering for compare cards. Players who queued as a premade ("stack") are
 * one unit: they stay adjacent and the unit sorts by the AVERAGE of its
 * members' recommendation scores. Solo players are single-member units.
 *
 * Units with at least one settled score sort best-first; fully unscored units
 * keep their add order at the end. Within a stack, members sort by their own
 * score (unscored members last, add order preserved among them).
 */
export function orderCompareKeys(
  keys: CharacterKey[],
  stacks: Record<string, number>,
  scores: Record<string, number | null | undefined>
): CharacterKey[] {
  interface Unit {
    keys: CharacterKey[]
    scoreSum: number
    scoreCount: number
    order: number
  }
  const units: Unit[] = []
  const byStack = new Map<number, Unit>()
  keys.forEach((k, i) => {
    const id = lfgPlayerId(k)
    const stack = stacks[id]
    const score = scores[id]
    let unit = stack != null ? byStack.get(stack) : undefined
    if (!unit) {
      unit = { keys: [], scoreSum: 0, scoreCount: 0, order: i }
      units.push(unit)
      if (stack != null) byStack.set(stack, unit)
    }
    unit.keys.push(k)
    if (score != null) {
      unit.scoreSum += score
      unit.scoreCount++
    }
  })
  for (const u of units) {
    // stable sort: scored members best-first, unscored keep add order at the end
    u.keys.sort((a, b) => (scores[lfgPlayerId(b)] ?? -1) - (scores[lfgPlayerId(a)] ?? -1))
  }
  units.sort((a, b) => {
    const sa = a.scoreCount ? a.scoreSum / a.scoreCount : null
    const sb = b.scoreCount ? b.scoreSum / b.scoreCount : null
    if (sa == null && sb == null) return a.order - b.order
    if (sa == null) return 1
    if (sb == null) return -1
    return sb - sa || a.order - b.order
  })
  return units.flatMap((u) => u.keys)
}
