import { useMemo, useState } from 'react'
import { Ban, MessageSquare, Star, ThumbsDown, ThumbsUp } from 'lucide-react'
import type { CharacterKey, Region } from '@shared/types'
import { CLASS_COLORS } from '@shared/wow'
import { capitalize, fmtRelative } from '../format'
import {
  playerId,
  useBlacklist,
  useFavorites,
  useRecentSearches,
  useReviewSummaries
} from '../hooks/queries'
import { ChipGroup } from './kit'
import { Card, EmptyState, SortTh, useTableSort } from './ui'

type Filter = 'all' | 'favorites' | 'reviewed' | 'blacklisted'

interface OverviewRow {
  key: CharacterKey
  displayName: string
  realmName: string
  className: string | null
  isFavorite: boolean
  isBlacklisted: boolean
  reviewCount: number
  positive: number
  negative: number
  lastReviewAt: number | null
  lastSearchedAt: number | null
}

/** Fallback display fields for players known ONLY from a review row's id. */
function fromId(id: string): { key: CharacterKey; displayName: string; realmName: string } | null {
  const [region, realm, ...rest] = id.split('/')
  const name = rest.join('/')
  if (!region || !realm || !name) return null
  return {
    key: { region: region as Region, realm, name },
    displayName: capitalize(name),
    realmName: realm.split('-').map(capitalize).join(' ')
  }
}

/**
 * Unified overview of every player this Deplete instance has interacted with:
 * searches, favorites, blacklist entries and reviews merged into one table
 * with quick filters. The "Blacklisted" filter is the blacklist overview; the
 * "Reviewed" filter shows everyone with at least one review.
 */
