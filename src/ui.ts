import { deployment } from './sim/plant.ts'
import { engineering, updateInstruments } from './instruments.ts'
import { icon as i, mark, colour, km, num, time, className } from './art.ts'
import {
  exercises as E,
  ids,
  physical as P,
  tasks,
  pieces,
  glyphs,
  grades,
  type Task,
  type Piece,
} from './sim/data.ts'
import { name, power, dryMass, confidence, probabilities, type Track, type Frame } from './sim/core.ts'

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
export const choices = (key: string, values: string[], current: string) =>
  values.map((k) => act(key + '-' + k, k, '', k === current ? 'chosen' : '')).join('')
export const legend = [5, 0, 2, 3, 4]
  .map((id) => '<span>' + mark(id, 14) + className[id].replace('Warship', 'Hostile') + '</span>')
  .join('')

const stack = (label: string, id: string) => `<div>${label}<b id="${id}"></b></div>`
const heading = (k: string, label: string, title: string) => act('sort-' + k, label, 'Sort by ' + title)
export function layout() {
  return `
 <header>
   <div class="brand">HMS PARCAE <b>C72</b><span>Picture compiler</span></div>
   <nav>${act('plot', 'Plot', '', 'current')}${act('ship', 'Ship view')}${act('flight', 'Flight')}${act('plant', 'Plant')}${act('files', 'Files')}${act('log', 'Event log')}${act('brief', 'Briefing', 'Watch briefing')}</nav>
   <div class="options"><span>JANUS &nbsp; 12 JUL 2223</span>${tool('sound', 'mute', 'Toggle sound')}${tool('settings', 'settings', 'Watch settings')}${tool('full', 'max', 'Full screen')}</div>
 </header>
 <main>
 <div id="veil" data-a="closePanels"></div>
 <aside id="left">
   <section class="tracks">
    <div class="heading">Track register <b id="count"></b><small id="census"></small>${tool('filter', 'sort', 'Filter tracks')}${act('closePanels', i('x'), 'Close tracks', 'mobile')}</div>
    <div hidden id="filterMenu" class="popover"></div>
    <div class="columns">
     ${heading('id', 'Track', 'track')}${heading('class', 'ID', 'assigned class')}${heading('bearing', 'Brg°', 'bearing')}${heading('elev', 'El°', 'elevation')}${heading('range', 'km', 'range in km')}
     ${heading('clues', 'N', 'number of readings')}<span title="Class weights · Warship / Raider / Decoy / Civil">WRDC</span>${heading('conf', 'Max%', 'largest class score')}${heading('due', 'Left', 'time remaining')}
    </div>
    <div id="list"></div>
    <div id="totals" aria-label="Filter by identity"></div>
   </section>
   <section class="health">
    <div class="heading">Engineering <small id="sink"></small>${act('systems', 'Systems ' + i('right', 12), 'Ship details', 'link')}</div>
    ${engineering()}
   </section>
 </aside>
 <section class="centre">
   <div class="viewtools">
     <div class="seg" id="projection">${act('3d', '3D', 'Three-dimensional view', 'on')}${act('2d', 'Plan', 'Bearing and slant range')}</div>
     ${act('layers', 'Layers' + i('down', 13), 'Plot layers')}
     <div id="layersMenu" class="popover" hidden></div>
     <span id="viewReadout"></span>
     ${tool('out', 'minus', 'Zoom out')}${tool('in', 'plus', 'Zoom in')}${tool('reset', 'centre', 'Reset camera')}
   </div>
   <div class="stage">
    <div id="viewport"></div>
    <div id="modelLabel"><small>TYPE 72 &nbsp;/&nbsp; HEAVY CRUISER</small><h1>HMS Parcae <em>C72</em></h1></div>
    <div id="shipdata"></div>
    <div id="warning" hidden></div>
    <div id="toast" role="status"></div>
   </div>
   <div id="profile"><canvas id="elevation" aria-label="Elevation by bearing in degrees. Select a symbol for its track."></canvas></div>
   <div id="journal">
    <div class="heading">Watch log <small id="logStats"></small>${act('log', 'Full log ' + i('right', 12), 'Event log', 'link')}</div>
    <div id="latest"></div>
   </div>
   <div id="mobilebar">${act('trackPanel', i('panelL') + 'Tracks')}${act('plot', 'Plot')}${act('ship', 'Ship')}${act('details', 'Track ' + i('panelR'))}</div>
 </section>
 <aside id="right">
   <div id="detail"></div>
   <div id="orders">
     <div class="tabs">${act('sensors', 'Sensors', '', 'current')}${act('defence', 'Defence')}<span id="jobCount"></span></div>
     <div id="taskGrid"></div>
     <div id="taskInfo"></div>
     <div class="heading stores">Stores <small>Left / initial</small></div>
     <div id="stocks"></div>
   </div>
 </aside>
 <section id="desk" hidden></section><div id="deskToast" role="status"></div>
 </main>
 <footer>
   ${act('play', i('play', 16), 'Start watch', 'play')}
   <div class="clock"><strong id="timer">00:00:00</strong><span id="status">PAUSED</span><span id="rate"></span></div>
   <div id="speeds" class="seg">${E.speeds.map((v) => act('speed-' + v, v + '×', 'Set speed to ' + v + '×', v === 60 ? 'on' : '')).join('')}</div>
   <div class="timeline">
     <div id="watchName"></div><div class="line"><div id="played"></div>${[25, 50, 75].map((v) => '<b style="left:' + v + '%"></b>').join('')}</div><div id="remaining"></div>
   </div>
   <div class="autos">${act('watch', 'Auto-watch <b id="watchMode"></b>', 'Toggle automated defence', 'auto')}${tool('menu', 'settings2', 'Watch controls')}</div>
 </footer>
 <dialog id="modal"></dialog>`
}

