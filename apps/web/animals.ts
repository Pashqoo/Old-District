import * as THREE from 'three'
import { carBox, distance, overlaps, spec, tickHz, type World } from '../../packages/sim/index.ts'
import { dogWalks, flock } from '../../world/places.ts'
import {
  benches,
  blocks,
  garages,
  lawns,
  obstacles,
  sidewalkHeight,
  type Point,
} from '../../world/quarter.ts'
import { wrap } from './input.ts'

const dark = 0x29252a,
  cream = 0xf3dfbb
const sides = [-1, 1]

function joint(parent: THREE.Object3D, x = 0, y = 0, z = 0) {
  const node = new THREE.Object3D()
  node.position.set(x, y, z)
  parent.add(node)
  return node
}

// Keep the articulated skeletons off the scene graph. Only the three batches are rendered.
function models(parent: THREE.Group) {
  const root = new THREE.Group()
  function batch(geometry: THREE.BufferGeometry, material: THREE.Material) {
    const parts: THREE.Object3D[] = [],
      colors: number[] = []
    function part(
      base: THREE.Object3D,
      color: number,
      x: number,
      y: number,
      z: number,
      rx: number,
      ry: number,
      rz: number,
      pitch = 0,
      roll = 0,
    ) {
      const node = joint(base, x, y, z)
      node.scale.set(rx, ry, rz)
      node.rotation.set(pitch, 0, roll)
      node.updateMatrix()
      node.matrixAutoUpdate = false
      parts.push(node)
      colors.push(color)
    }
    function mount() {
      const mesh = new THREE.InstancedMesh(geometry, material, parts.length)
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.frustumCulled = false
      mesh.receiveShadow = !material.transparent
      colors.forEach((color, i) => mesh.setColorAt(i, new THREE.Color(color)))
      parent.add(mesh)
      return () => {
        for (let i = 0; i < parts.length; i++) mesh.setMatrixAt(i, parts[i].matrixWorld)
        mesh.instanceMatrix.needsUpdate = true
      }
    }
    return { part, mount }
  }
  const coat = new THREE.MeshLambertMaterial()
  const oval = batch(new THREE.SphereGeometry(1, 8, 6), coat)
  const tip = batch(new THREE.ConeGeometry(1, 2, 6), coat)
  const disk = new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2)
  const fade = new THREE.BufferAttribute(new Float32Array(disk.attributes.position.count * 4), 4)
  for (let i = 0; i < fade.count; i++) fade.setXYZW(i, 1, 1, 1, i === 0 ? 0.62 : 0)
  disk.setAttribute('color', fade)
  const shade = batch(
    disk,
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
  )
  function shadow(base: THREE.Object3D, width: number, length: number) {
    shade.part(base, 0x231c18, 0, 0.006, 0, width, 1, length)
  }
  function mount() {
    const draw = [oval.mount(), tip.mount(), shade.mount()]
    return () => {
      root.updateMatrixWorld()
      for (const update of draw) update()
    }
  }
  return { root, oval: oval.part, tip: tip.part, shadow, mount }
}
type Models = ReturnType<typeof models>

