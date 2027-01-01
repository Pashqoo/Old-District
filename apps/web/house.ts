import { replaced } from '../../world/doors.ts'
import { outageBlock, entrances, type Rect } from '../../world/quarter.ts'
import type { Mesh, Paint, V } from './geometry.ts'
import { paint, random } from './materials.ts'

// Map one metre of facade to 80 texels. The balcony and sill geometry uses the same grid.
const scale = 80
const floor = 2.85
const plaster = ['#c7bfad', '#c3bcab', '#bcb7aa', '#c9c4b8', '#b9b29f']
const addresses = [
  ['МИРА', 7],
  ['ЮЖНАЯ', 3],
  ['СОСНОВАЯ', 12],
  ['СОСНОВАЯ', 14],
  ['МИРА', 8],
  ['ЛЕСНАЯ', 5],
  ['ЮЖНАЯ', 4],
  ['ЮЖНАЯ', 2],
] as const
const rails = ['#647b7a', '#93826b', '#a6a69a', '#976956', '#5c726c']
type Pen = CanvasRenderingContext2D
function wear(c: Pen, amount: number, seed: number) {
  const rand = random(seed)
  const { width: w, height: h } = c.canvas
  for (let i = 0; i < (w * h) / 1500; i++) {
    const x = rand() * w,
      y = rand() * h,
      r = rand() * 55 + 2
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, rand() < 0.52 ? '#1a140f15' : '#fff9de12')
    g.addColorStop(1, '#0000')
    c.fillStyle = g
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const pixels = c.getImageData(0, 0, w, h)
  const data = pixels.data
  for (let i = 0; i < data.length; i += 4) {
    const n = (rand() - 0.5) * amount * (rand() < 0.045 ? 3 : 1)
    data[i] += n
    data[i + 1] += n
    data[i + 2] += n
  }
  c.putImageData(pixels, 0, 0)
}

