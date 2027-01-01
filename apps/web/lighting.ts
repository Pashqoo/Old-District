import * as THREE from 'three'
import { paint } from './materials.ts'
import type { V } from './geometry.ts'
import { spec, type Car } from '../../packages/sim/index.ts'
import {
  benches,
  bin,
  fir,
  magnit,
  blocks,
  trees,
  curb,
  lamps,
  courtyard,
  garages,
  type Model,
} from '../../world/quarter.ts'

function glowTexture() {
  return new THREE.CanvasTexture(
    paint(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
      g.addColorStop(0, '#fff')
      g.addColorStop(0.065, '#fff9e6ef')
      g.addColorStop(0.16, '#ffdb8d72')
      g.addColorStop(0.38, '#ffb9512b')
      g.addColorStop(1, '#ffad4500')
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
    }),
  )
}

export function streetLights(scene: THREE.Scene, fixtures: V[], entryLights: Set<V>) {
  const glow = new THREE.SpriteMaterial({
    map: glowTexture(),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const lights = new THREE.Group()
  for (const [x, y, z] of fixtures) {
    const bulb = new THREE.Sprite(glow)
    bulb.position.set(x, y - 0.04, z)
    bulb.scale.setScalar(y > 5 ? 4.7 : 2.4)
    lights.add(bulb)
  }
  scene.add(lights)
  // Bake light pools once. Each street surface uses the same world-space UVs.
  const extent = 100
  const pools = (cut: boolean) =>
    paint(1024, 1024, (c) => {
      c.fillStyle = '#000'
      c.fillRect(0, 0, 1024, 1024)
      c.translate(512, 512)
      c.scale(1024 / extent, 1024 / extent)
      c.globalCompositeOperation = 'lighter'
      for (const fixture of fixtures) {
        if (cut && entryLights.has(fixture)) continue
        const [x, y, z] = fixture
        const size = y > 5 ? 10 : 4
        const g = c.createRadialGradient(x, z, 0, x, z, size)
        g.addColorStop(0, '#ffd891')
        g.addColorStop(0.35, '#c27e38')
        g.addColorStop(0.7, '#48260b')
        g.addColorStop(1, '#000')
        c.fillStyle = g
        c.fillRect(x - size, z - size, size * 2, size * 2)
      }
    })
  const normal = pools(false),
    dark = pools(true)
  const map = new THREE.CanvasTexture(normal)
  map.flipY = false
  map.channel = 1
  const shade = new THREE.CanvasTexture(
    paint(1024, 1024, (c) => {
      c.fillStyle = '#fff'
      c.fillRect(0, 0, 1024, 1024)
      c.translate(512, 512)
      c.scale(1024 / extent, 1024 / extent)
      function spot(x: number, z: number, w: number, d: number) {
        c.save()
        c.translate(x, z)
        c.scale(w, d)
        const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
        g.addColorStop(0, '#000000df')
        g.addColorStop(0.38, '#00000069')
        g.addColorStop(1, '#00000000')
        c.fillStyle = g
        c.fillRect(-1, -1, 2, 2)
        c.restore()
      }
      spot(fir.x, fir.z, 4, 4)
      spot(bin.x, bin.z, 0.65, 0.65)
      for (const p of trees) spot(p.x, p.z, 1.38, 1.38)
      for (const p of benches) spot(p.x, p.z, 0.98, 1.9)
      for (const p of lamps) spot(p.x, p.z, 0.59, 0.59)
      for (const p of [courtyard.swings, courtyard.climbingFrame, courtyard.sandpit])
        spot(p.x, p.z, p.w, p.d)
      for (const p of [...blocks, ...garages, magnit]) {
        for (let i = 1; i <= 16; i++) {
          c.fillStyle = '#00000012'
          c.fillRect(p.x - p.w / 2 - i * 0.13, p.z - p.d / 2 - i * 0.13, p.w + i * 0.26, p.d + i * 0.26)
        }
      }
      for (let i = 1; i <= 7; i++) {
        c.strokeStyle = '#0000001c'
        c.lineWidth = 0.11 * i
        c.strokeRect(-curb, -curb, 2 * curb, 2 * curb)
      }
    }),
  )
  shade.flipY = false
  shade.channel = 1
  const lit: THREE.MeshPhongMaterial[] = []
  function illuminate(
    geometry: THREE.BufferGeometry,
    material: THREE.MeshPhongMaterial,
    details: boolean,
  ) {
    const vertices = geometry.getAttribute('position')
    const uv = new THREE.BufferAttribute(new Float32Array(vertices.count * 2), 2)
    for (let i = 0; i < vertices.count; i++) {
      const triangle = i - (i % 3)
      if (
        details &&
        (vertices.getY(triangle) > 2.76 ||
          vertices.getY(triangle + 1) > 2.76 ||
          vertices.getY(triangle + 2) > 2.76)
      )
        continue
      uv.setXY(i, 0.5 + vertices.getX(i) / extent, 0.5 + vertices.getZ(i) / extent)
    }
    geometry.setAttribute('uv1', uv)
    if (!details) material.aoMap = shade
    material.lightMap = map
    lit.push(material)
  }
  function update(level: number, cut: boolean) {
    const source = cut ? dark : normal
    if (map.image !== source) {
      map.image = source
      map.needsUpdate = true
      lights.children.forEach((lamp, i) => {
        lamp.visible = !cut || !entryLights.has(fixtures[i])
      })
    }
    lights.visible = level > 0
    glow.opacity = level
    for (const mat of lit) mat.lightMapIntensity = level * 3.5
  }
  return { illuminate, update }
}

export function headlightsOn(car: Pick<Car, 'driver' | 'speed'>) {
  return car.driver !== null || car.speed !== 0
}

// Rear lenses in metres, measured on the prepared meshes (rear faces +Z).
const rear = {
  audi: { x: 0.51, y: 0.753, z: 2.13, w: 0.24, h: 0.105 },
  bmw: { x: 0.56, y: 0.72, z: 2.28, w: 0.245, h: 0.106 },
  izh: { x: 0.416, y: 0.49, z: 1.01, w: 0.091, h: 0.092 },
  gazelle: { x: 0.852, y: 1.034, z: 2.663, w: 0.094, h: 0.15 },
  vaz: { x: 0.587, y: 0.643, z: 2.02, w: 0.127, h: 0.083 },
  zaz: { x: 0.403, y: 0.647, z: 1.865, w: 0.061, h: 0.111 },
  zil: { x: 0.744, y: 0.875, z: 2.737, w: 0.238, h: 0.084 },
  uaz: { x: 0.821, y: 0.83, z: 2.141, w: 0.102, h: 0.148 },
}
export function rearLight(car: Car) {
  if (car.braking) return 'stop'
  return headlightsOn(car) || car.id === 'ambulance' ? 'tail' : 'off'
}
function lampMaterial(model: THREE.Group, name: string) {
  const part = model.getObjectByName(name)
  if (part instanceof THREE.Mesh && part.material instanceof THREE.MeshStandardMaterial) {
    part.material = part.material.clone()
    return part.material as THREE.MeshStandardMaterial
  }
}
function tailLights(id: Model, model: THREE.Group, glow: THREE.Texture) {
  const { x, y, z, w, h } = rear[spec(id).model]
  const housing = lampMaterial(model, 'body_lamp_rear')
  const pair = new THREE.Group()
  const texture = new THREE.CanvasTexture(
    paint(64, 48, (c) => {
      c.fillStyle = '#ff8270'
      c.fillRect(0, 0, 64, 48)
      c.fillStyle = '#f51e14'
      c.fillRect(0, 0, 64, 4)
      for (let i = 0; i < 64; i += 4) c.fillRect(i, 0, 1, 48)
      c.fillStyle = '#ffccc2'
      c.fillRect(3, 14, 58, 8)
    }),
  )
  texture.colorSpace = THREE.SRGBColorSpace
  const red = new THREE.MeshBasicMaterial({ map: texture })
  const halo = new THREE.MeshBasicMaterial({
    map: glow,
    color: 0xff1406,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
  const glass = new THREE.PlaneGeometry(w, h)
  const aura = new THREE.PlaneGeometry(1.13, 0.89)
  for (const s of [-1, 1]) {
    if (id === 'izh' && s === 1) continue
    const center = id === 'zil' ? s * x + 0.047 : s * x
    for (const dx of spec(id).model === 'zaz' ? [-0.073, 0.073] : [0]) {
      const lens = new THREE.Mesh(glass, red)
      lens.position.set(center + dx, y, z)
      if (!housing) pair.add(lens)
    }
    const flare = new THREE.Mesh(aura, halo)
    flare.position.set(center, y, z + 0.026)
    pair.add(flare)
  }
  model.add(pair)
  return (car: Car, level: number) => {
    const state = rearLight(car)
    pair.visible = state !== 'off'
    if (housing) housing.emissive.setHex(state === 'stop' ? 0xff3220 : state === 'tail' ? 0xb71008 : 0)
    red.color.set(state === 'stop' ? 0xfff0cc : 0xeb514b)
    halo.opacity = state === 'stop' ? 1 : 0.31 + 0.24 * level
  }
}

export function beaconPulse(now: number, side: number) {
  const phase = (now * Math.PI * 2) / 960
  return Math.max(0, side * Math.sin(phase)) ** 4
}

function beacons(id: Model, model: THREE.Group, glow: THREE.Texture) {
  const ambulance = id === 'ambulance'
  const y = ambulance ? 2.31 : 1.538,
    z = ambulance ? -1.16 : 0
  const bulbs = [-1, 1].map((side) => {
    const lens = new THREE.MeshBasicMaterial({ color: 0x1548a3 })
    const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.126, 0.194, 16), lens)
    cover.position.set(side * (ambulance ? 0.61 : 0.448), y, z)
    const halo = new THREE.SpriteMaterial({
      map: glow,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: 0x338aff,
    })
    const flash = new THREE.Sprite(halo)
    flash.position.copy(cover.position)
    flash.position.y += 0.077
    flash.scale.setScalar(2.65)
    model.add(cover, flash)
    return { side, halo, lens }
  })
  const spill = ambulance ? new THREE.PointLight(0x1966ff, 0, 8, 1.5) : null
  if (spill) {
    spill.position.set(0, y + 0.24, z)
    model.add(spill)
  }
  return (car: Car, level: number, now: number) => {
    let peak = 0
    for (const bulb of bulbs) {
      const pulse = ambulance || car.driver !== null ? beaconPulse(now, bulb.side) : 0
      peak = Math.max(peak, pulse)
      bulb.halo.opacity = pulse
      bulb.lens.color.setRGB(0.006 + pulse * 0.41, 0.048 + pulse * 0.83, 0.37 + pulse)
    }
    if (spill) spill.intensity = peak * (6 + level * 21)
  }
}

export function vehicleLights(id: Model, model: THREE.Group) {
  const glow = glowTexture()
  const tail = tailLights(id, model, glow)
  const beacon = id === 'ambulance' || id === 'militia' ? beacons(id, model, glow) : undefined
  const [x, y, z] = {
    audi: [0.52, 0.65, -2.135],
    bmw: [0.55, 0.65, -2.23],
    izh: [-0.416, 0.96, -0.657],
    vaz: [0.59, 0.66, -1.95],
    zaz: [0.57, 0.69, -1.82],
    gazelle: [0.712, 0.793, -2.671],
    zil: [0.96, 1.08, -3.29],
    uaz: [0.682, 1.008, -2.196],
  }[spec(id).model]
  const tailPos = rear[spec(id).model]
  const indicators = [-1, 1].map((s) => {
    const group = new THREE.Group()
    const amber = new THREE.MeshBasicMaterial({ color: 0xff9f19 })
    const halo = new THREE.SpriteMaterial({
      map: glow,
      color: 0xff940e,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const points =
      id === 'izh'
        ? [
            [x + s * 0.201, y - 0.034, z + 0.07],
            [x + s * 0.195, 0.56, 0.99],
          ]
        : [
            [x + 0.114, y, z - 0.025],
            [tailPos.x, tailPos.y + tailPos.h * 0.5 + 0.054, tailPos.z + 0.028],
          ]
    for (const [a, b, c] of points) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.082, 0.046), amber)
      lens.position.set(id === 'izh' ? a : s * a, b, c)
      const sprite = new THREE.Sprite(halo)
      sprite.position.copy(lens.position)
      sprite.scale.setScalar(1.16)
      group.add(lens, sprite)
    }
    model.add(group)
    return group
  })
  const housing = lampMaterial(model, 'body_lamp_head')
  const lenses = new THREE.Group()
  const flare = new THREE.SpriteMaterial({
    map: glow,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const glass = new THREE.MeshBasicMaterial({ color: 0xfff8d3 })
  const lens = new THREE.CircleGeometry(0.091, 18)
  for (const side of id === 'izh' ? [1] : [-1, 1]) {
    const bulb = new THREE.Mesh(lens, glass)
    bulb.position.set(x * side, y, z)
    bulb.rotation.y = Math.PI
    const light = new THREE.Sprite(flare)
    light.position.set(x * side, y, z - 0.045)
    light.scale.setScalar(1.5)
    lenses.add(light)
    if (!housing) lenses.add(bulb)
  }
  // One shared low beam per pair. Keeping it in the scene avoids shader recompilation on entry.
  const beam = new THREE.SpotLight(0xffebbd, 0, 22, 0.42, 0.55, 0.85)
  beam.position.set(id === 'izh' ? x : 0, y, z - 0.12)
  beam.target.position.set(0, -0.6, -14)
  model.add(lenses, beam, beam.target)
  return (car: Car, level: number, now: number) => {
    for (const [i, group] of indicators.entries())
      group.visible =
        now % 840 < 430 && (car.signal === 'hazard' || car.signal === (i ? 'right' : 'left'))
    tail(car, level)
    beacon?.(car, level, now)
    const on = headlightsOn(car)
    lenses.visible = on
    if (housing) housing.emissive.setHex(on ? 0xfff8d3 : 0)
    beam.intensity = on ? 16 + 60 * level : 0
    flare.opacity = 0.3 + 0.7 * level
  }
}
