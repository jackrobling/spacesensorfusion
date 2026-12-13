import { advance, order, start, type Sim, type Order } from './core.ts'
import { exercises as E, pieces, tasks, postures } from './data.ts'
import { scenario, defaults, type Scenario } from './scenario.ts'
import type { Vec } from './flight.ts'

export const format = 'parcae-watch/1'
export type Recording = {
  format: string
  config: Scenario
  stress: boolean
  at: number
  orders: { at: number; command: Order }[]
}
function valid(condition: boolean): asserts condition {
  if (!condition) throw Error('Invalid watch file or incompatible version.')
}
function integer(x: number, min: number, max: number) {
  valid(Number.isInteger(x) && x >= min && x <= max)
  return x
}
// Reconstruct only typed commands. No document content, simulation objects or markup from disk.
function parse(a: Order): Order {
  valid(!!a && typeof a === 'object')
  const type = a.type
  switch (type) {
    case 'settings': {
      valid(!!a.value && typeof a.value === 'object' && !Array.isArray(a.value))
      for (const [k, v] of Object.entries(a.value)) {
        valid(Object.hasOwn(E.defaults, k))
        if (k === 'doctrine') valid(v === 'Single' || v === 'Pair')
        else if (k === 'threshold' || k === 'trust') integer(v as number, k === 'threshold' ? 50 : 0, 100)
        else valid(typeof v === 'boolean')
      }
      return { type, value: { ...a.value } }
    }
    case 'attitude':
      valid(Array.isArray(a.target) && a.target.length === 3)
      return {
        type,
        target: a.target.map((v, i) => integer(v, i === 1 ? -85 : -180, i === 1 ? 85 : 180)) as Vec,
      }
    case 'coolant':
    case 'radiator':
      valid([0, 25, 50, 75, 100].includes(a.value) || (a.type === 'radiator' && a.value === 15))
      return { type, value: a.value }
    case 'isolate':
    case 'repair':
    case 'dock':
      return { type, index: type === 'dock' ? integer(a.index, -1, 1) : integer(a.index, 0, 9) }
    case 'transfer':
    case 'vent':
    case 'finish':
      return { type }
    case 'posture':
      valid(typeof a.value === 'string' && Object.hasOwn(postures, a.value))
      return { type, value: a.value }
    case 'class':
      return { type, id: integer(a.id, 104, 10000), value: integer(a.value, -1, 3) }
    case 'task':
      valid(typeof a.key === 'string' && Object.hasOwn(tasks, a.key))
      return { type, key: a.key, id: integer(a.id, 104, 10000) }
    case 'piece':
      valid(typeof a.key === 'string' && Object.hasOwn(pieces, a.key))
      return { type, key: a.key, id: integer(a.id, 104, 10000) }
    case 'stop':
      valid(typeof a.key === 'string' && (Object.hasOwn(pieces, a.key) || Object.hasOwn(tasks, a.key)))
      return { type, key: a.key }
    default:
      throw Error('Unrecognised watch command.')
  }
}
export function fresh(config = defaults, stress = false) {
  const s = start(config.seed, stress, config)
  const record: Recording = { format, config: s.config, stress, at: 0, orders: [] }
  return { s, record, index: 0, replay: false }
}
export type Session = ReturnType<typeof fresh>
export function issue(game: Session, a: Order) {
  if (game.replay) return 'Playback only. Take control in Files to change the watch.'
  if (game.record.orders.length >= 20000) return 'Watch file full. Start a new watch.'
  const message = order(game.s, a)
  if (!message) game.record.orders.push({ at: game.s.t, command: a })
  return message
}
function until(s: Sim, t: number) {
  advance(s, t - s.t)
  valid(s.t === t)
}
export function run(game: Session, seconds: number) {
  const { s, record: r } = game
  if (!game.replay) {
    advance(s, seconds)
    r.at = s.t
    return
  }
  const end = Math.min(s.t + seconds, r.at)
  while (game.index < r.orders.length && r.orders[game.index].at <= end) {
    const e = r.orders[game.index++]
    until(s, e.at)
    valid(order(s, e.command) === '')
  }
  until(s, end)
}
export function takeControl(game: Session) {
  if (!game.replay) return
  game.record.orders.length = game.index
  game.record.at = game.s.t
  game.replay = false
}
export function seek(record: Recording, at: number) {
  const g = fresh(record.config, record.stress)
  g.record = { ...record, orders: record.orders.slice() }
  g.replay = true
  run(g, integer(at, 0, record.at))
  return g
}
export function restore(text: string, replay = false) {
  valid(text.length < 4000000)
  let r: Recording
  try {
    r = JSON.parse(text)
  } catch {
    throw Error('Unreadable JSON watch file.')
  }
  valid(
    !!r &&
      r.format === format &&
      typeof r.stress === 'boolean' &&
      Array.isArray(r.orders) &&
      r.orders.length <= 20000,
  )
  const config = scenario(r.config),
    at = integer(r.at, 0, E.duration)
  let last = 0
  const orders = r.orders.map((e) => {
    valid(!!e)
    last = integer(e.at, last, at)
    return { at: last, command: parse(e.command) }
  })
  // Verify the entire timeline in isolation, including simulation-dependent rules.
  const record = { format, config, at, stress: r.stress, orders }
  const g = seek(record, at)
  if (replay) return seek(record, 0)
  takeControl(g)
  return g
}
