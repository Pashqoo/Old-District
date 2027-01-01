import { blocks, entrances, magnit, shop, benches, type Point, type Rect } from './quarter.ts'
import { branches, stops } from './places.ts'

export function replaced(block: number, side: number, offset: number) {
  if (block === 0 && side === 1 && Math.abs(offset - magnit.z) < magnit.d / 2) return true
  const b = blocks[block]
  return branches.some(
    (a) =>
      a.block === block && Math.abs((b.w > b.d ? b.x - a.x : b.z - a.z) + offset) < a.width / 2 + 1.1,
  )
}

export type Interior = 'hall' | 'market' | 'magnit' | (typeof branches)[number]['kind']
type Door = Point & { block?: number; kind: Interior; label: string; yaw: number }
export const threshold = { x: 0, z: 2.55, yaw: 0 }
export const doors: Door[] = [
  { ...shop, kind: 'market', label: 'Четвёрочка', yaw: Math.PI },
  { x: magnit.x + magnit.w / 2 + 1.2, z: magnit.z, kind: 'magnit', label: 'Магнит', yaw: -Math.PI / 2 },
  ...branches.map((b) => ({
    ...b,
    x: b.x + (b.kind === 'post' ? 1.45 : 0),
    z: b.z - (b.kind === 'post' ? 0 : 1.45),
    yaw: b.kind === 'post' ? -Math.PI / 2 : 0,
  })),
]
for (const [i, b] of blocks.slice(0, 8).entries()) {
  const wide = b.w > b.d
  for (const side of i < 2 ? [-1, 1] : [-Math.sign(wide ? b.z : b.x)]) {
    for (const a of entrances(b)) {
      if (replaced(i, side, a)) continue
      doors.push({
        x: b.x + (wide ? a : side * (b.w / 2 + 1.45)),
        z: b.z + (wide ? side * (b.d / 2 + 1.45) : a),
        yaw: wide ? (side === 1 ? Math.PI : 0) : (-side * Math.PI) / 2,
        kind: 'hall',
        block: i,
        label: 'Подъезд',
      })
    }
  }
}
export const seats = [
  ...benches.map((p) => ({ ...p, yaw: -Math.PI / 2 })),
  ...stops.map((p) => ({ ...p, yaw: p.z > 0 ? 0 : Math.PI })),
]
const counters = [{ x: 0, z: -2, w: 6.5, d: 0.85 }]
const groceries = [-1, 1].map((s) => ({ x: s * 1.95, z: -0.55, w: 0.95, d: 3.7 }))
export const furniture: Record<Interior, Rect[]> = {
  hall: [{ x: 1.9, z: -1.55, w: 2.6, d: 3.4 }],
  bank: counters,
  post: counters,
  pharmacy: counters,
  market: groceries,
  magnit: groceries,
}
