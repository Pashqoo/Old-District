import { bin, market, magnit } from '../../world/quarter.ts'
import type { Mesh, V } from './geometry.ts'
import { paint, random, sign } from './materials.ts'

// Bake each shop display and the light behind its glass into the same atlas.
export function storefront(
  mesh: Mesh,
  fixtures: V[],
  windows: Map<HTMLCanvasElement, HTMLCanvasElement>,
) {
  const { x, z, w, d } = market
  const front = z + d / 2
  const rand = random(815)
  const goods = ['#b34c31', '#c5a15d', '#718268', '#d7d4be', '#e28b44', '#82423a', '#7f995c']
  const displays = paint(2048, 384, (c) => {
    for (let i = 0; i < 8; i++) {
      c.save()
      c.translate(i * 256, 0)
      c.beginPath()
      c.rect(0, 0, 256, 384)
      c.clip()
      c.fillStyle = '#242627'
      c.fillRect(0, 0, 256, 384)
      c.fillStyle = '#555451'
      c.fillRect(0, 0, 256, 74)
      for (let j = 0; j < 4; j++) {
        const y = 170 + 53 * j
        for (let l = 0; l < 250;) {
          const width = 10 + rand() * 12
          const height = 21 + rand() * 24
          c.fillStyle = goods[Math.floor(rand() * goods.length)]
          c.fillRect(l, y - height, width - 2, height)
          c.fillStyle = '#fbefd294'
          c.fillRect(l, y - height + 6, width - 3, 7)
          c.fillStyle = '#15140d59'
          c.fillRect(l, y - height, 3, height)
          l += width
        }
        c.fillStyle = '#dbc599'
        c.fillRect(0, y, 256, 6)
        c.fillStyle = '#120f0e78'
        c.fillRect(0, y + 6, 256, 5)
      }
      c.fillStyle = '#fff5d5'
      c.fillRect(24, 42, 208, 6)
      const g = c.createLinearGradient(0, 65, 56, 334)
      g.addColorStop(0, '#708daaa1')
      g.addColorStop(0.58, '#273b48aa')
      g.addColorStop(1, '#192024eb')
      c.fillStyle = g
      c.fillRect(0, 0, 256, 384)
      for (let j = 0; j < 3; j++) {
        c.fillStyle = '#d2e0e410'
        c.fillRect(j * 97, 75, 73, 170)
      }
      c.fillStyle = '#712520'
      c.fillRect(0, 79, 256, 39)
      c.font = 'bold 22px Arial'
      c.fillStyle = '#f8e6bf'
      c.textAlign = 'center'
      c.fillText(
        ['ОВОЩИ', 'ФРУКТЫ', 'ХЛЕБ', 'ВЫПЕЧКА', 'МОЛОКО', 'СЫРЫ', 'БАКАЛЕЯ', 'НАПИТКИ'][i],
        128,
        106,
      )
      if (i === 2 || i === 5) {
        c.translate(142, 195)
        c.rotate((rand() - 0.5) * 0.24)
        c.fillStyle = '#e7d49e'
        c.fillRect(-57, -56, 114, 124)
        c.fillStyle = '#932e24'
        c.font = 'bold 21px Arial'
        c.fillText('СКИДКИ', 0, -20)
        c.font = 'bold 42px Arial'
        c.fillText(i === 2 ? '−15%' : '−20%', 0, 31)
      }
      c.restore()
    }
  })
  windows.set(displays, displays)
  grocery(mesh, fixtures, windows, displays)
  litterBin(mesh)
  const board = sign('4етверочка', '#ae2119', '#ffefd7')
  windows.set(board, board)
  mesh.box(x, 3.98, front + 0.18, 12.4, 1.56, 0.24, board)
  mesh.box(x, 3.11, front + 0.42, w + 0.35, 0.2, 1.8, '#bdb6a5')
  mesh.box(x, 3.06, front + 1.33, w + 0.36, 0.13, 0.06, '#605e53')
  for (let i = -4; i <= 4; i++) {
    const center = x + i * 2
    mesh.box(center, 1.65, front + 0.06, 1.996, 2.68, 0.125, '#abb0a9')
    if (!i) continue
    const u = (i < 0 ? i + 4 : i + 3) / 8
    const l = center - 0.95,
      r = center + 0.95,
      y = front + 0.13
    mesh.quad([l, 0.38, y], [r, 0.38, y], [r, 2.94, y], [l, 2.94, y], displays, u + 0.125, 1, u)
    for (const h of [0.37, 1, 2.47]) mesh.box(center, h, y + 0.02, 1.97, 0.048, 0.052, '#797c74')
    if (i % 2 === 0) {
      mesh.box(center, 2.99, front + 0.75, 1.15, 0.06, 0.22, '#fff6dc')
      fixtures.push([center, 2.94, front + 0.75])
    }
  }
  for (const s of [-1, 1]) {
    mesh.box(x + s * 0.48, 1.45, front + 0.24, 0.95, 2.32, 0.08, '#d7cdb5')
    mesh.box(x + s * 0.48, 1.57, front + 0.29, 0.8, 1.85, 0.035, '#263944')
    mesh.box(x + s * 0.15, 1.39, front + 0.35, 0.042, 0.51, 0.06, '#c7c8b9')
  }
  mesh.box(x - 0.51, 1.96, front + 0.32, 0.53, 0.27, 0.02, sign('8 – 22', '#892d23', '#f7ebd8'))
  mesh.box(x, 0.15, front + 0.3, 5, 0.31, 1.5, '#ada598')
}

