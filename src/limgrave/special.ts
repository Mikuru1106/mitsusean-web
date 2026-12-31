import { jet } from './wildfire'
import { piece } from './paint'
import { upright } from './depth'
import * as T from 'three'
import { model, warm } from './carve'
import {
  type Beam, type Tide, fireWidth, beamAngle, type Ally,
  flameStart, flameEnd, flameEdge, flameSpread, flameCap,
} from './enemies'
import { crankPos, type Run } from './game'
import { residentModel, jaws } from './cast'
import { people } from './tale'
import { ring, disk, shadow, ground, flat, glow, type Visual } from './objects'
import { place } from './routes'
import { type Firefall, ramp, releaseAt } from './dragon'
import { axis, pitch } from './hero'
import { Sweep } from './wake'
import { treasure } from './relic-art'

// Dust and slate rise at the actual wavefront. The cracks remain behind it.
const shard = new T.DodecahedronGeometry(0.77, 0)
const facePaint = new T.MeshBasicMaterial()
const projector = new T.Object3D()
const tint = new T.Color()
const fireGeo = new T.PlaneGeometry(1, 1)
const vert = `varying vec2 point;
void main(){
  point=position.xy*2.;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const noiseCode = `float hash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
  vec2 f=fract(p);
  vec2 i=floor(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}`
function projected(code: string) {
  const time = { value: 0 },
    size = { value: 1 },
    stage = { value: 0 }
  const mat = new T.ShaderMaterial({
    uniforms: { clock: time, width: size, phase: stage },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: vert,
    fragmentShader: `varying vec2 point;
      uniform float clock;
      uniform float width;
      uniform float phase;
      ${noiseCode}
      void main(){${code}
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(fireGeo, mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.079
  mesh.userData.disposable = true
  return { mesh, time, size, stage }
}
// Small reliefs embedded in the floor, rendered identically on CPU and GL.
// Read the order from the growing gilded root, then the ivory rim.
const splitRoot = new T.BoxGeometry(1, 1, 1)
const fissureRim = new T.RingGeometry(0.978, 1, 56)
const fissureHeat = new T.RingGeometry(0.946, 0.971, 56)
function faultLines(w: Tide) {
  const seeds = new T.InstancedMesh(splitRoot, facePaint, 136)
  seeds.frustumCulled = false
  const form = new T.Group()
  const radius = w.max + 0.39
  const pool = ground(disk, 0x732315, 0.047, 0.25)
  const shade = ground(ring, 0x2e1720, 0.052, 0.81)
  const rim = ground(fissureRim, 0xe59146, 0.062, 0.94)
  const hot = ground(fissureHeat, 0xffdb86, 0.069, 0.91)
  const shine = glow(0xf09c43, 1, 0.46)
  shine.position.y = 0.08
  for (const q of [pool, shade, rim, hot]) q.scale.setScalar(radius)
  form.add(pool, shade, rim, hot, seeds, shine)
  let count = 0
  function splinter(x: number, z: number, l: number, r: number, h: number, y: number, a: number, c: number) {
    projector.position.set(x, y, z)
    projector.rotation.set(0, -a, 0)
    projector.scale.set(l, h, r)
    projector.updateMatrix()
    seeds.setMatrixAt(count, projector.matrix)
    seeds.setColorAt(count++, tint.setHex(c))
  }
  function advance() {
    const wait = w.delay ?? 0
    form.visible = wait > 0
    if (wait <= 0) return
    const u = T.MathUtils.smoothstep(1 - wait / 2.04, 0, 0.99)
    const q = 1 - T.MathUtils.smoothstep(wait, 0.04, 0.52)
    hot.visible = wait < 0.52
    shine.scale.setScalar(0.6 + u * 1.3 + q * 0.95)
    shine.material.opacity = 0.19 + 0.31 * q + 0.16 * u
    hot.scale.setScalar(radius * (0.83 + 0.164 * q))
    count = 0
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4 + Math.sin(w.x + w.z) * 0.43
      let x = 0,
        z = 0
      const n = i % 2 === 0 ? 6 : 5
      for (let j = 0; j < n; j++) {
        const a = angle + 0.334 * Math.sin(34 * i + 7 * w.z + j * 2.53)
        const l = (radius - 0.04) / 6
        const dx = Math.cos(a) * l,
          dz = Math.sin(a) * l
        const t = j / n
        const width = 0.052 + 0.061 * (1 - t)
        if (t < u + 0.13) {
          splinter(x + dx * 0.5, z + dz * 0.5, l + 0.063, width, 0.033, 0.075, a, 0x25141c)
          if (t < u)
            splinter(
              x + dx * 0.5,
              z + dz * 0.5,
              (l + 0.034) * Math.min(1, (u - t) * 8),
              width * 0.48,
              0.028,
              0.102,
              a,
              q > 0.66 || Math.abs(t - q) < 0.15 && wait < 0.52 ? 0xffeda6 : wait < 0.71 ? 0xe58c36 : 0xb3582a,
            )
        }
        if (j === 2 || j === 4) {
          const b = angle + (j === 2 ? 1 : -1) * 0.83
          if (t < u)
            splinter(
              x + dx * 0.66 + 0.193 * Math.cos(b),
              z + dz * 0.66 + 0.193 * Math.sin(b),
              0.46,
              0.052,
              0.042,
              0.089,
              b,
              q > 0.22 ? 0xf9bf62 : 0x442322,
            )
        }
        x += dx
        z += dz
      }
      if (q > 0.02) {
        const rise = (0.21 + 0.073 * Math.sin(27 * i)) * q
        splinter(
          0.24 * Math.cos(angle),
          0.24 * Math.sin(angle),
          0.15,
          0.12,
          rise,
          0.064 + rise / 2,
          angle,
          i % 2 ? 0x814425 : 0xf9c96a,
        )
      }
    }
    seeds.count = count
    seeds.instanceMatrix.needsUpdate = true
    if (seeds.instanceColor) seeds.instanceColor.needsUpdate = true
  }
  return { form, advance }
}
export function surge(w: Tide): Visual {
  const root = new T.Group()
  const stone = new T.InstancedMesh(shard, facePaint, 156)
  const crack = projected(`
    vec2 p=floor(point*width*32.)/32.;
    float angle=atan(p.y,p.x);
    float n=noise(p*4.3+phase);
    float r=length(p)+n*.23-.12+.07*sin(angle*29.+phase);
    float d=clock-r;
    if(d<-.22||d>4.9)discard;
    float fissure=abs(fract((angle+.079*n)*5.8+noise(p*1.7)*.64)-.5);
    float trail=1.-smoothstep(.0,4.9,d);
    float hot=1.-smoothstep(.04,.36,abs(d));
    vec3 c=vec3(.016,.008,.018);
    float alpha=0.;
    if(d>-.1 && fissure<.107){
      alpha=.91*trail;
      if(fissure<.048&&d>.0)c=mix(vec3(.029,.009,.004),vec3(.91,.38,.046),max(.08,hot-.096*d));
    }
    if(d>.18 && n>.54&&d<1.3){
      c=mix(c,vec3(.48,.3,.15),.42);
      alpha=max(alpha,.48*(1.-d*.68));
    }
    if(abs(d)<.159 && n>.26){
      c=d<-.061?vec3(.24,.106,.037):d<-.011?vec3(.95,.61,.253):vec3(.079,.053,.041);
      alpha=.92;
    }
    if(alpha<.02)discard;
    gl_FragColor=vec4(c,alpha);
  `)
  crack.mesh.userData.projection = 'tide'
  crack.size.value = w.max + 0.63
  crack.stage.value = w.serial
  crack.mesh.scale.setScalar((w.max + 0.63) * 2)
  stone.frustumCulled = false
  root.add(crack.mesh, stone)
  const hazard = w.span ? faultLines(w) : undefined
  if (hazard) root.add(hazard.form)
  root.position.set(w.x, 0, w.z)
  return {
    root,
    update() {
      if (hazard && w.span) {
        const wait = w.delay ?? 0
        hazard.advance()
        crack.mesh.visible = stone.visible = !hazard.form.visible
        if (wait) return
      }
      crack.time.value = w.r
      const count = Math.min(156, Math.ceil(w.r * 26) + 19)
      stone.count = count
      for (let i = 0; i < count; i++) {
        const k = i * 2.39996 + 7 * w.serial
        const a = (i * 0.75488 + w.r * 0.58) % 1
        const behind = (i % 5 === 0 ? 1.73 : 0.72) * a
        const r = Math.max(0.1, w.r - behind + 0.11)
        const s = 0.044 + (0.079 + Math.sin(k * 6) * 0.049) * Math.sin(Math.PI * a)
        const y = Math.sin(a * Math.PI) * (w.serial === 4 ? 1.47 : 0.185 + 0.08 * (i % 4))
        projector.position.set(Math.sin(k) * r, y + 0.03, Math.cos(k) * r)
        projector.scale.set(s * 1.13, s * (i % 4 === 0 ? 2.54 : 1.12), s)
        projector.rotation.set(k * 7 + a * 3, k * 3.2, 4 * a + k)
        projector.updateMatrix()
        stone.setMatrixAt(i, projector.matrix)
        stone.setColorAt(
          i,
          tint.setHex(i % 7 === 0 ? 0xeeb35b : i % 3 === 0 ? 0x755b46 : i % 3 === 1 ? 0xa68a68 : 0x3c3230),
        )
      }
      stone.instanceMatrix.needsUpdate = true
      if (stone.instanceColor) stone.instanceColor.needsUpdate = true
    },
  }
}
// Pixel billows. Individual tongues are shaped by a quantised flow field.
// The ground decal and their width use the same distance as the burn check.
const plume = new T.ShaderMaterial({
  side: T.DoubleSide,
  transparent: false,
  depthWrite: true,
  vertexShader: `varying vec2 coord;varying vec3 seed;
    void main(){coord=position.xy*2.;seed=instanceColor;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}
  `,
  fragmentShader: `varying vec2 coord; varying vec3 seed;
  ${noiseCode}
  void main(){
    vec2 p=floor(coord*14.)/14.;
    float heat=seed.r;
    float age=seed.g;
    float n=noise(p*vec2(4.34,2.99)+vec2(seed.b*41.,-age*5.87));
    float k=noise(p*vec2(8.12,4.34)+vec2(seed.b*51.,-age*8.1));
    float h=p.y*.5+.5;
    float core=abs(p.x+.143*sin(seed.b*36.+h*8.+age*4.)*h+.29*(n-.5))+pow(h,1.68)+.51*abs(min(p.y+.47,0.));
    float mask=core-.432*n-.253*k;
    if(mask>.72||p.y<-.67-.2*n||h>.96)discard;
    float v=(.73-mask)*.76+.49*heat-.15*h;
    vec3 c=v<.18?vec3(.22,.026,.006):v<.357?vec3(.672,.081,.014):v<.51?vec3(.95,.193,.018):
     v<.676?vec3(.992,.412,.033):v<.847?vec3(1.,.71,.169):vec3(1.,.917,.51);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`,
})
function flames(count: number) {
  const billows = new T.InstancedMesh(fireGeo, plume, count)
  billows.frustumCulled = false
  billows.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const e = new T.Object3D(),
    color = new T.Color()
  function puff(
    i: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    a: number,
    heat: number,
    time: number,
  ) {
    e.position.set(x, y, z)
    e.scale.set(w, h, 1)
    e.rotation.set(-pitch, 0, a)
    e.updateMatrix()
    billows.setMatrixAt(i, e.matrix)
    billows.setColorAt(i, color.setRGB(heat, time, (i * 0.75461) % 1))
  }
  function end(n: number) {
    billows.count = n
    billows.instanceMatrix.needsUpdate = true
    if (billows.instanceColor) billows.instanceColor.needsUpdate = true
  }
  return { billows, puff, end }
}
const scorch = `
  vec2 p=floor(point*26.)/26.;
  float n=noise(p*4.7);
  float edge=length(p)+.14*n-.06;
  if(edge>.966)discard;
  vec3 color=edge>.81?vec3(.336,.067,.014):vec3(.043,.017,.013);
  if((edge>.88&&n>.27)||(n>.61&&noise(p*11.)>.44))color=mix(vec3(.57,.134,.036),vec3(.97,.52,.092),noise(p*13.-clock));
  gl_FragColor=vec4(color,.88*min(1.,phase*6.));
`
export function ashFire(l: Run['ashPatches'][number]): Visual {
  const root = new T.Group(),
    fire = flames(16),
    lit = glow(0xfa571d, 2.89, 0.37)
  const groundHeat = projected(scorch)
  groundHeat.mesh.userData.projection = 'scorch'
  groundHeat.mesh.scale.setScalar(l.r * 2)
  lit.position.y = 0.48
  root.position.set(l.x, 0.037, l.z)
  root.add(groundHeat.mesh, fire.billows, lit)
  return {
    root,
    update(t) {
      groundHeat.time.value = t
      groundHeat.stage.value = l.life
      const hot = Math.min(1, l.life * 3.1, Math.max(0.06, (2.35 - l.life) * 3.2))
      lit.material.opacity = hot * 0.43
      for (let i = 0; i < 16; i++) {
        const wind = l.x * 3.7 + l.z * 5.16
        const a = i * 2.39996 + wind
        const k = i % 4 === 0 ? 0.27 : i % 3 === 0 ? 0.52 : 0.8
        const p = (t * 1.63 + i * 0.326 + 10 + Math.abs(wind)) % 1
        const s = (0.211 + 0.27 * Math.sin(p * Math.PI)) * hot
        fire.puff(
          i,
          Math.cos(a) * l.r * k,
          s * 0.42,
          Math.sin(a) * l.r * k,
          s,
          s * (0.88 + 0.55 * Math.sin(i * 7 + t + wind)),
          0.16 * Math.sin(a + t * 4),
          0.322 - 0.14 * p,
          t,
        )
      }
      fire.end(16)
    },
  }
}
// A stable outer circle is the exact hit radius, a second one closes on
// impact. The billow kernels are shared with the breath on both renderers.
const hotRing = new T.RingGeometry(0.916, 1, 48)
const fallPip = new T.CircleGeometry(0.072, 4)
export function fallingEmber(f: Firefall, g: Run): Visual {
  let start: T.Vector3 | undefined
  const root = new T.Group(),
    fire = flames(14)
  const warning = ground(disk, 0xb02919, 0.068, 0.26)
  const edge = ground(hotRing, 0xff9451, 0.078, 0.93)
  const countdown = ground(hotRing, 0xffe5a1, 0.081, 0.86)
  const light = glow(0xff7722, 3.1, 0.61)
  warning.scale.setScalar(f.r)
  edge.scale.setScalar(f.r)
  const guides = new T.Group()
  for (let n = 0; n < 4; n++) {
    const a = n * Math.PI * 0.5
    const pip = ground(fallPip, 0xffda91, 0.085, 0.96)
    pip.position.x = Math.cos(a) * f.r
    pip.position.z = Math.sin(a) * f.r
    guides.add(pip)
  }
  root.position.set(f.x, 0, f.z)
  // Shear the fire along the same view ray as the upright actors. A stack
  // of flat flames at constant depth would slice the head into bright
  // horizontal strips while crossing the player. The telegraph stays put.
  const fall = new T.Group()
  fall.add(upright(fire.billows, -0.31, 0.025))
  root.add(edge, warning, countdown, fall, light, guides)
  return {
    root,
    update(t) {
      const left = f.delay - f.age
      const u = ramp(f.age / f.delay)
      warning.visible = guides.visible = edge.visible = countdown.visible = left > 0
      countdown.scale.setScalar(Math.max(0.038, (1 - u) * f.r))
      const drop = ramp(1 - left / 0.56)
      const arc = Math.min(1, f.age / 0.41)
      start ??= g.boss && jaws.get(g.boss)?.clone()
      const dx = ((start?.x ?? f.from.x) - f.x) * (1 - arc),
        dz = ((start?.z ?? f.from.z) - f.z) * (1 - arc)
      const rise = (start?.y ?? 2.25) * (1 - arc) + arc * 7.68
      const height = (1 - drop * drop) * rise + 0.29
      // A foreground impact can also cross the face during its descent.
      // Keep the real ground position and move only along the camera axis.
      const front = f.z + dz - g.player.z
      const screenHeight = height * axis.z - front * axis.y
      const overlap =
        (1 - T.MathUtils.smoothstep(Math.abs(f.x + dx - g.player.x), 1.18, 1.74)) *
        T.MathUtils.smoothstep(screenHeight, -0.27, 0.48) *
        (1 - T.MathUtils.smoothstep(screenHeight, 3.32, 4.29))
      fall.position.copy(axis).multiplyScalar((-overlap * Math.max(0, front)) / axis.z)
      light.position.set(dx, height, dz).addScaledVector(axis, 4.6)
      light.material.opacity =
        (left > 0 ? 0.28 + 0.38 * drop : 0.65 * ramp(1 + left / 0.36)) * (1 - 0.78 * overlap)
      light.scale.setScalar(left > 0 ? 1.89 + drop : 2.54 + 1.13 * ramp(-left / 0.25))
      for (let j = 0; j < 14; j++) {
        const off = j / 14
        const wave = j * 2.4 + 5 * t
        const swirl = Math.sin(wave) * 0.16 * off
        if (left > 0) {
          const scale = (0.56 - 0.29 * off) * (0.7 + drop * 0.34)
          fire.puff(
            j,
            dx + swirl,
            height + off * (drop * 1.88 - 0.42),
            dz + Math.cos(wave) * 0.14,
            scale,
            scale * 1.65,
            swirl,
            1.04 - off * 0.74,
            t + off,
          )
        } else {
          const k = ramp(-left / 0.36),
            r = k * f.r * (0.66 + off * 0.7)
          const scale = 0.74 * (1 - k * k)
          fire.puff(
            j,
            Math.sin(j * 2.4) * r,
            0.24 + k * 1.5 * off,
            Math.cos(j * 2.4) * r,
            scale,
            scale * 1.64,
            -Math.sin(j * 2.4) * 0.76,
            1 - k * 0.81,
            t + off,
          )
        }
      }
      fire.end(14)
    },
  }
}

