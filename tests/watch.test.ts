import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start, order, advance, frame } from '../src/sim/core.ts'
import { results } from '../src/sim/watch.ts'
import { exercises as E } from '../src/sim/data.ts'

test('unattended watch survives with mistakes and full debrief', () => {
  const s = start()
  advance(s, E.duration)
  const r = results(frame(s))
  assert.equal(s.end, 'Watch complete')
  assert.equal(s.breaches, 0)
  assert.ok(s.hits >= 1 && s.hits <= 3, 'hits ' + s.hits)
  assert.ok(s.wastes >= 10, 'wastes ' + s.wastes)
  assert.equal(s.tracks.length, 0)
  assert.equal(r.all.length, Object.keys(s.truth).length)
})
test('a player can protect the entire watch with visible seals and manual calls', () => {
  const s = start()
  order(s, { type: 'settings', value: { manager: false, watch: false } })
  for (let n = 0; n < E.duration; n += 5) {
    if (s.heat > 112500) order(s, { type: 'posture', value: 'Sprint' })
    if (s.heat < 15000 && s.posture === 'Sprint') order(s, { type: 'posture', value: 'Combat' })
    for (const t of s.tracks) {
      if (t.grade < 0 || t.manual) continue
      order(s, { type: 'class', id: t.id, value: t.grade })
      if (t.assigned < 2) order(s, { type: 'piece', id: t.id, key: 'screen' })
    }
    if (!s.jobs.length) {
      const t = s.tracks.find((t) => t.grade < 0)
      if (t) order(s, { type: 'task', id: t.id, key: 'deep' })
    }
    advance(s, 5)
  }
  assert.equal(s.hits, 0)
  assert.equal(s.breaches, 0)
  assert.equal(s.wastes, 0)
  assert.ok(s.twists.includes('deep'))
})
test('civil breach dominates score', () => {
  const s = start()
  order(s, { type: 'piece', key: 'screen', id: 107 })
  advance(s, E.duration)
  assert.equal(s.breaches, 1)
  assert.ok(results(frame(s)).value < 0)
})
test('sustained wards saturate and shut down before the last wave', () => {
  const s = start()
  order(s, { type: 'settings', value: { standing: true } })
  advance(s, E.waveInterval)
  assert.ok(s.locked)
  assert.equal(s.settings.standing, false)
  assert.ok(s.twists.includes('ward'))
  assert.ok(s.spent['Ward A'] > 0)
})
test('shared crew slot and exercise twists', () => {
  const s = start()
  order(s, { type: 'task', id: 104, key: 'deep' })
  assert.ok(order(s, { type: 'piece', id: 105, key: 'focus' }))
  order(s, { type: 'task', id: 104, key: 'pulse' })
  order(s, { type: 'task', id: 105, key: 'echo' })
  order(s, { type: 'piece', id: 112, key: 'wardA' })
  advance(s, E.duration)
  assert.deepEqual(new Set(s.twists), new Set(['echo', 'pulse', 'late', 'profile', 'ward', 'deep']))
})
test('220 visible tracks have unique references and no disclosed truth', () => {
  const f = frame(start(E.seed, true))
  assert.equal(new Set(f.tracks.map((t) => t.id)).size, 220)
  assert.ok(!('truth' in f))
})
