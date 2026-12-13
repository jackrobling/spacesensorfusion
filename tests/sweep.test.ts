import { norm, sub } from '../src/sim/flight.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  start,
  advance,
  dryMass,
  confidence,
  order,
  probabilities,
  samplePeriod,
  sampleWindow,
} from '../src/sim/core.ts'
import { exercises as E, physical as P, tasks, postures, type Posture, type Task } from '../src/sim/data.ts'

// Replay any failure with WATCH_SEED=<seed> WATCH_COUNT=1 npm test.
const count = Number(process.env.WATCH_COUNT ?? 12)
const first = Number(process.env.WATCH_SEED ?? E.seed)
const modes = Object.keys(postures) as Posture[]
const stations = Object.keys(tasks) as Task[]
test('state invariants across ' + count + ' seeded watches with mixed inputs', () => {
  for (let run = 0; run < count; run++) {
    const seed = first + run
    let random = seed
    const roll = (n: number) => {
      random = (Math.imul(1664525, random) + 1013904223) >>> 0
      return Math.floor((n * random) / 2 ** 32)
    }
    const s = start(seed)
    while (!s.end) {
      const t = s.tracks[roll(s.tracks.length)]
      const op = roll(16)
      if (op < 5 && t) order(s, { type: 'task', id: t.id, key: stations[roll(stations.length)] })
      if (op === 5) order(s, { type: 'posture', value: modes[roll(modes.length)] })
      if (op === 6 && t) order(s, { type: 'class', id: t.id, value: roll(5) - 1 })
      if (op === 7) order(s, { type: 'stop', key: stations[roll(stations.length)] })
      if (op === 8) order(s, { type: 'settings', value: { trust: 5 * roll(21) } })
      if (op === 9) order(s, { type: 'settings', value: { threshold: 50 + 5 * roll(11) } })
      if (op === 10) order(s, { type: 'settings', value: { manager: roll(2) > 0 } })
      if (op === 11 && roll(10) === 0) order(s, { type: 'vent' })
      if (op === 12) order(s, { type: 'settings', value: { autoId: roll(2) > 0 } })
      advance(s, E.speeds[roll(E.speeds.length)])
      const at = 'seed ' + seed + ' at ' + s.t
      const ids = new Set(s.tracks.map((t) => t.id))
      assert.equal(ids.size, s.tracks.length, at)
      assert.equal(ids.size + s.archive.length, Object.keys(s.truth).length, at)
      assert.ok(s.t <= E.duration && s.mass >= dryMass(s) && s.mass <= P.mass, at)
      assert.ok(s.heat >= 0 && s.heat <= P.sink && s.exposure >= 0 && s.exposure <= 100, at)
      assert.equal(s.jobs.length, new Set(s.jobs.map((j) => j.key)).size, at)
      for (const j of s.jobs) {
        if (j.key === 'pulse') assert.equal(j.id, null, at)
        else assert.ok(j.id !== null && ids.has(j.id), at)
        if (s.posture === 'EMCON') assert.ok(j.key in tasks && !tasks[j.key as Task].exposure, at)
      }
      assert.ok(s.samples.length <= sampleWindow / samplePeriod + 1, at)
      assert.equal(s.samples.at(-1)?.t, s.t - (s.t % samplePeriod), at)
      for (const t of s.tracks) {
        assert.ok(t.opened <= s.t && s.t < t.due && t.due <= E.duration, at)
        if (t.range)
          assert.equal(t.range, Math.max(1, Math.round(norm(sub(t.orbit.p, s.world.ship.p)) / 1000)), at)
        assert.ok(
          t.readings.every((r) => r.at >= t.opened && r.at <= s.t),
          at,
        )
        const scores = probabilities(t)
        assert.ok(scores.every((v) => v >= 0) && Math.abs(scores.reduce((a, b) => a + b, 0) - 100) < 1e-6, at)
        if (!t.manual && !t.group) {
          const eligible = s.settings.autoId && confidence(t) >= s.settings.threshold
          assert.equal(t.assigned >= 0, eligible, at + ' T-' + t.id)
        }
      }
    }
  }
})
