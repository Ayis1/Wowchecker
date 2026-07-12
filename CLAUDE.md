# Wowchecker — Claude context

OP.GG-style WoW Mythic+ scouting desktop app. Electron 43 + React 19 + TS + Tailwind v4
(electron-vite 5, Recharts, TanStack Query, node:sqlite, tesseract.js). Font: Lexend only.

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

- **2026-07-12 (36)**: Render persistence root-caused + backlog triage, no app
  code. DB wiped on deploy because the service is BLUEPRINT MANAGED — dashboard
  disk/env alone don't stick; render.yaml now carries plan:starter + disk
  (/var/data) + DATA_DIR envVar as source of truth (DEPLOY.md updated with the
  Shell verification steps). Verified via live /api/invoke favorites probe:
  wrote a test favorite, gone after user's deploy → DB was on ephemeral FS.
  User must push + let Render sync, then re-run the favorite/restart test.
  11 compare/UI tasks added to TASKS.md (toggle no-refetch + persistence,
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
