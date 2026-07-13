import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { CharacterKey, Region } from '@shared/types'
import { useRegion } from '../hooks/queries'
import { CharacterTypeahead } from './CharacterTypeahead'

const REGIONS: Region[] = ['eu', 'us', 'kr', 'tw']

/** Keyboard-shortcut caps ("Ctrl + F") — one look everywhere. */
export function KeyCaps({ keys }: { keys: string[] }): React.JSX.Element {
  return (
    <span className="pointer-events-none flex items-center gap-1">
      {keys.map((k, i) => (
        <span key={k} className="flex items-center gap-1">
          {i > 0 && <span className="text-[9px] leading-none text-zinc-500">+</span>}
          <kbd className="rounded border border-line-strong border-b-2 bg-ink-750 px-1 py-px font-mono text-[9px] leading-none text-zinc-500">
            {k}
          </kbd>
        </span>
      ))}
    </span>
  )
}

/**
 * Custom region dropdown — a native <select> can't animate its chevron or
 * control its padding. Chevron rotates while open; closes on blur/pick.
 * `bare` renders it as a borderless segment for embedding INSIDE a search
 * field (the region always lives in the search bar, every size).
 */
export function RegionSelect({
  region,
  setRegion,
  bare = false,
  buttonClassName = 'h-9 rounded-md'
}: {
  region: Region
  setRegion: (r: Region) => void
  /** borderless segment for embedding inside a composite field */
  bare?: boolean
  /** standalone only: height/rounding classes for the trigger */
  buttonClassName?: string
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <div className={`relative shrink-0 ${bare ? 'self-stretch' : ''}`}>
      <button
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        className={
          bare
            ? 'flex h-full items-center gap-1 pr-2 pl-3 font-display text-[11px] text-zinc-400 uppercase outline-none hover:text-zinc-200'
            : `${buttonClassName} flex items-center gap-1.5 border border-line-strong bg-ink-800 pr-2.5 pl-2.5 font-display text-[11px] text-zinc-300 uppercase outline-none focus:border-gold-400/60`
        }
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

/**
 * THE character search control: ONE field with the region select embedded at
 * its left edge, the typeahead, and Ctrl+F key caps that fade while typing.
 * The sidebar and the landing page render this same code at different sizes,
 * so behavior changes are made once.
 */
export function SearchBox({
  onSelect,
  placeholder = 'Search…',
  height = 'h-9',
  rounded = 'rounded-lg',
  inputTextClassName = ''
}: {
  onSelect: (k: CharacterKey) => void
  placeholder?: string
  /** height class for the whole field */
  height?: string
  /** rounding class for the whole field */
  rounded?: string
  /** extra input classes (font size etc.) */
  inputTextClassName?: string
}): React.JSX.Element {
  const { region, setRegion } = useRegion()
  return (
    <div
      className={`group flex ${height} ${rounded} items-center border border-line-strong bg-ink-800 transition-colors focus-within:border-gold-400/60`}
    >
      <RegionSelect region={region} setRegion={setRegion} bare />
      <span className="h-[55%] w-px shrink-0 bg-line-strong" aria-hidden />
      <CharacterTypeahead
        onSelect={onSelect}
        placeholder={placeholder}
        bare
        inputClassName={`h-full ${inputTextClassName}`}
      />
      {/* key caps fade while the field is focused */}
      <span className="pr-2.5 opacity-100 transition-opacity duration-200 group-focus-within:opacity-0">
        <KeyCaps keys={['Ctrl', 'F']} />
      </span>
    </div>
  )
}
