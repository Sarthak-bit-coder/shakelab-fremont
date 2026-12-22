# ShakeLab Fremont

A browser lab that shakes a model building with ground motion recorded in Fremont, California, during the 1989 Loma Prieta earthquake. It asks how much a soft first story concentrates damage, and which fix reduces it.

Work in progress: the simulation core and its tests are done. The model is linear, so it shows drift demand, not collapse. It is a teaching tool, not engineering advice.

## Run it

Needs Node.js 22.18 or later.

```
npm install
npm run dev
npm test
```

Sources and libraries are in [CREDITS.md](CREDITS.md).
