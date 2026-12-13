import { exercises as E } from './data.ts'
export const defaults = {
  seed: E.seed,
  altitude: 4629,
  propellant: 468,
  heat: Math.round(E.initialHeat * 100),
  debris: 360,
  traffic: 8,
  yaw: 0,
  pitch: 0,
  roll: 0,
  plant: 160,
  faultAt: 0,
  fault: 0,
}
export type Scenario = typeof defaults
// Numeric fields only. These limits also bound the work of importing an offline file.
export const fields: Record<keyof Scenario, [string, number, number]> = {
  seed: ['Deck seed', 1, 4294967295],
  altitude: ['Altitude · km', 3000, 50000],
  propellant: ['Hydrogen · t', 20, 468],
  heat: ['Jacket load · %', 0, 95],
  debris: ['Minor bodies', 0, 5000],
  traffic: ['Civil routes', 1, 32],
  yaw: ['Yaw · °', -180, 180],
  pitch: ['Pitch · °', -85, 85],
  roll: ['Roll · °', -180, 180],
  plant: ['Generator limit · MW', 30, 200],
  faultAt: ['Fault at second · 0 off', 0, E.duration - 1],
  fault: ['Fault module', 0, 9],
}
export function scenario(input: unknown): Scenario {
  const out = { ...defaults }
  for (const k of Object.keys(fields) as (keyof Scenario)[]) {
    const v = (input as Scenario)?.[k],
      [label, min, max] = fields[k]
    if (!Number.isInteger(v) || v < min || v > max) throw Error('Invalid ' + label)
    out[k] = v
  }
  return out
}
