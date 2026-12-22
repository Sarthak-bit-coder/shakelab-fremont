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

**Technologies:** TypeScript, React, Vite, uPlot, Vitest, Claude Code.

## Milestone 2: experiment (done, December 22, 2026)

**Command:** `npm run experiment` runs 5 cases on 16 records at 1x and 2x, prints the tables and writes `results/experiment.json`.

**Results** (14 ground records, 1x). The ratio is first-story peak drift divided by the soft building's, on the same record:

| Case | Median ratio | Range |
|---|---|---|
| Regular building | 0.30 | 0.19 to 0.53 |
| First-floor retrofit | 0.37 | 0.23 to 0.69 |
| Roof damper | 0.82 | 0.63 to 0.97 |
| Base isolation | 0.19 | 0.06 to 0.77 |

- In the soft building, story 1 drifts 4.1 to 4.7 times as much as story 2.
- The retrofit beats the roof damper on all 14 records.
- Isolation gives the lowest drift on 12 of 14. The retrofit wins on both Sunnyvale records (4053a, 4053c).

**Physical checks**
- Sunnyvale moves the isolators 25.5 to 27.9 cm; the other ground records give 1.8 to 15.6 cm. This is real: the record is strong near 3 s, close to the 2.5 s isolated period. A separate one-mass calculation agrees within about 7%.
- The retrofit raises peak roof acceleration on 7 of 14 records (2261a: 0.29 g to 0.44 g). A stiffer building drifts less but can shake its contents harder.
- The damper travels up to 16.6 cm relative to the roof at 1x (2803a), so it needs room.
- The model is linear, so 2x doubles every number. Large drifts at 2x show demand, not what a real building would do.
- The VA roof records (0853a, 0853c) are in the file but aren't ground motion: they already include that building's own motion. They are left out of the summary, and the site should not offer them as ground input.

**Next:** Milestone 3, the Palo Alto VA validation.
