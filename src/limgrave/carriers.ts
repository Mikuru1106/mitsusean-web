import * as T from 'three'
import { Arm, type Costume } from './limbs'
import type { sculpted } from './relief'

// Shoulder half-span, height from soles, reach to the centre of the grip,
// arm thickness. Author in body heights so bindings survive different scales
// in the atlas, summons and the live game.
const suits: Record<number, [Costume, number, number, number, number]> = {
  1: ['smith', 0.242, 0.62, 0.398, 0.087],
  4: ['warrior', 0.146, 0.424, 0.225, 0.045],
  5: ['rider', 0.095, 0.659, 0.174, 0.036],
  8: ['sentry', 0.181, 0.445, 0.223, 0.056],
  9: ['lord', 0.221, 0.441, 0.262, 0.064],
  10: ['omen', 0.158, 0.498, 0.333, 0.048],
  22: ['elite', 0.192, 0.483, 0.247, 0.065],
  23: ['archer', 0.165, 0.465, 0.226, 0.056],
  24: ['outlaw', 0.173, 0.467, 0.239, 0.05],
}
export type Body = ReturnType<typeof sculpted>
const V = T.Vector3
const clamp = T.MathUtils.clamp
const side = new V(),
  grip = new V(),
  forward = new V(),
  hilt = new V(),
  offset = new V(),
  dual = new V()
