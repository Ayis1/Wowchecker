import { useEffect } from 'react'
import { Search, Star } from 'lucide-react'
import type { CharacterKey } from '@shared/types'
import { CLASS_COLORS } from '@shared/wow'
import { useFavorites, useRecentSearches } from '../hooks/queries'
import { CharacterTypeahead } from './CharacterTypeahead'

interface QuickEntry {
  region: CharacterKey['region']
  realm: string
  name: string
  displayName: string
  realmName: string
  className: string | null
}

/**
 * Ctrl+F quick-search overlay: an auto-focused typeahead with favorites and
 * recents as one-click rows underneath. Escape or backdrop click closes.
 */
export function SearchModal({
  onSelect,
  onClose
}: {
  onSelect: (key: CharacterKey) => void
  onClose: () => void
}): React.JSX.Element {
  const { favorites } = useFavorites()
  const { recents } = useRecentSearches()

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const pick = (e: QuickEntry): void =>
    onSelect({ region: e.region, realm: e.realm, name: e.name })

  const favIds = new Set(favorites.map((f) => `${f.region}/${f.realm}/${f.name}`))
  const recentsShown = recents
    .filter((r) => !favIds.has(`${r.region}/${r.realm}/${r.name}`))
    .slice(0, 8)

  const row = (e: QuickEntry, fav: boolean): React.JSX.Element => (
    <li key={`${e.region}/${e.realm}/${e.name}`}>
      <button
        onClick={() => pick(e)}
        className="flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-left transition-colors hover:bg-white/[0.05]"
      >
        {fav && <Star className="h-3 w-3 shrink-0 text-gold-400" fill="currentColor" />}
        <span
          className="truncate text-[13px] font-medium"
          style={{ color: e.className ? CLASS_COLORS[e.className] : '#d4d4d8' }}
        >
          {e.displayName}
        </span>
        <span className="ml-auto shrink-0 text-[10.5px] text-zinc-600">{e.realmName}</span>
      </button>
    </li>
  )

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] flex justify-center bg-black/60 pt-[12vh] backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pop h-fit w-[520px] max-w-[92vw] rounded-lg border border-line-strong bg-ink-850 p-3 shadow-2xl shadow-black/60"
      >
        <div className="flex items-center gap-2.5">
          <Search className="h-4 w-4 shrink-0 text-zinc-500" />
          <CharacterTypeahead onSelect={onSelect} autoFocus inputClassName="h-10 text-[14px]" />
        </div>
        {(favorites.length > 0 || recentsShown.length > 0) && (
          <div className="mt-3 max-h-[46vh] overflow-y-auto border-t border-line pt-2.5">
            {favorites.length > 0 && (
              <>
                <h4 className="px-3 pb-1 font-display text-[9.5px] font-semibold tracking-[0.2em] text-zinc-600 uppercase">
                  Favorites
                </h4>
                <ul className="space-y-px">{favorites.map((f) => row(f, true))}</ul>
              </>
            )}
            {recentsShown.length > 0 && (
              <>
                <h4 className={`px-3 pb-1 font-display text-[9.5px] font-semibold tracking-[0.2em] text-zinc-600 uppercase ${favorites.length ? 'mt-2.5' : ''}`}>
                  Recent
                </h4>
                <ul className="space-y-px">{recentsShown.map((r) => row(r, false))}</ul>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
