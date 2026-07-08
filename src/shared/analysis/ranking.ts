import type {
  AbandonStats,
  RankingFactor,
  RankingResult,
  RankingWeights,
  ReliabilityStats,
  ScoreRange
} from '../types'
import { DEFAULT_SCORE_RANGE } from '../types'
import type { ParseTrend } from './trends'

/** Deaths/interrupts averaged over the character's best-key WCL fights. */
export interface BestKeyFightSummary {
  fights: number
  avgDeaths: number
  avgInterrupts: number
}

export interface RankingInputs {
  mythicPlusScore: number | null
  reliability: ReliabilityStats | null
  abandon: AbandonStats | null
  wclMedianParse: number | null
  parseTrend: ParseTrend | null
  /** deaths/interrupts across peak-key logs; optional so older callers keep working */
  bestKeyFights?: BestKeyFightSummary | null
  /** consideration range for the M+ score factor (Settings) */
  scoreRange?: ScoreRange | null
  now?: number
}

const clamp = (v: number, lo = 0, hi = 100): number => Math.max(lo, Math.min(hi, v))

interface FactorSpec {
  key: keyof RankingWeights
  label: string
  /** data provenance, shown as a "?" tooltip in the breakdown */
  source: string
  compute: (inp: RankingInputs) => { value: number | null; explanation: string }
}

const FACTORS: FactorSpec[] = [
  {
    key: 'mythicPlusScore',
    label: 'M+ Score',
    source:
      'Current-season score from the Raider.IO public API, mapped onto the consideration range configured in Settings (at/below the minimum → 0, at/above the maximum → 100, linear in between).',
    compute: ({ mythicPlusScore: s, scoreRange }) => {
      if (s == null) return { value: null, explanation: 'No Raider.IO score available.' }
      const { min, max } = scoreRange && scoreRange.max > scoreRange.min ? scoreRange : DEFAULT_SCORE_RANGE
      return {
        value: clamp(((s - min) / (max - min)) * 100),
        explanation: `${Math.round(s)} rating within the ${min}–${max} consideration range.`
      }
    }
  },
  {
    key: 'highestTimedKey',
    label: 'Highest Timed Key',
    source:
      'Highest key completed in time among the runs the Raider.IO API exposes (best/recent/weekly lists). +25 normalizes to 100.',
    compute: ({ reliability: r }) =>
      !r || r.highestTimedLevel === 0
        ? { value: null, explanation: 'No timed keys visible.' }
        : {
            value: clamp(r.highestTimedLevel * 4),
            explanation: `+${r.highestTimedLevel} timed (+25 ≈ 100 points).`
          }
  },
  {
    key: 'recentActivity',
    label: 'Recent Activity',
    source:
      'Recency of the last visible Raider.IO run blended 50/50 with run volume over the last 14 days. Only API-visible runs count.',
    compute: ({ reliability: r, now = Date.now() }) => {
      if (!r?.lastRunAt) return { value: null, explanation: 'No visible runs to date activity from.' }
      const days = (now - new Date(r.lastRunAt).getTime()) / 86_400_000
      const freshness = clamp(100 - days * 8)
      const volume = clamp(r.runsLast14Days * 7)
      return {
        value: Math.round(freshness * 0.5 + volume * 0.5),
        explanation: `Last run ${days < 1 ? 'today' : `${Math.floor(days)}d ago`}, ${r.runsLast14Days} keys in 14 days.`
      }
    }
  },
  {
    key: 'abandonRate',
    label: 'Abandoned Keys',
    source:
      'Keystone runs reconstructed from recent Warcraft Logs reports; a key that never reaches a completion fight counts as abandoned. Covers logged runs only.',
    compute: ({ abandon: a }) =>
      !a || a.totalRuns === 0
        ? { value: null, explanation: 'No logged keys to measure abandonment from.' }
        : {
            // 0% abandoned → 100; 20% → 50; 40%+ → 0
            value: clamp(100 - a.abandonRate * 250),
            explanation: `${a.abandoned} of ${a.totalRuns} logged keys abandoned midway. Covers logged runs only.`
          }
  },
  {
    key: 'averageKeyLevel',
    label: 'Average Key Level',
    source:
      'Mean key level across every run visible through the Raider.IO API (best, alternate, recent and weekly lists merged, deduplicated). +25 ≈ 100.',
    compute: ({ reliability: r }) =>
      !r
        ? { value: null, explanation: 'No visible runs.' }
        : {
            value: clamp(r.averageKeyLevel * 4),
            explanation: `Average +${r.averageKeyLevel.toFixed(1)} across ${r.sampleSize} visible runs.`
          }
  },
  {
    key: 'wclMedianParse',
    label: 'Median Parse',
    source:
      'Median of every logged Warcraft Logs M+ parse this season — each parse is the percentile among players at the SAME key level, as on the WCL character page. Derived from the parse timeline (raid zone rankings are not fetched on profile open to conserve API points).',
    compute: ({ wclMedianParse: m }) =>
      m == null
        ? { value: null, explanation: 'No logged Warcraft Logs M+ parses this season.' }
        : { value: Math.round(m), explanation: `Median M+ parse percentile ${Math.round(m)}.` }
  },
  {
    key: 'parseConsistency',
    label: 'Parse Consistency',
    source:
      'Standard deviation of every logged Warcraft Logs M+ parse (percentile vs the same key level). ±0 → 100, ±40 or wider → 0.',
    compute: ({ parseTrend: t }) =>
      !t
        ? { value: null, explanation: 'Not enough logged fights.' }
        : {
            value: clamp(100 - t.consistency * 2.5),
            explanation: `Std deviation ${t.consistency.toFixed(1)} percentile points over ${t.count} parses (lower is steadier).`
          }
  },
  {
    key: 'improvementTrend',
    label: 'Improvement Trend',
    source:
      'Warcraft Logs parse timeline split into earlier two-thirds vs recent third; the recent-minus-earlier percentile delta maps to 0–100 with 50 = flat.',
    compute: ({ parseTrend: t }) =>
      !t
        ? { value: null, explanation: 'Not enough logged fights to measure a trend.' }
        : {
            value: clamp(50 + t.delta * 2.5),
            explanation:
              t.delta >= 0
                ? `Recent parses average ${t.delta.toFixed(1)} points ABOVE the earlier period.`
                : `Recent parses average ${Math.abs(t.delta).toFixed(1)} points BELOW the earlier period.`
          }
  },
  {
    key: 'bestKeyDeaths',
    label: 'Deaths in Best Keys',
    source:
      'Death counts from the Warcraft Logs Deaths table of each dungeon\'s best-parse fight at its peak key level. Fewer deaths per run scores higher (0 → 100, 4+ per run → 0).',
    compute: ({ bestKeyFights: f }) =>
      !f || f.fights === 0
        ? { value: null, explanation: 'No logged best-key fights to count deaths from.' }
        : {
            value: clamp(100 - f.avgDeaths * 25),
            explanation: `${f.avgDeaths.toFixed(1)} deaths per run across ${f.fights} peak-key logs (fewer is better).`
          }
  },
  {
    key: 'bestKeyInterrupts',
    label: 'Interrupts in Best Keys',
    source:
      'Interrupt counts from the Warcraft Logs Interrupts table of each dungeon\'s best-parse fight at its peak key level. More interrupts per run scores higher (20+ per run → 100). Note: kick counts vary a lot by spec and dungeon.',
    compute: ({ bestKeyFights: f }) =>
      !f || f.fights === 0
        ? { value: null, explanation: 'No logged best-key fights to count interrupts from.' }
        : {
            value: clamp(f.avgInterrupts * 5),
            explanation: `${f.avgInterrupts.toFixed(1)} interrupts per run across ${f.fights} peak-key logs (more is better).`
          }
  }
]