// An extension facing east, with the fascia in front of the upper balconies.
function grocery(
  mesh: Mesh,
  fixtures: V[],
  windows: Map<HTMLCanvasElement, HTMLCanvasElement>,
  displays: HTMLCanvasElement,
) {
  const { x, z, w, d } = magnit
  const front = x + w / 2
  const box = mesh.box.bind(mesh)
  const red = '#aa2622',
    frame = '#ddd9ca',
    metal = '#595e5b'
  box(x, 1.71, z, w, 3.42, d, '#c7c1ad')
  box(x, 0.25, z, w + 0.06, 0.5, d + 0.06, metal)
  box(x + 0.17, 3.39, z, w + 0.42, 0.14, d + 0.24, metal)
  box(front + 0.18, 3.02, z, 0.38, 0.7, d + 0.12, red)
  const board = sign('МАГНИТ', '#bc201c', '#fffefa')
  windows.set(board, board)
  box(front + 0.39, 3.02, z, 0.06, 0.69, 4.25, board)
  box(front + 0.32, 2.61, z, 0.82, 0.12, d + 0.22, frame)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const center = z + s * (1.84 + i * 1.72)
      const u = (s > 0 ? i : 6 + i) / 8
      box(front + 0.045, 1.48, center, 0.12, 2.13, 1.72, frame)
      const a = front + 0.11
      mesh.quad(
        [a, 0.48, center + 0.81],
        [a, 0.48, center - 0.81],
        [a, 2.49, center - 0.81],
        [a, 2.49, center + 0.81],
        displays,
        u + 1 / 8,
        1,
        u,
      )
      for (const h of [0.55, 2.13]) box(a + 0.03, h, center, 0.07, 0.047, 1.72, metal)
    }
    const door = z + s * 0.47
    box(front + 0.07, 1.4, door, 0.15, 2.36, 0.94, red)
    box(front + 0.16, 1.47, door, 0.04, 2.01, 0.83, '#233c44')
    box(front + 0.22, 1.34, z + s * 0.13, 0.06, 0.54, 0.04, frame)
    box(front + 0.4, 2.52, z + s * 2.7, 0.16, 0.055, 1.1, '#fffae5')
    fixtures.push([front + 0.4, 2.46, z + s * 2.7])
  }
  box(front + 0.19, 1.84, z + 0.49, 0.02, 0.24, 0.57, sign('8 – 22', red, '#fffada'))
  box(front + 0.38, 0.21, z, 0.82, 0.16, 2.64, '#a69b88')
  box(front + 0.49, 2.52, z, 0.13, 0.06, 0.99, '#fffbe6')
  fixtures.push([front + 0.49, 2.46, z])
}

function litterBin(mesh: Mesh) {
  const { x, z, w } = bin
  const steel = '#384642'
  const ring = (y: number, h: number, r: number, color: string) =>
    mesh.rod([x, y, z], [x, y + h, z], r, color, 16)
  ring(0.12, 0.12, w / 2, '#777268')
  ring(0.24, 0.61, 0.216, steel)
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    const px = x + Math.sin(a) * 0.22,
      pz = z + Math.cos(a) * 0.22
    mesh.rod([px, 0.27, pz], [px, 0.83, pz], 0.032, i % 2 ? '#8a603e' : '#995c32', 6)
  }
  for (const h of [0.26, 0.77, 0.84]) ring(h, 0.045, w / 2, steel)
  ring(0.885, 0.01, 0.2, '#191a19')
  for (const s of [-1, 1]) mesh.box(x + s * 0.214, 0.97, z, 0.034, 0.24, 0.18, steel)
  ring(1.075, 0.045, w / 2, steel)
  ring(1.12, 0.02, 0.155, '#96938b')
  ring(1.141, 0.005, 0.113, '#373630')
}
