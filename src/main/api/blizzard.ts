import type {
  CharacterKey,
  CharacterSummary,
  KeystoneProfile,
  KeystoneRun,
  KeystoneSeasonDetails,
  RealmInfo,
  Region
} from '@shared/types'
import { specToRole } from '@shared/wow'
import { getStore } from '../cache/db'
import { AppError } from './errors'
import { fetchJson, OAuthToken } from './http'

const TOKEN_URL = 'https://oauth.battle.net/token'

let token: OAuthToken | null = null

function getToken(): OAuthToken {
  if (!token) {
    const id = process.env.BLIZZARD_CLIENT_ID
    const secret = process.env.BLIZZARD_CLIENT_SECRET
    if (!id || !secret)
      throw new AppError('AUTH_FAILED', 'blizzard', 'Blizzard API credentials missing from .env')
    token = new OAuthToken(TOKEN_URL, id, secret, 'blizzard')
  }
  return token
}

async function api<T>(
  region: Region,
  path: string,
  namespace: 'profile' | 'dynamic' | 'static',
  context: string
): Promise<T> {
  const t = await getToken().get()
  const sep = path.includes('?') ? '&' : '?'
  const url = `https://${region}.api.blizzard.com${path}${sep}namespace=${namespace}-${region}&locale=en_US`
  try {
    return await fetchJson<T>(url, 'blizzard', context, {
      headers: { Authorization: `Bearer ${t}` }
    })
  } catch (err) {
    // Token may have been revoked server-side; retry once with a fresh one.
    if (err instanceof AppError && err.code === 'AUTH_FAILED') {
      getToken().invalidate()
      const t2 = await getToken().get()
      return await fetchJson<T>(url, 'blizzard', context, {
        headers: { Authorization: `Bearer ${t2}` }
      })
    }
    throw err
  }
}

const charPath = (k: CharacterKey, suffix = ''): string =>
  `/profile/wow/character/${k.realm}/${encodeURIComponent(k.name.toLowerCase())}${suffix}`

// ---------- realms ----------

interface RealmIndexResponse {
  realms: { name: string; slug: string }[]
}

export async function getRealms(region: Region): Promise<RealmInfo[]> {
  return getStore().cached(`blizzard:realms:${region}`, 86_400, async () => {
    const data = await api<RealmIndexResponse>(
      region,
      '/data/wow/realm/index',
      'dynamic',
      'Realm list'
    )
    return data.realms
      .map((r) => ({ slug: r.slug, name: r.name }))
      .sort((a, b) => a.name.localeCompare(b.name))
  })
}

// ---------- character profile ----------

interface ProfileResponse {
  name: string
  level: number
  faction: { name: string }
  character_class: { name: string; id: number }
  active_spec?: { name: string }
  realm: { name: string; slug: string }
  guild?: { name: string }
  average_item_level: number
  equipped_item_level: number
  achievement_points: number
  last_login_timestamp?: number
}

interface MediaResponse {
  assets?: { key: string; value: string }[]
}

export async function getCharacter(key: CharacterKey): Promise<CharacterSummary> {
  return getStore().cached(`blizzard:char:${key.region}/${key.realm}/${key.name}`, 1800, async () => {
    const context = `Character "${key.name}" on ${key.realm}`
    const profile = await api<ProfileResponse>(key.region, charPath(key), 'profile', context)
    let avatarUrl: string | null = null
    let mainRawUrl: string | null = null
    try {
      const media = await api<MediaResponse>(
        key.region,
        charPath(key, '/character-media'),
        'profile',
        context
      )
      avatarUrl = media.assets?.find((a) => a.key === 'avatar')?.value ?? null
      mainRawUrl = media.assets?.find((a) => a.key === 'main-raw')?.value ?? null
    } catch {
      // portrait is cosmetic — ignore failures
    }
    const className = profile.character_class.name
    const activeSpec = profile.active_spec?.name ?? null
    return {
      key,
      name: profile.name,
      realmName: profile.realm.name,
      level: profile.level,
      faction: (profile.faction?.name as CharacterSummary['faction']) ?? 'Neutral',
      className,
      classId: profile.character_class.id,
      activeSpec,
      role: specToRole(activeSpec, className),
      guild: profile.guild?.name ?? null,
      averageItemLevel: profile.average_item_level,
      equippedItemLevel: profile.equipped_item_level,
      achievementPoints: profile.achievement_points,
      lastLoginTimestamp: profile.last_login_timestamp ?? null,
      avatarUrl,
      mainRawUrl
    }
  })
}

// ---------- spec icons ----------

interface SpecIndexResponse {
  character_specializations?: { id: number; name: string }[]
}
interface SpecDetailResponse {
  playable_class?: { name: string }
}

