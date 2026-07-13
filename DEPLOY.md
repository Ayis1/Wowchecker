# Deploying deplete.info (the web build)

The web build = the same renderer served over HTTP by `src/server/index.ts`,
which also proxies all API calls (your WCL/Blizzard keys stay server-side).
`npm run web` runs it locally on http://127.0.0.1:8787.

## Render (current production setup)

1. Push this repo to GitHub (`.env` is gitignored — it never leaves your
   machine).
2. On https://render.com → **New → Blueprint** → pick the repo. Render reads
   `render.yaml` and prompts for the four secrets:
   `WCL_CLIENT_ID`, `WCL_CLIENT_SECRET`, `BLIZZARD_CLIENT_ID`,
   `BLIZZARD_CLIENT_SECRET` (same values as your local `.env`).
3. Deploy. You get `https://wowchecker-XXXX.onrender.com`.

### The deplete.info domain

- Attach the custom domain in the Render dashboard: service → **Settings →
  Custom Domains → Add** `deplete.info` (and `www.deplete.info` if wanted),
  then create the CNAME/A records Render shows at your DNS provider.
- `render.yaml` sets `CANONICAL_HOST=deplete.info`: once the domain is live,
  every request that still hits the old `*.onrender.com` URL is
  301-redirected to deplete.info **with the full path and query string kept**
  (deep links like `/eu/ravencrest/iari` survive).
- **www vs apex is Render's job, not the app's.** Render's edge redirects the
  non-primary custom domain to the primary one before the request ever
  reaches the app, so the app treats `deplete.info` and `www.deplete.info` as
  the same site and serves both. (It used to 301 `www` → apex itself, which
  fought Render's apex → `www` edge redirect head-on and produced an infinite
  `NS_ERROR_REDIRECT_LOOP` — never canonicalize www/apex at app level on
  Render.) Pick whichever primary domain you prefer in the dashboard.
- IMPORTANT: the Blueprint service/disk names stay `wowchecker` — renaming a
  Blueprint service creates a NEW service with an EMPTY disk and the database
  (reviews/favorites/blacklist) would silently reset. Branding is app-level.

### Health checks

`render.yaml` sets `healthCheckPath: /healthz`; the endpoint answers
`{"status":"ok","version":"…"}` without touching any upstream API, so Render
restarts the service if it wedges and never counts a health probe against
your WCL points.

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
reviews/favorites/blacklist) survives restarts and redeploys; Settings →
**Reset database** (5-second-countdown confirm) is the manual wipe switch.

Verify after a deploy: Render Shell tab → `ls /var/data` should show
`deplete.db` (the server auto-renames the old `wowchecker.db` on first boot
after the rebrand); `echo $DATA_DIR` should print `/var/data`.

## If it outgrows demos

Oracle Cloud "Always Free" VM (never sleeps, real disk so data persists):
install Node ≥ 23, `npm ci && npm run build`, run `npm run web:serve` under
systemd with `HOST=0.0.0.0` + the four secrets, Caddy in front for HTTPS.
