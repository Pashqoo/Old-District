import * as THREE from 'three'
import { type Mesh, type V } from './geometry.ts'
import { frost } from './materials.ts'
import { streetLights } from './lighting.ts'
import { atmosphere, precipitation } from './sky.ts'
import { districtMinutes } from './time.ts'
import { skySettings } from './settings.ts'
import { district } from './district.ts'
import { automobile, resident } from './vehicles.ts'
import type { World } from '../../packages/sim/index.ts'
import { fleet } from '../../world/quarter.ts'

// Each surface shares one draw call across all instances in this mesh.
function build(
  source: Mesh,
  configure?: (
    surface: HTMLCanvasElement | null,
    geometry: THREE.BufferGeometry,
    material: THREE.MeshPhongMaterial,
  ) => void,
) {
  const group = new THREE.Group()
  for (const [surface, data] of source.batches) {
    const vertices = new Float32Array(data)
    const color = new THREE.Color()
    for (let i = 3; i < vertices.length; i += 8) {
      color.fromArray(vertices, i).convertSRGBToLinear().toArray(vertices, i)
    }
    const buffer = new THREE.InterleavedBuffer(vertices, 8)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.InterleavedBufferAttribute(buffer, 3, 0))
    geometry.setAttribute('color', new THREE.InterleavedBufferAttribute(buffer, 3, 3))
    geometry.setAttribute('uv', new THREE.InterleavedBufferAttribute(buffer, 2, 6))
    geometry.computeVertexNormals()
    const map = surface instanceof HTMLCanvasElement ? new THREE.CanvasTexture(surface) : null
    if (map) {
      map.colorSpace = THREE.SRGBColorSpace
      map.flipY = false
      map.wrapS = map.wrapT = THREE.RepeatWrapping
      map.anisotropy = 4
    }
    const material = new THREE.MeshPhongMaterial({
      side: THREE.DoubleSide,
      vertexColors: true,
      map,
      alphaTest: map?.image.width === 256 ? 0.43 : 0,
      specular: 0x090908,
      shininess: 9,
    })
    configure?.(surface, geometry, material)
    const object = new THREE.Mesh(geometry, material)
    object.castShadow = object.receiveShadow = true
    group.add(object)
  }
  return group
}

export async function renderer(canvas: HTMLCanvasElement) {
  const gpu = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(67, 1, 0.065, 170)
  const ambient = new THREE.HemisphereLight(0xfff8ec, 0xd4c0b9, 1.9)
  scene.add(ambient)
  const sun = new THREE.DirectionalLight(0xffdeac, 2.7)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 1, far: 132 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.00032
  sun.shadow.normalBias = 0.035
  gpu.shadowMap.enabled = true
  gpu.shadowMap.type = THREE.PCFShadowMap
  const settings = skySettings()
  const block = district()
  const lamps = streetLights(scene, block.fixtures)
  const windows: THREE.MeshPhongMaterial[] = []
  const ground: { surface: THREE.MeshPhongMaterial; normal: THREE.Texture; snow: THREE.Texture }[] = []
  const streets = build(block.mesh, (surface, geometry, material) => {
    if (!surface || surface === block.asphalt || surface === block.paving || surface === block.grass) {
      lamps.illuminate(geometry, material, !surface)
      if (surface && material.map) {
        const normal = material.map
        const snow = new THREE.CanvasTexture(frost(surface, surface === block.asphalt))
        snow.flipY = false
        snow.colorSpace = THREE.SRGBColorSpace
        snow.wrapS = snow.wrapT = THREE.RepeatWrapping
        snow.anisotropy = 4
        ground.push({ surface: material, normal, snow })
      }
    }
    const panes = surface && block.windows.get(surface)
    if (panes) {
      const texture = new THREE.CanvasTexture(panes)
      texture.flipY = false
      texture.colorSpace = THREE.SRGBColorSpace
      material.emissiveMap = texture
      material.emissive.set(0xffffff)
      material.emissiveIntensity = 0
      windows.push(material)
    }
  })
  scene.add(sun, streets)

  // Keep the cars and nearby precipitation out of the reflection probe.
  const movable = new THREE.Group()
  scene.add(movable)
  const target = new THREE.WebGLCubeRenderTarget(128)
  const probe = new THREE.CubeCamera(0.2, 150, target)
  probe.position.set(26, 2, 3)
  sun.shadow.autoUpdate = false
  sun.shadow.needsUpdate = true
  const cars = new Map(
    await Promise.all(
      fleet.map(async ({ id }) => {
        const car = await automobile(id, target.texture)
        movable.add(car.model)
        return [id, car] as const
      }),
    ),
  )
  const sky = atmosphere(scene, sun, ambient, settings)
  const particles = precipitation(movable)
  let reflectionTime = -1,
    reflectionWeather = '',
    nextProbe = 0
  let lastLevel = -1,
    lastWeather = ''
  const template = build(resident())
  const walkers = new Map<number, THREE.Group>()
  const resize = () => {
    const aspect = innerWidth / innerHeight
    gpu.setPixelRatio(Math.min(1.5, devicePixelRatio, 1600 / innerWidth))
    gpu.setSize(innerWidth, innerHeight, false)
    camera.aspect = aspect
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(1 / Math.min(1.5, 1.9 * aspect)))
    camera.updateProjectionMatrix()
  }
  resize()
  globalThis.addEventListener('resize', resize)
  function place(node: THREE.Group, p: { x: number; z: number; yaw: number }) {
    node.position.set(p.x, 0, p.z)
    node.rotation.y = p.yaw
  }
  template.traverse((obj) => {
    obj.castShadow = false
  })
  return (position: V, yaw: number, pitch: number, world: World, id: number) => {
    camera.position.set(...position)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    const now = performance.now()
    const minute = districtMinutes(Date.now(), settings.shift)
    const level = sky.update(minute, now)
    particles(camera, settings.weather, now)
    if (level !== lastLevel || settings.weather !== lastWeather) {
      lamps.update(level)
      for (const surface of windows) surface.emissiveIntensity = level * 0.84
      for (const { surface, normal, snow } of ground) {
        const rain = settings.weather === 'rain'
        surface.map = settings.weather === 'snow' ? snow : normal
        surface.color.setScalar(rain ? 0.59 : 1)
        surface.specular.set(rain ? 0x839bb4 : 0x090908)
        surface.shininess = rain ? 36 : 9
      }
      lastLevel = level
      lastWeather = settings.weather
    }
    // Refresh on changes, at most four times a second while dragging the slider.
    const quarter = Math.floor(minute / 15)
    if ((reflectionTime !== quarter || reflectionWeather !== settings.weather) && now >= nextProbe) {
      movable.visible = false
      sky.mesh.position.copy(probe.position)
      probe.update(gpu, scene)
      movable.visible = true
      reflectionTime = quarter
      reflectionWeather = settings.weather
      nextProbe = now + 250
    }
    sky.mesh.position.copy(camera.position)
    for (const car of world.cars) cars.get(car.id)!.move(car, level)
    for (const [key, person] of walkers)
      if (!world.players.some((p) => p.id === key && !p.seat)) {
        movable.remove(person)
        walkers.delete(key)
      }
    for (const p of world.players) {
      if (p.id === id || p.seat) continue
      let person = walkers.get(p.id)
      if (!person) {
        person = template.clone()
        movable.add(person)
        walkers.set(p.id, person)
      }
      place(person, p)
    }
    gpu.render(scene, camera)
  }
}
