import { useEffect, useRef, useState } from 'react'
import { useIsFetching, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  BlacklistedPlayer,
  CharacterKey,
  FavoritePlayer,
  RankingWeights,
  RecentSearch,
  Region,
  ReviewRating,
  WclMetric
} from '@shared/types'
import { ABANDONED_RUNS_ENABLED } from '@shared/flags'
import { api, isWeb } from '../api'

export const playerId = (k: CharacterKey): string => `${k.region}/${k.realm}/${k.name}`

export function useRegion() {
  const qc = useQueryClient()
  const query = useQuery({ queryKey: ['region'], queryFn: api.getRegion })
  const set = useMutation({
    mutationFn: api.setRegion,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['region'] })
  })
  return { region: query.data ?? ('eu' as Region), setRegion: set.mutate }
}

export const useRealms = (region: Region) =>
  useQuery({
    queryKey: ['realms', region],
    queryFn: () => api.getRealms(region),
    staleTime: 24 * 3600 * 1000
  })

// Per-query staleTimes mirror the SERVER cache TTLs (cache/db.ts `cached`
// keys): while the server would serve its cached row anyway, refetching from
// the renderer is a pointless round trip — so don't. ↻ force-refresh bypasses
// staleTime entirely (resetQueries refetches regardless), and the server-side
// armor still guards upstream cost if these ever drift.

export const useCharacter = (key: CharacterKey | null) =>
  useQuery({
    queryKey: ['character', key && playerId(key)],
    queryFn: () => api.getCharacter(key!),
    enabled: !!key,
    staleTime: 30 * 60 * 1000 // server TTL 1800s
  })

export const useKeystoneProfile = (key: CharacterKey | null) =>
  useQuery({
    queryKey: ['mplusProfile', key && playerId(key)],
    queryFn: () => api.getKeystoneProfile(key!),
    enabled: !!key,
    staleTime: 15 * 60 * 1000 // server TTL 900s
  })

export const useKeystoneSeason = (key: CharacterKey | null, seasonId: number | null | undefined) =>
  useQuery({
    queryKey: ['mplusSeason', key && playerId(key), seasonId],
    queryFn: () => api.getKeystoneSeason(key!, seasonId!),
    enabled: !!key && seasonId != null,
    staleTime: 15 * 60 * 1000 // server TTL 900s
  })

export const useRioProfile = (key: CharacterKey | null) =>
  useQuery({
    queryKey: ['rio', key && playerId(key)],
    queryFn: () => api.getRioProfile(key!),
    enabled: !!key,
    staleTime: 15 * 60 * 1000 // server TTL 900s
  })

/** Spec icon URL (render.worldofwarcraft.com) — shared per spec, cached 30d server-side. */
export const useSpecIcon = (
  region: Region | undefined,
  className: string | null | undefined,
  specName: string | null | undefined
) =>
  useQuery({
    queryKey: ['specIcon', region, className, specName],
    queryFn: () => api.getSpecIcon(region!, className!, specName!),
    enabled: !!region && !!className && !!specName,
    staleTime: 24 * 3600 * 1000,
    retry: false
  })

export const useCurrentZones = () =>
  useQuery({
    queryKey: ['wclZones'],
    queryFn: api.getCurrentZones,
    staleTime: 24 * 3600 * 1000
  })

export const useZoneRankings = (
  key: CharacterKey | null,
  zoneId: number | undefined,
  zoneName: string | undefined,
  metric: WclMetric | null
) =>
  useQuery({
    queryKey: ['wclRankings', key && playerId(key), zoneId, metric],
    queryFn: () => api.getZoneRankings(key!, zoneId!, zoneName ?? '', metric!),
    enabled: !!key && zoneId != null && !!metric,
    retry: false
  })

