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
- The JSON peaks were up to 6% below the stated PGA, because averaging sample pairs clips peaks. Fixed on December 22: see "Full-detail records" below.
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

**Method:** Welch transfer function from basement to roof (10.24 s Hann windows, half overlapping). A 7-story uniform building is fitted to the gain curve between 0.8 and 2 Hz, then driven with the basement record.

| | 302° (0605a to 0853a, main pair) | 212° (0605c to 0853c) |
|---|---|---|
| Measured gain peak | 1.27 Hz, 12.1 times | 1.46 Hz, 8.2 times |
| Fitted model | 1.35 Hz, 4.5% damping | 1.49 Hz, 6% damping |
| Correlation with real roof | 0.56 | 0.79 |
| RMS error (0% perfect, 100% = predicting no motion) | 84% | 62% |
| Peak roof acceleration, predicted / measured | 0.61 g / 1.17 g | 0.56 g / 0.84 g |
| "Roof moves like the basement" guess, RMS error | 81% | 83% |

**What this shows**
- The first-mode frequency and damping are plausible, and the 212° direction is predicted fairly well.
- In the 302° direction the time history is no better than the simple guess. Do not claim that the model is validated there.
- The model underpredicts peak roof acceleration by 48% (302°) and 33% (212°).
- It misses most at short periods (0.1 to 0.5 s). The real roof also amplifies motion near 2.2 Hz, where a uniform model has no mode; twisting or uneven stories are possible causes, not proven ones.
- Using one direction's fit on the other gives RMS errors of 87 to 89%.

**Decisions and challenges**
- The peak position depends on the window: 1.27 to 1.37 Hz (302°) and 1.32 to 1.46 Hz (212°). The quick check's 1.37 Hz appears in both directions with 5.12 s windows.
- At 1.27 Hz the 302° basement has only about 7% of the band's average power, so the gain there is unreliable. The fit weights each frequency by basement power. This changed the result very little (unweighted: 1.34 Hz, 3.5%).
- The recorders were triggered separately, so predictions are shifted to the best match within 0.5 s (0.045 s and 0.01 s).
- The same earthquake is used to fit and to score, so this is a check, not an independent test.

## Milestone 4: "Shake it" (done, December 22, 2026)

**Command:** `npm run dev`, then open http://localhost:5173.

**Built:** an animated side view (Canvas 2D) with stories colored by peak drift so far, drift readings as numbers, a ruler in true centimeters, and controls for the soft first story, its stiffness, the fix, stories, record and strength. Below it are the ground motion and drift plots with a moving time marker, and the model's limits.

**Decisions**
- The page opens on the regular building, so switching on "Soft first story" is the visible change.
- A new setting jumps to 3 s before the strongest drift. With reduced motion, the page starts paused at that moment.
- Sway is drawn up to 30 times larger than life. The factor drops when the building would leave the picture, and the page always states it.
- Color reaches full strength at 1.5% drift. It is a visual scale, not a damage limit.
- The VA roof records are not offered as ground motion.
- Simulations run on the main page, not in a Web Worker: a settings change took about 0.1 s. Milestone 5 needs the worker, because it runs every fix at once.

**Checked:** 1280 px and 375 px widths, all four fixes, 1 and 6 stories, 3x strength, keyboard use, reduced motion. Playback runs in real time at 60 frames per second.

**Open issues**
- At 3x on Sunnyvale the isolated base would slide about 91 cm, and the drawn pads stretch flat. A real isolator could not do this.

**Next:** Milestone 5: Compare fixes, How it works, the soft-story facts and For teachers.

## Full-detail records (December 22, 2026)

The data now keeps every sample of the USGS files (200 per second) instead of averaging pairs. The original download was fetched again with permission, and the old conversion first reproduced the old file byte for byte, so the source is confirmed. All peaks now match the stated PGA to the third decimal, and the PGA test is strict. The conclusions did not change: first-story drifts for record 2261c are the same to two decimals, and the Palo Alto fits are unchanged. The measured roof peak rose from 1.11 to 1.17 g, so the model's miss there is slightly larger than reported before.

## Milestones 5 to 8 (done, December 22, 2026)

**Built**
- A home screen with a short introduction beside two buildings in the same shaking. This replaces the brief's "experiment first" rule at the user's request; the full experiment is directly below.
- Compare fixes, with a response spectrum that marks each building's period.
- The hospital check, rewritten for visitors, with both directions and the model's misses.
- Phone Lab: phone recording, CSV upload, a made-up test signal, predictions from measured mass and stiffness, and a table of trials.
- Fremont facts with sources, How it works with equations and mode shapes, and For teachers.
- `README.md`, `docs/DEVPOST.md`, `docs/VIDEO-SCRIPT.md`, screenshots in `docs/screenshots/`, and a workflow that tests and publishes the site.

**Decisions and challenges**
- The page used to stay blank for more than 10 seconds, because the hospital check ran before anything was drawn. The slow calculations now run in Web Workers.
- Chart colors for stories 2 to 6 were replaced, because two of the old ones looked alike to color-blind visitors.
- Phone Lab finds the soft model's first-story stiffness from two pull tests: the regular model gives the upper story, and springs in a row share the same pull.
- The made-up signal never enters the table of trials.
- Isolation is best on 12 of 14 records, so the site doesn't claim that a stronger first floor always wins. It says that it beats the roof damper.

