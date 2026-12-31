import { byId } from './input.ts'
import { clockText, districtMinutes, forecasts, readSettings } from './time.ts'

const key = 'district.sky.v1'
export function skySettings() {
  const slider = byId('shift') as HTMLInputElement
  const reset = byId('realtime') as HTMLButtonElement
  const time = byId('local-time')
  const label = byId('offset')
  const choices = forecasts.map((id) => byId(id))
  let stored = null
  try {
    stored = localStorage.getItem(key)
  } catch {
    /* Private browsing can disable storage. */
  }
  const state = readSettings(stored)
  function display() {
    const minutes = districtMinutes(Date.now(), state.shift)
    time.textContent = clockText(minutes)
    slider.value = String(state.shift)
    const offset =
      state.shift === 0 ? 'Без сдвига' : (state.shift > 0 ? '+' : '−') + clockText(Math.abs(state.shift))
    label.textContent = offset
    slider.setAttribute('aria-valuetext', offset)
    reset.disabled = state.shift === 0
    choices.forEach((button) => button.setAttribute('aria-pressed', String(button.id === state.weather)))
  }
  function save() {
    display()
    try {
      localStorage.setItem(key, JSON.stringify(state))
    } catch {
      /* Keep the tab's settings in memory. */
    }
  }
  slider.oninput = () => {
    state.shift = slider.valueAsNumber
    display()
  }
  slider.onchange = save
  reset.onclick = () => {
    state.shift = 0
    save()
  }
  choices.forEach(
    (button, i) =>
      (button.onclick = () => {
        state.weather = forecasts[i]
        save()
      }),
  )
  display()
  setInterval(() => {
    if ((byId('settings') as HTMLDialogElement).open)
      time.textContent = clockText(districtMinutes(Date.now(), state.shift))
  }, 1000)
  byId('options').addEventListener('click', display)
  return state
}

export function cameraSetting() {
  const key = 'district.camera.v1'
  let third = false
  try {
    third = localStorage.getItem(key) === 'third'
  } catch {
    /* Storage unavailable. */
  }
  const modes = [byId('first'), byId('third')]
  function display() {
    modes.forEach((button) =>
      button.setAttribute('aria-pressed', String((button.id === 'third') === third)),
    )
  }
  for (const button of modes)
    button.onclick = () => {
      third = button.id === 'third'
      display()
      try {
        localStorage.setItem(key, button.id)
      } catch {
        /* Keep the current view for this tab. */
      }
    }
  display()
  return () => third
}
