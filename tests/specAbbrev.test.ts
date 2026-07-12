import { describe, expect, it } from 'vitest'
import { specAbbrev } from '@shared/wow'

/** Every live spec (as Blizzard's active_spec.name reports them). */
const ALL_SPECS = [
  'Blood', 'Frost', 'Unholy',
  'Havoc', 'Vengeance', 'Devourer',
  'Balance', 'Feral', 'Guardian', 'Restoration',
  'Devastation', 'Preservation', 'Augmentation',
  'Beast Mastery', 'Marksmanship', 'Survival',
  'Arcane', 'Fire',
  'Brewmaster', 'Mistweaver', 'Windwalker',
  'Holy', 'Protection', 'Retribution',
  'Discipline', 'Shadow',
  'Assassination', 'Outlaw', 'Subtlety',
  'Elemental', 'Enhancement',
  'Affliction', 'Demonology', 'Destruction',
  'Arms', 'Fury'
]

describe('specAbbrev', () => {
  it('covers every spec with a short form (≤ 6 chars, card line must not truncate)', () => {
    for (const spec of ALL_SPECS) {
      const short = specAbbrev(spec)
      expect(short, spec).toBeTruthy()
      expect(short!.length, `${spec} → ${short}`).toBeLessThanOrEqual(6)
    }
  })

  it('maps the signature examples the user called out', () => {
    expect(specAbbrev('Augmentation')).toBe('Aug')
    expect(specAbbrev('Devourer')).toBe('Dev')
    expect(specAbbrev('Retribution')).toBe('Ret')
    expect(specAbbrev('Restoration')).toBe('Resto')
  })

  it('disambiguation-free names pass through; unknown long names truncate to 4', () => {
    expect(specAbbrev('Fire')).toBe('Fire')
    expect(specAbbrev('Frost')).toBe('Frost')
    expect(specAbbrev('Futurespec')).toBe('Futu')
    expect(specAbbrev(null)).toBeNull()
  })
})
