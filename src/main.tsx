import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import uPlot from 'uplot'
import 'uplot/dist/uPlot.min.css'
import { DEFAULTS } from './sim/config.ts'
import { simulate, type GroundRecord } from './sim/simulate.ts'

const STROKES = [
  { stroke: '#b3261e', width: 2 },
  { stroke: '#1f5fa8', width: 1.5, dash: [8, 4] },
  { stroke: '#222', width: 1.5, dash: [2, 3] },
]

function Plot({ title, yLabel, labels, data }: { title: string; yLabel: string; labels: string[]; data: uPlot.AlignedData }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const plot = new uPlot(
      {
        title,
        width: ref.current!.clientWidth,
        height: 280,
        scales: { x: { time: false } },
        axes: [{ label: 'Time (s)' }, { label: yLabel, size: 70 }],
        series: [{ label: 'Time (s)' }, ...labels.map((label, i) => ({ label, ...STROKES[i] }))],
      },
      data,
      ref.current!,
    )
    return () => plot.destroy()
  }, [title, yLabel, labels, data])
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

const root = createRoot(document.getElementById('root')!)
try {
  const response = await fetch(`${import.meta.env.BASE_URL}data/loma-prieta-1989.json`)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const { records } = (await response.json()) as { records: GroundRecord[] }
  root.render(<App record={records.find((r) => r.id === '2261c')!} />)
} catch (error) {
  root.render(<p role="alert">Could not load the earthquake records: {String(error)}</p>)
}
