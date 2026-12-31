import * as THREE from 'three'
import { paint } from './materials.ts'

// Preserve the chrome, glass, grille and lights in the original VAZ texture atlas.
export function vazPaint(source: THREE.MeshStandardMaterial, id: 'vaz' | 'taxi' | 'militia') {
  const tones = { vaz: [137, 48, 35], taxi: [207, 153, 43], militia: [232, 172, 46] }
  const [red, green, blue] = tones[id]
  const material = source.clone()
  const original = source.map
  const image = original?.image
  if (
    !original ||
    !(
      image instanceof HTMLImageElement ||
      (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap)
    )
  ) {
    material.color.setRGB(red / 255, green / 255, blue / 255, THREE.SRGBColorSpace)
    return material
  }
  const { width, height } = image
  const body = paint(width, height, (c) => {
    c.drawImage(image, 0, 0)
    const coat = c.getImageData(0, 0, width, Math.floor(height * 0.8))
    const pixels = coat.data
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i],
        g = pixels[i + 1],
        b = pixels[i + 2]
      if (r <= b + 5 || g < b || r > g + 52) continue
      const value = 0.72 + r / 720
      pixels[i] = red * value
      pixels[i + 1] = green * value
      pixels[i + 2] = blue * value
    }
    c.putImageData(coat, 0, 0)
  })
  const map = new THREE.CanvasTexture(body)
  map.flipY = original.flipY
  map.colorSpace = original.colorSpace
  material.map = map
  material.roughness = 0.54
  material.metalness = 0.42
  return material
}

function lettering(text: string, color: string, fill: string) {
  return paint(1024, 128, (c) => {
    c.fillStyle = fill
    c.fillRect(0, 0, 1024, 128)
    c.fillStyle = color
    c.font = '900 100px Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(text, 512, 70, 962)
  })
}

export function markings(model: THREE.Group, id: 'militia' | 'ambulance') {
  const ambulance = id === 'ambulance'
  const white = '#fff7e2',
    red = '#b8201c',
    blue = '#104584'
  const stripe = ambulance ? lettering('СКОРАЯ ПОМОЩЬ', white, red) : lettering('МИЛИЦИЯ', white, blue)
  const stripeEnd = paint(16, 16, (c) => {
    c.fillStyle = blue
    c.fillRect(0, 0, 16, 16)
  })
  const call = paint(192, 128, (c) => {
    c.fillStyle = ambulance ? red : blue
    c.font = '900 119px Arial'
    c.textAlign = 'center'
    c.fillText(ambulance ? '03' : '02', 96, 107)
  })
  const cross = paint(160, 160, (c) => {
    c.fillStyle = white
    c.fillRect(0, 0, 160, 160)
    c.fillStyle = red
    c.fillRect(58, 14, 44, 132)
    c.fillRect(14, 58, 132, 44)
  })
  const textures = new Map<HTMLCanvasElement, THREE.MeshStandardMaterial>()
  function decal(
    image: HTMLCanvasElement,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw: number,
  ) {
    let material = textures.get(image)
    if (!material) {
      const map = new THREE.CanvasTexture(image)
      map.colorSpace = THREE.SRGBColorSpace
      map.anisotropy = 4
      material = new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, roughness: 0.65 })
      textures.set(image, material)
    }
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material)
    panel.position.set(x, y, z)
    panel.rotation.y = yaw
    panel.receiveShadow = true
    model.add(panel)
  }
  const trim = new THREE.MeshStandardMaterial({ color: 0x282e33 })
  function bar(x: number, y: number, z: number, w: number, h: number, d: number) {
    const mount = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), trim)
    mount.position.set(x, y, z)
    model.add(mount)
  }
  for (const s of [-1, 1]) {
    const yaw = (s * Math.PI) / 2
    if (ambulance) {
      decal(stripe, s * 0.977, 1.018, 0.376, 2.916, 0.207, yaw)
      decal(cross, s * 0.978, 1.6, 0.834, 0.403, 0.403, yaw)
      decal(call, s * 0.978, 1.6, -0.159, 0.46, 0.316, yaw)
      decal(cross, s * 0.379, 1.615, 2.111, 0.39, 0.39, 0)
    } else {
      decal(stripe, s * 0.79, 0.744, -0.083, 1.94, 0.155, yaw)
      for (const end of [-1, 1]) {
        decal(
          stripeEnd,
          s * (end < 0 ? 0.777 : 0.755),
          0.744,
          -0.083 + end * 1.31,
          0.685,
          0.155,
          yaw - s * end * 0.061,
        )
      }
      decal(call, s * 0.793, 0.58, -0.48, 0.251, 0.155, yaw)
    }
  }
  if (ambulance) {
    decal(cross, 0, 1.231, -2.18, 0.18, 0.18, Math.PI)
    decal(stripe, 0, 1.046, 2.112, 1.235, 0.163, 0)
    bar(0, 2.17, -1.16, 1.55, 0.084, 0.26)
    for (const s of [-1, 1]) bar(s * 0.59, 2.1, -1.16, 0.09, 0.12, 0.19)
  } else {
    decal(stripe, 0, 0.645, 2.02, 0.683, 0.109, 0)
    bar(0, 1.412, 0, 1.23, 0.069, 0.21)
    for (const s of [-1, 1]) bar(0.44 * s, 1.35, 0, 0.079, 0.13, 0.175)
  }
}
