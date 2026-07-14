import { useEffect, useState } from 'react'
import { Ban, RotateCw, Star } from 'lucide-react'
import type { CharacterKey, CharacterSummary, RankingResult, RioProfile } from '@shared/types'
import type { PlayerTag } from '@shared/analysis/tags'
import { CLASS_COLORS, scoreColor } from '@shared/wow'
import { fmtRelative } from '../format'
import { avatarSrc } from '../api'
import { playerId, useBlacklist, useFavorites, useRefreshCharacter } from '../hooks/queries'
import { QuickComment } from './QuickComment'
import { HoverTip, Skeleton } from './ui'

/**
 * External profile links, all constructible from the character key alone (the
 * WCL name-based URL resolves without needing the numeric character id).
 * Rendered as compact brand-colored chips; open in the default browser.
 */
function externalLinks(
  k: CharacterKey
): { label: string; title: string; href: string; color: string; icon: string; invert?: boolean }[] {
  const name = encodeURIComponent(k.name)
  return [
    {
      label: 'WCL',
      title: 'Open on Warcraft Logs',
      href: `https://www.warcraftlogs.com/character/${k.region}/${k.realm}/${name}`,
      color: '#f8b700',
      icon: 'https://assets.rpglogs.com/img/warcraft/favicon.png'
    },
    {
      label: 'RIO',
      title: 'Open on Raider.IO',
      href: `https://raider.io/characters/${k.region}/${k.realm}/${name}`,
      color: '#ff8000',
      // rio's favicon is solid black — CSS-inverted to white below
      icon: 'https://cdn.raiderio.net/images/favicon.png',
      invert: true
    },
    {
      label: 'SIM',
      title: 'Quick sim on Raidbots',
      href: `https://www.raidbots.com/simbot/quick?region=${k.region}&realm=${k.realm}&name=${name}`,
      color: '#38bdf8',
      icon: 'https://www.raidbots.com/favicon.ico'
    },
    {
      label: 'ARMORY',
      title: 'Open on the Blizzard Armory',
      href: `https://worldofwarcraft.blizzard.com/en-us/character/${k.region}/${k.realm}/${name}`,
      color: '#8bb8f8',
      // hashed asset URL from the site's own <link rel="icon"> — if it ever
      // rots, onError falls back to the text chip below
      icon: 'https://assets-bwa.worldofwarcraft.blizzard.com/static/wow-icon-32x32.1a38d7c1c3d8df560d53f5c2ad5442c0401edf83.png'
    }
  ]
}

/**
 * Real site icon (each site's own favicon, CSP-allowlisted). Offline or a
 * rotted URL → falls back to the colored text chip, so links never disappear.
 */
function LinkIcon({ link }: { link: ReturnType<typeof externalLinks>[number] }): React.JSX.Element {
  const [failed, setFailed] = useState(false)
  if (failed)
    return (
      <a
        href={link.href}
        target="_blank"
        rel="noreferrer"
        title={link.title}
        className="rounded border border-line-strong bg-white/[0.03] px-1.5 py-px font-display text-[8.5px] font-bold tracking-[0.08em] uppercase opacity-80 transition-all hover:border-gold-400/40 hover:opacity-100"
        style={{ color: link.color }}
      >
        {link.label}
      </a>
    )
  return (
    <a
      href={link.href}
      target="_blank"
      rel="noreferrer"
      title={link.title}
      className="flex items-center opacity-70 transition-all hover:scale-110 hover:opacity-100"
    >
      <img
        src={link.icon}
        alt={link.label}
        onError={() => setFailed(true)}
        className={`h-[18px] w-[18px] rounded-[4px] ${link.invert ? 'brightness-0 invert' : ''}`}
      />
    </a>
  )
}

