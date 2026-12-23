import { readFileSync } from 'node:fs'
import { describe, expect, it, test } from 'vitest'
import { buildModel, denHartog, materialBuilding, modes, type Building, type Fix } from './building.ts'
import { DEFAULTS, FIXES, MATERIALS } from './config.ts'
import { invert, multiply } from './linalg.ts'
import { newmark } from './newmark.ts'
import { peak, responseSpectrum, simulate, strengthToReach, type GroundRecord } from './simulate.ts'

const { records } = JSON.parse(readFileSync('public/data/loma-prieta-1989.json', 'utf8')) as { records: GroundRecord[] }
const fremont = records.find((r) => r.id === '2261c')!
const building = (changes: Partial<Building> = {}): Building => ({ ...DEFAULTS, fix: 'none', ...changes })

describe('Newmark, one mass', () => {
  const w = 2 * Math.PI // 1 Hz
  const zeta = 0.05

  it('matches analytic damped free vibration', () => {
    const dt = 0.001
    const { u } = newmark({ m: [1], C: [[2 * zeta * w]], K: [[w * w]] }, dt, 5000, () => [0], [1])
    const wd = w * Math.sqrt(1 - zeta ** 2)
    u.forEach(([x], n) => {
      const t = n * dt
      const exact = Math.exp(-zeta * w * t) * (Math.cos(wd * t) + ((zeta * w) / wd) * Math.sin(wd * t))
      expect(Math.abs(x - exact)).toBeLessThan(1e-4)
    })
  })

  it.each([0.5, 1, 1.5])('matches the steady-state harmonic amplitude at frequency ratio %f', (r) => {
    const dt = 0.002
    const steps = 30_000 // 60 s: the starting transient has decayed by e^-19
    const { u } = newmark({ m: [1], C: [[2 * zeta * w]], K: [[w * w]] }, dt, steps, (n) => [w * w * Math.sin(r * w * n * dt)])
    const exact = 1 / Math.hypot(1 - r * r, 2 * zeta * r)
    expect(peak(u.slice(-2000).map(([x]) => x)) / exact).toBeCloseTo(1, 2)
  })
})

it('balances energy in an undamped building shaken by the Fremont record', () => {
  const { m, K, C } = buildModel(building({ damping: 0 }))
  const p = (n: number) => m.map((mi) => -mi * (fremont.acc[n] ?? 0))
  const { u, v } = newmark({ m, K, C }, 0.005, 10_000, p)
  const energy = (n: number) =>
    m.reduce((s, mi, i) => s + 0.5 * mi * v[n][i] ** 2, 0) + 0.5 * multiply(K, u[n]).reduce((s, f, i) => s + f * u[n][i], 0)
  let work = 0
  let largest = 0
  for (let n = 1; n < u.length; n++) {
    const [before, after] = [p(n - 1), p(n)]
    work += m.reduce((s, _, i) => s + ((before[i] + after[i]) / 2) * (u[n][i] - u[n - 1][i]), 0)
    largest = Math.max(largest, Math.abs(energy(n) - work))
  }
  expect(energy(10_000)).toBeGreaterThan(0)
  expect(largest / energy(10_000)).toBeLessThan(1e-9)
})

test('2-story frequencies match the hand calculation w^2 = (k/m)(3 ± √5)/2', () => {
  const b = building({ stories: 2, softFactor: 1 })
  const [first, second] = modes(buildModel(b))
  const ratio = b.storyStiffness / b.floorMass
  expect(first.omega ** 2 / ratio).toBeCloseTo((3 - Math.sqrt(5)) / 2, 10)
  expect(second.omega ** 2 / ratio).toBeCloseTo((3 + Math.sqrt(5)) / 2, 10)
  expect(first.shape[0] / first.shape[1]).toBeCloseTo((Math.sqrt(5) - 1) / 2, 10)
})

test('Den Hartog damper cuts the harmonic peak to about sqrt(1 + 2/mu)', () => {
  const mu = 0.05
  const zeta = 0.01 // the bare building needs some damping, or its peak is infinite
  const d = denHartog(mu, 1, 1)
  const amplitude = (withDamper: boolean, dampingRatio: number, w: number) => {
    const c = 2 * dampingRatio
    const sys = withDamper
      ? { m: [1, d.mass], K: [[1 + d.k, -d.k], [-d.k, d.k]], C: [[c + d.c, -d.c], [-d.c, d.c]] }
      : { m: [1], K: [[1]], C: [[c]] }
    const n = sys.m.length
    // Steady state u = A cos wt + B sin wt under cos wt on the building, as one real 2n x 2n system
    const D = sys.K.map((row, i) => row.map((k, j) => k - (i === j ? w * w * sys.m[i] : 0)))
    const full = [
      ...D.map((row, i) => [...row, ...sys.C[i].map((x) => w * x)]),
      ...D.map((row, i) => [...sys.C[i].map((x) => -w * x), ...row]),
    ]
    const x = invert(full).map((row) => row[0])
    return Math.hypot(x[0], x[n])
  }
  const sweep = Array.from({ length: 2001 }, (_, i) => 0.6 + i * 0.0004)
  const worst = (withDamper: boolean, z: number) => Math.max(...sweep.map((w) => amplitude(withDamper, z, w)))
  expect(worst(true, 0) / Math.sqrt(1 + 2 / mu)).toBeCloseTo(1, 1)
  expect(worst(true, zeta)).toBeLessThan(worst(false, zeta) / 5)
})

