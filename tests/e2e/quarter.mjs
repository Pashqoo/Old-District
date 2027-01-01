import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { fleet } from '../../world/quarter.ts'
import { chromium } from 'playwright-core'

const port = Number(process.env.TEST_PORT || 5184)
const url = 'http://127.0.0.1:' + port
mkdirSync('test-results', { recursive: true })
const server = spawn(
  process.execPath,
  [
    '--import',
    "data:text/javascript,Date.now=()=>Date.parse('2026-03-01T09:00:00Z')",
    'apps/server/main.ts',
  ],
  {
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'inherit'],
  },
)
const failures = []
let browser
async function tab(width, height, touch = false) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
  page.on('pageerror', (err) => failures.push(err.message))
  // Reproduce a live connection with a lost initial snapshot, and observe commands sent by the UI.
  await page.addInitScript((mobile) => {
    const probe = (window.probe = { opens: 0, actions: 0, forward: false, turn: false })
    probe.audio = 0
    probe.played = 0
    probe.recordings = 0
    const connect = window.AudioNode.prototype.connect
    window.AudioNode.prototype.connect = function (dest, ...args) {
      if (this instanceof window.GainNode && dest === this.context.destination) {
        probe.context = this.context
        const analyser = this.context.createAnalyser()
        connect.call(this, analyser)
        const samples = new window.Float32Array(analyser.fftSize)
        probe.peak = () => {
          analyser.getFloatTimeDomainData(samples)
          return samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
        }
      }
      return connect.call(this, dest, ...args)
    }
    const start = window.AudioBufferSourceNode.prototype.start
    window.AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop && this.buffer?.duration > 10) probe.recordings++
      if (
        this.buffer?.sampleRate === 16000 &&
        this.buffer.length === 640 &&
        this.buffer.getChannelData(0).some((v) => Math.abs(v) > 0.001)
      )
        probe.played++
      return start.apply(this, args)
    }
    window.WebSocket = class extends WebSocket {
      constructor(url) {
        super(url)
        probe.opens++
        const drop = mobile && !sessionStorage.getItem('district') && probe.opens === 1
        this.addEventListener('message', (e) => {
          if (typeof e.data !== 'string') {
            probe.audio++
            return
          }
          const message = JSON.parse(e.data)
          if (message.kind === 'snapshot') {
            probe.shift = message.sky.shift
            if (drop) e.stopImmediatePropagation()
            else probe.residents = message.world.players.filter((p) => p.bot).map((p) => p.id)
          }
        })
      }
      send(raw) {
        if (typeof raw !== 'string') return super.send(raw)
        const m = JSON.parse(raw)
        if (m.kind === 'action') probe.actions++
        if (m.kind === 'input') {
          probe.yaw = m.input.yaw
          probe.running ||= m.input.sprint && m.input.forward > 0.5
          probe.forward ||= m.input.forward > 0.5
          probe.turn ||= Math.abs(m.input.yaw) > 0.05
        }
        super.send(raw)
      }
    }
  }, touch)
  await page.addInitScript(() => {
    Date.now = () => Date.parse('2026-03-01T19:00:00Z')
  })
  let missingPavement = false
  if (touch) {
    await page.route('**/birds-*.mp3', (route) => route.abort('failed'))
    await page.route(
      '**/concrete_pavement_02*.webp',
      (route) => {
        missingPavement = true
        return route.abort('failed')
      },
      { times: 1 },
    )
  }
  // Hold a required model while the other assets finish. No player or editable form yet.
  const gate = Promise.withResolvers()
  await page.route(
    '**/vaz-*.glb',
    async (route) => {
      await gate.promise
      await route.continue()
    },
    { times: 1 },
  )
  await page.goto(url)
  try {
    await page.waitForFunction(() => Number(document.querySelector('#percent').textContent) > 10)
    const [percent, shown] = await page
      .locator('#dial')
      .evaluate((dial) => [
        Number(dial.getAttribute('aria-valuenow')),
        Number(dial.querySelector('#percent').textContent),
      ])
    assert.ok(percent > 10 && percent < 100)
    assert.equal(shown, percent)
    assert.ok(await page.locator('#nickname').isHidden())
    assert.equal(await page.evaluate(() => window.probe.opens), 0)
    await page.screenshot({ path: 'test-results/loading-' + width + '.png' })
  } finally {
    gate.resolve()
  }
  await page.locator('#entry[open]').waitFor()
  assert.ok(await page.locator('#loading').isHidden())
  assert.equal(await page.locator('#dial').getAttribute('aria-valuenow'), '100')
  await page.locator('#nickname').fill('   ')
  assert.ok(await page.locator('#join').isDisabled())
  await page.locator('#nickname').fill('𐐀'.repeat(18))
  assert.equal(await page.locator('#nickname').inputValue(), '𐐀'.repeat(18))
  assert.ok(await page.locator('#join').isEnabled())
  await page.locator('#nickname').fill('а'.repeat(19))
  assert.ok(await page.locator('#join').isDisabled())
  await page.locator('#nickname').fill(touch ? 'Саша' : 'Павел')
  if (touch) await page.locator('#join').tap()
  else await page.locator('#nickname').press('Enter')
  await page.locator('#online.live').waitFor()
  if (touch) assert.ok(missingPavement)
  return page
}
try {
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => {
      throw Error('Local server exited')
    }),
  ])
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    headless: true,
    args: ['--use-fake-device-for-media-stream'],
  })
  const failure = await browser.newPage()
  await failure.route('**/index-*.js', (route) => route.abort(), { times: 1 })
  await failure.route('**/vaz-*.glb', (route) => route.abort(), { times: 1 })
  await failure.goto(url)
  await failure.getByText('Не удалось скачать игру.').waitFor()
  assert.ok(await failure.locator('#dial').isHidden())
  await failure.locator('#retry').click()
  await failure.getByText(/Не удалось загрузить район/).waitFor()
  assert.ok(await failure.locator('#nickname').isHidden())
  assert.ok(await failure.locator('#dial').isHidden())
  await failure.addInitScript(() => {
    if (sessionStorage.getItem('lost')) return
    const observer = new window.MutationObserver(() => {
      if (document.querySelector('#percent')?.textContent !== '100') return
      observer.disconnect()
      sessionStorage.setItem('lost', '1')
      document
        .querySelector('#scene')
        .dispatchEvent(new window.Event('webglcontextlost', { cancelable: true }))
    })
    observer.observe(document, { subtree: true, childList: true })
  })
  await failure.locator('#retry').click()
  await failure.getByText('Восстанавливаем графику…').waitFor()
  assert.ok(await failure.locator('#nickname').isHidden())
  await failure.clock.install()
  const slow = Promise.withResolvers()
  await failure.route(
    '**/main-*.js',
    async (route) => {
      await slow.promise
      await route.continue()
    },
    { times: 1 },
  )
  const pending = failure.waitForRequest('**/main-*.js')
  await failure.locator('#retry').click()
  await pending
  try {
    await failure.clock.fastForward(16_000)
    await failure.getByText('Загрузка затянулась…').waitFor()
    assert.ok(await failure.locator('#retry').isVisible())
    assert.ok(await failure.locator('#dial').isVisible())
    assert.ok(await failure.locator('#nickname').isHidden())
  } finally {
    slow.resolve()
  }
  await failure.locator('#entry[open]').waitFor()
  assert.equal(await failure.locator('#retry').getAttribute('hidden'), '')
  await failure.close()
  const pc = await tab(1280, 760)
  const textures = await pc.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .filter((r) => r.name.endsWith('.webp'))
      .map((r) => [r.contentType, r.encodedBodySize]),
  )
  assert.equal(textures.length, 5)
  assert.ok(textures.every(([type, bytes]) => type === 'image/webp' && bytes > 0))
  const models = await pc.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .filter((r) => r.name.endsWith('.glb'))
      .map((r) => ({ name: r.name.split('/').at(-1).split('-')[0], size: r.encodedBodySize })),
  )
  assert.deepEqual(models.map((m) => m.name).sort(), [...new Set(fleet.map((c) => c.model))].sort())
  assert.ok(models.every(({ size }) => size > 0))
  const timing = await pc.evaluate(async () => {
    const delta = []
    let prev = performance.now()
    const ready = Math.round(prev)
    for (let i = 0; i < 60; i++) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      const now = performance.now()
      delta.push(now - prev)
      prev = now
    }
    return { readyMs: ready, p95Ms: Math.round(delta.sort((a, b) => a - b)[56]), frames: delta.length }
  })
  console.log('Chrome 1280x760, initial view', timing)
  await pc.screenshot({ path: 'test-results/courtyard.png' })
  await pc.getByRole('button', { name: 'Настройки', exact: true }).click()
  await pc.waitForFunction(() => window.probe.recordings === 3 && window.probe.peak?.() > 0.002)
  assert.equal(
    await pc.evaluate(
      () =>
        performance
          .getEntriesByType('resource')
          .filter((r) => r.contentType === 'audio/mpeg' && r.encodedBodySize > 0).length,
    ),
    3,
  )
  await pc.locator('#ambience').fill('0')
  await pc.waitForFunction(() => window.probe.peak() < 0.00001)
  await pc.locator('#ambience').fill('65')
  await pc.waitForFunction(() => window.probe.peak() > 0.002)
  assert.equal(await pc.locator('#local-time').textContent(), '12:00')
  await pc.locator('#third').click()
  assert.equal(await pc.locator('#third').getAttribute('aria-pressed'), 'true')
  await pc.keyboard.press('Escape')
  await pc.waitForTimeout(300)
  await pc.screenshot({ path: 'test-results/third-person.png' })
  await pc.locator('#options').click()
  await pc.locator('#shift').evaluate((slider) => {
    for (let i = 0; i < 2; i++) {
      slider.stepUp()
      slider.dispatchEvent(new window.Event('input'))
      slider.dispatchEvent(new window.Event('change'))
    }
    if (slider.value !== '60') throw Error('Consecutive time steps were lost')
    const reset = document.querySelector('#realtime')
    if (reset.disabled) throw Error('Pending shift cannot be reset')
    reset.click()
    if (slider.value !== '0') throw Error('Pending shift was not reset')
    slider.stepUp(2)
    slider.dispatchEvent(new window.Event('change'))
  })
  await pc.waitForFunction(() => window.probe.shift === 60)
  await pc.locator('#shift').fill('720')
  await pc.keyboard.press('e')
  assert.equal(await pc.evaluate(() => window.probe.actions), 0)
  await pc.getByText('00:00', { exact: true }).waitFor()
  for (const id of ['cloudy', 'rain', 'snow', 'sunny']) {
    await pc.locator('#' + id).click()
    await pc.locator('#' + id + '[aria-pressed=true]').waitFor()
  }
  await pc.keyboard.press('Escape')
  await pc.screenshot({ path: 'test-results/midnight.png' })
  const phone = await tab(844, 390, true)
  await phone.locator('#options').tap()
  assert.equal(await phone.locator('#local-time').textContent(), '00:00')
  await phone.locator('#third').tap()
  await phone.locator('#snow').tap()
  await phone.locator('#shift').fill('-180')
  await phone.getByText('09:00', { exact: true }).waitFor()
  await pc.waitForFunction(
    () =>
      document.querySelector('#local-time').textContent === '09:00' &&
      document.querySelector('#snow').getAttribute('aria-pressed') === 'true',
  )
  await phone.waitForFunction(() => window.probe.recordings === 2 && window.probe.peak?.() > 0.002)
  await phone.screenshot({ path: 'test-results/weather-phone.png' })
  await phone.locator('#ambience').fill('0')
  await phone.waitForFunction(() => window.probe.peak() < 0.00001)
  assert.equal(await phone.evaluate(() => window.probe.played), 0)
  await phone.locator('#close-settings').tap()
  await pc.getByText('В сети · 2').waitFor()
  await pc.waitForFunction(() => document.querySelectorAll('#names span').length === 2)
  assert.deepEqual((await pc.locator('#names span').allTextContents()).sort(), ['Павел', 'Саша'])
  assert.deepEqual((await phone.locator('#names span').allTextContents()).sort(), ['Павел', 'Саша'])
  await phone.locator('#online').tap()
  await phone.locator('#roster[open]').waitFor()
  assert.deepEqual((await phone.locator('#nicknames li').allTextContents()).sort(), ['Павел', 'Саша'])
  await phone.screenshot({ path: 'test-results/players-phone.png' })
  await phone.locator('#close-roster').tap()
  await pc.bringToFront()
  await pc.mouse.click(600, 300)
  await pc.waitForFunction(() => document.pointerLockElement === document.querySelector('#scene'), null, {
    timeout: 3500,
  })
  await pc.mouse.move(690, 300, { steps: 5 })
  await pc.waitForFunction(() => Math.abs(window.probe.yaw) > 0.1, null, { timeout: 3000 })
  await pc.mouse.move(600, 300, { steps: 5 })
  await pc.waitForFunction(() => Math.abs(window.probe.yaw) < 0.05, null, { timeout: 3000 })
  await pc.keyboard.press('Escape')
  await pc.waitForFunction(() => !document.pointerLockElement)
  await pc.locator('#online').click()
  assert.deepEqual((await pc.locator('#nicknames li').allTextContents()).sort(), ['Павел', 'Саша'])
  await pc.keyboard.press('Escape')
  await pc.context().grantPermissions(['microphone'], { origin: url })
  await pc.keyboard.press('v')
  await pc.locator('#mic[aria-pressed=true]').waitFor({ timeout: 12000 })
  await phone.waitForFunction(() => window.probe.played > 0, null, { timeout: 12000 })
  assert.equal(await pc.evaluate(() => window.probe.audio), 0)
  await pc.locator('#mic').click()
  await pc.locator('#mic[aria-pressed=false]').waitFor()
  await phone.waitForTimeout(200)
  const received = await phone.evaluate(() => window.probe.audio)
  await phone.waitForTimeout(300)
  assert.equal(await phone.evaluate(() => window.probe.audio), received)
  console.log('Nearby voice played, no echo, muted after', received, 'frames')
  // Reproduce an audio interruption as the mobile OS grants microphone access.
  await phone.context().grantPermissions(['microphone'], { origin: url })
  await phone.evaluate(() => {
    const media = window.navigator.mediaDevices
    const get = media.getUserMedia.bind(media)
    media.getUserMedia = async (constraints) => {
      const stream = await get(constraints)
      await window.probe.context.suspend()
      return stream
    }
    window.probe.played = 0
  })
  await phone.locator('#mic').tap()
  await phone.locator('#mic[aria-pressed=true]').waitFor({ timeout: 8000 })
  await pc.keyboard.press('v')
  await pc.locator('#mic[aria-pressed=true]').waitFor({ timeout: 8000 })
  for (const page of [phone, pc]) {
    await page.waitForFunction(
      () => window.probe.played > 0 && window.probe.context.state === 'running',
      null,
      { timeout: 8000 },
    )
    await page.locator('#mic.speaking').waitFor({ timeout: 8000 })
    await page.locator('#online.speaking').waitFor({ timeout: 8000 })
  }
  await phone.screenshot({ path: 'test-results/voice-phone.png' })
  await pc.screenshot({ path: 'test-results/voice-desktop.png' })
  await pc.keyboard.press('v')
  await phone.evaluate(async () => {
    const ctx = window.probe.context
    // Reject the first recovery and keep the interruption longer than the warning.
    const resume = ctx.resume.bind(ctx)
    ctx.resume = () => {
      ctx.resume = resume
      return new Promise((_, reject) => {
        window.probe.rejectResume = () => reject(new Error('Audio interrupted'))
      })
    }
    await ctx.suspend()
  })
  await phone.getByText('Микрофон открыт · ждём звук').waitFor({ timeout: 8000 })
  await pc.evaluate(() => {
    window.probe.played = 0
  })
  await phone.evaluate(() => window.probe.rejectResume())
  await phone.waitForFunction(() => window.probe.context.state === 'running')
  await pc.waitForFunction(() => window.probe.played > 0, null, { timeout: 8000 })
  await phone.locator('#mic').tap()
  await phone.locator('#mic[aria-pressed=false]').waitFor()
  console.log('Both clients played voice after mobile interruption')
  await phone.context().clearPermissions()
  await phone.context().grantPermissions([], { origin: url })
  await phone.locator('#mic').tap()
  await phone.getByText('Нет доступа к микрофону').waitFor({ timeout: 5000 })
  assert.equal(await phone.locator('#mic').getAttribute('aria-pressed'), 'false')
  const bots = await pc.evaluate(() => window.probe.residents)
  assert.equal(bots.length, 8)
  assert.deepEqual(await phone.evaluate(() => window.probe.residents), bots)
  const cdp = await phone.context().newCDPSession(phone)
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  await touch('touchStart', [
    { x: 84, y: 300, id: 1 },
    { x: 620, y: 180, id: 2 },
  ])
  await touch('touchMove', [
    { x: 84, y: 253, id: 1 },
    { x: 660, y: 190, id: 2 },
  ])
  await phone.waitForFunction(() => window.probe.forward && window.probe.turn)
  await touch('touchMove', [
    { x: 84, y: 300, id: 1 },
    { x: 620, y: 180, id: 2 },
  ])
  await touch('touchEnd', [])
  assert.equal(await phone.evaluate(() => window.probe.opens >= 2), true)
  await phone.screenshot({ path: 'test-results/phone.png' })
  await pc.keyboard.down('Shift')
  await pc.keyboard.down('w')
  await pc.waitForFunction(() => window.probe.running)
  await pc.keyboard.up('Shift')
  await pc.getByText('Сесть · ВАЗ').waitFor()
  await pc.keyboard.up('w')
  await pc.locator('#action').evaluate((el) => {
    el.click()
    el.click()
  })
  await pc.getByText('Выйти').waitFor()
  assert.equal(await pc.evaluate(() => window.probe.actions), 1)
  await pc.keyboard.down('w')
  await pc.waitForFunction(() => Number(document.querySelector('#speed b').textContent) >= 12)
  await pc.keyboard.up('w')
  await pc.keyboard.press('e')
  await pc.getByText('Сначала остановитесь', { exact: true }).waitFor()
  await pc.screenshot({ path: 'test-results/driving.png' })
  await pc.waitForFunction(() => Number(document.querySelector('#speed b').textContent) === 0)
  await pc.keyboard.press('e')
  await pc.getByText('Сесть · ВАЗ').waitFor()
  const stick = await phone.locator('#stick').boundingBox()
  await touch('touchStart', [{ x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 - 40, id: 1 }])
  await phone.waitForFunction(() => window.probe.running)
  await phone.getByText('Сесть · ЗАЗ').waitFor()
  await touch('touchEnd', [])
  await phone.locator('#action').tap()
  await phone.getByText('Выйти').waitFor()
  const pedal = await phone.locator('#gas').boundingBox()
  await touch('touchStart', [{ x: pedal.x + pedal.width / 2, y: pedal.y + pedal.height / 2, id: 1 }])
  await phone.waitForFunction(() => Number(document.querySelector('#speed b').textContent) >= 10)
  await touch('touchEnd', [])
  await phone.screenshot({ path: 'test-results/zaz.png' })
  const token = await phone.evaluate(() => sessionStorage.getItem('district'))
  await pc.locator('#online').click()
  await phone.reload()
  await pc.getByText('В сети · 1').waitFor()
  assert.deepEqual(await pc.locator('#nicknames li').allTextContents(), ['Павел'])
  await phone.locator('#entry[open]').waitFor()
  assert.equal(await phone.locator('#nickname').inputValue(), 'Саша')
  await phone.locator('#join').tap()
  await phone.getByText('В сети · 2').waitFor()
  await phone.getByText('Выйти').waitFor()
  assert.equal(await phone.evaluate(() => sessionStorage.getItem('district')), token)
  await pc.getByText('В сети · 2').waitFor()
  assert.deepEqual((await pc.locator('#nicknames li').allTextContents()).sort(), ['Павел', 'Саша'])
  await pc.keyboard.press('Escape')
  await phone.locator('#options').tap()
  assert.equal(await phone.locator('#ambience').inputValue(), '0')
  assert.equal(await phone.locator('#third').getAttribute('aria-pressed'), 'true')
  assert.equal(await phone.locator('#snow').getAttribute('aria-pressed'), 'true')
  assert.equal(await phone.locator('#local-time').textContent(), '09:00')
  await phone.locator('#realtime').tap()
  await phone.getByText('12:00', { exact: true }).waitFor()
  await pc.waitForFunction(() => document.querySelector('#local-time').textContent === '12:00')
  await phone.locator('#close-settings').tap()
  assert.deepEqual(failures, [])
  console.log('Two clients joined, touch input, drive, unsafe exit denied, stop, exit, session restored')
} finally {
  await browser?.close()
  server.kill()
}
