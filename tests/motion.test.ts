import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Motion } from '../apps/web/motion.ts'
import { step } from '../packages/sim/index.ts'

const origin = { x: 0, z: 0, yaw: 0 }
test('driving interpolates each frame even with alternating snapshot corrections', () => {
  for (const hz of [60, 120]) {
    const motion = new Motion()
    let current = origin,
      last = 0
    for (let tick = 0; tick < 90; tick++) {
      if (tick % 2 === 0) {
        const adjusted = { ...current, z: current.z + (tick % 4 === 0 ? -0.4 : 0.4) }
        motion.reconcile(current, adjusted)
        current = adjusted
      }
      const next = { ...current, z: current.z - 12 * step }
      motion.tick(current, next)
      current = next
      for (let frame = 1; frame <= hz * step; frame++) {
        motion.update(1 / hz)
        const { z } = motion.sample(current, frame / (hz * step))
        assert.ok(last - z > 0 && last - z < 16 / hz)
        last = z
      }
    }
  }
})
test('replay keeps the displayed pose continuous and settles on the corrected pose', () => {
  const motion = new Motion()
  const current = { x: 0.4, z: 0, yaw: 0.1 }
  motion.tick(origin, current)
  const before = motion.sample(current, 0.5)
  const corrected = { x: 0.6, z: 0.2, yaw: 0.4 }
  motion.reconcile(current, corrected)
  const after = motion.sample(corrected, 0.5)
  assert.ok(Math.hypot(before.x - after.x, before.z - after.z, before.yaw - after.yaw) < 1e-10)
  motion.tick(corrected, corrected)
  motion.update(1)
  const settled = motion.sample(corrected, 0)
  assert.ok(
    Math.hypot(settled.x - corrected.x, settled.z - corrected.z, settled.yaw - corrected.yaw) < 0.001,
  )
})
test('steering takes the short arc and a seat change or teleport discards interpolation', () => {
  const motion = new Motion()
  const a = { ...origin, yaw: Math.PI - 0.1 },
    b = { ...origin, yaw: -Math.PI + 0.1 }
  motion.tick(a, b)
  assert.ok(Math.abs(Math.cos(motion.sample(b, 0.5).yaw) + 1) < 1e-10)
  for (const previous of [undefined, { ...origin, x: 8 }]) {
    motion.tick(a, b)
    motion.reconcile(a, b)
    motion.reconcile(previous, origin)
    assert.deepEqual(motion.sample(origin, 0), origin)
  }
})
