import { test } from 'node:test'
import assert from 'node:assert/strict'
import { type Peer, Room } from '../apps/server/room.ts'
import { decode, type Packet, version } from '../packages/protocol/index.ts'
import {
  advance,
  createWorld,
  idle,
  interact,
  nearby,
  type Player,
  spawn,
  tickHz,
} from '../packages/sim/index.ts'
import { frameBytes, headerBytes, hearingRange } from '../packages/protocol/voice.ts'
import { version as map } from '../world/quarter.ts'
const hello = { kind: 'hello', protocol: version, map, token: '', name: 'Иван' } as const
function open(room: Room, token = '') {
  const messages: Packet[] = []
  const peer: Peer = {
    send: (m) => messages.push(structuredClone(m)),
    close: () => room.leave(session!, peer),
  }
  const session = room.join(peer, { ...hello, token })
  assert.ok(session)
  const welcome = messages[0]
  assert.ok(welcome.kind === 'welcome')
  return { peer, session, messages, token: welcome.token }
}
test('only one driver, idempotent entry and independent cars', () => {
  for (let i = 0; i < 100; i++) {
    const r = new Room()
    const first = open(r),
      second = open(r)
    const racers = i % 2 ? [first, second] : [second, first]
    const request = { kind: 'action', seq: 1, car: 'vaz', enter: true } as const
    for (const [j, { session, peer }] of racers.entries()) {
      Object.assign(session.player, { x: 27, z: 4 + j })
      r.receive(session, peer, request)
      r.receive(session, peer, request)
    }
    assert.deepEqual(
      racers.map((c) => c.session.result?.outcome),
      ['ok', 'busy'],
    )
    assert.equal(r.world.cars[0].driver, racers[0].session.player.id)
    const other = racers[1].session.player
    Object.assign(other, { x: 25, z: -5 })
    assert.equal(interact(r.world, other, 'zaz', true), 'ok')
  }
})
test('walk to the VAZ, drive, reject unsafe exit, stop and transfer', () => {
  const world = createWorld()
  const p: Player = { id: 1, ...spawn(world, 1), seat: null, yaw: 0 }
  world.players.push(p)
  assert.equal(interact(world, p, 'vaz', true), 'distance')
  for (let i = 0; i < tickHz; i++) advance(world, p, { ...idle, forward: 1 })
  assert.equal(nearby(world, p)?.id, 'vaz')
  assert.equal(interact(world, p, 'vaz', true), 'ok')
  for (let i = 0; i < tickHz * 2; i++) advance(world, p, { ...idle, forward: 1 })
  assert.ok(p.z < -4)
  assert.equal(interact(world, p, 'vaz', false), 'moving')
  for (let i = 0; i < tickHz; i++) advance(world, p, idle, true)
  const car = world.cars[0]
  car.x = -33
  assert.equal(interact(world, p, 'vaz', false), 'ok')
  assert.ok(p.x > car.x)
  assert.equal(car.driver, null)
})
test('all exits occupied keeps the seat', () => {
  const world = createWorld()
  const p: Player = { id: 1, x: 27, z: 4, yaw: 0, seat: null }
  world.players.push(p)
  assert.equal(interact(world, p, 'vaz', true), 'ok')
  for (const [x, z] of [
    [27.53, 4],
    [30.47, 4],
    [29, 6.685],
    [29, 1.315],
  ]) {
    world.players.push({ id: world.players.length + 1, x, z, seat: null, yaw: 0 })
  }
  assert.equal(interact(world, p, 'vaz', false), 'blocked')
  assert.equal(p.seat, 'vaz')
})
test('stale input stops the car, disconnect releases seat, resume is unique and expires', () => {
  const r = new Room()
  const a = open(r)
  Object.assign(a.session.player, { x: 27, z: 4 })
  r.receive(a.session, a.peer, { kind: 'action', seq: 1, car: 'vaz', enter: true })
  for (let i = 1; i <= tickHz; i++) {
    r.receive(a.session, a.peer, { kind: 'input', seq: i, input: { ...idle, forward: 1 } })
    r.update()
  }
  const wait = (seconds: number) => {
    for (let i = 0; i < tickHz * seconds; i++) r.update()
  }
  wait(3)
  assert.equal(r.world.cars[0].speed, 0)
  const b = open(r, a.token)
  assert.equal(b.session.player.seat, 'vaz')
  r.receive(a.session, a.peer, { kind: 'action', seq: 3, car: 'vaz', enter: false })
  assert.equal(r.world.cars[0].driver, a.session.player.id)
  r.leave(b.session, b.peer)
  wait(10)
  assert.equal(r.world.cars[0].driver, null)
  const c = open(r, a.token)
  assert.equal(c.session.player.seat, null)
  assert.equal(r.world.players.filter((p) => !p.bot).length, 1)
  wait(31)
  assert.equal(r.world.players.filter((p) => !p.bot).length, 0)
  const errors: Packet[] = []
  const peer = { send: (m: Packet) => errors.push(m), close: () => {} }
  r.join(peer, { ...hello, token: a.token })
  r.join(peer, { ...hello, protocol: -1 })
  assert.deepEqual(errors, [
    { kind: 'error', reason: 'expired' },
    { kind: 'error', reason: 'version' },
  ])
})
test('protocol rejects malformed packets, forged positions and invalid controls', () => {
  for (const raw of [
    '{',
    'null',
    '{"kind":"pose","x":11}',
    JSON.stringify({ kind: 'input', seq: 1, input: { ...idle, side: 2 } }),
  ])
    assert.equal(decode(raw), null)
  const command = { kind: 'input', seq: 1, input: idle }
  assert.deepEqual(decode(JSON.stringify(command)), command)
})
test('the ring road supports a full lap in every player vehicle model', () => {
  for (const vehicle of ['vaz', 'zaz', 'zil', 'uaz', 'audi', 'bmw', 'izh'] as const) {
    const world = createWorld()
    const car = world.cars.find((c) => c.id === vehicle)!
    Object.assign(car, { x: 26, z: 0, yaw: 0 })
    const p: Player = { id: 1, x: 24, z: 0, yaw: 0, seat: null }
    world.players.push(p)
    assert.equal(interact(world, p, vehicle, true), 'ok')
    for (const [x, z] of [
      [26, -19],
      [24, -24],
      [19, -26],
      [-19, -26],
      [-24, -24],
      [-26, -19],
      [-26, 19],
      [-24, 24],
      [-19, 26],
      [19, 26],
      [24, 24],
      [26, 19],
      [26, 0],
    ]) {
      let ticks = 0
      while (Math.hypot(x - p.x, z - p.z) > 2.8 && ticks++ < 400) {
        const a = Math.atan2(p.x - x, p.z - z) - p.yaw
        const turn = Math.atan2(Math.sin(a), Math.cos(a))
        advance(world, p, { forward: 0.31, side: Math.max(-1, Math.min(1, -turn * 2.7)), yaw: 0 })
      }
      assert.ok(ticks < 400, vehicle + ' failed to reach ' + [x, z] + ' from ' + [p.x, p.z])
    }
  }
})

