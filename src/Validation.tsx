import { useMemo, useState } from 'react'
import type uPlot from 'uplot'
import validation from '../results/validation.json'
import { Plot, type Line } from './Plot.tsx'
import { percent } from './settings.ts'
import type { GroundRecord } from './sim/simulate.ts'
import { RATE } from './sim/validation.ts'
import { useWorker, waiting } from './useWorker.ts'

const LINES: Line[] = [
  { label: 'Real roof', stroke: '#12303a' },
  { label: 'Model', stroke: '#257de0', dash: [6, 4] },
]
const [START, END] = [5, 20] // s, the strong shaking

export function Validation({ records }: { records: GroundRecord[] }) {
  const [pick, setPick] = useState(0)
  const direction = validation.directions[pick]
  const degrees = (id: string) => records.find((r) => r.id === id)!.component_deg
  const job = useMemo(() => {
    const acc = (id: string) => records.find((r) => r.id === id)!.acc
    return { basement: acc(direction.basement), roof: acc(direction.roof), ...direction.fit }
  }, [records, direction])
  const { result, busy, failed } = useWorker('hospital', job)
  const plots = useMemo(() => {
    if (!result || busy) return null
    const upTo5Hz = result.frequency.filter((f) => f <= 5).length
    const steps = Array.from({ length: (END - START) * RATE + 1 }, (_, i) => START * RATE + i)
    return {
      gain: [result.frequency, result.measuredGain, result.modelGain].map((x) => x.slice(0, upTo5Hz)) as uPlot.AlignedData,
      motion: [
        steps.map((n) => n / RATE),
        steps.map((n) => job.roof[n]),
        steps.map((n) => result.predicted[n - direction.shiftSamples] ?? null),
      ] as uPlot.AlignedData,
      spectrum: [validation.spectrumPeriodsS, direction.measuredSpectrumG, direction.predictedSpectrumG] as uPlot.AlignedData,
    }
  }, [result, busy, job, direction])

  return (
    <section id="check">
      <h2>Is the model right?</h2>
      <p className="lead">It gets the building’s rhythm about right. It underestimates how hard the roof shakes.</p>
      <p>
        Below is a check against a real building. You can also <a href="#phone">test the math yourself in Phone Lab</a>.
      </p>
      <p>
        In 1989, instruments recorded both the basement and the roof of the Palo Alto VA Hospital. We gave our model the basement motion, asked it to
        predict the roof, and compared that with the real roof. The model is a plain 7-story building with equal stories. We chose its natural
        frequency and damping to match how much the real building amplified each frequency.
      </p>
      <div className="scroll" tabIndex={0} role="group" aria-label="Table of how well the model matched the hospital">
        <table>
          <caption>Model against the real roof</caption>
          <thead>
            <tr>
              <th scope="col">Direction</th>
              {validation.directions.map((d) => (
                <th scope="col" key={d.roof}>
                  {degrees(d.roof)}°
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(
              [
                ['Frequency with the most amplification, real building', (d) => `${d.gainPeak.frequencyHz.toFixed(2)} Hz`],
                ['Natural frequency of the fitted model', (d) => `${d.fit.f1.toFixed(2)} Hz`],
                ['Damping of the fitted model', (d) => percent(d.fit.damping, 1)],
                ['Peak roof acceleration, real', (d) => `${d.error.peakMeasuredG.toFixed(2)} g`],
                ['Peak roof acceleration, model', (d) => `${d.error.peakPredictedG.toFixed(2)} g`],
                ['Correlation over time (1 is a perfect match)', (d) => d.error.correlation.toFixed(2)],
                ['Error over time (0% is perfect)', (d) => percent(d.error.rmsError, 0)],
                ['Error if you guess “the roof moves like the basement”', (d) => percent(d.roofEqualsBasementError.rmsError, 0)],
              ] as [string, (d: (typeof validation.directions)[number]) => string][]
            ).map(([name, value]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                {validation.directions.map((d) => (
                  <td key={d.roof}>{value(d)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="limits">
        <p>
          <strong>Where it works.</strong> In the 212° direction the model beats the simple guess clearly and follows the real roof’s timing.
        </p>
        <p>
          <strong>Where it misses.</strong> In the 302° direction it does no better than the simple guess. In both directions its peak is too low. The
          real roof also amplifies motion near 2.2 Hz, and our model has no way to do that. Twisting or uneven stories could be the reason, but we
          haven’t shown that.
        </p>
        <p>
          <strong>What this doesn’t prove.</strong> We used one earthquake both to choose the model’s settings and to test it. A fair test needs a
          second earthquake. The hospital also isn’t a wood-frame apartment building.
        </p>
      </div>

      <fieldset className="row">
        <legend>Show the direction</legend>
        {validation.directions.map((d, i) => (
          <label key={d.roof}>
            <input type="radio" name="direction" checked={pick === i} onChange={() => setPick(i)} />
            {degrees(d.roof)}°
          </label>
        ))}
      </fieldset>
      {plots ? (
        <>
          <Plot title={`Roof motion, seconds ${START} to ${END}`} yLabel="Acceleration (m/s²)" lines={LINES} data={plots.motion} height={240} />
          <div className="two">
            <Plot title="How much the building amplifies each frequency" xLabel="Frequency (Hz)" yLabel="Roof ÷ basement" lines={LINES} data={plots.gain} />
            <Plot title="Response spectrum of the roof motion" xLabel="Natural period (s)" yLabel="Peak acceleration (g)" lines={LINES} data={plots.spectrum} />
          </div>
        </>
      ) : (
        <p>{waiting(failed)}</p>
      )}
    </section>
  )
}
