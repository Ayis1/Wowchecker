import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useIsFetching } from '@tanstack/react-query'
import { LogIn, Menu, X } from 'lucide-react'
import type { CharacterKey } from '@shared/types'
import { parseCharacterPaste, parseLfgExport } from '@shared/lfg'
import { ChangelogModal, LoginModal, Sidebar } from './components/Sidebar'
import { AppHeader } from './components/AppHeader'
import { Footer } from './components/Footer'
import { Brand } from './components/Logo'
import { PlayerHeader } from './components/PlayerHeader'
import { MythicPlusTab } from './components/tabs/MythicPlusTab'
import { LogsTab } from './components/tabs/LogsTab'
import { HistoryTab } from './components/tabs/HistoryTab'
import { StatsTab } from './components/tabs/StatsTab'
import { CommentsTab } from './components/tabs/CommentsTab'
import { CompareView } from './components/CompareView'
import { HomeView } from './components/HomeView'
import { DownloadsView } from './components/DownloadsView'
import { PlayersView } from './components/PlayersView'
import { SearchModal } from './components/SearchModal'
import { ErrorBox, StatRowSkeleton } from './components/ui'

// code-split the heavy corners: Trends carries the whole recharts library and
// Import/Settings are rarely the first view — none of them belong in the
// critical bundle a cold profile load pays for
const TrendsTab = lazy(() =>
  import('./components/tabs/TrendsTab').then((m) => ({ default: m.TrendsTab }))
)
const ImportView = lazy(() =>
  import('./components/ImportView').then((m) => ({ default: m.ImportView }))
)
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
)

/** Layout-true fallback while a lazy chunk loads (usually one round trip). */
function ChunkFallback(): React.JSX.Element {
  return (
    <div className="p-5">
      <StatRowSkeleton count={4} />
    </div>
  )
}
import { useRecentSearches, useRegion } from './hooks/queries'
import { useAnalysis } from './hooks/useAnalysis'
import { api, isWeb } from './api'

const TABS = [
  'Mythic+',
  'Warcraft Logs',
  'Trends',
  'History',
  'Statistics',
  'Reviews'
] as const
export type Tab = (typeof TABS)[number]

export type ViewMode = 'player' | 'compare' | 'import' | 'settings' | 'downloads' | 'players'