test('room sky follows the latest change per setting across joins and reconnects', () => {
  const room = new Room()
  const a = open(room),
    b = open(room)
  const sky = (client: ReturnType<typeof open>) => {
    const packet = client.messages.at(-1)
    assert.ok(packet?.kind === 'snapshot')
    return packet.sky
  }
  room.receive(a.session, a.peer, { kind: 'time', shift: 60, seq: 1 })
  room.receive(b.session, b.peer, { kind: 'weather', weather: 'rain', seq: 1 })
  room.receive(a.session, a.peer, { kind: 'weather', weather: 'snow', seq: 2 })
  room.receive(a.session, a.peer, { kind: 'weather', weather: 'sunny', seq: 2 })
  room.update()
  room.update()
  assert.deepEqual(sky(a), sky(b))
  assert.equal(sky(a).weather, 'snow')
  assert.equal(sky(a).shift, 60)
  const late = open(room)
  assert.equal(sky(late).weather, 'snow')
  room.receive(late.session, late.peer, { kind: 'time', shift: -120, seq: 1 })
  const restored = open(room, a.token)
  assert.equal(sky(restored).shift, -120)
  room.receive(a.session, a.peer, { kind: 'time', shift: 30, seq: 99 })
  room.receive(restored.session, restored.peer, { kind: 'weather', weather: 'cloudy', seq: 1 })
  room.update()
  room.update()
  assert.equal(sky(b).shift, -120)
  assert.equal(sky(b).weather, 'cloudy')
  assert.equal(sky(open(new Room())).weather, 'sunny')
})
test('voice reaches only nearby listeners, with attenuation and no echo or stale sender', () => {
  const room = new Room()
  const a = open(room),
    b = open(room),
    c = open(room)
  const audio: Uint8Array[] = []
  a.peer.voice = () => assert.fail('echo')
  b.peer.voice = (frame) => audio.push(frame)
  c.peer.voice = () => assert.fail('outside hearing range')
  Object.assign(a.session.player, { x: 0, z: 0 })
  Object.assign(b.session.player, { x: hearingRange / 2, z: 0 })
  Object.assign(c.session.player, { x: 0, z: hearingRange })
  const frame = new Uint8Array(frameBytes).fill(24)
  room.voice(a.session, a.peer, frame.subarray(1))
  assert.equal(audio.length, 0)
  room.voice(a.session, a.peer, frame)
  assert.equal(audio.length, 1)
  const header = new DataView(audio[0].buffer)
  assert.equal(header.getUint32(0), a.session.player.id)
  assert.equal(header.getFloat32(4), 0.5)
  assert.deepEqual(audio[0].subarray(headerBytes), frame)
  b.session.player.x = hearingRange + 1
  room.voice(a.session, a.peer, frame)
  b.session.player.x = 1
  open(room, a.token)
  room.voice(a.session, a.peer, frame)
  assert.equal(audio.length, 1)
})
test('roster drops disconnected peers immediately and ignores a replaced socket closing', () => {
  const r = new Room()
  const a = open(r),
    b = open(r)
  const online = () => {
    r.snapshot(a.session)
    const packet = a.messages.at(-1)
    assert.ok(packet?.kind === 'snapshot')
    return packet.world.players.filter((p) => !p.bot && !p.offline).map((p) => p.id)
  }
  assert.deepEqual(online(), [1, 2])
  r.leave(b.session, b.peer)
  assert.deepEqual(online(), [1])
  const resumed = open(r, b.token)
  r.leave(b.session, b.peer)
  assert.deepEqual(online(), [1, 2])
  for (let i = 1; i <= tickHz * 5; i++) {
    r.receive(a.session, a.peer, { kind: 'input', seq: i, input: idle })
    r.update()
  }
  assert.equal(resumed.session.peer, null)
  assert.deepEqual(online(), [1])
})
