import { blocks, garages, lawns, limit, market, road, roadWidth } from '../../world/quarter.ts'
import { nearby, type Player, spec, type World } from '../../packages/sim/index.ts'
import { byId } from './input.ts'
import type { Client } from './client.ts'

function drawMap(c: CanvasRenderingContext2D, p: Player, world: World) {
  const scale = 135 / limit
  c.setTransform(scale, 0, 0, scale, 150, 150)
  c.fillStyle = '#192e2cee'
  c.fillRect(-40, -40, 80, 80)
  c.lineWidth = roadWidth
  c.lineJoin = 'round'
  c.strokeStyle = '#cdd6c641'
  c.strokeRect(-road, -road, road * 2, road * 2)
  for (const o of [...blocks, ...garages, market, ...lawns]) {
    c.fillStyle = o === market ? '#f7b564' : lawns.includes(o) ? '#547057' : '#647370'
    c.fillRect(o.x - o.w / 2, o.z - o.d / 2, o.w, o.d)
  }
  for (const o of [...world.cars, ...world.players]) {
    if ('seat' in o && (o.id === p.id || o.seat)) continue
    if ('driver' in o && o.driver === p.id) continue
    c.fillStyle = 'driver' in o ? '#ffd272' : o.bot ? '#dcd5c6' : '#95f6e5'
    c.beginPath()
    c.arc(o.x, o.z, 'bot' in o ? 0.82 : 1.35, 0, 7)
    c.fill()
  }
  c.translate(p.x, p.z)
  c.rotate(-p.yaw)
  c.fillStyle = 'white'
  c.strokeStyle = '#192f30'
  c.lineWidth = 0.6
  c.beginPath()
  c.moveTo(0, -3.6)
  c.lineTo(2.5, 2.4)
  c.lineTo(0, 1.2)
  c.lineTo(-2.5, 2.4)
  c.closePath()
  c.fill()
  c.stroke()
}
function label(node: Element, text: string) {
  if (node.textContent !== text) node.textContent = text
}
export function hud(client: Client, now: number) {
  const p = client.self,
    world = client.world
  const status = client.status || (now < client.until ? client.notice : '')
  byId('status').hidden = !status
  label(byId('status'), status)
  const live = !!world && !client.status
  byId('online').classList.toggle('live', live)
  label(byId('online'), live ? 'В сети · ' + world.players.filter((p) => !p.bot).length : 'Подключение')
  if (!p || !world) return
  const active = nearby(world, p)
  byId('action').hidden = !active || !live
  if (active) label(byId('action'), p.seat ? 'Выйти' : 'Сесть · ' + spec(active.id).title)
  byId('speed').hidden = byId('pedals').hidden = !p.seat
  label(byId('tips').querySelector('span')!, p.seat ? 'Ехать' : 'Идти')
  if (p.seat && active) {
    label(byId('speed').querySelector('span')!, spec(p.seat).title)
    label(byId('speed').querySelector('b')!, String(Math.round(Math.abs(active.speed) * 3.6)))
  }
  drawMap(
    (byId('map') as HTMLCanvasElement).getContext('2d')!,
    {
      ...p,
      yaw: p.seat ? p.yaw : client.controls.yaw,
    },
    world,
  )
}
