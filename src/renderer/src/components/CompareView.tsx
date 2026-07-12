import { useEffect, useMemo, useState } from 'react'
import { Ban, Crown, Loader2, MessageSquare, X } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import type { CharacterKey } from '@shared/types'
import { ABANDONED_RUNS_ENABLED } from '@shared/flags'
import { CLASS_COLORS, parseColorText, scoreColor } from '@shared/wow'
import { api } from '../api'
import { fmtPct, fmtRelative } from '../format'
import {
  playerId,
  useBlacklist,
  useCommentedIds,
  useRealms,
  useRecentSearches,
  useRegion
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

function CompareColumn({
  charKey,
  rank,
  onRemove,
  onOpen,
  onOpenComments
}: {
  charKey: CharacterKey
  rank: number | null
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
  } = useAnalysis(charKey)
  const { toggleBlacklisted, isListed } = useBlacklist()
  const { hasComments } = useCommentedIds()
  const [quickComment, setQuickComment] = useState(false)
  const listed = isListed(charKey)

  // the recommendation number keeps moving while sources stream in — hold the
  // card back until everything settled instead of showing a fluctuating score.
  // The skeleton mirrors the loaded card: header, hero number, stats list.
  if (character.isLoading || settling) {
    const c = character.data
    return (
      <div
        className={`w-64 shrink-0 rounded-lg border border-line bg-ink-850 p-4 ${roleTint(c?.role)}`}
      >
        {c ? (
          <>
            <div className="flex items-center gap-1.5">
              <span
                className="font-display text-lg font-bold leading-tight"
                style={{ color: CLASS_COLORS[c.className] ?? '#d4d4d8' }}
              >
                {c.name}
              </span>
              {c.role && <RoleChip role={c.role} />}
            </div>
            <div className="text-[11px] text-zinc-500">
              {c.activeSpec} {c.className} · {c.realmName}
            </div>
          </>
        ) : (
          <>
            <Skeleton className="h-6 w-32" />
            <Skeleton className="mt-1.5 h-3 w-40" />
          </>
        )}
        <div className="mt-3 flex items-end justify-between gap-1.5">
          <Skeleton className="h-10 w-16" />
          <span className="pb-1 text-[10px] tracking-wide text-zinc-600 uppercase">
            recommendation
          </span>
        </div>
        <div className="mt-3 space-y-2 border-t border-line pt-2.5">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-9" />
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11.5px] text-zinc-600">Crunching runs, logs and parses…</p>
      </div>
    )
  }
  if (character.isError)
    return (
      <div className="w-64 shrink-0 rounded-lg border border-line bg-ink-850 p-4">
        <div className="mb-2 flex justify-between text-[12px] text-zinc-400">
          <span className="font-mono">{charKey.name}-{charKey.realm}</span>
          <button onClick={onRemove} className="text-zinc-600 hover:text-red-400"><X className="h-4 w-4" /></button>
        </div>
        <ErrorBox error={character.error} compact />
      </div>
    )

  const c = character.data!
  const classColor = CLASS_COLORS[c.className] ?? '#d4d4d8'

  return (
    <div
      className={`rise w-64 shrink-0 rounded-lg border bg-ink-850 p-4 ${roleTint(c.role)} ${
        listed
          ? 'border-red-500/50 shadow-[0_0_24px_rgba(239,68,68,0.12)]'
          : rank === 1
            ? 'border-gold-400/50 shadow-[0_0_24px_rgba(232,182,74,0.12)]'
            : 'border-line'
      }`}
    >
      <div className="flex items-start justify-between">
        <button onClick={onOpen} className="text-left">
          <div className="flex items-center gap-1.5">
            <span
              className="font-display text-lg font-bold leading-tight hover:underline"
              style={{ color: classColor }}
            >
              {c.name}
            </span>
            {c.role && <RoleChip role={c.role} />}
          </div>
          <div className="text-[11px] text-zinc-500">
            {c.activeSpec} {c.className} · {c.realmName}
          </div>
        </button>
        <div className="flex items-center gap-2">
          {listed ? (
            <span className="rounded border border-red-500/40 bg-red-500/10 px-1 py-px font-display text-[8.5px] font-bold tracking-[0.12em] text-red-400 uppercase">
              Blacklisted
            </span>
          ) : (
            rank === 1 && (
              <span title="Top pick" className="text-gold-400">
                <Crown className="h-4 w-4" fill="currentColor" />
              </span>
            )
          )}
          {hasComments(charKey) && (
            <button
              onClick={onOpenComments}
              title="Has comments — open them"
              className="leading-none text-gold-400/80 hover:text-gold-300"
            >
              <MessageSquare className="h-3.5 w-3.5" fill="currentColor" strokeWidth={0} />
            </button>
          )}
          <span className="relative">
            <button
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
              title={`${listed ? 'Remove from blacklist' : 'Blacklist this player'} · shift+click to comment`}
              className={`leading-none ${listed ? 'text-red-400' : 'text-zinc-600 hover:text-red-400/70'}`}
            >
              <Ban className="h-3.5 w-3.5" strokeWidth={2.25} />
            </button>
            {quickComment && (
              <QuickComment
                playerId={playerId(charKey)}
                playerName={c.name}
                onClose={() => setQuickComment(false)}
              />
            )}
          </span>
          <button onClick={onRemove} className="text-zinc-600 hover:text-red-400"><X className="h-4 w-4" /></button>
        </div>
      </div>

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
    <div className="rise w-64 shrink-0 rounded-lg border border-dashed border-amber-400/40 bg-ink-850 p-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="font-display text-lg font-bold leading-tight text-zinc-200">{name}</div>
          <div className="text-[11px] text-amber-400">realm unresolved</div>
        </div>
        <button onClick={onRemove} className="text-zinc-600 hover:text-red-400"><X className="h-4 w-4" /></button>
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
      title="Sort cards into Tanks / Healers / DPS sections (best recommendation first in each)"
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
// the unknown bucket. Premade LFG parties are deliberately broken up into
// their role groups (the paste parser flattens parties already).
const ROLE_GROUPS: { key: string; label: string; accent: string }[] = [
  { key: 'tank', label: 'Tanks', accent: 'border-sky-400/25 text-sky-300' },
  { key: 'healer', label: 'Healers', accent: 'border-emerald-400/25 text-emerald-300' },
  { key: 'dps', label: 'DPS', accent: 'border-red-400/25 text-red-300' },
  { key: 'unknown', label: 'Role unknown', accent: 'border-line-strong text-zinc-500' }
]

export function CompareView({
  keys,
  setKeys,
  pending,
  setPending,
  importing,
  onOpenProfile
}: {
  keys: CharacterKey[]
  setKeys: React.Dispatch<React.SetStateAction<CharacterKey[]>>
  pending: string[]
  setPending: React.Dispatch<React.SetStateAction<string[]>>
  /** player count of an in-flight LFG import — shows a status line under the cards */
  importing: number | null
  onOpenProfile: (k: CharacterKey, atTab?: 'Comments') => void
}): React.JSX.Element {
  const { recents } = useRecentSearches()
  // score/role reported by the cards — cards render in stored order (or role
  // groups), the crown goes to the best settled score
  const [meta, setMeta] = useState<Record<string, CardMeta>>({})
  const [byRole, setByRole] = useState(false)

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
    setMeta({})
  }

  const bestId = useMemo(() => {
    let best: string | null = null
    for (const [id, m] of Object.entries(meta)) {
      if (m.score == null) continue
      if (best === null || m.score > (meta[best].score ?? -1)) best = id
    }
    return best
  }, [meta])

  // role buckets, each sorted best-recommendation-first; unscored cards keep
  // their add order at the end (Array.sort is stable)
  const grouped = useMemo(() => {
    const by: Record<string, CharacterKey[]> = { tank: [], healer: [], dps: [], unknown: [] }
    for (const k of keys) {
      const role = meta[playerId(k)]?.role
      by[role && role in by ? role : 'unknown'].push(k)
    }
    for (const list of Object.values(by)) {
      list.sort((a, b) => (meta[playerId(b)]?.score ?? -1) - (meta[playerId(a)]?.score ?? -1))
    }
    return by
  }, [keys, meta])

  const renderCard = (k: CharacterKey): React.JSX.Element => {
    const id = playerId(k)
    return (
      <CardReporter
        key={id}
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
          onRemove={() => {
            setKeys((prev) => prev.filter((x) => playerId(x) !== id))
            // prune the meta too, or the crown keeps pointing at the ghost
            setMeta((prev) => {
              const { [id]: _gone, ...rest } = prev
              return rest
            })
          }}
          onOpen={() => onOpenProfile(k)}
          onOpenComments={() => onOpenProfile(k, 'Comments')}
        />
      </CardReporter>
    )
  }

  const renderPending = (name: string): React.JSX.Element => (
    <PendingCard
      key={name}
      name={name}
      onResolve={(k) => {
        setPending((prev) => prev.filter((n) => n !== name))
        add(k)
      }}
      onRemove={() => setPending((prev) => prev.filter((n) => n !== name))}
    />
  )

  return (
    <div className="space-y-4 p-5">
      {/* z-20: the rise animation makes this card a stacking context, and the
          card row below would otherwise paint OVER the typeahead dropdown
          (suggestions invisible + clicks hitting the cards instead) */}
      <Card
        title="Add players to compare"
        className="rise rise-1 relative z-20"
        aside={
          (keys.length > 0 || pending.length > 0) && (
            <div className="flex items-center gap-4">
              <RoleToggle on={byRole} onChange={setByRole} />
              <Button variant="danger" size="sm" onClick={clearAll}>
                Clear all
              </Button>
            </div>
          )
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
      ) : byRole ? (
        <div className="space-y-5 pb-2">
          {ROLE_GROUPS.map((g) => {
            const list = grouped[g.key]
            const withPending = g.key === 'unknown' ? pending : []
            if (list.length === 0 && withPending.length === 0) return null
            return (
              <section key={g.key}>
                <h3
                  className={`mb-3 border-b pb-1.5 font-display text-[11px] font-semibold tracking-[0.18em] uppercase ${g.accent}`}
                >
                  {g.label}
                  <span className="ml-2 font-mono text-[10px] text-zinc-600">
                    {list.length + withPending.length}
                  </span>
                </h3>
                <div className="flex flex-wrap gap-3">
                  {list.map(renderCard)}
                  {withPending.map(renderPending)}
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        <div className="flex flex-wrap gap-3 pb-2">
          {keys.map(renderCard)}
          {pending.map(renderPending)}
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
  const { ranking, settling, character } = useAnalysis(charKey)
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