export const useParseTimeline = (
  key: CharacterKey | null,
  zoneId: number | undefined,
  metric: WclMetric | null
) =>
  useQuery({
    queryKey: ['wclTimeline', key && playerId(key), zoneId, metric],
    queryFn: () => api.getParseTimeline(key!, zoneId!, metric!),
    enabled: !!key && zoneId != null && !!metric,
    staleTime: 30 * 60 * 1000, // server TTL 1800s (+ activity-based extension)
    retry: false,
    retryOnMount: false // errored WCL fetches stay settled (see useFightStats)
  })

/** WIP abandoned-runs scan — never fetches while the flag is off. */
export const useKeyRuns = (key: CharacterKey | null) =>
  useQuery({
    queryKey: ['wclKeyRuns', key && playerId(key)],
    queryFn: () => api.getKeyRuns(key!),
    enabled: ABANDONED_RUNS_ENABLED && !!key,
    retry: false
  })

/** Deaths/interrupts for specific WCL fights (cached 30 days server-side). */
export const useFightStats = (
  key: CharacterKey | null,
  fights: { reportCode: string; fightId: number }[] | null
) =>
  useQuery({
    queryKey: [
      'wclFightStats',
      key && playerId(key),
      fights?.map((f) => `${f.reportCode}:${f.fightId}`).join(',')
    ],
    queryFn: () => api.getFightStats(key!, fights!),
    enabled: !!key && !!fights && fights.length > 0,
    staleTime: 24 * 3600 * 1000, // per-fight stats are immutable (server keeps 30d)
    retry: false,
    // an errored fetch (WCL under load) must STAY settled — without this,
    // any observer churn (e.g. the group-by-role reorder) restarts the fetch
    // with status 'pending', which flips settled cards back to skeletons
    retryOnMount: false
  })

export const useRecentReports = (key: CharacterKey | null) =>
  useQuery({
    queryKey: ['wclReports', key && playerId(key)],
    queryFn: () => api.getRecentReports(key!),
    enabled: !!key,
    staleTime: 15 * 60 * 1000, // server TTL 900s
    retry: false,
    retryOnMount: false // errored WCL fetches stay settled (see useFightStats)
  })

/**
 * Force-refresh every data source of one character: the main process marks the
 * character's cache rows as not-servable (they stay on disk as the outage
 * fallback), then all TanStack queries embedding the playerId refetch.
 */
export function useRefreshCharacter(key: CharacterKey | null) {
  const qc = useQueryClient()
  const id = key ? playerId(key) : null
  // the ↻ spinner is MANUAL-only: it turns on when the user clicks and off once
  // the triggered refetches settle — ordinary profile-open loading must not spin
  const [active, setActive] = useState(false)
  const startedRef = useRef(0)
  const fetching = useIsFetching({
    predicate: (q) => id != null && q.queryKey.includes(id)
  })
  const refresh = useMutation({
    mutationFn: () => api.refreshCharacter(id!),
    // RESET (not invalidate): invalidation refetches in the background while
    // the old numbers stay up, which made ↻ look like it did nothing. Reset
    // clears the data so every player-keyed section drops to its real
    // skeleton state while refetching. Non-player data (realms, zones, spec
    // icons, weights) has other query keys and never resets.
    onSuccess: () =>
      qc.resetQueries({ predicate: (q) => id != null && q.queryKey.includes(id) })
  })
  useEffect(() => {
    if (!active || refresh.isPending || fetching > 0) return
    // fetching hits 0 in the gap between invalidation and the refetches
    // actually starting — without a grace window the spinner died instantly
    // and the refresh looked broken even though it worked in the background
    const started = startedRef.current
    const wait = Math.max(100, 1500 - (Date.now() - started))
    const t = setTimeout(() => {
      if (startedRef.current === started) setActive(false)
    }, wait)
    return () => clearTimeout(t)
  }, [active, refresh.isPending, fetching])
  // switching characters cancels any leftover spin
  useEffect(() => setActive(false), [id])
  return {
    refresh: () => {
      if (id) {
        startedRef.current = Date.now()
        setActive(true)
        refresh.mutate()
      }
    },
    refreshing: active
  }
}

