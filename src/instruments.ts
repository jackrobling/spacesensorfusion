import { postures, type Posture } from './sim/data.ts'
import { instruments, sampleWindow, samplePeriod, type Frame, type Sample } from './sim/core.ts'
import { drive } from './sim/physics.ts'

type Field = Exclude<keyof Sample, 't' | 'aux'>
// Each sparkline uses its printed extrema. Centre flat lines and round to the displayed precision.
const channels: [Field, string, string][] = [
  ['hull', 'Hull', '%'],
  ['heatGJ', 'Sink', 'GJ'],
  ['exposure', 'Exposure', 'pts'],
  ['propellant', 'Propellant', 't'],
  ['draw', 'Demand', 'MW'],
  ['cooling', 'H₂ cooling', 'MW'],
  ['net', 'Jacket Δ', 'MW'],
]
const modes = Object.keys(postures) as Posture[]
const signed = (v: number, digits = 1) => (v > 0 ? '+' : '') + v.toFixed(digits)
export function engineering() {
  return `<div class="channel captions"><span>Channel</span><span>Now</span><span>Unit</span><span>−30 min → 0</span><span>Low</span><span>High</span></div>
  ${channels
    .map(
      ([
        k,
        label,
        unit,
      ]) => `<div class="channel" id="meter-${k}" title="Last 30 minutes · ${samplePeriod} s samples · each trace scaled between its low and high readings">
    <span>${label}</span><b></b><small>${unit}</small>
    <svg viewBox="0 0 90 20" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="90" y1="10" y2="10"/><polyline/><circle r="1.9" cx="88"/></svg>
    <span></span><span></span></div>`,
    )
    .join('')}
  <div class="heading" title="Posture at current mass, hotel minus rated H₂ cooling only">Drive baseline <small id="mass"></small><select id="posture" aria-label="Ship posture">${modes.map((k) => '<option>' + k + '</option>').join('')}</select></div>
  <div class="mode captions"><span>Posture</span><span>Accel g</span><span>kg/s</span><span>Rad %</span><span>Load MW</span><span>Δ MW</span></div>
  ${modes.map((k) => `<button data-a="posture-${k}" class="mode" title="Set ${k} posture · values at current mass, hotel minus rated H₂ cooling only"><span>${k}</span><span></span><span></span><span>${postures[k].wings * 100}</span><span>${postures[k].load}</span><span></span></button>`).join('')}`
}
function value(n: Element, v: string) {
  if (n.textContent !== v) n.textContent = v
}

export function updateInstruments(s: Frame) {
  const real = instruments(s)
  const samples = s.samples.filter((a) => a.t < s.t && a.t >= s.t - sampleWindow).concat(real)
  for (const [k] of channels) {
    const row = document.getElementById('meter-' + k)!
    const rounded = (v: number) => Number(v.toFixed(k === 'hull' ? 0 : 1))
    const a = samples.map((p) => rounded(p[k]))
    const min = Math.min(...a),
      max = Math.max(...a)
    const fmt = (v: number) => (k === 'net' ? signed(v) : v.toFixed(k === 'hull' ? 0 : 1))
    const cells = row.children
    value(cells[1], fmt(rounded(real[k])))
    value(cells[4], fmt(min))
    value(cells[5], fmt(max))
    const y = (v: number) => (min === max ? '10' : (18 - (16 * (rounded(v) - min)) / (max - min)).toFixed(2))
    const path = samples
      .map((p) => (88 - ((s.t - p.t) / sampleWindow) * 86).toFixed(1) + ',' + y(p[k]))
      .join(' ')
    cells[3].querySelector('polyline')!.setAttribute('points', path)
    cells[3].querySelector('circle')!.setAttribute('cy', y(real[k]))
  }
  const mass = s.mass / 1000
  value(document.getElementById('mass')!, mass.toFixed(1) + ' t')
  const select = document.getElementById('posture') as HTMLSelectElement
  if (select.value !== s.posture) select.value = s.posture
  for (const k of modes) {
    const row = document.querySelector<HTMLButtonElement>('[data-a="posture-' + k + '"]')!
    const d = drive(k, s.mass)
    row.setAttribute('aria-pressed', String(k === s.posture))
    value(row.children[1], d.gravity.toFixed(4))
    value(row.children[2], d.flow.toFixed(2))
    value(row.children[5], signed(postures[k].load - d.cooling))
  }
}
