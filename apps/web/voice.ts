import { frameBytes, frameSamples, headerBytes, sampleRate } from '../../packages/protocol/voice.ts'
import type { Player } from '../../packages/sim/index.ts'
import type { GameAudio } from './gameAudio.ts'
import { byId } from './input.ts'

function activity(element: HTMLElement) {
  let timer: number | undefined
  return (active: boolean) => {
    window.clearTimeout(timer)
    element.classList.toggle('speaking', active)
    if (active) timer = window.setTimeout(() => element.classList.remove('speaking'), 350)
  }
}

export class Voice {
  private button = byId('mic') as HTMLButtonElement
  private listen = byId('listen') as HTMLInputElement
  private outgoing = activity(this.button)
  private incoming = activity(byId('online'))
  private watchdog?: number
  private audio: GameAudio
  private module?: Promise<void>
  private stream?: MediaStream
  private source?: MediaStreamAudioSourceNode
  private capture?: AudioWorkletNode
  private generation = 0
  private pending = false
  private next = new Map<number, number>()
  private playing = new Map<AudioBufferSourceNode, number>()
  private send: (frame: ArrayBuffer) => boolean
  private notice: (text: string) => void

  constructor(audio: GameAudio, send: (frame: ArrayBuffer) => boolean, notice: (text: string) => void) {
    this.audio = audio
    this.send = send
    this.notice = notice
    this.button.onclick = () => void this.toggle()
    this.listen.onchange = () => {
      if (!this.listen.checked) this.silence()
    }
    window.addEventListener('keydown', (e) => {
      if (
        e.code === 'KeyV' &&
        !e.repeat &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !document.querySelector('dialog[open]')
      )
        void this.toggle()
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.disconnect()
    })
    window.addEventListener('pagehide', () => this.disconnect())
    window.addEventListener('blur', () => {
      if (this.stream) this.stop()
    })
  }
  connected() {
    this.button.disabled = false
  }
  disconnect() {
    this.button.disabled = true
    this.stop()
    this.silence()
  }
  silence() {
    for (const source of this.playing.keys()) source.stop()
    this.incoming(false)
    this.playing.clear()
    this.next.clear()
  }
  retainSpeakers(players: Player[], inside: Player['inside']) {
    if (!this.playing.size) return
    for (const [source, id] of this.playing) {
      if (players.some((p) => p.id === id && !p.offline && p.inside === inside)) continue
      source.stop()
      this.playing.delete(source)
      this.next.delete(id)
    }
    if (!this.playing.size) this.incoming(false)
  }
  private stop() {
    this.generation++
    window.clearTimeout(this.watchdog)
    this.outgoing(false)
    this.pending = false
    this.button.removeAttribute('aria-busy')
    this.button.setAttribute('aria-pressed', 'false')
    this.button.title = 'Включить микрофон (V)'
    this.source?.disconnect()
    this.capture?.port.close()
    this.capture?.disconnect()
    this.stream?.getTracks().forEach((track) => track.stop())
    this.source = undefined
    this.capture = undefined
    this.stream = undefined
  }
  private async toggle() {
    if (this.button.disabled || document.hidden) return
    if (this.stream || this.pending) {
      this.stop()
      return
    }
    const ctx = this.audio.context
    if (!navigator.mediaDevices?.getUserMedia || !ctx?.audioWorklet) {
      this.notice('Для микрофона нужны HTTPS и поддержка аудио в браузере')
      return
    }
    const generation = ++this.generation
    this.pending = true
    this.button.setAttribute('aria-busy', 'true')
    this.button.title = 'Отменить включение микрофона (V)'
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      })
      if (generation !== this.generation || document.hidden || !document.hasFocus()) {
        stream.getTracks().forEach((track) => track.stop())
        if (generation === this.generation) this.stop()
        return
      }
      this.stream = stream
      const monitor = () => {
        window.clearTimeout(this.watchdog)
        this.watchdog = window.setTimeout(() => {
          if (generation !== this.generation) return
          if (!this.capture && ctx.state === 'running') {
            this.stop()
            this.notice('Нет сигнала · нажмите микрофон ещё раз')
            return
          }
          // Digital silence or a system interruption can outlast the warning.
          // Keep the user's open, foreground microphone visibly cancellable.
          this.pending = true
          this.button.setAttribute('aria-busy', 'true')
          this.button.title = 'Нет звука · выключить микрофон (V)'
          this.notice('Микрофон открыт · ждём звук')
        }, 3000)
      }
      monitor()
      const track = stream.getAudioTracks()[0]
      track.onended = () => {
        if (this.stream === stream) this.stop()
      }
      this.module ??= ctx.audioWorklet
        .addModule(new URL('./capture.js?no-inline', import.meta.url))
        .catch((error) => {
          this.module = undefined
          throw error
        })
      await this.module
      if (generation !== this.generation) return
      this.capture = new AudioWorkletNode(ctx, 'speech-capture', {
        // Keep capture on the rendered graph. The processor leaves its output silent.
        outputChannelCount: [1],
        processorOptions: { rate: sampleRate, samples: frameSamples },
      })
      this.capture.port.onmessage = ({ data }) => {
        if (generation !== this.generation || document.hidden || track.muted || ctx.state !== 'running')
          return
        const samples = new Int16Array(data)
        if (!samples.some((sample) => sample !== 0) || !this.send(data)) return
        monitor()
        if (this.pending) {
          this.pending = false
          this.button.removeAttribute('aria-busy')
          this.button.setAttribute('aria-pressed', 'true')
          this.button.title = 'Выключить микрофон (V)'
          this.notice('Микрофон включён · слышно до 20 м')
        }
        if (samples.some((sample) => Math.abs(sample) > 160)) this.outgoing(true)
      }
      this.capture.onprocessorerror = () => {
        if (generation === this.generation) {
          this.stop()
          this.notice('Ошибка микрофона')
        }
      }
      this.source = ctx.createMediaStreamSource(stream)
      this.source.connect(this.capture)
      this.capture.connect(ctx.destination)
    } catch (error) {
      if (generation !== this.generation) return
      this.stop()
      this.notice(
        error instanceof DOMException && error.name === 'NotAllowedError'
          ? 'Нет доступа к микрофону'
          : 'Не удалось включить микрофон',
      )
    }
  }
  play(frame: ArrayBuffer) {
    const ctx = this.audio.context
    if (
      !ctx ||
      ctx.state !== 'running' ||
      document.hidden ||
      !this.listen.checked ||
      frame.byteLength !== frameBytes + headerBytes
    )
      return
    const header = new DataView(frame)
    const speaker = header.getUint32(0)
    const gain = header.getFloat32(4)
    const now = ctx.currentTime
    for (const [id, end] of this.next) if (end < now) this.next.delete(id)
    const start = this.next.get(speaker) ?? now + 0.06
    if (start > now + 0.24) return
    const samples = new Int16Array(frame, headerBytes)
    const buffer = ctx.createBuffer(1, frameSamples, sampleRate)
    const output = buffer.getChannelData(0)
    let peak = 0
    for (let i = 0; i < samples.length; i++) {
      // Lift quiet microphones before applying distance. Keep full scale bounded.
      const sample = samples[i] / 32768
      output[i] = (gain * (3 * sample)) / (1 + 2 * Math.abs(sample))
      peak = Math.max(peak, Math.abs(output[i]))
    }
    if (peak > 0.015) {
      this.incoming(true)
      this.audio.speech()
    }
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(ctx.destination)
    source.onended = () => this.playing.delete(source)
    this.playing.set(source, speaker)
    source.start(start)
    this.next.set(speaker, start + buffer.duration)
  }
}
