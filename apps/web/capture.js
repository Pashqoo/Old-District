/* global AudioWorkletProcessor, registerProcessor, sampleRate */
// Average native input samples into fixed-rate mono frames on the audio thread.
class SpeechCapture extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super()
    this.rate = processorOptions.rate
    this.frame = new Int16Array(processorOptions.samples)
    this.index = this.phase = this.sum = this.count = 0
  }
  process(inputs) {
    const input = inputs[0][0]
    if (!input) return true
    for (let i = 0; i < input.length; i++) {
      this.sum += input[i]
      this.count++
      this.phase += this.rate
      if (this.phase < sampleRate) continue
      this.phase -= sampleRate
      this.frame[this.index++] = 32767 * Math.max(-1, Math.min(1, this.sum / this.count))
      this.sum = this.count = 0
      if (this.index === this.frame.length) {
        this.port.postMessage(this.frame.buffer)
        this.index = 0
      }
    }
    return true
  }
}
registerProcessor('speech-capture', SpeechCapture)