/** Factor labels keyed by weight — for weight editors outside a computed ranking. */
export const FACTOR_LABELS = Object.fromEntries(FACTORS.map((f) => [f.key, f.label])) as Record<
  keyof RankingWeights,
  string
>

/**
 * Weighted 0–100 recommendation. Factors without data are excluded and the
 * remaining weights renormalized; dataCoverage reports how much of the
 * configured weight was actually backed by data.
 */
export function computeRanking(inputs: RankingInputs, weights: RankingWeights): RankingResult {
  const factors: RankingFactor[] = FACTORS.map((spec) => {
    const { value, explanation } = spec.compute(inputs)
    return {
      key: spec.key,
      label: spec.label,
      value,
      weight: weights[spec.key],
      contribution: 0,
      explanation,
      source: spec.source
    }
  })
  const totalWeight = factors.reduce((a, f) => a + f.weight, 0)
  const usedWeight = factors.reduce((a, f) => a + (f.value != null ? f.weight : 0), 0)
  let score = 0
  if (usedWeight > 0) {
    for (const f of factors) {
      if (f.value == null) continue
      f.contribution = (f.value * f.weight) / usedWeight
      score += f.contribution
    }
  }
  return {
    score: Math.round(score),
    factors,
    dataCoverage: totalWeight > 0 ? usedWeight / totalWeight : 0
  }
}
