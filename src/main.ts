import { deskLayout, renderDesk, mapView, slewTarget } from './desk.ts'
import { fileAction, downloaded } from './files.ts'
import { Profile } from './profile.ts'
import './style.css'
import './controls.css'
import './desk.css'
import { connect } from './engine.ts'
import { debug } from './debug.ts'
import { Plot, layers } from './plot.ts'
import { icon } from './art.ts'
import {
  el,
  layout,
  act,
  choices,
  groups,
  register,
  bar,
  detail,
  orders,
  table,
  status,
  put,
  txt,
} from './ui.ts'
import { type Frame, type Track } from './sim/core.ts'
import { exercises as E, type Task, type Piece, type Posture } from './sim/data.ts'
import type { Command, Packet } from './sim/worker.ts'
import { panel } from './panels.ts'

if (location.hash === '#debug') debug(el('app'))
else game()
function game() {
  el('app').innerHTML = layout()
  const plot = new Plot(el('viewport'))
  let s: Frame,
    playing = false,
    speed: number = E.speed,
    sel = 104,
    sort = 'id',
    dir = 1,
    filter = 'All',
    sensors = true
  let desk = ''
  let page = '',
    resume = false,
    toastTimer = 0
  const pages: string[] = []
  let replay: number | null = null,
    count = 0
  let rows: Track[] = []
  const modal = el('modal') as HTMLDialogElement
  let sound = false,
    ctx: AudioContext | undefined
  const tune = (f = 550) => {
    if (!sound) return
    try {
      ctx ??= new AudioContext()
      const o = ctx.createOscillator(),
        g = ctx.createGain()
      o.connect(g)
      g.connect(ctx.destination)
      o.frequency.value = f
      g.gain.setValueAtTime(0.034, ctx.currentTime)
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.14)
      o.start()
      o.stop(ctx.currentTime + 0.15)
    } catch {
      sound = false
    }
  }
  const toast = (msg: string) => {
    txt(desk ? 'deskToast' : 'toast', msg)
    clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => {
      txt('toast', '')
      txt('deskToast', '')
    }, 3000)
  }
  const current = () => s.tracks.find((t) => t.id === sel)
  const render = (followFilter = false) => {
    if (desk) renderDesk(s)
    else {
      rows = register(s, sort, dir, filter)
      if (!current() || (followFilter && rows.length && !rows.some((t) => t.id === sel)))
        sel = rows[0]?.id ?? s.tracks[0]?.id ?? 0
      const t = current()
      plot.show(s, sel, playing)
      profile.show(s, sel)
      table(s, rows, sel, sort, dir, filter)
      status(s)
      detail(s, t)
      for (const b of document.querySelectorAll<HTMLButtonElement>('.arrows button:not(.mobile)'))
        b.disabled = !rows.length
      orders(s, t, sensors)
    }
    bar(s, playing, speed)
    if (replay !== null) txt('status', s.t === replay ? 'REPLAY END' : playing ? 'REPLAY' : 'REPLAY Ⅱ')
  }
  const receive = (packet: Packet) => {
    const { state, playing: run, speed: rate, message } = packet
    count = packet.count
    replay = packet.replay
    if (packet.saved) downloaded(packet.saved)
    if (page === 'files' && playing && !run && !packet.loaded && !packet.saved)
      modal.innerHTML = panel(page, state, undefined, pages.at(-1) ?? '', replay, count)
    if (packet.loaded) resetDisplay()
    if (s && state.hits > s.hits) tune(140)
    if (s && s.wave !== state.wave) tune(880)
    playing = run
    speed = rate
    s = state
    if (message) {
      if (page === 'settings' && replay !== null) open('settings', true)
      if (page === 'files') txt('fileStatus', message)
      else toast(message)
    }
    render()
    if (s.end && page !== 'debrief' && page !== 'files') open('debrief')
  }
  const pick = (id: number, scroll = false) => {
    sel = id
    render()
    if (scroll) document.getElementById('r' + id)?.parentElement?.scrollIntoView({ block: 'nearest' })
  }
  const close = () => {
    if (s.end) {
      if (page !== 'debrief') open('debrief', true)
      return
    }
    modal.close()
    page = ''
    pages.length = 0
    if (resume) send({ type: 'play', value: true })
    resume = false
  }
  function open(key: string, back = false) {
    if (!modal.open) {
      resume = playing
      if (playing) send({ type: 'play', value: false })
    }
    if (!back && key !== page && page) pages.push(page)
    page = key
    modal.innerHTML = panel(key, s, current(), pages.at(-1) ?? '', replay, count)
    if (replay !== null && key === 'settings') {
      for (const n of modal.querySelectorAll<HTMLInputElement>('[data-setting]')) n.disabled = true
    }
    if (!modal.open) modal.showModal()
    modal.scrollTop = 0
  }
  modal.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  modal.onclick = (e) => {
    if (e.target !== modal) return
    const r = modal.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close()
  }
  function resetDisplay() {
    resume = false
    page = ''
    pages.length = 0
    clearTimeout(toastTimer)
    txt('toast', '')
    txt('deskToast', '')
    switchDesk('')
    sel = 104
    filter = 'All'
    sort = 'id'
    dir = 1
    modal.close()
    sensors = true
    plot.ship = false
    plot.flat = false
    plot.reset(true)
    el('app').className = ''
    highlight('plot', ['plot', 'ship', 'flight', 'plant'])
    highlight('sensors', ['sensors', 'defence'])
    document.querySelector('[data-a="3d"]')!.classList.add('on')
    document.querySelector('[data-a="2d"]')!.classList.remove('on')
  }
  const drawers = (which = '') => {
    for (const a of ['details', 'trackPanel']) el('app').classList.toggle(a, a === which)
  }
  const hide = () => {
    el('filterMenu').hidden = true
    el('layersMenu').hidden = true
  }
  const highlight = (which: string, keys: string[]) =>
    keys.forEach((k) =>
      document.querySelector('[data-a="' + k + '"]')!.classList.toggle('current', which === k),
    )
  const select = (id: number) => {
    pick(id, true)
    if (window.innerWidth <= 960) drawers('details')
  }
  plot.pick = select
  const profile = new Profile(el('elevation') as HTMLCanvasElement, select)
  new ResizeObserver(() => {
    if (s) profile.show(s, sel)
  }).observe(el('elevation'))
  plot.onView = () => txt('viewReadout', plot.readout())
  plot.change()
  const send = connect(receive)
  const doTask = (op: Command) => {
    send(op)
    if (!playing) toast('Order received. Play to advance time.')
  }
  const step = (delta: number) => {
    if (!rows.length) return
    const index = rows.findIndex((t) => t.id === sel)
    const next = index < 0 ? (delta > 0 ? 0 : rows.length - 1) : (index + delta + rows.length) % rows.length
    pick(rows[next].id, true)
  }
  function switchDesk(which: string) {
    desk = which
    for (const n of document.querySelectorAll<HTMLElement>('main>aside, main>.centre')) n.inert = !!which
    deskLayout(which, s, () => {
      if (desk) renderDesk(s)
    })
  }
  window.addEventListener('resize', () => {
    if (desk) renderDesk(s)
  })
  document.addEventListener('submit', (event) => {
    event.preventDefault()
    if ((event.target as HTMLElement).id === 'helm') send({ type: 'attitude', target: slewTarget() })
  })
  function run(a: string) {
    if (!s) return
    if (a !== 'filter' && a !== 'layers' && !a.startsWith('layer-')) hide()
    const [key, v, record] = a.split('-')
    const t = current()
    if (a !== 'sound') tune()
    if (page === 'files' && fileAction(key, v, send)) return
    switch (key) {
      case 'take':
        resume = false
        send({ type: 'control' })
        close()
        break
      case 'files':
        open('files')
        break
      case 'posture':
        send({ type: 'posture', value: v as Posture })
        break
      case 'pick':
        select(+v)
        break
      case 'next':
        step(1)
        break
      case 'prev':
        step(-1)
        break
      case 'manager':
      case 'watch':
        send({ type: 'settings', value: { [key]: !s.settings[key] } })
        break
      case 'doctrine':
        send({ type: 'settings', value: { doctrine: s.settings.doctrine === 'Single' ? 'Pair' : 'Single' } })
        break
      case 'id':
      case 'release':
        if (t) send({ type: 'class', id: t.id, value: key === 'id' ? +v : -1 })
        break
      case 'task':
        if (t) doTask({ type: 'task', key: v as Task, id: t.id })
        break
      case 'cover':
        if (t) open('confirm-' + v)
        break
      case 'commit':
        // Keep the record named in the confirmation even if the clock crossed a deadline.
        send({ type: 'piece', key: v as Piece, id: Number(record) })
        close()
        break
      case 'stop':
        send({ type: 'stop', key: v as Task })
        break
      case 'sensors':
      case 'defence':
        sensors = key === 'sensors'
        highlight(key, ['sensors', 'defence'])
        render()
        el('orders').scrollIntoView({ block: 'nearest' })
        break
      case 'filter':
        el('layersMenu').hidden = true
        put('filterMenu', choices('view', groups, filter))
        el('filterMenu').hidden = !el('filterMenu').hidden
        break
      case 'view':
        filter = v
        render(true)
        el('list').scrollTop = 0
        break
      case 'sort':
        dir = sort === v ? -dir : 1
        sort = v
        render()
        break
      case 'layers':
      case 'layer':
        el('filterMenu').hidden = true
        if (v) {
          const k = v as keyof typeof layers
          plot.settings[k] = !plot.settings[k]
          plot.change()
        } else el('layersMenu').hidden = !el('layersMenu').hidden
        put(
          'layersMenu',
          (Object.keys(layers) as (keyof typeof layers)[])
            .map((k) => act('layer-' + k, layers[k], '', plot.settings[k] ? 'chosen' : ''))
            .join(''),
        )
        break
      case 'mapPlan':
      case 'mapFit':
        mapView(key === 'mapPlan')
        render()
        break
      case 'dock':
      case 'isolate':
      case 'repair':
        send({ type: key, index: +v })
        break
      case 'transfer':
        send({ type: key })
        break
      case 'releasePort':
        send({ type: 'dock', index: -1 })
        break
      case 'flight':
      case 'plant':
      case 'plot':
      case 'ship':
        drawers()
        switchDesk(['flight', 'plant'].includes(key) ? key : '')
        plot.ship = a === 'ship'
        plot.change()
        highlight(key, ['plot', 'ship', 'flight', 'plant'])
        el('app').classList.toggle('inspect', plot.ship)
        render()
        break
      case '3d':
      case '2d':
        plot.flat = a === '2d'
        plot.change()
        document
          .querySelectorAll('#projection button')
          .forEach((b) => b.classList.toggle('on', b.getAttribute('data-a') === a))
        break
      case 'in':
      case 'out':
        plot.magnify(a === 'in' ? 1.2 : 1 / 1.2)
        break
      case 'reset':
        plot.reset()
        break
      case 'begin':
        resume = false
        close()
        send({ type: 'play', value: true })
        break
      case 'inspect':
        close()
        run('ship')
        break
      case 'rate':
        send({ type: 'speed', value: +v })
        close()
        break
      case 'speed':
        send({ type: 'speed', value: +v })
        break
      case 'play':
        send({ type: 'play', value: !playing })
        break
      case 'brief':
      case 'settings':
      case 'log':
      case 'readings':
      case 'menu':
      case 'systems':
      case 'finish':
      case 'restart':
      case 'vent':
      case 'stress':
        open(a)
        break
      case 'finishNow':
        send({ type: 'finish' })
        break
      case 'ventNow':
        send({ type: 'vent' })
        close()
        break
      case 'again':
        send({ type: 'reset' })
        break
      case 'exercise':
        send({ type: 'reset', stress: true })
        break
      case 'close':
        close()
        break
      case 'back':
        open(pages.pop() || 'menu', true)
        break
      case 'details':
      case 'trackPanel':
        drawers(a)
        break
      case 'closePanels':
        drawers()
        break
      case 'sound':
        sound = !sound
        tune()
        document.querySelector('[data-a=sound]')!.innerHTML = icon(sound ? 'sound' : 'mute', 17)
        toast(sound ? 'Audio on' : 'Audio off')
        break
      case 'full':
        if (document.fullscreenElement) document.exitFullscreen()
        else if (document.documentElement.requestFullscreen)
          document.documentElement.requestFullscreen().catch(() => toast('Full screen unavailable.'))
        else toast('Full screen unavailable.')
        break
    }
  }
  document.addEventListener('click', (event) => {
    const n = (event.target as HTMLElement).closest<HTMLElement>('[data-a]')
    if (n?.dataset.a) run(n.dataset.a)
    else hide()
  })
  document.addEventListener('change', (e) => {
    const node = e.target as HTMLInputElement
    if (node.id === 'coolant' || node.id === 'radiator') {
      if (replay !== null) node.value = String(node.id === 'coolant' ? s.plant.flow : s.plant.override)
      send({ type: node.id, value: +node.value })
    }
    if (node.id === 'posture') send({ type: 'posture', value: node.value as Posture })
    if (node.dataset.setting)
      send({
        type: 'settings',
        value: { [node.dataset.setting]: node.type === 'checkbox' ? node.checked : +node.value },
      })
  })
  document.addEventListener('input', (e) => {
    const node = e.target as HTMLInputElement
    if (node.type === 'range') node.parentElement!.querySelector('output')!.textContent = node.value + '%'
  })
  window.addEventListener('keydown', (e) => {
    if (
      !s ||
      modal.open ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      ['INPUT', 'SELECT'].includes((e.target as HTMLElement)?.tagName)
    )
      return
    const k = e.key.toLowerCase()
    if (k === 'escape') {
      if (desk) run('plot')
      hide()
      drawers()
      return
    }
    if (desk && ![' ', 'b', 'l', 'i'].includes(k)) return
    if (k.startsWith('arrow')) {
      e.preventDefault()
      if (e.shiftKey || k === 'arrowup' || k === 'arrowdown')
        plot.rotate(
          k === 'arrowright' ? 8 : k === 'arrowleft' ? -8 : 0,
          k === 'arrowup' ? 5 : k === 'arrowdown' ? -5 : 0,
        )
      else step(k === 'arrowright' ? 1 : -1)
      return
    }
    const a = (
      {
        ' ': 'play',
        '+': 'in',
        '=': 'in',
        '-': 'out',
        '0': 'reset',
        b: 'brief',
        l: 'log',
        i: plot.ship ? 'plot' : 'ship',
        '1': 'id-0',
        '2': 'id-1',
        '3': 'id-2',
        '4': 'id-3',
        m: 'manager',
      } as Record<string, string>
    )[k]
    if (a) {
      e.preventDefault()
      if (!e.repeat) run(a)
    }
  })
}
