import { population } from './residents.ts'
import { randomUUID } from 'node:crypto'
import {
  advance,
  createWorld,
  idle,
  type Input,
  interact,
  type Player,
  spawn,
  tickHz,
} from '../../packages/sim/index.ts'
import { type Command, type Packet, snapshotHz, version } from '../../packages/protocol/index.ts'
import { version as map } from '../../world/quarter.ts'

export interface Peer {
  send: (packet: Packet) => void
  close: (replaced?: boolean) => void
}
type Session = {
  player: Player
  peer: Peer | null
  last: number
  input: Input
  ack: number
  result?: Extract<Packet, { kind: 'result' }>
}
export class Room {
  world = createWorld()
  private updateResidents = population(this.world)
  sessions = new Map<string, Session>()
  tick = 0
  next = 1
  join(peer: Peer, hello: Extract<Command, { kind: 'hello' }>) {
    const reject = (reason: 'version' | 'expired' | 'full') => {
      peer.send({ kind: 'error', reason })
      peer.close()
      return null
    }
    if (hello.protocol !== version || hello.map !== map) return reject('version')
    const token = hello.token || randomUUID()
    let s = this.sessions.get(token)
    if (!s) {
      if (hello.token) return reject('expired')
      if (this.sessions.size >= 8) return reject('full')
      const id = this.next++
      const player = { ...spawn(this.world, id), id, seat: null, yaw: 0 }
      this.world.players.push(player)
      s = { player, peer: null, last: this.tick, input: idle, ack: 0 }
      this.sessions.set(token, s)
    }
    const old = s.peer
    s.peer = peer
    old?.close(true)
    s.ack = 0
    s.result = undefined
    s.input = { ...idle, yaw: s.player.yaw }
    s.last = this.tick
    peer.send({ kind: 'welcome', id: s.player.id, token })
    this.snapshot(s)
    return s
  }
  leave(s: Session, peer: Peer) {
    if (s.peer === peer) s.peer = null
  }
  receive(s: Session, peer: Peer, m: Command) {
    if (s.peer !== peer) return
    if (m.kind === 'input' && m.seq > s.ack) {
      s.ack = m.seq
      s.input = m.input
      s.last = this.tick
    }
    if (m.kind === 'action') {
      if (!s.result || m.seq > s.result.seq) {
        const outcome = interact(this.world, s.player, m.car, m.enter)
        if (outcome === 'ok') s.input = { ...idle, yaw: s.player.yaw }
        s.result = { kind: 'result', seq: m.seq, outcome }
      }
      if (s.result.seq === m.seq) peer.send(s.result)
    }
  }
  snapshot(s: Session) {
    s.peer?.send({ kind: 'snapshot', tick: this.tick, ack: s.ack, world: this.world })
  }
  update() {
    this.tick++
    for (const [token, s] of this.sessions) {
      const age = this.tick - s.last
      const stale = !s.peer || age > tickHz * 0.3
      const p = s.player
      if (stale && age >= 5 * tickHz) {
        if (p.seat) interact(this.world, p, p.seat, false, true)
        if (s.peer) {
          const peer = s.peer
          s.peer = null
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
    this.updateResidents()
    if (this.tick % (tickHz / snapshotHz) === 0) {
      for (const s of this.sessions.values()) {
        this.snapshot(s)
      }
    }
  }
}
