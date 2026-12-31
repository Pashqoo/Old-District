import * as THREE from 'three'
import { paint } from './materials.ts'

const smokeTexture = new THREE.CanvasTexture(
  paint(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 1, 32, 32, 32)
    g.addColorStop(0, '#e1e4e6d9')
    g.addColorStop(0.5, '#c7cbd184')
    g.addColorStop(1, '#b3b9c600')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  }),
)

export function smoking(model: THREE.Group, id: number, side: number) {
  const arm = model.getObjectByName('arm' + side)!
  const elbow = model.getObjectByName('elbow' + side)!
  const cigarette = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.165, 8),
    new THREE.MeshPhongMaterial({ color: 0xf9edd8 }),
  )
  cigarette.geometry.rotateX(Math.PI / 2)
  const tip = new THREE.Mesh(
    new THREE.SphereGeometry(0.015, 7, 5),
    new THREE.MeshBasicMaterial({ color: 0xff5221 }),
  )
  tip.position.z = -0.083
  cigarette.add(tip)
  model.add(cigarette)
  const wisps = Array.from({ length: 9 }, () => {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: smokeTexture, depthWrite: false, transparent: true }),
    )
    model.add(sprite)
    return sprite
  })
  const hand = new THREE.Vector3()
  return (now: number) => {
    const t = (now / 1000 + Math.abs(id) * 3.1) % 6.6
    const ease = THREE.MathUtils.smoothstep
    const inhale = ease(t, 0.15, 1.12) - ease(t, 2.38, 3.55)
    arm.rotation.x = 0.16 + 0.94 * inhale
    elbow.rotation.set(0.78 + 1.12 * inhale, 0, side * (-0.23 - 0.32 * inhale))
    hand
      .set(0, -0.364, 0)
      .applyQuaternion(elbow.quaternion)
      .add(elbow.position)
      .applyQuaternion(arm.quaternion)
      .add(arm.position)
    cigarette.position.copy(hand)
    cigarette.position.x -= 0.037 * side
    cigarette.position.y += 0.035
    cigarette.position.z -= 0.035
    cigarette.rotation.x = 0.44 * (inhale - 1)
    tip.material.color.setRGB(1, 0.06 + 0.38 * inhale, 0.025)
    for (const [i, puff] of wisps.entries()) {
      const age = t - 2.37 - i * 0.115
      puff.visible = age >= 0 && age < 2.8
      if (!puff.visible) continue
      puff.position.set(
        0.1 * Math.sin(age * 3 + i * 0.64) + 0.13 * age,
        1.56 + 0.32 * age + 0.1 * age * age,
        -0.21 - 0.46 * (1 - Math.exp(-age * 3)) - 0.07 * age,
      )
      puff.scale.setScalar(0.065 + 0.34 * age)
      puff.material.opacity = 0.4 * (1 - ease(age, 0.03, 2.8))
    }
  }
}