export function bearer(id: number, height: number, root: T.Group) {
  return suits[id] ? new Bearer(id, height, root) : undefined
}
export class Bearer {
  readonly right: Arm
  readonly left: Arm
  readonly main = new V()
  readonly off = new V()
  private base = new V()
  readonly shaft = new V()
  readonly spare = new V()
  readonly id: number
  readonly height: number
  private breadth: number
  private y: number
  private x = 0
  private z = 1
  heading = 0
  private dt = 0.1
  private lastAngle = new WeakMap<T.Object3D, number>()
  constructor(id: number, height: number, parent: T.Group) {
    const [style, width, y, reach, radius] = suits[id]
    this.height = height
    this.id = id
    this.breadth = width * height
    this.y = y * height
    this.right = new Arm(style, reach * height, radius * height)
    this.left = new Arm(style, reach * height, radius * height, -1)
    parent.add(this.right.root, this.left.root)
  }
  // Resolve the physical left and right of the character independently of
  // which painted angle is visible. Passing through a mirrored view cannot
  // swap the weapon into the opposite hand.
  place(body: Body, x: number, z: number, twist: number, lift: number, sway: number, dt = 0.1) {
    this.dt = dt
    const h = this.height
    this.x = x
    this.z = z
    this.heading = Math.atan2(x, z)
    const sw = Math.sin(twist),
      cw = Math.cos(twist)
    const fx = x * cw + z * sw,
      fz = z * cw - x * sw
    const w = this.breadth
    // The sockets follow the chest, including the smith's lean and the
    // forward step of an attacker. Alternate shoulders counterbalance gait.
    const cloak = this.id === 10 || this.id === 9 || this.id === 22 || this.id === 4 || this.id === 5
    this.base.set(0, this.y * body.root.scale.y, h * (0.043 + (cloak ? Math.min(0, z) * 0.159 : 0)))
    this.base.applyQuaternion(body.root.quaternion).add(body.root.position)
    const d = this.id === 1 || this.id === 9 ? 0.71 : 0.846
    side.set(fz * w, -h * lift, -d * fx * w)
    for (let j = 0; j < 2; j++) {
      const s = j ? 1 : -1,
        arm = j ? this.left : this.right
      arm.shoulder.copy(this.base).addScaledVector(side, s)
      const broad = this.id === 10 || this.id === 9 || this.id === 1
      if (broad) {
        // Keep the far deltoid under the mantle, while bringing the hand
        // clear on three-quarter turns.
        arm.shoulder.z += h * (0.019 + (this.id === 1 ? 0.059 : 0.109) * Math.max(0, z))
      }
      arm.shoulder.x += h * (0.014 * x + 0.015 * sway)
      arm.pole.set(s * fz * 0.86 - fx * 0.61, -0.719, -s * fx * 0.856 - fz * 0.68 + 0.092)
      arm.root.visible = body.view >= 0
      if (body.joints[0]) arm.material.color.copy(body.joints[0].material.color)
    }
  }
  // Rest or action target specified as fractions of reach: forward,
  // upward and across the body. A second target can be blended in-place.
  reach(hand: 0 | 1, f: number, y: number, w: number, weight = 1) {
    const p = hand ? this.off : this.main
    const arm = hand ? this.left : this.right
    grip.set(f * this.x + w * this.z, y, f * this.z - w * this.x)
    grip.multiplyScalar(arm.span).add(arm.shoulder)
    return p.lerp(grip, weight)
  }
  relax(stride: number, breath: number) {
    this.reach(0, 0.308 + 0.249 * stride, -0.819 + 0.039 * breath, -0.21)
    this.reach(1, 0.262 - 0.278 * stride, -0.846 + 0.033 * breath, 0.196)
  }
  // Direction of the whole haft, with a small amount of foreshortening
  // towards the floor. The complete weapon turns about the solved wrist.
  aim(hand: 0 | 1, yaw: number, elevation: number, tilt = 0.465) {
    const p = hand ? this.spare : this.shaft
    const a = this.heading + yaw
    const up = Math.sin(elevation),
      d = Math.cos(elevation),
      z = Math.cos(a) * d
    return p.set(
      Math.sin(a) * d,
      up * Math.cos(tilt) - z * Math.sin(tilt),
      up * Math.sin(tilt) + z * Math.cos(tilt),
    )
  }
  bind(hand: 0 | 1, item?: T.Object3D, shaft?: T.Vector3) {
    const arm = hand ? this.left : this.right
    const target = hand ? this.off : this.main
    const spot = arm.solve(target, shaft)
    if (item) item.position.copy(spot)
    return spot
  }
  // All short steel has its point on local -Y. Angle is around the actual
  // hilt. +Z stays close to the observer for readable broad faces.
  edge(hand: 0 | 1, item: T.Object3D, yaw: number, lift: number, cant = 0, tilt = 0.446) {
    const shaft = this.aim(hand, yaw, lift, tilt)
    // Compose around the actual vertical and haft axes. Aiming into the
    // camera must not invert the wrist as the projected vector reaches zero.
    const a = this.heading + yaw
    item.rotation.set(tilt, a, 0, 'XYZ')
    item.rotateX(-Math.PI * 0.5 - lift)
    item.rotateY(cant - 1.253 * Math.sin(a) * (0.84 + 0.16 * Math.cos(lift)))
    this.bind(hand, item, shaft)
  }
  // The point on these weapons is at local +Y. If the source is a painted
  // diagonal, register its measured shaft angle once instead of offsetting
  // the hand during each move.
  haft(hand: 0 | 1, item: T.Object3D, yaw: number, lift: number, tilt: number, turn = 0) {
    const shaft = this.aim(hand, yaw, lift, tilt)
    const projected = Math.hypot(shaft.x, shaft.y)
    const goal = Math.atan2(-shaft.x, shaft.y)
    // An end-on axe has no unique screen roll. Parallel transport the
    // previous roll through that singular interval, limiting only spin
    // about the palm and allowing it to settle on the other side.
    const old = this.lastAngle.get(item)
    let rot = goal
    if (old != null && this.dt < 0.0999) {
      const delta = Math.atan2(Math.sin(goal - old), Math.cos(goal - old))
      const limit = this.dt * (18.4 + 7.6 * T.MathUtils.smoothstep(projected, 0, 0.64))
      rot = old + clamp(delta, -limit, limit)
    }
    this.lastAngle.set(item, rot)
    // A broad axe or polearm must retain a readable silhouette end-on.
    const f = Math.atan2(shaft.z, Math.max(projected, 0.04))
    item.rotation.set(clamp(f, -1.015, 1.015), 0, rot, 'ZXY')
    item.rotateZ(turn)
    shaft.set(Math.sin(turn), Math.cos(turn), 0).applyQuaternion(item.quaternion)
    this.bind(hand, item, shaft)
  }
  crossbow(bow: T.Object3D, yaw: number, pitch: number, bank: number, load: number) {
    bow.rotation.set(pitch, yaw, bank, 'YXZ')
    forward.set(0, 0, 1).applyQuaternion(bow.quaternion)
    hilt.set(0, -0.054, -0.03).applyQuaternion(bow.quaternion)
    offset
      .set(0, -0.031, 0.314 - 0.18 * load)
      .applyQuaternion(bow.quaternion)
      .sub(hilt)
    dual.copy(this.left.shoulder).sub(offset)
    const a = this.right,
      b = this.left
    for (let j = 0; j < 7; j++) {
      this.main
        .sub(dual)
        .clampLength(0, b.span * 0.995)
        .add(dual)
      this.main
        .sub(a.shoulder)
        .clampLength(0, a.span * 0.995)
        .add(a.shoulder)
    }
    this.shaft.set(0, 1, 0).applyQuaternion(bow.quaternion)
    bow.position.copy(this.bind(0, undefined, this.shaft)).sub(hilt)
    this.off.copy(a.palm).add(offset)
    this.bind(1, undefined, forward)
  }
}
