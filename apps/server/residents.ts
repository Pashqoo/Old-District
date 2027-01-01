import { pass, passed, steer, yieldToTraffic } from './traffic.ts'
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
  parking,
  type Commute,
  curb,
  roadWidth,
  households,
  smokers,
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
  // Walk behind the bays, including when coming back from the shop queue.
  const behind = -lane - parking.depth
  const corner = (x: number) => (x < parking.left ? parking.left - 1 : parking.right + 1)
  if (start.z < -curb - parking.depth) {
    const x = corner(path[1].x) + (path[1].x < parking.left ? -0.85 : 0.85)
    path.splice(0, 1, { x: start.x, z: behind + 0.62 }, { x, z: behind + 0.62 }, { x, z: -lane })
  }
  if (end === shop) {
    const x = corner(path.at(-3)!.x)
    path.splice(-2, 1, { x, z: -lane }, { x, z: behind - 0.06 }, { x: end.x, z: behind - 0.06 })
  }
  for (let i = 1; i < path.length; i++) {
    const u = path[i - 1],
      v = path[i]
    if (
      u.z !== -lane ||
      v.z !== -lane ||
      Math.min(u.x, v.x) >= parking.left ||
      Math.max(u.x, v.x) <= parking.right
    )
      continue
    path.splice(
      i,
      0,
      { x: corner(u.x), z: -lane },
      { x: corner(u.x), z: behind },
      { x: corner(v.x), z: behind },
      { x: corner(v.x), z: -lane },
    )
    i += 4
  }
  return path
}

const cruiseSpeed = 5.2
const arrivalDistance = 0.12
// Leave clearance between two 56 cm pedestrians even at opposite ends of the arrival tolerance.
const queueSpacing = 0.84

// Line up along the shopfront, keeping the route back to the sidewalk clear.
class ShopQueue {
  private visitors: Player[] = []

  leave(p: Player) {
    if (this.visitors[0] === p) this.visitors.shift()
  }

  approach(world: World, p: Player, path: Point[]) {
    let place = this.visitors.indexOf(p)
    if (place < 0) {
      // Assign places on the last stretch of sidewalk, not when leaving home.
      if (path.length !== 2 || distance(p, shop) > households.length * queueSpacing) return false
      place = this.visitors.push(p) - 1
    }
    const spot = { ...shop }
    // A player can stand at either door. Leave occupied places free.
    for (let i = 0; i <= place; i++) {
      if (i) spot.x -= queueSpacing
      while (
        world.players.some(
          (other) =>
            other.inside === undefined && !other.bot && !other.seat && distance(other, spot) < 0.8,
        )
      )
        spot.x -= queueSpacing
    }
    if (path.length === 2) path[0].x = spot.x
    path[path.length - 1] = spot
    return place > 0 && distance(p, spot) < arrivalDistance
  }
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
  turn: ReturnType<typeof pass>
  planTicks = 0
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
  update(world: World, queue: ShopQueue) {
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
      } else if (p.bot === 'return' && !this.path.length) {
        // Leave two seconds of clearance, including faster player vehicles.
        if (
          world.cars.some(
            (other) =>
              other !== car &&
              other.speed !== 0 &&
              distance(other, car) < 2 * Math.max(cruiseSpeed, Math.abs(other.speed)),
          )
        )
          return
      }
    }
    if (this.wait > 0) {
      this.wait--
      return
    }
    if (this.path.length) {
      if (p.bot === 'shop' && queue.approach(world, p, this.path)) return
      this.walk(world)
      return
    }
    if (p.bot === 'shop') queue.leave(p)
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
    if (before < arrivalDistance || blockedTurn) {
      this.path.shift()
      if (!this.path.length && p.bot !== 'return') this.wait = tickHz * (4 + (Math.abs(p.id) % 5))
      this.blocked = 0
      return
    }
    const yaw = Math.atan2(p.x - target.x, p.z - target.z)
    advance(world, p, { forward: p.bot === 'return' ? 0.5 : 0.44, side: 0, yaw })
    if (before - distance(p, target) > 0.01) {
      this.blocked = 0
      return
    }
    // Step aside when a resident, parked car or player blocks the sidewalk.
    this.blocked++
    if (this.blocked > tickHz / 3) {
      // When pushed out among the trees, step back toward the walking lane.
      const edge =
        Math.max(Math.abs(p.x), Math.abs(p.z)) - (p.z < -curb - parking.depth ? parking.depth : 0)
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
    const stop =
      this.next === commute.stop &&
      !world.cars.some(
        (other) => other !== car && other.driver === null && distance(other, commute.parking) < 5.5,
      )
    const goal = stop ? commute.parking : trafficRoute[this.next]
    const remaining = distance(p, goal)
    if (stop && remaining < 1.4) {
      advance(world, p, idle, true)
      if (car.speed === 0 && interact(world, p, id, false) === 'ok') {
        this.parked = { x: p.x, z: p.z }
        this.next = (this.next + 1) % trafficRoute.length
        this.go(commute.activity === 'visit' ? this.friend : shop, commute.activity)
      }
      return
    }
    const following = (this.next + 1) % trafficRoute.length
    if (this.planTicks-- <= 0) {
      this.turn =
        stop && remaining < 7
          ? undefined
          : pass(world, car, goal, trafficRoute[following], this.turn === 'reverse')
      this.planTicks = 5
    }
    if (this.turn === 'reverse') {
      const behind = Math.max(Math.abs(car.x + Math.sin(car.yaw)), Math.abs(car.z + Math.cos(car.yaw)))
      const wait = behind > curb - 0.85 || behind < curb - roadWidth + 0.85
      advance(world, p, { ...idle, forward: -0.5 }, wait)
      return
    }
    const speed = stop ? Math.min(cruiseSpeed, Math.max(1.3, remaining * 0.7)) : cruiseSpeed
    advance(
      world,
      p,
      {
        forward: Math.min(speed, this.turn === undefined ? cruiseSpeed : 4) / spec(id).top,
        side: this.turn ?? steer(car, goal),
        yaw: 0,
      },
      yieldToTraffic(world, car),
    )
    if (!stop && passed(car, goal, trafficRoute[following])) {
      this.next = following
      this.planTicks = 0
    }
  }
}

export function population(world: World) {
  const queue = new ShopQueue()
  const people = households.map((_, i) => new Resident(world, i))
  for (const [i, pose] of smokers.entries()) {
    world.players.push({ ...pose, id: -people.length - i - 1, seat: null, bot: 'smoke' })
  }
  return () => {
    for (const person of people) person.update(world, queue)
  }
}
