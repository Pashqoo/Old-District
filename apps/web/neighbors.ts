import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { football, grannies, locals, news } from '../../world/places.ts'
import { lookout, pavement, sidewalkHeight } from '../../world/quarter.ts'
import { kick, footballGame } from './football.ts'
import { paint } from './materials.ts'

type Local = (typeof locals)[number]
const coats = [0x79516a, 0x4e6962, 0x81583e, 0x384c69, 0x8d4335, 0x587644, 0x536475]
const scarves = [0xb57949, 0x9e4748, 0x527784, 0x91475c, 0x7a7642]
const ink = 0x28252a,
  cream = 0xefe5cb,
  leather = 0x67412c,
  steel = 0xa3a9a7

function joint(parent: THREE.Object3D, x: number, y: number, z: number) {
  const bone = new THREE.Object3D()
  bone.position.set(x, y, z)
  parent.add(bone)
  return bone
}

// Aim a bent arm at a prop in the person's local coordinates, keeping the wrist upright.
function arm(root: THREE.Object3D, side: number) {
  const shoulder = joint(root, side * 0.261, 0, 0)
  const elbow = joint(shoulder, 0, -0.31, 0)
  const hand = joint(elbow, 0, -0.33, 0)
  function reach(x: number, y: number, depth: number, tilt = 0) {
    const dx = shoulder.position.x - x,
      dz = depth + shoulder.position.z
    const drop = shoulder.position.y - y,
      forward = Math.hypot(dx, dz)
    const distance = Math.hypot(forward, drop)
    const bend = Math.acos(
      THREE.MathUtils.clamp((distance ** 2 - 0.31 ** 2 - 0.33 ** 2) / (2 * 0.31 * 0.33), -1, 1),
    )
    const swing =
      Math.atan2(forward, drop) - Math.atan2(0.33 * Math.sin(bend), 0.31 + 0.33 * Math.cos(bend))
    shoulder.rotation.set(swing, Math.atan2(dx, dz), 0, 'YXZ')
    elbow.rotation.x = bend
    hand.quaternion.copy(shoulder.quaternion).multiply(elbow.quaternion).invert()
    hand.rotateX(tilt)
  }
  return { shoulder, elbow, hand, reach }
}

