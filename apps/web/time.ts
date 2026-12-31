export function clockText(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

function smooth(value: number) {
  const t = Math.max(0, Math.min(1, value))
  return t * t * (3 - 2 * t)
}
export function daylight(minutes: number) {
  const hour = minutes / 60
  const distance = Math.abs(hour - 12.5)
  // The moon crosses midnight on the remaining eleven-hour arc.
  const phase = distance > 6.5 ? ((hour + 5) % 24) / 11 - 0.5 : (hour - 12.5) / 13
  return {
    day: smooth((7.5 - distance) / 2),
    twilight: 1 - smooth(Math.abs(distance - 6.5) / 1.6),
    lamps: smooth((distance - 5.8) / 1.2),
    angle: phase * Math.PI,
  }
}
