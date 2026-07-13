import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ListChecks, LogIn, ScrollText, Search, Settings } from 'lucide-react'
import { APP_VERSION } from '@shared/changelog'
import type { ViewMode } from '../App'
import { useRegion } from '../hooks/queries'
import { Brand } from './Logo'
import { VIEW_LINKS } from './nav'
import { KeyCaps, RegionSelect } from './SearchBox'
import { DiscordIcon } from './Sidebar'

/** One row inside a fold-out panel: icon · label + description · suffix. */
function PanelItem({
  icon,
  label,
  description,
  suffix,
  onClick,
  href
}: {
  icon: React.ReactNode
  label: string
  description: string
  suffix?: React.ReactNode
  onClick?: () => void
  href?: string
}): React.JSX.Element {
  const inner = (
    <>
      <span className="mt-px flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-ink-800 text-gold-400">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold text-zinc-200">{label}</span>
        <span className="mt-0.5 block text-[11.5px] leading-snug text-zinc-500">{description}</span>
      </span>
      {suffix && <span className="shrink-0 self-center">{suffix}</span>}
    </>
  )
  const cls =
    'flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-white/[0.05]'
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" className={cls} onClick={onClick}>
      {inner}
    </a>
  ) : (
    <button onClick={onClick} className={cls}>
      {inner}
    </button>
  )
}

