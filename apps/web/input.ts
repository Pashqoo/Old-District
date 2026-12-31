import { switches, type Switch } from '../../packages/sim/effects.ts'
import { idle, type Input } from '../../packages/sim/index.ts'
export const byId = (id: string) => document.getElementById(id)!
export const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

export class Controls {
  keys = new Set<string>()
  yaw = 0
  pitch = -0.08
  orbit = 0
  driving = false
  side = 0
  forward = 0
  gas = false
  brake = false
  private dragging = false
  private lastLook = -Infinity
  get looking() {
    return this.dragging || performance.now() - this.lastLook < 160
  }
  reset() {
    this.keys.clear()
    this.side = this.forward = 0
    this.gas = this.brake = this.dragging = false
    this.lastLook = -Infinity
    byId('stick').querySelector('i')!.style.transform = ''
  }
  sample(): Input {
    if (document.hidden || document.querySelector('dialog[open]')) return { ...idle, yaw: this.yaw }
    const down = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b))
    const forward = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown')
    const side = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft')
    return {
      forward: forward || (this.driving ? Number(this.gas) - Number(this.brake) : this.forward),
      side: side || this.side,
      sprint:
        !this.driving &&
        (this.keys.has('ShiftLeft') ||
          this.keys.has('ShiftRight') ||
          Math.hypot(this.side, this.forward) > 0.96),
      yaw: wrap(this.yaw),
    }
  }
  constructor(action: (ride?: boolean) => void, operate: (button: Switch) => void) {
    const help = byId('instructions') as HTMLDialogElement
    const settings = byId('settings') as HTMLDialogElement
    const roster = byId('roster') as HTMLDialogElement
    const scene = byId('scene')
    const unlock = () => {
      if (document.pointerLockElement === scene) document.exitPointerLock()
    }
    const menu = (button: string, dialog: HTMLDialogElement, close: string) => {
      byId(button).onclick = () => {
        unlock()
        this.reset()
        dialog.showModal()
      }
      byId(close).onclick = () => dialog.close()
      dialog.onclick = (event) => {
        if (event.target !== dialog) return
        const rect = dialog.getBoundingClientRect()
        if (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        )
          dialog.close()
      }
    }
    menu('options', settings, 'close-settings')
    menu('help', help, 'resume')
    menu('online', roster, 'close-roster')
    const mobile = () => document.body.classList.add('mobile')
    if (matchMedia('(pointer:coarse)').matches) mobile()
    globalThis.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') mobile()
    })
    globalThis.addEventListener('keydown', (e) => {
      if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return
      if (!e.repeat) {
        if (e.code === 'KeyE') action()
        if (e.code === 'KeyG') action(true)
        const button = (
          { KeyZ: 'left', KeyX: 'hazard', KeyC: 'right', KeyH: 'horn', KeyF: 'snowball' } as Record<
            string,
            Switch
          >
        )[e.code]
        if (button) operate(button)
      }
      this.keys.add(e.code)
    })
    globalThis.addEventListener('keyup', (e) => this.keys.delete(e.code))
    globalThis.addEventListener('blur', () => {
      unlock()
      this.reset()
    })
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') unlock()
    })
    document.addEventListener('visibilitychange', () => this.reset())
    byId('action').onclick = () => action()
    byId('ride').onclick = () => action(true)
    for (const key of switches) byId(key).onclick = () => operate(key)
    const expand = byId('expand')
    if (!document.fullscreenEnabled) expand.hidden = true
    expand.onclick = () =>
      document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
    const drag = (
      id: string,
      move: (x: number, y: number, dx: number, dy: number) => void,
      end: () => void,
    ) => {
      const el = byId(id)
      let pointer: number | null = null,
        x = 0,
        y = 0
      function track(e: PointerEvent) {
        if (pointer !== e.pointerId) return
        move(e.clientX, e.clientY, e.clientX - x, e.clientY - y)
        x = e.clientX
        y = e.clientY
      }
      el.onpointerdown = (e) => {
        if (pointer !== null || document.pointerLockElement === el) return
        pointer = e.pointerId
        el.setPointerCapture(pointer)
        x = e.clientX
        y = e.clientY
        track(e)
      }
      el.onpointermove = track
      const release = (e: PointerEvent) => {
        if (e.pointerId === pointer) {
          pointer = null
          end()
        }
      }
      el.onpointerup = el.onlostpointercapture = el.onpointercancel = release
      globalThis.addEventListener('blur', () => {
        pointer = null
        end()
      })
      document.addEventListener('visibilitychange', () => {
        pointer = null
        end()
      })
    }
    const look = (dx: number, dy: number) => {
      if (this.driving) this.orbit = wrap(this.orbit - dx * 0.006)
      else this.yaw = wrap(this.yaw - dx * 0.006)
      this.pitch = Math.min(1.54, Math.max(-1.05, this.pitch - dy * 0.004))
    }
    // Keep dragging available for touch, pens and browsers that deny pointer lock.
    scene.addEventListener('pointerup', (e) => {
      if (
        e.button !== 0 ||
        e.pointerType !== 'mouse' ||
        document.pointerLockElement ||
        !scene.requestPointerLock
      )
        return
      scene.requestPointerLock()?.catch(() => {
        /* Drag still works. */
      })
    })
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === scene
      byId('look-key').textContent = locked ? 'Esc' : 'Клик'
      byId('look-hint').textContent = locked ? 'Курсор' : 'Обзор'
      this.dragging = false
    })
    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== scene || (!e.movementX && !e.movementY)) return
      this.lastLook = performance.now()
      look(e.movementX, e.movementY)
    })
    drag(
      'scene',
      (_x, _y, dx, dy) => {
        if (document.pointerLockElement === scene) return
        this.dragging = true
        look(dx, dy)
      },
      () => (this.dragging = false),
    )
    const stick = byId('stick')
    const knob = stick.querySelector('i')!
    drag(
      'stick',
      (x, y) => {
        const rect = stick.getBoundingClientRect()
        const dx = x - rect.left - rect.width / 2,
          dy = this.driving ? 0 : y - rect.top - rect.height / 2
        const length = Math.max(40, Math.hypot(dx, dy))
        this.side = dx / length
        this.forward = -dy / length
        knob.style.transform = 'translate(' + this.side * 40 + 'px,' + -this.forward * 40 + 'px)'
      },
      () => {
        this.side = this.forward = 0
        knob.style.transform = ''
      },
    )
    drag(
      'gas',
      () => (this.gas = true),
      () => (this.gas = false),
    )
    drag(
      'brake',
      () => (this.brake = true),
      () => (this.brake = false),
    )
  }
}
