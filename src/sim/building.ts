import { DEFAULTS, FIXES, MATERIALS, type Material } from './config.ts'
import { jacobi, zeros, type Matrix } from './linalg.ts'

export type Fix = 'none' | 'retrofit' | 'tmd' | 'isolation'
export type Building = typeof DEFAULTS & { fix: Fix }

/**
 * A building of one material. Its story stiffness k is chosen so the regular building has the natural period that FEMA
 * expects for its height. N equal floors on N equal stories sway slowest at w = 2 sqrt(k/m) sin(pi / (2 (2N + 1))),
 * so with w = 2 pi / T:  k = m (pi / (T sin(pi / (4N + 2))))^2
 */
export function materialBuilding(material: Material, choices: Partial<Building> = {}): Building {
  const b: Building = { ...DEFAULTS, fix: 'none', ...choices }
  const chosen = MATERIALS[material]
  if (!('Ct' in chosen)) return b
  const feet = (b.stories * b.storyHeight) / 0.3048
  const period = chosen.Ct * feet ** chosen.power
  const storyStiffness = chosen.floorMass * (Math.PI / (period * Math.sin(Math.PI / (4 * b.stories + 2)))) ** 2
  return { ...b, floorMass: chosen.floorMass, storyStiffness }
}

/** Masses, damping and stiffness, plus which rows are floors, slab and damper. */
export interface Model {
  m: number[] // diagonal of M
  C: Matrix
  K: Matrix
  floors: number[] // row of each floor, bottom to top
  slab: number // row of the isolated slab, or GROUND
}

export const GROUND = -1

/** A spring (in K) or dashpot (in C) between two rows; GROUND doesn't move. */
function connect(A: Matrix, i: number, j: number, value: number) {
  if (i !== GROUND) A[i][i] += value
  if (j !== GROUND) A[j][j] += value
  if (i !== GROUND && j !== GROUND) {
    A[i][j] -= value
    A[j][i] -= value
  }
}

export function storyStiffnesses(b: Building): number[] {
  const factor = b.fix === 'retrofit' ? Math.max(b.softFactor, FIXES.retrofitSoftFactor) : b.softFactor
  return Array.from({ length: b.stories }, (_, i) => b.storyStiffness * (i === 0 ? factor : 1))
}

/**
 * Solves K phi = w^2 M phi. With x = M^(1/2) phi it becomes an ordinary symmetric
 * problem, (M^-1/2 K M^-1/2) x = w^2 x. Slowest mode first, largest entry of phi = 1.
 */
export function modes({ m, K }: Pick<Model, 'm' | 'K'>): { omega: number; shape: number[] }[] {
  const { values, vectors } = jacobi(K.map((row, i) => row.map((k, j) => k / Math.sqrt(m[i] * m[j]))))
  return values
    .map((w2, j) => {
      const phi = m.map((mi, i) => vectors[i][j] / Math.sqrt(mi))
      const peak = phi.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a))
      return { omega: Math.sqrt(w2), shape: phi.map((x) => x / peak) }
    })
    .sort((a, b) => a.omega - b.omega)
}

/** C = a0 M + a1 K gives mode i the damping ratio a0/(2 w_i) + a1 w_i/2. */
function rayleigh(zeta: number, omegas: number[]): [a0: number, a1: number] {
  if (omegas.length === 1) return [0, (2 * zeta) / omegas[0]] // one story has one mode to match
  const [w1, w2] = omegas
  return [(2 * zeta * w1 * w2) / (w1 + w2), (2 * zeta) / (w1 + w2)]
}

/**
 * Den Hartog's tuned damper for mass ratio mu:
 * frequency ratio f = w_damper / w_building = 1 / (1 + mu)
 * damping ratio zeta = sqrt(3 mu / (8 (1 + mu))), where c = 2 zeta m_damper w_damper
 */
export function denHartog(mu: number, omega: number, buildingMass: number) {
  const mass = mu * buildingMass
  const w = omega / (1 + mu)
  const zeta = Math.sqrt((3 * mu) / (8 * (1 + mu)))
  return { mass, k: mass * w * w, c: 2 * zeta * mass * w }
}

export function buildModel(b: Building): Model {
  const k = storyStiffnesses(b)
  const floorMasses = new Array<number>(b.stories).fill(b.floorMass)

  // Damping and tuning use the building alone, on a fixed base.
  const Kfixed = zeros(b.stories)
  k.forEach((ki, i) => connect(Kfixed, i, i - 1, ki)) // i - 1 is GROUND for the first story
  const omegas = modes({ m: floorMasses, K: Kfixed }).map((mode) => mode.omega)
  const [a0, a1] = rayleigh(b.damping, omegas)

  const isolated = b.fix === 'isolation'
  const slab = isolated ? 0 : GROUND
  const first = isolated ? 1 : 0
  const m = isolated ? [FIXES.slabMassRatio * b.floorMass, ...floorMasses] : [...floorMasses]
  const total = floorMasses.reduce((s, x) => s + x, 0)
  const damper = b.fix === 'tmd' ? denHartog(FIXES.tmdMassRatio, omegas[0], total) : null
  if (damper) m.push(damper.mass)

  const K = zeros(m.length)
  const C = zeros(m.length)
  const floors = k.map((_, i) => first + i)
  k.forEach((ki, i) => {
    const below = i === 0 ? slab : floors[i - 1]
    connect(K, floors[i], below, ki)
    connect(C, floors[i], below, a1 * ki)
    // a0 M, measured against the building's own base so it adds no drag to an isolated building
    connect(C, floors[i], slab, a0 * floorMasses[i])
  })

  if (isolated) {
    const w = (2 * Math.PI) / FIXES.isolationPeriod
    const supported = total + m[slab]
    connect(K, slab, GROUND, supported * w * w)
    connect(C, slab, GROUND, 2 * FIXES.isolationDamping * supported * w)
  }
  if (damper) {
    const roof = floors[floors.length - 1]
    connect(K, m.length - 1, roof, damper.k)
    connect(C, m.length - 1, roof, damper.c)
  }
  return { m, C, K, floors, slab }
}
