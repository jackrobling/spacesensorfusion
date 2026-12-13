import { frame, type Order, type Frame } from './core.ts'
import { exercises as E } from './data.ts'
import { scenario, type Scenario } from './scenario.ts'
import { fresh, run, restore, seek, issue, takeControl } from './session.ts'

export type Command =
  | Order
  | { type: 'speed'; value: number }
  | { type: 'play'; value: boolean }
  | { type: 'reset'; stress?: boolean; config?: Scenario }
  | { type: 'save' }
  | { type: 'restore'; text: string; replay: boolean }
  | { type: 'seek'; at: number }
  | { type: 'control' }
export type Packet = {
  state: Frame
  playing: boolean
  speed: number
  message: string
  tick: boolean
  replay: number | null
  count: number
  saved?: string
  loaded?: boolean
}

let game = fresh(),
  playing = false,
  speed = E.speed,
  fraction = 0,
  clock = performance.now()
function post(message = '', tick = false, extra: Partial<Packet> = {}) {
  const { s, record, replay } = game
  if (s.end || (replay && s.t === record.at)) playing = false
  self.postMessage({
    state: frame(s),
    playing,
    speed,
    message,
    tick,
    replay: replay ? record.at : null,
    count: record.orders.length,
    ...extra,
  } satisfies Packet)
}
function update() {
  const now = performance.now()
  if (playing) {
    fraction += Math.min((now - clock) * 0.001, 1) * speed
    const ticks = Math.floor(fraction)
    fraction -= ticks
    if (ticks > 0) {
      run(game, ticks)
      post('', true)
    }
  }
  clock = now
}
self.onmessage = ({ data: a }: MessageEvent<Command>) => {
  update()
  let message = ''
  try {
    switch (a.type) {
      case 'reset':
      case 'restore':
      case 'seek':
        if (a.type === 'reset') game = fresh(a.config && scenario(a.config), a.stress)
        if (a.type === 'restore') game = restore(a.text, a.replay)
        if (a.type === 'seek') game = seek(game.record, a.at)
        playing = false
        fraction = 0
        speed = E.speed
        post('', false, { loaded: true })
        return
      case 'save':
        post('', false, { saved: JSON.stringify(game.record) })
        return
      case 'control':
        takeControl(game)
        break
      case 'play':
        playing = a.value
        break
      case 'speed':
        speed = a.value
        break
      default:
        message = issue(game, a)
    }
  } catch (e) {
    message = e instanceof Error ? e.message : 'Cannot read watch file.'
  }
  post(message)
}
setInterval(update, 60)
post()
