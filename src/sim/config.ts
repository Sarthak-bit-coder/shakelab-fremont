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

// Illustrative guides to rising damage, not code limits.
export const DRIFT_GUIDES = [0.005, 0.015, 0.025]
