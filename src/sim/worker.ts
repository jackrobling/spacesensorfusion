import { advance, order, start, frame, power, type Order, type Frame } from './core.ts'
import { exercises as E } from './data.ts'

export type Command =
  | Order
  | { type: 'speed'; value: number }
  | { type: 'play'; value: boolean }
  | { type: 'reset'; stress?: boolean }
export type Packet = { state: Frame; playing: boolean; speed: number; message: string; tick: boolean }

let s = start(),
  playing = false,
  speed = E.speed,
  fraction = 0,
  clock = performance.now()
function post(message = '', tick = false) {
  if (s.end) playing = false
  s.load = power(s).net
  self.postMessage({ state: frame(s), playing, speed, message, tick } satisfies Packet)
}
function update() {
  const now = performance.now()
  if (playing) {
    fraction += Math.min((now - clock) * 0.001, 1) * speed
    const ticks = Math.floor(fraction)
    fraction -= ticks
    if (ticks > 0) {
      advance(s, ticks)
      post('', true)
    }
  }
  clock = now
}
self.onmessage = ({ data: a }: { data: Command }) => {
  update()
  let message = ''
  if (a.type === 'reset') {
    s = start(E.seed, a.stress)
    playing = false
    fraction = 0
    speed = E.speed
  } else if (a.type === 'play') playing = a.value
  else if (a.type === 'speed') speed = a.value
  else message = order(s, a)
  post(message)
}
setInterval(update, 60)
post()
