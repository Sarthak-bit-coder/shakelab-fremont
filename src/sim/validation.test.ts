import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { buildModel, modes } from './building.ts'
import type { GroundRecord } from './simulate.ts'
import { fft, transferFunction } from './spectral.ts'
import { clockShift, compare, fitBuilding, predictRoof, RATE, SEGMENT, uniformBuilding } from './validation.ts'

const { records } = JSON.parse(readFileSync('public/data/loma-prieta-1989.json', 'utf8')) as { records: GroundRecord[] }
const basement = records.find((r) => r.id === '0605a')!.acc

test('FFT matches the direct Fourier sum', () => {
  const x = basement.slice(1000, 1064)
  const { re, im } = fft({ re: x, im: x.map(() => 0) })
  for (let k = 0; k < 64; k++) {
    expect(re[k]).toBeCloseTo(x.reduce((s, v, n) => s + v * Math.cos((2 * Math.PI * k * n) / 64), 0), 9)
    expect(im[k]).toBeCloseTo(-x.reduce((s, v, n) => s + v * Math.sin((2 * Math.PI * k * n) / 64), 0), 9)
  }
  expect(() => fft({ re: [1, 2, 3], im: [0, 0, 0] })).toThrow('power of 2')
})

test('Welch gives gain 3 and coherence 1 for a signal three times its input', () => {
  const { gain, coherence } = transferFunction(basement, basement.map((x) => 3 * x), RATE, SEGMENT)
  for (let k = 5; k < 500; k++) {
    expect(gain[k]).toBeCloseTo(3, 9)
    expect(coherence[k]).toBeCloseTo(1, 9)
  }
})

test('the uniform building has the requested first frequency', () => {
  expect(modes(buildModel(uniformBuilding(1.37, 0.05)))[0].omega / (2 * Math.PI)).toBeCloseTo(1.37, 10)
})

test('clockShift finds a known delay', () => {
  const delayed = [...new Array<number>(20).fill(0), ...basement]
  expect(clockShift(basement, delayed)).toBe(20)
  expect(compare(basement, delayed, 20).rmsError).toBeCloseTo(0, 10)
})

test('the fit recovers the frequency and damping of a model-made roof record', () => {
  const strong = basement.slice(0, 4096) // the first 20 s hold the strong shaking and halve the test's run time
  const fit = fitBuilding(strong, predictRoof(strong, 1.52, 0.055))
  expect(fit.f1).toBeCloseTo(1.52, 2)
  expect(fit.damping).toBeCloseTo(0.055, 2)
}, 120_000)
