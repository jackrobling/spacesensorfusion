# Picture Compiler

**[Download the standalone game](https://github.com/jackrobling/spacesensorfusion/raw/refs/heads/main/Picture-Compiler.html)**

Save `Picture-Compiler.html` and open it in a current desktop browser. That one file contains the entire game, including the fonts, worker, model and third-party notices. It runs offline. If GitHub opens a source view, use **Download raw file**.

![HMS Parcae tactical plot during the first watch](docs/plot.png)

[Console research and field guide](docs/console-design.md) · [Rotated 3D view](docs/orbit.png) · [Plan view with live history](docs/plan.png)

[Flight console](docs/flight.png) · [Plant console](docs/plant.png) · [Physics, test results and limitations](docs/dynamics.md)

The desktop display keeps the track register, 3D plot, elevation strip, engineering history, selected record and watch log visible together. The [research notes](docs/console-design.md) explain which decisions came from public submarine and airborne workspace references and Edward Tufte’s work.

## Stand the watch

It is 2223. You have three hours aboard HMS *Parcae* (C72) to make sense of a changing picture, protect civil traffic and keep the ship intact. A watch takes three minutes at the default 60× speed. It starts paused.

1. Open **Briefing** for the field key. Select a track in the register, the 3D plot or the elevation strip. Click a column heading to sort and a class total to filter the register.
2. Request a clue under **Sensors**. Press **Space** or the play button to advance time. The record shows elapsed times and a countdown. The evidence rows show where each clue came from and when it arrived.
3. Select a classification to override the crew. **Release** hands the track back. **Defence** spends game pieces. Orders against civil cards carry the largest penalty.
4. Watch the engineering trends. Compare the four drive baselines at the current ship mass. Select a row to change posture. Open **Engineering → Systems** for the emergency vent. Use the bottom-right controls to end the watch early or restart. Save via **Files → Save JSON** before refreshing. Load the JSON from the same panel to continue offline.

The watch opens in **3D**. Drag to orbit, Shift-drag or use two fingers to pan, and scroll or pinch to zoom. **Plan** shows a top-down view. Each view keeps its own camera settings. Press **0** to reset the current view.

Left and right arrows step through the visible register in its current sort order. Shift and arrows orbit, 1–4 assign IDs, I inspects Parcae and L opens the log. On narrow screens open the **Tracks** and **Track** drawers.

## Fly and manage the ship

- **Flight** shows the actual orbit, attitude and velocity in three dimensions. Drag to rotate the chart, scroll to zoom, or select Plan. The solid line records where you flew. The dashed curve estimates the path if thrust stops now. Enter yaw, pitch and roll and select **Slew** to turn the ship. The camera controls only change your view.
- **Plant** tracks the electrical buses, energy stores, 536 t water jacket, ten equipment modules and 96 radiator cells. Try isolating one pump. Compare the lift motor power, radiator temperature and jacket rate as the second pump takes the remaining load. Hover over a cell for its temperature and condition.
- **Files** includes four editable presets. Try **Refit → Replace with new watch**, then **Flight → Dock Dione → Receive H₂** before you start the clock. At 120 s Pump A fails. Open Plant and select **Repair** on its row. Release the berth to resume powered flight.
- **Replay** starts paused at the chosen second. **Take control** keeps the actions through that second and discards later orders. Save a copy first to keep both versions. **Last save** depends on browser storage permissions for local files. JSON works independently.

To reproduce the screenshots, download the [sample watch](https://github.com/jackrobling/spacesensorfusion/raw/refs/heads/main/docs/flight-watch.json) and choose **Files → Load file**. At 00:26:50 the ship is midway through a turn and Pump B has 30 s of maintenance left. **Replay file** plays back how it got there.

## Model and scope

The embedded worker advances a seeded three-hour watch. The plot compresses distance and enlarges symbols. Range histories use sampled trajectories. Bearings, elevations and distances follow relative motion. The four card phases, clues, identity scores, uncertainty graphics and outcomes remain fictional exercise rules. An exercise deadline is independent of orbital motion.

The [simulation guide](docs/dynamics.md) describes the Earth, Sun and Moon model, civil traffic, power and thermal assumptions, numerical checks and remaining simplifications. The [research report](docs/phase-0.md#physics-checks-and-proposed-corrections) has the original physics references.

For a dense scene try **Files → Belt** with 5,000 minor bodies and 32 civil routes. **Settings** offers a separate 220-track display trial. The inspection model uses WebGL 2 when available and includes a software fallback. Real phone performance is unmeasured.

## Build and check

Use Node.js 24 or later. To reproduce the release, run the following from the repository root.

```sh
npm ci
npm test
npm run build
```

The build writes identical files to `Picture-Compiler.html` and `dist/index.html`. The latter can be served by any static host. Use `npm run dev` while editing. Append `#debug` to the URL for the 2D simulation check. Edit the [scenario bounds](src/sim/scenario.ts) and [exercise deck](src/sim/data.ts). The [research report](docs/phase-0.md) records the library survey, licences and physics references.

The test suite plays twelve seeded watches with mixed inputs by default. Run `WATCH_COUNT=1000 npm test` for the extended sweep. To replay a reported seed, set `WATCH_SEED` to its value and `WATCH_COUNT` to 1.

For browser checks, install Python Playwright and its Chromium or Firefox browser. Run `python3 tests/offline.py --full` for a complete local-file watch with networking disabled. Add `--firefox` to select Firefox or `--software` to disable WebGL. The tests exercise the cameras and mobile drawers, sort 220 records, operate the plant, import and replay saves and restart from the debrief. Run `node tests/benchmark.ts` for the simulation benchmark and `python3 tests/pace.py` for browser timing.
