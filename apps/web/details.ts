import { bins, pipes, domino } from '../../world/places.ts'
import { lamps, garages } from '../../world/quarter.ts'
import { paint } from './materials.ts'
import type { Mesh } from './geometry.ts'
export function details(mesh: Mesh, notices: HTMLCanvasElement) {
  const box = mesh.box.bind(mesh),
    rod = mesh.rod.bind(mesh)
  const iron = '#46443e',
    oak = '#83563f',
    rim = '#456157'
  for (const { x, z } of bins) {
    box(x, 0.73, z, 0.98, 1, 1.08, rim)
    box(x, 1.24, z, 1.05, 0.07, 1.15, iron)
    box(x, 1.282, z, 0.93, 0.025, 1.04, '#1c2627')
    for (const s of [-1, 1]) {
      box(x + 0.47 * s, 0.2, z, 0.085, 0.19, 0.91, iron)
      box(x + 0.49 * s, 0.88, z, 0.09, 0.072, 0.46, iron)
      rod([x + 0.2 * s, 1.26, z + 0.2 * s], [x + 0.2 * s, 1.46, z + 0.2 * s], 0.249, '#2f3233', 7, 0.075)
    }
  }
  for (const s of [-1, 1]) {
    const z = pipes.z + s * 0.24
    rod([pipes.x - pipes.w / 2, 0.83, z], [pipes.x + pipes.w / 2, 0.83, z], 0.192, '#ad9f89', 12)
    for (const end of [-1, 1]) {
      const x = pipes.x + (end * pipes.w) / 2
      rod([x, 0.88, z], [x, 0.05, z], 0.19, '#806146', 12)
    }
    for (let i = -4; i <= 4; i++)
      rod([pipes.x + i, 0.83, z], [pipes.x + i + 0.048, 0.83, z], 0.203, iron, 10)
    box(pipes.x + s * 2.7, 0.39, pipes.z, 0.32, 0.61, 0.89, iron)
  }
  for (const { x, z } of lamps) {
    const turn = x === 20 ? -1 : 1
    box(x + 0.13 * turn, 1.67, z, 0.018, 0.49, 0.365, notices)
    box(x, 1.31, z + 0.13, 0.285, 0.36, 0.014, notices)
  }
  const tag = paint(512, 192, (c) => {
    c.fillStyle = '#9d958b'
    c.fillRect(0, 0, 512, 192)
    c.translate(25, 130)
    c.rotate(-0.08)
    c.font = 'italic 900 126px Arial'
    c.lineJoin = 'round'
    for (const [color, width] of [
      ['#282232', 21],
      ['#e3bea3', 9],
    ] as const) {
      c.lineWidth = width
      c.strokeStyle = color
      c.strokeText('РАЙОН', 0, 0, 460)
    }
    c.fillStyle = '#934f54'
    c.fillText('РАЙОН', 0, 0, 460)
    for (let i = 0; i < 8; i++) c.fillRect(19 + i * 59, -11, 3, 14 + (i % 3) * 13)
  })
  const garage = garages.at(-1)!
  box(garage.x + 2, 1.36, garage.z, 0.015, 1.53, 4.2, tag)
  const { x, z } = domino
  box(x, 0.89, z, 1.12, 0.096, 1.12, '#386457')
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) box(x + s * 0.43, 0.49, z + t * 0.43, 0.088, 0.78, 0.088, iron)
    for (const side of [0, 1]) {
      const a = x + s * 0.87 * side,
        b = z + s * 0.87 * (1 - side)
      box(a, 0.595, b, 0.5, 0.093, 0.5, oak)
      box(a, 0.36, b, 0.12, 0.49, 0.12, iron)
    }
  }
  for (let i = 0; i < 12; i++) {
    const a = x - 0.36 + Math.min(i, 8) * 0.087,
      b = z + 0.14 - Math.max(0, i - 8) * 0.08
    box(a, 0.956, b, 0.08, 0.034, 0.04, '#fff3cf')
    for (const s of [-1, 1]) box(a + s * 0.02, 0.975, b, 0.011, 0.005, 0.012, iron)
  }
}
