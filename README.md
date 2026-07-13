# Deplete — deplete.info

**Know before you invite.** An "OP.GG for WoW Mythic+" — scout Mythic+ applicants
in seconds: Raider.IO record, Warcraft Logs parses, trend analysis, and an
explainable weighted recommendation score. Paste a raider.io LFG export to
rank a whole queue at once, or OCR a Group Finder screenshot.

Built with Electron + React + TypeScript (electron-vite, Tailwind v4, Recharts,
TanStack Query, node:sqlite, tesseract.js).

## Two ways to run it

- **Desktop app (Electron)** — `npm run dev` for development, `npm run build`
  for a production bundle.
- **Web build** — `npm run web` serves the same UI over HTTP (default
  http://127.0.0.1:8787) with your API keys staying server-side; this is what
  runs at **deplete.info**. See **DEPLOY.md** for hosting it on Render or
  tunneling straight from your PC.

## Setup

Requires **Node ≥ 23** (the cache uses the built-in `node:sqlite`).

```sh
npm install
cp .env.example .env   # then fill in your API credentials
npm run dev
```

`.env` (never committed):

- `BLIZZARD_CLIENT_ID` / `BLIZZARD_CLIENT_SECRET` — create at https://develop.battle.net/access/clients
- `WCL_CLIENT_ID` / `WCL_CLIENT_SECRET` — create at https://www.warcraftlogs.com/api/clients

Credentials live only in the Electron **main** process (or the web server);
the UI talks through typed channels and never sees tokens.

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | run the desktop app (watches main + renderer) |
| `npm run web` | build + serve the web version on :8787 |
| `npm run build` | production bundle to `out/` |
| `npm test` | unit tests for the analysis engines |
| `npm run typecheck` | strict TS across all processes |
| `npm run smoke -- <name> <realm-slug> <region>` | live API smoke test without the UI |
| `npx tsx scripts/ocr-smoke.ts <image>` | OCR pipeline test |

## Features

- **Search** — one typeahead field: type 2+ letters and pick from live
  cross-realm matches (add `-realm` to narrow). Favorites, recents and a
  blacklist live in the sidebar; Ctrl+F opens quick search anywhere.
- **Player profile** — Mythic+ record (per-dungeon scouting table with best
  parses, deaths and interrupts per peak-key log), Warcraft Logs parse tables,
  long-term Trends, run History, a Statistics tab where every sentence of the
  summary is traceable to a metric, and per-player Reviews.
- **Recommendation score** — weighted 0–100 with a per-factor breakdown and
  fully configurable weights (Settings). Role-aware: healers are judged on
  HPS and never kick-shamed; Augmentation and Devourer players are graded on
  their signature stat (Ebon Might uptime / Stars per Meta).
- **Compare** — unlimited side-by-side cards, best pick crowned, group-by-role
  view with premade groups as their own sections, smooth reorder animations.
- **LFG paste import** — press Ctrl+V anywhere with a raider.io LFG export on
  the clipboard and the entire queue becomes compare cards (your own party is
  skipped, premade parties are detected).
- **Screenshot import** — OCR a Group Finder screenshot (drop/paste/browse),
  auto-resolve realmless names, rank the result.
- **Reviews & Players overview** — thumbs-up/down reviews per player;
  the Players view lists everyone you've interacted with (filter by
  blacklisted / reviewed / favorites). Shift+click any blacklist button to
  review and blacklist in one action.
- **Companion addon** — `addon/DepleteLookup`: right-click Group Finder
  applicants or unit frames in-game and copy their deplete.info URL.
- **Changelog & Downloads** — version history and download links from the
  sidebar footer.

All local state (cache, reviews, favorites, blacklist) is SQLite under
`%APPDATA%/deplete` for the desktop app (migrated automatically from the old
`wowchecker` folder).

## Honest data limitations

No API exposes a player's complete key history:

- Blizzard: best run per dungeon per season + current rating only. No attempts,
  no depletes, no run log. There is also **no character-name autocomplete API** —
  the typeahead uses raider.io's search index.
- Raider.IO (free): best/alternate/recent/weekly run lists — a *sample*, not a
  log. All reliability stats are computed over these visible runs and labeled
  as such. Abandoned keys are invisible everywhere.
- Warcraft Logs: only knows fights someone uploaded; private logs are invisible.
  Their rankings API also has real multi-hour outages — the app detects them,
  shows a notice, and keeps serving previously cached parses.

The app surfaces these caveats in the UI instead of fabricating numbers.

## Architecture

```
src/main       Electron main: API clients (Blizzard OAuth, WCL GraphQL, Raider.IO),
               SQLite cache w/ TTL + stale-on-error, OCR worker, typed IPC handlers
src/preload    contextBridge: window.api.invoke
src/renderer   React UI: sidebar, home, profile tabs, charts, compare, import,
               players overview, downloads, settings
src/server     web build: serves the renderer + dispatches the same channels over
               HTTP; healthcheck, avatar cache proxy, canonical-domain redirect
src/shared     types + pure analysis engines (reliability, trends, ranking, summary)
addon/         DepleteLookup — the companion WoW addon
tests/         vitest unit tests for the analysis engines
scripts/       smoke.ts (live API), ocr-smoke.ts, shot.ts (CDP screenshot in dev)
```

WCL zone IDs are discovered at runtime (latest M+ season + latest raid), so
season rollovers need no code change. Every API response is cached in SQLite
with a TTL (realms 24h, profiles 15–30 min) and stale data is served if a
refetch fails; the UI's query cache mirrors those TTLs so nothing refetches
more often than the server would answer freshly anyway.
