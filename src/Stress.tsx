import { useEffect, useState } from 'react'
import { wantsMotion } from './playback.ts'
import { MaterialSelect } from './MaterialSelect.tsx'
import { NAMES, percent, place, type Settings } from './settings.ts'
import { MATERIALS } from './sim/config.ts'
import { strengthToReach } from './sim/simulate.ts'
import { driftColor } from './stage.ts'
import { waiting, type useWorker } from './useWorker.ts'
import type { Option } from './worker.ts'

export const LEVEL_NAMES = ['light damage', 'serious damage', 'severe damage']
const TARGET = 1 // the test stops at serious damage
const MOST = 10 // times the recording; past this a linear model says nothing useful
const STEPS = 30
const STEP_MS = 90

interface Props {
  settings: Settings
  change: (part: Partial<Settings>) => void
  comparison: ReturnType<typeof useWorker<'compare'>>
}

export function Stress({ settings, change, comparison: { result, busy, failed } }: Props) {
  const { record, material, scale } = settings
  const [option, setOption] = useState<Option>('none')
  const [step, setStep] = useState(0) // 0 = not started, STEPS = finished
  const { levels, label } = MATERIALS[material]

  // A new building or recording starts the test again
  useEffect(() => setStep(0), [settings, option])
  useEffect(() => {
    if (step === 0 || step === STEPS) return
    const next = setTimeout(() => setStep(step + 1), STEP_MS)
    return () => clearTimeout(next)
  }, [step])

  const at1x = result?.find((r) => r.option === option)!.peakDrift.map((d) => d / scale)
  const first = at1x && strengthToReach(levels[TARGET], at1x)
  const strength = first ? (Math.min(first.scale, MOST) * step) / STEPS : 0
  const end = levels[2] * 1.05
  const times = (x: number) => (x > MOST ? `Over ${MOST}×` : `${x.toFixed(1)}×`)

  return (
    <section id="stress">
      <h2>Stress test</h2>
      <p className="lead">Turn the shaking up until a story reaches serious damage. Which story gets there first?</p>
      <div className="fields">
        <MaterialSelect material={material} change={change} />
        <label>
          Building
          <select value={option} onChange={(e) => setOption(e.target.value as Option)}>
            {Object.entries(NAMES).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!at1x || !first ? (
        <p>{waiting(failed)}</p>
      ) : (
        // While busy, the old drifts don't belong to the new settings, so the numbers are hidden
        <div className={busy ? 'stale' : ''}>
          <div className="actions">
            <button type="button" disabled={step > 0 && step < STEPS} onClick={() => setStep(wantsMotion() ? 1 : STEPS)}>
              {step === STEPS ? 'Run it again' : 'Run the stress test'}
            </button>
            <p className="strength">
              <strong>{strength.toFixed(1)}×</strong> the {place(record)} recording, peak {(record.pga_g * strength).toFixed(2)} g
            </p>
          </div>
          <div className="climb marks" aria-hidden="true">
            <span>
              {levels.map((l, i) => (
                <i key={l} style={{ left: `${(l / end) * 100}%` }}>
                  {LEVEL_NAMES[i].split(' ')[0]}
                </i>
              ))}
            </span>
          </div>
          <ol className="climb">
            {at1x
              .map((d, i) => (
                <li key={i}>
                  <span>Story {i + 1}</span>
                  <span className="track" aria-hidden="true">
                    <span className="bar" style={{ transform: `scaleX(${Math.min(1, (d * strength) / end)})`, background: driftColor(d * strength, levels[TARGET]) }} />
                    {levels.map((l) => (
                      <i key={l} style={{ left: `${(l / end) * 100}%` }} />
                    ))}
                  </span>
                  <strong>{percent(d * strength)}</strong>
                </li>
              ))
              .reverse()}
          </ol>
          <p className="note">
            The marks are at {levels.map((l) => percent(l, 1)).join(', ')} drift: {LEVEL_NAMES.join(', ')}.
          </p>
          <p className="result" role="status">
            {step === STEPS &&
              (first.scale > MOST
                ? `No story reached ${percent(levels[TARGET], 1)} drift, even at ${MOST} times the recording.`
                : `Story ${first.story} got there first: ${percent(levels[TARGET], 1)} drift at ${first.scale.toFixed(1)} times the recording.`)}
          </p>
          <div className="scroll" tabIndex={0} role="group" aria-label="Table of stress test results">
            <table>
              <caption>How many times stronger the recording must be, {label.toLowerCase()}</caption>
              <thead>
                <tr>
                  <th scope="col">Building</th>
                  {levels.map((l, i) => (
                    <th key={l} scope="col">
                      {percent(l, 1)} drift, {LEVEL_NAMES[i]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result!.map((r) => {
                  const reach = levels.map((l) => strengthToReach(l, r.peakDrift))
                  return (
                    <tr key={r.option}>
                      <th scope="row">{NAMES[r.option]}</th>
                      {reach.map((x, i) => (
                        <td key={i}>{times(x.scale * scale)}</td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <div className="limits">
        <p>
          <strong>These are not breaking points.</strong>{' '}
          {material === 'standard'
            ? 'For the standard model the three marks are only illustrative guides. Pick a material to use published values.'
            : 'The three marks are the drifts FEMA lists as typical for this material at its Immediate Occupancy, Life Safety and Collapse Prevention levels. FEMA says not to use them to judge a real building.'}{' '}
          (<a href="https://www.nehrp.gov/pdf/fema356.pdf">FEMA 356, table C1-3</a>)
        </p>
        <p>
          <strong>Read high numbers loosely.</strong> This model is linear, so twice the shaking gives exactly twice the drift. A real building starts
          to crack or bend for good on the way up, and then it behaves differently.
        </p>
        <p>
          <strong>Don’t rank the materials.</strong> Published formulas for a wood building’s natural period differ by a factor of three. That is enough
          to change which material drifts least. Compare the fixes within one material instead.
        </p>
      </div>
    </section>
  )
}
