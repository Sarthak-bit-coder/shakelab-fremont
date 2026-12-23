import { useState } from 'react'
import type uPlot from 'uplot'
import validation from '../results/validation.json'
import { Plot, type Line } from './Plot.tsx'
import type { GroundRecord } from './sim/simulate.ts'
import { transferFunction } from './sim/spectral.ts'
import { predictRoof, RATE, SEGMENT } from './sim/validation.ts'

const LINES: Line[] = [
  { label: 'Measured', stroke: '#12303a', width: 2 },
  { label: 'Predicted', stroke: '#2f7488', dash: [6, 4] },
]

export function Validation({ records }: { records: GroundRecord[] }) {
  const [plots] = useState(() =>
    validation.directions.map(({ basement, roof, fit, shiftSamples, error }) => {
      const acc = (id: string) => records.find((r) => r.id === id)!.acc
      const [input, measured] = [acc(basement), acc(roof)]
      const predicted = predictRoof(input, fit.f1, fit.damping)
      const n = Math.min(input.length, measured.length)
      const real = transferFunction(input.slice(0, n), measured.slice(0, n), RATE, SEGMENT)
      const model = transferFunction(input.slice(0, n), predicted.slice(0, n), RATE, SEGMENT)
      const upTo5Hz = real.frequency.filter((f) => f <= 5).length
      return {
        roof,
        fit,
        error,
        gain: [real.frequency, real.gain, model.gain].map((x) => x.slice(0, upTo5Hz)) as uPlot.AlignedData,
        motion: [measured.map((_, i) => i / RATE), measured, measured.map((_, i) => predicted[i - shiftSamples] ?? null)] as uPlot.AlignedData,
      }
    }),
  )
  return (
    <section>
      <h2>Palo Alto VA Hospital: model against the real roof</h2>
      {plots.map((p) => (
        <div key={p.roof}>
          <h3>
            Record {p.roof}: fitted {p.fit.f1} Hz, {(p.fit.damping * 100).toFixed(1)}% damping
          </h3>
          <Plot title="Roof gain over basement" xLabel="Frequency (Hz)" yLabel="Gain" lines={LINES} data={p.gain} />
          <Plot title="Roof motion" yLabel="Acceleration (m/s²)" lines={LINES} data={p.motion} />
          <p>
            Correlation {p.error.correlation.toFixed(2)}, RMS error {(p.error.rmsError * 100).toFixed(0)}%, peak {p.error.peakPredictedG} g
            predicted, {p.error.peakMeasuredG} g measured.
          </p>
        </div>
      ))}
    </section>
  )
}
