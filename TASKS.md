# Task backlog

Add tasks under **Backlog** (one `- [ ]` line each, most important first).
Tell Claude "work on the tasks" and it will take them top-down, move finished
items to **Done** with a date, and note anything learned in CLAUDE.md's session log.

## Backlog

- [ ] **Favorites UX** — Make favoriting discoverable: the star currently sits next to
  the character name in the profile header (too subtle). Add star-on-hover directly on
  recent-list rows, and support dragging a recent onto the Favorites section.

- [ ] **Shared UI component kit** — Extract Button (primary/ghost/danger × sm/md),
  Input, Select, Chip/Toggle group into `components/kit.tsx` and replace the ad-hoc
  Tailwind clusters across Sidebar, tabs, Compare, Import, Settings for consistency.

## In progress

## Done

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
