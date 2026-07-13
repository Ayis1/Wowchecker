import type {
  AbandonStats,
  RankingFactor,
  RankingResult,
  RankingWeights,
  ReliabilityStats
} from '../types'
import { ABANDONED_RUNS_ENABLED } from '../flags'
import type { BracketProfile, PeakConsistency } from './dungeons'

/** Deaths/interrupts averaged over the character's best-key WCL fights. */
export interface BestKeyFightSummary {
  fights: number
  avgDeaths: number
  avgInterrupts: number
}

export interface RankingInputs {
  mythicPlusScore: number | null
  reliability: ReliabilityStats | null
  /** WIP — only supplied (and only judged) when ABANDONED_RUNS_ENABLED is on */
  abandon?: AbandonStats | null
  /** deaths/interrupts across peak-key logs; optional so older callers keep working */
  bestKeyFights?: BestKeyFightSummary | null
  /** color-bracket mix of all peak-key parses (grey…orange counts) */
  bracketProfile?: BracketProfile | null
  /** spread of parses within 2 levels of each dungeon's peak */
  peakConsistency?: PeakConsistency | null
  /** spec-defining stat averaged over peak fights (header names the metric) */
  specMetric?: { header: string; source: string; display: string; normalized: number; fights: number } | null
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

// WIP-disabled factor — joins FACTORS (and thereby Statistics + the Settings
// slider, both derived from FACTORS) only when the flag is on
const ABANDON_FACTOR: FactorSpec = {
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
}

const FACTORS: FactorSpec[] = [
  {
    key: 'mythicPlusScore',
    label: 'M+ Score',
    source:
      'Current-season Raider.IO score on a fixed 2000–4500 scale with a top-heavy curve — ((score−2000)/2500)^2.5 — anything at or below 2000 rating counts as 0, because rating gaps at the top are enormous skill gaps: 3000 → 10, 3500 → 28, 3800 → 44, 4000 → 57, 4300 → 81, 4500 → 100.',
    compute: ({ mythicPlusScore: s }) => {
      if (s == null) return { value: null, explanation: 'No Raider.IO score available.' }
      const value = clamp(
        100 * Math.pow(Math.max(0, Math.min(s, 4500) - 2000) / 2500, 2.5)
      )
      return {
        value,
        explanation:
          s <= 2000
            ? `${Math.round(s)} rating — at or below the 2000 floor, worth 0 here.`
            : `${Math.round(s)} rating → ${Math.round(value)} on the 2000–4500 curve (top-heavy: 4.3k is worth far more than 4.0k).`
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
  ...(ABANDONED_RUNS_ENABLED ? [ABANDON_FACTOR] : []),
  // Median Parse + Improvement Trend factors removed (2026-07-13): the median
  // rewarded volume at comfortable keys and the trend rewarded mere recency —
  // both flattened the spread. Peak Parse Brackets + Parse Consistency carry
  // the parse signal now; the median/trend numbers remain visible as stats.
  {
    key: 'parseConsistency',
    label: 'Parse Consistency',
    source:
      'Of every parse within 2 key levels of each dungeon\'s peak, the share that landed blue or better (≥ 50th percentile) — how reliably they deliver at their ceiling. Deliberately not a spread measure: logging many runs must not count against anyone. Needs 5+ parses near peak.',
    compute: ({ peakConsistency: c }) =>
      !c
        ? { value: null, explanation: 'Fewer than 5 logged parses within 2 levels of peak keys.' }
        : {
            value: Math.round(c.share * 100),
            explanation: `${Math.round(c.share * c.count)} of ${c.count} near-peak parses were blue or better.`
          }
  },
  {
    key: 'parseBrackets',
    label: 'Peak Parse Brackets',
    source:
      'Bracket mix of the single BEST parse from each dungeon\'s best key — up to 8 values, the same numbers as the scouting table\'s Best Parse column. Grey 0, green 25, blue 55, purple 80, orange+ 100; the value is their average. Needs 4+ dungeons with logs.',
    compute: ({ bracketProfile: b }) => {
      if (!b || b.total < 4)
        return { value: null, explanation: 'Fewer than 4 dungeons with logged best-key parses — no bracket mix to judge.' }
      const value =
        (b.grey * 0 + b.green * 25 + b.blue * 55 + b.purple * 80 + b.orange * 100) / b.total
      const parts = [
        b.orange && `${b.orange} orange`,
        b.purple && `${b.purple} purple`,
        b.blue && `${b.blue} blue`,
        b.green && `${b.green} green`,
        b.grey && `${b.grey} grey`
      ].filter(Boolean)
      return {
        value: clamp(value),
        explanation: `${parts.join(', ')} across ${b.total} dungeon best parses.`
      }
    }
  },
  {
    key: 'specMetric',
    label: 'Spec Metric',
    source:
      'The spec-defining stat, measured on the best peak-key log of each dungeon: Ebon Might uptime for Augmentation, Collapsing Stars per Meta for Devourers, active-time share for everyone else. Normalized per metric; needs 3+ measurable logs.',
    compute: ({ specMetric: s }) =>
      !s
        ? { value: null, explanation: 'No spec metric measurable from the logged peak fights.' }
        : {
            value: clamp(s.normalized),
            explanation: `${s.header}: ${s.display} averaged over ${s.fights} peak-key logs.`
          }
  },
  {
    key: 'bestKeyDeaths',
    label: 'Deaths in Best Keys',
    source:
      'Death counts from the Warcraft Logs Deaths table of each dungeon\'s best-parse fight at its peak key level. Fewer deaths per run scores higher (0 → 100, ~3.3+ per run → 0).',
    compute: ({ bestKeyFights: f }) =>
      !f || f.fights === 0
        ? { value: null, explanation: 'No logged best-key fights to count deaths from.' }
        : {
            value: clamp(100 - f.avgDeaths * 30),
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
