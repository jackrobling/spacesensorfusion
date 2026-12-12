import { badge, icon as i, mark, colour, km, num, time, className } from './art.ts'
import {
  exercises as E,
  ids,
  postures,
  physical as P,
  tasks,
  pieces,
  glyphs,
  type Task,
  type Piece,
} from './sim/data.ts'
import { name, leader, confidence, probabilities, type Track, type Frame } from './sim/core.ts'
import { power, dryMass } from './sim/core.ts'

export const el = (id: string) => document.getElementById(id)!
export const act = (a: string, body: string, title = '', css = '') =>
  '<button data-a="' +
  a +
  '" class="' +
  css +
  '" ' +
  (title ? 'aria-label="' + title + '" title="' + title + '"' : '') +
  '>' +
  body +
  '</button>'
export const tool = (a: string, key: string, title: string, sz = 17) => act(a, i(key, sz), title, 'tool')
export const txt = (id: string, value: string) => {
  const n = el(id)
  if (n.textContent !== value) n.textContent = value
}
export function put(id: string, body: string) {
  const n = el(id)
  if (n.dataset.last === body) return
  const focused = n.contains(document.activeElement)
    ? (document.activeElement as HTMLElement)?.dataset.a
    : null
  n.innerHTML = body
  n.dataset.last = body
  if (focused)
    n.querySelector<HTMLButtonElement>('[data-a="' + focused + '"]')?.focus({ preventScroll: true })
}
export const meter = (id: string, label: string, key: string) =>
  '<div class="meter"><div>' +
  i(key, 15) +
  label +
  '<b id="' +
  id +
  '"></b></div><div class="bar"><div id="' +
  id +
  'Bar"></div></div></div>'
export const choices = (key: string, values: string[], current: string) =>
  values.map((k) => act(key + '-' + k, k, '', k === current ? 'chosen' : '')).join('')
export const legend = [5, 0, 2, 3, 4]
  .map((id) => '<span>' + mark(id, 14) + className[id].replace('Warship', 'Hostile') + '</span>')
  .join('')

