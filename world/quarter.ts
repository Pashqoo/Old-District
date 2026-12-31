export const version = 4
export const limit = 34
export const road = 26
export const roadWidth = 10

export type Point = { x: number; z: number }
export type Rect = Point & { w: number; d: number }
export const spawns = [
  { x: 27.1, z: 8 },
  { x: 23.2, z: 7 },
  { x: 28.5, z: 9.5 },
  { x: 29.8, z: 10 },
  { x: 27.5, z: 11 },
  { x: 23.3, z: 10 },
  { x: 28.5, z: 12.5 },
  { x: 30, z: 12.5 },
]

const models = {
  vaz: { title: 'ВАЗ-2101', width: 1.64, length: 4.07, top: 16, acceleration: 4.6, wheelbase: 2.42 },
  zaz: { title: 'ЗАЗ-968', width: 1.57, length: 3.73, top: 13, acceleration: 3.8, wheelbase: 2.16 },
  zil: { title: 'ЗИЛ-130', width: 2.55, length: 6.68, top: 12, acceleration: 2.7, wheelbase: 3.8 },
  uaz: { title: 'УАЗ-452', width: 1.94, length: 4.44, top: 14, acceleration: 3.4, wheelbase: 2.3 },
}
function vehicle<Id extends string>(
  id: Id,
  model: keyof typeof models,
  x: number,
  z: number,
  yaw: number,
) {
  return { id, model, x, z, yaw, ...models[model] }
}
export const fleet = [
  vehicle('vaz', 'vaz', 29, 4, 0),
  vehicle('zaz', 'zaz', 22.8, -5, Math.PI),
  vehicle('zil', 'zil', -29.5, -11, Math.PI),
  vehicle('uaz', 'uaz', 22.35, -12, Math.PI),
  vehicle('taxi', 'vaz', -10, 29.5, -Math.PI / 2),
  vehicle('blue', 'zaz', 9, -30, Math.PI / 2),
  { ...vehicle('ambulance', 'uaz', 29.75, -24, Math.PI), title: 'Скорая помощь' },
  { ...vehicle('militia', 'vaz', 17.6, -29.72, -Math.PI / 2), title: 'Милиция' },
] as const
export type Model = (typeof fleet)[number]['id']

export const curb = road + roadWidth / 2
export const sidewalkHeight = 0.12
export function pavement(p: Point) {
  const edge = Math.max(Math.abs(p.x), Math.abs(p.z))
  return edge >= curb || edge <= road - roadWidth / 2
}
export function entrances(block: Rect) {
  const length = Math.max(block.w, block.d)
  const offsets: number[] = []
  for (let a = -length / 2 + 4; a < length / 2 - 1; a += 9.6) offsets.push(a)
  return offsets
}

export const blocks: Rect[] = [
  { x: -14, z: 0, w: 10, d: 34 },
  { x: 5, z: 14, w: 23, d: 9 },
  { x: 40, z: -5, w: 11, d: 46 },
  { x: 41, z: 25, w: 12, d: 10 },
  { x: -40, z: 0, w: 11, d: 57 },
  { x: -13, z: -40, w: 39, d: 11 },
  { x: 18, z: 40, w: 43, d: 11 },
  { x: -24, z: 40, w: 29, d: 11 },
  { x: 20, z: -59, w: 50, d: 11 },
  { x: 62, z: 0, w: 13, d: 68 },
]
export const market = { x: 24, z: -39, w: 20, d: 9 }
export const garages = Array.from({ length: 5 }, (_, i) => ({ x: -5 + i * 4, z: -15, w: 3.98, d: 6 }))
export const lawns: Rect[] = [
  { x: 0, z: 0, w: 14, d: 15 },
  { x: 15, z: -4, w: 9, d: 22 },
]
export const courtyard = {
  house: blocks[2],
  lawn: lawns[1],
  swings: { x: 13.05, z: -2.75, w: 1.88, d: 3.88 },
  sandpit: { x: 16.98, z: -3.67, w: 2.55, d: 2.55 },
  climbingFrame: { x: 14, z: -10.12, w: 2.78, d: 0.95 },
}
export const benches = [
  { x: 6, z: 4 },
  { x: 6, z: -5 },
  { x: 17.5, z: -8 },
  { x: 17.5, z: 3 },
]
export const lamps = [-16, 0, 16].flatMap((a) => [
  { x: 20, z: a },
  { x: -20, z: a },
  { x: a, z: 20 },
  { x: a, z: -20 },
])
export const trees = [
  [13, 5],
  [16, 1],
  [14, -7],
  [17, -13],
  [6, -10],
  [-6, -6],
  [-5, 4],
  [4, 6],
  [1, -5],
  [33, 12],
  [33.3, 1],
  [33, -10],
  [33, -18],
  [33, -30],
  [-33, 23],
  [-33, 6],
  [-33, -7],
  [-33, -22],
  [-14, 33],
  [5, 33],
  [23, 33],
  [-26, -33],
  [-8, -33],
  [8, -33],
  [12, -33],
  [33.3, 24],
  [-19, 18],
  [-18, -18],
  [18, 17],
  [12, 19],
  [-6, 18],
  [-8, -18],
].map(([x, z]) => ({ x, z }))
export const obstacles: Rect[] = [
  ...blocks,
  market,
  ...garages,
  courtyard.swings,
  courtyard.sandpit,
  courtyard.climbingFrame,
  ...benches.map((p) => ({ ...p, w: 0.65, d: 2.1 })),
  ...lamps.map((p) => ({ ...p, w: 0.24, d: 0.24 })),
  ...trees.map((p) => ({ ...p, w: 0.4, d: 0.4 })),
]

// Stop at the foot of the entrance steps, clear of the main walking lane.
function door(index: number, n: number) {
  const b = blocks[index],
    a = entrances(b)[n]
  if (a === undefined) throw Error('Missing entrance')
  return b.w > b.d
    ? { x: b.x + a, z: b.z - Math.sign(b.z) * (b.d / 2 + 1.85) }
    : { x: b.x - Math.sign(b.x) * (b.w / 2 + 1.85), z: b.z + a }
}
export const shop = { x: market.x, z: market.z + market.d / 2 + 1.25 }
export const households = [
  [door(2, 3), door(2, 1)],
  [door(2, 0), door(2, 4)],
  [door(5, 3), door(5, 1)],
  [door(4, 2), door(4, 0)],
  [door(6, 1), door(6, 3)],
  [door(4, 4), door(4, 3)],
]
export const trafficRoute: Point[] = [
  [25, -18],
  [24, -24],
  [19, -26],
  [0, -26],
  [-18, -26],
  [-24, -24],
  [-26, -18],
  [-26, -7],
  [-26, 4],
  [-26, 18],
  [-24, 24],
  [-18, 26],
  [18, 26],
  [24, 24],
  [25, 18],
  [25, 0],
].map(([x, z]) => ({ x, z }))

export type Commute = {
  vehicle: Model
  first: number
  stop: number
  parking: Point
  activity: 'shop' | 'visit'
}
export const commutes: Partial<Record<number, Commute>> = {
  4: { vehicle: 'blue', first: 3, stop: 3, parking: { x: trafficRoute[3].x, z: -29 }, activity: 'shop' },
  5: {
    vehicle: 'taxi',
    first: 12,
    stop: 8,
    parking: { x: -29, z: trafficRoute[8].z },
    activity: 'visit',
  },
}
