/**
 * Probe: are tank M+ "parses" wrong because the app queries metric=playerscore?
 * Pulls a live Brewmaster + Guardian from a dungeon leaderboard, then prints
 * byBracket rankPercent per dungeon for BOTH metrics side by side.
 *   npx tsx tankprobe.tmp.ts
 */
import 'dotenv/config'
import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'

const db = new DatabaseSync(join(process.env.APPDATA!, 'deplete', 'deplete.db'))
const encRow = db
  .prepare("SELECT payload FROM api_cache WHERE key = 'wcl:zoneEncounters:47'")
  .get() as { payload: string } | undefined
const encounters = encRow ? (JSON.parse(encRow.payload) as { id: number; name: string }[]) : null
if (!encounters) throw new Error('no cached M+ encounters')
console.log('M+ zone 47,', encounters.length, 'dungeons')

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
  if (json.errors?.length) throw new Error(json.errors.map((e) => e.message).join('; '))
  return json.data!
}

interface LbRanking {
  name: string
  server: { slug?: string; name?: string; region: string }
}

const slugify = (s: string): string =>
  s.toLowerCase().replace(/['’.]/g, '').replace(/\s+/g, '-')

async function probeChar(t: { region: string; realm: string; name: string }): Promise<void> {
  for (const metric of ['dps', 'playerscore']) {
    const fields = encounters!
      .slice(0, 8)
      .map((e, i) => `e${i}: encounterRankings(encounterID: ${e.id}, metric: $metric, byBracket: true)`)
      .join('\n')
    const data = await wcl<{ characterData: { character: Record<string, unknown> | null } }>(
      `query ($name: String!, $serverSlug: String!, $serverRegion: String!, $metric: CharacterRankingMetricType!) {
        characterData { character(name: $name, serverSlug: $serverSlug, serverRegion: $serverRegion) { ${fields} } }
      }`,
      { name: t.name, serverSlug: t.realm, serverRegion: t.region, metric }
    )
    const char = data.characterData.character
    console.log(`=== metric=${metric}`)
    encounters!.slice(0, 8).forEach((e, i) => {
      const er = char?.[`e${i}`] as
        | { ranks?: { rankPercent: number; bracketData?: number | string }[] }
        | null
      const best = (er?.ranks ?? []).reduce<Record<string, number>>((acc, r2) => {
        const key = String(r2.bracketData ?? '?')
        acc[key] = Math.max(acc[key] ?? 0, Math.round(r2.rankPercent))
        return acc
      }, {})
      console.log('  ', e.name.padEnd(24), JSON.stringify(best))
    })
  }
}

const main = async (): Promise<void> => {
  const enc = encounters![0]
  for (const [className, specName] of [
    ['Monk', 'Brewmaster'],
    ['Druid', 'Guardian']
  ] as const) {
    const lb = await wcl<{
      worldData: { encounter: { characterRankings: { rankings: LbRanking[] } } }
    }>(
      `query { worldData { encounter(id: ${enc.id}) { characterRankings(metric: playerscore, className: "${className}", specName: "${specName}", serverRegion: "eu", page: 2) } } }`
    )
    const r = lb.worldData.encounter.characterRankings.rankings[5]
    if (!r) {
      console.log(specName, ': no ranking found')
      continue
    }
    const realm = r.server.slug ?? slugify(r.server.name ?? '')
    const t = { region: r.server.region.toLowerCase(), realm, name: r.name.toLowerCase() }
    console.log(`\n######## ${specName}: ${r.name}-${realm} (${t.region})`)
    await probeChar(t)
  }
}
void main()
