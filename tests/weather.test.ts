import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clockText, daylight, districtMinutes, forecasts, readSettings } from '../apps/web/time.ts'
import { headlightsOn } from '../apps/web/lighting.ts'

test('GMT+3 advances through midnight independently of device time zone and offset', () => {
  const at = Date.parse('2026-12-31T20:59:59Z')
  assert.equal(clockText(districtMinutes(at, 0)), '23:59')
  assert.equal(clockText(districtMinutes(at + 1000, 0)), '00:00')
  assert.equal(clockText(districtMinutes(at, 30)), '00:29')
  assert.equal(clockText(districtMinutes(at + 1000, -30)), '23:30')
  assert.equal(districtMinutes(at, 720), districtMinutes(at, -720))
})
test('sky and street lighting fade through dusk and dawn with no jump at midnight', () => {
  assert.equal(daylight(720).lamps, 0)
  assert.equal(daylight(0).lamps, 1)
  assert.equal(daylight(0).day, 0)
  assert.equal(daylight(720).day, 1)
  assert.ok(Math.abs(daylight(1439).angle - daylight(0).angle) < 0.01)
  for (const minute of [6 * 60, 19 * 60]) {
    const { day, lamps } = daylight(minute)
    assert.ok(day > 0 && day < 1 && lamps > 0 && lamps < 1)
  }
})
test('stationary drivers and moving cars have headlights, empty parked cars do not', () => {
  assert.equal(headlightsOn({ driver: null, speed: 0 }), false)
  assert.equal(headlightsOn({ driver: 1, speed: 0 }), true)
  assert.equal(headlightsOn({ driver: null, speed: -1 }), true)
  assert.equal(headlightsOn({ driver: 2, speed: 6 }), true)
})
test('preferences accept the four weather modes and reject invalid browser data', () => {
  for (const weather of forecasts) {
    const settings = { shift: -720, weather }
    assert.deepEqual(readSettings(JSON.stringify(settings)), settings)
  }
  for (const raw of [
    null,
    'null',
    '{',
    '{"shift":3,"weather":"rain"}',
    '{"shift":750,"weather":"snow"}',
    '{"shift":0,"weather":"fog"}',
  ]) {
    assert.deepEqual(readSettings(raw), { shift: 0, weather: 'sunny' })
  }
})
