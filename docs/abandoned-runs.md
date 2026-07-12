# Abandoned runs — how they are detected, computed, and where to improve

> **WIP — FLAG-DISABLED 2026-07-12**: the feature is a work in progress and
> ships disabled behind `ABANDONED_RUNS_ENABLED` in `src/shared/flags.ts` —
> the logged-runs-only sample is too incomplete to judge anyone by yet, and
> the per-report scan costs ~24 WCL points per profile open. All code is in
> the tree (fetch, ranking factor, UI); flipping that one flag re-enables
> everything. The improvements below are the development starting point.

Audited 2026-07-10. Code references are to the current tree.

## What "abandoned" means here

No API exposes a player's failed/incomplete keys. Raider.io only shows completed
runs; Blizzard has no key-history endpoint. The only observable signal is a
**Warcraft Logs report that starts a keystone but never reaches a completion
fight** for that dungeon + level. Therefore:

- The stat covers **logged runs only** and every UI surface labels it that way.
- A log cut short (logger left, client crashed) is indistinguishable from the
  group giving up. This is inherent, not a bug.

## Current pipeline

```
raider.io profile ──► lastActivityMs ──► cache-freshness extension
                                              │
WCL recentReports(limit:30)  ──►  filter M+ zone, take 12  ──►  1 aliased GQL
   (getReportsRaw,                 (REPORTS_TO_SCAN)             query: fights +
    wcl:reports30, TTL 900s)                                     actors per report
                                              │
                              reconstruct WclKeyRun[] (getKeyRuns,
                              wcl:keyRuns, TTL 1800s, 3-day activity extension)
                                              │
                    computeAbandonStats (shared/analysis/abandon.ts)
                                              │
        ┌──────────────┬────────────────┬─────────────────┬───────────────┐
   AbandonedRunsCard   ranking factor   summary sentence   wclDegraded
   (Statistics tab)    `abandonRate`    (summary.ts)       outage detection
```

### 1. Report list — `getReportsRaw` (src/main/api/warcraftlogs.ts)

One GraphQL query fetches the character's **30 most recent reports**
(`recentReports(limit: 30)`) with code/title/times/zone. Cached under
`wcl:reports30` for 15 min, extended up to 3 days via `cachedSince` when
raider.io shows no run newer than the fetch. The same payload also serves the
WCL tab's report list, so the abandon scan adds no extra query here. A
shape-aware `isEmpty` predicate keeps outage snapshots (`{meta, reports: []}`)
on the short 5-minute empty-TTL instead of the full one.

### 2. Key-run reconstruction — `getKeyRuns` (src/main/api/warcraftlogs.ts)

- Filters the 30 reports to those whose **report zone name** matches
  `/mythic\+/i`, keeps the newest **12** (`REPORTS_TO_SCAN`).
- Sends **one aliased query** (`r0…r11`) fetching, per report:
  `masterData.actors(type: "Player")` and
  `fights { encounterID name kill keystoneLevel keystoneBonus startTime friendlyPlayers }`.
- Per report, resolves the character's actor id(s) by case-insensitive name
  match, and when the actor carries a `server`, a normalized realm-slug match
  (cross-realm safety).
- Keeps only fights with a `keystoneLevel` where the character is in
  `friendlyPlayers`, and groups them by **`encounterID|keystoneLevel`** — the
  fights of one key. A group is:
  - **completed** if any fight in it has `kill: true`;
  - **timed** if a kill fight has `keystoneBonus > 0` (null when not completed);
  - stamped `startTime = report.startTime + earliest fight start`.
- Result cached under `wcl:keyRuns` for 30 min with the same activity-based
  3-day extension, plus the force-refresh "armor" (rows marked unservable but
  kept as fallback, so refreshing during a WCL outage never blanks the card).

### 3. Aggregation — `computeAbandonStats` (src/shared/analysis/abandon.ts)

Pure function over `WclKeyRun[]`: totals, `abandonRate = abandoned/total`,
per-key-level breakdown (sorted desc), and `lastAbandonedAt`. Returns null on
an empty sample.

### 4. Consumers

- **AbandonedRunsCard** (Statistics tab): finished-vs-abandoned bar, top-5
  levels breakdown, last-abandoned timestamp; distinguishes "still scanning"
  from "no logged keys".
- **Ranking factor `abandonRate`** (shared/analysis/ranking.ts): score
  `clamp(100 − rate·250)` → 0% = 100, 20% = 50, ≥40% = 0. Default weight 5.
- **Summary** (shared/analysis/summary.ts): one sentence with counts.
- **Outage detection** (useAnalysis.ts): logged key runs existing while the
  parse timeline is empty ⇒ `wclDegraded` banner. Abandon plumbing is
  load-bearing for this — changes must preserve the "empty payloads cache only
  5 min" behavior.
- Abandon-based player tags were deliberately **removed** (2026-07-09): the
  logged-only sample is too incomplete to tag people with.

## Cost profile (measured, session 10)

