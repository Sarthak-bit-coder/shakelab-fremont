# ShakeLab Fremont

A free earthquake lab in the browser. It shakes a model apartment building with motion recorded in Fremont, California, during the 1989 Loma Prieta earthquake. It shows where the building bends and which fix helps.

**Try it:** https://sarthak-bit-coder.github.io/shakelab-fremont/

**Watch the demo (under 2 minutes):** https://youtu.be/mMCciHghias

![First screen: two buildings in the same shaking, one with walls and one with parking on the first floor](docs/screenshots/1-home-desktop.png)

## Problem

Fremont sits on the Hayward Fault. USGS reports a 33% chance of a magnitude 6.7 or larger earthquake on it within 30 years, as calculated in 2014. Many older apartment buildings have a soft story: a first floor opened up for parking, and much less stiff than the floors above. Fremont's municipal code (chapter 15.75) requires apartment owners to fix these buildings. Few people get to see why.

**Question:** how much does a soft first story concentrate drift, and which fix reduces it most: a stronger first floor, a damper on the roof, or base isolation?

## What you can do

- **Shake it:** switch on a soft first story, pick a fix, a material and a recording, and watch the drift in each story.
- **Stress test:** turn the shaking up until a story reaches serious drift.
- **Compare fixes:** see peak drift, base shear and roof acceleration for every option side by side.
- **Checks:** see how the model did against a real hospital, or test it yourself with a phone and a small model.
- **Learn:** the Fremont facts, the equations and a 40-minute lesson for teachers.

![Shake it: the soft first story has 1.03% drift, and the stories above it have 0.23% and 0.13%](docs/screenshots/2-shake-desktop.png)

## Results

Drift is how far a story leans, divided by its height. These are peak first-story drifts for the standard 3-story building.

| | Fremont record 2261c | Change against no fix, median of 14 records |
|---|---|---|
| Regular building | 0.31% | 70% less |
| Soft first story, no fix | 1.03% | |
| Stronger first floor | 0.35% | 62% less |
| Roof damper | 0.80% | 18% less |
| Base isolation | 0.11% | 81% less |

![Compare fixes: peak drift in each story for every option](docs/screenshots/3-compare-desktop.png)

- The stronger first floor beat the roof damper on 14 of 14 records.
- Base isolation was lowest on 12 of 14, but the base slides up to 28 cm (Sunnyvale) and needs that much room.
- The stronger first floor has a cost: it raised peak roof acceleration on 7 of 14 records.

### Materials and the stress test

You can switch the building to wood, steel or concrete. Peak first-story drift with the Fremont record, and how much stronger the record must be before the soft building reaches the "serious" drift FEMA lists as typical for that material:

| | Regular | Soft | Stronger first floor | Roof damper | Base isolation | Soft building reaches |
|---|---|---|---|---|---|---|
| Wood walls | 0.72% | 0.86% | 0.70% | 0.80% | 0.34% | 2% drift at 2.3x |
| Steel frame | 0.35% | 0.98% | 0.50% | 0.90% | 0.15% | 2.5% drift at 2.5x |
| Concrete frame | 0.22% | 0.69% | 0.22% | 0.60% | 0.08% | 2% drift at 2.9x |

- The stronger first floor beat the roof damper on 13 of 14 records for wood, 13 for steel and 14 for concrete.
- With the wood values and the Fremont record, the stronger floor helps only a little (0.86% to 0.70%).
- **The materials can't be ranked.** FEMA's period formula for wood and its formula for "other" buildings differ by a factor of three. With the second one, the soft wood building drifts 0.34% instead of 0.86%.

## Method

Each floor is a mass and each story is a spring. The equation of motion is `M u'' + C u' + K u = -M r a_g(t)`, solved with Newmark's average acceleration method. Damping is Rayleigh, 5% in the first two modes. The roof damper uses Den Hartog's formulas. The solver, eigen-solver (Jacobi) and FFT are written from scratch in `src/sim/`. A material sets the floor mass and the natural period (FEMA 356, equation 3-7), and the story stiffness follows from them. The site's "How it works" section explains each equation.

## Validation

- **Tests:** 71 automated tests compare the code with known answers, such as free vibration, steady-state response, energy balance and hand-calculated modes. Some try many random buildings, taps and CSV files, and two check that the saved results still match the model.
- **Real building:** the model received the 1989 basement motion of the Palo Alto VA Hospital and predicted the roof.

| Direction | 302° | 212° |
|---|---|---|
| Correlation with the real roof | 0.56 | 0.79 |
| Error over time | 84% | 62% |
| Error of guessing "the roof moves like the basement" | 81% | 83% |
| Peak roof acceleration, model / real | 0.61 g / 1.17 g | 0.56 g / 0.84 g |

The model beats the simple guess in one direction and not in the other, and it underestimates the peak in both. The same earthquake was used to fit and to test, so this is a check, not proof.

- **Physical model:** Phone Lab measures a small model's natural frequency with a phone and compares it with the same solver's prediction. It finds the known frequency of made-up test signals within 1%. Trials with a physical model have not been done yet.

## Limits

- The model is linear. Real buildings crack and yield. It shows drift demand, not whether a building would collapse.
- Masses and stiffnesses are round numbers or typical values for a material, not measurements of a Fremont building.
- The stress test's drift marks are typical values, not breaking points. FEMA says not to use them to judge a real building.
- It leaves out twisting, vertical motion, soil, and gravity's extra push on a leaning building.
- A scaled record is a what-if. It is not a prediction of a Hayward Fault earthquake.
- This is a teaching tool, not engineering advice. Ask a licensed engineer about a real building.

## Run it

Needs Node.js 22.18 or later.

```
npm install
npm run dev          # open http://localhost:5173
npm test
npm run experiment   # every fix and record, saved to results/experiment.json
npm run validate     # Palo Alto VA check, saved to results/validation.json
npm run build        # static site in dist/
```

Pushing to `main` runs the tests and publishes the site to GitHub Pages (`.github/workflows/pages.yml`). To use Vercel instead, import the repository there and keep its Vite defaults.

The scripts that make the demo video are in `video/src/`. [NOTES.md](NOTES.md) lists the steps.

Claude Code (Anthropic) helped write the code, the documentation and the video. The sources, libraries and full AI disclosure are in [CREDITS.md](CREDITS.md). Progress and decisions are in [NOTES.md](NOTES.md).
