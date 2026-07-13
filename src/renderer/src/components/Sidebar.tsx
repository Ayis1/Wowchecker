import { useEffect, useState } from 'react'
import {
  Ban,
  ChevronDown,
  Download,
  LogIn,
  MessageSquare,
  ScrollText,
  Settings,
  Star,
  X
} from 'lucide-react'
import type { CharacterKey, FavoritePlayer, Region } from '@shared/types'
import { APP_VERSION, CHANGELOG } from '@shared/changelog'
import { CLASS_COLORS } from '@shared/wow'
import { CharacterTypeahead } from './CharacterTypeahead'
import { DepleteMark } from './Logo'
import {
  useBlacklist,
  useCommentedIds,
  useFavorites,
  useRecentSearches,
  useRegion
} from '../hooks/queries'
import type { ViewMode } from '../App'

const REGIONS: Region[] = ['eu', 'us', 'kr', 'tw']

/** Discord's mark — lucide dropped brand icons, so it's inlined (CSP-safe). */
export function DiscordIcon({ className = '' }: { className?: string }): React.JSX.Element {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  )
}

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
          <h2 className="flex items-center gap-2 font-display text-[12px] font-semibold tracking-[0.16em] text-zinc-300 uppercase">
            <ScrollText className="h-4 w-4 text-gold-400" />
            Changelog
          </h2>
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
                  <span className="text-[11px] text-zinc-500">{entry.date}</span>
                  {idx === 0 && (
                    <span className="rounded border border-gold-400/30 bg-gold-400/10 px-1 py-px font-display text-[8.5px] font-bold tracking-[0.1em] text-gold-300 uppercase">
                      current
                    </span>
                  )}
                  <span className="ml-auto text-[10.5px] text-zinc-500">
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
 * Placeholder account modal — accounts don't exist yet, nothing is submitted
 * anywhere. The UI is here so the flow has a home when they do.
 */
