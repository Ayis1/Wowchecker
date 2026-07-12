import { describe, expect, it } from 'vitest'
import { parseLfgExport } from '@shared/lfg'

const SAMPLE = JSON.stringify({
  group: ['1-Iari-ravencrest'],
  queue: [
    '1-Bombahdeath-tarren-mill',
    '1-Supasleyajin-ambossar',
    ['1-Eyu-frostmane', '2-Hoignar-amanthul'],
    '1-Gruld-dalaran',
    '2-Cappuccino-sanguino',
    '1-Freezekill-silvermoon',
    '1-Ek-bloodscalp',
    ['4-Dzusky-tarren-mill', '1-Pommpad-tarren-mill']
  ],
  activity: 486,
  region: 'eu'
})

describe('parseLfgExport', () => {
  it('parses QUEUE only (group members are your own party), nested parties, hyphenated realms', () => {
    const res = parseLfgExport(SAMPLE)!
    expect(res.region).toBe('eu')
    expect(res.players).toHaveLength(10)
    // group member excluded — already in the party
    expect(res.players).not.toContainEqual({ region: 'eu', realm: 'ravencrest', name: 'iari' })
    // hyphenated realm slug survives; only the first two dashes split
    expect(res.players).toContainEqual({ region: 'eu', realm: 'tarren-mill', name: 'bombahdeath' })
    // nested party members flatten in
    expect(res.players).toContainEqual({ region: 'eu', realm: 'amanthul', name: 'hoignar' })
  })

  it('group-only exports yield no cards', () => {
    expect(parseLfgExport(JSON.stringify({ group: ['1-Iari-ravencrest'], region: 'eu' }))).toBeNull()
  })

  it('dedupes players and lowercases names', () => {
    const res = parseLfgExport(
      JSON.stringify({ queue: ['1-Dzusky-tarren-mill', '3-Dzusky-tarren-mill'], region: 'us' })
    )!
    expect(res.players).toHaveLength(1)
    expect(res.region).toBe('us')
  })

  it('rejects non-LFG input without throwing', () => {
    expect(parseLfgExport('just some text')).toBeNull()
    expect(parseLfgExport('{"foo": 1}')).toBeNull()
    expect(parseLfgExport('[1,2,3]')).toBeNull()
    expect(parseLfgExport(JSON.stringify({ queue: ['garbage', 42] }))).toBeNull()
  })

  it('defaults unknown regions to eu and skips malformed entries', () => {
    const res = parseLfgExport(
      JSON.stringify({ queue: ['1-Ok-draenor', 'no-count-here-x', ''], region: 'zz' })
    )!
    expect(res.region).toBe('eu')
    expect(res.players).toHaveLength(1)
  })
})
