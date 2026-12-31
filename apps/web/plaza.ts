import { curb, parking, launcher, sidewalkHeight, salvo } from '../../world/quarter.ts'
import type { Mesh } from './geometry.ts'
import { paint, random } from './materials.ts'

export function parkingLot(mesh: Mesh, asphalt: HTMLCanvasElement, paving: HTMLCanvasElement) {
  const { approach, left, right, depth, width, center } = parking
  const back = curb + depth
  const edge = curb + 4
  const x = (left + right) / 2
  mesh.ground(x, -center, right - left, depth, asphalt, 0, 4)
  mesh.ground(x, -back - 2, right - left, 4, paving, sidewalkHeight, 2.5)
  mesh.ground((left + approach) / 2, -center - 2, left - approach, depth + 4, paving, sidewalkHeight, 2.5)
  mesh.ground((right + edge) / 2, -center - 2, edge - right, depth + 4, paving, sidewalkHeight, 2.5)
  const chalk = '#eee7d2'
  for (let i = left; i <= right; i += width) {
    mesh.box(i, 0.009, -center, 0.092, 0.012, depth - 0.34, chalk)
    mesh.box(i, 0.01, -curb - 0.18, 0.54, 0.014, 0.1, chalk)
    if (i === right) break
    const middle = i + width / 2
    mesh.box(middle, 0.009, -back + 0.23, width, 0.012, 0.09, chalk)
    mesh.box(middle, 0.083, -back + 0.58, 1.77, 0.16, 0.2, '#b3aa99')
    for (const side of [-0.6, 0, 0.6])
      mesh.box(middle + side, 0.087, -back + 0.58, 0.28, 0.16, 0.205, '#333634')
  }
  for (const i of [left, right]) mesh.box(i, 0.065, -center, 0.16, 0.14, depth, '#b0a998')
  mesh.box(x, 0.065, -back, right - left, 0.14, 0.18, '#b0a998')
  const board = paint(256, 256, (c) => {
    c.fillStyle = '#eeeedd'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = '#144992'
    c.fillRect(10, 10, 236, 236)
    c.fillStyle = 'white'
    c.font = 'bold 216px Arial'
    c.textAlign = 'center'
    c.fillText('P', 128, 204)
  })
  mesh.rod([left, 0, -back], [left, 2.55, -back], 0.044, '#6b7272')
  mesh.box(left, 2.24, -back, 0.85, 0.85, 0.07, board)
}

export function fireworksBox(mesh: Mesh) {
  const { x, z, w, d } = launcher
  const rand = random(456)
  const print = paint(512, 352, (c) => {
    c.fillStyle = '#7d1f24'
    c.fillRect(0, 0, 512, 352)
    for (let i = 0; i < 80; i++) {
      c.strokeStyle = i % 2 ? '#ffcd68' : '#ffeba0'
      const a = rand() * Math.PI * 2,
        r = 35 + rand() * 120
      c.beginPath()
      c.moveTo(256 + Math.sin(a) * r, 120 + Math.cos(a) * r)
      c.lineTo(256 + Math.sin(a) * r * 1.45, 120 + Math.cos(a) * r * 1.45)
      c.lineWidth = 3
      c.stroke()
    }
    c.textAlign = 'center'
    c.fillStyle = '#ffedb4'
    c.font = '900 110px Arial'
    c.lineWidth = 16
    c.strokeStyle = '#7d1f24'
    c.strokeText('САЛЮТ', 256, 222)
    c.fillText('САЛЮТ', 256, 222)
    c.font = 'bold 36px Arial'
    c.fillText(salvo.charges + ' ЗАРЯДОВ', 256, 295)
    c.strokeStyle = '#f9b350'
    c.lineWidth = 8
    c.strokeRect(8, 8, 496, 336)
  })
  mesh.box(x, 0.475, z, w, 0.6, d, print)
  for (const h of [0.178, 0.79]) mesh.box(x, h, z, w + 0.015, 0.076, d + 0.015, '#bc874c')
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      mesh.box(x + a * (w / 2 - 0.022), 0.48, z + b * (d / 2 - 0.022), 0.075, 0.62, 0.075, '#e1af67')
  for (let i = 0; i < salvo.charges; i++) {
    const px = x + [0, -0.24, 0.24, -0.24, 0.24][i],
      pz = z + [0, -0.24, -0.24, 0.24, 0.24][i]
    mesh.rod([px, 0.78, pz], [px, 0.935, pz], 0.126, '#af412e', 12)
    mesh.rod([px, 0.936, pz], [px, 0.939, pz], 0.097, '#2c2524', 12)
  }
}
