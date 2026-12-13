import { atlas, colour, role } from './art.ts'
import { name, type Frame } from './sim/core.ts'

type Point = { x: number; y: number; id: number }

// Orthogonal view of the same track set. Angles stay fixed as the volume rotates.
export class Profile {
  private points: Point[] = []
  private symbols = atlas()
  private canvas: HTMLCanvasElement
  private last = ''
  constructor(canvas: HTMLCanvasElement, select: (n: number) => void) {
    this.canvas = canvas
    const nearest = (e: MouseEvent) => {
      let distance = 15
      let best: Point | undefined
      for (const p of this.points) {
        const r = Math.hypot(p.x - e.offsetX, p.y - e.offsetY)
        if (r < distance) {
          distance = r
          best = p
        }
      }
      return best
    }
    canvas.onmousemove = (e) => {
      const hit = nearest(e)
      canvas.style.cursor = hit ? 'pointer' : 'default'
      canvas.title = hit ? 'Select T-' + hit.id : 'Bearing (horizontal) and elevation (vertical), in degrees'
    }
    canvas.onclick = (e) => {
      const hit = nearest(e)
      if (hit) select(hit.id)
    }
  }
  show(s: Frame, sel: number) {
    const canvas = this.canvas
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const signature = [
      w,
      h,
      dpr,
      sel,
      ...s.tracks.flatMap((t) => [t.id, t.bearing, t.elevation, t.assigned]),
    ].join()
    if (this.last === signature) return
    this.last = signature
    canvas.width = w * dpr
    canvas.height = h * dpr
    const c = canvas.getContext('2d')!
    c.scale(dpr, dpr)
    const x = (v: number) => Math.round(39 + (v / 360) * (w - 58))
    const limit = s.tracks.some((t) => Math.abs(t.elevation) > 45) ? 90 : 45
    const y = (v: number) => Math.round(8 + ((limit - v) / (2 * limit)) * (h - 30))
    c.font = '500 ' + (w >= 520 ? 11 : 10) + 'px Plex,monospace'
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.fillStyle = '#90a9b5'
    for (let a = 0; a <= 360; a += 15) {
      const major = a % (w > 490 ? 30 : 60) === 0
      if (major) {
        c.fillStyle = a % 90 === 0 ? '#2e424a' : '#1d3036'
        c.fillRect(x(a), y(limit), 1, y(-limit) - y(limit))
        c.fillStyle = '#96aeba'
        c.fillText(String(a).padStart(3, '0') + '°', x(a), h - 10)
      } else c.fillRect(x(a), y(-limit) - 3, 1, 3)
    }
    c.textAlign = 'right'
    for (const b of [(-limit * 2) / 3, 0, (limit * 2) / 3]) {
      c.fillStyle = b ? '#223238' : '#49616a'
      c.fillRect(x(0), y(b), x(360) - x(0), 1)
      c.fillStyle = '#98acb7'
      c.fillText((b > 0 ? '+' : '') + b + '°', 29, y(b))
    }
    c.fillText('EL°', 29, 7)
    const order = [...s.tracks].sort((a, b) => Number(a.id === sel) - Number(b.id === sel))
    this.points = order.map((t) => ({ id: t.id, x: x((t.bearing + 360) % 360), y: y(t.elevation) }))
    const dense = order.length > 25
    const labels: { x: number; y: number; radius: number }[] = []
    for (const [i, t] of order.entries()) {
      const p = this.points[i],
        chosen = t.id === sel
      const d = chosen ? 14 : dense ? 6 : 11
      if (chosen) {
        c.strokeStyle = '#b3e0ed'
        c.strokeRect(p.x - 10.5, p.y - 10.5, 21, 21)
      }
      c.drawImage(this.symbols, role(t.assigned) * 96, 0, 96, 96, p.x - d, p.y - d, d * 2, d * 2)
    }
    for (let i = order.length - 1; i >= 0; i--) {
      const t = order[i],
        p = this.points[i],
        chosen = t.id === sel
      if (chosen || (!dense && w >= 450)) {
        const text = chosen ? name(t) : String(t.id)
        const radius = c.measureText(text).width / 2
        place: for (const dy of [0, -13, 13]) {
          const yy = p.y + dy
          if (yy < 7 || yy > h - 23) continue
          for (const dir of [1, -1]) {
            const at = p.x + dir * (chosen ? 15 : 10)
            const mid = at + dir * radius
            if (
              mid - radius < 36 ||
              mid + radius > w - 4 ||
              this.points.some(
                (q) => q !== p && Math.abs(q.x - mid) < radius + 9 && Math.abs(q.y - yy) < 14,
              ) ||
              labels.some((q) => Math.abs(q.x - mid) < radius + q.radius + 3 && Math.abs(q.y - yy) < 13)
            )
              continue
            labels.push({ x: mid, y: yy, radius })
            c.textAlign = dir === 1 ? 'left' : 'right'
            c.fillStyle = chosen ? colour(t.assigned) : '#b3c1c7'
            c.fillText(text, at, yy)
            break place
          }
        }
      }
    }
  }
}
