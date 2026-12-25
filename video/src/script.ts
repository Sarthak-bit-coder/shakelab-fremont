// The narration and on-screen labels. Every number is read from the saved results or the site's own source.
// Run it to write narration.txt: node video/src/script.ts
import { readFileSync, writeFileSync } from 'node:fs'
import { MAX_DT } from '../../src/sim/config.ts'

const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const { runs } = json('results/experiment.json') as { runs: { record: string; isGroundMotion: boolean; scale: number; case: string; peakDriftPct: number[] }[] }
const hospital = json('results/validation.json').directions.find((d: { roof: string }) => d.roof === '0853c').error // the 212° direction
const facts = readFileSync('src/Fremont.tsx', 'utf8').replace(/\s+/g, ' ')
const [, chance, magnitude, years] = facts.match(/(\d+)% chance of a magnitude ([\d.]+) or larger on this fault within (\d+) years/)!

const first = (name: string, record = '2261c') => runs.find((r) => r.case === name && r.record === record && r.scale === 1)!.peakDriftPct[0]
const pct = (name: string) => `${first(name).toFixed(2)}%`
const ground = [...new Set(runs.filter((r) => r.isGroundMotion).map((r) => r.record))]
const wins = ground.filter((id) => first('retrofit', id) < first('tmd', id)).length
if (wins !== ground.length) throw new Error('The stronger floor no longer wins every time. Change the narration.')

/** A line starts a new part at each [name]. The capture clicks when that part starts. ZOOM is read from the app while filming. */
export const SCENES = [
  { id: 'intro', label: 'Real motion recorded by USGS in Fremont, 1989. Sway drawn 30x larger.', text: 'These two buildings are in the same earthquake. The only difference? One has parking on its first floor, instead of walls.' },
  { id: 'home', label: 'Real USGS recording, Fremont, 1989. Sway drawn ZOOM larger.', text: `See that open floor bend? It leans more than ${Math.floor(first('soft') / first('regular'))} times as far. ShakeLab Fremont shows you why.` },
  { id: 'learn', label: 'Sources: USGS HayWired report and Fremont Municipal Code 15.75', text: `Engineers call this a soft story. I live in Fremont, on the Hayward Fault. Government scientists say there is a ${chance}% chance of a magnitude ${magnitude} or larger earthquake on it within ${years} years. [rules]My city makes apartment owners check buildings like this, and fix the weak ones.` },
  { id: 'shake', label: '1989 recording, as recorded. Not a prediction. Sway drawn ZOOM larger.', text: `This is real shaking, recorded in Fremont in 1989. [soft]Now I'll swap the first-floor walls for parking. How far a floor leans is called drift. It jumps from ${pct('regular')} to ${pct('soft')}.` },
  { id: 'fixes', label: '1989 recording, as recorded. Not a prediction. Sway drawn ZOOM larger.', text: `I tried three ways to fix it. [retrofit]One: make the first floor stronger. Drift drops to ${pct('retrofit')}. [tmd]Two: put a heavy, moving weight on the roof. That only gets ${pct('tmd')}. [isolation]Three: put the building on soft supports. That gets ${pct('isolation')}, but the whole building slides.` },
  { id: 'compare', label: `${ground.length} ground recordings of the 1989 earthquake, one model building`, text: `I tried ${ground.length} recordings of that earthquake. The stronger first floor beat the roof weight every time. [bars]So fix the first floor, not the roof.` },
  { id: 'how', label: 'A simplified (linear) model: it shows drift, not collapse', text: `Think of each floor as a heavy block, and each story as a spring. The computer works out how they move, ${1 / MAX_DT} times for every second of shaking.` },
  { id: 'check', label: `The model underestimates the hospital's peak: ${hospital.peakPredictedG.toFixed(2)} g, but really ${hospital.peakMeasuredG.toFixed(2)} g`, text: 'But is it right? I tested it on a real hospital that recorded the same earthquake. [direction]The timing is about right, but the real roof shook harder, and the site says so.' },
  { id: 'phone', label: 'A made-up test signal, not a real recording', text: "You can test it yourself, with a phone and a small model. [signal]Here's an example, with a made-up signal." },
  { id: 'outro', label: '', text: "ShakeLab Fremont. It's free, and it runs in your browser." },
]
export const parts = (text: string) =>
  [...text.matchAll(/(?:\[(\w+)\])?([^[]+)/g)].map(([, name, words]) => ({ name: name ?? 'start', words: words.trim() }))

if (process.argv[1].endsWith('script.ts')) {
  const lines = SCENES.map((s, i) => `${String(i + 1).padStart(2, '0')}  ${s.text.replace(/\[\w+\]/g, '')}`)
  writeFileSync('video/src/narration.txt', lines.join('\n') + '\n')
  console.log(lines.join('\n'))
}
