import * as THREE from 'three'
import { sign } from './places.ts'

// Route plates are decals on the imported body. Keep the vehicle geometry in the GLB.
export function routePlates(model: THREE.Group) {
  const map = new THREE.CanvasTexture(sign('7   ЛЕСНАЯ — ЮЖНАЯ', '#ffdf79', '#151811'))
  map.colorSpace = THREE.SRGBColorSpace
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.13, 0.185), new THREE.MeshBasicMaterial({ map }))
  board.rotation.set(-0.89, Math.PI, 0, 'YXZ')
  board.position.set(0, 2.053, -1.289)
  model.add(board)
  const rear = board.clone()
  rear.position.set(0, 1.31, 2.679)
  rear.rotation.set(-0.09, 0, 0)
  model.add(rear)
}
