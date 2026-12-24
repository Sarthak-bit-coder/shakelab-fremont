import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type uPlot from 'uplot'
import { Plot, type Line } from './Plot.tsx'
import { buildModel, materialBuilding, modes, type Fix } from './sim/building.ts'
import { MaterialSelect } from './MaterialSelect.tsx'
import { usePlayback, wantsMotion } from './playback.ts'
import { runBuilding, sceneAt } from './run.ts'
import { percent, place, RETROFIT, strength, type Settings } from './settings.ts'
import { FIXES as FIX_DEFAULTS, MATERIALS } from './sim/config.ts'
import { peak, type GroundRecord } from './sim/simulate.ts'
import { drawStage, driftColor, STAGE } from './stage.ts'

const FIXES: { value: Fix; label: string }[] = [
  { value: 'none', label: 'No fix' },
  { value: 'retrofit', label: 'Stronger first floor' },
  { value: 'tmd', label: 'Roof damper' },
  { value: 'isolation', label: 'Base isolation' },
]
const GROUND_LINE: Line[] = [{ label: 'Ground', stroke: '#12303a' }]
const STORY_LINES: Line[] = [
  { label: 'Story 1', stroke: '#12303a', width: 2.5 },
  { label: 'Story 2', stroke: '#257de0', dash: [8, 4] },
  { label: 'Story 3', stroke: '#9a6b00', dash: [3, 3] },
  { label: 'Story 4', stroke: '#008a5e', dash: [10, 3, 3, 3] },
  { label: 'Story 5', stroke: '#6a4ce2', dash: [5, 2] },
  { label: 'Story 6', stroke: '#b03a86', dash: [1, 3] },
]
const LEAD_IN = 3 // s of playback before the strongest drift

interface Props {
  stations: GroundRecord[]
  settings: Settings
  change: (part: Partial<Settings>) => void
}

