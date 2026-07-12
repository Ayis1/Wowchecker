import { describe, expect, it } from 'vitest'
import type { WclFightStats } from '@shared/types'
import { specMetricAvg, specMetricFor } from '@shared/analysis/specMetric'
import { parseFightExtras } from '../src/main/api/warcraftlogs'

const fight = (extra: Partial<WclFightStats>): WclFightStats => ({
  reportCode: 'x',
  fightId: 1,
  deaths: 0,
  interrupts: 0,
  ...extra
})

describe('parseFightExtras', () => {
  // shapes mirror live report JSON from this server (probe 2026-07-12)
  const casts = {
    data: {
      entries: [
        {
          name: 'Speculation',
          total: 1171,
          activeTime: 1655157,
          abilities: [
            { name: 'Devour', total: 524 },
            { name: 'Collapsing Star', total: 103 }
          ]
        },
        { name: 'Vibezz', total: 1564, activeTime: 1662115, abilities: [] }
      ]
    }
  }
  const buffs = {
    data: {
      totalTime: 1794000,
      auras: [
        { name: 'Ebon Might', totalUptime: 1536785, totalUses: 100 },
        { name: 'Ebon Might', totalUptime: 1536772, totalUses: 50 },
        // the REAL meta windows: long avg duration per use
        { name: 'Void Metamorphosis', totalUptime: 976566, totalUses: 21 },
        // sub-second tick aura with the same name must NOT win
        { name: 'Void Metamorphosis', totalUptime: 792353, totalUses: 1027 }
      ]
    }
  }

  it('extracts player-attributed casts, EM uptime and the true meta windows', () => {
    const x = parseFightExtras(casts, buffs, 1794000, 'speculation')
    expect(x.casts).toBe(1171)
    expect(x.activeMs).toBe(1655157)
    expect(x.stars).toBe(103)
    expect(x.metas).toBe(21) // longest-avg-duration aura, not the 1027-use ticker
    expect(x.emUptimePct!).toBeCloseTo((1536785 / 1794000) * 100, 1)
  })

  it('yields nulls when tables are missing instead of fabricating', () => {
    const x = parseFightExtras(null, null, null, 'nobody')
    expect(x.casts).toBeNull()
    expect(x.emUptimePct).toBeNull()
    expect(x.metas).toBeNull()
  })
})

describe('specMetricFor / specMetricAvg', () => {
  it('picks EM uptime for Augmentation, stars/meta for Devourer, activity otherwise', () => {
    expect(specMetricFor('Augmentation').header).toBe('Ebon Might')
    expect(specMetricFor('Devourer').header).toBe('Stars / Meta')
    expect(specMetricFor('Guardian').header).toBe('Active Time')
    expect(specMetricFor(null).header).toBe('Active Time')
  })

  it('computes and normalizes each metric', () => {
    const aug = specMetricFor('Augmentation')
    expect(aug.compute(fight({ emUptimePct: 87 }))).toBe(87)
    expect(aug.normalize(90)).toBe(100)
    expect(aug.normalize(50)).toBe(0)

    const dev = specMetricFor('Devourer')
    expect(dev.compute(fight({ stars: 103, metas: 21 }))!).toBeCloseTo(4.9, 1)
    expect(dev.normalize(5)).toBe(100)
    expect(dev.compute(fight({ stars: 103, metas: 0 }))).toBeNull()

    const act = specMetricFor('Arms')
    expect(act.compute(fight({ activeMs: 92, fightMs: 100 }))).toBeCloseTo(92)
    expect(act.compute(fight({ activeMs: null, fightMs: 100 }))).toBeNull()
  })

  it('averages over fights and requires 3+ measurable logs', () => {
    const def = specMetricFor('Augmentation')
    const fights = [
      fight({ emUptimePct: 80 }),
      fight({ emUptimePct: 90 }),
      fight({ emUptimePct: 85 }),
      fight({ emUptimePct: null })
    ]
    const res = specMetricAvg(def, fights)!
    expect(res.fights).toBe(3)
    expect(res.avg).toBeCloseTo(85)
    expect(specMetricAvg(def, fights.slice(0, 2))).toBeNull()
  })
})
