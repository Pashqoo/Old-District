import { Client } from './client.ts'
import { byId, wrap } from './input.ts'
import { hud } from './hud.ts'
import { renderer } from './renderer.ts'
import { cameraSetting } from './settings.ts'
import { obstacles, pavement, sidewalkHeight } from '../../world/quarter.ts'
import type { V } from './geometry.ts'
import { carBox, spec, type Car, type Player } from '../../packages/sim/index.ts'

// Clip the actual camera arm, including lateral motion during a change of seat.
function clipOffset(p: Player, offset: V, cars: Car[]) {
  let fraction = 1
  function clip(o: (typeof obstacles)[number], yaw = 0) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const dx = offset[0] * c - offset[2] * s,
      dz = offset[0] * s + offset[2] * c,
      x = (o.x - p.x) * c - (o.z - p.z) * s,
      z = (o.x - p.x) * s + (o.z - p.z) * c,
      w = o.w / 2 + 0.24,
      d = o.d / 2 + 0.24
    if (Math.abs(x) > Math.abs(dx) + w || Math.abs(z) > Math.abs(dz) + d) return
    const nearX = dx ? (x - Math.sign(dx) * w) / dx : -Infinity
    const farX = dx ? (x + Math.sign(dx) * w) / dx : Infinity
    const nearZ = dz ? (z - Math.sign(dz) * d) / dz : -Infinity
    const farZ = dz ? (z + Math.sign(dz) * d) / dz : Infinity
    const entry = Math.max(0, nearX, nearZ)
    if (entry < Math.min(fraction, farX, farZ)) fraction = entry
  }
  for (const o of obstacles) clip(o)
  if (!p.seat) for (const car of cars) clip(carBox(car), car.yaw)
  offset[0] *= fraction
  offset[2] *= fraction
}

const canvas = byId('scene') as HTMLCanvasElement
async function start() {
  const render = await renderer(canvas)
  const thirdPerson = cameraSetting()
  const client = new Client()
  client.connect()
  let offset: V | undefined, previousFocus: Player | undefined
  let yaw = 0,
    previous = 0,
    nextHud = 0
  function frame(now: number) {
    const dt = Math.max(0, Math.min(0.1, (now - previous) / 1000))
    previous = now
    client.update(now)
    if (now >= nextHud) {
      hud(client, now)
      nextHud = now + 50
    }
    if (client.self) {
      const world = client.view(now)
      const p = world.players.find((q) => q.id === client.self!.id)!
      const c = client.controls
      if (!c.looking) c.orbit *= Math.exp(-dt * 3)
      const angle = p.seat ? p.yaw + c.orbit : c.yaw
      yaw += wrap(angle - yaw) * (p.seat ? 1 - Math.exp(-dt * 9) : 1)
      const backX = Math.sin(yaw),
        backZ = Math.cos(yaw)
      const third = !p.seat && thirdPerson()
      const model = p.seat && spec(p.seat).model
      const truck = model === 'zil'
      const distance = p.seat ? (truck ? 9 : 6.4) : third ? 3.65 : 0
      offset ??= [backX * distance, p.seat ? 3.12 : 1.64, backZ * distance]
      if (previousFocus && previousFocus.id === p.id && previousFocus.seat !== p.seat) {
        offset[0] += previousFocus.x - p.x
        offset[2] += previousFocus.z - p.z
      }
      previousFocus = p
      const alpha = 1 - Math.exp(-dt * (p.seat ? 13 : 24))
      offset[0] += (backX * distance - offset[0]) * alpha
      offset[2] += (backZ * distance - offset[2]) * alpha
      if (p.seat || Math.hypot(offset[0], offset[2]) > 0.01) clipOffset(p, offset, world.cars)
      const arm = Math.hypot(offset[0], offset[2])
      const height =
        (pavement(p) ? sidewalkHeight : 0) +
        (p.seat
          ? (truck ? 3.5 : model === 'uaz' ? 2.9 : 2.45) + arm * 0.105
          : third
            ? 1.64 + arm * 0.225
            : 1.64)
      offset[1] += (height - offset[1]) * alpha
      const camera: V = [p.x + offset[0], offset[1], p.z + offset[2]]
      render(camera, yaw, c.pitch - (p.seat ? 0.15 : third ? 0.245 : 0), world, p.id, third && arm > 0.65)
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault()
  byId('status').hidden = false
  byId('status').textContent = 'Восстанавливаем графику…'
})
canvas.addEventListener('webglcontextrestored', () => location.reload())
start().catch((error) => {
  byId('status').textContent =
    'Не удалось загрузить квартал. Обновите страницу и проверьте поддержку WebGL 2.'
  console.error(error)
})
