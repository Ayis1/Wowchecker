import type { AbandonStats, RankingFactor, RankingResult, RankingWeights, ReliabilityStats } from '../types'
import type { ParseTrend } from './trends'

export interface RankingInputs {
  mythicPlusScore: number | null
  reliability: ReliabilityStats | null
  abandon: AbandonStats | null
  wclMedianParse: number | null
  parseTrend: ParseTrend | null
  now?: number
}

const clamp = (v: number, lo = 0, hi = 100): number => Math.max(lo, Math.min(hi, v))

interface FactorSpec {
  key: keyof RankingWeights
  label: string
  compute: (inp: RankingInputs) => { value: number | null; explanation: string }
}

const FACTORS: FactorSpec[] = [
  {
    key: 'mythicPlusScore',
    label: 'M+ Score',
    compute: ({ mythicPlusScore: s }) =>
      s == null
        ? { value: null, explanation: 'No Raider.IO score available.' }
        : {
            value: clamp((s / 3800) * 100),
            explanation: `${Math.round(s)} rating (normalized against a 3800 competitive ceiling).`
          }
  },
  {
    key: 'highestTimedKey',
    label: 'Highest Timed Key',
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
    compute: ({ wclMedianParse: m }) =>
      m == null
        ? { value: null, explanation: 'No Warcraft Logs rankings for the current tier.' }
        : { value: Math.round(m), explanation: `Median performance percentile ${Math.round(m)}.` }
  },
  {
    key: 'parseConsistency',
    label: 'Parse Consistency',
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
      explanation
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