// dev/deep-link convenience: #region/realm-slug/name selects a character
function parseHash(): CharacterKey | null {
  const m = window.location.hash.match(/^#(eu|us|kr|tw)\/([a-z0-9-]+)\/(.+)$/)
  // name lowercased: every other entry point uses lowercase names, and a
  // mixed-case deep link would fork cache keys / recents / favorites identity
  return m
    ? { region: m[1] as CharacterKey['region'], realm: m[2], name: decodeURIComponent(m[3]).toLowerCase() }
    : null
}

// web deep links: /region/realm/name resolves immediately; the short
// /realm/name form needs the stored region and resolves in an effect.
// The web server's SPA fallback serves index.html for any such path.
const PATH_LONG = /^\/(eu|us|kr|tw)\/([a-z0-9-]+)\/([^/]+)$/i
const PATH_SHORT = /^\/([a-z0-9-]+)\/([^/]+)$/

function parsePathLong(): CharacterKey | null {
  if (!isWeb) return null
  const m = window.location.pathname.match(PATH_LONG)
  return m
    ? {
        region: m[1].toLowerCase() as CharacterKey['region'],
        realm: m[2].toLowerCase(),
        name: decodeURIComponent(m[3]).toLowerCase()
      }
    : null
}

export default function App(): React.JSX.Element {
  const [charKey, setCharKey] = useState<CharacterKey | null>(() => parsePathLong() ?? parseHash())
  const [tab, setTab] = useState<Tab>('Mythic+')
  const [mode, setMode] = useState<ViewMode>('player')
  const [compareKeys, setCompareKeys] = useState<CharacterKey[]>([])
  // applicant names imported without a resolvable realm — Compare shows them as placeholder cards
  const [comparePending, setComparePending] = useState<string[]>([])
  // playerId → premade ordinal: players who queued together in an LFG paste
  const [compareStacks, setCompareStacks] = useState<Record<string, number>>({})

  useEffect(() => {
    const onHash = (): void => {
      const k = parseHash()
      if (k) {
        setTab('Mythic+')
        setMode('player') // deep links must show the profile even from Compare/Import/Settings
        setCharKey(k)
      }
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // web only: short /realm/name links (region from the stored setting) and
  // back/forward navigation between pushState'd profile URLs and home
  useEffect(() => {
    if (!isWeb) return
    if (!parsePathLong() && !window.location.hash) {
      const m = window.location.pathname.match(PATH_SHORT)
      if (m) {
        void api.getRegion().then((region) => {
          setMode('player')
          setCharKey({
            region,
            realm: m[1].toLowerCase(),
            name: decodeURIComponent(m[2]).toLowerCase()
          })
        })
      }
    }
    const onPop = (): void => {
      const k = parsePathLong()
      if (k) {
        setTab('Mythic+')
        setMode('player')
        setCharKey(k)
      } else if (window.location.pathname === '/') {
        setMode('player')
        setCharKey(null) // back to the landing view
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const { character, rio, ranking, tags, settling } = useAnalysis(charKey)
  const { addRecent } = useRecentSearches()
  // paste-lookup needs the current region without re-registering the listener
  const { region } = useRegion()
  const regionRef = useRef(region)
  useEffect(() => {
    regionRef.current = region
  }, [region])

  // LFG paste import: Ctrl+V of the raider.io LFG export ANYWHERE creates
  // compare cards for every applicant. While the import's queries settle,
  // Compare shows a status line below the cards.
  const [lfgBusy, setLfgBusy] = useState<number | null>(null)
  const lfgStartRef = useRef(0)
  const fetching = useIsFetching()
  useEffect(() => {
    const onPaste = (e: ClipboardEvent): void => {
      const text = e.clipboardData?.getData('text/plain')
      if (!text) return // image pastes belong to ImportView's own handler
      const res = parseLfgExport(text)
      if (!res) {
        // single-line lookup: the addon's copied URL or "Name-Realm" opens
        // that profile directly — but never hijack a paste aimed at an input
        const t = e.target as HTMLElement | null
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
        const single = parseCharacterPaste(text, regionRef.current)
        if (single) {
          e.preventDefault()
          select(single)
        }
        return
      }
      e.preventDefault()
      setCompareKeys((prev) => {
        const seen = new Set(prev.map((k) => `${k.region}/${k.realm}/${k.name}`))
        return [...prev, ...res.players.filter((p) => !seen.has(`${p.region}/${p.realm}/${p.name}`))]
      })
      // merge premade groups; offset ordinals so stacks from an earlier paste
      // never collide with this one's
      setCompareStacks((prev) => {
        const offset = Math.max(0, ...Object.values(prev))
        const merged = { ...prev }
        for (const [id, ord] of Object.entries(res.stacks)) merged[id] = ord + offset
        return merged
      })
      setComparePending([])
      setMode('compare')
      lfgStartRef.current = Date.now()
      setLfgBusy(res.players.length)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])
  useEffect(() => {
    if (lfgBusy == null) return
    const started = lfgStartRef.current
    // hard cap so a wedged query can never trap the overlay
    const cap = setTimeout(() => {
      if (lfgStartRef.current === started) setLfgBusy(null)
    }, 60_000)
    if (fetching === 0) {
      // idle → dismiss once the minimum display time has passed (queries for
      // fresh cards spin up within a tick, so idle at 2.5s means "all cached")
      const t = setTimeout(
        () => {
          if (lfgStartRef.current === started) setLfgBusy(null)
        },
        Math.max(0, 2500 - (Date.now() - started))
      )
      return () => {
        clearTimeout(t)
        clearTimeout(cap)
      }
    }
    return () => clearTimeout(cap)
  }, [fetching, lfgBusy])

  // tab title follows where you are — browser tabs + history entries get
  // real names ("Fazo · Twisting Nether") instead of a static "Deplete"
  useEffect(() => {
    const suffix = ' — Deplete'
    if (mode === 'compare') document.title = `Compare${suffix}`
    else if (mode === 'import') document.title = `Import${suffix}`
    else if (mode === 'settings') document.title = `Settings${suffix}`
    else if (mode === 'downloads') document.title = `Downloads${suffix}`
    else if (mode === 'players') document.title = `Watchlist${suffix}`
    else if (character.data) document.title = `${character.data.name} · ${character.data.realmName}${suffix}`
    else if (charKey) document.title = `${charKey.name[0].toUpperCase()}${charKey.name.slice(1)}${suffix}`
    else document.title = 'Deplete — WoW Mythic+ Scouting'
  }, [mode, charKey, character.data])

  // Ctrl+F / Cmd+F: quick-search modal (replaces the useless browser find)
  const [searchOpen, setSearchOpen] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // sliding active-tab underline: one bar that animates to the selected tab
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({})
  const [tabBar, setTabBar] = useState<{ left: number; width: number } | null>(null)
  // dimmer second bar that follows the HOVERED tab (preview of where you'd go)
  const [hoverBar, setHoverBar] = useState<{ left: number; width: number } | null>(null)
  // sidebar overlay toggle — only reachable below the lg breakpoint (web/phone)
  const [navOpen, setNavOpen] = useState(false)
  useLayoutEffect(() => {
    const el = tabRefs.current[tab]
    // +8/-16 mirror the old per-tab inset-x-2 so the bar hugs the label
    if (el) setTabBar({ left: el.offsetLeft + 8, width: el.offsetWidth - 16 })
    else setTabBar(null) // nav unmounted (other view) — remeasure fresh next time
  }, [tab, mode, charKey])

  // record successful lookups; the row updates again with the M+ rating once
  // rio lands (the landing page's recent list shows it)
  useEffect(() => {
    if (character.data && charKey) {
      addRecent({
        ...charKey,
        displayName: character.data.name,
        realmName: character.data.realmName,
        className: character.data.className,
        searchedAt: Date.now(),
        score: rio.data?.scoresBySeason[0]?.scores.all ?? null,
        avatarUrl: character.data.avatarUrl
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [character.data, rio.data])

  const select = (key: CharacterKey, atTab: Tab = 'Mythic+'): void => {
    setTab(atTab)
    setMode('player')
    setCharKey(key)
    setNavOpen(false) // overlay sidebar (narrow widths) closes on pick
    // shareable URL: long form is unambiguous for visitors with another region
    if (isWeb) {
      history.pushState(null, '', `/${key.region}/${key.realm}/${encodeURIComponent(key.name)}`)
    }
  }

  // brand click (sidebar logo / mobile top bar) — back to the landing view
  const goHome = (): void => {
    setMode('player')
    setCharKey(null)
    setNavOpen(false)
    if (isWeb && window.location.pathname !== '/') history.pushState(null, '', '/')
  }

  const setModeAndClose = (m: ViewMode): void => {
    setMode(m)
    setNavOpen(false)
  }

  // placeholder account modal — openable from the mobile top bar and the
  // landing header (the sidebar footer keeps its own instance)
  const [loginOpen, setLoginOpen] = useState(false)
  // changelog modal, opened from the header's "More" menu
  const [changelogOpen, setChangelogOpen] = useState(false)

  // landing view (nothing selected) — the header shows no active nav item there
  const isHome = mode === 'player' && !charKey

  // Web renders as a framed "page" with breathing room; Electron stays edge-to-edge.
  const shell = (
    <div
      className={`relative flex bg-ink-950 ${
        isWeb
          ? 'mx-auto h-full max-w-[1720px] overflow-hidden border-x border-line shadow-[0_0_90px_rgba(0,0,0,0.6)]'
          : 'h-app' /* h-screen would render 15% taller than the window under the global zoom */
      }`}
    >
      {/* BREAKPOINT STRATEGY (one switch, app-wide): ≥lg is the "site" —
          floating AppHeader chrome, no sidebar; <lg is the "app" — mobile
          top bar + slide-in Sidebar. Shared building blocks (Brand, SearchBox,
          VIEW_LINKS, Footer, modals here) render in BOTH, so a change lands
          everywhere at once. */}
      <Sidebar
        onSelect={select}
        onHome={goHome}
        selected={charKey}
        mode={mode}
        setMode={setModeAndClose}
        open={navOpen}
        onLogin={() => setLoginOpen(true)}
        onChangelog={() => setChangelogOpen(true)}
      />
      {/* mobile top bar — only exists below lg (Electron min-width keeps it ≥1100px);
          carries the brand (→ home) and Sign in (top of the mobile nav, not
          buried in the sidebar footer) */}
      <div className="absolute inset-x-0 top-0 z-30 hidden h-12 items-center gap-2.5 border-b border-line bg-ink-900/95 px-3 backdrop-blur-sm max-lg:flex">
        <button
          onClick={() => setNavOpen((o) => !o)}
          title="Menu"
          className="flex h-8 w-8 items-center justify-center rounded-md border border-line-strong bg-ink-800 text-zinc-300 transition-colors hover:text-gold-300"
        >
          {navOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
        <button onClick={goHome} title="Deplete — back to the start page" className="group/brand">
          <Brand mark="h-6 w-6" text="text-[12px]" />
        </button>
        <button
          onClick={() => setLoginOpen(true)}
          title="Sign in (coming soon)"
          className="ml-auto flex shrink-0 items-center gap-1.5 rounded-md border border-gold-400/35 bg-gold-400/[0.08] px-2.5 py-1.5 font-display text-[9.5px] font-bold tracking-[0.12em] whitespace-nowrap text-gold-300 uppercase transition-colors hover:border-gold-400/60"
        >
          <LogIn className="h-3 w-3" />
          Sign in
        </button>
      </div>
      {navOpen && (
        <div
          onClick={() => setNavOpen(false)}
          className="absolute inset-0 z-[35] hidden bg-black/50 max-lg:block"
        />
      )}
      {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} />}
      {changelogOpen && <ChangelogModal onClose={() => setChangelogOpen(false)} />}
      {searchOpen && (
        <SearchModal
          onClose={() => setSearchOpen(false)}
          onSelect={(k) => {
            setSearchOpen(false)
            select(k)
          }}
        />
      )}
      {/* overflow-x-hidden: hidden tooltip bubbles (absolute, w-72, opacity-0)
          otherwise extend the scroll area past the right edge on phones —
          wide tables/tabs scroll inside their own overflow-x-auto wrappers */}
      <main className="app-backdrop flex min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto max-lg:pt-12">
        {/* desktop chrome on EVERY view — first child of the scroller so
            views that scroll the main (home, compare, …) slide beneath it */}
        <AppHeader
          mode={mode}
          isHome={isHome}
          onMode={setModeAndClose}
          onHome={goHome}
          onSearch={() => setSearchOpen(true)}
          onLogin={() => setLoginOpen(true)}
          onChangelog={() => setChangelogOpen(true)}
        />
        {/* every view shares the landing page's content width — consistent
            side gutters on all pages; the footer follows at the bottom */}
        <div className="mx-auto w-full max-w-6xl flex-1 px-6">
        {mode === 'compare' ? (
          <CompareView
            keys={compareKeys}
            setKeys={setCompareKeys}
            pending={comparePending}
            setPending={setComparePending}
            stacks={compareStacks}
            setStacks={setCompareStacks}
            importing={lfgBusy}
            onOpenProfile={select}
          />
        ) : mode === 'settings' ? (
          <Suspense fallback={<ChunkFallback />}>
            <SettingsView />
          </Suspense>
        ) : mode === 'downloads' ? (
          <DownloadsView />
        ) : mode === 'players' ? (
          <PlayersView onOpenProfile={select} />
        ) : mode === 'import' ? (
          <Suspense fallback={<ChunkFallback />}>
            <ImportView
              onCompare={(keys, pending) => {
                setCompareKeys(keys)
                setComparePending(pending)
                setCompareStacks({}) // OCR imports carry no premade info
                setMode('compare')
              }}
            />
          </Suspense>
        ) : !charKey ? (
          <HomeView onSelect={select} onMode={setModeAndClose} />
        ) : character.isError ? (
          <div className="py-6">
            <ErrorBox error={character.error} />
          </div>
        ) : (
          <div className="py-5">
            {/* NOTE: keys must differ from the panels div below — same-key
                siblings break reconciliation (headers duplicated on switch) */}
            <PlayerHeader
              key={`hdr:${charKey.region}/${charKey.realm}/${charKey.name}`}
              charKey={charKey}
              character={character.data}
              rio={rio.data}
              loading={character.isLoading}
              recommendation={charKey ? ranking : null}
              tags={tags}
              tagsSettling={settling}
            />
            {/* tabs — closes the profile card that PlayerHeader opens.
                overflow-y-hidden: the underline bars sit at the very bottom
                edge; without it overflow-x:auto turns the 1px spill into a
                vertical scrollbar */}
            <nav
              className="relative flex gap-1 overflow-x-auto overflow-y-hidden rounded-b-lg border-x border-b border-line bg-ink-900 px-6"
              onMouseLeave={() => setHoverBar(null)}
            >
              {TABS.map((t) => (
                <button
                  key={t}
                  ref={(el) => {
                    tabRefs.current[t] = el
                  }}
                  onClick={() => setTab(t)}
                  onMouseEnter={(e) =>
                    setHoverBar({
                      left: e.currentTarget.offsetLeft + 8,
                      width: e.currentTarget.offsetWidth - 16
                    })
                  }
                  className={`whitespace-nowrap px-3.5 py-2.5 font-display text-[11px] font-semibold tracking-[0.14em] uppercase transition-colors ${
                    tab === t ? 'text-gold-300' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {t}
                </button>
              ))}
              {/* hover preview bar (dim) under the active bar */}
              {hoverBar && (
                <span
                  className="pointer-events-none absolute bottom-0 h-[2px] rounded-full bg-zinc-500/50 transition-[left,width] duration-150 ease-out"
                  style={{ left: hoverBar.left, width: hoverBar.width }}
                />
              )}
              {tabBar && (
                <span
                  className="pointer-events-none absolute bottom-0 h-[2px] rounded-full bg-gold-400 shadow-[0_0_10px_rgba(232,182,74,0.7)] transition-[left,width] duration-200 ease-out"
                  style={{ left: tabBar.left, width: tabBar.width }}
                />
              )}
            </nav>
            {/* keyed by player: switching players remounts the panels so the
                rise animations replay — the swap eases in instead of snapping */}
            <div
              key={`panels:${charKey.region}/${charKey.realm}/${charKey.name}`}
              className="pt-5"
            >
              {tab === 'Mythic+' && <MythicPlusTab charKey={charKey} />}
              {tab === 'Warcraft Logs' && <LogsTab charKey={charKey} />}
              {tab === 'Trends' && (
                <Suspense fallback={<StatRowSkeleton count={4} />}>
                  <TrendsTab charKey={charKey} />
                </Suspense>
              )}
              {tab === 'History' && <HistoryTab charKey={charKey} />}
              {tab === 'Statistics' && <StatsTab charKey={charKey} />}
              {tab === 'Reviews' && <CommentsTab charKey={charKey} />}
            </div>
          </div>
        )}
        </div>
        <Footer onMode={setModeAndClose} />
      </main>
    </div>
  )

  // full viewport height (no vertical dead space); tinted backdrop in the
  // side gutters instead of flat black
  return isWeb ? (
    <div className="web-backdrop h-app-dvh overflow-hidden px-3 sm:px-8">{shell}</div>
  ) : (
    shell
  )
}
