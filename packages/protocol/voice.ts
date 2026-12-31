// One 40 ms frame of mono signed 16-bit PCM. The server prefixes speaker id and gain.
export const sampleRate = 16000
export const frameSamples = 640
export const frameBytes = frameSamples * 2
export const headerBytes = 8
export const hearingRange = 20
