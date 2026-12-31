import {
  forecourt,
  courtyard,
  lawns,
  pavement,
  sidewalkHeight,
  trees,
  type Point,
} from '../../world/quarter.ts'
import type { Mesh, V } from './geometry.ts'
import { paint, random } from './materials.ts'

function bark() {
  const rand = random(824)
  return paint(384, 1024, (c) => {
    c.fillStyle = '#ccc7b5'
    c.fillRect(0, 0, 384, 1024)
    for (let i = 0; i < 1900; i++) {
      c.fillStyle = rand() < 0.52 ? '#3425210f' : '#fff9da14'
      c.fillRect(rand() * 384, rand() * 1024, rand() * 18, rand() * 105)
    }
    for (let i = 0; i < 750; i++) {
      const x = rand() * 384,
        y = rand() * 1024,
        w = rand() ** 3 * 68
      c.fillStyle = rand() < 0.6 ? '#352e29' : '#6f675b'
      c.beginPath()
      c.moveTo(x, y)
      for (let j = 0; j <= 7; j++) c.lineTo(x + (w * j) / 7, y + rand() * (2 + w * 0.14))
      c.lineTo(x + w * 0.6, y - rand() * w * 0.06)
      c.fill()
    }
    for (let i = 0; i < 240; i++) {
      c.fillStyle = rand() < 0.6 ? '#342d27a6' : '#64584da8'
      c.fillRect(rand() * 384, 1024 - 250 * rand() ** 3, rand() * 9, rand() * 206)
    }
  })
}
function foliage(palette: string[], seed: number) {
  const rand = random(seed)
  return paint(512, 512, (c) => {
    function branch(x: number, y: number, a: number, len: number, depth: number) {
      const u = x + len * Math.cos(a),
        v = y + len * Math.sin(a)
      c.strokeStyle = depth > 1 ? '#493529' : '#705533'
      c.lineWidth = 0.85 + depth * 0.77
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(u, v)
      c.stroke()
      if (depth > 0) {
        for (const s of [-1, 0, 1])
          branch(
            u,
            v,
            a + s * (0.41 + rand() * 0.65) + rand() * 0.34 - 0.17,
            len * (0.56 + rand() * 0.27),
            depth - 1,
          )
      } else {
        for (let j = 0; j < 20; j++) {
          c.fillStyle = palette[Math.floor(rand() * palette.length)]
          const f = rand() * Math.PI * 2,
            r = Math.sqrt(rand()) * 46
          c.beginPath()
          c.ellipse(
            u + Math.cos(f) * r,
            v + Math.sin(f) * r,
            3 + rand() * 4,
            7 + rand() * 6,
            rand() * Math.PI,
            0,
            Math.PI * 2,
          )
          c.fill()
        }
      }
    }
    for (let i = 0; i < 5; i++) branch(256, 389, -2.61 + i * 0.51, 88 + rand() * 20, 3)
  })
}
function turf() {
  const rand = random(128)
  return paint(384, 128, (c) => {
    for (let i = 0; i < 186; i++) {
      const x = 56 + rand() * 272,
        h = (16 + rand() ** 2 * 105) * Math.sin((x / 384) * Math.PI) ** 2
      c.fillStyle = ['#7b7234', '#6c6731', '#a18e41', '#51572b', '#bd9e52'][i % 5]
      c.beginPath()
      c.moveTo(x, 128)
      c.lineTo(x + (x - 192) * 0.25 + rand() * 52 - 26, 128 - h)
      c.lineTo(x + 2 + rand() * 4, 128)
      c.fill()
    }
  })
}

