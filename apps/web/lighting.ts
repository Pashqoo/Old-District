import * as THREE from 'three'
import { paint } from './materials.ts'
import type { V } from './geometry.ts'
import type { Car } from '../../packages/sim/index.ts'
import type { Model } from '../../world/quarter.ts'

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

export function streetLights(scene: THREE.Scene, fixtures: V[]) {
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
  const map = new THREE.CanvasTexture(
    paint(1024, 1024, (c) => {
      c.fillStyle = '#000'
      c.fillRect(0, 0, 1024, 1024)
      c.translate(512, 512)
      c.scale(1024 / extent, 1024 / extent)
      c.globalCompositeOperation = 'lighter'
      for (const [x, y, z] of fixtures) {
        const size = y > 5 ? 10 : 4
        const g = c.createRadialGradient(x, z, 0, x, z, size)
        g.addColorStop(0, '#ffd891')
        g.addColorStop(0.35, '#c27e38')
        g.addColorStop(0.7, '#48260b')
        g.addColorStop(1, '#000')
        c.fillStyle = g
        c.fillRect(x - size, z - size, size * 2, size * 2)
      }
    }),
  )
  map.flipY = false
  map.channel = 1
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
        (vertices.getY(triangle) > 2.6 ||
          vertices.getY(triangle + 1) > 2.6 ||
          vertices.getY(triangle + 2) > 2.6)
      )
        continue
      uv.setXY(i, 0.5 + vertices.getX(i) / extent, 0.5 + vertices.getZ(i) / extent)
    }
    geometry.setAttribute('uv1', uv)
    material.lightMap = map
    lit.push(material)
  }
  function update(level: number) {
    lights.visible = level > 0
    glow.opacity = level
    for (const mat of lit) mat.lightMapIntensity = level * 3.5
  }
  return { illuminate, update }
}

export function headlightsOn(car: Pick<Car, 'driver' | 'speed'>) {
  return car.driver !== null || car.speed !== 0
}

export function headlights(id: Model, model: THREE.Group) {
  const [x, y, z] = id === 'vaz' ? [0.59, 0.66, -1.95] : [0.57, 0.69, -1.82]
  const lenses = new THREE.Group()
  const flare = new THREE.SpriteMaterial({
    map: glowTexture(),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const glass = new THREE.MeshBasicMaterial({ color: 0xfff8d3 })
  const lens = new THREE.CircleGeometry(0.091, 18)
  for (const side of [-1, 1]) {
    const bulb = new THREE.Mesh(lens, glass)
    bulb.position.set(x * side, y, z)
    bulb.rotation.y = Math.PI
    const light = new THREE.Sprite(flare)
    light.position.set(x * side, y, z - 0.045)
    light.scale.setScalar(1.5)
    lenses.add(light, bulb)
  }
  // One shared low beam per pair. Keeping it in the scene avoids shader recompilation on entry.
  const beam = new THREE.SpotLight(0xffebbd, 0, 22, 0.42, 0.55, 0.85)
  beam.position.set(0, y, z - 0.12)
  beam.target.position.set(0, -0.6, -14)
  model.add(lenses, beam, beam.target)
  return (car: Car, level: number) => {
    const on = headlightsOn(car)
    lenses.visible = on
    beam.intensity = on ? 16 + 60 * level : 0
    flare.opacity = 0.3 + 0.7 * level
  }
}
