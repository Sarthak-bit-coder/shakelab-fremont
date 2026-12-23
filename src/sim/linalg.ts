export type Matrix = number[][]

export const zeros = (n: number): Matrix => Array.from({ length: n }, () => new Array<number>(n).fill(0))

/** A x. Plain loops, because the solver calls this three times per time step. */
export function multiply(A: Matrix, x: number[]): number[] {
  const out = new Array<number>(A.length)
  for (let i = 0; i < A.length; i++) {
    let sum = 0
    for (let j = 0; j < x.length; j++) sum += A[i][j] * x[j]
    out[i] = sum
  }
  return out
}

/** Gauss-Jordan elimination with row swaps: turns [A | I] into [I | A^-1]. */
export function invert(A: Matrix): Matrix {
  const n = A.length
  const W = A.map((row, i) => [...row, ...row.map((_, j) => (i === j ? 1 : 0))])
  for (let c = 0; c < n; c++) {
    let pivot = c
    for (let r = c + 1; r < n; r++) if (Math.abs(W[r][c]) > Math.abs(W[pivot][c])) pivot = r
    if (W[pivot][c] === 0) throw new Error('Matrix is singular')
    ;[W[c], W[pivot]] = [W[pivot], W[c]]
    const p = W[c][c]
    W[c] = W[c].map((x) => x / p)
    for (let r = 0; r < n; r++) {
      if (r === c) continue
      const f = W[r][c]
      W[r] = W[r].map((x, j) => x - f * W[c][j])
    }
  }
  return W.map((row) => row.slice(n))
}

/**
 * Jacobi eigenvalue method for a symmetric matrix. Each rotation sets one
 * off-diagonal pair to zero; repeated sweeps leave the eigenvalues on the diagonal.
 * Column j of `vectors` belongs to values[j].
 */
export function jacobi(S: Matrix): { values: number[]; vectors: Matrix } {
  const n = S.length
  const A = S.map((row) => [...row])
  const V = zeros(n)
  for (let i = 0; i < n; i++) V[i][i] = 1
  const scale = Math.max(...S.flat().map(Math.abs))

  for (let sweep = 0; sweep < 50; sweep++) {
    let largest = 0
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) largest = Math.max(largest, Math.abs(A[p][q]))
    if (largest <= 1e-14 * scale) return { values: A.map((row, i) => row[i]), vectors: V }

    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        // tan(2 angle) = 2 A_pq / (A_pp - A_qq) makes the new A_pq zero
        const angle = 0.5 * Math.atan2(2 * A[p][q], A[p][p] - A[q][q])
        const c = Math.cos(angle)
        const s = Math.sin(angle)
        for (const M of [A, V]) {
          for (let i = 0; i < n; i++) {
            const [x, y] = [M[i][p], M[i][q]]
            M[i][p] = c * x + s * y
            M[i][q] = c * y - s * x
          }
        }
        for (let j = 0; j < n; j++) {
          const [x, y] = [A[p][j], A[q][j]]
          A[p][j] = c * x + s * y
          A[q][j] = c * y - s * x
        }
      }
    }
  }
  throw new Error('Jacobi did not converge')
}
