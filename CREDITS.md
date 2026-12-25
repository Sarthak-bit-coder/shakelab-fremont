# Credits

**AI disclosure:** Claude Code (Anthropic) helped write the code and documentation.

**Earthquake data:** U.S. Geological Survey, National Strong-Motion Project. Brady, A.G., and Mork, P.N., 1990, Loma Prieta, California, earthquake October 18 (GMT), 1989; processed strong-motion records, volume 1: USGS Open-File Report 90-247. Also Maley, R., and others, 1989, USGS Open-File Report 89-568. Processing is described in `public/data/README.md`.

**Material values**

- Federal Emergency Management Agency, 2000, Prestandard and Commentary for the Seismic Rehabilitation of Buildings, [FEMA 356](https://www.nehrp.gov/pdf/fema356.pdf): natural period (equation 3-7), typical drifts (table C1-3) and damping (section 1.6.1.5.3).
- FEMA National US&R Response System, Structural Collapse Technician training, [module 2a](https://www.fema.gov/pdf/emergency/usr/module2a.pdf): weights of common building construction.
- USDA Forest Products Laboratory, 2021, [Wood Handbook, chapter 5](https://research.fs.usda.gov/download/treesearch/62244.pdf), FPL-GTR-282: stiffness of paper birch and basswood.
- Porter, J.H., and others, 2019, Influence of infill properties on flexural rigidity of 3D-printed structural members, Virtual and Physical Prototyping, [doi 10.1080/17452759.2018.1537064](https://doi.org/10.1080/17452759.2018.1537064): bending stiffness of PLA.

**Libraries**

| Library | License | Use |
|---|---|---|
| React, React DOM | MIT | Page |
| uPlot | MIT | Charts |
| KaTeX | MIT | Equations |
| Barlow (@fontsource/barlow) | OFL-1.1 | Typeface |
| Vite, @vitejs/plugin-react | MIT | Build |
| Vitest | MIT | Tests |
| fast-check | MIT | Random inputs in tests |
| TypeScript | Apache-2.0 | Language |
| @types/node, @types/react, @types/react-dom | MIT | Type definitions |
| @playwright/test | Apache-2.0 | Films the app for the demo video |

**Demo video**

The narration is a computer-generated voice: the built-in voice of [Chatterbox Turbo](https://github.com/resemble-ai/chatterbox) (Resemble AI, MIT). Claude Code helped write the narration and the scripts that make the video. [Blender](https://www.blender.org) (GPL) rendered the 3D intro, and [FFmpeg](https://ffmpeg.org) (GPL build) joined the pictures and sound. The labels use Arial. None of these tools is part of the site.
