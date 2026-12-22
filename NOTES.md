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

## Milestone 3: Palo Alto VA validation (done, December 22, 2026)

**Command:** `npm run validate` fits the model, prints the scores and writes `results/validation.json`. The page plots both directions.

**Method:** Welch transfer function from basement to roof (1024-sample Hann windows, half overlapping). A 7-story uniform building is fitted to the gain curve between 0.8 and 2 Hz, then driven with the basement record.

| | 302° (0605a to 0853a, main pair) | 212° (0605c to 0853c) |
|---|---|---|
| Measured gain peak | 1.27 Hz, 12.1 times | 1.46 Hz, 8.2 times |
| Fitted model | 1.35 Hz, 4.5% damping | 1.49 Hz, 6% damping |
| Correlation with real roof | 0.56 | 0.79 |
| RMS error (0% perfect, 100% = predicting no motion) | 84% | 62% |
| Peak roof acceleration, predicted / measured | 0.61 g / 1.11 g | 0.56 g / 0.82 g |
| "Roof moves like the basement" guess, RMS error | 81% | 83% |

**What this shows**
- The first-mode frequency and damping are plausible, and the 212° direction is predicted fairly well.
- In the 302° direction the time history is no better than the simple guess. Do not claim that the model is validated there.
- The model underpredicts peak roof acceleration by 45% (302°) and 32% (212°).
- It misses most at short periods (0.1 to 0.5 s). The real roof also amplifies motion near 2.2 Hz, where a uniform model has no mode; twisting or uneven stories are possible causes, not proven ones.
- Using one direction's fit on the other gives RMS errors of 87 to 89%.

**Decisions and challenges**
- The peak position depends on the window: 1.27 to 1.37 Hz (302°) and 1.32 to 1.46 Hz (212°). The quick check's 1.37 Hz appears in both directions with 512-sample windows.
- At 1.27 Hz the 302° basement has only about 7% of the band's average power, so the gain there is unreliable. The fit weights each frequency by basement power. This changed the result very little (unweighted: 1.34 Hz, 3.5%).
- The recorders were triggered separately, so predictions are shifted to the best match within 0.5 s (5 samples and 1 sample).
- The same earthquake is used to fit and to score, so this is a check, not an independent test.

**Next:** Milestone 4, the "Shake it" section.
