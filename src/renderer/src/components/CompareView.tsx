import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Ban, Crown, Loader2, MessageSquare, Users, X } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import type { CharacterKey } from '@shared/types'
import { ABANDONED_RUNS_ENABLED } from '@shared/flags'
import { orderCompareKeys } from '@shared/compareOrder'
import { CLASS_COLORS, parseColorText, scoreColor, specAbbrev } from '@shared/wow'
import { api } from '../api'
import { fmtPct, fmtRelative } from '../format'
import {
  playerId,
  useBlacklist,
  useCommentedIds,
  useRealms,
  useRecentSearches,
  useRegion,
  useSpecIcon
} from '../hooks/queries'
import { useAnalysis } from '../hooks/useAnalysis'
import { matchRealmSlug } from '../realmMatch'
import { CharacterTypeahead } from './CharacterTypeahead'
import { QuickComment } from './QuickComment'
import { Button, Input } from './kit'
import { Card, EmptyState, ErrorBox, Skeleton } from './ui'

const recTone = (v: number): string =>
  v >= 75 ? '#34d399' : v >= 50 ? '#e8b64a' : v >= 25 ? '#fb923c' : '#f87171'

// role tint is a gradient (background-image), so it rides ON TOP of the
// card's bg-ink-850 — always applied, independent of the group-by-role toggle
const ROLE_TINT: Record<string, string> = {
  tank: 'bg-gradient-to-b from-sky-400/[0.10] via-sky-400/[0.04] to-transparent',
  healer: 'bg-gradient-to-b from-emerald-400/[0.10] via-emerald-400/[0.04] to-transparent',
  dps: 'bg-gradient-to-b from-red-400/[0.10] via-red-400/[0.04] to-transparent'
}
const roleTint = (role: string | null | undefined): string => (role && ROLE_TINT[role]) || ''
// role-hued shimmer for skeleton bars (defined in main.css) — matches the card tint
const skelTone = (role: string | null | undefined): string =>
  role && role in ROLE_TINT ? ` skeleton-${role}` : ''

function RoleChip({ role }: { role: string }): React.JSX.Element {
  return (
    <span
      className={`rounded border px-1 py-px font-mono text-[9px] font-semibold uppercase ${
        role === 'tank'
          ? 'border-sky-400/30 bg-sky-400/10 text-sky-300'
          : role === 'healer'
            ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
            : 'border-red-400/25 bg-red-400/10 text-red-300'
      }`}
    >
      {role}
    </span>
  )
}

// premade chips cycle tones so two stacks in one paste stay distinguishable
const STACK_TONES = [
  'border-violet-400/40 bg-violet-400/10 text-violet-300',
  'border-amber-400/40 bg-amber-400/10 text-amber-300',
  'border-cyan-400/40 bg-cyan-400/10 text-cyan-300',
  'border-fuchsia-400/40 bg-fuchsia-400/10 text-fuchsia-300'
]
function StackChip({ n }: { n: number }): React.JSX.Element {
  return (
    <span
      title={`Queued as a premade group — these players can only be invited together (stack ${n})`}
      className={`inline-flex shrink-0 items-center gap-1 rounded border px-1 py-px font-mono text-[9px] font-semibold uppercase ${
        STACK_TONES[(n - 1) % STACK_TONES.length]
      }`}
    >
      <Users className="h-2.5 w-2.5" strokeWidth={2.5} />
      S{n}
    </span>
  )
}

/** Spec icon with graceful fallback: skeleton while resolving, spec initial when unknown. */
function SpecIcon({
  charKey,
  className,
  specName,
  role
}: {
  charKey: CharacterKey
  className: string | null
  specName: string | null
  role: string | null | undefined
}): React.JSX.Element {
  const icon = useSpecIcon(charKey.region, className, specName)
  if (icon.isLoading) return <Skeleton className={`h-8 w-8 shrink-0${skelTone(role)}`} />
  if (icon.data)
    return (
      <img
        src={icon.data}
        alt={specName ?? ''}
        title={specName && className ? `${specName} ${className}` : undefined}
        className="h-8 w-8 shrink-0 rounded-md border border-line-strong"
      />
    )
  return (
    <div
      title={specName ?? undefined}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line-strong bg-ink-800 font-display text-[13px] font-bold text-zinc-500"
    >
      {(specName ?? '?').slice(0, 1)}
    </div>
  )
}

/**
 * Uniform 24px hit box so every header control icon lines up on one axis.
 * Stops propagation when it has a handler — the whole card is clickable, and
 * a control click must not ALSO open the profile.
 */
