import { expect, test } from 'vitest'
import { analyzeTap, columnStiffness, parseCsv, predictFrequency, pullStiffness, storyStiffness, testSignal } from './phone.ts'

test.each([
  [2.3, 0.02, 60],
  [4.7, 0.03, 60],
  [6.1, 0.015, 100],
  [9.4, 0.01, 100],
  [30, 0.01, 100], // a short, stiff model
  [3, 0.004, 60], // still ringing when the recording ends
])('finds a damped sine of %f Hz and damping %f sampled at %i Hz', (frequency, damping, rate) => {
  const r = analyzeTap(testSignal(frequency, damping, rate))
  expect(Math.abs(r.frequencyHz / frequency - 1)).toBeLessThan(0.01)
  expect(Math.abs(r.damping / damping - 1)).toBeLessThan(0.15)
})

test('copes with uneven sample times and sensor noise', () => {
  let seed = 1
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5
  const messy = testSignal(4.7, 0.03, 100).map(([t, x, y, z]) => {
    const late = t + random() * 0.004
    const w = 2 * Math.PI * 4.7
    const ring = late < 1 ? 0 : 3 * Math.exp(-0.03 * w * (late - 1)) * Math.cos(w * Math.sqrt(1 - 0.03 ** 2) * (late - 1))
    return [late, ring + random() * 0.05, y, z + x * 0] as [number, number, number, number]
  })
  const r = analyzeTap(messy)
  expect(r.frequencyHz).toBeCloseTo(4.7, 1)
  expect(Math.abs(r.damping / 0.03 - 1)).toBeLessThan(0.2)
})

test('says what is wrong with an unusable recording', () => {
  expect(() => analyzeTap([])).toThrow('too short')
  expect(() => analyzeTap(testSignal(3, 0.02).map(([t]) => [t, 0, 0, 9.81]))).toThrow('No tap found')
})

test('refuses a model that sways faster than the recording can follow', () => {
  expect(() => analyzeTap(testSignal(45, 0.01, 100))).toThrow('can follow up to 40 Hz')
  expect(() => analyzeTap(testSignal(27, 0.01, 60))).toThrow('can follow up to 24 Hz')
})

test('reads CSV in seconds or milliseconds, with a header', () => {
  const rows = testSignal(3, 0.02)
  const csv = (unit: number) => 'time,x,y,z\n' + rows.map(([t, x, y, z]) => [t * unit, x, y, z].join(',')).join('\n')
  expect(analyzeTap(parseCsv(csv(1))).frequencyHz).toBeCloseTo(3, 1)
  expect(analyzeTap(parseCsv(csv(1000))).frequencyHz).toBeCloseTo(3, 1)
  expect(() => parseCsv('hello')).toThrow('at least 50 rows')
})

test('turns pull tests into story stiffnesses', () => {
  expect(pullStiffness(100, 5)).toBeCloseTo(196.2, 6) // 0.981 N over 0.005 m
  expect(storyStiffness(100)).toEqual([200, 200])
  const [k1, k2] = storyStiffness(100, 50) // 1/50 = 1/k1 + 1/200
  expect(k1).toBeCloseTo(200 / 3, 9)
  expect(k2).toBe(200)
  expect(() => storyStiffness(100, 250)).toThrow('move further')
})

test('predicts the 2-story frequency from the hand calculation', () => {
  const w2 = ((200 / 0.2) * (3 - Math.sqrt(5))) / 2
  expect(predictFrequency([200, 200], [200, 200])).toBeCloseTo(Math.sqrt(w2) / (2 * Math.PI), 9)
})

test('finds story stiffness from column size and material', () => {
  // 4 columns, 10 x 2 mm, 80 mm tall, E = 11 GPa: I = 6.667e-12 m^4, k = 4 * 12 * 11e9 * I / 0.08^3 = 6875 N/m
  expect(columnStiffness(11e9, 4, 10, 2, 80)).toBeCloseTo(6875, 6)
  expect(columnStiffness(11e9, 2, 10, 2, 80)).toBeCloseTo(6875 / 2, 6)
})
