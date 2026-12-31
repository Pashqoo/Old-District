import {
  fleet,
  launcher,
  northEdge,
  parking,
  showDuration,
  limit,
  type Model,
  obstacles,
  type Point,
  type Rect,
  spawns,
} from '../../world/quarter.ts'

import { doors, furniture, seats, threshold } from '../../world/doors.ts'
export const tickHz = 30
export const step = 1 / tickHz
export const interactionRange = 3.35
export type Player = Point & {
  id: number
  yaw: number
  seat: Model | null
  passenger?: number
  bench?: number
  inside?: number
  name?: string
  offline?: true
  bot?: 'smoke' | 'home' | 'visit' | 'shop' | 'drive' | 'return'
}
export type Car = Point & {
  id: Model
  yaw: number
  speed: number
  steer: number
  braking: boolean
  driver: number | null
  signal?: 'left' | 'right' | 'hazard'
  hornUntil?: number
  departure?: number
}
export type Snowball = Point & { by: number; y: number; yaw: number; age: number; burst?: number }
export type World = {
  time?: number
  wet?: number
  snowballs?: Snowball[]
  players: Player[]
  cars: Car[]
  show?: { by: number; startTick: number; age: number }
}
export function atLauncher(p: Player) {
  return free(p) && distance(p, launcher) <= 2.65
}
export function launch(world: World, p: Player, startTick: number): Outcome {
  if (!atLauncher(p)) return 'distance'
  if (world.show && world.show.age < showDuration) return 'firing'
  world.show = { by: p.id, startTick, age: 0 }
  return 'ok'
}
export type Input = { forward: number; side: number; yaw: number; sprint?: boolean }
export const idle: Input = { forward: 0, side: 0, yaw: 0 }
export function createWorld(): World {
  return {
    players: [],
    cars: fleet
      .filter((c) => c.id !== 'bus')
      .map(({ id, x, z, yaw }) => ({
        id,
        x,
        z,
        yaw,
        speed: 0,
        steer: 0,
        braking: false,
        driver: null,
      })),
  }
}
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export function spec(id: Model) {
  return fleet.find((m) => m.id === id)!
}
export function carBox(car: Car) {
  const m = spec(car.id)
  return { x: car.x, z: car.z, w: m.width, d: m.length, yaw: car.yaw }
}
type Box = Rect & { yaw?: number }
export function overlaps(a: Box, b: Box) {
  const x = a.x - b.x,
    z = a.z - b.z
  if (Math.abs(x) > a.w + a.d + b.w + b.d || Math.abs(z) > a.w + a.d + b.w + b.d) return false
  const u = a.yaw ?? 0,
    v = b.yaw ?? 0
  const c = Math.abs(Math.cos(u - v)),
    s = Math.abs(Math.sin(u - v))
  const apart = (angle: number, w: number, d: number, otherW: number, otherD: number) => {
    const cos = Math.cos(angle),
      sin = Math.sin(angle)
    return (
      2 * Math.abs(x * cos - z * sin) >= w + c * otherW + s * otherD ||
      2 * Math.abs(x * sin + z * cos) >= d + c * otherD + s * otherW
    )
  }
  return !apart(u, a.w, a.d, b.w, b.d) && !apart(v, b.w, b.d, a.w, a.d)
}
function personBox(p: Point) {
  return { x: p.x, z: p.z, w: 0.56, d: 0.56 }
}
function clear(world: World, box: Box, id: number, vehicle?: Model) {
  const c = Math.abs(Math.cos(box.yaw ?? 0)),
    s = Math.abs(Math.sin(box.yaw ?? 0))
  return (
    Math.abs(box.x) + (box.w * c + box.d * s) / 2 < limit &&
    box.z + (box.d * c + box.w * s) / 2 < limit &&
    -box.z + (box.d * c + box.w * s) / 2 <
      (box.x - (box.w * c + box.d * s) / 2 >= parking.approach ? northEdge : limit) &&
    !obstacles.some((o) => overlaps(box, o)) &&
    !world.cars.some((car) => car.id !== vehicle && overlaps(box, carBox(car))) &&
    !world.players.some(
      (p) => p.id !== id && !p.seat && p.inside === undefined && overlaps(box, personBox(p)),
    )
  )
}
export function spawn(world: World, id: number) {
  const at = spawns.find((p) => clear(world, personBox(p), id))
  if (at) return { ...at }
  for (let z = 12; z >= -12; z--) {
    for (let x = 28; x >= 23; x--) if (clear(world, personBox({ x, z }), id)) return { x, z }
  }
  throw Error('Spawn area full')
}
export function nearby(world: World, p: Player, includeRides = false) {
  if (p.seat) return world.cars.find((car) => car.id === p.seat)
  if (!free(p)) return
  let nearest: Car | undefined
  let range = interactionRange
  for (const car of world.cars) {
    if (
      car.driver !== null &&
      (!includeRides || Math.abs(car.speed) > 0.6 || (car.id === 'bus' && !car.departure))
    )
      continue
    const d = distance(p, car)
    if (d <= range) {
      nearest = car
      range = d
    }
  }
  return nearest
}
export type Outcome = 'ok' | 'firing' | 'busy' | 'distance' | 'moving' | 'blocked' | 'invalid'
export function interact(world: World, p: Player, id: Model, enter: boolean, forced = false): Outcome {
  const car = world.cars.find((c) => c.id === id)
  if (!car) return 'invalid'
  if (!forced && Math.abs(car.speed) > 0.6) return 'moving'
  if (enter) {
    if (car.driver !== null || !free(p) || id === 'bus') return 'busy'
    if (distance(car, p) > interactionRange) return 'distance'
    p.seat = id
    car.driver = p.id
    p.x = car.x
    p.z = car.z
    p.yaw = car.yaw
  } else {
    if ((car.driver !== p.id && !p.passenger) || p.seat !== id) return 'invalid'
    const { width, length } = spec(id)
    const c = Math.cos(car.yaw),
      s = Math.sin(car.yaw)
    const left = [-width / 2 - 0.65, 0]
    const right = [width / 2 + 0.65, 0]
    const rear = [0, length / 2 + 0.65]
    const front = [0, -length / 2 - 0.65]
    // Drivers approach the sidewalk from the passenger side whenever possible.
    const positions = p.bot || p.passenger ? [right, rear, front, left] : [left, right, rear, front]
    const exit = positions
      .map(([x, z]) => ({ x: car.x + x * c + z * s, z: car.z - x * s + z * c }))
      .find((pos) => clear(world, personBox(pos), p.id))
    if (!exit && !forced) return 'blocked'
    Object.assign(p, exit ?? spawn(world, p.id))
    p.seat = null
    if (p.passenger) {
      delete p.passenger
      return 'ok'
    }
    delete car.signal
    car.driver = null
    car.speed = 0
    car.steer = 0
    car.braking = false
  }
  return 'ok'
}
function approach(value: number, target: number, amount: number) {
  return value + Math.sign(target - value) * Math.min(amount, Math.abs(target - value))
}
export function steeringAngle(car: Car) {
  return (car.steer * 0.57) / (1 + Math.abs(car.speed) * 0.065)
}
export function projectDrive(car: Car, ds: number, wheelbase: number) {
  const yaw = car.yaw - (ds * Math.tan(steeringAngle(car))) / wheelbase
  return { x: car.x - ds * Math.sin(yaw), z: car.z - ds * Math.cos(yaw), yaw }
}
export function advance(world: World, p: Player, input: Input, brake = false) {
  if (p.passenger || p.bench !== undefined) return
  if (!p.seat) {
    p.yaw = input.yaw
    if (!input.side && !input.forward) return
    const k = (step * (input.sprint ? 6.4 : 3.6)) / Math.max(1, Math.hypot(input.forward, input.side)),
      c = Math.cos(p.yaw),
      s = Math.sin(p.yaw)
    const x = p.x + (input.side * c - input.forward * s) * k,
      z = p.z - (input.side * s + input.forward * c) * k
    if (canWalk(world, p, { x, z: p.z })) p.x = x
    if (canWalk(world, p, { x: p.x, z })) p.z = z
    return
  }
  const car = world.cars.find((c) => c.id === p.seat)!
  if (car.driver !== p.id) return
  const m = spec(car.id)
  const power = brake ? 0 : input.forward
  const target = power * (power > 0 ? m.top : 4)
  car.braking = brake || power * car.speed < 0
  const rate = brake ? 12 : power === 0 ? 2.5 : power * car.speed < 0 ? 10 : m.acceleration
  car.speed = approach(car.speed, target, rate * step)
  car.steer = approach(car.steer, brake ? 0 : input.side, step * 4)
  if (car.speed === 0) return
  const ds = car.speed * step
  const next = { ...car, ...projectDrive(car, ds, m.wheelbase) }
  if (clear(world, carBox(next), p.id, car.id)) {
    Object.assign(car, next)
    p.x = car.x
    p.z = car.z
    p.yaw = next.yaw
  } else car.speed = 0
}

