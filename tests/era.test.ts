import { test } from 'node:test'
import assert from 'node:assert/strict'
import { yieldToTraffic } from '../apps/server/traffic.ts'
import { Room } from '../apps/server/room.ts'
import { outage } from '../apps/web/outage.ts'
import {
  tickHz,
  createWorld,
  distance,
  ride,
  interact,
  syncRiders,
  idle,
  advance,
  type Player,
} from '../packages/sim/index.ts'
import { route } from '../world/places.ts'
import { doors } from '../world/doors.ts'
import { outageBlock } from '../world/quarter.ts'

test('one militia car leaves the shop and patrols all four streets repeatedly', () => {
  const room = new Room()
  const cars = room.world.cars.filter((c) => c.id === 'militia')
  assert.equal(cars.length, 1)
  const car = cars[0]
  for (let lap = 0; lap < 3; lap++) {
    const sides = new Set()
    for (let i = 0; i < 60 * tickHz; i++) {
      room.update()
      if (!car.speed) continue
      if (Math.abs(car.x) < 10) sides.add(car.z > 0 ? 'south' : 'north')
      if (Math.abs(car.z) < 10) sides.add(car.x > 0 ? 'east' : 'west')
    }
    assert.equal(sides.size, 4)
  }
})
test('only the following car yields when a shuttle is about to merge', () => {
  const { world } = new Room()
  const bus = world.cars.find((c) => c.id === 'bus')!
  const car = world.cars.find((c) => c.id === 'militia')!
  Object.assign(car, { x: bus.x + 6, z: -26, speed: 5, driver: -98 })
  world.time = 0
  assert.equal(yieldToTraffic(world, car), false)
  world.time = bus.departure! - tickHz
  assert.equal(yieldToTraffic(world, car), true)
  assert.equal(yieldToTraffic(world, bus), false)
})

test('the patrol waits for the driver to vacate its bay and then joins the ring', () => {
  const r = new Room()
  const car = r.world.cars.find((c) => c.id === 'militia')!
  const p: Player = { id: 1, x: car.x + 1.5, z: car.z, yaw: 0, seat: null }
  assert.equal(interact(r.world, p, car.id, true), 'ok')
  for (let i = 0; i < 20 * tickHz; i++) r.update()
  assert.equal(car.driver, p.id)
  assert.equal(car.speed, 0)
  assert.equal(interact(r.world, p, car.id, false), 'ok')
  r.world.players.push(p)
  for (let i = 0; i < 12 * tickHz; i++) r.update()
  assert.equal(car.driver, -98)
  assert.ok(Math.abs(car.z) < 31)
  assert.equal(p.seat, null)
})
test('the patrol waits for the car to be parked back in its bay facing the road', () => {
  const room = new Room()
  const car = room.world.cars.find((c) => c.id === 'militia')!
  const { x, z, yaw } = car
  car.x += 3
  for (let i = 0; i < 21 * tickHz; i++) room.update()
  assert.equal(car.driver, null)
  Object.assign(car, { x, z, yaw: yaw + Math.PI })
  room.update()
  assert.equal(car.driver, null)
  Object.assign(car, { x: x + 0.12, z: z + 0.1, yaw: yaw + 2 * Math.PI })
  room.update()
  assert.equal(car.driver, -98)
})
test('the sidecar seats one friend who follows the bike and can leave once stopped', () => {
  const world = createWorld(),
    bike = world.cars.find((c) => c.id === 'izh')!
  const [driver, friend, other] = (world.players = [1, 2, 3].map((id): Player => ({
    id,
    x: bike.x,
    z: bike.z + 2,
    yaw: 0,
    seat: null,
  })))
  assert.equal(interact(world, driver, bike.id, true), 'ok')
  assert.equal(ride(world, friend, bike.id), 'ok')
  assert.equal(ride(world, other, bike.id), 'busy')
  for (let i = 0; i < tickHz; i++) advance(world, driver, { ...idle, forward: 1 })
  syncRiders(world)
  assert.ok(bike.speed > 3)
  assert.equal(friend.x, bike.x)
  assert.equal(interact(world, friend, bike.id, false), 'moving')
  for (let i = 0; i < tickHz; i++) advance(world, driver, idle, true)
  assert.equal(interact(world, friend, bike.id, false), 'ok')
  assert.equal(bike.driver, driver.id)
})
test('the same residential outage repeats after three minutes on the room clock', () => {
  assert.ok(doors.some((d) => d.block === outageBlock && d.kind === 'hall'))
  for (const start of [90, 270]) {
    assert.equal(outage(start * tickHz - 1), false)
    assert.equal(outage(start * tickHz), true)
    assert.equal(outage((start + 13) * tickHz - 1), true)
    assert.equal(outage((start + 13) * tickHz), false)
  }
})

test('a stopped vehicle only blocks the lane it occupies', () => {
  const { world } = new Room()
  const bus = world.cars.find((c) => c.id === 'bus')!
  const car = world.cars.find((c) => c.id === 'militia')!
  Object.assign(car, { x: 2, z: 25.7, yaw: -Math.PI / 2, driver: -98 })
  Object.assign(bus, { x: 8, z: 29.8, yaw: Math.PI })
  delete bus.departure
  assert.equal(yieldToTraffic(world, car), false)
  bus.z = 29
  assert.equal(yieldToTraffic(world, car), true)
})

test('patrol, commuters and shuttle keep circulating around a parked BMW at either bottleneck', () => {
  for (const [x, z] of [
    [16, -29.3],
    [0, 29.3],
  ]) {
    const room = new Room()
    const parked = room.world.cars.find((c) => c.id === 'bmw')!
    Object.assign(parked, { x, z })
    const crossings = new Set<string>()
    for (let i = 0; i < 180 * tickHz; i++) {
      room.update()
      if (i < 90 * tickHz) continue
      for (const car of room.world.cars) {
        if (car.x > 20 && Math.abs(car.z) < 1 && car.speed > 0) crossings.add(car.id)
      }
    }
    assert.deepEqual(crossings, new Set(['militia', 'taxi', 'blue', 'bus']), 'parked at ' + [x, z])
    assert.deepEqual([parked.x, parked.z], [x, z])
  }
})

test('the shuttle passes a blocked platform without boarding in traffic and serves it once clear', () => {
  const stops = route.filter((point) => point.stop)
  for (const blocked of stops) {
    const room = new Room()
    const bus = room.world.cars.find((c) => c.id === 'bus')!
    const bmw = room.world.cars.find((c) => c.id === 'bmw')!
    const parking = { x: bmw.x, z: bmw.z, yaw: bmw.yaw }
    let passedBlock = false,
      servedOther = false,
      returned = false
    for (let i = 0; i < 180 * tickHz && !returned; i++) {
      if (i === 35 * tickHz) Object.assign(bmw, { x: blocked.x, z: blocked.z, yaw: Math.PI / 2 })
      room.update()
      if (i < 35 * tickHz) continue
      if (
        !passedBlock &&
        Math.abs(bus.x - blocked.x) < 1.5 &&
        Math.sign(bus.z) === Math.sign(blocked.z) &&
        distance(bus, blocked) > 2
      ) {
        passedBlock = true
        assert.equal(bus.departure, undefined)
      }
      if (!bus.departure) continue
      const platform = stops.find((stop) => distance(bus, stop) < 1)
      assert.ok(platform, 'boarding too far from the curb at ' + [bus.x, bus.z])
      if (!passedBlock) continue
      if (platform !== blocked) {
        servedOther = true
        Object.assign(bmw, parking)
      } else if (servedOther) returned = true
    }
    assert.ok(passedBlock && servedOther && returned)
  }
})
