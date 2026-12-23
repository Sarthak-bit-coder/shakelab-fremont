import type { Building } from './building.ts'
import { DEFAULTS } from './config.ts'
import { simulate } from './simulate.ts'
import { transferFunction } from './spectral.ts'

export const RATE = 200 // Hz, both Palo Alto recorders
export const SEGMENT = 2048 // samples, 10.24 s: frequency steps of about 0.1 Hz
export const FIT_BAND = [0.8, 2] // Hz, around the first mode only

/**
 * Seven equal stories whose first mode is at f1. A uniform shear building has
 * w1 = 2 sqrt(k/m) sin(pi / (2 (2N + 1))), so k follows from f1. Only k/m matters here.
 */
export function uniformBuilding(f1: number, damping: number): Building {
  const stories = 7
  const root = (2 * Math.PI * f1) / (2 * Math.sin(Math.PI / (2 * (2 * stories + 1))))
  return { ...DEFAULTS, stories, softFactor: 1, damping, storyStiffness: DEFAULTS.floorMass * root * root, fix: 'none' }
}

/** Roof acceleration the model predicts from the basement record, back at the record's sample rate. */
export function predictRoof(basement: number[], f1: number, damping: number): number[] {
  const r = simulate(uniformBuilding(f1, damping), { acc: basement, sampleRateHz: RATE })
  const parts = Math.round(1 / RATE / r.dt)
  return r.roofAcceleration.filter((_, i) => i % parts === 0)
}

/**
 * Finds f1 and damping whose gain curve is closest to the measured one inside FIT_BAND (least squares).
 * Position of the peak sets f1, its width and height set damping. The model's curve goes through the same
 * Welch averaging as the measurement, because the averaging itself widens a sharp peak.
 * Each frequency counts in proportion to the basement's power there: where the basement barely shook,
 * gain is a division by almost nothing and can't be trusted. `weighted = false` counts them all equally.
 */
export function fitBuilding(basement: number[], roof: number[], weighted = true) {
  const n = Math.min(basement.length, roof.length)
  const measured = transferFunction(basement.slice(0, n), roof.slice(0, n), RATE, SEGMENT)
  const error = (f1: number, damping: number) => {
    const { frequency, gain } = transferFunction(basement.slice(0, n), predictRoof(basement, f1, damping).slice(0, n), RATE, SEGMENT)
    return gain.reduce(
      (sum, g, k) => (frequency[k] >= FIT_BAND[0] && frequency[k] <= FIT_BAND[1] ? sum + (weighted ? measured.inPower[k] : 1) * (g - measured.gain[k]) ** 2 : sum),
      0,
    )
  }
  let best = { f1: 1.4, damping: 0.08, error: Infinity }
  // A coarse grid, then a fine one around its best point
  for (const [df, dz] of [[0.05, 0.02], [0.01, 0.005]]) {
    const centre = best
    for (let i = -6; i <= 6; i++) {
      for (let j = -3; j <= 3; j++) {
        const [f1, damping] = [centre.f1 + i * df, centre.damping + j * dz]
        if (damping <= 0) continue
        const e = error(f1, damping)
        if (e < best.error) best = { f1, damping, error: e }
      }
    }
  }
  return { f1: Number(best.f1.toFixed(2)), damping: Number(best.damping.toFixed(3)), measured }
}

/** How well `predicted` matches `measured` when it is moved later by `lag` samples. */
export function compare(predicted: number[], measured: number[], lag = 0) {
  let [n, pp, mm, pm, ee] = [0, 0, 0, 0, 0]
  for (let i = Math.max(0, lag); i < measured.length && i - lag < predicted.length; i++) {
    const [p, m] = [predicted[i - lag], measured[i]]
    n++
    pp += p * p
    mm += m * m
    pm += p * m
    ee += (p - m) ** 2
  }
  return {
    correlation: pm / Math.sqrt(pp * mm),
    rmsError: Math.sqrt(ee / mm), // 0 is perfect, 1 is no better than predicting no motion
    rmsRatio: Math.sqrt(pp / mm), // predicted / measured shaking strength
  }
}

/** The two recorders started on their own triggers, so their clocks differ. Best shift within half a second. */
export function clockShift(predicted: number[], measured: number[]): number {
  let best = 0
  for (let lag = -RATE / 2; lag <= RATE / 2; lag++)
    if (compare(predicted, measured, lag).correlation > compare(predicted, measured, best).correlation) best = lag
  return best
}
