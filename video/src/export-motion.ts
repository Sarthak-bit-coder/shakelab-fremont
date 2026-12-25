// Saves how far each floor moves, 30 times a second, for the 3D intro. It uses the site's own solver.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { runBuilding } from '../../src/run.ts'
import { DEFAULTS } from '../../src/sim/config.ts'
import type { GroundRecord } from '../../src/sim/simulate.ts'

const FPS = 30
const SECONDS = 10
const LEAD_IN = 3.5 // s before the strongest drift

const { records } = JSON.parse(readFileSync('public/data/loma-prieta-1989.json', 'utf8')) as { records: GroundRecord[] }
const record = records.find((r) => r.id === '2261c')!
const [regular, soft] = [1, DEFAULTS.softFactor].map((softFactor) => runBuilding({ ...DEFAULTS, softFactor, fix: 'none' }, record))
const start = soft.strongest - LEAD_IN
const frames = (run: typeof soft) =>
  Array.from({ length: FPS * SECONDS }, (_, f) => run.sway.map((floor) => floor[Math.round((start + f / FPS) / run.dt)]))

mkdirSync('video/out', { recursive: true })
writeFileSync(
  'video/out/motion.json',
  JSON.stringify({ record: record.id, fps: FPS, startS: start, storyHeightM: DEFAULTS.storyHeight, regular: frames(regular), soft: frames(soft) }),
)
console.log('strongest at', soft.strongest, 's; widest sway', regular.maxSway, soft.maxSway, 'm')
