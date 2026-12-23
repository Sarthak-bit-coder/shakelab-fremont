import { modes } from './building.ts'
import { fft } from './spectral.ts'

/** One phone reading: time in seconds, acceleration along the phone's three axes in m/s^2. */
export type Sample = [t: number, x: number, y: number, z: number]

const G = 9.81

export interface TapResult {
  frequencyHz: number
  damping: number // fraction of critical
  cycles: number // peaks used for the damping estimate
  time: number[] // s after the tap
  motion: number[] // m/s^2, along the axis that moved most
  spectrum: { frequency: number[]; size: number[] } // size: 1 at the highest peak
}

/** Reads a CSV with a time column (seconds or milliseconds), then x, y, z. Rows that aren't numbers, such as headers, are skipped. */
export function parseCsv(text: string): Sample[] {
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.split(/[,;\t]/).slice(0, 4).map((cell) => (cell.trim() === '' ? NaN : Number(cell))))
    .filter((row) => row.length === 4 && row.every(Number.isFinite)) as Sample[]
  if (rows.length < 50) throw new Error('This file needs at least 50 rows of time, x, y, z. Export the raw acceleration and try again.')
  const step = (rows[rows.length - 1][0] - rows[0][0]) / (rows.length - 1)
  const unit = step > 1 ? 1000 : 1 // phones sample every 5 to 20 ms, so a step above 1 means milliseconds
  return rows.map(([t, x, y, z]) => [t / unit, x, y, z])
}

/**
 * Finds how the model rings after a tap.
 * 1. Use the axis that moved most, on evenly spaced times.
 * 2. Start just after the tap, the largest reading, so only free vibration is left.
 * 3. The highest FFT peak is the natural frequency.
 * 4. Log decrement: free vibration shrinks by the same factor each cycle, so ln(peak) falls along a straight
 *    line of slope -d per cycle, and damping = d / sqrt(4 pi^2 + d^2).
 */
export function analyzeTap(samples: Sample[]): TapResult {
  const s = [...samples].sort((a, b) => a[0] - b[0])
  const duration = s.length > 1 ? s[s.length - 1][0] - s[0][0] : 0
  const rate = (s.length - 1) / duration
  if (duration < 2 || rate < 20) throw new Error('The recording is too short or has too few readings. Record at least 2 seconds.')

  const axes = [1, 2, 3].map((k) => {
    const mean = s.reduce((sum, row) => sum + row[k], 0) / s.length
    return s.map((row) => row[k] - mean) // also removes gravity
  })
  const energy = (x: number[]) => x.reduce((sum, v) => sum + v * v, 0)
  const raw = axes.reduce((a, b) => (energy(b) > energy(a) ? b : a))

  // Phones don't sample evenly, so read the motion off straight lines between readings
  const even: number[] = []
  for (let i = 0, j = 0; i <= duration * rate; i++) {
    const t = s[0][0] + i / rate
    while (j < s.length - 2 && s[j + 1][0] < t) j++
    const span = s[j + 1][0] - s[j][0]
    even.push(span > 0 ? raw[j] + ((raw[j + 1] - raw[j]) * (t - s[j][0])) / span : raw[j])
  }

  const tap = even.reduce((best, v, i) => (Math.abs(v) > Math.abs(even[best]) ? i : best), 0)
  if (Math.abs(even[tap]) < 0.02 * G) throw new Error('No tap found. Start the recording, then tap the model once near the top.')
  const free = even.slice(tap)
  if (free.length < rate) throw new Error('The tap came too late. Tap within the first few seconds, then let the model ring.')
  const rest = free.slice(-Math.floor(free.length / 4))
  const offset = rest.reduce((sum, v) => sum + v, 0) / rest.length
  const motion = free.map((v) => v - offset)

  // Zeros after the signal give a finer frequency grid
  const n = 2 ** Math.ceil(Math.log2(Math.max(4096, motion.length)))
  const { re, im } = fft({ re: [...motion, ...new Array<number>(n - motion.length).fill(0)], im: new Array<number>(n).fill(0) })
  const df = rate / n
  const last = Math.floor(Math.min(25, rate / 2 - 1) / df)
  const size = re.slice(0, last + 1).map((r, i) => Math.hypot(r, im[i]))
  const first = Math.ceil(0.5 / df) // below 0.5 Hz is drift of the sensor
  let k = first
  for (let i = first; i <= last; i++) if (size[i] > size[k]) k = i
  const frequencyHz = k * df

  // One peak per cycle: the largest reading in each period after the tap, until it sinks into the sensor's noise
  const period = rate / frequencyHz
  const noise = Math.max(...rest.map((v) => Math.abs(v - offset)))
  const peaks: number[] = []
  for (let c = 0; (c + 1) * period < motion.length && peaks.length < 20; c++) {
    const top = Math.max(...motion.slice(Math.round(c * period), Math.round((c + 1) * period)))
    if (top <= 0 || top < 0.1 * Math.abs(motion[0]) || top < 1.5 * noise) break
    peaks.push(Math.log(top))
  }
  if (peaks.length < 3) throw new Error('The model stopped too quickly to measure damping. Tap a little harder and keep the base still.')
  const mid = (peaks.length - 1) / 2
  const mean = peaks.reduce((a, b) => a + b, 0) / peaks.length
  const slope =
    peaks.reduce((sum, p, i) => sum + (i - mid) * (p - mean), 0) / peaks.reduce((sum, _, i) => sum + (i - mid) ** 2, 0)
  const decrement = Math.max(0, -slope)

  return {
    frequencyHz,
    damping: decrement / Math.sqrt(4 * Math.PI ** 2 + decrement ** 2),
    cycles: peaks.length,
    time: motion.map((_, i) => i / rate),
    motion,
    spectrum: { frequency: size.map((_, i) => i * df), size: size.map((v) => v / size[k]) },
  }
}