function IconButton({
  onClick,
  title,
  className = '',
  children
}: {
  onClick?: (e: React.MouseEvent) => void
  title?: string
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <button
      onClick={
        onClick &&
        ((e) => {
          e.stopPropagation()
          onClick(e)
        })
      }
      title={title}
      className={`flex h-6 w-6 items-center justify-center leading-none ${className}`}
    >
      {children}
    </button>
  )
}

function CompareColumn({
  charKey,
  rank,
  stack,
  onRemove,
  onOpen,
  onOpenComments
}: {
  charKey: CharacterKey
  rank: number | null
  /** premade ordinal from the LFG paste — null for solo applicants */
  stack: number | null
  onRemove: () => void
  onOpen: () => void
  onOpenComments: () => void
}): React.JSX.Element {
  const {
    character,
    ranking,
    reliability,
    abandon,
    score,
    trend,
    wclMedian,
    bestParseAvg,
    specDef,
    specMetric,
    settling
  } = useAnalysis(charKey, { lean: true })
  const { toggleBlacklisted, isListed } = useBlacklist()
  const { hasComments } = useCommentedIds()
  const [quickComment, setQuickComment] = useState(false)
  const listed = isListed(charKey)

  // shared header: spec icon + truncating name row + fixed-size control column.
  // Name and meta truncate so long names can never collide with the controls.
  // No inner open-button — the WHOLE card is clickable (see the root div).
  // header v3: chips top-left ↔ actions top-right on ONE row, then
  // spec icon + name with "Spec Class" as the subtext line
  const header = (c: NonNullable<typeof character.data>, controls: React.ReactNode) => (
    <div>
      <div className="flex min-h-6 items-center gap-1.5">
        {c.role && <RoleChip role={c.role} />}
        {stack != null && <StackChip n={stack} />}
        {controls && (
          <div className="-mr-1.5 ml-auto flex shrink-0 items-center">{controls}</div>
        )}
      </div>
      <div
        className="mt-2 flex items-center gap-2.5"
        title={`${c.activeSpec} ${c.className} · ${c.realmName}`}
      >
        <SpecIcon
          charKey={charKey}
          className={c.className}
          specName={c.activeSpec}
          role={c.role}
        />
        <div className="min-w-0 flex-1 text-left">
          <div
            className="truncate font-display text-lg font-bold leading-tight"
            style={{ color: CLASS_COLORS[c.className] ?? '#d4d4d8' }}
          >
            {c.name}
          </div>
          {/* abbreviated spec + class as description (Bear Druid, Aug Evoker);
              realm lives in the tooltip only */}
          <div className="truncate text-[11px] leading-tight text-zinc-500">
            {specAbbrev(c.activeSpec)} {c.className}
          </div>
        </div>
      </div>
    </div>
  )

  // whole-card click affordance: no shadow (looked bad on the black bg) —
  // the motion IS the affordance, so it's slow enough to actually see.
  // will-change keeps the card on its own compositor layer: without it the
  // browser re-rasterizes when the transition ends, which reads as a snap
  // right before settling (only visible under the web build's page zoom)
  const cardInteractive =
    'cursor-pointer will-change-transform transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.025] hover:-translate-y-1'

  // the recommendation number keeps moving while sources stream in — hold the
  // card back until everything settled instead of showing a fluctuating score.
  // The skeleton mirrors the loaded card, bars shimmering in the role's hue.
  if (character.isLoading || settling) {
    const c = character.data
    const tone = skelTone(c?.role)
    // widths mirror the loaded rows ("Avg best parse" vs "M+ score" etc.)
    // instead of uniform bars — the skeleton reads like the card it becomes
    const rowWidths: [string, string][] = [
      ['w-24', 'w-8'],
      ['w-20', 'w-10'],
      ['w-16', 'w-9'],
      ['w-24', 'w-7'],
      ['w-20', 'w-8'],
      ['w-20', 'w-10'],
      ['w-14', 'w-12']
    ]
    return (
      <div
        onClick={onOpen}
        className={`w-full rounded-lg border border-line bg-ink-850 p-4 ${roleTint(c?.role)} ${cardInteractive}`}
      >
        {c ? (
          header(c, null)
        ) : (
          <div className="flex items-start gap-2.5">
            <Skeleton className={`h-8 w-8 shrink-0${tone}`} />
            <div className="min-w-0 flex-1">
              <Skeleton className={`h-5 w-32${tone}`} />
              <Skeleton className={`mt-1.5 h-3 w-24${tone}`} />
            </div>
          </div>
        )}
        <div className="mt-3 flex items-end justify-between gap-1.5">
          <Skeleton className={`h-10 w-16${tone}`} />
          <span className="pb-1 text-[10px] tracking-wide text-zinc-600 uppercase">
            recommendation
          </span>
        </div>
        <div className="mt-3 space-y-2 border-t border-line pt-2.5">
          {rowWidths.map(([wl, wv], i) => (
            <div key={i} className="flex items-center justify-between">
              <Skeleton className={`h-3 ${wl}${tone}`} />
              <Skeleton className={`h-3 ${wv}${tone}`} />
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11.5px] text-zinc-600">Crunching runs, logs and parses…</p>
      </div>
    )
  }
  if (character.isError)
    return (
      <div className="w-full rounded-lg border border-line bg-ink-850 p-4">
        <div className="mb-2 flex justify-between text-[12px] text-zinc-400">
          <span className="font-mono">{charKey.name}-{charKey.realm}</span>
          <IconButton onClick={onRemove} className="text-zinc-600 hover:text-red-400">
            <X className="h-3.5 w-3.5" />
          </IconButton>
        </div>
        <ErrorBox error={character.error} compact />
      </div>
    )

  const c = character.data!

  return (
    <div
      onClick={onOpen}
      title="Open full profile"
      className={`w-full rounded-lg border bg-ink-850 p-4 ${roleTint(c.role)} ${cardInteractive} ${
        listed
          ? 'border-red-500/50 shadow-[0_0_24px_rgba(239,68,68,0.12)]'
          : rank === 1
            ? 'border-gold-400/50 shadow-[0_0_24px_rgba(232,182,74,0.12)]'
            : 'border-line'
      }`}
    >
      {header(
        c,
        <>
          {!listed && rank === 1 && (
            <IconButton title="Top pick" className="text-gold-400">
              <Crown className="h-3.5 w-3.5" fill="currentColor" />
            </IconButton>
          )}
          {hasComments(charKey) && (
            <IconButton
              onClick={onOpenComments}
              title="Has reviews — open them"
              className="text-gold-400/80 hover:text-gold-300"
            >
              <MessageSquare className="h-3.5 w-3.5" fill="currentColor" strokeWidth={0} />
            </IconButton>
          )}
          {/* stopPropagation: typing in the QuickComment popover must not open the profile */}
          <span className="relative" onClick={(e) => e.stopPropagation()}>
            <IconButton
              onClick={(e) => {
                if (e.shiftKey) {
                  setQuickComment(true)
                  return
                }
                toggleBlacklisted({
                  ...charKey,
                  displayName: c.name,
                  realmName: c.realmName,
                  className: c.className,
                  addedAt: Date.now()
                })
              }}
              title={`${listed ? 'Blacklisted — click to remove' : 'Blacklist this player'} · shift+click to review & blacklist`}
              className={listed ? 'text-red-400' : 'text-zinc-600 hover:text-red-400/70'}
            >
              <Ban className="h-3.5 w-3.5" strokeWidth={2.25} fill={listed ? 'rgba(248,113,113,0.15)' : 'none'} />
            </IconButton>
            {quickComment && (
              <QuickComment
                playerId={playerId(charKey)}
                playerName={c.name}
                onClose={() => setQuickComment(false)}
                onPosted={() => {
                  // shift+click = review AND blacklist in one action
                  if (!listed)
                    toggleBlacklisted({
                      ...charKey,
                      displayName: c.name,
                      realmName: c.realmName,
                      className: c.className,
                      addedAt: Date.now()
                    })
                }}
              />
            )}
          </span>
          <IconButton onClick={onRemove} title="Remove card" className="text-zinc-600 hover:text-red-400">
            <X className="h-3.5 w-3.5" />
          </IconButton>
        </>
      )}

      {/* single hero number — avg best parse moved into the stats list below */}
      <div className="mt-3 flex items-baseline gap-1.5">
        <span
          className="font-display text-[40px] font-bold leading-none"
          style={{ color: ranking ? recTone(ranking.score) : '#71717a' }}
        >
          {ranking?.score ?? '—'}
        </span>
        <span className="font-mono text-[11px] text-zinc-600">/100</span>
        <span className="ml-auto self-end pb-1 text-[10px] tracking-wide text-zinc-600 uppercase">
          recommendation
        </span>
      </div>

      <dl className="mt-3 space-y-1.5 border-t border-line pt-2.5 text-[12px]">
        <div
          className="flex justify-between"
          title="Mean of each dungeon's best parse at its peak logged key level"
        >
          <dt className="text-zinc-500">Avg best parse</dt>
          <dd
            className="font-mono font-semibold"
            style={{ color: bestParseAvg != null ? parseColorText(bestParseAvg) : undefined }}
          >
            {bestParseAvg != null ? bestParseAvg.toFixed(0) : '—'}
          </dd>
        </div>
        {/* spec-signature metric (EM uptime, stars/meta) — the generic
            active-time proxy is deliberately not shown on cards */}
        {specMetric && specDef.colored && (
          <div className="flex justify-between" title={specDef.source}>
            <dt className="text-zinc-500">{specMetric.header}</dt>
            <dd
              className="font-mono font-semibold"
              style={{ color: parseColorText(specMetric.normalized) }}
            >
              {specMetric.display}
            </dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-zinc-500">M+ score</dt>
          <dd className="font-mono font-semibold" style={{ color: score != null ? scoreColor(score) : undefined }}>
            {score != null ? Math.round(score) : '—'}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-zinc-500">Highest timed</dt>
          <dd className="font-mono text-zinc-300">
            {reliability?.highestTimedLevel ? `+${reliability.highestTimedLevel}` : '—'}
          </dd>
        </div>
        {/* WIP feature, flag-disabled — see shared/flags.ts */}
        {ABANDONED_RUNS_ENABLED && (
          <div className="flex justify-between">
            <dt className="text-zinc-500">Abandoned (logged)</dt>
            <dd
              className="font-mono"
              style={{
                color: abandon
                  ? abandon.abandonRate <= 0.1
                    ? '#34d399'
                    : abandon.abandonRate <= 0.25
                      ? '#e8b64a'
                      : '#f87171'
                  : undefined
              }}
            >
              {abandon ? fmtPct(abandon.abandonRate) : '—'}
            </dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-zinc-500">Keys last 14d</dt>
          <dd className="font-mono text-zinc-300">{reliability?.runsLast14Days ?? '—'}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-zinc-500">Median parse</dt>
          <dd className="font-mono text-zinc-300">{wclMedian != null ? Math.round(wclMedian) : '—'}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-zinc-500">Parse trend</dt>
          <dd className={`font-mono ${trend && trend.delta >= 3 ? 'text-emerald-400' : trend && trend.delta <= -3 ? 'text-red-400' : 'text-zinc-300'}`}>
            {trend ? `${trend.delta >= 0 ? '+' : ''}${trend.delta.toFixed(1)}` : '—'}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-zinc-500">Last run</dt>
          <dd className="text-zinc-400">{reliability ? fmtRelative(reliability.lastRunAt) : '—'}</dd>
        </div>
      </dl>

      {ranking && (
        <div className="mt-3 border-t border-line pt-2">
          {ranking.factors
            .filter((f) => f.value != null)
            .sort((a, b) => b.contribution - a.contribution)
            .slice(0, 3)
            .map((f) => (
              <div key={f.key} className="flex justify-between text-[11.5px] text-zinc-500">
                <span>{f.label}</span>
                <span className="font-mono">+{f.contribution.toFixed(1)}</span>
              </div>
            ))}
        </div>
      )}
    </div>
  )
}

/**
 * Imported applicant whose realm couldn't be determined. Shows exact-name
 * matches from character search as one-click picks, plus a manual realm input —
 * resolving swaps the placeholder for a real compare card.
 */
function PendingCard({
  name,
  onResolve,
  onRemove
}: {
  name: string
  onResolve: (key: CharacterKey) => void
  onRemove: () => void
}): React.JSX.Element {
  const { region } = useRegion()
  const { data: realms } = useRealms(region)
  const [realmText, setRealmText] = useState('')

  const search = useQuery({
    queryKey: ['charSearch', name.toLowerCase(), region],
    queryFn: () => api.searchCharacters(name, region),
    staleTime: 3600 * 1000,
    retry: false
  })
  const matches = (search.data ?? []).filter(
    (r) => r.region === region && r.name.toLowerCase() === name.toLowerCase()
  )

  const submitRealm = (): void => {
    const slug = matchRealmSlug(realms, realmText)
    if (slug) onResolve({ region, realm: slug, name: name.toLowerCase() })
  }

  return (
    <div className="w-full rounded-lg border border-dashed border-amber-400/40 bg-ink-850 p-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="font-display text-lg font-bold leading-tight text-zinc-200">{name}</div>
          <div className="text-[11px] text-amber-400">realm unresolved</div>
        </div>
        <IconButton onClick={onRemove} className="-mt-1 -mr-1.5 text-zinc-600 hover:text-red-400">
          <X className="h-3.5 w-3.5" />
        </IconButton>
      </div>

      <div className="mt-3 space-y-2">
        {search.isLoading ? (
          <Skeleton className="h-4 w-40" />
        ) : matches.length > 0 ? (
          <>
            <div className="text-[11px] text-zinc-500">
              {matches.length === 1 ? 'Found on:' : `${matches.length} realms match — pick one:`}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {matches.slice(0, 6).map((m) => (
                <Button
                  key={m.realmSlug}
                  variant="chip"
                  onClick={() =>
                    onResolve({ region, realm: m.realmSlug, name: m.name.toLowerCase() })
                  }
                  style={{ color: m.className ? CLASS_COLORS[m.className] : '#d4d4d8' }}
                >
                  {m.realmName}
                </Button>
              ))}
            </div>
          </>
        ) : (
          <div className="text-[11px] text-zinc-500">
            No exact match in {region.toUpperCase()} — type the realm:
          </div>
        )}
        <div className="flex gap-1.5">
          <Input
            value={realmText}
            onChange={(e) => setRealmText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submitRealm()}
            placeholder="Realm…"
            className="h-7 min-w-0 flex-1"
          />
          <Button
            variant="primary"
            size="sm"
            onClick={submitRealm}
            disabled={!matchRealmSlug(realms, realmText)}
            className="h-7"
          >
            Use
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Score + role a card reported up to the parent (crown + role grouping). */
interface CardMeta {
  score: number | null
  role: string | null
}

/** Labeled switch for the group-by-role mode. */
function RoleToggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }): React.JSX.Element {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      title="Sort cards into Tanks / Healers / DPS sections plus one section per premade group (best recommendation first in each)"
      className="flex items-center gap-2"
    >
      <span
        className={`font-display text-[10px] font-semibold tracking-[0.14em] uppercase transition-colors duration-300 ${
          on ? 'text-gold-300' : 'text-zinc-500'
        }`}
      >
        Group by role
      </span>
      <span
        className={`relative h-[18px] w-8 rounded-full border transition-colors duration-300 ${
          on ? 'border-gold-400/60 bg-gold-400/25' : 'border-line-strong bg-ink-800'
        }`}
      >
        <span
          className={`absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full transition-all duration-300 ${
            on ? 'left-[16px] bg-gold-400' : 'left-[2px] bg-zinc-500'
          }`}
        />
      </span>
    </button>
  )
}

// role sections for the grouped view — pending (realm-unresolved) cards join
// the unknown bucket. Premade stacks don't enter these at all: each stack is
// its own "Group N" section below (they can only be invited together).
const ROLE_GROUPS: { key: string; label: string; accent: string }[] = [
  { key: 'tank', label: 'Tanks', accent: 'border-sky-400/25 text-sky-300' },
  { key: 'healer', label: 'Healers', accent: 'border-emerald-400/25 text-emerald-300' },
  { key: 'dps', label: 'DPS', accent: 'border-red-400/25 text-red-300' },
  { key: 'unknown', label: 'Role unknown', accent: 'border-line-strong text-zinc-500' }
]

// legacy key checked as fallback so the pref survives the deplete.info rebrand
const GROUP_BY_ROLE_LS = 'deplete:groupByRole'
const GROUP_BY_ROLE_LS_LEGACY = 'wowchecker:groupByRole'

const ROLE_ORDER: Record<string, number> = { tank: 0, healer: 1, dps: 2 }

/**
 * FLIP wrapper for one card. It owns the entrance animation (`rise`) and
 * REMOVES the class once played: React reorders move the DOM node, and a
 * moved node restarts its CSS animations — cards would blink through their
 * fade-in on every reorder instead of just gliding to the new spot.
 */
function FlipCard({ id, children }: { id: string; children: React.ReactNode }): React.JSX.Element {
  const [entered, setEntered] = useState(false)
  return (
    <div
      data-flip={id}
      onAnimationEnd={() => setEntered(true)}
      className={`w-64 shrink-0 ${entered ? '' : 'rise'}`}
    >
      {children}
    </div>
  )
}

/**
 * FLIP animation for the card grid: whenever the children reorder (a score
 * settles, the role toggle flips, a card is removed), every [data-flip]
 * element glides from its previous position to its new one instead of
 * teleporting. Positions are compared across EVERY render — new elements
 * (no previous rect) just appear via their own rise animation.
 */
function useFlip(containerRef: React.RefObject<HTMLDivElement | null>): void {
  const positions = useRef(new Map<string, { left: number; top: number }>())
  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) {
      positions.current.clear()
      return
    }
    const els = Array.from(container.querySelectorAll<HTMLElement>('[data-flip]'))
    const next = new Map<string, { left: number; top: number }>()
    for (const el of els) {
      const r = el.getBoundingClientRect()
      next.set(el.dataset.flip!, { left: r.left, top: r.top })
    }
    for (const el of els) {
      const key = el.dataset.flip!
      const prev = positions.current.get(key)
      const now = next.get(key)!
      if (!prev) continue
      const dx = prev.left - now.left
      const dy = prev.top - now.top
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue
      el.style.transition = 'none'
      el.style.transform = `translate(${dx}px, ${dy}px)`
      void el.offsetWidth // reflow: the inverted position must paint first
      el.style.transition = 'transform 450ms cubic-bezier(0.16, 1, 0.3, 1)'
      el.style.transform = ''
      const clear = (): void => {
        el.style.transition = ''
        el.removeEventListener('transitionend', clear)
      }
      el.addEventListener('transitionend', clear)
    }
    positions.current = next
  })
}

/**
 * Throttles a value so the returned copy changes at most once per `ms` (trailing
 * throttle: it always reflects the LATEST value at each boundary). Compare cards
 * settle their SCORES at staggered times as their data resolves; feeding those
 * straight into the sort reshuffled the grid on every report and cards "flew all
 * over" during an import. This keeps the sort order calm.
 *
 * The timer id is local to the effect and cleared in the effect's own cleanup —
 * a ref-held timer that a separate cleanup cleared without nulling the ref left
 * the guard permanently "armed", so it never emitted again (roles/scores froze).
 */
function useThrottled<T>(value: T, ms: number): T {
  const [committed, setCommitted] = useState(value)
  const latest = useRef(value)
  const lastCommit = useRef(Date.now())
  latest.current = value
  useEffect(() => {
    if (Object.is(value, committed)) return
    const elapsed = Date.now() - lastCommit.current
    if (elapsed >= ms) {
      lastCommit.current = Date.now()
      setCommitted(value)
      return
    }
    // fires at lastCommit+ms regardless of how many changes land in between,
    // so commits are always ≥ ms apart; cleanup clears the pending one
    const id = setTimeout(() => {
      lastCommit.current = Date.now()
      setCommitted(latest.current)
    }, ms - elapsed)
    return () => clearTimeout(id)
  }, [value, committed, ms])
  return committed
}

export function CompareView({
  keys,
  setKeys,
  pending,
  setPending,
  stacks,
  setStacks,
  importing,
  onOpenProfile
}: {
  keys: CharacterKey[]
  setKeys: React.Dispatch<React.SetStateAction<CharacterKey[]>>
  pending: string[]
  setPending: React.Dispatch<React.SetStateAction<string[]>>
  /** playerId → premade ordinal from LFG pastes (see shared/lfg.ts) */
  stacks: Record<string, number>
  setStacks: React.Dispatch<React.SetStateAction<Record<string, number>>>
  /** player count of an in-flight LFG import — shows a status line under the cards */
  importing: number | null
  onOpenProfile: (k: CharacterKey, atTab?: 'Reviews') => void
}): React.JSX.Element {
  const { recents } = useRecentSearches()
  // score/role reported by the cards — the crown goes to the best settled score
  const [meta, setMeta] = useState<Record<string, CardMeta>>({})
  // Only the SCORE-driven sort is throttled — that's what thrashed during an
  // import (scores settle at staggered times, and re-sorting on each threw the
  // cards around). `layoutMeta` (≤ one update / 2s) drives the sort + crown.
  // Role bucketing stays LIVE (roles resolve once per card as the character
  // loads; grouping is meant to work immediately — throttling it left every
  // card stuck under "unknown"). Card CONTENT is always live.
  const layoutMeta = useThrottled(meta, 2000)
  // a UI preference, not shared app data → localStorage, not the (shared) DB
  const [byRole, setByRole] = useState(
    () =>
      (localStorage.getItem(GROUP_BY_ROLE_LS) ??
        localStorage.getItem(GROUP_BY_ROLE_LS_LEGACY)) === '1'
  )
  const setByRolePersistent = (v: boolean): void => {
    localStorage.setItem(GROUP_BY_ROLE_LS, v ? '1' : '0')
    setByRole(v)
  }

  // functional update: rapid adds (e.g. clicking several recents) must not
  // clobber each other via a stale `keys` closure. No card cap — LFG imports
  // can bring 15+ applicants; the grid wraps and queries are cached/deduped.
  const add = (k: CharacterKey): void => {
    setKeys((prev) =>
      prev.some((x) => playerId(x) === playerId(k)) ? prev : [...prev, k]
    )
  }

  const clearAll = (): void => {
    setKeys([])
    setPending([])
    setStacks({})
    setMeta({})
  }

  // reorders (score settles, toggle flips, card removed) glide via FLIP
  const gridRef = useRef<HTMLDivElement | null>(null)
  useFlip(gridRef)

  const bestId = useMemo(() => {
    let best: string | null = null
    for (const [id, m] of Object.entries(layoutMeta)) {
      if (m.score == null) continue
      if (best === null || m.score > (layoutMeta[best].score ?? -1)) best = id
    }
    return best
  }, [layoutMeta])

  const scores = useMemo(
    () => Object.fromEntries(Object.entries(layoutMeta).map(([id, m]) => [id, m.score])),
    [layoutMeta]
  )

  // flat mode is score-sorted too (stacks stay adjacent, ordered by their avg)
  const flatOrder = useMemo(
    () => orderCompareKeys(keys, stacks, scores),
    [keys, stacks, scores]
  )

  // role buckets (solo players only) + premade stacks as their own sections;
  // orderCompareKeys sorts within each at render
  const grouped = useMemo(() => {
    const by: Record<string, CharacterKey[]> = { tank: [], healer: [], dps: [], unknown: [] }
    const groups = new Map<number, CharacterKey[]>()
    for (const k of keys) {
      const id = playerId(k)
      const ord = stacks[id]
      if (ord != null) {
        // premades render under their own "Group N" section — a stack is an
        // invite-together unit, splitting it across role sections hid that
        const list = groups.get(ord) ?? []
        list.push(k)
        groups.set(ord, list)
        continue
      }
      // roles are LIVE (immediate grouping) — see the layoutMeta note above
      const role = meta[id]?.role
      by[role && role in by ? role : 'unknown'].push(k)
    }
    return { by, groups }
  }, [keys, meta, stacks])

  const renderCard = (k: CharacterKey): React.JSX.Element => {
    const id = playerId(k)
    return (
      // wrapper carries the size + FLIP identity; the card fills it
      <FlipCard key={id} id={id}>
        <CardReporter
          charKey={k}
          onMeta={(score, role) =>
            setMeta((prev) => {
              const cur = prev[id]
              return cur && cur.score === score && cur.role === role
                ? prev
                : { ...prev, [id]: { score, role } }
            })
          }
        >
          <CompareColumn
            charKey={k}
            rank={bestId === id && keys.length > 1 ? 1 : null}
            stack={stacks[id] ?? null}
            onRemove={() => {
              setKeys((prev) => prev.filter((x) => playerId(x) !== id))
              // prune meta/stacks too, or the crown keeps pointing at the ghost
              setMeta((prev) => {
                const { [id]: _gone, ...rest } = prev
                return rest
              })
              setStacks((prev) => {
                const { [id]: _gone, ...rest } = prev
                return rest
              })
            }}
            onOpen={() => onOpenProfile(k)}
            onOpenComments={() => onOpenProfile(k, 'Reviews')}
          />
        </CardReporter>
      </FlipCard>
    )
  }

  const renderPending = (name: string): React.JSX.Element => (
    <FlipCard key={`pending:${name}`} id={`pending:${name}`}>
      <PendingCard
        name={name}
        onResolve={(k) => {
          setPending((prev) => prev.filter((n) => n !== name))
          add(k)
        }}
        onRemove={() => setPending((prev) => prev.filter((n) => n !== name))}
      />
    </FlipCard>
  )

  const sectionHeader = (key: string, label: string, accent: string, count: number): React.JSX.Element => (
    <div key={`hdr:${key}`} className="mt-2 basis-full first:mt-0">
      <h3
        className={`flex items-baseline gap-2.5 border-b pb-2 font-display text-[16px] font-bold tracking-[0.16em] uppercase ${accent}`}
      >
        {label}
        <span className="font-mono text-[15px] font-semibold text-zinc-400">{count}</span>
      </h3>
    </div>
  )

  // ONE flex container for both modes: toggling only reorders keyed siblings
  // (React moves the DOM nodes), so cards never remount and never refetch;
  // the FLIP pass makes every reorder glide instead of snapping.
  const children: React.JSX.Element[] = []
  if (byRole) {
    for (const g of ROLE_GROUPS) {
      const list = orderCompareKeys(grouped.by[g.key], stacks, scores)
      const withPending = g.key === 'unknown' ? pending : []
      if (list.length === 0 && withPending.length === 0) continue
      children.push(sectionHeader(g.key, g.label, g.accent, list.length + withPending.length))
      children.push(...list.map(renderCard), ...withPending.map(renderPending))
    }
    // premade sections, best average first — members roles-first, score inside
    const avg = (list: CharacterKey[]): number => {
      const vals = list.map((k) => scores[playerId(k)]).filter((v): v is number => v != null)
      return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : -1
    }
    const ordinals = [...grouped.groups.keys()].sort(
      (a, b) => avg(grouped.groups.get(b)!) - avg(grouped.groups.get(a)!) || a - b
    )
    for (const ord of ordinals) {
      const members = [...grouped.groups.get(ord)!].sort((a, b) => {
        const ra = ROLE_ORDER[meta[playerId(a)]?.role ?? ''] ?? 3
        const rb = ROLE_ORDER[meta[playerId(b)]?.role ?? ''] ?? 3
        if (ra !== rb) return ra - rb
        return (scores[playerId(b)] ?? -1) - (scores[playerId(a)] ?? -1)
      })
      children.push(
        sectionHeader(
          `stack:${ord}`,
          `Group ${ord}`,
          'border-violet-400/25 text-violet-300',
          members.length
        )
      )
      children.push(...members.map(renderCard))
    }
  } else {
    children.push(...flatOrder.map(renderCard), ...pending.map(renderPending))
  }

  return (
    <div className="space-y-4 py-5">
      {/* z-20: the rise animation makes this card a stacking context, and the
          card row below would otherwise paint OVER the typeahead dropdown
          (suggestions invisible + clicks hitting the cards instead) */}
      <Card
        title="Add players to compare"
        className="rise rise-1 relative z-20"
        aside={
          <div className="flex items-center gap-4">
            <RoleToggle on={byRole} onChange={setByRolePersistent} />
            {(keys.length > 0 || pending.length > 0) && (
              <Button variant="danger" size="sm" onClick={clearAll}>
                Clear all
              </Button>
            )}
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-72">
            <CharacterTypeahead onSelect={add} placeholder="Search character…" inputClassName="h-8" />
          </div>
          <span className="mx-2 text-[11px] text-zinc-600">or from recents:</span>
          {recents.slice(0, 6).map((r) => (
            <Button key={playerId(r)} variant="chip" onClick={() => add(r)}>
              {r.displayName}
            </Button>
          ))}
        </div>
      </Card>

      {keys.length === 0 && pending.length === 0 ? (
        <EmptyState
          title="No players added yet"
          hint="Add two or more applicants to rank them side by side with your configured weights."
        />
      ) : (
        <div ref={gridRef} className="flex flex-wrap gap-3 pb-2">
          {children}
        </div>
      )}

      {/* LFG import status — a quiet line below the cards (the old full-screen
          overlay hid the cards it was importing) */}
      {importing != null && (
        <div className="rise flex items-center gap-2.5 rounded-lg border border-line bg-ink-850/80 px-4 py-3 text-[12.5px] text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-gold-400" />
          Importing {importing} players from LFG — cards fill in as each player settles.
        </div>
      )}
    </div>
  )
}

/** Bridges a card's ranking score + role up to the parent (crown, role groups). */
function CardReporter({
  charKey,
  onMeta,
  children
}: {
  charKey: CharacterKey
  onMeta: (score: number | null, role: string | null) => void
  children: React.ReactNode
}): React.JSX.Element {
  const { ranking, settling, character } = useAnalysis(charKey, { lean: true })
  // only report settled scores — a half-loaded ranking must not steal the
  // crown; the role reports as soon as the character loads so grouping works
  // while the rest is still crunching
  const score = !settling && ranking && ranking.dataCoverage > 0 ? ranking.score : null
  const role = character.data?.role ?? null
  useEffect(() => {
    onMeta(score, role)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [score, role])
  return <>{children}</>
}
