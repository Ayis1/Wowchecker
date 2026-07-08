# Wowchecker — Claude context

OP.GG-style WoW Mythic+ scouting desktop app. Electron 43 + React 19 + TS + Tailwind v4
(electron-vite 5, Recharts, TanStack Query, node:sqlite, tesseract.js). Font: Lexend only.

## Workflow with the user

- **TASKS.md** is the backlog. When the user says "work on the tasks" (or names one),
  read TASKS.md, do the top unchecked item(s), check them off, and add a line to the
  session log below. Ask only if a task is genuinely ambiguous.
- Keep this file lean; append one short bullet per work session to the log.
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
