import { FIXES } from './sim/config.ts'
import type { GroundRecord } from './sim/simulate.ts'

/** What the visitor chose in the experiment. Compare fixes and How it works use the same choices. */
export interface Settings {
  record: GroundRecord
  scale: number
  stories: number
  softFactor: number
}

export const percent = (ratio: number, digits = 2) => `${(ratio * 100).toFixed(digits)}%`
export const place = (record: GroundRecord) => record.name.split(',')[0].replace(/ (City Hall|VA Hospital).*/, '')
export const strength = (scale: number) => (scale === 1 ? 'as recorded' : `scaled by ${scale}`)
export const RETROFIT = percent(FIXES.retrofitSoftFactor, 0)
