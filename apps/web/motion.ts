import { wrap } from './input.ts'
import type { Player } from '../../packages/sim/index.ts'

type Pose = Pick<Player, 'x' | 'z' | 'yaw'>
const zero = () => ({ x: 0, z: 0, yaw: 0 })
function difference(a: Pose, b: Pose) {
  return { x: a.x - b.x, z: a.z - b.z, yaw: wrap(a.yaw - b.yaw) }
}

// Only the visual pose trails prediction by one tick. Replay never advances the render clock.
export class Motion {
  private delta = zero()
  private correction = zero()

  reconcile(before: Pose | undefined, after: Pose) {
    if (!before || Math.hypot(before.x - after.x, before.z - after.z) > 2) {
      this.delta = zero()
      this.correction = zero()
      return
    }
    const change = difference(before, after)
    this.correction.x += change.x
    this.correction.z += change.z
    this.correction.yaw = wrap(this.correction.yaw + change.yaw)
  }
  tick(before: Pose, after: Pose) {
    this.delta = difference(after, before)
  }
  update(seconds: number) {
    const decay = Math.exp(-seconds / 0.125)
    this.correction.x *= decay
    this.correction.z *= decay
    this.correction.yaw *= decay
  }
  sample(current: Pose, fraction: number): Pose {
    const lag = 1 - fraction
    return {
      x: current.x - this.delta.x * lag + this.correction.x,
      z: current.z - this.delta.z * lag + this.correction.z,
      yaw: current.yaw - this.delta.yaw * lag + this.correction.yaw,
    }
  }
}
