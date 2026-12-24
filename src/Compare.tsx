import { useMemo } from 'react'
import type uPlot from 'uplot'
import experiment from '../results/experiment.json'
import { Plot, type Line } from './Plot.tsx'
import { NAMES, percent, place, RETROFIT, strength, type Settings } from './settings.ts'
import { DEFAULTS, FIXES, MATERIALS } from './sim/config.ts'
import { driftColor } from './stage.ts'
import { useWorker, waiting } from './useWorker.ts'

const SPECTRUM_LINE: Line[] = [{ label: 'Peak acceleration (g)', stroke: '#12303a' }]

// Every ground recording as recorded, from `npm run experiment`
const ground = experiment.runs.filter((r) => r.isGroundMotion && r.scale === 1)
const byCase = (name: string) => ground.filter((r) => r.case === name)
const drift1 = (name: string) => byCase(name).map((r) => r.peakDriftPct[0])
const count = (xs: number[], test: (x: number, i: number) => boolean) => xs.filter(test).length
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return (s[Math.floor((s.length - 1) / 2)] + s[Math.ceil((s.length - 1) / 2)]) / 2
}
const [soft, retrofit, damper, isolation] = ['soft', 'retrofit', 'tmd', 'isolation'].map(drift1)
const MATERIAL_WINS = [experiment.materials.wood, experiment.materials.steel, experiment.materials.concrete].map((m) => m.retrofitBeatsDamper).join(', ').replace(/, (\d+)$/, ' and $1')
const cut = (xs: number[]) => `${Math.round((1 - median(xs.map((x, i) => x / soft[i]))) * 100)}%`
const harderRoof = count(
  byCase('retrofit').map((r) => r.roofAccelerationG),
  (g, i) => g > byCase('soft')[i].roofAccelerationG,
)

interface Props {
  settings: Settings
  comparison: ReturnType<typeof useWorker<'compare'>>
}

export function Compare({ settings, comparison: { result, busy, failed } }: Props) {
  const { record, scale, material, stories, softFactor } = settings
  const shaking = useMemo(() => ({ record, scale }), [record, scale])
  const spectrum = useWorker('spectrum', shaking)
  const curve = useMemo(
    () => spectrum.result && ([spectrum.result.periods, spectrum.result.acceleration] as uPlot.AlignedData),
    [spectrum.result],
  )
  const marks = useMemo(
    () =>
      result
        ?.filter((r) => r.option !== 'tmd')
        .sort((a, b) => a.period - b.period) // left to right, so no label crosses another marker
        .map((r) => ({ x: r.period, label: `${NAMES[r.option].split(',')[0]}, ${r.period.toFixed(2)} s` })),
    [result],
  )
  const most = result ? Math.max(...result.flatMap((r) => r.peakDrift)) : 1

  return (
    <section id="compare">
      <h2>Compare the fixes</h2>
      <p className="lead">Fix the first floor before you add a gadget to the roof.</p>
      <table className="totals">
        <caption>First-floor drift removed, median of all {soft.length} ground recordings</caption>
        <tbody>
          {(['retrofit', 'tmd', 'isolation'] as const).map((fix, i) => (
            <tr key={fix}>
              <th scope="row">{NAMES[fix]}</th>
              <td>{cut([retrofit, damper, isolation][i])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        The stronger floor beat the damper on {count(retrofit, (x, i) => x < damper[i])} of {soft.length} recordings. Base isolation was best on{' '}
        {count(isolation, (x, i) => x < retrofit[i])} of {soft.length}, but it means putting the whole building on sliding or rubber supports. These
        totals use the standard {DEFAULTS.stories}-story building with its first floor at{' '}
        {percent(DEFAULTS.softFactor, 0)} of normal stiffness. With wood, steel and concrete values
        instead, the stronger floor still beat the damper on {MATERIAL_WINS} of {soft.length}.
      </p>

      <h3>Peak drift in each story</h3>
      <p>
        Your current settings: {MATERIALS[material].label.toLowerCase()}, {place(record)} record, {record.component_deg}° direction, {strength(scale)}, {stories}{' '}
        {stories === 1 ? 'story' : 'stories'}, first floor at {percent(softFactor, 0)} of normal stiffness. <a href="#shake">Change them</a>.
      </p>
      <div aria-live="polite" aria-busy={busy}>
        {!result ? (
          <p>{waiting(failed)}</p>
        ) : (
          <>
            <div className={busy ? 'options busy' : 'options'}>
              {result.map((r) => (
                <figure key={r.option}>
                  <figcaption>{NAMES[r.option]}</figcaption>
                  <ol>
                    {r.peakDrift
                      .map((d, i) => (
                        <li key={i}>
                          <span>Story {i + 1}</span>
                          <span className="bar-space" aria-hidden="true">
                            <span style={{ width: `${(d / most) * 100}%`, background: driftColor(d, MATERIALS[material].levels[1]) }} />
                          </span>
                          <strong>{percent(d)}</strong>
                        </li>
                      ))
                      .reverse()}
                  </ol>
                </figure>
              ))}
            </div>
            <div className="scroll" tabIndex={0} role="group" aria-label="Table of forces and movement for each option">
              <table>
                <caption>What else changes</caption>
                <thead>
                  <tr>
                    <th scope="col">Option</th>
                    <th scope="col">Push on the base (kN)</th>
                    <th scope="col">Roof acceleration (g)</th>
                    <th scope="col">Room it needs to move (cm)</th>
                  </tr>
                </thead>
                <tbody>
                  {result.map((r) => (
                    <tr key={r.option}>
                      <th scope="row">{NAMES[r.option]}</th>
                      <td>{Math.round(r.baseShear / 1000)}</td>
                      <td>{(r.roofAcceleration / 9.81).toFixed(2)}</td>
                      <td>
                        {r.slide ? `${(r.slide * 100).toFixed(1)} (base)` : r.stroke ? `${(r.stroke * 100).toFixed(1)} (roof)` : 'None'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <h3>Why the period matters</h3>
      <p>
        Every building has a natural period, the time of one full sway. This response spectrum shows how hard the chosen recording shakes buildings
        of each period. Isolation works by moving the building to a long period, where most of these recordings are weaker.
      </p>
      {curve ? (
        <Plot title="Response spectrum, 5% damping" xLabel="Natural period (s)" yLabel="Peak acceleration (g)" lines={SPECTRUM_LINE} data={curve} marks={marks} height={280} />
      ) : (
        <p>{waiting(spectrum.failed)}</p>
      )}

      <div className="limits">
        <p>
          <strong>Stronger first floor.</strong> Raises the first floor to {RETROFIT} of normal stiffness, or leaves it alone if it is already
          stiffer. A stiffer building can shake its contents harder: roof acceleration rose on {harderRoof} of {soft.length} recordings.
        </p>
        <p>
          <strong>Roof damper.</strong> A sliding weight of {percent(FIXES.tmdMassRatio, 0)} of the building’s mass. It is tuned with Den Hartog’s
          formulas, which are best for steady shaking, not for an earthquake. A different tuning could do somewhat better.
        </p>
        <p>
          <strong>Base isolation.</strong> Designed for a {FIXES.isolationPeriod} s period with {percent(FIXES.isolationDamping, 0)} damping. We
          assume its base slab weighs as much as one floor. If the ground moves slowly, as in the Sunnyvale recordings, it slides much farther.
        </p>
      </div>
    </section>
  )
}
