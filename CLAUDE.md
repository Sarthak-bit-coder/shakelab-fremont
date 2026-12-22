# CLAUDE.md: ShakeLab Fremont

This file holds the standing instructions for this project. Claude Code loads it automatically every session.

## How to run this project (read first, every session)

- When the user says **start**: do First-time setup below, then begin Milestone 1.
- When the user says **continue**, or this isn't the first session: read `NOTES.md`, which logs progress, and resume at the next unfinished milestone. Don't redo finished work.
- After each milestone: update `NOTES.md` with what was done, the commands to run, open issues and the next milestone. Commit with git, locally only. Then stop and explain to the user.
- Never push, publish, deploy or create accounts without asking the user first.

## First-time setup

1. Check `node -v` (22 or later), `git --version` and `npm -v`. If one is missing, tell the user what to install and stop.
2. Run `git init` if needed. Scaffold Vite + React + TypeScript **into this folder** without deleting the existing `public/data/`, `tools/`, `docs/`, `.mcp.json`, `.claude/`, `CLAUDE.md` and `START-HERE.md`. Scaffold into a temp folder and move the files in if needed. Add a `.gitignore` for node_modules and dist.
3. Install the libraries listed under Stack, after checking their current versions and licenses on npm.
4. Check which tools you have. If Playwright MCP tools aren't available, tell the user to approve the `playwright` server or run `claude mcp add playwright -- cmd /c npx -y @playwright/mcp@latest`. If the frontend-design skill isn't loaded, tell the user to run `/plugin install frontend-design@claude-plugins-official`. Optional: Context7 for library docs (`npx ctx7 setup --claude`). Don't block on optional tools.
5. For Phone Lab on a real phone, the page needs HTTPS: use `@vitejs/plugin-basic-ssl` and `vite --host` so the user's phone can open the dev server on the same Wi-Fi, and explain the certificate warning. Or test Phone Lab after deploying.
6. Create `NOTES.md`, `CREDITS.md` and `README.md` stubs.

---

You are building my solo entry for the **Computational Science Challenge 2026** on Devpost. I'm a high school student in Fremont, California, and I must be able to explain every equation and line of code to a judge. Work through the milestones in order. After each one, stop, show me what works, explain the science in plain language, and wait for me.

## Contest facts

- The deadline is **December 26, 2026 at 12:00 AM Pacific**, which is midnight at the end of December 25. Aim to be submittable by the evening of December 24.
- Judging: innovation and creativity 25%, technical implementation 25%, scientific and mathematical accuracy 20%, real-world impact 20%, presentation and documentation 10%.
- Tracks this fits: **Engineering Simulations** (main), Computational Physics, Scientific Data Visualization. The host's mission is making STEM accessible to students without lab resources. The themes are Beginner Friendly and Education.
- The submission needs a title, a description (problem, solution, scientific principles, impact), a source code link, a demo (video, screenshots or an interactive demo), the technologies used, and challenges and accomplishments.
- All work must be made during the contest period, which opened December 9. Libraries, datasets and AI tools are allowed with disclosure. Keep `CREDITS.md` up to date, and say in it that Claude Code helped write the code.

## The problem

Fremont sits on the Hayward Fault. The 1868 M6.8 rupture began in Fremont's Warm Springs area, and USGS gives a 33% chance of an M6.7 or larger quake on the fault within 30 years. Many older apartment buildings have a **soft story**: a ground floor opened up for tuck-under parking, which is much less stiff than the floors above. In an earthquake, the sideways movement piles up in that one floor, and it can collapse. Fremont Municipal Code chapter 15.75 requires apartment owners to retrofit these buildings. Most residents, students and even owners never see why.

## The project

**ShakeLab Fremont** is a free browser lab that shakes a model building with **real ground motion recorded in Fremont during the 1989 Loma Prieta earthquake**. Visitors can see where the building bends, compare fixes, and check the model against a real building and a physical model they build themselves.

The question it answers: **how much does a soft first story concentrate damage, and which fix actually reduces it: stiffening the first floor, a tuned mass damper on the roof, or base isolation?**

