import { useEffect, useRef, useState } from 'react'
import type { ReviewRating } from '@shared/types'
import { useComments } from '../hooks/queries'
import { RatingPicker } from './tabs/CommentsTab'

/**
 * Popover for shift+click on a blacklist button: review the player without
 * navigating away — posting the review ALSO blacklists them in one action
 * (the popover only opens from blacklist buttons). Absolutely positioned
 * relative to the nearest `relative` ancestor of wherever it is rendered.
 */
export function QuickComment({
  playerId,
  playerName,
  onClose,
  onPosted
}: {
  playerId: string
  playerName: string
  onClose: () => void
  /** called after a non-empty review is posted — the caller blacklists here */
  onPosted?: () => void
}): React.JSX.Element {
  const { addComment } = useComments(playerId)
  const [text, setText] = useState('')
  // opened from a blacklist button — the verdict defaults to "avoid"
  const [rating, setRating] = useState<ReviewRating>('negative')
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => ref.current?.focus(), [])

  const post = (): void => {
    if (text.trim()) {
      addComment({ text, rating })
      onPosted?.()
    }
    onClose()
  }

  return (
    <div
      className="pop absolute top-full right-0 z-50 mt-1.5 w-80 rounded-lg border border-line-strong bg-ink-850 p-3 shadow-xl shadow-black/50"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mb-1.5 font-display text-[10px] font-semibold tracking-[0.14em] text-zinc-500 uppercase">
        Review {playerName}
      </div>
      <textarea
        ref={ref}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            post()
          }
          if (e.key === 'Escape') onClose()
        }}
        rows={2}
        placeholder="What happened… (Enter to post)"
        spellCheck={false}
        className="w-full resize-none rounded-md border border-line bg-ink-800 p-2 text-[12.5px] leading-relaxed text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-gold-400/50"
      />
      <div className="mt-2 flex items-center justify-between gap-2">
        <RatingPicker value={rating} onChange={setRating} />
        <div className="flex items-center gap-2">
          <button onClick={onClose} className="text-[11px] text-zinc-500 hover:text-zinc-300">
            Cancel
          </button>
          <button
            onClick={post}
            disabled={!text.trim()}
            className="rounded bg-gold-400 px-2.5 py-1 font-display text-[9.5px] font-bold tracking-[0.14em] text-ink-950 uppercase disabled:bg-ink-700 disabled:text-zinc-600"
          >
            Post
          </button>
        </div>
      </div>
      {onPosted && (
        <p className="mt-2 text-[10.5px] leading-snug text-zinc-500">
          Posting also blacklists this player.
        </p>
      )}
    </div>
  )
}
