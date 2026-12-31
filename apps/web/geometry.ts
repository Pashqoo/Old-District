export type V = [number, number, number]
export type Paint = string | HTMLCanvasElement
export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
export class Mesh {
  batches = new Map<HTMLCanvasElement | null, number[]>()
  quad(a: V, b: V, c: V, d: V, mat: Paint, u = 1, v = 1, startU = 0) {
    const texture = typeof mat === 'string' ? null : mat
    if (!this.batches.has(texture)) this.batches.set(texture, [])
    const data = this.batches.get(texture)!
    const color = typeof mat === 'string' ? rgb(mat) : [1, 1, 1]
    function vertex(p: V, s: number, t: number) {
      data.push(...p, ...color, s, t)
    }
    vertex(a, startU, v)
    vertex(b, u, v)
    vertex(c, u, 0)
    vertex(c, u, 0)
    vertex(d, startU, 0)
    vertex(a, startU, v)
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, mat: Paint) {
    const l = x - w / 2,
      r = x + w / 2,
      b = y - h / 2,
      t = y + h / 2,
      f = z + d / 2,
      k = z - d / 2
    this.quad([l, b, f], [r, b, f], [r, t, f], [l, t, f], mat)
    this.quad([r, b, k], [l, b, k], [l, t, k], [r, t, k], mat)
    this.quad([l, b, k], [l, b, f], [l, t, f], [l, t, k], mat)
    this.quad([r, b, f], [r, b, k], [r, t, k], [r, t, f], mat)
    this.quad([l, t, f], [r, t, f], [r, t, k], [l, t, k], mat)
    this.quad([l, b, k], [r, b, k], [r, b, f], [l, b, f], mat)
  }
  ground(x: number, z: number, w: number, d: number, mat: Paint, y = 0, repeat = 1) {
    const l = x - w / 2,
      r = x + w / 2,
      f = z + d / 2,
      b = z - d / 2
    this.quad([l, y, f], [r, y, f], [r, y, b], [l, y, b], mat, w / repeat, d / repeat)
  }
  rod(a: V, b: V, r: number, mat: Paint, sides = 7, end = r) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2]
    const pitch = Math.atan2(dy, Math.hypot(dx, dz)),
      yaw = Math.atan2(dz, dx)
    const point = (p: V, size: number, i: number): V => {
      const angle = (i * 2 * Math.PI) / sides
      const c = size * Math.cos(angle),
        s = size * Math.sin(angle)
      return [
        p[0] - c * Math.sin(yaw) - s * Math.sin(pitch) * Math.cos(yaw),
        p[1] + s * Math.cos(pitch),
        p[2] + c * Math.cos(yaw) - s * Math.sin(pitch) * Math.sin(yaw),
      ]
    }
    for (let i = 0; i < sides; i++) {
      const l = point(a, r, i),
        m = point(a, r, i + 1),
        n = point(b, end, i + 1),
        o = point(b, end, i)
      this.quad(l, m, n, o, mat)
      this.quad(a, l, m, a, mat)
      this.quad(b, o, n, b, mat)
    }
  }
}
