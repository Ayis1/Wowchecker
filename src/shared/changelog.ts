/**
 * User-facing changelog, newest first. MAINTENANCE RULE (see CLAUDE.md):
 * every work session that changes app behavior appends ONE new entry on top
 * with the patch version bumped (0.0.5 → 0.0.6 → …), a date, and short
 * user-facing bullets (what changed for the user — not internal notes).
 * Keep package.json "version" in sync with CHANGELOG[0].version.
 */
export interface ChangelogEntry {
  version: string
  date: string // YYYY-MM-DD
  changes: string[]
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '0.0.6',
    date: '2026-07-12',
    changes: [
      'Abandoned-runs tracking removed everywhere (stat, Statistics card, compare row, ranking factor) — it could only see logged runs, far too incomplete to judge anyone by. Profiles also open cheaper on the Warcraft Logs API now.',
      'Compare: new "Group by role" switch — cards sort into Tanks / Healers / DPS sections, best recommendation first within each.',
      'Compare cards are tinted by role (blue tank, green healer, red DPS) so roles read at a glance.',
      'LFG imports show a status line below the cards instead of a screen-covering overlay — you can watch the cards fill in.',
      'Loading compare cards now mirror the real card layout instead of a gray block.'
    ]
  },
  {
    version: '0.0.5',
    date: '2026-07-12',
    changes: [
      'Changelog added — this popup, reachable from the bottom of the sidebar.',
      'Paste a raider.io LFG export (Ctrl+V anywhere) to turn the whole queue into compare cards; your own group is skipped and there is no card limit anymore.',
      'New spec-signature stat on the scouting table, compare cards and Statistics: Ebon Might uptime for Augmentation, Collapsing Stars per Meta for Devourers, active-time share for everyone else — color-graded like parses.',
      'Compare cards show each player\'s role next to their name.',
      'Real icons everywhere (no more emoji), and clickable things show a pointer cursor again.',
      'Refresh (↻) now visibly spins while every source refetches.',
      'Settings: full "Reset database" with a 5-second countdown confirm.',
      'Comments: Post button moved below the text box.'
    ]
  },
  // ---- backfilled from git history (commits dfa048f, 991dc74, c346dd3, 56f7a8f, 64c6e3b) ----
  {
    version: '0.0.4',
    date: '2026-07-09',
    changes: [
      'Recommendation score reworked to actually use the whole 0–100 scale: fixed 0–4500 score curve (4.3k finally counts for much more than 4.0k), consistency now measures how often you deliver near your peak keys, and headline stats anchor on your BEST key — one bad leftover log can no longer drag them down.',
      'New "Peak Parse Brackets" factor: your 8 best parses graded by color bracket.',
      'Compare: search suggestions no longer hide behind the cards, and the crown moves to the next-best player when the top card is removed.',
      'Switching characters animates smoothly (and no longer duplicates the header).',
      'Real site icons for the WCL / Raider.IO / Raidbots / Armory links; click the player name to copy it; Trends gained a dungeon filter.'
    ]
  },
  {
    version: '0.0.3',
    date: '2026-07-08',
    changes: [
      'Refresh button (↻) on profiles — refetches every source while keeping your data safe during Warcraft Logs outages.',
      'Warcraft Logs outages are detected and shown as a notice instead of silently blanking parses; cached players keep their numbers.',
      'Much cheaper on the WCL API: repeat lookups of inactive players cost ~nothing.'
    ]
  },
  {
    version: '0.0.2',
    date: '2026-07-08',
    changes: [
      'Deaths and Interrupts columns in the scouting table, counted from each best run\'s actual log.',
      'Every table is sortable; loading skeletons match the real layout.',
      'Player comments replace notes (shift+click any blacklist button for a quick comment); screenshot import reads EMEA names (ñ, ø, ä, Cyrillic …).',
      'M+ score consideration range setting; API usage checker in Settings.'
    ]
  },
  {
    version: '0.0.1',
    date: '2026-07-08',
    changes: [
      'First release: search any player, M+ / Warcraft Logs / Trends / History / Statistics tabs, weighted recommendation score, compare view and Group-Finder screenshot import.'
    ]
  }
]

export const APP_VERSION = CHANGELOG[0].version
