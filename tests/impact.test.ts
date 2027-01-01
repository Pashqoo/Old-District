import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actionFor } from '../apps/web/action.ts'
import { shuttle } from '../apps/server/shuttle.ts'
import { Room } from '../apps/server/room.ts'
import {
  advance,
  carBox,
  createWorld,
  idle,
  interact,
  overlaps,
  predictInput,
  ride,
  separateCars,
  tickHz,
  type Player,
} from '../packages/sim/index.ts'

function pair() {
  const world = createWorld()
  const [a, b] = world.cars
  world.cars = [a, b]
  Object.assign(a, { x: 26, z: 0, yaw: 0, driver: 1, speed: 9 })
  Object.assign(b, { x: 26, z: -4, yaw: Math.PI, driver: 2 })
  const driver: Player = { id: 1, x: a.x, z: a.z, yaw: a.yaw, seat: a.id }
  const other: Player = { id: 2, x: b.x, z: b.z, yaw: b.yaw, seat: b.id }
  const passenger: Player = { ...other, id: 3, passenger: 1 }
  world.players.push(driver, other, passenger)
  return { world, a, b, driver, other, passenger }
}

test('a head-on impact moves both vehicles apart, carries riders and leaves reverse available', () => {
  const { world, a, b, driver, other, passenger } = pair()
  b.speed = 6
  advance(world, driver, { ...idle, forward: 1 })
  assert.ok(a.z > 0 && b.z < -4 && a.speed < 0 && b.speed < 0)
  assert.equal(driver.z, a.z)
  assert.equal(other.z, b.z)
  assert.equal(passenger.z, b.z)
  assert.ok(!overlaps(carBox(a), carBox(b)))
  const after = a.z
  for (let i = 0; i < tickHz; i++) advance(world, driver, { ...idle, forward: -1 })
  assert.ok(a.z > after + 2)
})

test('prediction rebounds locally without moving remote cars or riders during replay', () => {
  const { world, a, b, driver, other, passenger } = pair()
  b.speed = 6
  const riders = [other, passenger, { ...driver, id: 4, passenger: 1 }]
  world.players.push(riders[2])
  const snapshot = structuredClone([b, ...riders])
  const server = structuredClone(world)
  advance(server, server.players[0], idle)
  predictInput(world, driver, idle)
  assert.ok(a.z > 0)
  assert.deepEqual(a, server.cars[0])
  assert.deepEqual(driver, server.players[0])
  assert.deepEqual([b, ...riders], snapshot)
})

test('replay clears an existing overlap against a fixed remote car and allows immediate reverse', () => {
  for (const speed of [0, 9]) {
    const { world, a, b, driver, other, passenger } = pair()
    a.speed = speed
    b.z = other.z = passenger.z = -3.6
    const snapshot = structuredClone([b, other, passenger])
    assert.ok(overlaps(carBox(a), carBox(b)))
    predictInput(world, driver, idle)
    assert.ok(!overlaps(carBox(a), carBox(b)))
    assert.equal(driver.z, a.z)
    const after = a.z
    predictInput(world, driver, { ...idle, forward: -1 })
    assert.ok(a.z > after)
    assert.deepEqual([b, other, passenger], snapshot)
  }
})

test('local separation stops at a pedestrian even if the remaining gap needs the server', () => {
  const { world, a, b, driver } = pair()
  b.z = -3.6
  world.players.push({ id: 4, x: 26, z: 2.485, yaw: 0, seat: null })
  predictInput(world, driver, idle)
  assert.ok(a.z > 0.16 && a.z <= 0.17)
  assert.equal(b.z, -3.6)
  separateCars(world)
  assert.ok(!overlaps(carBox(a), carBox(b)))
})

test('an impact cannot push another car into a pedestrian, a third car or beyond the map', () => {
  for (const obstacle of ['pedestrian', 'car', 'edge'] as const) {
    const { world, a, b, driver } = pair()
    if (obstacle === 'pedestrian') world.players.push({ id: 4, x: 26, z: -6.18, yaw: 0, seat: null })
    if (obstacle === 'car') world.cars.push({ ...b, id: 'taxi', driver: null, z: -7.96 })
    if (obstacle === 'edge') {
      a.z = 28
      b.z = 32
      driver.z = a.z
      a.yaw = Math.PI
      b.yaw = 0
    }
    const before = b.z
    advance(world, driver, { ...idle, forward: 1 })
    const room = { pedestrian: 0.035, car: 0.06, edge: 0.135 }[obstacle]
    assert.ok(Math.abs(b.z - before) <= room + 1e-8, obstacle)
    assert.ok(a.speed < 0)
    assert.ok(!overlaps(carBox(a), carBox(b)))
  }
})

test('a pedestrian stops the car before it can hit the next bumper in the same tick', () => {
  const { world, a, b, driver } = pair()
  Object.assign(a, { id: 'bmw', speed: 21 })
  driver.seat = a.id
  Object.assign(b, { id: 'vaz', driver: null, z: -5.04 })
  world.players = [driver, { id: 2, x: 26, z: -2.675, yaw: 0, seat: null }]
  advance(world, driver, idle)
  assert.deepEqual([a.speed, a.z, b.z], [0, 0, -5.04])
})