export function autumn(mesh: Mesh) {
  const rand = random(1948)
  const leaves = [
    foliage(['#654123', '#98441e', '#b65b20', '#d97721', '#ed9c36', '#ffc559'], 58),
    foliage(['#655325', '#967122', '#be8c24', '#dcaa33', '#f2c451', '#edcf72'], 83),
    foliage(['#474820', '#74702d', '#9c913a', '#bbab40', '#c3a04a', '#ddbf57'], 79),
    foliage(['#3f481e', '#565b23', '#656c30', '#7e8639', '#978e35', '#ac9942'], 37),
  ]
  const grass = turf(),
    trunk = bark()
  const cutouts = new Set([...leaves, grass])
  function fan(
    x: number,
    y: number,
    z: number,
    size: number,
    height: number,
    a: number,
    tilt: number,
    mat: HTMLCanvasElement,
  ) {
    const dx = Math.cos(a) * size,
      dz = Math.sin(a) * size
    const lx = -Math.sin(a) * tilt,
      lz = Math.cos(a) * tilt
    mesh.quad(
      [x - dx, y, z - dz],
      [x + dx, y, z + dz],
      [x + dx + lx, y + height, z + dz + lz],
      [x - dx + lx, y + height, z - dz + lz],
      mat,
    )
  }
  function litter(p: Point, r: number) {
    const a = rand() * Math.PI * 2
    const x = p.x + Math.cos(a) * r,
      z = p.z + Math.sin(a) * r
    const lawn = lawns.some((l) => Math.abs(x - l.x) < l.w / 2 && Math.abs(z - l.z) < l.d / 2)
    const y = (pavement({ x, z }) ? sidewalkHeight : 0) + (lawn ? 0.02 : 0) + 0.009 + rand() * 0.008
    const f = rand() * Math.PI * 2,
      size = 0.028 + rand() * 0.049
    const dx = Math.cos(f) * size,
      dz = Math.sin(f) * size
    mesh.quad(
      [x - dx, y, z - dz],
      [x - dz * 0.53, y + 0.009, z + dx * 0.53],
      [x + dx, y, z + dz],
      [x + dz * 0.6, y + 0.008, z - dx * 0.6],
      ['#ba7723', '#6b4828', '#d0922c', '#9c5922', '#c6a24b'][Math.floor(rand() * 5)],
    )
  }
  for (const p of trees) {
    const { x, z } = p
    const near = Math.max(Math.abs(x), Math.abs(z)) > 11
    const height = 7 + rand() * 4.6
    const base = 0.117 + rand() * 0.091
    const lean = rand() * 0.53 - 0.25
    const mat = leaves[Math.floor(rand() * leaves.length)]
    const at = (y: number, a: number): V => {
      const radius = base * (1 - (y / height) * 0.86)
      return [x + lean * y * 0.2 + Math.cos(a) * radius, y, z + Math.sin(a) * radius]
    }
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5
      const next = a + Math.PI / 5
      mesh.quad(at(0, a), at(0, next), at(height, next), at(height, a), trunk, (i + 1) / 10, 1, i / 10)
    }
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4,
        t = i / 24,
        y = height * (0.45 + t * 0.53),
        r = (1.34 + rand() * 1.8) * (1 - t * 0.58)
      const origin: V = [x + lean * (y - 1.6) * 0.2, y - 1.6, z]
      const end: V = [x + r * Math.cos(a), y, z + r * Math.sin(a)]
      mesh.rod(origin, end, 0.045, '#514135', 4, 0.012)
      for (let j = 0; j < (near ? 4 : 3); j++) {
        fan(
          end[0],
          y - 1.14 + rand() * 0.72,
          end[2],
          1.3 + rand() * 0.63,
          2.4 + rand() * 0.98,
          a + j * 1.14,
          rand() * 2.2 - 1.1,
          mat,
        )
      }
    }
    for (let i = 0; i < (near ? 148 : 82); i++) litter(p, 0.24 + rand() ** 1.4 * 3.1)
  }
  // Narrow planting beds beside the curbs, with breaks at each crossing.
  for (const s of [-1, 1]) {
    for (const axis of [0, 1]) {
      for (let i = 0; i < 260; i++) {
        const along = rand() * 28 - 14,
          across = s * (31.3 + rand() * 0.32)
        const x = axis ? along : across,
          z = axis ? across : along
        fan(x, 0.12, z, 0.15 + rand() * 0.27, 0.17 + rand() * 0.27, rand() * Math.PI, 0.05, grass)
        if (i % 8 === 0) {
          for (let j = 0; j < 3; j++)
            fan(x, 0.08, z, 0.4, 0.36 + rand() * 0.55, j * 1.05, 0.17, leaves[(i % 3) + 1])
        }
      }
    }
  }
  for (const l of lawns) {
    for (let i = 0; i < 1055; i++) {
      const x = l.x + (rand() - 0.5) * l.w,
        z = l.z + (rand() - 0.5) * l.d
      if (
        l === courtyard.lawn &&
        Math.abs(x - l.x) < 3.65 &&
        z > courtyard.swings.z - 2.6 &&
        z < courtyard.swings.z + 2.55
      )
        continue
      if (Math.abs(x - forecourt.x) < forecourt.w / 2 && Math.abs(z - forecourt.z) < forecourt.d / 2)
        continue
      const a = rand() * Math.PI
      fan(x, 0.138, z, 0.18 + rand() * 0.21, 0.12 + rand() * 0.18, a, 0.04, grass)
    }
    for (let i = 0; i < 41; i++) {
      const x = l.x + (rand() - 0.5) * (l.w - 0.6),
        z = l.z + (rand() - 0.5) * (l.d - 0.8)
      if (
        Math.abs(x - forecourt.x) < forecourt.w / 2 + 0.6 &&
        Math.abs(z - forecourt.z) < forecourt.d / 2 + 0.6
      )
        continue
      if (Math.abs(x - l.x) < 3.35 && Math.abs(z - l.z) < 6) continue
      if (
        [courtyard.sandpit, courtyard.climbingFrame].some(
          (p) => Math.abs(p.x - x) < p.w / 2 + 0.63 && Math.abs(p.z - z) < p.d / 2 + 0.63,
        )
      )
        continue
      const mat = leaves[2 + Math.floor(rand() * 2)]
      for (let j = 0; j < 4; j++)
        fan(x, 0, z, 0.46 + rand() * 0.3, 0.56 + rand() * 0.72, j * 0.79, 0.42, mat)
    }
  }
  return cutouts
}
