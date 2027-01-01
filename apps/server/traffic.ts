import {
  brakeDeceleration,
  carBox,
  distance,
  overlaps,
  spec,
  projectDrive,
  step,
  tickHz,
  type Car,
  type World,
} from '../../packages/sim/index.ts'
import { curb, northEdge, parking, road, roadWidth, type Point } from '../../world/quarter.ts'

// Only track NPCs here. Player cars can be passed as soon as they stop.
// Measure displacement rather than wheel speed: a wedged driver can keep trying to accelerate.
const progress = new WeakMap<Car, Point & { since: number }>()
export function observeTraffic(world: World) {
  for (const car of world.cars) {
    const last = progress.get(car)
    if (car.driver === null || car.driver > 0 || car.departure) progress.delete(car)
    else if (!last || distance(car, last) > 0.6)
      progress.set(car, { x: car.x, z: car.z, since: world.time ?? 0 })
  }
}
function stationary(world: World, car: Car) {
  if (car.driver === null || car.driver > 0) return Math.abs(car.speed) < 0.6
  const last = progress.get(car)
  return last !== undefined && (world.time ?? 0) - last.since > tickHz * 2
}

// Project onto the tangent of the one-way loop, so cars agree on priority even
// when they face different directions in a bend or are leaving a bus stop.
export function yieldToTraffic(world: World, car: Car) {
  const radius = Math.hypot(car.x, car.z)
  const model = spec(car.id)
  return world.cars.some((other) => {
    if (other === car || other.driver === null || other.driver > 0 || stationary(world, other))
      return false
    const x = other.x - car.x,
      z = other.z - car.z
    if (x * x + z * z > 9 ** 2) return false
    const ahead = (x * car.z - z * car.x) / radius
    if (ahead <= 0) return false
    if (other.departure && other.departure - (world.time ?? 0) > 4 * tickHz) return false
    const obstacle = spec(other.id)
    // Keep a merging shuttle's gap, but let traffic pass a stationary vehicle
    // whose full rotated footprint lies clear of this lane.
    if (!other.departure && other.speed === 0) {
      const angle = other.yaw - car.yaw
      const span =
        obstacle.width * Math.abs(Math.cos(angle)) + obstacle.length * Math.abs(Math.sin(angle))
      const lateral = Math.abs(x * Math.cos(car.yaw) - z * Math.sin(car.yaw))
      if (lateral > (model.width + span) / 2 + 0.25) return false
    }
    const clearance = (model.length + obstacle.length) / 2 + 1.1
    const brakingDistance = Math.max(0, car.speed ** 2 - other.speed ** 2) / (2 * brakeDeceleration)
    return ahead < clearance + brakingDistance
  })
}

export function steer(car: Car, goal: Point) {
  const angle = Math.atan2(car.x - goal.x, car.z - goal.z) - car.yaw
  return Math.max(-1, Math.min(1, -2.7 * Math.atan2(Math.sin(angle), Math.cos(angle))))
}

export function passed(car: Car, goal: Point, next: Point) {
  const remaining = distance(car, goal)
  return (
    remaining < 2.8 ||
    (remaining < 5.5 && (car.x - goal.x) * (next.x - goal.x) + (car.z - goal.z) * (next.z - goal.z) > 0)
  )
}

