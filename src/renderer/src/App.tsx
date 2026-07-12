import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useIsFetching } from '@tanstack/react-query'
import { Loader2, Menu, X } from 'lucide-react'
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
import { SettingsView } from './components/SettingsView'
import { ErrorBox } from './components/ui'
import { useRecentSearches } from './hooks/queries'
import { useAnalysis } from './hooks/useAnalysis'
import { isWeb } from './api'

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

export default function App(): React.JSX.Element {
  const [charKey, setCharKey] = useState<CharacterKey | null>(parseHash)
  const [tab, setTab] = useState<Tab>('Mythic+')
  const [mode, setMode] = useState<ViewMode>('player')
  const [compareKeys, setCompareKeys] = useState<CharacterKey[]>([])
  // applicant names imported without a resolvable realm — Compare shows them as placeholder cards
  const [comparePending, setComparePending] = useState<string[]>([])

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

  const { character, rio, ranking, tags, settling } = useAnalysis(charKey)
  const { addRecent } = useRecentSearches()

  // LFG paste import: Ctrl+V of the raider.io LFG export ANYWHERE creates
  // compare cards for every applicant. A big import shows an overlay in the
  // main section until the queries settle.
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
  }

  // Web renders as a framed "page" with breathing room; Electron stays edge-to-edge.
  const shell = (
    <div
      className={`relative flex bg-ink-950 ${
        isWeb
          ? 'mx-auto h-full max-w-[1720px] overflow-hidden rounded-xl border border-line shadow-[0_24px_90px_rgba(0,0,0,0.65)]'
          : 'h-screen'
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
      {/* wrapper (NOT the scroller) anchors the import overlay, so it covers
          the viewport even when the card grid is scrolled */}
      <div className="relative flex min-w-0 flex-1 flex-col">
        {lfgBusy != null && (
          <div className="pop absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-ink-950/85 backdrop-blur-[2px]">
            <Loader2 className="h-8 w-8 animate-spin text-gold-400" />
            <div className="font-display text-[13px] font-semibold tracking-[0.18em] text-zinc-300 uppercase">
              Importing {lfgBusy} players from LFG
            </div>
            <p className="max-w-sm text-center text-[12px] text-zinc-500">
              Pulling Raider.IO profiles and Warcraft Logs parses for everyone — cards land as
              each player settles.
            </p>
          </div>
        )}
      <main className="flex min-w-0 flex-1 flex-col overflow-y-auto max-lg:pt-12">
        {mode === 'compare' ? (
          <CompareView
            keys={compareKeys}
            setKeys={setCompareKeys}
            pending={comparePending}
            setPending={setComparePending}
            onOpenProfile={select}
          />
        ) : mode === 'settings' ? (
          <SettingsView />
        ) : mode === 'import' ? (
          <ImportView
            onCompare={(keys, pending) => {
              setCompareKeys(keys)
              setComparePending(pending)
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
    </div>
  )

  return isWeb ? (
    <div className="h-dvh overflow-hidden bg-black px-3 py-4 sm:px-6 sm:py-6">{shell}</div>
  ) : (
    shell
  )
}