function wall(
  accent: string,
  seed: number,
  concrete: HTMLCanvasElement,
  windows: Map<HTMLCanvasElement, HTMLCanvasElement>,
) {
  const rand = random(seed)
  const w = Math.round(28.8 * scale),
    h = 15 * scale
  const glow = paint(w / 2, h / 2, (c) => {
    c.fillStyle = 'black'
    c.fillRect(0, 0, w, h)
  })
  const lit = glow.getContext('2d')!
  lit.scale(0.5, 0.5)
  const face = paint(w, h, (c) => {
    c.fillStyle = '#b8b2a1'
    c.fillRect(0, 0, w, h)
    for (const a of [4.8, 14.4, 24]) {
      const center = Math.round(a * scale)
      for (let j = 0; j < 5; j++) {
        const y = h - 51 - (j + 1) * 228
        for (const offset of [-256, 0, 256]) {
          const x = center + offset
          c.fillStyle = offset === 0 ? accent : plaster[Math.floor(rand() * plaster.length)]
          c.fillRect(x - 128, y, 256, 228)
          c.fillStyle = '#382e2466'
          c.fillRect(x - 128, y, 4, 228)
          c.fillRect(x - 128, y, 256, 3)
          c.fillStyle = '#fff5dc44'
          c.fillRect(x - 124, y + 4, 2, 224)
          c.fillRect(x - 124, y + 3, 252, 2)
          for (let i = 0; i < 42; i++) {
            c.fillStyle = rand() < 0.4 ? '#eee5d31a' : '#35291f14'
            c.fillRect(x - 126 + rand() * 248, y + 3, rand() * 8, rand() * 160)
          }
          if (!j && !offset) continue
          const frame = rand() < 0.3 ? '#6a5441' : '#e0ddcd'
          const on = rand() < 0.36
          const heat = rand() < 0.8 ? '#ffd790' : '#f6edd6'
          const span = offset === 0 ? 2 : 3
          const left = Math.max(12, Math.min(w - 12 - span * 50, x - span * 25))
          const top = y + 49
          c.fillStyle = '#413c35'
          c.fillRect(left - 5, top - 5, span * 50 + 10, 134)
          c.fillStyle = frame
          c.fillRect(left, top, span * 50, 124)
          const light = lit.createLinearGradient(0, top, 0, top + 124)
          light.addColorStop(0, heat)
          light.addColorStop(0.62, '#ce8f4e')
          light.addColorStop(1, '#5e3b27')
          const glass = c.createLinearGradient(0, top, 0, top + 124)
          glass.addColorStop(0, j > 2 ? '#81929a' : '#53636b')
          glass.addColorStop(0.6, '#35424a')
          glass.addColorStop(1, '#222929')
          for (let k = 0; k < span; k++) {
            const l = left + 5 + k * 50
            c.fillStyle = glass
            c.fillRect(l, top + 5, 41, 113)
            if (on) {
              lit.fillStyle = light
              lit.fillRect(l, top + 5, 41, 113)
            }
            if (rand() < 0.69) {
              const curtain = rand() < 0.5 ? '#e1dac6' : '#bcb4a8'
              const size = 5 + rand() * 33
              for (let i = 0; i < size; i += 2) {
                c.globalAlpha = 0.22 + rand() * 0.53
                c.fillStyle = curtain
                c.fillRect(l + (k === 0 ? i : 39 - i), top + 6, 2, 111)
              }
              c.globalAlpha = 1
            }
            if (k === span - 1) {
              c.fillStyle = frame
              c.fillRect(l, top + 38, 41, 4)
              lit.fillStyle = 'black'
              lit.fillRect(l, top + 38, 41, 4)
            }
            if (rand() < 0.42) {
              c.fillStyle = '#43342c'
              c.fillRect(l + 10, top + 108, 15, 10)
              for (let i = 0; i < 15; i++) {
                c.fillStyle = rand() < 0.5 ? '#273625' : '#404832'
                const px = l + rand() * 25 + 5,
                  py = top + 86 + rand() * 23
                c.fillRect(px, py, 6, 6)
                lit.fillStyle = '#21160e'
                lit.fillRect(px, py, 6, 6)
              }
            }
          }
          const shade = c.createLinearGradient(0, top + 124, 0, top + 190)
          shade.addColorStop(0, '#2c221b80')
          shade.addColorStop(1, '#291d1000')
          c.fillStyle = shade
          c.fillRect(left - 6, top + 124, span * 50 + 12, 66)
          for (let k = 0; k < 15; k++) {
            c.fillStyle = '#211d160d'
            c.fillRect(left + rand() * span * 50, top + 126, rand() * 6, rand() * 88)
          }
        }
      }
      const shade = c.createLinearGradient(0, h - 278, 0, h)
      shade.addColorStop(0, '#17130e00')
      shade.addColorStop(1, '#191712b8')
      c.fillStyle = shade
      c.fillRect(center - 384, h - 278, 768, 278)
    }
    c.save()
    c.globalCompositeOperation = 'overlay'
    c.globalAlpha = 0.54
    c.scale(0.56, 0.56)
    c.fillStyle = c.createPattern(concrete, 'repeat')!
    c.fillRect(0, 0, w * 2, h * 2)
    c.restore()
    wear(c, 22, 117)
  })
  windows.set(face, glow)
  return face
}
function plaque(title: string, sub: string) {
  return paint(512, 196, (c) => {
    c.fillStyle = '#173e60'
    c.fillRect(0, 0, 512, 196)
    c.strokeStyle = '#e2e4d7'
    c.lineWidth = 5
    c.strokeRect(9, 9, 494, 178)
    c.fillStyle = '#f6f2de'
    c.textAlign = 'center'
    c.font = 'bold 76px Arial'
    c.fillText(title, 256, 94, 452)
    c.font = 'bold 47px Arial'
    c.fillText(sub, 256, 154, 438)
    wear(c, 14, 23)
  })
}
function notices() {
  const rand = random(64)
  return paint(640, 512, (c) => {
    c.fillStyle = '#534a38'
    c.fillRect(0, 0, 640, 512)
    const titles = ['РЕМОНТ', 'СНИМУ', 'СОБРАНИЕ', 'КЛЮЧИ', 'ПРОДАМ', 'ВНИМАНИЕ']
    for (let i = 0; i < 13; i++) {
      c.save()
      c.translate(25 + (i % 4) * 143 + rand() * 31, 16 + Math.floor(i / 4) * 144 + rand() * 32)
      c.rotate(rand() * 0.22 - 0.11)
      c.fillStyle = ['#ece4cb', '#d2c49a', '#b0c5bf', '#ddcbaf'][i % 4]
      c.fillRect(0, 0, 135, 174)
      c.fillStyle = i % 3 ? '#252b35' : '#962e23'
      c.font = 'bold 23px Arial'
      c.fillText(titles[i % 6], 7, 27, 120)
      c.fillStyle = '#413f36'
      for (let k = 0; k < 11; k++) c.fillRect(9, 40 + k * 8, rand() * 56 + 62, 3)
      for (let k = 0; k < 7; k++) c.fillRect(18 + k * 17, 136, 1.5, 38)
      c.restore()
    }
    wear(c, 26, 34)
  })
}

