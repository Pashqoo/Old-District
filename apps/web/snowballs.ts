import * as THREE from 'three'
import { tickHz, type World } from '../../packages/sim/index.ts'
export function snowballs(parent: THREE.Group) {
  const pool = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0xe9f9ff }),
    8 * 2 * 12,
  )
  pool.frustumCulled = false
  pool.count = 0
  parent.add(pool)
  const matrix = new THREE.Matrix4()
  let tick = -1,
    received = 0
  return (world: World, now: number) => {
    if (tick !== world.time) {
      received = now
      tick = world.time ?? 0
    }
    const elapsed = Math.min(2 / tickHz, (now - received) / 1000)
    pool.count = 0
    function sphere(x: number, y: number, z: number, r: number) {
      pool.setMatrixAt(pool.count++, matrix.makeScale(r, r, r).setPosition(x, y, z))
    }
    for (const ball of world.snowballs ?? []) {
      if (!ball.burst) {
        const t = ball.age + elapsed
        sphere(
          ball.x - Math.sin(ball.yaw) * 12 * elapsed,
          Math.max(0.12, 1.45 + 2.25 * t - 4.9 * t * t),
          ball.z - Math.cos(ball.yaw) * 12 * elapsed,
          0.092,
        )
      } else {
        const t = ball.age - ball.burst + elapsed
        for (let i = 0; i < 12; i++) {
          const a = i * 2.4,
            r = t * ((i % 3) + 1) * 0.84
          sphere(
            ball.x + Math.cos(a) * r,
            ball.y + t * ((i % 5) * 0.81 - 5 * t),
            ball.z + Math.sin(a) * r,
            Math.max(0, 0.044 - 0.126 * t),
          )
        }
      }
    }
    if (pool.count) pool.instanceMatrix.needsUpdate = true
  }
}