export function dragonJaw(g: Run): Visual {
  const root = new T.Group(),
    fire = flames(18),
    light = glow(0xff8c3b, 2.1, 0.44)
  root.add(fire.billows, light)
  return {
    root,
    update(t) {
      const e = g.boss
      const socket = e && jaws.get(e)
      root.visible = false
      if (!e || !socket || !e.rage || e.stun || g.shield) return
      const c = g.clutch
      const lifting = e.attack === 'rain'
      if (!c && !lifting && e.attack !== 'bite') return
      const power = c
        ? ramp((c.age - 0.18) / 0.31) * ramp((releaseAt + 0.14 - c.age) / 0.24)
        : e.wind > 0
          ? ramp(1 - e.wind / e.windTime) * (lifting ? 0.73 : 0.38)
          : e.swing > 0 && lifting
            ? e.swing * 1.29
            : 0
      if (power < 0.01) return
      root.visible = true
      root.position.copy(socket)
      light.scale.setScalar(1.35 + power * 1.52)
      light.material.opacity = power * 0.66
      for (let j = 0; j < 18; j++) {
        const u = (j * 0.177 + t * 1.8) % 1
        const flank = Math.sin(j * 1.2 + u)
        const w = (0.54 - 0.33 * u) * power
        fire.puff(
          j,
          flank * u * power * 0.59,
          u * power * (lifting ? 2.51 : 0.92),
          Math.cos(j * 1.43) * 0.37,
          w,
          w * 1.91,
          -flank * 0.32,
          1 - 0.7 * u,
          t + u,
        )
      }
      fire.end(18)
    },
  }
}

