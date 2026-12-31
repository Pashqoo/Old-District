import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, type Player } from '../packages/sim/index.ts'
import { streetMix, vehicleMix } from '../apps/web/soundMix.ts'

const listener: Player = { id: 1, x: 0, z: 0, yaw: 0, seat: null }
const car = { ...createWorld().cars[0], x: 6, z: 0, yaw: Math.PI / 2, driver: 2, speed: 8 }

test('passing cars cross the stereo field and fall in pitch', () => {
  const arriving = vehicleMix(car, listener, 0, 'sunny')!
  const leaving = vehicleMix({ ...car, x: -6 }, listener, 0, 'sunny')!
  const behind = vehicleMix(car, listener, Math.PI, 'sunny')!
  assert.ok(arriving.pan > 0 && leaving.pan < 0 && behind.pan < 0)
  assert.ok(arriving.rate > leaving.rate)
  assert.ok(arriving.engine > vehicleMix({ ...car, x: 30 }, listener, 0, 'sunny')!.engine)
  assert.equal(vehicleMix({ ...car, x: 42 }, listener, 0, 'sunny'), null)
})

test('engines idle only with a driver, tire noise follows speed and weather', () => {
  const parked = { ...car, speed: 0 }
  assert.equal(vehicleMix({ ...parked, driver: null }, listener, 0, 'rain'), null)
  const idle = vehicleMix(parked, listener, 0, 'rain')!
  assert.equal(idle.tires, 0)
  assert.ok(idle.engine > 0)
  const dry = vehicleMix(car, listener, 0, 'sunny')!
  assert.ok(dry.rate > idle.rate)
  assert.ok(vehicleMix(car, listener, 0, 'rain')!.tires > dry.tires)
  assert.ok(vehicleMix(car, listener, 0, 'snow')!.tires < dry.tires)
  const inside = vehicleMix(car, { ...listener, seat: car.id }, 0, 'sunny')!
  assert.equal(inside.pan, 0)
  assert.ok(inside.cutoff < dry.cutoff)
})

test('ambient layers follow district time, weather and seat', () => {
  const noon = { minute: 720, shift: 0, weather: 'sunny' } as const
  const sunny = streetMix(noon, false)
  const night = streetMix({ ...noon, minute: 0 }, false)
  const rain = streetMix({ ...noon, weather: 'rain' }, false)
  assert.ok(sunny.street > night.street && sunny.birds > night.birds)
  assert.equal(night.birds, 0)
  assert.equal(sunny.rain, 0)
  assert.equal(rain.birds, 0)
  assert.ok(rain.rain > streetMix({ ...noon, weather: 'rain' }, true).rain)
  assert.ok(streetMix({ ...noon, weather: 'snow' }, false).wind > sunny.wind)
})