describe('response spectrum', () => {
  it('approaches the peak ground acceleration for a very stiff oscillator', () => {
    const [psa] = responseSpectrum(fremont.acc, fremont.sampleRateHz, [0.02])
    expect(psa / peak(fremont.acc)).toBeCloseTo(1, 1)
  })
  it('gives A / (2 zeta) for a long sine at resonance', () => {
    const sine = Array.from({ length: 4001 }, (_, i) => Math.sin((2 * Math.PI * i) / 100))
    expect(responseSpectrum(sine, 100, [1], 0.05)[0]).toBeCloseTo(10, 1)
  })
})

test.each(records.map((r) => [r.id, r] as const))('record %s peaks at its stated PGA', (_, r) => {
  expect(Math.abs(peak(r.acc) / 9.81 - r.pga_g)).toBeLessThan(0.0006) // the stated value has 3 decimals
})

describe('building and fixes', () => {
  const fixes: Fix[] = ['none', 'retrofit', 'tmd', 'isolation']
  it.each([1, 2, 3, 4, 5, 6])('runs %i stories with every fix', (stories) => {
    for (const fix of fixes) {
      const { peakDrift } = simulate(building({ stories, fix }), fremont)
      expect(peakDrift).toHaveLength(stories)
      for (const d of peakDrift) expect(d > 0 && d < 0.1).toBe(true)
    }
  })

  it('concentrates drift in a soft first story, and the retrofit reduces it', () => {
    const first = (b: Partial<Building>) => simulate(building(b), fremont).peakDrift[0]
    const soft = simulate(building(), fremont).peakDrift
    expect(soft[0]).toBeGreaterThan(2 * soft[1])
    expect(soft[0]).toBeGreaterThan(first({ softFactor: 1 }))
    expect(first({ fix: 'retrofit' })).toBeLessThan(soft[0])
  })

  it('damps each of the first two modes by the requested ratio', () => {
    const { m, K, C } = buildModel(building())
    for (const { omega, shape } of modes({ m, K }).slice(0, 2)) {
      const modal = shape.reduce((s, x, i) => s + x * multiply(C, shape)[i], 0)
      const mass = shape.reduce((s, x, i) => s + m[i] * x * x, 0)
      expect(modal / (2 * omega * mass)).toBeCloseTo(DEFAULTS.damping, 10)
    }
  })

  it('isolates a near-rigid building at the design period and damping', () => {
    const { m, K, C } = buildModel(building({ fix: 'isolation', softFactor: 1, storyStiffness: 6e11 }))
    const [{ omega, shape }] = modes({ m, K })
    const modal = shape.reduce((s, x, i) => s + x * multiply(C, shape)[i], 0)
    const mass = shape.reduce((s, x, i) => s + m[i] * x * x, 0)
    expect((2 * Math.PI) / omega).toBeCloseTo(FIXES.isolationPeriod, 3)
    expect(modal / (2 * omega * mass)).toBeCloseTo(FIXES.isolationDamping, 3)
  })

  it('passes equal force through the isolators and the masses above', () => {
    const r = simulate(building({ fix: 'isolation' }), fremont)
    const total = DEFAULTS.floorMass * (DEFAULTS.stories + FIXES.slabMassRatio)
    const k = total * ((2 * Math.PI) / FIXES.isolationPeriod) ** 2
    expect(peak(r.baseShear) / (k * peak(r.isolatorDisplacement))).toBeCloseTo(1, 6)
  })
})

describe('materials', () => {
  const record = { acc: Array.from({ length: 400 }, (_, i) => Math.sin(i / 12) * Math.exp(-i / 200)), sampleRateHz: 100 }

  test.each(['wood', 'steel', 'concrete'] as const)('%s has the natural period from its formula at every height', (material) => {
    const { Ct, power } = MATERIALS[material]
    for (let stories = 1; stories <= 6; stories++) {
      const [first] = modes(buildModel(materialBuilding(material, { stories, softFactor: 1 })))
      expect((2 * Math.PI) / first.omega).toBeCloseTo(Ct * ((stories * 3) / 0.3048) ** power, 9)
    }
  })

  test('the standard model is the default building', () => {
    expect(materialBuilding('standard')).toEqual({ ...DEFAULTS, fix: 'none' })
  })

  test('twice the mass at the same period keeps the drift and doubles the force', () => {
    const light = materialBuilding('wood')
    const a = simulate(light, record)
    const b = simulate({ ...light, floorMass: 2 * light.floorMass, storyStiffness: 2 * light.storyStiffness }, record)
    a.peakDrift.forEach((d, i) => expect(b.peakDrift[i] / d).toBeCloseTo(1, 9))
    expect(peak(b.baseShear) / peak(a.baseShear)).toBeCloseTo(2, 9)
  })

  test.each(['none', 'retrofit', 'tmd', 'isolation'] as const)('shaking a %s building at the stress-test strength lands on the level', (fix) => {
    const building = materialBuilding('concrete', { fix })
    const level = MATERIALS.concrete.levels[1]
    const { scale, story } = strengthToReach(level, simulate(building, record).peakDrift)
    const { peakDrift } = simulate(building, record, scale)
    expect(peakDrift[story - 1]).toBeCloseTo(level, 9)
    expect(Math.max(...peakDrift)).toBeCloseTo(level, 9)
  })
})
