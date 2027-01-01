import { smoking } from './smoking.ts'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { pavement, sidewalkHeight } from '../../world/quarter.ts'
import { paint } from './materials.ts'
import { wrap } from './input.ts'
import type { Player } from '../../packages/sim/index.ts'

const jackets = [0x336480, 0x964432, 0x617344, 0x9b743a, 0x455077, 0x42746b, 0x6f465f]
const cloth = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 4 })
const shopCloth = cloth.clone()
const templates = new Map<number, THREE.Group>()

const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(1.16, 0.86),
  new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: new THREE.CanvasTexture(
      paint(64, 64, (c) => {
        const fade = c.createRadialGradient(32, 32, 1, 32, 32, 32)
        fade.addColorStop(0, '#1c130fa6')
        fade.addColorStop(1, '#1c130f00')
        c.fillStyle = fade
        c.fillRect(0, 0, 64, 64)
      }),
    ),
  }),
)
shadow.rotation.x = -Math.PI / 2
shadow.name = 'shadow'

function figure(style: number) {
  const root = new THREE.Group()
  const jacket = jackets[style],
    denim = style % 2 ? 0x383435 : 0x283b52,
    boots = 0x302b29,
    skin = 0xd89c75
  let pieces: THREE.BufferGeometry[] = []
  function part(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: number,
    r = 0.03,
  ) {
    const g = new RoundedBoxGeometry(w, h, d, 1, r)
    g.translate(x, y, z)
    const color = new THREE.Color(tint)
    const colors = new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, color.r, color.g, color.b)
    g.setAttribute('color', colors)
    pieces.push(g)
  }
  function joint(parent: THREE.Object3D, name: string, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(mergeGeometries(pieces), cloth)
    pieces = []
    mesh.position.set(x, y, z)
    mesh.name = name
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  part(0, 1.139, 0, 0.465, 0.619, 0.3, jacket, 0.092)
  part(0, 0.866, 0, 0.431, 0.105, 0.29, denim)
  part(0, 1.406, 0, 0.338, 0.128, 0.319, jacket, 0.052)
  part(0, 1.13, -0.151, 0.015, 0.52, 0.014, 0x21242a)
  part(0, 1.48, 0, 0.16, 0.19, 0.155, skin)
  part(0, 1.614, -0.018, 0.255, 0.307, 0.259, skin, 0.08)
  part(0, 1.59, -0.154, 0.053, 0.066, 0.044, skin)
  part(0, 1.68, 0.04, 0.28, 0.238, 0.2, boots, 0.058)
  part(0, 1.75, 0, 0.291, 0.133, 0.289, boots, 0.059)
  if (style % 2 === 0) {
    part(0, 1.786, -0.008, 0.315, 0.135, 0.316, denim, 0.063)
    part(0, 1.741, -0.153, 0.304, 0.033, 0.183, denim)
  }
  for (const s of [-1, 1]) {
    part(0.058 * s, 1.637, -0.146, 0.024, 0.021, 0.012, boots)
    part(0.127 * s, 1.61, 0.003, 0.048, 0.077, 0.055, skin)
    part(0.122 * s, 1.018, -0.146, 0.154, 0.07, 0.023, jacket)
  }
  if (style === 0 || style === 3) {
    for (const s of [-1, 1]) part(0.16 * s, 1.245, 0, 0.058, 0.425, 0.316, 0x392f2a)
    part(0, 1.164, 0.185, 0.365, 0.442, 0.17, 0x6b4932, 0.06)
    part(0, 1.27, 0.271, 0.354, 0.164, 0.043, 0x996c49)
    for (const s of [-1, 1]) part(0.11 * s, 1.19, 0.3, 0.04, 0.111, 0.022, 0x392f2a)
  }
  joint(root, 'body', 0, 0, 0)
  for (const side of [-1, 1]) {
    part(0, -0.185, 0, 0.189, 0.465, 0.219, denim, 0.06)
    const hip = joint(root, 'hip' + side, 0.108 * side, 0.882, 0)
    part(0, -0.184, 0, 0.16, 0.414, 0.178, denim, 0.045)
    part(0, -0.36, -0.045, 0.178, 0.14, 0.29, boots)
    part(0, -0.421, -0.045, 0.18, 0.04, 0.29, 0x191b1d)
    joint(hip, 'knee' + side, 0, -0.441, 0)
    part(0, -0.116, 0, 0.153, 0.379, 0.185, jacket, 0.073)
    const arm = joint(root, 'arm' + side, 0.266 * side, 1.376, 0)
    part(0, -0.125, 0, 0.133, 0.293, 0.154, jacket, 0.048)
    part(0, -0.279, 0, 0.131, 0.066, 0.134, denim)
    part(0, -0.364, 0, 0.099, 0.156, 0.12, skin, 0.047)
    joint(arm, 'elbow' + side, 0, -0.269, 0)
  }
  root.add(shadow.clone())
  return root
}

