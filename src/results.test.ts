import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import experiment from '../results/experiment.json'
import validation from '../results/validation.json'
import { materialBuilding, type Building } from './sim/building.ts'
import type { Material } from './sim/config.ts'
import { simulate, type GroundRecord } from './sim/simulate.ts'
import { compare, predictRoof } from './sim/validation.ts'

// The page quotes these saved files, so they must match what the code gives today.
const { records } = JSON.parse(readFileSync('public/data/loma-prieta-1989.json', 'utf8')) as { records: GroundRecord[] }
const record = (id: string) => records.find((r) => r.id === id)!
const close = (now: number, saved: number) => expect(Math.abs(now / saved - 1)).toBeLessThan(0.006) // saved to 3 or 4 digits
const RERUN = 'If this fails, run: npm run experiment, then npm run validate.'

test(`saved experiment matches the model. ${RERUN}`, () => {
  for (const { name, building } of experiment.cases) {
    const saved = experiment.runs.find((r) => r.record === '2261c' && r.scale === 1 && r.case === name)!
    simulate(building as Building, record('2261c')).peakDrift.forEach((d, i) => close(d * 100, saved.peakDriftPct[i]))
  }
  for (const [material, saved] of Object.entries(experiment.materials)) {
    const soft = simulate(materialBuilding(material as Material), record('2261c'))
    close(soft.peakDrift[0] * 100, saved.fremontDrift1Pct.soft)
  }
})

test(`saved hospital check matches the model. ${RERUN}`, () => {
  for (const { basement, roof, fit, shiftSamples, error } of validation.directions) {
    const now = compare(predictRoof(record(basement).acc, fit.f1, fit.damping), record(roof).acc, shiftSamples)
    close(now.rmsError, error.rmsError)
    close(now.correlation, error.correlation)
  }
})
