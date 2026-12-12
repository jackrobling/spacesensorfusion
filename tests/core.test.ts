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
  advance(s, 1805)
  assert.equal(s.samples.length, 61)
  assert.equal(s.samples[0].t, 60)
  assert.equal(s.samples.at(-1)?.t, 1860)
  const current = frame(s)
  const last = current.samples.at(-1)!
  assert.equal(last.net, last.draw - last.cooling)
  assert.equal(start().samples.length, 1)
})
