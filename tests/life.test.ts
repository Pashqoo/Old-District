import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actionFor } from '../apps/web/action.ts'
import { Room, type Peer } from '../apps/server/room.ts'
import { version, decode } from '../packages/protocol/index.ts'
import { frameBytes } from '../packages/protocol/voice.ts'
import { version as map } from '../world/quarter.ts'
import { doors, seats } from '../world/doors.ts'
import {
  advance,
  createWorld,
  idle,
  interact,
  ride,
  syncRiders,
  tickHz,
  usePlace,
  localTarget,
  distance,
  type Player,
} from '../packages/sim/index.ts'
import { effects, operate } from '../packages/sim/effects.ts'

const player = (id: number): Player => ({ id, seat: null, yaw: 0, x: 27.5, z: 4 })
function connect(room: Room, token = '') {
  let voice = 0
  const peer: Peer = {
    send() {},
    close() {},
    voice() {
      voice++
    },
  }
  const session = room.join(peer, { kind: 'hello', protocol: version, map, name: 'Вера', token })!
  return { session, peer, p: session.player, heard: () => voice }
}

test('each door has an exit to the same street, each bench can be vacated', () => {
  const world = createWorld(),
    p = player(1)
  world.players.push(p)
  for (const [index, d] of doors.entries()) {
    p.x = d.x
    p.z = d.z
    assert.deepEqual(localTarget(p), { type: 'door', index })
    assert.equal(usePlace(world, p, 'door', index), 'ok')
    assert.equal(p.inside, index)
    assert.equal(usePlace(world, p, 'exit', index), 'ok', JSON.stringify(d))
    assert.equal(p.inside, undefined)
    assert.ok(distance(p, d) < 2.5)
  }
  for (const [index, b] of seats.entries()) {
    p.x = b.x
    p.z = b.z
    assert.equal(usePlace(world, p, 'sit', index), 'ok')
    advance(world, p, { ...idle, side: 1 })
    assert.equal(distance(p, b), 0)
    assert.equal(usePlace(world, { ...p, bench: undefined, id: 4 }, 'sit', index), 'busy')
    assert.equal(usePlace(world, p, 'stand', index), 'ok')
    assert.equal(p.bench, undefined)
  }
})

