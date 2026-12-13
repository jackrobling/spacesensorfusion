import Watch from './sim/worker.ts?worker&inline'
import type { Command, Packet } from './sim/worker.ts'
export function connect(receive: (packet: Packet) => void) {
  const watch = new Watch()
  // If the display falls behind the simulation, present the latest tick.
  // Command replies (especially pause, reset and errors) must arrive in order.
  let queued: Packet | undefined
  let scheduled = false
  watch.onmessage = ({ data }: MessageEvent<Packet>) => {
    if (!data.tick || !data.playing) {
      queued = undefined
      receive(data)
      return
    }
    queued = data
    if (scheduled) return
    scheduled = true
    requestAnimationFrame(() => {
      scheduled = false
      if (queued) receive(queued)
      queued = undefined
    })
  }
  const send = (command: Command) => watch.postMessage(command)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) send({ type: 'play', value: false })
  })
  return send
}
