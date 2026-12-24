import * as fc from 'fast-check'
import { beforeAll, expect, test } from 'vitest'
import { buildModel, materialBuilding, modes, type Building, type Fix } from './building.ts'
import { MATERIAL_KEYS, MATERIALS } from './config.ts'
import { jacobi, multiply } from './linalg.ts'
import { analyzeTap, parseCsv, type Sample } from './phone.ts'
import { simulate } from './simulate.ts'

// Rules that must hold for any input, tried on many random ones. The fixed seed makes every run the same,
// so a publish can't fail by chance. To look for new cases: SEED=123 npx vitest run properties
beforeAll(() => fc.configureGlobal({ seed: Number(process.env.SEED ?? 1989), numRuns: Number(process.env.RUNS ?? 100) }))

const number = (min: number, max: number) => fc.double({ min, max, noNaN: true })
const anyBuilding = fc
  .record({
    material: fc.constantFrom(...MATERIAL_KEYS),
    stories: fc.integer({ min: 1, max: 6 }),
    softFactor: number(0.1, 1),
    fix: fc.constantFrom<Fix>('none', 'retrofit', 'tmd', 'isolation'),
  })
  .map(({ material, ...choices }): Building => materialBuilding(material, choices))
const shaking = fc.array(number(-5, 5), { minLength: 20, maxLength: 200 }).map((acc) => ({ acc, sampleRateHz: 200 }))

test('drift grows in step with the shaking, which the stress test relies on', async () => {
  await fc.assert(
    fc.property(anyBuilding, shaking, number(1, 10), (building, record, scale) => {
      const once = simulate(building, record).peakDrift
      simulate(building, record, scale).peakDrift.forEach((d, i) => expect(Math.abs(d - scale * once[i])).toBeLessThanOrEqual(1e-9 * scale * once[i] + 1e-15))
    }),
  )
})

test('stiffness and damping are symmetric, and damping never adds energy', async () => {
  await fc.assert(
    fc.property(anyBuilding, (building) => {
      const { K, C } = buildModel(building)
      for (const A of [K, C]) {
        A.forEach((row, i) => row.forEach((x, j) => expect(x).toBe(A[j][i])))
        const { values } = jacobi(A)
        expect(Math.min(...values)).toBeGreaterThanOrEqual(-1e-9 * Math.max(...values))
      }
    }),
  )
})

test('each mode solves K phi = w^2 M phi', async () => {
  await fc.assert(
    fc.property(anyBuilding, (building) => {
      const model = buildModel(building)
      const size = Math.max(...model.K.flat().map(Math.abs))
      for (const { omega, shape } of modes(model))
        multiply(model.K, shape).forEach((f, i) => expect(Math.abs(f - omega ** 2 * model.m[i] * shape[i])).toBeLessThan(1e-8 * size))
    }),
  )
})

test('a regular building of each material has the period FEMA gives for its height', () => {
  for (const material of MATERIAL_KEYS)
    for (let stories = 1; stories <= 6; stories++) {
      const chosen = MATERIALS[material]
      if (!('Ct' in chosen)) continue
      const [first] = modes(buildModel(materialBuilding(material, { stories, softFactor: 1 })))
      expect((2 * Math.PI) / first.omega).toBeCloseTo(chosen.Ct * ((stories * 3) / 0.3048) ** chosen.power, 9)
    }
})

/** A tap at any moment, starting anywhere in the swing, on a 2-story model whose second mode rings too. */
const anyTap = fc.record({
  rate: fc.constantFrom(60, 100, 200),
  share: number(0, 1), // where the frequency lies between 1 Hz and the highest one the recording can follow
  damping: number(0.005, 0.06),
  phase: number(0, 2 * Math.PI),
  start: number(0.3, 3),
  second: number(0, 1), // starting acceleration of the second mode, compared with the first
  noise: number(0, 0.03),
  seed: fc.integer({ min: 1, max: 1e6 }),
})
type Tap = typeof anyTap extends fc.Arbitrary<infer T> ? T : never
const frequencyOf = ({ rate, share }: Tap) => 1 + share * (Math.min(40, rate / 2.5) - 1)
function recordingOf(tap: Tap): Sample[] {
  const { rate, damping, phase, start, second, noise } = tap
  const w = 2 * Math.PI * frequencyOf(tap)
  let seed = tap.seed
  const random = () => 2 * ((seed = (seed * 16807) % 2147483647) / 2147483647) - 1
  const ring = (w: number, t: number) => 3 * Math.exp(-damping * w * t) * Math.cos(w * t + phase)
  return Array.from({ length: rate * 10 }, (_, i) => {
    const t = i / rate - start
    return [i / rate, t < 0 ? noise * random() : ring(w, t) + second * ring(2.618 * w, t) + noise * random(), noise * random(), 9.81]
  })
}

test('a tap gives the right frequency, or an error, never a wrong answer', async () => {
  let solved = 0
  await fc.assert(
    fc.property(anyTap, (tap) => {
      let result
      try {
        result = analyzeTap(recordingOf(tap))
      } catch {
        return
      }
      solved++
      expect(Math.abs(result.frequencyHz / frequencyOf(tap) - 1)).toBeLessThan(0.03)
      expect(Math.abs(result.damping - tap.damping)).toBeLessThan(0.015 + 0.5 * tap.damping) // a strong second mode blurs it
    }),
  )
  expect(solved).toBeGreaterThan(0.8 * Number(process.env.RUNS ?? 100))
}, 60_000)

test('a CSV reads back the same with any separator, decimal mark, quotes and time unit', async () => {
  const cell = number(-50, 50)
  const readings = fc.array(fc.tuple(cell, cell, cell), { minLength: 50, maxLength: 80 })
  const format = fc.record({
    separator: fc.constantFrom(',', ';', '\t'),
    comma: fc.boolean(),
    quote: fc.constantFrom('', '"'),
    unit: fc.constantFrom(1, 1e3, 1e6, 1e9),
    end: fc.constantFrom('\n', '\r\n'),
  })
  await fc.assert(
    fc.property(readings, format, (rows, { separator, comma, quote, unit, end }) => {
      const samples = rows.map((row, i) => [i / 100, ...row])
      const write = (x: number) => quote + (comma && separator !== ',' ? String(x).replace('.', ',') : String(x)) + quote
      const text = [['time', 'x', 'y', 'z'].join(separator), ...samples.map(([t, ...xyz]) => [t * unit, ...xyz].map(write).join(separator))].join(end)
      parseCsv('\uFEFF' + text).forEach((row, i) => row.forEach((x, j) => expect(x).toBeCloseTo(samples[i][j], 9)))
      expect(parseCsv(text)).toHaveLength(rows.length)
    }),
  )
})
