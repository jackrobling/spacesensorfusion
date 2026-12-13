import { act, el, put, txt } from './ui.ts'
import { time } from './art.ts'
import { clamp, instruments, dryMass, type Frame, type Sample } from './sim/core.ts'
import { physical as P, postures } from './sim/data.ts'
import { drive } from './sim/physics.ts'
import { angles, degree, norm, radius, sub, type Vec } from './sim/flight.ts'
import { coldK, iceKg, modules, batteryMax, capMax, deployment } from './sim/plant.ts'
import { OrbitMap, conic } from './orbit.ts'

const head = (name: string, extra = '') => `<div class="heading">${name}${extra}</div>`
const box = (name: string, id: string, extra = '') => head(name, extra) + `<div id="${id}"></div>`
const table = (labels: string, rows: (string | number)[][]) =>
  `<table><thead><tr>${labels
    .split('|')
    .map((k) => '<th>' + k + '</th>')
    .join(
      '',
    )}</tr></thead><tbody>${rows.map((r) => '<tr>' + r.map((v) => '<td>' + v + '</td>').join('') + '</tr>').join('')}</tbody></table>`
const rows = (pairs: [string, string | number, string?][]) =>
  `<dl>${pairs.map(([label, value, unit]) => `<div><dt>${label}</dt><dd>${value}</dd><small>${unit ?? ''}</small></div>`).join('')}</dl>`
const formats = Array.from(
  { length: 6 },
  (_, i) => new Intl.NumberFormat('en-US', { maximumFractionDigits: i, minimumFractionDigits: i }),
)
const fmt = (n: number, i = 2) => formats[i].format(Math.abs(n) < 0.5 * 10 ** -i ? 0 : n)
const signed = (n: number, i = 1) => (n > 0 ? '+' : '') + fmt(n, i)
const control = () =>
  `<div class="deskButtons">${Object.keys(postures)
    .map((k) => act('posture-' + k, k))
    .join('')}</div>`
const station = (name: string, extra: string) =>
  `<div class="deskHeading"><b>${name}</b> ${extra}<span id="deskStatus"></span><button data-a="plot">Return to plot</button></div>`
const history = () => head('Trends', '<small>30 min · 30 s / sample</small>') + '<div id="trends"></div>'
const journal = () => box('Engineering log', 'deskLog', act('log', 'All events ›', '', 'link'))
const flight = (s: Frame) =>
  station('Flight', 'Planet-centred · inertial') +
  `
<div class="deskGrid">
<div>
${box('State vector', 'stateVector', '<small>+Y normal</small>')}
${box('Orbit', 'elements')}
${box('Attitude', 'attitude', '<small>body X forward</small>')}
<form id="helm" class="deskButtons">${['Yaw', 'Pitch', 'Roll'].map((n, i) => `<label>${n} °<input id="target${i}" type="number" required value="${s.world.target[i]}" min="${i === 1 ? -85 : -180}" max="${i === 1 ? 85 : 180}"></label>`).join('')}<button type="submit">Slew</button></form>
${box('Drive', 'thrust')}
${control()}
</div>
<div class="chartCol">
${head('Orbital volume', '<small>Drag to rotate · wheel to zoom</small>' + act('mapPlan', 'Plan') + act('mapFit', 'Reset'))}
<div class="mapBox"><canvas id="orbitMap" aria-label="Rotatable orbital view of Parcae, the Earth, traffic and minor bodies"></canvas></div>
<div id="mapKey"></div>
${box('Berthing', 'ports', '<small>≤5 km · ≤15 m/s</small>')}
<div class="deskButtons" id="berth"></div>
${journal()}
</div>
<div>
${box('Traffic', 'traffic', '<small>Relative to C72</small>')}
${box('Civil dispatches', 'dispatches', '<small>Latest arrivals</small>')}
${history()}
</div>
</div>`
const options = (id: string, values: number[], value: number) =>
  `<select id="${id}">${values.map((v) => `<option value="${v}" ${v === value ? 'selected' : ''}>${v ? v + '%' : id === 'radiator' ? 'Auto' : 'Off'}</option>`).join('')}</select>`
