import * as THREE from 'three'
import { Mesh } from './geometry.ts'
import { spec, steeringAngle, type Car } from '../../packages/sim/index.ts'
import type { Model } from '../../world/quarter.ts'
import { headlights } from './lighting.ts'
import { paint } from './materials.ts'
import vaz from '../../assets/vaz.glb?url'
import zaz from '../../assets/zaz.glb?url'

const sources = { vaz, zaz }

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
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
  const { scene: model } = await new GLTFLoader().loadAsync(sources[id])
  model.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return
    node.receiveShadow = true
    const material = node.material
    if (material instanceof THREE.MeshStandardMaterial) {
      material.envMap = reflection
      material.envMapIntensity = 0.7
      if (material.transparent) material.depthWrite = false
    }
  })
  model.add(contactShadow(id))
  const wheels = model.children.filter((node) => node.name.startsWith('Wheel'))
  const lights = headlights(id, model)
  let placed = false
  function move(car: Car, night: number) {
    lights(car, night)
    const dx = car.x - model.position.x,
      dz = car.z - model.position.z
    const travel = placed && Math.hypot(dx, dz) < 2 ? -dx * Math.sin(car.yaw) - dz * Math.cos(car.yaw) : 0
    for (const wheel of wheels) {
      // The hub height equals the rolling radius in both prepared models.
      const turn = wheel.position.z < 0 ? -steeringAngle(car) : 0
      wheel.rotation.set(wheel.rotation.x - travel / wheel.position.y, turn, 0, 'YXZ')
    }
    placed = true
    model.position.set(car.x, 0, car.z)
    model.rotation.y = car.yaw
  }
  return { model, move }
}
export function resident() {
  const mesh = new Mesh()
  for (const s of [-1, 1]) {
    mesh.box(s * 0.114, 0.45, 0, 0.18, 0.84, 0.225, '#303743')
    mesh.box(s * 0.114, 0.073, -0.044, 0.202, 0.143, 0.31, '#282421')
    mesh.rod([s * 0.245, 1.38, 0], [s * 0.31, 0.81, -0.04], 0.097, '#32445b')
    mesh.box(s * 0.31, 0.793, -0.04, 0.129, 0.15, 0.13, '#dc9f72')
  }
  mesh.box(0, 1.12, 0, 0.465, 0.68, 0.312, '#40526b')
  mesh.box(0, 1.62, 0, 0.3, 0.34, 0.3, '#dca378')
  mesh.box(0, 1.79, 0, 0.34, 0.13, 0.348, '#443735')
  mesh.box(0, 1.71, -0.205, 0.34, 0.04, 0.14, '#443735')
  return mesh
}
