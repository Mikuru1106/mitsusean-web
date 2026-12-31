import * as T from 'three'
import { bearer } from './carriers'
import { pitch } from './hero'
import { model, warm, white, gold, sides } from './carve'
import { type Beam, type Enemy, beamAngle, leap } from './enemies'
import { liftAt, releaseAt } from './dragon'
import { moves, activePhase, stormAttack } from './moves'
import { place } from './routes'
import type { Run } from './game'
import { turret } from './machines'
import { sculpted, type Firelight } from './relief'
import { soldierEdge, riderAegis, roundGuard, graftCuff, kiteGuard, forgeBlock, forgeHammer } from './wargear'
import { armament } from './guns'
import { drawBow } from './crossbow'
import { tradingRange } from './tale'
export { castReady } from './turnaround'
export { sculpted } from './relief'
const body = 9,
  omen = 10,
  axe = 11,
  dragon = 12

// Hand-built weapons live in the actor's camera-facing joint plane. Their
// pivot is the grip and their depth is independent of the body and cloak.
function staff() {
  return model('briar', (b) => {
    // Ring loft along the crooked heartwood. Continuous grain and a single
    // inked silhouette from ferrule to fork, including the reverse face.
    type Node = [number, number, number, number?]
    const wood = [0x59303a, 0x844e42, 0xab7452, 0xe1a569, 0x99624b, 0x70403b, 0x462537, 0x422538]
    const twig = (nodes: Node[]) => {
      const point = new T.Vector3(),
        normal = new T.Vector3(),
        tangent = new T.Vector3()
      const shade = new T.Color()
      for (const shadow of [false, true]) {
        const first = b.verts.length / 3
        nodes.forEach(([x, y, r, z = 0], i) => {
          const before = nodes[Math.max(0, i - 1)],
            after = nodes[Math.min(nodes.length - 1, i + 1)]
          tangent.set(after[1] - before[1], before[0] - after[0], 0).normalize()
          for (let j = 0; j < 8; j++) {
            const theta = (j * Math.PI) / 4 + 0.076 * i
            const width = (r + (shadow ? 0.041 : 0)) * (1 + 0.086 * Math.cos(i * 1.728 + 2 * theta))
            normal.copy(tangent).multiplyScalar(Math.cos(theta))
            normal.z = Math.sin(theta)
            point.copy(normal).multiplyScalar(width)
            b.verts.push(x + point.x, y + point.y, z + point.z)
            b.normals.push(normal.x, normal.y, normal.z)
            shade
              .setHex(shadow ? 0x281929 : wood[j])
              .multiplyScalar(shadow ? 1 : 0.943 + 0.119 * Math.cos(i * 1.7 + j))
            b.paint.push(shade.r, shade.g, shade.b)
            if (!i) continue
            const a = first + 8 * (i - 1) + j,
              p = first + 8 * (i - 1) + ((j + 1) % 8)
            if (shadow) b.idx.push(a, p, a + 8, p, p + 8, a + 8)
            else b.idx.push(a, a + 8, p, p, a + 8, p + 8)
          }
        })
      }
    }
    twig([
      [0.01, -1.34, 0.009],
      [0.014, -1.3, 0.105],
      [0.078, -1.184, 0.115],
      [0.063, -1.042, 0.077],
      [-0.021, -0.732, 0.081],
      [0.025, -0.434, 0.064],
      [0, -0.29, 0.081],
      [0, 0.309, 0.086],
      [-0.051, 0.728, 0.082],
      [0.017, 0.908, 0.084],
      [0.131, 1.062, 0.092],
      [0.106, 1.16, 0.081],
      [0.011, 1.29, 0.087],
      [-0.031, 1.477, 0.11],
      [-0.008, 1.59, 0.098],
      [0.11, 1.771, 0.124],
      [0.085, 1.897, 0.139],
      [-0.098, 2.044, 0.149],
      [-0.223, 2.165, 0.118],
      [-0.26, 2.343, 0.103],
      [-0.176, 2.507, 0.084],
      [0.055, 2.621, 0.063],
      [0.206, 2.637, 0.017],
    ])
    twig([
      [0.076, 1.78, 0.05],
      [0.254, 1.957, 0.116],
      [0.333, 2.139, 0.12],
      [0.274, 2.303, 0.081],
      [0.141, 2.351, 0.063],
      [0.051, 2.34, 0.018],
    ])
    twig([
      [0.034, 1.768, 0.036, 0.02],
      [-0.183, 1.889, 0.087, 0.062],
      [-0.279, 2.044, 0.067, 0.039],
      [-0.457, 2.11, 0.01],
    ])
    twig([
      [0.228, 2.069, 0.043],
      [0.417, 2.186, 0.076],
      [0.547, 2.437, 0.016],
    ])
    twig([
      [-0.225, 2.345, 0.042],
      [-0.373, 2.478, 0.063],
      [-0.417, 2.711, 0.012],
    ])
    twig([
      [-0.041, 1.49, 0.039],
      [-0.153, 1.593, 0.066],
      [-0.245, 1.839, 0.009],
    ])
    twig([
      [0.098, 1.062, 0.035],
      [0.249, 1.17, 0.06],
      [0.294, 1.302, 0.009],
    ])
    // A gold vein is held inside the living fork, above the winding.
    b.gem(0x382033, 0.035, 2.124, 0.066, 0.306, 0.382, 0.109)
    b.gem(0xcf762b, 0.035, 2.124, 0.128, 0.211, 0.292, 0.079)
    b.gem(0xffe590, 0.024, 2.133, 0.163, 0.089, 0.186, 0.055)
    for (const [x, y, w] of [
      [0, -0.312, 0.211],
      [0, 0.321, 0.211],
      [0.048, -1.107, 0.219],
      [0.018, 1.751, 0.261],
      [0.089, 1.81, 0.272],
    ]) {
      b.block(0x301d2b, x, y, 0, w + 0.048, 0.091, w, -0.122)
      b.block(0xd58d47, x, y, 0.015, w + 0.01, 0.056, w + 0.014, -0.122)
      b.block(0xffd888, x - 0.027, y + 0.006, w * 0.58, 0.086, 0.032, 0.042, -0.122)
    }
    for (let j = 0; j < 6; j++) b.block(0x885043, 0, -0.239 + j * 0.093, 0.062, 0.164, 0.057, 0.061, -0.226)
  })
}
// The conjured weapons share the same bright edge, bronze core and dark
// silhouette. Model the trim separately from the faces so the bevel survives
// the hammer's pitch, without drawing seams through the metal.
function hammer() {
  return model(
    'hammer-of-the-fell',
    (b) => {
      const dark = 0x48242b,
        mid = 0xa35426,
        luster = 0xd68a34,
        pale = 0xffce70
      const c = 2.14
      const bar = (color: number, x: number, y: number, z: number, w: number, h: number, d: number, a = 0) =>
        b.block(color, x, c + y, z, w, h, d, a)
      b.block(dark, 0, 0.82, 0, 0.183, 2.78, 0.163)
      b.block(luster, 0, 0.87, 0.045, 0.118, 2.79, 0.124)
      b.block(pale, -0.034, 0.87, 0.102, 0.045, 2.717, 0.042)
      for (let i = 0; i < 19; i++) {
        const y = i * 0.105 - 0.41
        b.block(i < 8 ? mid : gold, 0, y, 0.096, 0.156, 0.049, 0.077, 0.414)
        if (i % 4 === 3) b.block(warm, 0, y + 0.05, 0.1, 0.182, 0.041, 0.067)
      }
      b.gem(dark, 0, -0.55, 0.03, 0.32, 0.36, 0.26)
      b.gem(gold, 0, -0.54, 0.1, 0.262, 0.31, 0.21)
      b.gem(white, 0, -0.54, 0.17, 0.12, 0.17, 0.14)
      bar(dark, 0, 0, 0, 1.91, 0.881, 0.68)
      bar(mid, 0, 0, 0.041, 1.74, 0.776, 0.678)
      bar(0x8b4225, 0, 0, 0.073, 1.65, 0.61, 0.65)
      for (const s of sides) {
        // Chamfered flanges with separate striking plates.
        bar(dark, s * 0.77, 0, 0.012, 0.459, 1.044, 0.75)
        bar(dark, s * 0.761, 0, 0.05, 0.319, 1.175, 0.64)
        bar(luster, s * 0.759, 0, 0.102, 0.347, 1.04, 0.64)
        bar(gold, s * 0.76, 0.01, 0.123, 0.222, 1.108, 0.66)
        bar(warm, s * 0.907, 0, 0.16, 0.088, 0.9, 0.658)
        bar(white, s * 0.927, 0.024, 0.164, 0.035, 0.788, 0.69)
        bar(mid, s * 0.772, -0.016, 0.411, 0.134, 0.845, 0.109)
        bar(pale, s * 0.738, 0.048, 0.46, 0.057, 0.801, 0.051)
        bar(warm, s * 0.63, 0, 0.32, 0.047, 0.865, 0.277)
        for (const f of sides) {
          bar(dark, s * 0.57, f * 0.453, 0.19, 0.265, 0.194, 0.52, s * f * 0.396)
          bar(gold, s * 0.577, f * 0.463, 0.29, 0.226, 0.114, 0.416, s * f * 0.396)
          bar(white, s * 0.76, f * 0.423, 0.437, 0.235, 0.045, 0.141)
          bar(gold, s * 0.47, f * 0.235, 0.381, 0.286, 0.09, 0.192, -f * s * 0.62)
          bar(pale, s * 0.47, f * 0.231, 0.477, 0.264, 0.047, 0.063, -f * s * 0.62)
          b.gem(white, s * 0.77, c + f * 0.229, 0.486, 0.064, 0.065, 0.046)
        }
        bar(dark, 0, s * 0.402, 0.107, 1.331, 0.192, 0.67)
        bar(s > 0 ? pale : luster, 0, s * 0.409, 0.29, 1.248, 0.097, 0.389)
        bar(s > 0 ? white : gold, 0, s * 0.441, 0.498, 1.184, 0.031, 0.034)
        b.gem(0x3a2431, s * 0.47, c, 0.492, 0.166, 0.184, 0.055)
        b.gem(warm, s * 0.47, c, 0.531, 0.111, 0.125, 0.046)
      }
      for (const [i, color] of [dark, luster, pale, mid, dark, gold, warm, white].entries()) {
        const w = 0.753 - i * 0.09
        b.gem(color, 0, c, 0.486 + 0.025 * i, w, w, 0.08)
      }
      for (let k = 0; k < 10; k++) {
        const a = (k * Math.PI) / 5
        bar(k % 2 ? gold : warm, 0.209 * Math.cos(a), 0.209 * Math.sin(a), 0.61, 0.094, 0.034, 0.057, a)
      }
      bar(dark, 0, 0.502, 0.088, 0.352, 0.188, 0.422)
      bar(warm, 0, 0.517, 0.141, 0.257, 0.095, 0.45)
      b.gem(gold, 0, c + 0.617, 0.162, 0.19, 0.232, 0.17)
    },
    true,
  )
}
function giltEdge() {
  return model(
    'golden-omen',
    (b) => {
      const shade = 0x743a20
      b.block(0x422331, 0, 0.934, 0, 0.125, 2.848, 0.131)
      for (let i = 0; i < 7; i++) b.block(gold, 0, i * 0.082 - 0.386, 0.069, 0.151, 0.037, 0.053, 0.49)
      for (let i = 0; i < 34; i++) {
        const u = i / 33,
          h = 0.069,
          y = i * h + 0.319
        const w = i < 4 ? 0.18 - 0.012 * i : i < 22 ? 0.139 : 0.14 * (1 - (i - 22) / 13)
        b.block(shade, 0, y, 0, 2 * w + 0.043, h + 0.017, 0.121)
        b.block(gold, 0, y, 0.032, 2 * w, h + 0.018, 0.113)
        b.block(warm, w * 0.45, y, 0.077, w * 0.78, h + 0.016, 0.05)
        b.block(white, -w + 0.019, y, 0.097, 0.036, h + 0.012, 0.053)
        if (i % 4 < 2 && u < 0.75) b.block(shade, 0, y, 0.115, 0.048, 0.05, 0.033, 0.49)
      }
      for (const side of sides) {
        b.block(shade, side * 0.297, 0.238, 0, 0.629, 0.165, 0.141, side * 0.248)
        b.block(gold, side * 0.311, 0.249, 0.065, 0.59, 0.09, 0.109, side * 0.248)
        b.block(white, side * 0.316, 0.267, 0.124, 0.512, 0.037, 0.046, side * 0.248)
        b.gem(warm, side * 0.559, 0.334, 0.06, 0.142, 0.174, 0.111)
      }
      b.gem(0x593523, 0, 0.252, 0.094, 0.433, 0.48, 0.17)
      b.gem(gold, 0, 0.252, 0.135, 0.341, 0.378, 0.163)
      b.gem(white, 0, 0.252, 0.173, 0.181, 0.224, 0.143)
      b.gem(warm, 0, -0.48, 0, 0.208, 0.24, 0.16)
    },
    true,
  )
}
const ease = T.MathUtils.smoothstep
export const jaws = new WeakMap<Beam | Enemy, T.Vector3>()
export function makeFoe(g: Run, e: Enemy) {
  if (e.kind === 'gun') return turret()
  const king = e.kind === 'king',
    margit = king && g.miniboss,
    godrick = king && !g.miniboss
  const tree = e.kind === 'sentry' && g.floor === place.depths,
    hawk = e.kind === 'bat'
  const elite =
    e.kind === 'knight' && (e.elite || [place.siege, place.archive, place.lane].some((n) => n === g.floor))
  const id = king
    ? margit
      ? omen
      : body
    : e.kind === 'sentry'
      ? tree
        ? 7
        : 5
      : hawk
        ? 6
        : e.kind === 'mage'
          ? 23
          : e.kind === 'slime'
            ? 24
            : elite
              ? 22
              : 8
  const h = king
    ? margit
      ? 4.27
      : 4.58
    : tree
      ? 4.08
      : e.kind === 'sentry'
        ? 3.23
        : hawk
          ? 1.82
          : e.kind === 'slime'
            ? 1.82
            : elite
              ? 2.43
              : 2.25
  const root = new T.Group(),
    orient = new T.Group(),
    rig = new T.Group(),
    torso = sculpted(id, h)
  root.add(orient)
  orient.add(rig)
  rig.add(torso.root)
  const rear = tree ? sculpted(37, 4.58) : undefined
  const lunge = tree ? sculpted(38, 3.24) : undefined
  if (rear && lunge) rig.add(rear.root, lunge.root)
  const wielder = bearer(id, h, rig)
  orient.rotation.x = -pitch
  const handle = new T.Group(),
    arm = new T.Group()
  const blade = godrick ? sculpted(axe, 3.84) : undefined
  const jaw = godrick ? sculpted(dragon, 2.078) : undefined
  const wand = margit ? staff() : undefined,
    mallet = margit ? hammer() : undefined,
    sword = margit ? giltEdge() : undefined
  const bulwark = elite ? kiteGuard() : id === 8 ? roundGuard() : undefined
  const weapon = elite
    ? soldierEdge('great')
    : id === 8
      ? soldierEdge('sword')
      : id === 24
        ? soldierEdge('knife')
        : undefined
  const bow = id === 23 ? armament('motor') : undefined
  const aegis = id === 5 ? riderAegis() : undefined
  if (aegis) rig.add(aegis)
  const polearm = id === 5 ? sculpted(31, 2.83) : undefined
  if (weapon) {
    rig.add(weapon)
  }
  if (bow) {
    rig.add(bow)
  }
  if (polearm) {
    polearm.root.position.set(0.595, -0.899, -0.133)
    handle.add(polearm.root)
    rig.add(handle)
  }

  if (blade && jaw) {
    blade.root.position.set(-0.631, -1.242, -0.162)
    handle.add(blade.root)
    jaw.root.position.set(0.65, -0.72, 0.092)
    arm.add(graftCuff(), jaw.root)
    rig.add(handle, arm)
  } else if (wand && mallet && sword) {
    handle.add(wand)
    rig.add(handle, mallet, sword)
  }
  if (bulwark) rig.add(bulwark)
  let side = Math.sign(e.face.x) || 1
  let dragonCarry = 0
  let saddleLean = 0
  let lastHeading = Math.atan2(e.face.x, e.face.z),
    lastTime = -1
  return {
    root,
    bindings: wielder
      ? {
          right: wielder.right,
          left: wielder.left,
          weapon: weapon || bow || handle,
          bow,
          bulwark,
          mallet,
          sword,
          jaw: arm,
        }
      : undefined,
    update(t: number, moving: boolean, x: number, z: number, q: number, hit: boolean, light?: Firelight) {
      const dying = e.hp <= 0
      const anim = e.wind > 0 || e.swing > 0 || e.land > 0
      const attack = e.attack,
        s = moves[attack],
        form = s.form
      const graft = g.shield && godrick
      const clock = g.graft
      const armLift = graft ? ease(clock, 1, 1.67) * (1 - ease(clock, 1.84, 2.015)) : 0
      const chop = graft ? ease(clock, 1.825, 1.974) * (1 - ease(clock, 2.31, 2.97)) : 0
      const roar = graft ? ease(clock, 2.38, 2.91) * (1 - ease(clock, 3.29, 3.86)) : 0
      const f = activePhase(e)
      const strike = e.swing > 0
      const sweep = form === 'sweep' || form === 'spin'
      const lifting = form === 'overhead' || form === 'quake' || form === 'leap'
      const release = e.land > 0 ? ease(e.land, 0, e.follow ? 0.204 : Math.min(0.6, s.rest * 0.72)) : 0
      const recovery = anim && e.land > 0
      const wind = e.wind > 0 ? ease(q, 0, lifting ? 0.61 : 0.74) : 0
      const grab = e.wind > 0 && e.wind < s.lock ? Math.sin((Math.PI * e.wind) / s.lock) : 0
      const windhold = wind * (1 + 0.045 * grab) + (strike ? 1 - ease(f, 0, lifting ? 0.51 : 0.84) : 0)
      const intent = Math.max(wind, strike ? 1 : release)
      const hitWeight = strike ? ease(f, 0, lifting ? 0.62 : 0.7) : release
      const rush = strike && form === 'rush' ? Math.sin(f * Math.PI) : 0
      const falling = form === 'leap' && !tree ? leap(e) : 0
      const held = g.duel.executing === e && g.duel.age < g.duel.contact
      const strain = held ? g.duel.strain : 0
      // Let the initial arch subside into a slumped stance. The enemy
      // stays off balance even if its stun timer expires during the hold.
      const embedded = g.duel.age - g.duel.windup
      const sag = held ? 0.39 * ease(embedded, 0.08, 0.65) + 0.18 * ease(embedded, 0.73, 1.85) : 0
      const pierce = held ? g.duel.impale * (1 - sag - 0.175 * strain) : 0
      // Keep the soles near the contact shadow as the chest arches back.
      const plant = 0.188 * pierce * pierce + 0.039 * strain
      const dazed = held || e.stun > 0 || dying || (e.kind === 'king' && g.bound > 0)
      const brace = dazed ? 1 - pierce * 0.78 : 0
      const roll = attack === 'rush' && strike && godrick ? ease(f, 0.025, 0.963) : 0
      const drag = attack === 'drag' && anim ? intent : 0
      const recoilHit = e.reel * (king ? 0.52 : 1)
      const bend = recoilHit + pierce * 1.8
      const stance = dying ? 0 : e.guardAge
      const friction = hit ? 1 : e.parried > 0 ? e.parried * 3 : 0
      // Turn through the side pose on a reversal. Once the attack's aim
      // locks, keep it visually aligned to the actual telegraph.
      const dt = lastTime < 0 ? 0.5 : Math.max(0, Math.min(0.1, t - lastTime))
      lastTime = t
      dragonCarry += ((godrick && e.rage ? 1 : 0) - dragonCarry) * (1 - Math.exp(-dt * 6.7))
      if (polearm) {
        const shift = dying ? 0 : ease(e.stun, 0, 0.18)
        saddleLean += (shift - saddleLean) * (1 - Math.exp(-dt * (shift ? 25 : 14)))
      }
      const wanted = graft ? 0.21 : Math.atan2(x, z)
      const stepAngle = dt * (anim ? 21 : 13)
      lastHeading += T.MathUtils.clamp(
        Math.atan2(Math.sin(wanted - lastHeading), Math.cos(wanted - lastHeading)),
        -stepAngle,
        stepAngle,
      )
      if ((e.wind > 0 && e.wind < s.lock) || strike || graft) lastHeading = wanted
      const spinProgress =
        form === 'spin' && anim ? (e.wind > 0 ? -intent : strike ? 2 * f - 1 : 2 - release) : 0
      const heading = lastHeading + spinProgress * s.side * Math.PI
      const facingX = Math.sin(heading),
        facingZ = Math.cos(heading)
      torso.face(facingX, facingZ)
      const oblique = torso.view >= 3,
        profile = torso.view === 1 || oblique,
        away = torso.view === 2 || torso.view === 4
      if (profile) side = Math.sign(facingX) || side
      if (graft) side = 1
      const dir = profile ? side : 1
      const gait = graft && clock < 1.06 ? clock * 12.3 : e.foot + e.seed * 4
      const stride = (!held && (moving || (graft && clock < 1.06)) ? Math.sin(gait) : 0) * (strike ? 0.51 : 1)
      const step = windhold * 0.36 - hitWeight * 0.77
      const settle = standSettle(q, lifting)
      const impact =
        strike && lifting ? Math.sin(Math.PI * ease(f, 0.07, 0.93)) : recovery && lifting ? release * 0.54 : 0
      const recoil =
        friction * 0.081 + windhold * (lifting ? 0.147 : 0.069) - hitWeight * 0.203 - 0.143 * rush
      const tilt = 0.23 * brace - 0.114 * bend
      orient.position.set(0, 0, 0)
      orient.position.y += falling * (margit ? 2.37 : 2.06) + (hawk ? 0.49 + Math.sin(12 * t) * 0.136 : 0)
      orient.position.x += e.away.x * recoilHit * 0.126
      orient.position.z += e.away.z * recoilHit * 0.126
      const mirror = wielder ? 1 : dir
      rig.scale.x = mirror
      torso.root.scale.x = wielder ? dir : 1
      const spin = form === 'spin' && anim ? ease(f, 0, 1) : 0
      const twist = sweep ? intent * (0.5 - f) * 0.51 * s.side : 0
      rig.rotation.y =
        (profile ? -facingZ * 0.174 : (away ? -1 : 1) * facingX * 0.208) +
        twist +
        Math.sin(spin * Math.PI * 2) * 0.28 * s.side +
        (attack === 'talons' ? rush * 0.75 : 0)
      rig.position.y =
        0.008 -
        (polearm && !dying ? 0.042 * saddleLean : 0.19 * brace) +
        0.18 * bend -
        plant +
        0.29 * rush +
        (1 - Math.cos(roll * Math.PI * 2)) * h * 0.37 +
        Math.abs(stride) * 0.058 +
        0.011 * Math.sin(t * 3.31 + e.seed) -
        0.175 * impact -
        0.152 * settle -
        0.108 * stance +
        0.14 * roar
      rig.rotation.z =
        -roll * Math.PI * 2 +
        (profile ? 1 : 0.54 * facingX + 0.24) * (recoil - tilt - 0.194 * chop + 0.095 * roar) -
        0.028 * stride +
        0.042 * Math.sin(t * 18) * grab
      rig.rotation.x =
        0.45 * chop +
        0.29 * impact +
        (polearm && !dying ? 0.196 * saddleLean : 0.76 * brace) -
        0.13 * bend +
        0.28 * drag +
        0.42 * rush +
        0.03 * Math.sin(t * 3.91) +
        0.18 * stance -
        0.14 * roar
      torso.root.rotation.y = tree ? 0.21 * Math.cos(t * 3.91) : 0.06 * stride
      torso.root.position.x = 0.034 * stride - (profile ? 0.084 : 0.026) * step
      const mood = hit ? 2 : dazed ? 3 : (e.wind > 0 && e.wind < s.lock) || (strike && f < 0.44) ? 1 : 0
      torso.update(stride, t, mood, light, dir)
      if (rear && lunge) {
        // The head rises before the dive, then drives forward over the roots.
        // These are complete changes of pose. The lowest point stays planted.
        const diving = form === 'rush' || form === 'sweep' || form === 'leap'
        rear.root.visible = (wind > 0.58 && (lifting || diving)) || (strike && !diving && f < 0.36)
        lunge.root.visible = (strike && (diving || f >= 0.36)) || release > 0.36
        torso.root.visible = !(rear.root.visible || lunge.root.visible)
        if (rear.root.visible) rear.update(0, t, mood, light, dir)
        if (lunge.root.visible) {
          lunge.select(profile ? 1 : away ? 2 : 0)
          lunge.root.scale.y = profile ? 0.84 : 0.98
          lunge.update(0, t, mood, light, dir)
        }
        rig.position.y *= 0.28
        rig.rotation.z *= 0.48
        rig.rotation.x *= 0.3
        rig.scale.y = 1 + 0.022 * Math.sin(t * 3.8) - 0.083 * impact + wind * 0.067
        rig.position.x = 0.163 * Math.sin(t * 3.2) * (moving ? 1 : 0.36)
      }
      if (wielder) {
        // Pitch the chest into the strike but keep the soles planted.
        rig.rotation.z =
          -roll * Math.PI * 2 * side +
          (0.067 + 0.89 * facingX) * (recoil - tilt - 0.182 * chop + 0.086 * roar) -
          0.027 * stride +
          0.031 * Math.sin(t * 18) * grab
        rig.rotation.y =
          0.118 * facingX * facingZ + twist * 0.477 + 0.116 * Math.sin(spin * Math.PI * 2) * s.side
        torso.root.rotation.y = 0.056 * stride * dir + 0.112 * (windhold - hitWeight) * s.side
        torso.root.position.x = 0.028 * stride * dir - 0.062 * step * facingX
      }
      const ia = torso.joints
      if (polearm && attack === 'hoof' && anim) {
        // Rock back on the hind feet before driving both forefeet down.
        const rise = windhold * 0.89 - hitWeight * 0.18
        rig.rotation.z += 0.29 * rise * facingX
        rig.rotation.x -= 0.19 * rise * facingZ
        rig.position.y += 0.24 * rise
        if (ia[2]) ia[2].rotation.z += 0.49 * rise * dir
      }
      // The rider holds the reins and pitches over the forelegs. The
      // committed kick travels opposite the facing, even on a side-step.
      if (polearm && attack === 'rearKick' && anim) {
        const lift = strike ? Math.sin(Math.PI * ease(f, 0, 0.95)) : 0
        const weight = lift * 0.81 + wind * 0.32
        rig.rotation.z -= (0.29 * lift - 0.112 * wind) * facingX
        rig.rotation.x += 0.18 * weight * facingZ
        rig.position.y += 0.24 * lift - 0.107 * wind
        for (const i of [1, 2]) {
          const leg = ia[i]
          if (!leg) continue
          const rear = profile ? (i === 1 ? 1 : 0.42) : 1
          leg.rotation.z += (0.64 * lift - 0.28 * wind) * rear * dir
          leg.rotation.x += 0.56 * lift * rear * facingZ
        }
      }
      const neck = torso.neck
      if (neck) {
        if (polearm && attack === 'rearKick' && anim) neck.rotation.y -= dir * 0.61 * windhold
        neck.rotation.z +=
          0.105 * windhold - 0.126 * hitWeight - 0.13 * bend - 0.12 * brace - 0.151 * chop + 0.115 * roar
        neck.rotation.x += 0.096 * brace + 0.073 * hitWeight - 0.083 * windhold + 0.137 * strain
        neck.position.y += 0.009 * stance - 0.021 * brace
      }

      for (let j = 1; j <= 2 && !hawk; j++) {
        const limb = ia[j]
        if (!limb) continue
        limb.rotation.z +=
          (j === 1 ? -1 : 1) * (0.37 * step + 0.22 * stance + 0.33 * falling + 0.27 * chop + 0.19 * roar)
        limb.rotation.x += 0.31 * falling
      }
      if (hawk) {
        rig.position.y += 0.48 * windhold - 0.52 * rush
        rig.rotation.z += 0.31 * windhold - 0.52 * rush
        for (const [j, part] of ia.entries())
          if (j && part) part.rotation.z += (j === 1 ? -1 : 1) * (0.31 * windhold - 0.49 * rush)
      }
      if (!wielder) return
      const hands = wielder
      const ex = facingX,
        ez = facingZ
      const breathe = Math.sin(t * 2.83 + e.seed)
      const slam = attack === 'gaolQuake'
      const blocking = slam || attack === 'bash' || attack === 'shieldRush'
      const parry = Math.max(stance, blocking ? intent : 0)
      const counter = (0.165 * windhold - 0.182 * hitWeight) * (sweep ? s.side : 1)
      const isBow = !!bow
      const deadArm = brace * 0.58
      const torque = (blocking ? -0.9 : 1) * (-counter + 0.123 * stride) + 0.112 * parry
      hands.place(torso, ex, ez, torque, 0.028 * windhold - 0.018 * hitWeight + 0.013 * stride, stride, dt)
      hands.relax(stride, breathe)
      const angle = sweep ? s.arc * s.side * (2 * f - 1) : 0
      const reset = recovery ? Math.sin(release * Math.PI) : 0
      const since = e.wind > 0 ? -e.wind : strike ? f * s.active : s.active
      const beat = ease(since, lifting ? -0.063 : -0.017, s.active * (lifting ? 0.665 : 0.654))
      const coil = intent * (1 - beat)
      const drive = intent * beat
      const travel = drive + coil
      const swingAngle = form === 'spin' ? -0.227 * s.side : angle
      if (weapon) {
        const knife = id === 24
        const thrust = form === 'stab' || form === 'rush' || form === 'bite'
        const swingWeight = (blocking ? 0.22 : 1) * travel
        const load = coil * (blocking ? 0.25 : 1),
          launch = drive * (blocking ? 0.231 : 1)
        const draw = thrust ? -0.36 : lifting ? -0.094 : 0.413 * Math.cos(swingAngle)
        const reverse = e.captain && e.rage && (attack === 'reverse' || attack === 'rip')
        const lifted = thrust ? -0.533 : lifting ? 0.25 : reverse ? 0.36 : 0.045
        const out = thrust ? -0.417 : lifting ? -0.726 : 0.706 * Math.sin(swingAngle)
        const extension = thrust ? 0.98 : lifting ? 0.91 : 0.93 * Math.cos(swingAngle)
        const height = thrust ? -0.115 : lifting ? -0.463 : -0.114 - 0.073 * beat
        hands.reach(
          0,
          0.315 + 0.239 * stride - 0.194 * stance,
          -0.818 + 0.034 * breathe - 0.047 * brace,
          -0.196 - 0.098 * stance,
        )
        // The forearm doesn't stretch during a lunge. The elbow opens and
        // the leading foot covers the extra distance.
        hands.main.addScaledVector(hands.right.pole, 0.08 * friction)
        hands.reach(
          0,
          draw * (1 - beat) + extension * beat,
          lifted * (1 - beat) + height * beat,
          out * (1 - beat) + (thrust ? 0.16 : lifting ? 0.034 : Math.sin(swingAngle) * 0.911) * beat,
          swingWeight,
        )
        const hanging = -1.135 * ez ** 4 + 0.103 * ex + 0.118 * stride
        const rest = -0.335 + 0.27 * ez + 0.064 * stride - 0.379 * deadArm
        const loaded = thrust ? -0.127 : lifting ? -0.486 : swingAngle
        const cut = thrust ? 0.043 : lifting ? -0.128 : swingAngle
        let elevation = rest + (lifting ? 1.59 : thrust ? 0.285 : 0.677) * load + (0.028 - rest) * launch
        if (reverse) elevation -= 0.69 * load
        elevation -= reset * 0.372 + drive * (lifting ? 0.346 : 0.078)
        if (knife) elevation += 0.095 * intent
        hands.edge(
          0,
          weapon,
          hanging * (1 - swingWeight) + loaded * load + cut * launch,
          elevation,
          0.078 + 0.136 * ex + 0.153 * intent,
          0.411,
        )
        if (bulwark && e.captain && e.rage) {
          // Both wrists share the hilt axis when the shield leaves the hand.
          const release = 1 - (e.discard ?? 0) / 0.78
          hands.off.copy(weapon.position).addScaledVector(hands.shaft, -0.146)
          hands.bind(1, undefined, hands.shaft)
          bulwark.visible = release < 1
          if (bulwark.visible) {
            bulwark.position.copy(hands.left.shoulder)
            bulwark.position.x += dir * (0.41 + release * 1.24)
            bulwark.position.y = 0.18 + (1 - release) * 0.817 + Math.sin(release * Math.PI) * 0.61
            bulwark.position.z += release * 0.24
            bulwark.rotation.set(release * 1.26, dir * release * 2.9, release * 4.36)
            bulwark.scale.setScalar(1 - ease(release, 0.81, 1))
          }
        } else if (bulwark) {
          bulwark.visible = true
          const block = Math.min(1, parry)
          // The rim strikes the floor when the first shock front appears.
          const press = slam ? intent * ease(since, -0.085, 0.095) : blocking ? drive : 0
          const raise = slam ? (intent - press) * 0.52 - press * 0.66
            : attack === 'shieldRush' ? 0.22 * coil + 0.086 * drive
            : attack === 'bash' ? -0.17 * coil + 0.14 * drive : 0
          const stop = 0.718 + block * 0.112 + press * 0.119 - (attack === 'bash' ? 0.31 * coil : 0)
          hands.reach(
            1,
            stop + 0.035 * stride,
            -0.379 + 0.235 * block + 0.049 * intent - 0.051 * friction + raise,
            0.168 - 0.552 * block,
          )
          const bias = 0.47 * (1 - block)
          bulwark.rotation.set(
            -0.089 * friction - 0.49 * raise,
            hands.heading - bias * ez - 0.187 * ex,
            -0.058 + 0.164 * block,
            'YXZ',
          )
          bulwark.scale.setScalar(elite ? 0.958 : 0.943)
          hands.bind(1, bulwark)
        } else hands.bind(1)
        return
      }
      if (isBow && bow) {
        const draw = attack === 'wand'
        const turn = draw ? angle : 0.064 * stride
        const sight = draw ? 0.081 * ex : 0.035
        const jolt = strike ? Math.sin(ease(f, 0.037, 0.94) * Math.PI) : 0
        hands.reach(
          0,
          0.375 - 0.184 * jolt + 0.35 * Number(draw) * drive,
          -0.586 + 0.325 * intent + 0.076 * jolt,
          0.395 + 0.177 * intent,
        )
        hands.crossbow(
          bow,
          hands.heading + 1.237 * ez ** 4 * (1 - intent) + turn * intent,
          0.401 - 0.468 * intent - 0.14 * jolt - 0.19 * ez * (1 - intent),
          -0.407 + 0.631 * intent + 0.093 * stride + sight,
          windhold,
        )
        drawBow(bow, windhold, jolt)
        return
      }
      if (polearm) {
        const reach = attack === 'ride'
        const reins = attack === 'rearKick' ? intent : 0
        hands.reach(
          0,
          0.45 + 0.49 * drive - 0.21 * coil - 0.46 * reins,
          -0.638 + 0.61 * coil + 0.302 * drive - 0.088 * saddleLean,
          -0.39 + 0.398 * drive,
        )
        const pitch = 1.072 - 0.106 * stride - 0.226 * ez - 0.37 * saddleLean
        hands.haft(
          0,
          handle,
          -1.371 * Math.abs(ez) ** 1.61 * (1 - intent) + angle * intent,
          pitch * (1 - intent) + (reach ? 0.288 : 0.457) * coil - 0.084 * drive + reins * 0.58,
          0.333,
          0.687,
        )
        polearm.update(0, t, mood, light, dir)
        if (aegis) {
          const high = attack === 'greatshield' ? windhold : 0
          const brace = Math.max(stance, high, attack === 'flank' ? intent : 0)
          hands.reach(1, 0.46 + 0.41 * brace, -0.69 + 0.479 * brace + high * 0.58 - 0.19 * saddleLean, 0.51 - 0.83 * brace)
          aegis.rotation.set(
            -high * 0.63 + 0.35 * saddleLean,
            hands.heading + (0.35 - 0.25 * brace) * ez,
            0.1 * stride - 0.091 * brace,
            'YXZ',
          )
          aegis.scale.setScalar(1.05 + 0.13 * brace)
          hands.bind(1, aegis)
        } else hands.bind(1)
        return
      }
      if (!king) return
      const golden = attack === 'hammer' || attack === 'fall'
      const dagger = attack === 'flurry' || attack === 'dagger' || attack === 'knife' || attack === 'castBack'
      const thrustSword = attack === 'goldenThrust'
      const holy = thrustSword || attack === 'holy' || attack === 'cleave' || dagger
      const conjure = (holy || golden) && margit
      const reach = attack === 'dash' || form === 'stab'
      const dragonMove = form === 'flame' || form === 'bite' || form === 'rain' || !!g.beam
      const free = conjure || dragonMove || attack === 'tail'
      // A cast of the free hand cannot yank the staff/axe out of the other.
      const power = free ? 0 : intent
      const lift = free ? 0 : coil
      const impactArm = free ? 0 : drive
      const dragging = attack === 'drag' || attack === 'rising'
      const swingBase = (margit ? 1.029 : 0.769) - 0.123 * Math.abs(ex) + dragonCarry * 0.191
      const down = attack === 'rising' ? 0.92 : dragging ? -0.71 : reach ? -0.045 : lifting ? -0.437 : 0.019
      let pre = reach ? 0.122 : dragging ? -0.879 : lifting ? 1.82 : 0.542
      if (form === 'spin') pre = 0.092
      const gust = stormAttack(attack)
      const arc = gust
        ? s.side * (1.48 - 2.63 * ease(since, -0.137, s.active * 0.83))
        : sweep && !dragging
          ? swingAngle
          : 0
      if (gust) {
        pre = attack === 'storm' ? 1.13 : -0.23
        rig.rotation.y += (0.24 * windhold - 0.23 * hitWeight) * s.side
        rig.rotation.z += 0.095 * facingX * (windhold - hitWeight)
      }
      const carryYaw =
        -(margit ? 1.49 : 1.524) * Math.abs(ez) ** 1.222 - 0.062 - 2.819 * dragonCarry * Math.max(0, ex)
      let y = carryYaw * (1 - power) + (arc - (lifting ? 0.239 : 0.031) * ez) * power
      let elevation =
        (swingBase + 0.072 * breathe + 0.061 * stride - 0.39 * brace) * (1 - power) +
        pre * lift +
        down * impactArm
      if (graft) {
        y = carryYaw + 0.866 * armLift + 2.08 * chop
        elevation = swingBase + armLift * 0.706 - 1.11 * chop - 0.22 * roar
      }
      hands.reach(
        0,
        0.263 + 0.13 * stride + (0.328 - 0.856 * dragonCarry) * ex * ex,
        -0.743 + 0.039 * breathe,
        -0.247,
      )
      const pull = reach ? -0.468 : dragging ? -0.482 : lifting ? -0.243 : 0.64 * Math.cos(arc)
      const height = reach ? -0.27 : dragging ? -0.754 : lifting ? 0.742 : 0.073
      const out = reach ? -0.33 : lifting ? -0.548 : 0.721 * Math.sin(arc)
      const extend = dragging && attack !== 'rising' ? -0.44 : 0.935 * Math.cos(arc)
      const finish = reach ? -0.047 : dragging && attack !== 'rising' ? -0.762 : lifting ? -0.403 : -0.181
      hands.reach(
        0,
        T.MathUtils.lerp(pull, extend, beat),
        T.MathUtils.lerp(height, finish, beat) + 0.132 * Math.sin(beat * Math.PI),
        T.MathUtils.lerp(out, 0.92 * Math.sin(arc), beat),
        power,
      )
      if (graft) {
        hands.reach(0, 0.066, 0.827, -0.433, armLift)
        hands.reach(0, 0.631, -0.315, 0.625, chop)
      }
      hands.haft(0, handle, y, elevation, 0.278, margit ? 0 : -0.783)
      if (ia[3] && margit && attack === 'tail') ia[3].rotation.z += 0.35 * windhold - 0.74 * hitWeight
      if (wand && mallet && sword) {
        // A luminous weapon grows out of the opposite palm, held separately
        // from the staff for the wind-up, strike, recoil and dissolution.
        const launch = attack === 'knife' || attack === 'castBack'
        const appear = conjure ? (e.wind > 0 ? ease(q, 0.066, 0.649) : strike ? 1 : release) : 0
        const fade = appear * (launch ? 1 - ease(f, 0.25, 0.66) : 1)
        const summoned = golden ? mallet : sword
        mallet.visible = golden && fade > 0.002
        sword.visible = holy && fade > 0.002
        const reach = golden ? 0.96 : dagger ? 0.637 : thrustSword ? 1.07 : 0.91
        summoned.scale.setScalar(reach * fade)
        const sweepTurn = launch ? 0.923 : angle
        const up = thrustSword ? -0.041 : launch ? 0.78 : lifting ? 1.648 : golden ? 0.459 : 0.235
        hands.reach(1, 0.189 - 0.201 * stride, -0.941 + 0.035 * breathe, 0.085)
        if (conjure) {
          hands.reach(
            1,
            thrustSword ? -0.48 : launch ? -0.35 : lifting ? 0.023 : 0.571 * Math.cos(sweepTurn),
            thrustSword ? -0.23 : lifting ? 0.716 : launch ? 0.531 : 0.151,
            thrustSword ? 0.42 : lifting || launch ? 0.59 : 0.874 * Math.sin(sweepTurn),
            coil,
          )
          hands.reach(1, 0.963 * Math.cos(angle), lifting ? -0.496 : -0.143, 0.873 * Math.sin(angle), drive)
        }
        if (appear > 0)
          hands.haft(
            1,
            summoned,
            sweepTurn * (1 - beat) + angle * beat,
            up * (1 - beat) + (lifting ? -0.479 : -0.094) * beat,
            0.4,
          )
        else hands.bind(1)
        return
      }
      if (blade && jaw) {
        blade.update(0, t, hit ? 2 : 0, light, dir)
        const join = graft ? ease(clock, 1.935, 2.422) : 1
        const rise = graft ? ease(clock, 1.95, 2.96) : 1
        arm.visible = e.rage && join > 0.004
        arm.scale.setScalar(join)
        if (ex < -0.015) arm.scale.x = -join
        const theta = g.beam ? beamAngle(g.beam) : hands.heading
        const grip = g.clutch
        const hoist = grip ? liftAt(grip.age) : 0
        const pitchUp =
          form === 'rain' ? wind * 0.75 + (strike ? 0.75 + 0.25 * Math.sin(Math.PI * f) : release * 0.75) : 0
        const throwDown = grip ? ease(grip.age, releaseAt, releaseAt + 0.22) : 0
        const hurl = grip ? 1 - throwDown * 0.76 : attack === 'bite' ? drive : 0
        const flame = g.beam ? 1 : form === 'flame' ? intent : 0
        const threat = dragonMove ? coil : 0
        hands.reach(1, 0.264 - 0.105 * stride, -0.781 + 0.061 * breathe, 0.205)
        if (arm.visible || graft) {
          hands.reach(1, 0.736 + 0.163 * rise, -0.654 + 0.406 * rise + 0.289 * roar, 0.391, 0.963)
          hands.reach(1, 0.706, 0.362, 0.457, threat)
          hands.reach(1, 0.978, 0.017 + hoist * 0.74 - 0.54 * throwDown, 0.064, hurl)
          hands.reach(1, 0.58, 0.87, 0.35, pitchUp)
          hands.reach(
            1,
            0.802 * Math.cos(theta - hands.heading),
            0.022,
            0.44 * Math.sin(theta - hands.heading),
            flame,
          )
        }
        hands.bind(1, arm)
        // The graft cuff is fixed to the forearm. Only the dragon's neck
        // turns with the fire target. The breath starts at this same jaw.
        jaw.select(graft ? 1 : torso.view)
        jaw.root.position.set(
          oblique ? (away ? 0.073 : 0.51) : profile ? 0.711 : 0.097,
          profile ? -0.872 : -0.856,
          0.176,
        )
        arm.rotation.z = graft
          ? -0.47 + rise * 0.66 + 0.59 * roar
          : g.beam
            ? Math.atan2(-Math.sin(theta) * dir * 0.61, Math.abs(Math.cos(theta)) + 0.39)
            : 0.112 + 0.091 * Math.sin(3.17 * t) + 0.416 * threat - 0.51 * hurl
        arm.rotation.z += 0.83 * hoist - 0.41 * throwDown + 0.95 * pitchUp
        arm.rotation.y = g.beam ? -0.446 * Math.sin(theta) : -0.105 - 0.146 * hurl
        jaw.update(0, t, hit ? 2 : 0, light, dir)
        if (g.beam || form === 'bite' || form === 'rain') {
          const socket = jaws.get(e) ?? new T.Vector3()
          jaw.root.localToWorld(
            socket.set(oblique ? 0.357 : profile ? 0.712 : 0, profile ? 0.891 : 0.831, 0.14),
          )
          jaws.set(e, socket)
          if (g.beam) jaws.set(g.beam, socket)
        }
      }
    },
  }
}
function standSettle(phase: number, heavy: boolean) {
  return heavy ? Math.sin(Math.PI * ease(phase, 0, 0.46)) : 0
}
// The ends of the phrases include a small recovery before the next downbow.
const strokes = [
  [0, -0.7], [1.04, -0.84], [2.15, 0.74], [3.4, -0.95], [4.1, -0.71],
  [6.3, 0.97], [7.41, 0.52], [8, 0.78], [9.25, -0.84], [10.7, 0.93],
  [13.6, -1], [14.59, -0.57], [15.5, -0.83], [16.5, 0.66], [17.2, -0.5],
  [19.1, 1], [21.65, -0.95], [23.59, -0.26], [25.6, -0.7],
]
function bowStroke(t: number) {
  const time = t % 25.6
  for (let i = 1; i < strokes.length; i++) {
    const [end, finish] = strokes[i]
    if (time > end) continue
    const [start, begin] = strokes[i - 1]
    return begin + (finish - begin) * ease(time, start, end)
  }
  return strokes[0][1]
}
function fiddleBow() {
  const stick = model('traveller-fiddle-bow', (b) => {
    const arch = (u: number) => 0.011 + 0.105 * u * (1 - u)
    for (let i = 0; i < 10; i++) {
      const a = arch(i / 10), c = arch((i + 1) / 10)
      const x = -0.025 - (i + 0.5) * 0.053, y = (a + c) * 0.5
      const angle = Math.atan2(a - c, 0.053)
      b.block(0x211421, x, y, 0, 0.057, 0.017, 0.012, angle)
      b.block(0xb16a40, x, y + 0.002, 0.008, 0.056, 0.008, 0.006, angle)
    }
    b.block(0x321e22, -0.29, -0.008, 0, 0.534, 0.012, 0.009)
    b.block(0xeab37a, -0.29, -0.007, 0.006, 0.534, 0.005, 0.005)
    b.block(0x512d29, -0.551, 0.002, 0.004, 0.016, 0.034, 0.014, 0.32)
    b.block(0x341e24, -0.024, 0.002, 0, 0.041, 0.031, 0.019)
    b.block(0xbf8150, -0.031, 0.002, 0.012, 0.009, 0.026, 0.009)
  }, true)
  stick.name = 'traveller-bow'
  return stick
}
export function residentModel(id: number, height: number) {
  const root = new T.Group()
  const f = sculpted(id === 9 ? 25 : id, height)
  const fiddle = id === 9 ? fiddleBow() : undefined
  if (fiddle) {
    fiddle.scale.setScalar(height)
    f.root.add(fiddle)
  }
  const axes = id === 4 ? [soldierEdge('axe'), soldierEdge('axe')] : []
  const anvil = id === 1 ? forgeBlock() : undefined
  const wielder = bearer(id === 9 ? 25 : id, height, root)
  const mallet = anvil ? forgeHammer() : undefined
  const hitPoint = new T.Vector3(0.894, 0.604, 0.718),
    offset = new T.Vector3()
  const sparks = anvil
    ? Array.from({ length: 8 }, (_, i) =>
        model(
          'forge-spark-' + (i % 2),
          (b) => b.gem(i % 2 ? 0xffcd76 : 0xff8d4c, 0, 0, 0, 0.045, 0.077, 0.048),
          true,
        ),
      )
    : []
  root.rotation.x = -pitch
  root.add(f.root, ...axes, ...sparks)
  if (anvil && mallet) {
    root.add(mallet)
    anvil.position.set(0.842, 0, 0.571)
    root.add(anvil)
  }
  let yaw = id === 1 ? 1.57 : 0,
    last = -1,
    notice = 0,
    shoulder = 1,
    restBow = 0,
    lastLook = -2
  return {
    root,
    bindings: wielder
      ? { right: wielder.right, left: wielder.left, weapon: mallet || axes[0], secondary: axes[1] }
      : undefined,
    animate(t: number, dx: number, stride = 0, axeMotion = 0, dz = 1, companion = false, light?: Firelight, songTime = t) {
      const dt = last < 0 ? 0.075 : Math.max(0, Math.min(0.13, t - last))
      last = t
      const distance = Math.hypot(dx, dz)
      const attention = id === 1 ? (notice > 0.35 ? 2.92 : 2.56) : notice > 0.35 ? 5.1 : 4.62
      const near = companion || distance < (id === 9 ? tradingRange : attention)
      if (near && notice < 0.1) lastLook = t
      notice += (Number(near) - notice) * (1 - Math.exp(-8.1 * dt))
      // The seated musician follows passers-by with his eyes and shoulders.
      // His crossed legs stay planted, even when the player walks behind him.
      if (id === 9 && Math.abs(dx) > 0.35) shoulder = Math.sign(dx)
      const glance = dz >= 0
        ? Math.atan2(dx, Math.max(dz, 0.39))
        : shoulder * (1.17 + 0.22 * ease(-dz, 0, 1.9))
      const look = id === 9
        ? notice * T.MathUtils.clamp(glance, -1.39, 1.39)
        : near ? Math.atan2(dx, dz) : id === 1 ? Math.PI / 2 : 0
      const delta = Math.atan2(Math.sin(look - yaw), Math.cos(look - yaw)),
        rate = dt * (companion ? 14 : 5.72)
      yaw += T.MathUtils.clamp(delta, -rate, rate)
      const x = Math.sin(yaw),
        z = Math.cos(yaw)
      if (id !== 9) f.face(x, z)
      const profile = f.view === 1 || f.view >= 3,
        back = f.view === 2 || f.view === 4
      const face = profile ? Math.sign(x) : 1
      const lean = f.view >= 3 ? (back ? -x : x) - z * Math.sign(x) : profile ? -z : back ? -x : x
      const bow = near ? Math.sin(Math.PI * ease(t - lastLook, 0.16, 0.81)) : 0
      const breathe = Math.sin(2.84 * t + id * 4.25)
      f.root.rotation.y = lean * 0.17
      f.root.scale.x = face
      f.root.scale.y = 1 + 0.008 * breathe - 0.027 * bow
      f.root.position.y = 0.059 * Math.abs(stride)
      f.root.rotation.z = 0.005 * breathe + 0.033 * stride
      f.update(stride, t, 0, light, face)
      const head = f.neck
      if (head) {
        head.rotation.y += T.MathUtils.clamp(delta, -0.116, 0.116) + 0.094 * lean
        head.rotation.x += 0.139 * bow + (id === 9 ? 0.041 : 0.019) * breathe
        head.rotation.z +=
          0.048 * bow - 0.057 * axeMotion + (id === 0 || id === 2 ? 0.031 : 0) * Math.sin(1.63 * t)
        head.position.y -= 0.015 * bow
        if (id === 9) {
          head.rotation.y += 0.117 * x
          head.rotation.z -= 0.066 * x
          head.position.x += 0.021 * x
          head.position.y += 0.037 * notice - 0.01
          head.rotation.x += 0.055 - 0.137 * notice
        }
      }
      if (fiddle) {
        // Finish the played stroke, lift clear of the strings, then turn
        // the wrist. On departure the same path brings the bow back down.
        restBow += (Number(near) - restBow) * (1 - Math.exp(-(near ? 6.7 : 4.2) * dt))
        const playing = 1 - ease(restBow, 0.08, 0.72)
        const rest = ease(restBow, 0.37, 0.97)
        const air = Math.sin(Math.PI * ease(restBow, 0.05, 0.94))
        const stroke = bowStroke(songTime) * playing
        const sx = 0.013 * playing + 0.038 * stroke - 0.013 * air
        const sy = 0.009 * playing - 0.012 * stroke + 0.025 * air - 0.008 * rest
        f.secondary?.set(sx, sy)
        fiddle.position.set((-0.052 + sx) * height, (0.28 + sy) * height, (0.096 + 0.024 * air) * height)
        fiddle.rotation.z = -0.305 - 0.61 * rest + 0.029 * stroke
        fiddle.rotation.y = 0.22 * (air + rest)
      }
      if (!wielder) return
      const hands = wielder
      if (anvil && mallet) {
        const cycle = (t + 0.584) % 2.36
        // Shoulders start the lift, elbow follows, hammer head trails.
        // The last part of the stroke falls much faster than the wind-up.
        // Do not reach across the body for the anvil while facing a guest.
        const strike = (1 - ease(notice, 0.026, 0.69)) * ease(x, 0.55, 0.97)
        const wind = ease(cycle, 0.19, 0.95) * (1 - ease(cycle, 1.106, 1.41))
        const lift = ease(cycle, 0.35, 1.096) * (1 - ease(cycle, 1.176, 1.407))
        const rebound = Math.sin(Math.PI * ease(cycle, 1.415, 1.742))
        const land = Math.sin(Math.PI * ease(cycle, 1.287, 1.721))
        f.root.rotation.z += (0.051 * wind - 0.075 * land) * strike
        f.root.position.y -= 0.082 * land * strike
        if (head) head.rotation.z += (0.076 * wind - 0.105 * land) * strike
        hands.place(f, x, z, 0.129 * wind * strike, 0.051 * wind * strike, 0, dt)
        hands.relax(stride, breathe)
        // Keep the head's striking face tangent to the hot iron on impact.
        const angle = (1.229 * lift + 0.119 * rebound) * strike
        const resting = -0.61 * strike - 0.46
        mallet.rotation.set(
          0.082 * (1 - strike),
          Math.atan2(-z, x) * (1 - strike),
          angle + resting * (1 - strike),
          'ZXY',
        )
        offset.set(0.63, -0.25, 0).applyQuaternion(mallet.quaternion)
        hands.shaft.set(1, 0, 0).applyQuaternion(mallet.quaternion)
        hands.main.lerp(hitPoint, strike).addScaledVector(offset, -strike)
        hands.main.x += strike * (-0.568 * wind + 0.23 * lift)
        hands.main.y += strike * (0.987 * wind + 0.28 * lift + 0.155 * rebound)
        hands.main.z += strike * (0.035 * wind - 0.072 * rebound)
        hands.right.pole.lerp(offset.set(-0.941, -0.51, 0.39), strike)
        hands.bind(0, mallet, hands.shaft)
        hands.reach(1, 0.78, -0.62, 0.172, strike)
        hands.bind(1)
        sparks.forEach((m, i) => {
          const a = i * 1.947,
            age = (cycle - 1.413 - i * 0.008) / (0.31 + 0.126 * Math.sin(i * 3.71))
          m.visible = strike > 0.79 && age >= 0 && age <= 1
          if (m.visible) {
            m.position.set(
              hitPoint.x + Math.cos(a) * 0.77 * age,
              hitPoint.y + age * (1 - age) * (1.6 + Math.sin(a) * 0.58),
              0.78,
            )
            m.rotation.z = (age - 0.43) * 2.65 + a
            m.scale.setScalar(1 - 0.76 * age)
          }
        })
      }
      if (axes.length) {
        const rear = Math.max(0, -axeMotion),
          power = Math.max(0, axeMotion)
        hands.place(f, x, z, 0.337 * axeMotion + 0.119 * stride, 0.022 * axeMotion, stride)
        hands.relax(stride, breathe)
        axes.forEach((m, i) => {
          const hand = i ? 1 : 0,
            s = i ? 1 : -1
          const lift = rear * (i ? 0.31 : 1),
            curl = power * (i ? 0.67 : 1)
          const angle = s * (1.081 * Math.abs(z) ** 2 + 0.223 + 0.128 * breathe) + 0.411 * stride * s
          hands.reach(hand, 0.117 + stride * s * 0.259, -0.83 + 0.066 * breathe, s * 0.377)
          hands.reach(hand, -0.21, 0.29, s * 0.84, lift)
          hands.reach(hand, 0.96, -0.137, -s * 0.081, curl)
          m.scale.setScalar(0.855)
          hands.edge(
            hand,
            m,
            angle * (1 - curl) + s * 0.19 * curl,
            -0.65 + 1.648 * lift + 0.631 * curl - 0.128 * stride * s,
            0.189 * s,
            0.363,
          )
        })
      }
    },
  }
}
