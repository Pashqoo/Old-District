import { distance, spec, type Car, type Player } from '../../packages/sim/index.ts'
import type { Sky } from '../../packages/protocol/sky.ts'
import { daylight } from './time.ts'

export function streetMix(sky: Sky, inside: boolean) {
  const { day } = daylight(sky.minute)
  const wet = sky.weather === 'rain'
  const snow = sky.weather === 'snow'
  return {
    street: (0.32 + day * 0.68) * (snow ? 0.42 : wet ? 0.58 : 1) * (inside ? 0.38 : 1),
    birds: wet || snow ? 0 : day * (inside ? 0.2 : 1),
    rain: wet ? (inside ? 0.45 : 1) : 0,
    wind: (snow ? 1 : sky.weather === 'cloudy' ? 0.72 : 0.45) * (inside ? 0.25 : 1),
  }
}

export function vehicleMix(car: Car, listener: Player, yaw: number, weather: Sky['weather']) {
  const own = listener.seat === car.id
  const range = distance(car, listener)
  if ((car.driver === null && !car.speed) || range >= 42) return null
  const dx = (car.x - listener.x) / Math.max(1, range)
  const dz = (car.z - listener.z) / Math.max(1, range)
  const pan = own ? 0 : 0.95 * (dx * Math.cos(yaw) - dz * Math.sin(yaw))
  const approach = own ? 0 : car.speed * (dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw))
  const gain = own ? 0.78 : ((1 - range / 42) / (1 + (range / 9) ** 2)) * (listener.seat ? 0.4 : 1)
  const model = spec(car.id)
  const speed = Math.min(1, Math.abs(car.speed) / model.top)
  // Two upshifts and a shorter reverse gear.
  const gear = car.speed < 0 ? 1 : speed > 0.69 ? 0.54 : speed > 0.36 ? 0.7 : 1
  const rate = (0.68 + 3.2 * speed * gear) * (343 / (343 - approach))
  return {
    pan,
    rate,
    engine: gain * (0.38 + speed * 0.62),
    tires: gain * speed * (weather === 'rain' ? 1.8 : weather === 'snow' ? 0.48 : 1),
    cutoff: own ? 1150 : 5000 / (1 + range / 10),
  }
}
