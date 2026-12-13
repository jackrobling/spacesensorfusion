// SI throughout. Planet-centred, non-rotating axes. +Y normal to the reference plane.
import { physical as P, postures } from './data.ts'
import { drive, deltaV } from './physics.ts'
import { clamp, note, type Sim, type Track } from './state.ts'
import type { Scenario } from './scenario.ts'
export const degree = Math.PI / 180,
  mu = 3.986004418e14,
  radius = 6371000,
  AU = 149597870700
export type Vec = [number, number, number]
type Quaternion = [number, number, number, number]
export type Orbit = { p: Vec; v: Vec }
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const norm = (a: Vec) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2])
const zero = (): Vec => [0, 0, 0]
const circular = (r: number, phase: number, inc = 0): Orbit => {
  const speed = Math.sqrt(mu / r),
    c = Math.cos(phase),
    s = Math.sin(phase),
    u = Math.cos(inc),
    w = Math.sin(inc)
  return { p: [r * s * u, r * s * w, r * c], v: [speed * c * u, speed * c * w, -speed * s] }
}
export function quaternion([yaw, pitch, roll]: Vec): Quaternion {
  const [a, b, c] = [yaw, pitch, roll].map((v) => (v * degree) / 2)
  const x = Math.cos(a),
    y = Math.cos(b),
    z = Math.cos(c),
    i = Math.sin(a),
    j = Math.sin(b),
    k = Math.sin(c)
  // Y yaw, Z pitch, X roll, forward along body X.
  return [x * y * z - i * j * k, x * y * k + i * j * z, i * y * z + x * j * k, x * j * z - i * y * k]
}
export function angles([w, x, y, z]: Quaternion): Vec {
  return [
    Math.atan2(2 * (w * y - x * z), 1 - 2 * (y * y + z * z)) / degree,
    Math.asin(clamp(2 * (w * z + x * y), -1, 1)) / degree,
    Math.atan2(2 * (w * x - y * z), 1 - 2 * (x * x + z * z)) / degree,
  ]
}
export const forward = ([w, x, y, z]: Quaternion): Vec => [
  1 - 2 * (y * y + z * z),
  2 * (x * y + w * z),
  2 * (x * z - w * y),
]
function ephemeris(t: number) {
  const m = (t * 2 * Math.PI) / (27.32166 * 86400) + 0.6,
    s = (t * 2 * Math.PI) / (365.25 * 86400)
  const moon: Vec = [384400000 * Math.sin(m), 0, 384400000 * Math.cos(m)]
  const sun: Vec = [-AU * Math.cos(s), 0, AU * Math.sin(s)]
  return { sun, moon }
}
type Field = ReturnType<typeof ephemeris>
// Restricted gravity. Subtract acceleration of the reference planet at each step.
function gravity(p: Vec, field: Field, out: Vec) {
  const r2 = Math.max(radius * radius, p[0] ** 2 + p[1] ** 2 + p[2] ** 2)
  const k = -mu / (r2 * Math.sqrt(r2))
  out[0] = k * p[0]
  out[1] = k * p[1]
  out[2] = k * p[2]
  tide(p, field.sun, 1.3271244e20, AU, out)
  tide(p, field.moon, 4.90487e12, 384400000, out)
}
function tide(p: Vec, b: Vec, gm: number, r: number, out: Vec) {
  const x = b[0] - p[0],
    y = b[1] - p[1],
    z = b[2] - p[2],
    d2 = Math.max(1e12, x * x + y * y + z * z)
  const k = gm / (d2 * Math.sqrt(d2)),
    base = gm / (r * r * r)
  out[0] += k * x - base * b[0]
  out[1] += k * y - base * b[1]
  out[2] += k * z - base * b[2]
}
// Velocity Verlet. The impulse is distributed symmetrically across the drift.
const acceleration = zero()
export function propagate({ p, v }: Orbit, a: Field, b: Field, dt: number, impulse?: Vec) {
  gravity(p, a, acceleration)
  for (let i = 0; i < 3; i++) {
    v[i] += (acceleration[i] * dt + (impulse?.[i] ?? 0)) * 0.5
    p[i] += v[i] * dt
  }
  gravity(p, b, acceleration)
  for (let i = 0; i < 3; i++) v[i] += (acceleration[i] * dt + (impulse?.[i] ?? 0)) * 0.5
}
export function sunlight(p: Vec, sun: Vec) {
  const r = sub(sun, p),
    d = norm(r),
    proj = -(r[0] * p[0] + r[1] * p[1] + r[2] * p[2]) / d
  if (proj > 0 && norm(p) ** 2 - proj ** 2 < radius ** 2) return 0
  return P.flux * (AU / d) ** 2
}
export type Traffic = Orbit & { name: string; kind: string; fuel: number; due: number; route: number }
export function universe(config: Scenario) {
  const r = radius + config.altitude * 1000,
    ship = circular(r, 0)
  const fleet: Traffic[] = []
  const add = (name: string, kind: string, o: Orbit, fuel = 0) =>
    fleet.push({ ...o, name, kind, fuel, due: 0, route: fleet.length })
  add('Dione', 'Port', circular(r, 250 / r), 180000)
  add('Mimas', 'Port', circular(r * 1.18, 1.6), 120000)
  for (const [n, label] of ['Iris', 'Hebe'].entries()) {
    const a = (144 + 72 * n) * degree
    add(label, 'Escort', { p: [3e8 * Math.sin(a), 0, r - 3e8 * Math.cos(a)], v: [0, 0, Math.sqrt(mu / 3e8)] })
  }
  for (let i = 0; i < config.traffic; i++) {
    const a = (i + 1) * 2.39996,
      rr = radius + 1.5e6 + i * 2.1e6
    add(
      'C' + String(i + 1).padStart(2, '0'),
      i % 2 ? 'Liner' : 'Tug',
      circular(rr, a, Math.sin(i) * 0.55),
      6000,
    )
    fleet.at(-1)!.due = 30 + i * 33
  }
  // Debris uses a packed buffer, advanced at a separate physical cadence.
  const rocks = new Float64Array(6 * config.debris)
  let seed = config.seed
  const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < rocks.length; i += 6) {
    const o = circular(radius + 2.4e6 + rnd() * 2.2e7, 2 * Math.PI * rnd(), (rnd() - 0.5) * 0.32)
    rocks.set(o.p, i)
    rocks.set(o.v, i + 3)
  }
  const target: Vec = [config.yaw, config.pitch, config.roll]
  const field = ephemeris(0)
  return {
    ship,
    fleet,
    rocks,
    field,
    flux: sunlight(ship.p, field.sun),
    docked: -1,
    transfer: false,
    path: [ship.p.slice() as Vec],
    reports: [] as { name: string; sent: number; arrival: number; distance: number; fuel: number }[],
    target,
    q: quaternion(target),
    inertia: inertia(P.dry + config.propellant * 1000, 0.5),
    omega: zero(),
    torque: zero(),
    dv: 0,
    distance: 0,
    consumed: 0,
    delivered: 0,
    steps: 0,
    burn: 0,
  }
}
export type World = ReturnType<typeof universe>
function inertia(mass: number, wings: number): Vec {
  const fuel = mass - P.dry + P.ventMass
  return [
    1.8e8 + fuel * 45 + 3.2e8 * wings * wings,
    4.6e9 + fuel * 1450,
    4.7e9 + fuel * 1450 + 3.2e8 * wings * wings,
  ]
}
// Quaternion PD attitude hold with bounded body torques and Euler gyroscopic coupling.
function rotate(f: World, goal: Quaternion, dt: number, authority: number) {
  const [a, b, c, d] = f.q,
    [w, x, y, z] = goal
  const sign = a * w + b * x + c * y + d * z >= 0 ? 1 : -1
  const err = [a * x - b * w - c * z + d * y, a * y - c * w - d * x + b * z, a * z - d * w - b * y + c * x]
  const [u, v, h] = f.omega
  const l = f.inertia
  const gyro = [(l[2] - l[1]) * v * h, (l[0] - l[2]) * h * u, (l[1] - l[0]) * u * v]
  for (let i = 0; i < 3; i++) {
    const demand = l[i] * (0.018 * sign * err[i] - 0.19 * f.omega[i])
    f.torque[i] = clamp(demand, -2e6, 2e6) * authority
    f.omega[i] += ((f.torque[i] - gyro[i]) * dt) / l[i]
  }
  const q: Quaternion = [
    a - ((b * u + c * v + d * h) * dt) / 2,
    b + ((a * u + c * h - d * v) * dt) / 2,
    c + ((a * v + d * u - b * h) * dt) / 2,
    d + ((a * h + b * v - c * u) * dt) / 2,
  ]
  const n = Math.hypot(...q)
  for (let i = 0; i < 4; i++) f.q[i] = q[i] / n
}
export function heading(az: number, el: number, r: number): Vec {
  const h = r * Math.cos(el * degree)
  return [h * Math.sin(az * degree), r * Math.sin(el * degree), -h * Math.cos(az * degree)]
}
export function relative(delta: Vec) {
  return {
    bearing: (Math.atan2(delta[0], -delta[2]) / degree + 360) % 360,
    elevation: Math.atan2(delta[1], Math.hypot(delta[0], delta[2])) / degree,
    range: Math.round(norm(delta) / 1000),
  }
}
// Each record gets an independent trajectory. The exercise deadline never drives motion.
export function orbitFor(f: World, id: number, range: number, az: number, el: number): Orbit {
  const p = heading(az, el, range * 1000)
  for (let i = 0; i < 3; i++) p[i] += f.ship.p[i]
  // A custom altitude can place a deck entry below the surface. Retain its
  // azimuth and elevation, moving the opening point beyond the far limb.
  const minimum = radius + 1.5e6
  if (norm(p) < minimum) {
    const unit = heading(az, el, 1)
    const along = p[0] * unit[0] + p[1] * unit[1] + p[2] * unit[2]
    const extra = Math.sqrt(along * along + minimum * minimum - norm(p) ** 2) - along
    for (let i = 0; i < 3; i++) p[i] += unit[i] * extra
  }
  const speed = Math.sqrt(mu / norm(p)),
    d = Math.max(1, Math.hypot(p[0], p[2]))
  return { p, v: [(p[2] * speed) / d, Math.sin(id) * speed * 0.12, (-p[0] * speed) / d] }
}
export function updateTrack(s: Sim, t: Track, old: Field) {
  if (t.opened < s.t) propagate(t.orbit, old, s.world.field, 1)
  const r = relative(sub(t.orbit.p, s.world.ship.p))
  t.bearing = r.bearing
  t.elevation = r.elevation
  if (t.range) t.range = Math.max(1, r.range)
  if (t.range && s.t % 45 === 0 && !s.stress) {
    t.trail.push([t.bearing, t.elevation, t.range])
    if (t.trail.length > 40) t.trail.shift()
  }
}
function driftRocks(w: World, t: number) {
  const a = ephemeris(t - 10),
    o: Orbit = { p: zero(), v: zero() }
  for (let i = 0; i < w.rocks.length; i += 6) {
    for (let j = 0; j < 3; j++) {
      o.p[j] = w.rocks[i + j]
      o.v[j] = w.rocks[i + 3 + j]
    }
    propagate(o, a, w.field, 10)
    w.rocks.set(o.p, i)
    w.rocks.set(o.v, i + 3)
  }
}
export function fly(s: Sim, dry: number, authority: number, wings: number) {
  const f = s.world,
    prev = f.field
  f.field = ephemeris(s.t)
  const gear = postures[s.posture],
    d = drive(s.posture, s.mass)
  const used = Math.min(s.mass - dry, d.flow),
    dv = deltaV(gear.isp, s.mass, s.mass - used)
  f.burn = d.flow ? used / d.flow : 0
  f.dv += dv
  f.consumed += used
  const goal = quaternion(f.target)
  const next = inertia(s.mass, wings)
  for (let i = 0; i < 3; i++) f.omega[i] *= f.inertia[i] / next[i]
  f.inertia = next
  const moving = Math.abs(goal.reduce((a, x, i) => a + x * f.q[i], 0)) < 0.99999999 || norm(f.omega) > 1e-5
  f.steps = moving ? 20 : 10
  // Split the last powered interval at actual fuel exhaustion. Use midpoint body
  // direction, exact rocket impulse over each mass interval, and two gravity kicks.
  const start = f.ship.p.slice() as Vec
  const impulse = zero()
  let a = prev,
    elapsed = 0
  for (let i = 0; i < f.steps; i++) {
    const end = (i + 1) / f.steps
    while (elapsed < end) {
      const to = elapsed < f.burn ? Math.min(end, f.burn) : end,
        dt = to - elapsed
      const b = to === 1 ? f.field : ephemeris(s.t - 1 + to)
      if (moving) rotate(f, goal, dt * 0.5, authority)
      if (f.docked < 0) {
        const stepDV =
          elapsed < f.burn ? deltaV(gear.isp, s.mass - d.flow * elapsed, s.mass - d.flow * to) : 0
        const dir = forward(f.q)
        for (let j = 0; j < 3; j++) impulse[j] = dir[j] * stepDV
        propagate(f.ship, a, b, dt, impulse)
      }
      if (moving) rotate(f, goal, dt * 0.5, authority)
      elapsed = to
      a = b
    }
  }
  if (!moving) {
    f.omega.fill(0)
    f.torque.fill(0)
  }
  for (const o of f.fleet) propagate(o, prev, f.field, 1)
  if (f.docked < 0) {
    s.mass -= used
  } else {
    const port = f.fleet[f.docked]
    f.ship = { p: [...port.p], v: [...port.v] }
    if (f.transfer) {
      const cargo = Math.min(port.fuel, 300, Math.max(0, P.mass - P.dry + dry - s.mass))
      s.mass += cargo
      port.fuel -= cargo
      f.delivered += cargo
      if (!cargo) {
        f.transfer = false
        note(s, 'Port', 'Hydrogen transfer complete.')
      }
    }
  }
  for (const o of f.fleet) {
    if (o.route < 4 || s.t !== o.due) continue
    const distance = norm(sub(o.p, f.ship.p))
    f.reports.push({ name: o.name, sent: s.t, arrival: s.t + distance / P.c, distance, fuel: o.fuel })
    if (f.reports.length > 50) f.reports.shift()
    o.due += 600
  }
  if (s.t % 10 === 0) driftRocks(f, s.t)
  if (s.t % 30 === 0) {
    f.path.push([...f.ship.p])
    if (f.path.length > 361) f.path.shift()
  }
  f.distance += norm(sub(f.ship.p, start))
  const flux = sunlight(f.ship.p, f.field.sun)
  if (!flux !== !f.flux) note(s, 'Orbit', flux ? 'Sunlight restored.' : 'Entered planetary shadow.')
  f.flux = flux
  if (norm(f.ship.p) <= radius) s.end = 'Planetary impact'
  return prev
}
