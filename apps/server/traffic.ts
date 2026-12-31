import {
  carBox,
  distance,
  overlaps,
  spec,
  projectDrive,
  step,
  type Car,
  type World,
} from '../../packages/sim/index.ts'
import { curb, roadWidth, type Point } from '../../world/quarter.ts'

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

// Try short arcs on either side, followed by steering back toward the route.
// Only the chosen steering input is applied, through normal collision checks.
export function pass(world: World, car: Car, goal: Point, next: Point, backing: boolean) {
  const parked = world.cars
    .filter((c) => c !== car && c.driver === null && !c.speed && distance(c, car) < 19)
    .map(carBox)
  if (!parked.length) return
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
        if (edge > curb - 0.85 || edge < curb - roadWidth + 0.85) break
        if (parked.some((o) => overlaps(box, o))) {
          if (!hold) blocked = true
          break
        }
        box.w += 0.7
        box.d += 0.3
        if (parked.some((o) => overlaps(box, o))) penalty += 0.21
        box.w = model.width
        box.d = model.length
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
