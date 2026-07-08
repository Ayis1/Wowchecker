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

const angles: Record<string, () => Promise<void>> = { '1': angle1, '2': angle2, '3': angle3, '4': angle4, '5': angle5, '7': angle7 }
angles[angle]().catch((e) => {
  console.error(e)
  process.exit(1)
})
