import { useEffect, useState } from 'react'
import type { CharacterKey } from '@shared/types'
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
  return m ? { region: m[1] as CharacterKey['region'], realm: m[2], name: decodeURIComponent(m[3]) } : null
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
  }

  return (
    <div className="flex h-screen bg-ink-950">
      <Sidebar onSelect={select} selected={charKey} mode={mode} setMode={setMode} />
      <main className="flex min-w-0 flex-1 flex-col overflow-y-auto">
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
            <PlayerHeader
              charKey={charKey}
              character={character.data}
              rio={rio.data}
              loading={character.isLoading}
              recommendation={charKey ? ranking : null}
              tags={tags}
              tagsSettling={settling}
            />
            {/* tabs */}
            <nav className="flex gap-1 border-b border-line bg-ink-900 px-6">
              {TABS.map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`relative px-3.5 py-2.5 font-display text-[11px] font-semibold tracking-[0.14em] uppercase transition-colors ${
                    tab === t ? 'text-gold-300' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {t}
                  {tab === t && (
                    <span className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-gold-400 shadow-[0_0_10px_rgba(232,182,74,0.7)]" />
                  )}
                </button>
              ))}
            </nav>
            <div className="min-h-0 flex-1 overflow-y-auto p-5">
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
}