export function ShakeIt({ stations, settings, change }: Props) {
  const { record, scale, material, stories, softFactor } = settings
  const { levels } = MATERIALS[material]
  const gaugeMax = levels[2] * 1.2
  const guides = useMemo(() => levels.map((l) => l * 100), [levels])
  const places = useMemo(() => [...new Set(stations.map((r) => r.name))], [stations])
  const [soft, setSoft] = useState(false)
  const [fix, setFix] = useState<Fix>('none')
  const [playing, setPlaying] = useState(wantsMotion)

  const run = useMemo(() => {
    const building = materialBuilding(material, { stories, softFactor: soft ? softFactor : 1, fix })
    const r = runBuilding(building, record, scale)
    const time = r.ground.map((_, n) => n * r.dt)
    return {
      ...r,
      period: (2 * Math.PI) / modes(buildModel(building))[0].omega,
      groundData: [time, r.ground] as uPlot.AlignedData,
      driftData: [time, ...r.drift.map((d) => d.map((x) => x * 100))] as uPlot.AlignedData,
    }
  }, [record, scale, material, stories, soft, softFactor, fix])
  const storyLines = useMemo(() => STORY_LINES.slice(0, stories), [stories])

  const canvas = useRef<HTMLCanvasElement>(null)
  const gauges = useRef<HTMLOListElement>(null)
  const slider = useRef<HTMLInputElement>(null)
  const clock = useRef<HTMLOutputElement>(null)
  const zoom = useRef<HTMLSpanElement>(null)
  const time = useRef(0)
  const markers = useRef<Record<string, (t: number) => void>>({})
  const onGround = useCallback((move: (t: number) => void) => void (markers.current.ground = move), [])
  const onDrift = useCallback((move: (t: number) => void) => void (markers.current.drift = move), [])

  // Runs 60 times a second, so it writes to the page directly instead of through React state
  const show = useCallback(
    (t: number) => {
      time.current = t
      const scene = sceneAt(run, t, levels[1])
      const { peakDrift } = scene
      const times = drawStage(canvas.current!, scene)
      zoom.current!.textContent = `${times}×`
      peakDrift.forEach((d, i) => {
        const row = gauges.current!.children[peakDrift.length - 1 - i] as HTMLElement
        row.querySelector('.value')!.textContent = percent(d)
        const bar = row.querySelector<HTMLElement>('.bar')!
        bar.style.transform = `scaleX(${Math.min(1, d / gaugeMax)})`
        bar.style.background = driftColor(d, levels[1])
      })
      slider.current!.value = String(t)
      clock.current!.textContent = `${t.toFixed(1)} s`
      for (const move of Object.values(markers.current)) move(t)
    },
    [run, gaugeMax, levels],
  )

  // New settings: play into the strongest shaking, or show that moment if paused.
  // `playing` is not a dependency on purpose: pausing must not move the clock.
  useEffect(() => {
    show(playing ? Math.max(0, run.strongest - LEAD_IN) : run.strongest)
    const resize = new ResizeObserver(() => show(time.current))
    resize.observe(canvas.current!)
    return () => resize.disconnect()
  }, [run, show])

  usePlayback(canvas, playing, time, [0, run.duration], show)

  const stiffness = !soft
    ? 'normal'
    : fix === 'retrofit' && softFactor < FIX_DEFAULTS.retrofitSoftFactor
      ? `${percent(softFactor, 0)}, raised to ${RETROFIT}`
      : `${percent(softFactor, 0)} of normal`
  const travel =
    fix === 'isolation'
      ? ` The base slides up to ${(peak(run.isolatorDisplacement) * 100).toFixed(1)} cm, so it needs that much clear space around it.`
      : fix === 'tmd'
        ? ` The damper travels up to ${(peak(run.damperStroke) * 100).toFixed(1)} cm across the roof.`
        : ''

  return (
    <section id="shake">
      <h2>Shake it</h2>
      <p className="lead">Switch on “Soft first story” and watch the drift pile into the first floor. Then try a fix.</p>
      <div className="bench">
        <div className="view">
          <p className="ruler-label">Roof sway (cm)</p>
          <div className="stage">
            <canvas
              ref={canvas}
              role="img"
              aria-label="Side view of the model building swaying. The story readings beside it give the same information as numbers."
            />
            <ol
              ref={gauges}
              className="gauges"
              style={{ paddingTop: STAGE.top, paddingBottom: STAGE.bottom }}
              aria-label="Peak drift so far, top story first"
            >
              {Array.from({ length: stories }, (_, i) => stories - i).map((story) => (
                <li key={story}>
                  <span className="name">Story {story}</span>
                  <span className="value" />
                  <span className="track" aria-hidden="true">
                    <span className="bar" />
                    {levels.map((g) => (
                      <i key={g} style={{ left: `${(g / gaugeMax) * 100}%` }} />
                    ))}
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="transport">
            <button type="button" onClick={() => setPlaying((p) => !p)}>
              {playing ? 'Pause' : 'Play'}
            </button>
            <input
              ref={slider}
              type="range"
              min={0}
              max={run.duration}
              step={0.1}
              aria-label="Time in the record, seconds"
              onChange={(e) => show(Number(e.target.value))}
            />
            <output ref={clock} aria-live="off" />
          </div>
          <p className="note">
            Sway is drawn <span ref={zoom} /> larger than life, as seen from the moving ground. The ruler shows true centimeters.
          </p>
        </div>

        <form className="controls" onSubmit={(e) => e.preventDefault()}>
          <label className="switch">
            <input type="checkbox" checked={soft} onChange={(e) => setSoft(e.target.checked)} />
            <span>
              Soft first story
              <small>Open parking instead of walls</small>
            </span>
          </label>
          <label>
            <span>
              First-floor stiffness <output>{stiffness}</output>
            </span>
            <input
              type="range"
              min={0.1}
              max={0.9}
              step={0.05}
              value={softFactor}
              disabled={!soft}
              onChange={(e) => change({ softFactor: Number(e.target.value) })}
            />
          </label>
          <fieldset>
            <legend>Fix</legend>
            {FIXES.map((f) => (
              <label key={f.value}>
                <input type="radio" name="fix" checked={fix === f.value} onChange={() => setFix(f.value)} />
                {f.label}
              </label>
            ))}
            {fix === 'retrofit' && (!soft || softFactor >= FIX_DEFAULTS.retrofitSoftFactor) && (
              <small role="status">
                {soft ? `The first floor is already at ${RETROFIT} or more, so this changes nothing.` : 'Nothing to fix yet. Switch on “Soft first story” first.'}
              </small>
            )}
          </fieldset>
          <MaterialSelect material={material} change={change} />
          <label>
            <span>
              Stories <output>{stories}</output>
            </span>
            <input type="range" min={1} max={6} value={stories} onChange={(e) => change({ stories: Number(e.target.value) })} />
          </label>
          <label>
            <span>Recorded shaking</span>
            <select value={record.id} onChange={(e) => change({ record: stations.find((r) => r.id === e.target.value)! })}>
              {places.map((name) => (
                <optgroup key={name} label={name}>
                  {stations
                    .filter((r) => r.name === name)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {place(r)}, {r.component_deg}° direction, peak {r.pga_g} g
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label>
            <span>
              Shaking strength <output>{scale}×</output>
            </span>
            <input type="range" min={1} max={3} step={0.25} value={scale} onChange={(e) => change({ scale: Number(e.target.value) })} />
            <small>
              Loma Prieta {place(record)} record, {strength(scale)}
            </small>
          </label>
        </form>
      </div>

      <p className="result" aria-live="polite">
        Over the whole record, story 1 drifts up to <strong>{percent(run.peakDrift[0])}</strong> of its height
        {stories > 1 && (
          <>
            {' '}
            and story 2 up to <strong>{percent(run.peakDrift[1])}</strong>
          </>
        )}
        . The roof reaches {(peak(run.roofAcceleration) / 9.81).toFixed(2)} g, the base carries{' '}
        {Math.round(peak(run.baseShear) / 1000)} kN, and the building’s natural period is {run.period.toFixed(2)} s.{travel}
      </p>

      <Plot title="Ground motion" yLabel="Acceleration (m/s²)" lines={GROUND_LINE} data={run.groundData} height={150} minRange={2} onMarker={onGround} />
      <Plot
        title="Drift of each story"
        yLabel="Drift (%)"
        lines={storyLines}
        data={run.driftData}
        height={230}
        minRange={1.2}
        guides={guides}
        onMarker={onDrift}
      />

      <div className="limits">
        <p>
          <strong>Drift</strong> is how far a story’s ceiling moves sideways compared with its floor, divided by the story’s height. The marks at{' '}
          {levels.map((l) => percent(l, 1)).join(', ')} are {material === 'standard' ? 'illustrative guides to' : 'FEMA’s typical drifts for'} light,
          serious and severe damage, not code limits.
        </p>
        <p>
          <strong>This model is linear.</strong> Real buildings crack and yield, and this one can’t. It shows how much drift the shaking demands,
          not whether a building would survive.
        </p>
        <p>
          <strong>A stronger setting is not a forecast.</strong> It multiplies the 1989 record. A Hayward Fault earthquake would be much closer to
          Fremont, so its shaking would likely be stronger than this record.
        </p>
      </div>
    </section>
  )
}
