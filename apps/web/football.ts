import * as THREE from 'three'
import { football } from '../../world/places.ts'
import { sidewalkHeight } from '../../world/quarter.ts'

const passSeconds = 2.4
export function kick(time: number, south: boolean) {
  const cycle = passSeconds * 2
  const t = ((time + (south ? 0 : passSeconds) + cycle / 2) % cycle) - cycle / 2
  if (Math.abs(t) > 0.42) return 0
  return Math.sin((t + 0.073) * 8) * (1 - Math.abs(t) / 0.42)
}
export function footballGame(parent: THREE.Group) {
  const shape = new THREE.IcosahedronGeometry(0.119, 2)
  const corners = new THREE.IcosahedronGeometry(1).getAttribute('position')
  const vertices = shape.getAttribute('position')
  const colors = []
  const v = new THREE.Vector3(),
    u = new THREE.Vector3()
  for (let i = 0; i < vertices.count; i += 3) {
    v.set(0, 0, 0)
    for (let j = 0; j < 3; j++) v.add(u.fromBufferAttribute(vertices, i + j))
    v.normalize()
    let patch = false
    for (let j = 0; j < corners.count; j++)
      if (v.dot(u.fromBufferAttribute(corners, j)) > 0.94) patch = true
    for (let j = 0; j < 9; j++) colors.push(patch ? 0.018 : 0.92)
  }
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  const ball = new THREE.Mesh(shape, new THREE.MeshPhongMaterial({ vertexColors: true }))
  ball.receiveShadow = true
  parent.add(ball)
  return (time: number) => {
    const phase = time / passSeconds
    const direction = Math.floor(phase) % 2 === 0 ? 1 : -1
    const t = Math.min(1, (phase % 1) * 1.25)
    const travel = t * (1.4 - 0.4 * t)
    const hop = Math.max(0, 1 - 1.6 * t)
    const z = direction * (1 - 2 * travel) * (football.half - 0.49)
    ball.position.set(
      football.x + 0.081 * direction * (1 - 2 * travel),
      sidewalkHeight + 0.12 + 0.32 * Math.abs(Math.sin(t * 9)) * hop,
      football.z + z,
    )
    ball.rotation.x = z / 0.119
  }
}
