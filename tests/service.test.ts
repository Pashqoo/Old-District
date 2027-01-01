import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../apps/server/room.ts'
import { decode, version, type Packet } from '../packages/protocol/index.ts'
import { advance, createWorld, idle, interact, tickHz, type Player } from '../packages/sim/index.ts'
import { beaconPulse, rearLight } from '../apps/web/lighting.ts'
import { courtyard, entrances, fleet, version as map } from '../world/quarter.ts'

test('one ambulance at the first entrance and one militia car are drivable', () => {
  const world = createWorld()
  assert.equal(world.cars.length, fleet.length - 1)
  const ambulance = world.cars.find((c) => c.id === 'ambulance')!
  assert.equal(ambulance.z, courtyard.house.z + entrances(courtyard.house)[0])
  for (const id of ['ambulance', 'militia'] as const) {
    const cars = world.cars.filter((c) => c.id === id)
    assert.equal(cars.length, 1)
    const car = cars[0]
    const p: Player = { id: 1, x: car.x - 1.6, z: car.z + 1.6, seat: null, yaw: 0 }
    assert.ok(decode(JSON.stringify({ kind: 'action', seq: 1, car: id, enter: true })))
    assert.equal(interact(world, p, id, true), 'ok')
    for (let i = 0; i < tickHz; i++) advance(world, p, { ...idle, forward: 1 })
    assert.ok(car.speed > 2)
    assert.equal(interact(world, p, id, false), 'moving')
    for (let i = 0; i < tickHz; i++) advance(world, p, idle, true)
    assert.equal(interact(world, p, id, false), 'ok')
    assert.equal(car.braking, false)
  }
})

test('rear lamps on every model respond to the driver, movement and brake input', () => {
  const world = createWorld()
  for (const car of world.cars) {
    assert.equal(rearLight(car), car.id === 'ambulance' ? 'tail' : 'off')
    car.speed = -1
    assert.equal(rearLight(car), 'tail')
    car.driver = -2
    car.speed = 0
    assert.equal(rearLight(car), 'tail')
    car.braking = true
    assert.equal(rearLight(car), 'stop')
  }
  assert.equal(beaconPulse(240, 1), 1)
  assert.equal(beaconPulse(240, -1), 0)
  assert.equal(beaconPulse(720, 1), 0)
  assert.equal(beaconPulse(720, -1), 1)
})

test('a remote player sees the brake lights until the driver releases the brake or reverses', () => {
  const room = new Room()
  const hello = { kind: 'hello', protocol: version, map, token: '', name: 'Иван' } as const
  const peer = { send: () => {}, close: () => {} }
  const driver = room.join(peer, hello)!
  const snapshots: Packet[] = []
  room.join({ send: (m) => snapshots.push(structuredClone(m)), close: () => {} }, hello)
  const car = fleet.find((c) => c.id === 'vaz')!
  Object.assign(driver.player, { x: car.x - 1.5, z: car.z })
  room.receive(driver, peer, { kind: 'action', car: 'vaz', seq: 1, enter: true })
  function drive(forward: number, ticks: number) {
    for (let i = 0; i < ticks; i++) {
      room.receive(driver, peer, { kind: 'input', seq: room.tick + 1, input: { ...idle, forward } })
      room.update()
    }
    const msg = snapshots.at(-1)
    assert.ok(msg?.kind === 'snapshot')
    const seen = msg.world.cars.find((c) => c.id === 'vaz')!
    assert.equal(seen.driver, driver.player.id)
    return seen
  }
  assert.equal(rearLight(drive(1, 24)), 'tail')
  assert.equal(rearLight(drive(0, 2)), 'tail')
  assert.equal(rearLight(drive(-1, 4)), 'stop')
  const reverse = drive(-1, 14)
  assert.ok(reverse.speed < 0)
  assert.equal(rearLight(reverse), 'tail')
})
