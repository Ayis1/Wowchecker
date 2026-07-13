import { describe, expect, it } from 'vitest'
import type { RioRun, WclKeyRun, WclRankTimelinePoint } from '@shared/types'
import { DEFAULT_WEIGHTS } from '@shared/types'
import { ABANDONED_RUNS_ENABLED } from '@shared/flags'
import { computeAbandonStats } from '@shared/analysis/abandon'
import {
  dungeonParseStats,
  levelParseStats,
  peakBestParses,
  peakBracketProfile,
  peakConsistency,
  peakFights
} from '@shared/analysis/dungeons'
import { computeReliability, mergeVisibleRuns } from '@shared/analysis/reliability'
import { parseTrend, stddev, weeklyBuckets } from '@shared/analysis/trends'
import { computeRanking } from '@shared/analysis/ranking'
import { generateSummary } from '@shared/analysis/summary'
import { playerTags } from '@shared/analysis/tags'

const NOW = Date.UTC(2026, 6, 8) // Wed 2026-07-08

function run(daysAgo: number, level: number, upgrades: number, dungeon = 'Skyreach'): RioRun {
  return {
    dungeon,
    shortName: dungeon.slice(0, 4).toUpperCase(),
    mythicLevel: level,
    completedAt: new Date(NOW - daysAgo * 86_400_000).toISOString(),
    clearTimeMs: 1_700_000,
    parTimeMs: 1_800_000,
    numKeystoneUpgrades: upgrades,
    score: 100 + level,
    url: '',
    affixes: []
  }
}

describe('mergeVisibleRuns', () => {
  it('dedupes identical runs across lists and sorts newest first', () => {
    const a = run(1, 20, 1)
    const merged = mergeVisibleRuns([a, run(5, 18, 0)], [a], [run(2, 22, 2)])
    expect(merged).toHaveLength(3)
    expect(merged[0].mythicLevel).toBe(20)
    expect(merged[1].mythicLevel).toBe(22)
  })
})

describe('computeReliability', () => {
  it('returns null for empty input', () => {
    expect(computeReliability([])).toBeNull()
  })
  it('computes rates over the visible sample', () => {
    const stats = computeReliability(
      [run(1, 20, 1), run(2, 21, 0), run(3, 22, 2), run(20, 19, 1)],
      NOW
    )!
    expect(stats.sampleSize).toBe(4)
    expect(stats.timed).toBe(3)
    expect(stats.completionRate).toBeCloseTo(0.75)
    expect(stats.highestTimedLevel).toBe(22)
    expect(stats.runsLast7Days).toBe(3)
    expect(stats.runsLast14Days).toBe(3)
  })
})

// pure math over WclKeyRun[] — tested even while the feature is flag-disabled
describe('computeAbandonStats (WIP feature)', () => {
  const keyRun = (level: number, completed: boolean, daysAgo = 1): WclKeyRun => ({
    reportCode: 'abc',
    dungeon: 'Skyreach',
    encounterId: 61209,
    keystoneLevel: level,
    completed,
    timed: completed ? true : null,
    startTime: NOW - daysAgo * 86_400_000
  })

  it('returns null with no logged runs', () => {
    expect(computeAbandonStats([])).toBeNull()
  })

  it('computes rate and per-level breakdown', () => {
    const stats = computeAbandonStats([
      keyRun(24, false, 1),
      keyRun(24, true, 2),
      keyRun(23, true, 3),
      keyRun(23, true, 4),
      keyRun(22, false, 10)
    ])!
    expect(stats.totalRuns).toBe(5)
    expect(stats.abandoned).toBe(2)
    expect(stats.abandonRate).toBeCloseTo(0.4)
    expect(stats.byLevel[0]).toEqual({ level: 24, total: 2, abandoned: 1 })
    expect(stats.byLevel[2]).toEqual({ level: 22, total: 1, abandoned: 1 })
    expect(stats.lastAbandonedAt).toBe(NOW - 86_400_000)
  })
})

describe('weeklyBuckets', () => {
  it('buckets timed vs depleted per week including empty weeks', () => {
    const buckets = weeklyBuckets([run(1, 20, 1), run(2, 20, 0), run(30, 18, 1)], 6, NOW)
    expect(buckets).toHaveLength(6)
    const last = buckets[buckets.length - 1]
    expect(last.timed).toBe(1)
    expect(last.depleted).toBe(1)
    expect(buckets.reduce((a, b) => a + b.timed + b.depleted, 0)).toBe(3)
  })
})