const bearing = (n: number) => String(((Math.round(n) % 360) + 360) % 360).padStart(3, '0')
const elevation = (n: number) => (Math.round(n) > 0 ? '+' : '') + Math.round(n)
const left = (seconds: number) => (seconds >= 3600 ? Math.floor(seconds / 60) + 'm' : time(seconds).slice(3))
export const groups = ['All', 'Unknown', 'Hostile', 'Decoy', 'Civil']
const match = (t: Track, f: string) =>
  f === 'All' || (f === 'Hostile' ? [0, 1].includes(t.assigned) : f === (className[t.assigned] ?? 'Unknown'))
const short = ['WS', 'RA', 'DC', 'CV']

export function register(s: Frame, sort: string, dir: number, filter: string) {
  const tracks = s.tracks.filter((t) => match(t, filter))
  const val = (t: Track) => {
    switch (sort) {
      case 'class':
        return t.assigned
      case 'range':
        return t.range || Infinity
      case 'bearing':
        return t.bearing % 360
      case 'elev':
        return t.elevation
      case 'clues':
        return t.readings.length
      case 'conf':
        return confidence(t)
      case 'due':
        return t.due
      default:
        return t.id
    }
  }
  return tracks.sort((a, b) => (val(a) - val(b)) * dir || a.id - b.id)
}
export function table(s: Frame, tracks: Track[], sel: number, sort: string, dir: number, filter: string) {
  txt('count', String(tracks.length))
  txt(
    'census',
    (filter === 'All' ? '' : filter + ' · ') +
      tracks.filter((t) => t.range).length +
      ' ranged · ' +
      tracks.filter((t) => !t.range).length +
      ' brg',
  )
  put(
    'totals',
    groups
      .map((f, n) =>
        act(
          'view-' + f,
          (n ? mark([5, 0, 2, 3][n - 1], 13) : '') +
            f +
            ' <b>' +
            s.tracks.filter((t) => match(t, f)).length +
            '</b>',
          'Show ' + f.toLowerCase() + ' tracks',
          f === filter ? 'active' : '',
        ),
      )
      .join(''),
  )
  for (const b of document.querySelectorAll<HTMLElement>('.columns button')) {
    const direction = b.dataset.a === 'sort-' + sort ? (dir > 0 ? '↑' : '↓') : ''
    if (b.dataset.sort !== direction) b.dataset.sort = direction
  }
  const list = el('list')
  const signature = tracks.map((t) => t.id).join(',')
  if (list.dataset.order !== signature) {
    list.dataset.order = signature
    reconcileRows(list, tracks)
  }
  for (const t of tracks) {
    const id = t.id
    const row = el('row' + id)
    if (row.classList.contains('selected') !== (id === sel)) {
      row.classList.toggle('selected', id === sel)
      row.setAttribute('aria-pressed', String(id === sel))
    }
    txt('br' + id, bearing(t.bearing))
    txt('el' + id, elevation(t.elevation))
    txt('r' + id, t.range ? num(t.range) : 'BRG')
    txt('d' + id, left(t.due - s.t))
    el('d' + id).classList.toggle('urgent', t.due - s.t <= E.preparation)
    const key = [t.assigned, t.manual, t.cover, t.group, t.readings.length, ...t.scores].join()
    if (row.dataset.state === key) continue
    row.dataset.state = key
    row.style.setProperty('--track', colour(t.assigned))
    put('n' + id, mark(t.assigned, 14) + name(t))
    put(
      'a' + id,
      (t.group ? 'GR' : (short[t.assigned] ?? '—')) +
        (t.manual ? i('lock', 10) : t.cover ? i('shield', 10) : ''),
    )
    el('a' + id).title =
      (t.group ? 'Group' : (className[t.assigned] ?? 'Unknown')) +
      (t.manual ? ' · Manual' : '') +
      (t.cover ? ' · ' + pieces[t.cover as Piece].label : '')
    txt('q' + id, String(t.readings.length))
    const pct = probabilities(t).map((v) => Math.round(v))
    el('w' + id).title = ids.map((key, n) => key + ' ' + pct[n] + '%').join(' · ')
    put('w' + id, pct.map((v, n) => `<b style="height:${v}%;background:${colour(n)}"></b>`).join(''))
    txt('c' + id, String(Math.max(...pct)))
  }
}

