import type { Building } from './sim/building.ts'
import { peak, simulate, type GroundRecord } from './sim/simulate.ts'
import type { Scene } from './stage.ts'

/** Simulates a building and adds what the animation needs. */
export function runBuilding(building: Building, record: GroundRecord, scale = 1) {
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
  return {
    ...r,
    building,
    sway,
    peakSoFar,
    strongest: r.drift[worst].findIndex((d) => Math.abs(d) === r.peakDrift[worst]) * r.dt, // s
    duration: (r.ground.length - 1) * r.dt, // s
    maxSway: Math.max(...sway.map(peak)), // m
  }
}
export type Run = ReturnType<typeof runBuilding>

/** The building at time t, ready to draw. */
export function sceneAt(run: Run, t: number, serious: number, maxSway = run.maxSway): Scene {
  const n = Math.min(run.ground.length - 1, Math.round(t / run.dt))
  const floors = run.sway.map((s) => s[n])
  const { fix, softFactor } = run.building
  return {
    floors,
    base: run.isolatorDisplacement[n],
    damper: fix === 'tmd' ? floors[floors.length - 1] + run.damperStroke[n] : null,
    peakDrift: run.peakSoFar.map((p) => p[n]),
    maxSway,
    serious,
    soft: softFactor < 1,
    fix,
  }
}