describe('dungeon parse stats', () => {
  const p = (encounterId: number, level: number | null, pct: number): WclRankTimelinePoint => ({
    startTime: NOW,
    rankPercent: pct,
    amount: 1e6,
    spec: null,
    encounterId,
    encounterName: `Dungeon ${encounterId}`,
    keystoneLevel: level,
    reportCode: null,
    fightId: null
  })

  it('levelParseStats: best/median at level, consistency within 2 levels', () => {
    const pts = [p(1, 22, 90), p(1, 22, 70), p(1, 21, 50), p(1, 20, 30), p(1, 19, 10)]
    const s = levelParseStats(pts, 22)!
    expect(s.best).toBe(90)
    expect(s.median).toBe(80)
    expect(s.count).toBe(2)
    // 22, 21, 20 included; 19 excluded
    expect(s.consistency).toBeCloseTo((90 + 70 + 50 + 30) / 4)
  })

  it('levelParseStats returns null when the level has no parses', () => {
    expect(levelParseStats([p(1, 20, 50)], 22)).toBeNull()
  })

  it('peakFights picks the best linkable parse at each dungeon max level', () => {
    const withReport = (
      pt: WclRankTimelinePoint,
      code: string | null,
      fight: number | null
    ): WclRankTimelinePoint => ({ ...pt, reportCode: code, fightId: fight })
    const fights = peakFights([
      withReport(p(1, 22, 60), 'AAA', 3),
      withReport(p(1, 22, 90), 'BBB', 7), // best at max level → picked
      withReport(p(1, 20, 99), 'CCC', 1), // below max level → ignored
      withReport(p(2, 24, 50), null, null), // unlinkable → dungeon skipped
      p(3, null, 80) // raid point → ignored
    ])
    expect(fights).toHaveLength(1)
    expect(fights[0]).toMatchObject({ reportCode: 'BBB', fightId: 7, level: 22 })
  })

  it('dungeonParseStats groups per dungeon at max level, skips raid points', () => {
    const rows = dungeonParseStats([
      p(1, 22, 90),
      p(1, 20, 40),
      p(2, 24, 60),
      p(3, null, 99) // raid parse — no key level
    ])
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ encounterId: 2, level: 24, best: 60 })
    expect(rows[1]).toMatchObject({ encounterId: 1, level: 22, best: 90, count: 1 })
    expect(rows[1].parseCount).toBe(2)
  })
})

describe('parseTrend', () => {
  const pt = (daysAgo: number, pct: number): WclRankTimelinePoint => ({
    startTime: NOW - daysAgo * 86_400_000,
    rankPercent: pct,
    amount: 1e6,
    spec: null,
    encounterId: 1,
    encounterName: 'X',
    keystoneLevel: null,
    reportCode: null,
    fightId: null
  })
  it('detects improvement between earlier and recent thirds', () => {
    const points = [pt(30, 50), pt(25, 52), pt(20, 55), pt(15, 53), pt(5, 80), pt(2, 85), pt(1, 90)]
    const t = parseTrend(points)!
    expect(t.delta).toBeGreaterThan(20)
    expect(t.recentAvg).toBeGreaterThan(t.earlierAvg)
  })
  it('needs at least 4 points', () => {
    expect(parseTrend([pt(1, 50), pt(2, 60), pt(3, 70)])).toBeNull()
  })
  it('stddev of identical values is 0', () => {
    expect(stddev([70, 70, 70])).toBe(0)
  })
})

