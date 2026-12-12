import Watch from './sim/worker.ts?worker&inline'
import type { Command, Packet } from './sim/worker.ts'
export function connect(receive: (packet: Packet) => void) {
  const watch = new Watch()
  watch.onmessage = ({ data }) => receive(data)
  const send = (command: Command) => watch.postMessage(command)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) send({ type: 'play', value: false })
  })
  return send
}
