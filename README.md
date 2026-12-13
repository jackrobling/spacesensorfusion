# Picture Compiler

**[Download the standalone game](https://github.com/jackrobling/spacesensorfusion/raw/refs/heads/main/Picture-Compiler.html)**

Save `Picture-Compiler.html` and open it in a current desktop browser. That one file contains the entire game, including the fonts, worker, model and third-party notices. It runs offline. If GitHub opens a source view, use **Download raw file**.

![HMS Parcae tactical plot during the first watch](docs/plot.png)

[Console research and field guide](docs/console-design.md) · [Rotated 3D view](docs/orbit.png) · [Plan view with live history](docs/plan.png)

The desktop display keeps the track register, 3D plot, elevation strip, engineering history, selected record and watch log visible together. The [research notes](docs/console-design.md) explain which decisions came from public submarine and airborne workspace references and Edward Tufte’s work.

## Stand the watch

It is 2223. You have three hours aboard HMS *Parcae* (C72) to make sense of a changing picture, protect civil traffic and keep the ship intact. A watch takes three minutes at the default 60× speed. It starts paused.

1. Open **Briefing** for the field key. Select a track in the register, the 3D plot or the elevation strip. Click a column heading to sort and a class total to filter the register.
2. Request a clue under **Sensors**. Press **Space** or the play button to advance time. The record shows elapsed times and a countdown. The evidence rows show where each clue came from and when it arrived.
3. Select a classification to override the crew. **Release** hands the track back. **Defence** spends game pieces. Orders against civil cards carry the largest penalty.
4. Watch the engineering trends. Compare the four drive baselines at the current ship mass. Select a row to change posture. Open **Engineering → Systems** for the emergency vent. Use the bottom-right controls to end the watch early or restart. Refreshing the file resets the watch.

The watch opens in **3D**. Drag to orbit, Shift-drag or use two fingers to pan, and scroll or pinch to zoom. **Plan** shows a top-down view. Each view keeps its own camera settings. Press **0** to reset the current view.

Left and right arrows step through the visible register in its current sort order. Shift and arrows orbit, 1–4 assign IDs, I inspects Parcae and L opens the log. On narrow screens open the **Tracks** and **Track** drawers.

## Model and scope

- The seeded simulation runs at one simulated second per tick in an embedded worker. The four phases use authored cards, abstract defence pieces, fictional spectrum glyphs and scripted arrival times. The confidence bars are game scores. The debrief reveals the cards and the score breakdown. There is one single-player scenario.
- Numbers on the plot are scenario kilometres. Radial positions are compressed for readability. Symbols are enlarged. Range trails connect the opening and current distances. Optional uncertainty ellipses are illustrative. The inspection view has its own scale.
- The drive uses the [ideal jet assumptions and mass budget](docs/phase-0.md#physics-checks-and-proposed-corrections). The starting mass is 2,018 t. Propellant use changes acceleration. Sprint deploys all four wings. Cruise, Combat and Sprint draw from the same reserve. The nominal load includes an expendable 90 t vent reserve. Venting is a one-use game reset of stored heat.
- The [thermal model and cited calculations](docs/phase-0.md#physics-checks-and-proposed-corrections) use a half-frozen 536 t jacket, a 27 K rise after melting and a rounded 150 GJ capacity. Cooling uses normal hydrogen at 0.1 MPa. Station loads are scenario values. Radiator flux, ideal heat-pump work and sail drift are reference tests. The fictional fusion plant does not model every energy loss.
- The 220-track trial is under **Settings**. The plot reduces labels and detail for crowded scenes. Real phone performance is unmeasured. WebGL 2 is preferred. A software fallback projects the same model.

## Build and check

Use Node.js 24 or later. To reproduce the release, run the following from the repository root.

```sh
npm ci
npm test
npm run build
```

The build writes identical files to `Picture-Compiler.html` and `dist/index.html`. The latter can be served by any static host. Use `npm run dev` while editing. Append `#debug` to the URL for the 2D simulation check. Tune the scenario in [data.ts](src/sim/data.ts). The [research report](docs/phase-0.md) records the library survey, licences and physics references.

The test suite plays twelve seeded watches with mixed inputs by default. Run `WATCH_COUNT=1000 npm test` for the extended sweep. To replay a reported seed, set `WATCH_SEED` to its value and `WATCH_COUNT` to 1.

For browser checks, install Python Playwright and its Chromium or Firefox browser. Run `python3 tests/offline.py --full` for a complete local-file watch with networking disabled. Add `--firefox` to select Firefox or `--software` to disable WebGL. The tests compare rendered camera views, check mobile drawer layouts, sort the 220-track register during playback and restart from the debrief.