**Checked:** 49 tests; every control in the production build; 375 and 1280 px widths without sideways scrolling; no violations from the automated accessibility check (axe-core, WCAG 2.2 AA rules) at either width; reduced motion; the first keyboard stops; direct links to sections. Phone Lab was tested with made-up signals and simulated sensor readings in a desktop browser.

**Open issues**
- Phone Lab has not been tried on a real phone.
- No physical-model trials exist yet. The README and Devpost draft say so.
- The lesson plan has not been tried in a classroom.

## Materials, stress test and menu (December 22, 2026)

**Built**
- Wood, steel and concrete for the building, and craft sticks, basswood or PLA for the small model in Phone Lab. All values and sources are in `src/sim/config.ts`.
- A stress test that raises the recording until a story reaches the material's "serious" drift. The model is linear, so the strength is the drift level divided by the drift at 1x. A test confirms it by shaking the building at that strength.
- A menu with four links that marks the current section. The footer links to every section.

**Decisions**
- The round-number building stays the default, so earlier results still hold.
- Damping is 5% for every material. FEMA 356 allows 10% for wood only where cross walls tie the floors together, and an open parking level has none.
- The site doesn't rank the materials. With FEMA's wood period (Ct = 0.060) the soft wood building drifts 0.86%; with the value for other buildings (0.020) it drifts 0.34%. That changes the order.
- Changing the mass and stiffness together leaves the drift alone, so the assumed floor area only affects the forces.
- The stress test stops at 10 times the recording. A linear model says nothing useful beyond that.

**Checked:** 59 tests; every material and fix in the production build; hand calculation for the column stiffness; automated accessibility check at 1280 and 375 px.

## Audit, random-input tests and polish (December 23, 2026)

**Found and fixed**
- Phone Lab only looked below 25 Hz, so a stiffer model got a confident wrong answer. In 1,500 made-up taps from 1 to 40 Hz, 305 frequencies were off by more than 3%; now none are. Six damping values are still far off, mostly where a strong second mode is mixed in.
- A recording can follow a sway only up to its sample rate divided by 2.5. Faster models now get an error, and Phone Lab warns when the prediction is above 24 Hz, the limit at 60 readings a second. A model faster than half the sample rate can still look like a slower one, and no analysis can detect that from the recording.
- CSV files with decimal commas, quotes, or times in microseconds or nanoseconds are now read correctly. Files over 5 MB are refused, because they froze the page.
- The stress test could briefly show old drifts with new settings. Its numbers are now hidden until the new ones arrive.
- Bars reach the full warning color at the chosen material's serious drift, not always at 1.5%.

**Security**
- The published page has a content security policy: it runs only its own code, and background connections to other sites are blocked. That is one more layer, not a guarantee against a bad package.
- The workflow builds in a job that can't publish, and publishes in a job that runs no npm packages. This keeps the publishing permission away from the packages. A bad package could still change the built files.
- `npm audit` found no known vulnerabilities on December 22, 2026.

**Decisions**
- Random tests use a fixed seed, so a publish can't fail by chance. `SEED=123 npx vitest run properties` looks for new cases.
- In fast-check 5, `assert` returns a promise. Without `await` a failing property looks like a pass.

**Checked:** 70 tests; each fix above in the production build; saved results unchanged after running both tools again.

## December 24 to 25: final fixes

- The menu group "Proof" is now "Checks", because the hospital comparison is a check, not proof.
- Phone Lab can copy the table of trials as CSV, with the measurements behind each prediction. Reloading the page clears the trials, so copy them first.

**Checked:** 71 tests, the production build, and the copy button in a browser at 1280 and 375 px, including when copying is blocked.

**Fixed:** at 375 px, the page became 533 px wide once a trial was in the table, because the hidden "Remove" heading stuck out of the scrolling table.

**December 25:** all screenshots were retaken with the "Checks" menu. The README now shows three of them.

## Demo video (December 25, 2026)

The video is 1:53 long, 1920 x 1080, with narration and captions. Its scripts are in `video/src/`. The video itself is not in git.

**To make it again** (needs FFmpeg, Blender, and Python with `chatterbox-tts`):

1. `npm run build`
2. `node video/src/script.ts` writes the narration.
3. `node video/src/voice.ts <python> <model folder>` records it. Your own recordings in `video/voice/01.wav` to `10.wav` are used instead if they exist.
4. `node video/src/export-motion.ts`, then `blender -b -P video/src/intro_blender.py` for the 3D intro.
5. `node video/src/capture.ts` films the app.
6. `node video/src/build.ts` joins everything into `video/out/`.

**Decisions**
- The app is filmed one picture at a time with its clock stopped, so the footage is smooth and repeatable.
- The narration takes its numbers from `results/` and the site's own text, not typed by hand.
- The footage uses the recording at normal strength, so the label says "as recorded", not "scaled".
- The first voice said "FREM-ont". The voice now reads the spelling "Freemont"; the captions keep "Fremont".

**Challenges**
- FFmpeg crashed on the site's font files, so the labels use Arial.
- FFmpeg got stuck joining picture and sound in one step. Making them separately fixed it.

**Checked:** length, size and sound with ffprobe; a still from every scene; the spoken words with Windows' speech recognizer.
