// Use the same time-compression workload as a 60 ms worker packet at 300x.
// structuredClone approximates the worker boundary. No canvas or DOM here.
import { advance, start, frame } from '../src/sim/core.ts'
import { defaults } from '../src/sim/scenario.ts'
import { exercises as E } from '../src/sim/data.ts'
import assert from 'node:assert/strict'

for (const [name, debris, traffic, trial] of [
  ['Default', 360, 8, false],
  ['Belt', 5000, 32, false],
  ['Belt + trial', 5000, 32, true],
] as const) {
  const s = start(E.seed, trial, { ...defaults, debris, traffic })
  const intervals: number[] = []
  const startTime = performance.now()
  while (!s.end) {
    const from = performance.now()
    advance(s, 18)
    const snapshot = structuredClone(frame(s))
    assert.equal(snapshot.t, s.t)
    intervals.push(performance.now() - from)
  }
  const elapsed = performance.now() - startTime
  intervals.sort((a, b) => a - b)
  const p95 = intervals[Math.floor(intervals.length * 0.95)]
  console.log(
    name,
    '·',
    s.t,
    'sim s ·',
    elapsed.toFixed(1),
    'ms ·',
    ((1000 * s.t) / elapsed).toFixed(0) + '× · p95',
    p95.toFixed(2),
    'ms/packet',
  )
  assert.ok(s.world.rocks.every(Number.isFinite))
  assert.ok(s.world.ship.p.every(Number.isFinite))
  assert.ok(s.plant.cells.every(Number.isFinite))
}