export function resident(p: Player, local: boolean) {
  const style = local ? 0 : 1 + (Math.abs(p.id) % (jackets.length - 1))
  if (!templates.has(style)) templates.set(style, figure(style))
  const model = templates.get(style)!.clone()
  const limbs = [-1, 1].map((s) => ({
    s,
    hip: model.getObjectByName('hip' + s)!,
    knee: model.getObjectByName('knee' + s)!,
    arm: model.getObjectByName('arm' + s)!,
    elbow: model.getObjectByName('elbow' + s)!,
  }))
  const smoke = p.bot === 'smoke' ? smoking(model, p.id, p.yaw > 0 ? -1 : 1) : undefined
  if (smoke)
    model.traverse((part) => {
      if (part instanceof THREE.Mesh && part.material === cloth) part.material = shopCloth
    })
  const body = model.getObjectByName('body')!
  const contact = model.getObjectByName('shadow')!
  model.position.set(p.x, 0, p.z)
  model.rotation.y = p.yaw
  let phase = 0,
    pace = 0,
    last = performance.now()
  function move(p: Player, now: number, light: number) {
    contact.visible = p.seat !== 'izh'
    if (p.seat === 'izh') {
      const side = p.passenger ? 0.29 : -0.417,
        back = p.passenger ? 0.29 : 0.18
      model.position.set(
        p.x + Math.cos(p.yaw) * side + Math.sin(p.yaw) * back,
        (pavement(p) ? sidewalkHeight : 0) - (p.passenger ? 0.41 : 0.056),
        p.z - Math.sin(p.yaw) * side + Math.cos(p.yaw) * back,
      )
      model.rotation.y = p.yaw
      body.rotation.y = 0
      for (const { hip, knee, arm, elbow } of limbs) {
        hip.rotation.x = p.passenger ? 1.52 : 1.04
        knee.rotation.x = p.passenger ? -0.91 : -1.52
        arm.rotation.x = p.passenger ? 0.34 : 0.58
        elbow.rotation.x = p.passenger ? 1.15 : 0.87
      }
      last = now
      return
    }
    const dt = Math.max(0.001, (now - last) / 1000)
    last = now
    const dx = p.x - model.position.x,
      dz = p.z - model.position.z
    const ds = Math.hypot(dx, dz)
    const speed = ds < 1 ? ds / dt : 0
    pace += (speed - pace) * (1 - Math.exp(-dt * 14))
    const stride = Math.min(1, pace / 1.5),
      run = Math.min(1, Math.max(0, (pace - 3.6) / 2.8))
    if (ds < 1) phase += ds * (3.45 - run * 1.1)
    const heading = speed > 0.18 ? Math.atan2(-dx, -dz) : pace > 0.25 ? model.rotation.y : p.yaw
    model.rotation.y += wrap(heading - model.rotation.y) * (1 - Math.exp(-dt * 16))
    const bob = stride * (0.017 + 0.034 * run) * Math.cos(2 * phase)
    model.position.set(p.x, (pavement(p) ? sidewalkHeight : 0) + bob, p.z)
    contact.position.y = 0.016 - bob
    body.rotation.y = 0.095 * stride * Math.sin(phase)
    for (const { s, hip, knee, arm, elbow } of limbs) {
      const swing = s * stride * Math.sin(phase)
      hip.rotation.x = (0.48 + run * 0.26) * swing + 0.13 * stride
      knee.rotation.x = -stride * (0.15 + (0.46 + 0.5 * run) * Math.max(0, s * Math.cos(phase)))
      arm.rotation.x = -swing * (0.43 + 0.32 * run) - run * 0.32
      elbow.rotation.x = 0.16 + run * 0.95
    }
    if (p.bench !== undefined) {
      model.position.y = sidewalkHeight - 0.27
      contact.position.y = 0.29
      for (const { hip, knee, arm, elbow } of limbs) {
        hip.rotation.x = 1.48
        knee.rotation.x = -1.52
        arm.rotation.x = 0.22
        elbow.rotation.x = 1.03
      }
    }
    if (smoke) {
      // Warm spill from the shop canopy, without a dynamic light per fixture.
      shopCloth.color.setRGB(1 + light * 6, 1 + light * 3.6, 1 + light * 1.6)
      smoke(now)
    }
  }
  return { model, move }
}
