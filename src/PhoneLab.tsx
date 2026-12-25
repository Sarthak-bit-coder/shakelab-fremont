import { useMemo, useRef, useState } from 'react'
import type uPlot from 'uplot'
import { Plot, type Line } from './Plot.tsx'
import { percent } from './settings.ts'
import { MODEL_MATERIALS, type ModelMaterial } from './sim/config.ts'
import { analyzeTap, columnStiffness, parseCsv, predictFrequency, pullStiffness, storyStiffness, testSignal, type Sample, type TapResult } from './sim/phone.ts'
import { trialsCsv, type Kind, type Trial } from './trials.ts'

const SECONDS = 10
const MOST_BYTES = 5e6 // a 10-minute recording. Much bigger files freeze the page
const LINE: Line[] = [{ label: 'Acceleration (m/s²)', stroke: '#12303a' }]
const SPECTRUM: Line[] = [{ label: 'Strength (1 = strongest)', stroke: '#12303a' }]
const PHONE_LIMIT = 24 // Hz, at 60 readings a second and 2.5 readings per swing
const TEST = { frequencyHz: 4.7, damping: 0.03 }
interface Reading extends TapResult {
  test: boolean
}
const FIELDS = [
  ['lower', 'Lower floor mass (g)'],
  ['upper', 'Top floor mass, with the phone (g)'],
  ['weight', 'Hanging weight in the pull test (g)'],
  ['regular', 'Regular model: top moved (mm)'],
  ['soft', 'Soft model: top moved (mm)'],
] as const

const COLUMNS = [
  ['columns', 'Columns on each story'],
  ['width', 'Column width (mm)'],
  ['thickness', 'Column thickness, the way it sways (mm)'],
  ['height', 'Story height between floors (mm)'],
  ['softColumns', 'Soft model: columns on the first story'],
] as const

// iPhones ask for permission first; other browsers don't have this function
const Motion = globalThis.DeviceMotionEvent as (typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> }) | undefined

