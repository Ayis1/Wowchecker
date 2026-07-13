import { useEffect, useState } from 'react'
import { Ban, ChevronDown, ScrollText, Settings, Star, X } from 'lucide-react'
import type { CharacterKey, FavoritePlayer, Region } from '@shared/types'
import { APP_VERSION, CHANGELOG } from '@shared/changelog'
import { CLASS_COLORS } from '@shared/wow'
import { CharacterTypeahead } from './CharacterTypeahead'
import { useBlacklist, useFavorites, useRecentSearches, useRegion } from '../hooks/queries'

const REGIONS: Region[] = ['eu', 'us', 'kr', 'tw']

/**
 * Version history modal, opened from the sidebar footer. The latest version is
 * expanded; older entries fold into accordions (click a header to toggle).
 */
function ChangelogModal({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set([CHANGELOG[0]?.version])
  )
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const toggle = (v: string): void =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(v)) next.delete(v)
      else next.add(v)
      return next
    })
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pop flex max-h-[80vh] w-[760px] max-w-[92vw] flex-col rounded-lg border border-line-strong bg-ink-850 shadow-2xl shadow-black/60"
      >
        <header className="flex items-center justify-between border-b border-line px-5 py-3">
          <h3 className="flex items-center gap-2 font-display text-[12px] font-semibold tracking-[0.16em] text-zinc-300 uppercase">
            <ScrollText className="h-4 w-4 text-gold-400" />
            Changelog
          </h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-200">
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="selectable min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {CHANGELOG.map((entry, idx) => {
            const open = expanded.has(entry.version)
            return (
              <div
                key={entry.version}
                className={`mb-6 rounded-md last:mb-0 ${open ? 'bg-white/[0.02]' : ''}`}
              >
                <button
                  onClick={() => toggle(entry.version)}
                  className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left transition-colors duration-300 hover:bg-white/[0.03]"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 text-zinc-500 transition-transform duration-300 ${
                      open ? '' : '-rotate-90'
                    }`}
                  />
                  <span className="font-display text-[14px] font-bold text-gold-300">
                    v{entry.version}
                  </span>
                  <span className="text-[11px] text-zinc-600">{entry.date}</span>
                  {idx === 0 && (
                    <span className="rounded border border-gold-400/30 bg-gold-400/10 px-1 py-px font-display text-[8.5px] font-bold tracking-[0.1em] text-gold-300 uppercase">
                      current
                    </span>
                  )}
                  <span className="ml-auto text-[10.5px] text-zinc-600">
                    {entry.changes.length} changes
                  </span>
                </button>
                {/* grid-rows trick animates open AND close without measuring heights */}
                <div
                  className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                    open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  }`}
                >
                  <div className="overflow-hidden">
                    <ul className="space-y-2 px-3 pt-1 pb-3.5 pl-9">
                      {entry.changes.map((c, i) => (
                        <li key={i} className="flex gap-2.5 text-[12.5px] leading-relaxed text-zinc-300">
                          <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-gold-400/70" />
                          {c}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/**
 * Custom region dropdown — a native <select> can't animate its chevron or
 * control its padding. Chevron rotates while open; closes on blur/pick.
 */
function RegionSelect({
  region,
  setRegion
}: {
  region: Region
  setRegion: (r: Region) => void
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative shrink-0">
      <button
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        className="flex h-9 items-center gap-1.5 rounded-md border border-line-strong bg-ink-800 pr-2.5 pl-2.5 font-display text-[11px] text-zinc-300 uppercase outline-none focus:border-gold-400/60"
      >
        {region.toUpperCase()}
        <ChevronDown
          className={`h-3 w-3 text-zinc-500 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <ul className="pop absolute z-30 mt-1 w-full min-w-full overflow-hidden rounded-md border border-line-strong bg-ink-750 py-1 shadow-xl shadow-black/50">
          {REGIONS.map((r) => (
            <li key={r}>
              <button
                onMouseDown={(e) => {
                  e.preventDefault()
                  setRegion(r)
                  setOpen(false)
                }}
                className={`w-full px-2.5 py-1.5 text-left font-display text-[11px] uppercase transition-colors ${
                  r === region ? 'bg-gold-400/15 text-gold-300' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                }`}
              >
                {r.toUpperCase()}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

interface SidebarEntry {
  region: Region
  realm: string
  name: string
  displayName: string
  realmName: string
  className: string | null
}

const asFavorite = (it: SidebarEntry): FavoritePlayer => ({
  region: it.region,
  realm: it.realm,
  name: it.name,
  displayName: it.displayName,
  realmName: it.realmName,
  className: it.className,
  addedAt: Date.now()
})

export function Sidebar({
  onSelect,
  selected,
  mode,
  setMode,
  open = false
}: {
  onSelect: (key: CharacterKey) => void
  selected: CharacterKey | null
  mode: 'player' | 'compare' | 'import' | 'settings'
  setMode: (m: 'player' | 'compare' | 'import' | 'settings') => void
  /** below lg the sidebar is an overlay; `open` slides it in (≥lg it's always visible) */
  open?: boolean
}): React.JSX.Element {
  const { region, setRegion } = useRegion()
  const { recents, loading: recentsLoading } = useRecentSearches()
  const { favorites, toggleFavorite, loading: favsLoading } = useFavorites()
  const { isListed } = useBlacklist()
  const [dragOverFavs, setDragOverFavs] = useState(false)
  const [changelogOpen, setChangelogOpen] = useState(false)

  // favorites are pinned above — repeating them under Recent is just noise
  const favIds = new Set(favorites.map((f) => `${f.region}/${f.realm}/${f.name}`))
  const recentsShown = recents.filter((r) => !favIds.has(`${r.region}/${r.realm}/${r.name}`))

  // 3 layout-true placeholder rows — the lists load async on the web build and
  // must never flash "empty" while the query is still pending
  const listSkeleton = (
    <ul className="mt-1 space-y-px">
      {Array.from({ length: 3 }).map((_, i) => (
        <li key={i} className="flex items-center gap-2 px-3 py-2">
          <span className="skeleton h-3.5 w-24" />
          <span className="skeleton ml-auto h-3 w-16" />
        </li>
      ))}
    </ul>
  )

  const entryList = (
    items: SidebarEntry[],
    empty: string,
    kind: 'fav' | 'recent',
    loading: boolean
  ): React.JSX.Element => {
    if (loading) return listSkeleton
    return (
      <ul className="mt-1 space-y-px">
        {items.length === 0 && <li className="px-3 py-1.5 text-[11.5px] text-zinc-600">{empty}</li>}
        {items.map((it) => {
          const active =
            selected &&
            selected.region === it.region &&
            selected.realm === it.realm &&
            selected.name === it.name
          const listed = isListed({ region: it.region, realm: it.realm, name: it.name })
          const star = (
            <span
              role="button"
              title={kind === 'fav' ? 'Remove from favorites' : 'Add to favorites'}
              onClick={(e) => {
                e.stopPropagation()
                toggleFavorite(asFavorite(it))
              }}
              className={
                kind === 'fav'
                  ? 'shrink-0 leading-none text-gold-400/80 transition-colors hover:text-gold-300'
                  : 'absolute inset-y-0 right-0 flex items-center leading-none text-zinc-400 opacity-0 transition-opacity hover:text-gold-300 group-hover:opacity-100'
              }
            >
              <Star className="h-3.5 w-3.5" fill={kind === 'fav' ? 'currentColor' : 'none'} />
            </span>
          )
          return (
            <li key={`${it.region}/${it.realm}/${it.name}`}>
              <button
                onClick={() => onSelect({ region: it.region, realm: it.realm, name: it.name })}
                draggable={kind === 'recent'}
                onDragStart={(e) => e.dataTransfer.setData('application/x-wowchecker-entry', JSON.stringify(it))}
                className={`group flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-left transition-colors ${
                  active ? 'bg-gold-400/10' : 'hover:bg-white/[0.04]'
                } ${listed ? 'bg-red-500/[0.06]' : ''}`}
              >
                {listed && (
                  <span title="Blacklisted" className="shrink-0 text-red-400">
                    <Ban className="h-3 w-3" strokeWidth={2.5} />
                  </span>
                )}
                <span
                  className="truncate text-[13px] font-medium"
                  style={{ color: listed ? '#f87171' : it.className ? CLASS_COLORS[it.className] : '#d4d4d8' }}
                >
                  {it.displayName}
                </span>
                {kind === 'fav' ? (
                  <>
                    {/* favorites: the star IS the status — always visible, click removes */}
                    <span className="ml-auto shrink-0 text-[10.5px] text-zinc-600 group-hover:text-zinc-500">
                      {it.realmName}
                    </span>
                    {star}
                  </>
                ) : (
                  /* recents: no reserved gutter — the star crossfades in OVER the
                     realm name on hover instead of indenting it permanently */
                  <span className="relative ml-auto shrink-0">
                    <span className="text-[10.5px] text-zinc-600 transition-opacity group-hover:opacity-0">
                      {it.realmName}
                    </span>
                    {star}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <aside
      className={`flex h-full w-[280px] shrink-0 flex-col border-r border-line bg-ink-900 max-lg:absolute max-lg:inset-y-0 max-lg:left-0 max-lg:z-40 max-lg:shadow-2xl max-lg:shadow-black/60 max-lg:transition-transform max-lg:duration-200 ${
        open ? '' : 'max-lg:-translate-x-full'
      }`}
    >
      {/* brand */}
      <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
        {/* the classic W tile — subtle glow only (the swords icon read as
            generic-fantasy and the heavy glow was too loud) */}
        <div className="flex h-7 w-7 items-center justify-center rounded bg-gold-400/15 font-display text-sm font-bold text-gold-400 shadow-[0_0_8px_rgba(232,182,74,0.12)]">
          W
        </div>
        <div>
          <div className="font-display text-[13px] font-bold tracking-[0.22em] text-zinc-100 uppercase">
            Wowchecker
          </div>
          <div className="text-[9.5px] tracking-[0.18em] text-zinc-600 uppercase">
            Mythic+ scouting
          </div>
        </div>
      </div>

      {/* mode nav */}
      <div className="flex gap-1 px-3 pb-2.5">
        {(
          [
            ['player', 'Player'],
            ['compare', 'Compare'],
            ['import', 'Import'],
            ['settings', <Settings key="s" className="h-3.5 w-3.5" />]
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            title={m === 'settings' ? 'Settings' : undefined}
            className={`${m === 'settings' ? 'px-2.5' : 'flex-1 px-2'} rounded-md border py-1.5 font-display text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
              mode === m
                ? 'border-gold-400/40 bg-gold-400/10 text-gold-300'
                : 'border-line bg-transparent text-zinc-500 hover:text-zinc-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* search — no instructions, the typeahead speaks for itself */}
      <div className="border-y border-line bg-ink-850/60 px-4 py-3.5">
        <div className="relative flex gap-1.5">
          <RegionSelect region={region} setRegion={setRegion} />
          {/* key-cap hint INSIDE the input (fades while typing via :has) */}
          <div className="relative min-w-0 flex-1 has-[input:focus]:[&>span]:opacity-0">
            {/* short placeholder: the full "Search character…" collided with the key caps */}
            <CharacterTypeahead onSelect={onSelect} placeholder="Search…" inputClassName="h-9 pr-[78px]" />
            <span className="pointer-events-none absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1 transition-opacity duration-200">
              <kbd className="rounded border border-line-strong border-b-2 bg-ink-750 px-1 py-px font-mono text-[9px] leading-none text-zinc-500">
                Ctrl
              </kbd>
              <span className="text-[9px] leading-none text-zinc-600">+</span>
              <kbd className="rounded border border-line-strong border-b-2 bg-ink-750 px-1 py-px font-mono text-[9px] leading-none text-zinc-500">
                F
              </kbd>
            </span>
          </div>
        </div>
      </div>
      {/* LFG paste shortcut — its own gold-tinted strip, clearly not part of
          the search box above */}
      <div className="flex items-center gap-2 border-b border-line bg-gold-400/[0.05] px-4 py-2">
        <kbd className="inline-flex items-center rounded bg-gold-400 px-1.5 py-[3px] font-display text-[9.5px] leading-none font-bold tracking-[0.08em] text-ink-900">
          CTRL+V
        </kbd>
        <span className="text-[11px] leading-none text-zinc-500">paste a raider.io LFG export</span>
      </div>

      {/* lists */}
      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 py-3">
        {/* favorites — also a drop target for recent rows */}
        <div
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('application/x-wowchecker-entry')) {
              e.preventDefault()
              setDragOverFavs(true)
            }
          }}
          onDragLeave={() => setDragOverFavs(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOverFavs(false)
            try {
              const it = JSON.parse(
                e.dataTransfer.getData('application/x-wowchecker-entry')
              ) as SidebarEntry
              if (!favIds.has(`${it.region}/${it.realm}/${it.name}`)) toggleFavorite(asFavorite(it))
            } catch {
              /* not our payload */
            }
          }}
          className={`rounded-md transition-colors ${dragOverFavs ? 'bg-gold-400/10 outline-1 outline-dashed outline-gold-400/50' : ''}`}
        >
          <h4 className="px-3 font-display text-[10px] font-semibold tracking-[0.2em] text-zinc-600 uppercase">
            Favorites
          </h4>
          {entryList(favorites, 'Star a player (or drag a recent here) to pin them.', 'fav', favsLoading)}
        </div>
        <h4 className="mt-4 px-3 font-display text-[10px] font-semibold tracking-[0.2em] text-zinc-600 uppercase">
          Recent
        </h4>
        {entryList(recentsShown, favorites.length ? 'Non-favorite searches appear here.' : 'No searches yet.', 'recent', recentsLoading)}
      </div>

      {/* footer: version + changelog + attribution/disclaimer */}
      <div className="border-t border-line px-4 py-2.5">
        <button
          onClick={() => setChangelogOpen(true)}
          title="What changed in each version"
          className="flex w-full items-center gap-1.5 text-[10.5px] tracking-wide text-zinc-600 transition-colors duration-300 hover:text-gold-300"
        >
          <ScrollText className="h-3 w-3" />
          v{APP_VERSION} · Changelog
        </button>
        <p className="mt-2 text-[8.5px] leading-relaxed text-zinc-700">
          Data provided by Warcraft Logs, Raider.IO and the Blizzard API. World of Warcraft,
          Warcraft and Blizzard Entertainment are trademarks or registered trademarks of
          Blizzard Entertainment, Inc. This app is not affiliated with or endorsed by
          Blizzard Entertainment.
        </p>
      </div>
      {changelogOpen && <ChangelogModal onClose={() => setChangelogOpen(false)} />}
    </aside>
  )
}
