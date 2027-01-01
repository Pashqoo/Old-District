import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { spec } from '../../packages/sim/index.ts'
import type { Model } from '../../world/quarter.ts'
import { paint } from './materials.ts'

const plates = {
  izh: undefined,
  audi: 'М 080 ОМ',
  bmw: 'А 034 АА',
  bus: '07-75 МКА',
  vaz: '34-18 МКЛ',
  zaz: '25-49 МКЛ',
  zil: '76-41 МКП',
  uaz: '52-17 МКП',
  militia: '20-15 МКМ',
  ambulance: '03-72 МКМ',
  taxi: '72-05 МКТ',
  blue: '59-61 МКЛ',
}

export function registration(model: THREE.Group, id: Model) {
  const label = plates[id]
  const key = spec(id).model
  if (!label || key === 'izh') return
  const [front, back, height] = {
    audi: [-2.205, 2.124, 0.769],
    bmw: [-2.368, 2.38, 0.695],
    vaz: [-2.051, 2.002, 0.569],
    zaz: [-1.873, 1.854, 0.652],
    gazelle: [-2.757, 2.75, 0.486],
    zil: [-3.35, 2.747, 0.84],
    uaz: [-2.236, 2.11, 0.798],
  }[key]
  const map = new THREE.CanvasTexture(
    paint(384, 96, (c) => {
      c.fillStyle = '#191a19'
      c.fillRect(0, 0, 384, 96)
      c.strokeStyle = c.fillStyle = '#e2dfc9'
      c.lineWidth = 4
      c.strokeRect(5, 5, 374, 86)
      c.textAlign = 'center'
      c.font = 'bold 73px Arial'
      c.fillText(label, 192, 74, 346)
    }),
  )
  map.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.48 })
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.51, 0.127), material)
  plate.receiveShadow = true
  plate.position.set(id === 'uaz' || id === 'ambulance' ? -0.339 : 0, height, back)
  const nose = plate.clone()
  nose.position.set(
    0,
    id === 'audi' ? 0.487 : id === 'zil' ? 0.84 : spec(id).model === 'uaz' ? 0.555 : 0.432,
    front,
  )
  nose.rotation.y = Math.PI
  model.add(plate, nose)
}

// Follow the taper of the original 2101 body instead of scaling a straight strip.
export function chrome(model: THREE.Group, reflection: THREE.CubeTexture) {
  const parts: THREE.BufferGeometry[] = []
  function strip(x: number, y: number, z: number, w: number, h: number, d: number, angle = 0) {
    parts.push(new THREE.BoxGeometry(w, h, d).rotateY(angle).translate(x, y, z))
  }
  for (const s of [-1, 1]) {
    strip(s * 0.788, 0.635, -0.32, 0.014, 0.025, 1.27)
    strip(s * 0.77, 0.635, 0.8, 0.013, 0.025, 0.982, -s * 0.052)
    strip(s * 0.73, 0.635, 1.571, 0.012, 0.025, 0.578, -s * 0.079)
    strip(s * 0.761, 0.635, -1.384, 0.015, 0.025, 0.886, s * 0.057)
    for (const z of [-0.114, 0.793]) strip(s * (z < 0 ? 0.789 : 0.762), 0.761, z, 0.028, 0.023, 0.163)
    strip(s * 0.853, 0.92, -0.868, 0.185, 0.022, 0.028)
    strip(s * 0.939, 0.953, -0.867, 0.026, 0.097, 0.14, s * 0.92)
    strip(0, 0.424, 2.031 * s, 1.36, 0.063, 0.029)
    strip(0.713 * s, 0.424, -1.921, 0.039, 0.061, 0.205)
    strip(0.713 * s, 0.424, 1.924, 0.039, 0.061, 0.208)
  }
  const trim = new THREE.Mesh(
    mergeGeometries(parts),
    new THREE.MeshStandardMaterial({
      color: 0xbdb9ae,
      roughness: 0.29,
      metalness: 0.65,
      envMap: reflection,
    }),
  )
  trim.receiveShadow = true
  model.add(trim)
}
