import { useState } from 'react'
import { X } from 'lucide-react'
import type { CharacterKey } from '@shared/types'
import { fmtDateTime } from '../../format'
import { playerId, useComments } from '../../hooks/queries'
import { Card, EmptyState, Skeleton } from '../ui'

export function CommentsTab({ charKey }: { charKey: CharacterKey }): React.JSX.Element {
  const id = playerId(charKey)
  const { comments, loading, addComment, adding, deleteComment } = useComments(id)
  const [draft, setDraft] = useState('')

  const post = (): void => {
    const text = draft.trim()
    if (!text) return
    addComment(text)
    setDraft('')
  }

  return (
    <Card
      title="Comments"
      className="rise rise-1"
      aside={
        comments.length > 0 && (
          <span className="font-mono text-[10px] text-zinc-600">{comments.length}</span>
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
          placeholder="Anything worth remembering about this player — attitude, comms, how they handled a rough key… (Ctrl+Enter to post)"
          spellCheck={false}
          rows={2}
          className="w-full resize-none rounded-md border border-line bg-ink-800 p-3 text-[13px] leading-relaxed text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-gold-400/50"
        />
        <div className="mt-2 flex justify-end">
          <button
            onClick={post}
            disabled={!draft.trim() || adding}
            className="rounded bg-gold-400 px-3 py-1.5 font-display text-[10px] font-bold tracking-[0.14em] text-ink-950 uppercase disabled:bg-ink-700 disabled:text-zinc-600"
          >
            {adding ? 'Posting…' : 'Post'}
          </button>
        </div>
      </div>

      <div className="mt-4">
        {loading ? (
          <Skeleton className="h-16" />
        ) : comments.length === 0 ? (
          <EmptyState title="No comments yet" hint="Comments are stored only on this machine." />
        ) : (
          <ul className="selectable divide-y divide-line/60">
            {comments.map((c) => (
              <li key={c.id} className="group flex items-start gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] leading-relaxed whitespace-pre-wrap text-zinc-200">{c.text}</p>
                  <div className="mt-0.5 font-mono text-[10px] text-zinc-600">
                    {fmtDateTime(c.createdAt)}
                  </div>
                </div>
                <button
                  onClick={() => deleteComment(c.id)}
                  title="Delete comment"
                  className="shrink-0 text-zinc-700 opacity-0 transition-opacity group-hover:opacity-100 hover:text-red-400"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="mt-3 text-[12px] text-zinc-600">
        Stored only on this machine — comments are never uploaded anywhere. Tip: shift+click any
        blacklist button to drop a comment without leaving the page.
      </p>
    </Card>
  )
}
