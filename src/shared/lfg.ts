import type { CharacterKey, Region } from './types'

/**
 * Parser for the JSON that raider.io's LFG tool exports (the small magnifying
 * glass at the bottom of LFG copies all applicant data):
 *
 *   {"group":["1-Iari-ravencrest"],
 *    "queue":["1-Bombah-tarren-mill", ["1-Eyu-frostmane","2-Hoignar-amanthul"]],
 *    "activity":486, "region":"eu"}
 *
 * Entries are "{count}-{Name}-{realm-slug}". WoW character names never contain
 * a dash, but realm slugs do ("tarren-mill") — so split on the FIRST two
 * dashes only. Nested arrays are premade parties; they flatten into the same
 * list. Players are deduped by realm+name. Only `queue` entries become cards —
 * `group` members are the paster's own party.
 */
const REGIONS: Region[] = ['eu', 'us', 'kr', 'tw']

const ENTRY_RE = /^(\d+)-([^-]+)-([a-z0-9-]+)$/i

function parseEntry(raw: unknown, region: Region, out: CharacterKey[]): void {
  if (Array.isArray(raw)) {
    for (const inner of raw) parseEntry(inner, region, out)
    return
  }
  if (typeof raw !== 'string') return
  const m = raw.trim().match(ENTRY_RE)
  if (!m) return
  out.push({ region, realm: m[3].toLowerCase(), name: m[2].toLowerCase() })
}

export function parseLfgExport(text: string): { players: CharacterKey[]; region: Region } | null {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return null
  }
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null
  const j = json as { group?: unknown; queue?: unknown; region?: unknown }
  if (!Array.isArray(j.group) && !Array.isArray(j.queue)) return null

  const region: Region = REGIONS.includes(j.region as Region) ? (j.region as Region) : 'eu'
  // ONLY the queue: `group` members are already in the party — no need to
  // scout your own teammates on every paste
  const all: CharacterKey[] = []
  for (const entry of Array.isArray(j.queue) ? j.queue : []) {
    parseEntry(entry, region, all)
  }

  const seen = new Set<string>()
  const players = all.filter((p) => {
    const id = `${p.realm}/${p.name}`
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })
  return players.length ? { players, region } : null
}
