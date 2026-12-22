// Runs every case on every record at 1x and 2x. Usage: npm run experiment
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { buildModel, modes, type Building } from '../src/sim/building.ts'
import { DEFAULTS } from '../src/sim/config.ts'
import { peak, simulate, type GroundRecord } from '../src/sim/simulate.ts'

const CASES: Record<string, Partial<Building>> = {
  regular: { softFactor: 1 },
  soft: {},
  retrofit: { fix: 'retrofit' },
  tmd: { fix: 'tmd' },
  isolation: { fix: 'isolation' },
}
const G = 9.81
const round = (x: number) => Number(x.toPrecision(4))

const { records } = JSON.parse(readFileSync('public/data/loma-prieta-1989.json', 'utf8')) as { records: GroundRecord[] }

const cases = Object.entries(CASES).map(([name, changes]) => {
  const building: Building = { ...DEFAULTS, fix: 'none', ...changes }
  return { name, building, periodsS: modes(buildModel(building)).map((m) => round((2 * Math.PI) / m.omega)) }
})

const runs = records.flatMap((record) =>
  [1, 2].flatMap((scale) =>
    cases.map(({ name, building }) => {
      const r = simulate(building, record, scale)
      return {
        record: record.id,
        // The VA roof records already include that building's own motion, so they are not ground shaking.
        isGroundMotion: !record.id.startsWith('0853'),
        scale,
        case: name,
        peakDriftPct: r.peakDrift.map((d) => round(d * 100)),
        baseShearKN: round(peak(r.baseShear) / 1000),
        roofAccelerationG: round(peak(r.roofAcceleration) / G),
        isolatorDisplacementM: round(peak(r.isolatorDisplacement)),
        damperStrokeM: round(peak(r.damperStroke)),
      }
    }),
  ),
)

mkdirSync('results', { recursive: true })
writeFileSync('results/experiment.json', JSON.stringify({ cases, runs }, null, 1) + '\n')

console.log('Periods (s)')
console.table(Object.fromEntries(cases.map((c) => [c.name, c.periodsS.join(', ')])))
for (const scale of [1, 2]) {
  console.log(`Peak first-story drift (%) at ${scale}x. * = roof record, not ground motion`)
  console.table(
    Object.fromEntries(
      records.map((record) => {
        const row = runs.filter((r) => r.record === record.id && r.scale === scale)
        const get = (name: string) => row.find((r) => r.case === name)!
        return [
          record.id + (row[0].isGroundMotion ? '' : ' *'),
          {
            ...Object.fromEntries(row.map((r) => [r.case, r.peakDriftPct[0].toFixed(2)])),
            'isolator cm': (get('isolation').isolatorDisplacementM * 100).toFixed(1),
            'damper cm': (get('tmd').damperStrokeM * 100).toFixed(1),
          },
        ]
      }),
    ),
  )
}
