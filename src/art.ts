import {
  Activity,
  Aperture,
  BookOpen,
  Boxes,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Clock3,
  Crosshair,
  Filter,
  Flag,
  FingerprintPattern,
  Focus,
  Ghost,
  Hexagon,
  History,
  Info,
  Layers,
  LifeBuoy,
  ListFilter,
  LocateFixed,
  Maximize,
  Minus,
  Mouse,
  Orbit,
  Pause,
  Play,
  Plus,
  Radio,
  Radar,
  RotateCcw,
  Scan,
  Settings,
  Settings2,
  Shield,
  Ship,
  SlidersHorizontal,
  Sun,
  Thermometer,
  Volume2,
  VolumeX,
  X,
  Check,
  ChevronUp,
  Target,
  Box,
  ArrowRight,
  MousePointer2,
  Compass,
  Waves,
  Lock,
  Eye,
  CircleHelp,
  PanelLeft,
  PanelRight,
  Gauge,
  CircleDot,
  Flame,
  Disc,
  Cpu,
  Zap,
  AlarmClock,
  ChartNoAxesCombined,
  ClipboardList,
  TriangleAlert,
  Satellite,
  CirclePause,
  ChartSpline,
  ChartColumn,
  BookText,
  Timer,
  Search,
} from 'lucide'

const symbols: Record<string, typeof Activity> = {
  activity: Activity,
  aperture: Aperture,
  book: BookOpen,
  boxes: Boxes,
  down: ChevronDown,
  left: ChevronLeft,
  right: ChevronRight,
  forward: ChevronsRight,
  clock: Clock3,
  cross: Crosshair,
  filter: Filter,
  flag: Flag,
  fingerprint: FingerprintPattern,
  focus: Focus,
  ghost: Ghost,
  hexagon: Hexagon,
  history: History,
  info: Info,
  layers: Layers,
  life: LifeBuoy,
  sort: ListFilter,
  centre: LocateFixed,
  max: Maximize,
  minus: Minus,
  mouse: Mouse,
  orbit: Orbit,
  pause: Pause,
  play: Play,
  plus: Plus,
  radio: Radio,
  radar: Radar,
  reset: RotateCcw,
  scan: Scan,
  settings: Settings,
  settings2: Settings2,
  shield: Shield,
  ship: Ship,
  tune: SlidersHorizontal,
  sun: Sun,
  temp: Thermometer,
  sound: Volume2,
  mute: VolumeX,
  x: X,
  check: Check,
  up: ChevronUp,
  target: Target,
  box: Box,
  arrow: ArrowRight,
  pointer: MousePointer2,
  compass: Compass,
  waves: Waves,
  lock: Lock,
  eye: Eye,
  help: CircleHelp,
  panelL: PanelLeft,
  panelR: PanelRight,
  gauge: Gauge,
  dot: CircleDot,
  flame: Flame,
  disc: Disc,
  cpu: Cpu,
  zap: Zap,
  alarm: AlarmClock,
  chart: ChartNoAxesCombined,
  log: ClipboardList,
  alert: TriangleAlert,
  satellite: Satellite,
  hold: CirclePause,
  curve: ChartSpline,
  bars: ChartColumn,
  read: BookText,
  timer: Timer,
  search: Search,
}
export function icon(key: string, size = 16) {
  const tags = symbols[key]
    .map(
      ([tag, parts]) =>
        '<' +
        tag +
        ' ' +
        Object.entries(parts)
          .map(([k, v]) => k + '="' + v + '"')
          .join(' ') +
        '/>',
    )
    .join('')
  return (
    '<svg aria-hidden="true" class="icon" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="' +
    (['play', 'pause'].includes(key) ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
    tags +
    '</svg>'
  )
}
export const badge =
  '<svg viewBox="0 0 46 46" class="crest" aria-hidden="true" fill="none"><g stroke="currentColor" stroke-width="1.8"><circle cx="23" cy="23" r="17" stroke-dasharray="23 4"/><ellipse rx="23" ry="7" cx="23" cy="23" transform="rotate(-38 23 23)" stroke-width="1.3"/></g><path d="M23 1 29 32 23 27 17 32Z" fill="currentColor"/><path d="M23 31 25 35 23 45 21 35Z" fill="currentColor"/><circle cx="36" cy="9" r="2.6" fill="white"/></svg>'
export const colours = ['#ff6767', '#ff6767', '#ffa44c', '#59e4ae', '#55afff', '#ffda64']
export const className = ['Warship', 'Raider', 'Decoy', 'Civil', 'Friendly', 'Unknown']
export const role = (index: number) => (index < 0 ? 5 : index)
export const colour = (index: number) => colours[role(index)]
// The same silhouettes are used in the atlas, the track list and the key.
const paths = [
  'M12 1 23 12 12 23 1 12Z M7 12H17 M12 7V17',
  'M12 1 23 12 12 23 1 12Z M8 14 12 9 16 14',
  'M12 2 22 12 12 22 2 12Z M12 9 15 12 12 15 9 12Z',
  'M3 3H21V21H3Z M8 12H16',
  'M2 20V11Q2 3 12 3T22 11V20Z M8 12H16 M12 8V16',
  'M12 2Q18 2 18 6Q22 6 22 12T18 18Q18 22 12 22T6 18Q2 18 2 12T6 6Q6 2 12 2Z M11 12H13',
]
export function mark(n: number, size = 19) {
  return (
    '<svg class="mark" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" style="color:' +
    colour(n) +
    '" aria-hidden="true"><path d="' +
    paths[role(n)] +
    '" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="currentColor" fill-opacity="0.095"/></svg>'
  )
}
export function atlas() {
  const sheet = document.createElement('canvas')
  sheet.width = 6 * 96
  sheet.height = 96
  const c = sheet.getContext('2d')!
  for (let i = 0; i < paths.length; i++) {
    c.save()
    c.translate(i * 96 + 24, 24)
    c.scale(2, 2)
    c.shadowBlur = 13
    c.shadowColor = colours[i]
    c.fillStyle = '#06121e'
    const p = new Path2D(paths[i])
    c.fill(p)
    c.lineWidth = 2
    c.lineJoin = c.lineCap = 'round'
    c.strokeStyle = colours[i]
    c.stroke(p)
    c.shadowBlur = 0
    c.fillStyle = colours[i] + '26'
    c.fill(p)
    c.stroke(p)
    c.restore()
  }
  return sheet
}
export const time = (s: number) =>
  [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.floor(s) % 60]
    .map((v) => String(v).padStart(2, '0'))
    .join(':')
export const num = (n: number) => Math.round(n).toLocaleString('en-GB')
export const km = (n: number) => (n ? num(n) + ' km' : 'Bearing only')
