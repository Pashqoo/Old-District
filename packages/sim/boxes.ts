import type { Point, Rect } from '../../world/quarter.ts'

export type Box = Rect & { yaw?: number }
type Contact = Point & { depth: number }
export function overlaps(a: Box, b: Box, hit?: Contact) {
  const x = a.x - b.x,
    z = a.z - b.z
  if (Math.abs(x) > a.w + a.d + b.w + b.d || Math.abs(z) > a.w + a.d + b.w + b.d) return false
  const u = a.yaw ?? 0,
    v = b.yaw ?? 0
  const c = Math.abs(Math.cos(u - v)),
    s = Math.abs(Math.sin(u - v))
  const apart = (angle: number, w: number, d: number, otherW: number, otherD: number) => {
    const cos = Math.cos(angle),
      sin = Math.sin(angle)
    const across = x * cos - z * sin,
      along = x * sin + z * cos
    const width = (w + c * otherW + s * otherD) / 2 - Math.abs(across)
    const length = (d + c * otherD + s * otherW) / 2 - Math.abs(along)
    if (width <= 0 || length <= 0) return true
    if (hit && Math.min(width, length) < hit.depth) {
      // The shortest separating axis points from B toward A.
      const side = width < length
      const sign = (side ? across : along) < 0 ? -1 : 1
      hit.x = sign * (side ? cos : sin)
      hit.z = sign * (side ? -sin : cos)
      hit.depth = Math.min(width, length)
    }
    return false
  }
  return !apart(u, a.w, a.d, b.w, b.d) && !apart(v, b.w, b.d, a.w, a.d)
}
