import { buildModel, GROUND, storyStiffnesses, type Building } from './building.ts'
import { MAX_DT } from './config.ts'
import { newmark } from './newmark.ts'

export interface GroundRecord {
  id: string
  name: string
  component_deg: string
  sampleRateHz: number
  pga_g: number
  acc: number[] // m/s^2
}

export const peak = (xs: number[]) => xs.reduce((p, x) => Math.max(p, Math.abs(x)), 0)

/** Straight lines between samples, `parts` steps per original step. */
export function resample(acc: number[], parts: number): number[] {
  const out: number[] = []
  for (let i = 0; i < acc.length - 1; i++)
    for (let j = 0; j < parts; j++) out.push(acc[i] + ((acc[i + 1] - acc[i]) * j) / parts)
  out.push(acc[acc.length - 1])
  return out
}

/** Shakes the building. The base moves, so each mass feels p = -m a_ground. */
export function simulate(b: Building, record: Pick<GroundRecord, 'acc' | 'sampleRateHz'>, scale = 1) {
  const model = buildModel(b)
  const parts = Math.ceil(1 / record.sampleRateHz / MAX_DT)
  const dt = 1 / record.sampleRateHz / parts
  const ground = resample(record.acc, parts).map((x) => x * scale)
  const { u, a } = newmark(model, dt, ground.length - 1, (n) => model.m.map((mi) => -mi * ground[n]))

  const { floors, slab } = model
  const slabU = u.map((row) => (slab === GROUND ? 0 : row[slab]))
  /** drift[story][step] = (this floor - floor below) / story height */
  const drift = floors.map((f, s) =>
    u.map((row, n) => (row[f] - (s === 0 ? slabU[n] : row[floors[s - 1]])) / b.storyHeight),
  )
  const roof = floors[floors.length - 1]
  // Elastic force passed to the ground; dashpot forces are left out.
  const baseShear =
    slab === GROUND
      ? drift[0].map((d) => d * b.storyHeight * storyStiffnesses(b)[0])
      : slabU.map((x) => x * model.K[slab][slab] - x * storyStiffnesses(b)[0])
  return {
    dt,
    ground,
    drift,
    peakDrift: drift.map(peak),
    baseShear, // N
    roofAcceleration: a.map((row, n) => row[roof] + ground[n]), // absolute, as a sensor on the roof reads it
    isolatorDisplacement: slabU, // m, zero unless isolated
    damperStroke: b.fix === 'tmd' ? u.map((row) => row[roof + 1] - row[roof]) : slabU.map(() => 0), // m, damper relative to roof
  }
}

/** Pseudo-acceleration w^2 max|u| of a one-mass oscillator at each period, in m/s^2. */
export function responseSpectrum(acc: number[], sampleRateHz: number, periods: number[], zeta = 0.05): number[] {
  return periods.map((T) => {
    const w = (2 * Math.PI) / T
    const parts = Math.ceil(1 / sampleRateHz / Math.min(MAX_DT, T / 20)) // short periods need short steps
    const ground = resample(acc, parts)
    const oscillator = { m: [1], C: [[2 * zeta * w]], K: [[w * w]] }
    const { u } = newmark(oscillator, 1 / sampleRateHz / parts, ground.length - 1, (n) => [-ground[n]])
    return w * w * peak(u.map((row) => row[0]))
  })
}

/**
 * Stress test: how many times stronger the recording must be before a story first reaches `level`, and which story.
 * The model is linear, so drift grows in step with the shaking, and one run at 1x gives the answer.
 */
export function strengthToReach(level: number, peakDrift: number[]) {
  const highest = Math.max(...peakDrift)
  return { scale: level / highest, story: peakDrift.indexOf(highest) + 1 }
}
