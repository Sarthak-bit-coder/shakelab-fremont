// Joins the 3D intro, the app footage, the labels and the voice into the finished video, and writes the captions.
// Run voice.ts, capture.ts and the Blender intro first. Usage: node video/src/build.ts
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { SCENES } from './script.ts'

interface Item {
  id: string
  voice: string
  own: boolean
  frames: number
  lead: number
  cues: { words: string; from: number; to: number }[]
}
const FPS = 30
const FADE = 0.4 // s, crossfade between scenes
const LIMIT = 120 // s
const OUT = 'video/out'
const FONT = `${OUT}/clips/arial.ttf` // copied, because ffmpeg misreads the colon in C:/. It crashes on the site's .woff fonts
const [PAPER, INK, STEEL] = ['0xf5f8f7', '0x12303a', '0x44626d']
const VIDEO = ['-r', String(FPS), '-c:v', 'libx264', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709']
/** Draws in plain RGB, then converts every clip the same way, so the colors match between scenes and in every player. */
const draw = (...filters: string[]) => ['format=gbrp', ...filters, 'scale=out_color_matrix=bt709:out_range=tv', 'format=yuv420p'].join(',')
const ffmpeg = (...args: string[]) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...args], { stdio: 'inherit' })

const timeline: Item[] = JSON.parse(readFileSync(`${OUT}/timeline.json`, 'utf8'))
mkdirSync(`${OUT}/clips`, { recursive: true })
copyFileSync(`${process.env.WINDIR}/Fonts/arialbd.ttf`, FONT)

let files = 0
/** Text goes through a file, so no character in it needs escaping. */
const words = (text: string, size: number, x: string, y: number, color = INK, extra = '') => {
  const file = `${OUT}/clips/text${files++}.txt`
  writeFileSync(file, text)
  return `drawtext=fontfile=${FONT}:textfile=${file}:expansion=none:fontsize=${size}:fontcolor=${color}:x=${x}:y=${y}${extra}`
}
const label = (text: string) => words(text, 32, '144', 1016, 'white', `:box=1:boxcolor=${INK}@0.94:boxborderw=14`)
const card = (seconds: number, texts: string[], path: string) =>
  ffmpeg('-f', 'lavfi', '-i', `color=${PAPER}:s=1920x1080:r=${FPS}:d=${seconds}`, '-vf', draw(...texts), '-crf', '14', ...VIDEO, path)

const TITLE_AT = 7.2 // s into the intro
const INTRO = 9.6 // s, under the 10 s limit
timeline[0].frames = Math.max(timeline[0].frames, INTRO * FPS)

for (const item of timeline) {
  const clip = `${OUT}/clips/${item.id}.mp4`
  const seconds = item.frames / FPS
  const text = SCENES.find((s) => s.id === item.id)!.label
  if (item.id === 'intro') {
    ffmpeg('-framerate', String(FPS), '-start_number', '0', '-i', `${OUT}/intro/%04d.jpg`, '-t', String(TITLE_AT + 0.6), '-vf', draw(label(text)), '-crf', '14', ...VIDEO, `${OUT}/clips/3d.mp4`)
    card(seconds - TITLE_AT, [words('ShakeLab Fremont', 120, '(w-tw)/2', 420), words('Real 1989 Fremont shaking, two buildings', 48, '(w-tw)/2', 580, STEEL)], `${OUT}/clips/title.mp4`)
    ffmpeg('-i', `${OUT}/clips/3d.mp4`, '-i', `${OUT}/clips/title.mp4`, '-filter_complex', `xfade=duration=0.6:offset=${TITLE_AT}`, '-crf', '14', ...VIDEO, clip)
  } else if (item.id === 'outro') {
    const lines = [
      words('ShakeLab Fremont', 104, '144', 250),
      words('sarthak-bit-coder.github.io/shakelab-fremont', 48, '144', 430),
      words('github.com/Sarthak-bit-coder/shakelab-fremont', 48, '144', 505),
      words('Data: USGS National Strong-Motion Project', 38, '144', 650, STEEL),
      words('Built with help from Claude Code', 38, '144', 710, STEEL),
    ]
    if (timeline.some((s) => !s.own)) lines.push(words('Narration: computer-generated voice', 38, '144', 770, STEEL))
    card(seconds, lines, clip)
  } else {
    const filmed = readdirSync(`${OUT}/frames/${item.id}`).length
    if (filmed !== item.frames) throw new Error(`${item.id}: filmed ${filmed} pictures but the voice needs ${item.frames}. Run capture.ts ${item.id} again.`)
    const zoom = `${OUT}/frames/${item.id}.zoom`
    if (text.includes('ZOOM') && !existsSync(zoom)) throw new Error(`${item.id}: the app's sway size is missing. Run capture.ts ${item.id} again.`)
    const shown = text.includes('ZOOM') ? text.replace('ZOOM', readFileSync(zoom, 'utf8')) : text
    ffmpeg('-framerate', String(FPS), '-i', `${OUT}/frames/${item.id}/%04d.jpg`, '-vf', draw(label(shown)), '-crf', '14', ...VIDEO, clip)
  }
}

