import { plant, maintenance, dispatch, operate, service, damage } from './plant.ts'
import { defaults, type Scenario } from './scenario.ts'
import { degree, radius, fly, orbitFor, universe, updateTrack, norm, sub } from './flight.ts'
import { cover, resolve, adapt, guard } from './watch.ts'
import {
  exercises as E,
  physical as P,
  postures,
  kinds,
  tasks,
  opening,
  follow,
  ratings,
  pieces,
  glyphs,
  ids,
  type Card,
  type Task,
  type Piece,
  type Twist,
} from './data.ts'
import { drive } from './physics.ts'

export * from './state.ts'
import {
  confidence,
  note,
  name,
  clamp,
  probabilities,
  leader,
  type Track,
  type Order,
  type Frame,
  type Sim,
} from './state.ts'
function random(s: Sim) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
  return s.seed / 4294967296
}
function add(s: Sim, [kind, range, bearing, elevation, scores, assigned = -1]: Card, index: number) {
  const id = s.id++
  s.truth[id] = kind
  const orbit = orbitFor(s.world, id, range || Math.round(40000 + random(s) * 20000), bearing, elevation)
  const initial = Math.round(norm(sub(orbit.p, s.world.ship.p)) / 1000)
  if (range) range = initial
  const t: Track = {
    id,
    initial,
    orbit,
    trail: range ? [[bearing, elevation, range]] : [],
    range,
    bearing,
    elevation,
    opened: s.t,
    born: s.t,
    due: s.wave * E.waveInterval + E.decision + index * E.spacing,
    scores: [...scores],
    assigned,
    manual: false,
    readings: [],
    group: 0,
    cover: '',
    wave: s.wave,
    outcome: '',
    grade: -1,
    counted: false,
  }
  if (kind === 'pilgrim' || kind === 'liner' || kind === 'courier') {
    t.readings.push({ at: s.t, key: 'registry', glyph: 3 })
    t.scores[3] *= ratings.registry ** ((s.settings.trust - E.defaults.trust) / 25)
  }
  if (s.t > 0) assess(s, t)
  s.tracks.push(t)
  return t
}
export function start(seed = E.seed, stress = false, custom: Scenario = defaults): Sim {
  const config = { ...custom, seed }
  const s: Sim = {
    config,
    world: universe(config),
    plant: plant(),
    t: 0,
    seed,
    end: '',
    wave: 0,
    id: 104,
    tracks: [],
    samples: [],
    archive: [],
    truth: {},
    jobs: [],
    feed: [],
    settings: { ...E.defaults },
    posture: 'Combat',
    heat: (config.heat * P.sink) / 100,
    load: 0,
    spent: {},
    mass: P.dry + config.propellant * 1000,
    hull: E.maxHull,
    exposure: E.exposure,
    litres: P.ventMass,
    locked: false,
    hits: 0,
    wastes: 0,
    breaches: 0,
    shots: 0,
    stock: Object.fromEntries(Object.entries(pieces).map(([k, v]) => [k, v.count])) as Sim['stock'],
    pressure: { deep: 0, echo: 0, pulse: 0, profile: 0, ward: 0, late: 0 },
    twists: [],
    highWater: (config.heat * P.sink) / 100,
    nextWard: 0,
    stress,
    ventedAt: -1000,
  }
  opening.forEach((c, i) => add(s, c, i))
  s.tracks[0].readings.push({ at: s.t, key: 'spectrum', glyph: 1 })
  if (stress) {
    while (s.tracks.length < E.maxContacts) {
      const t = add(
        s,
        [
          'lantern',
          Math.round(12000 + random(s) * 210000),
          random(s) * 360,
          random(s) * 70 - 35,
          [7, 10, 80, 3],
          2,
        ],
        0,
      )
      t.due = E.duration
    }
  }
  note(s, 'Bridge', 'First watch. Keep Parcae intact and protect civil traffic.')
  note(s, 'Picket', 'HMS Iris and HMS Hebe on station.')
  note(s, 'Ops', 'Picture established. ' + s.tracks.length + ' tracks in volume.')
  s.load = power(s).net
  sample(s)
  return s
}

