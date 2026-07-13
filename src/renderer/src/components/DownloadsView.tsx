import { Download, Monitor, Puzzle } from 'lucide-react'
import { DepleteMark } from './Logo'

/**
 * Downloads page: the companion WoW addon (CurseForge) and the standalone
 * desktop client. Neither is published yet — the buttons are disabled with a
 * "coming soon" treatment until real download URLs exist (never fake a link).
 */
function DownloadCard({
  icon,
  title,
  subtitle,
  children,
  buttonLabel
}: {
  icon: React.ReactNode
  title: string
  subtitle: string
  children: React.ReactNode
  buttonLabel: string
}): React.JSX.Element {
  return (
    <div className="rise flex w-full max-w-sm flex-col rounded-lg border border-line bg-ink-850 p-6">
      <div className="flex items-center gap-3.5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-ink-800 text-gold-400">
          {icon}
        </div>
        <div>
          <h2 className="font-display text-[16px] font-bold text-zinc-100">{title}</h2>
          <div className="text-[11px] tracking-wide text-zinc-500 uppercase">{subtitle}</div>
        </div>
      </div>
      <p className="mt-4 flex-1 text-[12.5px] leading-relaxed text-zinc-400">{children}</p>
      <div className="relative mt-5">
        <button
          disabled
          title="Not published yet"
          className="flex w-full items-center justify-center gap-2 rounded-md border border-line-strong bg-ink-800 py-2.5 font-display text-[11px] font-bold tracking-[0.14em] text-zinc-600 uppercase"
        >
          <Download className="h-3.5 w-3.5" />
          {buttonLabel}
        </button>
        <span className="absolute -top-2 right-3 rounded border border-gold-400/40 bg-ink-850 px-1.5 py-px font-display text-[8.5px] font-bold tracking-[0.12em] text-gold-300 uppercase">
          Coming soon
        </span>
      </div>
    </div>
  )
}

export function DownloadsView(): React.JSX.Element {
  return (
    <div className="p-6">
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

      <div className="mt-6 flex flex-wrap gap-4">
        <DownloadCard
          icon={<Puzzle className="h-6 w-6" />}
          title="Deplete Lookup"
          subtitle="WoW addon · CurseForge"
          buttonLabel="Get it on CurseForge"
        >
          Right-click any Group Finder applicant, party member or target and copy their
          deplete.info profile link straight from the game. Includes /deplete slash commands for
          manual lookups.
        </DownloadCard>
        <DownloadCard
          icon={<Monitor className="h-6 w-6" />}
          title="Deplete Desktop"
          subtitle="Standalone client · Windows"
          buttonLabel="Download for Windows"
        >
          The full app as a native window: faster, always signed in to your own local data, and
          screenshot import (OCR) runs on your machine instead of the server.
        </DownloadCard>
      </div>

      <p className="rise rise-1 mt-6 max-w-xl text-[11.5px] leading-relaxed text-zinc-500">
        Both downloads are being prepared for release. Until then, everything works right here in
        the browser — and the addon's lookup URLs already point at deplete.info profiles.
      </p>
    </div>
  )
}
