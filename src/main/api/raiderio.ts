import type {
  CharacterKey,
  CharSearchResult,
  RioProfile,
  RioRun,
  RioSeasonScore
} from '@shared/types'
import { getStore } from '../cache/db'
import { AppError } from './errors'
import { fetchJson } from './http'

const BASE = 'https://raider.io/api/v1'

const FIELDS = [
  'gear',
  'guild',
  'mythic_plus_scores_by_season:current:previous:season-tww-2:season-tww-1',
  'mythic_plus_best_runs:all',
  'mythic_plus_alternate_runs:all',
  'mythic_plus_recent_runs',
  'mythic_plus_weekly_highest_level_runs',
  'mythic_plus_previous_weekly_highest_level_runs'
].join(',')

interface RioRunRaw {
  dungeon: string
  short_name: string
  mythic_level: number
  completed_at: string
  clear_time_ms: number
  par_time_ms: number
  num_keystone_upgrades: number
  score: number
  url: string
  affixes?: { name: string }[]
}

interface RioProfileRaw {
  name: string
  race: string
  class: string
  active_spec_name: string | null
  active_spec_role: string | null
  faction: string
  region: string
  realm: string
  profile_url: string
  thumbnail_url: string | null
  last_crawled_at: string | null
  guild?: { name: string } | null
  gear?: { item_level_equipped: number } | null
  mythic_plus_scores_by_season?: {
    season: string
    scores: { all: number; dps: number; healer: number; tank: number }
    segments?: Record<string, { score: number; color: string }>
  }[]
  mythic_plus_best_runs?: RioRunRaw[]
  mythic_plus_alternate_runs?: RioRunRaw[]
  mythic_plus_recent_runs?: RioRunRaw[]
  mythic_plus_weekly_highest_level_runs?: RioRunRaw[]
  mythic_plus_previous_weekly_highest_level_runs?: RioRunRaw[]
}

const mapRun = (r: RioRunRaw): RioRun => ({
  dungeon: r.dungeon,
  shortName: r.short_name,
  mythicLevel: r.mythic_level,
  completedAt: r.completed_at,
  clearTimeMs: r.clear_time_ms,
  parTimeMs: r.par_time_ms,
  numKeystoneUpgrades: r.num_keystone_upgrades,
  score: r.score,
  url: r.url,
  affixes: (r.affixes ?? []).map((a) => a.name)
})

// ---------- character search (typeahead) ----------

interface SearchResponseRaw {
  matches?: {
    type: string
    data: {
      name: string
      faction?: string
      region: { slug: string }
      realm: { name: string; slug: string }
      class?: { name: string }
    }
  }[]
}

/**
 * Prefix search across all realms via raider.io's public site-search endpoint
 * (Blizzard offers no character search API). Debounced by the renderer and
 * cached briefly here.
 */
export async function searchCharacters(
  term: string,
  region?: string
): Promise<CharSearchResult[]> {
  const q = term.trim().toLowerCase()
  if (q.length < 2) return []
  const all = await getStore().cached<CharSearchResult[]>(`rio:search:${q}`, 3600, async () => {
    const raw = await fetchJson<SearchResponseRaw>(
      `${BASE.replace('/api/v1', '/api')}/search?term=${encodeURIComponent(q)}`,
      'raiderio',
      `Character search "${term}"`
    )
    return (raw.matches ?? [])
      .filter((m) => m.type === 'character')
      .map((m) => ({
        name: m.data.name,
        realmName: m.data.realm.name,
        realmSlug: m.data.realm.slug,
        region: m.data.region.slug,
        className: m.data.class?.name ?? null,
        faction: m.data.faction ?? null
      }))
  })
  // Region-strict: with a region selected, cross-region matches are dropped
  // entirely — the typeahead and import resolution must never suggest them.
  if (!region) return all
  return all.filter((c) => c.region === region)
}

export async function getRioProfile(key: CharacterKey): Promise<RioProfile> {
  return getStore().cached(`rio:profile:${key.region}/${key.realm}/${key.name}`, 900, async () => {
    const params = new URLSearchParams({
      region: key.region,
      realm: key.realm,
      name: key.name,
      fields: FIELDS
    })
    let raw: RioProfileRaw
    try {
      raw = await fetchJson<RioProfileRaw>(
        `${BASE}/characters/profile?${params}`,
        'raiderio',
        `Raider.IO profile for "${key.name}"`
      )
    } catch (err) {
      if (err instanceof AppError && err.code === 'BAD_REQUEST') {
        // raider.io responds 400 for unknown characters
        throw new AppError(
          'NOT_FOUND',
          'raiderio',
          `"${key.name}" on ${key.realm} was not found on Raider.IO.`
        )
      }
      throw err
    }
    const scoresBySeason: RioSeasonScore[] = (raw.mythic_plus_scores_by_season ?? [])
      .filter((s) => s.scores)
      .map((s) => ({ season: s.season, scores: s.scores, segments: s.segments }))
    return {
      name: raw.name,
      realm: raw.realm,
      region: raw.region,
      class: raw.class,
      activeSpec: raw.active_spec_name,
      activeRole: raw.active_spec_role,
      faction: raw.faction,
      thumbnailUrl: raw.thumbnail_url,
      profileUrl: raw.profile_url,
      guild: raw.guild?.name ?? null,
      itemLevel: raw.gear?.item_level_equipped ?? null,
      lastCrawledAt: raw.last_crawled_at,
      scoresBySeason,
      bestRuns: (raw.mythic_plus_best_runs ?? []).map(mapRun),
      alternateRuns: (raw.mythic_plus_alternate_runs ?? []).map(mapRun),
      recentRuns: (raw.mythic_plus_recent_runs ?? []).map(mapRun),
      weeklyHighestRuns: (raw.mythic_plus_weekly_highest_level_runs ?? []).map(mapRun),
      previousWeeklyHighestRuns: (raw.mythic_plus_previous_weekly_highest_level_runs ?? []).map(
        mapRun
      )
    }
  })
}
