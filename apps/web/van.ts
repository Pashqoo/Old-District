import * as THREE from 'three'

import { paint, random } from './materials.ts'

// Dust below the belt line and fine scratches in the paint are shared by both vans.
let patina: THREE.CanvasTexture | undefined
function finishTexture() {
  const rand = random(452)
  const texture = new THREE.CanvasTexture(
    paint(1024, 768, (c) => {
      c.fillStyle = '#fff'
      c.fillRect(0, 0, 1024, 768)
      for (let i = 0; i < 2400; i++) {
        const x = rand() * 1024,
          y = 675 - rand() ** 2 * 336,
          r = rand() ** 3 * 65 + 1
        const spot = c.createRadialGradient(x, y, 0, x, y, r)
        spot.addColorStop(0, '#57381510')
        spot.addColorStop(1, '#57381500')
        c.fillStyle = spot
        c.fillRect(x - r, y - r, 2 * r, 2 * r)
      }
      for (let i = 0; i < 33000; i++) {
        c.fillStyle = rand() < 0.8 ? '#4c332928' : '#78594145'
        c.fillRect(rand() * 1024, 659 - rand() ** 3 * 471, 1 + rand() * 2, 1 + rand() ** 5 * 8)
      }
    }),
  )
  texture.flipY = false
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

// Clones share their GLB materials. Only the medical van has frosted glass.
export function vanFinish(source: THREE.MeshStandardMaterial, ambulance: boolean) {
  if (source.name === 'Blind' && !ambulance) {
    const glass = source.clone()
    glass.color.set(0x608191)
    glass.metalness = 0.18
    glass.transparent = true
    glass.opacity = 0.38
    glass.roughness = 0.105
    return glass
  }
  if (source.name === 'Roof' || source.name === 'Enamel') {
    const paint = source.clone()
    paint.map = patina ??= finishTexture()
    if (ambulance) paint.color.set(0xe4ddca)
    return paint
  }
  return source
}
