/**
 * Web deployment of Deplete (deplete.info): serves the built renderer as
 * static files and exposes the same channel API the Electron IPC bridge uses
 * via POST /api/invoke {channel, args}. Secrets stay in .env server-side; the
 * SQLite cache lives server-side too.
 *
 *   npm run web        (build + serve)
 *   PORT=8787 by default
 *
 * Extras for hosting:
 *   GET /healthz            liveness probe (Render health checks)
 *   GET /avatar?u=<url>     caching proxy for Blizzard avatar renders
 *   CANONICAL_HOST env      301-redirect every other host (e.g. the old
 *                           *.onrender.com domain) to it, keeping path+query
 */
import 'dotenv/config'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { existsSync, mkdirSync, renameSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import type { Result } from '../shared/types'
import { APP_VERSION } from '../shared/changelog'
import { channelHandlers } from '../main/handlers'
import { toApiError } from '../main/api/errors'
import { getStore, initStore } from '../main/cache/db'
import { setOcrCacheDir } from '../main/ocr/ocr'

const PORT = Number(process.env.PORT ?? 8787)
const STATIC_DIR = resolve('out/renderer')
// DATA_DIR env lets a host mount a persistent disk (e.g. Render disk at
// /var/data) so the SQLite DB survives redeploys; default stays local.
const DATA_DIR = resolve(process.env.DATA_DIR ?? '.webdata')
const MAX_BODY = 32 * 1024 * 1024 // OCR screenshots arrive as data URLs
// When set (render.yaml → deplete.info), every request whose Host differs is
// 301-redirected there with path + query string intact. Localhost is exempt
// so local `npm run web` keeps working with the var set.
const CANONICAL_HOST = process.env.CANONICAL_HOST ?? ''

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.ico': 'image/x-icon'
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((res, rej) => {
    let size = 0
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => {
      size += c.length
      if (size > MAX_BODY) {
        rej(new Error('Body too large'))
        req.destroy()
        return
      }
      chunks.push(c)
    })
    req.on('end', () => res(Buffer.concat(chunks).toString('utf8')))
    req.on('error', rej)
  })
}

const sendJson = (res: ServerResponse, status: number, body: unknown): void => {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(body))
}

async function handleInvoke(req: IncomingMessage, res: ServerResponse): Promise<void> {
  let channel = ''
  let args: unknown[] = []
  try {
    const parsed = JSON.parse(await readBody(req)) as { channel?: string; args?: unknown[] }
    channel = parsed.channel ?? ''
    args = Array.isArray(parsed.args) ? parsed.args : []
  } catch {
    sendJson(res, 400, { ok: false, error: { code: 'BAD_REQUEST', source: 'app', message: 'Malformed request body.' } })
    return
  }
  const handler = channelHandlers[channel]
  if (!handler) {
    sendJson(res, 404, { ok: false, error: { code: 'BAD_REQUEST', source: 'app', message: `Unknown channel "${channel}".` } })
    return
  }
  let result: Result<unknown>
  try {
    result = { ok: true, data: await handler.fn(...args) }
  } catch (err) {
    result = { ok: false, error: toApiError(err, handler.source) }
  }
  sendJson(res, 200, result)
}

/**
 * Caching proxy for Blizzard character avatars. The render CDN serves them
 * with short/no cache headers, so browsers refetch on every profile open —
 * this endpoint pins them for 7 days (server-side SQLite + Cache-Control).
 * Host-allowlisted: it must not become an open proxy.
 */
const AVATAR_HOSTS = new Set([
  'render.worldofwarcraft.com',
  'render-eu.worldofwarcraft.com',
  'render-us.worldofwarcraft.com'
])
const AVATAR_TTL = 7 * 24 * 3600

async function handleAvatar(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const u = new URL(req.url ?? '', 'http://x').searchParams.get('u') ?? ''
  let target: URL
  try {
    target = new URL(u)
  } catch {
    res.writeHead(400)
    res.end('Bad avatar URL')
    return
  }
  if (target.protocol !== 'https:' || !AVATAR_HOSTS.has(target.hostname)) {
    res.writeHead(403)
    res.end('Host not allowed')
    return
  }
  const cacheKey = `avatar:${target.href}`
  const headers = (type: string): Record<string, string> => ({
    'Content-Type': type,
    'Cache-Control': `public, max-age=${AVATAR_TTL}, immutable`
  })
  const cached = getStore().cacheGet<{ type: string; b64: string }>(cacheKey)
  if (cached) {
    res.writeHead(200, headers(cached.type))
    res.end(Buffer.from(cached.b64, 'base64'))
    return
  }
  try {
    const upstream = await fetch(target.href, { signal: AbortSignal.timeout(15_000) })
    if (!upstream.ok) {
      res.writeHead(upstream.status)
      res.end()
      return
    }
    const type = upstream.headers.get('content-type') ?? 'image/jpeg'
    const buf = Buffer.from(await upstream.arrayBuffer())
    getStore().cachePut(cacheKey, { type, b64: buf.toString('base64') }, AVATAR_TTL)
    res.writeHead(200, headers(type))
    res.end(buf)
  } catch {
    res.writeHead(502)
    res.end()
  }
}

