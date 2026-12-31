export const forecasts = ['sunny', 'cloudy', 'rain', 'snow'] as const
export type Weather = (typeof forecasts)[number]
export type Sky = { shift: number; weather: Weather; minute: number }
export type SkyChange = { kind: 'weather'; weather: Weather } | { kind: 'time'; shift: number }

export function districtMinutes(timestamp: number, shift: number) {
  return (((Math.floor(timestamp / 60000) + 180 + shift) % 1440) + 1440) % 1440
}
