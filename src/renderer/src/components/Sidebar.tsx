import type { CharacterKey, Region } from '@shared/types'
import { CLASS_COLORS } from '@shared/wow'
import { CharacterTypeahead } from './CharacterTypeahead'
import { useFavorites, useRecentSearches, useRegion } from '../hooks/queries'

const REGIONS: Region[] = ['eu', 'us', 'kr', 'tw']

export function Sidebar({
  onSelect,
  selected,
  mode,
  setMode
}: {
  onSelect: (key: CharacterKey) => void
  selected: CharacterKey | null
  mode: 'player' | 'compare' | 'import'
  setMode: (m: 'player' | 'compare' | 'import') => void
}): React.JSX.Element {
  const { region, setRegion } = useRegion()
  const { recents } = useRecentSearches()
  const { favorites } = useFavorites()

  const entryList = (
    items: { region: Region; realm: string; name: string; displayName: string; realmName: string; className: string | null }[],
    empty: string
  ): React.JSX.Element => (
    <ul className="mt-1 space-y-px">
      {items.length === 0 && <li className="px-3 py-1.5 text-[11.5px] text-zinc-600">{empty}</li>}
      {items.map((it) => {
        const active =
          selected &&
          selected.region === it.region &&
          selected.realm === it.realm &&
          selected.name === it.name
        return (
          <li key={`${it.region}/${it.realm}/${it.name}`}>
            <button
              onClick={() => onSelect({ region: it.region, realm: it.realm, name: it.name })}
              className={`group flex w-full items-baseline gap-2 rounded-md px-3 py-1.5 text-left transition-colors ${
                active ? 'bg-gold-400/10' : 'hover:bg-white/[0.04]'
              }`}
            >
              <span
                className="truncate text-[13px] font-medium"
                style={{ color: it.className ? CLASS_COLORS[it.className] : '#d4d4d8' }}
              >
                {it.displayName}
              </span>
              <span className="ml-auto shrink-0 text-[10.5px] text-zinc-600 group-hover:text-zinc-500">
                {it.realmName}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )

  return (
    <aside className="flex h-full w-[280px] shrink-0 flex-col border-r border-line bg-ink-900">
      {/* brand */}
      <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
        <div className="flex h-7 w-7 items-center justify-center rounded bg-gold-400/15 font-display text-sm font-bold text-gold-400">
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
            ['import', 'Import']
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`flex-1 rounded-md border px-2 py-1.5 font-display text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
              mode === m
                ? 'border-gold-400/40 bg-gold-400/10 text-gold-300'
                : 'border-line bg-transparent text-zinc-500 hover:text-zinc-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* search */}
      <div className="border-y border-line bg-ink-850/60 px-4 py-3.5">
        <div className="relative flex gap-1.5">
          <select
            value={region}
            onChange={(e) => setRegion(e.target.value as Region)}
            className="h-9 rounded-md border border-line-strong bg-ink-800 px-1.5 font-display text-[11px] text-zinc-300 uppercase outline-none focus:border-gold-400/60"
          >
            {REGIONS.map((r) => (
              <option key={r} value={r}>
                {r.toUpperCase()}
              </option>
            ))}
          </select>
          <CharacterTypeahead onSelect={onSelect} />
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-zinc-600">
          Type at least two letters — matches from all realms appear as you type.
        </p>
      </div>

      {/* lists */}
      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 py-3">
        <h4 className="px-3 font-display text-[10px] font-semibold tracking-[0.2em] text-zinc-600 uppercase">
          Favorites
        </h4>
        {entryList(favorites, 'Star a player to pin them here.')}
        <h4 className="mt-4 px-3 font-display text-[10px] font-semibold tracking-[0.2em] text-zinc-600 uppercase">
          Recent
        </h4>
        {entryList(recents, 'No searches yet.')}
      </div>
    </aside>
  )
}