/** Pull test: a hanging weight pulls the top floor sideways and it moves by `movedMm`. k = force / distance, in N/m. */
export const pullStiffness = (hangingG: number, movedMm: number) => ((hangingG / 1000) * G) / (movedMm / 1000)

/**
 * Story stiffnesses of a 2-story model from pull tests on the top floor. Stories in a row share the pull, so
 * 1/k_top = 1/k1 + 1/k2. In the regular model both stories are the same: k1 = k2 = 2 k_top.
 * The soft model has the same upper story, which leaves k1.
 */
export function storyStiffness(regularTop: number, softTop?: number): [k1: number, k2: number] {
  const k2 = 2 * regularTop
  if (softTop === undefined) return [k2, k2]
  const flexibility = 1 / softTop - 1 / k2
  if (flexibility <= 0) throw new Error('The soft model must move further than the regular one under the same weight. Check both pull tests.')
  return [1 / flexibility, k2]
}

/**
 * Stiffness of one story from the size of its columns, in N/m. A column fixed to a stiff floor at both ends bends into
 * an S, which takes 12 E I / L^3, with I = width thickness^3 / 12. Sizes in mm; thickness is in the direction it sways.
 */
export const columnStiffness = (E: number, columns: number, width: number, thickness: number, height: number) =>
  (columns * E * (width / 1000) * (thickness / 1000) ** 3) / (height / 1000) ** 3

/** First natural frequency of the 2-story model, from the same eigen-solver as the building. Masses in grams. */
export function predictFrequency([m1, m2]: [number, number], [k1, k2]: [number, number]): number {
  const [first] = modes({ m: [m1 / 1000, m2 / 1000], K: [[k1 + k2, -k2], [-k2, k2]] })
  return first.omega / (2 * Math.PI)
}

/** A made-up recording of a model ringing at a known frequency and damping, for trying Phone Lab without a model. */
export function testSignal(frequencyHz: number, damping: number, rate = 60, seconds = 8): Sample[] {
  const w = 2 * Math.PI * frequencyHz
  return Array.from({ length: rate * seconds }, (_, i) => {
    const t = i / rate
    const ring = t < 1 ? 0 : 3 * Math.exp(-damping * w * (t - 1)) * Math.cos(w * Math.sqrt(1 - damping ** 2) * (t - 1))
    return [t, ring, 0.1 * ring, G]
  })
}
