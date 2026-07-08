# Wowchecker

An "OP.GG for WoW Mythic+" — a Windows desktop app for scouting Mythic+ applicants:
Raider.IO record, Warcraft Logs parses, trend analysis, and an explainable weighted
recommendation score, plus OCR import of Group Finder screenshots.

Built with Electron + React + TypeScript (electron-vite, Tailwind v4, Recharts,
TanStack Query, node:sqlite, tesseract.js).

## Setup

```sh
npm install
cp .env.example .env   # then fill in your API credentials
npm run dev
```

`.env` (never committed):

- `BLIZZARD_CLIENT_ID` / `BLIZZARD_CLIENT_SECRET` — create at https://develop.battle.net/access/clients
- `WCL_CLIENT_ID` / `WCL_CLIENT_SECRET` — create at https://www.warcraftlogs.com/api/clients

Credentials live only in the Electron **main** process; the renderer talks through
typed IPC and never sees tokens.

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | run the app (watches main + renderer) |
| `npm run build` | production bundle to `out/` |
| `npm test` | unit tests for the analysis engines |
| `npm run typecheck` | strict TS across all processes |
| `npm run smoke -- <name> <realm-slug> <region>` | live API smoke test without the UI |
| `npx tsx scripts/ocr-smoke.ts <image>` | OCR pipeline test |

## Features

- **Search** — single typeahead field: type 2+ letters and pick from live cross-realm
  character matches (raider.io search index; preferred region sorts first). A
  `name-realm` + Enter fallback covers unindexed characters.
- **Mythic+ tab** — season score, best run per dungeon, recent runs, reliability stats.
- **Warcraft Logs tab** — role-aware parse tables (healers→HPS, DPS→DPS, tanks→score/DPS
  with caveats), per-boss best/median, recent reports.
- **Trends tab** — every logged parse over time with rolling average, keys/week
  (timed vs depleted), season score progression, inactivity flag (>14 days).
- **Statistics tab** — deterministic player summary (every sentence traceable to a
  metric), recommendation breakdown with per-factor contributions, configurable weights.
- **Compare** — up to 6 players side by side, best pick crowned.
- **Import** — OCR a Group Finder screenshot (drop/paste/browse), auto-resolve
  `Name-Realm` applicants, rank the resolved set.
- **History / Notes / Favorites / Recents** — local, stored in SQLite under
  `%APPDATA%/wowchecker`.

## Honest data limitations

No API exposes a player's complete key history:

- Blizzard: best run per dungeon per season + current rating only. No attempts,
  no depletes, no run log. There is also **no character-name autocomplete API** —
  lookups need an exact name + realm.
- Raider.IO (free): best/alternate/recent/weekly run lists — a *sample*, not a log.
  All reliability stats in the app are computed over these visible runs and labeled
  as such ("based on N visible runs"). Abandoned keys are invisible everywhere.
- Warcraft Logs: only knows fights someone uploaded; private logs are invisible.

The app surfaces these caveats in the UI instead of fabricating numbers.

## Architecture

```
src/main       Electron main: API clients (Blizzard OAuth, WCL GraphQL, Raider.IO),
               SQLite cache w/ TTL + stale-on-error, OCR worker, typed IPC handlers
src/preload    contextBridge: window.api.invoke
src/renderer   React UI: sidebar, profile tabs, charts, compare, import
src/shared     types + pure analysis engines (reliability, trends, ranking, summary)
tests/         vitest unit tests for the analysis engines
scripts/       smoke.ts (live API), ocr-smoke.ts, shot.ts (CDP screenshot in dev)
```

WCL zone IDs are discovered at runtime (latest M+ season + latest raid), so season
rollovers need no code change. Every API response is cached in SQLite with a TTL
(realms 24h, profiles 15–30min) and stale data is served if a refetch fails.
