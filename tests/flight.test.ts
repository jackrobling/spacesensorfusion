import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, order, start, frame } from '../src/sim/core.ts'
import { defaults } from '../src/sim/scenario.ts'
import { angles, mu, norm, orbitFor, quaternion, radius, sub, sunlight } from '../src/sim/flight.ts'
import { deltaV } from '../src/sim/physics.ts'
import { physical as P } from '../src/sim/data.ts'

test('unpowered orbital closure, shadow and finite message transit', () => {
  const s = start(42, false, { ...defaults, altitude: 3629 })
  order(s, { type: 'posture', value: 'EMCON' })
  const f = s.world,
    initial = norm(f.ship.p)
  const energy = () => norm(f.ship.v) ** 2 / 2 - mu / norm(f.ship.p)
  const first = energy()
  advance(s, 2200)
  assert.equal(f.flux, 0)
  assert.equal(sunlight([-2 * radius, 0, 0], f.field.sun) > 0, true)
  assert.ok(f.reports[0].arrival > f.reports[0].sent)
  advance(s, Math.round(2 * Math.PI * Math.sqrt(initial ** 3 / mu)) - s.t)
  assert.ok(norm(sub(f.ship.p, [0, 0, initial])) < 4000)
  assert.ok(Math.abs(energy() - first) < Math.abs(first) * 1e-5)
  assert.equal(f.dv, 0)
})
test('quaternion steering converges under bounded torque and changing mass', () => {
  const s = start()
  const target: [number, number, number] = [65, -30, 15]
  assert.ok(norm(sub(angles(quaternion(target)), target)) < 1e-7)
  order(s, { type: 'attitude', target })
  advance(s, 5)
  assert.ok(s.world.torque.every((x) => Math.abs(x) <= 2e6))
  advance(s, 395)
  assert.ok(norm(sub(angles(s.world.q), target)) < 0.05)
  assert.ok(Math.abs(Math.hypot(...s.world.q) - 1) < 1e-12)
  assert.ok(Math.abs(s.world.dv - deltaV(5000, P.mass, s.mass)) < 1e-7)
})
test('docking and transfer conserve hydrogen and require a local berth', () => {
  const s = start(23, false, { ...defaults, propellant: 320 })
  const f = s.world
  assert.ok(order(s, { type: 'dock', index: 1 }))
  assert.equal(order(s, { type: 'dock', index: 0 }), '')
  assert.ok(order(s, { type: 'posture', value: 'Cruise' }))
  const before = s.mass + f.fleet[0].fuel
  order(s, { type: 'transfer' })
  advance(s, 600)
  assert.equal(s.mass, P.mass)
  assert.equal(f.fleet[0].fuel + s.mass, before)
  assert.deepEqual(f.ship.p, f.fleet[0].p)
  assert.equal(order(s, { type: 'dock', index: -1 }), '')
  assert.equal(f.docked, -1)
})
test('geometric ranges do not follow deadlines or disclose unranged coordinates', () => {
  const a = start(),
    b = start()
  const t = frame(a).tracks.find((t) => !t.range)!
  assert.deepEqual(t.orbit.p, [0, 0, 0])
  b.tracks[0].due += 100
  advance(a, 250)
  advance(b, 250)
  assert.equal(a.tracks[0].range, b.tracks[0].range)
  assert.ok(a.tracks[0].trail.length > 1)
})

test('a custom opening altitude cannot spawn a record inside the planet', () => {
  const { world } = start()
  const o = orbitFor(world, 107, 11000, 0, 0)
  assert.ok(norm(o.p) > radius)
  assert.ok(o.v.every(Number.isFinite))
})
test('a partial final burn gives the exact impulse without over-drawing propellant', () => {
  const s = start()
  s.mass = P.dry + 2
  advance(s, 1)
  assert.ok(s.world.burn > 0 && s.world.burn < 1)
  assert.equal(s.mass, P.dry)
  assert.equal(s.posture, 'EMCON')
  assert.equal(s.world.dv, deltaV(5000, P.dry + 2, P.dry))
  assert.ok(Math.abs(s.plant.hydrogen - (2 * P.hydrogen) / 1e6) < 1e-10)
})
