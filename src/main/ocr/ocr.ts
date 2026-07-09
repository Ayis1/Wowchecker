import { createHash } from 'crypto'
import { createWorker, PSM, type Block } from 'tesseract.js'
import type { OcrCandidate, OcrWord } from '@shared/ocr'
import { extractCandidates, findNameColumn } from '@shared/ocr'
import { getStore } from '../cache/db'

let workerPromise: ReturnType<typeof createWorker> | null = null
let cacheDir = '.'

/**
 * The tesseract worker is a single stateful pipeline (setParameters mutates it
 * globally), so concurrent parseScreenshot calls must run one at a time —
 * interleaving would leak SINGLE_BLOCK mode into another request's full pass.
 */
let ocrChain: Promise<unknown> = Promise.resolve()
function serialized<T>(run: () => Promise<T>): Promise<T> {
  const p = ocrChain.then(run, run)
  ocrChain = p.catch(() => undefined)
  return p
}

/** Where the language files (~40MB for the full set) are cached (set to Electron userData at boot). */
export function setOcrCacheDir(dir: string): void {
  cacheDir = dir
}

/**
 * eng alone can't produce æ ø å ä ö ü ß é ñ … glyphs — EMEA names came out as
 * garbage. WoW names only allow Latin-1 letters, so this set covers them:
 * spa (ñáíóú), nor (æøå), swe (åäö), deu (äöüß), fra (éèêçàâîôû), por (ãõ),
 * rus (Cyrillic). Verified on emea-sample.tmp.png (probe angle 10): all 8 names
 * detected; residual misses only strip diacritics to the base ASCII letter
 * (Ångstrøm→Angstrom), which the raider.io search still resolves — dan was
 * excluded because it introduced WRONG letters (ñ→fi), which nothing recovers.
 */
const OCR_LANGS = ['eng', 'spa', 'nor', 'swe', 'deu', 'fra', 'por', 'rus']

async function getWorker() {
  if (!workerPromise) {
    workerPromise = createWorker(OCR_LANGS, 1, {
      cacheMethod: 'readWrite',
      cachePath: cacheDir
    })
  }
  return workerPromise
}

export interface OcrResult {
  candidates: OcrCandidate[]
  rawText: string
}

/** Column-crop enlargement factor — small UI text reads far better upscaled. */
const UPSCALE = 4

/**
 * Crop + upscale the name column. Uses Electron's nativeImage (skia) — in the
 * web-server build Electron is absent and this returns null, degrading to
 * full-page extraction rather than failing.
 */
async function cropColumn(
  buffer: Buffer,
  column: { left: number; top: number; width: number; height: number }
): Promise<Buffer | null> {
  try {
    const { nativeImage } = await import('electron')
    const img = nativeImage.createFromBuffer(buffer)
    const { width: imgW, height: imgH } = img.getSize()
    const x = Math.max(0, column.left)
    const y = Math.max(0, column.top)
    const w = Math.min(column.width, imgW - x)
    const h = Math.min(column.height, imgH - y)
    if (w < 20 || h < 10) return null
    return img
      .crop({ x, y, width: w, height: h })
      .resize({ width: w * UPSCALE, quality: 'best' })
      .toPNG()
  } catch {
    return null
  }
}

/** Image width via nativeImage when available (used to drop edge-clipped words). */
async function imageWidth(buffer: Buffer): Promise<number | undefined> {
  try {
    const { nativeImage } = await import('electron')
    return nativeImage.createFromBuffer(buffer).getSize().width
  } catch {
    return undefined
  }
}

const flattenWords = (blocks: Block[] | null): OcrWord[] =>
  (blocks ?? []).flatMap((b) =>
    b.paragraphs.flatMap((p) =>
      p.lines.flatMap((l) => l.words.map((w) => ({ text: w.text, ...w.bbox })))
    )
  )

/**
 * OCR a Group Finder screenshot (base64 data URL) and extract applicant name
 * candidates. Two passes: a full-page pass locates the applicant-name column
 * via word boxes, then that column alone is cropped, upscaled and re-read in
 * single-block mode. Falls back to
 * the full-page text when no column is found. Cached by image hash so
 * re-imports are instant.
 */
export async function parseScreenshot(dataUrl: string): Promise<OcrResult> {
  const base64 = dataUrl.replace(/^data:image\/\w+;base64,/, '')
  const buffer = Buffer.from(base64, 'base64')
  const hash = createHash('sha256').update(buffer).digest('hex').slice(0, 24)
  // v4 pipeline (v3 + EMEA language coverage); key by scale so tuning invalidates
  return getStore().cached(`ocr4:s${UPSCALE}:${hash}`, 30 * 86_400, () => serialized(async () => {
    const worker = await getWorker()
    const full = await worker.recognize(buffer, {}, { blocks: true, text: true })
    const fallback = (): OcrResult => ({
      candidates: extractCandidates(full.data.text),
      rawText: full.data.text
    })

    const column = findNameColumn(flattenWords(full.data.blocks), await imageWidth(buffer))
    if (!column) return fallback()
    const crop = await cropColumn(buffer, column)
    if (!crop) return fallback()

    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK })
    try {
      const colRes = await worker.recognize(crop, {}, { blocks: false, text: true })
      const candidates = extractCandidates(colRes.data.text)
      // a bad crop (e.g. icons sliced through) can read worse than the full page
      return candidates.length > 0
        ? { candidates, rawText: colRes.data.text }
        : fallback()
    } finally {
      await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO })
    }
  }))
}