describe('computeRanking', () => {
  const reliability = computeReliability([run(1, 22, 1), run(2, 23, 2), run(3, 21, 0)], NOW)
  it('renormalizes when factors lack data', () => {
    const r = computeRanking({ mythicPlusScore: 3000, reliability }, DEFAULT_WEIGHTS)
    expect(r.dataCoverage).toBeLessThan(1)
    expect(r.dataCoverage).toBeGreaterThan(0)
    expect(r.score).toBeGreaterThan(0)
    expect(r.score).toBeLessThanOrEqual(100)
    // contributions of no-data factors are zero
    for (const f of r.factors) if (f.value == null) expect(f.contribution).toBe(0)
  })
  it('scores 0 coverage when no data at all', () => {
    const r = computeRanking({ mythicPlusScore: null, reliability: null }, DEFAULT_WEIGHTS)
    expect(r.score).toBe(0)
    expect(r.dataCoverage).toBe(0)
  })
  it('higher near-peak consistency produces higher scores, all else equal', () => {
    const lo = computeRanking(
      { mythicPlusScore: 3000, reliability, peakConsistency: { share: 0.2, count: 10 } },
      DEFAULT_WEIGHTS
    )
    const hi = computeRanking(
      { mythicPlusScore: 3000, reliability, peakConsistency: { share: 0.9, count: 10 } },
      DEFAULT_WEIGHTS
    )
    expect(hi.score).toBeGreaterThan(lo.score)
  })
  it('volatility rework: median/trend factors are gone, brackets outweigh everything', () => {
    const r = computeRanking({ mythicPlusScore: 3000, reliability: null }, DEFAULT_WEIGHTS)
    const keys = r.factors.map((f) => f.key)
    expect(keys).not.toContain('wclMedianParse')
    expect(keys).not.toContain('improvementTrend')
    // weight order: Peak Parse Brackets first, Parse Consistency second
    const w = DEFAULT_WEIGHTS as unknown as Record<string, number>
    const sorted = Object.entries(w).sort((a, b) => b[1] - a[1])
    expect(sorted[0][0]).toBe('parseBrackets')
    expect(sorted[1][0]).toBe('parseConsistency')
    expect(w.mythicPlusScore).toBeLessThan(w.parseConsistency)
  })
  it('M+ score uses the top-heavy 2000–4500 curve (2000 and below → 0)', () => {
    const at = (score: number) =>
      computeRanking({ mythicPlusScore: score, reliability: null }, DEFAULT_WEIGHTS).factors.find(
        (f) => f.key === 'mythicPlusScore'
      )!.value!
    expect(at(4500)).toBe(100)
    expect(at(4800)).toBe(100) // capped
    expect(at(2000)).toBe(0) // the floor
    expect(at(1200)).toBe(0) // below the floor stays 0, never negative
    expect(at(4000)).toBeCloseTo(100 * Math.pow((4000 - 2000) / 2500, 2.5), 5)
    // the whole point: 4.3k must be worth a LOT more than 4.0k
    expect(at(4300) - at(4000)).toBeGreaterThan(10)
    // and mid ratings sit LOW — the curve is more volatile than before
    expect(at(3000)).toBeLessThan(15)
    expect(at(3500)).toBeLessThan(35)
  })

  it('fewer deaths and more interrupts in best keys score higher', () => {
    const withFights = (avgDeaths: number, avgInterrupts: number) =>
      computeRanking(
        {
          mythicPlusScore: null,
          reliability: null,
          bestKeyFights: { fights: 8, avgDeaths, avgInterrupts }
        },
        DEFAULT_WEIGHTS
      )
    const clean = withFights(0.5, 4)
    const sloppy = withFights(3.5, 0.5)
    const get = (r: ReturnType<typeof computeRanking>, k: string) =>
      r.factors.find((f) => f.key === k)!.value!
    expect(get(clean, 'bestKeyDeaths')).toBeGreaterThan(get(sloppy, 'bestKeyDeaths'))
    expect(get(clean, 'bestKeyInterrupts')).toBeGreaterThan(get(sloppy, 'bestKeyInterrupts'))
    expect(clean.score).toBeGreaterThan(sloppy.score)
    // no fight data → factors excluded, not zeroed
    const none = withFights(0, 0)
    expect(none.factors.find((f) => f.key === 'bestKeyDeaths')!.value).not.toBeNull()
    const missing = computeRanking({ mythicPlusScore: null, reliability: null }, DEFAULT_WEIGHTS)
    expect(missing.factors.find((f) => f.key === 'bestKeyDeaths')!.value).toBeNull()
  })

  it('peak-parse bracket mix: orange-heavy beats grey-heavy, small samples excluded', () => {
    const pt = (rankPercent: number, level = 20): WclRankTimelinePoint => ({
      startTime: NOW,
      rankPercent,
      amount: 1e6,
      spec: null,
      encounterId: 1,
      encounterName: 'X',
      keystoneLevel: level,
      reportCode: null,
      fightId: null
    })
    const rank = (percents: number[]) =>
      computeRanking(
        {
          mythicPlusScore: null,
          reliability: null,
          bracketProfile: peakBracketProfile(percents.map((p) => pt(p)))
        },
        DEFAULT_WEIGHTS
      ).factors.find((f) => f.key === 'parseBrackets')!
    expect(rank([96, 97, 98, 99, 95]).value).toBe(100) // all orange
    expect(rank([5, 10, 3, 20, 8]).value).toBe(0) // all grey
    expect(rank([96, 96, 5, 5, 60]).value!).toBeCloseTo((100 + 100 + 0 + 0 + 55) / 5)
    expect(rank([96, 97]).value).toBeNull() // < 5 parses → no judgement
    // only PEAK-level parses count: 4 at peak (level 20) + lows at 15 don't reach the sample
    const mixed = peakBracketProfile([pt(96), pt(96), pt(96), pt(96), pt(5, 15), pt(5, 15)])
    expect(mixed!.total).toBe(4)

    // peakBestParses: ONE best parse per dungeon at the rio best-run level —
    // a junk depleted log at a HIGHER key must not become the anchor
    const withJunk = [
      pt(100, 25), pt(60, 25), // real best key: best parse 100
      pt(2, 26) // depleted higher log — ignored when rio says best is +25
    ]
    const anchored = peakBestParses(withJunk, [{ dungeon: 'X', mythicLevel: 25 }])
    expect(anchored).toHaveLength(1)
    expect(anchored[0].rankPercent).toBe(100)
    // without a rio run it falls back to the highest logged level
    const fallback = peakBestParses(withJunk, [])
    expect(fallback[0].rankPercent).toBe(2)

    // peak consistency = share of near-peak parses that hit blue (≥50); wild
    // low-key parses must NOT count, and volume alone must not hurt
    const steadyAtPeak = peakConsistency([
      pt(80, 20), pt(82, 20), pt(81, 19), pt(79, 18), pt(30, 18),
      pt(5, 10), pt(95, 10) // low-key parses excluded from the pool
    ])
    expect(steadyAtPeak!.count).toBe(5)
    expect(steadyAtPeak!.share).toBeCloseTo(4 / 5)
    expect(peakConsistency([pt(80), pt(80), pt(80)])).toBeNull() // < 5 → no judgement
  })

  it('abandonRate factor exists only behind ABANDONED_RUNS_ENABLED', () => {
    const mk = (completed: boolean, i: number): WclKeyRun => ({
      reportCode: 'x',
      dungeon: 'D',
      encounterId: 1,
      keystoneLevel: 20,
      completed,
      timed: completed ? true : null,
      startTime: NOW - i * 3_600_000
    })
    const r = computeRanking(
      {
        mythicPlusScore: 2000,
        reliability,
        abandon: computeAbandonStats([mk(true, 1), mk(false, 2), mk(false, 3), mk(true, 4)])
      },
      DEFAULT_WEIGHTS
    )
    // stays correct when the WIP flag flips: gated factor appears with it
    expect(r.factors.some((f) => f.key === 'abandonRate')).toBe(ABANDONED_RUNS_ENABLED)
  })
})

