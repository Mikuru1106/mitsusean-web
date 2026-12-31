import { wheelCentre } from './regalia.ts'
import { upright } from './depth'
import * as T from 'three'
import { treasure } from './relic-art'
import { armament } from './guns'
import { gateKind } from './covenant'
import { embers } from './oaths'
import { model } from './carve'
import { goldenGrace } from './sights'
import { piece } from './paint'
import type { Firelight } from './relief'
import type { Point } from './routes'
import type { Kind, Relic } from './arsenal'
import { reach } from './smith'
import { makeFoe } from './cast'
import { prop } from '../dungeon/props'
import { coffer } from './joinery'
import { axis, pitch, up } from './hero'
import { leap, type Enemy } from './enemies'
import { rangeTell } from './danger'
import { Sweep } from './wake'
import { freeCounter } from './boss-tactics'
import { anticipation, activePhase, moves, weaponEdge } from './moves'
import { dist, normal, type Block, type Door } from './routes'
import type { Chest, Drop, Loot, Run, Shot } from './game'

export type Visual = {
  root: T.Object3D
  update: (t: number, dt: number, lightAt: (p: Point) => Firelight) => void
}
import { flat, glow, shadow } from './illumination'
export { flat, glow, shadow } from './illumination'
export const disk = new T.CircleGeometry(1, 40),
  ring = new T.RingGeometry(0.953, 1, 64)
const box = new T.BoxGeometry(),
  oct = new T.OctahedronGeometry(),
  orb = new T.SphereGeometry(1, 12, 8)
const cache = new Map<string, T.MeshBasicMaterial>()
export function paint(color: number, opacity = 1, over = false) {
  const key = color + '-' + opacity + '-' + over
  if (!cache.has(key))
    cache.set(
      key,
      new T.MeshBasicMaterial({
        color,
        opacity,
        transparent: opacity < 1 || over,
        depthWrite: !over && opacity === 1,
        depthTest: !over,
        side: T.DoubleSide,
      }),
    )
  return cache.get(key)!
}
export function ground(geom: T.BufferGeometry, c: number, y: number, opacity = 1) {
  const m = new T.Mesh(geom, paint(c, opacity))
  m.rotation.x = -Math.PI / 2
  m.position.y = y
  return m
}
function rect(
  parent: T.Group,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rot = 0,
  alpha = 1,
) {
  const block = new T.Mesh(box, paint(c, alpha))
  block.scale.set(w, h, d)
  block.position.set(x, y, z)
  block.rotation.z = rot
  parent.add(block)
  return block
}

