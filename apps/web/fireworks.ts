import * as THREE from 'three'
import { launcher, salvo } from '../../world/quarter.ts'
import { random } from './materials.ts'

// Each spark has a head and a trail sampled from the same ballistic curve.
export function fireworks(parent: THREE.Group) {
  const rand = random(829)
  const vertices: number[] = [],
    attributes: number[] = [],
    colors: number[] = []
  const palette = [0xff3246, 0x24f8c1, 0x6593ff, 0xff51cd, 0xffbf41]
  const tint = new THREE.Color()
  function particle(
    i: number,
    x: number,
    y: number,
    z: number,
    trail: number,
    size: number,
    life: number,
    color: number,
  ) {
    vertices.push(x, y, z)
    attributes.push(i, trail, size, life)
    tint.set(color)
    colors.push(tint.r, tint.g, tint.b)
  }
  for (let i = 0; i < salvo.charges; i++) {
    const finale = i === salvo.charges - 1
    const count = finale ? 220 : 128
    for (let j = 0; j < count; j++) {
      const a = 2.4 * j,
        h = i === 1 && j % 2 === 0 ? 0 : 1 - (2 * (j + rand())) / count
      const radius = Math.sqrt(1 - h * h)
      const v = (j % 4 === 0 ? 4.7 : 8.6) * (finale ? 1.27 : 1) * (0.84 + rand() * 0.32)
      const life = 1.35 + rand() * 0.94
      const color = j % 4 === 0 ? 0xffefbb : finale ? palette[j % 5] : palette[i]
      for (let k = 0; k < 14; k++)
        particle(
          i,
          v * radius * Math.cos(a),
          v * h,
          v * radius * Math.sin(a),
          k / 14,
          k ? 2.9 : 6.8,
          life,
          color,
        )
    }
    for (let k = 0; k < 85; k++)
      particle(i, rand() - 0.5, 0, rand() - 0.5, k / 85, k ? 3.6 : 10, -1, 0xffd26a)
    particle(i, 0, 0, 0, 0, 80, 0, 0xffefca)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('params', new THREE.Float32BufferAttribute(attributes, 4))
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(colors, 3))
  const uniforms = { time: { value: 0 }, scale: { value: 1 } }
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
   attribute vec4 params;
   attribute vec3 tint;
   uniform float time, scale;
   varying vec4 spark;
   void main(){
     float index=params.x, tail=params.y, size=params.z, life=params.w;
     float t=time-index*${salvo.interval.toFixed(3)};
     float age=t-${salvo.flight.toFixed(3)};
     float dt=age-tail*.34;
     vec3 peak=vec3(sin(index*4.0)*3.1,19.+index*1.25,cos(index*4.)*2.7);
     vec3 pos;
     vec3 color=tint;
     float intensity=1.;
     if(life<0.){
       float u=(t-tail*.42)/${salvo.flight.toFixed(3)};
       if(u<0.||u>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
       pos=peak*u+vec3(0.,6.*u*(1.-u),0.)+position*tail*.45;
     }else{
       if(dt<0.||dt>max(.28,life)){gl_Position=vec4(2.,2.,2.,1.);return;}
       pos=peak+position*(1.-exp(-dt*.94))/.94;
       pos.y-=2.55*dt*dt;
       pos.x+=dt*dt*.36;
       intensity=life==0.?exp(-dt*13.):(1.-smoothstep(life*.46,life,dt))*(.84+.16*sin(dt*33.+position.y*14.));
       color=mix(color,vec3(1.,.75,.34),tail*.77);
     }
     vec4 eye=modelViewMatrix*vec4(pos,1.);
     gl_Position=projectionMatrix*eye;
     gl_PointSize=clamp(size*scale*21./max(4.,-eye.z),1.,115.);
     spark=vec4(color,intensity*(1.-tail));
   }`,
    fragmentShader: `
    varying vec4 spark;
    void main(){
      float r=2.*length(gl_PointCoord-.5);
      if(r>=1.)discard;
      vec3 color=mix(spark.rgb,vec3(1.),.86*exp(-r*r*22.));
      gl_FragColor=vec4(color,spark.a*min(1.,1.32*exp(-r*r*6.)+.23*(1.-r)));
      #include <colorspace_fragment>
    }`,
  })
  const points = new THREE.Points(geometry, material)
  points.position.set(launcher.x, 0.96, launcher.z)
  points.frustumCulled = false
  points.renderOrder = 12
  parent.add(points)
  return (age?: number) => {
    points.visible = age !== undefined
    uniforms.time.value = age ?? 0
    uniforms.scale.value = Math.min(1.6, devicePixelRatio) * Math.min(1, innerHeight / 700)
  }
}
