# Flight, plant and playback

The watch runs entirely inside the HTML file. The embedded worker owns the simulated clock, physical state, exercise deck and order journal. Switching views preserves that state. Opening a dialog pauses the clock. Changing speed changes the number of simulated seconds between display updates. Every elapsed second still runs.

## Reading Flight

![Flight with the propagated path, free coast estimate, traffic and time series](flight.png)

Distances on this chart use a **linear** scale, with 1 Mm equal to 1,000 km. The main Plot uses logarithmic distance so the outer records fit. The orbital view centres on a spherical Earth with the XZ plane as reference and +Y up. The dot and white stroke at C72 give position and body X. The pilot enters yaw around Y, pitch around Z and roll around X in degrees. Angular rates and torques are body components. They can differ from derivatives of the three displayed angles during a compound turn.

The green path samples the ship every 30 s. The dashed curve and apsides use the instantaneous two-body conic. The curve changes as you burn. The shaded strip shows the equatorial cross-section of the planet’s shadow. Actual sunlight uses the three-dimensional position. Tables include objects outside the current window. The traffic rows give **relative** distance and speed, while the state vector uses the planet frame.

| Quantity | Model and limits |
| --- | --- |
| Flight | Double-precision SI state. Velocity Verlet with two gravity evaluations, exact rocket impulse over each mass increment and thrust along the midpoint attitude. The final partial burn is split at exhaustion. The ship uses 10 substeps per simulated second, rising to 20 while turning. |
| Gravity | Earth point mass outside a 6,371 km sphere plus differential accelerations from the Sun and Moon. Circular solar and lunar paths are prescribed. There is no planetary oblateness, drag, relativistic correction or mutual gravity between ships. Hitting the surface ends the watch. |
| Rotation | Unit quaternion, bounded body torques, Euler gyroscopic coupling and diagonal moments that change with mass and radiator extension. Attitude hold is an idealised servo. Structural flex, propellant slosh and detailed actuator mechanics are outside the model. |
| Local world | Two ports, two escorts, 1–32 civil craft and up to 5,000 seeded minor bodies persist for the watch. Fleet and exercise records advance every second. Minor bodies advance in 10 s batches. They are passive test masses with no collisions or fragmentation. The planet, ships and symbols have different display scales. |
| Messages | A civil report records separation at transmission. Its delivery epoch adds that distance divided by light speed. The first subsequent whole-second update presents it. The traffic roster itself is a direct simulation readout. |
| Berthing | At separation ≤5 km and relative speed ≤15 m/s the port takes over final approach. The ship adopts the port state and coasts with it. Transfer moves up to 300 kg/s from finite port supplies into available tank space. Docking and release omit contact dynamics. |
| Exercise | The card schedule governs when records open and resolve. Relative position gives their direction and range. The plot retains up to 40 range samples per ordinary record at 45 s intervals. The 220-track trial omits sampled trails. The classification and scoring rules are fictional. |

## Reading Plant

![The equipment register, energy and temperature histories, and a pump under repair](plant.png)

Power and heat-flow readings cover the last completed simulated second. At time zero those meters await the first tick. A posture change changes the command immediately. Wings move by up to 2.5 percentage points each second. **Auto** follows the posture. The coolant setting commands the available pumps, so a 100% request with one pump isolated gives about half of nominal circulation.