function figure(p: Local, index: number) {
  const { role } = p
  const squat = role === 'squat',
    kid = role === 'football',
    windowSeat = role === 'lookout'
  const seated = role === 'domino',
    elder = role === 'elder',
    vendor = role === 'vendor'
  const chatting = elder && grannies.some((g) => g.x === p.x)
  const atm = elder && !chatting && p.yaw === Math.PI
  const press = vendor && p.x === news.x
  const tracksuit = index % 2 ? 0x202542 : 0x33262b
  const coat = squat
    ? tracksuit
    : role === 'sweep'
      ? 0xbb5c1a
      : kid
        ? p.yaw === 0
          ? 0xc43924
          : 0x2d679b
        : role === 'mail'
          ? 0x28588b
          : role === 'mechanic'
            ? 0x3a5363
            : coats[index % coats.length]
  const scarf = scarves[index % scarves.length]
  const trousers = squat ? tracksuit : index % 2 ? 0x393837 : 0x29394b
  const hair = elder ? 0xbcb4a6 : [0x483429, 0x302928, 0x866348, 0x69615a][index % 4]
  const skin = [0xd79d78, 0xe1ad8a, 0xc38d6f][index % 3]
  const ground = windowSeat ? 4.18 : pavement(p) ? sidewalkHeight : 0
  const hip = windowSeat ? 0.12 : squat ? 0.34 : seated ? 0.642 - ground + 0.1 : elder ? 0.81 : 0.88
  const root = new THREE.Object3D()
  root.position.set(p.x, ground, p.z)
  root.rotation.y = p.yaw
  if (kid) root.scale.setScalar(0.73)
  const body = joint(root, 0, hip, 0),
    head = joint(body, 0, 0.59, -0.015)
  const left = arm(root, -1),
    right = arm(root, 1)
  const arms = [left, right]
  const parts: { node: THREE.Object3D; tint: THREE.Color; detail: boolean }[] = []
  function box(
    parent: THREE.Object3D,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    roll = 0,
  ) {
    const node = joint(parent, x, y, z)
    node.scale.set(w, h, d)
    node.rotation.z = roll
    node.updateMatrix()
    node.matrixAutoUpdate = false
    parts.push({ node, tint: new THREE.Color(color), detail: Math.max(w, h, d) < 0.13 })
  }

  const leg = kid ? joint(root, 0.108, hip, 0) : undefined
  if (!vendor && !windowSeat) {
    for (const s of [-1, 1]) {
      const x = s * 0.108,
        knee = seated ? 0.39 : 0
      if (squat) {
        const thigh = joint(root, x, hip, 0)
        thigh.rotation.x = 1.89
        const shin = joint(thigh, 0, -0.41, 0)
        shin.rotation.x = -2.37
        for (const bone of [thigh, shin]) {
          box(bone, trousers, 0, -0.205, 0, 0.184, 0.49, 0.196)
          for (const d of [-0.035, 0, 0.035]) box(bone, cream, s * 0.093, -0.21, d, 0.012, 0.417, 0.015)
        }
        box(root, ink, x, 0.077, -0.266, 0.201, 0.13, 0.326)
        box(root, cream, x, 0.03, -0.266, 0.212, 0.045, 0.33)
        continue
      }
      if (leg && s === 1) {
        box(leg, trousers, 0, -0.39, 0, 0.176, 0.835, 0.188)
        box(leg, ink, 0, -0.805, -0.052, 0.18, 0.146, 0.298)
        continue
      }
      if (seated) box(root, trousers, x, hip, -0.18, 0.194, 0.2, 0.55)
      box(root, trousers, x, hip / 2 + 0.04, -knee, 0.176, hip - 0.025, 0.188)
      box(root, ink, x, 0.073, -knee - 0.052, 0.18, 0.146, 0.298)
    }
    if (elder) box(root, trousers, 0, 0.56, 0, 0.448, 0.55, 0.32)
  }
  box(body, coat, 0, 0.258, 0, elder ? 0.49 : 0.455, 0.64, 0.31)
  box(body, trousers, 0, 0.26, -0.156, 0.017, 0.53, 0.014)
  box(body, skin, 0, 0.575, 0, 0.155, 0.16, 0.16)
  box(head, skin, 0, 0.145, -0.015, 0.26, 0.307, 0.261)
  box(head, skin, 0, 0.125, -0.149, 0.049, 0.063, 0.043)
  box(head, hair, 0, 0.208, 0.061, 0.283, 0.242, 0.184)
  box(head, hair, 0, 0.278, 0, 0.29, 0.117, 0.287)
  for (const s of [-1, 1]) {
    box(head, ink, s * 0.055, 0.163, -0.146, 0.025, 0.021, 0.014)
    box(head, skin, s * 0.13, 0.14, 0.005, 0.043, 0.068, 0.049)
  }
  for (const { shoulder, elbow, hand } of arms) {
    box(shoulder, coat, 0, -0.122, 0, 0.157, 0.394, 0.177)
    box(elbow, coat, 0, -0.117, 0, 0.14, 0.327, 0.15)
    box(elbow, trousers, 0, -0.25, 0, 0.134, 0.06, 0.143)
    box(hand, role === 'mechanic' ? leather : skin, 0, 0, 0, 0.106, 0.116, 0.132)
  }

  if (squat) {
    box(head, ink, 0, 0.29, 0, 0.32, 0.171, 0.324)
    for (const [i, a] of arms.entries())
      for (const d of [-0.035, 0, 0.035]) {
        const side = i === 0 ? -1 : 1
        box(a.shoulder, cream, side * 0.08, -0.117, d, 0.013, 0.34, 0.014)
        box(a.elbow, cream, side * 0.07, -0.124, d, 0.013, 0.27, 0.014)
      }
  } else if (elder || vendor) {
    const fabric = vendor ? cream : scarf
    box(head, fabric, 0, 0.284, 0.007, 0.326, 0.151, 0.31)
    box(head, fabric, 0, 0.117, 0.114, 0.332, 0.32, 0.154)
    for (const s of [-1, 1]) box(head, fabric, s * 0.132, 0.144, -0.013, 0.058, 0.276, 0.19, -s * 0.19)
    box(body, fabric, 0, 0.519, -0.046, 0.378, 0.114, 0.286)
    if (elder) {
      box(left.hand, leather, 0, -0.115, 0, 0.05, 0.22, 0.04)
      box(left.hand, scarf, 0, -0.27, 0, 0.17, 0.27, 0.311)
      box(left.hand, leather, 0, -0.185, 0, 0.182, 0.08, 0.319)
    } else {
      box(body, press ? 0x467583 : 0xc58c48, 0, 0.245, -0.157, 0.349, 0.552, 0.04)
      box(body, cream, -0.085, 0.398, -0.184, 0.12, 0.061, 0.018)
    }
  } else if (role === 'mail' || role === 'mechanic' || index % 2 === 0) {
    const cap = role === 'mail' ? coat : trousers
    box(head, cap, 0, 0.311, 0, 0.322, 0.132, 0.314)
    box(head, cap, 0, 0.268, -0.163, 0.305, 0.032, 0.167)
  }
  if ((seated || role === 'friend') && index % 3 !== 0)
    box(head, hair, 0, 0.082, -0.141, 0.136, 0.039, 0.026)
  if (role === 'mail') {
    box(body, leather, -0.045, 0.264, -0.16, 0.059, 0.784, 0.059, -0.63)
    box(body, leather, -0.284, -0.046, 0.007, 0.172, 0.345, 0.39)
    box(body, 0x996347, -0.368, 0.024, 0.007, 0.04, 0.162, 0.4)
    box(body, cream, -0.393, -0.012, 0.007, 0.015, 0.06, 0.051)
    box(right.hand, cream, 0, 0.089, 0, 0.213, 0.141, 0.027)
    box(right.hand, coat, 0.073, 0.13, -0.015, 0.041, 0.037, 0.007)
  } else if (role === 'mechanic') {
    for (const s of [-1, 1]) {
      box(body, 0xd18a42, s * 0.143, 0.38, -0.148, 0.056, 0.35, 0.04)
      box(right.hand, steel, s * 0.04, 0.205, 0, 0.029, 0.085, 0.05, -s * 0.24)
    }
    box(right.hand, steel, 0, 0.043, 0, 0.039, 0.29, 0.045)
    box(right.hand, steel, 0, 0.168, 0, 0.088, 0.047, 0.049)
  } else if (role === 'rider') {
    box(body, scarf, 0, 0.532, 0, 0.391, 0.13, 0.34)
    box(body, scarf, 0.107, 0.379, -0.165, 0.108, 0.348, 0.047)
    if (index % 2) {
      box(left.hand, leather, 0, -0.089, 0, 0.033, 0.174, 0.145)
      box(left.hand, leather, 0, -0.264, 0, 0.154, 0.286, 0.416)
    } else {
      box(body, scarf, 0, 0.227, 0.209, 0.39, 0.469, 0.201)
      for (const s of [-1, 1]) box(body, leather, s * 0.156, 0.301, 0, 0.053, 0.527, 0.329)
    }
  } else if (role === 'friend' || (vendor && !press)) {
    box(right.hand, 0xd49032, 0, 0, -0.078, 0.114, 0.155, 0.114)
    box(right.hand, cream, 0, 0.082, -0.078, 0.122, 0.035, 0.122)
  } else if (press) {
    box(right.hand, cream, 0, -0.044, -0.054, 0.258, 0.032, 0.191)
    box(right.hand, 0xa13929, 0, -0.026, -0.116, 0.215, 0.005, 0.04)
  } else if (seated) {
    box(right.hand, cream, 0, -0.046, -0.049, 0.08, 0.034, 0.04)
    for (const s of [-1, 1]) box(right.hand, ink, s * 0.021, -0.027, -0.049, 0.011, 0.005, 0.012)
  }

  const broom = role === 'sweep' ? joint(root, 0, 1.3, -0.36) : undefined
  if (broom) {
    box(broom, 0x96643e, 0, -0.35, 0, 0.037, 1.46, 0.038)
    for (let i = -6; i <= 6; i++)
      box(broom, i % 2 ? 0x7d4924 : 0xb58845, i * 0.021, -1.125, 0, 0.036, 0.415, 0.116, i * 0.081)
    for (const y of [-0.99, -1.06]) box(broom, ink, 0, y, 0, 0.169, 0.021, 0.14)
    for (const y of [0.2, 0.4]) box(body, cream, 0, y, -0.161, 0.45, 0.057, 0.014)
  }
  if (role === 'guitar') {
    const guitar = joint(root, -0.112, 1.02, -0.342)
    guitar.rotation.z = 0.28
    const lacquer = 0xc37a34
    for (const [x, r] of [
      [-0.09, 0.205],
      [0.103, 0.16],
    ]) {
      for (let j = 0; j < 4; j++)
        box(guitar, lacquer, x, 0, 0, 1.54 * r, 1.54 * r, 0.133, (j * Math.PI) / 8)
    }
    box(guitar, ink, 0.383, 0, -0.04, 0.52, 0.064, 0.063)
    box(guitar, leather, 0.68, 0, -0.04, 0.142, 0.086, 0.06)
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        box(guitar, steel, 0.639 + i * 0.04, s * 0.054, -0.04, 0.02, 0.03, 0.023)
    for (let i = 0; i < 3; i++) box(guitar, ink, 0.043, 0, -0.069, 0.101, 0.101, 0.009, (i * Math.PI) / 6)
    box(guitar, leather, -0.166, 0, -0.074, 0.036, 0.146, 0.012)
    for (let i = -2; i <= 2; i++) box(guitar, cream, 0.243, i * 0.01, -0.083, 0.81, 0.004, 0.005)
  }

  const phase = index * 2.4
  function pose(time: number) {
    const t = time * (1 + (index % 5) * 0.037) + phase
    const breath = Math.sin(t * 2.1),
      glance = Math.sin(t * 0.81)
    const gesture = Math.max(0, Math.sin(t * 1.36)) ** 3
    // Each player gets a separate turn around the table.
    const play = seated ? Math.max(0, Math.cos(time * 0.73 - p.yaw)) ** 10 : 0
    const lean =
      (squat
        ? 0.51
        : windowSeat
          ? 0.31 + glance * 0.19
          : broom
            ? 0.19
            : seated
              ? 0.13 + play * 0.12
              : elder
                ? 0.1
                : 0.026) +
      0.012 * breath
    body.rotation.x = -lean
    body.position.y = hip + 0.005 * breath
    head.rotation.y = glance * (role === 'rider' ? 0.49 : seated ? 0.23 : 0.16)
    head.rotation.x = (seated || atm ? -0.24 : -0.03) + 0.04 * breath - 0.09 * gesture
    for (const a of arms) {
      a.shoulder.position.y = body.position.y + 0.49 * Math.cos(lean)
      a.shoulder.position.z = -0.49 * Math.sin(lean)
    }
    if (squat) {
      left.reach(-0.15, 0.51, 0.558)
      right.reach(0.212, 0.49 + gesture * 0.294, 0.53 - 0.084 * gesture)
    } else if (broom) {
      broom.rotation.z = 0.46 * Math.sin(t * 2.7)
      broom.position.y = 1.323 * Math.cos(broom.rotation.z)
      left.reach(-0.017, broom.position.y, 0.36)
      right.reach(
        0.025 + 0.38 * Math.sin(broom.rotation.z),
        broom.position.y - 0.38 * Math.cos(broom.rotation.z),
        0.36,
      )
    } else if (role === 'guitar') {
      right.reach(0.352 + 0.06 * glance, 1.143, 0.425)
      left.reach(-0.104, 1.022 + 0.109 * Math.sin(t * 8.9), 0.48)
    } else if (windowSeat) {
      left.reach(-0.246, 0.198, 0.294)
      right.reach(0.246, 0.198, 0.294)
      head.rotation.y = glance * 0.7
    } else if (leg) {
      const swing = kick(time, p.z > football.z)
      leg.rotation.x = swing
      left.reach(-0.361, 0.85, 0.164 + swing * 0.224)
      right.reach(0.361, 0.85, 0.164 - swing * 0.192)
    } else if (seated) {
      left.reach(-0.205, 0.937, 0.399)
      right.reach(
        0.171 - 0.09 * play,
        0.929 - 0.047 * play + 0.06 * Math.sin(play * Math.PI),
        0.389 + 0.267 * play,
      )
    } else if (vendor) {
      left.reach(-0.223, 1.152, 0.483)
      right.reach(0.163, 1.205 + 0.032 * breath, 0.357 + 0.204 * gesture)
    } else {
      left.reach(role === 'mail' ? -0.36 : -0.311, hip - 0.096, 0.103 + 0.027 * breath)
      if (atm) right.reach(0.07 * glance, 0.857 + 0.028 * breath, 0.318 + 0.052 * gesture)
      else if (chatting) right.reach(0.204, 0.955 + 0.328 * gesture, 0.239 + 0.108 * gesture)
      else if (role === 'friend') {
        const sip = THREE.MathUtils.smoothstep(Math.sin(t * 0.84), 0.55, 0.96)
        right.reach(0.22 - 0.16 * sip, 1.046 + 0.435 * sip, 0.429 - 0.202 * sip, 1.05 * sip)
        head.rotation.x += 0.122 * sip
      } else if (role === 'mail') right.reach(0.098, 1.096 + 0.113 * gesture, 0.36)
      else if (role === 'mechanic') right.reach(0.155, 1.032 + 0.1 * breath, 0.404, 0.54 * glance)
      else right.reach(0.261, hip - 0.092 + 0.027 * gesture, 0.144 + 0.04 * glance)
    }
    root.updateMatrixWorld()
  }
  const bounds = new THREE.Sphere(new THREE.Vector3(p.x, ground + 0.93, p.z), 1.19)
  return { parts, pose, bounds, root, windowSeat, vendor, near: false, far: false }
}