export function PlayersView({
  onOpenProfile
}: {
  onOpenProfile: (k: CharacterKey, atTab?: 'Reviews') => void
}): React.JSX.Element {
  const { recents } = useRecentSearches()
  const { favorites } = useFavorites()
  const { blacklist } = useBlacklist()
  const { summaries } = useReviewSummaries()
  const [filter, setFilter] = useState<Filter>('all')

  const rows = useMemo(() => {
    const map = new Map<string, OverviewRow>()
    const ensure = (
      key: CharacterKey,
      displayName: string,
      realmName: string,
      className: string | null
    ): OverviewRow => {
      const id = playerId(key)
      let row = map.get(id)
      if (!row) {
        row = {
          key,
          displayName,
          realmName,
          className,
          isFavorite: false,
          isBlacklisted: false,
          reviewCount: 0,
          positive: 0,
          negative: 0,
          lastReviewAt: null,
          lastSearchedAt: null
        }
        map.set(id, row)
      } else if (!row.className && className) {
        row.className = className
      }
      return row
    }
    for (const r of recents) {
      const row = ensure(r, r.displayName, r.realmName, r.className)
      row.lastSearchedAt = Math.max(row.lastSearchedAt ?? 0, r.searchedAt)
    }
    for (const f of favorites) ensure(f, f.displayName, f.realmName, f.className).isFavorite = true
    for (const b of blacklist) ensure(b, b.displayName, b.realmName, b.className).isBlacklisted = true
    for (const s of summaries) {
      const known = map.get(s.playerId)
      const base = known ?? (() => {
        const parsed = fromId(s.playerId)
        return parsed ? ensure(parsed.key, parsed.displayName, parsed.realmName, null) : null
      })()
      if (!base) continue
      base.reviewCount = s.count
      base.positive = s.positive
      base.negative = s.negative
      base.lastReviewAt = s.lastAt
    }
    return [...map.values()]
  }, [recents, favorites, blacklist, summaries])

  const filtered = useMemo(() => {
    switch (filter) {
      case 'favorites':
        return rows.filter((r) => r.isFavorite)
      case 'reviewed':
        return rows.filter((r) => r.reviewCount > 0)
      case 'blacklisted':
        return rows.filter((r) => r.isBlacklisted)
      default:
        return rows
    }
  }, [rows, filter])

  type ColKey = 'name' | 'realm' | 'status' | 'reviews' | 'verdict' | 'activity'
  const { sorted, sort, toggle } = useTableSort<OverviewRow, ColKey>(
    filtered,
    {
      name: (r) => r.displayName.toLowerCase(),
      realm: (r) => r.realmName.toLowerCase(),
      status: (r) => (r.isBlacklisted ? 2 : 0) + (r.isFavorite ? 1 : 0),
      reviews: (r) => r.reviewCount || null,
      verdict: (r) => (r.reviewCount ? r.positive - r.negative : null),
      activity: (r) => Math.max(r.lastReviewAt ?? 0, r.lastSearchedAt ?? 0) || null
    },
    { key: 'activity', dir: 'desc' }
  )

  const counts = {
    all: rows.length,
    favorites: rows.filter((r) => r.isFavorite).length,
    reviewed: rows.filter((r) => r.reviewCount > 0).length,
    blacklisted: rows.filter((r) => r.isBlacklisted).length
  }

  return (
    <div className="space-y-4 p-5">
      <Card
        title="Players"
        className="rise"
        help="Everyone this Deplete instance has interacted with — searches, favorites, blacklist entries and reviews, merged. Data lives only here, never uploaded."
        aside={
          <ChipGroup<Filter>
            options={[
              { key: 'all', label: `All · ${counts.all}`, value: 'all' },
              { key: 'favorites', label: `Favorites · ${counts.favorites}`, value: 'favorites' },
              { key: 'reviewed', label: `Reviewed · ${counts.reviewed}`, value: 'reviewed' },
              {
                key: 'blacklisted',
                label: `Blacklisted · ${counts.blacklisted}`,
                value: 'blacklisted',
                title: 'The blacklist overview — everyone currently blacklisted'
              }
            ]}
            value={filter}
            onChange={setFilter}
          />
        }
      >
        {sorted.length === 0 ? (
          <EmptyState
            title={
              filter === 'blacklisted'
                ? 'Nobody is blacklisted'
                : filter === 'reviewed'
                  ? 'No reviews posted yet'
                  : 'No players yet'
            }
            hint="Players appear here as you search, favorite, review or blacklist them."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-line font-display text-[10px] tracking-[0.14em] text-zinc-500">
                  <SortTh label="Player" k="name" sort={sort} onSort={toggle} />
                  <SortTh label="Realm" k="realm" sort={sort} onSort={toggle} />
                  <SortTh label="Status" k="status" sort={sort} onSort={toggle} />
                  <SortTh label="Reviews" k="reviews" sort={sort} onSort={toggle} />
                  <SortTh label="Verdict" k="verdict" sort={sort} onSort={toggle} />
                  <SortTh label="Last activity" k="activity" sort={sort} onSort={toggle} />
                </tr>
              </thead>
              <tbody className="selectable">
                {sorted.map((r) => (
                  <tr
                    key={playerId(r.key)}
                    onClick={() => onOpenProfile(r.key)}
                    title="Open profile"
                    className={`cursor-pointer border-b border-line/60 transition-colors last:border-0 hover:bg-white/[0.03] ${
                      r.isBlacklisted ? 'bg-red-500/[0.04]' : ''
                    }`}
                  >
                    <td className="py-2 pr-3">
                      <span
                        className="font-medium"
                        style={{
                          color: r.isBlacklisted
                            ? '#f87171'
                            : r.className
                              ? CLASS_COLORS[r.className]
                              : '#d4d4d8'
                        }}
                      >
                        {r.displayName}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-zinc-400">{r.realmName}</td>
                    <td className="py-2 pr-3">
                      <span className="flex items-center gap-1.5">
                        {r.isFavorite && (
                          <Star className="h-3.5 w-3.5 text-gold-400" fill="currentColor" />
                        )}
                        {r.isBlacklisted && (
                          <Ban className="h-3.5 w-3.5 text-red-400" strokeWidth={2.5} />
                        )}
                        {!r.isFavorite && !r.isBlacklisted && (
                          <span className="text-zinc-600">—</span>
                        )}
                      </span>
                    </td>
                    <td className="py-2 pr-3">
                      {r.reviewCount > 0 ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            onOpenProfile(r.key, 'Reviews')
                          }}
                          title="Read the reviews"
                          className="flex items-center gap-1.5 font-mono text-gold-300/90 transition-colors hover:text-gold-300"
                        >
                          <MessageSquare className="h-3 w-3" fill="currentColor" strokeWidth={0} />
                          {r.reviewCount}
                        </button>
                      ) : (
                        <span className="text-zinc-600">—</span>
                      )}
                    </td>
                    <td className="py-2 pr-3">
                      {r.reviewCount > 0 && (r.positive > 0 || r.negative > 0) ? (
                        <span className="flex items-center gap-2 font-mono text-[12px]">
                          {r.positive > 0 && (
                            <span className="flex items-center gap-1 text-emerald-400">
                              <ThumbsUp className="h-3 w-3" />
                              {r.positive}
                            </span>
                          )}
                          {r.negative > 0 && (
                            <span className="flex items-center gap-1 text-red-400">
                              <ThumbsDown className="h-3 w-3" />
                              {r.negative}
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="text-zinc-600">—</span>
                      )}
                    </td>
                    <td className="py-2 text-zinc-500">
                      {fmtRelative(Math.max(r.lastReviewAt ?? 0, r.lastSearchedAt ?? 0) || null)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