const plant = (s: Frame) =>
  station('Plant', 'Electrical & thermal · 1 s balance') +
  `
<div class="deskGrid">
<div>
${box('Distribution', 'bus', '<small id="busCondition"></small>')}
${box('Energy storage', 'storage')}
${box('Cold loop', 'jacket')}
${control()}
</div>
<div>
${head('Radiator field', '<small>Temperature · K</small><b id="mean"></b>')}
<div id="mesh"></div>
<div class="deskButtons"><label>Coolant ${options('coolant', [0, 25, 50, 75, 100], s.plant.flow)}</label><label>Deployment ${options('radiator', [0, 15, 25, 50, 75, 100], s.plant.override)}</label>${act('systems', 'Systems ›')}</div>
${head('Component register', '<small>MJ/K · MW · K</small><b id="spares"></b>')}
<div class="moduleGrid"><div class="moduleRow"><span>Component</span><span>Cap.</span><span>Heat</span><span>To loop</span><span>K</span><span>Health</span><span>Bus</span><span>Crew</span></div>
${modules.map((n, i) => `<div id="module${i}" class="moduleRow"><span>${n}</span><span></span><span></span><span></span><span></span><span></span>${act('isolate-' + i, 'On', 'Toggle ' + n)}${act('repair-' + i, 'Repair', 'Repair ' + n)}</div>`).join('')}</div>
<div id="serviceLine"></div>
${journal()}
</div>
<div>
${box('Hot loop', 'hot')}
${history()}
</div>
</div>`

