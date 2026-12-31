import { forecasts, type Sky, type SkyChange } from './sky.ts'
import { fleet, type Model } from '../../world/quarter.ts'
import type { Input, Outcome, World } from '../sim/index.ts'
import { switches, type Switch } from '../sim/effects.ts'
export const version = 7
export function playerName(value: unknown) {
  if (typeof value !== 'string') return ''
  const name = value.normalize('NFC').trim().replace(/ +/g, ' ')
  return /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,17}$/u.test(name) ? name : ''
}
export const snapshotHz = 15
export type Command =
  | { kind: 'hello'; protocol: number; map: number; token: string; name: string }
  | { kind: 'use'; type: 'door' | 'exit' | 'sit' | 'stand'; index: number; seq: number }
  | { kind: 'ride'; car: Model; seq: number }
  | { kind: 'switch'; button: Switch; seq: number; yaw?: number }
  | { kind: 'launch'; seq: number }
  | { kind: 'input'; seq: number; input: Input }
  | ({ seq: number } & SkyChange)
  | { kind: 'action'; seq: number; car: Model; enter: boolean }
export type Packet =
  | { kind: 'welcome'; id: number; token: string }
  | { kind: 'snapshot'; tick: number; ack: number; skyAck: number; world: World; sky: Sky }
  | { kind: 'result'; seq: number; outcome: Outcome }
  | { kind: 'error'; reason: 'name' | 'expired' | 'version' | 'full' }
const angle = (n: unknown) =>
  typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= Math.PI + 0.001
const axis = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 1
export function decode(raw: string): Command | null {
  let m
  try {
    m = JSON.parse(raw)
  } catch {
    return null
  }
  if (!m || typeof m !== 'object') return null
  if (
    m.kind === 'hello' &&
    typeof m.token === 'string' &&
    m.token.length <= 64 &&
    Number.isInteger(m.protocol) &&
    Number.isInteger(m.map)
  )
    return { ...m, name: playerName(m.name) }
  if (!Number.isSafeInteger(m.seq) || m.seq <= 0) return null
  if (
    m.kind === 'use' &&
    ['door', 'exit', 'sit', 'stand'].includes(m.type) &&
    Number.isSafeInteger(m.index) &&
    m.index >= 0
  )
    return m
  if (m.kind === 'ride' && fleet.some((c) => c.id === m.car)) return m
  if (m.kind === 'switch' && switches.includes(m.button) && (m.yaw === undefined || angle(m.yaw)))
    return m
  if (m.kind === 'launch') return m
  if (m.kind === 'weather' && forecasts.includes(m.weather)) return m
  if (m.kind === 'time' && Number.isInteger(m.shift) && Math.abs(m.shift) <= 720 && m.shift % 30 === 0)
    return m
  if (
    m.kind === 'input' &&
    axis(m.input?.forward) &&
    axis(m.input?.side) &&
    (m.input.sprint === undefined || typeof m.input.sprint === 'boolean') &&
    angle(m.input?.yaw)
  )
    return m
  if (m.kind === 'action' && typeof m.enter === 'boolean' && fleet.some((c) => c.id === m.car)) return m
  return null
}
