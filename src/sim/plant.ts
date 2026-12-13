// Thermal energy in MJ, power in MW. The plant and dispatch share the 1 s event clock.
import { physical as P, postures } from './data.ts'
import { clamp, note, type Frame, type Sim } from './state.ts'
import { pumpMW, twoFaceFlux, drive } from './physics.ts'
import { norm, sub } from './flight.ts'
export const modules = [
  'Alternator',
  'Bus A',
  'Bus B',
  'Pump A',
  'Pump B',
  'Heat lift',
  'Cryocooler',
  'Battery',
  'Gimbal',
  'Drive',
]
export const batteryMax = 5400,
  capMax = 360,
  panels = 96,
  cellCapacity = 0.65
const capacity = [80, 34, 34, 24, 24, 45, 30, 65, 36, 120]
const conduction = [0.8, 1.5, 1.5, 0.25, 0.25, 0.5, 0.4, 0.25, 0.2, 1.2]
export const fusionMJ = (P.jacket * P.frozen * P.ice) / 1e6
export const iceKg = (energy: number) => Math.max(0, P.jacket * P.frozen - (energy * 1e6) / P.ice)
export const coldK = (energy: number) =>
  273.15 + (Math.max(0, energy - fusionMJ) * 1e6) / (P.jacket * P.water)
