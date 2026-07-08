/**
 * Research probe: can "abandoned mid-key" runs be detected from any API?
 *   npx tsx probe.tmp.ts <angle> [name realm region]
 */
import 'dotenv/config'

const [angle = '1', name = 'fazo', realm = 'twisting-nether', region = 'eu'] = process.argv.slice(2)

// --- minimal WCL client ---
let wclToken: string | null = null
async function wcl<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  if (!wclToken) {
    const res = await fetch('https://www.warcraftlogs.com/oauth/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${process.env.WCL_CLIENT_ID}:${process.env.WCL_CLIENT_SECRET}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: 'grant_type=client_credentials'
    })
    wclToken = ((await res.json()) as { access_token: string }).access_token
  }
  const res = await fetch('https://www.warcraftlogs.com/api/v2/client', {
    method: 'POST',
    headers: { Authorization: `Bearer ${wclToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables })
  })
  const json = (await res.json()) as { data?: T; errors?: { message: string }[] }
  if (json.errors?.length) throw new Error('GQL: ' + json.errors.map((e) => e.message).join('; '))
  return json.data!
}

const charVars = { name, serverSlug: realm, serverRegion: region }

async function angle1(): Promise<void> {
  // recentReports → report fights: do abandoned keys appear? keystoneLevel on fights?
  const rr = await wcl<{
    characterData: {
      character: {
        id: number
        recentReports: { data: { code: string; startTime: number; zone: { id: number; name: string } | null }[] } | null
      } | null
    }
  }>(
    `query ($name: String!, $serverSlug: String!, $serverRegion: String!) {
      characterData { character(name: $name, serverSlug: $serverSlug, serverRegion: $serverRegion) {
        id
        recentReports(limit: 15) { data { code startTime zone { id name } } }
      } }
    }`,
    charVars
  )
  const char = rr.characterData.character
  console.log('characterId:', char?.id)
  const reports = char?.recentReports?.data ?? []
  console.log('recent reports:', reports.map((r) => `${r.code} ${r.zone?.name}`).join(' | '))
  const mplus = reports.filter((r) => /mythic\+|м\+/i.test(r.zone?.name ?? ''))
  console.log('M+ reports:', mplus.length)
  for (const rep of mplus.slice(0, 3)) {
    const fr = await wcl<{ reportData: { report: { fights: unknown[] } | null } }>(
      `query ($code: String!) {
        reportData { report(code: $code) {
          fights { id name encounterID difficulty kill startTime endTime
                   keystoneLevel keystoneTime keystoneBonus keystoneAffixes
                   fightPercentage lastPhase friendlyPlayers size }
        } }
      }`,
      { code: rep.code }
    )
    console.log(`\n=== report ${rep.code} ===`)
    console.log(JSON.stringify(fr.reportData.report?.fights, null, 1))
  }
}

async function angle2(): Promise<void> {
  // how deep does recentReports go? does reportData.reports have a character filter?
  const rr = await wcl<{
    characterData: { character: { recentReports: { total: number; data: { code: string }[] } | null } | null }
  }>(
    `query ($name: String!, $serverSlug: String!, $serverRegion: String!) {
      characterData { character(name: $name, serverSlug: $serverSlug, serverRegion: $serverRegion) {
        recentReports(limit: 100) { total data { code } }
      } }
    }`,
    charVars
  )
  const r = rr.characterData.character?.recentReports
  console.log('recentReports total:', r?.total, 'returned:', r?.data.length)
  // introspect reportData.reports args
  const intro = await wcl<{ __type: { fields: { name: string; args: { name: string; type: { name: string | null; kind: string } }[] }[] } }>(
    `query { __type(name: "ReportData") { fields { name args { name type { name kind } } } } }`
  )
  console.log(JSON.stringify(intro.__type.fields, null, 1))
}

async function angle3(): Promise<void> {
  // zoneRankings totalKills vs timeline points vs report appearances
  const zones = await wcl<{ worldData: { zones: { id: number; name: string; frozen: boolean }[] } }>(
    `query { worldData { zones { id name frozen } } }`
  )
  const mplusZone = zones.worldData.zones.filter((z) => /mythic\+/i.test(z.name)).sort((a, b) => b.id - a.id)[0]
  console.log('zone:', mplusZone.id, mplusZone.name)
  const zr = await wcl<{ characterData: { character: { zoneRankings: unknown } | null } }>(
    `query ($name: String!, $serverSlug: String!, $serverRegion: String!, $zoneID: Int!) {
      characterData { character(name: $name, serverSlug: $serverSlug, serverRegion: $serverRegion) {
        zoneRankings(zoneID: $zoneID, metric: playerscore)
      } }
    }`,
    { ...charVars, zoneID: mplusZone.id }
  )
  console.log(JSON.stringify(zr.characterData.character?.zoneRankings, null, 1).slice(0, 3000))
}

async function angle4(): Promise<void> {
  // raider.io: any signal for unfinished keys?
  const url = `https://raider.io/api/v1/characters/profile?region=${region}&realm=${realm}&name=${name}&fields=${encodeURIComponent(
    'mythic_plus_recent_runs,mythic_plus_scores_by_season:current'
  )}`
  const res = await fetch(url)
  const json = (await res.json()) as Record<string, unknown>
  console.log('top-level keys:', Object.keys(json).join(', '))
  const runs = json.mythic_plus_recent_runs as Record<string, unknown>[] | undefined
  if (runs?.[0]) console.log('recent run keys:', Object.keys(runs[0]).join(', '), '\nsample:', JSON.stringify(runs[0], null, 1))
}

async function angle5(): Promise<void> {
  // Blizzard: confirm season details only contain completed runs
  const tokRes = await fetch('https://oauth.battle.net/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${process.env.BLIZZARD_CLIENT_ID}:${process.env.BLIZZARD_CLIENT_SECRET}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials'
  })
  const tok = ((await tokRes.json()) as { access_token: string }).access_token
  const base = `https://${region}.api.blizzard.com`
  const prof = await fetch(
    `${base}/profile/wow/character/${realm}/${name}/mythic-keystone-profile?namespace=profile-${region}&locale=en_US`,
    { headers: { Authorization: `Bearer ${tok}` } }
  )
  const pj = (await prof.json()) as { seasons?: { id: number }[]; current_mythic_rating?: unknown }
  console.log('profile keys:', Object.keys(pj).join(', '))
  const seasonId = pj.seasons?.map((s) => s.id).sort((a, b) => b - a)[0]
  if (seasonId) {
    const season = await fetch(
      `${base}/profile/wow/character/${realm}/${name}/mythic-keystone-profile/season/${seasonId}?namespace=profile-${region}&locale=en_US`,
      { headers: { Authorization: `Bearer ${tok}` } }
    )
    const sj = (await season.json()) as { best_runs?: Record<string, unknown>[] }
    console.log('season keys:', Object.keys(sj).join(', '))
    if (sj.best_runs?.[0]) console.log('run keys:', Object.keys(sj.best_runs[0]).join(', '))
    console.log('any run without is_completed_within_time?', sj.best_runs?.every((r) => 'is_completed_within_time' in r))
  }
}