/** Arena.gg-style nav group: trigger with chevron + slide-down glass panel. */
function NavGroup({
  label,
  icon,
  active,
  open,
  onToggle,
  children
}: {
  label: string
  icon?: React.ReactNode
  active: boolean
  open: boolean
  onToggle: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="relative flex items-stretch">
      <button
        onClick={onToggle}
        aria-expanded={open}
        aria-haspopup="true"
        className={`flex items-center gap-1.5 rounded-lg px-3 py-2 font-display text-[11px] font-semibold tracking-[0.12em] uppercase transition-colors ${
          active || open ? 'text-gold-300' : 'text-zinc-400 hover:text-gold-300'
        } ${open ? 'bg-white/[0.05]' : ''}`}
      >
        {icon}
        {label}
        <ChevronDown
          className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {/* grid-rows trick animates open AND close without measuring heights */}
      <div
        aria-hidden={!open}
        className={`absolute top-[calc(100%+10px)] left-0 z-50 grid w-[340px] rounded-xl border border-line-strong bg-ink-850/95 shadow-2xl shadow-black/60 backdrop-blur-xl transition-[grid-template-rows,opacity] duration-300 ease-out ${
          open ? 'grid-rows-[1fr] opacity-100' : 'pointer-events-none grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          <div className="space-y-0.5 p-2">{children}</div>
        </div>
      </div>
    </div>
  )
}

/**
 * The desktop chrome (≥lg): a near-full-width floating liquid-glass bar —
 * brand, grouped nav with fold-out panels (Arena.gg style), region + search,
 * settings, sign in — rendered as the first child of the scrolling <main> on
 * EVERY view, so content slides beneath the blur. Below lg the mobile top bar
 * + overlay sidebar take over (see the breakpoint note in App.tsx).
 */
export function AppHeader({
  mode,
  isHome,
  onMode,
  onHome,
  onSearch,
  onLogin,
  onChangelog
}: {
  mode: ViewMode
  /** landing view — no nav item is active there */
  isHome: boolean
  onMode: (m: ViewMode) => void
  onHome: () => void
  onSearch: () => void
  onLogin: () => void
  onChangelog: () => void
}): React.JSX.Element {
  const { region, setRegion } = useRegion()
  // one open menu at a time; outside click / Escape closes
  const [openMenu, setOpenMenu] = useState<'lfg' | 'more' | null>(null)
  const navRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!openMenu) return
    const onDown = (e: MouseEvent): void => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpenMenu(null)
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpenMenu(null)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [openMenu])

  const go = (m: ViewMode): void => {
    setOpenMenu(null)
    onMode(m)
  }

  const active = (m: ViewMode): boolean => !isHome && mode === m

  return (
    <div className="pointer-events-none sticky top-0 z-40 hidden shrink-0 px-6 pt-4 pb-1 lg:block">
      <header className="glass pointer-events-auto flex h-16 w-full items-center rounded-2xl pr-3.5 pl-5">
        <button onClick={onHome} title="Deplete — to the start page" className="group/brand shrink-0">
          <Brand mark="h-8 w-8" text="text-[14px]" />
        </button>

        <div ref={navRef} className="ml-6 flex items-center gap-1">
          <NavGroup
            label="LFG Tools"
            icon={<ListChecks className="h-3.5 w-3.5" />}
            active={active('compare') || active('import')}
            open={openMenu === 'lfg'}
            onToggle={() => setOpenMenu((m) => (m === 'lfg' ? null : 'lfg'))}
          >
            <PanelItem
              icon={VIEW_LINKS.compare.icon('h-4 w-4')}
              label={VIEW_LINKS.compare.label}
              description={VIEW_LINKS.compare.description}
              onClick={() => go('compare')}
            />
            <PanelItem
              icon={VIEW_LINKS.import.icon('h-4 w-4')}
              label={VIEW_LINKS.import.label}
              description={VIEW_LINKS.import.description}
              onClick={() => go('import')}
            />
          </NavGroup>
          <button
            onClick={() => go('players')}
            title={VIEW_LINKS.players.description}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 font-display text-[11px] font-semibold tracking-[0.12em] uppercase transition-colors ${
              active('players') ? 'text-gold-300' : 'text-zinc-400 hover:text-gold-300'
            }`}
          >
            {VIEW_LINKS.players.icon('h-3.5 w-3.5')}
            {VIEW_LINKS.players.label}
          </button>
          <NavGroup
            label="More"
            active={active('downloads')}
            open={openMenu === 'more'}
            onToggle={() => setOpenMenu((m) => (m === 'more' ? null : 'more'))}
          >
            <PanelItem
              icon={<ScrollText className="h-4 w-4" />}
              label="What's new"
              description={`v${APP_VERSION} — every version, every change`}
              onClick={() => {
                setOpenMenu(null)
                onChangelog()
              }}
            />
            <PanelItem
              icon={VIEW_LINKS.downloads.icon('h-4 w-4')}
              label={VIEW_LINKS.downloads.label}
              description={VIEW_LINKS.downloads.description}
              onClick={() => go('downloads')}
            />
            <PanelItem
              icon={<DiscordIcon className="h-4 w-4" />}
              label="Discord"
              description="Join the Deplete community"
              href="https://discord.gg"
              onClick={() => setOpenMenu(null)}
            />
          </NavGroup>
        </div>

        <div className="ml-auto flex items-center gap-2">
          {/* search pill with the region select embedded at its left edge —
              the pill itself opens the quick-search modal (same as Ctrl+F) */}
          <div className="flex h-10 items-center rounded-xl border border-line-strong bg-ink-900/50 transition-colors hover:border-gold-400/40">
            <RegionSelect region={region} setRegion={setRegion} bare />
            <span className="h-[55%] w-px shrink-0 bg-line-strong" aria-hidden />
            <button
              onClick={onSearch}
              title="Search players (Ctrl+F)"
              className="flex h-full w-56 items-center gap-2 pr-3 pl-2.5 text-[12.5px] text-zinc-500 transition-colors hover:text-zinc-300 max-xl:w-40"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              Search players…
              <span className="ml-auto">
                <KeyCaps keys={['Ctrl', 'F']} />
              </span>
            </button>
          </div>
          <button
            onClick={() => onMode('settings')}
            title="Settings"
            className={`flex h-10 w-10 items-center justify-center rounded-xl border border-line-strong bg-ink-900/50 transition-colors hover:border-gold-400/40 ${
              active('settings') ? 'text-gold-300' : 'text-zinc-400 hover:text-gold-300'
            }`}
          >
            <Settings className="h-4 w-4" />
          </button>
          <button
            onClick={onLogin}
            title="Sign in (coming soon)"
            className="ml-1 flex h-10 items-center gap-1.5 rounded-xl bg-gold-400 px-4 font-display text-[10.5px] font-bold tracking-[0.12em] text-ink-950 uppercase transition-colors hover:bg-gold-300"
          >
            <LogIn className="h-3.5 w-3.5" />
            Sign in
          </button>
        </div>
      </header>
    </div>
  )
}
