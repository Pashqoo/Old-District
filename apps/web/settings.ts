import { byId } from './input.ts'
import { clockText } from './time.ts'
import { forecasts, type Sky, type SkyChange } from '../../packages/protocol/sky.ts'

export function skySettings(send: (change: SkyChange) => number) {
  const slider = byId('shift') as HTMLInputElement
  const reset = byId('realtime') as HTMLButtonElement
  const time = byId('local-time')
  const label = byId('offset')
  const choices = forecasts.map((id) => byId(id) as HTMLButtonElement)
  const state: Sky = { shift: 0, minute: 0, weather: 'sunny' }
  let editing = false
  let pendingShift = 0
  function displayTime(shift: number) {
    time.textContent = clockText((state.minute + shift - state.shift + 1440) % 1440)
    const offset = shift === 0 ? 'Без сдвига' : (shift > 0 ? '+' : '−') + clockText(Math.abs(shift))
    label.textContent = offset
    slider.setAttribute('aria-valuetext', offset)
  }
  function display() {
    if (!editing && !pendingShift) slider.value = String(state.shift)
    displayTime(slider.valueAsNumber)
    reset.disabled = slider.disabled || slider.valueAsNumber === 0
    choices.forEach((button) => button.setAttribute('aria-pressed', String(button.id === state.weather)))
  }
  function offline() {
    editing = false
    pendingShift = 0
    slider.disabled = true
    for (const choice of choices) choice.disabled = true
    display()
  }
  slider.oninput = () => {
    editing = true
    displayTime(slider.valueAsNumber)
  }
  function setTime(shift: number) {
    editing = false
    slider.value = String(shift)
    pendingShift = send({ kind: 'time', shift })
    display()
  }
  slider.onpointercancel = () => {
    editing = false
    display()
  }
  slider.onchange = () => setTime(slider.valueAsNumber)
  reset.onclick = () => setTime(0)
  choices.forEach(
    (button, i) => (button.onclick = () => send({ kind: 'weather', weather: forecasts[i] })),
  )
  offline()
  return {
    state,
    offline,
    sync(next: Sky, ack: number) {
      const confirmed = pendingShift > 0 && ack >= pendingShift
      if (confirmed) pendingShift = 0
      if (
        !confirmed &&
        !slider.disabled &&
        next.minute === state.minute &&
        next.shift === state.shift &&
        next.weather === state.weather
      )
        return
      Object.assign(state, next)
      slider.disabled = false
      for (const choice of choices) choice.disabled = false
      display()
    },
  }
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
