import * as T from 'three'
import { gemTip } from './regalia'
import { movement } from './choreography'
import { criticalPose } from './finisher'
import { armament, buckler, scabbard } from './guns'
import { drawBow } from './crossbow'
import { Arm } from './limbs'
import { roomContains, bladeSpace } from './routes'
import { near } from './tale'
import { reach } from './smith'
import { weapons, heirlooms, type Relic, type Kind } from './arsenal'
import { strokeOf, bladePitch } from './technique'
import { bladeTrace, cutPhase, isThrust, strokeClock } from './combat'
import { deathDuration, rollLength } from './stance'
import type { Run } from './game'
import {
  heroReady,
  sculpt,
  thread,
  unit,
  axis,
  pitch,
  Head,
  Dress,
  Tail,
  FootA,
  EarA,
  Sleeve,
  Lashes,
  Narrow,
  Wince,
  Smile,
} from './silk'
export { heroReady, pitch, axis, up, pixels } from './silk'

const smooth = T.MathUtils.smoothstep
const signed = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const plane = [0, 3, 1, 4, 2]
export const faceIndex = (x: number, z: number) =>
  plane[Math.round(Math.abs(Math.atan2(x, z)) / (Math.PI / 4))]
const beat = (clock: number, period: number, offset: number, len: number) =>
  Math.max(0, Math.sin(Math.PI * Math.min(1, ((clock + offset) % period) / len)))
const X = new T.Vector3(1, 0, 0)

