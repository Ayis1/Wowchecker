import { describe, expect, it } from 'vitest'
import type { OcrWord } from '@shared/ocr'
import { extractCandidates, findNameColumn } from '@shared/ocr'

describe('extractCandidates', () => {
  it('finds cross-realm Name-Realm applicants and slugs the realm', () => {
    const text = `Applicants (3)
      Thundermend-TarrenMill  ilvl 305  2450
      Shadowfele-Twisting-Nether Tank
      Palafrend  Healer 2900`
    const out = extractCandidates(text)
    const names = out.map((c) => c.name)
    expect(names).toContain('Thundermend')
    expect(names).toContain('Shadowfele')
    expect(names).toContain('Palafrend')
    expect(out.find((c) => c.name === 'Thundermend')?.realmGuess).toBe('tarrenmill')
    expect(out.find((c) => c.name === 'Shadowfele')?.realmGuess).toBe('twisting-nether')
    expect(out.find((c) => c.name === 'Palafrend')?.realmGuess).toBeNull()
  })

  it('filters UI words, spec names and short garbage', () => {
    const text = 'Tank Healer Damage Restoration Druid Invite Decline X9 ab Windwalker'
    expect(extractCandidates(text)).toHaveLength(0)
  })

  it('accepts accented WoW names', () => {
    const out = extractCandidates('Râyanmcdrood-Ysondre applied')
    expect(out[0]?.name).toBe('Râyanmcdrood')
    expect(out[0]?.realmGuess).toBe('ysondre')
  })

  it('dedupes repeated detections', () => {
    const out = extractCandidates('Fazo Fazo Fazo-TwistingNether')
    expect(out).toHaveLength(2) // bare name + realm-qualified are distinct rows
  })

  it('accepts Cyrillic names and filters Russian UI words', () => {
    const out = extractCandidates('Имя Роль Джасперхирох Танк Beelzebob')
    expect(out.map((c) => c.name)).toEqual(['Джасперхирох', 'Beelzebob'])
  })
})

describe('findNameColumn', () => {
  const w = (text: string, x0: number, y0: number, wpx = 90, h = 14): OcrWord => ({
    text,
    x0,
    y0,
    x1: x0 + wpx,
    y1: y0 + h
  })

  it('finds the left-aligned column of name rows and pads it', () => {
    const words = [
      w('Name', 40, 100), // header, filtered as UI word
      w('Role', 150, 100),
      w('iLvl', 230, 100),
      w('Thundermend', 40, 130),
      w('276', 230, 130),
      w('Beelzebob', 40, 160),
      w('281', 230, 160),
      w('Shadowfele', 41, 190),
      w('forming', 120, 300) // stray sentence text, different x
    ]
    const rect = findNameColumn(words)
    expect(rect).not.toBeNull()
    expect(rect!.left).toBeLessThanOrEqual(40)
    expect(rect!.top).toBeLessThanOrEqual(130)
    expect(rect!.left + rect!.width).toBeGreaterThanOrEqual(131) // covers name text + slack
    expect(rect!.top + rect!.height).toBeGreaterThanOrEqual(204)
    // excludes the iLvl column
    expect(rect!.left + rect!.width).toBeLessThan(230)
  })

  it('returns null when no repeated left edge exists', () => {
    const words = [w('Solo', 40, 100), w('Words', 300, 400)]
    expect(findNameColumn(words)).toBeNull()
  })

  it('ignores words clipped at the image edge (neighboring windows)', () => {
    const words = [
      w('Tim', 418, 100, 25), // x1 = 443 = image edge → clipped fragment
      w('Tim', 418, 130, 25),
      w('Tim', 418, 160, 25),
      w('Alicetta', 40, 100),
      w('Bobette', 40, 130)
    ]
    const rect = findNameColumn(words, 443)
    expect(rect).not.toBeNull()
    expect(rect!.left).toBeLessThanOrEqual(40)
    expect(rect!.left + rect!.width).toBeLessThan(400)
  })

  it('anchors on the Name header when name rows OCR poorly', () => {
    const words = [
      w('Name', 33, 172, 32, 8),
      w('Role', 141, 172, 26, 8),
      w('©', 82, 199, 20), // garbled Cyrillic name row
      w('Beelzebals', 33, 225),
      w('Your', 70, 303), // status text far below — outside the list
      w('group', 111, 306)
    ]
    const rect = findNameColumn(words, 443)
    expect(rect).not.toBeNull()
    expect(rect!.left).toBeLessThanOrEqual(33)
    expect(rect!.top).toBeGreaterThan(172) // below the header
    expect(rect!.left + rect!.width).toBeLessThanOrEqual(141) // stops before Role
    expect(rect!.top + rect!.height).toBeGreaterThanOrEqual(239) // covers both name rows
    expect(rect!.top + rect!.height).toBeLessThan(300) // excludes status text
  })
})
