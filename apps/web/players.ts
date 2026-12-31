import { Vector3, type Camera } from 'three'
import { playerName } from '../../packages/protocol/index.ts'
import { pavement, sidewalkHeight } from '../../world/quarter.ts'
import { spec, type Player } from '../../packages/sim/index.ts'
import { byId } from './input.ts'

export function askName() {
  const dialog = byId('entry') as HTMLDialogElement
  const input = byId('nickname') as HTMLInputElement
  const button = byId('join') as HTMLButtonElement
  input.value = sessionStorage.getItem('district.name') ?? ''
  const check = () => {
    button.disabled = !playerName(input.value)
  }
  check()
  input.oninput = check
  dialog.oncancel = (e) => e.preventDefault()
  dialog.showModal()
  return new Promise<string>((resolve) => {
    input.form!.onsubmit = (e) => {
      e.preventDefault()
      const name = playerName(input.value)
      if (!name) return
      sessionStorage.setItem('district.name', name)
      dialog.close()
      resolve(name)
    }
  })
}

export function nameplates() {
  const layer = byId('names')
  const labels = new Map<number, HTMLSpanElement>()
  const point = new Vector3()
  return (camera: Camera, players: Player[], id: number, showSelf: boolean) => {
    for (const [key, label] of labels) {
      if (!players.some((p) => p.id === key && !p.bot && p.name)) {
        label.remove()
        labels.delete(key)
      }
    }
    for (const p of players) {
      if (p.bot || !p.name) continue
      let label = labels.get(p.id)
      if (!label) {
        label = document.createElement('span')
        labels.set(p.id, label)
        layer.append(label)
      }
      label.classList.toggle('own', p.id === id)
      if (label.textContent !== p.name) label.textContent = p.name
      const model = p.seat && spec(p.seat).model
      const height =
        model === 'zil' || model === 'gazelle' ? 3.25 : model === 'uaz' ? 2.7 : p.seat ? 2 : 2.06
      point
        .set(p.x, height - (p.bench !== undefined ? 0.27 : 0) + (pavement(p) ? sidewalkHeight : 0), p.z)
        .project(camera)
      label.hidden =
        (!showSelf && !p.seat && p.id === id) ||
        Math.abs(point.z) > 1 ||
        Math.abs(point.x) > 1 ||
        Math.abs(point.y) > 1
      if (!label.hidden)
        label.style.transform =
          'translate(' +
          Math.round(((1 + point.x) * innerWidth) / 2) +
          'px,' +
          Math.round(((1 - point.y) * innerHeight) / 2 - (p.passenger ?? 0) * 28) +
          'px) translate(-50%,-100%)'
    }
  }
}
