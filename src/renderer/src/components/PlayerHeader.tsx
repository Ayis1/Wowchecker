import { useState } from 'react'
import type { CharacterKey, CharacterSummary, RankingResult, RioProfile } from '@shared/types'
import type { PlayerTag } from '@shared/analysis/tags'
import { CLASS_COLORS, scoreColor } from '@shared/wow'
import { fmtRelative, capitalize } from '../format'
import { playerId, useBlacklist, useFavorites, useRefreshCharacter } from '../hooks/queries'
import { QuickComment } from './QuickComment'
import { HoverTip, Skeleton } from './ui'

export function PlayerHeader({
  charKey,
  character,
  rio,
  loading,
  recommendation,
  tags = [],
  tagsSettling = false
}: {
  charKey: CharacterKey
  character: CharacterSummary | undefined
  rio: RioProfile | undefined
  loading: boolean
  recommendation: RankingResult | null
  tags?: PlayerTag[]
  /** true while background sources are still loading — tags render as one batch once settled instead of popping in one by one */
  tagsSettling?: boolean
}): React.JSX.Element {
  const { favorites, toggleFavorite } = useFavorites()
  const { toggleBlacklisted, isListed } = useBlacklist()
  const { refresh, refreshing } = useRefreshCharacter(charKey)
  const [quickComment, setQuickComment] = useState(false)

  if (loading || !character) {
    return (
      <div className="flex items-center gap-4 border-b border-line bg-ink-900 px-6 py-4">
        <Skeleton className="h-16 w-16 rounded-lg" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-3.5 w-72" />
        </div>
        <div className="ml-auto">
          <Skeleton className="h-12 w-28" />
        </div>
      </div>
    )
  }

  const classColor = CLASS_COLORS[character.className] ?? '#d4d4d8'
  const score = rio?.scoresBySeason[0]?.scores.all ?? null
  const isFav = favorites.some(
    (f) => f.region === charKey.region && f.realm === charKey.realm && f.name === charKey.name
  )
  const listed = isListed(charKey)
  const factionTone =
    character.faction === 'Horde'
      ? 'text-red-400/90'
      : character.faction === 'Alliance'
        ? 'text-sky-400/90'
        : 'text-zinc-400'

  return (
    <div
      className={`relative z-10 flex items-center gap-4 border-b bg-ink-900 px-6 py-4 ${
        listed ? 'border-red-500/40' : 'border-line'
      }`}
    >
      {/* class-tinted atmosphere (red when blacklisted) */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.13]"
        style={{
          background: `radial-gradient(60% 130% at 18% 0%, ${listed ? '#ef4444' : classColor}, transparent 60%)`
        }}
      />
      <div className="relative flex items-center gap-4">
        {character.avatarUrl ? (
          <img
            src={character.avatarUrl}
            alt=""
            className="h-16 w-16 rounded-lg border border-line-strong object-cover"
            style={{ boxShadow: `0 0 24px ${classColor}33` }}
          />
        ) : (
          <div
            className="flex h-16 w-16 items-center justify-center rounded-lg border border-line-strong font-display text-2xl font-bold"
            style={{ color: classColor }}
          >
            {character.name[0]}
          </div>
        )}
        <div>
          <div className="flex items-baseline gap-2.5">
            <h1
              className="selectable font-display text-[26px] font-bold leading-none tracking-wide"
              style={{ color: classColor }}
            >
              {character.name}
            </h1>
            <span className="selectable text-[13px] text-zinc-500">
              {character.realmName} · {charKey.region.toUpperCase()}
            </span>
            <button
              onClick={() =>
                toggleFavorite({
                  ...charKey,
                  displayName: character.name,
                  realmName: character.realmName,
                  className: character.className,
                  addedAt: Date.now()
                })
              }
              title={isFav ? 'Remove from favorites' : 'Add to favorites'}
              className={`translate-y-[-1px] text-lg leading-none transition-colors ${
                isFav ? 'text-gold-400' : 'text-zinc-600 hover:text-zinc-400'
              }`}
            >
              {isFav ? '★' : '☆'}
            </button>
            <span className="relative">
              <button
                onClick={(e) => {
                  if (e.shiftKey) {
                    setQuickComment(true)
                    return
                  }
                  toggleBlacklisted({
                    ...charKey,
                    displayName: character.name,
                    realmName: character.realmName,
                    className: character.className,
                    addedAt: Date.now()
                  })
                }}
                title={`${listed ? 'Remove from blacklist' : 'Blacklist this player'} · shift+click to comment`}
                className={`translate-y-[-1px] text-[15px] leading-none transition-colors ${
                  listed ? 'text-red-400' : 'text-zinc-600 hover:text-red-400/70'
                }`}
              >
                ⛔
              </button>
              {quickComment && (
                <QuickComment
                  playerId={playerId(charKey)}
                  playerName={character.name}
                  onClose={() => setQuickComment(false)}
                />
              )}
            </span>
            <button
              onClick={refresh}
              disabled={refreshing}
              title="Refresh character data — refetches every source, bypassing the cache"
              className={`translate-y-[-1px] text-[15px] leading-none transition-colors ${
                refreshing ? 'animate-spin cursor-default text-gold-400' : 'text-zinc-600 hover:text-gold-300'
              }`}
            >
              ↻
            </button>
            {listed && (
              <span className="rounded border border-red-500/40 bg-red-500/10 px-1.5 py-px font-display text-[9.5px] font-bold tracking-[0.14em] text-red-400 uppercase">
                Blacklisted
              </span>
            )}
          </div>
          <div className="mt-1.5 flex items-center gap-2 text-[12.5px] text-zinc-400">
            <span style={{ color: classColor }} className="font-medium">
              {character.activeSpec} {character.className}
            </span>
            {character.role && (
              <span className="rounded border border-line-strong bg-white/5 px-1.5 py-px font-mono text-[10px] uppercase text-zinc-400">
                {character.role}
              </span>
            )}
            <span className={factionTone}>{character.faction}</span>
            <span>ilvl {character.equippedItemLevel}</span>
            {character.guild && <span className="text-zinc-500">&lt;{character.guild}&gt;</span>}
            <span className="text-zinc-600">
              last seen {fmtRelative(character.lastLoginTimestamp)}
            </span>
          </div>
          {tagsSettling ? (
            /* placeholder chips while sources load — real tags land as ONE batch */
            <div className="mt-2 flex items-center gap-1.5">
              {['w-16', 'w-20', 'w-14'].map((w, i) => (
                <Skeleton key={i} className={`h-[18px] rounded ${w}`} />
              ))}
            </div>
          ) : (
            tags.length > 0 && (
              <div className="rise mt-2 flex flex-wrap items-center gap-1.5">
                {tags.map((t) => (
                  <HoverTip key={t.label} tip={t.detail}>
                    <span
                      className={`inline-flex cursor-default items-center rounded border px-1.5 py-px font-display text-[9.5px] font-semibold tracking-[0.1em] uppercase ${
                        t.tone === 'good'
                          ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400'
                          : 'border-red-500/25 bg-red-500/10 text-red-400'
                      }`}
                    >
                      {t.label}
                    </span>
                  </HoverTip>
                ))}
              </div>
            )
          )}
        </div>
      </div>

      <div className="relative ml-auto flex items-center gap-7">
        {recommendation && recommendation.dataCoverage > 0 && (
          <div className="text-right" title="Weighted recommendation — see the Statistics tab for the full breakdown">
            <div className="font-display text-[10px] font-semibold tracking-[0.2em] text-zinc-500 uppercase">
              Recommendation
            </div>
            <div className="flex items-baseline justify-end gap-1">
              <span
                className="font-display text-[34px] font-bold leading-none"
                style={{
                  color:
                    recommendation.score >= 75
                      ? '#34d399'
                      : recommendation.score >= 50
                        ? '#e8b64a'
                        : recommendation.score >= 25
                          ? '#fb923c'
                          : '#f87171'
                }}
              >
                {recommendation.score}
              </span>
              <span className="font-mono text-[11px] text-zinc-600">/100</span>
            </div>
            <div className="mt-0.5 text-[10px] tracking-wide text-zinc-600 uppercase">
              {Math.round(recommendation.dataCoverage * 100)}% data coverage
            </div>
          </div>
        )}
        <div className="text-right">
          <div className="font-display text-[10px] font-semibold tracking-[0.2em] text-zinc-500 uppercase">
            M+ Score
          </div>
          {score != null ? (
            <div
              className="font-display text-[34px] font-bold leading-none"
              style={{ color: scoreColor(score), textShadow: `0 0 28px ${scoreColor(score)}55` }}
            >
              {Math.round(score)}
            </div>
          ) : (
            <div className="font-display text-[28px] font-bold text-zinc-600">—</div>
          )}
          {rio?.scoresBySeason[0] && (
            <div className="mt-0.5 text-[10px] tracking-wide text-zinc-600 uppercase">
              {capitalize(rio.scoresBySeason[0].season.replace(/-/g, ' '))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
