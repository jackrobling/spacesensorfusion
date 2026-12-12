import { connect } from './engine.ts'
import { confidence, name, type Frame } from './sim/core.ts'
import { physical as P } from './sim/data.ts'
export function debug(root: HTMLElement) {
  root.style.cssText =
    'display:block;overflow:auto;padding:20px;font:15px monospace;max-width:820px;margin:auto'
  root.innerHTML =
    '<h2>Picture Compiler / test plot</h2><button>Run</button> <button>Crew</button> <button>Read card</button> <button>Cycle posture</button> <button>Reset</button><pre></pre><canvas width="750" height="450" style="width:100%"></canvas><p></p>'
  const buttons = root.querySelectorAll('button')
  const ctx = root.querySelector('canvas')!.getContext('2d')!
  let s: Frame,
    playing = false
  const send = connect((p) => {
    playing = p.playing
    s = p.state
    buttons[0].textContent = playing ? 'Pause' : 'Run'
    buttons[1].textContent = 'Crew ' + (s.settings.manager ? 'on' : 'off')
    root.querySelector('pre')!.textContent = [
      s.t + ' s',
      s.posture,
      'Heat ' + ((s.heat / P.sink) * 100).toFixed(2) + '%',
      s.load.toFixed(2) + ' MW',
      s.jobs.map((j) => j.key).join(', '),
      s.end,
    ].join('  ')
    ctx.clearRect(0, 0, 750, 450)
    ctx.fillStyle = '#83e4f6'
    ctx.fillRect(372, 222, 6, 6)
    for (const t of s.tracks) {
      const angle = (t.bearing * Math.PI) / 180,
        r = t.range / 310 || 205
      ctx.fillStyle = t.manual ? '#92ffbc' : '#ffcf65'
      ctx.fillText(
        name(t) + ' ' + confidence(t) + '%',
        375 + Math.sin(angle) * r * 1.42,
        225 - Math.cos(angle) * r,
      )
    }
    root.querySelector('p')!.textContent = p.message || s.feed[0].text
  })
  buttons[0].onclick = () => send({ type: 'play', value: !playing })
  buttons[1].onclick = () => send({ type: 'settings', value: { manager: !s.settings.manager } })
  buttons[2].onclick = () => {
    if (s.tracks.length) send({ type: 'task', key: 'deep', id: s.tracks[0].id })
  }
  buttons[3].onclick = () => send({ type: 'posture', value: s.posture === 'Combat' ? 'Cruise' : 'Combat' })
  buttons[4].onclick = () => send({ type: 'reset' })
}
