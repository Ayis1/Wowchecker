import type { WclFightStats } from '../types'

/**
 * Per-spec "defining stat" measured on the best-parse log of each dungeon's
 * peak key. Special cases use spec-signature data (verified live against this
 * server's report JSON); every other spec falls back to active-time share —
 * the universal "always pressing buttons" skill proxy. A spec whose
 * ingredients are missing from a log simply yields null (never fabricated).
 */
export interface SpecMetricDef {
  /** table column header + Statistics label */
  header: string
  /** data provenance for "?" tooltips */
  source: string
  /** per-fight raw value (null = not measurable in this log) */
  compute: (f: WclFightStats) => number | null
  /** raw value → display string */
  format: (v: number) => string
  /** average raw value → 0..100 factor grade */
  normalize: (avg: number) => number
  /** color table cells by the normalized grade (parse-style gradient) */
  colored: boolean
}

const clamp = (v: number): number => Math.max(0, Math.min(100, v))

const ACTIVITY: SpecMetricDef = {
  header: 'Active Time',
  source:
    'Share of the run the character spent casting (Casts-table active time ÷ fight length) in each dungeon\'s best peak-key log. The universal skill proxy: good players are always pressing buttons. ~75% → 0, ~93%+ → 100.',
  compute: (f) =>
    f.activeMs != null && f.fightMs != null && f.fightMs > 0
      ? Math.min(100, (f.activeMs / f.fightMs) * 100)
      : null,
  format: (v) => `${v.toFixed(0)}%`,
  normalize: (avg) => clamp(((avg - 75) / (93 - 75)) * 100),
  colored: false // generic proxy — not judged loudly enough to color-grade
}

const EBON_MIGHT: SpecMetricDef = {
  header: 'Ebon Might',
  source:
    'Ebon Might uptime in each dungeon\'s best peak-key log (Buffs-table union uptime — allies mirror the Aug\'s own windows). The single stat that defines a good Augmentation player. 50% → 0, 90%+ → 100. Note: a second Aug in the group would inflate this.',
  compute: (f) => f.emUptimePct ?? null,
  format: (v) => `${v.toFixed(0)}%`,
  normalize: (avg) => clamp(((avg - 50) / (90 - 50)) * 100), // 90%+ = top tier
  colored: true
}

const STARS_PER_META: SpecMetricDef = {
  header: 'Stars / Meta',
  source:
    'Collapsing Stars sent out per Void Metamorphosis window in each dungeon\'s best peak-key log (the character\'s own star casts ÷ meta windows from the Buffs table). 2/meta → 0, 4.5+/meta → 100.',
  compute: (f) =>
    f.stars != null && f.metas != null && f.metas > 0 ? f.stars / f.metas : null,
  format: (v) => v.toFixed(1),
  normalize: (avg) => clamp(((avg - 2) / (4.5 - 2)) * 100), // 4.5+ = top tier
  colored: true
}

/** Spec-signature metrics; everything else falls back to active-time share. */
const SPECIAL: Record<string, SpecMetricDef> = {
  augmentation: EBON_MIGHT,
  devourer: STARS_PER_META
}

export function specMetricFor(activeSpec: string | null | undefined): SpecMetricDef {
  return (activeSpec && SPECIAL[activeSpec.toLowerCase()]) || ACTIVITY
}

/** Average raw metric over the peak fights (nulls skipped); null when < 3 measurable. */
export function specMetricAvg(
  def: SpecMetricDef,
  fights: WclFightStats[]
): { avg: number; fights: number } | null {
  const vals = fights.map((f) => def.compute(f)).filter((v): v is number => v != null)
  if (vals.length < 3) return null
  return { avg: vals.reduce((a, b) => a + b, 0) / vals.length, fights: vals.length }
}
