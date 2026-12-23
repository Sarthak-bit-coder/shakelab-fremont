// Every default in the model. SI units: kg, m, s, N.
export const DEFAULTS = {
  stories: 3,
  floorMass: 60_000, // kg, each floor
  storyStiffness: 6e7, // N/m, each story
  storyHeight: 3, // m
  softFactor: 0.3, // multiplies the first-story stiffness; 1 = regular building
  damping: 0.05, // fraction of critical, first two modes
}

export const FIXES = {
  retrofitSoftFactor: 0.8, // first-story factor after the retrofit
  tmdMassRatio: 0.05, // damper mass / total floor mass
  isolationPeriod: 2.5, // s, whole building sliding as a rigid block
  isolationDamping: 0.15, // fraction of critical for that rigid-block motion
  slabMassRatio: 1, // isolated base slab mass / floor mass (our assumption)
}

export const MAX_DT = 0.005 // s; the longest time step, which is also the spacing of the 200 Hz records

const FLOOR_AREA = 1600 // ft^2 (149 m^2), our assumption. It scales mass and stiffness together, so drift doesn't depend on it
const kg = (psf: number) => psf * FLOOR_AREA * 0.45359237

/**
 * Building materials. `standard` is the round-number building above.
 *
 * psf: weight per square foot of floor. The middle of FEMA's range for the floor (wood 10-25, steel with concrete-filled
 *   deck 50-70, concrete 90-150), plus 12.5 for interior walls and 10 for contents. Source: FEMA US&R Structural Collapse
 *   Technician manual, module 2a, "Weights of common building construction".
 * Ct, power: natural period T = Ct h^power, with the height h in feet. Source: FEMA 356 (2000), equation 3-7.
 * levels: typical drift at Immediate Occupancy, Life Safety and Collapse Prevention. FEMA calls these typical values, not
 *   limits. Source: FEMA 356, table C1-3 (wood stud walls, steel moment frames, concrete frames).
 *
 * Damping stays at 5% for all of them (FEMA 356, 1.6.1.5.3). FEMA allows 10% for wood only if cross walls tie the
 * floors together, and an open parking level has none.
 */
export const MATERIALS = {
  standard: { label: 'Standard model', levels: [0.005, 0.015, 0.025] }, // illustrative guides, not from a source
  wood: { label: 'Wood walls', floorMass: kg(40), Ct: 0.06, power: 0.75, levels: [0.01, 0.02, 0.03] },
  steel: { label: 'Steel frame', floorMass: kg(82.5), Ct: 0.035, power: 0.8, levels: [0.007, 0.025, 0.05] },
  concrete: { label: 'Concrete frame', floorMass: kg(142.5), Ct: 0.018, power: 0.9, levels: [0.01, 0.02, 0.04] },
}
export type Material = keyof typeof MATERIALS
export const MATERIAL_KEYS = Object.keys(MATERIALS) as Material[]

/**
 * Stiffness E of materials for a small model, in pascals (N/m^2), for bending.
 * Wood: Wood Handbook chapter 5 (USDA Forest Products Laboratory, 2021), 12% moisture.
 * PLA: the bending value quoted by Porter et al. (2019), doi 10.1080/17452759.2018.1537064. For solid prints.
 */
export const MODEL_MATERIALS = {
  birch: { label: 'Craft sticks (paper birch)', E: 11.0e9 },
  basswood: { label: 'Basswood strips', E: 10.1e9 },
  pla: { label: '3D-printed PLA, solid', E: 3.283e9 },
}
export type ModelMaterial = keyof typeof MODEL_MATERIALS
