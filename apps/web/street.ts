import type { Sky } from '../../packages/protocol/sky.ts'
import { streetMix } from './soundMix.ts'

const recordings = {
  street: new URL('../../assets/street.mp3', import.meta.url),
  rain: new URL('../../assets/rain.mp3', import.meta.url),
  birds: new URL('../../assets/birds.mp3', import.meta.url),
}
type Layer = keyof ReturnType<typeof streetMix>

export class Street {
  private ctx: BaseAudioContext
  private levels: Record<Layer, GainNode>
  private buffers = new Map<Layer, AudioBuffer>()
  private playing = new Map<Layer, AudioBufferSourceNode>()
  private active = false

  constructor(ctx: BaseAudioContext, destination: AudioNode, wind: AudioBuffer) {
    this.ctx = ctx
    function channel() {
      const gain = ctx.createGain()
      gain.gain.value = 0
      gain.connect(destination)
      return gain
    }
    this.levels = { street: channel(), birds: channel(), rain: channel(), wind: channel() }
    this.buffers.set('wind', wind)
    for (const key of Object.keys(recordings) as (keyof typeof recordings)[]) {
      void this.load(key).catch(() => {
        // A missing recording must not silence the other layers or voice chat.
        console.warn('Ambient recording unavailable:', key)
      })
    }
  }

  private async load(key: keyof typeof recordings) {
    const res = await fetch(recordings[key])
    if (!res.ok) throw Error('Missing recording')
    const buffer = await this.ctx.decodeAudioData(await res.arrayBuffer())
    this.buffers.set(key, buffer)
    if (this.active) this.start(key, buffer)
  }

  private start(key: Layer, buffer: AudioBuffer) {
    const src = this.ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    const fade = this.ctx.createGain()
    fade.gain.value = 0
    fade.gain.setTargetAtTime(1, this.ctx.currentTime, 0.06)
    src.connect(fade).connect(this.levels[key])
    src.start(0, Math.random() * buffer.duration)
    this.playing.set(key, src)
  }

  pause() {
    this.active = false
    for (const src of this.playing.values()) src.stop(this.ctx.currentTime + 0.1)
    this.playing.clear()
  }

  update(sky: Sky, inside: boolean) {
    if (!this.active) {
      this.active = true
      for (const [key, buffer] of this.buffers) this.start(key, buffer)
    }
    const mix = streetMix(sky, inside)
    for (const key of ['rain', 'birds', 'street', 'wind'] as const) {
      this.levels[key].gain.setTargetAtTime(mix[key], this.ctx.currentTime, 0.42)
    }
  }
}
