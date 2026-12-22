// Fits a 7-story uniform building to the Palo Alto VA Hospital records and scores it. Usage: npm run validate
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { peak, responseSpectrum, type GroundRecord } from '../src/sim/simulate.ts'
import { clockShift, compare, fitBuilding, FIT_BAND, predictRoof, RATE } from '../src/sim/validation.ts'

const G = 9.81
const PERIODS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 1, 1.5, 2]
const round = (x: number) => Number(x.toPrecision(3))

const { records } = JSON.parse(readFileSync('public/data/loma-prieta-1989.json', 'utf8')) as { records: GroundRecord[] }
const acc = (id: string) => records.find((r) => r.id === id)!.acc
const spectrum = (x: number[]) => responseSpectrum(x, RATE, PERIODS).map((a) => round(a / G))

function score(basement: number[], roof: number[], fit: { f1: number; damping: number }) {
  const predicted = predictRoof(basement, fit.f1, fit.damping)
  const shiftSamples = clockShift(predicted, roof)
  const c = compare(predicted, roof, shiftSamples)
  const error = {
    correlation: round(c.correlation),
    rmsError: round(c.rmsError),
    rmsRatio: round(c.rmsRatio),
    peakPredictedG: round(peak(predicted) / G),
    peakMeasuredG: round(peak(roof) / G),
  }
  return { shiftSamples, error, predictedSpectrumG: spectrum(predicted) }
}

const pairs = [['0605a', '0853a'], ['0605c', '0853c']]
const fits = pairs.map(([b, r]) => {
  const { f1, damping, measured } = fitBuilding(acc(b), acc(r))
  const unweighted = fitBuilding(acc(b), acc(r), false)
  const inBand = measured.frequency.map((f, k) => (f >= FIT_BAND[0] && f <= FIT_BAND[1] ? measured.gain[k] : 0))
  const k = inBand.indexOf(Math.max(...inBand))
  return {
    fit: { f1, damping },
    unweightedFit: { f1: unweighted.f1, damping: unweighted.damping },
    gainPeak: { frequencyHz: round(measured.frequency[k]), gain: round(measured.gain[k]), coherence: round(measured.coherence[k]) },
  }
})

const directions = pairs.map(([basement, roof], i) => {
  const [b, r] = [acc(basement), acc(roof)]
  // Simplest guess possible: the roof moves exactly like the basement, a moment later
  const still = compare(b, r, clockShift(b, r))
  return {
    basement,
    roof,
    ...fits[i],
    ...score(b, r, fits[i].fit),
    measuredSpectrumG: spectrum(r),
    unweightedError: score(b, r, fits[i].unweightedFit).error,
    otherDirectionFitError: score(b, r, fits[1 - i].fit).error,
    roofEqualsBasementError: { correlation: round(still.correlation), rmsError: round(still.rmsError) },
  }
})

mkdirSync('results', { recursive: true })
writeFileSync('results/validation.json', JSON.stringify({ spectrumPeriodsS: PERIODS, directions }, null, 1) + '\n')

for (const d of directions) {
  console.log(`\n${d.basement} to ${d.roof}: gain peak`, d.gainPeak, 'fit', d.fit, 'unweighted fit', d.unweightedFit, 'shift (samples)', d.shiftSamples)
  console.table({
    'fitted model': d.error,
    'unweighted fit': d.unweightedError,
    'fit from other direction': d.otherDirectionFitError,
    'roof = basement': d.roofEqualsBasementError,
  })
  console.table(Object.fromEntries(PERIODS.map((T, i) => [`${T} s`, { 'predicted (g)': d.predictedSpectrumG[i], 'measured (g)': d.measuredSpectrumG[i] }])))
}
