/**
 * Web deployment of Wowchecker: serves the built renderer as static files and
 * exposes the same channel API the Electron IPC bridge uses via
 * POST /api/invoke {channel, args}. Secrets stay in .env server-side; the
 * SQLite cache lives server-side too.
 *
 *   npm run web        (build + serve)
 *   PORT=8787 by default
 */
import 'dotenv/config'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { mkdirSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import type { Result } from '../shared/types'
import { channelHandlers } from '../main/handlers'
import { toApiError } from '../main/api/errors'
import { initStore } from '../main/cache/db'
import { setOcrCacheDir } from '../main/ocr/ocr'

const PORT = Number(process.env.PORT ?? 8787)
const STATIC_DIR = resolve('out/renderer')
// DATA_DIR env lets a host mount a persistent disk (e.g. Render disk at
// /var/data) so the SQLite DB survives redeploys; default stays local.
const DATA_DIR = resolve(process.env.DATA_DIR ?? '.webdata')
const MAX_BODY = 32 * 1024 * 1024 // OCR screenshots arrive as data URLs

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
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

async function serveStatic(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0])
  // the renderer is built with a RELATIVE base (Electron loads it via file://),
  // so under a deep link like /eu/realm/name the browser requests
  // /eu/realm/assets/foo.js (and /eu/realm/favicon.svg — vite rebases even
  // absolute public hrefs) — anchor those to the real files
  const assetMatch = urlPath.match(/\/((?:assets\/[^/]+)|favicon\.svg)$/)
  const rel = assetMatch ? assetMatch[1] : normalize(urlPath).replace(/^([/\\.])+/, '')
  const file = join(STATIC_DIR, rel || 'index.html')
  try {
    const data = await readFile(file)
    res.writeHead(200, { 'Content-Type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream' })
    res.end(data)
  } catch {
    // SPA fallback (hash routing means anything else is index.html)
    try {
      const index = await readFile(join(STATIC_DIR, 'index.html'))
      res.writeHead(200, { 'Content-Type': MIME['.html'] })
      res.end(index)
    } catch {
      res.writeHead(404)
      res.end('Renderer build not found — run `npm run build` first.')
    }
  }
}

mkdirSync(DATA_DIR, { recursive: true })
initStore(join(DATA_DIR, 'wowchecker.db'))
setOcrCacheDir(DATA_DIR)

// Localhost-only by default: the API has no auth and proxies key-backed
// upstreams — exposing it to the LAN must be an explicit opt-in (HOST=0.0.0.0).
const HOST = process.env.HOST ?? '127.0.0.1'

createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/invoke') {
    void handleInvoke(req, res)
  } else if (req.method === 'GET' || req.method === 'HEAD') {
    void serveStatic(req, res)
  } else {
    res.writeHead(405)
    res.end()
  }
}).listen(PORT, HOST, () => {
  console.log(`Wowchecker web on http://${HOST}:${PORT} (static: ${STATIC_DIR})`)
})
