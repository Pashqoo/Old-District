import { courtyard } from '../../world/quarter.ts'
import type { Mesh, V } from './geometry.ts'
import { paint, random } from './materials.ts'

export function playground(mesh: Mesh) {
  const { swings, sandpit, climbingFrame: arch, lawn } = courtyard
  const red = '#a64229',
    blue = '#2c737a',
    yellow = '#d29837',
    metal = '#544338'
  const box = mesh.box.bind(mesh),
    rod = mesh.rod.bind(mesh)
  const rand = random(526)
  const soil = paint(768, 512, (c) => {
    c.fillStyle = '#857045'
    c.fillRect(0, 0, 768, 512)
    for (let i = 0; i < 710; i++) {
      const x = rand() * 768,
        y = rand() * 512,
        r = rand() * 67
      const shade = c.createRadialGradient(x, y, 0, x, y, r)
      shade.addColorStop(0, rand() < 0.48 ? '#3b2a1c24' : '#ecd29725')
      shade.addColorStop(1, '#44301400')
      c.fillStyle = shade
      c.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
    for (let i = 0; i < 51000; i++) {
      c.fillStyle = rand() < 0.5 ? '#39251144' : '#e6d2ac4a'
      c.fillRect(rand() * 768, rand() * 512, rand() * 4, rand() * 2)
    }
  })
  mesh.ground(lawn.x, swings.z, 7.3, 5.1, soil, 0.144, 5)
  for (const s of [-1, 1]) {
    const z = swings.z + s * (swings.d / 2 - 0.06)
    for (const side of [-1, 1]) {
      const x = swings.x + side * (swings.w / 2 - 0.05)
      rod([x, 0.14, z], [swings.x, 2.81, z], 0.061, blue, 8)
      rod([x, 0.145, z], [x - side * 0.13, 0.54, z], 0.064, metal, 8)
    }
    rod([swings.x - 0.503, 1.31, z], [swings.x + 0.503, 1.31, z], 0.031, red)
    const seat = swings.z + s * 0.87
    for (const side of [-1, 1]) {
      const u = seat + side * 0.31
      rod([swings.x, 2.66, u], [swings.x, 0.64, u], 0.019, metal, 6)
      rod([swings.x, 1.48, u], [swings.x, 0.65, u], 0.032, yellow, 7)
      rod([swings.x, 1, u], [swings.x + 0.17, 1, u], 0.025, red)
      box(swings.x, 2.69, u, 0.18, 0.19, 0.084, metal)
    }
    for (let k = 0; k < 3; k++) box(swings.x + (k - 1) * 0.142, 0.68, seat, 0.137, 0.064, 0.7, red)
    box(swings.x + 0.17, 0.922, seat, 0.056, 0.158, 0.68, red)
    for (const back of [-0.3, 0.3])
      rod([swings.x + 0.17, 1, seat + back], [swings.x + 0.17, 0.65, seat + back], 0.022, metal, 6)
    const f = sandpit.w / 2 - 0.07
    box(sandpit.x, 0.25, sandpit.z + s * f, sandpit.w, 0.25, 0.115, red)
    box(sandpit.x + s * f, 0.25, sandpit.z, 0.118, 0.25, sandpit.d - 0.2, blue)
    box(sandpit.x, 0.405, sandpit.z + s * f, sandpit.w, 0.065, 0.26, yellow)
    box(sandpit.x + s * f, 0.402, sandpit.z, 0.26, 0.065, sandpit.d - 0.405, blue)
    let previous: V | undefined
    for (let i = 0; i <= 12; i++) {
      const angle = (Math.PI * i) / 12
      const x = arch.x + Math.cos(angle) * (arch.w / 2 - 0.05),
        y = 0.15 + Math.sin(angle) * 1.48
      const point: V = [x, y, arch.z + s * 0.43]
      if (previous) rod(previous, point, 0.049, red, 7)
      if (s > 0) rod(point, [x, y, arch.z - 0.43], 0.04, i % 2 ? blue : yellow, 7)
      previous = point
    }
  }
  rod(
    [swings.x, 2.75, swings.z - swings.d / 2],
    [swings.x, 2.75, swings.z + swings.d / 2],
    0.085,
    red,
    10,
  )
  box(sandpit.x, 0.19, sandpit.z, 2.31, 0.17, 2.31, '#c6a971')
  for (let k = 0; k < 130; k++) {
    const x = sandpit.x + rand() * 2.2 - 1.1,
      z = sandpit.z + rand() * 2.2 - 1.1
    box(x, 0.275, z, 0.009 + rand() * 0.035, 0.012, 0.014, k % 2 ? '#8a7149' : '#e2cb94')
  }
  const bucket = sandpit.x + 0.53
  rod([bucket, 0.28, sandpit.z], [bucket, 0.54, sandpit.z], 0.098, red, 10, 0.143)
  rod([bucket, 0.542, sandpit.z], [bucket, 0.543, sandpit.z], 0.127, '#5f2e21', 10)
  box(sandpit.x - 0.42, 0.29, sandpit.z + 0.52, 0.16, 0.026, 0.18, blue)
  rod(
    [sandpit.x - 0.42, 0.293, sandpit.z + 0.45],
    [sandpit.x - 0.42, 0.31, sandpit.z + 0.12],
    0.02,
    yellow,
  )
  return soil
}