async function angle7(): Promise<void> {
  // does encounterRankings carry per-rank keystone level (bracketData)?
  const zones = await wcl<{ worldData: { zones: { id: number; name: string }[] } }>(
    `query { worldData { zones { id name } } }`
  )
  const mplusZone = zones.worldData.zones.filter((z) => /mythic\+/i.test(z.name)).sort((a, b) => b.id - a.id)[0]
  const encs = await wcl<{ worldData: { zone: { encounters: { id: number; name: string }[] } | null } }>(
    `query ($id: Int!) { worldData { zone(id: $id) { encounters { id name } } } }`,
    { id: mplusZone.id }
  )
  const enc = encs.worldData.zone!.encounters[0]
  console.log('encounter:', enc.id, enc.name)
  const er = await wcl<{ characterData: { character: Record<string, unknown> | null } }>(
    `query ($name: String!, $serverSlug: String!, $serverRegion: String!, $encounterID: Int!) {
      characterData { character(name: $name, serverSlug: $serverSlug, serverRegion: $serverRegion) {
        e: encounterRankings(encounterID: $encounterID, metric: dps, includeCombatantInfo: false)
      } }
    }`,
    { ...charVars, encounterID: enc.id }
  )
  console.log(JSON.stringify(er.characterData.character?.e, null, 1).slice(0, 4000))
}

