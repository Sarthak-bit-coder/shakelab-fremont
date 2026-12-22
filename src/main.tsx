import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import uPlot from 'uplot'
import 'uplot/dist/uPlot.min.css'
import { DEFAULTS } from './sim/config.ts'
import { simulate, type GroundRecord } from './sim/simulate.ts'
import { transferFunction } from './sim/spectral.ts'
import { predictRoof, RATE, SEGMENT } from './sim/validation.ts'
import validation from '../results/validation.json'

const STROKES = [
  { stroke: '#b3261e', width: 2 },
  { stroke: '#1f5fa8', width: 1.5, dash: [8, 4] },
  { stroke: '#222', width: 1.5, dash: [2, 3] },
]

interface PlotProps {
  title: string
  xLabel?: string
  yLabel: string
  labels: string[]
  data: uPlot.AlignedData
}

function Plot({ title, xLabel = 'Time (s)', yLabel, labels, data }: PlotProps) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const plot = new uPlot(
      {
        title,
        width: ref.current!.clientWidth,
        height: 280,
        scales: { x: { time: false } },
        axes: [{ label: xLabel }, { label: yLabel, size: 70 }],
        series: [{ label: xLabel }, ...labels.map((label, i) => ({ label, ...STROKES[i] }))],
      },
      data,
      ref.current!,
    )
    return () => plot.destroy()
  }, [title, xLabel, yLabel, labels, data])
  return <div ref={ref} />
}

function App({ record }: { record: GroundRecord }) {
  const [{ time, result, stories }] = useState(() => {
    const result = simulate({ ...DEFAULTS, fix: 'none' }, record)
    return {
      result,
      time: result.ground.map((_, i) => i * result.dt),
      stories: result.drift.map((_, i) => `Story ${i + 1}`),
    }
  })
  const [plots] = useState(() => ({
    ground: [time, result.ground] as uPlot.AlignedData,
    drift: [time, ...result.drift.map((d) => d.map((x) => x * 100))] as uPlot.AlignedData,
    groundLabel: ['Ground'],
  }))
  return (
    <main style={{ maxWidth: 960, margin: '0 auto', padding: 16, fontFamily: 'system-ui' }}>
      <h1>ShakeLab Fremont: Milestone 1 check</h1>
      <p>
        {record.name}, {record.component_deg}°, 1989 Loma Prieta. Three stories, first-story stiffness ×{' '}
        {DEFAULTS.softFactor}. Linear model: it shows drift demand, not collapse.
      </p>
      <Plot title="Ground motion" yLabel="Acceleration (m/s²)" labels={plots.groundLabel} data={plots.ground} />
      <Plot title="Story drift" yLabel="Drift ratio (%)" labels={stories} data={plots.drift} />
      <p>Peak drift: {result.peakDrift.map((d, i) => `story ${i + 1} ${(d * 100).toFixed(2)}%`).join(', ')}</p>
    </main>
  )
}

const MEASURED_PREDICTED = ['Measured', 'Predicted']

function Validation({ records }: { records: GroundRecord[] }) {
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
    <section style={{ maxWidth: 960, margin: '0 auto', padding: 16, fontFamily: 'system-ui' }}>
      <h2>Palo Alto VA Hospital: model against the real roof</h2>
      {plots.map((p) => (
        <div key={p.roof}>
          <h3>
            Record {p.roof}: fitted {p.fit.f1} Hz, {(p.fit.damping * 100).toFixed(1)}% damping
          </h3>
          <Plot title="Roof gain over basement" xLabel="Frequency (Hz)" yLabel="Gain" labels={MEASURED_PREDICTED} data={p.gain} />
          <Plot title="Roof motion" yLabel="Acceleration (m/s²)" labels={MEASURED_PREDICTED} data={p.motion} />
          <p>
            Correlation {p.error.correlation.toFixed(2)}, RMS error {(p.error.rmsError * 100).toFixed(0)}%, peak {p.error.peakPredictedG} g
            predicted, {p.error.peakMeasuredG} g measured.
          </p>
        </div>
      ))}
    </section>
  )
}

const root = createRoot(document.getElementById('root')!)
try {
  const response = await fetch(`${import.meta.env.BASE_URL}data/loma-prieta-1989.json`)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const { records } = (await response.json()) as { records: GroundRecord[] }
  root.render(
    <>
      <App record={records.find((r) => r.id === '2261c')!} />
      <Validation records={records} />
    </>,
  )
} catch (error) {
  root.render(<p role="alert">Could not load the earthquake records: {String(error)}</p>)
}
