import {
  benches,
  blocks,
  garages,
  lamps,
  lawns,
  market,
  road,
  roadWidth,
  trees,
} from '../../world/quarter.ts'
import { Mesh, type V } from './geometry.ts'
import { facade, litWindows, paint, random, sign, surface } from './materials.ts'
export function district() {
  const fixtures: V[] = []
  const windows = new Map<HTMLCanvasElement, HTMLCanvasElement>()
  const mesh = new Mesh(),
    rand = random(84)
  const ground = mesh.ground.bind(mesh),
    box = mesh.box.bind(mesh),
    rod = mesh.rod.bind(mesh)
  const grass = surface('grass'),
    paving = surface('paving'),
    asphalt = surface('road'),
    brick = surface('brick')
  const steel = '#445450',
    cream = '#e9dcba',
    dark = '#293638'
  ground(0, 0, 180, 180, grass, -0.04, 5)
  ground(0, 0, 76, 76, paving, -0.025, 4)
  ground(0, 0, 64, 64, asphalt, 0, 6)
  ground(0, 0, 40, 40, paving, 0.006, 4)
  for (const lawn of lawns) ground(lawn.x, lawn.z, lawn.w, lawn.d, grass, 0.02, 3)
  for (const sign of [-1, 1]) {
    for (let i = -19; i <= 19; i += 4) {
      ground(sign * road, i, 0.11, 2, '#dcd3b9', 0.01)
      ground(i, sign * road, 2, 0.11, '#dcd3b9', 0.01)
    }
    for (const d of [road - roadWidth / 2 - 0.6, road + roadWidth / 2 + 0.6]) {
      const len = d > road ? 64 : 40
      box(sign * d, 0.016, 0, 0.26, 0.095, len, '#9b9484')
      box(0, 0.016, sign * d, len, 0.095, 0.26, '#9b9484')
    }
    for (let j = 0; j < 10; j++) ground(21.9 + j * 0.9, sign * 16, 0.47, 3, '#e5d9bb', 0.012)
  }
  for (const [index, b] of blocks.entries()) {
    const w = b.w,
      d = b.d
    const front = facade(Math.max(3, Math.round(w / 3.2)), index + 2)
    const side = facade(Math.max(3, Math.round(d / 3.2)), index + 45)
    windows.set(front, litWindows(front, index + 2))
    windows.set(side, litWindows(side, index + 45))
    const h = 15
    box(b.x, h / 2, b.z, w, h, d, '#afa496')
    box(b.x, h + 0.13, b.z, w + 0.65, 0.32, d + 0.65, '#605e58')
    box(b.x, 0.4, b.z, w + 0.1, 0.8, d + 0.1, '#737269')
    for (let t = -1; t <= 1; t += 2) {
      const z = b.z + t * (d / 2 + 0.015),
        x = b.x + t * (w / 2 + 0.015)
      mesh.quad(
        [b.x - w / 2, 0.72, z],
        [b.x + w / 2, 0.72, z],
        [b.x + w / 2, h, z],
        [b.x - w / 2, h, z],
        front,
      )
      mesh.quad(
        [x, 0.72, b.z - d / 2],
        [x, 0.72, b.z + d / 2],
        [x, h, b.z + d / 2],
        [x, h, b.z - d / 2],
        side,
      )
      const wide = w > d
      const detail = (
        a: number,
        y: number,
        out: number,
        width: number,
        height: number,
        depth: number,
        color: string,
      ) => {
        if (wide) box(b.x + a, y, z + t * out, width, height, depth, color)
        else box(x + t * out, y, b.z + a, depth, height, width, color)
      }
      for (let a = -Math.max(w, d) / 2 + 4; a < Math.max(w, d) / 2 - 1; a += 9.6) {
        detail(a, 1.21, 0.06, 2.1, 2.46, 0.22, '#476260')
        detail(a, 2.58, 0.65, 3, 0.2, 1.65, '#877f74')
        detail(a, 0.13, 0.7, 2.9, 0.26, 1.8, '#898779')
        detail(a, 0.32, 0.54, 2.65, 0.18, 1.45, '#a09a8e')
        detail(a, 1.36, 0.18, 0.04, 2, 0.05, dark)
        detail(a - 0.18, 1.3, 0.21, 0.08, 0.32, 0.05, cream)
        detail(a + 1.6, 1.65, 0.085, 0.86, 0.75, 0.06, steel)
        for (let n = 0; n < 6; n++) {
          detail(
            a + 1.34 + 0.25 * (n % 3),
            1.81 - Math.floor(n / 3) * 0.33,
            0.12,
            0.195,
            0.28,
            0.018,
            n % 2 ? '#ccc7a7' : '#f1e8cc',
          )
        }
        detail(a - 0.65, 2.1, 0.18, 0.44, 0.28, 0.03, '#315470')
        detail(a, 2.43, 0.49, 0.5, 0.1, 0.22, '#fff2cd')
        fixtures.push(
          wide ? [b.x + a, 2.38, b.z + t * (d / 2 + 0.49)] : [b.x + t * (w / 2 + 0.49), 2.38, b.z + a],
        )
        for (let j = 1; j <= 4; j++) {
          const y = 0.78 + j * 2.85
          detail(a + 1.5, y, 0.47, 3.2, 0.145, 1.05, '#666764')
          detail(
            a + 1.5,
            y + 0.53,
            0.96,
            3,
            0.94,
            0.13,
            ['#688589', '#b48b6a', '#d2cdbd', '#818475'][Math.floor(rand() * 4)],
          )
          detail(a + 1.5, y + 1.06, 0.96, 3.1, 0.07, 0.17, steel)
          for (const edge of [0, 3]) detail(a + edge, y + 0.51, 0.45, 0.08, 1.05, 1, steel)
        }
      }
    }
    for (let j = 0; j < 3; j++) {
      box(b.x + w * (rand() - 0.5) * 0.8, 15.77, b.z + d * (rand() - 0.5) * 0.8, 1.4, 1.5, 1.4, '#877668')
    }
  }
  for (const [i, g] of garages.entries()) {
    box(g.x, 1.46, g.z, g.w, 2.92, g.d, '#948679')
    box(g.x, 2.94, g.z, 4, 0.17, g.d + 0.25, steel)
    for (const s of [-1, 1]) {
      box(g.x + 0.9 * s, 1.27, g.z + 3.03, 1.76, 2.54, 0.12, ['#736d58', '#516974', '#915a4b'][i % 3])
    }
  }
  const { x, z, w, d } = market
  box(x, 2.5, z, w, 5, d, brick)
  box(x, 4.82, z, w + 0.5, 0.4, d + 0.45, cream)
  box(x, 3.1, z + 4.9, w + 0.35, 0.2, 1.8, cream)
  box(x, 3.99, z + 4.7, 12.4, 1.7, 0.24, sign('4етверочка', '#b82620', '#ffefcc'))
  for (let i = -4; i <= 4; i++) {
    box(x + i * 2, 1.65, z + 4.55, 1.9, 2.56, 0.16, '#344650')
    box(x + i * 2, 2.74, z + 4.65, 1.88, 0.16, 0.1, '#f9c477')
    box(x + i * 2, 0.98, z + 4.65, 1.9, 0.065, 0.09, cream)
  }
  box(x, 0.15, z + 4.8, 5, 0.31, 1.5, '#ada598')
  box(-9, 3.5, 0, 0.25, 1.4, 7, sign('МАГНИТ', '#b32b1d', '#fff3dc'))
  for (const { x, z } of benches) {
    for (const side of [-0.77, 0.77]) box(x, 0.32, z + side, 0.6, 0.62, 0.094, steel)
    for (let j = 0; j < 3; j++) {
      box(x - 0.17 + j * 0.18, 0.62, z, 0.16, 0.068, 2.1, '#547459')
      box(x - 0.28, 0.78 + j * 0.16, z, 0.07, 0.13, 2.1, '#547459')
    }
  }
  for (const { x, z } of lamps) {
    const dx = Math.abs(x) === 20 ? Math.sign(x) : 0,
      dz = Math.abs(z) === 20 ? Math.sign(z) : 0
    fixtures.push([x + dx * 1.6, 6.83, z + dz * 1.6])
    rod([x, 0, z], [x, 6.6, z], 0.125, steel, 8, 0.069)
    rod([x, 6.5, z], [x + dx * 1.6, 7.05, z + dz * 1.6], 0.065, steel)
    box(
      x + dx * 1.6,
      7,
      z + dz * 1.6,
      0.38 + Math.abs(dx) * 0.65,
      0.21,
      0.38 + Math.abs(dz) * 0.65,
      steel,
    )
    box(
      x + dx * 1.6,
      6.87,
      z + dz * 1.6,
      0.31 + Math.abs(dx) * 0.6,
      0.08,
      0.31 + Math.abs(dz) * 0.6,
      '#ffe7b0',
    )
  }
  for (let i = -1; i <= 1; i += 2) {
    for (let k = -16; k < 16; k++) {
      const y = 6.1 + Math.pow(((k + 16) % 16) - 8, 2) * 0.007
      const y2 = 6.1 + Math.pow(((k + 16) % 16) - 7, 2) * 0.007
      rod([20 * i, y, k], [20 * i, y2, k + 1], 0.012, dark, 3)
    }
  }
  const leaves = ['#a69631', '#cd8625', '#66763a', '#819044'].map((color) =>
    paint(256, 256, (c) => {
      for (let i = 0; i < 880; i++) {
        const a = rand() * Math.PI * 2,
          r = 118 * Math.sqrt(rand())
        c.fillStyle = color
        c.globalAlpha = 1
        const shade = rand()
        c.fillStyle =
          shade < 0.18 ? '#524e24' : shade < 0.36 ? '#aba84b' : shade < 0.44 ? '#dfbc61' : color
        c.beginPath()
        c.ellipse(
          128 + r * Math.cos(a),
          128 + r * Math.sin(a),
          rand() * 6 + 2,
          rand() * 8 + 2,
          rand() * 3,
          0,
          7,
        )
        c.fill()
      }
    }),
  )
  for (const { x, z } of trees) {
    const height = 6 + rand() * 5
    const green = leaves[Math.floor(rand() * 4)]
    rod([x, 0, z], [x, height, z], 0.209, '#c7c1af', 7, 0.05)
    for (let i = 0; i < 13; i++) {
      const y = 0.2 + i * 0.34
      rod([x, y, z], [x, y + 0.05 + rand() * 0.07, z], 0.214 - y * 0.013, '#544e42', 6)
    }
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4,
        y = height * (0.45 + (0.53 * i) / 22),
        r = (0.55 + rand() * 1.75) * (1 - (0.55 * i) / 22)
      const end: V = [x + r * Math.cos(a), y, z + r * Math.sin(a)]
      rod([x, y - 1.6, z], end, 0.062, '#5e5543', 4, 0.024)
      const [u, v, w] = end
      for (let j = 0; j < 3; j++) {
        const dx = Math.cos(a + j * 1.05) * 1.6,
          dz = Math.sin(a + j * 1.05) * 1.6
        const dy = j === 2 ? 0.35 : 1.55
        mesh.quad(
          [u - dx, v - dy, w - dz],
          [u + dx, v - dy, w + dz],
          [u + dx + 0.7, v + dy, w + dz + 0.7],
          [u - dx + 0.7, v + dy, w - dz + 0.7],
          green,
        )
      }
    }
    for (let i = 0; i < 57; i++) {
      ground(
        x + rand() * 7 - 3.5,
        z + rand() * 7 - 3.5,
        0.08,
        0.052,
        rand() > 0.5 ? '#b98a39' : '#e5b645',
        0.076,
      )
    }
  }
  return { mesh, fixtures, windows, asphalt, grass, paving }
}
