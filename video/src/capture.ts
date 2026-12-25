// Films the production build, one picture per video frame, so every run gives the same footage.
// The page's clock is stopped and moved 1/30 s at a time. Run `npm run build` and voice.ts first.
// Usage: node video/src/capture.ts [scene ids]
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { chromium, type Locator, type Page } from '@playwright/test'

interface Item {
  id: string
  frames: number
  cues: { name: string; from: number; to: number }[]
}
const FPS = 30
const PORT = 4187
const ONLY = process.argv.slice(2)
const timeline = (JSON.parse(readFileSync('video/out/timeline.json', 'utf8')) as Item[]).filter(
  (s) => s.id !== 'intro' && s.id !== 'outro' && (!ONLY.length || ONLY.includes(s.id)),
)

const mix = (a: number, b: number, t: number) => a + (b - a) * t * t * (3 - 2 * t) // starts and stops gently

class Camera {
  frame = 0
  mouse = { x: 1100, y: 640 }
  page: Page
  item: Item
  constructor(page: Page, item: Item) {
    this.page = page
    this.item = item
  }
  /** The frame where a part of the narration starts, moved by `shift` seconds. */
  at(name: string, shift = 0) {
    return Math.round((this.item.cues.find((c) => c.name === name)!.from + shift) * FPS)
  }
  /** Films up to a frame. `each` gets how far along it is, from 0 to 1. */
  async until(frame: number, each?: (t: number) => Promise<unknown>) {
    const start = this.frame
    while (this.frame < Math.min(frame, this.item.frames)) {
      if (each) await each((this.frame - start + 1) / (frame - start))
      await this.page.clock.runFor(this.frame % 3 === 0 ? 34 : 33) // 100 ms every 3 frames
      const name = String(this.frame++).padStart(4, '0')
      await this.page.screenshot({ path: `video/out/frames/${this.item.id}/${name}.jpg`, type: 'jpeg', quality: 95 })
    }
  }
  scrollTo(top: number) {
    return this.page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), top)
  }
  /** Where to scroll to see an element with `room` px above it. */
  top(target: Locator, room: number) {
    return target.first().evaluate((e, room) => e.getBoundingClientRect().top + scrollY - room, room)
  }
  async pan(to: number, seconds: number) {
    const from = await this.page.evaluate(() => scrollY)
    await this.until(this.frame + seconds * FPS, (t) => this.scrollTo(mix(from, to, t)))
  }
  async point(x: number, y: number) {
    await this.page.evaluate(([x, y]) => (document.getElementById('film-cursor')!.style.transform = `translate(${x}px,${y}px)`), [x, y])
    this.mouse = { x, y }
  }
  /** Moves the pointer to a control so that the click lands on `frame`. */
  async click(target: Locator, frame: number) {
    await this.until(frame - 24)
    await this.page.evaluate(() => (document.getElementById('film-cursor')!.style.opacity = '1')) // hidden until it is needed
    const box = (await target.boundingBox())!
    const from = this.mouse
    const to = { x: box.x + Math.min(box.width / 2, 60), y: box.y + box.height / 2 }
    await this.until(frame, (t) => this.point(mix(from.x, to.x, t), mix(from.y, to.y, t)))
    await this.page.mouse.click(to.x, to.y)
  }
}

const zoomOf = async (page: Page, section: string) => (await page.locator(section).innerText()).match(/drawn\s+(\d+×)/)![1]
const zooms: Record<string, string> = {} // how much the app said it exaggerates the sway

