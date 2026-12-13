import { clamp } from './sim/core.ts'
import { degree, forward, mu, norm, radius, type World, type Orbit, type Vec } from './sim/flight.ts'

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const scale = (v: Vec, x: number) => v.map((n) => n * x) as Vec
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
// Osculating conic in its own orbital plane, including inclined and open trajectories.
export function conic({ p, v }: Orbit) {
  const r = norm(p),
    h = cross(p, v),
    l = dot(h, h) / mu
  const x = scale(p, 1 / r),
    y = cross(scale(h, 1 / Math.max(1, norm(h))), x)
  const ex = l / r - 1,
    ey = (-dot(x, v) * norm(h)) / mu,
    e = Math.hypot(ex, ey)
  const path: (Vec | null)[] = []
  for (let i = 0; i <= 180; i++) {
    const c = Math.cos(i * degree * 2),
      s = Math.sin(i * degree * 2)
    const range = l / (1 + ex * c + ey * s)
    path.push(
      range < radius || range > 2e9 || !Number.isFinite(range)
        ? null
        : [range * (c * x[0] + s * y[0]), range * (c * x[1] + s * y[1]), range * (c * x[2] + s * y[2])],
    )
  }
  return { e, path, peri: l / (1 + e) - radius, apo: e < 1 ? l / (1 - e) - radius : Infinity }
}
export class OrbitMap {
  yaw = -12
  tilt = 54
  zoom = 1
  canvas: HTMLCanvasElement
  constructor(canvas: HTMLCanvasElement, rerender: () => void) {
    this.canvas = canvas
    canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId)
    canvas.onpointermove = (e) => {
      if (!canvas.hasPointerCapture(e.pointerId)) return
      this.yaw = (this.yaw + 0.4 * e.movementX) % 360
      this.tilt = clamp(this.tilt + 0.4 * e.movementY, -90, 90)
      rerender()
    }
    canvas.onwheel = (e) => {
      e.preventDefault()
      this.zoom = clamp(this.zoom * Math.exp(-e.deltaY * 0.002), 0.05, 3)
      rerender()
    }
  }
  draw(f: World, arc: ReturnType<typeof conic>) {
    const el = this.canvas,
      w = el.clientWidth,
      h = el.clientHeight,
      dpr = Math.min(2, devicePixelRatio)
    if (!w || !h) return
    if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
      el.width = Math.round(w * dpr)
      el.height = Math.round(h * dpr)
    }
    const c = el.getContext('2d')!
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.clearRect(0, 0, w, h)
    const cx = w / 2,
      cy = h / 2
    const k = (this.zoom * Math.min(w, h)) / Math.max(4.9e7, norm(f.ship.p) * 2.6)
    const a = Math.sin(this.yaw * degree),
      b = Math.cos(this.yaw * degree),
      t = Math.sin(this.tilt * degree),
      u = Math.cos(this.tilt * degree)
    const sx = (x: number, z: number) => cx + k * (b * x - a * z)
    const sy = (x: number, y: number, z: number) => cy + k * (t * (a * x + b * z) - u * y)
    const xy = ([x, y, z]: Vec): [number, number] => [sx(x, z), sy(x, y, z)]
    c.font = '11px Plex,monospace'
    const line = (path: (Vec | null)[], color: string, width = 1) => {
      c.lineWidth = width
      c.strokeStyle = color
      c.beginPath()
      let jump = true
      for (const p of path) {
        if (!p) {
          jump = true
          continue
        }
        if (jump) c.moveTo(...xy(p))
        else c.lineTo(...xy(p))
        jump = false
      }
      c.stroke()
    }
    const disk = (r: number, color: string) => {
      c.beginPath()
      c.arc(cx, cy, r * k, 0, 2 * Math.PI)
      c.fillStyle = color
      c.fill()
    }
    const spacing = k * 1e7 > 48 ? 1e7 : k * 1e7 > 12 ? 5e7 : 1e8
    const span = Math.min(15, Math.ceil(w / k / spacing))
    for (let j = 1; j <= span; j++) {
      const r = j * spacing * k
      c.beginPath()
      c.ellipse(cx, cy, r, Math.abs(t * r), 0, 0, 2 * Math.PI)
      c.lineWidth = 1
      c.strokeStyle = '#21333e'
      c.stroke()
      if (r + cx < w - 25) {
        c.fillStyle = '#78919e'
        c.fillText(String((j * spacing) / 1e6), cx + r + 3, cy - 4)
      }
    }
    for (let i = 0; i < 12; i++) {
      const v = (i * Math.PI) / 6
      line(
        [
          [0, 0, 0],
          [(w / k) * Math.cos(v), 0, (w / k) * Math.sin(v)],
        ],
        '#1b2b34',
      )
    }
    // Sun's projection on the XZ plane. Shade the equatorial section of the umbra.
    const axis = scale(f.field.sun, -1 / norm(f.field.sun))
    const shadow = (d: number, j: number): Vec => [
      axis[0] * d - axis[2] * radius * j,
      0,
      axis[2] * d + axis[0] * radius * j,
    ]
    c.beginPath()
    for (const p of [shadow(0, 1), shadow((w / k) * 3, 1), shadow((w / k) * 3, -1), shadow(0, -1)])
      c.lineTo(...xy(p))
    c.fillStyle = '#060c1180'
    c.fill()
    for (const j of [-1, 1]) line([shadow(0, j), shadow((w / k) * 3, j)], '#425368')
    disk(radius, '#142e3e')
    c.lineWidth = 1
    c.strokeStyle = '#446073'
    c.stroke()
    const [lx, ly] = xy(scale(axis, -radius))
    const angle = Math.atan2(ly - cy, lx - cx)
    c.beginPath()
    c.arc(cx, cy, radius * k, angle - Math.PI / 2, angle + Math.PI / 2)
    c.fillStyle = '#254858'
    c.fill()
    c.strokeStyle = '#e0c383'
    c.stroke()
    c.fillStyle = '#718b9c'
    for (let i = 0; i < f.rocks.length; i += 6) {
      const x = f.rocks[i],
        y = f.rocks[i + 1],
        z = f.rocks[i + 2]
      c.fillRect(sx(x, z), sy(x, y, z), 1.5, 1.5)
    }
    c.setLineDash([4, 4])
    line(arc.path, '#8fc6d8')
    c.setLineDash([])
    line([...f.path, f.ship.p], '#99e3c0', 2)
    const [x, y] = xy(f.ship.p)
    const [dx, dy] = xy(scale(forward(f.q), 38 / k))
    c.strokeStyle = '#e5edf2'
    c.lineWidth = 1.5
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + dx - cx, y + dy - cy)
    c.stroke()
    const used: [[number, number]] = [[x + 8, y - 9]]
    for (const [i, o] of f.fleet.entries()) {
      const [a, b] = xy(o.p)
      const color = i < 2 ? '#eed089' : i < 4 ? '#81b7ff' : '#8fcebf'
      c.fillStyle = color
      if (i < 4) {
        c.strokeStyle = color
        c.strokeRect(a - 4, b - 4, 8, 8)
      } else c.fillRect(a - 2, b - 2, 4, 4)
      for (const off of [14, -9, 27, -22]) {
        if (used.some(([u, v]) => Math.abs(u - a - 6) < 42 && Math.abs(v - b - off) < 13)) continue
        used.push([a + 6, b + off])
        c.fillText(o.name, a + 6, b + off)
        break
      }
    }
    c.fillStyle = '#b5ffda'
    c.beginPath()
    c.arc(x, y, 3.6, 0, Math.PI * 2)
    c.fill()
    c.fillText('C72', x + 8, y - 9)
    c.fillStyle = '#a9c2ce'
    c.fillText('R / Mm', 12, 21)
    c.fillText(
      'AZ ' + Math.round(this.yaw) + '°   EL ' + Math.round(this.tilt) + '°   ' + this.zoom.toFixed(2) + '×',
      12,
      h - 13,
    )
    c.fillStyle = '#e0c383'
    c.fillText(
      '☉',
      cx + Math.cos(angle) * (Math.min(w, h) * 0.45) - 5,
      cy + Math.sin(angle) * (Math.min(w, h) * 0.45) + 5,
    )
  }
}
