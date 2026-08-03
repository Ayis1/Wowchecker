# Deplete (deplete.info, formerly Wowchecker) — Claude context

OP.GG-style WoW Mythic+ scouting app ("Don't get depleted"). Electron 43 + React 19 + TS +
Tailwind v4 (electron-vite 5, Recharts, TanStack Query, node:sqlite, tesseract.js).
Font: Lexend only. Companion addon lives in-repo at addon/DepleteLookup.

## Workflow with the user

- **TASKS.md** is the backlog. When the user says "work on the tasks" (or names one),
  read TASKS.md, do the top unchecked item(s), check them off, and add a line to the
  session log below. Ask only if a task is genuinely ambiguous.
- Keep this file lean; append one short bullet per work session to the log.
- **Changelog (user-facing)**: every session that changes app behavior must add
  ONE entry on top of `src/shared/changelog.ts` — bump the patch version
  (0.0.5 → 0.0.6 → …), date it, and write short bullets a USER understands
  (features/fixes, not internals). Keep `package.json` "version" equal to
  `CHANGELOG[0].version`. Docs/backlog-only sessions don't bump.
- A Stop hook (.claude/settings.json) blocks ending the session while src/scripts/tests/
  package.json are newer than CLAUDE.md — append the session-log bullet LAST so the
  check passes. Sessions without code changes are exempt.
- Don't commit unless asked.

## Hard-won facts (don't re-derive)

- Pins: vite ^7 + @vitejs/plugin-react ^5 (electron-vite 5 rejects Vite 8). No MSVC on
  this machine → never add native modules; SQLite is `node:sqlite` (DatabaseSync).
- WCL GraphQL: `zoneRankings` takes `CharacterPageRankingMetricType`,
  `encounterRankings` takes `CharacterRankingMetricType`. Zone IDs are discovered at
  runtime (latest M+ / raid), never hardcoded.
- WCL M+ parses: `byBracket: true` = percentile among players at the SAME key level —
  this is what the WCL character page shows per dungeon (verified 8/8 exact vs char
  109308183). Default (false) is the overall percentile across all levels. Ranks also
  carry `report{code,fightID}` for deep links.
- WCL rankings outages are REAL and multi-hour: the v2 API returns null rankings for
  every character (no GraphQL error) while reports keep working and the website shows
  the data. App detects it as "logged key runs exist but timeline empty" (wclDegraded
  banner); empties cache only 5 min; ↻ force-refresh never deletes rows (armor keeps
  old data). Diagnose with `npx tsx probe.tmp.ts 9` before suspecting app code.
- Blizzard API: Bearer header only (query-param tokens rejected). No character-search
  API — typeahead uses raider.io `GET /api/search?term=` (undocumented but public).
- Reliability stats are computed over raider.io's *visible* runs and must stay labeled
  that way; full key history is not available from any API — never fabricate.
- Dev loop: `npm run dev` (has `--watch` for main-process reload). CDP on :9222;
  `npx tsx scripts/shot.ts out.png "<js>" <waitMs>` screenshots/drives the app;
  `#eu/realm-slug/name` hash deep-links a profile. Test chars: fazo @ twisting-nether,
  qldurtms @ kazzak. Verify: `npm run typecheck && npm test`, live: `npm run smoke`.
- Secrets in `.env` (gitignored), main process only.

## Session log (newest first)

- **2026-08-03 (58)**: PROD DEPLOY FIX (user deleted the Render disk → boot
  crashed `EACCES mkdir '/var/data'`). render.yaml is Blueprint-managed and
  still declared the `disk:` + `DATA_DIR=/var/data`, so the server tried to
  create the now-gone mount and exited 1 in a restart loop. Removed the disk
  block and the DATA_DIR envVar → DATA_DIR now defaults to the ephemeral
  `.webdata` dir (data does NOT persist across deploys — noted at top of
  render.yaml + how to re-add a disk). ALSO hardened src/server/index.ts:
  new ensureDataDir() wraps the mkdir — an unwritable/stale DATA_DIR
  (EACCES/ENOENT) now warns and falls back to `.webdata` instead of hard-
  crashing the boot (a dashboard-set DATA_DIR env can't be cleared by
  render.yaml alone, so the code guard is the real safety net). RESOLVED_DATA_DIR
  threaded through DB_FILE/LEGACY_DB/setOcrCacheDir. Verified: normal boot →
  .webdata; DATA_DIR=Z:/nonexistent → warns + falls back + still serves.
  No version bump (hosting/infra fix, not user-facing — per session-52
  precedent). Typecheck green. Needs push + redeploy to take effect.
- **2026-07-14 (57)**: Merge-conflict cleanup (parallel ranking-rework branch
  merged in; 4 doc/version files had markers) → renumbered its 0.0.15/0.0.16
  work as 0.0.20; 70 tests green. THEN scouting-table "off-centered numbers"
  BUG → 0.0.21. Root cause found by measuring header-label vs value right
  edges over CDP: every right-aligned value sat exactly 16px right of its
  header LABEL because SortTh's trailing sort chevron (h-3 w-3 + gap-1 = 16px)
  took the rightmost slot under justify-end, shoving the label left of the
  column edge while the value hugged it. FIX in ui.tsx SortTh: for
  align='right', render the chevron BEFORE the label (label stays flush with
  the column right edge = aligned with the values). Left/center unchanged.
  Verified: deltaOffset 16→0 on all 7 numeric columns, live screenshot clean.
  Measurement gotcha: measure the header TEXT node's rect (TreeWalker+Range),
  not the w-full button box — the button spans the whole column so it always
  looks aligned. FOLLOW-UP (same 0.0.21): DPS column still read "off" — auto
  table-layout sized columns by HEADER length, starving DPS/HPS (3-char
  header, WIDEST values ~"265.4K") to ~60px while short-value long-header
  columns ballooned to 150px. Fix: both MythicPlusTab tables → `table-fixed`
  + `<colgroup>` (Dungeon col unsized = absorbs remainder; numeric cols fixed
  px). Even, intentional grid; min-w bumped (scouting 940, recent 720) so
  headers fit at the scroll floor; dungeon cell truncates. Verified live.
  Also (0.0.21): PlayerHeader class tint given "more gas" — opacity 0.13 →
  0.24 (user later widened radial to 200%/200%). AND name-row vertical
  alignment: REMOVED the h1 `translate-y-[2px]` — measuring ink centers over
  CDP showed the nudge had pushed the name ~2px BELOW its flex-centered realm/
  icons (realm 142.9 / icons 143.6 / name-ink 145.2). Without it all three
  land within 0.7px (name 143.2 / realm 142.9 / icons 143.6) so realm+icons
  sit on the name's optical middle. Lesson: don't translate one flex child to
  "optically center" it — it desyncs from its siblings; trust items-center
  (leading-none box-center ≈ ink-center within ~0.5px here). ALSO (0.0.21):
  the in-cell loading skeletons (deaths/interrupts/spec) were left-aligned in
  the now text-right cells because Skeleton is a block <div> (ignores
  text-align) → added `ml-auto` (block + definite width + margin-left:auto =
  flush right; verified via injected-DOM probe: skeleton right edge == cell
  right edge). The fightStats skeleton window is ~unnoticeable on cached data
  (30-day server fight cache) so it can't be caught live — proved it with a
  synthetic DOM measurement instead. ALSO (0.0.21): Compare import "cards fly
  all over" → the grid re-sorted on EVERY card's score settle. Fix =
  `useThrottled(meta, 2000)` driving the SCORE sort + crown (bestId/scores off
  the throttled copy); ROLE bucketing stays LIVE off `meta` (grouped/members),
  card content always live. TWO BUGS in the first attempt (both fixed): (1) the
  throttle hook held its timeout id in a REF cleared by a SEPARATE cleanup
  without nulling the ref → the `timer==null` guard stayed armed forever, so it
  never emitted and roles+scores froze at the initial empty state (everyone
  stuck under "Role unknown", scores never sorted). Rewrote it with a LOCAL
  timer id + the effect's OWN cleanup (deps [value,committed,ms]); fires at
  lastCommit+ms so commits are always ≥ms apart (trailing throttle).
  (2) throttling ROLES made grouping lag/stick — roles must bucket immediately
  (CardReporter already reports role as soon as the character loads). Verified
  live: grouped paste → Tanks/Healers/DPS correct in <2s; flat order-poll →
  appears at 0.4s, one sort at 2.0s, then stable. Removal edge: crown can lag
  ≤2s if you remove the current leader mid-import — acceptable, self-heals.
