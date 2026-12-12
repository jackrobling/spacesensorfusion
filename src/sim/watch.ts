import { exercises as E, rules, kinds, pieces, type Twist, type Piece } from './data.ts'
import { confidence, name, note, probabilities, leader, type Sim, type Frame, type Track } from './state.ts'

const numberNeeded = (s: Sim, key: Piece) => {
  if (key === 'screen' && s.settings.doctrine === 'Pair') return 2
  if (key === 'wing') return E.wingSize
  return 1
}
export function cover(s: Sim, t: Track, key: Piece, auto = false) {
  const p = pieces[key]
  if (s.settings.standing && key.startsWith('ward')) return 'Standing wards are assigned to the crew.'
  if (t.group) return 'Resolve the cluster before committing.'
  if (t.cover || s.jobs.some((j) => j.id === t.id && j.key in pieces)) return 'A defence is already assigned.'
  if (s.locked && p.time) return 'Thermal lock. Powered stations unavailable.'
  if (s.posture === 'EMCON' && p.exposure) return 'EMCON holds powered stations.'
  if (p.time && s.jobs.some((j) => j.key === key || (key === 'focus' && j.key === 'deep')))
    return 'Station busy.'
  const amount = numberNeeded(s, key)
  if (p.count && s.stock[key] < amount) return 'Insufficient reserve.'
  if (key === 'reserve' && t.due - s.t > E.preparation)
    return 'Last line opens in the final four minutes of a card.'
  if (p.time) {
    if (t.due <= s.t + p.time) return 'Insufficient time on this card.'
    s.jobs.push({ key, id: t.id, start: s.t, due: s.t + p.time, crew: false })
    s.exposure = Math.min(E.maxExposure, s.exposure + p.exposure)
    if (key.startsWith('ward')) s.pressure.ward++
  } else {
    s.stock[key] -= amount
    t.cover = key
  }
  t.counted = amount > 1
  note(s, auto ? 'Watch' : 'Officer', p.label + ' assigned to ' + name(t) + '.')
  return ''
}
export function resolve(s: Sim, t: Track) {
  const kind = kinds[s.truth[t.id]]
  if (t.cover) {
    const use = Number(t.cover === 'screen' && t.counted) + 1
    s.shots += use
    if (kind.trueId === 3) {
      ++s.breaches
      t.outcome = 'Civil breach'
      note(s, 'Bridge', 'Rules of engagement breached on ' + name(t) + '.')
      return
    }
    if (kind.trueId === 2) {
      s.wastes += use
      s.pressure.profile++
      t.outcome = 'Wasted'
      return
    }
    const twin = s.truth[t.id] === 'double' && s.twists.includes('ward')
    const thin = t.cover === 'ghost' && kind.trueId === 0
    if (!thin && (!twin || t.counted || t.cover === 'focus' || t.cover === 'hulk')) {
      t.outcome = 'Cleared'
      return
    }
  }
  t.outcome = 'Passed'
  if (kind.trueId < 2) {
    s.hull = Math.max(0, s.hull - E.baseHit)
    ++s.hits
    t.outcome = 'Hull hit'
    note(s, 'Damage', name(t) + ' through the watch. Hull at ' + s.hull + '%.')
  }
}
// The exercise changes the printed cards after visible actions or costly misses.
const intelligence: Record<Twist, string> = {
  echo: 'Borrowed seals. Echo clues are unreliable this watch.',
  deep: 'Crowded sky. Pickets report larger groups.',
  pulse: 'Faded ink. Pulse cards no longer match the key.',
  profile: 'False twins. Profile cards have changed.',
  late: 'Long night. More contacts lack a range.',
  ward: 'Mirror court. Twin cards now need paired cover.',
}
export function adapt(s: Sim) {
  s.pressure.late += s.exposure > E.bright ? 2 : 1
  for (const k of Object.keys(rules) as Twist[]) {
    if (s.twists.includes(k)) continue
    const limit = k === 'late' || k === 'profile' ? 2 : 1
    if (s.pressure[k] >= limit) {
      s.twists.push(k)
      note(s, 'Intelligence', intelligence[k])
    }
  }
}
export function guard(s: Sim) {
  if (s.settings.standing && s.t >= s.nextWard) {
    const available = s.tracks.filter(
      (t) =>
        !t.cover &&
        !t.group &&
        t.assigned >= 0 &&
        t.assigned < 2 &&
        !s.jobs.some((j) => j.id === t.id && j.key in pieces),
    )
    if (available.length) {
      const t = available[0]
      t.cover = 'wardA'
      s.nextWard = s.t + E.reviewInterval
      note(s, 'Watch', 'Standing wards cover ' + name(t) + '.')
    }
  }
  for (const t of s.tracks) {
    const remaining = t.due - s.t
    if (remaining > E.preparation) continue
    // Every card has a printed, potentially misleading face. The ordinary
    // crew trusts it at the review bell. Deep seals and manual marks persist.
    if (remaining === E.preparation && !t.manual && t.grade < 0 && s.settings.manager) {
      const face = kinds[s.truth[t.id]].card
      t.scores[face] = Math.max(t.scores[face], E.crewBias * t.scores.reduce((a, b) => a + b, 0))
      t.scores = probabilities(t)
      if (s.settings.autoId) t.assigned = confidence(t) >= s.settings.threshold ? leader(t) : -1
    }
    if (remaining <= E.autoPeriod && s.settings.watch && !t.cover && t.assigned >= 0 && t.assigned < 2) {
      const key =
        s.stock.screen >= (s.settings.doctrine === 'Pair' ? 2 : 1)
          ? 'screen'
          : s.stock.wing >= E.wingSize
            ? 'wing'
            : 'reserve'
      cover(s, t, key, true)
    }
  }
}
export function results(s: Frame) {
  const all = [...s.archive, ...s.tracks]
  const correct = all.filter((t) => s.truth && t.assigned === kinds[s.truth[t.id]].trueId).length
  const cleared = all.filter((t) => t.outcome === 'Cleared').length
  const score = E.scoring
  const value =
    s.hull * score.hull +
    correct * score.correct +
    cleared * score.cleared -
    s.wastes * score.waste -
    s.breaches * score.breach
  return { all, correct, cleared, value }
}
