import { observeTraffic } from './traffic.ts'
import { patrol } from './patrol.ts'
import { shuttle } from './shuttle.ts'
import { operate, effects } from '../../packages/sim/effects.ts'
import { population } from './residents.ts'
import { randomUUID } from 'node:crypto'
import {
  advance,
  createWorld,
  distance,
  idle,
  type Input,
  interact,
  launch,
  ride,
  usePlace,
  separateCars,
  syncRiders,
  type Player,
  spawn,
  tickHz,
} from '../../packages/sim/index.ts'
import {
  type Command,
  type Packet,
  playerName,
  snapshotHz,
  version,
} from '../../packages/protocol/index.ts'
import { districtMinutes, type Weather } from '../../packages/protocol/sky.ts'
import { frameBytes, headerBytes, hearingRange } from '../../packages/protocol/voice.ts'
import { showDuration, version as map } from '../../world/quarter.ts'

export interface Peer {
  send: (packet: Packet) => void
  voice?: (frame: Uint8Array) => void
  close: (replaced?: boolean) => void
}
type Session = {
  player: Player
  peer: Peer | null
  last: number
  input: Input
  switchSeq?: number
  skySeq: number
  ack: number
  result?: Extract<Packet, { kind: 'result' }>
}
export class Room {
  world = createWorld()
  private updatePatrol = patrol(this.world)
  private bus = shuttle(this.world)
  private updateResidents = population(this.world)
  sessions = new Map<string, Session>()
  tick = 0
  next = 1
  private weather: Weather = 'sunny'
  private shift = 0
  join(peer: Peer, hello: Extract<Command, { kind: 'hello' }>) {
    const reject = (reason: 'name' | 'version' | 'expired' | 'full') => {
      peer.send({ kind: 'error', reason })
      peer.close()
      return null
    }
    if (hello.protocol !== version || hello.map !== map) return reject('version')
    const name = playerName(hello.name)
    if (!name) return reject('name')
    const token = hello.token || randomUUID()
    let s = this.sessions.get(token)
    if (!s) {
      if (hello.token) return reject('expired')
      if (this.sessions.size >= 8) return reject('full')
      const id = this.next++
      const player = { ...spawn(this.world, id), id, seat: null, yaw: 0 }
      this.world.players.push(player)
      s = { player, peer: null, last: this.tick, input: idle, ack: 0, skySeq: 0 }
      this.sessions.set(token, s)
    }
    s.player.name = name
    delete s.player.offline
    const old = s.peer
    s.peer = peer
    old?.close(true)
    s.switchSeq = 0
    s.ack = 0
    s.skySeq = 0
    s.result = undefined
    s.input = { ...idle, yaw: s.player.yaw }
    s.last = this.tick
    peer.send({ kind: 'welcome', id: s.player.id, token })
    this.snapshot(s)
    return s
  }
  leave(s: Session, peer: Peer) {
    if (s.peer !== peer) return
    s.player.offline = true
    s.peer = null
  }
  receive(s: Session, peer: Peer, m: Command) {
    if (s.peer !== peer) return
    if ((m.kind === 'time' || m.kind === 'weather') && m.seq > s.skySeq) {
      s.skySeq = m.seq
      if (m.kind === 'time') this.shift = m.shift
      else this.weather = m.weather
    }
    if (m.kind === 'input' && m.seq > s.ack) {
      s.ack = m.seq
      s.input = m.input
      s.last = this.tick
    }
    if (m.kind === 'switch' && m.seq > (s.switchSeq ?? 0)) {
      s.switchSeq = m.seq
      operate(this.world, s.player, m.button, this.weather, this.tick, m.yaw ?? s.input.yaw)
    }
    if (m.kind === 'action' || m.kind === 'launch' || m.kind === 'ride' || m.kind === 'use') {
      if (!s.result || m.seq > s.result.seq) {
        const outcome =
          m.kind === 'use'
            ? usePlace(this.world, s.player, m.type, m.index)
            : m.kind === 'ride'
              ? ride(this.world, s.player, m.car)
              : m.kind === 'launch'
                ? launch(this.world, s.player, this.tick)
                : interact(this.world, s.player, m.car, m.enter)
        if (outcome === 'ok') s.input = { ...idle, yaw: s.player.yaw }
        s.result = { kind: 'result', seq: m.seq, outcome }
      }
      if (s.result.seq === m.seq) peer.send(s.result)
    }
  }
  voice(sender: Session, peer: Peer, samples: Uint8Array) {
    if (sender.peer !== peer || samples.byteLength !== frameBytes) return
    for (const listener of this.sessions.values()) {
      if (listener.player.inside !== sender.player.inside || listener === sender || !listener.peer?.voice)
        continue
      const range = distance(sender.player, listener.player)
      if (range >= hearingRange) continue
      const frame = new Uint8Array(headerBytes + frameBytes)
      const header = new DataView(frame.buffer)
      header.setUint32(0, sender.player.id)
      header.setFloat32(4, 1 - range / hearingRange)
      frame.set(samples, headerBytes)
      listener.peer.voice(frame)
    }
  }
  private sky() {
    return { weather: this.weather, shift: this.shift, minute: districtMinutes(Date.now(), this.shift) }
  }
  snapshot(s: Session, sky = this.sky()) {
    s.peer?.send({
      kind: 'snapshot',
      tick: this.tick,
      ack: s.ack,
      skyAck: s.skySeq,
      world: this.world,
      sky,
    })
  }
  update() {
    this.tick++
    separateCars(this.world)
    const show = this.world.show
    if (show) {
      show.age = (this.tick - show.startTick) / tickHz
      if (show.age >= showDuration) delete this.world.show
    }
    for (const [token, s] of this.sessions) {
      const age = this.tick - s.last
      const stale = !s.peer || age > tickHz * 0.3
      const p = s.player
      if (stale && age >= 5 * tickHz) {
        if (p.seat) interact(this.world, p, p.seat, false, true)
        if (s.peer) {
          const peer = s.peer
          this.leave(s, peer)
          peer.close()
        }
      }
      if (age >= 30 * tickHz) {
        this.world.players.splice(this.world.players.indexOf(p), 1)
        this.sessions.delete(token)
        continue
      }
      if (!stale || p.seat) {
        advance(this.world, p, stale ? { ...s.input, forward: 0 } : s.input, age >= tickHz)
      }
    }
    observeTraffic(this.world)
    this.updateResidents()
    this.bus(this.tick)
    this.updatePatrol(this.tick)
    syncRiders(this.world)
    effects(this.world, this.weather, this.tick)
    if (this.tick % (tickHz / snapshotHz) === 0) {
      const sky = this.sky()
      for (const s of this.sessions.values()) {
        this.snapshot(s, sky)
      }
    }
  }
}
