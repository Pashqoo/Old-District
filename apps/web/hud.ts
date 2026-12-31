import { actionFor } from './action.ts'
import {
  launcher,
  fir,
  magnit,
  parking,
  curb,
  blocks,
  garages,
  lawns,
  limit,
  northEdge,
  market,
  road,
  roadWidth,
} from '../../world/quarter.ts'
import { branches, news, beer, stops } from '../../world/places.ts'
import { free, tickHz, nearby, type Player, spec, type World } from '../../packages/sim/index.ts'
import { byId } from './input.ts'
import type { Client } from './client.ts'

function drawMap(c: CanvasRenderingContext2D, p: Player, world: World) {
  const center = (northEdge - limit) / 2
  const scale = 144 / Math.hypot(limit, limit + center)
  c.setTransform(scale, 0, 0, scale, 150, 150 + center * scale)
  c.fillStyle = '#192e2cee'
  c.fillRect(-60, -60, 120, 120)
  c.lineWidth = roadWidth
  c.lineJoin = 'round'
  c.strokeStyle = '#cdd6c641'
  c.strokeRect(-road, -road, road * 2, road * 2)
  for (const o of [...blocks, ...garages, market, ...lawns, magnit]) {
    c.fillStyle = o === market || o === magnit ? '#f7b564' : lawns.includes(o) ? '#547057' : '#647370'
    c.fillRect(o.x - o.w / 2, o.z - o.d / 2, o.w, o.d)
  }
  for (const a of [...branches, news, beer, ...stops]) {
    c.fillStyle = stops.includes(a) ? '#87c8ec' : '#f7b564'
    c.fillRect(a.x - 1.6, a.z - 1.3, 3.2, 2.6)
  }
  c.fillStyle = '#ffda75'
  c.beginPath()
  c.moveTo(fir.x, fir.z - 2.6)
  c.lineTo(fir.x + 2.2, fir.z + 1.9)
  c.lineTo(fir.x - 2.2, fir.z + 1.9)
  c.fill()
  c.fillStyle = '#729cc4'
  c.fillRect(parking.left, -curb - parking.depth, parking.right - parking.left, parking.depth)
  c.fillStyle = '#ff8055'
  c.fillRect(launcher.x - 1.25, launcher.z - 1.25, 2.5, 2.5)
  for (const o of [...world.cars, ...world.players]) {
    if ('seat' in o && (o.inside !== undefined || o.id === p.id || o.seat)) continue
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
  const online = byId('online') as HTMLButtonElement
  const players = live ? world.players.filter((p) => !p.bot && !p.offline) : []
  online.classList.toggle('live', live)
  online.disabled = !live
  label(online, live ? 'В сети · ' + players.length : 'Подключение')
  if (!live) (byId('roster') as HTMLDialogElement).close()
  const names = byId('nicknames')
  while (names.children.length > players.length) names.lastElementChild!.remove()
  for (const [i, player] of players.entries()) {
    const row = names.children[i] ?? names.appendChild(document.createElement('li'))
    label(row, player.name!)
    row.classList.toggle('own', player.id === client.id)
  }
  if (!p || !world) return
  const active = nearby(world, p, true)
  const action = actionFor(world, p)
  const driving = !!p.seat && !p.passenger
  byId('map').hidden = p.inside !== undefined
  byId('ride').hidden = !live || !free(p) || !active || active.driver !== null
  byId('snowball').hidden = !live || !free(p) || client.sky.state.weather !== 'snow'
  for (const key of ['left', 'hazard', 'right', 'horn']) {
    const button = byId(key)
    button.hidden = !live || !driving
    button.setAttribute(
      'aria-pressed',
      String(active?.signal === key || (key === 'horn' && (active?.hornUntil ?? 0) > client.tick)),
    )
  }
  byId('actions').hidden = !byId('actions').querySelector('button:not([hidden])')
  byId('action').hidden = !live || !action
  if (action) label(byId('action'), action.label)
  byId('speed').hidden = !p.seat
  byId('pedals').hidden = !driving
  label(byId('tips').querySelector('span')!, p.seat ? 'Ехать' : 'Идти')
  if (p.seat && active) {
    label(
      byId('speed').querySelector('span')!,
      spec(p.seat).title +
        (active.departure ? ' · ' + Math.ceil((active.departure - client.tick) / tickHz) + ' с' : ''),
    )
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