// Three entrance bays share a texture. Keep stairwells aligned with the simulation's doors.
export function houseFronts(
  mesh: Mesh,
  fixtures: V[],
  windows: Map<HTMLCanvasElement, HTMLCanvasElement>,
  porch: Set<HTMLCanvasElement>,
  concrete: HTMLCanvasElement,
) {
  const walls = ['#9c735c', '#758989', '#a59876'].map((accent, i) =>
    wall(accent, 446 + i * 27, concrete, windows),
  )
  const plates = new Map<string, HTMLCanvasElement>()
  function plate(title: string, sub: string) {
    const key = title + sub
    if (!plates.has(key)) {
      const map = plaque(title, sub)
      plates.set(key, map)
      porch.add(map)
    }
    return plates.get(key)!
  }
  const rand = random(58)
  const blue = '#375554',
    iron = '#363b38',
    cream = '#cccaba'
  const board = notices()
  const screen = paint(128, 96, (c) => {
    c.fillStyle = '#365567'
    c.fillRect(0, 0, 128, 96)
    c.fillStyle = '#90c9e6'
    c.fillRect(7, 6, 114, 81)
    c.fillStyle = '#365167'
    c.beginPath()
    c.arc(64, 43, 17, 0, Math.PI * 2)
    c.fill()
    c.fillRect(39, 60, 54, 27)
    c.fillStyle = '#e6decb'
    c.fillRect(10, 73, 102, 7)
  })
  windows.set(screen, screen)
  const tv = paint(screen.width, screen.height, (c) => c.drawImage(screen, 0, 0))
  windows.set(tv, tv)
  // Keep the affected house on a separate material without duplicating facade textures.
  const circuit = new Set([walls[0], tv])
  const entryLights = new Set<V>()
  const doors = ['#2f554f', '#405464', '#644739'].map((color) =>
    paint(512, 512, (c) => {
      c.fillStyle = color
      c.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 850; i++) {
        c.fillStyle = rand() < 0.5 ? '#a56b4344' : '#e0e0cb40'
        c.fillRect(rand() * 512, 512 - 512 * rand() ** 3, rand() * 6, rand() * 7)
      }
      wear(c, 28, 21)
    }),
  )
  const stone = paint(512, 160, (c) => {
    c.drawImage(concrete, 0, 0, 512, 512)
    wear(c, 22, 81)
  })
  doors.forEach((door) => porch.add(door))
  porch.add(board)
  porch.add(stone)
  const render = (b: Rect, side: number, index: number) => {
    if (!addresses[index] || (index >= 2 && side !== -Math.sign(b.w > b.d ? b.z : b.x))) return false
    const wide = b.w > b.d
    const length = wide ? b.w : b.d
    const start = -length / 2,
      end = length / 2
    const direction = wide ? side : -side
    function point(a: number, y: number, out: number): V {
      return wide
        ? [b.x + a, y, b.z + side * (b.d / 2 + out)]
        : [b.x + side * (b.w / 2 + out), y, b.z + a]
    }
    const box = (a: number, y: number, out: number, w: number, h: number, d: number, mat: Paint) => {
      const [x, cy, z] = point(a, y, out)
      mesh.box(x, cy, z, wide ? w : d, h, wide ? d : w, mat)
    }
    function panel(a: number, y: number, out: number, w: number, h: number, mat: Paint) {
      const l = a - (direction * w) / 2,
        r = a + (direction * w) / 2
      mesh.quad(
        point(l, y - h / 2, out),
        point(r, y - h / 2, out),
        point(r, y + h / 2, out),
        point(l, y + h / 2, out),
        mat,
      )
    }
    const u = ((index % 3) * 9.6 + 0.8) / 28.8
    mesh.quad(
      point(start, 0, 0.025),
      point(end, 0, 0.025),
      point(end, 15, 0.025),
      point(start, 15, 0.025),
      index === outageBlock ? walls[0] : walls[1 + (index % 2)],
      u + length / 28.8,
      1,
      u,
    )
    const rand = random(index * 37 + 58)
    box(0, 0.42, 0.056, length, 0.84, 0.075, '#5e6057')
    box(0, 0.84, 0.1, length, 0.046, 0.16, '#73756e')
    box(0, 14.85, 0.14, length, 0.26, 0.24, '#69665d')
    for (const [i, z] of entrances(b).entries()) {
      for (let j = 0; j < 5; j++) {
        const y = 0.6375 + j * floor
        for (const d of [-3.2, 0, 3.2]) {
          if ((!d && !j) || z + d > end - 0.7) continue
          const windowZ = Math.max(start + 1.09, Math.min(end - 1.09, z + d))
          box(windowZ, y + 0.68, 0.11, d ? 2.16 : 1.55, 0.075, 0.27, '#aba99d')
          for (const side of [-1, 1])
            box(windowZ + side * (d ? 1.005 : 0.7), y + 1.462, 0.063, 0.071, 1.62, 0.092, '#908e82')
        }
        if (j >= 1 && (i + index + j * 2) % 6 === 1) {
          box(z - 3.18, y + 1.31, 0.088, 0.826, 0.636, 0.12, '#323132')
          panel(z - 3.18, y + 1.31, 0.154, 0.741, 0.548, index === outageBlock ? tv : screen)
        }
        if (!j || z + 3.2 > end - 1.1) continue
        const center = Math.min(z + 3.2, end - 1.51)
        const tone = rails[Math.floor(rand() * rails.length)]
        box(center, y + 0.09, 0.63, 2.96, 0.14, 1.25, '#837f74')
        box(center, y + 1.16, 1.19, 2.89, 0.058, 0.085, iron)
        const open = rand() < 0.28
        if (!open) box(center, y + 0.65, 1.17, 2.84, 0.91, 0.061, tone)
        for (let k = 0; k < 19; k += open ? 1 : 3) {
          const l = center - 1.38 + k * 0.153
          mesh.quad(
            point(l, y + 0.16, 1.21),
            point(l + 0.028, y + 0.16, 1.21),
            point(l + 0.028, y + 1.15, 1.21),
            point(l, y + 1.15, 1.21),
            open ? iron : '#565a51',
          )
        }
        for (const s of [-1, 1]) {
          box(center + 1.411 * s, y + 0.64, 0.63, 0.055, 1.04, 1.16, tone)
          box(center + 1.41 * s, y + 1.16, 0.63, 0.08, 0.063, 1.21, iron)
        }
        if (!open && rand() < 0.72) {
          const trim = rand() < 0.55 ? '#c2baa7' : '#765541'
          for (let k = 0; k < 5; k++) box(center - 1.4 + k * 0.7, y + 1.99, 1.18, 0.06, 1.68, 0.06, trim)
          for (const h of [1.23, 2.43, 2.82]) box(center, y + h, 1.18, 2.86, 0.06, 0.065, trim)
          box(center, y + 2.86, 0.63, 3, 0.072, 1.3, iron)
          for (const s of [-1, 1]) box(center + s * 1.41, y + 1.99, 0.64, 0.06, 1.6, 0.059, trim)
        } else if (j === 2 || j === 3) {
          box(center - 0.36, y + 0.98, 1.3, 0.77, 0.31, 0.06, '#923f30')
          box(center + 0.27, y + 0.91, 1.3, 0.45, 0.46, 0.06, '#b3b0a1')
        }
        if ((index + i + j) % 4 === 0) {
          mesh.rod(point(center + 1, y + 1.81, 1.23), point(center + 1, y + 1.97, 1.58), 0.067, iron)
          mesh.rod(
            point(center + 1, y + 1.97, 1.58),
            point(center + 1, y + 2.026, 1.71),
            0.12,
            '#d7d4c8',
            14,
            0.398,
          )
          mesh.rod(point(center + 1, y + 1.7, 1.64), point(center + 1, y + 2, 1.99), 0.02, iron)
        } else if (open || j === 1) {
          mesh.rod(
            point(center - 1.42, y + 1.89, 1.36),
            point(center + 1.42, y + 1.89, 1.36),
            0.012,
            iron,
            4,
          )
          for (let n = 0; n < 4; n++) {
            const a = center - 1 + n * 0.625
            const color = ['#ced9d5', '#768796', '#c8a9a2', '#ddd8bf'][(n + i + j) % 4]
            box(a, y + 1.55, 1.36, 0.431, 0.68, 0.019, color)
            box(a, y + 1.78, 1.36, 0.568, 0.22, 0.022, color)
            for (const s of [-1, 1]) box(a + s * 0.164, y + 1.89, 1.36, 0.036, 0.097, 0.04, '#9b7954')
          }
        }
        if (rand() < 0.4) {
          box(z - 2.02, y + 1.27, 0.25, 0.78, 0.51, 0.42, '#cecaba')
          for (let k = 0; k < 8; k++)
            box(z - 2.13, y + 1.1 + k * 0.047, 0.47, 0.42, 0.017, 0.024, '#585d55')
        }
      }
      if (replaced(index, side, z)) continue
      const pipe = z - 1.82
      mesh.rod(point(pipe, 0.47, 0.21), point(pipe, 15, 0.21), 0.089, '#736d5d', 9)
      for (let k = 0; k < 6; k++) box(pipe, 0.81 + k * 2.7, 0.21, 0.23, 0.06, 0.23, iron)
      mesh.rod(point(pipe, 0.47, 0.21), point(pipe, 0.32, 0.46), 0.09, iron)
      box(z, 1.56, 0.14, 2.2, 2.61, 0.3, '#69665e')
      box(z, 1.54, 0.31, 1.96, 2.43, 0.07, '#202421')
      panel(z, 1.55, 0.353, 1.82, 2.31, doors[(index + 1) % 3])
      box(z + 0.24, 1.54, 0.378, 0.037, 2.3, 0.05, iron)
      for (const v of [-0.84, 0.85]) box(z + v, 1.55, 0.37, 0.036, 2.3, 0.052, blue)
      box(z, 2.83, 0.81, 3.25, 0.18, 1.7, stone)
      box(z, 2.943, 0.82, 3.34, 0.056, 1.79, iron)
      box(z, 2.71, 0.89, 0.52, 0.085, 0.23, '#fff2cb')
      const light = point(z, 2.66, 0.89)
      fixtures.push(light)
      if (index === outageBlock) entryLights.add(light)
      for (const side of [-1, 1]) {
        mesh.rod(point(z + side * 1.04, 2.21, 0.2), point(z + side * 1.04, 2.768, 1.36), 0.029, iron)
        for (let j = 0; j < 3; j++) box(z + side * 0.86, 0.64 + 0.83 * j, 0.39, 0.066, 0.147, 0.05, iron)
      }
      box(z, 0.201, 0.86, 2.89, 0.157, 1.51, stone)
      box(z, 0.341, 0.721, 2.61, 0.14, 1.17, stone)
      box(z + 0.02, 1.44, 0.42, 0.042, 0.38, 0.07, cream)
      box(z + 0.49, 1.69, 0.404, 0.22, 0.38, 0.046, iron)
      for (let k = 0; k < 12; k++)
        box(
          z + 0.43 + (k % 3) * 0.058,
          1.59 + Math.floor(k / 3) * 0.049,
          0.434,
          0.038,
          0.03,
          0.015,
          cream,
        )
      panel(
        z - 0.35,
        2.22,
        0.398,
        0.76,
        0.29,
        plate('ПОДЪЕЗД ' + (i + 1), 'кв. ' + (20 * i + 1) + ' – ' + (20 * i + 20)),
      )
      const notice = z + (z + 2.25 > end ? -1.68 : 1.68)
      box(notice, 1.76, 0.114, 1.09, 0.917, 0.116, blue)
      panel(notice, 1.76, 0.18, 1, 0.821, board)
      if ((i === 0 || i === 3) && z + 3.35 < end) {
        const [street, number] = addresses[index]
        panel(z + 2.55, 3.06, 0.22, 1.55, 0.59, plate(street, 'УЛИЦА     ' + number))
      }
      for (let k = -1; k <= 1; k++) {
        box(Math.max(z - 3.15, start + 1.09) + k * 0.47, 1.94, 0.18, 0.027, 1.54, 0.035, iron)
        box(Math.max(z - 3.15, start + 1.09), 1.94 + k * 0.46, 0.18, 1.91, 0.026, 0.035, iron)
      }
    }
    return true
  }
  return Object.assign(render, { screen, tv, circuit, entryLights })
}
