import { tickHz } from '../../packages/sim/index.ts'

// Use the room clock so late arrivals see the same interruption.
export function outage(tick: number) {
  const phase = tick % (180 * tickHz)
  return phase >= 90 * tickHz && phase < 103 * tickHz
}
