import test from 'node:test'
import assert from 'node:assert/strict'
import { start, advance, order, frame, confidence } from '../src/sim/core.ts'
import { physical } from '../src/sim/data.ts'
test('fixed steps give the same result under compression and pause', () => {
  const a = start(),
    b = start()
  advance(a, 0)
  assert.deepEqual(a, b)
  for (let i = 0; i < 83; i++) advance(a, 60)
  advance(b, 4980)
  assert.deepEqual(a, b)
  assert.ok(!frame(a).truth)
  assert.ok(a.tracks.length > 0)
})
test('manual tasks finish only after clock advances, annotations persist', () => {
  const s = start()
  const t = s.tracks[0]
  order(s, { type: 'class', id: t.id, value: 2 })
  order(s, { type: 'task', id: t.id, key: 'deep' })
  advance(s, 149)
  assert.equal(t.grade, -1)
  advance(s, 1)
  assert.equal(t.grade, 1)
  assert.equal(t.assigned, 2)
  assert.ok(confidence(t) > 80)
  assert.ok(s.spent['Deep scan'] > 0)
})
test('thermal lock, recovery, sprint and vent bounds', () => {
  const s = start()
  s.heat = physical.sink - 1
  order(s, { type: 'posture', value: 'Cruise' })
  advance(s, 1)
  assert.ok(s.locked)
  order(s, { type: 'posture', value: 'Sprint' })
  advance(s, 50)
  assert.ok(!s.locked)
  order(s, { type: 'vent' })
  assert.equal(s.heat, 0)
  assert.equal(s.litres, 0)
  advance(s, 1500)
  assert.equal(s.posture, 'EMCON')
  assert.equal(s.mass, physical.dry - physical.ventMass)
})

test('evidence records when a clue arrived, including the initial observations', () => {
  const s = start()
  const t = s.tracks[0]
  assert.deepEqual(t.readings, [{ key: 'spectrum', at: 0, glyph: 1 }])
  assert.equal(s.tracks[3].readings[0].at, 0)
  assert.deepEqual(s.tracks[2].readings, [])
  advance(s, 14)
  order(s, { type: 'task', id: t.id, key: 'profile' })
  advance(s, 64)
  assert.equal(t.readings.length, 1)
  advance(s, 1)
  assert.equal(t.readings[1].at, 79)
  assert.equal(t.readings[1].key, 'profile')
})

test('engineering readings are bounded, sampled in simulation time and restart cleanly', () => {
  const s = start()
  assert.equal(s.samples.length, 1)
  assert.ok(Math.abs(s.samples[0].heatGJ - 42) < 1e-9)
  assert.equal(s.samples[0].propellant, 468)
  order(s, { type: 'task', id: s.tracks[0].id, key: 'spectrum' })
  advance(s, 30)
  assert.equal(s.samples[1].draw, 32)
  advance(s, 30)
  assert.equal(s.samples[2].draw, 24)
  advance(s, 1800)
  assert.equal(s.samples.length, 61)
  assert.equal(s.samples[0].t, 60)
  assert.equal(s.samples.at(-1)?.t, 1860)
  const current = frame(s)
  const last = current.samples.at(-1)!
  assert.equal(last.net, s.load)
  assert.ok(
    Math.abs(last.net - (s.plant.exchange - s.plant.lift - s.plant.hydrogen - s.plant.spilled)) < 1e-8,
  )
  assert.equal(start().samples.length, 1)
})

test('releasing a manual mark immediately respects the current automatic ID settings', () => {
  const s = start()
  const t = s.tracks[1]
  const assign = (value: number) => order(s, { type: 'class', id: t.id, value })
  assign(3)
  assign(-1)
  assert.equal(t.assigned, 0)
  assign(3)
  order(s, { type: 'settings', value: { threshold: 95 } })
  assert.equal(t.assigned, 3)
  assign(-1)
  assert.equal(t.assigned, -1)
  order(s, { type: 'settings', value: { threshold: 80, autoId: false } })
  assign(2)
  assign(-1)
  assert.equal(t.assigned, -1)
})

test('automatic coasting stops the same station jobs as manual coasting', () => {
  const s = start()
  s.mass = physical.dry + 1
  order(s, { type: 'task', key: 'echo', id: 104 })
  order(s, { type: 'task', key: 'profile', id: 105 })
  advance(s, 1)
  assert.equal(s.posture, 'EMCON')
  assert.deepEqual(
    s.jobs.map((j) => j.key),
    ['profile'],
  )
})

test('a split opens child records at the split time without restarting their motion', () => {
  const s = start()
  order(s, { type: 'settings', value: { manager: false } })
  advance(s, 2700)
  const group = s.tracks.find((t) => t.group)!
  const nextId = s.id
  order(s, { type: 'task', key: 'profile', id: group.id })
  advance(s, 65)
  const child = s.tracks.find((t) => t.id === nextId)!
  assert.equal(child.opened, 2765)
  assert.equal(child.born, group.born)
  assert.equal(child.range, group.range)
  assert.notEqual(child.range, group.initial)
  advance(s, 60)
  assert.notEqual(child.range, child.initial)
})

test('a plot-wide job stays independent of the selected record and can be cancelled', () => {
  const s = start()
  order(s, { type: 'settings', value: { manager: false } })
  advance(s, s.tracks[0].due - 1)
  order(s, { type: 'task', key: 'pulse', id: s.tracks[0].id })
  advance(s, 2)
  assert.equal(s.jobs.length, 1)
  assert.equal(s.jobs[0].id, null)
  order(s, { type: 'stop', key: 'pulse' })
  assert.equal(s.jobs.length, 0)
})
