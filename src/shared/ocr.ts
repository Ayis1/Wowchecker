export interface OcrCandidate {
  name: string
  realmGuess: string | null // slug-ish guess when "Name-Realm" was detected
  raw: string
}

/** A recognized word with its bounding box (from tesseract blocks output). */
export interface OcrWord {
  text: string
  x0: number
  y0: number
  x1: number
  y1: number
}

export interface ColumnRect {
  left: number
  top: number
  width: number
  height: number
}

/** Words that appear in Group Finder UI and are never character names. */
const UI_WORDS = new Set(
  [
    'applicants', 'applicant', 'invite', 'decline', 'tank', 'healer', 'damage', 'damager', 'dps',
    'leader', 'members', 'ilvl', 'item', 'level', 'rating', 'score', 'mythic', 'keystone', 'group',
    'finder', 'delist', 'party', 'role', 'roles', 'check', 'note', 'view', 'cancel', 'accept',
    'premade', 'groups', 'dungeons', 'raids', 'quick', 'join', 'browse', 'filter', 'search', 'name',
    'restoration', 'holy', 'discipline', 'mistweaver', 'preservation', 'blood', 'vengeance',
    'guardian', 'brewmaster', 'protection', 'frost', 'fire', 'arcane', 'fury', 'arms', 'retribution',
    'shadow', 'balance', 'feral', 'havoc', 'beast', 'mastery', 'marksmanship', 'survival', 'outlaw',
    'assassination', 'subtlety', 'elemental', 'enhancement', 'affliction', 'demonology',
    'destruction', 'windwalker', 'devastation', 'augmentation', 'unholy', 'warrior', 'paladin',
    'hunter', 'rogue', 'priest', 'death', 'knight', 'shaman', 'mage', 'warlock', 'monk', 'druid',
    'demon', 'evoker',
    // Russian client UI / roles
    'имя', 'роль', 'уровень', 'пригласить', 'отклонить', 'танк', 'лекарь', 'боец', 'урон'
  ].map((w) => w.toLowerCase())
)

// WoW names: 2–12 letters (latin incl. accents, or Cyrillic), no digits/spaces;
// realms may contain spaces/hyphens/apostrophes.
const LETTER = 'A-Za-zÀ-ÖØ-Þà-öø-þßА-Яа-яЁё'
const NAME_RE = new RegExp(`^[A-ZÀ-ÖØ-ÞА-ЯЁ][${LETTER}]{1,11}$`)
const EDGE_TRIM_RE = new RegExp(`^[^${LETTER}]+|[^${LETTER}]+$`, 'g')

const toSlug = (realm: string): string =>
  realm
    .toLowerCase()
    .replace(/'/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')

/** True if a token (after edge cleanup, ignoring a -Realm suffix) looks like a character name. */
function isNameToken(token: string): boolean {
  const cleaned = token.replace(EDGE_TRIM_RE, '')
  if (cleaned.length < 2) return false
  const dash = cleaned.indexOf('-')
  const name = dash > 1 ? cleaned.slice(0, dash) : cleaned
  return NAME_RE.test(name) && !UI_WORDS.has(name.toLowerCase())
}

/**
 * Pull plausible character names out of raw OCR text from a Group Finder
 * screenshot. Cross-realm applicants appear as "Name-Realm", same-realm as
 * bare "Name". Ambiguous/unknown entries are surfaced for the user to fix —
 * never silently guessed.
 */
