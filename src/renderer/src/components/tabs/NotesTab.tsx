import { useEffect, useState } from 'react'
import type { CharacterKey } from '@shared/types'
import { playerId, useNote } from '../../hooks/queries'
import { Card } from '../ui'

export function NotesTab({ charKey }: { charKey: CharacterKey }): React.JSX.Element {
  const id = playerId(charKey)
  const { note, saveNote, saving } = useNote(id)
  const [text, setText] = useState(note)

  useEffect(() => setText(note), [note])

  const dirty = text !== note

  return (
    <Card
      title="Private Notes"
      className="rise rise-1"
      aside={
        <button
          onClick={() => saveNote({ playerId: id, text })}
          disabled={!dirty || saving}
          className="rounded bg-gold-400 px-2.5 py-1 font-display text-[10px] font-bold tracking-[0.14em] text-ink-950 uppercase disabled:bg-ink-700 disabled:text-zinc-600"
        >
          {saving ? 'Saving…' : dirty ? 'Save' : 'Saved'}
        </button>
      }
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Anything worth remembering about this player — attitude, comms, how they handled a rough key…"
        spellCheck={false}
        className="h-56 w-full resize-none rounded-md border border-line bg-ink-800 p-3 text-[13px] leading-relaxed text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-gold-400/50"
      />
      <p className="mt-2 text-[10.5px] text-zinc-600">
        Stored only on this machine. Notes are never uploaded anywhere.
      </p>
    </Card>
  )
}
