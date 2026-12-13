import type { Frame } from './sim/state.ts'
import { fields, defaults, scenario, type Scenario } from './sim/scenario.ts'
import { time } from './art.ts'
import { act, el, txt } from './ui.ts'
import { modules } from './sim/plant.ts'
import type { Command } from './sim/worker.ts'

const key = 'parcae/offline/1'
const presets: Record<string, Scenario> = {
  Standard: defaults,
  Refit: { ...defaults, propellant: 287, heat: 73, fault: 3, faultAt: 120 },
  Eclipse: { ...defaults, altitude: 3100, plant: 65, heat: 68, pitch: 14 },
  Belt: { ...defaults, debris: 5000, traffic: 32, roll: -15 },
}
const read = () => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const fieldList = Object.keys(fields) as (keyof Scenario)[]
const box = (k: string) => el('cfg-' + k) as HTMLInputElement
const button = (a: string, label: string, strong = false) => act(a, label, '', strong ? 'primary' : 'outline')
export function files(s: Frame, replay: number | null, count: number) {
  const max = replay ?? s.t
  return `<div id="files">
 <h3>${replay === null ? 'Watch' : 'Replay'} · ${time(s.t)} / ${count} orders</h3>
 <div class="buttons">${button('save', 'Save JSON', true)}${button('import', 'Load file')}${button('playback', 'Replay file')}${button('recover', 'Last save')}</div>
 <input id="watchFile" type="file" accept=".json,application/json" hidden>
 <div id="fileStatus" role="status">A JSON file contains the scenario and timed orders. Loading replaces the current watch.</div>
 <h3>Playback · through ${time(max)}</h3>
 <div class="buttons"><label>Start at <input id="seekAt" type="number" step="1" min="0" max="${max}" value="0" required> s</label>${button('seek', 'Replay')}${replay !== null && !s.end ? button('take', 'Take control', true) : ''}</div>
 <small>Replay opens paused. Take control to continue from the displayed second and discard later orders.</small>
 <h3>Scenario editor</h3>
 <div class="buttons">${Object.keys(presets)
   .map((k) => button('preset-' + k, k))
   .join('')}</div>
 <form id="scenario" class="fields">${fieldList
   .map((k) => {
     const [label, min, max] = fields[k]
     return (
       '<label>' +
       label +
       (k === 'fault'
         ? '<select id="cfg-fault">' +
           modules
             .map(
               (n, i) =>
                 '<option value="' +
                 i +
                 '" ' +
                 (s.config.fault === i ? 'selected' : '') +
                 '>' +
                 n +
                 '</option>',
             )
             .join('') +
           '</select>'
         : '<input id="cfg-' +
           k +
           '" type="number" min="' +
           min +
           '" max="' +
           max +
           '" required step="1" value="' +
           s.config[k] +
           '">') +
       '</label>'
     )
   })
   .join('')}</form>
 <div class="buttons">${button('newWatch', 'Replace with new watch', true)}</div></div>`
}
export function downloaded(json: string) {
  const a = document.createElement('a'),
    r = JSON.parse(json)
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  a.download = 'Parcae-' + r.config.seed + '-' + r.at + 's.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
  try {
    localStorage.setItem(key, json)
    if (el('fileStatus'))
      txt(
        'fileStatus',
        'Saved at ' + time(r.at) + '. A copy is also available under Last save in this browser.',
      )
  } catch {
    if (el('fileStatus'))
      txt('fileStatus', 'JSON download requested. Browser storage unavailable. Keep the file.')
  }
}
export function fileAction(k: string, v: string, send: (a: Command) => void) {
  const load = (text: string | null, replay = false) => {
    if (!text) {
      txt('fileStatus', 'No local save found. Choose a JSON file.')
      return
    }
    txt('fileStatus', 'Checking recording…')
    send({ type: 'restore', text, replay })
  }
  switch (k) {
    case 'preset':
      for (const field of fieldList) box(field).value = String(presets[v][field])
      break
    case 'newWatch': {
      if (!(el('scenario') as HTMLFormElement).reportValidity()) break
      send({ type: 'reset', config: scenario(Object.fromEntries(fieldList.map((f) => [f, +box(f).value]))) })
      break
    }
    case 'save':
      send({ type: 'save' })
      break
    case 'import':
    case 'playback': {
      const input = el('watchFile') as HTMLInputElement
      input.value = ''
      input.onchange = async () => {
        const file = input.files?.[0]
        if (!file) return
        if (file.size > 4000000) return txt('fileStatus', 'Watch files must be under 4 MB.')
        try {
          const text = await file.text()
          if (input.isConnected) load(text, k === 'playback')
        } catch {
          if (input.isConnected) txt('fileStatus', 'Cannot open that file.')
        }
      }
      input.click()
      break
    }
    case 'recover':
      load(read())
      break
    case 'seek': {
      const input = el('seekAt') as HTMLInputElement
      if (input.reportValidity()) send({ type: 'seek', at: +input.value })
      break
    }
    default:
      return false
  }
  return true
}
