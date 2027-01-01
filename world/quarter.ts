import { route, streetObstacles, workshop } from './places.ts'
export const version = 9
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
  audi: { title: 'Audi 80 B3', width: 1.94, length: 4.41, top: 18, acceleration: 4.8, wheelbase: 2.546 },
  bmw: { title: 'BMW E34', width: 1.89, length: 4.75, top: 21, acceleration: 5.4, wheelbase: 2.78 },
  izh: { title: 'ИЖ Юпитер-5', width: 1.58, length: 2.21, top: 14, acceleration: 4.1, wheelbase: 1.46 },
  gazelle: { title: 'Газель № 7', width: 2, length: 5.5, top: 10, acceleration: 3.6, wheelbase: 2.93 },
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
export const curb = road + roadWidth / 2
const bayDepth = 5.6
export const parking = {
  approach: 13,
  left: 16,
  right: 28,
  width: 3,
  depth: bayDepth,
  center: curb + bayDepth / 2,
}
export const northEdge = limit + parking.depth
export const launcher = { x: 19.45, z: -1.85, w: 0.87, d: 0.87 }
export const salvo = { charges: 5, interval: 1.28, flight: 1.35, fade: 2.55 }
export const showDuration = (salvo.charges - 1) * salvo.interval + salvo.flight + salvo.fade
export const fleet = [
  vehicle('bus', 'gazelle', route[0].x, route[0].z, Math.PI / 2),
  vehicle('vaz', 'vaz', 29, 4, 0),
  vehicle('zaz', 'zaz', 22.8, -5, Math.PI),
  vehicle('zil', 'zil', -29.5, -11, Math.PI),
  vehicle('uaz', 'uaz', 22.35, -12, Math.PI),
  vehicle('taxi', 'vaz', -10, 29.5, -Math.PI / 2),
  vehicle('audi', 'audi', -29.92, 14.9, Math.PI),
  vehicle('bmw', 'bmw', 29.98, 15.05, 0),
  vehicle('izh', 'izh', 5.5, -19.58, Math.PI / 2),
  vehicle('blue', 'zaz', 9, -30, Math.PI / 2),
  { ...vehicle('ambulance', 'uaz', 29.75, -24, Math.PI), title: 'Скорая помощь' },
  {
    ...vehicle('militia', 'vaz', parking.left + parking.width / 2, -parking.center, Math.PI),
    title: 'Милиция',
  },
] as const
export type Model = (typeof fleet)[number]['id']

export const sidewalkHeight = 0.12
export function pavement(p: Point) {
  if (p.x >= parking.left && p.x <= parking.right && p.z <= -curb && p.z >= -curb - parking.depth)
    return false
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
  { x: 39.5, z: 25, w: 10, d: 12 },
  { x: -40, z: 0, w: 11, d: 57 },
  { x: -13, z: -40, w: 39, d: 11 },
  { x: 18, z: 40, w: 43, d: 11 },
  { x: -22, z: 40, w: 29, d: 11 },
  { x: 20, z: -59, w: 50, d: 11 },
  { x: 62, z: 0, w: 13, d: 68 },
]
export const market = { x: 24, z: -39 - parking.depth, w: 20, d: 9 }
export const magnit = { x: -7.85, z: -1.05, w: 2.3, d: 9.2 }
export const forecourt = { x: -5.6, z: -1.1, w: 2.6, d: 13.2 }
export const fir = { x: 0, z: 0, w: 5.5, d: 5.5 }
export const bin = { x: market.x + 3.85, z: market.z + market.d / 2 + 0.79, w: 0.52, d: 0.52 }
export const smokers = [
  { x: bin.x - 0.91, z: bin.z + 0.09, yaw: -1.94 },
  { x: bin.x + 0.95, z: bin.z + 0.17, yaw: 2.1 },
]
export const garages = Array.from({ length: 5 }, (_, i) => ({ x: -5 + i * 4, z: -15, w: 3.98, d: 6 }))
export const lawns: Rect[] = [
  { x: 0, z: 0, w: 14, d: 15 },
  { x: 15, z: -4, w: 9, d: 22 },
]
export const outageBlock = 2
export const lookout = {
  x: blocks[outageBlock].x - blocks[outageBlock].w / 2,
  z: blocks[outageBlock].z + entrances(blocks[outageBlock])[3],
  yaw: Math.PI / 2,
}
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
  [-3.3, -6],
  [-3.3, 5],
  [3.2, 7.3],
  [3.7, -7.1],
  [33, 12],
  [33.3, 1],
  [33, -10],
  [33, -18],
  [33, -30],
  [-33, 26],
  [-33, 6],
  [-33, -7],
  [-33, -22],
  [-14, 33],
  [3.5, 33],
  [16.75, 33],
  [-26, -33],
  [-8, -33],

  [12, -33],
  [33.3, 26],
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
  magnit,
  bin,
  fir,
  launcher,
  ...streetObstacles,
  ...garages.flatMap((g, i) =>
    i !== workshop
      ? [g]
      : [
          { x: g.x, z: g.z - 2.5, w: g.w, d: 1 },
          ...[-1, 1].map((s) => ({ x: g.x + 1.79 * s, z: g.z, w: 0.4, d: g.d })),
        ],
  ),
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
