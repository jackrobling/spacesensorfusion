/** Paint a stable, tile-free star field once per viewport. */
export function sky(canvas: HTMLCanvasElement, w: number, h: number) {
  const ctx = canvas.getContext('2d')!
  canvas.width = w
  canvas.height = h
  let seed = 352819
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const data = Float32Array.from({ length: 65536 }, rand)
  const mix = (a: number, b: number, t: number) => a + (b - a) * t
  function noise(x: number, y: number) {
    const a = Math.floor(x),
      b = Math.floor(y),
      u = x - a,
      v = y - b
    const i = a + b * 256,
      s = u * u * (3 - 2 * u)
    return mix(
      mix(data[i & 65535], data[(i + 1) & 65535], s),
      mix(data[(i + 256) & 65535], data[(i + 257) & 65535], s),
      v * v * (3 - 2 * v),
    )
  }
  const cloud = document.createElement('canvas')
  cloud.width = Math.ceil(w / 2)
  cloud.height = Math.ceil(h / 2)
  const k = cloud.getContext('2d')!,
    image = k.createImageData(cloud.width, cloud.height)
  let j = 0
  for (let py = 0; py < cloud.height; py++) {
    for (let px = 0; px < cloud.width; px++) {
      const x = px / cloud.width,
        y = py / cloud.height
      let f = 0
      for (let i = 0; i < 6; i++) {
        const scale = 6 * (1 << i)
        f += noise(x * scale, y * scale) * 0.56 ** i
      }
      const streak = y + x * 0.52 - 0.63 + 0.16 * (noise(x * 3, y * 4) - 0.5)
      const a = Math.exp(-streak * streak * 29)
      const wash = Math.max(0, 1 - 1.7 * Math.hypot(x - 0.5, y - 0.45))
      const nebula = a * (4 + 26 * Math.max(0, f - 0.6) ** 2) + f * 1.7
      image.data[j++] = 2 + nebula * 0.61 + wash * 2
      image.data[j++] = 6 + nebula * 0.96 + wash * 11
      image.data[j++] = 13 + nebula * 1.42 + wash * 18
      image.data[j++] = 255
    }
  }
  k.putImageData(image, 0, 0)
  ctx.drawImage(cloud, 0, 0, w, h)
  for (let i = 0; i < (w * h) / 112; i++) {
    const x = rand() * w,
      y = rand() * h,
      level = rand() ** 5
    const color = rand() < 0.14 ? '255,222,182' : rand() < 0.42 ? '140,197,247' : '216,230,255'
    ctx.fillStyle = 'rgba(' + color + ',' + (0.12 + level * 0.68) + ')'
    const r = 0.42 + level * 1.1
    ctx.fillRect(x, y, r, r)
    if (level > 0.988) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, 6)
      g.addColorStop(0, 'rgba(' + color + ',.25)')
      g.addColorStop(1, 'rgba(' + color + ',0)')
      ctx.fillStyle = g
      ctx.fillRect(x - 6, y - 6, 12, 12)
    }
  }
}
