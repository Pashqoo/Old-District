import type { fleet } from '../../world/quarter.ts'

type Engine = (typeof fleet)[number]['model']
const motors = {
  audi: { firings: 40, body: 106, rasp: 0.18 },
  bmw: { firings: 60, body: 79, rasp: 0.14 },
  izh: { firings: 40, body: 201, rasp: 0.58 },
  vaz: { firings: 40, body: 125, rasp: 0.18 },
  zaz: { firings: 40, body: 168, rasp: 0.33 },
  uaz: { firings: 40, body: 96, rasp: 0.22 },
  zil: { firings: 80, body: 71, rasp: 0.25 },
  gazelle: { firings: 40, body: 107, rasp: 0.29 },
}
const rate = 22050
const noise = () => Math.random() * 2 - 1

// A four-stroke cycle at 1200 rpm. Each cylinder excites the exhaust and body resonances.
function engineBuffer(model: Engine) {
  const { firings, body, rasp } = motors[model]
  const data = new Float32Array(rate * 2)
  for (let pulse = 0; pulse < firings * 2; pulse++) {
    const start = Math.floor(((pulse + noise() * 0.026) * rate) / firings)
    const power = (pulse % 4 === 0 ? 1 : 0.76) + noise() * 0.1
    let rattle = 0
    for (let i = 0; i < rate * 0.062; i++) {
      const t = i / rate
      const phase = t * 2 * Math.PI
      const decay = Math.exp(-72 * t) * (1 - Math.exp(-1500 * t))
      rattle += 0.36 * (noise() - rattle)
      data[(start + i + data.length) % data.length] +=
        power *
        decay *
        (Math.sin(phase * body) * 0.43 +
          Math.sin(phase * (body * 2.7 + 16)) * 0.17 +
          Math.sin(phase * 56) * 0.48 +
          rattle * rasp)
    }
  }
  return data
}

function roadNoise() {
  const samples = new Float32Array(rate * 3)
  let soft = 0,
    low = 0
  for (let i = 0; i < samples.length; i++) {
    soft += 0.38 * (noise() - soft)
    low += 0.055 * (soft - low)
    samples[i] = (soft - low) * Math.min(1, i / 300, (samples.length - i) / 300)
  }
  return samples
}

function footfall(surface: 'hard' | 'wet' | 'snow') {
  const samples = new Float32Array(Math.floor(rate * 0.28))
  let low = 0
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate
    const impact = Math.exp(-47 * t) * (1 - Math.exp(-550 * t))
    const scuff = Math.exp(-38 * Math.abs(t - 0.085))
    const grit = noise()
    low += 0.25 * (grit - low)
    const texture =
      surface === 'snow' ? grit * 0.32 : surface === 'wet' ? grit * 0.13 + low * 0.62 : low * 0.34
    samples[i] =
      Math.sin(2 * Math.PI * t * (124 - 220 * t)) * impact * 0.47 +
      texture * (impact + scuff) * Math.min(1, t * 400)
  }
  return samples
}

function impacts(door: boolean) {
  const samples = new Float32Array(rate * (door ? 0.5 : 1.1))
  // A heavy panel followed by the latch, or three hammer blows on metal.
  const hits = door ? [0, 0.054] : [0, 0.29, 0.68]
  for (const [index, time] of hits.entries()) {
    const start = Math.floor(time * rate)
    const heavy = door && index === 0
    const pitch = heavy ? 92 : door ? 865 : 595 + index * 14
    const level = door && !heavy ? 0.32 : 1 - index * 0.09
    for (let i = start; i < samples.length; i++) {
      const t = (i - start) / rate
      const phase = 2 * Math.PI * pitch * t
      samples[i] +=
        level *
        Math.min(1, t * 900) *
        (noise() * 0.55 * Math.exp(-85 * t) +
          Math.sin(phase) * (heavy ? 0.62 : 0.32) * Math.exp(-17 * t) +
          Math.sin(phase * 2.57) * 0.22 * Math.exp(-32 * t))
    }
  }
  return samples
}

function bark() {
  const samples = new Float32Array(rate * 0.32)
  let phase = 0
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate
    const pitch = 151 + 195 * Math.exp(-19 * Math.abs(t - 0.045))
    phase += (2 * Math.PI * pitch * (1 + 0.16 * noise())) / rate
    const throat = Math.sin(phase + 1.4 * Math.sin(phase * 2)) + 0.52 * Math.sin(phase * 4)
    samples[i] =
      (throat * 0.44 + noise() * 0.13) * Math.min(1, t * 65) * Math.exp(-19 * Math.max(0, t - 0.062))
  }
  return samples
}

function horn() {
  const samples = new Float32Array(rate / 10)
  for (let i = 0; i < samples.length; i++) {
    const phase = (2 * Math.PI * i) / rate
    samples[i] =
      0.32 * (Math.sin(410 * phase) + Math.sin(510 * phase)) +
      0.13 * (Math.sin(820 * phase) + Math.sin(1530 * phase))
  }
  return samples
}

function gusts() {
  const data = new Float32Array(9 * rate)
  let mid = 0,
    low = 0
  for (let i = 0; i < data.length; i++) {
    mid += 0.1 * (noise() - mid)
    low += 0.025 * (mid - low)
    const phase = (i / data.length) * 2 * Math.PI
    data[i] =
      (mid - low) *
      0.16 *
      (0.6 - 0.27 * Math.cos(2 * phase) - 0.13 * Math.cos(3 * phase)) *
      Math.min(1, i / 300, (data.length - i) / 300)
  }
  return data
}

function burst() {
  const samples = new Float32Array(rate * 1.9)
  let rumble = 0
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate
    const grit = noise()
    rumble += 0.072 * (grit - rumble)
    samples[i] =
      Math.min(1, i / 50) *
      (grit * 0.54 * Math.exp(-20 * t) +
        rumble * 1.5 * Math.exp(-3.2 * t) +
        0.34 * Math.sin(2 * Math.PI * t * (84 - 20 * t)) * Math.exp(-8 * t))
  }
  for (let j = 0; j < 90; j++) {
    const start = Math.floor(rate * (0.24 + Math.random() * 1.14))
    for (let i = 0; i < 650; i++)
      samples[start + i] += 0.25 * noise() * Math.exp(-i / 97) * (1 - start / samples.length)
  }
  return samples
}

const samples = {
  burst: burst(),
  audi: engineBuffer('audi'),
  bmw: engineBuffer('bmw'),
  izh: engineBuffer('izh'),
  vaz: engineBuffer('vaz'),
  zaz: engineBuffer('zaz'),
  zil: engineBuffer('zil'),
  uaz: engineBuffer('uaz'),
  gazelle: engineBuffer('gazelle'),
  hammer: impacts(false),
  door: impacts(true),
  bark: bark(),
  horn: horn(),
  tires: roadNoise(),
  wind: gusts(),
  hard: footfall('hard'),
  wet: footfall('wet'),
  snow: footfall('snow'),
}
export type Effects = { rate: number; samples: typeof samples }
postMessage({ rate, samples }, { transfer: Object.values(samples).map((a) => a.buffer) })
