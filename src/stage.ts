import type { Fix } from './sim/building.ts'

export const STAGE = { top: 74, bottom: 46 } // px kept free above the roof and below the first floor

export interface Scene {
  floors: number[] // m, sway of each floor from its resting place, bottom to top
  base: number // m, sway of the isolated slab, 0 if the base is fixed
  damper: number | null // m, sway of the roof damper
  peakDrift: number[] // highest drift ratio so far, per story
  maxSway: number // m, largest sway in the whole run: sets the exaggeration
  serious: number // drift ratio drawn in the full warning color
  soft: boolean
  fix: Fix
}

const INK = '#12303a'
const STEEL = '#5b7f8c'
const GRID = '#d3dfe0'
const CALM = [205, 220, 224]
const WARN = [200, 58, 22]

/** Calm blue-grey at no drift, the warning color at the material's serious-damage drift and above. */
export function driftColor(drift: number, serious: number): string {
  const t = Math.min(1, Math.abs(drift) / serious)
  return `rgb(${CALM.map((c, i) => Math.round(c + (WARN[i] - c) * t)).join(' ')})`
}

/** Draws one instant and returns how many times larger than life the sway is drawn. */
export function drawStage(canvas: HTMLCanvasElement, s: Scene): number {
  const dpr = window.devicePixelRatio
  const [w, h] = [canvas.clientWidth, canvas.clientHeight]
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
  }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)

  const n = s.floors.length
  const story = (h - STAGE.top - STAGE.bottom) / n
  const metre = story / 3 // px per metre at true scale
  const half = Math.min(95, w * 0.2) // half the building's width
  const mid = w / 2
  const room = mid - half - 6
  const times = Math.min(30, Math.max(1, Math.floor(room / (s.maxSway * metre))))
  const x = (sway: number) => mid + sway * metre * times
  const ground = h - STAGE.bottom
  const level = (i: number) => ground - i * story // height of floor i, 0 = base
  const at = (i: number) => x(i === 0 ? s.base : s.floors[i - 1])

  // Ruler: true centimetres of sway, spaced to match the exaggeration
  const cm = (metre * times) / 100
  const step = [0.5, 1, 2, 5, 10, 20, 50].find((c) => c * cm >= 34) ?? 100
  ctx.font = '13px Barlow, sans-serif'
  ctx.textAlign = 'center'
  ctx.lineWidth = 1
  for (let k = -Math.floor((mid - 14) / (step * cm)); k * step * cm <= mid - 14; k++) {
    const px = Math.round(mid + k * step * cm) + 0.5
    ctx.strokeStyle = GRID
    line(ctx, px, 30, px, ground)
    ctx.strokeStyle = INK
    line(ctx, px, 22, px, 30)
    ctx.fillStyle = INK
    ctx.fillText(String(Math.abs(k * step)), px, 16)
  }
  ctx.strokeStyle = INK
  line(ctx, 0, 30.5, w, 30.5)

  // Pointer from the roof to the ruler
  const roof = at(n)
  ctx.fillStyle = INK
  ctx.beginPath()
  ctx.moveTo(roof, 32)
  ctx.lineTo(roof - 6, 42)
  ctx.lineTo(roof + 6, 42)
  ctx.fill()

  // Ground
  ctx.fillStyle = '#e3ebea'
  ctx.fillRect(0, ground + 12, w, h - ground - 12)
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.5
  line(ctx, 0, ground + 12, w, ground + 12)

  for (let i = 1; i <= n; i++) {
    const [x0, x1, y0, y1] = [at(i - 1), at(i), level(i - 1), level(i)]
    const bend = (y0 - y1) / 2
    // Columns fixed to a stiff floor at both ends bend into an S
    const column = (offset: number) => {
      ctx.moveTo(x0 + offset, y0)
      ctx.bezierCurveTo(x0 + offset, y0 - bend, x1 + offset, y1 + bend, x1 + offset, y1)
    }
    ctx.fillStyle = driftColor(s.peakDrift[i - 1], s.serious)
    ctx.beginPath()
    ctx.moveTo(x0 - half, y0)
    ctx.bezierCurveTo(x0 - half, y0 - bend, x1 - half, y1 + bend, x1 - half, y1)
    ctx.lineTo(x1 + half, y1)
    ctx.bezierCurveTo(x1 + half, y1 + bend, x0 + half, y0 - bend, x0 + half, y0)
    ctx.fill()

    const open = i === 1 && s.soft
    ctx.strokeStyle = INK
    ctx.lineWidth = open ? 2.5 : 5
    ctx.beginPath()
    for (const offset of open ? [-half, 0, half] : [-half, -half / 3, half / 3, half]) column(offset)
    ctx.stroke()
    if (open) for (const side of [-0.5, 0.5]) car(ctx, x0 + side * half, y0 - 3, Math.min(half * 0.72, story * 0.95))
    if (i === 1 && s.fix === 'retrofit') {
      ctx.lineWidth = 4
      ctx.strokeStyle = STEEL
      line(ctx, x0 - half, y0, x1, y1)
      line(ctx, x0 + half, y0, x1, y1)
    }
  }

  // Floors, drawn over the columns
  ctx.fillStyle = INK
  for (let i = 0; i <= n; i++) ctx.fillRect(at(i) - half - 5, level(i) - 3, 2 * half + 10, 6)

  if (s.fix === 'isolation') {
    for (const side of [-0.8, 0, 0.8]) {
      // Rubber pads shear between the ground and the slab
      ctx.fillStyle = STEEL
      ctx.beginPath()
      ctx.moveTo(mid + side * half - 12, ground + 12)
      ctx.lineTo(mid + side * half + 12, ground + 12)
      ctx.lineTo(at(0) + side * half + 12, ground + 3)
      ctx.lineTo(at(0) + side * half - 12, ground + 3)
      ctx.fill()
    }
  } else {
    ctx.fillRect(mid - half - 5, ground + 3, 2 * half + 10, 9)
  }

  if (s.damper !== null) {
    const block = x(s.damper)
    const y = level(n) - 3
    ctx.strokeStyle = STEEL
    ctx.lineWidth = 2
    line(ctx, roof - half, y - 9, block, y - 9)
    ctx.fillStyle = STEEL
    ctx.fillRect(block - 16, y - 18, 32, 17)
    ctx.fillRect(roof - half - 2, y - 18, 4, 18)
  }
  return times
}

function line(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.stroke()
}

/** Side view of a parked car, `length` px long, wheels on y. */
function car(ctx: CanvasRenderingContext2D, x: number, y: number, length: number) {
  const u = length / 10
  ctx.fillStyle = INK
  ctx.beginPath()
  ctx.moveTo(x - 5 * u, y - u)
  ctx.lineTo(x - 5 * u, y - 2.4 * u)
  ctx.lineTo(x - 2.8 * u, y - 2.7 * u)
  ctx.lineTo(x - 1.6 * u, y - 4 * u)
  ctx.lineTo(x + 2 * u, y - 4 * u)
  ctx.lineTo(x + 3.6 * u, y - 2.6 * u)
  ctx.lineTo(x + 5 * u, y - 2.3 * u)
  ctx.lineTo(x + 5 * u, y - u)
  ctx.fill()
  for (const wheel of [-2.9, 2.9]) {
    ctx.beginPath()
    ctx.arc(x + wheel * u, y - u, u, 0, 2 * Math.PI)
    ctx.fill()
  }
}
