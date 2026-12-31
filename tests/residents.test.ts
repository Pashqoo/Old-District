import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../apps/server/room.ts'
import { decode, version, type Packet } from '../packages/protocol/index.ts'
import {
  advance,
  createWorld,
  distance,
  idle,
  interact,
  nearby,
  spawn,
  spec,
  tickHz,
  type Player,
} from '../packages/sim/index.ts'
import { bin, households, road, shop, pavement, version as map } from '../world/quarter.ts'

test('sprint is a validated walking input with normalized diagonal speed', () => {
  const world = createWorld()
  const start = { x: 3.35, z: 3 }
  const p: Player = { ...start, id: 1, yaw: 0, seat: null }
  const message = (sprint: unknown) =>
    decode(JSON.stringify({ kind: 'input', seq: 1, input: { ...idle, forward: 1, sprint } }))
  assert.equal(message(4), null)
  assert.equal(message('true'), null)
  assert.ok(message(true))
  for (const sprint of [true, false]) {
    Object.assign(p, start)
    for (let i = 0; i < tickHz; i++) advance(world, p, { ...idle, forward: 1, side: 1, sprint })
    assert.ok(Math.abs(distance(p, start) - (sprint ? 6.4 : 3.6)) < 1e-8)
  }
  Object.assign(p, { x: 27, z: 4 })
  assert.equal(interact(world, p, 'vaz', true), 'ok')
  advance(world, p, { ...idle, forward: 1, sprint: true })
  assert.equal(world.cars[0].speed, 4.6 / tickHz)
})
test('residents share the sidewalks, stop at destinations and return to their vehicles in a full room', () => {
  const r = new Room()
  for (let id = 1; id <= 8; id++) r.world.players.push({ id, ...spawn(r.world, id), seat: null, yaw: 0 })
  const people = r.world.players.filter((p) => p.bot && p.bot !== 'smoke')
  assert.equal(people.length, 6)
  const arrivals = new Set<string>()
  const rides = new Map<number, number>()
  for (let i = 0; i < tickHz * 180; i++) {
    r.update()
    for (const [index, p] of people.entries()) {
      if (p.seat) {
        assert.equal(r.world.cars.find((c) => c.id === p.seat)?.driver, p.id)
        if (p.z < -4 && p.x > 23) rides.set(p.id, i)
      } else {
        const [home, friend] = households[index]
        if (index < 4) assert.ok(pavement(p))
        if (p.bot === 'home' && i > tickHz * 10 && distance(p, home) < 0.16) arrivals.add(p.id + 'home')
        if (p.bot === 'visit' && distance(p, friend) < 0.16) arrivals.add(p.id + 'visit')
        if (p.bot === 'shop' && distance(p, shop) < 0.16) arrivals.add(p.id + 'shop')
      }
    }
  }
  for (const p of people.slice(0, 4))
    for (const task of ['shop', 'home', 'visit']) assert.ok(arrivals.has(p.id + task), p.id + task)
  assert.ok(arrivals.has('-5shop') && arrivals.has('-6visit'))
  assert.ok((rides.get(-5) ?? 0) > tickHz * 60 && (rides.get(-6) ?? 0) > tickHz * 60)
})
test('taking a parked car leaves its former driver walking and never steals the seat', () => {
  const r = new Room()
  const car = r.world.cars.find((c) => c.id === 'blue')!
  const driver = car.driver
  for (let i = 0; i < tickHz * 8; i++) r.update()
  assert.equal(car.driver, null)
  const p: Player = { id: 1, x: car.x, z: car.z + 2, seat: null, yaw: 0 }
  r.world.players.push(p)
  assert.equal(interact(r.world, p, car.id, true), 'ok')
  for (let i = 0; i < tickHz * 60; i++) r.update()
  assert.equal(car.driver, 1)
  assert.equal(r.world.players.find((q) => q.id === driver)?.seat, null)
})
test('previous map and protocol cannot join and residents never consume session slots', () => {
  const r = new Room()
  const messages: Packet[] = []
  const peer = { send: (msg: Packet) => messages.push(msg), close: () => {} }
  const hello = { kind: 'hello', protocol: version, map, token: '', name: 'Иван' } as const
  assert.equal(r.join(peer, { ...hello, map: map - 1 }), null)
  assert.equal(r.join(peer, { ...hello, protocol: version - 1 }), null)
  assert.deepEqual(messages, [
    { kind: 'error', reason: 'version' },
    { kind: 'error', reason: 'version' },
  ])
  for (let i = 0; i < 8; i++) assert.ok(r.join(peer, hello))
  assert.equal(r.join(peer, hello), null)
  assert.deepEqual(messages.at(-1), { kind: 'error', reason: 'full' })
})

test('nearby selects the closest free car, including extra vehicles', () => {
  const world = createWorld()
  const p: Player = { id: 1, x: 27, z: 4, seat: null, yaw: 0 }
  const taxi = world.cars.find((c) => c.id === 'taxi')!
  Object.assign(taxi, { x: 25.5, z: 4 })
  assert.equal(nearby(world, p)?.id, 'taxi')
  taxi.driver = -1
  assert.equal(nearby(world, p)?.id, 'vaz')
})