export function extractCandidates(rawText: string): OcrCandidate[] {
  const out: OcrCandidate[] = []
  const seen = new Set<string>()
  for (const line of rawText.split(/\r?\n/)) {
    for (const token of line.split(/[\s,;|()[\]{}<>"]+/)) {
      const cleaned = token.replace(EDGE_TRIM_RE, '')
      if (cleaned.length < 2) continue
      // Name-Realm form (realm part may itself contain hyphens: Tarren-Mill)
      const dash = cleaned.indexOf('-')
      let name = cleaned
      let realmGuess: string | null = null
      if (dash > 1) {
        name = cleaned.slice(0, dash)
        realmGuess = toSlug(cleaned.slice(dash + 1))
        if (realmGuess.length < 3) realmGuess = null
      }
      if (!NAME_RE.test(name)) continue
      if (UI_WORDS.has(name.toLowerCase())) continue
      const key = `${name.toLowerCase()}|${realmGuess ?? ''}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ name, realmGuess, raw: token })
    }
  }
  return out
}

const HEADER_WORDS = new Set(['name', 'имя'])

const trimWord = (s: string): string => s.replace(EDGE_TRIM_RE, '')

/**
 * Locate the applicant-name column in a Group Finder screenshot from full-page
 * OCR word boxes. Primary signal: the list's "Name" header — the column runs
 * from it down to the next big vertical gap, bounded right by the next header
 * ("Role"/"iLvl"). Fallback: the biggest left-aligned cluster of name-like
 * words spanning 2+ rows. Words touching the image edges are ignored (clipped
 * text from neighboring windows). Returns null when nothing stands out —
 * callers should then fall back to whole-image extraction.
 */
export function findNameColumn(words: OcrWord[], imageWidth?: number): ColumnRect | null {
  // clipped fragments at the image edges are never applicant names
  const usable = imageWidth
    ? words.filter((w) => w.x0 > 2 && w.x1 < imageWidth - 4)
    : words
  if (usable.length < 2) return null

  const heights = usable.map((w) => w.y1 - w.y0).sort((a, b) => a - b)
  const medianH = Math.max(8, heights[Math.floor(heights.length / 2)])

  const columnRect = (left0: number, right0: number, top0: number): ColumnRect | null => {
    const left = Math.max(0, left0)
    const right = right0
    if (right - left < medianH * 2) return null
    // walk rows downward; a gap of >3.5 line-heights ends the list
    const inCol = usable
      .filter((w) => w.x0 >= left - 2 && w.x0 < right && (w.y0 + w.y1) / 2 > top0)
      .sort((a, b) => a.y0 - b.y0)
    if (inCol.length === 0) return null
    let bottom = inCol[0].y1
    for (const w of inCol) {
      if (w.y0 - bottom > medianH * 3.5) break
      bottom = Math.max(bottom, w.y1)
    }
    return {
      left: Math.floor(left),
      top: Math.floor(top0),
      width: Math.ceil(right - left),
      height: Math.ceil(bottom + medianH * 0.75 - top0)
    }
  }

  // 1) header anchor
  const header = usable.find((w) => HEADER_WORDS.has(trimWord(w.text).toLowerCase()))
  if (header) {
    const hMid = (header.y0 + header.y1) / 2
    const hH = Math.max(header.y1 - header.y0, medianH)
    const rightNeighbor = usable
      .filter((w) => w !== header && w.x0 > header.x1 && Math.abs((w.y0 + w.y1) / 2 - hMid) < hH)
      .sort((a, b) => a.x0 - b.x0)[0]
    const rect = columnRect(
      header.x0 - hH,
      rightNeighbor ? rightNeighbor.x0 - 4 : header.x0 + medianH * 12,
      header.y1 + 2
    )
    if (rect) return rect
  }

  // 2) cluster of left-aligned name-like words
  const nameish = usable.filter((w) => isNameToken(w.text))
  if (nameish.length < 2) return null
  const tol = Math.max(8, medianH * 0.75)
  const sorted = [...nameish].sort((a, b) => a.x0 - b.x0)
  const clusters: OcrWord[][] = []
  for (const w of sorted) {
    const cur = clusters[clusters.length - 1]
    if (cur && w.x0 - cur[0].x0 <= tol) cur.push(w)
    else clusters.push([w])
  }
  const distinctRows = (ws: OcrWord[]): number => {
    const mids = ws.map((w) => (w.y0 + w.y1) / 2).sort((a, b) => a - b)
    let rows = 1
    for (let i = 1; i < mids.length; i++) if (mids[i] - mids[i - 1] > medianH * 0.6) rows++
    return rows
  }
  let best: OcrWord[] | null = null
  for (const c of clusters) {
    if (distinctRows(c) < 2) continue
    if (!best || c.length > best.length) best = c
  }
  if (!best) return null
  return columnRect(
    Math.min(...best.map((w) => w.x0)) - medianH * 0.5,
    Math.max(...best.map((w) => w.x1)) + medianH * 2,
    Math.max(0, Math.min(...best.map((w) => w.y0)) - medianH)
  )
}