function LoginModal({ onClose }: { onClose: () => void }): React.JSX.Element {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pop w-[360px] max-w-[92vw] rounded-lg border border-line-strong bg-ink-850 p-5 shadow-2xl shadow-black/60"
      >
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-[12px] font-semibold tracking-[0.16em] text-zinc-300 uppercase">
            <LogIn className="h-4 w-4 text-gold-400" />
            Sign in
          </h2>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-200">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4 space-y-2.5">
          <input
            placeholder="Email"
            autoComplete="off"
            className="h-9 w-full rounded border border-line-strong bg-ink-800 px-2.5 text-[12.5px] text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-gold-400/60"
          />
          <input
            placeholder="Password"
            type="password"
            autoComplete="off"
            className="h-9 w-full rounded border border-line-strong bg-ink-800 px-2.5 text-[12.5px] text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-gold-400/60"
          />
          <button
            disabled
            className="w-full rounded bg-ink-700 py-2 font-display text-[10.5px] font-bold tracking-[0.14em] text-zinc-500 uppercase"
          >
            Sign in
          </button>
        </div>
        <p className="mt-3 text-center text-[11px] leading-relaxed text-zinc-500">
          Accounts are <span className="text-gold-300">coming soon</span> — synced favorites,
          blacklists and reviews. Nothing is sent anywhere yet.
        </p>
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
  onHome,
  selected,
  mode,
  setMode,
  open = false
}: {
  onSelect: (key: CharacterKey) => void
  /** brand click — return to the landing view */
  onHome: () => void
  selected: CharacterKey | null
  mode: ViewMode
  setMode: (m: ViewMode) => void
  /** below lg the sidebar is an overlay; `open` slides it in (≥lg it's always visible) */
  open?: boolean
}): React.JSX.Element {
  const { region, setRegion } = useRegion()
  const { recents, loading: recentsLoading } = useRecentSearches()
  const { favorites, toggleFavorite, loading: favsLoading } = useFavorites()
  const { isListed } = useBlacklist()
  const { hasComments } = useCommentedIds()
  const [dragOverFavs, setDragOverFavs] = useState(false)
  const [changelogOpen, setChangelogOpen] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)

  // favorites are pinned above — repeating them under Recent is just noise
  const favIds = new Set(favorites.map((f) => `${f.region}/${f.realm}/${f.name}`))
  const recentsShown = recents.filter((r) => !favIds.has(`${r.region}/${r.realm}/${r.name}`))

  // 3 layout-true placeholder rows — the lists load async on the web build and
  // must never flash "empty" while the query is still pending. Widths vary so
  // the shimmer resembles real names/realms instead of uniform bars.
  const listSkeleton = (
    <ul className="mt-1 space-y-px">
      {[
        ['w-24', 'w-16'],
        ['w-16', 'w-20'],
        ['w-20', 'w-14']
      ].map(([w1, w2], i) => (
        <li key={i} className="flex items-center gap-2 px-3 py-2">
          <span className={`skeleton h-3.5 ${w1}`} />
          <span className={`skeleton ml-auto h-3 ${w2}`} />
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
        {items.length === 0 && <li className="px-3 py-1.5 text-[11.5px] text-zinc-500">{empty}</li>}
        {items.map((it) => {
          const active =
            selected &&
            selected.region === it.region &&
            selected.realm === it.realm &&
            selected.name === it.name
          const listed = isListed({ region: it.region, realm: it.realm, name: it.name })
          const reviewed = hasComments({ region: it.region, realm: it.realm, name: it.name })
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
                onDragStart={(e) => e.dataTransfer.setData('application/x-deplete-entry', JSON.stringify(it))}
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
                {reviewed && (
                  <span title="Has reviews" className="shrink-0 text-gold-400/70">
                    <MessageSquare className="h-3 w-3" fill="currentColor" strokeWidth={0} />
                  </span>
                )}
                {kind === 'fav' ? (
                  <>
                    {/* favorites: the star IS the status — always visible, click removes */}
                    <span className="ml-auto shrink-0 text-[10.5px] text-zinc-500 group-hover:text-zinc-400">
                      {it.realmName}
                    </span>
                    {star}
                  </>
                ) : (
                  /* recents: no reserved gutter — the star crossfades in OVER the
                     realm name on hover instead of indenting it permanently */
                  <span className="relative ml-auto shrink-0">
                    <span className="text-[10.5px] text-zinc-500 transition-opacity group-hover:opacity-0">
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

  const navBtn = (m: ViewMode, label: React.ReactNode, title?: string): React.JSX.Element => (
    <button
      key={m}
      onClick={() => setMode(m)}
      title={title}
      className={`${m === 'settings' ? 'px-2.5' : 'flex-1 px-2'} rounded-md border py-1.5 font-display text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
        mode === m
          ? 'border-gold-400/40 bg-gold-400/10 text-gold-300'
          : 'border-line bg-transparent text-zinc-500 hover:text-zinc-300'
      }`}
    >
      {label}
    </button>
  )

  return (
    <aside
      className={`flex h-full w-[280px] shrink-0 flex-col border-r border-line bg-ink-900 max-lg:absolute max-lg:inset-y-0 max-lg:left-0 max-lg:z-40 max-lg:shadow-2xl max-lg:shadow-black/60 max-lg:transition-transform max-lg:duration-200 ${
        open ? '' : 'max-lg:-translate-x-full'
      }`}
    >
      {/* brand — clicking it always returns to the home view */}
      <button
        onClick={onHome}
        title="Deplete — back to the start page"
        className="group/brand flex items-center gap-2.5 px-4 pt-4 pb-3 text-left transition-colors"
      >
        <DepleteMark className="h-8 w-8 shrink-0 drop-shadow-[0_0_8px_rgba(232,182,74,0.25)] transition-transform duration-300 group-hover/brand:scale-110" />
        <div>
          <div className="font-display text-[15px] font-bold tracking-[0.16em] text-zinc-100 uppercase transition-colors group-hover/brand:text-gold-300">
            Deplete<span className="text-gold-400">.info</span>
          </div>
          <div className="text-[9.5px] tracking-[0.18em] text-zinc-500 uppercase">
            Don't get depleted
          </div>
        </div>
      </button>

      {/* mode nav */}
      <div className="space-y-1 px-3 pb-2.5">
        <div className="flex gap-1">
          {navBtn('player', 'Profile')}
          {navBtn('compare', 'Compare')}
          {navBtn('import', 'Import')}
        </div>
        <div className="flex gap-1">
          {navBtn('players', 'Players', 'Everyone you have interacted with — blacklist, reviews, favorites')}
          {navBtn('settings', <Settings key="s" className="h-3.5 w-3.5" />, 'Settings')}
        </div>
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
              <span className="text-[9px] leading-none text-zinc-500">+</span>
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
            if (e.dataTransfer.types.includes('application/x-deplete-entry')) {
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
                e.dataTransfer.getData('application/x-deplete-entry')
              ) as SidebarEntry
              if (!favIds.has(`${it.region}/${it.realm}/${it.name}`)) toggleFavorite(asFavorite(it))
            } catch {
              /* not our payload */
            }
          }}
          className={`rounded-md transition-colors ${dragOverFavs ? 'bg-gold-400/10 outline-1 outline-dashed outline-gold-400/50' : ''}`}
        >
          <h2 className="px-3 font-display text-[10px] font-semibold tracking-[0.2em] text-zinc-500 uppercase">
            Favorites
          </h2>
          {entryList(favorites, 'Star a player (or drag a recent here) to pin them.', 'fav', favsLoading)}
        </div>
        <h2 className="mt-4 px-3 font-display text-[10px] font-semibold tracking-[0.2em] text-zinc-500 uppercase">
          Recent
        </h2>
        {entryList(recentsShown, favorites.length ? 'Non-favorite searches appear here.' : 'No searches yet.', 'recent', recentsLoading)}
      </div>

      {/* footer: downloads + version/changelog + community + attribution */}
      <div className="border-t border-line px-4 py-2.5">
        <button
          onClick={() => setMode('downloads')}
          title="Get the companion addon and the desktop client"
          className={`flex w-full items-center justify-center gap-2 rounded-md border py-2 font-display text-[10.5px] font-bold tracking-[0.14em] uppercase transition-colors ${
            mode === 'downloads'
              ? 'border-gold-400/60 bg-gold-400/15 text-gold-300'
              : 'border-gold-400/35 bg-gold-400/[0.06] text-gold-300 hover:border-gold-400/60 hover:bg-gold-400/10'
          }`}
        >
          <Download className="h-3.5 w-3.5" />
          Downloads
        </button>
        <div className="mt-2 flex items-center gap-3">
          <button
            onClick={() => setChangelogOpen(true)}
            title="What changed in each version"
            className="flex items-center gap-1.5 text-[10.5px] tracking-wide text-zinc-500 transition-colors duration-300 hover:text-gold-300"
          >
            <ScrollText className="h-3 w-3" />
            v{APP_VERSION} · Changelog
          </button>
          <a
            href="https://discord.gg"
            target="_blank"
            rel="noreferrer"
            title="Join the Deplete Discord"
            className="ml-auto text-zinc-500 transition-colors duration-300 hover:text-[#5865F2]"
          >
            <DiscordIcon className="h-3.5 w-3.5" />
          </a>
          <button
            onClick={() => setLoginOpen(true)}
            title="Sign in (coming soon)"
            className="flex items-center gap-1 text-[10.5px] tracking-wide text-zinc-500 transition-colors duration-300 hover:text-gold-300"
          >
            <LogIn className="h-3 w-3" />
            Sign in
          </button>
        </div>
        <p className="mt-2 text-[8.5px] leading-relaxed text-zinc-500">
          Data provided by Warcraft Logs, Raider.IO and the Blizzard API. World of Warcraft,
          Warcraft and Blizzard Entertainment are trademarks or registered trademarks of
          Blizzard Entertainment, Inc. Deplete.info is not affiliated with or endorsed by
          Blizzard Entertainment.
        </p>
      </div>
      {changelogOpen && <ChangelogModal onClose={() => setChangelogOpen(false)} />}
      {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} />}
    </aside>
  )
}