export function layout() {
  return `
 <header>
   <div class="brand">${badge}<div>PICTURE <b>COMPILER</b><small>HMS PARCAE <em>/</em> C72</small></div></div>
   <nav>${act('plot', i('orbit', 18) + 'Tactical plot', '', 'current')}${act('ship', i('box', 18) + 'Ship view')}${act('log', i('log', 17) + 'Event log')}</nav>
   <div class="options">${act('brief', i('book') + '<span>Briefing</span>', 'Watch briefing', 'outline')}${tool('sound', 'mute', 'Toggle sound')}${tool('settings', 'settings', 'Watch settings', 18)}${tool('full', 'max', 'Full screen')}</div>
 </header>
 <main>
 <div id="veil" data-a="closePanels"></div>
 <aside id="left">
   <section class="tracks">
    <div class="heading">${i('radar', 18)}Track list <small id="count"></small>${tool('filter', 'sort', 'Filter tracks')}${act('closePanels', i('x'), 'Close tracks', 'mobile')}</div>
    <div hidden id="filterMenu" class="popover"></div>
    <div class="columns">
     ${act('sort-id', 'Track', 'Sort by track')}${act('sort-range', 'Range <small>km</small>', 'Sort by range')}${act('sort-conf', 'Conf.', 'Sort by confidence')}
    </div>
    <div id="list"></div>
   </section>
   <section class="health">
    <div class="heading">${i('shield', 17)}Ship status ${act('systems', 'Details ' + i('right', 14), 'Ship details', 'link')}</div>
    ${meter('hull', 'Hull integrity', 'shield')}${meter('heat', 'Heat sink', 'temp')}
    <label class="posture">Posture <div><select id="posture" aria-label="Ship posture">${Object.keys(postures)
      .map((v) => '<option>' + v + '</option>')
      .join('')}</select>${i('down', 14)}</div></label>
   </section>
 </aside>
 <section class="centre">
   <div class="stage">
    <div id="viewport"></div>
    <div class="viewtools">
     <div class="seg" id="projection">${act('3d', i('box', 15) + '3D', 'Three-dimensional view', 'on')}${act('2d', '2D', 'Top-down view')}</div>
     ${act('layers', i('layers') + '<span>Layers</span>' + i('down', 13), 'Plot layers', 'outline')}
     <div id="layersMenu" class="popover" hidden></div>
    </div>
    <div class="zoom">${tool('in', 'plus', 'Zoom in')}${tool('out', 'minus', 'Zoom out')}${tool('reset', 'centre', 'Reset camera')}</div>
    <div id="modelLabel"><small>TYPE 72 &nbsp;/&nbsp; HEAVY CRUISER</small><h1>HMS Parcae <em>C72</em></h1></div>
    <div id="shipdata"></div><div class="bottomTools"><span id="legend">${legend}</span><span id="camHelp">${i('mouse', 14)} Drag to orbit &nbsp; · &nbsp; Shift to pan &nbsp; · &nbsp; Scroll to zoom</span></div>
    <div id="warning" hidden></div>
    <div id="mobilebar">${act('trackPanel', i('panelL') + 'Tracks')}${act('plot', i('orbit'), 'Tactical plot')}${act('ship', i('box'), 'Ship view')}${act('details', 'Track ' + i('panelR'))}</div>
    <div id="toast" role="status"></div>
   </div>
   <button data-a="log" id="ticker"><span class="signal">${i('activity', 18)}</span><span id="latest"></span>${i('right', 16)}</button>
 </section>
 <aside id="right">
   <div id="detail"></div>
   <div id="orders">
     <div class="tabs">${act('sensors', i('radio') + 'Sensors', '', 'current')}${act('defence', i('shield') + 'Defence')}</div>
     <div class="taskGrid" id="taskGrid"></div>
     <div id="taskInfo"></div>
   </div>
 </aside>
 </main>
 <footer>
   <div class="clock"><div class="eyebrow"><span id="status">PAUSED</span> <span id="rate">60×</span></div><strong id="timer">00:00:00</strong></div>
   ${act('play', i('play', 21), 'Start watch', 'play')}
   <div id="speeds" class="seg">${E.speeds.map((v) => act('speed-' + v, v + '×', 'Set speed to ' + v + '×', v === 60 ? 'on' : '')).join('')}</div>
   <div class="timeline">
    <div><span id="watchName"></span><span id="remaining"></span></div>
    <div class="line"><div id="played"></div>${[25, 50, 75].map((v) => '<b style="left:' + v + '%"></b>').join('')}</div>
   </div>
   <div class="autos">${act('watch', i('cpu', 18) + '<span>Auto-watch</span><em class="switch"></em>', 'Toggle automated defence', 'auto')}${tool('menu', 'settings2', 'Watch controls')}</div>
 </footer>
 <dialog id="modal"></dialog>`
}
export function table(s: Frame, sel: number, sort: string, dir: number, filter: string) {
  const tracks = s.tracks.filter(
    (t) =>
      filter === 'All' ||
      (filter === 'Hostile'
        ? [0, 1].includes(t.assigned)
        : filter === className[t.assigned] || (filter === 'Unknown' && t.assigned < 0)),
  )
  const val = (t: Track) => (sort === 'id' ? t.id : sort === 'range' ? t.range || Infinity : confidence(t))
  tracks.sort((a, b) => (val(a) - val(b)) * dir)
  txt('count', tracks.length.toString())
  let signature = tracks
    .map((t) => t.id + '.' + t.assigned + '.' + (t.manual ? 1 : 0) + '.' + (t.cover ? 1 : 0))
    .join()
  const list = el('list')
  if (list.dataset.order !== signature) {
    list.dataset.order = signature
    put(
      'list',
      tracks
        .map((t) =>
          act(
            'pick-' + t.id,
            '<span>' +
              mark(t.assigned, 18) +
              name(t) +
              (t.manual ? i('lock', 11) : t.cover ? i('shield', 11) : '') +
              '</span><span id="r' +
              t.id +
              '"></span><span id="c' +
              t.id +
              '"></span>',
            '',
            'row',
          ),
        )
        .join('') || '<p class="empty">No matching tracks.</p>',
    )
  }
  for (const t of tracks) {
    const row = el('r' + t.id).parentElement!
    const col = colour(t.assigned)
    row.style.setProperty('--track', col)
    row.classList.toggle('selected', t.id === sel)
    row.setAttribute('aria-pressed', String(t.id === sel))
    txt('r' + t.id, t.range ? num(t.range) : 'BRG')
    txt('c' + t.id, confidence(t) + '%')
  }
  if (!tracks.length) put('list', '<p class="empty">No matching tracks.</p>')
}
export function status(s: Frame) {
  const d = power(s)
  put(
    'shipdata',
    [
      ['POSTURE', s.posture],
      ['THERMAL LOAD', d.net.toFixed(1) + ' MW'],
      ['RADIATORS', postures[s.posture].wings * 100 + '%'],
      ['PROPELLANT', num((s.mass - dryMass(s)) / 1000) + ' t'],
    ]
      .map(([k, v]) => '<div>' + k + '<b>' + v + '</b></div>')
      .join(''),
  )
  const heat = (s.heat / P.sink) * 100
  txt('heat', Math.round(heat) + '%')
  txt('hull', s.hull + '%')
  el('heatBar').style.width = heat + '%'
  el('hullBar').style.width = s.hull + '%'
  el('heatBar').parentElement!.parentElement!.style.setProperty(
    '--meter',
    heat > 80 ? 'var(--red)' : 'var(--amber)',
  )
  const select = el('posture') as HTMLSelectElement
  if (select.value !== s.posture) select.value = s.posture
  el('warning').hidden = !s.locked && heat < 80
  txt('warning', s.locked ? 'THERMAL LOCK  /  COOL OR VENT' : 'HIGH SINK LOAD  /  ' + Math.round(heat) + '%')
}
export function chart(t: Track) {
  const reading = t.readings.at(-1),
    glyph = reading?.glyph ?? leader(t)
  const w = 300,
    h = 70
  const high = [0.16, 0.39, 0.63, 0.84][glyph]
  let seed = t.id * 100 + t.readings.length
  let path = 'M0 ' + h
  for (let n = 0; n <= w; n++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    const noise = seed / 4294967296
    const u = n / w
    const peak = (p: number, amplitude: number, width: number) =>
      Math.exp(-((u - p) ** 2) / width) * amplitude
    const rise =
      peak(high, 51, 0.00026) +
      peak(high - 0.052, 20, 0.000091) +
      peak(0.16, 15, 0.0003) +
      peak(0.63, 22, 0.00036) +
      peak(0.845, 9, 0.00025) +
      peak(0.68, 6, 0.00003)
    path += ' L' + n + ' ' + Math.max(1, Math.round(h - 4 - noise ** 2 * 11 - rise * (0.74 + noise * 0.5)))
  }
  return `<svg width="100%" height="100%" viewBox="0 0 300 70" preserveAspectRatio="none" aria-label="Spectrum. Tallest peak in ${glyphs[glyph]}">
 <defs><linearGradient id="sweep" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#5ce9ff" stop-opacity=".64"/><stop offset="1" stop-color="#31d9ec" stop-opacity=".04"/></linearGradient></defs>
 <path d="${path}V70Z" fill="url(#sweep)"/><path d="${path}" stroke="#56dbe8" stroke-width="1.4" fill="none" vector-effect="non-scaling-stroke"/>
 </svg>`
}
export function detail(t: Track | undefined) {
  const parent = el('detail')
  const id = t?.id ?? -1
  if (!t) {
    parent.dataset.id = '-1'
    parent.innerHTML = '<p class="empty">Sector clear. Awaiting the next watch.</p>'
    el('orders').hidden = true
    return
  }
  el('orders').hidden = false
  if (parent.dataset.id !== String(id)) {
    parent.dataset.id = String(id)
    parent.innerHTML = `
   <div class="heading">${i('cross', 17)}Track details <div class="arrows">${tool('prev', 'left', 'Previous track')}${tool('next', 'right', 'Next track')}${act('closePanels', i('x'), 'Close details', 'mobile')}</div></div>
   <div class="summary">
    <div class="identity"><div id="trackName"></div><span title="Time left on card" id="until"></span></div>
    <div class="facts">
     <div>Range<b id="range"></b></div>
     <div>Bearing<b>${String(Math.round(t.bearing)).padStart(3, '0')}°</b></div>
     <div>Elevation<b>${t.elevation > 0 ? '+' : ''}${Math.round(t.elevation)}°</b></div>
    </div>
   </div>
   <section class="spectrum">
    <div class="sub">Signal spectrum ${act('readings', '<span id="glyph"></span>' + i('right', 13), 'Review evidence', 'link')}</div>
    <div id="chart"></div><div class="bands">${glyphs.map((g) => '<span>' + g + '</span>').join('')}</div>
   </section>
   <section class="classify">
     <div class="sub">Classification <span id="classNote"></span></div>
     ${ids.map((key, n) => act('id-' + n, mark(n, 16) + key + '<span class="weight"><b></b></span><span class="prob"></span>', 'Assign ' + key, 'vote')).join('')}
   </section>`
  }
  const col = colour(t.assigned)
  const g = t.readings.at(-1)?.glyph ?? leader(t)
  put(
    'trackName',
    mark(t.assigned, 25) +
      '<b>' +
      name(t) +
      '</b><span class="tag" style="--tag:' +
      col +
      '">' +
      (t.group ? 'Cluster' : (className[t.assigned] ?? 'Unknown')) +
      '</span>' +
      (t.cover ? i('shield', 18) : ''),
  )
  txt('range', km(t.range))
  txt('glyph', glyphs[g] + ' · ' + t.readings.length)
  const chartKey = t.id + '-' + t.readings.length
  if (el('chart').dataset.key !== chartKey) {
    el('chart').innerHTML = chart(t)
    el('chart').dataset.key = chartKey
    parent.querySelectorAll('.bands span').forEach((n, j) => n.classList.toggle('lit', g === j))
  }
  put(
    'classNote',
    t.manual
      ? act('release', 'Release ' + i('x', 12), 'Release manual ID', 'link')
      : t.grade >= 0 && t.grade === t.assigned
        ? 'Seal verified'
        : 'Click to assign',
  )
  const percent = probabilities(t)
  parent.querySelectorAll<HTMLElement>('.vote').forEach((node, n) => {
    node.style.setProperty('--kind', colour(n))
    node.classList.toggle('picked', t.assigned === n)
    node.querySelector('b')!.style.width = percent[n] + '%'
    node.querySelector('.prob')!.textContent = Math.round(percent[n]) + '%'
  })
}
export function orders(s: Frame, t: Track | undefined, sensors: boolean) {
  if (!t) return
  txt('until', time(t.due - s.t).slice(3))
  el('until').classList.toggle('urgent', t.due - s.t <= E.preparation)
  const station = (key: Task | Piece) => {
    const data = key in tasks ? tasks[key as Task] : pieces[key as Piece]
    const job = s.jobs.find((j) => j.key === key)
    const text = job ? '' : 'count' in data && data.count ? s.stock[key as Piece] : ''
    const hint =
      'hint' in data
        ? data.hint + ' ' + data.time + ' s · ' + data.heat + ' MW'
        : data.label + ' · ' + (data.time ? data.time + ' s · ' + data.heat + ' MW' : 'expendable')
    return act(
      (job ? 'stop-' : sensors ? 'task-' : 'cover-') + key,
      i(job ? 'x' : data.symbol) + data.label + '<small>' + text + '</small>',
      job ? 'Cancel ' + data.label + ' on T-' + job.id : hint,
      job ? 'busy' : '',
    )
  }
  const generic = (Object.keys(sensors ? tasks : pieces) as (Task | Piece)[]).map(station).join('')
  el('taskGrid').classList.toggle('def', !sensors)
  put('taskGrid', generic + (sensors ? act('readings', i('history') + 'Evidence', '', 'evidence') : ''))
  for (const job of s.jobs) {
    const counter = el('taskGrid').querySelector('[data-a=stop-' + job.key + '] small')
    if (counter) counter.textContent = job.due - s.t + 's'
  }
  const job = s.jobs.find((j) => j.id === t.id)
  put(
    'taskInfo',
    job
      ? i('activity') + ' T-' + job.id + ' · ' + (job.crew ? 'Crew' : 'Officer') + ' task in progress'
      : sensors
        ? act(
            'manager',
            i('scan', 15) + 'Sensor manager <em class="switch"></em>',
            'Toggle crew tasking',
            s.settings.manager ? 'enabled' : '',
          )
        : act(
            'doctrine',
            'Screen order · ' + s.settings.doctrine + ' ' + i('settings2'),
            'Switch between single and paired orders',
          ),
  )
}
export function bar(s: Frame, playing: boolean, speed: number) {
  txt('timer', time(s.t))
  txt('status', playing ? 'RUNNING' : 'PAUSED')
  txt('rate', speed + '×')
  txt('watchName', '0' + (s.wave + 1) + '  /  ' + E.watch[s.wave])
  txt('remaining', time(E.duration - s.t) + ' left')
  el('played').style.width = (s.t / E.duration) * 100 + '%'
  const btn = document.querySelector<HTMLButtonElement>('.play')!
  if (btn.dataset.play !== String(playing)) {
    btn.dataset.play = String(playing)
    btn.innerHTML = i(playing ? 'pause' : 'play', 21)
    btn.title = playing ? 'Pause watch (Space)' : 'Start watch (Space)'
    btn.setAttribute('aria-label', btn.title)
    el('status').classList.toggle('running', playing)
  }
  for (const node of el('speeds').querySelectorAll<HTMLButtonElement>('button'))
    node.classList.toggle('on', node.dataset.a === 'speed-' + speed)
  document.querySelector('.auto')!.classList.toggle('enabled', s.settings.watch)
  const latest = s.feed[0]
  put(
    'latest',
    '<small>' + time(latest.time) + '</small><b>' + latest.channel + '</b><span>' + latest.text + '</span>',
  )
}
