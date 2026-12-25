export type Kind = 'regular' | 'soft'
export interface Trial {
  kind: Kind
  frequencyHz: number
  damping: number
  sampleRateHz: number
}

/** The table of trials as CSV. Each row repeats the measurements its prediction came from. Unknown values stay empty. */
export function trialsCsv(trials: Trial[], predicted: Record<Kind, number | null>, measured: Record<string, string>): string {
  const rows = trials.map(({ kind, frequencyHz, damping, sampleRateHz }, i) => {
    const p = predicted[kind]
    return [
      i + 1,
      kind,
      frequencyHz.toFixed(3),
      p?.toFixed(3) ?? '',
      p ? ((p / frequencyHz - 1) * 100).toFixed(1) : '',
      (damping * 100).toFixed(2),
      sampleRateHz.toFixed(1),
      ...['lower', 'upper', 'weight', 'regular', 'soft'].map((key) => measured[key] ?? ''),
    ].join(',')
  })
  const header =
    'trial,model,measured_hz,predicted_hz,prediction_off_by_percent,damping_percent,readings_per_second,lower_floor_g,top_floor_with_phone_g,hanging_weight_g,regular_moved_mm,soft_moved_mm'
  return [header, ...rows].join('\n')
}