// Range sorting can move just one or two tracks every tick. Keep the other
// buttons intact, including keyboard focus and the cached class graphics.
function reconcileRows(list: HTMLElement, tracks: Track[]) {
  if (!tracks.length) {
    list.innerHTML = '<p class="empty">No matching tracks.</p>'
    return
  }
  const keep = new Set(tracks.map((t) => 'row' + t.id))
  for (const row of Array.from(list.children)) if (!keep.has(row.id)) row.remove()
  const active = document.activeElement
  for (const [index, t] of tracks.entries()) {
    const id = 'row' + t.id
    let row = document.getElementById(id)
    if (!row) {
      row = document.createElement('button')
      row.className = 'row'
      row.id = id
      row.dataset.a = 'pick-' + t.id
      row.setAttribute('aria-pressed', 'false')
      row.innerHTML = `<span id="n${t.id}"></span><span id="a${t.id}"></span>
      <span id="br${t.id}"></span><span id="el${t.id}"></span><span id="r${t.id}"></span>
      <span id="q${t.id}"></span><span class="weights" id="w${t.id}"></span><span id="c${t.id}"></span><span id="d${t.id}"></span>`
    }
    const at = list.children.item(index)
    if (at !== row) list.insertBefore(row, at)
  }
  if (active instanceof HTMLButtonElement && list.contains(active) && active !== document.activeElement)
    active.focus({ preventScroll: true })
}

export function status(s: Frame) {
  const d = power(s)
  updateInstruments(s)
  put(
    'shipdata',
    [
      ['POSTURE', s.posture],
      ['NET HEAT', d.net.toFixed(1) + ' MW'],
      [
        'RADIATORS',
        Math.round(s.plant.wings * 100) +
          '%' +
          (s.plant.wings !== deployment(s) ? ' → ' + Math.round(100 * deployment(s)) + '%' : ''),
      ],
      ['PROPELLANT', num((s.mass - dryMass(s)) / 1000) + ' t'],
    ]
      .map(([k, v]) => '<div>' + k + '<b>' + v + '</b></div>')
      .join(''),
  )
  const heat = (100 * s.heat) / P.sink
  txt('sink', 'Sink ' + Math.round(heat) + '% · Peak ' + Math.round((s.highWater / P.sink) * 100) + '%')
  el('sink').classList.toggle('urgent', heat >= 80)
  el('warning').hidden = !s.plant.brownout && !s.locked && heat < 80
  txt(
    'warning',
    s.plant.brownout
      ? 'BROWNOUT  /  CHECK PLANT'
      : s.locked
        ? 'THERMAL LOCK  /  COOL OR VENT'
        : 'HIGH SINK LOAD  /  ' + Math.round(heat) + '%',
  )
}

