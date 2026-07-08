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
