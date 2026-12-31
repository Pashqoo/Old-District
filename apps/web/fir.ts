import * as THREE from 'three'
import { fir } from '../../world/quarter.ts'
import type { Mesh, V } from './geometry.ts'
import { paint, random } from './materials.ts'

// One cutout per bough, with fine needles baked into the texture.
function spruce() {
  const rand = random(303)
  return paint(512, 512, (c) => {
    c.lineCap = 'round'
    function spray(x: number, y: number, angle: number, length: number, depth: number) {
      const dx = Math.cos(angle),
        dy = Math.sin(angle)
      const line = (u: number, v: number, a: number, l: number, width: number, color: string) => {
        c.beginPath()
        c.moveTo(u, v)
        c.lineTo(u + Math.cos(a) * l, v + Math.sin(a) * l)
        c.strokeStyle = color
        c.lineWidth = width
        c.stroke()
      }
      line(x, y, angle, length, depth * 2 + 2, depth ? '#354630' : '#205137')
      const count = depth ? 9 : 16
      const palette = ['#123e30', '#1f563d', '#397051', '#50825b', '#628960']
      for (let i = 0; i < count; i++) {
        const t = (i + rand()) / count
        for (const s of [-1, 1]) {
          const a = angle + s * (0.39 + rand() * 0.5)
          const u = x + length * t * dx,
            v = y + length * t * dy
          if (depth) spray(u, v, a, length * (0.44 + rand() * 0.17) * (1 - t * 0.73), depth - 1)
          else
            line(
              u,
              v,
              a,
              8 + rand() * 15,
              1.8 + rand() * 2.2,
              palette[Math.floor(rand() * palette.length)],
            )
        }
      }
    }
    spray(256, 0, Math.PI / 2, 482, 2)
  })
}

export function firTree(mesh: Mesh, cutouts: Set<HTMLCanvasElement>) {
  const rand = random(176)
  const { x, z } = fir
  const leaf = spruce()
  cutouts.add(leaf)
  const height = 10
  const radius = (y: number) => 0.12 + 0.31 * (height - y)
  const point = (a: number, y: number, r: number): V => [x + Math.cos(a) * r, y, z + Math.sin(a) * r]
  mesh.rod([x, 0.12, z], [x, height, z], 0.3, '#55432e', 12, 0.05)
  for (let i = 0; i < 24; i++) {
    const y = 1 + i * 0.38,
      r = radius(y)
    const count = Math.ceil(9 + r * 5)
    for (let j = 0; j < count; j++) {
      const a = (j * 2 * Math.PI) / count + i * 2.39
      const tip = r * (0.84 + rand() * 0.19)
      const rise = 0.28 + 0.31 * r
      const edge = y + rand() * 0.36 - 0.18
      const root = point(a, edge + rise, 0.04)
      const end = point(a, edge, tip)
      const width = (0.18 + r * 0.26) * (0.8 + rand() * 0.35)
      for (const tilt of [-0.74, 0.74]) {
        const side = (p: V, s: number): V => [
          p[0] - Math.sin(a) * width * s,
          p[1] + tilt * width * s,
          p[2] + Math.cos(a) * width * s,
        ]
        mesh.quad(side(end, -1), side(end, 1), side(root, 1), side(root, -1), leaf)
      }
    }
  }
  const bulbs: V[] = [],
    balls: V[] = []
  let last: V | undefined
  for (let i = 0; i <= 420; i++) {
    const a = (i / 420) * 15 * Math.PI
    const y = 1.15 + (8.38 * i) / 420 + Math.cos(a * 6) * 0.115
    const pos = point(a, y, radius(y) + 0.12)
    if (last) mesh.rod(last, pos, 0.014, '#283a2a', 3)
    last = pos
    if (i % 2 === 0) bulbs.push(pos)
    if (i % 5 === 0 && y < 9.3) balls.push(point(a, y + 0.32, radius(y + 0.32) + 0.04))
  }
  return (parent: THREE.Group) => {
    const ornaments = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.126, 10, 8),
      new THREE.MeshPhongMaterial({ shininess: 65, specular: 0xffe6c6 }),
      balls.length,
    )
    const matrix = new THREE.Matrix4()
    for (const [i, p] of balls.entries()) {
      ornaments.setMatrixAt(i, matrix.makeTranslation(...p))
      ornaments.setColorAt(i, new THREE.Color([0xcb1b12, 0xffb429, 0xd7e2ee][i % 3]))
    }
    parent.add(ornaments)
    const facets: number[] = []
    function vertex(i: number) {
      const a = (i * Math.PI) / 5,
        r = i % 2 ? 0.31 : 0.72
      return [r * Math.sin(a), r * Math.cos(a), 0]
    }
    for (let i = 0; i < 10; i++) {
      const a = vertex(i),
        b = vertex(i + 1)
      facets.push(0, 0, 0.22, ...b, ...a, 0, 0, -0.22, ...a, ...b)
    }
    const star = new THREE.BufferGeometry()
    star.setAttribute('position', new THREE.Float32BufferAttribute(facets, 3))
    star.computeVertexNormals()
    const crown = new THREE.Mesh(
      star,
      new THREE.MeshPhongMaterial({ color: 0xffc054, emissive: 0xff721b }),
    )
    crown.position.set(x, height + 0.47, z)
    parent.add(crown)
    const geometry = new THREE.BufferGeometry().setFromPoints(bulbs.map((p) => new THREE.Vector3(...p)))
    const palette = [0xff361b, 0xffcd48, 0x33ff9b, 0x4ab6ff, 0xff79ad].map((c) => new THREE.Color(c))
    geometry.setAttribute(
      'tint',
      new THREE.Float32BufferAttribute(
        bulbs.flatMap((_, i) => palette[i % palette.length].toArray()),
        3,
      ),
    )
    const time = { value: 0 }
    const glow = new THREE.ShaderMaterial({
      uniforms: { time },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float time;
        attribute vec3 tint;
        varying vec3 light;
        void main(){
          float t=float(gl_VertexID);
          float blink=smoothstep(-.55,.65,sin(time*4.+mod(t,5.)*1.257+floor(t/20.)));
          light=tint*(.16+1.9*blink);
          vec4 eye=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*eye;
          gl_PointSize=clamp(340./max(1.,-eye.z),5.,95.);
        }`,
      fragmentShader: `
        varying vec3 light;
        void main(){
          vec2 uv=gl_PointCoord*2.-1.;
          float r=dot(uv,uv);
          gl_FragColor=vec4(light+exp(-r*230.)*.48,exp(-r*60.)+.32*exp(-r*5.));
          #include <colorspace_fragment>
        }`,
    })
    parent.add(new THREE.Points(geometry, glow))
    return (now: number) => {
      time.value = now / 1000
      crown.rotation.y = now * 0.00055
      crown.material.emissiveIntensity = 0.7 + 0.3 * Math.sin(time.value * 3)
    }
  }
}