- **2026-07-13 (56)**: User feedback round → 0.0.19, live-verified (Electron +
  headless-Chrome mobile). Scouting table: Result badge → role-aware
  throughput (metrics.label + bestPoint.amount; tanks showed "Score" then —
  after the 53-B merge they're DPS); profile-table numerics right-aligned,
  @+N back to prefix. parseCharacterPaste in shared/lfg.ts: addon URL /
  region-path / Name-Realm paste → direct profile open; full unicode names
  (\p{L}{2,12}, unicode toLowerCase), percent-decoding try/catched, input-
  targeted pastes never hijacked, Cyrillic realm NAMES rejected (can't derive
  latin slugs). SearchBox = ONE bordered field w/ embedded bare RegionSelect
  + bare typeahead + KeyCaps (group-focus-within fades caps); header pill got
  the same embedded region. Tab-bar scrollbar: -bottom-px bars inside
  overflow-x-auto create a vertical scrollbar — bars at bottom-0 +
  overflow-y-hidden. Icons: ListChecks/Users, More iconless; import entry
  reframed to raider.io. Front page per NEW testimg.jpg (Arena.gg landing):
  left hero "Check M+ performance", PLAYER·CHECKED·RATING recents table w/
  portraits (RecentSearch.avatarUrl, old rows → initial tiles). Glass
  de-glossed. 69 tests + typecheck green.
- **2026-07-13 (55-B, parallel branch, merged after 56)**: Ranking volatility
  rework → shipped there as 0.0.16, renumbered 0.0.20 in the merge.
  Median Parse + Improvement Trend factors deleted (FACTORS/RankingInputs/
  weight keys — sliders + breakdown auto-follow; median/trend stay as DISPLAY
  stats in cards and summary prose). M+ Score floors at 2000 —
  ((s−2000)/2500)^2.5 — and drops to weight 15; parseBrackets 30 is top,
  consistency 25 second. Old defaults (incl. abandonRate) appended to
  LEGACY_DEFAULT_WEIGHT_SETS; stored set auto-upgraded. 66 tests green.
- **2026-07-13 (54-B, parallel branch)**: Backlog triage only — ranking
  volatility rework task added. No app code changed.
- **2026-07-13 (53-B, parallel branch)**: Tank parses fixed (user report:
  Brewmaster/Guardian numbers wrong). roleMetrics had sent tank M+ timelines
  through metric=playerscore since day one — that ranks the KEY (score vs
  same-level keys), not the player, and never matched the WCL page. KEY
  FACTS: the WCL char page's M+ zone defaultmetric is points_and_damage (its
  parse column = the DAMAGE percentile; tanks parse on dps among same-spec
  tanks — verified via tankprobe.tmp.ts on a live Guardian: +18 dps=86 vs
  playerscore=20). Tanks now use dps; 'playerscore' removed from WclMetric.
  Live-verified 8/8 exact vs byBracket dps API values on Andymeow-Tarren-
  Mill. NOTE: WCL blocks HTML scraping ("Use the API instead", signed XHR
  URLs + 403) — ground-truth via the GraphQL API + the page's inline JS
  config, never the rendered HTML.