/**
 * Recent searches — one shared list per instance. On the web build the server
 * DB is shared by every visitor, so this is a GLOBAL feed; `live` polls it
 * (landing page) so other visitors' searches stream in. Electron data is
 * local-only — nothing external ever writes it, so polling is pointless there.
 */
export function useRecentSearches(opts?: { live?: boolean }) {
  const qc = useQueryClient()
  const query = useQuery({
    queryKey: ['recentSearches'],
    queryFn: api.getRecentSearches,
    refetchInterval: opts?.live && isWeb ? 5000 : undefined
  })
  const add = useMutation({
    mutationFn: (entry: RecentSearch) => api.addRecentSearch(entry),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['recentSearches'] })
  })
  return { recents: query.data ?? [], addRecent: add.mutate, loading: query.isLoading }
}

export function useFavorites() {
  const qc = useQueryClient()
  const query = useQuery({ queryKey: ['favorites'], queryFn: api.getFavorites })
  const toggle = useMutation({
    mutationFn: (entry: FavoritePlayer) => api.toggleFavorite(entry),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['favorites'] })
  })
  return { favorites: query.data ?? [], toggleFavorite: toggle.mutate, loading: query.isLoading }
}

/**
 * Local blacklist. `isListed` accepts anything key-shaped (search results use
 * realmSlug — normalize before calling).
 */
export function useBlacklist() {
  const qc = useQueryClient()
  const query = useQuery({ queryKey: ['blacklist'], queryFn: api.getBlacklist })
  const toggle = useMutation({
    mutationFn: (entry: BlacklistedPlayer) => api.toggleBlacklisted(entry),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['blacklist'] })
  })
  const ids = new Set((query.data ?? []).map(playerId))
  return {
    blacklist: query.data ?? [],
    toggleBlacklisted: toggle.mutate,
    isListed: (k: CharacterKey) => ids.has(playerId(k))
  }
}

/** Player reviews: post/delete individually, newest first. */
export function useComments(id: string | null) {
  const qc = useQueryClient()
  const query = useQuery({
    queryKey: ['comments', id],
    queryFn: () => api.getComments(id!),
    enabled: !!id
  })
  const invalidate = (): void => {
    qc.invalidateQueries({ queryKey: ['comments', id] })
    qc.invalidateQueries({ queryKey: ['commentedIds'] })
    qc.invalidateQueries({ queryKey: ['reviewSummaries'] })
  }
  const add = useMutation({
    mutationFn: ({ text, rating }: { text: string; rating: ReviewRating }) =>
      api.addComment(id!, text, rating),
    onSuccess: invalidate
  })
  const remove = useMutation({
    mutationFn: (commentId: string) => api.deleteComment(commentId),
    onSuccess: invalidate
  })
  return {
    comments: query.data ?? [],
    loading: query.isLoading,
    addComment: add.mutate,
    adding: add.isPending,
    deleteComment: remove.mutate
  }
}

/** Which players have reviews — drives the indicators. */
export function useCommentedIds() {
  const query = useQuery({ queryKey: ['commentedIds'], queryFn: api.getCommentedPlayerIds })
  const ids = new Set(query.data ?? [])
  return { hasComments: (k: CharacterKey) => ids.has(playerId(k)) }
}

/** Per-player review aggregates for the Players overview. */
export function useReviewSummaries() {
  const query = useQuery({ queryKey: ['reviewSummaries'], queryFn: api.getReviewSummaries })
  return { summaries: query.data ?? [], loading: query.isLoading }
}

export function useWeights() {
  const qc = useQueryClient()
  const query = useQuery({ queryKey: ['weights'], queryFn: api.getWeights })
  const save = useMutation({
    mutationFn: (w: RankingWeights) => api.setWeights(w),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['weights'] })
  })
  return { weights: query.data ?? null, saveWeights: save.mutate }
}
