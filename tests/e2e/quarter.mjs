import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const port = Number(process.env.TEST_PORT || 5184)
const url = 'http://127.0.0.1:' + port
mkdirSync('test-results', { recursive: true })
const server = spawn(process.execPath, ['apps/server/main.ts'], {
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
  stdio: ['ignore', 'pipe', 'inherit'],
})
const failures = []
let browser
async function tab(width, height, touch = false) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
  page.on('pageerror', (err) => failures.push(err.message))
  // Reproduce a live connection with a lost initial snapshot, and observe commands sent by the UI.
  await page.addInitScript((mobile) => {
    const probe = (window.probe = { opens: 0, actions: 0, forward: false, turn: false })
    window.WebSocket = class extends WebSocket {
      constructor(url) {
        super(url)
        probe.opens++
        const drop = mobile && !sessionStorage.getItem('district') && probe.opens === 1
        this.addEventListener('message', (e) => {
          const message = JSON.parse(e.data)
          if (message.kind === 'snapshot') {
            if (drop) e.stopImmediatePropagation()
            else probe.residents = message.world.players.filter((p) => p.bot).map((p) => p.id)
          }
        })
      }
      send(raw) {
        const m = JSON.parse(raw)
        if (m.kind === 'action') probe.actions++
        if (m.kind === 'input') {
          probe.running ||= m.input.sprint && m.input.forward > 0.5
          probe.forward ||= m.input.forward > 0.5
          probe.turn ||= Math.abs(m.input.yaw) > 0.05
        }
        super.send(raw)
      }
    }
  }, touch)
  await page.addInitScript(() => {
    Date.now = () => Date.parse('2026-03-01T09:00:00Z')
  })
  let missingPavement = false
  if (touch) {
    await page.route(
      '**/concrete_pavement_02*.webp',
      (route) => {
        missingPavement = true
        return route.abort('failed')
      },
      { times: 1 },
    )
  }
  await page.goto(url)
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
  })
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
      .map((r) => r.encodedBodySize),
  )
  assert.equal(models.length, 4)
  assert.ok(models.every((size) => size > 0))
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
  assert.equal(await pc.locator('#local-time').textContent(), '12:00')
  await pc.locator('#third').click()
  assert.equal(await pc.locator('#third').getAttribute('aria-pressed'), 'true')
  await pc.keyboard.press('Escape')
  await pc.waitForTimeout(300)
  await pc.screenshot({ path: 'test-results/third-person.png' })
  await pc.locator('#options').click()
  await pc.locator('#shift').fill('720')
  await pc.keyboard.press('e')
  assert.equal(await pc.evaluate(() => window.probe.actions), 0)
  assert.equal(await pc.locator('#local-time').textContent(), '00:00')
  for (const id of ['cloudy', 'rain', 'snow', 'sunny']) {
    await pc.locator('#' + id).click()
    assert.equal(await pc.locator('.forecast [aria-pressed=true]').getAttribute('id'), id)
  }
  await pc.keyboard.press('Escape')
  await pc.screenshot({ path: 'test-results/midnight.png' })
  const phone = await tab(844, 390, true)
  await phone.locator('#options').tap()
  assert.equal(await phone.locator('#local-time').textContent(), '12:00')
  await phone.locator('#third').tap()
  await phone.locator('#snow').tap()
  await phone.locator('#shift').fill('-180')
  await phone.screenshot({ path: 'test-results/weather-phone.png' })
  await phone.locator('#close-settings').tap()
  await pc.getByText('В сети · 2').waitFor()
  const bots = await pc.evaluate(() => window.probe.residents)
  assert.equal(bots.length, 6)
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
  await phone.reload()
  await phone.getByText('В сети · 2').waitFor()
  await phone.getByText('Выйти').waitFor()
  assert.equal(await phone.evaluate(() => sessionStorage.getItem('district')), token)
  assert.equal(await pc.getByText('В сети · 2').isVisible(), true)
  await phone.locator('#options').tap()
  assert.equal(await phone.locator('#third').getAttribute('aria-pressed'), 'true')
  assert.equal(await phone.locator('#snow').getAttribute('aria-pressed'), 'true')
  assert.equal(await phone.locator('#local-time').textContent(), '09:00')
  await phone.locator('#realtime').tap()
  assert.equal(await phone.locator('#local-time').textContent(), '12:00')
  await phone.locator('#close-settings').tap()
  assert.deepEqual(failures, [])
  console.log('Two clients joined, touch input, drive, unsafe exit denied, stop, exit, session restored')
} finally {
  await browser?.close()
  server.kill()
}
