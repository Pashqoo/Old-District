import { beer, branches, news, tables, stops, workshop, departureInterval } from '../../world/places.ts'
import { garages } from '../../world/quarter.ts'
import { paint, random } from './materials.ts'
import type { Mesh, V, Paint } from './geometry.ts'

const white = '#ede9d8',
  metal = '#435658',
  blue = '#255491',
  cream = '#d0c3a6'
export function sign(text: string, bg: string, color = white) {
  return paint(768, 128, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, 768, 128)
    c.strokeStyle = '#ffffff65'
    c.lineWidth = 3
    c.strokeRect(5, 5, 758, 118)
    c.fillStyle = color
    c.textAlign = 'center'
    c.font = 'bold 86px Arial'
    c.fillText(text, 384, 94, 716)
  })
}
function papers(press: boolean) {
  const rand = random(31)
  return paint(512, 512, (c) => {
    c.fillStyle = press ? '#24393e' : '#715648'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 12; i++) {
      c.save()
      c.translate((i % 4) * 125 + 7, Math.floor(i / 4) * 166 + 6)
      c.rotate((rand() - 0.5) * (press ? 0.035 : 0.14))
      c.fillStyle = ['#e9dfc5', '#f2efdd', '#c9d1c9'][i % 3]
      c.fillRect(0, 0, 118, 158)
      c.fillStyle = ['#ac211b', '#153550', '#235244'][i % 3]
      c.font = 'bold 21px Arial'
      c.fillText(
        (press
          ? ['ТРУД', 'ОГОНЁК', 'СКАНВОРД', 'ИЗВЕСТИЯ', 'ЗА РУЛЁМ', 'НАУКА', 'ДОСУГ']
          : ['СДАЮ', 'РЕМОНТ', 'ИЩУ КОТА', 'КУПЛЮ'])[i % (press ? 7 : 4)],
        4,
        23,
        110,
      )
      if (press && i % 4 === 2) {
        for (let n = 0; n < 80; n++)
          c.fillRect(5 + (n % 8) * 13, 32 + Math.floor(n / 8) * 12, rand() < 0.3 ? 13 : 1, 12)
      } else {
        if (press) {
          c.fillStyle = ['#478c94', '#ad6c4a', '#ba8536'][i % 3]
          c.fillRect(6, 30, 106, 65)
        }
        c.fillStyle = '#484846'
        for (let y = press ? 102 : 34; y < 149; y += 6)
          for (let k = 0; k < 2; k++) c.fillRect(6 + 55 * k, y, 33 + rand() * 17, 2)
      }
      c.restore()
    }
    c.fillStyle = '#c0e0ec29'
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(410, 0)
    c.lineTo(0, 330)
    c.fill()
  })
}
// Local X runs along the shopfront. Positive depth faces the street.
export function frontage(mesh: Mesh, x: number, z: number, dx: number, dz: number) {
  const pos = (u: number, y: number, v: number): V => [x + dz * u + dx * v, y, z - dx * u + dz * v]
  const box = (u: number, y: number, v: number, w: number, h: number, d: number, color: Paint) =>
    mesh.box(...pos(u, y, v), dx ? d : w, h, dx ? w : d, color)
  const panel = (u: number, y: number, v: number, w: number, h: number, color: Paint) =>
    mesh.quad(
      pos(u - w / 2, y - h / 2, v),
      pos(u + w / 2, y - h / 2, v),
      pos(u + w / 2, y + h / 2, v),
      pos(u - w / 2, y + h / 2, v),
      color,
    )
  return { box, panel, pos }
}
export function places(mesh: Mesh, fixtures: V[], windows: Map<HTMLCanvasElement, HTMLCanvasElement>) {
  const notices = papers(false)
  const lit = (canvas: HTMLCanvasElement) => {
    windows.set(canvas, canvas)
    return canvas
  }
  const glass = paint(256, 256, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 256)
    sky.addColorStop(0, '#8aabae')
    sky.addColorStop(0.55, '#304652')
    sky.addColorStop(1, '#243537')
    c.fillStyle = sky
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 5; i++) {
      c.fillStyle = '#bed2d777'
      c.fillRect(i * 61, 40, 47, 9)
      c.fillStyle = '#d2c39877'
      c.fillRect(i * 58, 160, 50, 45)
    }
    c.fillStyle = '#ffffff23'
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(201, 0)
    c.lineTo(0, 130)
    c.fill()
  })
  for (const b of branches) {
    const post = b.kind === 'post',
      bank = b.kind === 'bank',
      tone = bank ? '#057046' : post ? blue : '#117b66'
    const { box, panel, pos } = frontage(mesh, b.x, b.z, post ? 1 : 0, post ? 0 : -1)
    box(0, 1.7, 0.26, b.width, 3.2, 0.46, cream)
    box(0, 0.41, 0.42, b.width, 0.56, 0.27, metal)
    box(0, 2.95, 0.57, b.width, 0.77, 0.24, tone)
    panel(0, 2.96, 0.695, Math.min(5.1, b.width - 0.8), 0.69, lit(sign(b.label.toUpperCase(), tone)))
    box(0, 3.39, 0.59, b.width + 0.14, 0.105, 0.87, metal)
    box(0, 2.52, 0.68, b.width, 0.09, 0.65, white)
    for (const s of [-1, 1]) {
      const w = (b.width - 2.25) / 2
      box(s * (1.015 + w / 2), 1.53, 0.506, w, 1.83, 0.07, white)
      panel(s * (1.015 + w / 2), 1.53, 0.55, w - 0.1, 1.7, glass)
      box(s * (1.015 + w / 2), 1.53, 0.57, 0.058, 1.78, 0.061, white)
      box(s * 0.452, 1.37, 0.52, 0.9, 2.32, 0.11, white)
      panel(s * 0.452, 1.45, 0.58, 0.796, 1.96, glass)
      box(s * 0.12, 1.29, 0.62, 0.045, 0.58, 0.08, metal)
    }
    box(0, 0.177, 0.67, 2.08, 0.14, 0.56, cream)
    fixtures.push(pos(0, 2.42, 0.96))
    if (bank) {
      box(-2.16, 1.14, 0.78, 1.08, 2, 0.56, tone)
      box(-2.16, 1.02, 1.08, 0.92, 1.58, 0.12, '#bfc6bf')
      panel(-2.16, 1.35, 1.148, 0.59, 0.43, '#204351')
      panel(-2.16, 1.36, 1.155, 0.47, 0.12, sign('ВСТАВЬТЕ КАРТУ', '#255569'))
      panel(-2.16, 1.98, 1.07, 0.91, 0.2, lit(sign('БАНКОМАТ', tone)))
      box(-2.16, 0.83, 1.16, 0.73, 0.11, 0.32, metal)
      for (let i = 0; i < 12; i++)
        box(-2.26 + (i % 3) * 0.091, 0.895, 1.09 + Math.floor(i / 3) * 0.06, 0.062, 0.025, 0.038, white)
      box(-2.16, 0.6, 1.145, 0.53, 0.066, 0.05, metal)
    } else if (post) {
      panel(1.94, 1.53, 0.63, 1.38, 1.25, notices)
      box(-1.65, 1.33, 0.79, 0.69, 0.88, 0.39, blue)
      box(-1.65, 1.77, 0.8, 0.73, 0.08, 0.47, '#173e74')
      box(-1.65, 1.54, 0.99, 0.54, 0.055, 0.04, '#111921')
      panel(-1.65, 1.35, 0.992, 0.59, 0.15, sign('ПОЧТА', blue))
    } else {
      const neon = lit(
        paint(8, 8, (c) => {
          c.fillStyle = '#3aff7b'
          c.fillRect(0, 0, 8, 8)
        }),
      )
      box(-2.42, 2.93, 1.06, 0.1, 0.15, 1.12, metal)
      for (const [w, h] of [
        [0.91, 0.29],
        [0.29, 0.91],
      ])
        box(-2.42, 2.9, 1.62, w, h, 0.16, neon)
    }
  }
  const rack = papers(true)
  for (const kiosk of [beer, news]) {
    const press = kiosk === news,
      { x, z, w, d } = kiosk,
      front = z + d / 2
    const tone = press ? '#366276' : '#90472c'
    const { box, panel, pos } = frontage(mesh, x, front, 0, 1)
    box(0, 1.37, -d + 0.1, w, 2.47, 0.2, '#443933')
    box(0, 0.65, -d / 2, w, 1.06, d, tone)
    for (let i = 0; i < w * 12; i++) box(-w / 2 + i / 12, 0.64, 0.018, 0.021, 0.9, 0.025, metal)
    for (const s of [-1, 1]) {
      box(s * (w / 2 - 0.06), 1.44, -d / 2, 0.12, 2.63, d, cream)
      box(s * (w / 4 + 0.26), 1.77, -0.05, w / 2 - 0.52, 1.19, 0.1, white)
      panel(s * (w / 4 + 0.26), 1.77, 0.014, w / 2 - 0.62, 1.1, press ? rack : sign('КВАС', '#c79139'))
    }
    box(0, 1.15, 0.095, 1.25, 0.085, 0.42, white)
    box(0, 2.63, -d / 2, w + 0.1, 0.56, d + 0.07, tone)
    panel(0, 2.63, 0.045, w - 0.15, 0.512, lit(sign(press ? 'СОЮЗПЕЧАТЬ' : 'ПИВО  •  КВАС', tone)))
    box(0, 2.94, -d / 2 + 0.11, w + 0.32, 0.105, d + 0.67, metal)
    fixtures.push(pos(0, 2.29, 0.23))
  }
  for (const p of tables) {
    mesh.rod([p.x, 0.14, p.z], [p.x, 0.99, p.z], 0.067, white)
    for (const y of [0.17, 1])
      mesh.rod([p.x, y, p.z], [p.x, y + 0.05, p.z], y === 1 ? 0.49 : 0.32, white, 16)
    for (const dx of [-0.22, 0.13, 0.26]) {
      mesh.rod([p.x + dx, 1.05, p.z], [p.x + dx, 1.2, p.z], 0.048, '#d79631', 10, 0.063)
      mesh.rod([p.x + dx, 1.2, p.z], [p.x + dx, 1.236, p.z], 0.063, white)
    }
  }
  for (const p of stops) {
    const { box, panel } = frontage(mesh, p.x, p.z, 0, -Math.sign(p.z))
    box(0, 1.35, -0.65, 4.2, 2.37, 0.1, '#719099')
    for (const s of [-1, 1]) {
      for (const v of [-0.64, 0.6]) box(2.04 * s, 1.36, v, 0.09, 2.5, 0.09, blue)
      box(1.08 * s, 0.37, 0, 0.08, 0.52, 0.48, metal)
    }
    for (let i = 0; i < 3; i++) {
      box(0, 0.61, -0.17 + i * 0.17, 2.6, 0.078, 0.15, '#af7448')
      box(0, 0.81 + i * 0.16, -0.25, 2.6, 0.14, 0.07, '#af7448')
    }
    box(0, 2.62, 0, 4.55, 0.18, 1.73, blue)
    panel(0, 2.46, 0.873, 3, 0.43, lit(sign(p.z > 0 ? '7   ЮЖНАЯ' : '7   ЛЕСНАЯ', blue)))
    panel(
      1.4,
      1.6,
      -0.58,
      1.03,
      0.86,
      paint(320, 256, (c) => {
        c.fillStyle = white
        c.fillRect(0, 0, 320, 256)
        c.fillStyle = blue
        c.font = 'bold 31px Arial'
        for (const [i, t] of [
          '№ 7  КОЛЬЦЕВАЯ',
          'Лесная — Южная',
          'Интервал ' + departureInterval * 2 + ' с',
          'Круглосуточно',
        ].entries())
          c.fillText(t, 16, 50 + 54 * i, 290)
      }),
    )
  }
  const g = garages[workshop],
    { box, panel, pos } = frontage(mesh, g.x, g.z + 3, 0, 1)
  box(0, 2.93, -3, 4, 0.2, 6.34, metal)
  box(0, 1.5, -5.88, 4, 2.9, 0.2, '#635b51')
  for (const s of [-1, 1]) box(s * 1.9, 1.48, -3, 0.2, 2.9, 6, cream)
  panel(0, 2.79, 0.188, 3.93, 0.53, lit(sign('ШИНОМОНТАЖ', '#953622', '#ffde78')))
  box(0, 1, -5.45, 3.6, 0.8, 0.77, blue)
  box(0, 1.43, -5.45, 3.65, 0.09, 0.82, cream)
  for (let i = 0; i < 10; i++) box(-1.4 + i * 0.3, 1.96, -5.71, 0.074, 0.42 - (i % 3) * 0.07, 0.08, white)
  for (const v of [-1, -4]) {
    box(0, 2.74, v, 1.56, 0.075, 0.22, white)
    fixtures.push(pos(0, 2.65, v))
    for (let i = 0; i < (v === -1 ? 4 : 6); i++) {
      const x = v === -1 ? -1.49 : 1.43,
        y = 0.15 + i * 0.235
      mesh.rod(pos(x, y, v), pos(x, y + 0.22, v), 0.376, '#232725', 18)
      mesh.rod(pos(x, y + 0.221, v), pos(x, y + 0.224, v), 0.205, '#0c1012', 16)
    }
  }
  return notices
}