function assess(s: Sim, t: Track) {
  if (t.manual) return
  t.assigned = s.settings.autoId && !t.group && confidence(t) >= s.settings.threshold ? leader(t) : -1
}
// A deck of abstract clues. The same glyph can be printed on different cards.
function read(s: Sim, t: Track, key: Task, crew = false) {
  const card = kinds[s.truth[t.id]]
  let glyph = key === 'deep' ? card.trueId : card.card
  if (key === 'echo' && !s.twists.includes('echo')) glyph = card.trueId
  if (key === 'profile' && s.twists.includes('profile')) glyph = (glyph + 1) % 4
  if (key === 'pulse' && s.twists.includes('pulse')) glyph = (glyph + 2) % 4
  if (key === 'deep') t.grade = glyph
  const n = t.readings.filter((r) => r.key === key).length
  if (key !== 'deep' && random(s) < (t.range / E.sector) * E.uncertainty) glyph = Math.floor(random(s) * 4)
  const factor = tasks[key].cost ** (s.settings.discount ? 1 / (1 + n) : 1)
  t.scores[glyph] *= factor
  if (key === 'deep') t.scores[glyph] = Math.max(t.scores[glyph], E.sealBias * Math.max(...t.scores))
  t.scores = probabilities(t)
  t.readings.push({ at: s.t, key, glyph })
  if (key === 'profile' || key === 'deep' || key === 'pulse') {
    t.range = Math.max(1, Math.round(norm(sub(t.orbit.p, s.world.ship.p)) / 1000))
    if (t.group) split(s, t)
  }
  assess(s, t)
  if (!crew && key !== 'pulse')
    note(s, 'Analysis', name(t) + ' · ' + tasks[key].label + ' returned ' + glyphs[glyph] + '.')
}
function split(s: Sim, t: Track) {
  if (!t.group) return
  for (let i = 0; i < t.group; i++) {
    const child = add(
      s,
      [
        i % 2 ? 'mimic' : 'sail',
        Math.max(1, Math.round(norm(sub(t.orbit.p, s.world.ship.p)) / 1000)),
        t.bearing + 6 * (i + 1),
        t.elevation - 12 + i * 4,
        [18, 34, 34, 14],
      ],
      0,
    )
    child.due = t.due + E.splitOffset * (i + 1)
    // Inherit the trajectory epoch but keep the actual opening time of the new record.
    child.born = t.born
  }
  note(s, 'Picket', name(t) + ' resolved into ' + (t.group + 1) + ' tracks.')
  t.group = 0
  assess(s, t)
}
export function nextWave(s: Sim) {
  ++s.wave
  const deck = [...follow]
  if (s.wave === 2 || s.wave === 3) deck[0] = 'mask'
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  for (let i = 0; i < deck.length; i++) {
    const kind = deck[i],
      civil = kinds[kind].trueId === 3
    const scores = civil ? [4, 2, 4, 90] : [23, 35, 29, 13]
    const t = add(
      s,
      [
        kind,
        i === 4 || (s.twists.includes('late') && i % 4 === 1) ? 0 : Math.floor(34000 + random(s) * 30000),
        (i * 31 + s.wave * 43) % 360,
        random(s) * 36 - 6,
        scores,
        civil ? 3 : -1,
      ],
      i,
    )
    if (i === 0) t.group = s.twists.includes('deep') ? 5 : 2
  }
  note(s, 'Bridge', E.watch[s.wave] + '. Fresh contacts plotted.')
}
export function task(s: Sim, t: Track, key: Task, crew = false) {
  const item = tasks[key]

  if (s.locked) return 'Thermal lock. Wait for cooling or vent.'
  if (s.posture === 'EMCON' && item.exposure) return 'EMCON holds active tasks.'
  if (s.jobs.some((j) => j.key === key || (key === 'deep' && j.key === 'focus')))
    return 'Station already tasked.'
  if (s.twists.includes('late') && key === 'spectrum' && !t.range)
    return 'Dark card. Resolve its range first.'
  const time = item.time * (s.twists.includes('echo') && key === 'echo' ? 2 : 1)
  if (key !== 'pulse' && t.due - s.t <= time) return 'Too little time on this card.'
  s.jobs.push({ id: key === 'pulse' ? null : t.id, key, start: s.t, due: s.t + time, crew })
  s.exposure = clamp(s.exposure + item.exposure, 0, 100)
  if (item.exposure && key in s.pressure) s.pressure[key as Twist]++
  return ''
}
export function order(s: Sim, a: Order): string {
  if (s.end) return 'Watch concluded.'
  const f = s.world
  switch (a.type) {
    case 'isolate':
    case 'repair':
      return service(s, a.index, a.type === 'repair')
    case 'coolant':
      s.plant.flow = a.value
      return ''
    case 'radiator':
      s.plant.override = a.value
      return ''
    case 'attitude':
      f.target = [...a.target]
      note(s, 'Helm', 'Attitude ordered · ' + f.target.join(' / ') + '°.')
      return ''
    case 'dock': {
      if (a.index === -1) {
        if (f.docked < 0) return 'Already free.'
        f.docked = -1
        f.transfer = false
        note(s, 'Port', 'Released from berth.')
        return ''
      }
      const port = f.fleet[a.index]
      if (!port || port.kind !== 'Port' || f.docked >= 0) return 'Berth unavailable.'
      if (norm(sub(port.p, f.ship.p)) > 5000 || norm(sub(port.v, f.ship.v)) > 15)
        return 'Berthing requires separation ≤5 km and relative speed ≤15 m/s.'
      coast(s)
      f.docked = a.index
      f.ship = { p: [...port.p], v: [...port.v] }
      note(s, 'Port', 'Berthed at ' + port.name + '. Drive idle.')
      return ''
    }
    case 'transfer':
      if (f.docked < 0) return 'Berth at a port first.'
      if (!f.transfer && (f.fleet[f.docked].fuel <= 0 || s.mass >= dryMass(s) + P.mass - P.dry))
        return 'No transfer capacity.'
      f.transfer = !f.transfer
      note(s, 'Port', f.transfer ? 'Hydrogen transfer opened.' : 'Hydrogen transfer stopped.')
      return ''
    case 'finish':
      s.end = 'Watch ended by officer'
      return ''
    case 'settings': {
      if (a.value.standing && (s.locked || s.posture === 'EMCON'))
        return 'Standing wards unavailable in this posture or thermal lock.'
      if (a.value.standing) {
        s.nextWard = s.t + E.reviewInterval
        s.pressure.ward++
        note(s, 'Thermal', 'Standing wards enabled. Continuous heat load.')
      }
      const old = s.settings
      s.settings = { ...old, ...a.value }
      for (const t of s.tracks) {
        if (a.value.trust !== undefined && t.readings.some((r) => r.key === 'registry')) {
          t.scores[3] *= ratings.registry ** ((s.settings.trust - old.trust) / 25)
          t.scores = probabilities(t)
        }
        if (a.value.trust !== undefined || a.value.threshold !== undefined || a.value.autoId !== undefined)
          assess(s, t)
      }
      if (!s.settings.manager) s.jobs = s.jobs.filter((j) => !j.crew)
      return ''
    }
    case 'stop':
      s.jobs = s.jobs.filter((j) => j.key !== a.key)
      return ''
    case 'posture':
      if (f.docked >= 0 && a.value !== 'EMCON') return 'Release berth before starting the drive.'
      if (a.value !== 'EMCON' && s.mass <= dryMass(s)) return 'Propellant exhausted.'
      s.posture = a.value
      if (s.posture === 'EMCON') coast(s)
      note(s, 'Bridge', 'Posture changed to ' + a.value + '.')
      return ''
    case 'vent':
      if (!s.litres) return 'Water reserve spent.'
      if (s.heat <= 0) return 'Sink already cold.'
      s.heat = 0
      s.mass -= s.litres
      s.litres = 0
      s.locked = false
      s.ventedAt = s.t
      s.exposure = Math.min(100, s.exposure + E.ventLamp)
      note(s, 'Thermal', 'Jacket vented. Emergency water spent.')
      return ''
    default: {
      const t = s.tracks.find((t) => t.id === a.id)
      if (!t) return 'Track has left the plot.'
      if (a.type === 'task') return task(s, t, a.key)
      if (a.type === 'piece') return cover(s, t, a.key)
      t.manual = a.value !== -1
      t.assigned = a.value
      if (t.manual) s.jobs = s.jobs.filter((j) => !j.crew || j.id !== t.id)
      else assess(s, t)
      note(s, 'Ops', name(t) + (t.manual ? ' marked ' + ids[t.assigned] + '.' : ' released to crew.'))
      return ''
    }
  }
}

