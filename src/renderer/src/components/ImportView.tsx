import { useCallback, useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { CharacterKey, Region } from '@shared/types'
import type { OcrCandidate } from '@shared/ocr'
import { CLASS_COLORS, scoreColor } from '@shared/wow'
import { api, ApiFailure } from '../api'
import { useRealms, useRegion } from '../hooks/queries'
import { matchRealmSlug } from '../realmMatch'
import { Card, EmptyState, Skeleton } from './ui'

interface Row extends OcrCandidate {
  id: number
  realmInput: string
  include: boolean
}

function ResolveCell({
  row,
  region,
  realmSlug,
  onResolved
}: {
  row: Row
  region: Region
  realmSlug: string | null
  onResolved: (key: CharacterKey, ok: boolean) => void
}): React.JSX.Element {
  const key: CharacterKey | null = realmSlug
    ? { region, realm: realmSlug, name: row.name.toLowerCase() }
    : null
  const rio = useQuery({
    queryKey: ['rio', key && `${key.region}/${key.realm}/${key.name}`],
    queryFn: () => api.getRioProfile(key!),
    enabled: !!key,
    retry: false
  })

  useEffect(() => {
    if (key && rio.isSuccess) onResolved(key, true)
    if (key && rio.isError) onResolved(key, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rio.isSuccess, rio.isError])

  if (!realmSlug)
    return <span className="text-[11px] text-amber-400">unknown realm — check the spelling</span>
  if (rio.isLoading) return <Skeleton className="h-4 w-40" />
  if (rio.isError) {
    const msg =
      rio.error instanceof ApiFailure && rio.error.error.code === 'NOT_FOUND'
        ? 'not found on this realm'
        : 'lookup failed'
    return <span className="text-[11px] text-red-400">✕ {msg}</span>
  }
  const p = rio.data!
  const score = p.scoresBySeason[0]?.scores.all ?? 0
  return (
    <span className="flex items-center gap-2 text-[12px]">
      <span className="text-emerald-400">✓</span>
      <span style={{ color: CLASS_COLORS[p.class] ?? '#d4d4d8' }}>
        {p.activeSpec} {p.class}
      </span>
      <span className="font-mono font-semibold" style={{ color: scoreColor(score) }}>
        {Math.round(score)}
      </span>
      {p.guild && <span className="text-zinc-600">&lt;{p.guild}&gt;</span>}
    </span>
  )
}

/**
 * Realmless applicant: try to resolve automatically via character search in the
 * active region. Exactly one exact-name match → resolved silently. Several →
 * quick-pick buttons (or resolve later in Compare). None → type the realm.
 */
function AutoResolveCell({
  name,
  region,
  onResolved,
  onPickRealm
}: {
  name: string
  region: Region
  onResolved: (key: CharacterKey, ok: boolean) => void
  onPickRealm: (realmName: string) => void
}): React.JSX.Element {
  const search = useQuery({
    queryKey: ['charSearch', name.toLowerCase(), region],
    queryFn: () => api.searchCharacters(name, region),
    staleTime: 3600 * 1000,
    retry: false
  })
  const matches = (search.data ?? []).filter(
    (r) => r.region === region && r.name.toLowerCase() === name.toLowerCase()
  )
  const single = matches.length === 1 ? matches[0] : null

  useEffect(() => {
    if (single)
      onResolved(
        { region, realm: single.realmSlug, name: single.name.toLowerCase() },
        true
      )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [single?.realmSlug])

  if (search.isLoading) return <Skeleton className="h-4 w-40" />
  if (single)
    return (
      <span className="flex items-center gap-2 text-[12px]">
        <span className="text-emerald-400">✓</span>
        <span style={{ color: CLASS_COLORS[single.className ?? ''] ?? '#d4d4d8' }}>
          {single.name}
        </span>
        <span className="text-zinc-500">{single.realmName}</span>
        <span className="text-[10px] text-zinc-600">auto-matched</span>
      </span>
    )
  if (matches.length > 1)
    return (
      <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-amber-400">
        {matches.length} realms match — pick:
        {matches.slice(0, 4).map((m) => (
          <button
            key={m.realmSlug}
            onClick={() => onPickRealm(m.realmName)}
            className="rounded border border-line-strong bg-white/[0.03] px-1.5 py-0.5 text-[11px] text-zinc-300 hover:border-gold-400/40"
          >
            {m.realmName}
          </button>
        ))}
      </span>
    )
  return (
    <span className="text-[11px] text-zinc-500">
      no exact match — type the realm, or resolve after Rank
    </span>
  )
}

export function ImportView({
  onCompare
}: {
  onCompare: (keys: CharacterKey[], pending: string[]) => void
}): React.JSX.Element {
  const { region } = useRegion()
  const { data: realms } = useRealms(region)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [rows, setRows] = useState<Row[] | null>(null)
  const [resolved, setResolved] = useState<Record<number, CharacterKey | null>>({})

  const runOcr = useCallback(async (file: Blob) => {
    setBusy(true)
    setError(null)
    setRows(null)
    setResolved({})
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = reject
        reader.readAsDataURL(file)
      })
      const res = await api.parseScreenshot(dataUrl)
      if (!res.candidates.length) {
        setError('No plausible character names found in that image. Try a sharper screenshot of the applicant list.')
      } else {
        setRows(
          res.candidates.map((c, i) => ({
            ...c,
            id: i,
            realmInput: c.realmGuess ?? '',
            include: true
          }))
        )
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }, [])

  // paste anywhere
  useEffect(() => {
    const onPaste = (e: ClipboardEvent): void => {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'))
      const file = item?.getAsFile()
      if (file) void runOcr(file)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [runOcr])

  const readyKeys = rows
    ? rows
        .filter((r) => r.include && resolved[r.id])
        .map((r) => resolved[r.id]!)
    : []
  // included rows that didn't resolve go to Compare as placeholder cards
  const pendingNames = rows
    ? [...new Set(rows.filter((r) => r.include && !resolved[r.id]).map((r) => r.name))]
    : []

  return (
    <div className="space-y-4 p-5">
      <Card title="Import Group Finder screenshot">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            const f = e.dataTransfer.files[0]
            if (f && f.type.startsWith('image/')) void runOcr(f)
          }}
          className="flex flex-col items-center justify-center rounded-lg border border-dashed border-line-strong bg-ink-800/50 py-10"
        >
          {busy ? (
            <>
              <div className="font-display text-[12px] tracking-[0.18em] text-gold-300 uppercase">
                Reading screenshot…
              </div>
              <p className="mt-1 text-[11px] text-zinc-600">
                First run downloads OCR language data (~15 MB), later runs are instant.
              </p>
            </>
          ) : (
            <>
              <p className="text-[13px] text-zinc-300">
                Drop a screenshot here, paste it (Ctrl+V), or
                <label className="mx-1 cursor-pointer text-gold-300 underline underline-offset-2 hover:text-gold-400">
                  browse
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) void runOcr(f)
                    }}
                  />
                </label>
              </p>
              <p className="mt-1.5 max-w-lg text-center text-[11px] leading-relaxed text-zinc-600">
                Cross-realm applicants ("Name-Realm") resolve directly. Name-only applicants are
                matched via character search in your region — a single exact match resolves
                automatically, several offer a pick, and anything left can be resolved on the
                Compare screen after ranking.
              </p>
            </>
          )}
        </div>
        {error && <p className="mt-3 text-[12px] text-red-400">{error}</p>}
      </Card>

      {rows && (
        <Card
          title={`Detected applicants (${rows.filter((r) => r.include).length})`}
          aside={
            <button
              onClick={() => onCompare(readyKeys, pendingNames)}
              disabled={readyKeys.length + pendingNames.length < 1}
              className="rounded bg-gold-400 px-3 py-1 font-display text-[10px] font-bold tracking-[0.16em] text-ink-950 uppercase disabled:bg-ink-700 disabled:text-zinc-600"
            >
              Rank {readyKeys.length + pendingNames.length}
              {pendingNames.length > 0 && ` (${pendingNames.length} unresolved)`} →
            </button>
          }
        >
          {rows.length === 0 ? (
            <EmptyState title="Nothing detected" />
          ) : (
            <ul className="divide-y divide-line/60">
              {rows.map((row) => {
                const slug = matchRealmSlug(realms, row.realmInput)
                return (
                  <li key={row.id} className="flex items-center gap-3 py-2">
                    <input
                      type="checkbox"
                      checked={row.include}
                      onChange={(e) =>
                        setRows(rows.map((r) => (r.id === row.id ? { ...r, include: e.target.checked } : r)))
                      }
                      className="accent-[#e8b64a]"
                    />
                    <span className="w-36 truncate font-medium text-zinc-200">{row.name}</span>
                    <input
                      value={row.realmInput}
                      onChange={(e) => {
                        setRows(rows.map((r) => (r.id === row.id ? { ...r, realmInput: e.target.value } : r)))
                        setResolved((prev) => {
                          const next = { ...prev }
                          delete next[row.id]
                          return next
                        })
                      }}
                      placeholder="realm…"
                      spellCheck={false}
                      className="h-7 w-40 rounded border border-line-strong bg-ink-800 px-2 text-[12px] outline-none focus:border-gold-400/60"
                    />
                    <div className="min-w-0 flex-1">
                      {row.include &&
                        (row.realmInput.trim() ? (
                          <ResolveCell
                            row={row}
                            region={region}
                            realmSlug={slug}
                            onResolved={(key, ok) =>
                              setResolved((prev) => ({ ...prev, [row.id]: ok ? key : null }))
                            }
                          />
                        ) : (
                          <AutoResolveCell
                            name={row.name}
                            region={region}
                            onResolved={(key, ok) =>
                              setResolved((prev) => ({ ...prev, [row.id]: ok ? key : null }))
                            }
                            onPickRealm={(realmName) =>
                              setRows(
                                rows.map((r) =>
                                  r.id === row.id ? { ...r, realmInput: realmName } : r
                                )
                              )
                            }
                          />
                        ))}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="mt-3 text-[10.5px] text-zinc-600">
            OCR is imperfect — fix any garbled names inline. Only rows with a green check are ranked.
          </p>
        </Card>
      )}
    </div>
  )
}