export function detail(s: Frame, t: Track | undefined) {
  const parent = el('detail')
  const id = t?.id ?? -1
  const arrows = `<div class="arrows">${tool('prev', 'left', 'Previous track')}${tool('next', 'right', 'Next track')}${act('closePanels', i('x'), 'Close details', 'mobile')}</div>`
  el('orders').hidden = !t && !s.jobs.length
  if (!t) {
    if (parent.dataset.id !== '-1')
      parent.innerHTML = `<div class="heading">Track record ${arrows}</div><p class="empty">Sector clear. Awaiting the next watch.</p>`
    parent.dataset.id = '-1'
    return
  }
  if (parent.dataset.id !== String(id)) {
    parent.dataset.id = String(id)
    parent.innerHTML = `
    <div class="heading"><div id="trackName"></div>${arrows}</div>
    <div class="facts">
      ${stack('Range', 'range')}${stack('Bearing', 'bearing')}${stack('Elevation', 'elev')}
      ${stack('Opened', 'opened')}${stack('Due', 'due')}${stack('Time left', 'until')}
    </div>
    <div class="recordStatus"><span id="method"></span><span id="covered"></span></div>
    <div class="heading">Classification <span id="classNote"></span></div>
    <div class="vote captions"><span>Assign ID</span><span>Glyph</span><span>Clues</span><span>Weight</span><span>%</span></div>
    ${ids.map((label, n) => act('id-' + n, `<span>${mark(n, 14)}${label}</span><span>${glyphs[n]}</span><span class="hits"></span><span class="weight"><b></b></span><span class="prob"></span>`, 'Assign ' + label + ' (' + (n + 1) + ')', 'vote')).join('')}
    <div class="heading">Evidence <small id="age"></small>${act('readings', '<span id="glyph"></span>' + i('right', 13), 'Review evidence', 'link')}</div>
    <div class="observation captions"><span>Watch time</span><span>Source</span><span>Grade</span><span>Glyph</span></div>
    <div id="history"></div>`
  }
  put(
    'trackName',
    mark(t.assigned, 17) +
      name(t) +
      `<span style="color:${colour(t.assigned)}">${t.group ? 'Cluster' : (className[t.assigned] ?? 'Unknown')}</span>`,
  )
  txt('range', km(t.range))
  txt('bearing', bearing(t.bearing) + '°')
  txt('elev', elevation(t.elevation) + '°')
  txt('opened', time(t.opened))
  txt('due', time(t.due))
  txt('until', time(t.due - s.t))
  el('until').classList.toggle('urgent', t.due - s.t <= E.preparation)
  txt(
    'method',
    t.manual ? 'Manual ID' : s.settings.autoId ? 'Auto ID ≥ ' + s.settings.threshold + '%' : 'Auto ID off',
  )
  txt('covered', 'Cover · ' + (pieces[t.cover as Piece]?.label ?? 'None'))
  put(
    'classNote',
    t.manual
      ? act('release', 'Release ' + i('x', 12), 'Release manual ID', 'link')
      : t.grade >= 0
        ? 'Seal · ' + ids[t.grade]
        : 'Select to assign',
  )
  const scores = probabilities(t)
  parent.querySelectorAll<HTMLElement>('button.vote').forEach((node, n) => {
    node.style.setProperty('--kind', colour(n))
    node.setAttribute('aria-pressed', String(t.assigned === n))
    node.querySelector('b')!.style.width = scores[n] + '%'
    node.querySelector('.prob')!.textContent = Math.round(scores[n]) + ''
    node.querySelector('.hits')!.textContent = String(t.readings.filter((r) => r.glyph === n).length)
  })
  const last = t.readings.at(-1)
  txt('age', last ? 'Age ' + left(s.t - last.at) : '')
  txt('glyph', last ? glyphs[last.glyph] + ' · ' + t.readings.length : 'No readings')
  put(
    'history',
    t.readings
      .slice()
      .reverse()
      .map(
        (r) =>
          `<div class="observation"><span>${time(r.at)}</span><span>${r.key === 'registry' ? 'Registry' : tasks[r.key].label}</span><span>${grades[r.key]}</span><span>${mark(r.glyph, 12)}${glyphs[r.glyph]}</span></div>`,
      )
      .join('') || '<div class="empty">No clues recorded</div>',
  )
}

