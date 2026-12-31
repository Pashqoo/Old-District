import {
  atLauncher,
  localTarget,
  nearby,
  spec,
  tickHz,
  type World,
  type Player,
} from '../../packages/sim/index.ts'
import { doors } from '../../world/doors.ts'

// The keyboard, touch button and prompt must agree when ranges overlap.
export function actionFor(world: World, p: Player, ride = false) {
  const car = nearby(world, p, true)
  if (ride && (p.seat || !car)) return
  const place = localTarget(p)
  if (!ride && place && (place.type !== 'sit' || car?.id !== 'bus')) {
    const label = {
      stand: 'Встать',
      sit: 'Сесть на лавочку',
      exit: 'На улицу',
      door: 'Войти · ' + doors[place.index]?.label,
    }[place.type]
    return { label, message: { kind: 'use', ...place } } as const
  }
  if (!ride && atLauncher(p)) {
    if (!world.show) return { label: 'Запустить салют', message: { kind: 'launch' } } as const
    return
  }
  if (!car) return
  if (!p.seat && (ride || car.driver !== null)) {
    const label = car.departure
      ? '№ 7 · Сесть · ' + Math.ceil((car.departure - (world.time ?? 0)) / tickHz) + ' с'
      : 'Сесть пассажиром'
    return { label, message: { kind: 'ride', car: car.id } } as const
  }
  return {
    label: p.seat ? 'Выйти' : 'Сесть · ' + spec(car.id).title,
    message: { kind: 'action', car: car.id, enter: !p.seat },
  } as const
}