let map: OrbitMap | undefined
export function deskLayout(which: string, s: Frame, render: () => void) {
  const n = el('desk')
  n.hidden = !which
  n.innerHTML = which === 'flight' ? flight(s) : which === 'plant' ? plant(s) : ''
  n.scrollTop = 0
  map = which === 'flight' ? new OrbitMap(el('orbitMap') as HTMLCanvasElement, render) : undefined
}
export function mapView(plan: boolean) {
  if (map) {
    map.tilt = plan ? 90 : 54
    map.yaw = plan ? 0 : -12
    map.zoom = 1
  }
}
function renderFlight(s: Frame) {
  const f = s.world,
    d = drive(s.posture, s.mass),
    arc = conic(f.ship)
  put(
    'mapKey',
    `<span>━ Flown</span><span>┄ Free coast</span><span>□ Port</span><span>▪ Traffic</span><span>· ${s.config.debris} bodies</span>`,
  )
  txt(
    'deskStatus',
    (f.flux ? 'Sunlight' : 'Eclipse') + ' · ' + s.posture + ' · ' + (f.docked < 0 ? 'Free flight' : 'Docked'),
  )
  put(
    'stateVector',
    table(
      'Axis|Position km|Velocity m/s',
      ['X', 'Y', 'Z'].map((n, i) => [n, fmt(f.ship.p[i] / 1000), fmt(f.ship.v[i])]),
    ),
  )
  put(
    'elements',
    rows([
      ['Altitude', fmt((norm(f.ship.p) - radius) / 1000, 1), 'km'],
      ['Speed', fmt(norm(f.ship.v)), 'm/s'],
      ['Periapsis alt.', fmt(arc.peri / 1000, 1), 'km'],
      ['Apoapsis alt.', Number.isFinite(arc.apo) ? fmt(arc.apo / 1000, 1) : 'Open', 'km'],
      ['Eccentricity', fmt(arc.e, 5)],
      ['Solar flux', fmt(f.flux, 1), 'W/m²'],
      ['Lunar distance', fmt(norm(sub(f.field.moon, f.ship.p)) / 1000, 0), 'km'],
    ]),
  )
  const euler = angles(f.q)
  put(
    'attitude',
    table(
      'Axis|Actual °|Set °|ω °/s|MN·m',
      ['Yaw Y', 'Pitch Z', 'Roll X'].map((n, i) => {
        const j = (i + 1) % 3
        return [n, fmt(euler[i]), f.target[i], fmt(f.omega[j] / degree, 3), fmt(f.torque[j] / 1e6, 3)]
      }),
    ) + `<p>Ixx / yy / zz &nbsp; ${f.inertia.map((x) => fmt(x / 1e9, 3)).join(' / ')} ×10⁹ kg·m²</p>`,
  )
  const prop = s.mass - dryMass(s)
  put(
    'thrust',
    rows([
      ['Thrust', fmt(d.force / 1000, 1), 'kN'],
      ['Acceleration', fmt(d.gravity, 4), 'g'],
      ['Integrated Δv', fmt(f.dv, 1), 'm/s'],
      ['Distance flown', fmt(f.distance / 1000, 1), 'km'],
      ['Hydrogen', fmt(prop / 1000, 2), 't'],
      ['Mass flow', fmt(d.flow), 'kg/s'],
      ['Burn left', d.flow ? time(Math.floor(prop / d.flow)) : 'Coast'],
    ]),
  )
  put(
    'traffic',
    table(
      'Call|Type|Δr km|Δv m/s',
      f.fleet
        .slice(2)
        .map((o) => [
          o.name,
          o.kind,
          fmt(norm(sub(o.p, f.ship.p)) / 1000, 0),
          fmt(norm(sub(o.v, f.ship.v)), 0),
        ]),
    ),
  )
  const reports = f.reports
    .filter((r) => r.arrival <= s.t)
    .slice(-5)
    .reverse()
  put(
    'dispatches',
    reports.length
      ? table(
          'Call|Sent|Lag ms|Path km',
          reports.map((r) => [
            r.name,
            time(r.sent),
            fmt(1000 * (r.arrival - r.sent), 2),
            fmt(r.distance / 1000, 0),
          ]),
        )
      : '<p>Awaiting first transmission at T + 30 s.</p>',
  )
  put(
    'ports',
    table(
      'Port|Range km|Δv m/s|H₂ t|Link',
      f.fleet.slice(0, 2).map((o, i) => {
        const dist = norm(sub(o.p, f.ship.p)),
          speed = norm(sub(o.v, f.ship.v))
        return [
          o.name,
          fmt(dist / 1000, 3),
          fmt(speed),
          fmt(o.fuel / 1000, 1),
          i === f.docked ? 'Berthed' : dist <= 5000 && speed <= 15 ? 'Ready' : 'Out',
        ]
      }),
    ),
  )
  put(
    'berth',
    f.docked < 0
      ? act('dock-0', 'Dock Dione') + act('dock-1', 'Dock Mimas') + '<small>Berthing stops the drive.</small>'
      : act('releasePort', 'Release berth') +
          act('transfer', f.transfer ? 'Stop transfer' : 'Receive H₂') +
          `<small>300 kg/s · ${fmt(f.delivered / 1000, 1)} t received</small>`,
  )
  // Measure the chart after the traffic tables and history have taken their space.
  map!.draw(f, arc)
}