- **Distribution** separates requested power, generation, storage and delivered loads. Each bus carries up to 100 MW at full health. The electrical generator uses a 94% conversion assumption. The two stores hold 360 MJ and 5,400 MJ. Charge and discharge losses heat the equipment. Shortfalls shed optional loads, can stop the drive and reduce the power available to equipment. Inadequate refrigeration loses hydrogen as boil-off.
- **Cold loop** tracks the energy of a 536 t jacket, with 268 t of ice at zero stored energy. The opening 28% load has already melted part of that ice. The temperature stays at 273.15 K through 89.512 GJ, then rises according to the heat capacity of liquid water. The rounded 150 GJ service limit triggers the exercise lock. Excess energy returns to the drive block. The emergency vent spends the separate 90 t reserve and clears jacket heat as a one-use exercise rule.
- **Jacket rate** equals module exchange minus hydrogen cooling, heat lift and the signed return to the drive. Heat stored in equipment can still enter a cooling jacket. In the drive baseline on Plot, Δ MW is only the hotel load minus rated hydrogen cooling. The measured jacket rate includes the other terms.
- **Hot loop** uses a heat pump at half the ideal coefficient of performance. The nominal hot side is 25 K above mean panel temperature with a minimum 35 K lift above the jacket. The compressor adds its work to the heat lifted. Four double-sided wings contain 24 cells each with thermal inertia, neighbour conduction, incident sunlight, temperature-dependent emission and local degradation. The 7,200 m² area at full extension is per face. Each wing row shares the same 280–825 K colour key.
- **Maintenance** takes one spare and 180 s under way. A berth supplies parts and reduces the interval to 60 s. A single crew services one isolated module at a time. Select a module and a nonzero fault second in Files to schedule a failure. Health, fault thresholds, heat capacities, conductances and repair times are scenario assumptions.

The electrical and thermal balance covers onboard stores, equipment, jacket and panels. It includes a stipulated drive waste term of 0.025% of directed jet power. It does not solve fusion plasma, exhaust chemistry, detailed refrigeration, or the full energy budget of a reactor. See the [physics references](phase-0.md#physics-checks-and-proposed-corrections) and [model source](../src/sim/plant.ts).

## Files and reproducibility

**Save JSON** writes the initial scenario, seed, trial flag, elapsed second and accepted orders in execution order. Crew decisions are regenerated. **Load file** reconstructs the displayed time. **Replay file** opens the same journal at the beginning. Use the start-second field to seek, then **Take control** to keep orders through that second. Save the original before branching. The optional browser copy may be unavailable or tied to one local path.

The worker validates the format, numeric bounds, command sequence and complete timeline before replacing the watch. Version 1 accepts up to 20,000 orders and files under 4 MB. Keep a copy of the HTML with important recordings because future physics or deck changes can affect replay. Camera position, selection, playback speed and sound are local display preferences.

## Verification

The numerical suite checks orbital closure, quaternion norm, partial burns, docking mass, heat balance, saturation, power failures, repairs and replay equivalence. The energy test reconciles each of 3,100 seconds to within 0.0000001 MJ. This checks bookkeeping within the stipulated model. Physical constants and scenario parameters have different levels of certainty.

Run the following in a built checkout with Node 24 and Python Playwright.

```sh
WATCH_COUNT=1000 npm test
node tests/benchmark.ts
python3 tests/offline.py --full
python3 tests/offline.py --software
python3 tests/offline.py --firefox
python3 tests/pace.py
```

### Measurements on 13 December 2026

One Linux cloud run with Node 24.22.3 advanced all 10,800 s and cloned a snapshot every 18 simulated seconds, equivalent to the 60 ms worker cadence at 300×. The benchmark excludes drawing.

| Workload | Wall time | 95th percentile per update |
| --- | ---: | ---: |
| Standard watch | 0.59 s | 1.86 ms |
| 5,000 minor bodies and 32 civil routes | 1.36 s | 3.30 ms |
| Same world plus the 220-record trial | 2.44 s | 5.85 ms |

In headless Chromium 151 at 1440 × 900 with networking disabled, the Belt preset kept roughly 300× on Flight, Plant and Plot over five seconds each. The 95th percentile between animation callbacks was 16.8 ms or less. The timer is sampled from the visible clock so a short run can differ by several worker updates. Animation callbacks measure browser scheduling opportunities. Fresh simulated state arrives about 17 times per real second. Wall time varies with hardware and browser load.

The offline controls passed in Chromium, Firefox and Chromium with WebGL disabled. The unattended Chromium run completed with 52 records, 74% hull and zero civil breaches. The simulation sweep used 1,000 seeds and mixed inputs. The downloadable sample and screenshots use the same seven orders.
