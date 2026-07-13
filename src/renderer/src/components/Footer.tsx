import type { ViewMode } from '../App'
import { Brand } from './Logo'
import { VIEW_LINKS } from './nav'
import { DiscordIcon } from './Sidebar'

/**
 * Site footer, rendered by App on EVERY view (all screen sizes) below the
 * scrolling content — structure follows footer.jpg adapted to Deplete's
 * branding.
 */
export function Footer({ onMode }: { onMode: (m: ViewMode) => void }): React.JSX.Element {
  return (
    <footer className="border-t border-line bg-ink-900/60">
      <div className="mx-auto w-full max-w-6xl px-6 py-10">
        <div className="flex flex-wrap gap-10">
          <div className="min-w-56 max-w-xs">
            <Brand mark="h-6 w-6" text="text-[14px]" />
            <p className="mt-2.5 text-[12px] leading-relaxed text-zinc-500">
              World of Warcraft Mythic+ scouting — records, parses and honest recommendations.
              Know before you invite.
            </p>
          </div>
          <FooterCol
            title="Quick links"
            links={Object.values(VIEW_LINKS).map((l) => ({
              label: l.label,
              onClick: () => onMode(l.mode)
            }))}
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