function renderPlant(s: Frame) {
  const p = s.plant
  txt(
    'deskStatus',
    (s.locked
      ? 'Thermal lock'
      : p.brownout
        ? 'Brownout'
        : p.nodes.some((n) => !n.on)
          ? 'Degraded'
          : s.t === 0
            ? 'Awaiting first tick'
            : 'Nominal') +
      ' · ' +
      s.posture,
  )
  txt('busCondition', p.brownout ? 'BROWNOUT' : p.shed + ' sheds')
  put(
    'bus',
    rows([
      ['Rated generator', s.config.plant, 'MW'],
      ['Available incl. stores', fmt(p.available, 1), 'MW'],
      ['Demand', fmt(p.request), 'MW'],
      ['Generated', fmt(p.generated), 'MW'],
      ['Delivered', fmt(p.served), 'MW'],
      ['Shortfall', fmt(p.shortfall), 'MW'],
      ['Bus A', fmt(p.busA), 'MW'],
      ['Bus B', fmt(p.busB), 'MW'],
      ['Conversion loss', fmt(p.loss), 'MW'],
      ['Drive waste', fmt(p.jet), 'MW'],
    ]),
  )
  put(
    'storage',
    rows([
      ['Battery', fmt(p.battery, 1) + ' / ' + batteryMax, 'MJ'],
      ['Capacitors', fmt(p.cap, 1) + ' / ' + capMax, 'MJ'],
      ['Discharging', fmt(p.capMW + p.batteryMW), 'MW'],
      ['Charging', fmt(p.charging), 'MW'],
      ['H₂ boiled off', fmt(p.boiled), 'kg'],
    ]),
  )
  put(
    'jacket',
    rows([
      ['Jacket', fmt(s.heat / 1000, 2) + ' / ' + P.sink / 1000, 'GJ'],
      ['Ice / 536 t', fmt(iceKg(s.heat) / 1000, 2), 't'],
      ['Temperature', fmt(coldK(s.heat)), 'K'],
      ['From modules', signed(p.exchange, 2), 'MW'],
      ['H₂ cooling', fmt(p.hydrogen), 'MW'],
      ['Pump lift', fmt(p.lift), 'MW'],
      ['Returned to drive', signed(p.spilled, 2), 'MW'],
      ['Jacket rate', signed(s.load, 2), 'MW'],
    ]),
  )
  put(
    'hot',
    rows([
      ['Circulation', fmt(p.circulation), 'MW'],
      ['Lift motor', fmt(p.pump), 'MW'],
      ['COP', p.cop ? fmt(p.cop, 3) : 'Idle'],
      ['Solar absorbed', fmt(p.solar, 3), 'MW'],
      ['Radiated', fmt(p.rejected), 'MW'],
      ['Deployed → set', fmt(p.wings * 100, 1) + ' → ' + fmt(deployment(s) * 100, 0), '%'],
      ['Area / face', fmt(p.wings * 7200, 0), 'm²'],
      ['Isolated', p.health.filter((x) => !x).length, 'cells'],
    ]),
  )
  txt('mean', 'Mean ' + fmt(p.mean, 1) + ' K')
  let mesh =
    '<div class="cells scale"><span>W</span><span>Inlet</span><span>6</span><span>12</span><span>18</span><span>24</span><span>Min / Max</span></div>'
  for (let i = 0; i < 4; i++) {
    const cells = p.cells.subarray(i * 24, i * 24 + 24)
    const letter = 'ABCD'[i]
    mesh += '<div class="cells"><span>' + letter + '</span>'
    for (const [j, v] of cells.entries()) {
      const active = p.health[24 * i + j]
      const level = clamp((v - 280) / 545, 0, 1)
      const color = active
        ? `hsl(${210 - 21 * level - 156 * Math.max(0, (level - 0.6) / 0.4)} 42% ${24 + level * 35}%)`
        : 'var(--red)'
      mesh += `<i style="background:${color}" title="${letter}${j + 1} · ${fmt(v, 2)} K · ${fmt(active * 100, 1)}% connected">${active ? '' : '×'}</i>`
    }
    mesh += `<span>${fmt(Math.min(...cells), 0)} / ${fmt(Math.max(...cells), 0)}</span></div>`
  }
  put('mesh', mesh + '<div class="legendK">280 K <i></i> 825 K · × Isolated</div>')
  txt('spares', p.spares + ' spares')
  for (const [i, n] of p.nodes.entries()) {
    const row = el('module' + i),
      working = p.repair === i
    row.classList.toggle('failed', !n.on)
    const values = [
      String(n.capacity),
      fmt(n.heat),
      fmt(n.exchange),
      fmt(n.temp, 1),
      fmt(n.health * 100, 1) + '%',
      n.on ? 'On' : 'Off',
      working ? String(p.due - s.t) + ' s' : 'Repair',
    ]
    values.forEach((v, j) => {
      const cell = row.children[j + 1]
      if (cell.textContent !== v) cell.textContent = v
    })
    const [toggle, repair] = row.querySelectorAll('button')
    toggle.disabled = working || !n.health
    repair.disabled = n.health >= 0.9995 || p.repair >= 0 || (!p.spares && s.world.docked < 0)
  }
  put(
    'serviceLine',
    s.world.docked >= 0
      ? 'Dock service · 60 s per module · parts supplied'
      : 'Under way · 180 s and one spare per repair. Repair isolates the module.',
  )
}
type Trace = [keyof Sample['aux'], string, string]
const flightTraces: Trace[] = [
  ['height', 'Altitude', 'km'],
  ['speed', 'Speed', 'm/s'],
  ['accel', 'Thrust', 'kN'],
  ['turn', 'Rotation', '°/s'],
  ['flux', 'Sunlight', 'W/m²'],
]
const plantTraces: Trace[] = [
  ['output', 'Generator', 'MW'],
  ['store', 'Reserves', 'MJ'],
  ['transfer', 'To jacket', 'MW'],
  ['temperature', 'Mean', 'K'],
  ['reject', 'Radiated', 'MW'],
  ['solar', 'Absorbed', 'MW'],
  ['rate', 'Jacket Δ', 'MW'],
]
function trends(s: Frame, traces: Trace[]) {
  const readings = s.samples.filter((a) => a.t < s.t && a.t >= s.t - 1800).concat(instruments(s))
  put(
    'trends',
    traces
      .map(([k, title, unit]) => {
        const absolutePeak = Math.max(...readings.map((a) => Math.abs(a.aux[k])))
        const decimals = k === 'flux' ? 2 : absolutePeak > 1000 ? 0 : absolutePeak > 10 ? 1 : 2
        const data = readings.map((a) => Number(a.aux[k].toFixed(decimals))),
          low = Math.min(...data),
          high = Math.max(...data)
        const path = data.map(
          (v, i) =>
            `${180 - (s.t - readings[i].t) * 0.1},${low === high ? 14 : 26 - (24 * (v - low)) / (high - low)}`,
        )
        return `<div><span>${title} · ${unit}<strong>${fmt(data.at(-1)!, decimals)}</strong></span><svg viewBox="0 0 182 28" preserveAspectRatio="none"><line x1="0" x2="180" y1="14" y2="14"/><polyline points="${path.join(' ')}"/><circle r="1.8" cx="180" cy="${path.at(-1)!.split(',')[1]}"/></svg><span>${fmt(high, decimals)}<br>${fmt(low, decimals)}</span></div>`
      })
      .join(''),
  )
}
export function renderDesk(s: Frame) {
  trends(s, map ? flightTraces : plantTraces)
  for (const b of el('desk').querySelectorAll('[data-a^="posture-"]'))
    b.classList.toggle('selected', b.getAttribute('data-a') === 'posture-' + s.posture)
  put(
    'deskLog',
    s.feed
      .filter((e) =>
        [
          'Drive',
          'Power',
          'Service',
          'Port',
          'Orbit',
          'Thermal',
          'Helm',
          'Fault',
          'Plant',
          'Damage',
          'Bridge',
        ].includes(e.channel),
      )
      .slice(0, 5)
      .map((e) => `<div><span>${time(e.time)}</span> ${e.text}</div>`)
      .join(''),
  )
  if (map) renderFlight(s)
  else renderPlant(s)
}
export function slewTarget() {
  return [0, 1, 2].map((i) => +(el('target' + i) as HTMLInputElement).value) as Vec
}
