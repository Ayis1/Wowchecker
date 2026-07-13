import { Download, Images, MessageSquare, Users2, UsersRound } from 'lucide-react'
import type { CharacterKey } from '@shared/types'
import { CHANGELOG } from '@shared/changelog'
import { CLASS_COLORS, scoreColor } from '@shared/wow'
import { fmtRelative } from '../format'
import { useCommentedIds, useRecentSearches } from '../hooks/queries'
import type { ViewMode } from '../App'
import { CharacterTypeahead } from './CharacterTypeahead'
import { DiscordIcon } from './Sidebar'
import { DepleteMark } from './Logo'

/**
 * Landing view (nothing selected): hero + search up top, quick mode shortcuts,
 * "what's new" cards from the changelog, and a live panel of recently searched
 * players from this instance's cache — layout inspired by mockup.jpg, showing
 * M+ rating where the mockup had arena rating.
 */
export function HomeView({
  onSelect,
  onMode
}: {
  onSelect: (k: CharacterKey) => void
  onMode: (m: ViewMode) => void
}): React.JSX.Element {
  const { recents, loading } = useRecentSearches()
  const { hasComments } = useCommentedIds()

  const shortcuts: { label: string; icon: React.ReactNode; mode: ViewMode; title: string }[] = [
    { label: 'Compare', icon: <Users2 className="h-3.5 w-3.5" />, mode: 'compare', title: 'Rank applicants side by side' },
    { label: 'Import screenshot', icon: <Images className="h-3.5 w-3.5" />, mode: 'import', title: 'OCR a Group Finder screenshot' },
    { label: 'Players', icon: <UsersRound className="h-3.5 w-3.5" />, mode: 'players', title: 'Everyone you have interacted with' },
    { label: 'Downloads', icon: <Download className="h-3.5 w-3.5" />, mode: 'downloads', title: 'Addon + desktop client' }
  ]

  return (
    <div className="flex min-h-full flex-col">
      <div className="mx-auto w-full max-w-6xl flex-1 px-6 pt-10 pb-12 max-lg:pt-4">
        {/* hero */}
        <div className="rise">
          <h1 className="font-display text-[44px] font-bold leading-tight tracking-tight text-zinc-100 max-sm:text-[32px]">
            Don't get <span className="text-gold-400">depleted</span>
          </h1>
          <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-zinc-400">
            Look up any WoW player's Mythic+ record, Warcraft Logs parses and a straight
            recommendation — before you hand them your key.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-[1fr_400px] gap-8 max-xl:grid-cols-1">
          {/* left: search + shortcuts + what's new */}
          <div className="min-w-0">
            <div className="rise rise-1 relative z-20">
              <CharacterTypeahead
                onSelect={onSelect}
                placeholder="Search characters (name or name-realm)…"
                inputClassName="h-12 text-[14px]"
              />
            </div>
            <div className="rise rise-2 mt-3 flex flex-wrap gap-2">
              {shortcuts.map((s) => (
                <button
                  key={s.label}
                  onClick={() => onMode(s.mode)}
                  title={s.title}
                  className="flex items-center gap-2 rounded-md border border-line-strong bg-ink-850 px-3 py-2 font-display text-[10.5px] font-semibold tracking-[0.1em] text-zinc-400 uppercase transition-colors hover:border-gold-400/40 hover:text-gold-300"
                >
                  {s.icon}
                  {s.label}
                </button>
              ))}
            </div>

            <h2 className="rise rise-3 mt-9 font-display text-[11px] font-semibold tracking-[0.2em] text-zinc-500 uppercase">
              What's new
            </h2>
            <div className="rise rise-3 mt-3 space-y-3">
              {CHANGELOG.slice(0, 3).map((entry) => (
                <article
                  key={entry.version}
                  className="rounded-lg border border-line bg-ink-850/80 p-4"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-display text-[13px] font-bold text-gold-300">
                      v{entry.version}
                    </span>
                    <span className="text-[11px] text-zinc-500">{entry.date}</span>
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {entry.changes.slice(0, 3).map((c, i) => (
                      <li key={i} className="flex gap-2.5 text-[12.5px] leading-relaxed text-zinc-400">
                        <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-gold-400/70" />
                        {c}
                      </li>
                    ))}
                    {entry.changes.length > 3 && (
                      <li className="pl-3.5 text-[11.5px] text-zinc-500">
                        +{entry.changes.length - 3} more — see the changelog in the sidebar
                      </li>
                    )}
                  </ul>
                </article>
              ))}
            </div>
          </div>

          {/* right: recently searched players (shared cache on the web build) */}
          <aside className="rise rise-2 min-w-0">
            <div className="rounded-lg border border-line bg-ink-850/80">
              <header className="flex items-baseline justify-between border-b border-line px-4 py-2.5">
                <h2 className="font-display text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase">
                  Recently searched
                </h2>
                <span className="font-display text-[9.5px] tracking-[0.12em] text-zinc-500 uppercase">
                  Rating
                </span>
              </header>
              {loading ? (
                <ul>
                  {['w-24 w-14', 'w-16 w-12', 'w-28 w-16', 'w-20 w-14', 'w-24 w-12'].map((pair, i) => {
                    const [w1, w2] = pair.split(' ')
                    return (
                      <li key={i} className="flex items-center gap-3 border-b border-line/60 px-4 py-3 last:border-0">
                        <span className={`skeleton h-3.5 ${w1}`} />
                        <span className={`skeleton ml-auto h-3 ${w2}`} />
                      </li>
                    )
                  })}
                </ul>
              ) : recents.length === 0 ? (
                <p className="px-4 py-6 text-center text-[12px] text-zinc-500">
                  Searches show up here — try the box on the left.
                </p>
              ) : (
                <ul>
                  {recents.slice(0, 12).map((r) => (
                    <li key={`${r.region}/${r.realm}/${r.name}`}>
                      <button
                        onClick={() => onSelect(r)}
                        title="Open profile"
                        className="flex w-full items-center gap-2 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.03]"
                      >
                        <span
                          className="truncate text-[13px] font-medium"
                          style={{ color: r.className ? CLASS_COLORS[r.className] : '#d4d4d8' }}
                        >
                          {r.displayName}
                        </span>
                        {hasComments(r) && (
                          <span title="Has reviews" className="shrink-0 text-gold-400/70">
                            <MessageSquare className="h-3 w-3" fill="currentColor" strokeWidth={0} />
                          </span>
                        )}
                        <span className="truncate text-[11px] text-zinc-500">{r.realmName}</span>
                        <span className="ml-auto shrink-0 text-[11px] text-zinc-500">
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
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* site footer — landing page only (the working views need the vertical
          space); structure follows footer.jpg adapted to Deplete's branding */}
      <footer className="border-t border-line bg-ink-900/60">
        <div className="mx-auto w-full max-w-6xl px-6 py-10">
          <div className="flex flex-wrap gap-10">
            <div className="min-w-56 max-w-xs">
              <div className="flex items-center gap-2">
                <DepleteMark className="h-6 w-6" />
                <span className="font-display text-[14px] font-bold tracking-[0.14em] text-zinc-100 uppercase">
                  Deplete<span className="text-gold-400">.info</span>
                </span>
              </div>
              <p className="mt-2.5 text-[12px] leading-relaxed text-zinc-500">
                World of Warcraft Mythic+ scouting — records, parses and honest recommendations.
              </p>
            </div>
            <FooterCol
              title="Quick links"
              links={[
                { label: 'Compare', onClick: () => onMode('compare') },
                { label: 'Import', onClick: () => onMode('import') },
                { label: 'Players', onClick: () => onMode('players') },
                { label: 'Downloads', onClick: () => onMode('downloads') }
              ]}
            />
            <FooterCol
              title="Data sources"
              links={[
                { label: 'Raider.IO', href: 'https://raider.io' },
                { label: 'Warcraft Logs', href: 'https://www.warcraftlogs.com' },
                { label: 'Blizzard API', href: 'https://develop.battle.net' }
              ]}
            />
            <div>
              <h2 className="font-display text-[10px] font-semibold tracking-[0.18em] text-zinc-500 uppercase">
                Community
              </h2>
              <ul className="mt-3 space-y-2">
                <li>
                  <a
                    href="https://discord.gg"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 text-[12.5px] text-zinc-400 transition-colors hover:text-[#5865F2]"
                  >
                    <DiscordIcon className="h-3.5 w-3.5" />
                    Discord
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="mt-8 border-t border-line pt-5">
            <p className="text-[11px] text-zinc-500">© 2026 deplete.info</p>
            <p className="mt-1.5 max-w-3xl text-[10px] leading-relaxed text-zinc-600">
              Deplete.info is not affiliated with Blizzard Entertainment. World of Warcraft® and
              Blizzard Entertainment® are registered trademarks of Blizzard Entertainment, Inc.
              Data provided by Warcraft Logs, Raider.IO and the Blizzard API.
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}

function FooterCol({
  title,
  links
}: {
  title: string
  links: { label: string; href?: string; onClick?: () => void }[]
}): React.JSX.Element {
  return (
    <div>
      <h2 className="font-display text-[10px] font-semibold tracking-[0.18em] text-zinc-500 uppercase">
        {title}
      </h2>
      <ul className="mt-3 space-y-2">
        {links.map((l) => (
          <li key={l.label}>
            {l.href ? (
              <a
                href={l.href}
                target="_blank"
                rel="noreferrer"
                className="text-[12.5px] text-zinc-400 transition-colors hover:text-gold-300"
              >
                {l.label}
              </a>
            ) : (
              <button
                onClick={l.onClick}
                className="text-[12.5px] text-zinc-400 transition-colors hover:text-gold-300"
              >
                {l.label}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
