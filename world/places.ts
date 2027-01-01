import type { Rect } from './quarter.ts'

export const branches = [
  { kind: 'bank', label: 'Сбербанк', x: -23, z: 34.5, width: 9.2, block: 7 },
  { kind: 'post', label: 'Почта России', x: -34.5, z: 18.6, width: 6.1, block: 4 },
  { kind: 'pharmacy', label: 'Аптека', x: 24.2, z: 34.5, width: 6.25, block: 6 },
] as const
export const news = { x: 9.5, z: -34, w: 4.1, d: 2.6 }
export const beer = { x: 8.45, z: -8.8, w: 3.3, d: 2.65 }
export const tables = [
  { x: 8.75, z: -5.5 },
  { x: 8.75, z: -2.7 },
]
export const domino = { x: -0.25, z: 6.25 }
export const stops = [
  { x: 6.8, z: 33.4 },
  { x: -13, z: -33.4 },
]
export const workshop = 2
export const bins = [
  { x: -7.9, z: -13.5 },
  { x: -7.9, z: -14.9 },
]
export const streetObstacles: Rect[] = [
  news,
  beer,
  ...tables.map((p) => ({ ...p, w: 1, d: 1 })),
  { ...domino, w: 2.7, d: 2.5 },
  ...stops.map((p) => ({ ...p, w: 4.3, d: 1.55 })),
  ...bins.map((p) => ({ ...p, w: 1.1, d: 1.15 })),
  ...branches.map((b) =>
    b.kind === 'post'
      ? { x: b.x + 0.3, z: b.z, w: 0.6, d: b.width }
      : { x: b.x, z: b.z - 0.3, w: b.width, d: 0.6 },
  ),
]
export const route = [
  { x: stops[1].x, z: -29.3, stop: true },
  { x: -19, z: -28 },
  { x: -24, z: -24 },
  { x: -26, z: -17 },
  { x: -26, z: 15 },
  { x: -24, z: 24 },
  { x: -17, z: 26 },
  { x: -5, z: 26 },
  { x: 1, z: 28 },
  { x: stops[0].x, z: 29.3, stop: true },
  { x: 16, z: 29 },
  { x: 23, z: 25 },
  { x: 24.9, z: 17 },
  { x: 25.05, z: 6 },
  { x: 25.3, z: -16 },
  { x: 24, z: -23 },
  { x: 18, z: -26 },
  { x: 1, z: -26 },
  { x: -6, z: -28 },
]
export const departureInterval = 30
export const flock = [
  { x: 15.5, z: 8.7 },
  { x: -3.8, z: -9.8 },
  { x: 31.9, z: 17 },
]
export const dogWalks = [
  { x: 13, z: 8.25 },
  { x: -15, z: 19.4 },
]
export const repairs = { x: -8.7, z: 6 }
export const grannies = [
  { x: 32.94, z: -2.2 },
  { x: 32.96, z: 15.6 },
]
export const pipes = { x: -13, z: -19.1, w: 9.5, d: 0.93 }
streetObstacles.push(pipes)
export const football = { x: 9.16, z: 2.8, half: 3.2 }
export const locals = [
  ...[0, 1, 2].map((i) => ({
    x: branches[0].x + 2.16 + i * 0.78,
    z: 32.89,
    yaw: i === 0 ? Math.PI : 1.64,
    role: 'elder',
  })),
  { x: -32.99, z: 20.9, yaw: -1.25, role: 'mail' },
  { x: news.x, z: news.z + 0.79, yaw: Math.PI, role: 'vendor' },
  { x: beer.x, z: beer.z + 0.83, yaw: Math.PI, role: 'vendor' },
  ...tables.flatMap((t) =>
    [-1, 1].map((s) => ({ x: t.x + s * 0.87, z: t.z, yaw: s * 1.57, role: 'friend' })),
  ),
  ...stops.flatMap((t) =>
    [-1, 1].map((s) => ({ x: t.x + s * 1.59, z: t.z, yaw: t.z > 0 ? 0.16 : 3, role: 'rider' })),
  ),
  { x: 3.85, z: -13.41, yaw: 0.46, role: 'mechanic' },
  ...grannies.flatMap((t) =>
    [-1, 1].map((s) => ({ x: t.x, z: t.z + s * 0.44, yaw: s > 0 ? 0.12 : 3, role: 'elder' })),
  ),
  ...[0, 1, 2, 3].map((i) => ({
    x: domino.x + 0.87 * Math.sin((i * Math.PI) / 2),
    z: domino.z + 0.87 * Math.cos((i * Math.PI) / 2),
    yaw: (i * Math.PI) / 2,
    role: 'domino',
  })),
  { x: -4.7, z: -10.98, yaw: 3.55, role: 'squat' },
  { x: -3.54, z: -10.83, yaw: 2.55, role: 'squat' },
  { x: -2.56, z: -10.18, yaw: 2.04, role: 'squat' },
  { x: 18.82, z: 5.54, yaw: 1.04, role: 'sweep' },
  { x: 33.72, z: 6.68, yaw: 1.83, role: 'guitar' },
  ...[-1, 1].map((side) => ({
    x: football.x,
    z: football.z + side * football.half,
    yaw: side === 1 ? 0 : Math.PI,
    role: 'football',
  })),
]
streetObstacles.push(
  ...locals
    .filter((a) => a.role !== 'domino' && a.role !== 'vendor' && a.role !== 'rider')
    .map((p) => ({ ...p, w: 0.5, d: 0.5 })),
)

export const billboards = [
  { brand: 'Pepsi', x: 20, z: 9.5, dx: 1, dz: 0 },
  { brand: 'МММ', x: -20.68, z: -8.2, dx: -1, dz: 0 },
  { brand: 'Балтика', x: -9.4, z: 20, dx: 0, dz: 1 },
] as const
streetObstacles.push(...billboards.map(({ x, z }) => ({ x, z, w: 0.6, d: 0.6 })))