describe('playerTags', () => {
  const manyRuns = (upgrades: number): RioRun[] =>
    Array.from({ length: 10 }, (_, i) => run((i + 1) * 0.5, 20, upgrades))

  it('returns no tags without data', () => {
    expect(playerTags({ reliability: null, trend: null }, NOW)).toEqual([])
  })

  it('tags reliable, active timers as good', () => {
    const tags = playerTags(
      { reliability: computeReliability(manyRuns(1), NOW), trend: null },
      NOW
    )
    const labels = tags.map((t) => t.label)
    expect(labels).toContain('Times keys')
    expect(labels).toContain('Very active')
    expect(tags.every((t) => t.tone === 'good')).toBe(true)
  })

  it('tags depleting and inactivity as bad', () => {
    const stale = [run(20, 20, 0), ...Array.from({ length: 9 }, (_, i) => run(21 + i, 20, 0))]
    const tags = playerTags(
      { reliability: computeReliability(stale, NOW), trend: null },
      NOW
    )
    const labels = tags.map((t) => t.label)
    expect(labels).toContain('Depletes keys')
    expect(labels).toContain('Inactive 2w+')
  })

  it('tags deaths/interrupts on peak keys with min-sample and healer guards', () => {
    const base = { reliability: null, trend: null }
    // clean, kick-happy player
    const clean = playerTags(
      { ...base, bestKeyFights: { fights: 8, avgDeaths: 0.2, avgInterrupts: 22 }, role: 'dps' },
      NOW
    ).map((t) => t.label)
    expect(clean).toContain('Rarely dies')
    expect(clean).toContain('Active kicker')
    // sloppy, kick-less dps
    const sloppy = playerTags(
      { ...base, bestKeyFights: { fights: 8, avgDeaths: 3.1, avgInterrupts: 1 }, role: 'dps' },
      NOW
    ).map((t) => t.label)
    expect(sloppy).toContain('Dies a lot')
    expect(sloppy).toContain('Never kicks')
    // healers are never kick-shamed
    const healer = playerTags(
      { ...base, bestKeyFights: { fights: 8, avgDeaths: 1, avgInterrupts: 1 }, role: 'healer' },
      NOW
    ).map((t) => t.label)
    expect(healer).not.toContain('Never kicks')
    // too few fights → no judgement
    const few = playerTags(
      { ...base, bestKeyFights: { fights: 3, avgDeaths: 4, avgInterrupts: 0 }, role: 'dps' },
      NOW
    )
    expect(few).toEqual([])
  })

  it('sorts good tags before bad ones', () => {
    const pts: WclRankTimelinePoint[] = Array.from({ length: 12 }, (_, i) => ({
      startTime: NOW - (12 - i) * 86_400_000,
      rankPercent: i < 8 ? 90 : 20, // high avg early, collapsing late → good + bad tags
      amount: 1e6,
      spec: null,
      encounterId: 1,
      encounterName: 'X',
      keystoneLevel: 20,
      reportCode: null,
      fightId: null
    }))
    const tags = playerTags(
      {
        reliability: null,
        trend: parseTrend(pts),
        // 90% blue+ near peak → "Consistent" good tag alongside the bad trend tag
        peakConsistency: { share: 0.9, count: 12 }
      },
      NOW
    )
    expect(tags.length).toBeGreaterThan(1)
    const firstBad = tags.findIndex((t) => t.tone === 'bad')
    const lastGood = tags.map((t) => t.tone).lastIndexOf('good')
    expect(firstBad === -1 || firstBad > lastGood).toBe(true)
  })
})

