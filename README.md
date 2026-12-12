# Picture Compiler

**Phase 0 · Research for review · 12 December 2026**

I recommend **Three.js and TypeScript** for HMS *Parcae* (C72). Use a compressed 3D plot out to 300,000 km and a separate metre-scale inspection view. The first decision is thermal storage. If melting ice alone supplies 150 GJ, the drive and water leave just **102 tonnes** of a 1,550 t dry mass for hull, crew and equipment.

This review covers software, spaceflight, light travel and heat. Real combat sensing, guidance, countermeasures and weapon effects remain unvalidated. I propose fictional clues and abstract ratings for those interactions. No game code or assets have been added.

## Engine shortlist

Dates link to the latest default-branch commits seen on 12 December 2026 UTC, including translations and documentation. All projects were unarchived. Mobile performance still requires device tests.

| Engine | Licence | Last commit | Scale and instancing | Mobile browser trade-off |
| --- | --- | --- | --- | --- |
| **Three.js** | [MIT][threeLic] | [12 Dec 2026][threeRev] | [WebGL 2 and log depth][threeRender], [InstancedMesh][threeInst]. Supply camera-relative positions. | Direct control over draw calls and resolution. Log depth can disable early fragment rejection. |
| Babylon.js | [Apache 2.0][babylonLic] | [10 Dec 2026][babylonRev] | [Floating origin and high-precision matrices][babWorld2], [log depth][babDepth], [thin instances][babInst]. | Strongest built-in option for continuous flight. Thin instances share visibility and favour static groups. |
| PlayCanvas Engine | [MIT][pcLic] | [12 Dec 2026][pcRev] | Rebase before [32-bit matrices][pcSrc]. [Hardware instancing][playInst] on WebGL 2. | [Batching helps on phones][playPerf]. All instances in a batch are submitted together. |
| Godot 4 | [MIT][godotLic] | [11 Dec 2026][godotRev] | [MultiMesh][godInst] and optional [double-precision builds][godWorld]. | [Web export][godWeb] uses WebAssembly and the Compatibility renderer. Double precision adds CPU and memory cost. |
| Bevy | [MIT or Apache 2.0][bevyLic] | [12 Dec 2026][bevyRev] | [Automatic instancing][bevyInst], [32-bit transforms][bevyTransform]. [big_space][bigSrc] adds grids and a floating origin ([dual licence][bigLic], [8 Oct 2026][bigRev]). | [WebAssembly][bevySrc] adds download and start-up work. Test WebGL 2 separately from WebGPU. |

### How the plot would work

- Keep positions in metres using [64-bit numbers][js]. Preserve direction and plot [compressed distance][unimap] as `log1p(range / scale)`. Show true kilometres on labels and rings. Measure separation using original positions.
- Subtract the camera position in plot space before uploading [geometry][ceseye]. Test [log depth][cesium] for surface flicker. Use fixed-size symbols for metre-scale objects and a separate camera for inspection.
- Batch original screen-facing symbols. Use [shape and colour][hierarchy] and respect [reduced motion][preduced]. At 60 fps the budget is 16.7 ms per frame. Test sustained pan and zoom with 200+ moving symbols, translucent overlays and inspection open, using touch and keyboard.

## Other candidates

| Project | Licence | Last commit | What to learn and what to avoid |
| --- | --- | --- | --- |
| [Stone Soup][stoneSrc] | [MIT][stoneLic] | [10 Dec 2026][stoneRev] | Separate scenario data from evaluation. Python framework, no direct web port proposed. |
| [FilterPy][filterSrc] | [MIT][filterLic] | [27 Oct 2026][filterRev] | Small numerical examples make useful tests. [Python scientific dependencies][fpy] add packaging work. |
| [piercus/kalman-filter][kalmanSrc] | [MIT][kalmanLic] | [14 Nov 2024][kalmanRev] | Browser and Node support. Limited recent activity. Latest [npm release][kal] was May 2023. |
| [Orbiter][orbiterSrc] | [MIT core, LGPL D3D9 client][orbiterLic] | [29 Nov 2026][orbiterRev] | Separate wall time from simulation time. Its native renderer is a poor web fit. |
| [Pioneer][pioneerSrc] | [GPLv3][pioneerLic] | [30 Nov 2026][pioneerRev] | Study local reference frames. A full hierarchy adds little to one ship-centred plot. |
| [Naev][naevSrc] | [GPLv3 with exceptions][naevLic] | [12 Dec 2026][naevRev] | Study label collision handling. Repeated layout during rotation could be costly. |
| [Endless Sky][endlessSrc] | [GPLv3+, mixed assets][endlessLic] | [12 Dec 2026][endlessRev] | Data-defined panel anchors. Recheck small screens and asset rights. |
| [Oolite][ooliteSrc] | [GPLv2+, dual terms for art and configuration][ooliteLic] | [8 Dec 2026][ooliteRev] | Validate instrument layouts against a schema. Draw original instruments. |
| [milsymbol][milsymbolSrc] | [MIT][milsymbolLic] | [4 Dec 2026][milsymbolRev] | APP-6 and MIL-STD-2525 in JavaScript. Check small-size legibility and edition differences. |
| [mil-sym-ts][miltsSrc] | [Apache 2.0][miltsLic] | [1 Dec 2026][miltsRev] | TypeScript alternative for 2525D/E and APP-6D. APP-6E support is partial. |

