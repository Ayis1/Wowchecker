import { useEffect, useRef, useState } from 'react'
import { useComments } from '../hooks/queries'

/**
 * Tiny popover for shift+click on a blacklist button: jot a comment about the
 * player without navigating to their comments section. Absolutely positioned
 * relative to the nearest `relative` ancestor of wherever it is rendered.
 */
export function QuickComment({
  playerId,
  playerName,
  onClose
}: {
  playerId: string
  playerName: string
  onClose: () => void
}): React.JSX.Element {
  const { addComment } = useComments(playerId)
  const [text, setText] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => ref.current?.focus(), [])

  const post = (): void => {
    if (text.trim()) addComment(text)
    onClose()
  }

  return (
    <div
      className="pop absolute top-full right-0 z-50 mt-1.5 w-72 rounded-lg border border-line-strong bg-ink-850 p-3 shadow-xl shadow-black/50"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mb-1.5 font-display text-[10px] font-semibold tracking-[0.14em] text-zinc-500 uppercase">
        Comment on {playerName}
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
        placeholder="Why the blacklist / what happened… (Enter to post)"
        spellCheck={false}
        className="w-full resize-none rounded-md border border-line bg-ink-800 p-2 text-[12.5px] leading-relaxed text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-gold-400/50"
      />
      <div className="mt-2 flex justify-end gap-2">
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
  )
}