function cat({ root, oval, tip, shadow }: Models, bench: Point, side: number) {
  const fur = side > 0 ? 0xc87a39 : 0x838184,
    stripe = side > 0 ? 0x874422 : 0x484447
  const body = joint(root, bench.x + 0.01, 0.654, bench.z + side * 0.73)
  body.rotation.y = side > 0 ? -0.41 : Math.PI + 0.41
  shadow(body, 0.18, 0.27)
  const back = joint(body)
  oval(back, fur, 0, 0.099, 0.026, 0.123, 0.105, 0.202)
  for (const z of [-0.019, 0.04, 0.099]) oval(back, stripe, 0, 0.122, z, 0.12, 0.082, 0.016)
  const head = joint(body, 0, 0.129, -0.14)
  oval(head, fur, 0, 0, 0, 0.096, 0.082, 0.08)
  for (const s of sides) {
    oval(body, cream, s * 0.045, 0.027, -0.149, 0.038, 0.026, 0.077)
    tip(head, stripe, s * 0.058, 0.076, 0.005, 0.041, 0.055, 0.029, 0, -s * 0.22)
    oval(head, cream, s * 0.023, -0.028, -0.066, 0.034, 0.029, 0.023)
    oval(head, dark, s * 0.041, 0.005, -0.073, 0.019, 0.004, 0.005, 0, s * 0.13)
  }
  oval(head, 0x854d48, 0, -0.014, -0.09, 0.013, 0.008, 0.009)
  const tail = joint(body, side * 0.067, 0.042, 0.154)
  oval(tail, stripe, side * 0.049, 0, -0.086, 0.033, 0.032, 0.148)
  oval(tail, cream, side * 0.046, 0, -0.219, 0.029, 0.028, 0.055)
  return (t: number) => {
    back.scale.y = 1 + 0.025 * Math.sin(2.7 * t + side)
    tail.rotation.y = side * (0.04 + 0.21 * Math.max(0, Math.sin(0.83 * t + side)) ** 8)
  }
}

function dog({ root, oval, tip, shadow }: Models, home: Point, index: number) {
  // Fit the entire ellipse between the walls, trees and lamp posts, including nose and tail.
  const radius = 2.1,
    clearance = 0.73
  let near = home.z - 1.65,
    far = home.z + 1.05
  for (const o of obstacles) {
    if (Math.abs(o.x - home.x) > radius + clearance + o.w / 2) continue
    if (o.z < home.z) near = Math.max(near, o.z + o.d / 2 + clearance)
    else far = Math.min(far, o.z - o.d / 2 - clearance)
  }
  const depth = (far - near) / 2
  const fur = index ? 0x51413b : 0xb2723c,
    saddle = index ? 0x292528 : 0x694127
  const base = joint(root),
    body = joint(base)
  shadow(base, 0.31, 0.59)
  oval(body, fur, 0, 0.395, 0, 0.137, 0.158, 0.362)
  oval(body, saddle, 0, 0.463, 0.041, 0.135, 0.102, 0.271)
  oval(body, cream, 0, 0.427, -0.242, 0.135, 0.18, 0.128, -0.35)
  const head = joint(body, 0, 0.48, -0.25)
  oval(head, fur, 0, 0.063, -0.047, 0.116, 0.168, 0.118, -0.58)
  oval(head, fur, 0, 0.145, -0.122, 0.128, 0.13, 0.142)
  oval(head, cream, 0, 0.106, -0.244, 0.079, 0.062, 0.112)
  oval(head, dark, 0, 0.131, -0.341, 0.045, 0.034, 0.032)
  for (const s of sides) {
    tip(head, saddle, s * 0.083, 0.263, -0.092, 0.064, 0.099, 0.05, 0.22, -s * 0.24)
    oval(head, dark, s * 0.069, 0.173, -0.239, 0.017, 0.018, 0.015)
    oval(head, cream, s * 0.075, 0.205, -0.213, 0.025, 0.012, 0.015)
  }
  const tail = joint(body, 0, 0.438, 0.279)
  oval(tail, saddle, 0, 0.05, 0.128, 0.039, 0.046, 0.161, -0.39)
  oval(tail, cream, 0, 0.147, 0.273, 0.034, 0.038, 0.099, -0.98)
  const legs = sides.flatMap((s) =>
    sides.map((end) => {
      const hip = joint(base, s * 0.094, 0.39, end * 0.218)
      oval(hip, fur, 0, -0.08, -0.015, 0.062, 0.143, 0.074, 0.18)
      oval(hip, fur, 0, -0.24, -0.009, 0.036, 0.122, 0.037, -0.17)
      oval(hip, cream, 0, -0.357, -0.017, 0.044, 0.035, 0.069)
      return { hip, diagonal: s * end }
    }),
  )
  // Wait at a parked vehicle and ease back onto the shared schedule once the path clears.
  let previous = -Infinity,
    walking = 0
  const next = { x: 0, z: 0, w: 1.32, d: 1.32 }
  return (t: number, world: World) => {
    const dt = t - previous
    previous = t
    const reset = dt < 0 || dt > 0.5
    const sample = reset ? t : Math.min(t, walking + dt * 1.25)
    const cycle = sample * (0.46 + index * 0.053) + index * 2.7
    const phase = cycle - 0.88 * Math.sin(cycle)
    const x = Math.sin(phase),
      z = Math.cos(phase)
    next.x = home.x + radius * x
    next.z = near + depth * (1 + z)
    const stopped =
      !reset &&
      world.cars.some(
        (car) =>
          Math.abs(car.x - next.x) < 5 && Math.abs(car.z - next.z) < 5 && overlaps(next, carBox(car)),
      )
    const pace = stopped
      ? 0
      : Math.min(1, (1 - 0.88 * Math.cos(cycle)) * Math.hypot(radius * z, depth * x) * 0.49)
    const stride = 14 * phase + 2.3 * Math.sin(2 * phase)
    if (!stopped) {
      walking = sample
      base.position.set(next.x, sidewalkHeight, next.z)
      for (const lawn of lawns) {
        if (Math.abs(next.x - lawn.x) < lawn.w / 2 && Math.abs(next.z - lawn.z) < lawn.d / 2)
          base.position.y += 0.02
      }
      base.rotation.y = Math.atan2(-radius * z, depth * x)
    }
    body.position.y = 0.015 * pace * Math.cos(2 * stride)
    head.rotation.x = -1.02 * (1 - pace) ** 2 + 0.062 * Math.sin(stride)
    head.rotation.y = 0.2 * Math.sin(2.3 * t)
    tail.rotation.y = 0.44 * Math.sin(8.1 * t + index)
    for (const { hip, diagonal } of legs) {
      hip.rotation.x = diagonal * pace * 0.42 * Math.sin(stride)
      hip.position.y = 0.39 + 0.041 * pace * Math.max(0, diagonal * Math.cos(stride))
    }
  }
}

