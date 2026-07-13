import { useState } from 'react'
import { ThumbsDown, ThumbsUp, X } from 'lucide-react'
import type { CharacterKey, ReviewRating } from '@shared/types'
import { fmtDateTime } from '../../format'
import { playerId, useComments } from '../../hooks/queries'
import { Card, EmptyState, Skeleton } from '../ui'

/** Verdict chip on a posted review. */
export function RatingChip({ rating }: { rating: ReviewRating }): React.JSX.Element | null {
  if (!rating) return null
  const positive = rating === 'positive'
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-px font-display text-[9px] font-bold tracking-[0.1em] uppercase ${
        positive
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
          : 'border-red-500/30 bg-red-500/10 text-red-400'
      }`}
    >
      {positive ? <ThumbsUp className="h-2.5 w-2.5" /> : <ThumbsDown className="h-2.5 w-2.5" />}
      {positive ? 'Would invite' : 'Avoid'}
    </span>
  )
}

/** Verdict toggle for the composer — click again to clear (plain note). */
export function RatingPicker({
  value,
  onChange
}: {
  value: ReviewRating
  onChange: (r: ReviewRating) => void
}): React.JSX.Element {
  const btn = (r: Exclude<ReviewRating, null>, label: string, icon: React.ReactNode, on: string): React.JSX.Element => (
    <button
      onClick={() => onChange(value === r ? null : r)}
      title={value === r ? 'Click to clear the verdict' : label}
      className={`flex items-center gap-1.5 rounded-md border px-2 py-1 font-display text-[9.5px] font-semibold tracking-[0.1em] uppercase transition-colors ${
        value === r ? on : 'border-line-strong text-zinc-500 hover:text-zinc-300'
      }`}
    >
      {icon}
      {label}
    </button>
  )
  return (
    <div className="flex items-center gap-1.5">
      {btn('positive', 'Would invite', <ThumbsUp className="h-3 w-3" />, 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400')}
      {btn('negative', 'Avoid', <ThumbsDown className="h-3 w-3" />, 'border-red-500/40 bg-red-500/10 text-red-400')}
    </div>
  )
}

export function CommentsTab({ charKey }: { charKey: CharacterKey }): React.JSX.Element {
  const id = playerId(charKey)
  const { comments, loading, addComment, adding, deleteComment } = useComments(id)
  const [draft, setDraft] = useState('')
  const [rating, setRating] = useState<ReviewRating>(null)

  const post = (): void => {
    const text = draft.trim()
    if (!text) return
    addComment({ text, rating })
    setDraft('')
    setRating(null)
  }

  const positive = comments.filter((c) => c.rating === 'positive').length
  const negative = comments.filter((c) => c.rating === 'negative').length

  return (
    <Card
      title="Reviews"
      className="rise rise-1"
      aside={
        comments.length > 0 && (
          <span className="flex items-center gap-2 font-mono text-[10px] text-zinc-500">
            {positive > 0 && <span className="text-emerald-400">+{positive}</span>}
            {negative > 0 && <span className="text-red-400">−{negative}</span>}
            {comments.length} total
          </span>
        )
      }
    >
      <div>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) post()
          }}
          placeholder="How was this player in your key — attitude, comms, mechanics, how they handled a rough pull… (Ctrl+Enter to post)"
          spellCheck={false}
          rows={2}
          className="w-full resize-none rounded-md border border-line bg-ink-800 p-3 text-[13px] leading-relaxed text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-gold-400/50"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <RatingPicker value={rating} onChange={setRating} />
          <button
            onClick={post}
            disabled={!draft.trim() || adding}
            className="rounded bg-gold-400 px-3 py-1.5 font-display text-[10px] font-bold tracking-[0.14em] text-ink-950 uppercase disabled:bg-ink-700 disabled:text-zinc-600"
          >
            {adding ? 'Posting…' : 'Post review'}
          </button>
        </div>
      </div>

      <div className="mt-4">
        {loading ? (
          <div className="space-y-3">
            {['w-4/5', 'w-3/5'].map((w, i) => (
              <div key={i}>
                <Skeleton className={`h-3.5 ${w}`} />
                <Skeleton className="mt-1.5 h-2.5 w-28" />
              </div>
            ))}
          </div>
        ) : comments.length === 0 ? (
          <EmptyState title="No reviews yet" hint="Reviews are stored only on this Deplete instance." />
        ) : (
          <ul className="selectable divide-y divide-line/60">
            {comments.map((c) => (
              <li key={c.id} className="group flex items-start gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] leading-relaxed whitespace-pre-wrap text-zinc-200">{c.text}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <RatingChip rating={c.rating} />
                    <span className="font-mono text-[10px] text-zinc-500">{fmtDateTime(c.createdAt)}</span>
                  </div>
                </div>
                <button
                  onClick={() => deleteComment(c.id)}
                  title="Delete review"
                  className="shrink-0 text-zinc-600 opacity-0 transition-opacity group-hover:opacity-100 hover:text-red-400"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="mt-3 text-[12px] text-zinc-500">
        Reviews stay on this Deplete instance — nothing is uploaded to any third party. Tip:
        shift+click any blacklist button to review AND blacklist in one go.
      </p>
    </Card>
  )
}
