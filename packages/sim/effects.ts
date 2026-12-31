import { free, carBox, overlaps, distance, tickHz, type World, type Player } from './index.ts'
import { obstacles } from '../../world/quarter.ts'
import type { Weather } from '../protocol/sky.ts'

export const switches = ['horn', 'hazard', 'left', 'right', 'snowball'] as const
export type Switch = (typeof switches)[number]
export function operate(
  world: World,
  p: Player,
  button: Switch,
  weather: Weather,
  tick: number,
  yaw = p.yaw,
) {
  if (button === 'snowball') {
    if (weather !== 'snow' || !free(p)) return
    const balls = (world.snowballs ??= [])
    if (balls.some((b) => b.by === p.id && b.age < 0.65)) return
    balls.push({ by: p.id, x: p.x, z: p.z, y: 1.45, yaw, age: 0 })
    return
  }
  const car = world.cars.find((c) => c.driver === p.id && c.id === p.seat)
  if (!car) return
  if (button === 'horn') {
    if (!car.hornUntil || tick >= car.hornUntil) car.hornUntil = tick + 18
  } else if (car.signal === button) delete car.signal
  else car.signal = button
}
export function effects(world: World, weather: Weather, tick: number) {
  world.time = tick
  if (weather === 'rain') world.wet = 1
  else if (weather === 'snow') delete world.wet
  else if (world.wet) world.wet = Math.max(0, world.wet - 1 / (120 * tickHz))
  if (!world.snowballs?.length) return
  world.snowballs = world.snowballs.filter((b) => {
    b.age += 1 / tickHz
    if (b.burst) return b.age - b.burst < 0.32
    b.x -= (Math.sin(b.yaw) * 12) / tickHz
    b.z -= (Math.cos(b.yaw) * 12) / tickHz
    b.y = Math.max(0.12, 1.45 + 2.25 * b.age - 4.9 * b.age * b.age)
    const box = { x: b.x, z: b.z, w: 0.16, d: 0.16 }
    if (
      b.y <= 0.12 ||
      obstacles.some((o) => overlaps(box, o)) ||
      world.cars.some((c) => overlaps(box, carBox(c))) ||
      world.players.some(
        (p) => p.id !== b.by && !p.seat && p.inside === undefined && distance(b, p) < 0.46,
      )
    )
      b.burst = b.age
    return true
  })
}
