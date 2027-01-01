const screen = document.querySelector<HTMLDialogElement>('#loading')!
const entry = document.querySelector<HTMLDialogElement>('#entry')!
const dial = document.getElementById('dial')!
const stage = document.getElementById('loading-stage')!
const value = document.getElementById('percent')!
const retry = document.getElementById('retry')!
export type Progress = (percent: number, label: string) => Promise<void>

// A slow request can still finish. Offer a retry without discarding its progress.
let stallTimer: number
function watchProgress() {
  stallTimer = window.setTimeout(() => {
    stage.textContent = 'Загрузка затянулась…'
    retry.hidden = false
  }, 15_000)
}

function failed(message: string) {
  if (dial.hidden) return
  clearTimeout(stallTimer)
  entry.close()
  if (!screen.open) screen.showModal()
  dial.hidden = true
  stage.textContent = message
  retry.hidden = false
}

const progress: Progress = async (percent, label) => {
  if (dial.hidden) throw Error('Loading interrupted')
  clearTimeout(stallTimer)
  retry.hidden = true
  if (percent < 100) watchProgress()
  const n = Math.round(percent)
  dial.style.setProperty('--progress', n + '%')
  dial.setAttribute('aria-valuenow', String(n))
  value.textContent = String(n)
  if (stage.textContent !== label) stage.textContent = label
  // Present the updated dial before the next synchronous geometry or GPU pass.
  await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
  if (dial.hidden) throw Error('Loading interrupted')
}

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault()
  if (screen.open || entry.open) {
    failed('Восстанавливаем графику…')
    return
  }
  const status = document.getElementById('status')!
  status.hidden = false
  status.textContent = 'Восстанавливаем графику…'
})
canvas.addEventListener('webglcontextrestored', () => location.reload())
retry.onclick = () => location.reload()
watchProgress()
import('./main.ts')
  .then(({ start }) => start(progress))
  .catch((error) => {
    console.error(error)
    failed('Не удалось загрузить район. Проверьте соединение и поддержку WebGL 2.')
  })