test('interiors have independent collisions, occupants and voice', () => {
  const room = new Room(),
    one = connect(room),
    two = connect(room)
  function enter(who: typeof one, index: number, seq: number) {
    const { x, z } = doors[index]
    Object.assign(who.p, { x, z })
    room.receive(who.session, who.peer, { kind: 'use', type: 'door', index, seq })
    assert.equal(who.p.inside, index)
  }
  const speak = () => room.voice(one.session, one.peer, new Uint8Array(frameBytes))
  enter(one, 0, 1)
  Object.assign(two.p, { x: one.p.x, z: one.p.z })
  speak()
  assert.equal(two.heard(), 0)
  enter(two, 1, 1)
  speak()
  assert.equal(two.heard(), 0)
  room.receive(two.session, two.peer, { kind: 'use', type: 'exit', index: 1, seq: 2 })
  enter(two, 0, 3)
  assert.ok(distance(one.p, two.p) > 0.56)
  speak()
  assert.equal(two.heard(), 1)
  assert.equal(interact(room.world, one.p, 'vaz', true), 'busy')
  for (let i = 0; i < 100; i++) advance(room.world, one.p, { ...idle, forward: 1 })
  assert.ok(one.p.z >= -3.15 && one.p.z < -2)
  assert.equal(usePlace(room.world, one.p, 'exit', 2), 'distance')
  assert.equal(usePlace(room.world, one.p, 'exit', 0), 'distance')
  assert.equal(localTarget(one.p), undefined)
})
test('riders never steer, take the driver seat or release it when leaving', () => {
  const world = createWorld(),
    car = world.cars[0]
  const [driver, friend, second, third, extra] = [1, 2, 3, 4, 5].map(player)
  world.players.push(driver, friend, second, third, extra)
  assert.equal(actionFor(world, friend, true)?.message.kind, 'ride')
  assert.equal(ride(world, friend, 'vaz'), 'ok')
  assert.equal(interact(world, driver, 'vaz', true), 'ok')
  assert.equal(actionFor(world, second, true)?.message.kind, 'ride')
  assert.equal(actionFor(world, second)?.message.kind, 'ride')
  for (const p of [second, third]) assert.equal(ride(world, p, 'vaz'), 'ok')
  assert.equal(ride(world, extra, 'vaz'), 'busy')
  advance(world, friend, { ...idle, forward: 1, side: 1 })
  assert.equal(car.speed, 0)
  operate(world, friend, 'horn', 'sunny', 0)
  assert.equal(car.hornUntil, undefined)
  assert.equal(interact(world, third, 'vaz', false), 'ok')
  assert.equal(car.driver, driver.id)
  for (let i = 0; i < 12; i++) advance(world, driver, { ...idle, forward: 1 })
  syncRiders(world)
  assert.equal(distance(car, friend), 0)
  assert.equal(interact(world, friend, 'vaz', false), 'moving')
  assert.equal(interact(world, friend, 'vaz', false, true), 'ok')
  assert.ok(car.speed > 0 && car.driver === 1)
})
test('signals are sequenced, invalid packets rejected, reconnect retains a passenger seat', () => {
  const room = new Room(),
    a = connect(room),
    b = connect(room),
    car = room.world.cars[0]
  for (const p of [a.p, b.p]) Object.assign(p, { x: 27.5, z: 4 })
  room.receive(a.session, a.peer, { kind: 'action', car: 'vaz', enter: true, seq: 1 })
  room.receive(b.session, b.peer, { kind: 'ride', car: 'vaz', seq: 1 })
  for (const button of ['left', 'hazard', 'right', 'right', 'horn'] as const) {
    const seq = (a.session.switchSeq ?? 0) + 1
    for (let i = 0; i < 2; i++) room.receive(a.session, a.peer, { kind: 'switch', button, seq })
    if (button !== 'horn') assert.equal(car.signal, seq === 4 ? undefined : button)
  }
  assert.ok(car.hornUntil)
  const token = [...room.sessions.keys()][1]
  room.leave(b.session, b.peer)
  const c = connect(room, token)
  assert.equal(c.p.passenger, 1)
  room.leave(c.session, c.peer)
  for (let i = 1; i <= 5 * tickHz; i++) {
    room.receive(a.session, a.peer, { kind: 'input', seq: i, input: idle })
    room.update()
  }
  assert.equal(c.p.seat, null)
  assert.equal(car.driver, a.p.id)
  for (const bad of [
    { kind: 'switch', button: 'steer' },
    { kind: 'switch', button: 'snowball', yaw: 4 },
    { kind: 'switch', button: 'snowball', yaw: '0' },
    { kind: 'ride', car: 'fake' },
    { kind: 'use', type: 'door', index: -1 },
    { kind: 'use', type: 'seat', index: 1 },
  ])
    assert.equal(decode(JSON.stringify({ ...bad, seq: 1 })), null)
})
test('snow is required for a throw, impacts burst and standing water dries', () => {
  const world = createWorld(),
    p = player(1)
  world.players.push(p, { ...player(2), z: 0 })
  operate(world, p, 'snowball', 'rain', 1)
  assert.equal(world.snowballs, undefined)
  for (let i = 0; i < 2; i++) operate(world, p, 'snowball', 'snow', 1)
  const balls = () => world.snowballs ?? []
  assert.equal(balls().length, 1)
  for (let i = 0; i < 10; i++) effects(world, 'snow', i)
  assert.ok(balls()[0].burst)
  for (let i = 10; i < 30; i++) effects(world, 'snow', i)
  assert.equal(balls().length, 0)
  effects(world, 'rain', 31)
  effects(world, 'sunny', 32)
  assert.ok(world.wet && world.wet < 1)
  for (let i = 0; i <= 120 * tickHz; i++) effects(world, 'sunny', 33 + i)
  assert.equal(world.wet, 0)
})
test('the shuttle alternates stops every 30 seconds with a passenger', () => {
  const room = new Room(),
    bus = room.world.cars.find((c) => c.id === 'bus')!
  const p = { ...player(1), x: bus.x, z: bus.z - 2.1 }
  room.world.players.push(p)
  assert.equal(ride(room.world, p, 'bus'), 'ok')
  for (let i = 0; i < 330 * tickHz; i++) {
    room.update()
    assert.equal(distance(p, bus), 0)
    if (i % (30 * tickHz) === 28 * tickHz) {
      assert.equal(bus.speed, 0)
      assert.equal(bus.departure, i + 2 * tickHz)
      assert.equal(Math.sign(bus.z), i % (60 * tickHz) < 30 * tickHz ? -1 : 1)
    }
  }
})
test('a snowball uses the last turn received before the next tick', () => {
  const room = new Room(),
    { session, peer } = connect(room)
  room.receive(session, peer, { kind: 'weather', weather: 'snow', seq: 1 })
  room.receive(session, peer, { kind: 'input', seq: 1, input: { ...idle, yaw: 1.2 } })
  room.receive(session, peer, { kind: 'switch', seq: 1, button: 'snowball' })
  assert.equal(room.world.snowballs?.[0]?.yaw, 1.2)
})
test('a throw can carry a newer aim than the last movement tick', () => {
  const room = new Room(),
    { session, peer } = connect(room)
  room.receive(session, peer, { kind: 'weather', weather: 'snow', seq: 1 })
  room.receive(session, peer, { kind: 'input', seq: 1, input: { ...idle, yaw: 1.2 } })
  const m = decode(JSON.stringify({ kind: 'switch', button: 'snowball', seq: 1, yaw: -0.91 }))
  assert.ok(m)
  room.receive(session, peer, m)
  assert.equal(room.world.snowballs?.[0]?.yaw, -0.91)
})
