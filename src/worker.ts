import { buildModel, modes, type Building, type Fix } from './sim/building.ts'
import { peak, responseSpectrum, simulate, type GroundRecord } from './sim/simulate.ts'
import { transferFunction } from './sim/spectral.ts'
import { predictRoof, RATE, SEGMENT } from './sim/validation.ts'

// The slow calculations run here, so the page never freezes.

export type Option = 'regular' | Fix
const OPTIONS: Option[] = ['regular', 'none', 'retrofit', 'tmd', 'isolation']

const jobs = {
  compare({ building, record, scale }: { building: Building; record: GroundRecord; scale: number }) {
    return OPTIONS.map((option) => {
      const b: Building = option === 'regular' ? { ...building, softFactor: 1, fix: 'none' } : { ...building, fix: option }
      const r = simulate(b, record, scale)
      return {
        option,
        period: (2 * Math.PI) / modes(buildModel(b))[0].omega, // s
        peakDrift: r.peakDrift,
        baseShear: peak(r.baseShear), // N
        roofAcceleration: peak(r.roofAcceleration), // m/s^2
        slide: peak(r.isolatorDisplacement), // m
        stroke: peak(r.damperStroke), // m
      }
    })
  },
  spectrum({ record, scale }: { record: GroundRecord; scale: number }) {
    const periods = Array.from({ length: 80 }, (_, i) => 0.1 * 35 ** (i / 79)) // 0.1 s to 3.5 s, closer together at the short end
    return { periods, acceleration: responseSpectrum(record.acc, record.sampleRateHz, periods).map((a) => (a * scale) / 9.81) } // g
  },
  hospital({ basement, roof, f1, damping }: { basement: number[]; roof: number[]; f1: number; damping: number }) {
    const predicted = predictRoof(basement, f1, damping)
    const n = Math.min(basement.length, roof.length)
    const gain = (output: number[]) => transferFunction(basement.slice(0, n), output.slice(0, n), RATE, SEGMENT)
    const real = gain(roof)
    return { predicted, frequency: real.frequency, measuredGain: real.gain, modelGain: gain(predicted).gain }
  },
}
export type Jobs = typeof jobs

if (typeof document === 'undefined')
  onmessage = ({ data: [job, input] }: MessageEvent<[keyof Jobs, never]>) => postMessage(jobs[job](input))
