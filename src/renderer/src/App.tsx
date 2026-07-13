import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useIsFetching } from '@tanstack/react-query'
import { Menu, X } from 'lucide-react'
import type { CharacterKey } from '@shared/types'
import { parseLfgExport } from '@shared/lfg'
import { Sidebar } from './components/Sidebar'
import { PlayerHeader } from './components/PlayerHeader'
import { MythicPlusTab } from './components/tabs/MythicPlusTab'
import { LogsTab } from './components/tabs/LogsTab'
import { TrendsTab } from './components/tabs/TrendsTab'
import { HistoryTab } from './components/tabs/HistoryTab'
import { StatsTab } from './components/tabs/StatsTab'
import { CommentsTab } from './components/tabs/CommentsTab'
import { CompareView } from './components/CompareView'
import { ImportView } from './components/ImportView'
import { SearchModal } from './components/SearchModal'
import { SettingsView } from './components/SettingsView'
import { ErrorBox } from './components/ui'
import { useRecentSearches } from './hooks/queries'
import { useAnalysis } from './hooks/useAnalysis'
import { api, isWeb } from './api'

const TABS = [
  'Mythic+',
  'Warcraft Logs',
  'Trends',
  'History',
  'Statistics',
  'Comments'
] as const
export type Tab = (typeof TABS)[number]

export type ViewMode = 'player' | 'compare' | 'import' | 'settings'

function Welcome(): React.JSX.Element {
  return (
    <div className="flex h-full flex-col items-center justify-center">
      <div className="font-display text-[42px] font-bold tracking-[0.3em] text-zinc-800 uppercase">
        Wowchecker
      </div>
      <p className="mt-3 max-w-md text-center text-[13px] leading-relaxed text-zinc-600">
        Search a character to analyze their Mythic+ record, Warcraft Logs parses and long-term
        trends — or pick someone from your recents.
      </p>
    </div>
  )
}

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
  // back/forward navigation between pushState'd profile URLs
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
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const { character, rio, ranking, tags, settling } = useAnalysis(charKey)
  const { addRecent } = useRecentSearches()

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
      if (!res) return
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
  // real names ("Fazo · Twisting Nether") instead of a static "Wowchecker"
  useEffect(() => {
    const suffix = ' — Wowchecker'
    if (mode === 'compare') document.title = `Compare${suffix}`
    else if (mode === 'import') document.title = `Import${suffix}`
    else if (mode === 'settings') document.title = `Settings${suffix}`
    else if (character.data) document.title = `${character.data.name} · ${character.data.realmName}${suffix}`
    else if (charKey) document.title = `${charKey.name[0].toUpperCase()}${charKey.name.slice(1)}${suffix}`
    else document.title = 'Wowchecker'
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

  // record successful lookups
  useEffect(() => {
    if (character.data && charKey) {
      addRecent({
        ...charKey,
        displayName: character.data.name,
        realmName: character.data.realmName,
        className: character.data.className,
        searchedAt: Date.now()
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [character.data])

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

  // Web renders as a framed "page" with breathing room; Electron stays edge-to-edge.
  const shell = (
    <div
      className={`relative flex bg-ink-950 ${
        isWeb
          ? 'mx-auto h-full max-w-[1720px] overflow-hidden border-x border-line shadow-[0_0_90px_rgba(0,0,0,0.6)]'
          : 'h-app' /* h-screen would render 15% taller than the window under the global zoom */
      }`}
    >
      <Sidebar
        onSelect={select}
        selected={charKey}
        mode={mode}
        setMode={(m) => {
          setMode(m)
          setNavOpen(false)
        }}
        open={navOpen}
      />
      {/* hamburger + backdrop only exist below lg (Electron min-width keeps it ≥1100px) */}
      <button
        onClick={() => setNavOpen((o) => !o)}
        title="Menu"
        className="absolute top-3 left-3 z-50 hidden h-9 w-9 items-center justify-center rounded-md border border-line-strong bg-ink-800/95 text-[15px] text-zinc-300 shadow-lg max-lg:flex"
      >
        {navOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
      </button>
      {navOpen && (
        <div
          onClick={() => setNavOpen(false)}
          className="absolute inset-0 z-30 hidden bg-black/50 max-lg:block"
        />
      )}
      {searchOpen && (
        <SearchModal
          onClose={() => setSearchOpen(false)}
          onSelect={(k) => {
            setSearchOpen(false)
            select(k)
          }}
        />
      )}
      <main className="flex min-w-0 flex-1 flex-col overflow-y-auto max-lg:pt-12">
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
          <SettingsView />
        ) : mode === 'import' ? (
          <ImportView
            onCompare={(keys, pending) => {
              setCompareKeys(keys)
              setComparePending(pending)
              setCompareStacks({}) // OCR imports carry no premade info
              setMode('compare')
            }}
          />
        ) : !charKey ? (
          <Welcome />
        ) : character.isError ? (
          <div className="p-6">
            <ErrorBox error={character.error} />
          </div>
        ) : (
          <>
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
            {/* tabs */}
            <nav
              className="relative flex gap-1 border-b border-line bg-ink-900 px-6"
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
                  className={`px-3.5 py-2.5 font-display text-[11px] font-semibold tracking-[0.14em] uppercase transition-colors ${
                    tab === t ? 'text-gold-300' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {t}
                </button>
              ))}
              {/* hover preview bar (dim) under the active bar */}
              {hoverBar && (
                <span
                  className="pointer-events-none absolute -bottom-px h-[2px] rounded-full bg-zinc-500/50 transition-[left,width] duration-150 ease-out"
                  style={{ left: hoverBar.left, width: hoverBar.width }}
                />
              )}
              {tabBar && (
                <span
                  className="pointer-events-none absolute -bottom-px h-[2px] rounded-full bg-gold-400 shadow-[0_0_10px_rgba(232,182,74,0.7)] transition-[left,width] duration-200 ease-out"
                  style={{ left: tabBar.left, width: tabBar.width }}
                />
              )}
            </nav>
            {/* keyed by player: switching players remounts the panels so the
                rise animations replay — the swap eases in instead of snapping */}
            <div
              key={`panels:${charKey.region}/${charKey.realm}/${charKey.name}`}
              className="min-h-0 flex-1 overflow-y-auto p-5"
            >
              {tab === 'Mythic+' && <MythicPlusTab charKey={charKey} />}
              {tab === 'Warcraft Logs' && <LogsTab charKey={charKey} />}
              {tab === 'Trends' && <TrendsTab charKey={charKey} />}
              {tab === 'History' && <HistoryTab charKey={charKey} />}
              {tab === 'Statistics' && <StatsTab charKey={charKey} />}
              {tab === 'Comments' && <CommentsTab charKey={charKey} />}
            </div>
          </>
        )}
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
