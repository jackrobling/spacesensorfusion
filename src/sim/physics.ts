import { physical as p, postures, type Posture } from './data.ts'

export const exhaust = (isp: number) => isp * p.g
export const thrust = (power: number, ve: number) => (ve > 0 ? (2 * power) / ve : 0)
export const massFlow = (force: number, ve: number) => (ve > 0 ? force / ve : 0)
export const deltaV = (isp: number, before: number, after: number) => exhaust(isp) * Math.log(before / after)
export const twoFaceFlux = (temperature: number, epsilon: number) => 2 * epsilon * p.sigma * temperature ** 4
export const lag = (km: number) => (km * 1000) / p.c
export const sailDrift = (density: number, seconds: number) => (p.flux * seconds ** 2) / (p.c * density)
export const storeMJ = (kg: number, ice: number, warming: number) =>
  (kg * (ice * p.ice + warming * p.water)) / 1e6
export const pumpMW = (lift: number, cold: number, hot: number, efficiency: number) =>
  (lift * (hot - cold)) / cold / efficiency

export function drive(mode: Posture, mass: number) {
  const gear = postures[mode]
  const ve = exhaust(gear.isp)
  const force = thrust(gear.power * p.jet, ve)
  const flow = massFlow(force, ve)
  return { force, flow, gravity: force / mass / p.g, cooling: (flow * p.hydrogen) / 1e6 }
}
