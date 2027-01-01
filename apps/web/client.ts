import { actionFor } from './action.ts'
import {
  syncRiders,
  predictInput,
  type Input,
  type Player,
  step,
  type World,
} from '../../packages/sim/index.ts'
import { version as map } from '../../world/quarter.ts'
import { type Command, type Packet, version } from '../../packages/protocol/index.ts'
import { Controls, wrap } from './input.ts'

import { skySettings } from './settings.ts'
import { GameAudio } from './gameAudio.ts'
import { Voice } from './voice.ts'
import type { Switch } from '../../packages/sim/effects.ts'
import { Motion } from './motion.ts'

const errors = {
  firing: 'Салют уже идёт',
  busy: 'Место уже занято',
  distance: 'Подойдите ближе',
  moving: 'Сначала остановитесь',
  blocked: 'Нет места для выхода',
  invalid: 'Действие недоступно',
}
export class Client {
  name = ''
  socket?: WebSocket
  id = 0
  seq = 0
  actionSeq = 0
  private skySeq = 0
  readonly sky = skySettings((change) => {
    if (this.status || this.socket?.readyState !== WebSocket.OPEN) return 0
    this.send({ ...change, seq: ++this.skySeq })
    return this.skySeq
  })
  private notify = (message: string) => {
    this.notice = message
    this.until = performance.now() + 3200
  }
  readonly audio = new GameAudio(this.notify)
  private voice = new Voice(
    this.audio,
    (frame) => {
      const ws = this.socket
      if (this.status || ws?.readyState !== WebSocket.OPEN || ws.bufferedAmount >= 4096) return false
      ws.send(frame)
      return true
    },
    this.notify,
  )
  private launching = false
  awaitingAction = false
  tick = -1
  world?: World
  self?: Player
  pending: { seq: number; input: Input }[] = []
  private buttonSeq = 0
  controls = new Controls(
    (ride) => this.interact(ride),
    (button: Switch) => {
      if (!this.status)
        this.send({
          kind: 'switch',
          button,
          seq: ++this.buttonSeq,
          yaw: button === 'snowball' ? wrap(this.controls.yaw) : undefined,
        })
    },
  )
  status = 'Подключение к району…'
  notice = ''
  until = 0
  lastFrame = 0
  lastSnapshot = 0
  accumulator = 0
  delay = 300
  stopped = false
  private motion = new Motion()
  private history: { time: number; world: World }[] = []
  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.socket?.readyState === WebSocket.OPEN) {
        this.send({
          kind: 'input',
          seq: ++this.seq,
          input: this.controls.sample(),
        })
        this.sky.offline()
        this.socket.close()
      }
    })
  }
  connect() {
    if (document.hidden) {
      document.addEventListener('visibilitychange', () => this.connect(), {
        once: true,
      })
      return
    }
    const url = new URL('/game', location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    this.tick = -1
    const ws = (this.socket = new WebSocket(url))
    ws.binaryType = 'arraybuffer'
    const timeout = setTimeout(() => {
      ws.close()
    }, 3000)
    ws.onopen = () =>
      this.send({
        kind: 'hello',
        protocol: version,
        name: this.name,
        map,
        token: sessionStorage.getItem('district') ?? '',
      })
    ws.onmessage = (e) => {
      if (ws.readyState !== WebSocket.OPEN || this.socket !== ws) return
      if (e.data instanceof ArrayBuffer) {
        if (!this.status && this.tick >= 0) this.voice.play(e.data)
        return
      }
      const m: Packet = JSON.parse(e.data)
      if (m.kind === 'error') {
        if (m.reason === 'expired') {
          sessionStorage.removeItem('district')
          return
        }
        this.stopped = true
        this.status =
          m.reason === 'name'
            ? 'Проверьте имя и обновите страницу'
            : m.reason === 'version'
              ? 'Обновите страницу для новой версии'
              : 'Во дворе нет мест. Попробуйте позже'
      }
      if (m.kind === 'welcome') {
        this.id = m.id
        this.tick = -1
        this.seq = 0
        this.actionSeq = 0
        this.pending = []
        this.history = []
        sessionStorage.setItem('district', m.token)
      }
      if (m.kind === 'snapshot' && m.tick > this.tick) {
        if (this.tick < 0) {
          clearTimeout(timeout)
          this.delay = 300
          this.voice.connected()
        }
        this.receive(m)
      }
      if (m.kind === 'result' && m.seq === this.actionSeq) {
        if (m.outcome === 'ok') {
          if (this.launching) this.awaitingAction = false
          return
        }
        this.awaitingAction = false
        this.notice = errors[m.outcome]
        this.until = performance.now() + 1800
      }
    }
    ws.onclose = (e) => {
      clearTimeout(timeout)
      this.sky.offline()
      this.voice.disconnect()
      this.controls.reset()
      if (e.code === 4001) {
        this.stopped = true
        this.status = 'Игра открыта в другой вкладке'
      }
      if (this.stopped) return
      this.status = 'Восстанавливаем связь…'
      setTimeout(() => this.connect(), this.delay)
      this.delay = Math.min(4000, this.delay * 2)
    }
  }
  send(m: Command) {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(m))
    }
  }
  interact(ride = false) {
    if (
      !this.world ||
      !this.self ||
      this.status ||
      this.awaitingAction ||
      this.socket?.readyState !== WebSocket.OPEN
    )
      return
    const action = actionFor(this.world, this.self, ride)
    if (!action) return
    this.launching = action.message.kind === 'launch'
    this.awaitingAction = true
    this.send({ ...action.message, seq: ++this.actionSeq })
  }
  receive(m: Extract<Packet, { kind: 'snapshot' }>) {
    const world = structuredClone(m.world)
    const p = world.players.find((p) => p.id === this.id)!
    const now = performance.now()
    const reset =
      this.tick < 0 ||
      this.self?.seat !== p.seat ||
      this.self?.bench !== p.bench ||
      this.self?.inside !== p.inside
    if (this.self?.inside !== p.inside) this.voice.silence()
    else this.voice.retainSpeakers(world.players, p.inside)
    if (reset) {
      this.controls.reset()
      this.awaitingAction = false
      this.controls.driving = !!p.seat
      this.controls.yaw = wrap(p.yaw)
      this.controls.orbit = 0
      this.controls.pitch = -0.08
      this.pending = []
      this.accumulator = 0
    }
    const previous = this.history.at(-1)
    const expected = previous ? previous.time + (m.tick - this.tick) * step * 1000 : now
    // Arrival jitter should not change remote driving speed.
    const time = Math.abs(now - expected) > 130 ? now : expected + (now - expected) * 0.05
    this.lastSnapshot = now
    this.tick = m.tick
    this.status = ''
    this.sky.sync(m.sky, m.skyAck)
    this.history.push({ time, world: m.world })
    if (this.history.length > 6) this.history.shift()
    this.pending = this.pending.filter((c) => c.seq > m.ack)
    for (const cmd of this.pending) predictInput(world, p, cmd.input)
    this.motion.reconcile(reset ? undefined : this.self, p)
    this.world = world
    this.self = p
  }
  update(now: number) {
    const dt = Math.max(0, Math.min(0.1, (now - this.lastFrame) / 1000))
    this.lastFrame = now
    if (
      !this.self ||
      !this.world ||
      this.stopped ||
      this.socket?.readyState !== WebSocket.OPEN ||
      this.tick < 0
    )
      return
    if (now - this.lastSnapshot > 500 && !this.status) {
      this.status = 'Ожидаем сервер…'
      this.sky.offline()
    }
    if (now - this.lastSnapshot > 2000) {
      this.voice.disconnect()
      this.socket.close()
      return
    }
    if (now - this.lastSnapshot > 1000) return
    // Never replay outdoor controls in a newly entered room or vehicle.
    if (this.awaitingAction && !this.launching) return
    this.motion.update(dt)
    this.accumulator += dt
    while (this.accumulator >= step) {
      this.accumulator -= step
      const cmd = { seq: ++this.seq, input: this.controls.sample() }
      this.pending.push(cmd)
      this.send({ ...cmd, kind: 'input' })
      const before = { ...this.self }
      predictInput(this.world, this.self, cmd.input)
      this.motion.tick(before, this.self)
    }
  }
  // Return a visual copy. Prediction and collision checks always use the latest authoritative neighbours.
  view(now: number) {
    const world = structuredClone(this.world!)
    if (world.show) world.show.age += Math.min(0.1, Math.max(0, now - this.lastSnapshot) / 1000)
    const local = world.players.find((p) => p.id === this.self!.id)!
    const pose = this.motion.sample(local, this.accumulator / step)
    Object.assign(local, pose)
    if (local.seat && !local.passenger)
      Object.assign(
        world.cars.find((c) => c.id === local.seat)!,
        pose,
      )
    const at = now - 130
    const b = this.history.findIndex((item) => item.time >= at)
    const visible = () => {
      syncRiders(world)
      world.players = world.players.filter((p) => p.inside === local.inside)
      if (local.inside !== undefined) {
        world.cars = []
        delete world.show
        delete world.snowballs
      }
      return world
    }
    if (b < 0) return visible()
    const start = this.history[Math.max(0, b - 1)],
      end = this.history[b]
    const t = Math.max(0, (at - start.time) / Math.max(1, end.time - start.time))
    type Pose = { x: number; z: number; yaw: number }
    function blend(dest: Pose, a?: Pose, z?: Pose) {
      if (!a || !z) return
      dest.x = a.x + (z.x - a.x) * t
      dest.z = a.z + (z.z - a.z) * t
      dest.yaw = a.yaw + wrap(z.yaw - a.yaw) * t
    }
    for (const p of world.players) {
      if (p.id !== this.id && !p.seat) {
        blend(
          p,
          start.world.players.find(
            (q) => q.id === p.id && q.inside === p.inside && q.bench === p.bench && !q.seat,
          ),
          end.world.players.find(
            (q) => q.id === p.id && q.inside === p.inside && q.bench === p.bench && !q.seat,
          ),
        )
      }
    }
    for (const car of world.cars) {
      if (car.driver !== this.id) {
        blend(
          car,
          start.world.cars.find((q) => q.id === car.id),
          end.world.cars.find((q) => q.id === car.id),
        )
        if (car.driver !== null) {
          const driver = world.players.find((p) => p.id === car.driver)
          if (driver) Object.assign(driver, { x: car.x, z: car.z, yaw: car.yaw })
        }
      }
    }
    return visible()
  }
}