async function serveStatic(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0])
  // the renderer is built with a RELATIVE base (Electron loads it via file://),
  // so under a deep link like /eu/realm/name the browser requests
  // /eu/realm/assets/foo.js (and /eu/realm/favicon.svg — vite rebases even
  // absolute public hrefs) — anchor those to the real files. Any new public/
  // file needs a matching alternative here.
  const assetMatch = urlPath.match(/\/((?:assets\/[^/]+)|favicon\.svg|robots\.txt)$/)
  const rel = assetMatch ? assetMatch[1] : normalize(urlPath).replace(/^([/\\.])+/, '')
  const file = join(STATIC_DIR, rel || 'index.html')
  try {
    const data = await readFile(file)
    // hashed bundles never change under their name → cache them hard; small
    // stable names (favicon, robots) get a day; HTML must revalidate so
    // deploys reach clients immediately
    const cacheControl = rel.startsWith('assets/')
      ? 'public, max-age=31536000, immutable'
      : extname(file) === '.html' || rel === ''
        ? 'no-cache'
        : 'public, max-age=86400'
    res.writeHead(200, {
      'Content-Type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'Cache-Control': cacheControl
    })
    res.end(data)
  } catch {
    // SPA fallback (path routing means anything else is index.html)
    try {
      const index = await readFile(join(STATIC_DIR, 'index.html'))
      res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' })
      res.end(index)
    } catch {
      res.writeHead(404)
      res.end('Renderer build not found — run `npm run build` first.')
    }
  }
}

// Prefer DATA_DIR (persistent disk), but never let an unwritable path crash
// the boot — a stale DATA_DIR pointing at a deleted disk (EACCES/ENOENT) falls
// back to an ephemeral local dir so the site stays up (data won't persist).
function ensureDataDir(preferred: string): string {
  try {
    mkdirSync(preferred, { recursive: true })
    return preferred
  } catch (err) {
    const fallback = resolve('.webdata')
    console.warn(
      `DATA_DIR ${preferred} is not writable (${(err as NodeJS.ErrnoException).code}); ` +
        `falling back to ephemeral ${fallback} — data will NOT persist.`
    )
    mkdirSync(fallback, { recursive: true })
    return fallback
  }
}
const RESOLVED_DATA_DIR = ensureDataDir(DATA_DIR)
// deplete.info rebrand: carry the existing DB over — the data (comments,
// favorites, blacklist, cache) must survive the rename
const DB_FILE = join(RESOLVED_DATA_DIR, 'deplete.db')
const LEGACY_DB = join(RESOLVED_DATA_DIR, 'wowchecker.db')
if (!existsSync(DB_FILE) && existsSync(LEGACY_DB)) {
  for (const suffix of ['', '-wal', '-shm']) {
    if (existsSync(LEGACY_DB + suffix)) renameSync(LEGACY_DB + suffix, DB_FILE + suffix)
  }
  console.log('Migrated wowchecker.db → deplete.db')
}
initStore(DB_FILE)
setOcrCacheDir(RESOLVED_DATA_DIR)

// Localhost-only by default: the API has no auth and proxies key-backed
// upstreams — exposing it to the LAN must be an explicit opt-in (HOST=0.0.0.0).
const HOST = process.env.HOST ?? '127.0.0.1'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

// www and apex count as the SAME canonical site: Render's edge already
// redirects whichever custom domain is not "primary" toward the primary one
// BEFORE the request reaches this server. If the app also 301'd www → apex it
// would fight that edge redirect head-on and the browser loops forever
// (www → apex at Render, apex… actually primary-www: apex → www at Render,
// www → apex here — NS_ERROR_REDIRECT_LOOP, seen live). So only redirect
// hosts that are neither variant (i.e. the old *.onrender.com URL) and let
// Render own the www↔apex choice.
const stripWww = (h: string): string => h.replace(/^www\./, '')

createServer((req, res) => {
  // canonical-domain redirect (e.g. old onrender.com URL → deplete.info),
  // preserving the full path and every query parameter
  const host = (req.headers.host ?? '').split(':')[0].toLowerCase()
  if (
    CANONICAL_HOST &&
    host &&
    stripWww(host) !== stripWww(CANONICAL_HOST.toLowerCase()) &&
    !LOCAL_HOSTS.has(host)
  ) {
    res.writeHead(301, { Location: `https://${CANONICAL_HOST}${req.url ?? '/'}` })
    res.end()
    return
  }
  const path = (req.url ?? '/').split('?')[0]
  if (req.method === 'POST' && req.url === '/api/invoke') {
    void handleInvoke(req, res)
  } else if ((req.method === 'GET' || req.method === 'HEAD') && path === '/healthz') {
    sendJson(res, 200, { status: 'ok', version: APP_VERSION })
  } else if ((req.method === 'GET' || req.method === 'HEAD') && path === '/avatar') {
    void handleAvatar(req, res)
  } else if (req.method === 'GET' || req.method === 'HEAD') {
    void serveStatic(req, res)
  } else {
    res.writeHead(405)
    res.end()
  }
}).listen(PORT, HOST, () => {
  console.log(`Deplete web on http://${HOST}:${PORT} (static: ${STATIC_DIR})`)
})