function flask(blue: boolean) {
  const pixels = [
    '    11111    ',
    '   1543331   ',
    '    12221    ',
    '    14321    ',
    '   1222221   ',
    '  154332221  ',
    ' 14222222221 ',
    ' 13677666621 ',
    '1465777766211',
    '1475777866611',
    '1467777866611',
    '1466777866611',
    ' 13667866621 ',
    '  134333321  ',
    '   1222221   ',
    '    11111    ',
  ]
  const tints = [
    0,
    0x211726,
    0x693721,
    0xc5853b,
    0xe1b262,
    0xfff6c7,
    ...(blue ? [0x215773, 0x56b7c1, 0xabcdd0] : [0x8f1829, 0xe94c29, 0xffbe45]),
  ]
  const pos: number[] = [],
    colors: number[] = []
  const shade = new T.Color()
  for (const [y, line] of pixels.entries())
    for (const [i, value] of Array.from(line).entries()) {
      if (value === ' ') continue
      const x = i - 6,
        h = 10 - y
      shade.setHex(tints[Number(value)])
      pos.push(x, h, 0, x, h - 1, 0, x + 1, h - 1, 0, x + 1, h - 1, 0, x + 1, h, 0, x, h, 0)
      for (let j = 0; j < 6; j++) colors.push(shade.r, shade.g, shade.b)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
}
export function createHero() {
  const root = new T.Group(),
    pose = new T.Group(),
    hand = new T.Group(),
    muzzle = new T.Object3D()
  const saya = scabbard(),
    sheathRotation = new T.Quaternion(),
    hip = new T.Vector3()
  const shield = buckler(),
    bottles = [flask(false), flask(true)]
  const { material, cloth, light, glow, ashes } = thread()
  const views: ReturnType<typeof sculpt>[] = []
  const right = new Arm('maid', 0.431, 0.075),
    left = new Arm('maid', 0.431, 0.075, -1)
  for (const arm of [right, left]) {
    arm.material.userData.fade = ashes
    arm.material.onBeforeCompile = (shader) => {
      shader.uniforms.ashes = ashes
      shader.fragmentShader =
        'uniform float ashes;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `#include <opaque_fragment>
         if(ashes>0.){
           vec2 p=floor(gl_FragCoord.xy/2.);
           float grain=fract(52.982*fract(dot(p,vec2(.06711,.005837))));
           if(grain<ashes) discard;
           if(grain<ashes+.067) gl_FragColor.rgb=vec3(.66,.49,.31);
         }`,
        )
    }
  }
  const arms = [right, left],
    socket = new T.Vector3(),
    shaft = new T.Vector3()
  const goal = new T.Vector3(),
    onWeapon = new T.Vector3(),
    guideCentre = new T.Vector3(),
    common = new T.Vector3()
  const rightTarget = new T.Vector3(),
    leftTarget = new T.Vector3()
  const angleGrip = new T.Euler(),
    raiseQ = new T.Quaternion(),
    lastGrip = new T.Quaternion()
  let aimRest = 0,
    clearance = 0,
    courtesy = 0,
    place = -1
  let tall = 0
  // Test the unswung weapon in the horizontal plane. The probe never
  // depends on the adjusted pose, so raising the blade cannot reset it.
  function crowding(g: Run, fx: number, fz: number, yaw: number, reach: number, two: boolean) {
    const x = g.player.x - fz * (two ? 0.15 : 0.323) + fx * 0.09,
      z = g.player.z + fx * (two ? 0.108 : 0.209) + fz * 0.107
    const xDir = Math.sin(yaw),
      zDir = Math.cos(yaw)
    let space = reach + 0.37
    // Closest approach of the uncorrected grip-to-tip segment to props.
    for (const obj of g.room.blocks) {
      if (obj.hp <= 0) continue
      const dx = obj.x - x,
        dz = obj.z - z
      const along = dx * xDir + dz * zDir
      if (along <= -0.08 || along - obj.r > space + 0.24) continue
      const r = obj.r + 0.22
      const lateral = Math.abs(dx * zDir - dz * xDir)
      if (lateral > r) continue
      const hit = along - Math.sqrt(Math.max(0, r * r - lateral * lateral))
      const room = T.MathUtils.lerp(hit, reach + 0.37, smooth(lateral, r - 0.295, r))
      if (obj.kind === 'tree' || obj.kind === 'pillar' || obj.tall)
        tall = Math.max(tall, (1 - smooth(room, 0.48, 1.73)) * smooth(along, 0.075, 0.542))
      space = Math.min(space, room)
    }
    for (let s = 0.19; s < space; s += 0.218) {
      if (!roomContains(g.room, x + s * xDir, z + s * zDir, 0.148)) {
        space = s
        break
      }
    }
    return 1 - smooth(space, reach * 0.325, reach + 0.35)
  }
  root.add(pose)
  pose.add(right.root, left.root, hand, shield, saya, ...bottles)
  const offClaw = armament('blade','claws')
  offClaw.visible = false
  pose.add(offClaw)
  const loaded = heroReady.then(() => {
    for (let i = 0; i < 5; i++) {
      const model = sculpt(i, material)
      model.root.visible = !i
      pose.add(model.root)
      views.push(model)
    }
  })
  const gear = [...(Object.keys(weapons) as Kind[]), ...heirlooms].map((k) => {
    const m = Object.hasOwn(weapons, k) ? armament(k as Kind) : armament('blade', k as Relic)
    hand.add(m)
    return { k, m }
  })
  hand.add(muzzle)
  pose.rotation.x = -pitch
  pose.position.copy(axis).multiplyScalar(0.37)
  let prev = -1,
    actor: Run | undefined,
    facingAngle = 0,
    lastWalk = 0,
    lastRoll = false
  let lag = 0,
    lagSpeed = 0,
    curl = 0,
    curlSpeed = 0,
    rebound = 0,
    brace = 0,
    prevHit = -10
  function update(g: Run, firelight = 0, fromLight = 0, scenery = false) {
    const t = g.sceneTime,
      f = g.facing,
      m = g.duel,
      act = m.action
    const action = g.rite,
      mode = action?.kind,
      rtAge = action ? action.age / action.span : 0
    const seated =
      g.phase === 'rest'
        ? 1
        : mode === 'sit'
          ? smooth(rtAge, 0.12, 0.82)
          : mode === 'stand'
            ? 1 - smooth(rtAge, 0.04, 0.9)
            : mode === 'rise'
              ? 1 - smooth(rtAge, 0.21, 0.95)
              : 0
    const push = mode === 'door' || mode === 'fog' || mode === 'seal'
    const ceremony =
      push ||
      mode === 'discover' ||
      mode === 'restore' ||
      mode === 'summon' ||
      mode === 'gather'
    const offer = ceremony ? smooth(rtAge, 0.07, 0.42) * (1 - smooth(rtAge, 0.62, 0.97)) : 0
    const bend = mode === 'gather' || mode === 'discover' ? offer : 0
    const sprint = g.walkWeight,
      angle = Math.atan2(f.x, f.z)
    const walk = sprint * (m.active ? 0.51 : g.blocking ? 0.66 : 1)
    const clock = m.progress
    const rolling = g.roll > 0,
      rt = rolling ? 1 - g.roll / rollLength : 0
    const tuck = rolling && !m.stepBack ? Math.sin(Math.PI * rt) : 0
    const hop = rolling && m.stepBack ? Math.sin(Math.PI * rt) : 0
    const dead = g.hp <= 0 ? smooth(deathDuration - g.collapse, 0.07, 0.77) : 0
    ashes.value = g.hp <= 0 ? smooth(deathDuration - g.collapse, 0.64, 1.83) : 0
    const seized = g.clutch?.victim === 'hero' ? smooth(g.clutch.age, 0, 0.18) : 0
    const recoil = m.impact + 0.74 * seized + m.contactFlash * (m.deflected ? 0.62 : 0.12)
    const swing = g.swing > 0
    const stroke = strokeOf(g)
    const thrust = act === 'thrust' || (swing && isThrust(g))
    const finish = criticalPose(g)
    const close = act === 'drink',
      grasp = act === 'nail' || act === 'loot'
    const cast = act === 'cast' || act === 'throw'
    const arbalest = act !== 'thrust' && (g.weapon.kind === 'motor' || g.weapon.kind === 'bow')
    const load = (arbalest || g.weapon.kind === 'scatter') && act === 'load' ? Math.sin(clock * Math.PI) : 0
    const move = movement(g)
    const leap = Math.sin(Math.PI * move.vault)
    const weight = m.phase
    const prep = smooth(weight, 0, 0.256)
    // The wheel departs at the end of wind-up, before the short
    // projectile contact window. Start the throw at the elbow so the
    // fingers are already pointing downrange at release.
    const cut =
      act === 'throw'
        ? smooth(m.age, m.windup * 0.44, m.windup + 1.264 * (m.contact - m.windup))
        : cutPhase(T.MathUtils.clamp(swing ? strokeClock(g) : (weight - 0.27) / 0.41, 0, 1), g)
    const release = smooth(weight, 0.711, 0.998)
    const fill = close ? smooth(clock, 0.07, 0.49) * (1 - smooth(clock, 0.68, 0.98)) : 0
    const ready = prep * (1 - release)
    const lunging =
      act === 'thrust'
        ? m.impale * 1.31
        : swing || thrust
          ? Math.sin(Math.PI * smooth(weight, 0.187, 0.89))
          : 0
    const tension = act === 'thrust' ? ready * (1 - m.impale) : swing ? ready * (1 - cut) : 0
    const heavy = act === 'heavy' || act === 'draw'
    const sweep = swing ? (cut * 2 - 1) * stroke.side * ready : 0
    const swingAim = swing || thrust ? g.slashDir : cast ? g.castDir : g.aim
    const direction = Math.atan2(swingAim.x, swingAim.z)
    if (g !== actor || t < prev || g.age < 0.024) {
      prev = t
      actor = g
      facingAngle = angle
      aimRest = 0
      place = -1
      lastRoll = false
      prevHit = g.lastHurt
      lastWalk = lag = lagSpeed = curl = curlSpeed = rebound = brace = 0
    }
    let delta = Math.max(0, Math.min(t - prev, 0.115))
    const elapsedPose = delta
    prev = t
    if (delta > 0) {
      const firing = act === 'cast' && !g.blocking
      const keepAim =
        !m.active && g.lookTime > 0 && (arbalest || g.weapon.kind === 'scatter') && !g.blocking
      aimRest += ((firing || keepAim ? 1 : 0) - aimRest) * (1 - Math.exp(-delta * (firing ? 22 : 13)))
      if (aimRest < 0.003) aimRest = 0
      if (lastRoll && !rolling) {
        lagSpeed += 4.1
        curlSpeed -= 5.8
        rebound = 1
      }
      if (prevHit !== g.lastHurt) {
        lagSpeed += 3.9
        curlSpeed -= 7
        prevHit = g.lastHurt
      }
      const turnRate = m.active || rolling ? 32 : 20
      const turn = T.MathUtils.clamp(signed(angle - facingAngle), -delta * turnRate, delta * turnRate)
      facingAngle = signed(facingAngle + turn)
      lagSpeed += 1.16 * turn - 3.75 * (walk - lastWalk)
      curlSpeed += 2.63 * turn + 4.1 * (walk - lastWalk)
      if (!lastRoll && rolling) {
        lagSpeed -= 2.7
        curlSpeed += 3.1
      }
      lastRoll = rolling
      lastWalk = walk
      rebound = Math.max(0, rebound - delta * 6)
      const bracing = g.blocking || (m.parryFlash > 0.17 && !m.active)
      brace += (Number(bracing) - brace) * (1 - Math.exp(-delta * (bracing ? 39 : 14)))
      while (delta > 0) {
        const h = Math.min(delta, 1 / 120)
        lagSpeed -= (lag * 276 + lagSpeed * 13) * h
        curlSpeed -= (curl * 141 + curlSpeed * 8.1) * h
        lag = T.MathUtils.clamp(lag + lagSpeed * h, -0.27, 0.27)
        curl = T.MathUtils.clamp(curl + curlSpeed * h, -0.45, 0.45)
        delta -= h
      }
    }
    const sign = facingAngle < 0 ? -1 : 1
    const index = Math.round(Math.abs(facingAngle) / (Math.PI / 4))
    const facing = plane[index],
      side = facing === 1,
      behind = facing === 2 || facing === 4
    const flip = facing > 2 || side ? sign : 1
    const over = signed(facingAngle - index * sign * Math.PI * 0.25)
    const projection = Math.sin(facingAngle) * flip
    // Keep the locked-on torso pointed at the target while the feet side-step.
    const step = g.gait
    const strafe = g.duel.lock ? g.duel.lastMove.x * f.z - g.duel.lastMove.z * f.x : 0
    const retreat = g.duel.lock && g.duel.lastMove.x * f.x + g.duel.lastMove.z * f.z < -0.48
    const stride = walk * Math.sin(step) * (retreat ? -1 : 1),
      sway = walk * Math.sin(step - 0.76)
    const crossStep = walk * strafe * flip * Math.sin(step - 0.13)
    const elapsed = g.time - g.finesse.attention
    const joy =
      !g.hot && !m.active && !rolling && !g.blocking
        ? smooth(elapsed, 0, 0.156) * (1 - smooth(elapsed, 0.745, 1.36))
        : 0
    const tiltEar = joy * g.finesse.touched * flip
    const perk = joy * Math.sin(13.41 * elapsed)
    const idle = 1 - walk
    const weary = g.stamina < 22
    const inhale = Math.sin(t * (weary ? 6.4 : 2.72))
    const kick =
      (g.weapon.kind === 'motor' ? smooth(g.kick, 0.49, 1) : g.kick) *
      { motor: 0.79, bow: 1.16, pistol: 0.67, scatter: 1.48, disc: 0.83, blade: 1 }[g.weapon.kind]
    const wind = cast ? prep * (1 - smooth(weight, 0.218, 0.42)) : 0
    const prime = wind * (m.skill ? 1.22 : 1)
    const sweepShield = Math.sin(Math.PI * m.parryPhase) ** 1.2
    const shoveShield =
      Math.sin(Math.PI * Math.min(1, m.parryPhase * 1.53)) * 0.18 + (0.092 * m.parryFlash) / 0.36
    const crouch =
      move.sink +
      leap * 6 +
      4 * brace +
      3.6 * sweepShield +
      (g.weapon.kind === 'scatter' ? 4.4 * prime : g.weapon.kind === 'bow' ? 3.2 * prime : 0) +
      4 * rebound +
      5 * hop +
      12 * tuck +
      2.8 * recoil +
      3 * Number(weary) +
      4 * tension +
      6 * lunging +
      15 * dead +
      13 * seated +
      7 * bend +
      3 * offer +
      (grasp ? 9 * ready : 0)
    const bounce = Math.round(
      walk * (5 * Math.sin(step) ** 2) + idle * inhale * (weary ? 1.86 : 1.1) - crouch,
    )
    const flinch = dead > 0 || g.time - g.lastHurt < 0.22 || seized > 0.42
    const blink = beat(t, 3.58, 1.54, 0.146) + beat(t, 8.13, 7.31, 0.178)
    const angry = !flinch && (m.loaded > 0.09 || g.blocking || lunging > 0.38 || m.guarding > 0)
    const earBeat = beat(t, 4.37, 3.1, 0.24) - beat(t, 4.37, 2.857, 0.31) * 0.67
    const settle = idle * beat(t, 7.41, 5.3, 1.6) * Number(!g.hot && !m.active)
    const curve = tuck * 0.6 + lag * 0.38 - recoil * 0.06
    cloth.set(
      -move.torque * 5 - 2.8 * stride - 1.8 * projection * walk + lag * 4 - 3 * sweep * flip,
      1.39 * sway + 1.11 * Math.sin(t * 3.13) * idle + 3.1 * lag,
      2.5 * Math.sin(t * 5.6) + 4.5 * walk * Math.sin(step - 1.89) + 6 * curl + move.spring * 9,
      2 * walk * Math.cos(2 * step) + 3.6 * lunging + 1.8 * tuck,
    )
    const warmth =
      (g.room.role === 'hall' ? 0.56 : g.room.terrain === 'meadow' ? 0.44 : 0.155) + firelight * 0.54
    glow.set(fromLight * flip, firelight)
    const red = flinch ? (1 - dead) * (seized > 0 ? 0.19 + 0.11 * Math.cos(t * 15) : 0.67) : 0
    light.set(
      0.94 + 0.09 * warmth + red,
      0.93 + 0.04 * warmth - red * 0.79,
      0.99 - 0.065 * warmth - red * 0.67,
      0.035 + 0.092 * warmth,
    )
    for (const [i, v] of views.entries()) {
      v.root.visible = i === facing
      if (i !== facing) continue
      const [hair, dress, tail, l, r, ear1, ear2] = v.parts,
        b = v.home
      v.root.scale.set(unit * flip * (1 - 0.064 * tuck), unit * (1 - 0.136 * tuck - 0.091 * dead), unit)
      v.root.position.y = unit * (17 * tuck + 8 * hop - 4 * dead)
      v.root.rotation.y = over * (behind ? -1 : 1) * flip * 0.31
      const smile = joy > 0.4
      const closed = seated > 0.7 || dead > 0.42 || blink > 0.43 || fill > 0.7
      v.parts[Wince].visible = flinch
      v.parts[Smile].visible = !flinch && smile
      v.parts[Lashes].visible = !flinch && !smile && closed
      v.parts[Narrow].visible = !flinch && !smile && !closed && (angry || blink > 0.066)
      const angleBody =
        -0.014 * projection * move.lean -
        0.07 * projection * walk +
        0.028 * sway +
        0.069 * projection * tension -
        0.177 * projection * lunging +
        0.18 * projection * recoil +
        0.24 * projection * tuck -
        0.12 * dead -
        projection * (0.09 * seated + 0.18 * bend + 0.067 * offer)
      const lean =
        projection *
          (move.lean +
            1.5 * walk +
            2.6 * offer +
            1.22 * seated +
            2 * brace +
            8 * lunging -
            5 * tension -
            3.9 * recoil) +
        sweep * flip * 2.41
      hair.position.y =
        b[Head].y +
        bounce +
        Math.round(idle * 0.74 * inhale - kick * 1.8 - 1.1 * sway - 3 * joy + 1.35 * perk)
      hair.position.x = Math.round(1.19 * stride + lean + tiltEar * 2.71 + crossStep * 1.83)
      hair.rotation.set(
        -kick * 0.05 + curve * 0.28 + crouch * 0.004 - 0.114 * fill,
        move.torque * flip * 0.22 + 0.016 * sway + over * flip * 0.21,
        angleBody +
          0.062 * settle +
          0.038 * lag +
          0.072 * fill * projection +
          0.23 * dead -
          0.16 * tiltEar -
          0.032 * crossStep,
      )
      dress.position.x = Math.round(lean * 0.6)
      dress.position.y = b[Dress].y + bounce
      dress.rotation.y =
        move.torque * flip * 0.58 + 0.132 * sweep * flip - 0.118 * stride + 0.092 * tension * projection
      dress.rotation.z = -stride * 0.049 - lag * 0.12 + 0.043 * flip * sweep + angleBody * 0.5
      for (const [j, ear] of [ear1, ear2].entries()) {
        const s = j === 0 ? 1 : -1
        const wave = Math.sin(step * 2 - 1.12 + j * 0.53)
        ear.rotation.z =
          s *
            (0.022 * Math.sin(t * 2.7 + j * 0.51) -
              walk * (0.078 + 0.179 * wave) +
              move.lag * 0.9 +
              0.11 * recoil +
              0.12 * dead +
              0.17 * seated +
              0.088 * offer -
              0.092 * tension +
              0.102 * brace) +
          0.06 * sway +
          (lag - (j ? .016 : .003) * lagSpeed) * (side ? 1 : s) +
          s * (tuck * 0.27 - 0.048 * kick) -
          idle * (j ? 0.068 : 0.17) * earBeat -
          0.137 * tiltEar +
          s * 0.138 * perk
        ear.rotation.x =
          walk * (0.123 + 0.142 * wave) - kick * 0.077 + 0.38 * lag + 0.055 * inhale - 0.17 * m.loaded
        ear.position.y =
          b[EarA + j].y +
          Math.round(walk * 2 * Math.cos(2 * step - 0.64 + j * 0.38) + 2.4 * earBeat * (1 - j) - 1.6 * recoil)
      }
      tail.position.x = b[Tail].x + dress.position.x
      tail.position.y = b[Tail].y + bounce
      tail.rotation.z =
        (i === 2 ? 1 : -1) *
        (0.133 * Math.sin(t * 5.3) +
          walk * (0.16 + 0.29 * Math.sin(step - 1.29)) +
          curl +
          move.spring +
          0.35 * tuck +
          seized * (0.39 + 0.22 * Math.sin(t * 16)) +
          0.177 * tension -
          0.22 * dead -
          0.23 * seated +
          0.19 * settle +
          0.387 * perk +
          0.087 * joy)
      tail.rotation.y = (behind ? 0.4 : 0.22) * Math.sin(step - 0.58) * walk + 0.73 * curl - .019 * curlSpeed
      for (const [j, leg] of [l, r].entries()) {
        const n = j ? 1 : -1
        const spread = move.stride * 0.42 + lunging * 1.12 + 0.56 * brace + 0.66 * tension + 0.17 * recoil
        leg.rotation.x =
          n * leap * 0.77 +
          n * 0.11 * move.stride -
          0.83 * seated +
          n * stride * (side ? 0.12 : 0.64) +
          0.58 * tuck
        leg.rotation.z =
          n * stride * (side ? 0.73 : i >= 3 ? 0.49 : 0.18) +
          n * 0.27 * spread +
          seized * (n * 0.24 * Math.sin(17 * t) + 0.21 * projection) +
          0.494 * crossStep -
          0.55 * tuck * projection +
          0.43 * dead +
          (side ? -0.69 * projection : n * 0.44) * seated
        leg.position.y =
          b[FootA + j].y +
          Math.round(Math.max(0, n * stride) * 5 + bounce * 0.28 + seated * 5 + 4 * tuck + hop * 7)
        leg.position.x =
          b[FootA + j].x +
          Math.round(
            n * move.stride * (side ? 2.8 : 1.16) +
              n * stride * (side ? 2 : 1) +
              spread * n * 1.58 +
              seated * (side ? projection * 3.87 : n * 1.6) +
              crossStep * 2.08 +
              (j ? 3.6 : -1.6) * lunging * projection,
          )
      }

      // Sleeves are part of the animated mesh. Keep the painted collar,
      // dress and trim behind them as a continuous costume.
      const fx = Math.sin(facingAngle),
        fz = Math.cos(facingAngle)
      const R = right,
        L = left
      const kind = act === 'thrust' ? 'blade' : g.weapon.kind
      const katana = kind === 'blade'
      const relic = act === 'thrust' && g.weapon.kind !== 'blade' ? 'mercy' : g.weapon.relic
      const tip = relic ? reach[relic] : 1.78
      const pole = relic === 'axe' || relic === 'halberd' || relic === 'spear'
      const dainty = relic === 'mercy' || relic === 'reduvia' || relic === 'rapier' || relic === 'claws'
      const axe = act === 'throw'
      const two = arbalest || kind === 'scatter'
      const stowed =
        !!action || g.phase === 'rest' || (g.finesse.sheathed && !(swing || thrust || cast || act === 'load'))
      const unarmed = stowed
        ? 1
        : close || grasp
          ? smooth(clock, 0, 0.128) * (1 - smooth(clock, 0.838, 1))
          : 0
      const hidden = stowed || unarmed > 0.51
      const recoilBow = kind === 'scatter' ? kick * .044 : two ? kick * 0.083 : kick * 0.119
      const reachBack = thrust ? tension * 1.09 : 0
      const throwBack = axe ? ready * (1 - cut) : 0
      const attack = swing || thrust
      const lift = attack ? ready : cast ? (axe ? ready : Math.max(prep, aimRest)) : aimRest
      const aimReady = two ? 1 - unarmed : 0
      const guard = brace * (attack ? 1 - ready : 1)
      const gripBoth =
        (dainty && act !== 'thrust'
          ? 0
          : heavy || thrust
            ? ready
            : pole || relic === 'claymore'
              ? 0.88 * ready
              : aimReady) *
        (1 - guard) *
        (1 - tuck) *
        (1 - dead)
      const track = attack ? T.MathUtils.lerp(0, 1, smooth(weight, 0.039, 0.244)) * (1 - release) : lift
      const arcing = swing && !thrust
      // Wind from the hip. The shoulder leads the elbow, with the wrist
      // trailing the acceleration of the torso and following the blade
      // past contact. All three settle back into the carry pose together.
      const lead = arcing ? (smooth(weight, 0.205, 0.567) * 2 - 1) * ready * stroke.side : 0
      const follow = arcing ? smooth(weight, 0.556, 0.747) * (1 - smooth(weight, 0.759, 0.956)) : 0
      const torsoTurn =
        move.torque +
        0.288 * lead -
        0.191 * reachBack +
        0.316 * lunging -
        0.142 * throwBack -
        0.172 * load +
        0.059 * stride
      const centreX = dress.position.x * unit * flip + 0.02 * fx
      const shoulderY = (b[Sleeve].y + bounce) * v.root.scale.y + v.root.position.y - 0.014
      const liftY =
        0.026 * ready +
        (0.056 + (stroke.plane === 'chop' ? 0.032 : stroke.plane === 'rise' ? -0.058 : 0)) * tension -
        0.037 * lunging -
        0.045 * kick
      const lunge = fx * (move.lean * 0.006 + 0.036 * lunging - 0.032 * tension)
      const sideX = Math.cos(facingAngle + torsoTurn),
        sideZ = -Math.sin(facingAngle + torsoTurn)
      for (const arm of arms) {
        const sign = arm === R ? -1 : 1
        const z = 0.092 + sign * 0.159 * sideZ + 0.018 * fz
        const w = 0.172 - 0.032 * gripBoth - 0.021 * tuck
        arm.shoulder.set(
          centreX + lunge + sign * sideX * w,
          shoulderY - sign * liftY + 0.024 * stride * sign,
          z,
        )
        if (close && arm === R) {
          arm.shoulder.x += 0.165 * fx * fill
          arm.shoulder.y += 0.113 * fill
          arm.shoulder.z += (0.067 + 0.074 * fz) * fill
        }
        // Elbows trail the stroke and stay out of the ribcage.
        arm.pole.set(
          sign * sideX * 0.91 - fx * 0.87,
          -0.68 - 0.81 * lift - 0.37 * aimReady,
          sign * sideZ * 0.81 - fz * 0.55 + 0.08,
        )
        arm.material.color.setRGB(light.x, light.y, light.z)
        arm.root.visible = ashes.value < 1
      }
      // Author idle and raised rotations around the same socket. Keep yaw
      // unwrapped across a cut so recovery never takes a shortcut through
      // the other side of the face when a target crosses due north.
      const restingYaw =
        facingAngle + (two ? 1.289 : katana ? -1.28 : -1.17) * fz ** 4 + 0.088 * stride - 0.17 * lag
      tall = 0
      const roomSpace =
        scenery && !hidden
          ? crowding(g, fx, fz, restingYaw, katana ? tip : two ? 0.875 : kind === 'disc' ? 0.57 : 1.04, two)
          : 0
      clearance =
        place !== g.floor
          ? roomSpace
          : T.MathUtils.lerp(
              clearance,
              roomSpace,
              1 - Math.exp(-elapsedPose * (roomSpace > clearance ? 15 : 8.2)),
            )
      // Lower the point away from a conversational partner instead of
      // bringing it up through their face, even on the smith's anvil side.
      const guest = scenery && katana ? near(g) : undefined
      const facingGuest =
        guest && guest.id !== 10
          ? (guest.x - g.player.x) * Math.sin(restingYaw) + (guest.z - g.player.z) * Math.cos(restingYaw)
          : 0
      const partner = guest
        ? smooth(facingGuest, 0.691, 1.146) *
          (1 - smooth(Math.hypot(guest.x - g.player.x, guest.z - g.player.z), 1.733, 2.19))
        : 0
      const polite = katana ? Math.max(tall, partner) : 0
      courtesy =
        place !== g.floor ? polite : T.MathUtils.lerp(courtesy, polite, 1 - Math.exp(-elapsedPose * 10))
      place = g.floor
      const relaxed = (1 - lift) * (1 - guard) * (1 - tuck) * (1 - dead)
      const turnAside = courtesy * relaxed
      const drawIn = clearance * relaxed * (1 - courtesy)
      const forwardYaw = facingAngle + signed(direction - facingAngle)
      const firing =
        forwardYaw +
        (axe ? -1.32 * (1 - cut) + 0.82 * cut : arcing ? bladeTrace(g).arc * (2 * cut - 1) * stroke.side : 0)
      const outer = arcing
        ? (firing - forwardYaw) *
          Math.abs(fx) ** 2 *
          (1 - smooth(weight, 0.184, 0.324)) *
          (heavy ? 0.838 : 0.364)
        : 0
      const flourish =
        kind === 'pistol'
          ? (m.skill ? -0.78 : -0.28) * prime
          : kind === 'motor'
            ? 0.079 * kick
            : kind === 'disc' && m.skill
              ? 0.31 * prime
              : 0
      const yaw = restingYaw + (firing - outer - restingYaw) * lift + 0.081 * guard - 0.24 * load + flourish
      // Hold a charged cut just outside the cheek. Compress the range of
      // end-on directions during preparation only. On release the guard
      // blends back into the exact sweep traced by the hit volume.
      const highGuard =
        arcing && (act === 'heavy' || (relic === 'axe' && stroke.plane === 'chop'))
          ? smooth(weight, 0.02, 0.186) * (1 - smooth(weight, 0.238, 0.46))
          : 0
      const behindShoulder = forwardYaw - (relic === 'axe' ? 1.415 : 1.167)
      const sn = Math.sin(behindShoulder)
      const windYaw = behindShoulder + Math.atan2(4.73 * sn * Math.cos(behindShoulder), 1 + 4.73 * sn * sn)
      const pitch0 = katana
        ? (pole ? 0.157 : dainty ? 0.41 : 0.335) + 0.051 * stride
        : kind === 'disc'
          ? 0.739 * Math.cos(restingYaw)
          : two
            ? 0.347 + 0.041 * stride
            : 0.391
      const second = !m.link && ['rapier','claws','axe'].includes(relic || '') && (act==='heavy' || act==='draw')
        ? smooth(m.age,m.windup,(m.windup+m.contact)*.5) : 0
      const regrip = Math.sin(second * Math.PI)
      const pitch1 = thrust
        ? -0.078 + (finish?.pitch ?? 0)
        : act === 'draw'
          ? relic === 'axe'
            ? -1.13 * (1 - cut) + 0.297 * cut
            : relic === 'claymore'
              ? 0.37 - 1.29 * cut
              : relic === 'halberd' || relic === 'spear'
                ? -0.51 * (1 - cut) + 0.23 * cut
                : relic === 'fang'
                  ? 0.234 - 0.75 * cut
                  : 0.041 - 0.091 * (1 - cut)
          : arcing
            ? bladePitch(stroke.plane, cut, stroke.side, heavy) + 0.067 * follow
            : axe
              ? -0.71 * (1 - cut) + 0.52 * cut
              : -0.101 -
                0.047 * g.charge -
                prime *
                  (kind === 'pistol' ? 0.58 : kind === 'bow' ? 0.123 : kind === 'scatter' ? -0.14 : 0.041)
      const cant = katana
        ? (relic === 'claws' ? 0.12 : stroke.plane === 'hook' && swing ? 0.209 - 0.86 * ready : 0.209) +
          (pole ? 0.33 : 0.563) * lift -
          0.34 * lead
        : kind === 'disc'
          ? 0.748 * Math.sin(yaw) * (1 - lift)
          : two
            ? Math.sin(yaw) * (-0.316 + 0.424 * lift + 0.66 * load)
            : 0.083
      const pitchGrip =
        T.MathUtils.lerp(pitch0, pitch1, lift) +
        0.59 * seized +
        load * 0.255 -
        kick * (kind==='scatter' ? .062 : two ? 0.14 : 0.265) +
        guard * 0.264 +
        0.575 * tuck
      // Bring the hilt to the ribs and carry the edge above obstacles.
      const safePitch = katana ? -0.829 : two ? 0.78 : kind === 'disc' ? 0.802 : 0.952
      const safeYaw = katana ? yaw + 0.522 * Math.sin(2 * yaw) : yaw
      const wallKick = swing ? m.stoneRebound : 0
      // Supinate on the rising forehand, then unwind before the follow-through.
      // Rotating about the blade doesn't move either hand or change the hit arc.
      const forehand = relic === 'fang' && arcing && stroke.plane === 'rise' && act === 'light'
        ? 0.55 * smooth(fx, 0.42, 0.97) * smooth(weight, 0.08, 0.245) * (1 - smooth(weight, 0.49, 0.684))
        : 0
      angleGrip.set(
        T.MathUtils.lerp(pitchGrip + move.pitch, safePitch, drawIn),
        T.MathUtils.lerp(yaw, safeYaw, drawIn),
        cant + move.roll - forehand,
        'YXZ',
      )
      if (turnAside > 0) {
        const reverse = -2.682 * Math.sin(restingYaw)
        angleGrip.y += reverse * turnAside
        angleGrip.x = T.MathUtils.lerp(angleGrip.x, 0.283, turnAside)
      }
      if (highGuard) {
        angleGrip.x = T.MathUtils.lerp(angleGrip.x, -0.543 - 0.128 * m.loaded, highGuard)
        angleGrip.y = T.MathUtils.lerp(angleGrip.y, windYaw, highGuard)
        angleGrip.z = T.MathUtils.lerp(angleGrip.z, 0.339, highGuard)
      }
      angleGrip.x -= (thrust ? 0.14 : 0.26) * wallKick
      if (attack && !finish) {
        const turn = smooth(ready, .12, .84) * (1 - tuck)
        const sideView = smooth(Math.abs(Math.sin(angleGrip.y)),.2,.94)
        if (relic === 'rapier' || relic === 'mercy' || relic === 'halberd' || relic === 'claws') {
          // Turn the broad face out before the thrust, maintaining the
          // direction of the tip and the original pivot between the hands.
          const bevel = relic==='claws' ? -.62 : relic === 'halberd' ? -.21 : -.13
          angleGrip.z = T.MathUtils.lerp(angleGrip.z, bevel*Math.sign(Math.sin(angleGrip.y)),turn * (.5+.5*sideView))
        }
        if (relic==='claymore' && arcing)
          angleGrip.x += .44 * turn * (1-sideView) * (1-highGuard)
        if (relic==='axe' && act==='draw') angleGrip.x -= .76 * regrip
        if (relic==='rapier' && act==='draw' && !m.link)
          angleGrip.x = T.MathUtils.lerp(angleGrip.x,-1.23,turn)
        if (relic==='claymore' && act==='draw' && !m.link)
          angleGrip.x = T.MathUtils.lerp(angleGrip.x,.36,turn)
        if (relic==='spear' && m.hold>0) angleGrip.x += .045*Math.sin(22*m.hold)*turn
      }
      angleGrip.y -= (arcing ? 0.21 * stroke.side : 0) * wallKick
      if (finish) {
        angleGrip.y -= finish.yaw
        angleGrip.z += finish.roll
      }
      // Tuck the point at stone. The visible wake and contact flecks use
      // the same swept obstruction boundary.
      let tuckEdge = 0, poleSpace = Infinity
      if (scenery && swing && katana && act !== 'thrust' && g.hot) {
        const span = tip + 0.47
        const space = bladeSpace(g.room, g.player, Math.sin(firing), Math.cos(firing), span)
        // Choke up on a pole as the point reaches stone. Both palms keep
        // hold of the shaft instead of lifting a spear through the face.
        if (thrust && pole) poleSpace = space
        const available = thrust && pole ? 0.42 * tip + 0.6 : span
        tuckEdge = (1 - smooth(space / available, 0.25, 1)) * ready * (1 - highGuard)
        angleGrip.x = T.MathUtils.lerp(angleGrip.x, thrust ? (pole ? 0.26 : 0.65) : -1.296, tuckEdge)
      }
      hand.quaternion.setFromEuler(angleGrip)
      // In repose the tip hangs beside the knee. As the arm extends it
      // rotates into the world plane used by the measured hit and trail.
      hand.quaternion.premultiply(
        raiseQ.setFromAxisAngle(
          X,
          pitch *
            (1 - 0.81 * highGuard) *
            (two ? 0.862 + 0.138 * lift : lift * (1 - (arcing ? 0.46 * cut : 0))),
        ),
      )
      // Align the waist and grip during the draw.
      hip.set(centreX - fz * 0.16 + fx * 0.075, shoulderY - 0.226, 0.11 + fx * 0.14 + fz * 0.09)
      sheathRotation
        .setFromEuler(angleGrip.set(0.27, facingAngle - 2.24, 0.19, 'YXZ'))
        .premultiply(raiseQ.setFromAxisAngle(X, pitch))
      if (move.tuck > 0) hand.quaternion.slerp(sheathRotation, move.tuck * (1 - tuckEdge))
      // A very quick hook can cross the centre line in two frames. Limit
      // the wrist *before* locating either socket, so both hands stay on
      // the same haft. Seeking or entering a room resets the pose.
      const continuous = elapsedPose > 0 && elapsedPose < 0.085 && !hidden && hand.visible
      if (continuous) {
        hand.quaternion.copy(lastGrip.rotateTowards(hand.quaternion, 32.4 * elapsedPose))
      }
      lastGrip.copy(hand.quaternion)
      const size = arbalest
        ? 0.956
        : kind === 'scatter'
          ? 0.937
          : kind === 'disc'
            ? 0.885
            : katana
              ? 0.986
              : 1
      hand.scale.setScalar(size)
      const realGrip = onWeapon
        .set(0, arbalest ? -0.052 : kind === 'scatter' ? -0.065 : 0, arbalest ? -0.039 : 0)
        .multiplyScalar(size)
        .applyQuaternion(hand.quaternion)
      const guide = socket
        .set(
          0,
          arbalest ? -0.017 + 0.147 * load : kind === 'scatter' ? -0.029 : 0,
          katana
            ? pole
              ? -0.276
              : dainty
                ? -0.11
                : -0.159 + 0.469 * move.tuck
            : arbalest
              ? 0.314 - 0.294 * load
              : kind === 'scatter'
                ? 0.412 - 0.169 * load
                : 0,
        )
        .multiplyScalar(size)
        .applyQuaternion(hand.quaternion)
        .sub(realGrip)
      const shoulder = R.shoulder
      const idleReach = 0.084 + stride * 0.099 - 0.055 * guard + 0.019 * joy
      rightTarget.set(
        shoulder.x - 0.182 * fz + fx * idleReach,
        shoulder.y - 0.291 - 0.025 * guard + 0.014 * inhale + 0.02 * stride ** 2,
        shoulder.z + 0.115 * fx + 0.077 * fz + 0.041,
      )
      if (aimReady > 0) {
        // In low ready the weight is split between the trigger hand and palm
        // under the stock. Pump / reload cycles move the forward hand along it.
        rightTarget.lerp(
          goal.set(
            centreX - fz * 0.167 + fx * 0.122,
            shoulderY - 0.279 + 0.031 * sway - 0.026 * load,
            0.115 + fx * 0.123 + 0.194 * fz,
          ),
          aimReady,
        )
      }
      if (drawIn > 0) {
        goal.set(
          centreX - fz * (katana ? 0.376 - 0.328 * Math.max(0, fx) : 0.18) + fx * (katana ? 0.444 : 0.035),
          shoulderY - (katana ? 0.116 : 0.17),
          0.135 + fx * 0.164 + 0.101 * fz,
        )
        rightTarget.lerp(goal, drawIn)
      }
      if (turnAside > 0) {
        goal.set(centreX - fz * 0.25 + fx * 0.116, shoulderY - 0.24, 0.283 + fx * 0.126 + 0.118 * fz)
        rightTarget.lerp(goal, turnAside)
      }
      if (attack) {
        const pathY = finish ? finish.lift : thrust
          ? g.combo === 2
            ? 0.084
            : -0.014
          : stroke.plane === 'rise'
            ? 0.172 * cut - 0.066
            : stroke.plane === 'level'
              ? 0.038
              : stroke.plane === 'chop'
                ? 0.079 - 0.15 * cut
                : stroke.plane === 'rake'
                  ? 0.09 * (2 * cut - 1) * stroke.side
                  : 0
        const power = thrust ? (act === 'thrust' ? m.impale : smooth(weight, 0.236, 0.42) - .58*regrip) : cut
        const arcX = Math.sin(firing),
          arcZ = Math.cos(firing)
        const draw = thrust ? -0.076 + 0.484 * power + (finish?.grip ?? 0) : 0.192 + 0.159 * Math.sin(cut * Math.PI) + 0.057 * cut
        const advance = thrust ? 0.009 : 0.103 + 0.1 * lunging + 0.13 * tension * Math.abs(fx)
        goal.set(
          shoulder.x + arcX * draw + advance * fx + fz * 0.067 * lead,
          shoulder.y +
            pathY +
            (thrust
              ? -0.121 + 0.086 * power
              : (heavy ? 0.052 : -0.023) * (1 - cut) - 0.135 * cut - 0.084 * follow) -
            0.082 * Number(act === 'draw'),
          shoulder.z + arcZ * draw + advance * fz + 0.046 - 0.065 * fx * lead,
        )
        rightTarget.lerp(goal, track)
        if (tuckEdge > 0) {
          rightTarget.lerp(
            goal.set(
              shoulder.x - 0.13 * fz + (thrust && pole ? -0.195 : 0.084) * fx,
              shoulder.y - (thrust && pole ? 0.113 : 0.216),
              shoulder.z + 0.096 * fx + 0.095 * fz,
            ),
            0.9 * tuckEdge,
          )
        }
        if (highGuard) {
          goal.set(
            centreX + 0.345 * Math.sin(windYaw) + 0.035 * fx,
            shoulderY - 0.134 + 0.064 * m.loaded,
            0.122 + 0.124 * fx + 0.089 * fz,
          )
          rightTarget.lerp(goal, highGuard)
        }
        rightTarget.x -= fx * wallKick * 0.115
        rightTarget.z -= fz * wallKick * 0.115
      } else if (axe) {
        const n = cut * 0.66 - 0.25
        goal.set(
          shoulder.x + fx * n - 0.15 * fz,
          shoulder.y + 0.175 * (1 - cut) - 0.166 * cut,
          shoulder.z + fz * n + 0.177 * fx,
        )
        rightTarget.lerp(goal, track)
      } else if (two || kind === 'pistol') {
        const hold =
          (kind==='scatter' ? .218 : two ? 0.143 : 0.345) -
          recoilBow -
          0.031 * g.charge -
          (kind === 'bow' ? 0.092 : kind === 'scatter' ? 0.059 : 0.038) * prime
        goal.set(
          centreX - 0.08 * fz + fx * hold,
          shoulderY -
            (kind==='scatter' ? .261 : .173) +
            0.036 * g.charge +
            0.026 * kick +
            prime * (kind === 'pistol' ? 0.234 : kind === 'bow' ? 0.078 : kind === 'scatter' ? -0.053 : 0),
          0.123 + 0.077 * fx + fz * hold,
        )
        rightTarget.lerp(goal, track)
      }
      if ((attack || cast) && !hidden) {
        const allow = 1 - tuckEdge
        rightTarget.x += fx * move.reach * allow
        rightTarget.z += fz * move.reach * allow
        rightTarget.y += move.lift * allow
        if (move.tuck) rightTarget.lerp(hip, move.tuck * allow)
      }
      if (close || grasp) {
        if (close)
          goal.set(
            centreX + fx * (0.685 - 0.114 * fz * fz) - 0.036 * fz,
            shoulderY + 0.151 - 0.077 * fz * fz,
            0.376 + 0.215 * fz + 0.139 * fx,
          )
        else goal.set(centreX + fx * 0.386, shoulderY - 0.284, 0.136 + fz * 0.249)
        rightTarget.lerp(goal, close ? fill : ready)
      }
      if (offer)
        rightTarget.lerp(
          goal.set(
            centreX + fx * 0.514 - 0.076 * fz,
            shoulderY + (push ? 0.046 : mode === 'restore' ? 0.178 : -0.16) - 0.139 * bend,
            0.074 + fz * 0.475 + 0.082 * fx,
          ),
          offer,
        )
      const fold = Math.max(tuck, dead, seated)
      if (fold > 0)
        rightTarget.lerp(
          goal.set(centreX - 0.052 * fz + 0.151 * fx, shoulder.y - 0.175, 0.133 + 0.202 * fz),
          fold,
        )

      // Ease just the fastest dagger thrusts into the extension. The support
      // hand, when present, is solved below and must never lag this hand.
      if (continuous && !two && (attack || cast)) {
        const distance = rightTarget.distanceTo(R.palm)
        const travel = 13.8 * elapsedPose
        if (distance > travel) rightTarget.lerp(R.palm, 1 - travel / distance)
      }
      // Intersection of both reach spheres. Solving this before rotating
      // either wrist prevents a floating support hand at oblique angles.
      if (gripBoth > 0) {
        guideCentre.copy(L.shoulder).sub(guide)
        common.copy(rightTarget)
        // Honour the inner radius too. The elbows cannot fold through the shoulder.
        for (let pass = 0; pass < 9; pass++) {
          common
            .sub(guideCentre)
            .clampLength(L.span * 0.225, L.span * 0.988)
            .add(guideCentre)
          common
            .sub(shoulder)
            .clampLength(R.span * 0.225, R.span * 0.988)
            .add(shoulder)
        }
        rightTarget.lerp(common, gripBoth)
      }
      shaft
        .set(kind === 'disc' ? 1 : 0, two ? -1 : 0, katana || kind === 'pistol' ? 1 : 0)
        .applyQuaternion(hand.quaternion)
      R.solve(rightTarget, hidden ? undefined : shaft)
      hand.position.copy(R.palm).sub(realGrip)
      hand.visible = !hidden && dead < 0.07
      saya.visible = hand.visible && katana && !relic && !rolling && !stowed
      if (saya.visible) {
        saya.position.copy(hip).lerp(hand.position, move.tuck)
        saya.quaternion.copy(sheathRotation).slerp(hand.quaternion, move.tuck)
        saya.scale.set(size, size, size * (1 - (1 - move.tuck) * (0.27 + 0.26 * drawIn)))
        saya.position.z -= 0.18 * (1 - move.tuck)
      }
      // Slide the rigid haft through both solved sockets. Account for the
      // extending wrist, but let the point spring away during recoil.
      let shortGrip = 0
      if (poleSpace < tip + 0.47) {
        const advance = R.palm.x * Math.sin(firing) + (R.palm.z - 0.09) * Math.cos(firing)
        const reach = (poleSpace - advance - 0.19 * wallKick) / size
        shortGrip = T.MathUtils.clamp(tip - reach, 0, 0.58 * tip) * ready
      }
      for (const o of gear) {
        o.m.visible = o.k === (relic ?? kind) && !(o.k === 'disc' && g.inFlight)
        if (o.m.visible && pole) o.m.position.z = -shortGrip
        if (arbalest && o.m.visible)
          drawBow(o.m, g.charge, kick, load, (!g.weapon.uncocked && g.weapon.ammo > 0) || (act === 'load' && clock > 0.71))
      }
      muzzle.position.set(
        0,
        arbalest ? 0.203 : kind === 'scatter' ? 0.11 : 0,
        arbalest ? 0.887 : kind === 'scatter' ? 0.84 : katana ? tip - shortGrip : gemTip,
      )
      for (const [j, fl] of bottles.entries()) {
        fl.visible = close && hidden && (m.blue ? j === 1 : j === 0)
        if (!fl.visible) continue
        fl.rotation.z = (fx * 1.134 - fz * 0.292) * fill
        fl.scale.setScalar(unit * (0.77 + 0.58 * Math.sin(clock * Math.PI)))
        fl.position.copy(R.palm)
        fl.position.z += behind ? -0.07 : 0.109
        fl.position.y += 0.049
        fl.position.x += fx * (0.107 - 0.072 * fz * fz) * fill
      }
      const other = L.shoulder
      const swingLeft = move.elbow + 0.064 - 0.153 * stride - 0.154 * lunging + 0.125 * tension
      leftTarget.set(
        other.x + fz * 0.165 + fx * swingLeft,
        other.y - 0.308 + 0.043 * stride ** 2 + 0.083 * lunging + 0.067 * brace,
        other.z - 0.102 * fx + fz * swingLeft + 0.021,
      )
      leftTarget.lerp(goal.copy(R.palm).add(guide), gripBoth)
      const rake = relic==='claws' && swing && act!=='thrust' && m.beat===1 ? ready * smooth(cut,.07,.57) : 0
      if (rake) leftTarget.lerp(goal.set(other.x+.43*fx+.14*fz,other.y-.1,other.z+.43*fz-.11*fx+.09),rake)
      if (fold)
        leftTarget.lerp(goal.set(centreX + 0.109 * fz + 0.152 * fx, other.y - 0.19, 0.115 + 0.184 * fz), fold)
      if (offer && (push || mode === 'restore'))
        leftTarget.lerp(
          goal.set(centreX + fx * 0.49 + 0.136 * fz, other.y + 0.068, 0.074 + 0.427 * fz - 0.086 * fx),
          offer,
        )
      const punch = m.guarding > 0.02 ? Math.sin((m.guarding / 0.16) * Math.PI) : 0
      if (guard > 0) {
        const f = 0.411 - punch * 0.116 + shoveShield
        const swat = sweepShield * (0.48 * m.parryPhase - 0.066) + m.parryFlash * 0.27
        goal.set(
          centreX + (0.096 + swat) * fz + fx * f,
          other.y - 0.041 - 0.053 * fz + 0.087 * sweepShield,
          0.087 + fz * f - (0.091 + swat) * fx,
        )
        leftTarget.lerp(goal, guard)
      }
      if (guard > 0.35) shaft.set(0, 1, 0)
      L.solve(leftTarget, gripBoth > 0.4 || guard > 0.35 ? shaft : undefined)
      offClaw.visible = hand.visible && relic==='claws' && !rolling && guard < .04 && !finish
      if (offClaw.visible) {
        offClaw.position.copy(L.palm)
        offClaw.scale.setScalar(size)
        offClaw.quaternion.setFromEuler(angleGrip.set(.47-.66*rake, facingAngle+.75-.88*rake,.33,'YXZ'))
      }
      shield.visible = guard > 0.042 && !rolling && dead < 0.07
      if (shield.visible) {
        shield.quaternion
          .setFromEuler(
            angleGrip.set(
              -0.113 - 0.151 * punch + 0.19 * sweepShield,
              forwardYaw - 0.157 + sweepShield * 1.27 - 0.54 * shoveShield,
              (1 - guard) * 0.453 - 0.39 * sweepShield,
              'YXZ',
            ),
          )
          .premultiply(raiseQ.setFromAxisAngle(X, pitch * 0.71))
        shield.position.copy(L.palm)
        shield.scale.setScalar(1.695 * smooth(guard, 0.021, 0.69))
      }
    }
  }
  return { root, muzzle, update, loaded, bindings: { right, left, hand, shield } }
}