export function PhoneLab() {
  const [measured, setMeasured] = useState<Record<string, string>>({})
  const [modelMaterial, setModelMaterial] = useState<ModelMaterial>('birch')
  const [kind, setKind] = useState<Kind>('regular')
  const [trials, setTrials] = useState<Trial[]>([])
  const [reading, setReading] = useState<Reading | null>(null)
  const [left, setLeft] = useState(0) // s of recording left
  const [problem, setProblem] = useState('')
  const [copied, setCopied] = useState<{ trials: Trial[]; message: string }>()
  const file = useRef<HTMLInputElement>(null)

  const analyze = (samples: Sample[], test: boolean) => {
    try {
      const result = analyzeTap(samples)
      setReading({ ...result, test })
      setProblem('')
      if (!test) setTrials((t) => [...t, { kind, frequencyHz: result.frequencyHz, damping: result.damping, sampleRateHz: result.sampleRateHz }])
    } catch (error) {
      setReading(null)
      setProblem((error as Error).message)
    }
  }

  const record = async () => {
    setProblem('')
    if (!window.isSecureContext || !Motion) return setProblem('This browser can’t read a motion sensor. Open the site on a phone, or upload a CSV recording.')
    try {
      // Must be the first thing awaited, or an iPhone no longer counts it as part of the click
      if (Motion.requestPermission && (await Motion.requestPermission()) !== 'granted')
        return setProblem('Motion access is off. Allow it when your phone asks, or upload a CSV recording.')
    } catch {
      return setProblem('Your phone didn’t allow motion access. Reload the page and try again, or upload a CSV recording.')
    }
    const samples: Sample[] = []
    const listen = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity
      if (a?.x != null && a.y != null && a.z != null) samples.push([e.timeStamp / 1000, a.x, a.y, a.z])
    }
    window.addEventListener('devicemotion', listen)
    let seconds = SECONDS
    setLeft(seconds)
    const clock = setInterval(() => {
      seconds--
      const silent = seconds === SECONDS - 2 && samples.length === 0
      setLeft(silent ? 0 : seconds)
      if (seconds > 0 && !silent) return
      clearInterval(clock)
      window.removeEventListener('devicemotion', listen)
      if (silent) setProblem('No motion readings arrived. This device may not have a sensor. Use a phone, or upload a CSV recording.')
      else analyze(samples, false)
    }, 1000)
  }

  const upload = async (chosen: File | undefined) => {
    if (!chosen) return
    try {
      if (chosen.size > MOST_BYTES) throw new Error('This file is over 5 MB. Cut it down to the few seconds around the tap and try again.')
      analyze(parseCsv(await chosen.text()), false)
    } catch (error) {
      setReading(null)
      setProblem((error as Error).message)
    }
    file.current!.value = '' // lets the same file be chosen again
  }

  const number = (key: string) => (Number(measured[key]) > 0 ? Number(measured[key]) : null)
  const predict = (model: Kind): number | null => {
    const [lower, upper, weight, regular, soft] = FIELDS.map(([key]) => number(key))
    if (!lower || !upper || !weight || !regular || (model === 'soft' && !soft)) return null
    try {
      const top = pullStiffness(weight, regular)
      return predictFrequency([lower, upper], storyStiffness(top, model === 'soft' ? pullStiffness(weight, soft!) : undefined))
    } catch {
      return null
    }
  }
  const predicted = { regular: predict('regular'), soft: predict('soft') }
  const design = (model: Kind): number | null => {
    const [lower, upper] = [number('lower'), number('upper')]
    const [columns, width, thickness, height, softColumns] = COLUMNS.map(([key]) => number(key))
    const first = model === 'soft' ? softColumns : columns
    if (!lower || !upper || !columns || !width || !thickness || !height || !first) return null
    const story = (n: number) => columnStiffness(MODEL_MATERIALS[modelMaterial].E, n, width, thickness, height)
    return predictFrequency([lower, upper], [story(first), story(columns)])
  }
  const designed = { regular: design('regular'), soft: design('soft') }
  const fastest = Math.max(...Object.values(predicted).map((f) => f ?? 0), ...Object.values(designed).map((f) => f ?? 0))
  const [regularMm, softMm] = [number('regular'), number('soft')]

  const copy = async () => {
    let message = `Copied ${trials.length} ${trials.length === 1 ? 'trial' : 'trials'}.`
    try {
      await navigator.clipboard.writeText(trialsCsv(trials, predicted, measured))
    } catch {
      message = 'Your browser didn’t allow copying. Take a screenshot of the table instead.'
    }
    setCopied({ trials, message })
  }

  return (
    <section id="phone">
      <h2>Phone Lab</h2>
      <p className="lead">Build a small model, tape a phone to it, and test our math yourself.</p>
      <ol className="prose">
        <li>Build a two-story frame about 15 to 20 cm tall, with four equal columns on each story. Build a second one with a weaker first story.</li>
        <li>Weigh each floor. Weigh the top floor with the phone on it.</li>
        <li>Clamp the base. Pull the top floor sideways with a hanging weight on a string, and measure how far it moves.</li>
        <li>Tape the phone flat on the top floor, start a recording, and tap the top floor once.</li>
      </ol>

      <h3>Your measurements</h3>
      <div className="fields">
        {FIELDS.map(([key, label]) => (
          <Field key={key} label={label} value={measured[key]} change={(v) => setMeasured((m) => ({ ...m, [key]: v }))} />
        ))}
      </div>
      <p aria-live="polite">
        {predicted.regular ? (
          <>
            Predicted frequency: regular model <strong>{predicted.regular.toFixed(2)} Hz</strong>
            {predicted.soft && (
              <>
                , soft model <strong>{predicted.soft.toFixed(2)} Hz</strong>
              </>
            )}
            .
          </>
        ) : (
          'Fill in the first four numbers to get a prediction. Add the last one for the soft model.'
        )}{' '}
        {regularMm && softMm && softMm <= regularMm
          ? 'The soft model should move farther than the regular one under the same weight. Check both pull tests.'
          : ''}
      </p>

      <details>
        <summary>Not built yet? Predict it from the material</summary>
        <p>Pick what your columns are made of and give their size. This works before you build, once you know the floor masses above.</p>
        <div className="fields">
          <label>
            Column material
            <select value={modelMaterial} onChange={(e) => setModelMaterial(e.target.value as ModelMaterial)}>
              {Object.entries(MODEL_MATERIALS).map(([key, m]) => (
                <option key={key} value={key}>
                  {m.label}, {(m.E / 1e9).toFixed(1)} GPa
                </option>
              ))}
            </select>
          </label>
          {COLUMNS.map(([key, label]) => (
            <Field key={key} label={label} value={measured[key]} change={(v) => setMeasured((m) => ({ ...m, [key]: v }))} />
          ))}
        </div>
        <p aria-live="polite">
          {designed.regular ? (
            <>
              From the material: regular model <strong>{designed.regular.toFixed(2)} Hz</strong>
              {designed.soft && (
                <>
                  , soft model <strong>{designed.soft.toFixed(2)} Hz</strong>
                </>
              )}
              . Expect your real model to be slower, because glued joints turn a little and this assumes they don’t. The pull test includes that, so the
              trials below use it.
            </>
          ) : (
            'Fill in both floor masses and the column sizes to get a prediction.'
          )}
        </p>
      </details>

      <h3>Record a tap</h3>
      <fieldset className="row">
        <legend>Which model is it?</legend>
        {(['regular', 'soft'] as const).map((k) => (
          <label key={k}>
            <input type="radio" name="model" checked={kind === k} disabled={left > 0} onChange={() => setKind(k)} />
            {k === 'regular' ? 'Regular' : 'Soft first story'}
          </label>
        ))}
      </fieldset>
      <div className="actions">
        <button type="button" disabled={left > 0} onClick={record}>
          Record for {SECONDS} seconds
        </button>
        <button type="button" className="quiet" disabled={left > 0} onClick={() => file.current!.click()}>
          Upload a CSV
        </button>
        <input ref={file} type="file" accept=".csv,.txt,text/csv" hidden onChange={(e) => upload(e.target.files?.[0])} />
        <button type="button" className="quiet" disabled={left > 0} onClick={() => analyze(testSignal(TEST.frequencyHz, TEST.damping), true)}>
          Try a made-up signal
        </button>
      </div>
      {fastest > PHONE_LIMIT && (
        <p className="notice">
          Your prediction reaches {fastest.toFixed(0)} Hz. Many phones take about 60 readings a second in a browser, which can follow only up to{' '}
          {PHONE_LIMIT} Hz. A faster sway can look like a slower one, so use taller or thinner columns.
        </p>
      )}
      <p className="note">
        A CSV needs four columns: time, x, y, z. Your recordings stay on this device and are never uploaded. Reloading the page clears them.
      </p>
      <p role="status">{left > 0 && `Recording. Tap the model once, then keep still. ${left} s left.`}</p>
      {problem && (
        <p role="alert" className="notice">
          {problem}
        </p>
      )}
      {reading && (
        <>
          <p className="result" aria-live="polite">
            {reading.test && (
              <>
                This signal is made up, with a frequency of {TEST.frequencyHz} Hz and {percent(TEST.damping, 1)} damping. We found:{' '}
              </>
            )}
            <strong>{reading.frequencyHz.toFixed(2)} Hz</strong> with <strong>{percent(reading.damping, 1)}</strong> damping, from {reading.cycles} swings.
          </p>
          <p className="note">
            This recording has {reading.sampleRateHz.toFixed(0)} readings a second, so it can follow a sway of up to {reading.highestHz.toFixed(0)} Hz.
          </p>
          <ReadingPlots reading={reading} />
        </>
      )}

      <h3>Your trials</h3>
      {trials.length === 0 ? (
        <p>No trials yet. Record a tap or upload a CSV to add the first one. Aim for five with each model.</p>
      ) : (
        <>
          <div className="scroll" tabIndex={0} role="group" aria-label="Table of your trials">
            <table>
              <thead>
                <tr>
                  <th scope="col">Trial</th>
                  <th scope="col">Measured</th>
                  <th scope="col">Predicted</th>
                  <th scope="col">Prediction is off by</th>
                  <th scope="col">Damping</th>
                  <th scope="col">
                    <span className="hidden">Remove</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {trials.map((t, i) => {
                  const p = predicted[t.kind]
                  return (
                    <tr key={i}>
                      <th scope="row">
                        {i + 1}, {t.kind}
                      </th>
                      <td>{t.frequencyHz.toFixed(2)} Hz</td>
                      <td>{p ? `${p.toFixed(2)} Hz` : 'Needs measurements'}</td>
                      <td>{p ? `${p >= t.frequencyHz ? '+' : '−'}${percent(Math.abs(p / t.frequencyHz - 1), 0)}` : ''}</td>
                      <td>{percent(t.damping, 1)}</td>
                      <td>
                        <button type="button" className="quiet" aria-label={`Remove trial ${i + 1}`} onClick={() => setTrials((all) => all.filter((_, j) => j !== i))}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="actions">
            <button type="button" className="quiet" onClick={copy}>
              Copy results as CSV
            </button>
            <p role="status">{copied?.trials === trials && copied.message}</p>
          </div>
        </>
      )}
      <p>
        The prediction uses the same solver as the building. It counts each floor as one weight and each story as one spring, so column weight and
        loose joints will make it differ from your model.
      </p>
    </section>
  )
}

function Field({ label, value = '', change }: { label: string; value?: string; change: (value: string) => void }) {
  return (
    <label>
      {label}
      <input type="number" inputMode="decimal" min="0" step="any" value={value} onChange={(e) => change(e.target.value)} />
    </label>
  )
}

function ReadingPlots({ reading }: { reading: Reading }) {
  const ring = useMemo(() => [reading.time, reading.motion] as uPlot.AlignedData, [reading])
  const spectrum = useMemo(() => [reading.spectrum.frequency, reading.spectrum.size] as uPlot.AlignedData, [reading])
  return (
    <div className="two">
      <Plot title="After the tap" yLabel="Acceleration (m/s²)" lines={LINE} data={ring} />
      <Plot title="Which frequencies are in it" xLabel="Frequency (Hz)" yLabel="Strength" lines={SPECTRUM} data={spectrum} />
    </div>
  )
}
