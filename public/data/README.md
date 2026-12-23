# Data for ShakeLab Fremont

## loma-prieta-1989.json (about 1 MB)

These are real ground-motion recordings from the 1989 Loma Prieta earthquake, taken from the USGS National Strong-Motion Project's corrected accelerograms ("vol_2" files):
https://escweb.wr.usgs.gov/nsmp-data/data_sets/891018_1.html
The download used was https://ca.water.usgs.gov/nsmp/891018_1/sma-1/zips/corr_sma-1.zip

- The original files are 200 samples per second in cm/s². They were converted to m/s² and every sample is kept. Only horizontal components are included. (Until December 22, 2026 this file held 100 samples per second, made by averaging pairs, which cut the peaks by up to 6%.)
- The download's SHA-256 is `cbb8ee1ad19fe1c324a139c62c8afd5086f6e8f91932e5114e929d0bc6142c66`.
- The conversion script is `tools/convert_usgs_smc.py`, so the processing can be shown and repeated.
- Every record's peak matches its stated PGA to the third decimal. A test checks this.
- Format: `{event, source, citation, license, processing, records:[{id, name, usgsStationName, recorder, component_deg, sampleRateHz, units, pga_g, durationS, acc:[...]}]}`

| id | Station | Component (degrees) | PGA (g) | Notes |
|---|---|---|---|---|
| 2261a, 2261c | Fremont, Emerson Court (Calaveras Array) | 180, 90 | 0.145, 0.194 | Recorded in Fremont, 56 km from the epicenter. This is the main record. |
| 0430a, 0430c | Hayward City Hall, ground north | 64, 334 | 0.050, 0.052 | Hayward Fault city, weaker shaking |
| 4053a, 4053c | Sunnyvale, Colton Ave | 360, 270 | 0.219, 0.214 | |
| 2803a, 2803c | Anderson Dam, downstream | 333, 243 | 0.244, 0.250 | Closest to the epicenter (27 km) |
| 2895a, 2895c | Emeryville, 6363 Christie Ave (ground) | 350, 260 | 0.214, 0.260 | Soft bay mud site |
| 0111a, 0111c | San Francisco, Fire Station 17 | 360, 270 | 0.106, 0.072 | |
| 0605a, 0605c | Palo Alto VA Hospital Bldg 1, **basement** | 302, 212 | 0.348, 0.385 | Validation input |
| 0853a, 0853c | Palo Alto VA Hospital Bldg 1, **roof (7th floor)** | 302, 212 | 1.173, 0.839 | Validation target |

**Validation pair.** The basement and roof recordings of the same building let the app check its model against a real building. A quick check found the roof-to-basement transfer function peaks at about 1.37 Hz in both directions, with roughly 6 to 7 times amplification. That is the building's measured first mode. Recompute it in the app rather than copying it.

**Citation.** Brady, A.G., and Mork, P.N., 1990, Loma Prieta, California, earthquake October 18 (GMT), 1989; processed strong-motion records, volume 1: USGS Open-File Report 90-247. Also Maley, R., and others, 1989, USGS Open-File Report 89-568. USGS data is a US Government work, generally public domain, so credit USGS as the source.

## Facts checked for the site (cite these sources)

- The Hayward Fault runs through Fremont, Hayward, Oakland, Berkeley, San Jose and other cities. The 1868 rupture began in Fremont's Warm Springs area. Large quakes have come roughly every 140 years, and a repeat of 1868 would affect more than 5 million people. Source: California Geological Survey fact sheet, https://www.conservation.ca.gov/index/Pages/HaywardFaultFactSheet.aspx
- There is a 33% chance of an M6.7 or larger earthquake on the Hayward Fault within 30 years (2014 Working Group on California Earthquake Probabilities). The last large one was M6.8 in 1868. USGS HayWired is an M7.0 Hayward scenario. Source: https://www.usgs.gov/publications/haywired-earthquake-scenario-earthquake-hazards
- Fremont Municipal Code chapter 15.75 is the soft-story residential retrofit ordinance. It covers wood-frame multi-unit buildings built before 1978 with open ground floors, such as tuck-under parking. Retrofits are mandatory for apartments (three or more units) and voluntary for condos. After a notice from the city, apartment houses with more than 10 units or more than two stories have 24 months to get a permit and 48 months to finish; smaller ones have 36 and 60 months. Source: https://codepublishing.com/CA/Fremont/html/Fremont15/Fremont1575.html
- Thousands of Bay Area soft-story buildings are still not retrofitted. A weak open ground floor can collapse in a quake. Source: KQED, 2019, updated 2024, https://www.kqed.org/science/1949350/thousands-of-one-type-of-building-still-at-risk-of-collapse-in-bay-area-earthquake

The Loma Prieta epicenter was in the Santa Cruz Mountains, on the San Andreas system, not the Hayward Fault. A Hayward quake would be much closer to Fremont, so shaking there would likely be stronger than this record. Any scaled "what-if" must be labeled as a scaled 1989 record, not a prediction.
