import { useEffect, useRef } from 'react'
import { MessageSquare } from 'lucide-react'
import type { CharacterKey, RecentSearch } from '@shared/types'
import { CLASS_COLORS, scoreColor } from '@shared/wow'
import { fmtRelative } from '../format'
import { playerId, useCommentedIds, useRecentSearches } from '../hooks/queries'
import { avatarSrc } from '../api'
import type { ViewMode } from '../App'
import { VIEW_LINKS } from './nav'
import { SearchBox } from './SearchBox'

/**
 * Tracks which list keys appeared AFTER the list was first shown — those rows
 * get the enter animation (a search someone else made mid-visit). Keys are
 * remembered sticky so re-renders don't cancel a playing animation; the
 * initial load never animates.
 */
function useNewKeys(keys: string[], ready: boolean): Set<string> {
  const known = useRef<Set<string> | null>(null)
  const fresh = useRef<Set<string>>(new Set())
  if (ready && known.current) {
    // render-time detection (idempotent Set adds — StrictMode-safe): the class
    // must be present at MOUNT or the row flashes full-size before animating
    for (const k of keys) if (!known.current.has(k)) fresh.current.add(k)
  }
  useEffect(() => {
    if (!ready) return
    known.current = new Set(keys)
    for (const k of [...fresh.current]) if (!keys.includes(k)) fresh.current.delete(k)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys.join('|'), ready])
  return fresh.current
}

// a bumped row (same player searched again) gets a NEW key → remounts → animates
const recentKey = (r: RecentSearch): string => `${playerId(r)}@${r.searchedAt}`

/**
 * Landing view (nothing selected): hero, then the search column (with the
 * Ctrl+V tip and view shortcuts) side by side with the live "Recently
 * checked" feed. The changelog lives in the header's More menu, not here.
 */