test('driver uses a free exit and completes the errand when a player stands by the curb door', () => {
  const r = new Room()
  const car = r.world.cars.find((c) => c.id === 'blue')!
  const driver = r.world.players.find((p) => p.id === car.driver)!
  for (let i = 0; i < tickHz * 3; i++) r.update()
  r.world.players.push({ id: 1, x: 1.13, z: -30.62, yaw: 0, seat: null })
  let visited = false
  for (let i = 0; i < tickHz * 60; i++) {
    r.update()
    if (!driver.seat && distance(driver, shop) < 0.16) visited = true
    if (visited && driver.seat) break
  }
  assert.ok(visited)
  assert.equal(driver.seat, 'blue')
})

test('residents keep moving when several arrive at the shop together', () => {
  const r = new Room()
  const last = r.world.players.map((p) => ({ activity: p.bot, tick: 0 }))
  for (let i = 0; i < tickHz * 1800; i++) {
    r.update()
    for (const [j, p] of r.world.players.entries()) {
      if (p.bot === 'smoke') continue
      if (p.bot !== last[j].activity) last[j] = { activity: p.bot, tick: i }
      if (i - last[j].tick > tickHz * 120)
        assert.fail('Resident ' + p.id + ' stalled on ' + p.bot + ' at ' + p.x + ', ' + p.z)
    }
  }
})

test('shop visitors wait beside the door and leave room for the previous customer to exit', () => {
  const room = new Room()
  const arrivals = new Set<number>()
  let queued = false
  for (let i = 0; i < tickHz * 45; i++) {
    room.update()
    const shoppers = room.world.players.filter((p) => p.bot === 'shop')
    const atDoor = shoppers.filter((p) => distance(p, shop) < 0.16)
    assert.ok(atDoor.length <= 1)
    for (const p of atDoor) arrivals.add(p.id)
    if (atDoor.length && shoppers.some((p) => p !== atDoor[0] && distance(p, shop) < 1)) {
      queued = true
      for (const p of shoppers) {
        if (p !== atDoor[0]) assert.ok(Math.abs(p.x - shop.x) > 0.56 || p.z > shop.z + 1, 'Exit blocked')
      }
    }
  }
  assert.ok(queued)
  assert.deepEqual(arrivals, new Set([-3, -5, -1]))
  assert.ok(room.world.players.every((p) => !arrivals.has(p.id) || distance(p, shop) > 1))
})

test('a player standing in the shop doorway does not trap visitors or their driver', () => {
  const room = new Room()
  const player: Player = { id: 1, ...shop, yaw: 0, seat: null }
  room.world.players.push(player)
  const visitors = new Set<number>()
  for (let i = 0; i < tickHz * 60; i++) {
    room.update()
    for (const p of room.world.players) {
      if (p.bot === 'shop' && distance(p, shop) < 1) visitors.add(p.id)
      if (!p.seat && p !== player)
        assert.ok(Math.abs(p.x - shop.x) >= 0.56 || Math.abs(p.z - shop.z) >= 0.56)
    }
  }
  assert.deepEqual(visitors, new Set([-3, -5, -1]))
  assert.ok(room.world.players.every((p) => !visitors.has(p.id) || distance(p, shop) > 2))
  assert.equal(room.world.cars.find((c) => c.id === 'blue')?.driver, -5)
})

for (const speed of [5, spec('vaz').top]) {
  test(`the shopper yields to traffic passing the parking space at ${speed} m/s`, () => {
    const room = new Room()
    const blue = room.world.cars.find((c) => c.id === 'blue')!
    const visitor = room.world.players.find((p) => p.id === blue.driver)!
    const passing = room.world.cars.find((c) => c.id === 'vaz')!
    for (let i = 0; i < 60 * tickHz && visitor.bot !== 'return'; i++) room.update()
    assert.equal(visitor.bot, 'return')
    for (let i = 0; i < tickHz * 20 && distance(visitor, blue) > 1.65; i++) room.update()
    assert.ok(distance(visitor, blue) <= 1.65)
    Object.assign(passing, { x: blue.x + speed, z: -road, yaw: Math.PI / 2 })
    const driver: Player = { id: 1, x: passing.x, z: passing.z, seat: null, yaw: 0 }
    room.world.players.push(driver)
    assert.equal(interact(room.world, driver, 'vaz', true), 'ok')
    passing.speed = speed
    const input = { ...idle, forward: speed / spec('vaz').top }
    for (let i = 0; i < tickHz; i++) {
      advance(room.world, driver, input)
      room.update()
      assert.equal(blue.driver, null)
    }
    for (let i = 0; i < tickHz * 4; i++) {
      advance(room.world, driver, input)
      room.update()
    }
    assert.equal(blue.driver, visitor.id)
    assert.ok(blue.speed > 0)
  })
}
test('two smokers stay beside the bin clear of the queue and exit lane', () => {
  const r = new Room()
  const stationary = r.world.players.filter((p) => p.bot === 'smoke')
  assert.equal(stationary.length, 2)
  assert.equal(new Set(r.world.players.map((p) => p.id)).size, 8)
  for (let i = 0; i < tickHz * 65; i++) {
    r.update()
    for (const p of stationary) {
      assert.ok(p.id < 0 && !p.name && !p.seat && p.x > shop.x + 2.5)
      assert.ok(distance(p, bin) > 0.6 && distance(p, bin) < 1.2)
      for (const other of r.world.players)
        if (other !== p) assert.ok(Math.abs(other.x - p.x) >= 0.56 || Math.abs(other.z - p.z) >= 0.56)
    }
  }
})
