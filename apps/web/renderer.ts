import type { Progress } from './loading.ts'
import * as THREE from 'three'
import { type Mesh, type V } from './geometry.ts'
import { frost } from './materials.ts'
import type { Sky } from '../../packages/protocol/sky.ts'
import { nameplates } from './players.ts'
import { tickHz, type Player, type World } from '../../packages/sim/index.ts'
import { doors, type Interior } from '../../world/doors.ts'
import { outage } from './outage.ts'
import { fleet, outageBlock } from '../../world/quarter.ts'

// Each surface shares one draw call across all instances in this mesh.
function build(
  source: Mesh,
  configure?: (
    surface: HTMLCanvasElement | null,
    geometry: THREE.BufferGeometry,
    material: THREE.MeshPhongMaterial,
    object: THREE.Mesh,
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

      specular: 0x090908,
      shininess: 9,
    })
    const object = new THREE.Mesh(geometry, material)
    configure?.(surface, geometry, material, object)
    object.castShadow = object.receiveShadow = true
    group.add(object)
  }
  return group
}

export async function renderer(canvas: HTMLCanvasElement, settings: Sky, progress: Progress) {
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
  const target = new THREE.WebGLCubeRenderTarget(128)
  // The street and fleet load in parallel. Track work completed, not elapsed time.
  let streetsReady = 0,
    carsReady = 0
  const report = () =>
    progress(10 + 35 * streetsReady + (30 * carsReady) / fleet.length, 'Загружаем улицы и машины')
  await report()
  const [
    vehicles,
    block,
    { resident },
    { indoors },
    { animals },
    { neighbors },
    { fireworks },
    { snowballs },
    { streetLights },
    { atmosphere, precipitation },
  ] = await Promise.all([
    import('./vehicles.ts').then(({ automobile }) =>
      Promise.all(
        fleet.map(async ({ id }) => {
          const car = await automobile(id, target.texture)
          carsReady++
          await report()
          return [id, car] as const
        }),
      ),
    ),
    import('./district.ts').then(({ district }) =>
      district((fraction) => {
        streetsReady = fraction
        return report()
      }),
    ),
    import('./resident.ts'),
    import('./indoors.ts'),
    import('./animals.ts'),
    import('./neighbors.ts'),
    import('./fireworks.ts'),
    import('./snowballs.ts'),
    import('./lighting.ts'),
    import('./sky.ts'),
  ])
  await progress(78, 'Включаем освещение')
  const cars = new Map(vehicles)
  const lamps = streetLights(scene, block.fixtures, block.entryLights)
  const windows: THREE.MeshPhongMaterial[] = [],
    circuit: THREE.MeshPhongMaterial[] = []
  let tv: THREE.MeshPhongMaterial | undefined
  const ground: { surface: THREE.MeshPhongMaterial; normal: THREE.Texture; snow: THREE.Texture }[] = []
  let screen: THREE.MeshPhongMaterial | undefined
  let street: THREE.Mesh | undefined
  let roadSurface: THREE.MeshPhongMaterial | undefined
  const probeRoad = new THREE.MeshBasicMaterial()
  const streets = build(block.mesh, (surface, geometry, material, object) => {
    if (surface && block.cutouts.has(surface)) material.alphaTest = 0.39
    const isRoad = surface === block.street.asphalt
    if (isRoad) {
      street = object
      roadSurface = material
      material.envMap = target.texture
      material.combine = THREE.MixOperation
      material.specularMap = new THREE.CanvasTexture(block.street.pools)
      material.specularMap.flipY = false
      material.bumpMap = material.map
    }
    const floor =
      isRoad ||
      surface === block.soil ||
      surface === block.asphalt ||
      surface === block.paving ||
      surface === block.grass
    if (!surface || floor || block.porch.has(surface)) {
      lamps.illuminate(geometry, material, !floor)
      if (surface && floor && material.map) {
        const normal = material.map
        const snow = new THREE.CanvasTexture(frost(surface, isRoad || surface === block.asphalt))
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
      if (surface === block.screen) screen = material
      else if (surface === block.tv) tv = material
      else if (block.circuit.has(surface)) circuit.push(material)
      else windows.push(material)
    }
  })
  scene.add(sun, streets)
  await progress(86, 'Заселяем дворы')

  // Keep the cars and nearby precipitation out of the reflection probe.
  const movable = new THREE.Group()
  for (const car of cars.values()) movable.add(car.model)
  scene.add(movable)
  const interior = new THREE.Scene()
  const fill = new THREE.DirectionalLight(0xfff4da, 1.64)
  fill.position.set(1, 5, 2)
  const ceiling = new THREE.HemisphereLight(0xfffaf0, 0xded7c7, 2.1)
  interior.add(ceiling, fill)
  const rooms = new Map<Interior, THREE.Group>()
  const people = new THREE.Group()
  let previous = 0,
    seconds = 0
  const birds = animals(movable)
  const crowd = neighbors(movable)
  const snow = snowballs(movable)
  const probe = new THREE.CubeCamera(0.2, 150, target)
  probe.position.set(26, 2, 3)
  sun.shadow.autoUpdate = false
  sun.shadow.needsUpdate = true
  const sky = atmosphere(scene, sun, ambient, settings)
  const particles = precipitation(movable)
  const display = fireworks(movable)
  const sparkle = block.decorate(movable)
  let reflectionTime = -1,
    reflectionWeather = '',
    nextProbe = 0
  let lastCut = false,
    lastLevel = -1,
    lastWeather = ''
  const labels = nameplates()
  const walkers = new Map<number, ReturnType<typeof resident>>()
  const resize = () => {
    const aspect = innerWidth / innerHeight
    gpu.setPixelRatio(Math.min(1.5, devicePixelRatio, 1600 / innerWidth))
    gpu.setSize(innerWidth, innerHeight, false)
    camera.aspect = aspect
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(1 / Math.min(1.5, 1.9 * aspect)))
    camera.updateProjectionMatrix()
  }
  await progress(94, 'Готовим первый кадр')
  resize()
  globalThis.addEventListener('resize', resize)
  const visiblePerson = (p: Player, id: number, showSelf: boolean) =>
    p.seat === 'izh' || (!p.seat && (p.id !== id || showSelf))
  return (position: V, yaw: number, pitch: number, world: World, id: number, showSelf: boolean) => {
    camera.position.set(...position)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    const now = performance.now()
    const inside = world.players.find((p) => p.id === id)?.inside
    const cut = outage(world.time ?? 0)
    const active = inside === undefined ? scene : interior
    const parent = inside === undefined ? movable : interior
    if (people.parent !== parent) parent.add(people)
    let level = 0
    if (inside !== undefined) {
      const kind = doors[inside].kind
      const dark = cut && doors[inside].block === outageBlock
      ceiling.intensity = dark ? 0.34 : 2.1
      fill.intensity = dark ? 0.08 : 1.64
      if (!rooms.has(kind)) {
        const room = build(indoors(kind))
        rooms.set(kind, room)
        interior.add(room)
      }
      for (const [key, room] of rooms) room.visible = key === kind
    } else {
      const minute = settings.minute
      level = sky.update(minute, now)
      if (screen)
        screen.emissiveIntensity =
          (0.29 + level) * (0.82 + 0.16 * Math.sin(now * 0.018) + 0.09 * Math.sin(now * 0.071))
      if (tv && screen) tv.emissiveIntensity = cut ? 0 : screen.emissiveIntensity
      const t = now / 1000,
        dt = Math.min(0.1, Math.max(0, t - previous))
      previous = t
      const clock = (world.time ?? 0) / tickHz
      // Smooth room snapshots for the whole yard, resetting after a pause.
      if (Math.abs(clock - seconds) > 0.5) seconds = clock
      else seconds += (clock - seconds) * (1 - Math.exp(-dt * 12))
      birds(t, dt, seconds, world)
      crowd(seconds * 1000, level, camera)
      snow(world, now)
      particles(camera, settings.weather, now)
      display(world.show?.age)
      sparkle(now)
      if (level !== lastLevel || cut !== lastCut) {
        lamps.update(level, cut)
        for (const surface of circuit) surface.emissiveIntensity = cut ? 0 : level * 0.84
        if (cut !== lastCut) {
          tv?.color.setScalar(cut ? 0 : 1)
          reflectionTime = -1
        }
        lastCut = cut
      }
      if (level !== lastLevel || settings.weather !== lastWeather) {
        for (const surface of windows) surface.emissiveIntensity = level * 0.84
        for (const { surface, normal, snow } of ground) {
          const rain = settings.weather === 'rain'
          surface.map = settings.weather === 'snow' ? snow : normal
          surface.color.setScalar(rain ? 0.59 : 1)
          surface.specular.set(rain ? 0x839bb4 : 0x090908)
          surface.shininess = rain ? 36 : 9
          if (surface === roadSurface) {
            probeRoad.map = surface.map
            probeRoad.color.setScalar((rain ? 0.53 : 0.9) * (1 - 0.9 * level))
          }
        }
        if (roadSurface) {
          roadSurface.reflectivity =
            settings.weather === 'rain' ? 0.69 : settings.weather === 'snow' ? 0 : 0.038
          roadSurface.bumpScale = settings.weather === 'snow' ? 0 : 0.004
        }
        lastLevel = level
        lastWeather = settings.weather
      }
      if (roadSurface && settings.weather !== 'rain' && settings.weather !== 'snow') {
        const wet = world.wet ?? 0
        roadSurface.reflectivity = 0.038 + wet * 0.63
        roadSurface.specular.setRGB(0.003 + wet * 0.23, 0.003 + wet * 0.31, 0.003 + wet * 0.42)
        roadSurface.shininess = 9 + wet * 31
      }
      // Refresh on changes, at most four times a second while dragging the slider.
      const quarter = Math.floor(minute / 15)
      if ((reflectionTime !== quarter || reflectionWeather !== settings.weather) && now >= nextProbe) {
        // Show asphalt in car reflections without sampling the cube being written.
        if (street) street.material = probeRoad
        movable.visible = false
        sky.mesh.position.copy(probe.position)
        probe.update(gpu, scene)
        movable.visible = true
        if (street && roadSurface) street.material = roadSurface
        reflectionTime = quarter
        reflectionWeather = settings.weather
        nextProbe = now + 250
      }
      sky.mesh.position.copy(camera.position)
      for (const car of world.cars) cars.get(car.id)!.move(car, level, now)
    }
    for (const [key, person] of walkers)
      if (!world.players.some((p) => p.id === key && visiblePerson(p, id, showSelf))) {
        people.remove(person.model)
        walkers.delete(key)
      }
    for (const p of world.players) {
      if (!visiblePerson(p, id, showSelf)) continue
      let person = walkers.get(p.id)
      if (!person) {
        person = resident(p, p.id === id)
        people.add(person.model)
        walkers.set(p.id, person)
      }
      person.move(p, now, level)
    }
    gpu.render(active, camera)
    labels(camera, world.players, id, showSelf)
  }
}
