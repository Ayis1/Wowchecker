# Task backlog

Add tasks under **Backlog** (one `- [ ]` line each, most important first).
Tell Claude "work on the tasks" and it will take them top-down, move finished
items to **Done** with a date, and note anything learned in CLAUDE.md's session log.

## Backlog

## In progress

## Done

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
