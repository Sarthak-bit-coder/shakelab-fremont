# Progress notes

## Milestone 1: simulation core (done, December 21, 2026)

**Built:** `src/sim/` (config, matrices and fixes, Jacobi eigen-solver, Newmark solver, drift and spectrum outputs), 35 tests, and a plain page with the Fremont record and a 3-story drift trace.

**Commands:** `npm install`, `npm run dev`, `npm test`, `npm run build`

**First results** (record 2261c, scale 1x, default building, peak drift in %):

| Case | Story 1 | Story 2 | Story 3 |
|---|---|---|---|
| Regular | 0.31 | 0.23 | 0.13 |
| Soft first story | 1.03 | 0.23 | 0.13 |
| Soft + first-floor retrofit | 0.35 | 0.21 | 0.11 |
| Soft + roof damper | 0.80 | 0.19 | 0.11 |
| Soft + base isolation | 0.11 | 0.02 | 0.01 |

Isolation also moves the base 4.9 cm, which the moat around the building has to fit.

**Decisions**
- Rayleigh damping is worked out for the building alone. The damper and isolator dashpots are added separately, so the building's damping doesn't drag on them.
- A one-story building has one mode, so its damping is matched to that mode only.
- The isolated slab weighs the same as one floor. This is our assumption; the brief gives no value.
- The damper's mass ratio uses the total floor mass.
- Base shear is the elastic spring force only.
- Records are interpolated from 0.01 s to 0.005 s steps.

**Open issues**
- Den Hartog's formulas are optimal for a harmonic force on an undamped building, not for earthquake shaking. Say this on the site.
- The JSON peaks are up to 6% below the stated PGA (worst: 0853a, 1.106 g against 1.173 g), because averaging sample pairs clips peaks. The PGA test allows for this.
- The roof damper gives 0.80% here; the prototype gave about 0.9%.

**Next:** Milestone 2, a command-line run of all fixes and all records at 1x and 2x, saved as JSON.

**Technologies:** TypeScript, React, Vite, uPlot, Vitest, Claude Code.
