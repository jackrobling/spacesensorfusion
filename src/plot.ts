import { Vector3, OrthographicCamera } from 'three'
import { atlas, colour, num, role } from './art.ts'
import { sky } from './sky.ts'
import { clamp, confidence, name, type Frame, type Track } from './sim/core.ts'
import { relative, sub } from './sim/flight.ts'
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
const n3 = (v: number) => String(((Math.round(v) % 360) + 360) % 360).padStart(3, '0')
export const layers = {
  grid: 'Range rings',
  names: 'Track labels',
  tails: 'Range history',
  stems: 'Altitude lines',
  errors: 'Uncertainty',
  cones: 'Picket sectors',
  sun: 'Solar glare',
  shells: 'Range shells',
}

const initialPose = () => ({ yaw: 0, pitch: 34, zoom: 1, pan: { x: 0, y: 0 } })
export class Plot {
  host: HTMLElement
  field = document.createElement('canvas')
  base = document.createElement('canvas')
  display = document.createElement('canvas')
  ctx = this.display.getContext('2d')!
  private vessel?: Vessel
  symbols = atlas()
  camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
  w = 0
  h = 0
  dpr = 1
  r = 0
  cx = 0
  cy = 0
  private volumePose = initialPose()
  private planPose = initialPose()
  private get pose() {
    return this.flat ? this.planPose : this.volumePose
  }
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
    errors: false,
    cones: false,
    sun: false,
    shells: false,
  }
  private ticks: { p: XY; text: string; color: string }[] = []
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

  constructor(host: HTMLElement) {
    this.host = host
    this.field.className = 'stars'
    this.field.width = 0
    host.prepend(this.field, this.base, this.display)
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
    for (const layer of [this.display, this.base]) {
      layer.width = w * this.dpr
      layer.height = h * this.dpr
      layer.getContext('2d')!.scale(this.dpr, this.dpr)
    }
    this.change()
  }
  readout() {
    const mag = (this.ship ? this.shipZoom : this.pose.zoom).toFixed(2) + '×'
    const help = this.flat && !this.ship ? 'Drag to pan' : 'Drag to orbit'
    if (this.w < 405) return this.w >= 355 ? help : mag
    const hint = this.w >= 525 ? help + '  /  ' : ''
    if (this.ship) return hint + 'C72   /   ' + mag
    if (this.flat) return hint + 'SLANT RANGE  /  ' + mag
    return (
      hint +
      'AZ ' +
      n3((360 - (this.pose.yaw % 360)) % 360) +
      '°  EL ' +
      Math.round(this.pose.pitch) +
      '°  ' +
      mag
    )
  }
  change() {
    this.r = Math.min(this.w * 0.425, this.h * (this.flat ? 0.427 : 0.524)) * this.pose.zoom
    this.cx = this.w * 0.5 + this.pose.pan.x
    this.cy = this.h * (this.flat ? 0.491 : 0.538) + this.pose.pan.y
    this.camera.position.copy(orientation(180 - this.pose.yaw, this.flat ? 89.99 : this.pose.pitch, 6))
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
    return this.project(orientation(b, this.flat ? 0 : e, r))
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
      let nearest,
        radius = e.pointerType === 'touch' ? 26 : 18
      for (const t of this.marks) {
        const d = Math.hypot(t.x - x, t.y - y)
        if (d < radius) {
          nearest = t
          radius = d
        }
      }
      return nearest
    }
    canvas.onpointerdown = (e) => {
      if (e.button !== 0 && e.button !== 2) return
      this.hover = 0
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
        this.pose.pan.x = clamp(this.pose.pan.x + dx / (dist ? 2 : 1), -2 * this.r, 2 * this.r)
        this.pose.pan.y = clamp(this.pose.pan.y + dy / (dist ? 2 : 1), -2 * this.r, 2 * this.r)
      } else {
        this.pose.yaw += dx * 0.4
        this.pose.pitch = clamp(this.pose.pitch + dy * 0.3, -80, 88)
      }
      this.change()
    }
    canvas.onpointerup = (e) => {
      if (!this.ship && e.button === 0 && drag < 6 && pointers.size === 1) {
        const t = hit(e)
        if (t) this.pick(t.id)
      }
      pointers.delete(e.pointerId)
    }
    canvas.onpointercancel = canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId)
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
    else this.pose.zoom = clamp(this.pose.zoom * f, 0.38, 6)
    this.change()
  }
  reset(all = false) {
    if (all || this.ship) {
      this.shipYaw = 0
      this.shipPitch = 24
      this.shipZoom = 1
    }
    if (all || (!this.ship && this.flat)) this.planPose = initialPose()
    if (all || (!this.ship && !this.flat)) this.volumePose = initialPose()
    this.hover = 0
    this.change()
  }
  rotate(dx: number, dy: number) {
    if (this.ship) {
      this.shipYaw += dx
      this.shipPitch = clamp(this.shipPitch + dy, -80, 80)
    } else if (this.flat) {
      this.pose.pan.x += dx * 3
      this.pose.pan.y += dy * 3
    } else {
      this.pose.yaw += dx
      this.pose.pitch = clamp(this.pose.pitch + dy, -80, 88)
    }
    this.change()
  }
  show(s: Frame, sel: number, playing: boolean) {
    if (this.state?.posture !== s.posture || this.state?.ventedAt !== s.ventedAt) {
      this.animationEnd = performance.now() + 1000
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
    const animate = this.ship && !reduced.matches && this.animationEnd > ms
    if (!this.dirty && !animate && (!this.playing || reduced.matches || ms > this.updateAt + 85)) return
    const mix = this.playing && !reduced.matches ? clamp((ms - this.updateAt) / 60) : 1
    const c = this.ctx
    c.clearRect(0, 0, this.w, this.h)
    if (this.needsBase) this.grid()
    if (this.ship) {
      if (!this.vessel) {
        this.vessel = new Vessel()
        this.vessel.canvas.className = 'model'
        this.host.insertBefore(this.vessel.canvas, this.display)
      }
      this.vessel.render(
        this.shipYaw,
        this.shipPitch,
        this.shipZoom,
        this.w,
        this.h,
        s,
        ms,
        reduced.matches || !animate,
      )
    } else {
      this.contacts(c, s, mix)
    }
    this.dirty = this.needsBase = false
  }
  grid() {
    const c = this.base.getContext('2d')!,
      { w, h, r, cx: x, cy: y } = this
    this.ticks = []
    c.clearRect(0, 0, w, h)
    c.save()
    if (this.ship) {
      if (this.field.width !== w || this.field.height !== h) sky(this.field, w, h)
      c.strokeStyle = '#689dc419'
      for (let i = 0; i <= w; i += 28) line(c, { x: i, y: 0 }, { x: i, y: h })
      for (let j = 0; j <= h; j += 28) line(c, { x: 0, y: j }, { x: w, y: j })
      c.restore()
      return
    }
    if (this.settings.sun) {
      const f = this.state!.world
      const sun = relative(sub(f.field.sun, f.ship.p))
      const p = this.point(sun.bearing, sun.elevation, 1.08)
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
    const tilt = this.flat ? 1 : Math.sin(this.pose.pitch * D)
    const sy = Math.abs(tilt)
    if (this.settings.grid) {
      // Each ring represents a labelled slant range on the reference plane.
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.lineWidth = 1
      for (let i = 0; i < 360; i += 15) {
        c.strokeStyle = i % 90 ? '#304753' : '#52707e'
        c.setLineDash(i % 90 ? [2, 5] : [6, 4])
        line(c, { x, y }, this.point(i, 0, i % 90 ? 1 : 1.15))
      }
      c.setLineDash([])
      for (const level of [2000, 5000, 10000, 20000, 40000, 60000, 90000]) {
        const k = radial(level)
        c.strokeStyle = level === 90000 ? '#638591' : '#344d59'
        c.beginPath()
        c.ellipse(x, y, r * k, r * k * sy, 0, 0, TAU)
        c.stroke()
        if ([5000, 10000, 20000, 40000, 60000].includes(level) && r > 148 && sy > 0.21) {
          const p = this.point(160 - this.pose.yaw, 0, k)
          this.ticks.push({ p, text: level / 1000 + 'k', color: '#91aeba' })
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
        c.strokeStyle = i % 5 ? '#344d59' : '#75949f'
        const h = i % 10 === 0 ? 0.033 : i % 5 === 0 ? 0.024 : 0.012
        line(c, this.point(i, 0, 1.009), this.point(i, 0, 1.009 + h))
        if (i % 30 === 0 && r > 130 && sy > 0.2 && (i % 90 === 0 || r > 165)) {
          const p = this.point(i, 0, 1.09)
          this.ticks.push({ p, text: n3(i) + '°', color: i % 90 ? '#91aab6' : '#bfd0d7' })
        }
      }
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
    const occupied: Rect[] = [[x - 22, y - 13, x + 22, y + 29]]
    this.marks = []
    const pulse = s.jobs.find((j) => j.key === 'pulse')
    if (pulse) {
      const t = (s.t - pulse.start) / (pulse.due - pulse.start)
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
    c.strokeStyle = '#bfdfef'
    c.lineWidth = 1.4
    circle(c, { x, y }, 6)
    line(c, { x: x - 11, y }, { x: x + 11, y })
    line(c, { x, y: y - 11 }, { x, y: y + 11 })
    c.lineWidth = 1
    if (this.settings.names) {
      c.textAlign = 'center'
      label(c, 'C72', x, y + 20, '#cfdfec', 11)
    }
    if (this.settings.grid) {
      occupied.push([0, 0, 90, 46], [this.w - 90, 0, this.w, 46])
      c.textAlign = 'left'
      label(c, 'RANGE / km', 12, 17, '#b8ced8', 11)
      label(c, 'LOG · 90k', 12, 33, '#8fa9b5', 10)
      c.textAlign = 'right'
      label(c, 'ID   MAX%', this.w - 12, 17, '#b8ced8', 11)
      label(c, 'km    EL°', this.w - 12, 33, '#8fa9b5', 10)
    }
    for (const [index, o] of s.world.fleet.slice(2, 4).entries()) {
      const b = relative(sub(o.p, s.world.ship.p))
      const p = this.point(b.bearing, b.elevation, radial(b.range))
      if (this.settings.cones) this.cone(c, p, 75, '#52a4fd')
      this.symbol(c, 4, p, 15)
      if (this.settings.names) {
        c.textAlign = index ? 'left' : 'right'
        const px = p.x + (index ? 13 : -13)
        label(c, index ? 'F82 HEBE' : 'F81 IRIS', px, p.y - 6, colour(4), 11)
        label(c, num(b.range), px, p.y + 8, '#9eb3bd', 10)
        occupied.push([p.x - (index ? 10 : 76), p.y - 14, p.x + (index ? 76 : 10), p.y + 15])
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
    const intersects = ([a, b, r, d]: Rect) =>
      occupied.some(([l, y, h, z]) => r > l && a < h && b < z && d > y)
    const inBounds = ([l, t, r, b]: Rect) => l >= 3 && r <= this.w - 3 && t > 1 && b < this.h - 1
    // Symbols and track labels take precedence over the graticule.
    for (const { p, t } of visible) {
      const gap = ranks(t) < 2 ? 16 : 10
      occupied.push([p.x - gap, p.y - gap, p.x + gap, p.y + gap])
    }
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
      } else if (this.settings.tails && t.trail.length) {
        let start = p
        c.beginPath()
        c.moveTo(p.x, p.y)
        for (let i = t.trail.length - 1; i >= 0; i--) {
          const [az, el, km] = t.trail[i]
          start = this.point(az, el, radial(km))
          c.lineTo(start.x, start.y)
        }
        c.strokeStyle = a + '65'
        c.stroke()
        c.fillStyle = a + '98'
        circle(c, start, 1.5, true)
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
    // Draw the selected symbol last so that it stays visible when projections overlap.
    for (let i = visible.length - 1; i >= 0; i--) {
      const { t, p } = visible[i]
      const extra = ranks(t) < 2
      const size = extra ? 19 : dense ? 10 : 16
      if (extra) {
        c.strokeStyle = '#c0e3f0'
        c.lineWidth = 1.4
        for (const dx of [-1, 1])
          for (const dy of [-1, 1]) {
            c.beginPath()
            c.moveTo(p.x + dx * 8, p.y + dy * 14)
            c.lineTo(p.x + dx * 14, p.y + dy * 14)
            c.lineTo(p.x + dx * 14, p.y + dy * 8)
            c.stroke()
          }
        c.lineWidth = 1
      }
      this.symbol(c, t.assigned, p, size)
      if (t.cover) {
        c.strokeStyle = '#7ac6ba'
        circle(c, p, size * 0.76)
      }
    }
    // Allocate label space in the opposite order, starting with the selection.
    for (const { t, p } of visible) {
      const extra = ranks(t) < 2
      if (!extra && (dense || !this.settings.names)) continue
      const compact = this.w < 450 && !extra
      const first = name(t) + (t.group ? ' +' : '') + (compact ? '' : ' ' + confidence(t) + '%')
      const second = t.range
        ? num(t.range) + '  ' + (t.elevation > 0 ? '+' : '') + Math.round(t.elevation) + '°'
        : 'BRG ' + n3(t.bearing) + '°'
      const sizeText = extra ? 13 : this.w > 590 ? 12 : 11
      const width = Math.max(first.length * sizeText, compact ? 0 : second.length * 11) * 0.61
      const off = extra ? 20 : 13
      let best: Rect | undefined
      for (const dy of [0, -21, 21, -36, 36]) {
        for (const sign of p.x < x ? [-1, 1] : [1, -1]) {
          const xpos = p.x + (sign === 1 ? off : -width - off)
          const ypos = p.y + dy
          const hh = compact ? 8 : 15
          const rect: Rect = [xpos, ypos - hh, xpos + width, ypos + hh]
          if (!inBounds(rect) || intersects(rect)) continue
          best = rect
          break
        }
        if (best) break
      }
      if (!best && !extra) continue
      if (!best) {
        const x1 = clamp(p.x < this.cx ? p.x + off : p.x - width - off, 4, this.w - width - 4)
        const y1 = clamp(p.y - 15, 2, this.h - 33)
        best = [x1, y1, x1 + width, y1 + 30]
      }
      const [l, top, right, bottom] = best
      const yy = (top + bottom) / 2
      if (Math.abs(yy - p.y) > 15) {
        c.strokeStyle = colour(t.assigned) + 'aa'
        line(c, p, { x: p.x > right ? right : l, y: yy })
      }
      c.textAlign = 'left'
      label(c, first, l, compact ? yy : yy - 7, colour(t.assigned), sizeText)
      if (!compact) label(c, second, l, yy + 7, extra ? '#e0e9f0' : '#a6bdc8', 11)
      occupied.push([l - 4, top - 1, right + 4, bottom + 1])
    }
    c.textAlign = 'center'
    for (const { p, text, color } of this.ticks) {
      const d = text.length * 3.1 + 2
      const box: Rect = [p.x - d, p.y - 6, p.x + d, p.y + 6]
      if (!inBounds(box) || intersects(box)) continue
      occupied.push(box)
      label(c, text, p.x, p.y, color, 10)
    }
    if (!this.flat && this.w >= 510 && this.h > 360) this.axes(c)
  }
  symbol(c: CanvasRenderingContext2D, n: number, p: XY, size: number) {
    c.drawImage(this.symbols, role(n) * 96, 0, 96, 96, p.x - size, p.y - size, size * 2, size * 2)
  }
  axes(c: CanvasRenderingContext2D) {
    const origin = { x: 39, y: this.h - 40 }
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
  c.strokeStyle = '#090f13ef'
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