export function free(p: Player) {
  return !p.seat && p.bench === undefined && p.inside === undefined
}
function canWalk(world: World, p: Player, pos: Point, inside = p.inside) {
  const box = personBox(pos)
  if (inside === undefined) return clear(world, box, p.id)
  return (
    Math.abs(pos.x) < 3.35 &&
    Math.abs(pos.z) < 3.15 &&
    !furniture[doors[inside].kind].some((o) => overlaps(box, o)) &&
    !world.players.some((q) => q.id !== p.id && q.inside === inside && overlaps(box, personBox(q)))
  )
}
export function localTarget(p: Player) {
  if (p.inside !== undefined)
    return distance(p, threshold) < 1.9 ? ({ type: 'exit', index: p.inside } as const) : undefined
  if (p.bench !== undefined) return { type: 'stand', index: p.bench } as const
  if (p.seat) return
  const index = doors.findIndex((d) => distance(p, d) < 1.55)
  if (index >= 0) return { type: 'door', index } as const
  const bench = seats.findIndex((s) => distance(p, s) < 2)
  if (bench >= 0) return { type: 'sit', index: bench } as const
}
export function usePlace(world: World, p: Player, type: string, index: number): Outcome {
  const target = localTarget(p)
  if (target?.type !== type || target.index !== index) return 'distance'
  if (type === 'sit') {
    if (world.players.some((q) => q.bench === index)) return 'busy'
    Object.assign(p, seats[index], { bench: index })
    return 'ok'
  }
  const entering = type === 'door'
  const origin = entering ? threshold : type === 'stand' ? seats[index] : doors[index]
  for (const forward of type === 'stand' ? [1.3, 1.8, -1.3] : [0, 0.8, 1.6]) {
    for (const side of [0, 0.8, -0.8, 1.6, -1.6]) {
      const c = Math.cos(origin.yaw),
        s = Math.sin(origin.yaw)
      const pos = { x: origin.x + side * c - forward * s, z: origin.z - side * s - forward * c }
      if (entering ? !canWalk(world, p, pos, index) : !clear(world, personBox(pos), p.id)) continue
      Object.assign(p, pos, { yaw: origin.yaw })
      if (entering) p.inside = index
      else {
        delete p.inside
        delete p.bench
      }
      return 'ok'
    }
  }
  return 'blocked'
}
export function ride(world: World, p: Player, id: Model): Outcome {
  const car = world.cars.find((c) => c.id === id)
  if (!car || !free(p) || distance(car, p) > interactionRange) return 'distance'
  if (Math.abs(car.speed) > 0.6 || (id === 'bus' && !car.departure)) return 'moving'
  const capacity = id === 'bus' ? 8 : id === 'zil' ? 1 : 3
  for (let slot = 1; slot <= capacity; slot++) {
    if (world.players.some((q) => q.seat === id && q.passenger === slot)) continue
    Object.assign(p, { seat: id, passenger: slot, x: car.x, z: car.z, yaw: car.yaw })
    return 'ok'
  }
  return 'busy'
}
export function syncRiders(world: World) {
  for (const p of world.players)
    if (p.passenger) {
      const c = world.cars.find((c) => c.id === p.seat)!
      p.x = c.x
      p.z = c.z
      p.yaw = c.yaw
    }
}
