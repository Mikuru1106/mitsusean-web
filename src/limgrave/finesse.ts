import type { Controls, Run } from './game.ts'
import { dir, place } from './routes.ts'
import { invulnerableRoll } from './stance.ts'

// Input buffering, perfect dodges, and the score card share one run lifetime.
export class Finesse {
  closeUp = false
  dodges = 0
  ripostes = 0
  strikes = 0
  chain = 0
  peak = 0
  chainLife = 0
  wounds = 0
  boltCount = 0
  slow = 0
  flash = 0
  prompt = ''
  dodgePerfect = false
  rollScored = false
  running = false
  sheathed = false
  private queuedDodge = 0
  private queuedFire = 0
  private queuedSkill = 0
  private queuedHeavy = 0
  private lastTap = false
  private lastHeavy = false
  private assisted = false
  lookAngle = 0
  orbit = false
  study = false
  detail = false
  still = false
  stepPose = false
  attention = -10
  touched = 1
  perk(g: Run, side: number) {
    if (g.hot || g.time - this.attention < 0.29) return
    this.attention = g.time
    this.touched = side
    if (this.closeUp) this.orbit = false
    g.sound.fx('rustle')
  }
  private queuedUse = 0

  aimPose(g: Run, pose: string) {
    if (!this.closeUp) return
    if (pose === 'detail') {
      this.detail = !this.detail
      this.orbit = false
      return
    }
    if (pose === 'freeze') {
      this.still = !this.still
      this.stepPose = false
      return
    }
    if (pose === 'next') {
      this.still = this.stepPose = true
      return
    }
    if (g.roll > 0 && pose !== 'study') return
    if (pose === 'sheath') {
      this.sheathed = !this.sheathed
      return
    }
    if (pose === 'study') {
      this.study = !this.study
      return
    }
    if (pose === 'run') {
      this.running = !this.running
      return
    }
    if (pose === 'orbit') {
      this.orbit = !this.orbit
      this.lookAngle = Math.atan2(g.facing.x, g.facing.z)
      return
    }
    this.orbit = false
    const faces = ['front', 'right45', 'side', 'right135', 'back', 'left135', 'left', 'left45']
    const n = faces.indexOf(pose)
    if (n < 0) return
    this.lookAngle = (n * Math.PI) / 4
    g.facing = g.aim = dir(Math.sin(this.lookAngle), Math.cos(this.lookAngle))
    g.lookTime = 0
  }
  hasLeft(g: Run) {
    return g.rooms[place.start].seen || g.rooms.some((r) => r.seen && r.id !== 0 && r.id !== place.study)
  }
  seals(g: Run) {
    return Number(g.rooms[9].cleared) + Number(g.rooms[19].cleared)
  }
  grade(g: Run) {
    if (!g.victorious) return '再战'
    const medals = this.medals(g).filter((m) => m.earned).length
    return ['C', 'B', 'A', 'S', 'S+'][medals]
  }
  medals(g: Run) {
    return [
      { label: '两路破城', earned: this.seals(g) === 2 },
      { label: '全程无伤', earned: this.wounds === 0 },
      { label: '精准反击', earned: this.ripostes > 0 },
      { label: '致命处决', earned: g.executions > 0 },
    ]
  }
  clearKeys(preservePress = false) {
    this.queuedDodge = this.queuedFire = this.queuedSkill = this.queuedHeavy = this.queuedUse = 0
    if (!preservePress) this.lastTap = this.lastHeavy = false
  }
  enter(g: Run) {
    this.attention = -10
    this.detail = this.still = this.stepPose = false
    this.study =
      this.sheathed =
      this.orbit =
      this.closeUp =
      this.running =
      this.rollScored =
      this.dodgePerfect =
        false
    this.chain = this.chainLife = this.slow = this.flash = 0
    this.clearKeys()
    if (!g.hot) return
    if (g.floor === place.fire)
      g.warn(g.weapon.kind === 'blade' ? '锁定敌人　·　出刀后留力翻滚' : '盾兵逼近　·　留力翻滚绕侧', 2.1)
    if (g.floor === 9) g.warn('战鹰展翼时留意俯冲', 1.98)
    if (g.floor === 16) g.warn('断崖伏兵 · 贴着木梯迎击', 1.92)
    if (g.floor === 18) g.warn('地下树灵 · 留意钻地落点', 2)
    if (g.floor === 19) g.warn('失乡骑士 · 破盾后可处决', 1.84)
  }
  message(g: Run, label: string) {
    this.prompt = label
    this.flash = 1.03
    g.burst(g.player, 0xe6c788, 6, 0.075, 0.9)
  }
  // A perfect evade is a real damaging contact inside the early roll window.
  dodge(g: Run) {
    if (!g.hot || !invulnerableRoll(g.roll) || this.rollScored || g.hp <= 0) return
    this.rollScored = this.dodgePerfect = true
    this.dodges++
    this.slow = 0.049
    g.counter = 0
    g.duel.reaction = 'dodge'
    g.stop = 0.029
    g.stamina = Math.min(g.maxStamina, g.stamina + 6)
    g.sound.fx('evade')
    this.message(g, '擦身')
  }
  hit() {
    this.strikes++
    this.chain++
    this.peak = Math.max(this.peak, this.chain)
    this.chainLife = 2.25
  }
  hurt() {
    this.wounds++
    this.chainLife = this.chain = 0
  }
  // Copy rather than mutate live controls. A short click near the end of a
  // recovery is consumed once, including on frames skipped during hit stop.
  input(g: Run, c: Controls, dt: number): Controls {
    this.flash = Math.max(0, this.flash - dt)
    this.slow = Math.max(0, this.slow - dt)
    if ((this.chainLife -= dt) <= 0) this.chain = 0
    if (!g.roll && g.duel.reaction !== 'dodge') this.dodgePerfect = false
    if (!g.roll) this.rollScored = false
    this.queuedDodge = c.dodge ? 0.178 : Math.max(0, this.queuedDodge - dt)
    this.queuedSkill = c.blast ? 0.14 : Math.max(0, this.queuedSkill - dt)
    const tap = c.auto || c.fire
    const single = !['motor', 'bow'].includes(g.weapon.kind)
    const pressed = tap && !this.lastTap
    const heavy = c.heavy && !this.lastHeavy
    this.lastTap = tap
    this.lastHeavy = c.heavy
    if (c.parry || (c.guard && !g.duel.guardHeld)) g.duel.parryQueue = 0.126
    else g.duel.parryQueue = Math.max(0, g.duel.parryQueue - dt)
    g.duel.guardHeld = c.guard
    if ((c.guard && g.counter <= 0) || c.parry || c.dodge || c.drink) {
      this.queuedFire = this.queuedHeavy = 0
    } else {
      this.queuedFire = pressed
        ? g.weapon.kind === 'blade'
          ? 0.285
          : 0.19
        : Math.max(0, this.queuedFire - dt)
      this.queuedHeavy = heavy ? 0.245 : Math.max(0, this.queuedHeavy - dt)
      if (pressed || heavy) this.assisted = c.auto || c.heavy
    }
    this.queuedUse = c.use ? (g.hot ? 0.32 : 0.12) : Math.max(0, this.queuedUse - dt)
    if (c.dodge) {
      this.queuedSkill = this.queuedUse = 0
    }
    if (c.blast || heavy) this.queuedFire = 0
    return {
      ...c,
      use: this.queuedUse > 0,
      dodge: c.dodge || (this.queuedDodge > 0 && g.dodgeCD <= dt && g.stamina >= g.equip.cost),
      blast: c.blast || (this.queuedSkill > 0 && g.blastCD <= dt),
      heavy: this.queuedHeavy > 0,
      heldHeavy: c.heavy,
      fire: this.queuedFire > 0 || (!single && tap),
      auto: this.queuedFire > 0 || this.queuedHeavy > 0 ? this.assisted : c.auto,
    }
  }
  consumed(action: 'fire' | 'skill' | 'dodge' | 'use' | 'heavy') {
    if (action === 'use') this.queuedUse = 0
    if (action === 'fire') this.queuedFire = 0
    if (action === 'heavy') this.queuedHeavy = 0
    if (action === 'skill') this.queuedSkill = 0
    if (action === 'dodge') this.queuedDodge = 0
  }
}
