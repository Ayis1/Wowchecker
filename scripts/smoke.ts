/**
 * End-to-end smoke test for the data layer, run outside Electron:
 *   npm run smoke [-- name realm region]
 * Defaults to a well-known, always-logged EU character.
 */
import 'dotenv/config'
import { initStore } from '../src/main/cache/db'
import * as blizzard from '../src/main/api/blizzard'
import * as rio from '../src/main/api/raiderio'
import * as wcl from '../src/main/api/warcraftlogs'
import type { CharacterKey, Region, WclMetric } from '../src/shared/types'
import { ABANDONED_RUNS_ENABLED } from '../src/shared/flags'

const [name = 'gingi', realm = 'tarren-mill', region = 'eu'] = process.argv.slice(2)
const key: CharacterKey = { region: region as Region, realm, name: name.toLowerCase() }

async function main(): Promise<void> {
  initStore(':memory:')

  console.log('--- Blizzard: realms ---')
  const realms = await blizzard.getRealms(key.region)
  console.log(`${realms.length} realms (first: ${realms[0]?.name})`)

  console.log('\n--- Blizzard: character ---')
  const char = await blizzard.getCharacter(key)
  console.log(
    `${char.name}-${char.realmName} | ${char.activeSpec} ${char.className} (${char.role}) | ilvl ${char.equippedItemLevel} | ${char.faction} | guild: ${char.guild}`
  )

  console.log('\n--- Blizzard: keystone profile ---')
  const ks = await blizzard.getKeystoneProfile(key)
  console.log(`rating: ${ks.currentRating?.rating} | seasons: ${ks.seasonIds.join(',')}`)
  if (ks.currentSeasonId != null) {
    const season = await blizzard.getKeystoneSeason(key, ks.currentSeasonId)
    console.log(
      `season ${season.seasonId}: ${season.bestRuns.length} best runs, top: ` +
        season.bestRuns
          .slice(0, 3)
          .map((r) => `${r.dungeon} +${r.level}${r.isCompletedWithinTime ? '' : ' (over time)'}`)
          .join(' | ')
    )
  }

  console.log('\n--- Raider.IO ---')
  const rp = await rio.getRioProfile(key)
  const cur = rp.scoresBySeason[0]
  console.log(
    `score(${cur?.season}): ${cur?.scores.all} | best runs: ${rp.bestRuns.length} | recent: ${rp.recentRuns.length} | weekly: ${rp.weeklyHighestRuns.length} | ilvl: ${rp.itemLevel}`
  )
  const recent = rp.recentRuns[0]
  if (recent)
    console.log(
      `most recent: ${recent.dungeon} +${recent.mythicLevel} (${recent.numKeystoneUpgrades > 0 ? 'timed' : 'depleted'}) at ${recent.completedAt}`
    )

  console.log('\n--- WCL: zones ---')
  const zones = await wcl.getCurrentZones()
  console.log(`mplus: ${zones.mplus?.name} (#${zones.mplus?.id}) | raid: ${zones.raid?.name} (#${zones.raid?.id})`)

  const role = char.role ?? 'dps'
  const metric: WclMetric = role === 'healer' ? 'hps' : 'dps'

  if (zones.raid) {
    console.log('\n--- WCL: raid zone rankings ---')
    try {
      const zr = await wcl.getZoneRankings(key, zones.raid.id, zones.raid.name, metric)
      console.log(
        `best avg: ${zr.bestPerformanceAverage?.toFixed(1)} | median: ${zr.medianPerformanceAverage?.toFixed(1)} | encounters with kills: ${zr.encounters.length}`
      )
    } catch (err) {
      console.log(`(no raid rankings: ${(err as Error).message})`)
    }
  }

  if (zones.mplus) {
    console.log('\n--- WCL: M+ zone rankings ---')
    try {
      const zr = await wcl.getZoneRankings(key, zones.mplus.id, zones.mplus.name, metric)
      console.log(
        `best avg: ${zr.bestPerformanceAverage?.toFixed(1)} | median: ${zr.medianPerformanceAverage?.toFixed(1)} | dungeons: ${zr.encounters.length}`
      )
      const tl = await wcl.getParseTimeline(key, zones.mplus.id, metric)
      console.log(`timeline points: ${tl.length}`)
    } catch (err) {
      console.log(`(no M+ rankings: ${(err as Error).message})`)
    }
  }

  if (ABANDONED_RUNS_ENABLED) {
    console.log('\n--- WCL: key runs (abandoned detection, WIP flag) ---')
    const kr = await wcl.getKeyRuns(key)
    const abandoned = kr.filter((r) => !r.completed)
    console.log(
      `${kr.length} logged keys, ${abandoned.length} abandoned` +
        (abandoned[0] ? ` (latest: ${abandoned[0].dungeon} +${abandoned[0].keystoneLevel})` : '')
    )
  }

  console.log('\n--- WCL: recent reports ---')
  const rr = await wcl.getRecentReports(key)
  console.log(`characterId: ${rr.meta.characterId} | reports: ${rr.reports.length}`)
  if (rr.reports[0])
    console.log(`latest: "${rr.reports[0].title}" (${rr.reports[0].zoneName}) at ${new Date(rr.reports[0].startTime).toISOString()}`)

  console.log('\nSMOKE OK')
}

main().catch((err) => {
  console.error('SMOKE FAILED:', err)
  process.exit(1)
})
