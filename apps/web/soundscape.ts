import { distance, spec, type Car, type Player, type World } from '../../packages/sim/index.ts'
import type { Sky } from '../../packages/protocol/sky.ts'
import { launcher, salvo, type Model } from '../../world/quarter.ts'
import type { Effects } from './soundBuffers.ts'
import { vehicleMix } from './soundMix.ts'
import { Street } from './street.ts'

function carAudio(
  ctx: BaseAudioContext,
  destination: AudioNode,
  motor: AudioBuffer,
  rubber: AudioBuffer,
) {
  const pan = ctx.createStereoPanner()
  const tone = ctx.createBiquadFilter()
  tone.type = 'lowpass'
  tone.Q.value = -3
  tone.connect(pan).connect(destination)
  function loop(buffer: AudioBuffer) {
    const source = ctx.createBufferSource()
    const level = ctx.createGain()
    level.gain.value = 0
    source.buffer = buffer
    source.loop = true
    source.connect(level).connect(tone)
    source.start(0, Math.random() * buffer.duration)
    return { source, level: level.gain }
  }
  const motorSound = loop(motor)
  const tires = loop(rubber)
  return {
    update(car: Car, mix: NonNullable<ReturnType<typeof vehicleMix>>) {
      const t = ctx.currentTime
      pan.pan.setTargetAtTime(mix.pan, t, 0.055)
      tone.frequency.setTargetAtTime(mix.cutoff, t, 0.12)
      motorSound.source.playbackRate.setTargetAtTime(mix.rate, t, 0.11)
      motorSound.level.setTargetAtTime(mix.engine * 0.46, t, 0.075)
      tires.source.playbackRate.setTargetAtTime(0.65 + Math.abs(car.speed) * 0.043, t, 0.12)
      tires.level.setTargetAtTime(mix.tires * 0.23, t, 0.085)
    },
    stop() {
      for (const sound of [motorSound, tires]) {
        sound.level.setTargetAtTime(0, ctx.currentTime, 0.025)
        sound.source.stop(ctx.currentTime + 0.15)
      }
    },
  }
}

export class Soundscape {
  private ctx: BaseAudioContext
  private master: GainNode
  private street: Street
  private sounds: Record<keyof Effects['samples'], AudioBuffer>
  private cars = new Map<Model, ReturnType<typeof carAudio>>()
  private last?: Player
  private walked = 0
  private next = 0
  private active = false
  private lastShow?: number
  private lastBurst = -1

  constructor(ctx: BaseAudioContext, { rate, samples }: Effects) {
    this.ctx = ctx
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(ctx.destination)
    const sounds = {} as typeof this.sounds
    for (const key of Object.keys(samples) as (keyof typeof samples)[]) {
      const buffer = ctx.createBuffer(1, samples[key].length, rate)
      buffer.copyToChannel(samples[key], 0)
      sounds[key] = buffer
    }
    this.sounds = sounds
    this.street = new Street(ctx, this.master, sounds.wind)
  }

  pause() {
    if (!this.active) return
    this.active = false
    this.next = 0
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015)
    for (const sound of this.cars.values()) sound.stop()
    this.cars.clear()
    this.street.pause()
    this.last = undefined
    this.walked = 0
  }

  update(now: number, world: World, player: Player, yaw: number, sky: Sky, volume: number) {
    if (now < this.next) return
    this.next = now + 45
    this.active = true
    this.master.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.055)
    this.street.update(sky, !!player.seat)
    if (this.lastShow !== world.show?.startTick) {
      this.lastShow = world.show?.startTick
      this.lastBurst = -1
    }
    const age = world.show?.age
    const index = age === undefined ? -1 : Math.floor((age - salvo.flight) / salvo.interval)
    if (
      index > this.lastBurst &&
      index >= 0 &&
      index < salvo.charges &&
      age !== undefined &&
      age - salvo.flight - index * salvo.interval < 0.25
    ) {
      const pop = this.ctx.createBufferSource()
      pop.buffer = this.sounds.burst
      pop.playbackRate.value = 0.88 + (index % 3) * 0.07
      const gain = this.ctx.createGain()
      gain.gain.value = (player.seat ? 0.42 : 0.86) / (1 + distance(player, launcher) / 23)
      pop.connect(gain).connect(this.master)
      pop.start()
    }
    this.lastBurst = Math.max(this.lastBurst, index)
    for (const car of world.cars) {
      const mix = vehicleMix(car, player, yaw, sky.weather)
      let sound = this.cars.get(car.id)
      if (!mix) {
        sound?.stop()
        this.cars.delete(car.id)
        continue
      }
      if (!sound) {
        sound = carAudio(this.ctx, this.master, this.sounds[spec(car.id).model], this.sounds.tires)
        this.cars.set(car.id, sound)
      }
      sound.update(car, mix)
    }
    if (!player.seat && this.last && !this.last.seat) {
      const moved = distance(player, this.last)
      if (moved > 0.005 && moved < 1) {
        this.walked += moved
        const stride = moved > 0.25 ? 1.55 : 1.26
        if (this.walked >= stride) {
          this.walked -= stride
          const step = this.ctx.createBufferSource()
          step.buffer =
            this.sounds[sky.weather === 'snow' ? 'snow' : sky.weather === 'rain' ? 'wet' : 'hard']
          step.playbackRate.value = 0.88 + Math.random() * 0.22
          const gain = this.ctx.createGain()
          gain.gain.value = 0.32 + Math.random() * 0.08
          step.connect(gain).connect(this.master)
          step.start()
        }
      } else this.walked = 0
    } else this.walked = 0
    this.last = player
  }
}
