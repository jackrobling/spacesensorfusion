import assert from 'node:assert/strict'
import test from 'node:test'
import { advance, start, order, type Sim } from '../src/sim/core.ts'
import { batteryMax, capMax, cellCapacity, coldK, fusionMJ, iceKg, damage } from '../src/sim/plant.ts'
import { defaults } from '../src/sim/scenario.ts'
import { physical as P } from '../src/sim/data.ts'

function stock(s: Sim) {
  const p = s.plant
  return (
    s.heat +
    p.battery +
    p.cap +
    p.nodes.reduce((a, n) => a + n.capacity * n.temp, 0) +
    p.cells.reduce((a, t) => a + cellCapacity * t, 0)
  )
}
test('energy closure through generation, storage, hot and cold loops, eclipse, recharge and saturation', () => {
  const s = start(),
    p = s.plant
  for (let t = 0; t < 3100; t++) {
    if (t === 100 || t === 280) order(s, { type: 'isolate', index: 0 })
    if (t === 310) order(s, { type: 'coolant', value: 50 })
    if (t === 450) order(s, { type: 'posture', value: 'Cruise' })
    if (t === 600) damage(s)
    if (t === 900) s.heat = P.sink
    if (t === 1400) order(s, { type: 'posture', value: 'Sprint' })
    const before = stock(s)
    advance(s, 1)
    assert.ok(p.battery >= 0 && p.battery <= batteryMax && p.cap >= 0 && p.cap <= capMax)
    const residual = stock(s) - before - (p.generated + p.loss + p.jet + p.solar - p.rejected - p.hydrogen)
    assert.ok(Math.abs(residual) < 1e-7, 'energy residual ' + residual + ' MJ at ' + s.t)
  }
  assert.ok(p.boiled > 0)
  assert.ok(p.cells.every((t) => t > 0 && t < 1000))
})
test('phase change precedes liquid warming and deployment affects radiation', () => {
  assert.equal(iceKg(0), 268000)
  assert.equal(iceKg(fusionMJ), 0)
  assert.equal(coldK(fusionMJ), coldK(0))
  assert.ok(Math.abs(coldK(P.sink) - 300.15) < 0.1)
  const a = start(),
    b = start()
  order(b, { type: 'radiator', value: 100 })
  advance(a, 20)
  advance(b, 20)
  assert.ok(b.plant.rejected > a.plant.rejected)
  assert.ok(b.plant.mean < a.plant.mean)
  assert.ok(b.plant.cop > a.plant.cop)
  assert.ok(b.plant.cells[0] > b.plant.cells[23])
})
test('bus redundancy, defined fault, finite repair, reserve exhaustion and recovery', () => {
  const s = start(42, false, { ...defaults, faultAt: 30, fault: 1 }),
    p = s.plant
  advance(s, 30)
  assert.equal(p.busA, 0)
  assert.ok(p.busB > 0)
  assert.equal(order(s, { type: 'repair', index: 1 }), '')
  assert.ok(order(s, { type: 'repair', index: 2 }))
  advance(s, 180)
  assert.ok(p.busA > 0 && p.busB > 0)
  assert.equal(p.spares, 2)
  order(s, { type: 'isolate', index: 0 })
  order(s, { type: 'settings', value: { standing: true } })
  advance(s, 600)
  assert.ok(p.shed > 0 && p.brownout)
  assert.equal(s.posture, 'EMCON')
  assert.equal(p.served, 0)
  const boiled = p.boiled
  order(s, { type: 'isolate', index: 0 })
  advance(s, 40)
  assert.ok(p.battery > 0 && !p.brownout)
  assert.equal(p.boiled, boiled)
})
