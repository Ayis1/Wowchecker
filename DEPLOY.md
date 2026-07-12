# Deploying the web build (free, for showing friends)

The web build = the same renderer served over HTTP by `src/server/index.ts`,
which also proxies all API calls (your WCL/Blizzard keys stay server-side).
`npm run web` runs it locally on http://127.0.0.1:8787.

## Render (recommended: ~15 min, free, sleeps when idle)

1. Create a GitHub repo and push this project (`.env` is gitignored — it
   never leaves your machine).
2. On https://render.com → **New → Blueprint** → pick the repo. Render reads
   `render.yaml` and prompts for the four secrets:
   `WCL_CLIENT_ID`, `WCL_CLIENT_SECRET`, `BLIZZARD_CLIENT_ID`,
   `BLIZZARD_CLIENT_SECRET` (same values as your local `.env`).
3. Deploy. You get `https://wowchecker-XXXX.onrender.com`.

Free-tier realities:

- **Sleeps** after ~15 idle minutes; the next visitor waits ~30–60 s.
- **Ephemeral disk**: the server-side SQLite (API cache AND comments /
  favorites / blacklist) resets on every restart or redeploy.
- **Shared state, no login**: every visitor sees the same comments/blacklist
  and spends your WCL point budget — share the URL with friends only.
- OCR import re-downloads its language data (~40 MB) after each wake; the
  first screenshot import after a sleep is slow.

## Quick alternative: tunnel from your PC (no deploy at all)

```
npm run web
cloudflared tunnel --url http://127.0.0.1:8787
```

Prints a public https URL that works while your PC runs.

## Persisting the database across redeploys

Configured in `render.yaml` (Starter plan + 1 GB disk at `/var/data` +
`DATA_DIR=/var/data`). Because the service is Blueprint managed, these MUST
stay in `render.yaml` — dashboard-only disk/env settings can be dropped by a
Blueprint sync, which silently moves the DB back to the ephemeral filesystem
(wiped on every deploy/restart). With the disk active, the SQLite DB (cache +
comments/favorites/blacklist) survives restarts and redeploys; Settings →
**Reset database** (5-second-countdown confirm) is the manual wipe switch.
Verify after a deploy: Render Shell tab → `ls /var/data` should show
`wowchecker.db`; `echo $DATA_DIR` should print `/var/data`.

## If it outgrows demos

Oracle Cloud "Always Free" VM (never sleeps, real disk so data persists):
install Node ≥ 23, `npm ci && npm run build`, run `npm run web:serve` under
systemd with `HOST=0.0.0.0` + the four secrets, Caddy in front for HTTPS.
