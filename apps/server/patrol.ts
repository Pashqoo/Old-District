import {
  advance,
  distance,
  idle,
  spec,
  tickHz,
  type Player,
  type World,
} from '../../packages/sim/index.ts'
import { trafficRoute } from '../../world/quarter.ts'
import { pass, passed, steer, yieldToTraffic } from './traffic.ts'

export function patrol(world: World) {
  const car = world.cars.find((c) => c.id === 'militia')!
  const vehicle = spec(car.id)
  const driver: Player = { id: -98, seat: car.id, x: car.x, z: car.z, yaw: car.yaw }
  // Aim for the road first, then turn onto the ring.
  const exit = { x: car.x, z: trafficRoute[2].z }
  let leaving = true
  let index = 3
  let turn: ReturnType<typeof pass>
  return (tick: number) => {
    if (tick < 20 * tickHz) return
    if (car.driver !== driver.id) {
      // A player can return the car slightly off center or after a full turn.
      if (car.driver !== null || distance(car, vehicle) > 0.5 || Math.cos(car.yaw - vehicle.yaw) < 0.99)
        return
      car.driver = driver.id
    }
    if (car.z > exit.z - 4.65) leaving = false
    const goal = leaving ? exit : trafficRoute[index]
    const next = (index + 1) % trafficRoute.length
    if (tick % 6 === 0)
      turn = pass(world, car, goal, trafficRoute[leaving ? index : next], turn === 'reverse', leaving)
    advance(
      world,
      driver,
      {
        ...idle,
        forward: turn === 'reverse' ? -0.2 : (turn === undefined ? 6 : 4) / vehicle.top,
        side: turn === 'reverse' ? 0 : (turn ?? steer(car, goal)),
      },
      turn !== 'reverse' && yieldToTraffic(world, car),
    )
    if (!leaving && passed(car, goal, trafficRoute[next])) {
      index = next
      turn = undefined
    }
  }
}
