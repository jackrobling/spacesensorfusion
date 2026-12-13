# What belongs on the watch display?

The officer aboard the fictional HMS *Parcae* needs to compare an entire watch with a single record, see what changed and check the cost of the next action. The design puts those questions on one desktop.

[Opening watch](plot.png) · [Plan view during the watch](plan.png)

## What the public evidence supports

Public photographs give useful evidence about the arrangement of displays. They rarely establish exact fields, scales or conventions. The distinctions between a pilot station, an operator console, a simulator and a vendor configuration matter here.

| Source | What is visible or documented | Design decision for Picture Compiler |
| --- | --- | --- |
| [USS *Hampton* control room](https://commons.wikimedia.org/wiki/File:US_Navy_040419-N-6027E-004_Lt._j.g._Amit_Patel,_right,_mans_a_console_in_the_control_room_of_the_fast_attack_submarine_USS_Hampton_(SSN_767)_in_the_waters_off_the_United_Kingdom,_while_heading_to_the_North_Pole_to_conduct_opera.jpg), US Navy, Kevin Elliott | Adjacent seated operators each have a close working display and physical input controls. The photograph establishes the work setting. Individual data fields are indistinct. | Keep the working display stable and preserve keyboard selection. Move the ship model to its own inspection view. |
| [USS *Colorado* pilot station](https://commons.wikimedia.org/wiki/File:USS_Colorado_Commanding_Officer_explains_submarine%27s_pilot_station_controls_(10100192).jpg), US Navy, Hayden Ehlich | The pilot station puts differently oriented screens together. A chart-like display, coloured tabular groups and upper status windows are visible simultaneously. This is a ship-control example. | The spatial plot, ship readings and mode comparison each have a permanent location. Opening a track leaves them in place. |
| [Astute-class overview](https://www.naval-technology.com/projects/astute/), *Naval Technology*, and [submarine command space research](https://www.gov.uk/government/news/dstl-pioneers-future-submarine-command-space), UK Dstl, 2020 | The overview describes real-time imagery at command consoles. Dstl separately reports simulator research into team layout and information flow. It found advantages in putting people with interdependent tasks together. | As a design analogy, put related information together. The selected ID, competing estimates and the source and time of each clue occupy one column. Dstl studied teams. It did not evaluate this interface. |
| [Multi Function Consoles](https://www.saab.com/products/multi-function-consoles), Saab | The manufacturer describes a family of naval consoles with single, double or triple displays and a separate touch display option. The number of screens varies by configuration. | Treat the three desktop regions as simultaneous work areas. On phones, use drawers for the side regions and preserve the plot selection. |
| [NATO E-3 operator](https://commons.wikimedia.org/wiki/File:E-3_Sentry_system_operator_of_NATO.jpg), US Navy, Dustin Kelling, 2008, and [earlier E-3 crew](https://commons.wikimedia.org/wiki/File:ProvideComfortAWACScrew.jpg), US DoD, Gudrun Cook | In the 2008 photograph, a dense block of rows and a smaller window sit beside a dark graphical area. The earlier image shows light marks on dark plots surrounded by physical controls. A [secondary E-3 overview](https://en.wikipedia.org/wiki/Boeing_E-3_Sentry) also describes graphical and tabular presentation. | Make one selection address the register, the 3D plot, the elevation strip and the detailed record. Put precise values beside the symbols. |
| [E-7 description](https://www.boeing.com/defense/e-7-airborne-early-warning-and-control), Boeing | Boeing describes one operator interface spanning multiple subsystems and lists ten mission crew consoles. This is a separate aircraft from the E-3. | Use one elapsed clock, one track reference and one visual vocabulary across views. |

The field set below belongs to the fictional scenario. None of the sources establishes a universal naval or airborne screen layout. The offline file includes no web imagery, external data or live feeds.

## Applying Edward Tufte’s design principles

- [*The Visual Display of Quantitative Information*](https://www.edwardtufte.com/book/the-visual-display-of-quantitative-information/) discusses data density, comparison and graphical integrity. The earlier spectrum turned one categorical clue into a simulated waveform. One clue now occupies one row with a timestamp, source, grade and glyph. An empty record says so.
- [*Envisioning Information*](https://www.edwardtufte.com/book/envisioning-information/) covers overview and detail, layering, colour and small multiples. Each track has four miniature bars on the same 0–100% scale. Fine range rings sit behind the marks. The labels give way to symbols where space runs out. Shape, text and selection brackets supplement colour.
- [*Sparkline theory and practice*](https://www.edwardtufte.com/notebook/sparkline-theory-and-practice-edward-tufte/) places small graphics in the context of numbers. Each engineering trace shares a horizontal time scale with the others. The vertical limits are the low and high printed on that row. Compare timing across rows and read magnitude within a row.

## How to read the data

| Region | Meaning |
| --- | --- |
| Register | Track reference, assigned ID, bearing, elevation, km, clue count **N**, four class weights **WRDC**, highest weight **Max%**, time **Left**. The class order is Warship, Raider, Decoy, Civil. A manual ID can differ from the largest score. Rounded scores can total 99 or 101. |
| Identity | **WS**, **RA**, **DC** and **CV** identify assigned classes. **GR** denotes a cluster. A dash means unassigned. **BRG** in the range column means range is missing. Filter totals count the complete register. The plots retain the surrounding context. |
| Plot | The 3D reference plane uses logarithmically compressed distances. Plan places a ranged symbol at its full slant range on the same compressed scale. A line through a symbol with no range indicates direction only. The lower strip plots bearing across and elevation up, independent of camera rotation. |
| Evidence | The age refers to the newest clue. The record shows each observation at its actual watch time, newest first. The expanded history reads in chronological order. Initial weights can exist before any clues arrive. |
| Engineering | Each 30-minute trace uses 30-second simulation samples and the current value. A new watch has one point. Flat readings stay centred. The printed low and high describe the sampled window. The sink peak covers the whole watch. |
| Drive baseline | Rows use current mass and the named posture. Δ MW compares hotel demand with rated hydrogen cooling. Jacket Δ on the live display is the measured change in stored heat over the latest second, including heat exchange and pump lift. Negative means cooling. |
| Flight | The orbit view uses a linear planet-centred scale. Distances on the rings are megametres. A white stroke indicates body X, the green line is the flown path and the dashed line is the instantaneous coast orbit. See [the flight guide](dynamics.md). |
| Plant | Compare all 96 cells against the common temperature key. The same module row gives heat capacity, incoming heat, exchange with the jacket, temperature, condition and maintenance status. |
| Stations and log | Duration, heat load, added exposure and current assignment sit on one line. The log keeps the latest entries visible. The full log retains up to 400 entries. All timestamps use elapsed simulation time. |
