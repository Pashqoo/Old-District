import * as THREE from 'three'
import { routePlates } from './bus.ts'
import { chrome, registration } from './trim.ts'
import { vanFinish } from './van.ts'
import { spec, steeringAngle, type Car } from '../../packages/sim/index.ts'
import { pavement, sidewalkHeight, type Model } from '../../world/quarter.ts'
import { markings, vazPaint } from './service.ts'
import { vehicleLights } from './lighting.ts'
import { paint } from './materials.ts'
import vaz from '../../assets/vaz.glb?url'
import zaz from '../../assets/zaz.glb?url'
import zil from '../../assets/zil.glb?url'
import uaz from '../../assets/uaz.glb?url'
import gazelle from '../../assets/gazelle.glb?url'
import audi from '../../assets/audi.glb?url'
import bmw from '../../assets/bmw.glb?url'
import izh from '../../assets/izh.glb?url'
const sources = { audi, bmw, izh, vaz, zaz, zil, uaz, gazelle }
const models = new Map<string, Promise<THREE.Group>>()
async function load(id: Model) {
  const key = spec(id).model
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
  if (!models.has(key))
    models.set(
      key,
      new GLTFLoader().loadAsync(sources[key]).then((g) => g.scene),
    )
  const model = (await models.get(key)!).clone()
  if (id === 'taxi') {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.61, 0.15, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xf9ad33 }),
    )
    sign.position.y = 1.42
    model.add(sign)
    for (let i = -2; i <= 2; i++) {
      const mark = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.06, 0.245),
        new THREE.MeshStandardMaterial({ color: 0x161b18 }),
      )
      mark.position.set(i * 0.07, 1.42 + (i % 2 === 0 ? 0.03 : -0.03), 0)
      model.add(mark)
    }
  }
  return model
}

function contactShadow(id: Model) {
  const { width, length } = spec(id)
  const texture = new THREE.CanvasTexture(
    paint(128, 128, (c) => {
      c.filter = 'blur(8px)'
      c.fillStyle = '#160f0cce'
      c.fillRect(16, 16, 96, 96)
    }),
  )
  texture.colorSpace = THREE.SRGBColorSpace
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.38, length * 1.27),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.035
  return shadow
}

export async function automobile(id: Model, reflection: THREE.CubeTexture) {
  const model = await load(id)
  model.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return
    node.receiveShadow = true
    if (spec(id).model === 'uaz') node.material = vanFinish(node.material, id === 'ambulance')
    if (id === 'blue' && node.material.name.includes('color_01')) {
      node.material = node.material.clone()
      node.material.color.set(0x5694a2)
    }
    if (
      (id === 'vaz' || id === 'militia' || id === 'taxi') &&
      node.material.name === 'kopeika' &&
      !node.name.startsWith('Wheel')
    ) {
      node.material = vazPaint(node.material, id)
    }
    const material = node.material
    if (material instanceof THREE.MeshStandardMaterial) {
      material.envMap = reflection
      material.envMapIntensity = material.name.toLowerCase().includes('glass') ? 1.65 : 0.82
      if (material.name === 'Cabina' || material.name.includes('color_01')) {
        material.roughness = 0.39
        material.metalness = 0.26
      }
      if (material.transparent) material.depthWrite = false
    }
  })
  if (id === 'ambulance' || id === 'militia') markings(model, id)
  if (spec(id).model === 'vaz') chrome(model, reflection)
  if (id === 'bus') routePlates(model)
  registration(model, id)
  model.add(contactShadow(id))
  const wheels = model.children.filter((node) => node.name.startsWith('Wheel'))
  const lights = vehicleLights(id, model)
  let placed = false
  function move(car: Car, night: number, now: number) {
    lights(car, night, now)
    const dx = car.x - model.position.x,
      dz = car.z - model.position.z
    const travel = placed && Math.hypot(dx, dz) < 2 ? -dx * Math.sin(car.yaw) - dz * Math.cos(car.yaw) : 0
    for (const wheel of wheels) {
      // The hub height equals the rolling radius in all models.
      const turn = wheel.name.startsWith('WheelFront') ? -steeringAngle(car) : 0
      wheel.rotation.set(wheel.rotation.x - travel / wheel.position.y, turn, 0, 'YXZ')
    }
    placed = true
    model.position.set(car.x, pavement(car) ? sidewalkHeight : 0, car.z)
    model.rotation.y = car.yaw
  }
  return { model, move }
}