### Recommended tools

[Three.js r187][regis] gives direct control over both views. Babylon.js is the fallback for seamless travel between scales. Use TypeScript ([Apache 2.0][tsLic], [11 Dec][tsRev]), [Vite for static builds][viteBuild] ([MIT][viteLic], [11 Dec][viteRev]) and [Node tests][nodeTest] ([MIT plus third-party terms][nodeLic], [12 Dec][nodeRev]).

Run a seeded, fixed-step simulation in a [worker][mdnWorker] with JSON settings and no rendering dependencies. Replay identical commands at different speeds to check determinism. Log fictional clues, competing interpretations and player decisions. Reveal the underlying scenario in the debrief.

## Physics checks and proposed corrections

These calculations use the brief’s inputs. Alternative values are proposals for review.

| Check | Result and proposed treatment |
| --- | --- |
| Ideal drive | [NASA Glenn][nasaIsp] gives `vₑ = Isp × g₀`. Use [9.80665 m/s²][nistG] internally. For a single-speed jet with negligible [pressure thrust][nasaThrust], [kinetic energy][openKinetic] per [unit time][pwr] gives `Pjet = ṁvₑ²/2`, `F = 2Pjet/vₑ` and `ṁ = F/vₑ`. |
| Mass and gears | [Acceleration varies with mass][newton]. The three gears give **0.0113, 0.0227 and 0.1889 g** at **2,018 t**, falling to **0.00953, 0.0191 and 0.1589 g** at **2,400 t**. Full sprint gives 3.739 MN and 317.7 kg/s, close to the quoted 317.5. A 468 t reserve lasts 24.55 min. Specify whether sprint redeploys the radiators to lift the half-power limit. |
| Transit | [Δv = vₑ ln(m₀/m₁)][nasaDelta] gives **85.75 km/s** for gear 1 from 2,400 to 1,550 t. Over [0.5 au][jpl], [0.01 g with midpoint reversal][openAcc] takes 20.2 days but needs 171.3 km/s. For 30 days, use 0.009 g for 4.44 days at each end and coast for 21.12 days. This needs 67.75 km/s in a straight line without gravity. |
| Fusion balance | [NASA NIAC tables 22 and 26][dfdPDF] give 0.75 and 1.07 kW/kg of **fusion** power. The fictional 40 kW/kg of **jet** power implies a 550 t drive. After jet power and drive radiators, 36.7 − 22 − 2.65 leaves **12.05 GW**. Account for electrical extraction, escaping energy and [on-board heat][nasaRad] separately. |
| Radiators and pump | [2εσT⁴][openHeat] assumes both faces radiate freely to cold space. Use [NIST σ][nistSB]. At [half the ideal cooling coefficient][phCarnot], lifting 15 MW from **350 K** to 700 K takes 30 MW and [rejects 45 MW][openPump]. From **300 K** it takes 40 MW and rejects 55 MW. |
| Hydrogen | [NIST normal hydrogen at 0.1 MPa][hydrogen] gains **3.962 MJ/kg** from 20 to 300 K. That gives 36.3 MW and 1.26 GW of cooling in gears 2 and 3. Keeping 4.4 MJ/kg requires a separate pressure and composition assumption. |
| Water jacket | [Melting ice][openPhase] absorbs 334 kJ/kg. A half-frozen 150 GJ jacket requires **898 t** for melting alone or **536 t** if the water then [warms by 27 K][heatcp]. Include retained water in dry mass. |
| Endurance | [Energy divided by power][pwr] gives **30.5 min at 82 MW** or **2.31 h at 18 MW** for 150 GJ. Another 43 min at 82 MW needs **212 GJ** of extra heat removal. Budget expendable water separately. |
| Light and sunlight | One light-second is [299,792.458 km][nistC]. Round only for display. An [ideal flat reflector facing the Sun][phPress2] has `a = 2S/(c × areal density)`. At [1,361 W/m²][iauPdf] and 25 g/m², [drift from rest][openAcc] is 181.6 m in 1,000 s. |
| Clock | Three simulated hours at ×60 take **three real minutes**. Pausing must leave the simulation clock and random sequence unchanged. |