## Data, already in the repo (do not download other data)

- `public/data/loma-prieta-1989.json` holds 16 real USGS records at 100 samples/s in m/s². Its format and sources are in `public/data/README.md`. Read the README first.
- The main input is **2261c** (Fremont, Emerson Court, 90°, PGA 0.194 g). Let users pick other stations.
- The validation pair is **0605a** (Palo Alto VA Hospital basement, 302°) and **0853a** (the same building's roof, 302°).
- Cite USGS on the site and in `CREDITS.md` using the citation in the README.

## The model (all in `src/sim/`, pure TypeScript, no UI imports)

Use SI units. Put every default in one documented config file.

1. **Shear building:** N stories (1 to 6, default 3), floor masses m_i (default 60,000 kg), story stiffnesses k_i (default 6e7 N/m), story height 3 m. The soft-story factor multiplies k_1 (default 0.3).
2. **Damping:** Rayleigh damping at 5% in the first two modes.
3. **Ground motion:** the equation of motion is M u'' + C u' + K u = -M r a_g(t), with u measured relative to the ground.
4. **Time stepping:** Newmark average acceleration (gamma 1/2, beta 1/4), which is unconditionally stable. Allow resampling to a smaller dt.
5. **Modes:** generalized eigenproblem K phi = omega² M phi. Show the periods and mode shapes.
6. **Outputs:** interstory drift ratio (story drift divided by height) per story over time, its peak, base shear, and roof acceleration. Show reference drift lines at 0.5%, 1.5% and 2.5%, labeled as rough damage guides, not code limits. Cite where they come from, or call them illustrative.
7. **Fixes to compare:**
   - **First-floor retrofit:** raise the soft-story factor, for example 0.3 to 0.8.
   - **Tuned mass damper:** an extra degree of freedom on the roof with mass ratio mu (default 5%), tuned with Den Hartog's formulas for frequency ratio and damping. Show the formulas.
   - **Base isolation:** an isolator layer under the first floor with a low stiffness, giving an isolated period of about 2.5 s, and its own damping (default 15%). Report isolator displacement too, since it has to fit a moat.
8. **Response spectrum:** compute the 5%-damped pseudo-acceleration spectrum of the chosen record, and mark the building's first-mode period on it.
9. **This model is linear.** Real buildings yield and crack. Say so clearly next to the results. Do not claim collapse or no collapse. Talk about drift demand.

A prototype I ran with the Fremont record 2261c and the defaults above (ignoring a few details) gave these peak first-story drifts: regular building about 0.3%, soft story about 1.0%, soft story with a 5% damper about 0.9%, and first-floor retrofit about 0.35%. Scaled 3x as a stronger what-if, the soft story reached about 3.1% against about 0.9% for the regular building. The story: **fix the first floor rather than adding a gadget to the roof**. Use these only as a sanity check. Never hard-code them. Report what the real code gives, including if a fix works better than expected.

**Scaled what-ifs:** a slider can scale the record (1x to 3x). Label it "Loma Prieta Fremont record scaled by N", never "Hayward earthquake prediction". Explain that a Hayward quake would be much closer to Fremont, so shaking would likely be stronger.

## Validation (the scientific accuracy score depends on this)

1. **Real building:** compute the roof-to-basement transfer function from the Palo Alto VA pair with Welch averaging. A quick check found a peak near 1.37 Hz, but recompute it. Fit a simple model to that peak: a 7-story uniform shear building, choosing stiffness to match the frequency and damping to match the peak width. Then drive the model with the basement record and compare the predicted roof acceleration with the measured roof record, in the time domain and as spectra. Report the error metrics honestly, including where it misses.
2. **Phone Lab with my physical model:** use `DeviceMotionEvent` to record acceleration from a phone taped to the top of my model. iOS needs a permission request on a button click and HTTPS. Find the peaks in the free vibration after a tap: show the spectrum, estimate natural frequency, and estimate damping with the log decrement. I'll enter the mass and stiffness I measured, and the site predicts the frequency from the same model code. It then shows a table of trials comparing measured and predicted frequency, for a regular model and a soft-story model. If the sensor or permission is unavailable, let me upload a CSV recording instead. Don't store or upload anything.
3. **Unit tests (Vitest):**
   - A single-degree-of-freedom system matches the analytic free vibration and the steady-state harmonic response.
   - Newmark's energy balance holds within tolerance for an undamped system.
   - Eigenvalues for a 2-story case match a hand calculation.
   - The Den Hartog tuned damper reduces the steady-state peak versus the same building without it.
   - Response spectrum values match a known example within tolerance.
   - Reading the JSON gives the stated PGA for each record.

## The site (one page, in this order)

1. **Shake it:** the first screen is the live experiment, not a marketing hero. It shows an animated side view of the building, with sway exaggerated and labeled as such, and the stories colored by drift. Below it are the ground motion, the drift-over-time trace, and controls for the record, scale, number of stories, soft-story factor, fix type and play/pause. The key moment: flip "soft first story" on and watch the drift pile into floor 1.
2. **Compare fixes:** peak drift per story for each option side by side, plus base shear and isolator displacement.
3. **Is the model right?** The Palo Alto VA validation, then Phone Lab.
4. **Fremont's soft-story problem:** the facts, with sources, and what chapter 15.75 requires. Send people to a licensed engineer for real decisions. This site is a teaching tool.
5. **How it works:** equations rendered with KaTeX and explained briefly, plus assumptions and limits.
6. **For teachers:** a 40-minute classroom activity using the site and a popsicle-stick model.

Design it like a precise engineering instrument: light background, dark ink, one warning accent for high drift, tabular numbers, and axis labels with units. Avoid purple gradients, glowing cards, emoji and stock photos. It must work at 375 px wide, with a keyboard and visible focus, WCAG AA contrast and `prefers-reduced-motion`. Don't use color as the only signal: also show drift as numbers.

## Stack

- **Vite + React + strict TypeScript**, deployed as a static site with no backend, accounts or tracking.
- **Charts:** uPlot (MIT) for fast time-series plots. **Equations:** KaTeX (MIT). **Animation:** Canvas 2D, no 3D library needed.
- **Math:** write the Newmark solver, eigen-solver (Jacobi is fine for up to 8x8) and FFT yourself in `src/sim/`, so I can explain them. `ml-matrix` (MIT) is allowed for checks in tests only.
- Run long computations, such as spectra and comparing all fixes, in a **Web Worker**.
- **Tests:** Vitest. **Browser checks:** use the Playwright MCP to load the site, click through every section at desktop and 375 px widths, and save screenshots to `docs/screenshots/` for Devpost.
- Use the **frontend-design** skill for the visual design, within the rules above. Use **Context7** for current library docs if it's installed.
- Check each library's current version and license with npm before adding it, and list it in `CREDITS.md`.

## Milestones (stop after each)

1. Load the data, build the simulation core, and pass all the tests. Show a plain plot of the Fremont record and a 3-story drift trace.
2. Run the experiment from the command line: all fixes, all records, at scales 1x and 2x, with results saved as JSON. Show me the table before building the UI, and tell me if anything looks physically wrong.
3. Run the Palo Alto VA validation. Show me the fit and the errors.
4. Build the "Shake it" section.
5. Build Compare fixes, How it works, the soft-story facts and For teachers.
6. Build Phone Lab, tested first with a synthetic damped sine at a known frequency, then stop so I can do my physical trials.
7. Accessibility and phone checks with Playwright, a production build, and deploy instructions for Vercel or GitHub Pages. **Ask before publishing or pushing anything.**
8. Write `README.md` (problem, method, validation, results, limits, how to run), `CREDITS.md`, a draft Devpost description, and a 2-minute video script that opens with the soft-story moment. Use only numbers the final code produced.

If time runs short, cut For teachers first, then base isolation, then extra stations. Never cut the tests, the Palo Alto validation, the limits section or the source citations.

Keep `NOTES.md` with challenges, decisions and technologies used as you go, for the Devpost form.

Start with milestone 1. Before coding, tell me your plan in under 10 lines and flag anything in this model you think is wrong.