export function neighbors(parent: THREE.Group) {
  const people = [...locals, { ...lookout, role: 'lookout' }].map(figure)
  const play = footballGame(parent)
  const capacity = people.reduce((sum, p) => sum + p.parts.length, 0)
  const cloth = new THREE.MeshPhongMaterial({ shininess: 4 })
  const close = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 1, 0.21), cloth, capacity)
  const distant = new THREE.InstancedMesh(new THREE.BoxGeometry(), cloth, capacity)
  const shade = new THREE.CanvasTexture(
    paint(32, 32, (c) => {
      const fade = c.createRadialGradient(16, 16, 0, 16, 16, 16)
      fade.addColorStop(0, '#21191399')
      fade.addColorStop(1, '#21191300')
      c.fillStyle = fade
      c.fillRect(0, 0, 32, 32)
    }),
  )
  const shadows = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.15, 0.87).rotateX(-Math.PI / 2).translate(0, 0.026, 0),
    new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }),
    people.length,
  )
  for (const batch of [close, distant, shadows]) {
    batch.frustumCulled = false
    batch.receiveShadow = batch !== shadows
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    batch.count = 0
    parent.add(batch)
  }
  const view = new THREE.Frustum(),
    projection = new THREE.Matrix4()
  const color = new THREE.Color(),
    warm = new THREE.Color()
  let nextDistantPose = 0,
    lastLight = -1
  return (now: number, light: number, camera: THREE.Camera) => {
    play(now / 1000)
    camera.updateMatrixWorld()
    view.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    // Reuse even the GPU buffers between distant poses unless the visible set changes.
    let redrawDistant = now >= nextDistantPose || now < nextDistantPose - 160 || light !== lastLight
    for (const person of people) {
      const distance = view.intersectsSphere(person.bounds)
        ? camera.position.distanceToSquared(person.bounds.center)
        : Infinity
      person.near = distance < 19 ** 2
      const far = !person.near && distance < 52 ** 2
      if (far !== person.far) redrawDistant = true
      person.far = far
    }
    close.count = shadows.count = 0
    if (redrawDistant) {
      distant.count = 0
      nextDistantPose = now + 160
      lastLight = light
    }
    warm.setRGB(1 + 5 * light, 1 + 3 * light, 1 + 1.6 * light)
    for (const person of people) {
      if (!person.near && !(person.far && redrawDistant)) continue
      const batch = person.near ? close : distant
      person.pose(now / 1000)
      if (!person.vendor && !person.windowSeat && batch === close)
        shadows.setMatrixAt(shadows.count++, person.root.matrixWorld)
      for (const part of person.parts) {
        if (batch === distant && part.detail) continue
        color.copy(part.tint)
        if (person.vendor) color.multiply(warm)
        batch.setColorAt(batch.count, color)
        batch.setMatrixAt(batch.count++, part.node.matrixWorld)
      }
    }
    for (const batch of [close, distant, shadows]) {
      if (batch === distant && !redrawDistant) continue
      batch.visible = batch.count > 0
      if (!batch.visible) continue
      for (const attribute of [batch.instanceMatrix, batch.instanceColor]) {
        if (!attribute) continue
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, batch.count * attribute.itemSize)
        attribute.needsUpdate = true
      }
    }
  }
}