// Flickering golden fog within the pointed opening, sampled in whole texels.
const lining = new T.ShaderMaterial({
  uniforms: { age: { value: 0 }, part: { value: 0 } },
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  vertexShader: `varying vec2 tex;
 void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader: `varying vec2 tex;
 uniform float age,part;
 float rand(vec2 p){return fract(sin(dot(p,vec2(123.34,550.13)))*43758.546);}
 float cloud(vec2 p){
   vec2 i=floor(p),q=fract(p);
   q=q*q*(3.-2.*q);
   return mix(mix(rand(i),rand(i+vec2(1,0)),q.x),mix(rand(i+vec2(0,1)),rand(i+1.),q.x),q.y);
 }
 void main(){
   vec2 uv=floor(tex*vec2(47.,56.))/vec2(47.,56.);
   float side=abs(uv.x-.5)*2.;
   float rim=1.-.32*side*side-.09*pow(side,6.)-uv.y;
   float dEdge=min(min(1.-side,uv.y*3.),rim*3.2);
   if (dEdge<=0.) discard;
   vec2 p=uv*vec2(6.,2.6)-vec2(.4,age*.84);
   p.x+=sin(p.y*2.+age)*.51+.44*cloud(p*1.5);
   float v=cloud(p)+.39*cloud(p*2.)+.14*cloud(p*5.7);
   float streak=pow(clamp(.5+.47*sin((uv.x+v*.21)*53.),0.,1.),10.);
   float d=clamp(v*.63+streak*.16+pow(side,6.)*.32+(1.-uv.y)*.28,0.,1.);
   vec3 c=mix(vec3(.38,.16,.02),vec3(1.,.61,.12),smoothstep(.11,.85,d));
   c=mix(c,vec3(1.,.95,.61),smoothstep(.76,1.,d));
   float fade=smoothstep(.0,.29,dEdge+.078*(v-.87));
   float strand=.36+.42*d+.16*streak;
   float opening=1.-part*(1.-smoothstep(.43,.97,side))*.93;
   gl_FragColor=vec4(c,fade*strand*opening);
 }`,
})
export function gateObject(g: Run, d: Door): Visual {
  const r = g.rooms[d.to],
    n = normal[d.side],
    north = d.side === 'N'
  const route = g.room.role === 'arena' && r.doors.some((l) => g.rooms[l.to].role === 'boss')
  const c = r.special
    ? { vault: 0xffdc8a, merchant: 0x72e6bf, gaol: 0xbca2ff }[r.special]
    : 
    r.role === 'boss'
      ? 0xffc459
      : route
        ? 0xffd461
        : r.role === 'shrine'
          ? 0x94e3d6
          : r.role === 'treasury'
            ? 0xdec1f2
            : r.role === 'hall' || (r.cleared && r.seen)
              ? 0x9ad5ef
              : 0xffd461
  const root = new T.Group(),
    open = new T.Group(),
    lock = new T.Group()
  root.add(open, lock)
  root.position.set(d.x, 0, d.z)
  root.rotation.y = Math.atan2(-n.x, -n.z)
  const portal = glow(c, north ? 3.48 : 3.01, 0.61)
  portal.position.set(0, north ? 1 : 0.31, 0.29)
  // Shift along the view ray in the *door's* frame. The entire falloff
  // stays above the paving without drawing through the player.
  const towardsEye = axis.clone().applyAxisAngle(new T.Vector3(0, 1, 0), -root.rotation.y)
  portal.position.addScaledVector(towardsEye, north ? 0.22 : 0.54)
  if (!north) portal.scale.y *= 0.56
  open.add(portal)
  const lockGlow = glow(0xc13e26, 3.24, 0.62)
  lockGlow.position.set(0, 0.76, 0.52)
  lockGlow.position.addScaledVector(towardsEye, 0.44)
  if (!north) lockGlow.scale.y *= 0.74
  lock.add(lockGlow)
  const arrows = new T.Group()
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const slash = rect(arrows, k === 0 ? 0xfff8d4 : c, s * 0.205, 0.102, k * 0.43, 0.53, 0.057, 0.124)
      slash.rotation.y = -s * 0.68
    }
  }
  open.add(arrows)
  const mist = north && (r.role === 'boss' || r.encounter === 'warden') && !r.cleared
  // A separate cool stone seal identifies a cache even at a side gate.
  // Face the carving toward the player camera, with the gate still on its
  // physical threshold. The ward shrinks only once the key is committed.
  const ward = gateKind(g, d) === 'seal' ? new T.Group() : undefined
  if (ward) {
    ward.position.set(0, 0, 0.39)
    const mask = model('seal-of-stone', (b) => {
      b.block(0x2c3042, 0, 0.10, 0, 0.95, 0.19, 0.7)
      b.block(0x998973, 0, 0.217, 0, 0.92, 0.064, 0.64)
      b.block(0x4d5060, 0, 0.42, 0, 0.69, 0.38, 0.58)
      b.gem(0xa2906d, 0, 0.68, 0, 0.98, 1.04, 0.64)
      b.block(0x252338, 0, 0.82, 0.33, 0.42, 0.17, 0.07)
      b.block(0x7e7977, 0, 1.03, 0, 0.87, 0.47, 0.64)
      b.block(0xbdb098, 0, 1.23, 0, 0.79, 0.09, 0.57)
      for (const s of signs) {
        b.block(0x393447, s * 0.21, 1.03, 0.33, 0.33, 0.19, 0.085, s * 0.3)
        b.block(0xffe59a, s * 0.21, 1.05, 0.39, 0.18, 0.07, 0.04, s * 0.3)
        b.block(0x81756a, s * 0.45, 1.25, 0.10, 0.18, 0.49, 0.29, -s * 0.47)
        b.block(0xc4b090, s * 0.51, 1.49, 0.10, 0.11, 0.24, 0.2)
        b.block(0xeee1bf, s * 0.15, 0.86, 0.409, 0.066, 0.136, 0.065)
      }
    }, true)
    mask.rotation.y = -root.rotation.y
    ward.add(mask)
    const halo = glow(0xb8daff, 2.5, 0.51)
    halo.position.y = 0.89
    ward.add(halo)
    for (let j = -5; j <= 5; j++) {
      const h = (north ? 2.42 : 1.43) - Math.abs(j) * 0.11
      rect(ward, 0xbfdaf5, j * (north ? 0.17 : 0.248), h / 2, -0.29, north ? 0.16 : 0.24, h, 0.08, 0, 0.41)
    }
    open.add(ward)
  }
  const panels: T.Group[] = []
  if (gateKind(g, d) === 'door') {
    for (const side of [-1, 1]) {
      const hinge = new T.Group()
      hinge.position.set(side * 1.04, 0, 0.27)
      const plank = model(
        'keep-gate',
        (b) => {
          for (let i = 0; i < 6; i++) {
            const x = (i + 0.5) * 0.17,
              h = 2.08 + Math.sin((Math.PI * i) / 10) * 0.42
            b.block([0x573829, 0x74533b, 0x4c3127][i % 3], x, h * 0.5, 0, 0.166, h, 0.15)
            b.block(0xa07548, x - 0.046, h * 0.5, 0.09, 0.017, h, 0.04)
          }
          for (let j = 0; j < 3; j++) {
            const y = 0.24 + j * 0.826
            b.block(0x342828, 0.51, y, 0.13, 1.01, 0.166, 0.075)
            b.block(0xa58251, 0.51, y + 0.05, 0.18, 1.01, 0.023, 0.044)
            for (let i = 0; i < 5; i++) b.gem(0xb89056, 0.104 + i * 0.197, y, 0.19, 0.057, 0.057, 0.045)
          }
          b.gem(0xc4944a, 0.75, 1.24, 0.21, 0.25, 0.37, 0.099)
          b.gem(0x443124, 0.75, 1.24, 0.28, 0.139, 0.244, 0.06)
        },
        true,
      )
      plank.scale.x = -side * 1.11
      hinge.add(plank)
      panels.push(hinge)
      open.add(hinge)
    }
  }
  const h = north ? 2.09 : 1.09
  const veil = mist ? new T.Mesh(flat, lining) : undefined
  if (veil) {
    // Stand the curtain inside the doorway. A camera-facing plane shifted
    // along the view ray used to cut straight through the actor's head.
    veil.position.set(0, 1.31, 0.32)
    veil.scale.set(1.94, 2.58, 1)
    veil.userData.projection = 'threshold'
    open.add(veil)
  }
  const fog = Array.from({ length: mist ? 0 : 11 }, (_, i) => {
    const x = (i - 5) * (north ? 0.154 : 0.229)
    return rect(open, c, x, 0.32, north ? 0.855 : 0.24, 0.04, 0.078, 0.04, 0.785, 0.872)
  })
  const span = north ? 1.92 : 3.17
  for (let i = -4; i <= 4; i++) rect(lock, 0x572544, (span * i) / 8, h * 0.48, 0.11, 0.096, h, 0.11)
  for (const s of signs) {
    rect(lock, 0x26192d, 0, h * 0.49, 0.19, span + 0.125, 0.135, 0.12, s * (north ? 0.57 : 0.24))
    rect(lock, 0xa94a33, 0, h * 0.49, 0.275, span + 0.125, 0.062, 0.066, s * (north ? 0.57 : 0.24))
  }
  rect(lock, 0xaa412c, 0, h * 0.52, 0.33, 0.66, 0.66, 0.115, 0.785)
  rect(lock, 0x440e2b, 0, h * 0.52, 0.41, 0.49, 0.49, 0.077, 0.785)
  rect(lock, 0xffc792, 0, h * 0.52 + 0.066, 0.49, 0.16, 0.17, 0.042)
  rect(lock, 0xffc792, 0, h * 0.52 - 0.072, 0.49, 0.08, 0.21, 0.042)
  return {
    root,
    update(t) {
      lock.visible = !!g.gateBlock(d)
      open.visible = !lock.visible
      arrows.visible = !mist && dist(g.player, d) > 2.06
      if (ward) {
        const t = g.rite?.kind === 'seal' && g.rite.to === d.to
          ? T.MathUtils.smoothstep(g.rite.age, 0.54, 0.99)
          : Number(!!r.unsealed)
        ward.visible = t < 1
        ward.scale.setScalar(1 - t)
        arrows.visible &&= !ward.visible
      }
      if (panels.length) {
        const t =
          g.rite?.kind === 'door' ? T.MathUtils.smoothstep(g.rite.age, 0.39, 1.44) : Number(g.path.entryOpen)
        const angle = T.MathUtils.lerp(-0.247, 1.44, t)
        panels[0].rotation.y = angle
        panels[1].rotation.y = -angle
        arrows.visible = arrows.visible && t > 0.89
      }
      const pulse = Math.sin(t * 3.7)
      arrows.position.z = 1.12 + 0.143 * pulse
      portal.material.opacity = 0.38 + pulse * 0.069
      if (veil) {
        lining.uniforms.age.value = t
        lining.uniforms.part.value =
          g.rite?.kind === 'fog'
            ? T.MathUtils.smoothstep(g.rite.age, 0, 0.62)
            : 0.047 * (1 - T.MathUtils.smoothstep(dist(g.player, d), 0.8, 3.33))
      }
      fog.forEach((b, i) => {
        const f = (t * 0.469 + i * 0.427) % 1
        const size = 0.22 + Math.sin(Math.PI * f) * 0.94
        b.scale.set(0.039 * size, 0.078 * size, 0.041 * size)
        b.position.y = (north ? 0.57 : 0.097) + f * (north ? 1.19 : 0.83)
        b.position.x = (i - 5) * (north ? 0.154 : 0.226) + 0.12 * Math.sin(2 * t + i * 2.12)
      })
    },
  }
}
const signs = [-1, 1]
const diamond = new T.RingGeometry(0.041, 0.081, 4)
const slashMark = new T.CircleGeometry(0.038, 6)
const fadingDust = (fade: { value: number }) => {
  const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  material.userData.fade = fade
  material.onBeforeCompile = (shader) => {
    shader.uniforms.ash = fade
    shader.vertexShader =
      'varying vec3 grain;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      grain=position;`,
      )
    shader.fragmentShader =
      'uniform float ash; varying vec3 grain;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float ashNoise=fract(sin(dot(floor(grain.xy*68.),vec2(32.316,74.914)))*1313.318);
      float edge=ashNoise*.76+clamp(grain.y+.52,0.,1.)*.24-ash;
      if(edge<0.)discard;
      outgoingLight=mix(outgoingLight*vec3(.92,.75,.61),vec3(1.,.62,.17),1.-smoothstep(0.,.107,edge));
      #include <opaque_fragment>`,
      )
  }
  return material
}
export function monster(g: Run, e: Enemy): Visual {
  const big = e.kind === 'king',
    sentry = e.kind === 'sentry',
    mage = e.kind === 'mage',
    gun = e.kind === 'gun'
  const h = big ? (g.miniboss ? 4.43 : 4.77) : sentry ? 3.57 : gun ? 1.78 : e.kind === 'slime' ? 1.93 : 2.53
  const root = new T.Group(),
    actor = makeFoe(g, e),
    model = actor.root
  const shade = shadow(e.r * (big ? 4.4 : 3.91)),
    heel = shadow(e.r * 2.09)
  const tell = rangeTell(g, e)
  root.add(tell.mesh)
  const steel = new Sweep(),
    eddy = new Sweep()
  const flash = glow(0xffcf87, 1.24, 0.7),
    mark = new T.Group(),
    focus = new T.Group(),
    bar = new T.Group()
  const target = new T.Mesh(diamond, paint(0xfff7dd, 1, true))
  target.scale.setScalar(1.39)
  const point = new T.Mesh(slashMark, paint(0xfffce2, 1, true))
  const outline = new T.Mesh(disk, paint(0x191326, 0.69, true))
  outline.scale.setScalar(0.116)
  focus.rotation.x = -pitch
  focus.add(outline, target, point)
  outline.renderOrder = 8
  target.renderOrder = point.renderOrder = 9
  const hp = new T.Mesh(flat, paint(0xb24132)),
    posture = new T.Mesh(flat, paint(0xc5985c)),
    frame = new T.Mesh(flat, paint(0x110e19))
  bar.add(frame, hp, posture)
  const width = sentry ? 1.78 : 1.09
  frame.scale.set(width + 0.068, 0.131, 1)
  hp.position.set(0, 0.016, 0.012)
  posture.position.set(0, -0.037, 0.017)
  bar.rotation.x = -pitch
  const flare = rect(mark, 0xfff7d5, 0, 0, 0, 0.062, 0.57, 0.035)
  const cross = rect(mark, 0xffe4a5, 0, 0, 0, 0.41, 0.048, 0.035)
  const edge = rect(mark, 0xffe4a5, 0, 0, 0, 0.41, 0.048, 0.035)
  mark.add(flash)
  const halo = glow(0xffcd65, 1.6, 0.55)
  const tracer = ground(flat, 0xfcbb72, 0.071, 0.42)
  root.add(shade, heel, gun ? model : upright(model), focus, mark, steel.mesh, eddy.mesh, bar, tracer, halo)
  const fade = { value: 0 }
  let dust: T.MeshBasicMaterial | undefined
  let turn = 1
  return {
    root,
    update(t, _dt, lightAt) {
      root.position.set(e.x, 0, e.z)
      tell.update()
      const progress = anticipation(e)
      const step = activePhase(e)
      const s = moves[e.attack],
        form = s.form
      const fall = leap(e)
      const executed = g.duel.executing === e
      const dead = e.hp <= 0 && !(executed && g.duel.age < g.duel.contact),
        selected = g.duel.lock === e
      const stun = e.stun > 0 && !executed
      const charging = e.wind > 0 && !dead
      const q =
        e.swing > 0
          ? step
          : e.land > 0
            ? 1 + Math.max(0, (e.follow ? 0.204 : Math.min(0.6, s.rest * 0.72)) - e.land) * 3.97
            : 0
      const appear = T.MathUtils.smoothstep(e.born, 0, 0.29)
      const strafe = e.face.x,
        direction = Math.atan2(e.aim.x, e.aim.z)
      if (Math.abs(strafe) > 0.22) turn = Math.sign(strafe)
      const blade = weaponEdge(e, 0)
      const flashPower = charging ? Math.max(0, 1 - Math.abs(e.wind - s.lock) / 0.154) : 0
      const diving = e.attack === 'burrow' && charging
      const airborne = diving ? 0 : fall * (g.miniboss ? 1.74 : 1.53)
      const shadeScale = e.r * (big ? 4.7 : 3.99) * (1 - 0.19 * fall)
      const height = h + airborne
      shade.scale.set(shadeScale * 1.19, shadeScale * 0.603, 1)
      shade.position.set(0.019, 0.012, 0.024)
      if (charging && form === 'leap') {
        const phase = T.MathUtils.smoothstep(progress, 0.33, 0.88)
        heel.position.set((e.zone.x - e.x) * phase, 0.023, (e.zone.z - e.z) * phase)
        heel.scale.set(1 + phase * 2.51, 1 + phase * 2.78, 1)
      } else {
        heel.position.set(0, 0.023, -0.017)
        heel.scale.set(e.r * (big ? 3.62 : 3.41), e.r * (big ? 0.816 : 0.973), 1)
      }
      if (dead) {
        const timer = g.killsFade.find((k) => k.who === e)?.time || 0
        fade.value = T.MathUtils.smoothstep(timer, 0.11, big ? 1.49 : 0.64)
        if (!dust) dust = fadingDust(fade)
        const material = dust
        model.traverse((a) => {
          if (a instanceof T.Mesh && a.geometry.hasAttribute('color')) {
            a.material = material
            a.userData.ashes = true
          }
        })
        model.rotation.x = 0.47 * fade.value
        model.rotation.z = -0.23 * turn * fade.value
        model.position.y = -0.54 * fade.value
        model.scale.y = 1 - 0.42 * fade.value
        shade.scale.multiplyScalar(1 - fade.value)
        heel.scale.multiplyScalar(1 - fade.value)
        bar.visible = mark.visible = focus.visible = halo.visible = tracer.visible = false
        steel.hide()
        eddy.hide()
        return
      }
      model.scale.setScalar((0.66 + 0.34 * appear) * (big ? 1.014 : g.gaolActive ? 1.24 : e.captain ? 1.16 : 1))
      actor.update(t + e.seed, e.moving, e.face.x, e.face.z, progress, e.flash > 0, lightAt(e))
      if (big && g.bound > 0) {
        const bind =
          T.MathUtils.smoothstep(2.82 - g.bound, 0, 0.14) * T.MathUtils.smoothstep(g.bound, 0, 0.29)
        model.scale.y *= 1 - 0.29 * bind
      }
      if (diving) {
        const depth =
          T.MathUtils.smoothstep(progress, 0.18, 0.35) * (1 - T.MathUtils.smoothstep(progress, 0.91, 0.994))
        model.scale.y *= 1 - depth * 0.999
        model.scale.x *= 1 - depth * 0.54
      }
      model.visible = !(diving && progress > 0.34 && progress < 0.943)
      focus.visible = !executed && selected && !g.shield && appear > 0.69 && model.visible
      focus.position
        .copy(up)
        .multiplyScalar(height * (stun ? 0.41 : 0.56))
        .addScaledVector(axis, 1.53)
      const open = stun && g.canExecute(e)
      focus.scale.setScalar((open ? 1.43 : 1) * (big ? 1 : 0.86))
      target.material = open ? paint(0xffb648, 1, true) : paint(0xfffbe1, 1, true)
      halo.visible = open || (g.shield && big && g.graft > 1.9)
      if (halo.visible) {
        halo.position.copy(focus.position).addScaledVector(axis, -0.99)
        if (!stun) halo.position.x += 1.8
        halo.scale.setScalar(stun ? 1.22 : 3.6)
        halo.material.opacity = stun
          ? 0.43 + 0.19 * Math.sin(t * 12)
          : 0.36 * Math.sin((Math.PI * (g.graft - 1.9)) / 1.96)
      }
      if (freeCounter(g, e)) {
        halo.visible = true
        halo.position.copy(focus.position).addScaledVector(axis, 0.49)
        halo.scale.setScalar(1.47 + 0.23 * Math.cos(t * 14))
        halo.material.opacity = 0.37 + 0.14 * Math.sin(t * 14)
        target.material = paint(0xffd57c, 1, true)
      }
      const shieldLift = charging && e.attack === 'greatshield'
      if ((e.mirror || shieldLift) && !stun) {
        halo.visible = true
        halo.position.set(e.face.x * 0.64, 1.82, e.face.z * 0.72 + 0.26).addScaledVector(axis, 1.06)
        halo.scale.setScalar(shieldLift ? 1.26 + 1.73 * progress : 2.71 + 0.21 * Math.sin(t * 16))
        halo.material.opacity = shieldLift ? 0.31 + 0.61 * progress : 0.71 + 0.12 * Math.sin(t * 13)
      }
      bar.visible =
        g.hp > 0 &&
        !executed &&
        !big &&
        !sentry &&
        !g.gaolActive &&
        !e.captain &&
        appear > 0.84 &&
        (e.hp < e.max || selected || e.guard)
      if (bar.visible) {
        bar.position
          .copy(up)
          .multiplyScalar(height + 0.046)
          .addScaledVector(axis, 0.4)
        hp.scale.set((width * Math.max(0, e.hp)) / e.max, 0.063, 1)
        hp.position.x = (hp.scale.x - width) / 2
        posture.visible = e.poise > 0.24 || stun
        posture.scale.set(stun ? width : width * Math.min(1, e.poise / e.balance), 0.024, 1)
        posture.position.x = (posture.scale.x - width) / 2
      }
      // The glint marks commitment, just as the last aim adjustment ends.
      mark.visible = g.hp > 0 && charging && (flashPower > 0.016 || form === 'bolt')
      if (mark.visible) {
        const unguardable = s.guard === 'evade'
        const ax = big ? (g.miniboss ? -turn : turn) : turn
        const ox = big
          ? form === 'bite' || form === 'flame' || form === 'rain'
            ? ax * 2.42
            : -1.36 * ax
          : gun
            ? e.face.x
            : mage
              ? 0.52 * turn
              : -0.416 * turn
        const oy = big
          ? form === 'bite' || form === 'flame' || form === 'rain'
            ? 1.79
            : form === 'sweep'
              ? 2.24
              : 3.62
          : gun
            ? 1.23
            : mage
              ? 1.28
              : 1.69
        mark.position
          .copy(up)
          .multiplyScalar(oy + airborne)
          .addScaledVector(axis, 1.61)
        mark.position.x = ox + 0.14 * blade.x
        if (e.attack === 'rearKick') {
          mark.position.set(e.aim.x * 1.01, 0.94, e.aim.z * 0.94).addScaledVector(axis, 1.94)
        }
        // The shapes carry the warning even when red and gold look alike.
        // A star invites a parry, a long bar means brace, an X means evade.
        const brace = s.guard === 'brace' || form === 'bolt'
        mark.rotation.set(-pitch, 0, unguardable ? Math.PI * 0.25 : 0)
        const glowScale = (form === 'bolt' ? 0.32 * progress : 0) + flashPower * (big ? 1.5 : 0.91)
        flash.material.color.setHex(unguardable ? 0xfb3516 : brace ? 0xe28f27 : mage ? 0x81cace : 0xffd090)
        flash.scale.setScalar(glowScale * (unguardable ? 2.26 : 1.88))
        flash.material.opacity = 0.67 + 0.24 * flashPower
        flare.scale.y = (brace ? 0.165 : 0.54) * glowScale
        cross.scale.x = (unguardable ? 0.54 : brace ? 0.72 : 0.365) * glowScale
        cross.scale.y = unguardable ? 0.075 : brace ? 0.118 : 0.05
        flare.material = cross.material = paint(unguardable ? 0xff795b : brace ? 0xffc563 : 0xfff6cf)
        // Keep the universal bar/X code. A second ridge marks a summoned
        // sword, a heavy cap the hammer, a short spark the dagger.
        const sacredBlade = ['cleave', 'holy', 'goldenThrust'].includes(e.attack)
        edge.visible = sacredBlade || e.attack === 'hammer'
        if (edge.visible) {
          edge.position.y = 0.146 * glowScale
          edge.scale.set((sacredBlade ? 0.63 : 0.41) * glowScale, sacredBlade ? 0.056 : 0.22, 0.035)
          edge.material = cross.material
        }
        if (e.attack === 'dagger') cross.scale.x *= 0.64
      }
      tracer.visible = g.hp > 0 && charging && gun && e.wind <= s.lock + 0.29
      if (tracer.visible) {
        const len = Math.min(dist(g.player, e) + 1.6, 19)
        tracer.position.set(e.aim.x * len * 0.5, 0.058, e.aim.z * len * 0.5)
        tracer.scale.set(0.023 + 0.016 * flashPower, len, 1)
        tracer.rotation.set(-Math.PI / 2, direction, 0, 'YXZ')
      }
      steel.hide()
      eddy.hide()
      if (g.hp > 0 && q > 0 && q < 1.36 && !stun && !g.shield) {
        const gold =
          big &&
          g.miniboss &&
          ['knife', 'castBack', 'hammer', 'goldenThrust', 'holy', 'cleave', 'dagger', 'flurry'].includes(
            e.attack,
          )
        const tinge = gold ? 0xffda6e : 0xc77543
        const rim = gold ? 0xfff2ba : 0xf2cb91
        if (form === 'sweep' || form === 'spin') {
          steel.trace(
            direction,
            s.arc * s.side,
            q,
            s.reach,
            big ? 0.98 : 0.64,
            tinge,
            rim,
            0.88,
            big ? 0.52 : 0.19,
          )
          if (form === 'spin')
            eddy.trace(
              direction + 1.74,
              s.arc * s.side,
              q,
              s.reach * 0.86,
              0.27,
              0x8c9b9e,
              0xddd9c7,
              0.67,
              0.49,
            )
        } else if (form === 'stab' || form === 'overhead') {
          steel.trace(
            direction,
            0,
            q,
            s.reach,
            form === 'stab' ? 0.79 : 0.16,
            tinge,
            rim,
            0.95,
            form === 'stab' ? 0.04 : big ? 2.53 : 1.66,
            true,
          )
        } else if (form === 'rush') {
          steel.trace(direction + Math.PI, 0.41, q, s.step * 0.48, 0.29, 0x9e8659, 0xcfc099, 0.41, 0.19)
        }
      }
    },
  }
}
export function obstacle(g: Run, b: Block): Visual {
  const root = new T.Group()
  const kind = b.kind
  const special = kind === 'tree' || kind === 'table' || kind === 'font'
  const small = kind === 'crate' || kind === 'barrel' || kind === 'urn'
  const reflected = Math.sin(b.x * 5.41 + b.z * 4.38) < 0
  const indoor = g.room.role === 'hall' || g.floor === 21 || g.floor === 17
  const model = small
    ? piece(
        kind,
        kind === 'crate' ? 1.28 : kind === 'barrel' ? 1.081 : 1.062,
        kind === 'crate' ? 1.307 : kind === 'barrel' ? 1.32 : 1.19,
        reflected,
      )
    : kind === 'font'
      ? goldenGrace(g.floor === 20)
      : kind === 'table'
        ? piece('table', b.r * 2, b.r * 1.478)
        : kind === 'tree'
          ? piece(b.z > 0 ? 'oak' : 'sapling', 4.38, 4.21, b.x < 0)
          : kind === 'pillar'
            ? indoor
              ? piece('column', 1.64, 3.35, reflected)
              : piece('stump', 2.01, 1.72 + 0.47 * Math.abs(Math.cos(b.x + 1.8 * b.z)), reflected)
            : prop(kind)
  root.position.set(b.x, 0, b.z)
  model.rotation.y = special || small || b.kind === 'pillar' ? 0 : Math.sin(b.x * 3.18 + b.z) * 0.29
  const dormant = kind === 'font' ? embers() : undefined
  if (dormant) root.add(dormant)
  const aura = kind === 'font' ? glow(0xffc03c, 3, 0.65) : undefined
  if (aura) {
    aura.position.set(0, 1.84, 0.3)
    root.add(aura)
  }
  const scale = b.kind === 'tree' && g.room.role === 'fork' ? 1.14 : 1
  model.scale.setScalar(scale)
  model.userData.anchored = true
  const contact = shadow(special ? b.r * (kind === 'table' ? 2.89 : 3.41) : kind === 'pillar' ? 2.55 : 2.72)
  contact.position.z = -0.09
  root.add(model, contact)
  if (small || kind === 'pillar' || kind === 'tree') {
    // The contact belongs to the base, not the full canopy or crown.
    const width = kind === 'tree' ? 2.08 * scale : kind === 'pillar' ? (indoor ? 2.08 : 2.42)
      : kind === 'crate' ? 2.04 : kind === 'urn' ? 1.43 : 1.66
    const foot = shadow(width)
    foot.position.set(0, 0.031, 0.034)
    foot.scale.y *= kind === 'tree' || kind === 'pillar' ? 0.39 : 0.51
    root.add(foot)
  }
  return {
    root,
    update(t) {
      if (aura && dormant) {
        const active = g.floor === 20 ? g.towerLit : g.room.lit
        const u = active
          ? g.rite?.kind === 'discover' || g.rite?.kind === 'restore'
            ? T.MathUtils.smoothstep(g.rite.age / g.rite.span, 0.48, 0.8)
            : 1
          : 0
        dormant.visible = u < 0.99
        model.visible = u > 0.01
        model.scale.setScalar(0.073 + 0.927 * u)
        aura.position.y = 0.43 + 1.41 * u
        aura.material.opacity = (0.54 + 0.107 * Math.sin(t * 4.6)) * (0.33 + 0.67 * u)
      }
    },
  }
}
export function chestVisual(g: Run, b: Chest): Visual {
  const root = new T.Group(),
    c = coffer()
  const aureole = glow(0xffac51, 2.48, 0.12),
    seam = glow(0xffcc74, 0.69, 0.38)
  const shade = shadow(3.16),
    heel = shadow(2.38)
  heel.scale.y *= 0.616
  heel.position.set(0, 0.027, 0)
  const pulse = ground(ring, 0xf3c684, 0.044, 0.48)
  pulse.scale.set(1.12, 0.839, 1)
  root.position.set(b.x, 0, b.z)
  c.root.userData.anchored = true
  root.add(c.root, shade, heel, aureole, seam, pulse)
  aureole.position.set(0, 0.82, 0.083)
  seam.position.set(0, 0.79, 0.669)
  return {
    root,
    update(t) {
      const nearby = dist(b, g.player) < 1.96
      const time = b.open ? b.age : 0
      const lift = T.MathUtils.smoothstep(time, 0.057, 0.411)
      const flash = b.open ? Math.sin(Math.min(1, time / 0.66) * Math.PI) ** 2 : 0
      const breath = 0.5 + 0.5 * Math.sin(t * 3.06)
      c.hinge.rotation.x =
        -1.965 * lift - 0.123 * Math.sin(Math.PI * T.MathUtils.smoothstep(time, 0.341, 0.603))
      // Heavy wood rests on the floor. Only the clasp glints at idle.
      const size = b.open ? 1 : T.MathUtils.smoothstep(b.age, 0, 0.296)
      c.root.scale.setScalar(size)
      c.coins.visible = !b.open || time < 0.51
      pulse.visible = !b.blessed && !b.open && nearby
      aureole.material.opacity = b.open ? 0.422 * flash : 0.094 + 0.041 * breath
      seam.material.opacity = b.open ? 0.63 * flash : 0.161 + 0.19 * breath
    },
  }
}
export function pickup(o: Loot): Visual {
  const root = new T.Group(),
    spin = new T.Group()
  const aura = glow(0x7cbfcf, 1.98, 0.18),
    mark = ground(ring, 0xa0d2d4, 0.034, 0.485)
  const sh = shadow(1.96)
  sh.scale.y *= 0.437
  root.add(spin, aura, mark, sh)
  let kind: Kind | undefined, relic: Relic | undefined
  return {
    root,
    update(t) {
      if (kind !== o.item.kind || relic !== o.item.relic) {
        relic = o.item.relic
        kind = o.item.kind
        spin.clear()
        const item = armament(kind, relic)
        const bow = kind === 'motor' || kind === 'bow'
        item.rotation.set(bow ? -0.074 : -0.147, 1.274, bow ? 0.53 : -0.018, 'YXZ')
        item.position.x = relic
          ? -0.37 * reach[relic]
          : kind === 'disc'
            ? -0.286
            : kind === 'blade'
              ? -0.58
              : bow
                ? -0.326
                : -0.454
        item.scale.multiplyScalar(relic && reach[relic] < 1.2 ? 1.31 : bow ? 1.074 : 1.045)
        spin.add(item)
      }
      const k = T.MathUtils.clamp((o.age - (o.reward ? 0.116 : 0)) / 0.531, 0, 1)
      const flight = (1 - k) * k
      const hop = Math.sin(Math.PI * T.MathUtils.smoothstep(k, 0.8, 1))
      const settle = Math.sin(t * 3.27 + o.x)
      root.position.set(o.from.x + (o.x - o.from.x) * k, 0, o.from.z + (o.z - o.from.z) * k)
      spin.position.y =
        (relic === 'axe' || relic === 'halberd' ? 0.586 : 0.41) +
        0.043 * settle +
        (o.reward ? 0.616 : 0.36) * (1 - k) +
        4.92 * flight +
        0.082 * hop
      spin.rotation.z = -(1 - k) * Math.PI * 1.95 + 0.025 * settle
      spin.scale.setScalar(T.MathUtils.smoothstep(o.age, 0, o.reward ? 0.228 : 0.113))
      aura.position.y = spin.position.y
      aura.material.opacity = 0.174 + 0.031 * settle + flight * 0.387
      mark.scale.set(0.75 + 0.031 * settle, 0.495 + 0.013 * settle, 1)
      mark.visible = k > 0.81
    },
  }
}
export function dropVisual(o: Drop): Visual {
  const root = new T.Group(),
    inner = new T.Group()
  if (o.heart) {
    const flask = treasure(2)
    flask.scale.setScalar(0.85)
    inner.rotation.x = -pitch
    inner.add(flask)
  }
  // Currency leaves a stream of light. Only consumables are physical icons.
  const aura = glow(o.heart ? 0xff4325 : 0xffc457, o.heart ? 1.28 : 0.68, o.heart ? 0.53 : 0.43)
  root.add(inner, aura)
  return {
    root,
    update(t) {
      root.position.set(o.x, 0.4 + 0.08 * Math.sin(t * 6 + o.x) + Math.max(0, 1 - o.age * 2) * 0.6, o.z)
      const fade = Math.min(1, 0.34 + o.age * 4.8)
      inner.scale.setScalar(fade)
      aura.material.opacity = (o.heart ? 0.45 : 0.36) + 0.07 * Math.sin(t * 5.2 + o.z)
    },
  }
}