function pigeon({ root, oval, tip, shadow }: Models, home: Point, away: Point, index: number) {
  const seed = index * 2.4
  const x = home.x + Math.sin(seed) * (0.31 + index * 0.08)
  const z = home.z + Math.cos(seed) * 0.39
  const base = joint(root, x, sidewalkHeight, z),
    body = joint(base)
  const shade = joint(base)
  shadow(shade, 0.146, 0.234)
  base.rotation.y = seed
  const grey = [0x89919c, 0x616976, 0xb2b5b9, 0x747c85][index % 4]
  const slate = 0x393e4b
  oval(body, grey, 0, 0.121, 0, 0.074, 0.078, 0.128, 0.17)
  oval(body, slate, 0, 0.098, 0.13, 0.058, 0.015, 0.089, 0.14)
  const neck = joint(body, 0, 0.143, -0.067)
  oval(neck, 0x365d5b, 0, 0.032, -0.01, 0.054, 0.079, 0.057, -0.23)
  oval(neck, slate, 0, 0.094, -0.029, 0.049, 0.047, 0.052)
  tip(neck, 0x413b40, 0, 0.083, -0.092, 0.014, 0.036, 0.014, -1.76)
  oval(neck, 0xe6ded8, 0, 0.097, -0.079, 0.014, 0.009, 0.014)
  const feet = joint(body, 0, 0.078, 0)
  const wings = sides.map((s) => {
    oval(neck, 0xe89244, s * 0.046, 0.099, -0.04, 0.006, 0.009, 0.009)
    oval(neck, dark, s * 0.051, 0.099, -0.04, 0.003, 0.005, 0.005)
    oval(feet, 0xab5952, s * 0.029, -0.039, 0, 0.007, 0.041, 0.007, -0.11)
    oval(feet, 0xb65f57, s * 0.029, -0.071, -0.015, 0.012, 0.006, 0.028)
    const wing = joint(body, s * 0.051, 0.147, -0.044)
    oval(wing, grey, 0.095 * s, 0, 0.017, 0.133, 0.027, 0.072)
    oval(wing, slate, 0.23 * s, 0, 0.048, 0.114, 0.017, 0.051)
    for (const band of [0.112, 0.15]) oval(wing, slate, band * s, 0.008, 0.018, 0.011, 0.022, 0.067)
    return { s, wing }
  })
  let lift = 0,
    turn = seed
  return (t: number, dt: number, startled: boolean) => {
    lift = THREE.MathUtils.clamp(lift + dt * (startled ? 1.32 - index * 0.065 : -0.56), 0, 1)
    turn += dt * lift * (1.57 + 0.052 * index)
    const forward = lift * (3.65 + 1.94 * Math.cos(turn)),
      side = lift * 2.21 * Math.sin(turn)
    const px = x + forward * away.x - side * away.z,
      pz = z + forward * away.z + side * away.x
    const yaw = lift
      ? Math.atan2(base.position.x - px, base.position.z - pz)
      : seed + 0.53 * Math.sin(0.9 * t + seed)
    base.rotation.y += wrap(yaw - base.rotation.y) * (1 - Math.exp(-dt * 14))
    base.position.set(px, sidewalkHeight, pz)
    body.position.y = lift * (3.15 + 0.28 * index + 0.42 * Math.sin(turn))
    shade.scale.setScalar(1 - lift)
    const spread = Math.min(1, lift * 5)
    feet.rotation.x = -1.35 * spread
    const peck = Math.max(0, Math.sin(t * 3.8 + seed)) ** 6
    neck.rotation.x = -0.75 * spread - 1.87 * peck * (1 - spread)
    neck.rotation.y = 0.29 * Math.sin(t * 5 + seed)
    for (const { s, wing } of wings) {
      wing.scale.x = 0.62 + 0.38 * spread
      const folded = 1 - spread
      wing.rotation.set(
        1.32 * folded,
        -s * 1.48 * folded,
        s * (spread * Math.sin(43 * t + seed) - 0.16 * folded),
        'YZX',
      )
    }
  }
}

