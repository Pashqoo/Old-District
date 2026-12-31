import { market } from '../../world/quarter.ts'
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
