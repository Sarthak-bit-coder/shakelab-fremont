import { invert, multiply, type Matrix } from './linalg.ts'

/** Displacement, velocity and acceleration as [step][row]. */
export interface History {
  u: number[][]
  v: number[][]
  a: number[][]
}

/**
 * Newmark average acceleration (gamma = 1/2, beta = 1/4) for M u'' + C u' + K u = p(t).
 * Acceleration is taken as the average of its values at the two ends of a step, so
 *   u1 = u0 + dt v0 + dt^2/4 (a0 + a1)      v1 = v0 + dt/2 (a0 + a1)
 * Putting those into the equation of motion leaves one linear system for a1:
 *   (M + dt/2 C + dt^2/4 K) a1 = p1 - C v* - K u*
 * where u* and v* are the parts of u1 and v1 already known.
 */
export function newmark(
  { m, C, K }: { m: number[]; C: Matrix; K: Matrix },
  dt: number,
  steps: number,
  force: (step: number) => number[],
  u0 = m.map(() => 0),
  v0 = m.map(() => 0),
): History {
  const inverse = invert(K.map((row, i) => row.map((k, j) => (i === j ? m[i] : 0) + (dt / 2) * C[i][j] + (dt * dt * k) / 4)))
  const residual = (p: number[], u: number[], v: number[]) => {
    const Ku = multiply(K, u)
    const Cv = multiply(C, v)
    return p.map((pi, i) => pi - Cv[i] - Ku[i])
  }

  let u = u0
  let v = v0
  let a = residual(force(0), u, v).map((r, i) => r / m[i]) // equilibrium at t = 0
  const out: History = { u: [u], v: [v], a: [a] }
  for (let n = 1; n <= steps; n++) {
    const uKnown = u.map((ui, i) => ui + dt * v[i] + (dt * dt * a[i]) / 4)
    const vKnown = v.map((vi, i) => vi + (dt * a[i]) / 2)
    a = multiply(inverse, residual(force(n), uKnown, vKnown))
    u = uKnown.map((ui, i) => ui + (dt * dt * a[i]) / 4)
    v = vKnown.map((vi, i) => vi + (dt * a[i]) / 2)
    out.u.push(u)
    out.v.push(v)
    out.a.push(a)
  }
  return out
}
