# Task backlog

Add tasks under **Backlog** (one `- [ ]` line each, most important first).
Tell Claude "work on the tasks" and it will take them top-down, move finished
items to **Done** with a date, and note anything learned in CLAUDE.md's session log.

## Backlog

## In progress

## Done

- [x] 2026-07-13 — Scouting table: timed/depleted badge column → role-aware
      throughput of the linked best-parse fight (DPS / HPS for healers; after
      the parallel-branch merge tanks are DPS too — roleMetrics label +
      point.amount via fmtAmount);
      timed-ness stays in the Best Key color + title tooltip. Numeric columns
      in the profile tables (scouting, recent runs, WCL per-dungeon, history)
      are right-aligned; @+N off-level marker moved back to a PREFIX so
      numbers stay right-anchored.
- [x] 2026-07-13 — Header icon pass: LFG Tools → ListChecks (swords were
      goofy), Watchlist → lucide Users, More → no icon. Import entry reframed
      around raider.io: "Import applicants — paste a raider.io LFG export, or
      scan a Group Finder screenshot" (ClipboardPaste icon). Downloads
      description shortened so it never wraps in the More panel.
- [x] 2026-07-13 — Profile tab bar: vertical scrollbar killed (overflow-y-
      hidden + underline bars at bottom-0 — the -bottom-px spill created a
      1px vertical overflow inside overflow-x-auto).
- [x] 2026-07-13 — Front page per the new testimg.jpg (Arena.gg landing):
      left-aligned "Check M+ performance" hero, search + shortcuts + Ctrl+V
      tip left, Recently-checked feed right as a PLAYER · CHECKED · RATING
      table with portraits (RecentSearch grew avatarUrl; old rows fall back
      to class-colored initial tiles).
- [x] 2026-07-13 — Region select EMBEDDED in every search field (bare
      RegionSelect + bare typeahead + KeyCaps inside ONE bordered box —
      SearchBox is still the single shared control); header pill got the same
      embedded region; rounding consistent (rounded-xl frontpage/header,
      rounded-lg sidebar).
- [x] 2026-07-13 — Glass de-glossed: fainter top sheen (0.05 → 0.022), more
      transparent (0.55 → 0.42), blur 18 → 14, softer border/shadow.
- [x] 2026-07-13 — Ctrl+V single-line lookup: pasting the addon's copied URL
      (any base, raw unicode OR percent-encoded), a bare region/realm/name
      path, or "Name-Realm" opens that profile directly (region setting fills
      in for Name-Realm). Never hijacks pastes aimed at inputs; full unicode
      name support (\p{L}\p{M} — Cyrillic/ø/accents verified live); Cyrillic
      realm NAMES are rejected rather than mis-slugged. +4 lfg tests (69).