## Decisions before Phase 1

1. Adopt current-mass acceleration, a 350 K pump inlet, a 536 t jacket and the NIST hydrogen reference case? The cooling rates and endurance would change.
2. Would you accept fictional combat clues and abstract difficulty settings in place of the real-world combat calculations?
3. Start with **one single-player watch**, or plan a campaign or multiplayer from the outset?
4. Prioritise **desktop with touch support** or phone-first play? Which phone and browser should set the 60 fps target?

**Paused for review.** The next milestone would be the headless simulation and its unit tests.

[threeLic]: https://github.com/mrdoob/three.js/blob/ff444bfabf7656fd279d354d2d3905ac52fc2449/LICENSE
[threeRev]: https://github.com/mrdoob/three.js/commit/ff444bfabf7656fd279d354d2d3905ac52fc2449
[threeRender]: https://threejs.org/docs/pages/WebGLRenderer.html
[threeInst]: https://threejs.org/docs/pages/InstancedMesh.html
[babylonLic]: https://github.com/BabylonJS/Babylon.js/blob/2c3be5fdd7b47864b5ac148acca262d921c07065/license.md
[babylonRev]: https://github.com/BabylonJS/Babylon.js/commit/2c3be5fdd7b47864b5ac148acca262d921c07065
[babWorld2]: https://doc.babylonjs.com/features/featuresDeepDive/scene/large_world
[babDepth]: https://doc.babylonjs.com/features/featuresDeepDive/materials/advanced/logarithmicDepthBuffer/
[babInst]: https://doc.babylonjs.com/features/featuresDeepDive/mesh/copies/thinInstances/
[pcLic]: https://github.com/playcanvas/engine/blob/8ef86f202948b3a7720c3f8b7869f2ca1c2b40de/LICENSE
[pcRev]: https://github.com/playcanvas/engine/commit/8ef86f202948b3a7720c3f8b7869f2ca1c2b40de
[pcSrc]: https://github.com/playcanvas/engine/blob/8ef86f202948b3a7720c3f8b7869f2ca1c2b40de/src/core/math/mat4.js
[playInst]: https://developer.playcanvas.com/user-manual/graphics/advanced-rendering/hardware-instancing/
[playPerf]: https://developer.playcanvas.com/user-manual/optimization/guidelines/
[godotLic]: https://github.com/godotengine/godot/blob/f2547cfeeaad81e43a4537c58ee5b27f2eaa19d7/LICENSE.txt
[godotRev]: https://github.com/godotengine/godot/commit/f2547cfeeaad81e43a4537c58ee5b27f2eaa19d7
[godInst]: https://docs.godotengine.org/en/stable/classes/class_multimesh.html
[godWorld]: https://docs.godotengine.org/en/stable/tutorials/physics/large_world_coordinates.html
[godWeb]: https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html
[bevyLic]: https://github.com/bevyengine/bevy/blob/7092ee83ae8dcbd8d6cd4e8f2429ff68fd7b3771/README.md#license
[bevyRev]: https://github.com/bevyengine/bevy/commit/7092ee83ae8dcbd8d6cd4e8f2429ff68fd7b3771
[bevyInst]: https://bevy.org/examples/shaders/automatic-instancing/
[bevyTransform]: https://docs.rs/bevy/latest/bevy/transform/components/struct.Transform.html
[bigSrc]: https://github.com/aevyrie/big_space/blob/1cdf1ad0a32ec1295181e7b5d25b38695ea84135/README.md
[bigLic]: https://github.com/aevyrie/big_space/blob/1cdf1ad0a32ec1295181e7b5d25b38695ea84135/Cargo.toml
[bigRev]: https://github.com/aevyrie/big_space/commit/1cdf1ad0a32ec1295181e7b5d25b38695ea84135
[bevySrc]: https://github.com/bevyengine/bevy/blob/7092ee83ae8dcbd8d6cd4e8f2429ff68fd7b3771/examples/README.md#wasm
[js]: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number
[unimap]: https://arxiv.org/abs/astro-ph/0310571
[ceseye]: https://github.com/CesiumGS/cesium/blob/main/packages/engine/Source/Shaders/Builtin/Functions/translateRelativeToEye.glsl
[cesium]: https://cesium.com/blog/2018/05/24/logarithmic-depth/
[hierarchy]: https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
[preduced]: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion
[stoneSrc]: https://github.com/dstl/Stone-Soup/blob/5dcfe81936c2f047db0732a11315ee663ecec9a8/README.md
[stoneLic]: https://github.com/dstl/Stone-Soup/blob/5dcfe81936c2f047db0732a11315ee663ecec9a8/LICENSE
[stoneRev]: https://github.com/dstl/Stone-Soup/commit/5dcfe81936c2f047db0732a11315ee663ecec9a8
[filterSrc]: https://github.com/rlabbe/filterpy/blob/5df4e095fac07684a05c495bd72d3424f7c68c9c/README.rst
[filterLic]: https://github.com/rlabbe/filterpy/blob/5df4e095fac07684a05c495bd72d3424f7c68c9c/LICENSE
[filterRev]: https://github.com/rlabbe/filterpy/commit/5df4e095fac07684a05c495bd72d3424f7c68c9c
[fpy]: https://pypi.org/project/filterpy/2.0.0/
[kalmanSrc]: https://github.com/piercus/kalman-filter/blob/db4c32d54b0dd87394e1c09ee2de86b5b9633096/README.md
[kalmanLic]: https://github.com/piercus/kalman-filter/blob/db4c32d54b0dd87394e1c09ee2de86b5b9633096/LICENSE
[kalmanRev]: https://github.com/piercus/kalman-filter/commit/db4c32d54b0dd87394e1c09ee2de86b5b9633096
[kal]: https://registry.npmjs.org/kalman-filter
[orbiterSrc]: https://github.com/orbitersim/orbiter/blob/10e30674a3999eea2a6862954f7df0d75349fdc1/Src/Orbiter/TimeData.cpp
[orbiterLic]: https://github.com/orbitersim/orbiter/blob/10e30674a3999eea2a6862954f7df0d75349fdc1/README.md#license
[orbiterRev]: https://github.com/orbitersim/orbiter/commit/10e30674a3999eea2a6862954f7df0d75349fdc1
[pioneerSrc]: https://github.com/pioneerspacesim/pioneer/blob/f47103a1a87e387786a6238aeb5e5cff99e94e41/src/Frame.h
[pioneerLic]: https://github.com/pioneerspacesim/pioneer/blob/f47103a1a87e387786a6238aeb5e5cff99e94e41/licenses/GPL-3.txt
[pioneerRev]: https://github.com/pioneerspacesim/pioneer/commit/f47103a1a87e387786a6238aeb5e5cff99e94e41
[naevSrc]: https://github.com/naev/naev/blob/cf7fb6d805c495b5d48801315cf96c2ac7267026/src/map_overlay.c
[naevLic]: https://github.com/naev/naev/blob/cf7fb6d805c495b5d48801315cf96c2ac7267026/LICENSE
[naevRev]: https://github.com/naev/naev/commit/cf7fb6d805c495b5d48801315cf96c2ac7267026
[endlessSrc]: https://github.com/endless-sky/endless-sky/blob/71ff96cc136e81e357ce333eee9642fad4a0f722/source/Interface.cpp
[endlessLic]: https://github.com/endless-sky/endless-sky/blob/71ff96cc136e81e357ce333eee9642fad4a0f722/copyright
[endlessRev]: https://github.com/endless-sky/endless-sky/commit/71ff96cc136e81e357ce333eee9642fad4a0f722
[ooliteSrc]: https://github.com/OoliteProject/oolite/blob/1e024c955be636cd6f387d41b71333659004b250/Resources/Schemata/hudSchema.plist
[ooliteLic]: https://github.com/OoliteProject/oolite/blob/1e024c955be636cd6f387d41b71333659004b250/LICENSE.md
[ooliteRev]: https://github.com/OoliteProject/oolite/commit/1e024c955be636cd6f387d41b71333659004b250
[milsymbolSrc]: https://github.com/spatialillusions/milsymbol/blob/009e2c90f8ffc81e8602e77d42bc38795e5181b3/README.md
[milsymbolLic]: https://github.com/spatialillusions/milsymbol/blob/009e2c90f8ffc81e8602e77d42bc38795e5181b3/LICENSE
[milsymbolRev]: https://github.com/spatialillusions/milsymbol/commit/009e2c90f8ffc81e8602e77d42bc38795e5181b3
[miltsSrc]: https://github.com/missioncommand/mil-sym-ts/blob/13765304daec3c4f19d255270276c307d9fd47b9/README.md
[miltsLic]: https://github.com/missioncommand/mil-sym-ts/blob/13765304daec3c4f19d255270276c307d9fd47b9/LICENSE
[miltsRev]: https://github.com/missioncommand/mil-sym-ts/commit/13765304daec3c4f19d255270276c307d9fd47b9
[regis]: https://registry.npmjs.org/three/0.187.0
[tsLic]: https://github.com/microsoft/TypeScript/blob/9cb19ed126c7a88004cb64ef52b2ecbf26f56b42/LICENSE.txt
[tsRev]: https://github.com/microsoft/TypeScript/commit/9cb19ed126c7a88004cb64ef52b2ecbf26f56b42
[viteBuild]: https://vite.dev/guide/build.html
[viteLic]: https://github.com/vitejs/vite/blob/b021d811b97b565993924d8711a1162926ad4d52/LICENSE
[viteRev]: https://github.com/vitejs/vite/commit/b021d811b97b565993924d8711a1162926ad4d52
[nodeTest]: https://nodejs.org/api/test.html
[nodeLic]: https://github.com/nodejs/node/blob/21450ed705651f7f55c0fea188ceecebd1d49883/LICENSE
[nodeRev]: https://github.com/nodejs/node/commit/21450ed705651f7f55c0fea188ceecebd1d49883
[mdnWorker]: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API
[nasaIsp]: https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/specific-impulse/
[nistG]: https://physics.nist.gov/cgi-bin/cuu/Value?gn
[nasaThrust]: https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/rocket-thrust-equation/
[openKinetic]: https://openstax.org/books/university-physics-volume-1/pages/7-2-kinetic-energy
[pwr]: https://openstax.org/books/university-physics-volume-1/pages/7-4-power
[newton]: https://openstax.org/books/university-physics-volume-1/pages/5-3-newtons-second-law
[nasaDelta]: https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/ideal-rocket-equation/
[jpl]: https://ssd.jpl.nasa.gov/astro_par.html
[openAcc]: https://openstax.org/books/university-physics-volume-1/pages/3-4-motion-with-constant-acceleration
[dfdPDF]: https://ntrs.nasa.gov/api/citations/20190031807/downloads/20190031807.pdf
[nasaRad]: https://www.nasa.gov/smallsat-institute/sst-soa/thermal-control/
[openHeat]: https://openstax.org/books/university-physics-volume-2/pages/1-6-mechanisms-of-heat-transfer
[nistSB]: https://physics.nist.gov/cgi-bin/cuu/Value?sigma
[phCarnot]: https://openstax.org/books/university-physics-volume-2/pages/4-5-the-carnot-cycle
[openPump]: https://openstax.org/books/university-physics-volume-2/pages/4-3-refrigerators-and-heat-pumps
[hydrogen]: https://webbook.nist.gov/cgi/fluid.cgi?Action=Load&ID=C1333740&Type=IsoBar&Digits=6&P=0.1&THigh=300&TLow=20&TInc=20&RefState=DEF&TUnit=K&PUnit=MPa&DUnit=kg%2Fm3&HUnit=kJ%2Fkg&WUnit=m%2Fs&VisUnit=uPa*s&STUnit=N%2Fm
[openPhase]: https://openstax.org/books/university-physics-volume-2/pages/1-5-phase-changes
[heatcp]: https://openstax.org/books/university-physics-volume-2/pages/1-4-heat-transfer-specific-heat-and-calorimetry
[nistC]: https://physics.nist.gov/cgi-bin/cuu/Value?c
[phPress2]: https://openstax.org/books/university-physics-volume-2/pages/16-4-momentum-and-radiation-pressure
[iauPdf]: https://arxiv.org/pdf/1510.07674