function loads(s: Frame) {
  const result: Record<string, number> = { Hotel: postures[s.posture].load }
  if (s.settings.standing) {
    result[pieces.wardA.label] = pieces.wardA.heat
    result[pieces.wardB.label] = pieces.wardB.heat
  }
  for (const j of s.jobs) {
    const item = j.key in tasks ? tasks[j.key as Task] : pieces[j.key as Piece]
    result[item.label] = item.heat
  }
  return result
}
export function power(s: Frame) {
  const d = drive(s.posture, s.mass)
  const draw = Object.values(loads(s)).reduce((a, b) => a + b)
  return { ...d, draw, cooling: s.plant.hydrogen, net: s.load }
}
// Keep one half-hour of actual readings, independent of browser frame rate and time compression.
export const samplePeriod = 30
export const sampleWindow = 1800
export function instruments(s: Frame) {
  const { draw, cooling, net } = power(s)
  return {
    t: s.t,
    hull: s.hull,
    heatGJ: s.heat / 1000,
    aux: {
      height: (norm(s.world.ship.p) - radius) / 1e3,
      speed: norm(s.world.ship.v),
      accel: drive(s.posture, s.mass).force / 1e3,
      turn: norm(s.world.omega) / degree,
      flux: s.world.flux,
      output: s.plant.generated,
      store: s.plant.cap + s.plant.battery,
      transfer: s.plant.exchange,
      temperature: s.plant.mean,
      reject: s.plant.rejected,
      solar: s.plant.solar,
      rate: s.load,
    },
    exposure: s.exposure,
    propellant: (s.mass - dryMass(s)) / 1000,
    draw,
    cooling,
    net,
  }
}
function sample(s: Sim) {
  s.samples.push(instruments(s))
  if (s.samples.length > sampleWindow / samplePeriod + 1) s.samples.shift()
}
// Manual and automatic coasting suspend the same stations.
function coast(s: Sim) {
  s.posture = 'EMCON'
  s.settings.standing = false
  s.jobs = s.jobs.filter((j) => j.key in tasks && !tasks[j.key as Task].exposure)
}
function integrate(s: Sim) {
  maintenance(s)
  let budget = dispatch(s, power(s).draw)
  if (budget.served < budget.request && (s.jobs.length || s.settings.standing)) {
    s.jobs = []
    s.settings.standing = false
    s.plant.shed++
    note(s, 'Power', 'Discretionary loads shed.')
    budget = dispatch(s, power(s).draw)
  }
  if (!budget.drive && s.posture !== 'EMCON') {
    coast(s)
    note(s, 'Drive', 'Drive offline. Coasting.')
    budget = dispatch(s, power(s).draw)
  }
  for (const [k, v] of Object.entries(loads(s))) s.spent[k] = (s.spent[k] || 0) + v * budget.ratio
  s.exposure = clamp(s.exposure + postures[s.posture].exposure - E.coolExposure, 0, 100)
  const dry = dryMass(s)
  const field = fly(s, dry, budget.authority, s.plant.wings)
  operate(s, budget, dry)
  s.highWater = Math.max(s.heat, s.highWater)
  if (s.mass === dry && s.posture !== 'EMCON') {
    coast(s)
    note(s, 'Drive', 'Propellant exhausted. Coasting.')
  }
  if (!s.locked && s.heat >= P.sink) {
    s.locked = true
    s.jobs = []
    s.settings.standing = false
    note(s, 'Thermal', 'Sink saturated. Stations suspended until 70%.')
  }
  if (s.locked && s.heat < P.sink * E.safeTemperature) {
    s.locked = false
    note(s, 'Thermal', 'Stations restored.')
  }
  return field
}
export const dryMass = (s: Frame) => P.dry - (P.ventMass - s.litres)
function manager(s: Sim) {
  if (!s.settings.manager || s.locked || s.t < E.scanEvery || s.t % E.scanEvery !== 0) return
  const queue = s.tracks.filter(
    (t) => !t.manual && t.grade === -1 && !t.cover && !s.jobs.some((j) => j.id === t.id),
  )
  const priority = (t: Track) =>
    (t.group ? 150 : 0) + 100 - confidence(t) + (s.t - t.born) / 100 - t.readings.length * 20
  queue.sort((a, b) => priority(b) - priority(a) || a.due - b.due)
  const t = queue[0]
  if (t) task(s, t, t.group || !t.range || t.readings.length % 2 ? 'profile' : 'spectrum', true)
}