test('cars can use two small gaps to separate in a tight space', () => {
  const { world, a, b } = pair()
  Object.assign(a, { speed: 0, driver: null })
  Object.assign(b, { id: 'bmw', driver: null, z: -4.1 })
  world.players = [
    { id: 2, x: 26, z: 2.485, yaw: 0, seat: null },
    { id: 3, x: 26, z: -6.925, yaw: 0, seat: null },
  ]
  assert.ok(overlaps(carBox(a), carBox(b)))
  separateCars(world)
  assert.ok(!overlaps(carBox(a), carBox(b)))
  assert.ok(a.z <= 0.17 && b.z >= -4.27)
})

test('a shallow rotated overlap is cleared even when neither driver is pressing the throttle', () => {
  const { world, a, b, driver } = pair()
  Object.assign(a, { speed: 0, yaw: 0.23 })
  b.z = -3.8
  assert.ok(overlaps(carBox(a), carBox(b)))
  separateCars(world)
  assert.ok(!overlaps(carBox(a), carBox(b)))
  const after = [a.x, a.z, b.x, b.z]
  separateCars(world)
  assert.deepEqual([a.x, a.z, b.x, b.z], after)
  assert.equal(driver.z, a.z)
})

test('an occupied Audi hit by the taxi does not trap the following shuttle', () => {
  const room = new Room()
  const { world } = room
  const taxi = world.cars.find((c) => c.id === 'taxi')!
  const car = world.cars.find((c) => c.id === 'audi')!
  const bus = world.cars.find((c) => c.id === 'bus')!
  const p: Player = { id: 1, seat: null, x: -7, z: 26, yaw: 0 }
  world.players.push(p)
  Object.assign(car, { x: -7, z: 28, yaw: 0 })
  assert.equal(interact(world, p, car.id, true), 'ok')
  taxi.speed = 5
  room.update()
  assert.ok(taxi.speed < 0 && car.x > -7)
  assert.equal(p.x, car.x)
  let taxiPassed = false,
    busPassed = false
  for (let i = 0; i < 90 * tickHz; i++) {
    room.update()
    assert.ok(!overlaps(carBox(taxi), carBox(car)) && !overlaps(carBox(bus), carBox(car)))
    if (taxi.x > 20 && taxi.z < 1) taxiPassed = true
    if (bus.x > 20 && bus.z < 1) busPassed = true
  }
  assert.ok(taxiPassed && busPassed)
})

test('a stopped player leaves a narrow lane for the taxi and the shuttle', () => {
  const room = new Room()
  const { world } = room
  const car = world.cars.find((c) => c.id === 'bmw')!
  Object.assign(car, { x: 25, z: 0, yaw: Math.PI, driver: 1 })
  world.players.push({ id: 1, x: car.x, z: car.z, yaw: car.yaw, seat: car.id })
  const passed = new Set()
  for (let i = 0; i < 90 * tickHz; i++) {
    room.update()
    for (const c of world.cars) if (c.x > 20 && c.z < -6 && c.speed > 0) passed.add(c.id)
  }
  assert.ok(passed.has('taxi') && passed.has('bus'))
  assert.deepEqual([car.x, car.z], [25, 0])
})

test('the shuttle backs out of bumper contact before steering into a narrow gap', () => {
  const world = createWorld()
  world.cars = []
  const drive = shuttle(world)
  const bus = world.cars[0]
  let tick = 0
  while (tick < 120 * tickHz && !(bus.x > 23 && bus.z > 4 && bus.z < 6 && Math.cos(bus.yaw) > 0.93))
    drive(++tick)
  assert.ok(tick < 120 * tickHz)
  Object.assign(bus, { x: 26, z: 4.915, yaw: 0, speed: 0, steer: 0 })
  const parked = createWorld().cars
  for (const [id, x, z] of [
    ['vaz', 25.8, 0],
    ['zaz', 22.8, 0],
    ['bmw', 31, 2],
  ] as const) {
    const car = parked.find((c) => c.id === id)!
    world.cars.push({ ...car, x, z, yaw: 0 })
  }
  let backed = false
  for (let i = 0; i < 20 * tickHz && bus.z >= -7; i++) {
    drive(++tick)
    if (bus.speed < 0) backed = true
    for (const c of world.cars.slice(1)) assert.ok(!overlaps(carBox(bus), carBox(c)))
  }
  assert.ok(backed && bus.z < -7)
})

test('the Audi leaves its curb with a friend, rejects a second driver and stops to let them out', () => {
  const world = createWorld(),
    car = world.cars.find((c) => c.id === 'audi')!
  const driver: Player = { id: 1, x: car.x - 1.83, z: car.z, seat: null, yaw: 0 }
  const friend = { ...driver, id: 2, z: car.z + 1 }
  world.players.push(driver, friend)
  assert.deepEqual(actionFor(world, driver)?.message, { kind: 'action', car: car.id, enter: true })
  assert.equal(interact(world, driver, car.id, true), 'ok')
  assert.equal(interact(world, friend, car.id, true), 'busy')
  assert.equal(ride(world, friend, car.id), 'ok')
  for (let i = 0; i < tickHz; i++) advance(world, driver, { ...idle, forward: 1 })
  assert.ok(car.speed > 4)
  assert.equal(interact(world, friend, car.id, false), 'moving')
  for (let i = 0; i < tickHz; i++) advance(world, driver, idle, true)
  assert.equal(interact(world, friend, car.id, false), 'ok')
  assert.equal(interact(world, driver, car.id, false), 'ok')
})
