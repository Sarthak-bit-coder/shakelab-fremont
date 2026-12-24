import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { usePlayback, wantsMotion } from './playback.ts'
import { runBuilding, sceneAt } from './run.ts'
import { percent } from './settings.ts'
import { DEFAULTS, MATERIALS } from './sim/config.ts'
import type { GroundRecord } from './sim/simulate.ts'
import { drawStage } from './stage.ts'

/** The first screen: what this is, beside two buildings in the same shaking. */
export function Home({ record }: { record: GroundRecord }) {
  const [walls, parking] = useMemo(
    () => [1, DEFAULTS.softFactor].map((softFactor) => runBuilding({ ...DEFAULTS, softFactor, fix: 'none' }, record)),
    [record],
  )
  const [playing, setPlaying] = useState(wantsMotion)
  const pair = useRef<HTMLDivElement>(null)
  const zoom = useRef<HTMLSpanElement>(null)
  const time = useRef(parking.strongest)
  const show = useCallback(
    (t: number) => {
      time.current = t
      const widest = Math.max(walls.maxSway, parking.maxSway) // one exaggeration for both, so they can be compared
      pair.current!.querySelectorAll('canvas').forEach((canvas, i) => {
        zoom.current!.textContent = `${drawStage(canvas, sceneAt([walls, parking][i], t, MATERIALS.standard.levels[1], widest))}×`
      })
    },
    [walls, parking],
  )
  useEffect(() => {
    const resize = new ResizeObserver(() => show(time.current))
    resize.observe(pair.current!)
    return () => resize.disconnect()
  }, [show])
  usePlayback(pair, playing, time, [parking.strongest - 4, parking.strongest + 10], show)

  return (
    <section className="home" id="home">
      <div className="intro">
        <h1>See why an open first floor is dangerous in an earthquake</h1>
        <p>
          ShakeLab Fremont is a free earthquake lab in your browser. Shake a model apartment building with motion recorded in Fremont in 1989,
          see where it bends, and find out which fix helps most.
        </p>
        <p className="actions">
          <a className="button" href="#shake">
            Shake the building
          </a>
          <a href="#check">See how we checked it</a>
        </p>
      </div>
      <div>
        <div className="pair" ref={pair}>
          {[
            { run: walls, name: 'Walls on the first floor' },
            { run: parking, name: 'Parking on the first floor' },
          ].map(({ run, name }) => (
            <figure key={name}>
              <canvas role="img" aria-label={`${name}: side view of the building swaying in the 1989 shaking.`} />
              <figcaption>
                {name}
                <strong>{percent(run.peakDrift[0])} drift</strong>
              </figcaption>
            </figure>
          ))}
        </div>
        <div className="pair-note">
          <button type="button" className="quiet" onClick={() => setPlaying((p) => !p)}>
            {playing ? 'Pause' : 'Play'}
          </button>
          <p className="note">
            Same shaking, <strong>{(parking.peakDrift[0] / walls.peakDrift[0]).toFixed(1)} times the drift</strong> on the first floor. Drift is
            how far a story leans, as a share of its height. Sway is drawn <span ref={zoom} /> larger than life; the ruler shows true centimeters.
          </p>
        </div>
      </div>
    </section>
  )
}
