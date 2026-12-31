import * as THREE from 'three'
import { paint, random } from './materials.ts'
import { daylight } from './time.ts'
import type { Sky, Weather } from '../../packages/protocol/sky.ts'

const climate = {
  sunny: { horizon: 0xffe6ce, top: 0x468dca, haze: 0.011, cover: 0, sun: 1, ambient: 1.9 },
  cloudy: { horizon: 0xd9dfe1, top: 0x657889, haze: 0.017, cover: 0.6, sun: 0.2, ambient: 2.1 },
  rain: { horizon: 0x9aaab4, top: 0x3e5164, haze: 0.026, cover: 0.85, sun: 0.08, ambient: 1.45 },
  snow: { horizon: 0xe9f0f3, top: 0x96aabb, haze: 0.031, cover: 0.7, sun: 0.16, ambient: 2.45 },
}

function skydome() {
  const rand = random(1967)
  const noise = new THREE.DataTexture(
    Uint8Array.from({ length: 256 * 256 }, () => rand() * 255),
    256,
    256,
    THREE.RedFormat,
  )
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping
  noise.magFilter = noise.minFilter = THREE.LinearFilter
  noise.needsUpdate = true
  const uniforms = {
    horizon: { value: new THREE.Color() },
    zenith: { value: new THREE.Color() },
    direction: { value: new THREE.Vector3() },
    light: { value: new THREE.Color() },
    clouds: { value: 0 },
    wind: { value: 0 },
    grain: { value: noise },
  }
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform vec3 zenith, horizon, direction, light;
      uniform float clouds, wind;
      uniform sampler2D grain;
      void main(){
        vec3 r=normalize(ray);
        float h=max(r.y,0.);
        vec3 sky=mix(horizon,zenith,smoothstep(0.,.78,pow(h,.67)));
        float d=distance(r,direction);
        sky+=light*(.32*exp(-5.*d)+.5*exp(-19.*d)+1.-smoothstep(.032,.036,d));
        vec2 p=r.xz/(h+.09)*.04+vec2(wind,0.);
        float n=texture2D(grain,p).r*.52+texture2D(grain,p*2.15).r*.28+
                texture2D(grain,p*5.).r*.14+texture2D(grain,p*12.).r*.06;
        float cover=smoothstep(.57-clouds*.56,.83-clouds*.46,n)*smoothstep(.01,.17,h);
        vec3 cloud=mix(horizon,zenith,.45)*(.68+n*.75);
        sky=mix(sky,cloud,cover*.91);
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(130, 32, 20), material)
  mesh.renderOrder = 10
  return { mesh, uniforms }
}

export function atmosphere(
  scene: THREE.Scene,
  sun: THREE.DirectionalLight,
  ambient: THREE.HemisphereLight,
  settings: Sky,
) {
  const { mesh, uniforms: u } = skydome()
  const fog = new THREE.FogExp2(0, 0.012)
  scene.fog = fog
  scene.add(mesh)
  let lastMinute = -1,
    lastWeather = '',
    lamps = 0
  const color = new THREE.Color()
  function update(minute: number, now: number) {
    u.wind.value = now * 0.00000032
    if (minute !== lastMinute || settings.weather !== lastWeather) {
      const { day, twilight, lamps: level, angle } = daylight(minute)
      const w = climate[settings.weather]
      lamps = level
      const warmth = twilight * w.sun
      u.horizon.value
        .set(0x263957)
        .lerp(color.set(w.horizon), day)
        .lerp(color.set(0xff9259), warmth * 0.81)
      u.zenith.value.set(0x060d24).lerp(color.set(w.top), day)
      u.clouds.value = w.cover
      fog.color.copy(u.horizon.value)
      fog.density = w.haze
      ambient.color.set(0x91b3ff).lerp(color.set(0xfff8ec), day)
      ambient.groundColor.set(0x746e9b).lerp(color.set(0xd4c0b9), day)
      ambient.intensity = 0.36 + day * (w.ambient - 0.36)
      sun.color.set(0x9cbaff).lerp(color.set(0xffe5bd), day).lerp(color.set(0xff9441), warmth)
      // Fade the directional source at the horizon before switching between sun and moon.
      const strength = w.sun * Math.abs(2 * day - 1)
      sun.intensity = (0.28 + 2.42 * day) * strength
      u.direction.value.set(-Math.sin(angle), Math.max(0.06, Math.cos(angle)) * 0.92, -0.65).normalize()
      u.light.value.copy(sun.color).multiplyScalar(strength * (0.9 + day))
      sun.position.copy(u.direction.value).multiplyScalar(68)
      sun.shadow.needsUpdate = true
      lastWeather = settings.weather
      lastMinute = minute
    }
    return lamps
  }
  return { mesh, update }
}

// Wrap drops around the eye in world coordinates so turning never rotates the weather.
export function precipitation(scene: THREE.Object3D) {
  const rand = random(723)
  const count = 2400
  const seeds = Float32Array.from({ length: count * 3 }, () => rand())
  const rain = new THREE.LineSegments(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ transparent: true, opacity: 0.32, depthWrite: false, color: 0xbbdaff }),
  )
  const snow = new THREE.Points(
    new THREE.BufferGeometry(),
    new THREE.PointsMaterial({
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      size: 0.06,
      map: new THREE.CanvasTexture(
        paint(32, 32, (c) => {
          const g = c.createRadialGradient(16, 16, 2, 16, 16, 16)
          g.addColorStop(0, 'white')
          g.addColorStop(0.55, '#ffffffcd')
          g.addColorStop(1, '#ffffff00')
          c.fillStyle = g
          c.fillRect(0, 0, 32, 32)
        }),
      ),
      color: 0xf2f9ff,
    }),
  )
  for (const object of [rain, snow]) {
    object.geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(count * (object === rain ? 6 : 3)), 3).setUsage(
        THREE.DynamicDrawUsage,
      ),
    )
    object.frustumCulled = false
    scene.add(object)
  }
  return (camera: THREE.Camera, weather: Weather, now: number) => {
    rain.visible = weather === 'rain'
    snow.visible = weather === 'snow'
    if (!rain.visible && !snow.visible) return
    const flakes = snow.visible
    const points = (flakes ? snow : rain).geometry.getAttribute('position')
    const t = now / 1000
    const { x, z } = camera.position
    for (let i = 0; i < count; i++) {
      const s = seeds[i * 3],
        v = seeds[i * 3 + 1],
        r = seeds[i * 3 + 2]
      const shift = flakes ? Math.sin(t * 1.6 + r * 80) * 0.55 : 0
      const px =
        THREE.MathUtils.euclideanModulo(s * 31 + t * (flakes ? 0.6 : 2) + shift - x, 31) + x - 15.5
      const py = THREE.MathUtils.euclideanModulo(v * 13 - t * (flakes ? 1.2 + s : 14), 13)
      const pz = THREE.MathUtils.euclideanModulo(r * 31 - z, 31) + z - 15.5
      if (flakes) {
        const close = (px - x) ** 2 + (pz - z) ** 2 + (py - camera.position.y) ** 2 < 0.42
        points.setXYZ(i, px, close ? -1 : py, pz)
      } else {
        points.setXYZ(2 * i, px, py, pz)
        points.setXYZ(2 * i + 1, px - 0.045, py + 0.315, pz)
      }
    }
    points.needsUpdate = true
  }
}
