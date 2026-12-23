import katex from 'katex'
import 'katex/dist/katex.min.css'
import type { ReactNode } from 'react'
import { percent, type Settings } from './settings.ts'
import { buildModel, modes } from './sim/building.ts'
import { DEFAULTS, FIXES } from './sim/config.ts'
import type { GroundRecord } from './sim/simulate.ts'

function Step({ title, tex, children }: { title: string; tex: string[]; children: ReactNode }) {
  return (
    <div className="step">
      <div>
        <h3>{title}</h3>
        <p>{children}</p>
      </div>
      <div>
        {tex.map((t) => (
          // The formulas are fixed text in this file, never visitor input
          <div key={t} className="equation" dangerouslySetInnerHTML={{ __html: katex.renderToString(t, { displayMode: true }) }} />
        ))}
      </div>
    </div>
  )
}

/** The first modes of a building, drawn as the shape it sways in. */
function ModeShapes({ name, stories, softFactor }: { name: string; stories: number; softFactor: number }) {
  const found = modes(buildModel({ ...DEFAULTS, stories, softFactor, fix: 'none' })).slice(0, 3)
  const y = (floor: number) => 150 - (floor * 130) / stories
  return (
    <figure>
      <figcaption>{name}</figcaption>
      <div className="modes">
        {found.map(({ omega, shape }, i) => {
          const points = [0, ...shape].map((s, floor) => [50 + 34 * s * Math.sign(shape[shape.length - 1]), y(floor)])
          return (
            <div key={i}>
              <svg viewBox="0 0 100 160" role="img" aria-label={`Mode ${i + 1} shape. Floors, bottom to top, move ${shape.map((s) => s.toFixed(2)).join(', ')}.`}>
                <path d="M50 10V150M10 150H90" className="rest" />
                <polyline points={points.map((p) => p.join()).join(' ')} />
                {points.slice(1).map(([px, py]) => (
                  <circle key={py} cx={px} cy={py} r="5" />
                ))}
              </svg>
              Mode {i + 1}
              <strong>{((2 * Math.PI) / omega).toFixed(2)} s</strong>
            </div>
          )
        })}
      </div>
    </figure>
  )
}

