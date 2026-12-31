import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, createWorld, idle, type Player } from '../packages/sim/index.ts'
import { bin, courtyard, fir, magnit } from '../world/quarter.ts'

test('playground stops a sprint but the footpath between the swings and sandpit stays open', () => {
  const { swings, sandpit, climbingFrame } = courtyard
  const world = createWorld()
  const p: Player = { id: 1, seat: null, yaw: 0, x: 0, z: 0 }
  for (const item of [swings, sandpit, climbingFrame]) {
    const edge = item.z + item.d / 2
    p.x = item.x
    p.z = edge + 1.4
    for (let i = 0; i < 16; i++) advance(world, p, { ...idle, forward: 1, sprint: true })
    assert.ok(p.z >= edge + 0.28 && p.z < edge + 0.5)
  }
  p.x = (swings.x + swings.w / 2 + sandpit.x - sandpit.w / 2) / 2
  p.z = swings.z + swings.d / 2 + 1
  for (let i = 0; i < 30; i++) advance(world, p, { ...idle, forward: 1, sprint: true })
  assert.ok(p.z < sandpit.z - sandpit.d / 2)
})
test('tree, bin and grocery stop pedestrians at their visible footprints', () => {
  const world = createWorld()
  for (const o of [fir, bin, magnit]) {
    const edge = o.x + o.w / 2
    const p: Player = { id: 1, x: edge + 1.15, z: o.z, yaw: 0, seat: null }
    for (let i = 0; i < 24; i++) advance(world, p, { ...idle, side: -1 })
    assert.ok(p.x >= edge + 0.28 && p.x < edge + 0.41)
  }
})
