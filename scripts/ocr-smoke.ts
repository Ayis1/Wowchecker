/** OCR pipeline smoke test: tsx --tsconfig tsconfig.node.json scripts/ocr-smoke.ts <image> */
import { readFileSync } from 'fs'
import { initStore } from '../src/main/cache/db'
import { parseScreenshot } from '../src/main/ocr/ocr'

const [img] = process.argv.slice(2)
if (!img) throw new Error('usage: ocr-smoke.ts <image>')

async function main(): Promise<void> {
  initStore(':memory:')
  const b64 = readFileSync(img).toString('base64')
  const res = await parseScreenshot(`data:image/png;base64,${b64}`)
  console.log('raw text:\n' + res.rawText.trim())
  console.log('\ncandidates:')
  for (const c of res.candidates) console.log(`  ${c.name}  realm=${c.realmGuess ?? '(none)'}`)
  console.log('\nOCR SMOKE OK')
  process.exit(0)
}

main().catch((err) => {
  console.error('OCR SMOKE FAILED:', err)
  process.exit(1)
})
