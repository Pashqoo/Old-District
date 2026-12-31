import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Room, type Peer } from '../apps/server/room.ts'
import { decode, version, type Packet } from '../packages/protocol/index.ts'
import {
  advance,
  carBox,
  createWorld,
  idle,
  interact,
  overlaps,
  tickHz,
  type Player,
} from '../packages/sim/index.ts'
import { launcher, parking, salvo, showDuration, version as map } from '../world/quarter.ts'

function client() {
  const packets: Packet[] = []
  const peer: Peer = { send: (packet) => packets.push(structuredClone(packet)), close: () => {} }
  return { peer, packets }
}
const hello = { kind: 'hello', protocol: version, map, token: '', name: '  Лена   М.  ' } as const

test('names are validated at entry and retained on reconnect, residents stay anonymous', () => {
  const r = new Room()
  const { peer, packets } = client()
  for (const name of ['', ' ', 'a'.repeat(19), '<img>', null, 123]) {
    const command = decode(JSON.stringify({ ...hello, name }))
    assert.ok(command?.kind === 'hello')
    assert.equal(r.join(peer, command), null)
    assert.deepEqual(packets.at(-1), { kind: 'error', reason: 'name' })
  }
  const old = decode(JSON.stringify({ ...hello, protocol: version - 1, name: undefined }))
  assert.ok(old?.kind === 'hello')
  assert.equal(r.join(peer, old), null)
  assert.deepEqual(packets.at(-1), { kind: 'error', reason: 'version' })
  assert.equal(r.sessions.size, 0)
  const s = r.join(peer, hello)!
  const welcome = packets.at(-2)
  assert.ok(welcome?.kind === 'welcome')
  r.leave(s, peer)
  const next = client()
  assert.equal(r.join(next.peer, { ...hello, token: welcome.token }), s)
  const snapshot = next.packets.at(-1)
  assert.ok(snapshot?.kind === 'snapshot')
  assert.deepEqual(
    snapshot.world.players.filter((p) => p.name).map((p) => [p.id, p.name]),
    [[s.player.id, 'Лена М.']],
  )
})

test('one shared five-charge show rejects remote, seated and concurrent launches, then resets', () => {
  const r = new Room()
  const a = client(),
    b = client()
  const one = r.join(a.peer, hello)!,
    two = r.join(b.peer, { ...hello, name: 'Иван' })!
  const launch = (seq: number) => ({ kind: 'launch', seq }) as const
  assert.equal(decode(JSON.stringify(launch(-1))), null)
  assert.deepEqual(decode(JSON.stringify(launch(1))), launch(1))
  r.receive(one, a.peer, launch(1))
  assert.equal(one.result?.outcome, 'distance')
  Object.assign(one.player, { x: launcher.x + 1, z: launcher.z, seat: 'vaz' })
  r.receive(one, a.peer, launch(2))
  assert.equal(one.result?.outcome, 'distance')
  one.player.seat = null
  Object.assign(two.player, { x: launcher.x, z: launcher.z + 1 })
  r.receive(one, a.peer, launch(3))
  r.receive(two, b.peer, launch(1))
  assert.equal(one.result?.outcome, 'ok')
  assert.equal(two.result?.outcome, 'firing')
  assert.equal(salvo.charges, 5)
  for (let i = 0; i < tickHz * 3; i++) r.update()
  const late = client()
  r.join(late.peer, { ...hello, name: 'Олег' })
  const snap = late.packets.at(-1)
  assert.ok(snap?.kind === 'snapshot' && snap.world.show)
  assert.equal(snap.world.show.by, one.player.id)
  assert.ok(Math.abs(snap.world.show.age - 3) < 1e-6)
  for (let i = tickHz * 3; i < showDuration * tickHz; i++) {
    r.receive(one, a.peer, { kind: 'input', seq: i, input: idle })
    r.update()
  }
  r.receive(one, a.peer, launch(3))
  assert.equal(r.world.show, undefined)
  r.receive(one, a.peer, launch(4))
  assert.deepEqual(r.world.show, { by: one.player.id, startTick: r.tick, age: 0 })
})

test('drivers can use all three free spaces next to the militia car and get out', () => {
  const world = createWorld()
  const p: Player = { id: 1, x: 0, z: 0, yaw: 0, seat: null }
  world.players.push(p)
  assert.equal((parking.right - parking.left) / parking.width, 4)
  for (const [index, id] of (['vaz', 'zaz', 'uaz'] as const).entries()) {
    const x = parking.left + (index + 1.5) * parking.width
    const car = world.cars.find((c) => c.id === id)!
    Object.assign(car, { x, z: -28, yaw: 0 })
    Object.assign(p, { x: x + 1.5, z: -28 })
    assert.equal(interact(world, p, id, true), 'ok')
    for (let i = 0; i < tickHz * 5 && car.z > -parking.center; i++)
      advance(world, p, { ...idle, forward: 2 / 16 })
    for (let i = 0; i < 7; i++) advance(world, p, idle, true)
    assert.ok(Math.abs(car.z + parking.center) < 0.3)
    assert.equal(interact(world, p, id, false), 'ok')
  }
})

test('taxi passes an abandoned car across or along the lane and rejoins the ring', () => {
  for (const [id, x, z, yaw] of [
    ['vaz', 5, 26, 0],
    ['vaz', 5, 26, Math.PI / 2],
    ['vaz', -4, 28, 0],
    ['zil', -7, 27, 0.5],
    ['zil', -4, 27, 0],
    ['zil', -6, 27, 1.2],
  ] as const) {
    const r = new Room()
    const parked = r.world.cars.find((c) => c.id === id)!
    const taxi = r.world.cars.find((c) => c.id === 'taxi')!
    Object.assign(parked, { x, z, yaw })
    let passed = false
    for (let i = 0; i < tickHz * 30; i++) {
      r.update()
      if (taxi.x > 23 && taxi.z < 18) passed = true
      assert.equal(overlaps(carBox(taxi), carBox(parked)), false)
    }
    assert.ok(passed, id + ' at ' + [x, z, yaw].join(', '))
    assert.deepEqual([parked.x, parked.z, parked.yaw], [x, z, yaw])
  }
})
