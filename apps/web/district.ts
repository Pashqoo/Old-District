import { advertising } from './billboards.ts'
import { workshop } from '../../world/places.ts'
import { places } from './places.ts'
import { details } from './details.ts'
import { garageGraffiti } from './graffiti.ts'
import { firTree } from './fir.ts'
import {
  benches,
  forecourt,
  outageBlock,
  parking,
  curb,
  sidewalkHeight,
  blocks,
  garages,
  lamps,
  lawns,
  market,
  road,
  roadWidth,
} from '../../world/quarter.ts'
import { fireworksBox, parkingLot } from './plaza.ts'
import { storefront } from './storefront.ts'
import { streetSurface } from './road.ts'
import { playground } from './playground.ts'
import { autumn } from './autumn.ts'
import { houseFronts } from './house.ts'
import { Mesh, type V } from './geometry.ts'
import { brickwork, facade, litWindows, photograph, random } from './materials.ts'
import roadPhoto from '../../assets/asphalt_04.webp'
import pavementPhoto from '../../assets/concrete_pavement_02.webp'
import lawnPhoto from '../../assets/forest_leaves_02.webp'
import plasterPhoto from '../../assets/concrete_wall_006.webp'
import steelPhoto from '../../assets/blue_metal_plate.webp'

export async function district(progress: (fraction: number) => Promise<void>) {
  const fixtures: V[] = []
  const porch = new Set<HTMLCanvasElement>()
  const windows = new Map<HTMLCanvasElement, HTMLCanvasElement>()
  const mesh = new Mesh(),
    rand = random(84)
  const ground = mesh.ground.bind(mesh),
    box = mesh.box.bind(mesh),
    rod = mesh.rod.bind(mesh)
  const [grass, paving, asphalt, concrete, garageDoor] = await Promise.all([
    photograph(lawnPhoto, 768, '#7e7944', '#50522538'),
    photograph(pavementPhoto, 768, '#a69f91'),
    photograph(roadPhoto, 512, '#646365', '#1316223d'),
    photograph(plasterPhoto, 768, '#908a7c'),
    photograph(steelPhoto, 512, '#516974', '#9b8d734d'),
  ])
  await progress(0.15)
  const brick = brickwork()
  const steel = '#445450',
    cream = '#e9dcba',
    dark = '#293638'
  ground(0, 0, 180, 180, grass, -0.04, 5)
  const inner = road - roadWidth / 2
  const street = streetSurface(asphalt)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) ground(s * road, t * road, roadWidth, roadWidth, asphalt, 0, 4)
    mesh.quad(
      [s * inner, 0, s * inner],
      [s * curb, 0, s * inner],
      [s * curb, 0, -s * inner],
      [s * inner, 0, -s * inner],
      street.asphalt,
    )
    mesh.quad(
      [-s * inner, 0, s * inner],
      [-s * inner, 0, s * curb],
      [s * inner, 0, s * curb],
      [s * inner, 0, s * inner],
      street.asphalt,
    )
  }
  ground(0, 0, inner * 2, inner * 2, paving, sidewalkHeight, 2.5)
  for (const s of [-1, 1]) {
    ground(s * (curb + 2), 0, 4, curb * 2, paving, sidewalkHeight, 2.5)
    if (s === 1) ground(0, s * (curb + 2), 2 * curb + 8, 4, paving, sidewalkHeight, 2.5)
    else
      ground(
        (parking.approach - curb - 4) / 2,
        -curb - 2,
        curb + 4 + parking.approach,
        4,
        paving,
        sidewalkHeight,
        2.5,
      )
  }
  for (const lawn of lawns) ground(lawn.x, lawn.z, lawn.w, lawn.d, grass, sidewalkHeight + 0.02, 3)
  for (const sign of [-1, 1]) {
    for (const edge of [inner, curb]) {
      for (let i = -edge + 0.5; i < edge; i++) {
        const color = i % 3 === 0.5 ? '#bfb9ab' : '#b0a998'
        box(sign * edge, 0.065, i, 0.22, 0.14, 0.983, color)
        if (sign === -1 && edge === curb && i >= parking.left && i <= parking.right) continue
        box(i, 0.065, sign * edge, 0.983, 0.14, 0.22, color)
      }
    }
  }
  await progress(0.3)
  const frontage = houseFronts(mesh, fixtures, windows, porch, concrete)
  for (const [index, b] of blocks.entries()) {
    if (index % 2 === 0) await progress(0.4 + (0.35 * index) / blocks.length)
    const w = b.w,
      d = b.d
    const front = facade(Math.max(3, Math.round(w / 3.2)), index + 2)
    const side = facade(Math.max(3, Math.round(d / 3.2)), index + 45)
    windows.set(front, litWindows(front, index + 2))
    windows.set(side, litWindows(side, index + 45))
    if (index === outageBlock) {
      frontage.circuit.add(front)
      frontage.circuit.add(side)
    }
    const h = 15
    box(b.x, h / 2, b.z, w, h, d, '#afa496')
    box(b.x, h + 0.13, b.z, w + 0.65, 0.32, d + 0.65, '#605e58')
    box(b.x, 0.4, b.z, w + 0.1, 0.8, d + 0.1, '#737269')
    for (let t = -1; t <= 1; t += 2) {
      const z = b.z + t * (d / 2 + 0.015),
        x = b.x + t * (w / 2 + 0.015)
      const detailed = frontage(b, t, index)
      if (!detailed || w <= d)
        mesh.quad(
          [b.x - w / 2, 0.72, z],
          [b.x + w / 2, 0.72, z],
          [b.x + w / 2, h, z],
          [b.x - w / 2, h, z],
          front,
        )
      if (!detailed || w > d)
        mesh.quad(
          [x, 0.72, b.z - d / 2],
          [x, 0.72, b.z + d / 2],
          [x, h, b.z + d / 2],
          [x, h, b.z - d / 2],
          side,
        )
    }
    for (let j = 0; j < 3; j++) {
      box(b.x + w * (rand() - 0.5) * 0.8, 15.77, b.z + d * (rand() - 0.5) * 0.8, 1.4, 1.5, 1.4, '#877668')
    }
  }
  // Distant housing closes the sight lines along the four streets.
  const background = facade(12, 86)
  windows.set(background, litWindows(background, 86))
  for (const s of [-1, 1]) {
    for (const a of [-44, 0, 44]) {
      const h = 14 + rand() * 12
      box(s * 74, h / 2, a, 10, h, 44, background)
      box(a, h / 2, s * 72, 44, h, 10, background)
    }
  }
  for (const g of garages) {
    if (g === garages[workshop]) continue
    box(g.x, 1.46, g.z, g.w, 2.92, g.d, '#948679')
    box(g.x, 2.94, g.z, 4, 0.17, g.d + 0.25, steel)
    for (const s of [-1, 1]) {
      box(g.x + 0.9 * s, 1.27, g.z + 3.03, 1.76, 2.54, 0.12, garageDoor)
    }
    for (const side of [-1, 1]) {
      const door = g.x + side * 0.9
      for (const depth of [0.4, 1.42, 2.38]) {
        box(door, depth, g.z + 3.1, 1.74, 0.043, 0.045, '#403d37')
        box(door + 0.77 * side, depth, g.z + 3.14, 0.085, 0.189, 0.067, '#524335')
      }
      box(g.x + 0.19 * side, 1.43, g.z + 3.14, 0.052, 0.23, 0.09, '#382f26')
      box(door, 2.14, g.z + 3.12, 0.33, 0.13, 0.042, '#d7cdb5')
    }
    box(g.x, 2.71, g.z + 3.06, 3.8, 0.084, 0.093, '#544138')
  }
  await progress(0.75)
  advertising(mesh)
  garageGraffiti(mesh, concrete)
  const { x, z, w, d } = market
  box(x, 2.5, z, w, 5, d, brick)
  box(x, 4.82, z, w + 0.5, 0.4, d + 0.45, cream)
  storefront(mesh, fixtures, windows)
  parkingLot(mesh, asphalt, paving)
  fireworksBox(mesh)
  ground(forecourt.x, forecourt.z, forecourt.w, forecourt.d, paving, sidewalkHeight + 0.033, 2.5)
  for (const { x, z } of benches) {
    for (const side of [-0.77, 0.77]) box(x, 0.32, z + side, 0.6, 0.62, 0.094, steel)
    for (let j = 0; j < 3; j++) {
      box(x - 0.17 + j * 0.18, 0.62, z, 0.16, 0.068, 2.1, '#547459')
      box(x - 0.28, 0.78 + j * 0.16, z, 0.07, 0.13, 2.1, '#547459')
    }
  }
  for (const { x, z } of lamps) {
    const dx = Math.abs(x) === 20 ? Math.sign(x) : 0,
      dz = Math.abs(z) === 20 ? Math.sign(z) : 0
    fixtures.push([x + dx * 1.6, 6.83, z + dz * 1.6])
    rod([x, 0, z], [x, 6.6, z], 0.125, steel, 8, 0.069)
    rod([x, 6.5, z], [x + dx * 1.6, 7.05, z + dz * 1.6], 0.065, steel)
    box(
      x + dx * 1.6,
      7,
      z + dz * 1.6,
      0.38 + Math.abs(dx) * 0.65,
      0.21,
      0.38 + Math.abs(dz) * 0.65,
      steel,
    )
    box(
      x + dx * 1.6,
      6.87,
      z + dz * 1.6,
      0.31 + Math.abs(dx) * 0.6,
      0.08,
      0.31 + Math.abs(dz) * 0.6,
      '#ffe7b0',
    )
  }
  for (const s of [-1, 1]) {
    for (let k = -16; k < 16; k++) {
      const sag = (a: number) => 6.1 + (((a + 16) % 16) - 8) ** 2 * 0.007
      rod([20 * s, sag(k), k], [20 * s, sag(k + 1), k + 1], 0.012, dark, 3)
      rod([k, sag(k), 20 * s], [k + 1, sag(k + 1), 20 * s], 0.012, dark, 3)
    }
  }
  await progress(0.9)
  details(mesh, places(mesh, fixtures, windows))
  const soil = playground(mesh)
  const cutouts = autumn(mesh)
  await progress(1)
  return {
    screen: frontage.screen,
    circuit: frontage.circuit,
    tv: frontage.tv,
    entryLights: frontage.entryLights,
    decorate: firTree(mesh, cutouts),
    mesh,
    fixtures,
    windows,
    asphalt,
    grass,
    paving,
    soil,
    cutouts,
    street,
    porch,
  }
}
