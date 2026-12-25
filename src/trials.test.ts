import { expect, test } from 'vitest'
import { trialsCsv } from './trials.ts'

test('copies trials as CSV, with empty cells where a prediction is missing', () => {
  const trials = [
    { kind: 'regular' as const, frequencyHz: 8, damping: 0.0312, sampleRateHz: 60 },
    { kind: 'soft' as const, frequencyHz: 5.4321, damping: 0.02, sampleRateHz: 59.94 },
  ]
  const [header, regular, soft, ...rest] = trialsCsv(trials, { regular: 10, soft: null }, { lower: '200', upper: '350.5', weight: '100', regular: '5' }).split('\n')
  expect(regular).toBe('1,regular,8.000,10.000,25.0,3.12,60.0,200,350.5,100,5,')
  expect(soft).toBe('2,soft,5.432,,,2.00,59.9,200,350.5,100,5,')
  expect(regular.split(',')).toHaveLength(header.split(',').length)
  expect(rest).toEqual([])
})
