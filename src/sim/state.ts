import type { Plant } from './plant.ts'
import type { World, Orbit, Vec } from './flight.ts'
import type { Scenario } from './scenario.ts'
import {
  exercises as E,
  type Kind,
  type Clue,
  type Posture,
  type Task,
  type Piece,
  type Twist,
} from './data.ts'
export type Track = {
  orbit: Orbit
  trail: Vec[]
  id: number
  range: number
  initial: number
  bearing: number
  elevation: number
  opened: number
  born: number
  due: number
  scores: number[]
  assigned: number
  manual: boolean
  readings: { key: Clue; glyph: number; at: number }[]
  group: number
  cover: string
  wave: number
  outcome: string
  grade: number
  counted: boolean
}
export type Settings = { [K in keyof typeof E.defaults]: (typeof E.defaults)[K] }
// Plot-wide tasks have no owning track.
export type Job = { id: number | null; key: Task | Piece; start: number; due: number; crew: boolean }
export type Notice = { time: number; channel: string; text: string }
export type Order =
  | { type: 'attitude'; target: Vec }
  | { type: 'dock'; index: number }
  | { type: 'isolate' | 'repair'; index: number }
  | { type: 'coolant' | 'radiator'; value: number }
  | { type: 'transfer' }
  | { type: 'posture'; value: Posture }
  | { type: 'settings'; value: Partial<Settings> }
  | { type: 'task'; id: number; key: Task }
  | { type: 'stop'; key: Task | Piece }
  | { type: 'class'; id: number; value: number }
  | { type: 'piece'; id: number; key: Piece }
  | { type: 'vent' | 'finish' }
export type Sample = {
  t: number
  hull: number
  aux: Record<
    | 'height'
    | 'speed'
    | 'accel'
    | 'turn'
    | 'flux'
    | 'output'
    | 'store'
    | 'transfer'
    | 'temperature'
    | 'reject'
    | 'solar'
    | 'rate',
    number
  >
  heatGJ: number
  exposure: number
  propellant: number
  draw: number
  cooling: number
  net: number
}
export type Sim = {
  plant: Plant
  world: World
  config: Scenario
  samples: Sample[]
  t: number
  seed: number
  end: string
  wave: number
  id: number
  tracks: Track[]
  archive: Track[]
  truth: Record<number, Kind>
  jobs: Job[]
  feed: Notice[]
  settings: Settings
  posture: Posture
  heat: number
  load: number
  spent: Record<string, number>
  mass: number
  hull: number
  exposure: number
  litres: number
  locked: boolean
  hits: number
  wastes: number
  breaches: number
  shots: number
  stock: Record<Piece, number>
  pressure: Record<Twist, number>
  twists: Twist[]
  highWater: number
  nextWard: number
  stress: boolean
  ventedAt: number
}
export type Frame = Omit<Sim, 'truth'> & { truth?: Sim['truth'] }
export const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
export const name = (t: Track) => 'T-' + t.id
export function probabilities(t: Track) {
  const sum = t.scores.reduce((a, b) => a + b, 0)
  return t.scores.map((v) => (100 * v) / sum)
}
export const leader = (t: Track) => t.scores.indexOf(Math.max(...t.scores))
export const confidence = (t: Track) => Math.round(probabilities(t)[leader(t)])
export function note(s: Sim, channel: string, text: string) {
  s.feed.unshift({ time: s.t, channel, text })
  if (s.feed.length > E.maxLog) s.feed.pop()
}