async function angle8(): Promise<void> {
  // byBracket: does it reproduce the parses WCL shows on the M+ character page?
  // Ground truth: https://www.warcraftlogs.com/character/id/109308183?zone=47
  const args = await wcl<{ __type: { fields: { name: string; args: { name: string; type: { name: string | null; kind: string } }[] }[] } }>(
    `query { __type(name: "Character") { fields { name args { name type { name kind } } } } }`
  )
  for (const f of args.__type.fields.filter((f) => /Rankings/.test(f.name)))
    console.log(f.name, 'args:', f.args.map((a) => `${a.name}:${a.type.name ?? a.type.kind}`).join(' '))

  const charId = 109308183
  const zoneID = 47
  for (const byBracket of [false, true]) {
    const zr = await wcl<{ characterData: { character: { name: string; zoneRankings: { bestPerformanceAverage: number; medianPerformanceAverage: number; rankings: { encounter: { id: number; name: string }; rankPercent: number | null; medianPercent: number | null; totalKills: number; allStars?: unknown }[] } } | null } }>(
      `query ($id: Int!, $zoneID: Int!, $byBracket: Boolean!) {
        characterData { character(id: $id) {
          name
          zoneRankings(zoneID: $zoneID, metric: dps, byBracket: $byBracket)
        } }
      }`,
      { id: charId, zoneID, byBracket }
    )
    const c = zr.characterData.character!
    console.log(`\n=== zoneRankings byBracket=${byBracket} (${c.name}) ===`)
    console.log('bestAvg:', c.zoneRankings.bestPerformanceAverage, 'medianAvg:', c.zoneRankings.medianPerformanceAverage)
    for (const r of c.zoneRankings.rankings)
      console.log(`  ${r.encounter.name.padEnd(30)} best=${r.rankPercent?.toFixed(1)} median=${r.medianPercent?.toFixed(1)} kills=${r.totalKills}`)
  }

  // encounterRankings ranks with/without byBracket for the first dungeon
  const encs = await wcl<{ worldData: { zone: { encounters: { id: number; name: string }[] } | null } }>(
    `query ($id: Int!) { worldData { zone(id: $id) { encounters { id name } } } }`,
    { id: zoneID }
  )
  const enc = encs.worldData.zone!.encounters[0]
  for (const byBracket of [false, true]) {
    const er = await wcl<{ characterData: { character: { e: { ranks?: { startTime: number; rankPercent: number | null; bracketData: number | null; amount: number }[] } } | null } }>(
      `query ($id: Int!, $encounterID: Int!, $byBracket: Boolean!) {
        characterData { character(id: $id) {
          e: encounterRankings(encounterID: $encounterID, metric: dps, byBracket: $byBracket)
        } }
      }`,
      { id: charId, encounterID: enc.id, byBracket }
    )
    const ranks = er.characterData.character?.e.ranks ?? []
    console.log(`\n=== encounterRankings ${enc.name} byBracket=${byBracket}: ${ranks.length} ranks ===`)
    for (const r of ranks.slice(0, 10))
      console.log(`  key=${r.bracketData} pct=${r.rankPercent?.toFixed(1)} amount=${Math.round(r.amount)} t=${new Date(r.startTime).toISOString().slice(0, 10)}`)
  }
}