export function dragonBreath(b: Beam): Visual {
  const root = new T.Group()
  const fire = flames(72)
  const spine = jet()
  const heat = glow(0xff5716, 3.67, 0.68),
    torch = glow(0xff9020, 4.33, 0.77)
  const path = projected(`
    vec2 v=vec2(point.x,(point.y+1.)*.5);
    float along=${flameStart}+(1.-v.y)*width;
    float widthHere=${flameEdge(0).toFixed(3)}+min(${flameCap},along*${flameSpread});
    float d=abs(v.x)*1.43/widthHere;
    float n=noise(vec2(v.x*7.,v.y*width*6.-clock*8.));
    if(d>1.)discard;
    vec3 color=d>.81?vec3(.604,.128,.017):vec3(.931,.329,.056);
    if(d<.18&&phase<.27)color=vec3(1.,.65,.295);
    gl_FragColor=vec4(color,mix(.13,.58,phase)*(.66+.32*n)*(1.-smoothstep(.86,1.,d)));
  `)
  path.mesh.userData.projection = 'breath'
  const embers = new T.InstancedMesh(shard, facePaint, 41)
  const start = new T.Vector3()
  embers.frustumCulled = false
  root.add(path.mesh, heat, torch, spine.mesh, fire.billows, embers)
  return {
    root,
    update(t) {
      const a = beamAngle(b),
        ax = Math.cos(a),
        az = Math.sin(a)
      const warmup = b.age < b.charge
      const hot = T.MathUtils.smoothstep(b.age, 0, b.charge)
      const jaw = jaws.get(b)
      if (jaw) start.copy(jaw)
      else start.set(b.x + ax * 2.4, 1.59, b.z + az * 2.4)
      heat.position.copy(start)
      heat.material.opacity = 0.26 + 0.39 * hot + 0.087 * Math.sin(t * 26)
      heat.scale.setScalar(1.13 + hot * 2.07)
      const length = flameEnd(b)
      const middle = 0.5 * (length + flameStart)
      const span = Math.max(0, length - flameStart)
      path.mesh.visible = span > 0
      path.mesh.position.set(b.x + ax * middle, 0.126, b.z + az * middle)
      path.mesh.rotation.set(-Math.PI / 2, Math.PI / 2 - a, 0, 'YXZ')
      path.mesh.scale.set(2.86, span, 1)
      path.size.value = span
      path.time.value = t
      path.stage.value = warmup ? 0.12 * hot : 1
      torch.position.set(b.x + ax * length, 0.4, b.z + az * length)
      torch.material.opacity = warmup ? 0.032 : 0.53
      spine.feed(start, b.x + ax * length, 0.32, b.z + az * length, t, !warmup && length > 1.03, b.x, b.z)
      const count = warmup ? 6 : Math.min(72, 13 + Math.ceil(length * 3.78))
      const len = Math.min(length, Math.max(1.46, (start.x - b.x) * ax + (start.z - b.z) * az - 1.33))
      for (let i = 0; i < count; i++) {
        const u = (0.75487 * i + t * (0.736 + 0.239 * Math.sin(i * 21))) % 1
        const d = warmup ? len : len + (length - len) * u
        const q = warmup ? 0 : T.MathUtils.smoothstep(u, 0, Math.min(0.52, 2.66 / (length + 0.4)))
        const spread = fireWidth(d)
        const wing = Math.sin(2.39996 * i + 5.23 * u + t * 0.86)
        const off = wing * spread * 0.69 * q
        const puff = Math.sin(1.7365 * i + t * 9.26)
        const w = (0.187 + (0.135 + 0.104 * puff) * q + 0.195 * q * spread) * (warmup ? 0.36 + 0.83 * hot : 1)
        const tx = b.x + ax * d - az * off,
          tz = b.z + az * d + ax * off
        const x = start.x + (tx - start.x) * q
        const z = start.z + (tz - start.z) * q
        const height = 0.17 + 0.46 * w + 0.106 * Math.sin(i * 3.66 + t * 10) + 0.21 * Math.abs(wing)
        const y = start.y + (height - start.y) * q
        fire.puff(
          i,
          x,
          y,
          z,
          w * (1.13 + 0.26 * wing),
          w * (1.45 + 0.69 * puff),
          -ax * 0.95 + 0.59 * puff,
          0.92 - 0.33 * u - 0.31 * Math.abs(wing),
          t * 0.74 + u * 0.63,
        )
      }
      fire.end(count)
      const n = warmup ? 17 : 41
      for (let i = 0; i < n; i++) {
        const u = (t * 1.39 + i * 0.7233) % 1
        const dx = Math.cos(i * 93.12 + u * 4.1),
          dz = Math.sin(i * 31.2 + u * 7.1)
        const k = warmup ? 1 - u : u
        const d = len + (length - len) * u
        if (warmup) projector.position.copy(start).addScaledVector(projector.up, dx * k)
        else projector.position.set(b.x + ax * d, 0.42 + 1.09 * u, b.z + az * d)
        projector.position.x += dx * k * 1.39
        projector.position.z += dz * k * 1.34
        projector.position.y += k * (0.55 + dz * 0.43)
        const size = 0.015 + 0.028 * ((i * 1.72) % 1)
        projector.rotation.set(0.29, i * 0.41, dx)
        projector.scale.set(size, size * (1.57 + k), size)
        projector.updateMatrix()
        embers.setMatrixAt(i, projector.matrix)
        embers.setColorAt(i, tint.setHex(i % 3 === 0 ? 0xffda87 : 0xf68329))
      }
      embers.count = n
      embers.instanceMatrix.needsUpdate = true
      if (embers.instanceColor) embers.instanceColor.needsUpdate = true
    },
  }
}
export function loss(g: Run): Visual {
  const root = new T.Group(),
    flame = glow(0xf4af43, 3.25, 0.44)
  const spot = ground(ring, 0xf8cf88, 0.065, 0.64)
  spot.scale.setScalar(0.8)
  const vestige = model(
    'lastBurn',
    (b) => {
      for (let i = 0; i < 7; i++) {
        const u = (i - 3) * 0.17
        b.block(
          i % 2 ? warm : 0xe8ac4f,
          u * 0.44,
          0.51,
          0.016 * i,
          0.038,
          0.87 + Math.cos(i * 1.87) * 0.39,
          0.039,
          -u * 0.77,
        )
      }
    },
    true,
  )
  root.position.set(g.grave!.x, 0, g.grave!.z)
  // The hollow rune uses the same enamel as the purse and retrieval notice.
  // Only this marker gets a standing crest. Ordinary drops are moving sparks.
  const crest = treasure(0)
  crest.rotation.x = -pitch
  crest.scale.setScalar(1.17)
  root.add(vestige, spot, flame, crest)
  return {
    root,
    update(t) {
      vestige.position.y = 0.068 + 0.053 * Math.sin(t * 4.36)
      crest.position.set(0,1.26 + 0.084*Math.sin(t*3.35),.16)
      spot.scale.setScalar(.82+.076*Math.sin(t*3.35))
      flame.position.y = 1
    },
  }
}
export function helper(a: Ally, g: Run): Visual {
  const root = new T.Group(),
    ally = residentModel(4, 2.21),
    spirit = ally.root
  const ghost = glow(0xffbd33, 3, 0.49)
  const strike = new Sweep()
  let px = a.x,
    pz = a.z,
    step = 0
  const health = ground(flat, 0xd9ae68, 0.03)
  const mark = ground(ring, 0xff8c5f, 0.076, 0.94)
  mark.scale.setScalar(0.81)
  root.add(mark)
  const shade = shadow(2.8)
  const model = new T.Group()
  model.name = 'companion-body'
  model.add(upright(spirit))
  root.add(shade, model, ghost, health, strike.mesh)
  return {
    root,
    update(t, _dt, lightAt) {
      root.visible = a.life > 0
      root.position.set(a.x, 0, a.z)
      model.position.set(0, 0, 0)
      const seized = g.clutch?.victim === 'ally'
      health.visible = !seized
      ghost.visible = !seized
      mark.visible = a.marked && !seized
      const slip = Math.sin((Math.PI * a.evading) / 0.33)
      spirit.position.y = 0.14 + 0.087 * Math.sin(t * 5.5) - 0.1 * slip
      const moved = Math.hypot(a.x - px, a.z - pz)
      step += moved * 3.16
      const prepare = 1 - T.MathUtils.smoothstep(a.cd, 0.06, 0.48)
      const stroke = T.MathUtils.smoothstep(a.cd, 1.56, 2.04)
      ally.animate(
        t,
        a.face.x,
        moved > 0.001 ? Math.sin(step) : 0,
        stroke * 0.77 - prepare * 0.68,
        a.face.z,
        true,
        lightAt(a),
      )
      spirit.rotation.z =
        (seized ? -0.51 * Math.sign(a.face.x) : 0) +
        (prepare * 0.146 - stroke * 0.235 + a.hurt * 0.88) * Math.sign(a.face.x) -
        slip * a.sidestep.x * 0.48
      px = a.x
      pz = a.z
      strike.trace(
        Math.atan2(a.face.x, a.face.z),
        1.33,
        a.cd > 1.56 ? (2.1 - a.cd) * 3.27 : 0,
        2.27,
        0.76,
        0xd59439,
        0xfde196,
        0.73,
      )
      if (seized) strike.hide()
      ghost.position.y = 1
      ghost.material.opacity = a.hurt > 0.21 ? 0.89 : 0.4 + 0.17 * slip
      health.position.set(0, 2.18, -1.55)
      health.rotation.x = -pitch
      health.scale.set((1.12 * a.life) / 8, 0.08, 1)
    },
  }
}
export function inhabitant(g: Run): Visual {
  const id = g.floor,
    root = new T.Group()
  const crowd = people(g.room).map((p) => {
    const o =
      p.id === 10 ? { root: piece('memoir', 1.84, 1.74), animate() {} } : residentModel(p.id, p.height)
    const fog = glow(p.id === 3 ? 0x54dbff : 0xffcc63, 3.32, 0.19)
    fog.position.set(p.x, 1.04, p.z - 0.58)
    const base = shadow(p.height * 1.34)
    const heel = shadow(p.height * (p.id === 1 || p.id === 9 ? 1.03 : 0.729))
    heel.scale.y *= 0.46
    heel.position.set(p.x, 0.034, p.z + 0.019)
    base.position.set(p.x, 0.019, p.z)
    const holder = new T.Group()
    holder.position.set(p.x, 0.015, p.z)
    holder.add(p.id === 10 ? o.root : upright(o.root))
    root.add(fog, base, heel, holder)
    return { p, o }
  })
  const rig = id === place.court ? piece('winch', 1.655, 1.51) : undefined
  const a = crankPos
  if (rig) {
    const foot = shadow(3.65)
    foot.position.set(a.x, 0.018, a.z)
    rig.position.set(a.x, 0, a.z)
    rig.userData.anchored = true
    root.add(rig, foot)
  }
  return {
    root,
    update(t, _dt, lightAt) {
      const hero = g.player
      for (const { p, o } of crowd) {
        o.animate(t, hero.x - p.x, 0, 0, hero.z - p.z, false, lightAt(p), p.id === 9 ? g.sound.fiddleTime : undefined)
      }
      if (rig && id === place.court) rig.scale.x = g.shortcut ? -1 : 1
    },
  }
}
