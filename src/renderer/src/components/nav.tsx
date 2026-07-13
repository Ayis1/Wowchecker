import { ClipboardPaste, Download, Users, Users2 } from 'lucide-react'
import type { ViewMode } from '../App'

/**
 * The app's views, defined ONCE — the desktop header, the sidebar nav, the
 * landing shortcuts and the footer quick links all render from this table,
 * so a rename/icon change happens in one place.
 */
export interface ViewLink {
  mode: ViewMode
  label: string
  /** long-form tooltip / dropdown description */
  description: string
  icon: (cls: string) => React.ReactNode
}

export const VIEW_LINKS = {
  compare: {
    mode: 'compare',
    label: 'Compare',
    description: 'Rank applicants side by side with your weights',
    icon: (cls) => <Users2 className={cls} />
  },
  import: {
    mode: 'import',
    label: 'Import applicants',
    description: 'Paste a raider.io LFG export — or scan a Group Finder screenshot',
    icon: (cls) => <ClipboardPaste className={cls} />
  },
  players: {
    mode: 'players',
    label: 'Watchlist',
    description: 'Players you track — reviews, stars and the blacklist',
    icon: (cls) => <Users className={cls} />
  },
  downloads: {
    mode: 'downloads',
    label: 'Downloads',
    description: 'Companion addon and desktop client',
    icon: (cls) => <Download className={cls} />
  }
} satisfies Record<string, ViewLink>
