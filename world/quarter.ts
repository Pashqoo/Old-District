export const version = 1
export const limit = 34
export const road = 26
export const roadWidth = 10

export type Point = { x: number; z: number }
export type Rect = Point & { w: number; d: number }
export const spawns = [
  { x: 26.4, z: 8 },
  { x: 25.2, z: 7 },
  { x: 26.2, z: 10 },
  { x: 24, z: 10 },
]

export const fleet = [
  {
    id: 'vaz',
    title: 'ВАЗ-2101',
    x: 29,
    z: 4,
    yaw: 0,
    width: 1.64,
    length: 4.07,
    top: 16,
    acceleration: 4.6,
    wheelbase: 2.42,
  },
  {
    id: 'zaz',
    title: 'ЗАЗ-968',
    x: 22.8,
    z: -5,
    yaw: Math.PI,
    width: 1.57,
    length: 3.73,
    top: 13,
    acceleration: 3.8,
    wheelbase: 2.16,
  },
] as const
export type Model = (typeof fleet)[number]['id']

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
  [32.6, 1],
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
  [32, 24],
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
  ...benches.map((p) => ({ ...p, w: 0.65, d: 2.1 })),
  ...lamps.map((p) => ({ ...p, w: 0.24, d: 0.24 })),
  ...trees.map((p) => ({ ...p, w: 0.4, d: 0.4 })),
]