async function angle9(): Promise<void> {
  // Reproduce the WCL character-page M+ table exactly from byBracket ranks.
  // Page ground truth (fetched 2026-07-08, char 109308183 "Iari", zone 47):
  const page: Record<string, { level: number; best: number; median: number }> = {
    "Algeth'ar Academy": { level: 21, best: 39, median: 39 },
    "Magisters' Terrace": { level: 21, best: 30, median: 30 },
    'Maisara Caverns': { level: 21, best: 62, median: 54 },
    'Nexus-Point Xenas': { level: 21, best: 87, median: 87 },
    'Pit of Saron': { level: 21, best: 66, median: 66 },
    'Seat of the Triumvirate': { level: 20, best: 92, median: 91 },
    Skyreach: { level: 20, best: 100, median: 93 },
    'Windrunner Spire': { level: 21, best: 64, median: 64 }
  }
  const charId = 109308183
  const zoneID = 47
  const encs = await wcl<{ worldData: { zone: { encounters: { id: number; name: string }[] } | null } }>(
    `query ($id: Int!) { worldData { zone(id: $id) { encounters { id name } } } }`,
    { id: zoneID }
  )
  const fields = encs.worldData.zone!.encounters
    .map((e, i) => `e${i}: encounterRankings(encounterID: ${e.id}, metric: dps, byBracket: true)`)
    .join('\n')
  const data = await wcl<{ characterData: { character: Record<string, { ranks?: { rankPercent: number | null; bracketData: number | null }[] }> | null } }>(
    `query ($id: Int!) { characterData { character(id: $id) { ${fields} } } }`,
    { id: charId }
  )
  const median = (xs: number[]): number => {
    const s = [...xs].sort((a, b) => a - b)
    const mid = Math.floor(s.length / 2)
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
  }
  let pass = 0
  let fail = 0
  encs.worldData.zone!.encounters.forEach((enc, i) => {
    const expected = page[enc.name]
    if (!expected) return
    const ranks = data.characterData.character?.[`e${i}`]?.ranks ?? []
    const at = ranks.filter((r) => r.bracketData === expected.level && r.rankPercent != null).map((r) => r.rankPercent!)
    const best = at.length ? Math.max(...at) : NaN
    const med = at.length ? median(at) : NaN
    const ok = Math.round(best) === expected.best && Math.round(med) === expected.median
    ok ? pass++ : fail++
    console.log(
      `${ok ? 'PASS' : 'FAIL'} ${enc.name.padEnd(26)} L${expected.level} n=${at.length}  best ${best.toFixed(1)} vs page ${expected.best} · median ${med.toFixed(1)} vs page ${expected.median}`
    )
    if (!ok) console.log('  all ranks:', ranks.map((r) => `+${r.bracketData}:${r.rankPercent?.toFixed(1)}`).join(' '))
  })
  console.log(`\n${pass} pass, ${fail} fail`)
}

async function angle10(): Promise<void> {
  // EMEA OCR coverage: do æ ø å ä ö ü ß é ñ ç survive with the extended lang set?
  const { createWorker } = await import('tesseract.js')
  const { extractCandidates } = await import('./src/shared/ocr')
  const { readFileSync } = await import('fs')
  const expected = ['Bjørnülf', 'Sørine', 'Ræven', 'Müllerín', 'Ångstrøm', 'Señorita', 'Fjällräv', 'Çelebi']
  const worker = await createWorker(['eng', 'spa', 'nor', 'swe', 'deu', 'fra', 'por', 'rus'], 1, {
    cacheMethod: 'readWrite',
    cachePath: '.'
  })
  const res = await worker.recognize(readFileSync('emea-sample.tmp.png'))
  await worker.terminate()
  console.log('--- raw text ---\n' + res.data.text)
  const names = extractCandidates(res.data.text).map((c) => c.name)
  console.log('--- candidates ---', names.join(', '))
  let pass = 0
  for (const e of expected) {
    const ok = names.includes(e)
    if (ok) pass++
    console.log(`${ok ? 'PASS' : 'FAIL'} ${e}${ok ? '' : ` → got ${names.find((n) => n.length >= 4 && e.toLowerCase().startsWith(n.slice(0, 2).toLowerCase())) ?? '??'}`}`)
  }
  console.log(`${pass}/${expected.length} exact`)
}

const angles: Record<string, () => Promise<void>> = { '1': angle1, '2': angle2, '3': angle3, '4': angle4, '5': angle5, '7': angle7, '8': angle8, '9': angle9, '10': angle10 }
angles[angle]().catch((e) => {
  console.error(e)
  process.exit(1)
})
