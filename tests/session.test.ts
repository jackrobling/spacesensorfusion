import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh, issue, restore, run, seek, takeControl } from '../src/sim/session.ts'
import { defaults } from '../src/sim/scenario.ts'

test('journal, portable save, replay, seek and fork include same-tick commands', () => {
  const g = fresh({ ...defaults, seed: 42, heat: 80, faultAt: 150, fault: 5, propellant: 260 })
  issue(g, { type: 'dock', index: 0 })
  issue(g, { type: 'transfer' })
  run(g, 231)
  issue(g, { type: 'repair', index: 5 })
  issue(g, { type: 'dock', index: -1 })
  issue(g, { type: 'attitude', target: [45, 3, -3] })
  issue(g, { type: 'posture', value: 'Cruise' })
  const saved = JSON.stringify(g.record)
  assert.deepEqual(restore(saved).s, g.s)
  run(g, 1100)
  const r = restore(JSON.stringify(g.record), true)
  assert.ok(issue(r, { type: 'vent' }))
  run(r, 231)
  assert.deepEqual(r.s, restore(saved).s)
  run(r, 2000)
  assert.deepEqual(r.s, g.s)
  const branch = seek(g.record, 100)
  takeControl(branch)
  assert.equal(branch.record.orders.length, 2)
  assert.equal(branch.record.at, 100)
  assert.equal(g.record.at, 1331)
  assert.equal(g.record.orders.length, 6)
  issue(branch, { type: 'vent' })
  assert.deepEqual(restore(JSON.stringify(branch.record)).s, branch.s)
})
test('rejects corrupt, out of bounds and impossible recordings', () => {
  const g = fresh()
  run(g, 56)
  issue(g, { type: 'finish' })
  const valid = JSON.stringify(g.record)
  assert.deepEqual(restore(valid).s, g.s)
  for (const txt of [
    '{',
    valid.replace('"finish"', '"<>bad"'),
    valid.replace('"debris":360', '"debris":999999'),
    valid.replace('"finish"', '"dock","index":1'),
    valid.replace('"finish"', '"settings","value":{"tag":"abc"}'),
    valid.replace('"finish"', '"task","key":"constructor","id":104'),
  ])
    assert.throws(() => restore(txt))
})
