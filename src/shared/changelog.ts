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
    version: '0.0.21',
    date: '2026-07-14',
    changes: [
      'Cleaner profile tables: the scouting and recent-runs tables now use even, intentional column widths (the DPS/HPS column was getting squeezed) and every value — including the little loading placeholders — lines up directly under its column header instead of being nudged right by the sort arrow.',
      'Profile header polish: the class-colored glow is a bit stronger, and the realm name and action icons now sit exactly on the middle of the character name.',
      'Importing a group of applicants no longer sends the compare cards flying — the list now re-sorts at most once every couple of seconds as scores come in, so it settles calmly instead of thrashing.'
    ]
  },
  {
    // merge of the parallel ranking-rework branch: its entries shipped there
    // as 0.0.15/0.0.16, which this line had already used — renumbered here
    version: '0.0.20',
    date: '2026-07-13',
    changes: [
      'Tank parses fixed (Brewmaster, Guardian, all tanks): they were ranked by their key\'s M+ score instead of their damage, so the numbers disagreed with the Warcraft Logs character page. Tanks are now graded on DPS among same-spec tanks at the same key level — exactly what WCL shows.',
      'Recommendation score reworked to be more decisive: Peak Parse Brackets is now the most important factor and Parse Consistency second — how well you actually play at your peak keys beats everything else.',
      'M+ rating counts for less and starts at 2000: anything at or below 2000 rating contributes nothing, and the curve above it stays top-heavy.',
      'The Median Parse and Improvement Trend factors are gone from the score (they rewarded volume and recency, flattening the spread). Both numbers are still shown as stats.',
      'Default weights update automatically unless you customized them; your own weight tweaks are untouched.'
    ]
  },
  {
    version: '0.0.19',
    date: '2026-07-13',
    changes: [
      'Paste a profile link (the addon\'s "Copy Deplete URL") or "Name-Realm" anywhere with Ctrl+V and that profile opens directly — works with Cyrillic, accented and special-character names.',
      'The scouting table shows each dungeon\'s DPS (or HPS for healers) from the linked log instead of the timed badge — the key level\'s color already says timed — and numbers in profile tables are right-aligned.',
      'The region picker now lives inside every search bar (front page, header and mobile), and the search fields share one consistent shape.',
      'Front page reworked: "Check M+ performance", search and shortcuts left, and the Recently-checked feed — now with portraits — right beside it.',
      'Header: calmer glass (less gloss), Watchlist and LFG Tools got better icons, and the profile tab bar no longer grows a tiny scrollbar.'
    ]
  },
  {
    version: '0.0.18',
    date: '2026-07-13',
    changes: [
      'Fixed: the gold logo was invisible in the desktop header and footer (it always worked on phones).',
      'Header polish: "LFG Tools" (with icons on every menu), Downloads moved into More, Settings is now a cog next to Sign in, and a region picker sits beside the search — which finally shows the proper Ctrl + F keys.',
      'The front page search matches the small version: region picker + Ctrl+F hint, with a tip box underneath explaining the Ctrl+V LFG paste.',
      'The "Recently checked" feed (new name) now sits right next to the search; the changelog left the front page — find it under More → What\'s new.',
      'The app got a backdrop: a faint gold glow and cool corner washes instead of flat black-on-black.'
    ]
  },
  {
    version: '0.0.17',
    date: '2026-07-13',
    changes: [
      'The header grew into real site navigation: near full width, with fold-out menus — Tools (Compare, screenshot import, the Ctrl+V LFG paste) and More (changelog, Settings, Discord).',
      'The footer now lives on every page, and every page shares the same centered width as the start page — no more edge-to-edge tables on huge windows.',
      'The profile header keeps the name, action buttons, recommendation and M+ score on one line at every screen size — everything else wraps below.',
      'Scoutbook is now the Watchlist.'
    ]
  },
  {
    version: '0.0.16',
    date: '2026-07-13',
    changes: [
      'One layout everywhere: on big screens EVERY view now uses the floating glass header — the sidebar is gone from desktop entirely (it lives on as the phone/tablet menu).',
      'The header gained a search box (same as Ctrl+F) and highlights the view you\'re on.',
      'The desktop app can now be resized all the way down to phone size — shrink the window and it switches to the compact layout, just like a narrow browser.'
    ]
  },
  {
    version: '0.0.15',
    date: '2026-07-13',
    changes: [
      'New tagline: "Know before you invite" — the hero, sidebar and addon all say what Deplete actually does.',
      'The start page grew up on desktop: a floating glass header (Compare, Import, Scoutbook, Downloads, Sign in) that stays with you as you scroll, a centered hero and search, and a balanced two-column layout. Phones and tablets keep the compact layout.',
      '"What\'s new" now shows just the latest version — the full history is one click away.',
      'The "Recently searched" panel is a live feed: on the website it shows everyone\'s searches, and a search made while you\'re watching slides in at the top.',
      'Sign in moved to the top bar on phones and tablets (it was buried at the bottom of the menu).',
      'The Players view is now the Scoutbook: only players you\'ve starred, reviewed or blacklisted — your search history no longer floods it.',
      'Reviews gained a middle ground: a yellow "Meh" verdict between "Would invite" and "Avoid", counted everywhere verdicts show up.',
      'Downloads are full-width rows with feature checklists instead of small cards.'
    ]
  },
  {
    version: '0.0.14',
    date: '2026-07-13',
    changes: [
      'Wowchecker is now Deplete (deplete.info) — new name, new gold "D" logo, same mission: don\'t get depleted. The old Render URL redirects to deplete.info.',
      'New start page: big search, quick shortcuts, what\'s new, and a live "recently searched" panel with each player\'s M+ rating. Click the logo anywhere to get back to it.',
      'Comments grew into reviews: give a thumbs-up ("would invite") or thumbs-down ("avoid") verdict with each one. Shift+click a blacklist button now posts the review AND blacklists in one go.',
      'New Players view: everyone you\'ve interacted with in one table — filter by blacklisted, reviewed or favorites, sort any column, jump straight to profiles or reviews.',
      'Compare cards now glide into place when scores settle or the order changes, premade parties get their own "Group 1 / Group 2" sections in role view, and loading placeholders finally look like the cards they become.',
      'New Downloads page (button above the changelog): the CurseForge addon and the desktop client — both marked coming soon until they\'re published.',
      'Discord link and a Sign in preview in the sidebar; accounts are coming later.',
      'Phones: a proper top bar with the logo instead of a floating button on black, and the site scales correctly on mobile screens.',
      'Web: pages load faster (charts load on demand, fonts and assets cache properly, avatars are served through a cache) and search engines finally get a real title and description.'
    ]
  },
  {
    version: '0.0.13',
    date: '2026-07-13',
    changes: [
      'Data attribution and the Blizzard trademark disclaimer now live at the bottom of the sidebar.'
    ]
  },
  {
    version: '0.0.12',
    date: '2026-07-13',
    changes: [
      'The web tab has a proper icon now (the gold W tile).',
      'The tab title follows where you are — "Fazo · Twisting Nether", "Compare", "Settings" — so multiple tabs and browser history are tellable apart.'
    ]
  },
  {
    version: '0.0.11',
    date: '2026-07-13',
    changes: [
      'Ctrl+F opens a quick-search popup from anywhere: type-ahead auto-focused, favorites and recents one click away.',
      'The sidebar search shows the Ctrl+F shortcut as little key caps inside the box (they fade while you type).'
    ]
  },
  {
    version: '0.0.10',
    date: '2026-07-13',
    changes: [
      'Web: profiles have shareable URLs — /realm/name or /region/realm/name opens that player directly, and the address bar follows as you browse (back/forward work).',
      'Web: the app fills the full window height and the side gutters got a subtle tinted backdrop instead of flat black.',
      'Compare card hover no longer snaps at the end of its lift (web).',
      'Sidebar: search instructions removed; the Ctrl+V paste shortcut sits in its own gold-tinted strip.'
    ]
  },
  {
    version: '0.0.9',
    date: '2026-07-12',
    changes: [
      'Compare scrolls all the way down again — the last card row is fully reachable.',
      'Compare card headers reorganized: role and group tags top-left, action buttons top-right, then the spec icon with the name and a "spec + class" description under it.',
      'Card hover reworked: no more shadow, just a clean visible lift.',
      'Guardian druids are "Bear", Balance druids are "Boomy".',
      'Profile header: the realm and action icons now sit on the true middle of the name.'
    ]
  },
  {
    version: '0.0.8',
    date: '2026-07-12',
    changes: [
      'The whole app is 15% bigger — no more squinting at 1440p. The Electron window opens larger to match.',
      'Refresh (↻) now visibly reloads: every section drops to its loading state while fresh data streams in, so there is never any doubt it is working.',
      'Compare cards are fully clickable (anywhere on the card opens the profile) and lift smoothly on hover with a visible glow.',
      'Switching "Group by role" no longer makes cards flash back to loading.',
      'Spec names on cards are abbreviated (Aug, Dev, Ret, Resto, …) instead of being cut off mid-word.',
      'Profile stat tiles are role-aware: healers no longer get an interrupts tile, and Augmentation/Devourer players see their signature stat (Ebon Might uptime / Stars per Meta) there instead.',
      'Snappier navigation: profile and compare views share cached data properly, so revisiting a recently viewed player no longer refetches everything.',
      'Player header cleaned up: action icons sit in a tidy aligned cluster with even spacing, external links got their own group, and the redundant region tag is gone.',
      'Hover tooltips ("?") always appear on top of nearby content instead of sliding behind it.',
      'Role group counts in Compare are actually readable now, and the Ctrl+V hint became a gold badge.'
    ]
  },
  {
    version: '0.0.7',
    date: '2026-07-12',
    changes: [
      'Compare cards show a spec icon next to the name — two warlocks are finally tellable apart.',
      'LFG pastes now keep premade groups together: players who queued as a party share a colored "stack" chip, stay side by side, and the group is ranked by its average recommendation.',
      'Compare cards are always sorted best-first, with or without role grouping.',
      'The "Group by role" switch no longer reloads any data (it just reorders), is always visible, and remembers its setting.',
      'Card headers reworked: icons aligned, no more collisions between the role tag and the blacklist button on narrow cards.',
      'Loading compare cards shimmer in the role\'s color instead of gray; role section headers are bigger.',
      'Sidebar: favorites always show their star (recents reveal one on hover, in place of the realm name), lists show placeholders while loading instead of popping in, and a small Ctrl+V hint under the search explains LFG pastes.',
      'Compare cards fetch slightly less data — the outage-banner check is profile-only now.'
    ]
  },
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
