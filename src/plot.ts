import { Vector3, OrthographicCamera } from 'three'
import { atlas, colour, km, role } from './art.ts'
import { sky } from './sky.ts'
import { clamp, name, type Frame, type Track } from './sim/core.ts'
import { exercises as E } from './sim/data.ts'
import { lag } from './sim/physics.ts'
import { Vessel } from './vessel.ts'

const TAU = 2 * Math.PI,
  D = TAU / 360
const radial = (km: number) => Math.log1p(km / 5000) / Math.log1p(90000 / 5000)
type XY = { x: number; y: number }
type Rect = [number, number, number, number]
const orientation = (bearing: number, elevation: number, r: number) => {
  const a = D * bearing,
    b = D * elevation
  return new Vector3(Math.sin(a) * Math.cos(b) * r, Math.sin(b) * r, -Math.cos(a) * Math.cos(b) * r)
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const n3 = (v: number) => String(Math.round(v)).padStart(3, '0')
export const layers = {
  grid: 'Range rings',
  names: 'Track labels',
  tails: 'Trails',
  stems: 'Altitude lines',
  errors: 'Uncertainty',
  cones: 'Picket sectors',
  sun: 'Solar glare',
  shells: 'Range shells',
}

export class Plot {
  host: HTMLElement
  field = document.createElement('canvas')
  base = document.createElement('canvas')
  display = document.createElement('canvas')
  ctx = this.display.getContext('2d')!
  vessel: Vessel
  symbols = atlas()
  camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
  w = 0
  h = 0
  dpr = 1
  r = 0
  cx = 0
  cy = 0
  yaw = 0
  pitch = 34
  zoom = 1
  pan = { x: 0, y: 0 }
  pick: (n: number) => void = () => {}
  onView = () => {}
  selected = 104
  hover = 0
  flat = false
  ship = false
  settings = {
    grid: true,
    names: true,
    tails: true,
    stems: true,
    errors: true,
    cones: false,
    sun: true,
    shells: false,
  }
  private marks: { id: number; x: number; y: number }[] = []
  private state?: Frame
  private needsBase = true
  private dirty = true
  private before = new Map<number, number>()
  private animationEnd = 0
  private updateAt = 0
  private shipYaw = 0
  private shipPitch = 24
  private shipZoom = 1
  private playing = false
  private lastBurn = 0

  constructor(host: HTMLElement) {
    this.host = host
    this.vessel = new Vessel()
    this.field.className = 'stars'
    host.prepend(this.field, this.base, this.vessel.canvas, this.display)
    this.display.setAttribute(
      'aria-label',
      'Tactical volume. Drag to orbit, shift and drag to pan, scroll to zoom.',
    )
    this.display.tabIndex = 0
    new ResizeObserver(() => this.resize()).observe(host)
    this.bind()
    this.resize()
    document.fonts.ready.then(() => this.change())
    requestAnimationFrame(this.draw)
  }
  resize() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight
    if (!w || !h) return
    this.w = w
    this.h = h
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    sky(this.field, w, h)
    for (const layer of [this.display, this.base]) {
      layer.width = w * this.dpr
      layer.height = h * this.dpr
      layer.getContext('2d')!.scale(this.dpr, this.dpr)
    }
    this.change()
  }
  change() {
    this.r = Math.min(this.w * 0.425, this.h * (this.flat ? 0.39 : 0.545)) * this.zoom
    this.cx = this.w * 0.5 + this.pan.x
    this.cy = this.h * 0.503 + this.pan.y
    this.camera.position.copy(orientation(180 - this.yaw, this.flat ? 89.99 : this.pitch, 6))
    this.camera.lookAt(0, 0, 0)
    this.camera.updateMatrixWorld()
    this.dirty = this.needsBase = true
    this.onView()
  }
  project(v: Vector3) {
    v.project(this.camera)
    return { x: this.cx + this.r * v.x, y: this.cy - this.r * v.y }
  }
  point(b: number, e: number, r: number) {
    return this.project(orientation(b, e, r))
  }
  bind() {
    const canvas = this.display
    const pointers = new Map<number, XY>()
    let drag = 0
    function distance() {
      const [a, b] = [...pointers.values()]
      return Math.hypot(a.x - b.x, a.y - b.y)
    }
    const hit = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      const x = e.clientX - rect.left,
        y = e.clientY - rect.top
      return this.marks.find((t) => Math.hypot(x - t.x, y - t.y) < (e.pointerType === 'touch' ? 26 : 18))
    }
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      drag = pointers.size > 1 ? 100 : 0
    }
    canvas.onpointermove = (e) => {
      const old = pointers.get(e.pointerId)
      if (!old) {
        const n = this.ship ? 0 : hit(e)?.id || 0
        if (n !== this.hover) {
          this.hover = n
          this.dirty = true
          canvas.style.cursor = n ? 'pointer' : 'grab'
        }
        return
      }
      const x = e.clientX,
        y = e.clientY,
        dx = x - old.x,
        dy = y - old.y
      drag += Math.abs(dx) + Math.abs(dy)
      const dist = pointers.size > 1 ? distance() : 0
      pointers.set(e.pointerId, { x, y })
      if (dist > 0) this.magnify(distance() / dist)
      if (this.ship) {
        if (!dist) {
          this.shipYaw += dx * 0.45
          this.shipPitch = clamp(this.shipPitch + dy * 0.4, -80, 80)
        }
      } else if (dist || e.shiftKey || e.buttons === 2 || this.flat) {
        this.pan.x = clamp(this.pan.x + dx / (dist ? 2 : 1), -2 * this.r, 2 * this.r)
        this.pan.y = clamp(this.pan.y + dy / (dist ? 2 : 1), -2 * this.r, 2 * this.r)
      } else {
        this.yaw += dx * 0.4
        this.pitch = clamp(this.pitch + dy * 0.3, -80, 88)
      }
      this.change()
    }
    canvas.onpointerup = (e) => {
      if (!this.ship && drag < 6 && pointers.size === 1) {
        const t = hit(e)
        if (t) this.pick(t.id)
      }
      pointers.delete(e.pointerId)
    }
    canvas.onpointercancel = (e) => pointers.delete(e.pointerId)
    canvas.onpointerleave = () => {
      this.hover = 0
      this.dirty = true
    }
    canvas.oncontextmenu = (e) => e.preventDefault()
    canvas.onwheel = (e) => {
      e.preventDefault()
      this.magnify(Math.exp(-0.0015 * e.deltaY))
    }
  }
  magnify(f: number) {
    if (this.ship) this.shipZoom = clamp(this.shipZoom * f, 0.52, 2.2)
    else this.zoom = clamp(this.zoom * f, 0.38, 6)
    this.change()
  }
  reset() {
    this.yaw = this.pan.x = this.pan.y = this.shipYaw = 0
    this.pitch = 34
    this.shipPitch = 24
    this.zoom = this.shipZoom = 1
    this.change()
  }
  rotate(dx: number, dy: number) {
    if (this.ship) {
      this.shipYaw += dx
      this.shipPitch = clamp(this.shipPitch + dy, -80, 80)
    } else if (this.flat) {
      this.pan.x += dx * 3
      this.pan.y += dy * 3
    } else {
      this.yaw += dx
      this.pitch = clamp(this.pitch + dy, -80, 88)
    }
    this.change()
  }
  show(s: Frame, sel: number, playing: boolean) {
    if (this.state?.posture !== s.posture || this.state?.ventedAt !== s.ventedAt) {
      this.lastBurn = performance.now()
      this.animationEnd = this.lastBurn + 1000
    }
    if (s !== this.state) {
      this.before.clear()
      if (playing && this.state) for (const t of this.state.tracks) this.before.set(t.id, t.range)
      this.updateAt = performance.now()
    }
    this.state = s
    this.selected = sel
    this.playing = playing
    this.dirty = true
  }
  draw = (ms: number) => {
    requestAnimationFrame(this.draw)
    const s = this.state
    if (!s || !this.w || document.hidden) return
    const animate = !reduced.matches && this.animationEnd > ms
    if (!this.dirty && !animate && (!this.playing || reduced.matches || ms > this.updateAt + 85)) return
    const mix = this.playing && !reduced.matches ? clamp((ms - this.updateAt) / 60) : 1
    const c = this.ctx
    c.clearRect(0, 0, this.w, this.h)
    if (this.needsBase) this.grid()
    this.vessel.render(
      this.ship,
      this.ship ? this.shipYaw : this.yaw,
      this.ship ? this.shipPitch : this.flat ? 89 : this.pitch,
      this.ship ? this.shipZoom : this.zoom,
      this.ship ? this.w / 2 : this.cx,
      this.ship ? this.h / 2 : this.cy,
      this.w,
      this.h,
      s,
      ms,
      reduced.matches,
    )
    if (!this.ship) this.contacts(c, s, mix)
    this.dirty = this.needsBase = false
  }
  grid() {
    const c = this.base.getContext('2d')!,
      { w, h, r, cx: x, cy: y } = this
    c.clearRect(0, 0, w, h)
    c.save()
    if (this.ship) {
      c.strokeStyle = '#689dc419'
      for (let i = 0; i <= w; i += 28) line(c, { x: i, y: 0 }, { x: i, y: h })
      for (let j = 0; j <= h; j += 28) line(c, { x: 0, y: j }, { x: w, y: j })
      c.restore()
      return
    }
    if (this.settings.sun) {
      const p = this.point(297, 24, 1.08)
      glow(c, p, 178, '238,179,110', 0.15)
      glow(c, p, 57, '253,198,115', 0.26)
      glow(c, p, 15, '255,236,173', 0.94)
      c.fillStyle = '#ffe2a1'
      circle(c, p, 3, true)
      c.strokeStyle = '#efc48680'
      for (const a of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
        const d = a === 0 ? 33 : 12
        line(
          c,
          { x: p.x - d * Math.cos(a), y: p.y - d * Math.sin(a) },
          { x: p.x + d * Math.cos(a), y: p.y + d * Math.sin(a) },
        )
      }
      if (this.settings.cones) this.cone(c, p, 70, '#f2bd55')
    }
    const tilt = this.flat ? 1 : Math.sin(this.pitch * D)
    const sy = Math.abs(tilt)
    if (this.settings.grid) {
      const wash = c.createRadialGradient(x, y, 0, x, y, r)
      wash.addColorStop(0, '#218ace1e')
      wash.addColorStop(0.8, '#0c678918')
      wash.addColorStop(1, '#16899d08')
      c.fillStyle = wash
      c.beginPath()
      c.ellipse(x, y, r, r * sy, 0, 0, TAU)
      c.fill()
      c.strokeStyle = '#38698735'
      for (let i = -12; i <= 12; i++) {
        const offset = i / 13,
          n = Math.sqrt(1 - offset ** 2)
        const a = new Vector3(offset, 0, n),
          b = new Vector3(offset, 0, -n)
        line(c, this.project(a), this.project(b))
        line(c, this.project(new Vector3(n, 0, offset)), this.project(new Vector3(-n, 0, offset)))
      }
      c.lineWidth = 1
      for (let i = 0; i < 360; i += 15) {
        c.strokeStyle = i % 90 ? '#5294b64d' : '#71bdd581'
        c.setLineDash(i % 90 ? [2, 6] : [5, 5])
        line(c, { x, y }, this.point(i, 0, i % 90 ? 1 : 1.16))
      }
      c.setLineDash([])
      for (const level of [490, 2000, 7600, 20000, 50000, 90000]) {
        const k = radial(level)
        c.strokeStyle = level === 90000 ? '#6bb7d480' : '#58aac276'
        c.beginPath()
        c.ellipse(x, y, r * k, r * k * sy, 0, 0, TAU)
        c.stroke()
        if (level > 4000) {
          c.strokeStyle = '#54c7ec22'
          c.lineWidth = 4
          c.stroke()
          c.lineWidth = 1
        }
        if (level >= 7600 && level < 90000 && r > 200 && sy > 0.18) {
          const dx = level === 7600 ? 20 : 0
          const p = this.point(160 - this.yaw, 0, k)
          label(c, level / 1000 + 'k km', p.x + dx, p.y + 5, '#81adc4', 10)
        }
        if (this.settings.shells && level !== 20000 && level !== 90000) {
          c.strokeStyle = '#77d8ff55'
          c.fillStyle = '#379acd09'
          circle(c, { x, y }, r * k, true)
          circle(c, { x, y }, r * k)
          c.setLineDash([3, 5])
          c.beginPath()
          c.ellipse(x, y, r * k * 0.27, r * k, 0, 0, TAU)
          c.stroke()
          c.setLineDash([])
        }
      }
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      for (let i = 0; i < 360; i++) {
        c.strokeStyle = i % 5 ? '#46799695' : '#95cce2bb'
        const h = i % 10 === 0 ? 0.033 : i % 5 === 0 ? 0.024 : 0.012
        line(c, this.point(i, 0, 1.009), this.point(i, 0, 1.009 + h))
        if (i % 30 === 0 && r > 130 && sy > 0.2 && (i % 90 === 0 || r > 385)) {
          const p = this.point(i, 0, 1.09)
          label(c, n3(i) + '°', p.x, p.y, i % 90 ? '#7d9fb6' : '#9fd6e6', 10)
        }
      }
    }
    if (this.settings.cones) {
      for (const a of [144, 216]) this.cone(c, this.point(a, 0, radial(E.sector)), 75, '#52a4fd')
    }
    c.restore()
  }
  cone(c: CanvasRenderingContext2D, p: XY, width: number, color: string) {
    const a = Math.atan2(p.y - this.cy, p.x - this.cx) + Math.PI / 2
    const fan = c.createLinearGradient(p.x, p.y, this.cx, this.cy)
    fan.addColorStop(0, color + '48')
    fan.addColorStop(1, color + '09')
    c.fillStyle = fan
    c.strokeStyle = color + '59'
    c.beginPath()
    c.moveTo(p.x, p.y)
    for (const n of [-1, 1]) c.lineTo(this.cx + n * width * Math.cos(a), this.cy + n * width * Math.sin(a))
    c.closePath()
    c.fill()
    c.stroke()
  }
  contacts(c: CanvasRenderingContext2D, s: Frame, mix: number) {
    const { cx: x, cy: y, r } = this
    const occupied: Rect[] = [[x - 67, y - 39, x + 67, y + 57]]
    this.marks = []
    if (s.t - s.pulse < 110) {
      const t = (s.t - s.pulse) / 110
      c.strokeStyle =
        '#62deff' +
        Math.floor(180 * (1 - t))
          .toString(16)
          .padStart(2, '0')
      circle(c, { x, y }, r * t * 1.3)
      c.beginPath()
      c.ellipse(x, y, r * t * 1.3, r * t * 0.55, 0, 0, TAU)
      c.stroke()
    }
    c.textBaseline = 'middle'
    if (this.settings.names) {
      c.textAlign = 'center'
      label(c, 'HMS PARCAE', x, y + 46, '#94d7ff', 11)
    }
    for (const [i, b] of [144, 216].entries()) {
      const p = this.point(b, 0, radial(E.sector))
      this.symbol(c, 4, p, 19)
      if (this.settings.names) {
        c.textAlign = 'center'
        label(c, i ? 'F82 HEBE' : 'F81 IRIS', p.x, p.y + 23, colour(4), 11)
      }
    }
    const ranks = (t: Track) => (t.id === this.selected ? 0 : t.id === this.hover ? 1 : 2)
    const ordered = s.tracks.slice().sort((a, b) => ranks(a) - ranks(b))
    const visible = ordered
      .map((t) => {
        const prior = this.before.get(t.id) || t.range
        const k = t.range ? radial(prior + (t.range - prior) * mix) : 1.06
        return { t, k, p: this.point(t.bearing, t.elevation, k) }
      })
      .filter(({ p }) => p.x >= -22 && p.x < this.w + 22 && p.y >= -22 && p.y < this.h + 22)
    const dense = visible.length > 45
    for (const { t, p, k } of visible) {
      this.marks.push({ id: t.id, ...p })
      const a = colour(t.assigned),
        important = ranks(t) < 2
      if (dense && !important) continue
      if (this.settings.stems && !this.flat && t.range) {
        const foot = this.point(t.bearing, 0, k * Math.cos(t.elevation * D))
        c.strokeStyle = a + '90'
        c.setLineDash([2, 4])
        line(c, p, foot)
        c.setLineDash([])
        c.fillStyle = a + 'cc'
        circle(c, foot, 2.3, true)
        c.strokeStyle = a + '68'
        c.beginPath()
        c.ellipse(foot.x, foot.y, 6, 2.6, 0, 0, TAU)
        c.stroke()
      }
      if (!t.range) {
        c.strokeStyle = a + '8c'
        c.setLineDash([7, 5])
        line(c, { x, y }, this.point(t.bearing, t.elevation, 1.52))
        c.setLineDash([])
      } else if (this.settings.tails) {
        const q = this.point(t.bearing, t.elevation, k + 0.22)
        const g = c.createLinearGradient(q.x, q.y, p.x, p.y)
        g.addColorStop(0, a + '01')
        g.addColorStop(1, a + 'b8')
        c.strokeStyle = g
        c.lineWidth = 1.6
        line(c, p, q)
        c.lineWidth = 1
        for (let j = 1; j < 5; j++) {
          c.fillStyle = a + '77'
          circle(c, this.point(t.bearing, t.elevation, k + 0.05 * j), 1.1, true)
        }
      }
      if (this.settings.errors && t.grade < 0) {
        c.beginPath()
        c.ellipse(p.x, p.y, 27 + k * 17, 15, Math.atan2(p.y - y, p.x - x), 0, TAU)
        c.fillStyle = a + '11'
        c.fill()
        c.strokeStyle = a + '55'
        c.stroke()
      }
      const job = s.jobs.find((j) => j.id === t.id)
      if (job && s.t >= job.start + lag(t.range)) {
        c.strokeStyle = '#5ae1ea'
        c.setLineDash([6, 6])
        c.lineDashOffset = reduced.matches ? 0 : -s.t % 12
        line(c, { x, y }, p)
        c.setLineDash([])
        c.lineDashOffset = 0
      }
    }
    for (const { t, p } of visible) {
      const selected = this.selected === t.id,
        a = colour(t.assigned)
      const size = selected ? 26 : this.hover === t.id ? 24 : dense ? 13 : 20
      if (
        occupied.some(([x1, y1, x2, y2]) => p.x > x1 && p.x < x2 && p.y > y1 && p.y < y2) &&
        dense &&
        !selected &&
        t.id !== this.hover
      )
        continue
      if (selected || t.id === this.hover) {
        glow(c, p, 42, selected ? '248,183,75' : '112,179,221', 0.12)
        c.strokeStyle = a
        c.lineWidth = 1.8
        for (const dx of [-1, 1])
          for (const dy of [-1, 1]) {
            c.beginPath()
            c.moveTo(p.x + dx * 12, p.y + dy * 20)
            c.lineTo(p.x + dx * 20, p.y + dy * 20)
            c.lineTo(p.x + dx * 20, p.y + dy * 12)
            c.stroke()
          }
        c.lineWidth = 1
      }
      this.symbol(c, t.assigned, p, size)
      if (t.cover) {
        c.strokeStyle = '#63e1c2'
        circle(c, p, size * 0.75)
      }
      if ((!dense && this.settings.names) || ranks(t) < 2) {
        const extra = selected || t.id === this.hover
        const xoff = extra ? 29 : 17,
          width = extra ? 84 : 47
        const left = p.x + width + xoff > this.w - 12
        const px = p.x + (left ? -1 : 1) * xoff
        const x1 = left ? px - width : px,
          x2 = x1 + width
        const py = p.y - (extra ? 7 : 0)
        if (!extra && occupied.some(([l, b, rr, h]) => x2 > l && x1 < rr && py + 9 > b && py - 9 < h))
          continue
        c.textAlign = left ? 'right' : 'left'
        label(c, name(t) + (t.group ? ' +' : ''), px, py, a, extra ? 13 : 11)
        if (extra) label(c, km(t.range), px, py + 16, '#dde5f0', 11)
        occupied.push([x1 - 3, py - 9, x2 + 3, py + (extra ? 25 : 9)])
      }
    }
    if (this.w >= 540 && this.h > 400) this.axes(c)
  }
  symbol(c: CanvasRenderingContext2D, n: number, p: XY, size: number) {
    c.drawImage(this.symbols, role(n) * 96, 0, 96, 96, p.x - size, p.y - size, size * 2, size * 2)
  }
  axes(c: CanvasRenderingContext2D) {
    const origin = { x: 48, y: this.h - 61 }
    for (const [vec, axis, color] of [
      [new Vector3(1, 0, 0), 'X', '#e18b8b'],
      [new Vector3(0, 1, 0), 'Y', '#65d3af'],
      [new Vector3(0, 0, 1), 'Z', '#70a8f4'],
    ] as const) {
      const v = vec.project(this.camera)
      const point = { x: origin.x + v.x * 22, y: origin.y - v.y * 22 }
      c.strokeStyle = color
      line(c, origin, point)
      c.textAlign = 'center'
      label(c, axis, point.x + v.x * 9, point.y - v.y * 9, color, 10)
    }
  }
}
function line(c: CanvasRenderingContext2D, a: XY, b: XY) {
  c.beginPath()
  c.moveTo(a.x, a.y)
  c.lineTo(b.x, b.y)
  c.stroke()
}
function circle(c: CanvasRenderingContext2D, p: XY, r: number, fill = false) {
  c.beginPath()
  c.arc(p.x, p.y, r, 0, TAU)
  fill ? c.fill() : c.stroke()
}
function label(c: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, size: number) {
  c.font = '500 ' + size + 'px "Plex",monospace'
  c.lineJoin = 'round'
  c.strokeStyle = '#040c16df'
  c.lineWidth = 3
  c.strokeText(text, x, y)
  c.lineWidth = 1
  c.fillStyle = color
  c.fillText(text, x, y)
}
function glow(c: CanvasRenderingContext2D, p: XY, r: number, rgb: string, strength: number) {
  const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
  g.addColorStop(0, 'rgba(' + rgb + ',' + strength + ')')
  g.addColorStop(1, 'rgba(' + rgb + ',0)')
  c.fillStyle = g
  c.fillRect(p.x - r, p.y - r, r * 2, r * 2)
}