- **2026-07-13 (55)**: All 9 backlog tasks → 0.0.18, live-verified (Electron
  desktop + headless-Chrome mobile web). ROOT CAUSE of the invisible desktop
  logo: duplicated svg gradient id — url(#id) resolves to the FIRST match in
  the document, and that instance lived in the display:none sidebar on ≥lg
  → DepleteMark now generates a unique id per instance (useId). Consolidation
  (the audit): Brand in Logo.tsx, SearchBox/RegionSelect/KeyCaps in
  SearchBox.tsx (sidebar + frontpage render the SAME search control),
  VIEW_LINKS table in nav.tsx feeds header dropdowns/sidebar nav/home
  shortcuts/footer links, modals single-instance in App (Sidebar takes
  onLogin/onChangelog). Header: LFG Tools (Paste-LFG item removed → CTRL+V
  tip box under the frontpage search), Downloads in More, Settings cog by
  Sign in, icons on top-level items, RegionSelect in the bar. Frontpage:
  "Recently checked" beside search, changelog gone. `.app-backdrop` washes
  on <main> (scroll-container backgrounds don't scroll with content — free
  fixed-glow effect). Breakpoint strategy documented in App.tsx (≥lg site
  chrome / <lg app chrome). 65 tests + typecheck green.
- **2026-07-13 (54)**: Backlog triage only — 9 user tasks added to TASKS.md:
  brand icon invisible on desktop header/footer (suspect: duplicate
  `deplete-gold` gradient id resolving to the display:none sidebar's def),
  Ctrl+F cap consistency (+ missing in header pill, hint absent on frontpage
  search), region select for header+frontpage search, Tools → "LFG Tools"
  (drop Paste-LFG item → Ctrl+V tip box under frontpage search), Downloads
  into More + Settings out as a cog beside Sign in, icons on top-level nav
  items, recents panel beside search retitled "Recently checked" + changelog
  off the frontpage, background ideas vs black-on-black, and a full frontend
  structure audit to unify the 3× chrome (AppHeader/top bar/sidebar) into
  shared single-path components. No app code changed.
- **2026-07-13 (53)**: Header v2 + site-ification → 0.0.17. Arena.gg-style
  header (design source: ../../arenagg/ui-toolkit Header component): full-width
  floating glass bar, fold-out panels (Tools w/ CTRL+V item, More w/ changelog/
  Settings/Discord; grid-rows animation, outside-MOUSEDOWN close — .click() in
  tests won't close it). Footer.tsx on every view; all views share the
  `max-w-6xl px-6` container (views use py-* only now); profile = rounded card,
  panels flow (no inner scroll). PlayerHeader: scores are shrink-0 INSIDE the
  non-wrapping name row (name truncate + min-w-14 floor — without the floor it
  collapses to 0), phone: big avatar → small avatar in meta row, labels → Rec/
  M+. KEY FIX: hidden HoverTips (absolute w-72 opacity-0) widened main's
  scroll area once panels stopped clipping → overflow-x-hidden on <main>
  (wide tables/tabs have their own overflow-x-auto). Scoutbook → Watchlist.
  GOTCHA reconfirmed the hard way: NEVER Emulation-override the user's
  Electron window (sticks until app restart, restarted dev twice) — use
  headless Chrome + the web build for viewport testing. probe pattern:
  compare rect.right/1.15 (zoom!) vs main edge to find h-overflow sources.
  65 tests + typecheck green.
- **2026-07-13 (52)**: User follow-up → 0.0.16: desktop = glass header on
  EVERY view (new AppHeader.tsx as first child of <main>: active nav, search
  pill → SearchModal, Sign in); sidebar is now max-lg-only (lg:hidden always,
  desktopHidden prop removed); Electron min window 1265×800 → 420×620 so a
  real resize crosses the lg breakpoint into the compact layout. Live-verified
  profile/compare/narrow. GOTCHA: Emulation.setDeviceMetricsOverride on the
  Electron window STICKS after the CDP session closes and
  clearDeviceMetricsOverride from a new session does NOT undo it — the only
  reliable reset is restarting Electron (respshot.mjs must clear on the SAME
  connection). Browser.getWindowForTarget/setWindowBounds are unsupported in
  Electron's CDP — physical resize can't be driven remotely. 65 tests +
  typecheck green.
- **2026-07-13 (51)**: All 11 backlog tasks cleared → 0.0.15, live-verified
  (Electron CDP + headless Chrome on the web build). Tagline → "Know before
  you invite"; Players → Scoutbook (recents dropped — favorites/blacklist/
  reviews only); 'meh' review verdict (yellow, neutral in verdict sort; store
  summaries grew a meh count). Landing ≥lg: sidebar hidden via new
  Sidebar `desktopHidden` prop, floating `.glass` header (sticky wrapper w/
  pt-4 gap + pointer-events-none so clicks pass through the gutters),
  centered hero, ONE what's-new entry (ChangelogModal + LoginModal now
  exported from Sidebar; App owns loginOpen for the mobile top bar's gold
  Sign in). Recents feed: global via the shared web DB already, 5s poll
  (web-only, gated on isWeb) + recent-in max-height keyframe; rows keyed
  `id@searchedAt` so re-searches remount+animate; useNewKeys does RENDER-time
  detection against an effect-updated snapshot (class must exist at mount or
  the row flashes; StrictMode-safe because Set adds are idempotent).
  TOOLING: `document.execCommand('insertText')` after .focus() DOES drive
  React textareas over CDP (no Input.dispatch needed, unlike the typeahead
  in session 22). Downloads = full-width rows. 65 tests + typecheck green.
- **2026-07-13 (50)**: Backlog triage only — 9 user tasks added to TASKS.md:
  new tagline (user hates "Don't get depleted"), desktop frontpage
  reimagining, floating liquid-glass sticky header per testimg.jpg (Arena.gg
  style, large screens), single "What's new" entry, Recently-searched from
  ALL visitors w/ smooth live insert (needs server poll/push — none exists),
  mobile login → top, Players view rename + drop recents, "meh" middle
  review verdict, Downloads → full-width rows. No app code changed.

- **2026-07-13 (52)**: PROD BUG FIX (user screenshot: NS_ERROR_REDIRECT_LOOP
  between deplete.info and www.deplete.info) — Render's edge redirects the
  non-primary custom domain to the primary (apex → www here) BEFORE the app
  sees the request, while CANONICAL_HOST 301'd www → apex: infinite loop.
  Server now strips a leading "www." from both sides before comparing, so
  both variants serve and ONLY foreign hosts (old onrender.com) redirect —
  NEVER canonicalize www/apex at app level on Render. Verified: www + apex
  200, onrender 301 w/ path+query, localhost exempt. No version bump (fixes
  the 0.0.14 redirect feature); DEPLOY.md documents the trap. Needs push +
  redeploy to take effect.

- **2026-07-13 (51)**: ENTIRE 46-task backlog cleared → 0.0.14 (rebrand,
  downloads, reviews, players overview, landing page, SEO/perf, footer),
  live-verified in Electron + web + headless. Key facts: (a) rebrand kept
  DATA — Electron migrates %APPDATA%/wowchecker → deplete/deplete.db, server
  renames in DATA_DIR; render.yaml service/disk names stay "wowchecker"
  (Blueprint rename = NEW service + EMPTY disk!), domain moves via dashboard
  custom domain + CANONICAL_HOST 301 (path+query preserved). (b) FLIP + rise
  clash: React reorders MOVE DOM nodes and moved nodes RESTART their CSS
  animations — cards replayed the entrance fade on every reorder (screenshots
  caught them at opacity 0, looked like a dropped card); FlipCard wrapper owns
  `rise` and sheds it after animationend. (c) NO Chrome on this machine — use
  headless EDGE (same flags); scratchpad drive.mjs drives CDP via Node 24's
  BUILT-IN WebSocket (no ws dep); --virtual-time-budget hangs on live-API
  pages, use --timeout=ms instead. (d) ../WowcheckerLookup addon was absent
  here → recreated in-repo (addon/DepleteLookup, untested in-game). (e) Perf:
  React.lazy split recharts (~900KB) into the TrendsTab chunk; fontsource
  latin+latin-ext subset imports drop the vietnamese faces; /avatar?u= proxy
  caches Blizzard renders 7d (allowlisted hosts only). (f) Reviews: comments
  gained a rating column (guarded ALTER TABLE), shift+click ban = review +
  blacklist in one action (onPosted callback). 65 tests + typecheck green.

- **2026-07-13 (50)**: Tooling config only — set `permissions.defaultMode:
  bypassPermissions` in the user-level ~/.claude/settings.json (global, not
  this repo). No app code changed; no version bump.

- **2026-07-13 (49)**: Sidebar search polish (no version bump — fixes the
  0.0.11 feature): placeholder → "Search…" (full text collided with the key
  caps in the 280px sidebar), "+" added between the Ctrl/F caps, input pr →
  78px. Live-verified. The Ctrl+F modal keeps the full "Search character…"
  placeholder — it has the width.
- **2026-07-13 (48)**: Attribution/disclaimer → 0.0.13, live-verified. Sidebar
  footer (under the version/changelog button) now carries the data credit
  (Warcraft Logs, Raider.IO, Blizzard API) and the Blizzard trademark +
  non-affiliation line in 8.5px muted text — persistent across every view,
  which beats a per-page footer in this layout. 64 tests + typecheck green.
- **2026-07-13 (47)**: Favicon + tab titles → 0.0.12, verified on the served
  web build (headless Chrome: title "Fazo · Twisting Nether — Wowchecker",
  favicon 200 image/svg+xml on a deep link). Gold-W SVG at
  src/renderer/public/favicon.svg; document.title effect in App keyed on
  mode/charKey/character. GOTCHA: vite rebases even ABSOLUTE public asset
  hrefs to the relative base, so deep links fetched /eu/realm/favicon.svg —
  server asset anchor extended to favicon.svg (same class of bug as the
  /assets/ anchor from session 44; any new public file needs the same
  treatment). 64 tests + typecheck green.
- **2026-07-13 (46)**: Ctrl+F quick search → 0.0.11, live-verified end to end
  (dispatch KeyboardEvent over CDP → modal + INPUT focused → Input.insertText
  "fazo" → Enter → profile opens, modal closes). New SearchModal.tsx
  (z-[70], top-anchored, favorites + recents rows), CharacterTypeahead grew
  an autoFocus prop, App owns the global keydown (Ctrl/Cmd+F preventDefault).
  Sidebar input shows Ctrl/F key-cap chips inside the field — pattern:
  wrapper `has-[input:focus]:[&>span]:opacity-0` fades hints while typing.
  64 tests + typecheck green.
- **2026-07-13 (45)**: Companion WoW addon created OUTSIDE this repo at
  ../WowcheckerLookup (WowcheckerLookup.toc + .lua), cloned from
  ../logslookup's battle-tested menu machinery: right-click in Group Finder
  applicants/search or party/raid/target unit frames → "Copy Wowchecker URL"
  → editbox popup (Ctrl+C, auto-close). URL = base/region/realm-slug/Name
  (name verbatim — the web app lowercases; slugs share WCL's realm
  convention incl. the pozzo override). Base defaults to the Render URL,
  persisted override via `/wchk url <base>`; `/wchk Name-Realm` manual
  lookup; `/wchkdbg` debug. CN region maps to us (no cn deployment). No app
  code changed.
- **2026-07-13 (44)**: All 4 tasks cleared → 0.0.10, verified in HEADLESS
  CHROME (new pattern: the web build can't be tested from Electron — preload
  injects window.api so isWeb goes false; instead `chrome --headless=new
  --remote-debugging-port=9333` + scratchpad webshot.mjs navigates/evaluates/
  screenshots; one-shot `--screenshot --virtual-time-budget` renders BEFORE
  React paints, don't use it). Web deep links: /region/realm/name +
  /realm/name (region from setting), pushState long form on select, popstate
  back/forward, hash links kept. KEY BUG FOUND: renderer builds with a
  RELATIVE asset base (file:// needs it) so deep paths fetched
  /eu/realm/assets/*.js → SPA fallback → blank white page; server now
  anchors any …/assets/x to the assets dir (server/index.ts serveStatic).
  Hover end-snap = compositor re-raster at transition end →
  will-change-transform. Sidebar: instructions deleted, Ctrl+V strip
  gold-tinted. Web frame: full-height (no py), border-x, .web-backdrop
  gradient gutters. Verified live: /eu/ravencrest/iari full profile
  (Devourer tiles: Stars/Meta replacing interrupts confirmed on web too).
  64 tests + typecheck green.
- **2026-07-13 (43)**: Backlog triage only — 4 user tasks added to TASKS.md:
  web URL-path deep links (/realm/charname + pushState, hash links stay);
  card hover end-snap fix (suspect composited-scale re-raster at transition
  end); sidebar cleanup (delete the search instructions paragraph, give the
  Ctrl+V row real separation); web frame = full viewport height (no
  vertical dead space) + non-black side background. No app code changed.
- **2026-07-12 (42)**: All 5 tasks cleared → 0.0.9, live-verified. KEY FACT
  (corrects session 40's comment): CSS zoom does NOT divide viewport units —
  h-screen under `:root{zoom:1.15}` rendered the shell 1174px tall in a
  1021px window (bottom 15% cut off = the "can't scroll to bottom" bug).
  Fix pattern: `--app-zoom` var + `.h-app`/`.h-app-dvh` =
  calc(100vh/var(--app-zoom)) on the Electron/web shells; verified
  mainBottom == innerHeight and last card fully visible at max scroll.
  Hover v3: shadow gone, scale 1.025 + -translate-y-1 over 500ms expo-out.
  Card header v3: chips top-left ↔ actions top-right, then spec icon + name
  w/ "{abbrev} {class}" subtext. Guardian→Bear, Balance→Boomy. Profile name
  nudged +2px (leading-none cap glyphs sit above box center; realm/icons
  read low otherwise). 64 tests + typecheck green.
- **2026-07-12 (41)**: Backlog triage only — 5 user tasks added to TASKS.md:
  Compare can't scroll to the true bottom (suspect zoom vs scroller height);
  card hover round 3 (DROP the shadow, make the scale visibly animate);
  card header v3 (chips top-left + actions top-right in one row, then spec
  icon + name with spec/class as subtext); Guardian abbrev → "Bear" + review
  the rest against community terms; profile header realm+icons must center
  on the name's midline. No app code changed.
- **2026-07-12 (40)**: Polish round on 0.0.8 (8 fixes, all live-verified) +
  one real bug hunt. THE BUG: group-by-role toggle flashed settled cards to
  skeletons — NOT a remount (DOM node identity + character query survive);
  WCL-ERRORED fightStats queries (retry:false, no data) get reset to
  pending+fetching by the toggle's observer churn → settling flips true.
  FIX: `retryOnMount: false` on fightStats/timeline/reports — errored WCL
  queries stay settled; ↻/invalidation still heals them. Debug pattern that
  cracked it: dev-only `window.__qc = queryClient` in main.tsx + CDP dumps of
  q.state.status/fetchStatus before/after toggle ("ei"→"pf" = reset). Also:
  WCL rate limit hit mid-test (even wcl:rateLimit 429'd); swapped .env to the
  alternate WCL creds per user instruction — still limited ⇒ WCL throttles
  per-IP on bursts, only time heals; server cache kept profiles usable.
  UI fixes: tooltip-behind-content solved app-wide with
  `.rise:has(.group\/help:hover){z-index:45}` (rise = stacking context, the
  hovered container must outrank later siblings); hover shadow needs a LIGHT
  component on this black bg (white glow + 300ms ease-out); Ctrl+V strip =
  own bordered row; header region dropped + divider gaps equalized (-5px
  cluster margin cancels icon-box padding); card meta = "TANK S1 Guard" (no
  realm). 64 tests + typecheck green.
- **2026-07-12 (39)**: Cleared all 11 backlog tasks (10 + README added
  mid-session) → 0.0.8, live-verified. KEY DECISIONS: global 15% size-up =
  `:root { zoom: 1.15 }` in main.css (CSS zoom scales px AND rem uniformly
  like browser zoom, vh/dvh still viewport-true so h-screen never overflows;
  a rem bump would've missed the arbitrary-px utilities) + Electron window
  1700×1060/min 1265×800. Cache audit: keys already shared via useAnalysis —
  fixed the real waste: per-query staleTimes now mirror server TTLs (char
  30m, rio/reports 15m, timeline 30m, fightStats 24h) + gcTime 60m; verified
  card→profile = instant, zero refetches. ↻ refresh switched invalidate→
  resetQueries(playerId predicate) = real skeletons everywhere player-keyed
  ("COMPUTING…" at 250ms, recovered ~1s; non-player keys untouched).
  SPEC_ABBREV all 36 specs in shared/wow.ts (≤6 chars, tested); card meta =
  "abbrev · realm" (class dropped — icon+color carry it) and chips/meta moved
  to a full-width row UNDER the name (in-column they collided with controls
  on stack cards). M+ third tile: specDef.colored → signature stat, healer →
  none (grid-cols-3), else interrupts. Whole card clickable + hover scale
  1.02/shadow; IconButton auto-stopPropagation when it has a handler.
  Header: divider + uniform 26px action boxes; links get own divider. Gold
  CTRL+V badge. README rewritten user-facing. GOTCHA: nav buttons are
  CSS-uppercased — match textContent case-insensitively when driving via
  CDP. New scratchpad hover.mjs (Input.dispatchMouseEvent) verifies :hover
  styles headlessly. 64 tests + typecheck green.
- **2026-07-12 (38)**: Backlog triage only — 10 user tasks added to TASKS.md:
  global 15% UI size-up (Electron + web, px→rem), cross-view cache-reuse
  audit (profile↔card must share fresh data), ↻ refresh = real skeleton
  loading state, spec-name abbreviations on cards (full spec map), role-aware
  headline cards (healers lose interrupts; Aug/Dev show their signature stat
  instead), fully-clickable compare cards, card hover scale+shadow, bigger
  grouped-view counts, Ctrl+V hint as gold badge (shorter text), profile
  header redesign (exploratory — user has no exact spec). No app code changed.
- **2026-07-12 (37)**: Cleared all 12 backlog tasks → 0.0.7, all live-verified.
  KEY PATTERN: Compare renders BOTH modes into one flex container (grouped
  headers are basis-full rows) so toggling group-by-role only reorders keyed
  siblings — no remount, no refetch (proved via DOM node identity across the
  flip; the skeletons users saw after toggling were actually the pre-existing
  fightStats re-key bounce when rio lands after the timeline). Cards sort
  best-first in both modes via shared/compareOrder.ts (stacks = units ranked
  by member-average). LFG parser keeps premade parties (nested array ≥2 →
  stacks map, ordinals offset across pastes); S{n} chips w/ cycling tones;
  cross-role stacks split but share the chip. Spec icons: runtime-discovered
  Blizzard spec index + media (channel blizzard:specIcon, 30d cache,
  render.worldofwarcraft.com already in CSP). useAnalysis({lean:true}) on
  cards skips only reports30 (banner-only feed) — audit found nothing else
  cuttable without losing displayed stats. Card header: IconButton (24px
  boxes, all icons h-3.5) kills the ban/✕ misalignment; blacklist badge → red
  ban icon + border. Role-hued skeleton variants in main.css. Sidebar: rows
  items-center; favorites star always-on, recents star crossfades OVER the
  realm name (no reserved gutter); 3 skeleton rows while lists load (web
  pop-in); Ctrl+V kbd hint under search. Group-by-role persists in
  localStorage (NOT the DB — web DB is shared across visitors). GOTCHA:
  multi-line JS through `shot.ts "$JS"` breaks (SyntaxError) — keep driving
  expressions single-line; read eval results back via document.title + CDP
  /json. 61 tests + typecheck green.
- **2026-07-12 (36)**: Render persistence root-caused + backlog triage, no app
  code. DB wiped on deploy because the service is BLUEPRINT MANAGED — dashboard
  disk/env alone don't stick; render.yaml now carries plan:starter + disk
  (/var/data) + DATA_DIR envVar as source of truth (DEPLOY.md updated with the
  Shell verification steps). Verified via live /api/invoke favorites probe:
  wrote a test favorite, gone after user's deploy → DB was on ephemeral FS.
  After the user pushed the yaml, VERIFIED end to end: favorites survived a
  service restart; test entry cleaned up. Persistence is done.
  12 compare/UI tasks added to TASKS.md (toggle no-refetch + persistence,
  score sort when ungrouped, LFG premade stacks w/ avg-score ordering, lean
  card-fetch path, spec icons, card header rework, tinted skeletons, sidebar
  star redesign, Ctrl+V hint).
- **2026-07-12 (35)**: Abandoned-runs UNDELETED as WIP, disabled behind
  `ABANDONED_RUNS_ENABLED` in NEW src/shared/flags.ts — one flag re-enables
  fetch + factor + slider + UI. Restored from HEAD via `git show`: abandon.ts,
  AbandonedRunsCard, getKeyRuns section, channel, api, useKeyRuns (gated
  `enabled: flag && !!key` → zero WCL cost while off). abandonRate back in
  RankingWeights/DEFAULT_WEIGHTS (inert in storage); factor joins FACTORS via
  spread-ternary; KEY CHANGE: Settings weights editor iterates FACTOR_LABELS
  (from FACTORS) instead of DEFAULT_WEIGHTS keys, so flag-disabled factors
  render no orphan slider — keep it that way. Legacy weight list gained the
  0.0.6 no-abandonRate set. wclDegraded stays on reports30 (cheaper than the
  scan even when the flag turns on). No changelog bump (UI + requests
  unchanged; verified live: 4 tiles, 10 sliders — remember location.reload()
  after shared/ edits or tab bodies render blank). 54 tests + typecheck green
  incl. a flag-aware gating test that survives the flip.
- **2026-07-12 (34)**: Cleared all 5 session-33 tasks, live-verified, → 0.0.6.
  Abandoned-runs feature DELETED end to end (UI stat/card/row, abandonRate
  factor + weight key, summary line, keyRuns fetch, main-process scan —
  ~24 WCL pts/profile saved; code recoverable at commit 1f011db, docs note
  added). wclDegraded now = M+ reports in the cheap reports30 list + empty
  timeline (reports30 already rode along on every profile open). Compare:
  ScoreReporter → CardReporter reporting {score, role}; "Group by role"
  toggle renders Tanks/Healers/DPS/unknown sections (score-desc within,
  premades split up — parser flattens parties anyway); always-on role tint =
  gradient over bg-ink-850 (background-image stacks on background-color);
  skeleton cards mirror the loaded layout incl. real name/role once character
  resolves. LFG overlay → status line below the cards (App passes lfgBusy to
  CompareView; overlay wrapper div removed). Drove the paste flow via
  `new ClipboardEvent('paste',{clipboardData:new DataTransfer()})` over CDP —
  works headlessly. node_modules was missing lucide-react (fresh env?) —
  `npm install` before suspecting code. 51 tests + typecheck green.
- **2026-07-12 (33)**: Backlog triage only — 5 user tasks added to TASKS.md:
  disable abandon logs; LFG import overlay → message below the cards; Compare
  role-sort toggle (role group headlines, score order within groups, premades
  broken up or under a "Stacks" headline — dealer's choice); always-on
  role-based card tint; compare-card skeletons matching the real loaded
  layout. No app code changed.
- **2026-07-12 (32)**: Changelog accordions (latest open + CURRENT badge,
  older folded w/ change counts); 0.0.1–0.0.4 backfilled from git history as
  user-facing bullets (initial → comments/OCR → outage armor/refresh →
  ranking rework); logo back to the W tile with faint glow (user disliked the
  swords + heavy glow). Follow-up polish: modal 560→760px, entry gap → mb-6,
  accordion borders removed, hover transitions → duration-300, open/close
  animated via the grid-rows-[0fr→1fr] trick (animates both ways, no height
  measuring — reusable pattern). 54 tests + typecheck green.
- **2026-07-12 (31)**: Changelog shipped: src/shared/changelog.ts (CHANGELOG
  newest-first + APP_VERSION), sidebar footer button → modal, package.json →
  0.0.5, maintenance rule added to the Workflow section above (bump patch +
  add user-facing entry every behavior-changing session; keep package.json in
  sync). v0.0.5 entry covers today's batch. Live-verified. 54 tests green.
- **2026-07-12 (30)**: LFG paste parses QUEUE only (group = paster's own party;
  group-only paste → null; tests updated, 54 total). Compare cards: role badge
  inline beside the name; new spec-metric stats row (specMetric.display colored
  by parseColorText(normalized), shown only when specDef.colored — activity
  stays off cards). Live-verified: 3-card paste with group member excluded,
  "Stars / Meta 4.4" + "Ebon Might 88%" rows rendering. Typecheck green.
- **2026-07-12 (29)**: Compare role chips (c.role tank/healer/dps color-coded);
  LFG overlay moved OUT of the scrolling <main> into a relative wrapper
  (absolute inset-0 inside a scroller only covers the first viewport — anchor
  overlays to a non-scrolling parent); spec-metric cells use
  parseColorText(def.normalize(v)) with a per-def `colored` flag (stars top
  4.5, EM top 90%, activity uncolored). All live-verified incl. overlay while
  scrolled. 53 tests + typecheck green.
- **2026-07-12 (28)**: Post-icons polish, all live-verified. KEY FACT: Tailwind
  v4 does NOT give <button> a pointer cursor — global rule added in main.css
  (button:not(:disabled), [role=button], a). Header name row → items-center
  (baseline+translate hacks removed). ↻ "looked broken": useIsFetching hits 0
  in the invalidate→refetch gap so the manual spinner died instantly — fixed
  with a 1.5s grace window in useRefreshCharacter (refresh itself always
  worked). Table ExternalLink icons → fixed w-4 gutter before dungeon names
  (column-aligned). Comments Post under the textarea. Sidebar logo → lucide
  Swords in the gold tile. 53 tests + typecheck green.
- **2026-07-12 (27)**: Cleared all 7 backlog tasks, all live-verified. Icons →
  lucide-react everywhere (emoji gone). LFG paste: shared/lfg.ts parser (split
  "{count}-{Name}-{realm-slug}" on first two dashes; nested arrays = parties),
  App-level paste listener + "Importing N players" overlay keyed off
  useIsFetching (2.5s min, 60s cap); compare 6-card cap removed (11 verified).
  Spec Metric: parseFightExtras in warcraftlogs.ts pulls Casts/Buffs/fights per
  peak fight (cache fightStats5) — LIVE FACTS: Casts entries are per-player
  with total/activeTime but abilities CAPPED AT TOP-5; Buffs data.auras are
  group-wide unions with totalUptime/totalUses; "Void Metamorphosis" appears
  twice — real meta windows = same-named aura with LONGEST avg duration/use;
  Ebon Might union ≈ the Aug's own uptime. specMetric.ts maps Augmentation→EM%
  (50→0/90→100), Devourer→stars per meta (2→0/5→100), rest→active-time share
  (75→0/93→100); factor weight 8; adaptive table column. DB reset channel
  app:db:reset + countdown confirm; DATA_DIR env for Render paid-disk
  persistence. GOTCHA: same-value location.hash writes fire no hashchange —
  bounce through '#x' when driving deep links via CDP. 53 tests + typecheck
  green.
- **2026-07-12 (26)**: Backlog triage only — 7 user tasks added to TASKS.md:
  real icon package replacing all emoji glyphs; global Ctrl+V of raider.io
  LFG-export JSON → compare cards (format "{count}-{Name}-{realm-slug}",
  nested arrays = parties, loading screen for big imports); remove Compare's
  6-card cap; Import-page hint for the paste flow; per-spec defining-stat
  table column (Aug: Ebon Might uptime, Devourer: stars/meta, research the
  rest) feeding Statistics with per-spec curves; Render SQLite persistence
  across redeploys; Settings full-DB reset with 5s-countdown confirm.
  No app code changed.
- **2026-07-12 (25)**: Render deploy prep (user's InfinityFree site can't run
  Node). render.yaml (free plan; NODE_VERSION 24.4.1 — node:sqlite needs 23+;
  ELECTRON_SKIP_BINARY_DOWNLOAD=1 since the web build never launches Electron;
  npm ci --include=dev because Render sets NODE_ENV=production which would
  skip tsx/electron-vite; HOST=0.0.0.0; 4 secrets sync:false), engines>=23,
  DEPLOY.md. Verified the exact Render pipeline locally (build + HOST/PORT
  env serve → static 200, /api/invoke OK). Repo still has NO remote — user
  must create GitHub repo + push, then Blueprint-deploy. 44 tests green.
- **2026-07-10 (24)**: Docs only — audited the abandoned-runs pipeline end to
  end and wrote docs/abandoned-runs.md (current flow, measured 26-pt keyRuns
  cost, 5 limitations incl. same-dungeon-same-level merge undercounting
  abandons, ranked improvements: per-report immutable cache → deeper scan →
  persistent accumulation → duplicate-key splitting). No app code changed.
- **2026-07-09 (23)**: Ranking round 4 — two systemic bugs: (a) peak metrics
  anchored on max LOGGED key per dungeon, so one junk depleted log poisoned
  Best Avg Parse/brackets/deaths (Andymeow: 7×100+one 0 = 87.5 while the table
  showed 100s) → peakBestParses(points, rio bestRuns) anchors on the rio
  best-run level like the scouting table, one best parse per dungeon, and
  bestParseAvg/bracketMix/fight sample all reuse it; (b) consistency-as-stddev
  is sampling-biased against volume loggers (Speculation, 202 fights, 7-orange
  brackets → consistency 0 + STREAKY tag) → replaced with share of near-peak
  parses ≥ blue, tags moved too. Scores now: Andymeow 89, Speculation 84,
  Iari 78, Augstaticlol 41. LESSON: any "spread" metric over logs punishes
  people who log more — always normalize by share, not deviation.
  44 tests + typecheck green.
- **2026-07-09 (22)**: Compare dropdown-behind-cards fixed (rise animation ⇒
  stacking context ⇒ later siblings paint over z-30 dropdowns — give the OWNING
  card `relative z-20`; same trap exists anywhere a dropdown lives inside a
  `rise` container). ScoreRange setting removed entirely; M+ Score = fixed
  (s/4500)^2.5 top-heavy curve; consistency ±5-grace curve; brackets green 25.
  Live: Fazo 69 / Iari 68 / Augstaticlol 40, elite math reaches ~95.
  TOOLING: scratchpad type.mjs (CDP Input.dispatchMouseEvent + insertText) —
  React ignores synthetic .value writes even with the native setter here;
  real CDP input events are the reliable way to drive the typeahead.
  44 tests + typecheck green.
- **2026-07-09 (21)**: Ranking volatility rework: peakConsistency (stddev of
  parses ≥ peak−2 per dungeon, pooled, min 5) replaces whole-timeline stddev in
  the consistency factor; curves sharpened (brackets 0/30/55/80/100, deaths
  ×30, median ^1.6); defaults → core four (30 score / 25 brackets / 20
  consistency / 15 deaths, rest 2–5). User's stored 25/30 set added to legacy
  list so it auto-upgraded. Statistics rows → "N% of weight · value/100 ·
  +pts", contribution-sorted. @+N back to suffix (number leads the left edge).
  Live spread check: Fazo 71, Qldurtms 67 (4353 rio but 47% abandons) — was
  everyone-80ish. Gotcha: Tailwind arbitrary classes (text-[34px]) are NOT
  valid querySelector selectors from CDP — match on innerText instead.
  45 tests + typecheck green.
- **2026-07-09 (20)**: UI feedback round, all live-verified: weights defaults
  consistency/brackets → 25/25 (legacy list extended; NOTE the user's stored
  set was already hand-customized — brackets 30 — so the legacy upgrade
  correctly skipped it and I patched consistency→25 in place via
  app:weights:set over CDP, keeping their 30); numeric table columns LEFT-align
  under headers (SortTh default align flipped to left + sed text-right→text-left
  across the three tab tables); link icons borderless 18px, RIO favicon is
  solid black → `brightness-0 invert`; header wrap now max-lg only; Trends
  dungeon chips use rio short_name abbreviations (map built from visibleRuns,
  initials fallback, title=full name). 45 tests + typecheck green.
- **2026-07-09 (19)**: User-reported regression from session 18 fixed: headers
  duplicated infinitely on character switch. Cause: PlayerHeader and the tab
  panels div were SIBLINGS keyed with the identical player-id string — React
  requires sibling keys to be unique, and duplicates corrupt reconciliation
  (elements accumulate instead of replacing). Fixed with hdr:/panels: prefixes;
  verified live (3 switches → 1 header, 1 nav in DOM). LESSON: when keying
  multiple elements by the same entity id, always prefix per slot.
- **2026-07-09 (18)**: Cleared the whole 12-task backlog (user additions +
  amendments). Highlights: Peak Parse Brackets ranking factor (peakBracketProfile
  in shared/analysis/dungeons.ts; grey0/green40/blue60/purple75/orange100,
  min 5 peak-key parses, weight 10 — weights merge auto-adds the key); tab-bar
  hover bar + player-keyed header/panels (rise replays on switch); @+N as
  prefix + full-cell sort hitboxes + bigger table numbers; click-to-copy name;
  REAL external-link favicons (Google's favicon service is UNREACHABLE from
  this network — use each site's own icon URL, curl-verify, CSP img-src
  allowlist in src/renderer/index.html, onError→text-chip fallback); rolling
  "computing…" recommendation; Trends dungeon filter; Import ✕-rows excluded
  from Rank; sidebar ☰ overlay <1024px + responsive StatRowSkeleton (.stat-skel
  in main.css). Viewport testing via scratchpad respshot.mjs (CDP
  Emulation.setDeviceMetricsOverride works on the Electron window regardless of
  its min-width — 390×844 verified). 45 tests + typecheck green.
- **2026-07-09 (17)**: Two user tasks, done + live-verified: M+ headline cards
  (Highest Timed → Best Avg Parse, Avg Key Level → Avg Deaths right of it;
  bestKeyFights exposed from useAnalysis; per-card skeletons tied to their own
  query) and numbers-first weights editor (click row → inline slider, one open
  at a time). Gotcha: a zombie electron.exe can hold :9222 so the next dev run
  starts WITHOUT CDP ("Cannot start http server for devtools" in the log) —
  taskkill electron.exe before `npm run dev` when shots fail with ECONNREFUSED.
  44 tests + typecheck green.
- **2026-07-09 (16)**: Verification + re-audit of session 15. All verified live:
  web build (127.0.0.1 bind, new channels, fresh-DB weights = new defaults),
  manual-only ↻ spin, Compare card layout + crown migration on 3 cards, real
  deaths/kicks values. Re-audited preload/main.tsx (clean; StrictMode double-
  effects are idempotent). TOOLING: shot.ts now prints JS evaluation errors —
  page-scope `const` from an earlier evaluate persists in the CDP context, so
  redeclaring silently no-ops the whole expression (use window.x or bare
  expressions when driving the app). 1 new backlog task (Import ✕-rows counted
  in Rank). 44 tests + typecheck green.
- **2026-07-09 (15)**: Cleared the whole 22-task backlog (11 UX + 11 audit bugs)
  except the deep phone-responsiveness pass (needs visual iteration; scoped task
  left). Highlights: weights rework (averageKeyLevel factor deleted; stored sets
  equal to ANY legacy default set auto-upgrade — list lives in handlers.ts
  LEGACY_DEFAULT_WEIGHT_SETS, append the old set whenever defaults change);
  raid/Sporefall view fully removed; cachedSince gained a per-call isEmpty
  predicate (reports30's {meta,reports:[]} outage shape); getFightStats only
  caches when both tables answered (poisoning class); Store dedupes in-flight
  fetches; ↻ spins manual-only; header link chips (WCL/RIO/SIM/ARMORY); Data &
  Cache settings card; web build = centered page-frame via `isWeb` in api.ts,
  responsive grids use lg: so Electron (min 1100px) is pixel-identical.
  Verified live via CDP shots (M+ tab, WCL tab, Settings; remember
  location.reload() after main-process edits). 44 tests green.
- **2026-07-09 (14)**: Backlog triage only — 11 user-reported tasks added to the
  top of TASKS.md (weights rework incl. REMOVING averageKeyLevel factor, drop
  abandon tags + new death-tag thresholds, kill the WCL raid/Sporefall view
  entirely, decimals on WCL avg cards, Compare avg-best-parse into stats list,
  ↻ spins only on manual refresh, profile external links WCL/rio/raidbots/armory,
  "?" glyph nudge, settings expansion at will, web page-frame layout +
  full responsiveness pass). No app code changed.
- **2026-07-08 (13)**: Full-codebase bug audit, no app code changed — 11 findings
  filed to TASKS.md, top ones: getFightStats caches 0/0 for 30 days when a report/
  table comes back null (fightStats3 poisoning class); cachedSince emptyish() misses
  the reports30 `{meta,reports:[]}` shape (outage snapshot can serve 3 days AND
  suppresses the wclDegraded banner); isForced `key.includes(id)` prefix-collides
  across player names; Compare crown lost on top-card removal (stale scores map);
  web server binds 0.0.0.0 unauthenticated; no in-flight fetch dedup (cold open
  fetches rio profile ~3×).
- **2026-07-08 (12)**: "Parses broken by usage changes" — root-caused to the WCL
  upstream rankings outage (probe angle 9: 0/8 where it was 8/8 this morning; null
  for all chars/partitions; website fine, reports fine), NOT the session-10 code;
  the armor was what kept cached players alive. Hardened: empty payloads cache 5 min
  (fast heal), wclDegraded banner (key runs exist + timeline empty), ↻ refresh via
  in-memory forceRefresh timestamps (rows expire for serving but stay as armor
  fallback — refreshing mid-outage retries yet keeps parses; verified live on Iari).
  6 Store tests on :memory: sqlite; 42 total green.
- **2026-07-08 (11, ran interleaved with 8–10)**: Cleared the session-6 16-task
  backlog. CORE: timeline parses now `byBracket: true` (+ report code/fightID),
  verified 8/8 exact vs the WCL character page for Iari-Ravencrest (probe angles
  8/9 kept in probe.tmp.ts). Abandoned runs → Statistics w/ real loading state;
  player tags (shared/analysis/tags.ts, min-sample guards); run rows open the exact
  WCL fight; Trends cards follow the filters; Compare clear-all + settling gate
  ("Crunching…" until every source loaded; recents chips were a stale-closure bug —
  functional setKeys); notes→comments (SQLite migration, shift+click ⛔ QuickComment,
  💬 indicator → Comments tab); OCR langs eng+spa+nor+swe+deu+fra+por+rus (dan
  rejected: ñ→fi wrong-letter reads; ASCII-stripped misses are fine — rio search is
  diacritic-insensitive); weights → Settings view w/ new defaults (35/10/…/10);
  HelpTips, user-select:none + .selectable, web client verified over :8787,
  blacklist/region-strict/favorites-UX sidebar work; created components/kit.tsx
  (session 8 adopted it — post-merge I restored Input px/text defaults, dropped the
  unused Select, and un-broke a JSDoc containing `*/` inside `px-*/text-*`).
  36 tests green. User note: they share a limited plan with a friend — keep
  catch-up reads targeted and this file lean.
- **2026-07-08 (10)**: Cleared the 6-task backlog. WCL cost per cold profile open
  measured 66 pts via rateLimitData (keyRuns 26 > fightStats 17 > zoneRankings 11 >
  timeline 10) → cut to ~54 cold / ~0 warm: zoneRankings dropped from profile open
  (median + WCL-tab M+ stats come from the timeline; raid rankings lazy on raid
  view), reports fetch deduped, and `cachedSince` serves WCL data past TTL for 3
  days when rio shows no run since fetch (+2h upload grace). LIVE FACT: WCL
  rankings endpoints (encounterRankings AND zoneRankings) had a real outage mid-
  session returning `null` (no GraphQL error!) for chars with data — cache now
  never extends empty payloads and keeps non-empty data when a refetch comes back
  empty. Mekø interrupts=0 was a poisoned fightStats3 cache (zeros written between
  the two parser fixes) → key bumped to fightStats4 + realm-suffix name matching.
  Also: Compare "avg best parse" headline, deaths/kicks tags (healers never
  kick-shamed), Season Score sub fallback, "?" tracking-normal fix (dx=0.00
  measured), deep links switch mode to player. 36 tests green.
- **2026-07-08 (9)**: Backlog triage only — 6 new tasks (WCL point-usage reduction
  ~100/profile with named suspects, interrupts=0 for cross-realm/special-char names,
  Compare avg-best-parse stat, deaths/interrupts tags, Season Score subtext, "?"
  centering in Card titles). No app code changed.
- **2026-07-08 (8)**: Cleared the whole 13-task backlog. Deaths/interrupts per
  best-key fight via WCL report `table(dataType: Deaths|Interrupts)` — Interrupts
  JSON nests per-player counts under ability-entry `details` (walk nested `entries`,
  sum `details[].total`; top-level entries are NOT players). Per-fight 30-day cache
  via new Store.cacheGet/cachePut (batch only misses in one aliased query). Two new
  ranking factors + M+ score range setting (`app:scoreRange:*`). Shared
  useTableSort/SortTh, HoverTip (tags + HelpTip unified), layout-true skeletons,
  `-realm` typeahead filter, WCL rateLimitData checker in Settings, custom region
  dropdown, kit adoption everywhere. Gotcha: renderer HMR after main-process edits
  left blank views — always `location.reload()` before CDP-screenshot verification.
  35 tests green; verified live on 3 profiles.
- **2026-07-08 (7)**: Backlog triage only — 11 new user-reported tasks added to top of
  TASKS.md (scouting-table overhaul w/ deaths+interrupts metrics, sortable tables
  everywhere, M+ score range setting, Trends DPS tooltip fix, tag pop-in, skeleton
  fidelity, `-realm` search filter, rate-limit checker, misc UI polish). No app code
  changed.
- **2026-07-08 (6)**: Backlog triage only — 16 user-reported tasks added to TASKS.md
  (correct WCL dungeon parses at key level marked CORE/top; Compare fixes, notes→
  comments, OCR EMEA coverage, weights→Settings, UI polish). No app code changed.
- **2026-07-08 (5)**: Import v3 — OCR: header-anchored name-column detection
  (`findNameColumn` in shared/ocr, "Name"/"Имя" header + left-edge-cluster fallback,
  image-edge-clipped words dropped), column cropped + 4× upscaled via `nativeImage`
  (3× misreads; full-page pass reads tiny names as garbage) and re-OCR'd with PSM
  SINGLE_BLOCK, langs eng+rus for Cyrillic. OCR cache key includes pipeline
  version+scale. Realmless names auto-resolve via rio search (1 exact match → auto,
  N → pick buttons); Rank passes unresolved names to Compare as placeholder cards
  with inline realm picker. Verified on testimg.jpg: 2/2 names found (was 12 garbage
  tokens), Beelzebob exact, Cyrillic 1 glyph off. 20 tests green.
- **2026-07-08 (4)**: Typeahead extracted to `components/CharacterTypeahead.tsx`
  (shared by Sidebar + Compare); Compare "Add" inputs replaced with it, cards now
  flex-wrap (no horizontal scroll). Verified live: 6 cards wrap into rows, sidebar
  pick still loads profiles. Typecheck + 15 tests green.
- **2026-07-08 (3)**: Workflow setup — CLAUDE.md + TASKS.md created, backlog filled
  (11 tasks incl. exhaustive abandoned-runs research), Stop hook enforces session-log
  updates. No app code changed.
- **2026-07-08 (2)**: All fonts → Lexend; single-field character typeahead
  (raider.io search, region-first sort, name-realm Enter fallback). Verified live.
- **2026-07-08 (1)**: Built entire app from spec, phases 1–4: data layer (Blizzard/
  WCL/RIO + SQLite cache), profile UI (M+/Logs/Trends/History/Stats/Notes tabs),
  ranking engine + weights, compare view, OCR import (tesseract). 15 unit tests,
  typecheck + prod build green. Community feature deferred (needs backend); repo
  initialized but never committed.