function step(s: Sim) {
  s.t += E.tick
  const old = integrate(s)
  for (const t of s.tracks) updateTrack(s, t, old)
  if (s.t < E.duration && s.t % E.waveInterval === 0) {
    adapt(s)
    nextWave(s)
  }
  for (const j of s.jobs) {
    if (j.due > s.t) continue
    if (j.key === 'pulse') {
      for (const t of [...s.tracks]) read(s, t, 'pulse')
      note(s, 'Analysis', 'Wide pulse complete. Plot revised.')
    } else {
      const t = s.tracks.find((t) => t.id === j.id)
      if (!t) continue
      if (j.key in tasks) read(s, t, j.key as Task, j.crew)
      else t.cover = j.key
    }
  }
  s.jobs = s.jobs.filter((j) => j.due > s.t)
  manager(s)
  guard(s)
  for (const t of s.tracks) {
    if (t.group && s.t - t.born >= E.split) split(s, t)
    if (s.t >= t.due) {
      const before = s.hits
      resolve(s, t)
      if (s.hits > before) damage(s)
      s.archive.push(t)
    }
  }
  if (s.tracks.some((t) => t.due <= s.t)) s.tracks = s.tracks.filter((t) => t.due > s.t)
  if (s.t % samplePeriod === 0) sample(s)
  if (!s.hull) s.end = 'Parcae lost'
  else if (!s.end && s.t === E.duration) s.end = 'Watch complete'
}
export function advance(s: Sim, seconds: number) {
  for (let i = 0; i < seconds && !s.end; i += E.tick) step(s)
}
export function frame(s: Sim): Frame {
  const { truth, archive, ...rest } = s
  return s.end
    ? { ...rest, truth, archive }
    : {
        ...rest,
        tracks: s.tracks.map((t) =>
          t.range ? t : { ...t, initial: 0, orbit: { p: [0, 0, 0], v: [0, 0, 0] } },
        ),
        archive: [],
      }
}
