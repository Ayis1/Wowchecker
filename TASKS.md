# Task backlog

Add tasks under **Backlog** (one `- [ ]` line each, most important first).
Tell Claude "work on the tasks" and it will take them top-down, move finished
items to **Done** with a date, and note anything learned in CLAUDE.md's session log.

## Backlog

- [ ] **Trends: timeframe + key-level filters** — Quick filter chips above the charts:
  timeframe (2w / 1m / season / all) and min key level (e.g. 20+). Filters apply to the
  parse timeline and weekly charts. One row, instant, no submit button.

- [ ] **Web client** — Make the same app deployable on the web with minimal divergence:
  renderer is already plain React; replace the IPC bridge with an HTTP API (small
  Node server exposing the same typed endpoints, secrets stay server-side, SQLite cache
  server-side). Keep Electron build working from the same codebase (adapter behind
  `window.api`).

- [ ] **Blacklist players** — Local blacklist (SQLite, like favorites): mark a player;
  their cards/headers/search results render with a red warning treatment everywhere.
  Add/remove from the player header and compare cards. (Full accounts system is out of
  scope — this is the local-first version.)

- [ ] **Region-strict everywhere** — When a region is selected, never fetch or show
  cross-region results: search typeahead drops other-region matches entirely (no
  gold-badged extras), import resolution only searches the active region.

- [ ] **Favorites UX** — Make favoriting discoverable: the star currently sits next to
  the character name in the profile header (too subtle). Add star-on-hover directly on
  recent-list rows, and support dragging a recent onto the Favorites section.

- [ ] **Shared UI component kit** — Extract Button (primary/ghost/danger × sm/md),
  Input, Select, Chip/Toggle group into `components/kit.tsx` and replace the ad-hoc
  Tailwind clusters across Sidebar, tabs, Compare, Import, Settings for consistency.

## In progress

## Done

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