/**
 * Icon URL for a spec (render.worldofwarcraft.com, already CSP-allowed).
 * Spec IDs are discovered at runtime from the static index — never hardcoded,
 * so brand-new specs work as soon as Blizzard lists them. Names like "Frost"
 * exist on two classes; ambiguity is resolved via the spec detail's class.
 */
export async function getSpecIcon(
  region: Region,
  className: string,
  specName: string
): Promise<string | null> {
  const index = await getStore().cached(`blizzard:specIndex:${region}`, 2_592_000, async () => {
    const data = await api<SpecIndexResponse>(
      region,
      '/data/wow/playable-specialization/index',
      'static',
      'Specialization index'
    )
    return data.character_specializations ?? []
  })
  const candidates = index.filter((s) => s.name.toLowerCase() === specName.toLowerCase())
  if (candidates.length === 0) return null // unknown spec — not cached, heals on next index refresh
  let specId = candidates[0].id
  if (candidates.length > 1) {
    for (const c of candidates) {
      const detail = await getStore().cached(`blizzard:specDetail:${c.id}`, 2_592_000, () =>
        api<SpecDetailResponse>(
          region,
          `/data/wow/playable-specialization/${c.id}`,
          'static',
          `Specialization ${c.id}`
        )
      )
      if (detail.playable_class?.name.toLowerCase() === className.toLowerCase()) {
        specId = c.id
        break
      }
    }
  }
  return getStore().cached(`blizzard:specMedia:${specId}`, 2_592_000, async () => {
    const media = await api<MediaResponse>(
      region,
      `/data/wow/media/playable-specialization/${specId}`,
      'static',
      `Spec media ${specId}`
    )
    return media.assets?.find((a) => a.key === 'icon')?.value ?? null
  })
}

// ---------- mythic keystone ----------

interface KeystoneProfileResponse {
  current_mythic_rating?: { rating: number; color?: { r: number; g: number; b: number } }
  seasons?: { id: number }[]
  current_period?: { period: { id: number } }
}

export async function getKeystoneProfile(key: CharacterKey): Promise<KeystoneProfile> {
  return getStore().cached(`blizzard:mplus:${key.region}/${key.realm}/${key.name}`, 900, async () => {
    const data = await api<KeystoneProfileResponse>(
      key.region,
      charPath(key, '/mythic-keystone-profile'),
      'profile',
      `Mythic+ profile for "${key.name}"`
    )
    const seasonIds = (data.seasons ?? []).map((s) => s.id).sort((a, b) => a - b)
    return {
      currentRating: data.current_mythic_rating
        ? {
            rating: Math.round(data.current_mythic_rating.rating),
            color: data.current_mythic_rating.color ?? null
          }
        : null,
      seasonIds,
      currentSeasonId: seasonIds.length ? seasonIds[seasonIds.length - 1] : null
    }
  })
}

interface SeasonDetailsResponse {
  best_runs?: {
    completed_timestamp: number
    duration: number
    keystone_level: number
    keystone_affixes?: { name: string }[]
    dungeon: { name: string; id: number }
    is_completed_within_time: boolean
    mythic_rating?: { rating: number }
    map_rating?: { rating: number }
  }[]
  mythic_rating?: { rating: number; color?: { r: number; g: number; b: number } }
}

export async function getKeystoneSeason(
  key: CharacterKey,
  seasonId: number
): Promise<KeystoneSeasonDetails> {
  return getStore().cached(
    `blizzard:mplus-season:${key.region}/${key.realm}/${key.name}:${seasonId}`,
    900,
    async () => {
      const data = await api<SeasonDetailsResponse>(
        key.region,
        charPath(key, `/mythic-keystone-profile/season/${seasonId}`),
        'profile',
        `Season ${seasonId} Mythic+ data for "${key.name}"`
      )
      const bestRuns: KeystoneRun[] = (data.best_runs ?? []).map((r) => ({
        dungeon: r.dungeon.name,
        dungeonId: r.dungeon.id,
        level: r.keystone_level,
        completedTimestamp: r.completed_timestamp,
        durationMs: r.duration,
        isCompletedWithinTime: r.is_completed_within_time,
        keystoneUpgrades: null,
        score: r.mythic_rating?.rating ?? r.map_rating?.rating ?? null,
        affixes: (r.keystone_affixes ?? []).map((a) => a.name)
      }))
      bestRuns.sort((a, b) => b.level - a.level)
      return {
        seasonId,
        bestRuns,
        seasonRating: data.mythic_rating
          ? { rating: Math.round(data.mythic_rating.rating), color: data.mythic_rating.color ?? null }
          : null
      }
    }
  )
}
