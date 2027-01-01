import {
  advance,
  distance,
  idle,
  spec,
  tickHz,
  type World,
  type Car,
  type Player,
} from '../../packages/sim/index.ts'
import { route, departureInterval } from '../../world/places.ts'
import { steer, pass, passed, yieldToTraffic } from './traffic.ts'

export function shuttle(world: World) {
  const { id, x, z, yaw } = spec('bus')
  const interval = departureInterval * tickHz
  const car: Car = { id, x, z, yaw, driver: -99, speed: 0, steer: 0, braking: false, departure: interval }
  const driver: Player = { id: -99, seat: id, x, z, yaw }
  world.cars.push(car)
  let index = 1,
    turn: ReturnType<typeof pass>
  return (tick: number) => {
    if (car.departure) {
      if (tick < car.departure) return
      delete car.departure
    }
    const goal = route[index],
      next = (index + 1) % route.length
    const gap = distance(car, goal)
    // After a detour, line up with the street instead of turning back into
    // the curb to reach a stop that is already alongside the shuttle.
    const along = (goal.x - car.x) * Math.sign(route[next].x - goal.x)
    const lineUp = goal.stop && along < 1.6 && Math.abs(car.z - goal.z) > 1.1
    if (goal.stop && gap < 0.95) {
      advance(world, driver, idle, true)
      if (car.speed === 0) {
        car.departure = Math.ceil((tick + 6 * tickHz) / interval) * interval
        index = next
        turn = undefined
      }
      return
    }
    if (tick % 6 === 0) turn = pass(world, car, goal, route[next], turn === 'reverse')
    const speed = goal.stop ? Math.min(6, Math.max(1.2, gap * 0.84)) : 6
    advance(
      world,
      driver,
      {
        ...idle,
        forward: turn === 'reverse' ? -0.18 : Math.min(turn === undefined ? 6 : 4, speed) / spec(id).top,
        side: turn === 'reverse' ? 0 : (turn ?? steer(car, lineUp ? route[next] : goal)),
      },
      turn !== 'reverse' && yieldToTraffic(world, car),
    )
    // If a detour took us past the platform, continue without opening the doors in traffic.
    if (goal.stop ? along < -0.75 : passed(car, goal, route[next])) {
      index = next
      turn = undefined
    }
  }
}