const crescent = new T.RingGeometry(0.75, 1, 18, 1, -1.03, 2.06)
export function projectile(b: Shot): Visual {
  const root = new T.Group()
  if (b.foe) {
    if (b.kind === 'storm') {
      const wing = new T.Group()
      const large = b.power > 1
      const edge = large ? 0xffd583 : 0xffe9be
      const inner = large ? 0xff8f39 : 0xe8aa62
      const pieces: T.Mesh[] = []
      // A swept gilt edge against a cool second arc. Keep the brightest
      // segment over the real hit point. Trailing flecks do no damage.
      for (let j = -5; j <= 5; j++) {
        const z = -j * j * 0.013
        const x = j * 0.087
        const q = rect(wing, j % 3 === 0 ? 0xfff9df : edge, x, 0, z, 0.132, 0.086, 0.138)
        q.rotation.y = j * 0.203
        pieces.push(q)
        rect(wing, inner, x, -0.017, z - 0.071, 0.147, 0.098, 0.149).rotation.y = q.rotation.y
        rect(wing, 0x9a937f, x, 0.041, z - 0.274, 0.117, 0.054, 0.088, 0, 0.68).rotation.y = q.rotation.y
      }
      wing.rotation.y = Math.atan2(b.v.x, b.v.z)
      const light = glow(inner, 1.79, 0.71)
      root.add(wing, light)
      return {
        root,
        update(t) {
          root.position.set(b.x, 0.61, b.z).addScaledVector(axis, 4.79)
          wing.rotation.order = 'YXZ'
          wing.rotation.z = (large ? -0.56 : 0.4) + 0.21 * Math.sin(t * 17)
          for (let i = 0; i < pieces.length; i++) pieces[i].position.y = 0.04 * Math.sin(t * 27 + i * 0.6)
        },
      }
    }
    const short = b.kind === 'quarrel'
    const metal = b.kind === 'bolt' || short
    const color = short ? 0xff6b41 : metal ? 0xf88945 : 0xffc44e
    const steel = short ? 0xffefd7 : 0xffe2a0
    const arrow = new T.Group()
    if (metal) {
      rect(arrow, 0x2d2021, 0, 0, -0.43, 0.105, 0.104, 1.65)
      rect(arrow, 0xcf8643, 0, 0.027, -0.42, 0.055, 0.082, 1.6)
      for (const i of signs) {
        const feather = rect(arrow, 0xb75328, i * 0.064, 0, -1.12, 0.072, 0.092, 0.34)
        feather.rotation.y = -i * 0.29
      }
      for (const d of [-0.98, -0.11, 0.12]) rect(arrow, 0xe4c384, 0, 0, d, 0.158, 0.159, 0.069)
    } else {
      rect(arrow, 0xcc7925, 0, 0, -0.32, 0.066, 0.081, 0.46)
      rect(arrow, 0xffd675, 0, 0, -0.207, 0.447, 0.06, 0.094)
    }
    const bevel = new T.Mesh(oct, paint(short ? 0xc4432a : 0xaf5f21))
    bevel.scale.set(short ? 0.224 : 0.159, 0.137, metal ? 0.39 : 0.45)
    bevel.position.z = 0.164
    if (short) arrow.scale.set(0.917, 0.95, 0.674)
    const gleam = bevel.clone()
    gleam.material = paint(steel)
    gleam.position.y = 0.057
    gleam.scale.x *= 0.62
    arrow.add(bevel, gleam)
    for (const i of signs) {
      const line = rect(arrow, color, i * 0.103, 0, -0.47, 0.032, 0.029, short ? 1.047 : 0.51, 0, 0.57)
      line.rotation.y = i * 0.14
    }
    arrow.rotation.y = Math.atan2(b.v.x, b.v.z)
    const light = glow(color, short ? 1.24 : 0.88, 0.71)
    root.add(arrow, light)
    return {
      root,
      update(t) {
        root.position.set(b.x, 0.79, b.z).addScaledVector(axis, 4.97)
        light.material.opacity = 0.65 + 0.12 * Math.sin(t * 14)
        arrow.rotation.z = metal ? 0 : 0.24 * Math.sin(t * 17)
      },
    }
  }
  if (b.kind === 'round' && b.owner && ['motor', 'bow', 'scatter'].includes(b.owner.kind)) {
    const light = b.owner.kind === 'motor', cannon = b.owner.kind === 'scatter'
    const tip = cannon && b.siege ? 0xff834b : b.bodkin ? 0xffe39a : 0xd9eff0
    const shaft = new T.Group()
    root.add(shaft)
    rect(shaft, 0x2e2024, 0, 0, -0.45, 0.084, 0.084, 1.22)
    rect(shaft, cannon ? 0xb88547 : 0xb47443, 0, 0.032, -0.45, 0.064, 0.065, 1.2)
    for (const side of signs) {
      rect(shaft, light ? 0xffc283 : 0x9ee9e7, 0.067 * side, 0, -0.947, 0.06, 0.05, 0.309).rotation.y = -side * 0.31
    }
    for (const z of [-0.78, -0.15]) rect(shaft, 0xffdaad, 0, 0, z, 0.116, 0.12, 0.045)
    const point = new T.Mesh(oct, paint(tip))
    point.scale.set(cannon ? 0.194 : 0.14, 0.092, cannon ? 0.316 : 0.236)
    point.position.z = 0.076
    shaft.add(point)
    if (cannon) rect(shaft, 0x93745a, 0, 0, -0.22, 0.19, 0.198, 0.31)
    if (b.bodkin) shaft.add(glow(tip, cannon ? 1.56 : 0.85, 0.61))
    shaft.scale.setScalar(light ? 0.74 : cannon ? 1.53 : 1.12)
    return {
      root,
      update() {
        root.visible = !b.wait
        root.position.set(b.x, 0.8, b.z)
        shaft.rotation.y = Math.atan2(b.v.x, b.v.z)
      },
    }
  }
  const wheel = b.kind === 'wheel',
    moon = b.kind === 'moon'
  const c = b.kind === 'comet' ? 0x7bb9cf : b.kind === 'spark' ? 0x85c6b0 : 0xf8bd56
  if (b.kind === 'hatchet') {
    const axe = new T.Group()
    const grip = new T.Mesh(box, paint(0x9b582c))
    grip.scale.set(0.064, 0.86, 0.092)
    const head = new T.Mesh(box, paint(0xffd982))
    head.scale.set(0.5, 0.21, 0.12)
    head.position.set(0.13, 0.29, 0)
    const blade = new T.Mesh(box, paint(0xfff9dd))
    blade.scale.set(0.095, 0.38, 0.14)
    blade.position.set(0.36, 0.29, 0)
    axe.add(grip, head, blade)
    axe.rotation.x = -pitch
    root.add(axe, glow(0xffa428, 1.54, 0.49))
  } else if (wheel) {
    const blade = armament('disc')
    blade.position.z = -wheelCentre
    root.add(blade, glow(0x5ffeff, 1.56, 0.66))
  } else if (moon) {
    const m = ground(crescent, 0x8fefff, 0, 0.92)
    m.scale.setScalar(0.99)
    root.add(m, glow(0x75edff, 1.6))
  } else {
    const shell = new T.Mesh(orb, paint(c))
    const core = new T.Mesh(orb, paint(0xfffae0))
    const tail = new T.Mesh(orb, paint(c, 0.45))
    tail.position.z = -1.36
    tail.scale.set(0.65, 0.61, 2.35)
    core.scale.setScalar(0.57)
    root.scale.setScalar(b.r)
    root.add(shell, core, tail, glow(c, 6.19, 0.65))
    const a = Math.atan2(b.v.x, b.v.z)
    core.position.copy(axis).multiplyScalar(0.76)
    shell.scale.z = b.kind === 'comet' ? 2.32 : 1.68
    core.scale.z = 1.34
    shell.rotation.y = core.rotation.y = a
    tail.position.applyAxisAngle(T.Object3D.DEFAULT_UP, a)
    tail.rotation.y = a
  }
  return {
    root,
    update(t) {
      root.position.set(b.x, 0.76, b.z)
      if (b.kind === 'hatchet') root.children[0].rotation.z = -t * 24
      if (wheel) root.rotation.y = t * 21
      if (moon) root.rotation.y = Math.atan2(b.v.x, b.v.z) - Math.PI / 2
    },
  }
}