const SCENES: Record<string, (c: Camera, p: Page) => Promise<unknown>> = {
  home: async (c, p) => {
    await c.until(c.item.frames)
    zooms.home = await zoomOf(p, '#home')
  },
  learn: async (c, p) => {
    await c.scrollTo(await c.top(p.locator('#fremont'), 80))
    await c.until(c.at('rules', -1))
    await c.pan(await c.top(p.getByRole('heading', { name: 'What the city requires' }), 330), 1.6)
  },
  shake: async (c, p) => {
    await c.scrollTo(await c.top(p.locator('#shake canvas'), 90))
    await c.click(p.locator('#shake').getByRole('checkbox'), c.at('soft', 0.2))
    await c.until(c.item.frames)
    zooms.shake = await zoomOf(p, '#shake')
  },
  fixes: async (c, p) => {
    await p.locator('#shake').getByRole('checkbox').check()
    await c.scrollTo(await c.top(p.locator('#shake canvas'), 90))
    const seen = new Set<string>()
    const fixes = { retrofit: 'Stronger first floor', tmd: 'Roof damper', isolation: 'Base isolation' }
    for (const [name, label] of Object.entries(fixes)) {
      await c.click(p.locator('#shake').getByRole('radio', { name: label }), c.at(name, -0.5))
      await c.until(c.frame + 5)
      seen.add(await zoomOf(p, '#shake'))
    }
    if (seen.size !== 1) throw new Error(`The sway is drawn at different sizes: ${[...seen]}`)
    zooms.fixes = [...seen][0]
  },
  compare: async (c, p) => {
    await c.scrollTo(await c.top(p.locator('#compare'), 80))
    await c.until(c.at('bars', -1.4))
    await c.pan(await c.top(p.locator('#compare .options'), 100), 1.3)
  },
  how: async (c, p) => c.scrollTo(await c.top(p.locator('#how'), 80)),
  check: async (c, p) => {
    await c.scrollTo(await c.top(p.locator('#check fieldset'), 90))
    await c.click(p.locator('#check').getByRole('radio', { name: '212' }), c.at('direction', -1.6))
  },
  phone: async (c, p) => {
    await c.scrollTo(await c.top(p.getByRole('heading', { name: 'Record a tap' }), 110))
    await c.click(p.locator('#phone').getByRole('button', { name: 'made-up' }), c.at('signal', 0.1))
  },
}

const CURSOR =
  '<svg id="film-cursor" width="26" height="30" viewBox="0 0 26 30" style="opacity:0;position:fixed;left:0;top:0;z-index:999;pointer-events:none"><path d="M2 1v22l6-5 4 10 4-2-4-9h8z" fill="#12303a" stroke="#fff" stroke-width="1.5"/></svg>'

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
const url = `http://localhost:${PORT}/`

async function film(item: Item) {
  const browser = await chromium.launch()
  // 1280 x 720 at 1.5 gives exactly 1920 x 1080 pixels, with text large enough to read in a small player
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 })
  page.on('pageerror', (e) => console.log(item.id, 'PAGE ERROR', e.message))
  page.on('console', (m) => m.type() === 'error' && console.log(item.id, 'console error', m.text()))
  await page.clock.install({ time: 0 })
  await page.goto(url)
  await page.locator('#compare .options').waitFor({ timeout: 60000 })
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}*{transition:none!important}' })
  await page.evaluate(async (cursor) => {
    document.body.insertAdjacentHTML('beforeend', cursor)
    await document.fonts.ready
  }, CURSOR)
  await page.clock.pauseAt(300000)
  const camera = new Camera(page, item)
  await camera.point(camera.mouse.x, camera.mouse.y)
  rmSync(`video/out/frames/${item.id}`, { recursive: true, force: true })
  mkdirSync(`video/out/frames/${item.id}`, { recursive: true })
  await SCENES[item.id](camera, page)
  await camera.until(item.frames)
  await browser.close()
  console.log(item.id, camera.frame, 'frames')
}

try {
  for (let i = 0; !(await fetch(url).then((r) => r.ok, () => false)); i++) {
    if (i > 100) throw new Error('The preview server did not start')
    await new Promise((r) => setTimeout(r, 200))
  }
  await Promise.all(timeline.map(film))
  for (const [id, zoom] of Object.entries(zooms)) writeFileSync(`video/out/frames/${id}.zoom`, zoom)
} finally {
  server.kill()
}
