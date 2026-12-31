import { fleet, type Model } from '../../world/quarter.ts'
import type { Input, Outcome, World } from '../sim/index.ts'
export const version = 3
export const snapshotHz = 15
export type Command =
  | { kind: 'hello'; protocol: number; map: number; token: string }
  | { kind: 'input'; seq: number; input: Input }
  | { kind: 'action'; seq: number; car: Model; enter: boolean }
export type Packet =
  | { kind: 'welcome'; id: number; token: string }
  | { kind: 'snapshot'; tick: number; ack: number; world: World }
  | { kind: 'result'; seq: number; outcome: Outcome }
  | { kind: 'error'; reason: 'expired' | 'version' | 'full' }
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
    return m
  if (!Number.isSafeInteger(m.seq) || m.seq <= 0) return null
  if (
    m.kind === 'input' &&
    axis(m.input?.forward) &&
    axis(m.input?.side) &&
    (m.input.sprint === undefined || typeof m.input.sprint === 'boolean') &&
    Number.isFinite(m.input?.yaw) &&
    Math.abs(m.input.yaw) <= Math.PI + 0.001
  )
    return m
  if (m.kind === 'action' && typeof m.enter === 'boolean' && fleet.some((c) => c.id === m.car)) return m
  return null
}
