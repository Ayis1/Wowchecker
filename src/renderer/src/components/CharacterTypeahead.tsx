import { useEffect, useState } from 'react'
import { Ban } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import type { CharacterKey, CharSearchResult, Region } from '@shared/types'
import { CLASS_COLORS } from '@shared/wow'
import { api } from '../api'
import { useBlacklist, useRegion } from '../hooks/queries'

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return debounced
}

/**
 * Debounced character search input with a results dropdown (raider.io search),
 * keyboard navigation and a "name-realm" Enter fallback for unindexed characters.
 * Uses the globally selected region; the input clears after a pick.
 */
export function CharacterTypeahead({
  onSelect,
  placeholder = 'Search character…',
  inputClassName = 'h-9',
  autoFocus = false,
  bare = false
}: {
  onSelect: (key: CharacterKey) => void
  placeholder?: string
  inputClassName?: string
  /** focus the input on mount (the Ctrl+F search modal) */
  autoFocus?: boolean
  /** borderless input for embedding inside a composite field (SearchBox) */
  bare?: boolean
}): React.JSX.Element {
  const { region } = useRegion()
  const { isListed } = useBlacklist()
  const [term, setTerm] = useState('')
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const debouncedTerm = useDebounced(term, 300)

  // "name-realm" narrows results to that realm (names never contain a dash):
  // the API is queried with the name part, the realm part filters client-side
  const splitTerm = (t: string): { name: string; realm: string | null } => {
    const m = t.trim().match(/^([^-]+)-(.*)$/)
    return m ? { name: m[1].trim(), realm: m[2].trim() || null } : { name: t.trim(), realm: null }
  }
  const { name: nameQ, realm: realmQ } = splitTerm(debouncedTerm)

  const search = useQuery({
    queryKey: ['charSearch', nameQ.toLowerCase(), region],
    queryFn: () => api.searchCharacters(nameQ, region),
    enabled: nameQ.length >= 2,
    staleTime: 3600 * 1000,
    retry: false
  })
  const normRealm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '')
  const results = (search.data ?? []).filter(
    (r) =>
      !realmQ ||
      normRealm(r.realmSlug).startsWith(normRealm(realmQ)) ||
      normRealm(r.realmName).startsWith(normRealm(realmQ))
  )

  useEffect(() => setHighlight(0), [search.data])
  // the -realm filter can shrink results after highlight was set — clamp so
  // Enter/hover never reference a row that no longer exists (or index -1)
  const highlightSafe = Math.max(0, Math.min(highlight, results.length - 1))

  const choose = (r: CharSearchResult): void => {
    setOpen(false)
    setTerm('')
    onSelect({ region: r.region as Region, realm: r.realmSlug, name: r.name.toLowerCase() })
  }

  // "name-realm" fallback for characters raider.io hasn't indexed
  const manualLookup = (): void => {
    const m = term.trim().match(/^(\S{2,12})[-\s]+(.+)$/)
    if (!m) return
    const slug = m[2].toLowerCase().replace(/'/g, '').replace(/\s+/g, '-')
    setOpen(false)
    setTerm('')
    onSelect({ region, realm: slug, name: m[1].toLowerCase() })
  }

  return (
    <div className="relative min-w-0 flex-1">
      <input
        value={term}
        onChange={(e) => {
          setTerm(e.target.value)
          setOpen(true)
        }}
        onFocus={() => term.trim().length >= 2 && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            setHighlight((h) => Math.max(0, Math.min(h + 1, results.length - 1)))
            e.preventDefault()
          } else if (e.key === 'ArrowUp') {
            setHighlight((h) => Math.max(h - 1, 0))
            e.preventDefault()
          } else if (e.key === 'Enter') {
            if (open && results[highlightSafe]) choose(results[highlightSafe])
            else manualLookup()
          } else if (e.key === 'Escape') setOpen(false)
        }}
        placeholder={placeholder}
        spellCheck={false}
        autoFocus={autoFocus}
        className={
          bare
            ? `${inputClassName} w-full bg-transparent px-2.5 text-[13px] text-zinc-100 placeholder:text-zinc-600 outline-none`
            : `${inputClassName} w-full rounded-md border border-line-strong bg-ink-800 px-2.5 text-[13px] text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-gold-400/60`
        }
      />
      {open && term.trim().length >= 2 && (
        <ul className="pop absolute z-30 mt-1 max-h-72 w-full min-w-56 overflow-y-auto rounded-md border border-line-strong bg-ink-750 py-1 shadow-xl shadow-black/50">
          {search.isFetching && results.length === 0 && (
            <li className="px-2.5 py-2 text-[11.5px] text-zinc-500">Searching…</li>
          )}
          {!search.isFetching && results.length === 0 && (
            <li className="px-2.5 py-2 text-[11.5px] leading-relaxed text-zinc-500">
              {realmQ
                ? <>No indexed matches on “{realmQ}”. Press Enter to look the name up directly on that realm.</>
                : <>No matches. You can also type <span className="text-zinc-300">name-realm</span> and press Enter.</>}
            </li>
          )}
          {results.map((r, i) => {
            const listed = isListed({
              region: r.region as Region,
              realm: r.realmSlug,
              name: r.name.toLowerCase()
            })
            return (
            <li key={`${r.region}/${r.realmSlug}/${r.name}`}>
              <button
                onMouseDown={(e) => {
                  e.preventDefault()
                  choose(r)
                }}
                onMouseEnter={() => setHighlight(i)}
                className={`flex w-full items-baseline gap-1.5 px-2.5 py-1.5 text-left ${
                  i === highlightSafe ? 'bg-gold-400/15' : ''
                } ${listed ? 'bg-red-500/[0.07]' : ''}`}
              >
                {listed && (
                  <span title="Blacklisted" className="shrink-0 text-red-400">
                    <Ban className="h-3 w-3" strokeWidth={2.5} />
                  </span>
                )}
                <span
                  className="truncate text-[12.5px] font-medium"
                  style={{ color: listed ? '#f87171' : r.className ? CLASS_COLORS[r.className] : '#d4d4d8' }}
                >
                  {r.name}
                </span>
                <span className="truncate text-[10.5px] text-zinc-500">{r.realmName}</span>
                <span className="ml-auto shrink-0 font-display text-[9px] font-semibold tracking-wider text-zinc-600 uppercase">
                  {r.region}
                </span>
              </button>
            </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
