import { describe, expect, it } from 'vitest'
import type { RioRun, WclKeyRun, WclRankTimelinePoint } from '@shared/types'
import { DEFAULT_WEIGHTS } from '@shared/types'
import { computeAbandonStats } from '@shared/analysis/abandon'
import { dungeonParseStats, levelParseStats } from '@shared/analysis/dungeons'
import { computeReliability, mergeVisibleRuns } from '@shared/analysis/reliability'
import { parseTrend, stddev, weeklyBuckets } from '@shared/analysis/trends'
import { computeRanking } from '@shared/analysis/ranking'
import { generateSummary } from '@shared/analysis/summary'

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

describe('computeAbandonStats', () => {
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
    keystoneLevel: level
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
    keystoneLevel: null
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
    const r = computeRanking(
      { mythicPlusScore: 3000, reliability, abandon: null, wclMedianParse: null, parseTrend: null },
      DEFAULT_WEIGHTS
    )
    expect(r.dataCoverage).toBeLessThan(1)
    expect(r.dataCoverage).toBeGreaterThan(0)
    expect(r.score).toBeGreaterThan(0)
    expect(r.score).toBeLessThanOrEqual(100)
    // contributions of no-data factors are zero
    for (const f of r.factors) if (f.value == null) expect(f.contribution).toBe(0)
  })
  it('scores 0 coverage when no data at all', () => {
    const r = computeRanking(
      { mythicPlusScore: null, reliability: null, abandon: null, wclMedianParse: null, parseTrend: null },
      DEFAULT_WEIGHTS
    )
    expect(r.score).toBe(0)
    expect(r.dataCoverage).toBe(0)
  })
  it('higher parses produce higher scores, all else equal', () => {
    const lo = computeRanking(
      { mythicPlusScore: 2000, reliability, abandon: null, wclMedianParse: 30, parseTrend: null },
      DEFAULT_WEIGHTS
    )
    const hi = computeRanking(
      { mythicPlusScore: 2000, reliability, abandon: null, wclMedianParse: 95, parseTrend: null },
      DEFAULT_WEIGHTS
    )
    expect(hi.score).toBeGreaterThan(lo.score)
  })
  it('abandoning keys lowers the score', () => {
    const mk = (completed: boolean, i: number) => ({
      reportCode: 'x',
      dungeon: 'D',
      encounterId: 1,
      keystoneLevel: 20,
      completed,
      timed: completed ? true : null,
      startTime: NOW - i * 3_600_000
    })
    const clean = computeRanking(
      {
        mythicPlusScore: 2000,
        reliability,
        abandon: computeAbandonStats([mk(true, 1), mk(true, 2), mk(true, 3), mk(true, 4)]),
        wclMedianParse: 60,
        parseTrend: null
      },
      DEFAULT_WEIGHTS
    )
    const flaky = computeRanking(
      {
        mythicPlusScore: 2000,
        reliability,
        abandon: computeAbandonStats([mk(true, 1), mk(false, 2), mk(false, 3), mk(true, 4)]),
        wclMedianParse: 60,
        parseTrend: null
      },
      DEFAULT_WEIGHTS
    )
    expect(clean.score).toBeGreaterThan(flaky.score)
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
