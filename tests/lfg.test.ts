import { describe, expect, it } from 'vitest'
import { parseCharacterPaste, parseLfgExport } from '@shared/lfg'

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

  it('tags nested-array parties as stacks with distinct ordinals', () => {
    const res = parseLfgExport(SAMPLE)!
    // two premades in the sample → two ordinals, members share theirs
    expect(res.stacks['eu/frostmane/eyu']).toBe(1)
    expect(res.stacks['eu/amanthul/hoignar']).toBe(1)
    expect(res.stacks['eu/tarren-mill/dzusky']).toBe(2)
    expect(res.stacks['eu/tarren-mill/pommpad']).toBe(2)
    // solo applicants carry no stack
    expect(res.stacks['eu/tarren-mill/bombahdeath']).toBeUndefined()
    expect(Object.keys(res.stacks)).toHaveLength(4)
  })

  it('a nested array with a single valid player is not a stack', () => {
    const res = parseLfgExport(
      JSON.stringify({ queue: [['1-Solo-draenor'], '1-Other-kazzak'], region: 'eu' })
    )!
    expect(res.players).toHaveLength(2)
    expect(res.stacks).toEqual({})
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

describe('parseCharacterPaste', () => {
  it('parses the addon URL (raw unicode name, any base)', () => {
    expect(parseCharacterPaste('https://deplete.info/eu/howling-fjord/Стонподруг', 'us')).toEqual({
      region: 'eu',
      realm: 'howling-fjord',
      name: 'стонподруг'
    })
    expect(parseCharacterPaste('http://localhost:8787/us/area-52/Mekø/', 'eu')).toEqual({
      region: 'us',
      realm: 'area-52',
      name: 'mekø'
    })
  })

  it('parses percent-encoded names and bare region paths', () => {
    expect(
      parseCharacterPaste('https://deplete.info/eu/gordunni/%D0%A1%D1%82%D0%BE%D0%BD', 'eu')
    ).toEqual({ region: 'eu', realm: 'gordunni', name: 'стон' })
    expect(parseCharacterPaste('eu/twisting-nether/Fazo', 'us')).toEqual({
      region: 'eu',
      realm: 'twisting-nether',
      name: 'fazo'
    })
  })

  it('parses "Name-Realm" with the fallback region (accents, apostrophes, spaces)', () => {
    expect(parseCharacterPaste("Björn-Twisting Nether", 'eu')).toEqual({
      region: 'eu',
      realm: 'twisting-nether',
      name: 'björn'
    })
    expect(parseCharacterPaste("Ayis-Mal'Ganis", 'us')).toEqual({
      region: 'us',
      realm: 'malganis',
      name: 'ayis'
    })
  })

  it('rejects multi-line text, prose and LFG exports', () => {
    expect(parseCharacterPaste('Fazo-twisting-nether\nIari-ravencrest', 'eu')).toBeNull()
    expect(parseCharacterPaste('hello world this is not a character', 'eu')).toBeNull()
    expect(parseCharacterPaste(SAMPLE, 'eu')).toBeNull()
    // Cyrillic realm NAMES have latin slugs we cannot derive — must not guess
    expect(parseCharacterPaste('Стон-Гордунни', 'eu')).toBeNull()
  })
})