/** Shuffling placeholder while the recommendation is still being computed. */
function RollingNumber(): React.JSX.Element {
  const [n, setN] = useState(50)
  useEffect(() => {
    const t = setInterval(() => setN(15 + Math.floor(Math.random() * 80)), 110)
    return () => clearInterval(t)
  }, [])
  return (
    <span className="font-display text-[34px] font-bold leading-none text-zinc-700 tabular-nums opacity-80 max-md:text-[22px]">
      {n}
    </span>
  )
}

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
  const [copied, setCopied] = useState(false)

  const copyName = (): void => {
    if (!character) return
    void navigator.clipboard.writeText(character.name)
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }

  if (loading || !character) {
    return (
      <div className="flex items-center gap-4 rounded-t-lg border border-b-0 border-line bg-ink-900 px-6 py-4">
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
      className={`rise relative z-10 flex items-center gap-4 rounded-t-lg border bg-ink-900 px-6 py-4 max-md:gap-2.5 max-md:px-3 ${
        listed ? 'border-red-500/40' : 'border-line'
      }`}
    >
      {/* class-tinted atmosphere (red when blacklisted) */}
      <div
        className="pointer-events-none absolute inset-0 rounded-t-lg opacity-[0.24]"
        style={{
          background: `radial-gradient(200% 200% at 16% 0%, ${listed ? '#ef4444' : classColor}, transparent 66%)`
        }}
      />
      {/* min-w-0 + flex-1: this group shrinks (name truncates) so the scores
          NEVER wrap off the name row, no matter how narrow the screen */}
      <div className="relative flex min-w-0 flex-1 items-center gap-4 max-md:gap-2.5">
        {/* the big avatar leaves on phones (a small one joins the meta row) —
            the name row needs the full card width there */}
        {character.avatarUrl ? (
          <img
            src={avatarSrc(character.avatarUrl)}
            alt=""
            className="h-16 w-16 shrink-0 rounded-lg border border-line-strong object-cover max-md:hidden"
            style={{ boxShadow: `0 0 24px ${classColor}33` }}
          />
        ) : (
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-line-strong font-display text-2xl font-bold max-md:hidden"
            style={{ color: classColor }}
          >
            {character.name[0]}
          </div>
        )}
        <div className="min-w-0 flex-1">
          {/* name row: name · realm · action cluster, then the scores pinned
              right — this row NEVER wraps, the name truncates instead, so the
              recommendation and M+ score share the name's line at any width */}
          <div className="flex items-center gap-x-2 max-md:gap-x-1.5">
            {/* No translate hack: flex items-center already centers the name
                box on the row, and its optical (ink) center sits within ~0.5px
                of that — so the realm, divider and action icons (also
                row-centered) line up exactly on the name's middle. An earlier
                +2px nudge pushed the name BELOW its siblings (measured: realm/
                icons ended up ~2px high), which is what read as off. */}
            {/* min-w floor: without it the shrink-0 siblings can squeeze the
                name to zero width on phones — a few glyphs always survive */}
            <h1
              onClick={copyName}
              title="Click to copy the character name"
              className="selectable min-w-14 cursor-pointer truncate font-display text-[26px] font-bold leading-none tracking-wide transition-opacity hover:opacity-85 max-md:text-[20px]"
              style={{ color: classColor }}
            >
              {character.name}
            </h1>
            {copied && (
              <span className="pop rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-px text-[10px] text-emerald-400">
                copied
              </span>
            )}
            {/* region dropped — realm alone says it; on phones it moves to
                the meta row so name + actions + scores share one line */}
            <span className="selectable shrink-0 text-[13px] text-zinc-500 max-md:hidden">
              {character.realmName}
            </span>
            <span className="h-4 w-px shrink-0 bg-line-strong max-md:hidden" aria-hidden />
            {/* -ml-[5px]: the first icon box has ~5px inner padding before its
                glyph — pull the cluster back so divider→glyph equals text→divider */}
            <div className="-ml-[5px] flex shrink-0 items-center">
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
                className={`flex h-[26px] w-[26px] items-center justify-center rounded-md leading-none transition-colors max-md:h-6 max-md:w-6 hover:bg-white/[0.05] ${
                  isFav ? 'text-gold-400' : 'text-zinc-600 hover:text-zinc-300'
                }`}
              >
                <Star className="h-4 w-4" fill={isFav ? 'currentColor' : 'none'} />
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
                  title={`${listed ? 'Remove from blacklist' : 'Blacklist this player'} · shift+click to review & blacklist`}
                  className={`flex h-[26px] w-[26px] items-center justify-center rounded-md leading-none transition-colors max-md:h-6 max-md:w-6 hover:bg-white/[0.05] ${
                    listed ? 'text-red-400' : 'text-zinc-600 hover:text-red-400/70'
                  }`}
                >
                  <Ban className="h-4 w-4" strokeWidth={2.25} />
                </button>
                {quickComment && (
                  <QuickComment
                    playerId={playerId(charKey)}
                    playerName={character.name}
                    onClose={() => setQuickComment(false)}
                    onPosted={() => {
                      // shift+click = review AND blacklist in one action
                      if (!listed)
                        toggleBlacklisted({
                          ...charKey,
                          displayName: character.name,
                          realmName: character.realmName,
                          className: character.className,
                          addedAt: Date.now()
                        })
                    }}
                  />
                )}
              </span>
              <button
                onClick={refresh}
                disabled={refreshing}
                title="Refresh character data — refetches every source, bypassing the cache"
                className={`flex h-[26px] w-[26px] items-center justify-center rounded-md leading-none transition-colors max-md:h-6 max-md:w-6 hover:bg-white/[0.05] ${
                  refreshing ? 'cursor-default text-gold-400' : 'text-zinc-600 hover:text-gold-300'
                }`}
              >
                <RotateCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
            {listed && (
              <span className="rounded border border-red-500/40 bg-red-500/10 px-1.5 py-px font-display text-[9.5px] font-bold tracking-[0.14em] text-red-400 uppercase max-md:hidden">
                Blacklisted
              </span>
            )}
            {/* scores pinned to the row's right edge — shrink-0 keeps them on
                THIS line at every width (the name truncates instead) */}
            <div className="ml-auto flex shrink-0 items-center gap-6 pl-2 max-xl:gap-5 max-md:gap-2.5 max-md:pl-1">
              {tagsSettling ? (
                /* sources still streaming in — shuffle digits so it reads as "computing" */
                <div className="text-right" title="Crunching runs, logs and parses…">
                  <div className="font-display text-[10px] font-semibold tracking-[0.2em] text-zinc-500 uppercase max-md:text-[8.5px] max-md:tracking-[0.12em]">
                    <span className="max-md:hidden">Recommendation</span>
                    <span className="md:hidden">Rec</span>
                  </div>
                  <div className="flex items-baseline justify-end gap-1">
                    <RollingNumber />
                    <span className="font-mono text-[11px] text-zinc-700 max-md:hidden">/100</span>
                  </div>
                </div>
              ) : recommendation && recommendation.dataCoverage > 0 && (
                <div className="text-right" title="Weighted recommendation — see the Statistics tab for the full breakdown">
                  <div className="font-display text-[10px] font-semibold tracking-[0.2em] text-zinc-500 uppercase max-md:text-[8.5px] max-md:tracking-[0.12em]">
                    <span className="max-md:hidden">Recommendation</span>
                    <span className="md:hidden">Rec</span>
                  </div>
                  <div className="flex items-baseline justify-end gap-1">
                    <span
                      className="font-display text-[30px] font-bold leading-none max-md:text-[20px]"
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
                    <span className="font-mono text-[11px] text-zinc-600 max-md:hidden">/100</span>
                  </div>
                </div>
              )}
              <div className="text-right">
                <div className="font-display text-[10px] font-semibold tracking-[0.2em] text-zinc-500 uppercase max-md:text-[8.5px] max-md:tracking-[0.12em]">
                  <span className="max-md:hidden">M+ Score</span>
                  <span className="md:hidden">M+</span>
                </div>
                {score != null ? (
                  <div
                    className="font-display text-[30px] font-bold leading-none max-md:text-[20px]"
                    style={{ color: scoreColor(score), textShadow: `0 0 28px ${scoreColor(score)}55` }}
                  >
                    {Math.round(score)}
                  </div>
                ) : (
                  <div className="font-display text-[24px] font-bold text-zinc-600 max-md:text-[20px]">
                    —
                  </div>
                )}
              </div>
            </div>
          </div>
          {/* meta row: identity facts, then a divider and the external links as
              their own trailing group (they used to dangle after "last seen") */}
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12.5px] text-zinc-400">
            {/* phone-only: small avatar + realm live here (off the name row) */}
            {character.avatarUrl && (
              <img
                src={avatarSrc(character.avatarUrl)}
                alt=""
                className="h-9 w-9 rounded-md border border-line-strong object-cover md:hidden"
              />
            )}
            <span className="selectable text-zinc-500 md:hidden">{character.realmName}</span>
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
            <span className="mx-0.5 h-3.5 w-px bg-line-strong" aria-hidden />
            <span className="flex items-center gap-1.5">
              {externalLinks(charKey).map((l) => (
                <LinkIcon key={l.label} link={l} />
              ))}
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
    </div>
  )
}
