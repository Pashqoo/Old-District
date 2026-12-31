import { byId } from './input.ts'
import type { Sky } from '../../packages/protocol/sky.ts'
import type { Player, World } from '../../packages/sim/index.ts'
import type { Effects } from './soundBuffers.ts'
import { Soundscape } from './soundscape.ts'

const key = 'district.volume.v1'

export class GameAudio {
  context?: AudioContext
  private scene?: Soundscape
  private volume = byId('ambience') as HTMLInputElement
  private quietUntil = 0

  constructor(notice: (text: string) => void) {
    try {
      const value = localStorage.getItem(key)
      if (value !== null && /^\d{1,3}$/.test(value) && Number(value) <= 100) this.volume.value = value
    } catch {
      /* Storage can be disabled. */
    }
    const display = () => {
      byId('volume').textContent = this.volume.value + '%'
    }
    display()
    this.volume.oninput = display
    this.volume.onchange = () => {
      try {
        localStorage.setItem(key, this.volume.value)
      } catch {
        /* Keep the tab value. */
      }
    }
    const unavailable = () => notice('Звук недоступен')
    let preparing = false
    const activate = () => {
      if (!globalThis.AudioContext || document.hidden) return
      try {
        if (!this.context) {
          const context = (this.context = new AudioContext())
          // The system can suspend playback while switching to the microphone.
          let recovering = false
          const recover = (retry: boolean) => {
            if (document.hidden || context.state === 'running' || context.state === 'closed') return
            if (recovering) return
            recovering = true
            void context.resume().then(
              () => {
                recovering = false
              },
              () => {
                recovering = false
                // A failed resume need not produce another statechange.
                if (retry) window.setTimeout(() => recover(false), 500)
                else notice('Коснитесь экрана для звука')
              },
            )
          }
          context.onstatechange = () => recover(true)
        }
        const ctx = this.context
        if (ctx.state !== 'running') void ctx.resume().catch(unavailable)
        if (this.scene || preparing || !this.volume.valueAsNumber) return
        const worker = new Worker(new URL('./soundBuffers.ts', import.meta.url), { type: 'module' })
        preparing = true
        worker.onerror = () => {
          worker.terminate()
          preparing = false
          unavailable()
        }
        worker.onmessage = ({ data }: MessageEvent<Effects>) => {
          worker.terminate()
          preparing = false
          try {
            this.scene = new Soundscape(ctx, data)
          } catch {
            unavailable()
          }
        }
      } catch {
        unavailable()
      }
    }
    this.volume.addEventListener('input', activate)
    window.addEventListener('pointerup', activate)
    window.addEventListener('click', activate, true)
    window.addEventListener('keydown', activate)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.scene?.pause()
    })
    window.addEventListener('pagehide', () => this.scene?.pause())
  }

  speech() {
    this.quietUntil = performance.now() + 350
  }

  update(now: number, world: World, player: Player, yaw: number, sky: Sky, live: boolean) {
    if (!this.scene) return
    if (
      document.hidden ||
      this.context?.state !== 'running' ||
      !live ||
      this.volume.valueAsNumber === 0
    ) {
      this.scene.pause()
      return
    }
    this.scene.update(
      now,
      world,
      player,
      yaw,
      sky,
      (this.volume.valueAsNumber / 100) * (now < this.quietUntil ? 0.35 : 1),
    )
  }
}
