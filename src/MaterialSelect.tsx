import type { Settings } from './settings.ts'
import { MATERIAL_KEYS, MATERIALS, type Material } from './sim/config.ts'

export function MaterialSelect({ material, change }: { material: Material; change: (part: Partial<Settings>) => void }) {
  return (
    <label>
      <span>Material</span>
      <select value={material} onChange={(e) => change({ material: e.target.value as Material })}>
        {MATERIAL_KEYS.map((key) => (
          <option key={key} value={key}>
            {MATERIALS[key].label}
          </option>
        ))}
      </select>
    </label>
  )
}