// When parked cars leave only a narrow passage, line up before reaching
// the first bumper. Measure spans across the road in the direction of travel.
function narrowPassage(car: Car, parked: ReturnType<typeof carBox>[], goal: Point) {
  if (parked.length < 3) return
  const vertical = Math.abs(car.x) > Math.abs(car.z)
  const sign = Math.sign(vertical ? car.x : car.z)
  const along = vertical ? -car.z * sign : car.x * sign
  if (along < -18 || along > 14 || Math.abs(vertical ? Math.sin(car.yaw) : Math.cos(car.yaw)) > 0.38)
    return
  if (Math.abs(vertical ? goal.x : goal.z) > road + 1.5) return
  const model = spec(car.id)
  const spans: [number, number][] = []
  let blocked = false
  for (const box of parked) {
    const center = sign * (vertical ? box.x : box.z)
    if (center < curb - roadWidth - 1) continue
    const ahead = (vertical ? -box.z * sign : box.x * sign) - along
    const c = Math.abs(Math.cos(box.yaw)),
      s = Math.abs(Math.sin(box.yaw))
    const length = vertical ? c * box.d + s * box.w : s * box.d + c * box.w
    if (ahead + length / 2 < -model.length / 2 - 4 || ahead - length / 2 > 24) continue
    const half = (vertical ? c * box.w + s * box.d : s * box.w + c * box.d) / 2
    if (Math.abs(center - road) < half + model.width / 2) blocked = true
    spans.push([center - half, center + half])
  }
  if (!blocked || spans.length < 3) return
  spans.sort((a, b) => a[0] - b[0])
  spans.push([curb, curb])
  let start = curb - roadWidth,
    widest = 0,
    aim = 0
  for (const [lo, hi] of spans) {
    const gap = lo - start
    if (gap > widest) {
      widest = gap
      aim = (start + lo) / 2
    }
    start = Math.max(start, hi)
  }
  if (widest <= model.width + 0.12 || widest > 3.5) return
  const look = 5 * sign
  const target = vertical ? { x: aim * sign, z: car.z - look } : { x: car.x + look, z: aim * sign }
  return Math.min(1, Math.max(-1, steer(car, target) * 1.6))
}

// Try short arcs on either side, followed by steering back toward the route.
// Only the chosen steering input is applied, through normal collision checks.
export function pass(
  world: World,
  car: Car,
  goal: Point,
  next: Point,
  backing: boolean,
  leavingBay = false,
) {
  const parked = world.cars
    .filter((c) => c !== car && stationary(world, c) && distance(c, car) < 25)
    .map(carBox)
  if (!parked.length) return
  const lane = narrowPassage(car, parked, goal)
  // Keep the reverse manoeuvre available when already up against a bumper.
  if (lane !== undefined && !backing) {
    const nose = { ...carBox(car), ...projectDrive(car, 1, spec(car.id).wheelbase) }
    if (!parked.some((box) => overlaps(nose, box))) return lane
  }
  const model = spec(car.id)
  const horizon = 32
  const speed = 4
  const ds = step * speed * 3
  const normal = steer(car, goal)
  let longest = 0,
    blocked = false
  let best = -Infinity,
    choice = normal
  for (const hold of [0, 4, 7, 10, 13, 16, 19, 22, 25]) {
    for (const side of hold ? [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1] : [normal]) {
      const trial = { ...car, speed }
      const box = carBox(car)
      let target = goal
      let penalty = 0
      let steps = 0
      for (let i = 0; i < horizon; i++) {
        if (target === goal && passed(trial, goal, next)) target = next
        const input = i < hold ? side : steer(trial, target)
        trial.steer += Math.max(-0.4, Math.min(0.4, input - trial.steer))
        Object.assign(trial, projectDrive(trial, ds, model.wheelbase))
        box.x = trial.x
        box.z = trial.z
        box.yaw = trial.yaw
        const edge = Math.max(Math.abs(trial.x), Math.abs(trial.z))
        const inBay =
          leavingBay && trial.z < 0 && trial.x > parking.approach + 1.5 && trial.x < parking.right - 1
        const outer = inBay ? northEdge : curb
        if (edge > outer - 0.85 || edge < curb - roadWidth + 0.85) break
        if (parked.some((o) => overlaps(box, o))) {
          if (!hold) blocked = true
          break
        }
        box.w += 0.7
        box.d += 0.3
        if (parked.some((o) => overlaps(box, o))) penalty += 0.21
        box.w = model.width
        box.d = model.length
        // Avoid swinging wide into the shop exit when passing a parked car.
        if (!inBay && trial.x > parking.approach && trial.z < -curb + 2.8)
          penalty += (edge - (curb - 2.8)) * 0.6
        steps++
      }
      if (!hold && !penalty && steps === horizon) return
      longest = Math.max(longest, steps)
      const score =
        steps * 1.5 -
        (penalty +
          Math.abs(side - normal) * 0.6 +
          distance(trial, target) +
          (target === goal ? distance(goal, next) : 0))
      if (score > best) {
        best = score
        choice = side
      }
    }
  }
  // Use a longer clearance to resume driving so the steering has room to settle.
  if (blocked && longest * ds < (backing ? 10 : 6)) return 'reverse' as const
  return choice
}
