import { Check, Download, Monitor, Puzzle } from 'lucide-react'
import { DepleteMark } from './Logo'

/**
 * Downloads page: the companion WoW addon (CurseForge) and the standalone
 * desktop client. Neither is published yet — the buttons are disabled with a
 * "coming soon" treatment until real download URLs exist (never fake a link).
 * Entries are full-width rows (icon · text · action), not cards.
 */
function DownloadRow({
  icon,
  title,
  subtitle,
  bullets,
  children,
  buttonLabel,
  delay = ''
}: {
  icon: React.ReactNode
  title: string
  subtitle: string
  /** short feature points rendered as a check-list under the description */
  bullets: string[]
  children: React.ReactNode
  buttonLabel: string
  delay?: string
}): React.JSX.Element {
  return (
    <div
      className={`rise ${delay} relative overflow-hidden rounded-lg border border-line bg-ink-850 transition-colors hover:border-line-strong`}
    >
      {/* faint gold wash anchoring the icon edge */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-64 bg-gradient-to-r from-gold-400/[0.06] to-transparent" />
      <div className="relative flex items-center gap-6 p-6 max-md:flex-col max-md:items-stretch max-md:gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-ink-800 text-gold-400">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="font-display text-[17px] font-bold text-zinc-100">{title}</h2>
            <span className="text-[10.5px] tracking-[0.1em] text-zinc-500 uppercase">
              {subtitle}
            </span>
          </div>
          <p className="mt-1.5 max-w-2xl text-[12.5px] leading-relaxed text-zinc-400">
            {children}
          </p>
          <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5">
            {bullets.map((b) => (
              <li key={b} className="flex items-center gap-1.5 text-[11.5px] text-zinc-500">
                <Check className="h-3 w-3 shrink-0 text-gold-400/70" />
                {b}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative shrink-0 max-md:mt-1">
          <button
            disabled
            title="Not published yet"
            className="flex w-60 items-center justify-center gap-2 rounded-md border border-line-strong bg-ink-800 py-2.5 font-display text-[11px] font-bold tracking-[0.14em] text-zinc-600 uppercase max-md:w-full"
          >
            <Download className="h-3.5 w-3.5" />
            {buttonLabel}
          </button>
          <span className="absolute -top-2 right-3 rounded border border-gold-400/40 bg-ink-850 px-1.5 py-px font-display text-[8.5px] font-bold tracking-[0.12em] text-gold-300 uppercase">
            Coming soon
          </span>
        </div>
      </div>
    </div>
  )
}

export function DownloadsView(): React.JSX.Element {
  return (
    <div className="py-6">
      <div className="rise flex items-center gap-3">
        <DepleteMark className="h-9 w-9" />
        <div>
          <h1 className="font-display text-[22px] font-bold tracking-wide text-zinc-100">
            Downloads
          </h1>
          <p className="text-[12.5px] text-zinc-400">
            Take Deplete with you — into the Group Finder and onto your desktop.
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        <DownloadRow
          icon={<Puzzle className="h-7 w-7" />}
          title="Deplete Lookup"
          subtitle="WoW addon · CurseForge"
          buttonLabel="Get it on CurseForge"
          bullets={['Group Finder right-click menus', '/deplete slash commands', 'Works with every realm']}
        >
          Right-click any Group Finder applicant, party member or target and copy their
          deplete.info profile link straight from the game.
        </DownloadRow>
        <DownloadRow
          icon={<Monitor className="h-7 w-7" />}
          title="Deplete Desktop"
          subtitle="Standalone client · Windows"
          buttonLabel="Download for Windows"
          bullets={['Faster than the browser', 'Your data stays on your machine', 'On-device screenshot OCR']}
          delay="rise-1"
        >
          The full app as a native window: faster, always signed in to your own local data, and
          screenshot import (OCR) runs on your machine instead of the server.
        </DownloadRow>
      </div>

      <p className="rise rise-2 mt-6 max-w-xl text-[11.5px] leading-relaxed text-zinc-500">
        Both downloads are being prepared for release. Until then, everything works right here in
        the browser — and the addon's lookup URLs already point at deplete.info profiles.
      </p>
    </div>
  )
}