export function HomeView({
  onSelect,
  onMode
}: {
  onSelect: (k: CharacterKey) => void
  onMode: (m: ViewMode) => void
}): React.JSX.Element {
  // live: on the web build the recents feed is shared by every visitor and
  // polls while this view is open — new searches stream in
  const { recents, loading } = useRecentSearches({ live: true })
  const { hasComments } = useCommentedIds()

  const shown = recents.slice(0, 12)
  const newKeys = useNewKeys(
    shown.map(recentKey),
    !loading && recents.length > 0
  )

  const shortcuts = [VIEW_LINKS.compare, VIEW_LINKS.import, VIEW_LINKS.players, VIEW_LINKS.downloads]

  return (
    <div className="pt-10 pb-12 max-lg:pt-4 lg:pt-12">
      {/* hero — left-aligned, testimg.jpg style */}
      <div className="rise">
        <h1 className="font-display text-[44px] font-bold leading-tight tracking-tight text-zinc-100 max-sm:text-[32px]">
          Check M+ <span className="text-gold-400">performance</span>
        </h1>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-zinc-400">
          Look up any player's Mythic+ record, Warcraft Logs parses and a straight
          recommendation — all in one place.
        </p>
      </div>

      {/* search column + live feed, side by side on desktop (testimg.jpg) */}
      <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-10">
        <div className="min-w-0">
          <div className="rise rise-1 relative z-20">
            <SearchBox
              onSelect={onSelect}
              placeholder="Search characters (name or name-realm)…"
              height="h-12"
              rounded="rounded-xl"
              inputTextClassName="text-[14px]"
            />
          </div>
          {/* Ctrl+V tip — the LFG paste works from anywhere, this is where we say so */}
          <div className="rise rise-2 mt-3 flex items-center gap-2.5 rounded-md border border-gold-400/20 bg-gold-400/[0.05] px-3.5 py-2.5">
            <kbd className="inline-flex shrink-0 items-center rounded bg-gold-400 px-1.5 py-[3px] font-display text-[9.5px] leading-none font-bold tracking-[0.08em] text-ink-900">
              CTRL+V
            </kbd>
            <p className="text-[12px] leading-snug text-zinc-400">
              Copy a raider.io LFG export and paste it anywhere in the app — every applicant
              becomes a compare card, ranked by your weights.
            </p>
          </div>
          <div className="rise rise-2 mt-3 flex flex-wrap gap-2">
            {shortcuts.map((s) => (
              <button
                key={s.label}
                onClick={() => onMode(s.mode)}
                title={s.description}
                className="flex items-center gap-2 rounded-md border border-line-strong bg-ink-850 px-3 py-2 font-display text-[10.5px] font-semibold tracking-[0.1em] text-zinc-400 uppercase transition-colors hover:border-gold-400/40 hover:text-gold-300"
              >
                {s.icon('h-3.5 w-3.5')}
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* recently checked — shared across every visitor on the web build;
            searches made mid-visit slide in at the top. Table look per
            testimg.jpg: PLAYER · CHECKED · RATING with portraits. */}
        <aside className="rise rise-2 min-w-0">
          <div className="rounded-xl border border-line bg-ink-850/80">
            <header className="flex items-baseline gap-3 border-b border-line px-4 py-2.5 font-display text-[9.5px] font-semibold tracking-[0.16em] text-zinc-500 uppercase">
              <span className="min-w-0 flex-1">Player</span>
              <span className="w-16 shrink-0 text-right">Checked</span>
              <span className="w-12 shrink-0 text-right">Rating</span>
            </header>
            {loading ? (
              <ul>
                {['w-24 w-14', 'w-16 w-12', 'w-28 w-16', 'w-20 w-14', 'w-24 w-12'].map((pair, i) => {
                  const [w1, w2] = pair.split(' ')
                  return (
                    <li key={i} className="flex items-center gap-3 border-b border-line/60 px-4 py-3 last:border-0">
                      <span className="skeleton h-8 w-8 rounded-md" />
                      <span className={`skeleton h-3.5 ${w1}`} />
                      <span className={`skeleton ml-auto h-3 ${w2}`} />
                    </li>
                  )
                })}
              </ul>
            ) : shown.length === 0 ? (
              <p className="px-4 py-6 text-center text-[12px] text-zinc-500">
                Checked players show up here — try the search.
              </p>
            ) : (
              <ul>
                {shown.map((r) => {
                  const k = recentKey(r)
                  const color = r.className ? CLASS_COLORS[r.className] : '#d4d4d8'
                  return (
                    <li key={k} className={`border-b border-line/60 last:border-0 ${newKeys.has(k) ? 'recent-new' : ''}`}>
                      <button
                        onClick={() => onSelect(r)}
                        title="Open profile"
                        className="flex w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-white/[0.03]"
                      >
                        {r.avatarUrl ? (
                          <img
                            src={avatarSrc(r.avatarUrl)}
                            alt=""
                            className="h-8 w-8 shrink-0 rounded-md border border-line-strong object-cover"
                          />
                        ) : (
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line-strong bg-ink-800 font-display text-[13px] font-bold"
                            style={{ color }}
                          >
                            {r.displayName[0]}
                          </span>
                        )}
                        <span className="flex min-w-0 flex-1 items-center gap-1.5">
                          <span className="truncate text-[13px] font-medium" style={{ color }}>
                            {r.displayName}
                          </span>
                          {hasComments(r) && (
                            <span title="Has reviews" className="shrink-0 text-gold-400/70">
                              <MessageSquare className="h-3 w-3" fill="currentColor" strokeWidth={0} />
                            </span>
                          )}
                          <span className="truncate text-[11px] text-zinc-500">{r.realmName}</span>
                        </span>
                        <span className="w-16 shrink-0 text-right text-[11px] text-zinc-500">
                          {fmtRelative(r.searchedAt)}
                        </span>
                        <span
                          className="w-12 shrink-0 text-right font-mono text-[13px] font-semibold"
                          style={r.score != null ? { color: scoreColor(r.score) } : undefined}
                        >
                          {r.score != null ? Math.round(r.score) : '—'}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
