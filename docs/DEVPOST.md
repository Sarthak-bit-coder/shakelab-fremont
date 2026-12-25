# Devpost draft

Read every line and change it into your own words before submitting. Fill in or delete the parts in [brackets].

**Title:** ShakeLab Fremont

**Tagline:** See why an open first floor is dangerous in an earthquake, using shaking recorded in Fremont in 1989.

**Tracks:** Engineering Simulations (main), Computational Physics, Scientific Data Visualization

**Links:** Site https://sarthak-bit-coder.github.io/shakelab-fremont/ and code https://github.com/Sarthak-bit-coder/shakelab-fremont

## The problem

I live in Fremont, on the Hayward Fault. USGS reports a 33% chance of a magnitude 6.7 or larger earthquake on it within 30 years. Many older apartments have a "soft story": a first floor opened up for parking. My city requires apartment owners to strengthen these buildings, but most people never see why.

## What it does

ShakeLab Fremont shakes a model building with real ground motion that USGS recorded in Fremont during the 1989 Loma Prieta earthquake. You switch on a soft first story and watch the drift pile into the first floor. You can build it from wood, steel or concrete, and turn the shaking up in a stress test. Then you compare three fixes, check the model against a real hospital, and test the math on a small model with your phone.

## What I found

- With the Fremont record, opening up the first floor raised its peak drift from 0.31% to 1.03%.
- Strengthening the first floor brought it back to 0.35%. A roof damper only reached 0.80%.
- Across 14 recordings, the stronger floor cut drift by a median of 62%, and the damper by 18%. The stronger floor won on all 14.
- Base isolation cut it by 81%, but the building then slides on its base, up to 28 cm in the worst recording.
- With wood, steel and concrete values, the stronger floor still beat the damper on 13, 13 and 14 of 14 recordings.

## The science

Each floor is a mass, and each story is a spring. Newton's second law for all floors at once gives M u'' + C u' + K u = -M r a_g(t). I step it through time with Newmark's average acceleration method, find the natural periods with a Jacobi eigen-solver, and tune the damper with Den Hartog's formulas.

## How I checked it

71 automated tests compare the code with known answers. I also gave the model the 1989 basement motion of the Palo Alto VA Hospital and compared its roof prediction with the real recording. In one direction it did clearly better than a simple guess (62% error against 83%). In the other it did not (84% against 81%). It underestimates the peak in both. The site shows these misses.

Phone Lab finds the known frequency of made-up test signals within 1%. I have not done trials with a physical model yet.

## Challenges

- The first version of the data averaged pairs of samples, which cut the peaks by up to 6%. I rebuilt it from the full USGS files.
- The hospital's two recorders started at slightly different times, so I had to line them up.
- The model matched one direction of the hospital much better than the other. I reported both instead of choosing one.
- I wanted to rank wood, steel and concrete. Then I found that two published period formulas change the order, so the site says not to rank them.
- The page first stayed blank for about 10 seconds while it calculated. Moving that work to a background worker fixed it.

## Accomplishments

- The solver, eigen-solver and Fourier transform are my project's own code, with tests, not a physics library.
- The site works on a phone and with a keyboard, and respects reduced-motion settings.

## Impact

It is free, needs no account or lab equipment, and includes a 40-minute lesson. It is a teaching tool: it can't say whether a real building is safe, and it sends people to a licensed engineer.

## What's next

Let the springs yield, so the model can show damage. Test it on a second earthquake.

## Built with

TypeScript, React, Vite, uPlot, KaTeX, Canvas 2D, Web Workers, Vitest, GitHub Pages, USGS strong-motion data. For the video: Playwright, Blender, FFmpeg, Chatterbox

**Video demo:** https://youtu.be/mMCciHghias

**AI disclosure:** Claude Code (Anthropic) helped write the code, the text, this draft and the video. The video's narration is a computer-generated voice (Chatterbox).
