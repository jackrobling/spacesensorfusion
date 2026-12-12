/** SI constants, ship specification and the editable exercise deck. */
export const physical = {
  g: 9.80665,
  c: 299792458,
  sigma: 5.670374419e-8,
  flux: 1361,
  ice: 334000,
  water: 4186,
  warming: 27,
  frozen: 0.5,
  hydrogen: 3961850, // J/kg, normal H2 from 20 to 300 K, at 0.1 MPa
  jacket: 536000,
  sink: 150000, // kg and MJ (rounded service capacity)
  mass: 2018000,
  dry: 1550000,
  jet: 22e9,
  ventMass: 90000,
  lift: 15,
  hot: 700,
  cold: 350,
  efficiency: 0.5,
}
export const postures = {
  Combat: { isp: 5000, power: 0.5, wings: 0.5, load: 24, exposure: 0.012 },
  Cruise: { isp: 20000, power: 1, wings: 1, load: 8, exposure: 0.008 },
  Sprint: { isp: 1200, power: 1, wings: 1, load: 48, exposure: 0.085 },
  EMCON: { isp: 0, power: 0, wings: 0.15, load: 4, exposure: -0.08 },
}
export type Posture = keyof typeof postures
export const ids = ['Warship', 'Raider', 'Decoy', 'Civil'] as const
export type ClassId = (typeof ids)[number]
export const glyphs = ['Crown', 'Spire', 'Veil', 'Chord'] as const
export const exercises = {
  seed: 22230712,
  tick: 1,
  duration: 10800,
  waveInterval: 2700,
  waves: 4,
  speeds: [1, 10, 30, 60, 120, 300],
  speed: 60,
  decision: 1830,
  spacing: 62,
  split: 425,
  preparation: 240,
  autoPeriod: 80,
  scanEvery: 95,
  initialHeat: 0.28,
  exposure: 12,
  coolExposure: 0.025,
  maxLog: 400,
  safeTemperature: 0.7,
  baseHit: 13,
  maxHull: 100,
  maxExposure: 100,
  coolingDuration: 36,
  ventLamp: 42,
  bright: 75,
  maxContacts: 220,
  sector: 300000,
  rangeFloor: 0.08,
  crewBias: 5,
  sealBias: 5,
  uncertainty: 0.3,
  splitOffset: 35,
  reviewInterval: 175,
  crewLead: 400,
  wingSize: 3,
  scoring: { hull: 10, correct: 100, waste: 35, breach: 25000, cleared: 60 },
  watch: ['First contact', 'The procession', 'False dawn', 'Last light'],
  defaults: {
    manager: true,
    autoId: true,
    watch: true,
    standing: false,
    threshold: 80,
    discount: true,
    trust: 50,
    doctrine: 'Single' as 'Single' | 'Pair',
  },
}
export const tasks = {
  spectrum: {
    label: 'Spectrum',
    symbol: 'activity',
    time: 42,
    cost: 1.6,
    heat: 8,
    exposure: 0,
    tier: 'Low',
    hint: 'Read a new glyph from the spectrum.',
  },
  profile: {
    label: 'Profile',
    symbol: 'scan',
    time: 65,
    cost: 2,
    heat: 14,
    exposure: 0,
    tier: 'Medium',
    hint: 'Resolve a group or fill in a missing range.',
  },
  echo: {
    label: 'Echo tag',
    symbol: 'fingerprint',
    time: 85,
    cost: 2.7,
    heat: 19,
    exposure: 4,
    tier: 'Medium',
    hint: 'Ask for a second signature. Adds 4 exposure.',
  },
  deep: {
    label: 'Deep scan',
    symbol: 'aperture',
    time: 150,
    cost: 9,
    heat: 40,
    exposure: 8,
    tier: 'High',
    hint: 'Reveal the seal. Shares a slot with Focus.',
  },
  pulse: {
    label: 'Wide pulse',
    symbol: 'radio',
    time: 110,
    cost: 1.3,
    heat: 28,
    exposure: 12,
    tier: 'Low',
    hint: 'One clue across the whole plot. Adds 12 exposure.',
  },
}
export type Task = keyof typeof tasks
export type Clue = Task | 'registry'
export const ratings = { registry: 1.4, spectrum: 1.6, profile: 2, echo: 2.7, deep: 9, pulse: 1.3 }
export const grades = {
  registry: 'Low',
  spectrum: 'Low',
  profile: 'Medium',
  echo: 'Medium',
  deep: 'High',
  pulse: 'Low',
}
export const pieces = {
  screen: { label: 'Screen', symbol: 'shield', count: 24, heat: 0, time: 0, exposure: 0 },
  wing: { label: 'Drone wing', symbol: 'boxes', count: 48, heat: 0, time: 0, exposure: 0 },
  wardA: { label: 'Ward A', symbol: 'sun', count: 0, heat: 34, time: 125, exposure: 5 },
  wardB: { label: 'Ward B', symbol: 'sun', count: 0, heat: 34, time: 125, exposure: 5 },
  focus: { label: 'Focus', symbol: 'aperture', count: 0, heat: 25, time: 155, exposure: 3 },
  ghost: { label: 'Ghost', symbol: 'ghost', count: 24, heat: 0, time: 0, exposure: 0 },
  hulk: { label: 'Hulk', symbol: 'hexagon', count: 4, heat: 0, time: 0, exposure: 0 },
  reserve: { label: 'Last line', symbol: 'life', count: 8, heat: 0, time: 0, exposure: 0 },
}
export type Piece = keyof typeof pieces
export const kinds = {
  cruiser: { trueId: 0, name: 'Heavy cruiser', card: 0 },
  pilgrim: { trueId: 0, name: 'Pilgrim cruiser', card: 0 },
  spear: { trueId: 1, name: 'Raider', card: 1 },
  double: { trueId: 1, name: 'Twin raider', card: 1 },
  mask: { trueId: 1, name: 'Masked raider', card: 2 },
  lantern: { trueId: 2, name: 'Lantern', card: 2 },
  mimic: { trueId: 2, name: 'Mirror', card: 1 },
  shade: { trueId: 2, name: 'Hollow crown', card: 0 },
  sail: { trueId: 2, name: 'Kite', card: 2 },
  liner: { trueId: 3, name: 'Civil liner', card: 3 },
  courier: { trueId: 3, name: 'Civil courier', card: 3 },
}
export type Kind = keyof typeof kinds
// Plot directions are authored for composition. Arrival times are scenario beats.
export type Card = [Kind, number, number, number, number[], number?]
export const opening: Card[] = [
  ['spear', 42860, 39, 31, [13, 48, 30, 9]],
  ['cruiser', 58420, 319, 23, [86, 7, 4, 3], 0],
  ['lantern', 31400, 260, 10, [8, 21, 59, 12]],
  ['liner', 48210, 207, -6, [4, 3, 4, 89], 3],
  ['mimic', 38500, 82, 9, [9, 62, 21, 8]],
  ['sail', 24580, 135, -10, [3, 9, 84, 4], 2],
  ['pilgrim', 62050, 346, 32, [39, 19, 10, 32]],
  ['courier', 52640, 280, 22, [2, 4, 3, 91], 3],
  ['double', 17760, 238, 2, [5, 85, 9, 1], 1],
  ['shade', 0, 115, 3, [53, 21, 20, 6]],
]
export const follow: Kind[] = [
  'spear',
  'mimic',
  'pilgrim',
  'liner',
  'shade',
  'double',
  'lantern',
  'cruiser',
  'mimic',
  'sail',
  'courier',
  'spear',
]
export const rules = {
  deep: 'Crowded sky',
  echo: 'Borrowed seals',
  pulse: 'Faded ink',
  profile: 'False twins',
  ward: 'Mirror court',
  late: 'Long night',
} as const
export type Twist = keyof typeof rules