- [x] 2026-07-13 — BUG FIX: brand icon invisible in the desktop header/footer
      → every DepleteMark shared ONE svg gradient id, and on ≥lg the first
      instance sat in the display:none sidebar, so url(#deplete-gold) resolved
      to a hidden def (empty fill). Now unique per instance via useId.
- [x] 2026-07-13 — Search consistency: new shared SearchBox (RegionSelect +
      typeahead + KeyCaps "Ctrl + F") used by the sidebar AND the frontpage;
      the header pill uses the same KeyCaps (the missing "+" is back) and got
      a RegionSelect beside it.
- [x] 2026-07-13 — Header: "Tools" → "LFG Tools", Paste-LFG entry removed
      (was a duplicate route to Compare) — replaced by a gold CTRL+V tip box
      under the frontpage search explaining the raider.io LFG paste;
      Downloads moved into More; Settings is a cog button next to Sign in;
      top-level nav items have icons (Swords/Eye/Ellipsis).
- [x] 2026-07-13 — Frontpage: recents panel renamed "Recently checked" and
      placed beside the search column; changelog removed from the page
      (reachable via More → What's new and the sidebar footer).
- [x] 2026-07-13 — Backdrop: `.app-backdrop` on <main> — faint gold glow up
      top, cool slate corner washes, slightly lifted base; painted on the
      scroll container so it stays put while content scrolls.
- [x] 2026-07-13 — Frontend structure audit/consolidation: shared building
      blocks now render in BOTH chromes — Brand (Logo.tsx), SearchBox/
      RegionSelect/KeyCaps (SearchBox.tsx), VIEW_LINKS nav table (nav.tsx —
      header dropdowns, sidebar buttons, home shortcuts and footer links all
      read it), single App-owned LoginModal + ChangelogModal (sidebar now
      takes onLogin/onChangelog props). Breakpoint strategy documented in
      App.tsx: ≥lg = site chrome (AppHeader), <lg = app chrome (top bar +
      sidebar overlay).

- [x] 2026-07-13 — Header v2 (Arena.gg-style, per ../../arenagg toolkit) →
      0.0.17: near-FULL-width floating bar, grouped fold-out panels — Tools
      (Compare / Import screenshot / Paste LFG export w/ gold CTRL+V chip) and
      More (What's new → ChangelogModal, Settings, Discord) — grid-rows
      slide-down animation, outside-mousedown/Escape close, active nav states.
- [x] 2026-07-13 — Footer on EVERY page (new components/Footer.tsx rendered by
      App below the view) + consistent gutters: all views share the landing
      page's `max-w-6xl px-6` container (views dropped their own horizontal
      padding); the profile is a rounded card (PlayerHeader + tabs close it).
      Profile panels no longer inner-scroll — the page scrolls like a site.
      FIX en route: hidden HoverTip bubbles (absolute w-72 opacity-0) extended
      the horizontal scroll area once the panels stopped clipping →
      overflow-x-hidden on <main>.
- [x] 2026-07-13 — Profile header responsive rework: name + action buttons +
      recommendation + M+ score share ONE row at every width (scores are
      shrink-0 inside the name row, name truncates with a min-width floor);
      realm/spec/tags wrap below. On phones the big avatar hands over to a
      small one in the meta row and the score labels compress (Rec / M+).
      Verified at 390px in headless Chrome: one line, no page h-scroll.
- [x] 2026-07-13 — Scoutbook → **Watchlist** (nav, view, titles, links).
- [x] 2026-07-13 — Desktop layout unified → 0.0.16 (user follow-up): the
      floating glass header is now the chrome for EVERY view ≥lg (new
      components/AppHeader.tsx, rendered as the first child of <main> with
      active nav states + a search pill that opens the Ctrl+F modal); the
      sidebar exists ONLY below lg (overlay) — no more sidebar-on-desktop.
      Electron min window size dropped 1265×800 → 420×620 so shrinking the
      desktop app switches to the compact layout like a narrow browser.
- [x] 2026-07-13 — Tagline → **"Know before you invite"** everywhere: hero,
      sidebar, README, meta description, addon /deplete help line, footer
      blurb.
- [x] 2026-07-13 — Desktop front page reimagined (≥lg): sidebar hidden on the
      landing view, centered hero + search + shortcut chips, balanced
      two-column What's-new / Recently-searched grid. Phones/tablets keep the
      compact left-aligned layout under the mobile top bar.
- [x] 2026-07-13 — Floating liquid-glass header (testimg.jpg style): brand ·
      Compare / Import / Scoutbook / Downloads · Discord / Settings / gold
      Sign in. `.glass` utility (translucent ink + 18px backdrop blur +
      top highlight); sticky wrapper with pt-4 keeps it detached from the
      viewport edge while scrolling (pointer-events pass through the gaps).
      Verified floating over scrolled content in Electron.
- [x] 2026-07-13 — "What's new" shows ONLY the latest version; "+N more —
      view the full changelog" opens the ChangelogModal (now exported from
      Sidebar and reachable from the landing page).
- [x] 2026-07-13 — Recently searched = the shared instance feed (on web the
      server DB already made it global across visitors) and now LIVE: the
      landing page polls every 5s (web only — Electron data can't change
      externally), and a search that appears mid-visit unfolds at the top
      (recent-in keyframe: height/slide/gold-flash; rows keyed by
      id@searchedAt so a re-search remounts and animates too; useNewKeys
      detects post-hydration keys render-time, StrictMode-safe). Verified in
      headless Chrome against the web build: /api/invoke write → row animated
      in at the top with animName=recent-in. Test row removed after.
- [x] 2026-07-13 — Sign in moved to the TOP on mobile/tablet: gold button in
      the mobile top bar (LoginModal exported, App owns the state); desktop
      landing header carries it too. Sidebar footer link kept for working
      views.
- [x] 2026-07-13 — Players view → **Scoutbook** (nav button, view title, tab
      title, footer/home links) with livelier filter chips: Everyone ·
      Starred · Reviewed · Blacklisted.
- [x] 2026-07-13 — Scoutbook no longer lists recents: rows come only from
      favorites + blacklist + reviews (interactions), last-activity =
      starred/blacklisted/reviewed time. Recents stay in the sidebar.
- [x] 2026-07-13 — "Meh" review verdict: yellow middle ground (lucide Meh
      icon) between Would invite and Avoid — type, SQLite validation +
      summaries aggregate, composer picker, review chips, tab-header counts
      (~N), Scoutbook verdict column (neutral for the verdict sort). Store
      test extended (65 green). Live-verified post → chip → Scoutbook → delete.
- [x] 2026-07-13 — Downloads redesigned as full-width rows: 16px icon tile,
      title + subtitle, description, gold check-list of feature points, fixed
      right-side action with the Coming-soon badge; gold edge wash; stacks
      vertically below md.

- [x] 2026-07-13 — (parallel branch, merged in as 0.0.20) Ranking volatility
      rework, live-verified. Median Parse + Improvement Trend factors REMOVED
      end to end (FactorSpecs, RankingInputs fields, weight keys — sliders
      and breakdown rows follow automatically since both derive from
      FACTORS); the numbers stay visible as display stats (compare rows,
      summary prose). M+ Score curve now floors at 2000 rating —
      ((s−2000)/2500)^2.5: 3000 → 10, 3500 → 28, 4000 → 57, 4300 → 81,
      4500 → 100 — and its default weight drops 30 → 15. New default order:
      parseBrackets 30 (top) > parseConsistency 25 > deaths/score 15 >
      specMetric 8 > timed/activity 5 > kicks/abandon 3. Old default set
      (WITH abandonRate) appended to the legacy auto-upgrade list; verified
      live: this machine's stored set upgraded itself, Settings shows the new
      sliders, Andymeow's breakdown reads brackets 28% / consistency 24% /
      score 14% with no median/trend rows (89/100). 66 tests + typecheck
      green.
- [x] 2026-07-13 — (parallel branch, merged in as 0.0.20) **Tank parses
      fixed** (user report: Brewmaster/Guardian inaccurate). Root cause:
      roleMetrics sent tanks' M+ timeline through metric=playerscore since
      the initial commit — that ranks the KEY's score against same-level keys
      (timing noise), not the player, and never matched the WCL character
      page (probe on a live Guardian: +18 Algeth'ar dps=86 vs
      playerscore=20). The page's own JS confirms the M+ zone default metric
      is points_and_damage — the parse column IS the damage percentile. Tanks
      now use dps like other damage roles (healers keep hps); 'playerscore'
      dropped from WclMetric. Verified live on Andymeow-Tarren-Mill: all 8
      scouting-table parses exactly equal the byBracket dps API values (incl.
      the @+23 off-level anchor on Seat). Old playerscore cache rows are
      never requested again (metric is in the key) and expire on their own.
      tankprobe.tmp.ts kept as the diagnostic.
- [x] 2026-07-13 — **Rebrand → deplete.info** everywhere: app name "Deplete"
      (package.json, window title, tab titles, welcome/hero, README, DEPLOY),
      sidebar tagline now "Don't get depleted" (replaces "Mythic+ scouting"),
      new D-mark SVG traced from LOGOPNG.png (favicon.svg + shared
      components/Logo.tsx used in sidebar/header/footer/downloads). Data
      SURVIVES the rename: Electron migrates %APPDATA%/wowchecker/wowchecker.db
      → %APPDATA%/deplete/deplete.db, the server renames wowchecker.db →
      deplete.db in DATA_DIR (verified live: favorites/recents intact).
      render.yaml keeps service/disk names "wowchecker" ON PURPOSE — renaming
      a Blueprint service provisions a NEW service with an EMPTY disk.
- [x] 2026-07-13 — Render-domain refs replaced with deplete.info (DEPLOY.md
      rewritten with the custom-domain steps) + `CANONICAL_HOST=deplete.info`
      in render.yaml: the server 301-redirects any other host to it with path
      AND query string preserved (verified: /eu/ravencrest/iari?tab=trends&x=1
      → https://deplete.info/… byte-for-byte; localhost exempt).
- [x] 2026-07-13 — Addon: ../WowcheckerLookup did NOT exist on this machine, so
      the addon was RECREATED in-repo at addon/DepleteLookup (.toc + .lua, gives
      the future CurseForge zip a home): Menu.ModifyMenu on unit frames +
      LFG applicant/search-entry menus → "Copy Deplete URL" popup,
      /deplete Name-Realm + /deplete url <base> (default https://deplete.info),
      WCL slug convention incl. the pozzo override, CN→us. Untested in-game.
- [x] 2026-07-13 — Downloads: prominent gold button above the changelog in the
      sidebar footer + dedicated view (mode 'downloads') with CurseForge-addon
      and Windows-client cards — buttons disabled with a "Coming soon" badge
      (never fake a link). Live-verified.
- [x] 2026-07-13 — Compare reorder animations: FLIP pass (useFlip) on the card
      grid — score-settles/toggle/removals glide 450ms expo-out instead of
      teleporting. KEY FIX en route: React reorders MOVE the DOM node, which
      restarts CSS animations — the cards' `rise` entrance replayed (opacity
      0→1 flash) on every reorder and screenshots caught cards invisible.
      FlipCard wrapper now owns `rise` and sheds the class after animationend,
      so moves only glide (verified: mid-glide opacity 1 on all cards, both
      toggle directions).
- [x] 2026-07-13 — Skeleton fidelity: compare-card stat rows, sidebar lists,
      home recents, StatRowSkeleton and TableCardSkeleton all use varied
      label/value widths that mirror the loaded content instead of uniform bars.
- [x] 2026-07-13 — Players overview (sidebar "Players" nav): everyone the
      instance interacted with (recents + favorites + blacklist + reviews
      merged), sortable columns (player/realm/status/reviews/verdict/last
      activity), filter chips All · Favorites · Reviewed · Blacklisted (the
      last one IS the blacklist overview), rows open the profile, review count
      jumps to the Reviews tab. Players known only from reviews get display
      fields derived from their id.
- [x] 2026-07-13 — Comments → Reviews: rating column on comments ('positive' |
      'negative' | null legacy, ALTER TABLE guarded by PRAGMA table_info),
      thumbs up/down verdict picker in the composer, verdict chips + per-player
      aggregate in the tab header, tab renamed Reviews. New app:reviews:summaries
      channel powers the overview. Review indicators now also show on sidebar
      Recent rows and the home panel. +1 store test (65 total).
- [x] 2026-07-13 — Shift+click any blacklist button = review + blacklist in ONE
      action: QuickComment gained the verdict picker (defaults "avoid") and an
      onPosted callback through which the caller blacklists (only when a
      non-empty review is actually posted). Live-verified via CDP: fazo landed
      in the blacklist AND got the negative review (then test data removed).
- [x] 2026-07-13 — In Compare's role view, premades are now their own sections:
      Tanks / Healers / DPS hold solo players only, then one violet "Group N"
      section per stack (ordered by avg score; members role-first then score).
      Live-verified with a stacked LFG paste.
- [x] 2026-07-13 — /healthz endpoint ({status, version}, no upstream calls) +
      healthCheckPath in render.yaml.
- [x] 2026-07-13 — SEO/Perf pass: real robots.txt (was: SPA fallback served
      HTML); meta description + viewport meta (mobile was rendering the
      desktop layout); font-src 'self' in CSP (fonts are self-hosted, nothing
      external to allow); heading levels sequential (Card titles h3→h2, sidebar
      h4→h2, modals h2, one h1 per view); contrast bumps on the darkest
      informational grays (zinc-600/700 → zinc-500 where it's real text);
      code-splitting via React.lazy — recharts (Trends) + Import + Settings are
      now separate chunks (~900 KB out of the critical path); Lexend imports
      trimmed to latin+latin-ext subsets (vietnamese @font-faces dropped); CSS +
      JS were already minified by the vite build (verified output). Cache
      headers: hashed /assets/ → 1y immutable (fonts included), favicon/robots
      → 1 day, HTML → no-cache. Avatars: new /avatar?u= caching proxy
      (allowlisted Blizzard render hosts, SQLite-cached 7d + immutable header;
      web build routes avatarUrl through it, Electron loads the CDN directly).
- [x] 2026-07-13 — Mobile/UI: proper mobile top bar (brand + styled hamburger,
      ink-900 blur, border) replaces the floating button on bare black; the
      brand in the top bar AND the sidebar logo return to the home view
      (hover scale/color communicates clickability, pushState '/' on web,
      popstate handled). Front page redesigned per mockup.jpg: "Don't get
      depleted" hero, big search, quick shortcut chips, "What's new" cards from
      the changelog, right-hand "Recently searched" panel fed from the shared
      recents cache showing M+ RATING (recorded onto RecentSearch when rio
      lands; old rows show "—"). Verified 390×844 + desktop, Electron + web.
- [x] 2026-07-13 — Login placeholder: "Sign in" in the sidebar footer opens a
      modal (email/password fields, disabled Sign in, "accounts coming soon"
      note — nothing is sent anywhere).
- [x] 2026-07-13 — Discord icon (inline SVG — lucide has no brand icons) next
      to the changelog button, links to discord.gg placeholder; also in the
      footer's Community column.
- [x] 2026-07-13 — Footer evaluation: yes for the LANDING page only (working
      views need the vertical space; the sidebar already carries attribution).
      Built per footer.jpg: brand + tagline, Quick links / Data sources /
      Community columns, divider, © + trademark line. Live-verified.

- [x] 2026-07-13 — Attribution + trademark disclaimer in the sidebar footer
      (below the version/changelog line, 8.5px muted): data credit to
      Warcraft Logs / Raider.IO / Blizzard API + the standard "trademarks of
      Blizzard Entertainment, Inc. … not affiliated with or endorsed by"
      line. Live-verified.

- [x] 2026-07-13 — Attribution + trademark disclaimer in the sidebar footer
      (below the version/changelog line, 8.5px muted): data credit to
      Warcraft Logs / Raider.IO / Blizzard API + the standard "trademarks of
      Blizzard Entertainment, Inc. … not affiliated with or endorsed by"
      line. Live-verified.

- [x] 2026-07-13 — Favicon + dynamic tab title: gold-W SVG favicon
      (src/renderer/public/favicon.svg, linked in index.html) and
      document.title follows location ("Fazo · Twisting Nether — Wowchecker",
      Compare/Import/Settings, plain Wowchecker on welcome). GOTCHA: vite
      rebases even ABSOLUTE public hrefs under the relative base, so deep
      links requested /eu/realm/favicon.svg — server's asset anchor now also
      catches favicon.svg. Verified on the served web build: title + icon
      200 image/svg+xml on a deep link.

- [x] 2026-07-13 — Ctrl+F quick search: global shortcut (Ctrl/Cmd+F,
      preventDefault kills browser find) opens components/SearchModal.tsx —
      auto-focused CharacterTypeahead (new autoFocus prop) with favorites +
      recents as one-click rows below; Escape/backdrop closes; picking
      navigates and closes. Sidebar search input shows "Ctrl F" key-cap chips
      inside the box (absolute right, pr on input), fading while typing via
      the has-[input:focus] variant. Live-verified end to end: shortcut →
      modal focused → type "fazo" → Enter → profile open, modal gone.

- [x] 2026-07-13 — Web URL deep links: /region/realm/name resolves at load,
      /realm/name uses the stored region, select() pushState's the long form,
      popstate handles back/forward; hash links unchanged. FOUND+FIXED en
      route: the renderer is built with a RELATIVE asset base (Electron
      file://), so deep paths requested /eu/realm/assets/*.js and got the SPA
      fallback → blank page; server now anchors any …/assets/x request to the
      real assets dir. Verified headless-Chrome: /eu/ravencrest/iari renders
      the full profile.
- [x] 2026-07-13 — Card hover end-snap (web-only): the composited scale was
      re-rasterized when the transition ended → `will-change-transform` keeps
      the card on its own layer so the lift lands cleanly.
- [x] 2026-07-13 — Sidebar: search instruction paragraph deleted; Ctrl+V row
      is a distinct gold-tinted strip (bg-gold-400/[0.05]) under the search
      box.
- [x] 2026-07-13 — Web frame: full viewport height (no vertical padding),
      side gutters only, rounded corners dropped (border-x + glow), and a
      .web-backdrop gradient (cool wash top, faint gold low) instead of flat
      black. Verified in the headless shot.
- [x] 2026-07-12 — Compare scroll bug ROOT-CAUSED: CSS zoom does NOT divide
      viewport units, so the h-screen shell rendered 1174px tall in a 1021px
      window (measured via getBoundingClientRect) — the bottom 15% of the app
      was simply below the window. Fix: `--app-zoom` var + `.h-app` /
      `.h-app-dvh` classes (`calc(100vh / var(--app-zoom))`) replacing
      h-screen / h-dvh on the shells. Verified: main bottom = window height
      exactly, last card fully visible at max scroll.
- [x] 2026-07-12 — Card hover round 3: shadow REMOVED; motion is the whole
      affordance now — scale 1.025 + translate-y -4px over 500ms with an
      expo-out curve, clearly animated both ways.
- [x] 2026-07-12 — Card header v3: row 1 = role/stack chips top-left, action
      icons top-right; row 2 = spec icon + name with "{abbrev spec}
      {class}" subtext (Bear Druid, Aug Evoker); realm tooltip-only.
      Verified live on the 11-card paste.
- [x] 2026-07-12 — Abbrev pass: Guardian → "Bear", Balance → "Boomy"; rest
      reviewed against community usage (Sin/Sub/Destro/UH/Veng/etc. kept).
- [x] 2026-07-12 — Profile header optical centering: with leading-none the
      26px cap glyphs sit ~2px above their box center, so row-centered realm/
      icons read low — name nudged down 2px (translate-y) so its VISUAL
      middle is the row middle. Verified on the live header.
- [x] 2026-07-12 — Polish round on the 0.0.8 batch, all live-verified:
      Ctrl+V strip is its OWN bordered row below the search box (badge and
      text vertically centered); profile header drops the region and the
      divider gaps are optically equal (cluster pulled -5px to cancel the
      icon-box padding); compare cards drop the realm from the meta line
      (tooltip keeps the full text); hover shadow gained a light component
      (white glow — pure black shadow was invisible on the black page) and
      the transition slowed to 300ms ease-out; HoverTip/HelpTip bubbles
      always paint above later .rise siblings via
      `.rise:has(.group\/help:hover) { z-index: 45 }` in main.css.
- [x] 2026-07-12 — Group-by-role toggle no longer flashes cards into loading:
      root cause was NOT a remount (DOM node identity survives) — WCL-errored
      fightStats queries (retry:false) were reset to pending+fetching by the
      toggle's observer churn, flipping `settling` true. Fixed with
      `retryOnMount: false` on fightStats/timeline/reports: errored WCL
      fetches stay settled and heal via ↻ or invalidation. Verified: toggle
      twice with 8 errored queries → states unchanged, zero skeletons.
      (Also: WCL was genuinely rate-limited during testing — swapped .env to
      the alternate WCL creds per the user's instruction; throttle turned out
      to be per-IP and cooled on its own.)
- [x] 2026-07-12 — Global 15% size-up via `:root { zoom: 1.15 }` (scales every
      px/rem value uniformly like browser zoom while vh/dvh still track the
      real viewport — a rem-only bump would have left the many arbitrary-px
      utilities small/inconsistent). Electron window grew to match (1700×1060
      default, 1265×800 min). Verified live: profile, compare grid, sidebar,
      changelog modal all clean at the new scale.
- [x] 2026-07-12 — Cache-reuse audit + fixes: profile↔card queries already
      shared keys (useAnalysis is the single source); the waste was renderer
      staleTimes (5 min flat) far below the server TTLs, and gcTime (5 min)
      dropping unmounted views' data. Now: character 30m, rio/keystone/
      reports 15m, timeline 30m, fightStats 24h (server keeps 30d), global
      gcTime 60m. Verified: card→profile opens instantly with zero refetches.
- [x] 2026-07-12 — Refresh ↻ = real loading state: useRefreshCharacter now
      RESETS player-keyed queries (resetQueries) instead of invalidating, so
      header/tiles/table drop to skeletons ("COMPUTING…", "reading logs…")
      and land as data returns. Non-player data (realms, zones, spec icons,
      weights) lives under other keys and never resets. Verified live.
- [x] 2026-07-12 — Spec abbreviations: SPEC_ABBREV map in shared/wow.ts covers
      all 36 specs (≤6 chars, coverage-tested; unknown future specs fall back
      to 4 letters). Card meta = "{abbrev} · {realm}" — class dropped (icon +
      name color carry it); chips+meta moved to a full-width row under the
      name so stack cards fit too. Zero truncation across 11 sample cards.
- [x] 2026-07-12 — Role-aware headline tiles: third M+ tile is the signature
      stat for colored specs (Aug → Ebon Might avg, Dev → Stars/Meta, parse-
      colored), absent for healers (grid drops to 3 columns), Avg Interrupts
      for everyone else. Verified on Fazo (Ebon Might 88%), Lwna (3 tiles),
      Стонподруг (tank keeps interrupts).
- [x] 2026-07-12 — Whole compare card clickable (opens profile) with hover
      lift: scale 1.02 + soft shadow, 200ms both ways. IconButton stops
      propagation when it has a handler; the QuickComment wrapper too.
      Verified: clicking the stats area navigates; controls don't.
- [x] 2026-07-12 — Grouped-view role counts: 15px semibold zinc-400 (was 11px
      zinc-600) — clearly readable beside the section headers.
- [x] 2026-07-12 — Ctrl+V hint = gold badge ("CTRL+V" on gold, dark text) on
      its own border-separated row; text shortened to "paste a raider.io LFG
      export".
- [x] 2026-07-12 — Player header redesign: name/realm text group, thin
      divider, then a uniform action cluster (star/ban/refresh as 16px icons
      in 26px hover boxes); external links moved behind their own divider at
      the end of the meta row instead of dangling after "last seen".
- [x] 2026-07-12 — README rewritten to current state: what the app is, both
      run modes (Electron + `npm run web`), Node ≥23 requirement, .env setup,
      scripts table, feature list (LFG paste + stacks, role-aware scoring,
      OCR import, changelog), honest data limitations, DEPLOY.md pointer.
- [x] 2026-07-12 — Group-by-role toggle no longer reloads anything: both modes
      render into ONE flex container (section headers are basis-full rows), so
      toggling only reorders keyed siblings — verified via DOM node identity
      surviving the flip with score intact. Toggle is always visible (even with
      zero cards) and its state persists in localStorage (UI preference — the
      shared web DB would leak it between visitors).
- [x] 2026-07-12 — Compare cards sort best-recommendation-first in BOTH modes
      (flat + grouped); unscored cards keep add order at the end. Shared logic
      in src/shared/compareOrder.ts with 5 unit tests.
- [x] 2026-07-12 — LFG premade stacks: parser keeps party structure (nested
      arrays ≥2 valid players → shared 1-based ordinal in `stacks`), members
      show a colored "S{n}" chip (Users icon, 4 cycling tones), stay adjacent,
      and the stack sorts by the AVERAGE of its members' scores. In role view a
      cross-role stack splits into its sections but keeps the shared chip.
      Verified live with the sample paste (Ziarawrr+Âmbr S1 across Tanks/
      Healers). Multiple pastes offset ordinals so stacks never merge.
- [x] 2026-07-12 — Lean card-fetch path: useAnalysis gained a `lean` option
      (used by compare cards) that skips the reports30 fetch — it only feeds
      the wclDegraded banner, which cards don't show. Audit result: everything
      else on a card earns its fetch (rio+timeline drive every stat; fightStats
      carries the spec metric AND the deaths factor in one call), so no card
      content needed trimming.
- [x] 2026-07-12 — Spec icons on compare cards: Blizzard playable-spec index +
      media API (IDs discovered at runtime, 30d server cache, new channel
      blizzard:specIcon), render.worldofwarcraft.com already CSP-allowed.
      Fallback: spec-initial tile when unknown, skeleton while resolving.
- [x] 2026-07-12 — Card header rework: spec icon + truncating name/meta column
      + uniform 24px IconButton controls (crown/comment/ban/close all h-3.5,
      aligned); role + stack chips moved to the meta line; the big BLACKLISTED
      badge replaced by the red ban icon + red card border — no collisions at
      any width. Verified live incl. blacklist on/off.
- [x] 2026-07-12 — Compare skeletons shimmer in the card's role hue
      (.skeleton-tank/-healer/-dps in main.css) on top of the role tint.
- [x] 2026-07-12 — Role section headers bigger: 16px bold with count, verified
      in grouped view.
- [x] 2026-07-12 — Sidebar polish: rows items-center (icons no longer sit low);
      favorites show their gold star permanently (the star IS the status);
      recents reveal the star on hover IN PLACE of the realm name (crossfade,
      no reserved gutter); Favorites/Recents render 3 layout-true skeleton rows
      while loading instead of flashing empty (web pop-in fix).
- [x] 2026-07-12 — Ctrl+V hint under the sidebar search: kbd chips + one line
      ("paste a raider.io LFG export → compare cards").
- [x] 2026-07-12 — Abandoned-runs code UNDELETED as a work in progress, kept
      disabled behind `ABANDONED_RUNS_ENABLED` in src/shared/flags.ts (one
      flag flips fetch + ranking factor + slider + all UI back on): abandon.ts,
      AbandonedRunsCard, getKeyRuns + wcl:keyRuns channel, useKeyRuns
      (enabled: flag && !!key → zero WCL cost while off), abandonRate back in
      RankingWeights/DEFAULT_WEIGHTS but factor/slider hidden (Settings now
      iterates FACTOR_LABELS, not DEFAULT_WEIGHTS keys), flag-gated M+ stat /
      Statistics card / compare row, summary sentence (skipped on null).
      Verified live: UI pixel-identical to the removed state (4 tiles,
      10 sliders), 54 tests + typecheck green incl. a flag-aware gating test.
- [x] 2026-07-12 — Abandoned-runs feature removed end to end: M+ "Abandon Rate"
      stat (grid now 4 tiles), Statistics card, compare-card row, "Abandoned
      Keys" ranking factor (weights auto-drop the key; old default sets added
      to the legacy-upgrade list), summary sentence, and the whole main-process
      key-run scan (~24 WCL pts/profile saved). WCL-outage detection now keys
      off the cheap reports30 list (M+ reports exist + empty timeline) instead
      of reconstructed key runs. docs/abandoned-runs.md kept as design record
      with a removal note. Verified live: 4 stat tiles, breakdown without the
      factor, weights editor shows 10 factors.
- [x] 2026-07-12 — LFG import overlay replaced with a status line BELOW the
      compare cards (spinner + "Importing N players from LFG — cards fill in
      as each player settles"); the cards stay visible and usable during the
      import. Verified live mid-import via a synthesized paste event.
- [x] 2026-07-12 — Compare "Group by role" toggle switch: cards sort into
      Tanks / Healers / DPS sections (underlined color-coded headlines with
      counts; unknown-role and realm-unresolved cards get a trailing section),
      best recommendation first within each group, unscored cards keep add
      order at the end. Premade LFG parties are broken up into their role
      groups (dealer's choice — the paste parser already flattens parties, so
      no group identity exists to preserve). Verified live: TANKS 1 / DPS 3,
      87→84→83 ordering, toggle off restores the flat add-order grid.
- [x] 2026-07-12 — Role tint on compare cards, always on regardless of the
      toggle: a subtle top-down gradient (sky tank / emerald healer / red DPS)
      over the card background, present on loading skeletons too as soon as
      the role is known. Verified live in both flat and grouped modes.
- [x] 2026-07-12 — Compare loading cards now mirror the loaded layout: real
      name + role chip + spec/realm line as soon as the character resolves
      (skeleton lines before that), hero-number placeholder with the
      "recommendation" label, 7 label/value stat-row skeletons, and the
      "Crunching…" note at the bottom. Verified live during an LFG import.

- [x] 2026-07-12 — Changelog v2: entries are accordions (latest expanded with a
      CURRENT badge, older folded with change counts, chevron toggles);
      versions 0.0.1–0.0.4 backfilled from the real commit history as
      user-facing summaries; logo reverted to the W tile with a much subtler
      glow (swords read generic-fantasy + glow was excessive). Verified live.
- [x] 2026-07-12 — Changelog system: src/shared/changelog.ts (entries newest
      first, APP_VERSION derived from the top entry, starting at 0.0.5),
      "v0.0.5 · Changelog" footer at the bottom of the sidebar opening a modal
      (backdrop + Escape/X close), package.json synced to 0.0.5, and a
      maintenance rule added to CLAUDE.md (every behavior-changing session
      appends an entry + bumps the patch version). Verified live.
- [x] 2026-07-12 — LFG paste refinements: `group` members are skipped (your own
      party — only `queue` becomes cards; group-only pastes yield nothing);
      role badge moved inline next to the card name; compare cards show the
      spec-signature metric (Ebon Might / Stars per Meta, parse-colored) as a
      stats row — the generic Active Time proxy is deliberately not shown.
      Verified live: group+queue paste made exactly 3 cards, Iari excluded.
- [x] 2026-07-12 — Compare/metric polish: role chip (TANK sky / HEALER emerald /
      DPS red) on every compare card; LFG import overlay re-anchored to a
      non-scrolling wrapper so it covers the viewport at any scroll position
      (verified mid-import while scrolled to the bottom); spec-metric table
      cells color-graded with the parse gradient driven by the SAME curves
      Statistics uses — Stars/Meta top tier now 4.5+ (was 5), Ebon Might 90%+,
      Active Time deliberately uncolored. Verified live on Subaruu
      (4.5/4.6 orange · 4.3/4.1 purple).
- [x] 2026-07-12 — UI polish round after the icons landed: global cursor fix
      (Tailwind v4 dropped the default pointer on <button> — one CSS rule for
      buttons/[role=button]/links covers recents, favorites and every icon);
      profile name row now ONE vertically-centered line (items-center, the old
      items-baseline + translate hacks floated icons above the text); ↻ fix —
      the spinner cleared instantly because fetching hits 0 between
      invalidation and refetch start (refresh DID work, it just looked dead) →
      1.5s grace window, verified spinning mid-refetch; table link icons moved
      to a fixed-width gutter BEFORE dungeon names so they column-align;
      Comments Post button moved under the textarea (right-aligned); sidebar
      logo is now a Swords icon with a soft gold glow instead of the "W".
- [x] 2026-07-12 — Real icons via lucide-react (inline SVG, CSP-safe): sort
      chevrons, table ExternalLink, Star/Ban/RotateCw in the header, Crown/
      MessageSquare/Ban/X on compare cards, sidebar Star/Ban/Settings-gear/
      region ChevronDown, Menu/X hamburger, Check/X/ArrowRight in Import,
      X in Comments, Loader2 spinner. All emoji glyphs gone.
- [x] 2026-07-12 — Global LFG paste-to-compare: Ctrl+V anywhere parses the
      raider.io LFG export (shared/lfg.ts — "{count}-{Name}-{realm-slug}",
      first-two-dashes split so hyphenated realms survive, nested arrays =
      parties, region field, dedupe; 4 unit tests), merges everyone into
      Compare and switches view with an "Importing N players from LFG" overlay
      that dismisses when queries settle (60s hard cap). Verified live with
      the user's 11-player sample: all cards created + populated. Image pastes
      still go to ImportView's OCR handler; Import page now mentions the
      magnifying-glass → Ctrl+V flow.
- [x] 2026-07-12 — Compare card cap removed (was a silent 6-card refusal);
      11+ cards verified live.
- [x] 2026-07-12 — Per-spec defining-stat column + "Spec Metric" ranking factor
      (weight 8): Augmentation → Ebon Might uptime (Buffs-table union uptime ≈
      the Aug's own windows; Fazo 84–95% live), Devourer → Collapsing Stars per
      Void Metamorphosis window (player's own star casts ÷ meta windows —
      the REAL meta aura is the same-named entry with the longest avg duration
      per use, verified vs a 1027-use tick aura; Subaruu 4.1–4.6 live), all
      other specs → active-time share (casting uptime, the universal skill
      proxy). Data rides the existing per-fight query (now + Casts/Buffs/fights
      sub-queries, cache key fightStats5, 30d); column header adapts per spec;
      nulls are excluded everywhere (never fabricated). 5 new tests incl.
      live-JSON-shaped fixtures.
- [x] 2026-07-12 — Render persistence: server honors DATA_DIR env; render.yaml
      documents the paid-disk mount (/var/data) — free tier disks don't exist,
      so DEPLOY.md states that honestly (ephemeral on free, persistent via
      Starter + disk).
- [x] 2026-07-12 — Settings "Reset database": full wipe (cache + comments +
      favorites + blacklist + recents + settings) behind a confirm whose button
      is disabled with a live countdown ("Confirm in 5…4…"); verified live at
      "Confirm in 4…" then cancelled.

- [x] 2026-07-12 — Deploy prep for showing friends (InfinityFree can't run
      Node — static/PHP only): render.yaml blueprint (free tier, Node 24
      pinned for node:sqlite, ELECTRON_SKIP_BINARY_DOWNLOAD, HOST=0.0.0.0,
      secrets prompted in dashboard), engines >=23 in package.json, DEPLOY.md
      with Render steps + cloudflared-tunnel alternative + free-tier caveats
      (sleeps, ephemeral SQLite = comments/blacklist reset, shared state, no
      auth). Verified locally with Render-style env: static 200 + /api/invoke
      answers on HOST=0.0.0.0. Remaining USER steps: create GitHub repo, push,
      New→Blueprint on render.com, paste the 4 API keys.
- [x] 2026-07-09 — Ranking rework round 4 (root causes found via Andymeow +
      Speculation): (1) headline metrics anchored on each dungeon's HIGHEST
      logged key, so one depleted junk log (e.g. a +26 parse-2) dragged Best
      Avg Parse to 87.5 when the table showed all 100s — new peakBestParses()
      anchors on the rio best-run level (fallback: max logged), ONE best parse
      per dungeon; Best Avg Parse, Peak Parse Brackets (now exactly ≤8 values,
      min 4 dungeons) and the deaths/kicks fight sample all use it. (2) Parse
      Consistency was a stddev over all near-peak parses — volume loggers
      (Speculation: 202 fights) got ~0 by sampling bias, and stddev even
      punishes mixing 100s with 80s. Now = share of near-peak parses ≥ blue
      ("how often do they deliver at their ceiling"); Consistent/Streaky tags
      moved to the same metric. Live before → after: Andymeow 67→89,
      Speculation 70→84 (still loses real points to 1.4 deaths/run + 36%
      abandons), Iari 68→78, Augstaticlol 41. Ordering and spread finally
      match reality; Andymeow's card reads 100.0.
- [x] 2026-07-09 — Compare typeahead BUG FIX: suggestions rendered behind the
      cards and clicks hit the cards instead — the Add-players card's rise
      animation creates a stacking context, so the later card row painted over
      the dropdown. Card got `relative z-20`; verified with real CDP mouse
      input: dropdown on top, clicking a suggestion adds the card.
- [x] 2026-07-09 — Ranking rework round 3 (score curve + volatility):
      consideration-range setting REMOVED end-to-end (types, channels, api,
      hook, Settings card) — M+ Score now uses a fixed 0–4500 TOP-HEAVY curve,
      (s/4500)^2.5: 3000→36 · 3500→53 · 3800→65 · 4000→74 · 4300→88 · 4500→100,
      so 4.3k finally towers over 4.0k. Consistency curve eased at the top
      (±5→100, −4/pt after) so elite players can actually max it; brackets
      green 30→25. Reachability math + live check: elite ≈95+, god-parse 3.8k
      ≈88, Fazo 69, Iari 68, Augstaticlol 40 — floor and ceiling both moved.
- [x] 2026-07-09 — Ranking rework round 2 (volatility + peak-window consistency):
      Parse Consistency now measures ONLY parses within 2 levels of each
      dungeon's peak (peakConsistency in dungeons.ts, pooled stddev, min 5,
      ±25 → 0 — low-key farm runs no longer pad the number). Harsher curves for
      spread: brackets green 30/blue 55/purple 80, deaths ×30, median parse
      curved (m/100)^1.6. New defaults per the core-four philosophy: score 30 ·
      brackets 25 · consistency 20 · deaths 15, rest minor (5/5/5/3/3/2);
      previous sets (incl. the user's patched 25/30 state) added to the legacy
      auto-upgrade list. Verified live: Fazo 86→71, Qldurtms 67 despite 4353
      score (47% abandons + streaky brackets) — the 60–80 pileup is opening up.
- [x] 2026-07-09 — Statistics breakdown readability: rows now read
      "value/100 · +X.X pts" with "N% of weight" next to the label, sorted by
      contribution (no-data last), and the card explains the whole model in one
      sentence (grade each factor 0–100 → weighted average IS the score).
- [x] 2026-07-09 — Scouting table: parse number leads again with @+N as a
      trailing suffix — off-level rows no longer break the column's left edge
      (this was the residual "alignment looks off").
- [x] 2026-07-09 — UI feedback round: default weights parseConsistency 10→25 +
      parseBrackets 10→25 (previous default sets added to the legacy-upgrade
      list; this machine's stored set was hand-customized — brackets 30 kept,
      consistency bumped to 25 in place). Table numeric columns now LEFT-align
      under their headers (SortTh default flipped, all td cells follow, sort
      hitbox keeps full width); external-link icons borderless + 18px with
      hover scale, RIO's black favicon CSS-inverted to white; profile header
      only wraps below lg (was wrapping weird on desktop); Trends dungeon chips
      show abbreviations (rio short_name when available — SR/NPX/AA/SEAT — else
      initials) with full name as tooltip, chips never wrap to two lines.
      All verified live via CDP screenshots.
- [x] 2026-07-09 — BUG FIX (user-reported): switching characters duplicated the
      profile header infinitely — the session-18 profile-switch animation gave
      PlayerHeader and the panels div the SAME sibling key (the player id),
      which breaks React reconciliation. Keys now prefixed (hdr:/panels:).
      Verified live: 3 character switches → exactly 1 header + 1 nav in the DOM.
- [x] 2026-07-09 — Ranking: Peak Parse Brackets factor (default weight 10) —
      counts grey/green/blue/purple/orange parses at each dungeon's peak key
      (grey 0 · green 40 · blue 60 · purple 75 · orange 100, count-weighted,
      min 5 parses). Shows in Statistics + Settings automatically; stored
      weights gain the key via the defaults merge. Verified live on Fazo
      (69 × w10 → 5.7). +1 test (45 total).
- [x] 2026-07-09 — Tab bar hover indicator: dim second bar slides to the
      hovered tab under the gold active bar; clears on mouse-leave.
- [x] 2026-07-09 — Profile switch animation: header + tab panels are keyed by
      player and re-run their rise animations on switch — no more abrupt swap.
- [x] 2026-07-09 — Scouting table: "@+N" renders as a PREFIX so Best Parse
      numbers stay right-anchored; whole header cell is now the sort hitbox
      (full-width padded button); parse/deaths/kicks numbers bumped to
      14–14.5px, WCL per-dungeon table numbers to 14.5px.
- [x] 2026-07-09 — Player name click-to-copy (pointer cursor, hover dim,
      "copied" pop chip).
- [x] 2026-07-09 — M+ card subtexts parallel: "across 8 dungeons' peak keys" /
      "across 8 peak-key logs" ×2, loading variants aligned.
- [x] 2026-07-09 — External links now show each site's real favicon (WCL from
      assets.rpglogs.com, RIO from cdn.raiderio.net, Raidbots + WoW armory
      icons; CSP img-src allowlisted). Google's favicon service turned out
      unreachable → each icon URL curl-verified 200; onError falls back to the
      old colored text chip so links survive offline/rot.
- [x] 2026-07-09 — Recommendation number: while sources settle the header shows
      shuffling digits + "computing…" instead of nothing (reads as live math).
- [x] 2026-07-09 — Trends: dungeon filter chip row (All dungeons + present
      dungeons); filters parses AND rio runs (name-normalized), feeds all cards.
- [x] 2026-07-09 — Import: failed lookups (red ✕) are excluded from Rank and
      labeled "— excluded from Rank" (were silently counted + sent to Compare
      as pending).
- [x] 2026-07-09 — Responsiveness: sidebar becomes a slide-in overlay with a
      ☰/✕ toggle + backdrop below 1024px (Electron ≥1100px unaffected);
      StatRowSkeleton mirrors the loaded cards' responsive columns (2→3→all).
      Verified via CDP viewport emulation at 390×844: cards stack, tables
      scroll, hamburger opens/closes the overlay.

- [x] 2026-07-09 — M+ tab headline cards: "Highest Timed" → "Best Avg Parse"
      (parse-colored mean of per-dungeon best parses at peak keys, skeleton
      while the timeline loads) and "Avg Key Level" → "Avg Deaths" (peak-key
      fight stats, <0.5 green / ≤1 gold / >1 red, placed right of Best Avg
      Parse). Final order Season Score · Best Avg Parse · Avg Deaths · Keys
      This Week · Abandon Rate — verified live on Fazo (87.4 / 0.3 across 8
      logs). bestKeyFights now exposed from useAnalysis.
- [x] 2026-07-09 — Ranking weights UX: numbers-first — rows show label + weight
      only; clicking a row highlights it and expands its slider beneath (one at
      a time, click again to collapse). Save/Reset unchanged. Verified live.
- [x] 2026-07-09 — Verification pass over the session-15 work (live CDP + web
      build): prod build green; `npm run web` serves on 127.0.0.1 with the new
      cache-stats channel and new weight defaults on a fresh DB; ↻ spins on
      manual refresh (screenshot mid-spin) and fight stats show real values;
      Compare verified end-to-end — new card layout, adds via recents chips,
      and the crown MOVES to the next-best card after removing the crowned one
      (3-card test). Also: scripts/shot.ts now prints Runtime.evaluate JS
      errors (a silent SyntaxError cost several screenshots this session).
- [x] 2026-07-09 — Ranking weights rework: averageKeyLevel factor REMOVED (type,
      defaults, factor spec, slider); new defaults 40 M+ / 15 median parse /
      15 deaths / 10 consistency / 10 highest timed / 8 recent activity /
      5 abandoned / 5 interrupts / 3 improvement. Stored weight sets that exactly
      equal any PREVIOUS default set auto-upgrade to the new defaults (real
      customizations untouched) — verified live: sliders show the new values.
- [x] 2026-07-09 — Tags: abandon-based tags removed entirely (incomplete dataset);
      death thresholds now <0.5 rarely dies · 0.5–1 no tag · >1 dies a lot.
- [x] 2026-07-09 — WCL tab: raid/Sporefall selector and view removed — zero WCL
      points can ever go to raid data; Best/Median Average cards show 1 decimal.
      Verified live on Fazo (87.4 / 75.7).
- [x] 2026-07-09 — Compare card: single hero number (recommendation /100), avg
      best parse moved into the stats list as a parse-colored row; crown-vanish
      bug fixed (removed card's score is pruned so the crown moves to the next
      best).
- [x] 2026-07-09 — Profile ↻ spins ONLY on manual refresh (was: any in-flight
      query for the player, incl. first profile load). Verified live: fight-stats
      still loading, icon static.
- [x] 2026-07-09 — Profile header: WCL / RIO / SIM (Raidbots quick sim) / ARMORY
      link chips in the meta row, brand-colored, open externally. All URLs built
      from the character key (WCL resolves name-based; no extra API calls).
- [x] 2026-07-09 — "?" chip glyph nudged up (pt-px → pb-px in HelpTip).
- [x] 2026-07-09 — Settings: new Data & Cache card — live row count + on-disk
      size of the API cache and a "Clear cached API data" button (favorites /
      comments / blacklist / settings untouched; renderer queries invalidated).
- [x] 2026-07-09 — Web page-frame: browser build renders as a centered page
      (max-w 1720px, rounded border, breathing room) — Electron untouched. Safe
      responsive pass: stat grids collapse 5→3→2 / 4→2 below 1024px (web-only
      territory; Electron min-width 1100 unaffected), wide tables scroll inside
      their cards, header rows wrap, Settings weights grid 2→1 col.
- [x] 2026-07-09 — AUDIT FIX fight-stats zero poisoning: getFightStats only
      caches when the report answered with BOTH Deaths and Interrupts tables —
      null report/table no longer writes 0/0 for 30 days.
- [x] 2026-07-09 — AUDIT FIX outage armor for reports30: cachedSince accepts a
      per-call isEmpty predicate; reports30 passes reports.length===0, so an
      outage's {meta, reports:[]} snapshot gets the 5-min empty TTL and the
      empty-refetch armor instead of a 3-day extension (was also suppressing the
      wclDegraded banner). +2 Store tests.
- [x] 2026-07-09 — AUDIT FIX force-refresh: isForced is boundary-aware (iari no
      longer forces iarina) and refreshedAt prunes day-old entries. +1 test.
- [x] 2026-07-09 — AUDIT FIX in-flight dedup: cached/cachedSince coalesce
      concurrent identical fetches into one upstream request (cold profile open
      fetched the same rio profile ~3×). +1 test.
- [x] 2026-07-09 — AUDIT FIX web server binds 127.0.0.1 by default (HOST env
      opts into LAN exposure); fetchJson hard 30s timeout → typed NETWORK error;
      OCR parseScreenshot serialized (shared tesseract worker + PSM state);
      wclDegraded requires timeline.isSuccess (query errors no longer fake an
      outage); ImportView ResolveCell resolves cached-instant lookups (effect
      keyed on player id); parseHash lowercases deep-link names; typeahead
      highlight clamped when the -realm filter narrows results.
- [x] 2026-07-08 — "Parses broken by API usage changes": NOT a code regression —
      diagnosed as the ongoing WCL upstream outage: the v2 API returns null for
      character rankings (encounterRankings AND zoneRankings, every character, every
      partition, overall and bracket) while reports still work and the WCL WEBSITE
      still shows the numbers (verified live with probe angles 8/9 + a page fetch).
      Cached players survived via the outage armor; uncached players had nothing.
      App-side hardening: (a) empty results now cache with a short 5-min TTL so
      fresh characters heal right after WCL recovers (was: stuck 30 min per retry);
      (b) amber outage notice on M+ & Trends when logged keystone runs exist but the
      parse timeline is empty — that combination only happens during this outage;
      (c) 6 new Store unit tests (in-memory node:sqlite) covering armor, extension,
      empty-TTL and force-refresh.
- [x] 2026-07-08 — Refresh-character-data button: ↻ in the profile header (spins
      while anything refetches). Main-process `Store.forceRefresh(playerId)` marks
      rows fetched before the click as not-servable instead of DELETING them — so a
      refresh during a WCL outage retries the API but the armor still restores the
      held parses (verified live: refreshed Iari mid-outage, all parses survived);
      renderer invalidates every TanStack query embedding the playerId.
- [x] 2026-07-08 — WCL usage cut, measured with rateLimitData: cold profile open was
      66 pts (timeline 10, zoneRankings×2 11, keyRuns 26, fightStats 17, zones 2) →
      ~54 cold and ~0 warm. Changes: (a) zoneRankings no longer fetched on profile
      open — ranking median + WCL-tab M+ stats derive from the timeline; raid
      rankings fetch lazily only when the raid view is opened; (b) one recentReports
      fetch (limit 30) now serves both the WCL tab list and the key-run scan;
      (c) `cachedSince`: past TTL, cached WCL data is served up to 3 days when
      Raider.IO shows no run since fetch (+2h upload grace) — repeat scouting of
      inactive players costs ~0 points; (d) outage armor: empty payloads never get
      the extension, and a refetch that returns empty while non-empty data is cached
      serves the cache (verified live during a real WCL rankings outage).
- [x] 2026-07-08 — Interrupts stuck at 0 (Mekø-Ravencrest): root cause was a
      poisoned cache — profiles opened between the two parser fixes cached zeros
      under fightStats3 for 30 days. Key bumped to fightStats4 + name matching now
      accepts realm-suffixed table names ("Mekø-Ravencrest"). Verified live: Mekø
      shows 11–37 interrupts per peak key.
- [x] 2026-07-08 — Compare: bright parse-colored "avg best parse" number (mean of
      per-dungeon best parses at peak keys) next to the recommendation on each card.
- [x] 2026-07-08 — Tags from peak-key fights: Rarely dies / Dies a lot (avg deaths ≤0.5 / ≥2.5),
      Active kicker (≥15/run) / Never kicks (<3/run, never applied to healers);
      min 5 logged peak fights before judging.
- [x] 2026-07-08 — Season Score card always has a subtext: prev-season score →
      season name → "no prior season data".
- [x] 2026-07-08 — "?" chips truly centered: tracking-normal kills inherited
      letter-spacing from Card titles (measured dx=0.00 via DOM probe).
- [x] 2026-07-08 — Deep links (#region/realm/name) now switch back to the player
      view when triggered from Compare/Import/Settings.
- [x] 2026-07-08 — Scouting table overhaul: Time + Median % columns removed; Deaths
      and Interrupts columns added, counted from the WCL Deaths/Interrupts tables of
      each row's linked best-parse fight (batched aliased query, per-fight 30-day
      cache; Interrupts JSON nests players under per-ability `details` — verified
      against live report JSON). Two new ranking factors (bestKeyDeaths /
      bestKeyInterrupts, default weight 5 each, auto-migrated) over peak-key fights.
- [x] 2026-07-08 — Sortable tables everywhere: shared useTableSort + SortTh in ui.tsx
      (click = desc, click again = asc, nulls last); applied to scouting table,
      Recent Runs, History, WCL per-dungeon + per-boss tables.
- [x] 2026-07-08 — M+ score consideration range replaces the fixed 3800 cap:
      Settings card with min/max (e.g. 3500–4300 → 0/100 outside, linear inside),
      stored setting, default 0–3800 preserves old behavior; invalid/inverted ranges
      fall back to default.
- [x] 2026-07-08 — Key-level "20+" audit: every threshold checked (Trends chips,
      consistency windows, tags, abandon stats) — all already inclusive (`>=`); doc
      comment added at the Trends chips. No exclusive comparison found.
- [x] 2026-07-08 — Trends chart tooltip fixed: custom tooltip labels the hover value
      as "N percentile vs same key level" and shows the run's actual whole-dungeon
      throughput separately ("247.1K DPS over the whole run"), plus dungeon +key and
      rolling avg.
- [x] 2026-07-08 — Statistics provenance: every ranking factor row has a "?" HelpTip
      describing which API the number comes from and how it's normalized (source
      field on RankingFactor).
- [x] 2026-07-08 — Player tags no longer pop in one by one: header shows skeleton
      chips while any source is loading (settling flag) and the final tags land as
      one batch with the rise animation.
- [x] 2026-07-08 — Loading skeletons mirror the loaded layout: StatRowSkeleton +
      TableCardSkeleton in ui.tsx; M+ tab (5 stats + 2 table cards), WCL tab (4 stats
      + table), Statistics (summary + breakdown shape), History (table card).
- [x] 2026-07-08 — Search `-realm` suffix: "fazo-twisting" queries the name part and
      filters results to realms starting with the suffix (slug or display name);
      dropdown hint + sidebar caption updated; Enter fallback unchanged.
- [x] 2026-07-08 — Settings API Usage card: "Check now" calls the WCL rateLimitData
      query (points spent / hourly limit / reset, colored bar); note explains
      Blizzard/Raider.IO expose no usage endpoint (429-based limits).
- [x] 2026-07-08 — Tag badges use the same HoverTip bubble as the "?" chips (shared
      HoverTip component; HelpTip is now a thin wrapper over it).
- [x] 2026-07-08 — UI polish: "?" glyph optically centered (leading-none + pt-px);
      region selector rebuilt as a custom dropdown with rotating chevron and proper
      right padding.
- [x] 2026-07-08 — Shared UI kit adopted: kit ChipGroup replaces local copies in
      Trends + WCL tabs; kit Button/Input replace ad-hoc clusters in Settings,
      Compare (clear-all, realm picks, recents chips, realm input) and Import (rank
      button, realm chips, realm inputs); Sidebar uses the new RegionSelect.
- [x] 2026-07-08 — Favorites UX: star-on-hover on recent-list rows + drag a recent
      onto Favorites (was: subtle star next to the profile-header name only)
- [x] 2026-07-08 — Region-strict everywhere: searchCharacters drops cross-region
      matches when a region is active (was region-first sort with gold-badged extras);
      typeahead badge de-golded; import/compare resolution inherits the same filter
- [x] 2026-07-08 — Blacklist players: completed the "everywhere" treatment — sidebar
      favorites/recents rows now show ⛔ + red name/bg for blacklisted players
      (header chip/border, compare-card treatment and typeahead red rows already
      existed; add/remove via header + compare buttons)
- [x] 2026-07-08 — Web client verified end-to-end: `npm run web` builds + serves the
      renderer over HTTP with POST /api/invoke dispatching to the same channelHandlers
      (curl-checked realms/zones/comments + unknown-channel error; secrets and SQLite
      stay server-side in .webdata); full profile renders served from :8787; Electron
      build unchanged. Transport picks IPC when window.api exists, fetch otherwise.
- [x] 2026-07-08 — UI: HelpTip "?" chips (pure-CSS hover tooltip) on Card titles and
      Stat labels explaining data provenance — M+ stats + scouting/recent cards, Trends
      cards, WCL averages + per-dungeon card, Statistics summary/breakdown, abandoned
      runs
- [x] 2026-07-08 — UI: sane text selection — body user-select:none, content opts back
      in via .selectable (header name/realm, all data table bodies, comments, summary,
      report list) + inputs/textareas; Ctrl+A now selects content only
- [x] 2026-07-08 — Ranking weights moved to an app-level Settings view (⚙ in the
      sidebar mode row); profile Statistics keeps the read-only breakdown with a
      pointer. New defaults: M+ Score 35 (was 25), Highest Timed Key 10 (was 15),
      Abandoned Keys 10 (was 15); FACTOR_LABELS exported from ranking.ts
- [x] 2026-07-08 — OCR EMEA coverage: langs eng+spa+nor+swe+deu+fra+por+rus (full
      Latin-1 name charset; dan rejected — caused ñ→fi wrong-letter reads). Verified on
      generated emea-sample.tmp.png (probe angle 10): 8/8 names detected, residual
      misses only strip diacritics to base ASCII, which rio search resolves
      (confirmed "bjorn" matches Björn/Bjôrn). OCR cache key → ocr4.
- [x] 2026-07-08 — Notes → comments: per-player comment list (post/delete, SQLite
      `comments` table, legacy notes auto-migrated to first comments), Comments tab
      replaces Notes; shift+click on ANY blacklist button (header + compare cards)
      opens a QuickComment popover; compare cards show a 💬 indicator that jumps to
      the profile's Comments tab; header un-clipped so popovers can escape it
- [x] 2026-07-08 — Favourites excluded from Recent (sidebar filters favorites out of
      the recent list)
- [x] 2026-07-08 — Compare: Clear-all button (aside of the add card, hides when empty);
      recents chips fixed via functional setKeys (same-tick adds clobbered each other
      through a stale closure); cards + crown now hold back behind a "Crunching…"
      skeleton until every source settled (new `settling` flag on useAnalysis)
- [x] 2026-07-08 — Trends: summary cards (parse trend, average parse, consistency,
      last logged) now computed from the SAME filtered points as the charts; card subs
      say when the filter starves them (needs 4+ runs)
- [x] 2026-07-08 — M+ tab: player tags (shared/analysis/tags.ts — deterministic
      good/bad badges with min-sample guards: times/depletes keys, very active/inactive,
      rarely/often abandons, high/low parses, improving/declining, consistent/streaky)
      rendered under the header meta bar with tooltip justifications; 5 new tests
- [x] 2026-07-08 — M+ tab: run rows click through to the exact WCL fight
      (encounterRankings ranks carry report{code,fightID}; timeline v4 exposes them;
      scouting rows open the best-parse log at the shown level, recent runs match
      dungeon+level+closest-time within 3h; ↗ affordance, verified URLs resolve)
- [x] 2026-07-08 — Abandoned runs: moved off the M+ tab to Statistics as shared
      AbandonedRunsCard with real loading state (skeleton while WCL reports scan runs,
      empty state only once settled); M+ Abandon Rate stat shows skeleton while loading
- [x] 2026-07-08 — M+ tab + Trends: correct dungeon parses (CORE) — encounterRankings
      now byBracket: true (percentile within the run's key level, like the WCL character
      page). Verified vs WCL char 109308183 (Iari-Ravencrest, zone 47): all 8 dungeons'
      Best %/Median % match the page exactly, API-level (probe angle 9) and in-app.
- [x] 2026-07-08 — WCL tab: per-dungeon max-key table (max key, best/median @ max,
      consistency within 2 levels) via encounterRankings `bracketData` key levels
- [x] 2026-07-08 — M+ tab as decision landing page: per-dungeon scouting table
      (rio best runs ⋈ WCL parses at that key level), Blizzard chip card folded in
- [x] 2026-07-08 — Abandoned-run analysis replaces "reliability": WCL report-fight
      reconstruction (research findings in CLAUDE.md), abandon-rate per key level on
      M+ tab + ranking factor `abandonRate` (weights auto-migrate)
- [x] 2026-07-08 — Import: name-column OCR (header-anchored crop + 4× upscale), eng+rus,
      auto realm resolution via search, Rank → Compare with placeholder cards
- [x] 2026-07-08 — Compare: shared character typeahead + wrapping card grid
- [x] 2026-07-08 — Full app build, phases 1–4 (see CLAUDE.md session log)
- [x] 2026-07-08 — Lexend font swap + single-field character search typeahead
