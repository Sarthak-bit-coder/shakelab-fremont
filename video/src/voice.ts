// Turns the narration into sound and works out when everything happens.
// It uses your own recording for a line if video/voice/01.wav, 02.wav and so on exist. Otherwise it uses Chatterbox, an artificial voice.
// Usage: node video/src/voice.ts <Python that has chatterbox-tts> <folder with the Chatterbox Turbo model>
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { parts, SCENES } from './script.ts'

const LEAD = 0.3 // s of picture before the voice
const TAIL = 0.6 // s after it, which also covers the crossfade
const PAUSE: Record<string, number> = { shake: 1.2, fixes: 1 } // s between parts, so each click has time to show
const HOLD: Record<string, number> = { compare: 1, phone: 1.8 } // s more at the end, to read the result
const DIGITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
const spoken = (text: string) =>
  text.replace(/(\d+)\.(\d+)/g, (_, whole, rest) => `${whole === '0' ? 'zero' : whole} point ${[...rest].map((d) => DIGITS[Number(d)]).join(' ')}`).replace(/%/g, ' percent').replace(/USGS/g, 'U S G S').replace(/Fremont/g, 'Freemont') // said FREE-mont

const ffmpeg = (...args: string[]) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...args])
const lengthOf = (path: string) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path]))

mkdirSync('video/out/voice', { recursive: true })
const numberOf = (i: number) => String(i + 1).padStart(2, '0')
const lines = SCENES.flatMap((scene, i) =>
  existsSync(`video/voice/${numberOf(i)}.wav`) ? [] : parts(scene.text).map((p, j) => ({ file: `video/out/voice/${numberOf(i)}-${j}.wav`, text: spoken(p.words) })),
)
if (lines.length) {
  writeFileSync('video/out/voice/lines.json', JSON.stringify(lines))
  execFileSync(process.argv[2], ['video/src/speak.py', 'video/out/voice/lines.json', process.argv[3]], { stdio: 'inherit' })
}
const timeline = []
for (const [i, scene] of SCENES.entries()) {
  const number = numberOf(i)
  const out = `video/out/voice/${number}.wav`
  const mine = `video/voice/${number}.wav`
  const pieces = parts(scene.text)
  const own = existsSync(mine)
  let at = LEAD
  const cues = []
  if (own) {
    ffmpeg('-i', mine, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse', '-ar', '48000', '-ac', '1', out)
    const [total, letters] = [lengthOf(out), pieces.reduce((n, p) => n + p.words.length, 0)]
    for (const p of pieces) cues.push({ ...p, from: at, to: (at += (total * p.words.length) / letters) }) // shortcut: assumes an even reading speed, listen for where the clicks land
  } else {
    const files: string[] = []
    for (const [j, p] of pieces.entries()) {
      const file = `video/out/voice/${number}-${j}.wav`
      const pause = j < pieces.length - 1 ? (PAUSE[scene.id] ?? 0) : 0
      ffmpeg('-i', file, '-af', `silenceremove=start_periods=1:start_threshold=-50dB,apad=pad_dur=${pause}`, '-ar', '48000', '-ac', '1', `${file}.wav`)
      const length = lengthOf(`${file}.wav`)
      cues.push({ ...p, from: at, to: at + length - pause })
      at += length
      files.push(`${file}.wav`)
    }
    ffmpeg(...files.flatMap((f) => ['-i', f]), '-filter_complex', `concat=n=${files.length}:v=0:a=1`, out)
  }
  timeline.push({ id: scene.id, voice: out, own, frames: Math.round((at + TAIL + (HOLD[scene.id] ?? 0)) * 30), lead: LEAD, cues })
  console.log(number, scene.id, `${(timeline.at(-1)!.frames / 30).toFixed(1)} s`, own ? 'your voice' : 'artificial voice')
}
writeFileSync('video/out/timeline.json', JSON.stringify(timeline, null, 1))
console.log('total before crossfades', timeline.reduce((s, x) => s + x.frames, 0) / 30, 's')
