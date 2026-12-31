import { distance, spec, tickHz, type Car, type Player, type World } from '../../packages/sim/index.ts'
import type { Sky } from '../../packages/protocol/sky.ts'
import { doors } from '../../world/doors.ts'
import { dogWalks, repairs } from '../../world/places.ts'
import { launcher, salvo, type Model, type Point } from '../../world/quarter.ts'
import type { Effects } from './soundBuffers.ts'
import { vehicleMix } from './soundMix.ts'
import { Street } from './street.ts'

const neighborhood = [
  { sound: 'bark', points: dogWalks, radius: 24, level: 0.24 },
  { sound: 'hammer', points: [repairs], radius: 22, level: 0.27 },
  { sound: 'door', points: doors, radius: 15, level: 0.2 },
] as const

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
  private exterior: GainNode
  private street: Street
  private sounds: Record<keyof Effects['samples'], AudioBuffer>
  private cars = new Map<Model, ReturnType<typeof carAudio>>()
  private horns = new Map<Model, number>()
  private nextAmbient = 0
  private ambientIndex = 0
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
    this.exterior = ctx.createGain()
    this.exterior.connect(this.master)
    const sounds = {} as typeof this.sounds
    for (const key of Object.keys(samples) as (keyof typeof samples)[]) {
      const buffer = ctx.createBuffer(1, samples[key].length, rate)
      buffer.copyToChannel(samples[key], 0)
      sounds[key] = buffer
    }
    this.sounds = sounds
    this.street = new Street(ctx, this.master, sounds.wind)
  }

  private stopCars() {
    for (const sound of this.cars.values()) sound.stop()
    this.cars.clear()
  }

  pause() {
    if (!this.active) return
    this.active = false
    this.next = 0
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015)
    this.stopCars()
    this.street.pause()
    this.last = undefined
    this.walked = 0
  }

  private playAt(
    sound: 'bark' | 'hammer' | 'door' | 'horn',
    point: Point,
    listener: Player,
    yaw: number,
    level: number,
    radius: number,
    hornSeconds?: number,
  ) {
    const range = distance(point, listener)
    if (range >= radius) return false
    const pan = this.ctx.createStereoPanner()
    const right = (point.x - listener.x) * Math.cos(yaw) - (point.z - listener.z) * Math.sin(yaw)
    pan.pan.value = (0.9 * right) / Math.max(1, range)
    const source = this.ctx.createBufferSource()
    source.buffer = this.sounds[sound]
    const gain = this.ctx.createGain()
    const volume = (level * (1 - range / radius)) / (1 + (range / 10) ** 2)
    source
      .connect(gain)
      .connect(pan)
      .connect(sound === 'door' ? this.master : this.exterior)
    if (hornSeconds !== undefined) {
      const t = this.ctx.currentTime
      const end = t + hornSeconds
      source.loop = true
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(volume, t + Math.min(0.008, hornSeconds / 3))
      gain.gain.setValueAtTime(volume, end - Math.min(0.035, hornSeconds / 3))
      gain.gain.linearRampToValueAtTime(0, end)
      source.start(t)
      source.stop(end)
    } else {
      gain.gain.value = volume
      source.playbackRate.value = 0.9 + Math.random() * 0.2
      source.start()
    }
    return true
  }

  private ambience(now: number, player: Player, yaw: number) {
    if (now < this.nextAmbient) return
    this.nextAmbient = now + 4000 + Math.random() * 4000
    const { sound, points, radius, level } = neighborhood[this.ambientIndex++ % neighborhood.length]
    const nearby = points.filter((p) => distance(p, player) < radius)
    if (!nearby.length) return
    const point = nearby[Math.floor(Math.random() * nearby.length)]
    this.playAt(sound, point, player, yaw, level * (player.seat ? 0.4 : 1), radius)
  }

  update(now: number, world: World, player: Player, yaw: number, sky: Sky, volume: number) {
    if (now < this.next) return
    this.next = now + 45
    this.active = true
    this.master.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.055)
    const inside = player.inside !== undefined
    this.street.update(sky, !!player.seat || inside)
    if (!this.last || this.last.inside !== player.inside)
      this.exterior.gain.setTargetAtTime(inside ? 0.15 : 1, this.ctx.currentTime, 0.04)
    if (this.last && this.last.inside !== player.inside) {
      const index = player.inside ?? this.last.inside
      // Interior coordinates are local. Use the outdoor pose on either side of the transition.
      if (index !== undefined && doors[index])
        this.playAt('door', doors[index], inside ? this.last : player, yaw, 0.42, 15)
      if (inside) this.stopCars()
      this.nextAmbient = now + 3500
    }
    if (!inside) this.ambience(now, player, yaw)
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
      pop.connect(gain).connect(this.exterior)
      pop.start()
    }
    this.lastBurst = Math.max(this.lastBurst, index)
    for (const car of world.cars) {
      const until = car.hornUntil
      if (
        until !== undefined &&
        world.time !== undefined &&
        until > world.time &&
        this.horns.get(car.id) !== until
      ) {
        const own = player.seat === car.id
        const level = own ? 0.2 : player.seat ? 0.13 : 0.32
        const seconds = (until - world.time) / tickHz
        if (this.playAt('horn', own ? player : car, player, yaw, level, 42, seconds))
          this.horns.set(car.id, until)
      }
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
    if (!player.seat && this.last && !this.last.seat && this.last.inside === player.inside) {
      const moved = distance(player, this.last)
      if (moved > 0.005 && moved < 1) {
        this.walked += moved
        const stride = moved > 0.25 ? 1.55 : 1.26
        if (this.walked >= stride) {
          this.walked -= stride
          const step = this.ctx.createBufferSource()
          step.buffer =
            this.sounds[
              inside ? 'hard' : sky.weather === 'snow' ? 'snow' : sky.weather === 'rain' ? 'wet' : 'hard'
            ]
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