export function HowItWorks({ settings, records }: { settings: Settings; records: GroundRecord[] }) {
  const { stories, softFactor } = settings
  const places = [...new Set(records.map((r) => r.name))]
  return (
    <section id="how">
      <h2>How it works</h2>
      <p className="lead">Each floor is a weight. Each story is a spring. The earthquake moves the ground under them.</p>

      <Step title="The equation of motion" tex={['M\\ddot{u} + C\\dot{u} + Ku = -M\\,r\\,a_g(t)']}>
        This is Newton’s second law for every floor at once. <i>u</i> is how far each floor has moved compared with the ground. <i>M</i> holds the
        masses, <i>K</i> the spring stiffnesses, <i>C</i> the damping, and <i>r</i> is a column of ones, because the ground pushes every floor.{' '}
        <i>a</i>
        <sub>g</sub> is the recorded ground acceleration.
      </Step>
      <Step title="Drift" tex={['\\text{drift}_i = \\dfrac{u_i - u_{i-1}}{h}']}>
        How far a story leans, divided by its height <i>h</i>. A 1% drift in a {DEFAULTS.storyHeight} m story is {DEFAULTS.storyHeight} cm. Drift is
        what bends columns and cracks walls.
      </Step>
      <Step title="A soft first story" tex={['k_1 = s\\,k']}>
        The first floor’s stiffness is multiplied by <i>s</i>. The standard building uses {DEFAULTS.softFactor}. Drift in a story is the force through
        it divided by its stiffness, so a floor with less stiffness drifts more.
      </Step>
      <Step title="Natural periods" tex={['K\\phi = \\omega^2 M\\phi', 'T = \\dfrac{2\\pi}{\\omega}']}>
        Left alone, a building sways in a few fixed shapes <i>φ</i>, each with its own period <i>T</i>. We find them with the Jacobi method, which
        rotates a matrix until only its diagonal is left.
      </Step>
      <div className="two">
        <ModeShapes name="Regular building" stories={stories} softFactor={1} />
        <ModeShapes name={`First floor at ${percent(softFactor, 0)} of normal`} stories={stories} softFactor={softFactor} />
      </div>
      <Step title="Damping" tex={['C = \\alpha M + \\beta K']}>
        Real buildings lose energy as they move. We choose <i>α</i> and <i>β</i> so that the first two modes have{' '}
        {percent(DEFAULTS.damping, 0)} of critical damping, the amount that would stop the sway without a swing back.
      </Step>
      <Step
        title="Stepping through time"
        tex={['u_1 = u_0 + \\Delta t\\,\\dot{u}_0 + \\tfrac{\\Delta t^2}{4}(\\ddot{u}_0 + \\ddot{u}_1)', '\\dot{u}_1 = \\dot{u}_0 + \\tfrac{\\Delta t}{2}(\\ddot{u}_0 + \\ddot{u}_1)']}
      >
        Newmark’s average acceleration method moves the building forward 0.005 s at a time. It assumes that the acceleration during a step is the
        average of its start and end values. It stays stable for any step size.
      </Step>
      <Step
        title="Tuning the roof damper"
        tex={['\\dfrac{\\omega_d}{\\omega_1} = \\dfrac{1}{1+\\mu}', '\\zeta_d = \\sqrt{\\dfrac{3\\mu}{8(1+\\mu)}}']}
      >
        Den Hartog’s formulas set the damper’s frequency and damping from its mass ratio <i>μ</i>, here {FIXES.tmdMassRatio}. They were derived for steady
        shaking of a simple building with no damping, so for an earthquake they are only a good starting point.
      </Step>
      <Step title="Base isolation" tex={['k_b = m_{\\text{total}}\\left(\\dfrac{2\\pi}{T_b}\\right)^2']}>
        A soft layer under the building, with a stiffness that gives a {FIXES.isolationPeriod} s period. The ground moves, and the building above it
        mostly doesn’t follow.
      </Step>

      <h3>What this model leaves out</h3>
      <ul className="prose">
        <li>
          <strong>Damage.</strong> The model is linear: its springs never crack, yield or break. It shows how much drift the shaking demands, not
          whether a building would collapse.
        </li>
        <li>
          <strong>A real design.</strong> The masses and stiffnesses are round numbers, not measurements of a Fremont building.
        </li>
        <li>
          <strong>Twisting, up-and-down motion and soil.</strong> The building moves in one direction on firm ground.
        </li>
        <li>
          <strong>Gravity on a leaning building.</strong> Its weight pushes it over a little more. That would make large drifts larger.
        </li>
        <li>
          <strong>A forecast.</strong> These are recordings from 1989. A Hayward Fault earthquake would be much closer to Fremont, so its shaking would
          likely be stronger.
        </li>
      </ul>

      <h3>The recordings</h3>
      <p>
        The U.S. Geological Survey recorded all of these during the Loma Prieta earthquake on October 17, 1989. We use every sample they published, 200 a
        second. The only change is the unit. Peaks are shown as a share of gravity (g).
      </p>
      <div className="scroll" tabIndex={0} role="group" aria-label="Table of earthquake recordings">
        <table>
          <thead>
            <tr>
              <th scope="col">Where</th>
              <th scope="col">Direction and peak</th>
              <th scope="col">Used for</th>
            </tr>
          </thead>
          <tbody>
            {places.map((name) => {
              const here = records.filter((r) => r.name === name)
              const id = here[0].id
              return (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>
                    {here.map((r) => (
                      <div key={r.id}>
                        {r.component_deg}°: {r.pga_g} g
                      </div>
                    ))}
                  </td>
                  <td>{id.startsWith('0853') ? 'Checking the model' : id.startsWith('0605') ? 'Shaking and checking' : 'Shaking'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