describe('generateSummary', () => {
  it('produces traceable sentences from metrics', () => {
    const reliability = computeReliability([run(1, 22, 1), run(2, 23, 2)], NOW)
    const lines = generateSummary({
      character: {
        key: { region: 'eu', realm: 'x', name: 'y' },
        name: 'Testy',
        realmName: 'X',
        level: 80,
        faction: 'Horde',
        className: 'Shaman',
        classId: 7,
        activeSpec: 'Restoration',
        role: 'healer',
        guild: null,
        averageItemLevel: 300,
        equippedItemLevel: 300,
        achievementPoints: 0,
        lastLoginTimestamp: NOW,
        avatarUrl: null,
        mainRawUrl: null
      },
      score: 2800,
      reliability,
      // generateSummary itself is not flag-gated — useAnalysis passes null
      // while the WIP flag is off, which skips the sentence
      abandon: computeAbandonStats([
        {
          reportCode: 'x',
          dungeon: 'D',
          encounterId: 1,
          keystoneLevel: 22,
          completed: false,
          timed: null,
          startTime: NOW - 86_400_000
        },
        {
          reportCode: 'x',
          dungeon: 'D',
          encounterId: 1,
          keystoneLevel: 22,
          completed: true,
          timed: true,
          startTime: NOW - 2 * 86_400_000
        }
      ]),
      trend: null,
      metricLabel: 'HPS',
      ranking: null,
      now: NOW
    })
    expect(lines[0]).toContain('Active Restoration Shaman')
    expect(lines[0]).toContain('2800')
    expect(lines.join(' ')).toContain('Abandoned 1 of 2 logged keys')
  })
})
