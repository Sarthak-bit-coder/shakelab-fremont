import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type uPlot from 'uplot'
import { Plot, type Line } from './Plot.tsx'
import { buildModel, modes, type Building, type Fix } from './sim/building.ts'
import { DEFAULTS, DRIFT_GUIDES, FIXES as FIX_DEFAULTS } from './sim/config.ts'
import { peak, simulate, type GroundRecord } from './sim/simulate.ts'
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
  { label: 'Story 2', stroke: '#2f7488', dash: [8, 4] },
  { label: 'Story 3', stroke: '#6b8f2a', dash: [3, 3] },
  { label: 'Story 4', stroke: '#7a5aa0', dash: [10, 3, 3, 3] },
  { label: 'Story 5', stroke: '#4a78c2', dash: [5, 2] },
  { label: 'Story 6', stroke: '#8a6d1f', dash: [1, 3] },
]
const GUIDES_PCT = DRIFT_GUIDES.map((g) => g * 100)
const GAUGE_MAX = 0.03
const LEAD_IN = 3 // s of playback before the strongest drift
const percent = (drift: number) => `${(drift * 100).toFixed(2)}%`
const city = (record: GroundRecord) => record.name.split(',')[0].replace(/ (City Hall|VA Hospital).*/, '')

export function ShakeIt({ records }: { records: GroundRecord[] }) {
  // The VA roof records include that building's own motion, so they can't stand in for the ground.
  const stations = useMemo(() => records.filter((r) => !r.id.startsWith('0853')), [records])
  const [recordId, setRecordId] = useState('2261c')
  const [scale, setScale] = useState(1)
  const [stories, setStories] = useState(DEFAULTS.stories)
  const [soft, setSoft] = useState(false)
  const [softFactor, setSoftFactor] = useState(DEFAULTS.softFactor)
  const [fix, setFix] = useState<Fix>('none')
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const record = stations.find((r) => r.id === recordId)!

  const run = useMemo(() => {
    const building: Building = { ...DEFAULTS, stories, softFactor: soft ? softFactor : 1, fix }
    const r = simulate(building, record, scale)
    // Sway of each floor = base sway plus every story drift below it
    const sway: number[][] = []
    r.drift.forEach((drift, i) =>
      sway.push(drift.map((d, n) => d * building.storyHeight + (i === 0 ? r.isolatorDisplacement[n] : sway[i - 1][n]))),
    )
    const peakSoFar = r.drift.map((drift) => {
      let highest = 0
      return drift.map((d) => (highest = Math.max(highest, Math.abs(d))))
    })
    const worst = r.peakDrift.indexOf(Math.max(...r.peakDrift))
    const strongest = r.drift[worst].findIndex((d) => Math.abs(d) === r.peakDrift[worst]) * r.dt
    const time = r.ground.map((_, n) => n * r.dt)
    return {
      ...r,
      sway,
      peakSoFar,
      strongest,
      duration: time[time.length - 1],
      maxSway: Math.max(...sway.map(peak)),
      period: (2 * Math.PI) / modes(buildModel(building))[0].omega,
      groundData: [time, r.ground] as uPlot.AlignedData,
      driftData: [time, ...r.drift.map((d) => d.map((x) => x * 100))] as uPlot.AlignedData,
    }
  }, [record, scale, stories, soft, softFactor, fix])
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
      const n = Math.min(run.ground.length - 1, Math.round(t / run.dt))
      const peakDrift = run.peakSoFar.map((p) => p[n])
      const floors = run.sway.map((s) => s[n])
      const times = drawStage(canvas.current!, {
        floors,
        base: run.isolatorDisplacement[n],
        damper: fix === 'tmd' ? floors[floors.length - 1] + run.damperStroke[n] : null,
        peakDrift,
        maxSway: run.maxSway,
        soft,
        fix,
      })
      zoom.current!.textContent = `${times}×`
      peakDrift.forEach((d, i) => {
        const row = gauges.current!.children[peakDrift.length - 1 - i] as HTMLElement
        row.querySelector('.value')!.textContent = percent(d)
        const bar = row.querySelector<HTMLElement>('.bar')!
        bar.style.transform = `scaleX(${Math.min(1, d / GAUGE_MAX)})`
        bar.style.background = driftColor(d)
      })
      slider.current!.value = String(t)
      clock.current!.textContent = `${t.toFixed(1)} s`
      for (const move of Object.values(markers.current)) move(t)
    },
    [run, fix, soft],
  )

  // New settings: play into the strongest shaking, or show that moment if paused.
  // `playing` is not a dependency on purpose: pausing must not move the clock.
  useEffect(() => {
    show(playing ? Math.max(0, run.strongest - LEAD_IN) : run.strongest)
    const resize = new ResizeObserver(() => show(time.current))
    resize.observe(canvas.current!)
    return () => resize.disconnect()
  }, [run, show])

  useEffect(() => {
    if (!playing) return
    let last = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      // A hidden tab stops frames; don't jump ahead when it comes back
      const t = time.current + Math.min(0.1, Math.max(0, now - last) / 1000)
      last = now
      show(t > run.duration ? 0 : t)
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [playing, run, show])

  const stiffness = !soft
    ? 'normal'
    : fix === 'retrofit' && softFactor < FIX_DEFAULTS.retrofitSoftFactor
      ? `${Math.round(softFactor * 100)}%, raised to ${FIX_DEFAULTS.retrofitSoftFactor * 100}%`
      : `${Math.round(softFactor * 100)}% of normal`
  const travel =
    fix === 'isolation'
      ? ` The base slides up to ${(peak(run.isolatorDisplacement) * 100).toFixed(1)} cm, so it needs that much clear space around it.`
      : fix === 'tmd'
        ? ` The damper travels up to ${(peak(run.damperStroke) * 100).toFixed(1)} cm across the roof.`
        : ''

  return (
    <section className="shake" aria-labelledby="shake-title">
      <h2 id="shake-title">Shake it</h2>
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
                    {DRIFT_GUIDES.map((g) => (
                      <i key={g} style={{ left: `${(g / GAUGE_MAX) * 100}%` }} />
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
              onChange={(e) => setSoftFactor(Number(e.target.value))}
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
          </fieldset>
          <label>
            <span>
              Stories <output>{stories}</output>
            </span>
            <input type="range" min={1} max={6} value={stories} onChange={(e) => setStories(Number(e.target.value))} />
          </label>
          <label>
            <span>Recorded shaking</span>
            <select value={recordId} onChange={(e) => setRecordId(e.target.value)}>
              {stations.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}, {r.component_deg}° ({r.pga_g} g)
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>
              Shaking strength <output>{scale}×</output>
            </span>
            <input type="range" min={1} max={3} step={0.25} value={scale} onChange={(e) => setScale(Number(e.target.value))} />
            <small>
              Loma Prieta {city(record)} record{scale === 1 ? ', as recorded' : ` scaled by ${scale}`}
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
        guides={GUIDES_PCT}
        onMarker={onDrift}
      />

      <div className="limits">
        <p>
          <strong>Drift</strong> is how far a story’s ceiling moves sideways compared with its floor, divided by the story’s height. The marks at
          0.5%, 1.5% and 2.5% are illustrative guides to rising damage, not code limits.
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
