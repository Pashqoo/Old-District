import {
  advance,
  distance,
  idle,
  interact,
  interactionRange,
  spec,
  tickHz,
  type Player,
  type World,
} from '../../packages/sim/index.ts'
import {
  commutes,
  type Commute,
  curb,
  households,
  shop,
  trafficRoute,
  type Model,
  type Point,
} from '../../world/quarter.ts'

// Follow the outside sidewalk around corners between entrances.
function route(start: Point, end: Point) {
  const lane = curb + 1
  const side = (p: Point) => (Math.abs(p.x) > Math.abs(p.z) ? (p.x > 0 ? 0 : 2) : p.z > 0 ? 1 : 3)
  const onWalk = (p: Point, s: number) =>
    s % 2 === 0 ? { x: Math.sign(p.x) * lane, z: p.z } : { x: p.x, z: Math.sign(p.z) * lane }
  const a = side(start),
    b = side(end)
  const path = [onWalk(start, a)]
  const corners = [
    { x: lane, z: lane },
    { x: -lane, z: lane },
    { x: -lane, z: -lane },
    { x: lane, z: -lane },
  ]
  const direction = (b - a + 4) % 4 === 3 ? -1 : 1
  for (let i = a; i !== b; i = (i + direction + 4) % 4)
    path.push(corners[direction === 1 ? i : (i + 3) % 4])
  path.push(onWalk(end, b), end)
  return path
}

class Resident {
  actor: Player
  home: Point
  friend: Point
  path: Point[] = []
  wait = 0
  next = 0
  commute?: Commute
  parked?: Point
  blocked = 0
  visits = 0
  constructor(world: World, index: number) {
    this.home = households[index][0]
    this.friend = households[index][1]
    this.actor = { id: -1 - index, ...this.home, yaw: 0, seat: null, bot: 'home' }
    world.players.push(this.actor)
    this.commute = commutes[index]
    if (this.commute) {
      const { vehicle, first } = this.commute
      const car = world.cars.find((c) => c.id === vehicle)!
      Object.assign(this.actor, { x: car.x, z: car.z, bot: 'drive' })
      if (interact(world, this.actor, vehicle, true) !== 'ok') throw Error('Driver spawn failed')
      this.next = first
    } else {
      this.wait = index * tickHz
    }
  }
  go(target: Point, activity: Player['bot']) {
    this.actor.bot = activity
    this.path = route(this.actor, target)
  }
  update(world: World) {
    const p = this.actor
    if (p.seat) {
      this.drive(world, p.seat)
      return
    }
    if (this.parked && this.commute) {
      const car = world.cars.find((c) => c.id === this.commute!.vehicle)!
      if (car.driver !== null || distance(this.parked, car) > interactionRange) {
        this.parked = undefined
        this.commute = undefined
        if (p.bot === 'return') this.path = []
      }
    }
    if (this.wait > 0) {
      this.wait--
      return
    }
    if (this.path.length) {
      this.walk(world)
      return
    }
    if (this.parked && this.commute) {
      if (p.bot !== 'return') {
        this.go(this.parked, 'return')
        return
      }
      this.parked = undefined
      if (interact(world, p, this.commute.vehicle, true) === 'ok') {
        p.bot = 'drive'
        return
      }
      this.commute = undefined
    }
    if (p.bot !== 'home') this.go(this.home, 'home')
    else if ((this.visits++ + Math.abs(p.id)) % 2) this.go(shop, 'shop')
    else this.go(this.friend, 'visit')
  }
  walk(world: World) {
    const p = this.actor
    const target = this.path[0]
    // Two pedestrians can approach the same turn from opposite directions.
    // Leave room to round the corner, but still walk all the way to the door.
    const before = distance(p, target)
    const blockedTurn = this.path.length > 1 && this.blocked > 0 && before < 0.6
    if (before < 0.12 || blockedTurn) {
      this.path.shift()
      if (!this.path.length && p.bot !== 'return') this.wait = tickHz * (4 + (Math.abs(p.id) % 5))
      this.blocked = 0
      return
    }
    const yaw = Math.atan2(p.x - target.x, p.z - target.z)
    advance(world, p, { forward: 0.44, side: 0, yaw })
    if (before - distance(p, target) > 0.01) {
      this.blocked = 0
      return
    }
    // Step aside when a resident, parked car or player blocks the sidewalk.
    this.blocked++
    if (this.blocked > tickHz / 3) {
      // When pushed out among the trees, step back toward the walking lane.
      const edge = Math.max(Math.abs(p.x), Math.abs(p.z))
      const outside = Math.abs(p.x) > Math.abs(p.z) ? p.x * Math.cos(yaw) : -p.z * Math.sin(yaw)
      const side =
        edge > curb + 1.45 && Math.abs(outside) > edge / 2
          ? -Math.sign(outside)
          : Math.floor(this.blocked / tickHz) % 2
            ? 1
            : -1
      advance(world, p, { forward: 0, side: side * 0.45, yaw })
    }
  }
  drive(world: World, id: Model) {
    const car = world.cars.find((c) => c.id === id)!
    const p = this.actor
    const commute = this.commute!
    const stop = this.next === commute.stop
    const goal = stop ? commute.parking : trafficRoute[this.next]
    const remaining = distance(p, goal)
    const a = Math.atan2(p.x - goal.x, p.z - goal.z) - p.yaw
    const turn = Math.atan2(Math.sin(a), Math.cos(a))
    if (stop && remaining < 1.4) {
      advance(world, p, idle, true)
      if (car.speed === 0 && interact(world, p, id, false) === 'ok') {
        this.parked = { x: p.x, z: p.z }
        this.next = (this.next + 1) % trafficRoute.length
        this.go(commute.activity === 'visit' ? this.friend : shop, commute.activity)
      }
      return
    }
    if (!stop && remaining < 2.8) this.next = (this.next + 1) % trafficRoute.length
    const speed = Math.min(5.2, stop ? Math.max(1.3, remaining * 0.7) : 5.2)
    advance(world, p, {
      forward: speed / spec(id).top,
      side: Math.max(-1, Math.min(1, -turn * 2.7)),
      yaw: 0,
    })
  }
}

export function population(world: World) {
  const people = households.map((_, i) => new Resident(world, i))
  return () => {
    for (const person of people) person.update(world)
  }
}
