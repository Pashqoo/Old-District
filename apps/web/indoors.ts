import { furniture, type Interior } from '../../world/doors.ts'
import { Mesh } from './geometry.ts'
import { sign, frontage } from './places.ts'
import { random } from './materials.ts'
const palettes = {
  market: ['ЧЕТВЁРОЧКА', '#a32f28'],
  magnit: ['МАГНИТ', '#b12f22'],
  post: ['ПОЧТА РОССИИ', '#275692'],
  bank: ['СБЕРБАНК', '#257551'],
  pharmacy: ['АПТЕКА', '#19816f'],
  hall: ['ПЕРВЫЙ ЭТАЖ', '#50786b'],
}
export function indoors(kind: Interior) {
  const mesh = new Mesh(),
    box = mesh.box.bind(mesh),
    rand = random(428)
  const [title, tone] = palettes[kind]
  const porcelain = '#f6f1dc',
    iron = '#525550',
    oak = '#a87b52'
  const shop = kind === 'market' || kind === 'magnit'
  mesh.ground(0, 0, 8, 7, '#726f66', 0.11)
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 14; j++)
      box(i * 0.5 - 3.75, 0.115, j * 0.5 - 3.25, 0.492, 0.02, 0.492, (i + j) % 2 ? '#b7b2a1' : '#c6c1af')
  box(0, 3.37, 0, 8, 0.13, 7, porcelain)
  for (const s of [-1, 1]) {
    for (const [y, h, mat] of [
      [1.75, 3.3, '#e1d7bc'],
      [0.81, 1.42, kind === 'hall' ? tone : '#c7c5b6'],
      [1.52, 0.083, tone],
      [0.21, 0.17, iron],
    ] as const) {
      const depth = y === 1.75 ? 0.13 : y === 0.81 ? 0.15 : 0.19
      box(3.92 * s, y, 0, depth, h, 7, mat)
      box(0, y, 3.46 * s, 8, h, depth, mat)
    }
    for (const z of [-1.6, 1.6]) {
      box(s * 1.78, 3.27, z, 1.83, 0.08, 0.42, iron)
      box(s * 1.78, 3.215, z, 1.72, 0.05, 0.34, '#ffffff')
    }
  }
  const rear = frontage(mesh, 0, -3.35, 0, 1)
  rear.panel(0, 2.77, 0.02, 3.72, 0.56, sign(title, tone))
  const exit = frontage(mesh, 0, 3.35, 0, -1)
  exit.box(0, 1.23, 0.035, 1.66, 2.32, 0.11, tone)
  exit.panel(0, 1.45, 0.094, 1.47, 1.75, '#617b80')
  exit.box(0, 1.23, 0.114, 0.05, 2.3, 0.04, porcelain)
  exit.panel(0, 2.62, 0.02, 1.21, 0.266, sign('ВЫХОД', '#286849'))
  const colors = ['#b23921', '#fff0ad', '#418e7d', '#e79f34', '#6c4251', '#fcf5e4']
  function shelf(x: number, z: number, width: number, along: boolean) {
    const rack = frontage(mesh, x, z, along ? 1 : 0, along ? 0 : 1)
    rack.box(0, 1.09, 0, width, 1.96, 0.14, iron)
    for (const s of along ? [-1, 1] : [1]) {
      for (let j = 0; j < 5; j++) {
        const y = 0.32 + j * 0.382
        rack.box(0, y, 0.23 * s, width, 0.047, 0.45, porcelain)
        rack.box(0, y, 0.456 * s, width, 0.064, 0.03, tone)
        for (let i = 0; i < width / 0.175 - 1; i++) {
          const a = -width / 2 + 0.116 + i * 0.175,
            h = 0.16 + Math.floor(rand() * 3) * 0.06
          const mat =
            kind === 'post'
              ? oak
              : kind === 'pharmacy'
                ? porcelain
                : colors[Math.floor(rand() * colors.length)]
          rack.box(a, y + h / 2 + 0.025, 0.295 * s, 0.158, h, 0.245, mat)
          rack.box(
            a,
            y + h * 0.54 + 0.025,
            0.42 * s,
            0.154,
            h * 0.29,
            0.014,
            kind === 'pharmacy' ? tone : porcelain,
          )
          if (i % 3 === 0) rack.box(a, y, 0.478 * s, 0.119, 0.047, 0.01, '#f9d464')
        }
      }
    }
  }
  for (const r of furniture[kind]) {
    if (kind === 'hall') {
      for (let i = 0; i < 11; i++)
        box(r.x, 0.2 + i * 0.145, 0.01 - i * 0.298, 2.5, 0.165, 0.31, '#948c7b')
      for (const x of [0.67, 3.12]) {
        mesh.rod([x, 1.15, 0.06], [x, 2.65, -3], 0.048, iron)
        for (let i = 0; i < 10; i++) box(x, 0.68 + i * 0.15, -i * 0.302, 0.032, 0.95, 0.032, iron)
      }
      for (let i = 0; i < 20; i++) {
        const x = -2.7 + (i % 5) * 0.47,
          y = 0.94 + Math.floor(i / 5) * 0.37
        box(x, y, -3.19, 0.45, 0.35, 0.32, '#637670')
        box(x, y + 0.09, -3.016, 0.32, 0.034, 0.02, '#272e2e')
        box(x + 0.16, y - 0.06, -3.01, 0.047, 0.047, 0.03, porcelain)
      }
      for (const s of [-1, 1]) {
        box(s * 3.76, 1.23, 1, 0.12, 2.25, 1.12, '#634438')
        box(s * 3.67, 1.18, 1.36, 0.1, 0.07, 0.17, '#d7ad60')
      }
    } else if (shop) shelf(r.x, r.z, r.d, true)
    else {
      box(r.x, 0.64, r.z, r.w, 1, r.d, tone)
      box(r.x, 1.16, r.z, r.w + 0.05, 0.08, r.d + 0.07, porcelain)
      for (const x of [-2, 0, 2]) {
        box(x, 1.45, r.z, 0.12, 0.51, 0.092, iron)
        box(x, 1.61, r.z, 0.69, 0.42, 0.095, '#272d30')
        box(x, 1.59, r.z + 0.051, 0.51, 0.064, 0.016, iron)
      }
    }
  }
  if (kind !== 'hall' && kind !== 'bank') shelf(0, -3.23, 6.6, false)
  if (kind === 'bank')
    for (const x of [-2.25, 0, 2.25]) {
      rear.box(x, 1.34, 0.04, 1.93, 2.32, 0.05, '#b8bdb2')
      rear.panel(x, 1.65, 0.08, 1.68, 0.7, sign(x < 0 ? 'ВКЛАДЫ' : x > 0 ? 'ПЕРЕВОДЫ' : 'КАССА', tone))
    }
  return mesh
}