export function orders(s: Frame, t: Track | undefined, sensors: boolean) {
  if (!t && !s.jobs.length) return
  txt('jobCount', s.jobs.length + ' active')
  const station = (key: Task | Piece) => {
    const data = key in tasks ? tasks[key as Task] : pieces[key as Piece]
    const job = s.jobs.find((j) => j.key === key)
    const seconds = data.time * (key === 'echo' && s.twists.includes('echo') ? 2 : 1)
    const hint = 'hint' in data ? data.hint : data.label
    const scope = job?.id == null ? 'All' : 'T-' + job.id
    const status = job
      ? `${scope} <small></small> ${i('x', 11)}`
      : 'count' in data && data.count
        ? s.stock[key as Piece] + ' left'
        : 'Idle'
    const busy = job ? 'busy' : ''
    return act(
      (job ? 'stop-' : sensors ? 'task-' : 'cover-') + key,
      `<span>${data.label}</span><span>${seconds || '—'}</span><span>${data.heat || '—'}</span><span>${data.exposure ? '+' + data.exposure : '—'}</span><span>${status}</span>`,
      job ? 'Cancel ' + data.label + ' on ' + scope : hint,
      'station ' + busy,
    )
  }
  const header =
    '<div class="station captions"><span>Station</span><span>Sec</span><span>MW</span><span title="Added exposure">Exp</span><span>State</span></div>'
  put('taskGrid', header + (Object.keys(sensors ? tasks : pieces) as (Task | Piece)[]).map(station).join(''))
  for (const button of el('taskGrid').querySelectorAll<HTMLButtonElement>('button:not(.busy)'))
    button.disabled = !t
  for (const job of s.jobs) {
    const counter = el('taskGrid').querySelector('[data-a=stop-' + job.key + '] small')
    if (counter) counter.textContent = job.due - s.t + 's'
  }
  put(
    'taskInfo',
    sensors
      ? act(
          'manager',
          'Sensor manager <b>' + (s.settings.manager ? 'On' : 'Off') + '</b>',
          'Toggle crew tasking',
          s.settings.manager ? 'enabled' : '',
        )
      : act(
          'doctrine',
          'Screen order <b>' + s.settings.doctrine + '</b>',
          'Switch between single and paired orders',
        ),
  )
  el('orders').classList.toggle('showDefence', !sensors)
  put(
    'stocks',
    (Object.keys(pieces) as Piece[])
      .filter((k) => pieces[k].count)
      .map((k) => `<div>${pieces[k].label} <b>${s.stock[k]}<small> / ${pieces[k].count}</small></b></div>`)
      .join(''),
  )
}
export function bar(s: Frame, playing: boolean, speed: number) {
  txt('timer', time(s.t))
  txt('status', playing ? 'RUNNING' : 'PAUSED')
  txt('rate', speed + '×')
  txt('watchName', '0' + (s.wave + 1) + ' / ' + E.watch[s.wave])
  txt('remaining', time(E.duration - s.t) + ' left')
  el('played').style.width = (s.t / E.duration) * 100 + '%'
  const btn = document.querySelector<HTMLButtonElement>('.play')!
  if (btn.dataset.play !== String(playing)) {
    btn.dataset.play = String(playing)
    btn.innerHTML = i(playing ? 'pause' : 'play', 16)
    btn.title = playing ? 'Pause watch (Space)' : 'Start watch (Space)'
    btn.setAttribute('aria-label', btn.title)
    el('status').classList.toggle('running', playing)
  }
  document
    .querySelectorAll<HTMLButtonElement>('#speeds button')
    .forEach((node) => node.classList.toggle('on', node.dataset.a === 'speed-' + speed))
  document.querySelector('.auto')!.classList.toggle('enabled', s.settings.watch)
  txt('watchMode', s.settings.watch ? 'On' : 'Off')
  txt('logStats', s.feed.length + ' entries')
  put(
    'latest',
    s.feed
      .slice(0, 8)
      .map(
        (entry) =>
          `<div><small>${time(entry.time)}</small><b>${entry.channel}</b><span>${entry.text}</span></div>`,
      )
      .join(''),
  )
}
