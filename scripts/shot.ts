/**
 * Dev tool: screenshot the running Electron app via CDP (port 9222).
 *   tsx scripts/shot.ts <out.png> [jsExpression] [waitMs]
 * If jsExpression is given it is evaluated first (e.g. set location.hash),
 * then we wait waitMs (default 800) before capturing.
 */
import { readFileSync, writeFileSync } from 'fs'

const [out = 'shot.png', exprArg = '', waitArg = '800'] = process.argv.slice(2)
// @path reads the expression from a file (avoids CLI length limits)
const expr = exprArg.startsWith('@') ? readFileSync(exprArg.slice(1), 'utf8') : exprArg
const waitMs = Number(waitArg)

interface Target {
  type: string
  url: string
  webSocketDebuggerUrl: string
}

async function main(): Promise<void> {
  const targets = (await (await fetch('http://127.0.0.1:9222/json')).json()) as Target[]
  const page = targets.find((t) => t.type === 'page' && !t.url.startsWith('devtools'))
  if (!page) throw new Error('No page target found. Is `npm run dev` running?')

  const ws = new WebSocket(page.webSocketDebuggerUrl)
  let msgId = 0
  const pending = new Map<number, (v: { result?: { result?: unknown; data?: string } }) => void>()

  const send = (method: string, params: Record<string, unknown> = {}): Promise<{ result?: { result?: unknown; data?: string } }> =>
    new Promise((resolve) => {
      const id = ++msgId
      pending.set(id, resolve)
      ws.send(JSON.stringify({ id, method, params }))
    })

  await new Promise<void>((resolve, reject) => {
    ws.onopen = () => resolve()
    ws.onerror = (e) => reject(e)
  })
  ws.onmessage = (ev) => {
    const msg = JSON.parse(String(ev.data))
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)!(msg)
      pending.delete(msg.id)
    }
  }

  if (expr) {
    const res = (await send('Runtime.evaluate', { expression: expr })) as {
      result?: { exceptionDetails?: { text?: string; exception?: { description?: string } } }
    }
    // surface JS errors — a silent SyntaxError here has burned real debugging time
    const exc = res.result?.exceptionDetails
    if (exc) console.error(`JS ERROR: ${exc.exception?.description ?? exc.text}`)
  }
  await new Promise((r) => setTimeout(r, waitMs))
  const shot = await send('Page.captureScreenshot', { format: 'png' })
  const data = (shot.result as { data?: string } | undefined)?.data
  if (!data) throw new Error('No screenshot data returned')
  writeFileSync(out, Buffer.from(data, 'base64'))
  console.log(`saved ${out}`)
  ws.close()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