// Where each scene starts in the finished video
let end = 0
const starts = timeline.map((item, i) => {
  const start = i === 0 ? 0 : end - FADE
  end = start + item.frames / FPS
  return start
})
if (end >= LIMIT) throw new Error(`The video is ${end.toFixed(1)} s long. Shorten a scene, but keep the labels.`)

// Captions: each part of a line is split at commas and sentence ends, into pieces short enough to read
const stamp = (t: number) => new Date(Math.round(t * 1000)).toISOString().slice(11, 23).replace('.', ',')
const captions = timeline.flatMap((item, i) =>
  item.cues.flatMap(({ words, from, to }) => {
    const pieces: string[] = []
    for (const piece of words.split(/(?<=[.,]) /)) {
      const last = pieces.length - 1
      if (last >= 0 && !pieces[last].endsWith('.') && `${pieces[last]} ${piece}`.length <= 74) pieces[last] += ` ${piece}`
      else pieces.push(piece)
    }
    const letters = pieces.join('').length
    let at = starts[i] + from
    return pieces.map((text) => ({ text, from: at, to: (at += ((to - from) * text.length) / letters) }))
  }),
)
const wrap = (text: string) => {
  if (text.length <= 42) return text
  const middle = text.length / 2
  const gaps = [...text.matchAll(/ /g)].map((m) => m.index)
  const cut = gaps.reduce((best, g) => (Math.abs(g - middle) < Math.abs(best - middle) ? g : best))
  return `${text.slice(0, cut)}\n${text.slice(cut + 1)}`
}
writeFileSync(`${OUT}/shakelab-demo.srt`, captions.map((c, i) => `${i + 1}\n${stamp(c.from)} --> ${stamp(c.to)}\n${wrap(c.text)}\n`).join('\n'))

const n = timeline.length
let chain = ''
for (let i = 1; i < n; i++) chain += `[${i === 1 ? '0' : `v${i - 1}`}][${i}]xfade=duration=${FADE}:offset=${starts[i].toFixed(4)}[v${i}];`
ffmpeg(
  ...timeline.flatMap((s) => ['-i', `${OUT}/clips/${s.id}.mp4`]),
  '-filter_complex', chain.slice(0, -1),
  '-map', `[v${n - 1}]`, '-crf', '18', ...VIDEO, `${OUT}/clips/picture.mp4`,
)
const voices = timeline.map((item, i) => `[${i}]adelay=${Math.round((starts[i] + item.lead) * 1000)}:all=1[a${i}];`).join('')
ffmpeg(
  ...timeline.flatMap((s) => ['-i', s.voice]),
  '-filter_complex',
  `${voices}${timeline.map((_, i) => `[a${i}]`).join('')}amix=inputs=${n}:normalize=0:duration=longest,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,apad=whole_dur=${end.toFixed(3)}[a]`,
  '-map', '[a]', `${OUT}/clips/sound.wav`,
)
ffmpeg('-i', `${OUT}/clips/picture.mp4`, '-i', `${OUT}/clips/sound.wav`, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ac', '2', '-movflags', '+faststart', `${OUT}/shakelab-demo.mp4`)
ffmpeg(
  '-i', `${OUT}/shakelab-demo.mp4`,
  '-vf', `subtitles=${OUT}/shakelab-demo.srt:force_style='FontName=Arial,Bold=1,FontSize=12,PrimaryColour=&HFFFFFF,OutlineColour=&H10000000,BorderStyle=3,Outline=1.5,Shadow=0,MarginV=30'`,
  '-crf', '18', ...VIDEO, '-c:a', 'copy', '-movflags', '+faststart', `${OUT}/shakelab-demo-captions.mp4`,
)
console.log(`${end.toFixed(1)} s, ${captions.length} captions`)
timeline.forEach((s, i) => console.log(s.id.padEnd(8), stamp(starts[i]).slice(3, 8)))