function pigeons(models: Models, home: Point, index: number) {
  // Keep the flight loop on the open side of the closest facade.
  const away = new THREE.Vector2()
  let closest = Infinity
  for (const b of [...blocks, ...garages]) {
    const dx = home.x - THREE.MathUtils.clamp(home.x, b.x - b.w / 2, b.x + b.w / 2)
    const dz = home.z - THREE.MathUtils.clamp(home.z, b.z - b.d / 2, b.z + b.d / 2)
    const gap = Math.hypot(dx, dz)
    if (gap < closest) {
      closest = gap
      away.set(dx, dz).normalize()
    }
  }
  const direction = { x: away.x, z: away.y }
  const birds = Array.from({ length: 5 + (index % 2) }, (_, i) => pigeon(models, home, direction, i))
  let landAt = 0
  return (t: number, dt: number, world: World) => {
    if (
      world.players.some((p) => !p.seat && p.inside === undefined && distance(p, home) < 2.6) ||
      world.cars.some((c) => distance(c, home) < 2.5 + spec(c.id).length / 2 + Math.abs(c.speed) * 0.28)
    )
      landAt = t + 2.6
    for (const bird of birds) bird(t, dt, t < landAt)
  }
}

export function animals(parent: THREE.Group) {
  const rig = models(parent)
  const cats = [cat(rig, benches[0], -1), cat(rig, benches[3], 1)]
  const dogs = dogWalks.map((home, i) => dog(rig, home, i))
  const groups = flock.map((home, i) => pigeons(rig, home, i))
  const draw = rig.mount()
  let previous = 0,
    clock = 0
  return (now: number, world: World) => {
    const t = now / 1000,
      dt = Math.min(0.1, Math.max(0, t - previous))
    previous = t
    const target = (world.time ?? 0) / tickHz
    // Smooth the 15 Hz snapshots, snapping to the room clock after a long pause.
    if (Math.abs(target - clock) > 0.5) clock = target
    else clock += (target - clock) * (1 - Math.exp(-dt * 12))
    for (const walk of dogs) walk(clock, world)
    for (const rest of cats) rest(t)
    for (const group of groups) group(t, dt, world)
    draw()
  }
}