The key-run scan is the **single most expensive WCL call in the app**:
~**26 points** per cold profile (vs fightStats 17, timeline 10, zones 2), out
of a ~54-point cold open. Warm opens cost ~0 thanks to `cachedSince`. The cost
is dominated by the 12 aliased `report { masterData fights }` sub-queries —
WCL prices each aliased report independently.

## Known limitations (accuracy)

1. **Rolling 30-report window.** A player who logs raids heavily may have very
   few M+ reports among their newest 30 — the sample can be tiny and the stat
   noisy. There is no pagination fallback.
2. **Same-dungeon-same-level merge.** Grouping by `encounterID|keystoneLevel`
   merges *distinct* keys run in one report at the same dungeon + level. An
   abandoned attempt followed by a completed re-run of the same key level
   counts as **one completed run** — abandons are systematically undercounted
   for exactly the players who deplete and re-run.
3. **Report-zone filter.** Reports are pre-filtered by the report's assigned
   zone name (`/mythic\+/i`). M+ fights inside a mixed report whose dominant
   zone is a raid are invisible to the scan. (Cheap to keep — the filter is
   what caps the aliased query at M+ reports — but worth knowing.)
4. **All M+ seasons look alike.** The zone-name regex matches any M+ season,
   so a window spanning a season boundary mixes old-season keys into the rate.
5. **Whole-scan cache granularity.** `wcl:keyRuns` caches the aggregate. When
   the TTL lapses and the player has new activity, all 12 reports are
   re-queried even though 11 of them are finished logs that can never change.

## Improvement options

Ordered by value; 1 unlocks 2 and 3.

### 1. Per-report immutable cache (biggest API saving)

Ended WCL reports never change. Mirror the `getFightStats` pattern
(`Store.cacheGet`/`cachePut`): cache each report's reconstructed runs as
`wcl:reportRuns:<code>:<char>` with a long TTL (30 days, like
`fightStats4`), query **only cache misses** in the aliased request, and treat a
still-live report (`endTime` within ~2h) as uncacheable or short-TTL.
Effect: a refresh after one new dungeon night queries 1–3 new reports instead
of 12 — steady-state cost drops from ~26 pts to low single digits, and the
26-pt hit happens once per report ever. Keep writing the aggregate result too
(or at least keep its empty-5-min semantics) so `wclDegraded` detection and the
force-refresh armor behave unchanged.

### 2. Fetch more runs (bigger sample)

Once per-report caching exists, depth is cheap because each report is paid for
once:

- Raise `REPORTS_TO_SCAN` from 12 toward all 30 fetched reports.
- When fewer than N M+ reports appear in the newest 30, paginate
  `recentReports` (it takes a `page` argument — verify against the live schema
  before relying on it) to reach older M+ logs for raid-heavy loggers.
- Both directly shrink limitation 1.

### 3. Persistent run accumulation (sample grows instead of rolling)

Per-report results cached for 30 days already imply most of this; going
further, persist reconstructed runs in their own SQLite table keyed by
`(reportCode, encounterId, keystoneLevel)` and union past runs with the fresh
window. The abandon sample then grows monotonically over the app's lifetime
instead of forgetting reports that fall out of the window. Requires a labeling
decision ("last N logged runs" vs "all runs seen since first scan") and
season/zone-scoped pruning so old seasons age out — the reliability rule
applies: never present it as full history.

### 4. Split merged duplicate keys (fixes the undercount)

Within a group, detect a second key start: sort the group's fights by
`startTime`; if a kill fight is followed by *more* fights at the same
dungeon + level (or the gap between consecutive fights exceeds a dungeon-timer
bound, ~45 min), start a new run. Turns "deplete, re-run, time it" into
1 abandoned + 1 completed instead of 1 completed. Pure reconstruction change in
`getKeyRuns`; cache-key bump (`wcl:keyRuns` → v2) required since cached
aggregates would disagree.

### 5. Smaller tweaks

- **Season scoping:** match the report zone name against the *current* M+ zone
  from `getCurrentZones()` instead of the generic regex, or expose a season
  filter in the card (addresses limitation 4).
- **Redundant activity probe:** `getKeyRuns` and its inner `getReportsRaw`
  each await `lastActivityMs` — harmless (rio profile is cached) but the inner
  one is enough if `getKeyRuns` ever stops wrapping in `cachedSince`.
- **Query trimming is not worth it:** the fields fetched per report are already
  minimal; `masterData.actors` is required for cross-realm actor matching.
  Savings live in caching granularity (option 1), not field selection.

## Invariants to preserve when changing any of this

- Label every surface "logged runs only"; never let accumulated samples read
  as full key history.
- Empty WCL payloads must keep the 5-minute cache (outage fast-heal), and
  non-empty cached data must survive an empty refetch (outage armor).
- `wclDegraded` relies on key runs being non-empty while the timeline is
  empty — keep the key-run scan independent of the rankings endpoints.
- Force-refresh must retry fetches without deleting served rows.
