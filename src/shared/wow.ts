import type { Role } from './types'

/** Blizzard class ID → canonical class name. */
export const CLASS_NAMES: Record<number, string> = {
  1: 'Warrior',
  2: 'Paladin',
  3: 'Hunter',
  4: 'Rogue',
  5: 'Priest',
  6: 'Death Knight',
  7: 'Shaman',
  8: 'Mage',
  9: 'Warlock',
  10: 'Monk',
  11: 'Druid',
  12: 'Demon Hunter',
  13: 'Evoker'
}

/** Official class colors (hex) keyed by class name. */
export const CLASS_COLORS: Record<string, string> = {
  Warrior: '#C69B6D',
  Paladin: '#F48CBA',
  Hunter: '#AAD372',
  Rogue: '#FFF468',
  Priest: '#FFFFFF',
  'Death Knight': '#C41E3A',
  Shaman: '#0070DD',
  Mage: '#3FC7EB',
  Warlock: '#8788EE',
  Monk: '#00FF98',
  Druid: '#FF7C0A',
  'Demon Hunter': '#A330C9',
  Evoker: '#33937F'
}

/** spec name → role, disambiguated by class where needed. */
const HEALER_SPECS = new Set([
  'Restoration', // Druid + Shaman
  'Holy', // Paladin + Priest
  'Discipline',
  'Mistweaver',
  'Preservation'
])

const TANK_SPECS: Record<string, string[]> = {
  Blood: ['Death Knight'],
  Vengeance: ['Demon Hunter'],
  Guardian: ['Druid'],
  Brewmaster: ['Monk'],
  Protection: ['Paladin', 'Warrior']
}

export function specToRole(spec: string | null, className: string | null): Role | null {
  if (!spec) return null
  if (HEALER_SPECS.has(spec)) return 'healer'
  const tankClasses = TANK_SPECS[spec]
  if (tankClasses && (!className || tankClasses.includes(className))) return 'tank'
  return 'dps'
}

/**
 * Community short forms for every spec — compare cards use these so the
 * "Spec Class · Realm" line never truncates. Ambiguous same-name specs
 * (Frost, Holy, Protection, Restoration) share one abbreviation; the class
 * name beside it disambiguates. Unknown future specs fall back to the first
 * 4 letters, so nothing ever overflows.
 */
const SPEC_ABBREV: Record<string, string> = {
  // Death Knight
  blood: 'Blood',
  unholy: 'UH',
  // Demon Hunter
  havoc: 'Havoc',
  vengeance: 'Veng',
  devourer: 'Dev',
  // Druid
  balance: 'Boomy',
  feral: 'Feral',
  guardian: 'Bear',
  // Evoker
  devastation: 'Deva',
  preservation: 'Pres',
  augmentation: 'Aug',
  // Hunter
  'beast mastery': 'BM',
  marksmanship: 'MM',
  survival: 'Surv',
  // Mage
  arcane: 'Arcane',
  fire: 'Fire',
  frost: 'Frost', // Mage + DK
  // Monk
  brewmaster: 'Brew',
  mistweaver: 'MW',
  windwalker: 'WW',
  // Paladin
  retribution: 'Ret',
  protection: 'Prot', // Paladin + Warrior
  holy: 'Holy', // Paladin + Priest
  // Priest
  discipline: 'Disc',
  shadow: 'Shadow',
  // Rogue
  assassination: 'Sin',
  outlaw: 'Outlaw',
  subtlety: 'Sub',
  // Shaman
  elemental: 'Ele',
  enhancement: 'Enh',
  restoration: 'Resto', // Shaman + Druid
  // Warlock
  affliction: 'Affli',
  demonology: 'Demo',
  destruction: 'Destro',
  // Warrior
  arms: 'Arms',
  fury: 'Fury'
}

export function specAbbrev(spec: string | null | undefined): string | null {
  if (!spec) return null
  return SPEC_ABBREV[spec.toLowerCase()] ?? (spec.length > 6 ? spec.slice(0, 4) : spec)
}

/** Score → raider.io-style tier color for M+ ratings. */
export function scoreColor(score: number): string {
  if (score >= 3500) return '#ff8000' // legendary
  if (score >= 3000) return '#f97316'
  if (score >= 2500) return '#a335ee' // epic
  if (score >= 2000) return '#8b5cf6'
  if (score >= 1500) return '#0070dd' // rare
  if (score >= 1000) return '#38bdf8'
  if (score >= 500) return '#1eff00' // uncommon
  return '#9ca3af'
}

/** WCL parse percent → bracket color (grey/green/blue/purple/orange/pink/gold). */
export function parseColor(percent: number): string {
  if (percent >= 100) return '#e5cc80'
  if (percent >= 99) return '#e268a8'
  if (percent >= 95) return '#ff8000'
  if (percent >= 75) return '#a335ee'
  if (percent >= 50) return '#0070dd'
  if (percent >= 25) return '#1eff00'
  return '#666d70'
}

/** Brightened bracket colors for SMALL text on dark surfaces (WCAG-friendly). */
export function parseColorText(percent: number): string {
  if (percent >= 100) return '#ecd9a3'
  if (percent >= 99) return '#ef91c0'
  if (percent >= 95) return '#ff9a33'
  if (percent >= 75) return '#bf7bff'
  if (percent >= 50) return '#4da6ff'
  if (percent >= 25) return '#4be36a'
  return '#9aa0a6'
}

export function parseBracketName(percent: number): string {
  if (percent >= 100) return 'gold'
  if (percent >= 99) return 'pink'
  if (percent >= 95) return 'orange'
  if (percent >= 75) return 'purple'
  if (percent >= 50) return 'blue'
  if (percent >= 25) return 'green'
  return 'grey'
}
