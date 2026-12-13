import { files } from './files.ts'
import { act, tool, legend } from './ui.ts'
import { power, dryMass, name, type Frame, type Track } from './sim/core.ts'
import { results } from './sim/watch.ts'
import { ids, grades, glyphs, pieces, tasks, kinds, rules, exercises as E, type Piece } from './sim/data.ts'
import { icon, mark, time, num, km, className } from './art.ts'

const btn = (key: string, body: string) => act(key, body, '', 'outline')
const strong = (key: string, body: string) => act(key, body, '', 'primary')
const row = (k: string, v: string) => '<div class="dataRow"><span>' + k + '</span><b>' + v + '</b></div>'
const block = (title: string, body: string) => '<h3>' + title + '</h3>' + body
const tabs = (...a: string[]) => '<div class="buttons">' + a.join('') + '</div>'
const settings = (s: Frame) => {
  const toggle = (
    k: 'standing' | 'watch' | 'manager' | 'autoId' | 'discount',
    label: string,
    desc: string,
  ) => {
    const blocked = k === 'standing' && (s.posture === 'EMCON' || s.locked)
    return `<label class="option"><span>${label}<small>${blocked ? 'Unavailable in EMCON or during thermal lock.' : desc}</small></span><input type="checkbox" data-setting="${k}" ${s.settings[k] ? 'checked' : ''} ${blocked ? 'disabled' : ''}></label>`
  }
  const slider = (k: 'trust' | 'threshold', label: string, min: number) => `
 <label class="option"><span>${label}</span><input type="range" data-setting="${k}" min="${min}" max="100" step="5" value="${s.settings[k]}"><output>${s.settings[k]}%</output></label>`
  return (
    toggle('watch', 'Auto-watch', 'Commits reserves to hostile IDs at the review bell.') +
    toggle(
      'standing',
      'Standing wards',
      'Cover hostile marks continuously. Adds 68 MW until cancelled or overheated.',
    ) +
    toggle('manager', 'Sensor manager', 'The crew gathers clues on unattended cards.') +
    toggle('autoId', 'Automatic ID', 'Give unmarked tracks the leading ID above the threshold.') +
    slider('threshold', 'Auto-ID threshold', 50) +
    slider('trust', 'Registry trust', 0) +
    toggle('discount', 'Discount repeated clues', 'Reduce the weight of successive copies of a clue.') +
    block('Playback speed', tabs(...E.speeds.map((v) => btn('rate-' + v, v + '×')))) +
    tabs(btn('restart', 'Restart'), btn('stress', '220-track trial'), strong('close', 'Done'))
  )
}
function report(s: Frame) {
  const { all, value, correct, cleared } = results(s)
  const title = s.breaches ? 'Rules of engagement breached' : s.end
  return `<div class="result">${icon(s.breaches || !s.hull ? 'alert' : 'shield', 26)}
 <div><b>${title}</b><small>${time(s.t)} elapsed · HMS Parcae</small></div><strong>${num(value)} <small>PTS</small></strong></div>
 <div class="stats">${[
   ['Hull', s.hull + '%'],
   ['Hull hits', s.hits],
   ['Correct IDs', correct + ' / ' + all.length],
   ['Cleared', cleared],
   ['Wasted', s.wastes],
   ['Civil breaches', s.breaches],
 ]
   .map(([k, v]) => '<div>' + k + '<b>' + v + '</b></div>')
   .join('')}</div>
 ${tabs(btn('files', 'Save / replay'), strong('again', icon('reset') + 'Stand another watch'))}
 ${block('Intelligence', s.twists.length ? s.twists.map((k) => rules[k]).join(' · ') : 'No changes reported.')}
 ${block(
   'Heat by station',
   Object.entries(s.spent)
     .map(([k, v]) => row(k, (v / 1000).toFixed(2) + ' GJ'))
     .join('') + row('Peak stored', (s.highWater / 1000).toFixed(1) + ' GJ'),
 )}
 ${block('Scoring', 'Hull × 10, correct ID +100, cleared threat +60, wasted order −35, civil breach −25,000.')}
 <h3>Complete track record</h3>
 <div class="records"><table><thead><tr><th>Track</th><th>True card</th><th>Final ID</th><th>Order</th><th>Outcome</th></tr></thead>
 <tbody>${all
   .sort((a, b) => a.id - b.id)
   .map((t) => {
     const k = kinds[s.truth![t.id]]
     return (
       '<tr><td>' +
       name(t) +
       '</td><td>' +
       mark(k.trueId, 13) +
       k.name +
       '</td><td>' +
       mark(t.assigned, 13) +
       (ids[t.assigned] ?? 'Unknown') +
       '</td><td>' +
       (pieces[t.cover as Piece]?.label || '—') +
       '</td><td>' +
       (t.outcome || 'Open') +
       '</td></tr>'
     )
   })
   .join('')}</tbody></table></div>`
}
function brief() {
  return `<div class="mission"><span>ROYAL NAVY &nbsp; / &nbsp; 12 JUL 2223</span><h2>Operation Janus</h2>
 You have the watch aboard HMS Parcae, C72. Bring her through four waves in three hours. Keep civil traffic safe. A single civil breach outweighs every point available.</div>
 ${block(
   'Your first minute',
   `<ol><li>Select a track. Compare its four possible identities and request a clue under <b>Sensors</b>. Press <b>Play</b> to run the clock. Pause whenever you need to think.</li>
 <li>Click a classification to assign your ID. A manual mark stays until you release it. A cluster opens into new cards after a Profile or with time.</li>
 <li>Use <b>Defence</b> to spend a game piece on a track. A shield marks cover. Auto-watch spends reserves on hostile IDs with 80 seconds left. The crew can be fooled.</li>
 <li>Watch the heat sink. At 100% powered jobs stop until the sink drops below 70%. Sprint spends propellant to cool quickly. Open Systems for the emergency vent.</li></ol>`,
 )}
 <div class="key">${legend}</div>
 ${block('Reading the register', 'N counts clues. The four bars in WRDC show the score for each possible identity in the order below. Max% is the largest score, even if the assigned ID differs. A dash means unassigned. GR marks a cluster. Select a column heading to sort or a total to filter the list.')}
 ${block('Reading the evidence', 'Read the newest clue first. Each glyph supports a class. The grade describes the cost to imitate it. Decoys can carry false signatures and registry stamps can lie. A Deep scan reveals the true seal.')}
 <div class="bandsKey">${glyphs.map((g, n) => '<div>' + mark(n, 16) + g + ' → ' + ids[n] + '</div>').join('')}</div>
 ${block('Controls', 'Drag to orbit in 3D or pan in Plan. Shift-drag or use two fingers to pan in 3D. Scroll or pinch to zoom. Tap a symbol in either plot. The lower strip shows bearing across and elevation up. A dashed line extending past a symbol marks a missing range.')}
 <p><kbd>Space</kbd> Clock &nbsp; <kbd>← →</kbd> Select &nbsp; <kbd>Shift + arrows</kbd> Orbit &nbsp; <kbd>1–4</kbd> Assign ID &nbsp; <kbd>0</kbd> Re-centre &nbsp; <kbd>I</kbd> Ship &nbsp; <kbd>L</kbd> Log</p>
 ${tabs(btn('close', 'Return to plot'), strong('begin', icon('play') + 'Start clock'))}`
}
function systems(s: Frame) {
  const d = power(s)
  return (
    '<p>Traces show 30 minutes at 30-second intervals plus the current reading. Each line spans its own printed low and high. Drive baselines exclude station loads.</p>' +
    row('Posture', s.posture) +
    row('Retained mass', num(s.mass / 1000) + ' t') +
    row('Propellant remaining', num((s.mass - dryMass(s)) / 1000) + ' t') +
    row('Drive acceleration', d.gravity.toFixed(4) + ' g') +
    row('Radiator deployment', Math.round(s.plant.wings * 100) + '%') +
    row('Exposure', Math.round(s.exposure) + ' / 100') +
    block(
      'Thermal balance',
      row('Hotel + station demand', d.draw.toFixed(1) + ' MW') +
        row('Coolant to jacket', s.plant.exchange.toFixed(1) + ' MW') +
        row('Heat pump lift', s.plant.lift.toFixed(1) + ' MW') +
        row('Propellant cooling', d.cooling.toFixed(1) + ' MW') +
        row('Jacket rate', (d.net > 0 ? '+' : '') + d.net.toFixed(2) + ' MW') +
        row('Sink', (s.heat / 1000).toFixed(1) + ' / 150 GJ'),
    ) +
    '<p>The radiator schedule follows posture unless overridden in Plant. Sprint trades mass for cooling. EMCON coasts and restricts active tasks. Exposure records how conspicuous the watch has become.</p>' +
    tabs(
      s.litres ? btn('vent', 'Vent sink') : 'Water spent',
      btn('inspect', 'Inspect ship'),
      strong('close', 'Return'),
    )
  )
}
function readings(s: Frame, t?: Track) {
  if (!t) return 'No track selected.'
  const data = t.readings
    .map((r) =>
      row(
        time(r.at) + ' · ' + (r.key === 'registry' ? 'Registry' : tasks[r.key].label) + ' / ' + grades[r.key],
        mark(r.glyph, 14) + glyphs[r.glyph] + ' · ' + ids[r.glyph],
      ),
    )
    .join('')
  return (
    row('Range', km(t.range)) +
    row('Time left on card', time(t.due - s.t)) +
    row('Assigned ID', (className[t.assigned] || 'Unknown') + (t.manual ? ' · manual' : '')) +
    row('Cover', pieces[t.cover as Piece]?.label || 'None') +
    block(
      'Clues in order · cost to imitate',
      data || 'No clues recorded. Weights reflect the initial estimate.',
    ) +
    (t.grade >= 0 ? '<p>Verified seal · ' + ids[t.grade] + '</p>' : '') +
    block(
      'Available stations',
      Object.values(tasks)
        .map(
          (item) =>
            row(item.label, item.time + ' s · ' + item.heat + ' MW · ' + item.tier) +
            '<small>' +
            item.hint +
            '</small>',
        )
        .join(''),
    ) +
    tabs(btn('brief', 'Read the key'), strong('close', 'Return'))
  )
}
export function panel(
  page: string,
  s: Frame,
  t: Track | undefined,
  last: string,
  replay: number | null,
  count: number,
) {
  let title = '',
    body = ''
  switch (page) {
    case 'files':
      title = 'Watch files'
      body = files(s, replay, count)
      break
    case 'brief':
      title = 'Watch briefing'
      body = brief()
      break
    case 'settings':
      title = 'Watch settings'
      body = settings(s)
      break
    case 'systems':
      title = 'Ship systems'
      body = systems(s)
      break
    case 'log':
      title = 'Event log'
      body = s.feed
        .map(
          (e) =>
            '<div class="entry"><small>' +
            time(e.time) +
            '</small><b>' +
            e.channel +
            '</b><span>' +
            e.text +
            '</span></div>',
        )
        .join('')
      break
    case 'readings':
      title = 'Evidence / ' + (t ? name(t) : '—')
      body = readings(s, t)
      break
    case 'menu':
      title = 'Watch controls'
      body =
        '<div class="menu">' +
        [
          ['brief', 'book', 'Briefing'],
          ['log', 'log', 'Event log'],
          ['files', 'book', 'Files and scenario editor'],
          ['settings', 'tune', 'Settings and speed'],
          ['systems', 'gauge', 'Ship systems'],
          ['restart', 'reset', 'Restart scenario'],
          ['finish', 'flag', 'End watch and debrief'],
        ]
          .map(([k, s, v]) => act(k, icon(s) + v + icon('right')))
          .join('') +
        '</div>'
      break
    case 'restart':
      title = 'Restart watch?'
      body =
        'Discard this watch and return to the opening picture.' +
        tabs(btn('close', 'Cancel'), strong('again', 'Restart'))
      break
    case 'finish':
      title = 'End this watch?'
      body =
        'Reveal the exercise record and score the picture so far. Open cards will be listed in the debrief.' +
        tabs(btn('close', 'Cancel'), strong('finishNow', 'End watch'))
      break
    case 'vent':
      title = 'Vent the heat sink?'
      body =
        'Spend the 90 t emergency reserve to clear stored heat. The plume adds 42 exposure. This is an abstract emergency action.' +
        tabs(btn('close', 'Cancel'), strong('ventNow', 'Vent sink'))
      break
    case 'stress':
      title = 'Start the 220-track trial?'
      body =
        'This replaces your watch with a crowded plot for performance testing. The extra cards stay until the end.' +
        tabs(btn('close', 'Cancel'), strong('exercise', 'Start trial'))
      break
    case 'debrief':
      title = 'Watch debrief'
      body = report(s)
      break
    default: {
      const k = page.split('-')[1] as Piece,
        p = pieces[k]
      if (!p || !t) return ''
      title = p.label + ' / ' + name(t)
      const desc: Record<Piece, string> = {
        screen:
          'Spend ' +
          (s.settings.doctrine === 'Pair' ? 'two screen tokens for paired cover.' : 'one screen token.'),
        wing: 'Spend three drone counters for paired cover.',
        wardA: 'Use the first reusable ward slot.',
        wardB: 'Use the second reusable ward slot.',
        focus: 'Shares its slot with Deep scan. Covers a twin card.',
        ghost: 'A ghost covers a single raider card only.',
        hulk: 'Scarce reserve that also covers a twin card.',
        reserve: 'Opens in the last four simulated minutes of a card.',
      }
      body =
        row('Current ID', className[t.assigned] || 'Unknown') +
        row('Time left', time(t.due - s.t)) +
        row('Cost', p.count ? s.stock[k] + ' remaining' : p.time + ' s · ' + p.heat + ' MW') +
        '<p>' +
        desc[k] +
        '</p><p class="caution">A commitment to a civil track is a breach of the rules of engagement.</p>' +
        tabs(btn('close', 'Cancel'), strong('commit-' + k + '-' + t.id, 'Commit ' + p.label))
    }
  }
  return (
    '<div class="dialogHead">' +
    (last && page !== 'debrief' ? tool('back', 'left', 'Back') : '') +
    '<h2>' +
    title +
    '</h2>' +
    (page === 'debrief' ? '' : tool('close', 'x', 'Close')) +
    '</div><div class="dialogBody">' +
    body +
    '</div>'
  )
}
