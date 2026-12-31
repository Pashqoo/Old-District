import { road, roadWidth } from '../../world/quarter.ts'
import { paint, random } from './materials.ts'

// One strip between the two corners. Keep repairs and drain covers fixed in world space.
export function streetSurface(base: HTMLCanvasElement) {
  const rand = random(677)
  const meter = 64
  const w = roadWidth * meter,
    h = (road * 2 - roadWidth) * meter
  const pools = paint(w, h, (c) => {
    c.fillStyle = '#242424'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 38; i++) {
      const side = rand() < 0.5 ? 1 : -1
      const x = w / 2 + side * (w * 0.39 + rand() * 53 - 25),
        y = rand() * h
      const r = 12 + rand() * 43
      c.fillStyle = rand() < 0.7 ? '#d9d9d9' : '#858585'
      c.beginPath()
      for (let k = 0; k < 52; k++) {
        const a = (k * Math.PI) / 26,
          f = 0.77 + rand() * 0.28
        c.lineTo(x + r * Math.cos(a) * f, y + r * 2.7 * Math.sin(a) * f)
      }
      c.fill()
    }
  })
  const asphalt = paint(w, h, (c) => {
    c.save()
    c.scale(0.5, 0.5)
    c.fillStyle = c.createPattern(base, 'repeat')!
    c.fillRect(0, 0, w * 2, h * 2)
    c.restore()
    for (let i = 0; i < 18; i++) {
      const x = rand() * w,
        y = rand() * h
      const dx = rand() * 130 + 40,
        dy = rand() * 100 + 40
      c.beginPath()
      for (let j = 0; j < 40; j++) {
        const a = (j * Math.PI) / 20
        c.lineTo(
          x + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.35 * dx + rand() * 6,
          y + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.35 * dy + rand() * 5,
        )
      }
      c.closePath()
      c.strokeStyle = '#211c1866'
      c.lineWidth = 1.5
      c.stroke()
      c.fillStyle = rand() < 0.65 ? '#2222294c' : '#b9b8ab30'
      c.fill()
    }
    for (const x of [0, w, 0.17 * w, 0.32 * w, 0.68 * w, 0.83 * w]) {
      const g = c.createLinearGradient(x - 44, 0, x + 44, 0)
      g.addColorStop(0, '#0000')
      g.addColorStop(0.5, x === 0 || x === w ? '#24180ba8' : '#18181f30')
      g.addColorStop(1, '#0000')
      c.fillStyle = g
      c.fillRect(x - 44, 0, 88, h)
    }
    for (let i = 0; i < 32; i++) {
      let x = rand() * w,
        y = rand() * h
      const angle = rand() * 6
      c.beginPath()
      c.moveTo(x, y)
      for (let j = 0; j < 36; j++) {
        x += Math.cos(angle) * 6 + rand() * 14 - 7
        y += Math.sin(angle) * 6 + rand() * 14 - 7
        c.lineTo(x, y)
      }
      c.strokeStyle = '#282621ad'
      c.lineWidth = 0.5 + rand() * 1.7
      c.stroke()
    }
    for (const [x, z] of [
      [0.64, 4],
      [0.21, -9],
      [0.44, 11],
    ]) {
      c.save()
      c.translate(x * w, h / 2 + z * meter)
      for (let i = 0; i < 6; i++) {
        c.beginPath()
        c.arc(0, 0, 24 - i * 1.1, 0, Math.PI * 2)
        c.fillStyle = ['#48453d', '#2d2724', '#695c4e', '#211d1a', '#564f44', '#383431'][i]
        c.fill()
      }
      c.strokeStyle = '#8c7965'
      c.lineWidth = 1.05
      for (let i = 0; i < 4; i++) {
        c.beginPath()
        c.arc(0, 0, 4 * i + 4, 0, Math.PI * 2)
        c.stroke()
      }
      for (let i = 0; i < 8; i++) {
        c.rotate(Math.PI / 4)
        c.fillStyle = '#675745'
        c.fillRect(3, -0.89, 16, 1.78)
      }
      c.restore()
    }
    function stripe(x: number, y: number, width: number, length: number) {
      c.fillStyle = '#e2deccce'
      c.fillRect(x, y, width, length)
      c.fillStyle = '#3c393583'
      for (let i = 0; i < width * length * 0.085; i++)
        c.fillRect(x + rand() * width, y + rand() * length, rand() * 3, rand() * 4)
    }
    for (let z = -19; z <= 19; z += 4) stripe(w / 2 - 3.5, h / 2 + (z - 1) * meter, 7, 2 * meter)
    for (const side of [-1, 1])
      for (let i = 0; i < 10; i++)
        stripe((0.66 + i * 0.9) * meter, h / 2 + (side * 18.8 - 1.5) * meter, 0.47 * meter, 3 * meter)
    const p = c.getImageData(0, 0, w, h)
    for (let i = 0; i < p.data.length; i += 4) {
      const n = (rand() - 0.5) * 18
      for (let j = 0; j < 3; j++) p.data[i + j] += n
    }
    c.putImageData(p, 0, 0)
  })
  return { pools, asphalt }
}