export function plant() {
  return {
    nodes: modules.map((name, i) => ({
      name,
      health: 1,
      on: true,
      temp: 305 + (i % 3),
      heat: 0,
      exchange: 0,
      capacity: capacity[i],
    })),
    cells: new Float64Array(panels).fill(580),
    health: new Float64Array(panels).fill(1),
    mean: 580,
    battery: batteryMax,
    cap: capMax,
    spares: 3,
    repair: -1,
    due: 0,
    flow: 100,
    override: 0,
    wings: 0.5,
    generated: 0,
    request: 0,
    served: 0,
    charging: 0,
    batteryMW: 0,
    capMW: 0,
    available: 0,
    shortfall: 0,
    shed: 0,
    pump: 0,
    lift: 0,
    cop: 0,
    hydrogen: 0,
    loss: 0,
    jet: 0,
    exchange: 0,
    rejected: 0,
    solar: 0,
    spilled: 0,
    boiled: 0,
    busA: 0,
    busB: 0,
    circulation: 0,
    brownout: false,
  }
}
export type Plant = ReturnType<typeof plant>
function health(p: Plant, i: number) {
  const n = p.nodes[i]
  return n.on ? n.health : 0
}
export function deployment(s: Frame) {
  return s.plant.override ? s.plant.override / 100 : postures[s.posture].wings
}
export function service(s: Sim, index: number, repair: boolean) {
  const p = s.plant,
    n = p.nodes[index]
  if (!n) return 'Unknown module.'
  if (p.repair === index) return 'Service in progress.'
  if (!repair) {
    if (n.health === 0) return 'Requires repair.'
    n.on = !n.on
    note(s, 'Power', n.name + (n.on ? ' connected.' : ' isolated.'))
    return ''
  }
  if (p.repair >= 0) return 'Maintenance crew occupied.'
  if (!p.spares && s.world.docked < 0) return 'No spares. Berth for maintenance.'
  if (n.health === 1) return 'Module at full capacity.'
  p.repair = index
  p.due = s.t + (s.world.docked < 0 ? 180 : 60)
  n.on = false
  if (s.world.docked < 0) p.spares--
  note(s, 'Service', n.name + ' isolated for repair.')
  return ''
}
function fault(s: Sim, i: number) {
  const n = s.plant.nodes[i]
  n.on = false
  n.health = 0
  note(s, 'Fault', n.name + ' offline. Service required.')
}
export function damage(s: Sim) {
  const p = s.plant,
    i = (3 * s.hits + 1) % p.nodes.length,
    n = p.nodes[i]
  n.health = Math.max(0, n.health - 0.35)
  if (!n.health) fault(s, i)
  for (let j = 0; j < 6; j++) p.health[(s.hits * 17 + j) % panels] = 0
  note(s, 'Plant', n.name + ' degraded. Six radiator cells isolated.')
}
export function maintenance(s: Sim) {
  const p = s.plant
  if (s.t === s.config.faultAt) fault(s, s.config.fault)
  if (p.repair >= 0 && s.t >= p.due) {
    const n = p.nodes[p.repair]
    n.health = 1
    n.on = true
    p.repair = -1
    note(s, 'Service', n.name + ' restored.')
  }
  if (s.world.docked >= 0 && s.t % 30 === 0) {
    p.spares = Math.min(3, p.spares + 1)
    const i = p.health.findIndex((x) => x < 0.95)
    if (i >= 0) p.health[i] = 1
  }
  p.wings += clamp(deployment(s) - p.wings, -0.025, 0.025)
}
export function dispatch(s: Frame, hotel: number) {
  const p = s.plant
  const a = health(p, 1),
    b = health(p, 2),
    bus = (a + b) * 100
  const limit = Math.min(bus, s.config.plant * health(p, 0))
  const flow = ((health(p, 3) + health(p, 4)) * 0.5 * p.flow) / 100
  const lift = Math.min(s.heat, P.lift * health(p, 5) * flow * Math.min(1, p.wings * 2))
  const cold = coldK(s.heat),
    hot = Math.max(cold + 35, p.mean + 25)
  const pump = pumpMW(lift, cold, hot, P.efficiency)
  const circulation = 1.8 * flow ** 3
  const cryo = 1.4 * Math.min(1, health(p, 6) * 1.25)
  const gimbal = 0.4 * health(p, 8)
  const request = hotel + circulation + cryo + gimbal + pump
  const cap = Math.min(60, p.cap * 0.98)
  const batt = Math.min(30 * health(p, 7), p.battery * 0.94)
  const available = Math.min(bus, limit + cap + batt)
  const served = Math.min(available, request)
  const ratio = served / request
  const capMW = Math.min(cap, Math.max(0, served - limit))
  const batteryMW = Math.max(0, served - limit - capMW)
  const headroom = Math.max(0, limit - served)
  const recharge = Math.min(10, headroom, (capMax - p.cap) / 0.98)
  const store = Math.min(8 * health(p, 7), headroom - recharge, (batteryMax - p.battery) / 0.94)
  const generated = Math.min(served, limit) + recharge + store
  return {
    a,
    b,
    ratio,
    flow,
    request,
    capMW,
    batteryMW,
    recharge,
    store,
    available,
    served,
    generated,
    hotel,
    lift: lift * ratio,
    pump: pump * ratio,
    circulation: circulation * ratio,
    cryo: cryo * ratio,
    gimbal: gimbal * ratio,
    authority: ratio * health(p, 8),
    drive: health(p, 9) > 0 && served >= postures[s.posture].load,
  }
}
type Budget = ReturnType<typeof dispatch>
// One-dimensional conduction along each of four wings. An isolated cell no longer
// receives coolant, but still exchanges heat with neighbours and radiates.
function radiators(s: Sim, energy: number) {
  const p = s.plant
  const [w, x, y, z] = s.world.q
  const sun = sub(s.world.field.sun, s.world.ship.p)
  const area = 75 * p.wings
  // Project sunlight onto the two orthogonal pairs of double-sided panels.
  const factor = (area * 0.22 * s.world.flux) / norm(sun) / 1e6
  const side =
    factor *
    Math.abs(2 * (x * y - w * z) * sun[0] + (1 - 2 * (x * x + z * z)) * sun[1] + 2 * (y * z + w * x) * sun[2])
  const top =
    factor *
    Math.abs(2 * (x * z + w * y) * sun[0] + 2 * (y * z - w * x) * sun[1] + (1 - 2 * (x * x + y * y)) * sun[2])
  p.solar = ((side + top) * panels) / 2
  let total = 0,
    prev = 0,
    rejected = 0,
    weight = 0
  for (let i = 0; i < panels; i++) weight += p.health[i] * (1.2 - (0.4 * (i % 24)) / 23)
  const load = weight ? energy / weight : 0
  for (let i = 0; i < panels; i++) {
    const t = p.cells[i],
      j = i % 24
    const radiation = (twoFaceFlux(t, 0.9) * area) / 1e6
    const coupling = 0.014 * ((j ? prev - t : 0) + (j === 23 ? 0 : p.cells[i + 1] - t))
    const solar = i % 48 < 24 ? side : top
    const heat = load * p.health[i] * (1.2 - (0.4 * j) / 23)
    p.cells[i] += (heat + solar + coupling - radiation) / cellCapacity
    if (t > 825) p.health[i] = Math.max(0, p.health[i] - (t - 825) * 0.000002)
    total += p.cells[i]
    rejected += radiation
    prev = t
  }
  p.mean = total / panels
  p.rejected = rejected
  return weight ? 0 : energy
}
export function operate(s: Sim, d: Budget, dry: number) {
  const p = s.plant,
    gear = postures[s.posture]
  const prior = p.brownout
  p.brownout = d.served + 1e-6 < d.request
  if (p.brownout !== prior)
    note(s, 'Power', prior ? 'Bus voltage restored.' : 'Brownout. Generation below demand.')
  p.request = d.request
  p.generated = d.generated
  p.available = d.available
  p.served = d.served
  p.shortfall = d.request - d.served
  p.capMW = d.capMW
  p.batteryMW = d.batteryMW
  p.charging = d.recharge + d.store
  p.battery = clamp(p.battery + d.store * 0.94 - d.batteryMW / 0.94, 0, batteryMax)
  p.cap = clamp(p.cap + d.recharge * 0.98 - d.capMW / 0.98, 0, capMax)
  const share = d.a / (d.a + d.b || 1)
  p.busA = (d.served + p.charging) * share
  p.busB = d.served + p.charging - p.busA
  p.circulation = d.circulation
  p.lift = d.lift
  p.pump = d.pump
  p.cop = d.pump ? d.lift / d.pump : 0
  const storageLoss =
    d.store * 0.06 + d.recharge * 0.02 + d.capMW * (1 / 0.98 - 1) + d.batteryMW * (1 / 0.94 - 1)
  p.loss = d.generated * (1 / 0.94 - 1)
  p.jet = (P.jet * gear.power * s.world.burn * 0.00025) / 1e6
  const waste = d.hotel * d.ratio
  const stranded = radiators(s, d.lift + d.pump)
  const loads = [
    p.loss,
    waste * share,
    waste * (1 - share),
    (d.circulation * health(p, 3)) / (health(p, 3) + health(p, 4) || 1),
    0,
    stranded,
    d.cryo,
    storageLoss,
    d.gimbal,
    p.jet,
  ]
  loads[4] = d.circulation - loads[3]
  const cold = coldK(s.heat)
  let exchange = 0
  for (let i = 0; i < p.nodes.length; i++) {
    const n = p.nodes[i]
    n.heat = loads[i]
    n.exchange = (n.temp - cold) * conduction[i] * (0.05 + 0.95 * d.flow * d.ratio)
    n.temp += (n.heat - n.exchange) / n.capacity
    exchange += n.exchange
    if (n.on) {
      n.health = Math.max(0, n.health - (1 + n.heat / 20) * 0.00000045 - Math.max(0, n.temp - 385) * 0.000008)
      if (n.temp > 470 || !n.health) fault(s, i)
    }
  }
  p.exchange = exchange
  const input = s.heat + exchange - d.lift
  p.hydrogen = Math.min(Math.max(0, input), drive(s.posture, s.mass).cooling * s.world.burn)
  p.spilled = input - p.hydrogen - clamp(input - p.hydrogen, 0, P.sink)
  // At saturation keep surplus energy in the drive block. It can return to the jacket later.
  p.nodes[9].temp += p.spilled / p.nodes[9].capacity
  const initial = s.heat
  s.heat = clamp(input - p.hydrogen, 0, P.sink)
  s.load = s.heat - initial
  const boil = Math.min(Math.max(0, s.mass - dry), 0.12 * Math.max(0, 1 - d.cryo / 1.4))
  s.mass -= boil
  p.boiled += boil
}
