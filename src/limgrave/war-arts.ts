// Room-local effects. The damage originates from the same point and tick
// as each wave, even if the player changes hands or dodges before it lands.
import type { Weapon } from './arsenal.ts'
import { currentAsh, type Ash } from './ashes.ts'
import { add, clearPath, dist, dot, move, toward, turn, walkable } from './routes.ts'
import type { Enemy, Point, Run } from './game.ts'
const tints: Partial<Record<Ash, number>> = {
  bloody: 0xdb1437, stormBlade: 0x80d5eb, sacred: 0xffdc66, stormCaller: 0x95d7ff,
  assault: 0x91e7ff, gravity: 0xb28cff, wild: 0xffc786, pierce: 0xf9eace,
}
export function ashHue(g: Run) {
  const k = g.duel.skill && currentAsh(g.weapon)
  if (k && tints[k]) return tints[k]
  if (g.arts.sacred > 0) return 0xffdf70
  if (g.duel.roaring || g.arts.roar > 0) return 0xf0a251
}
type Pulse = Point & {
  kind: 'earth' | 'moonblade' | 'oath' | 'step' | 'blood' | 'storm' | 'gravity' | 'roar'
  dir: Point
  age: number
  lifetime: number
  index: number
  radius: number
  strength: number
  blade: Weapon
  fired: boolean
  wait?: number
}
type NumberMark = Point & {
  e: Enemy
  life: number
  age: number
  amount: number
  style: 'gold' | 'break' | 'blood' | 'plain' | 'punish'
  critical: boolean
}
export class WarArts {
  oath = 0
  private covered = { hero: false, ally: false }
  // Hearts are discrete. Reserve one heart of protection for each recipient.
  // Recasting while the oath is active extends the clock, never the reserve.
  protect(g: Run, amount: number, ally = false) {
    const key = ally ? 'ally' : 'hero'
    const at = ally ? g.ally : g.player
    if (!at || amount <= 0 || this.oath <= 0 || !this.covered[key]) return amount
    this.covered[key] = false
    g.sound.fx('gilt')
    g.burst(at, 0xffdc66, 14, 0.068)
    g.finesse.message(g, ally ? '立誓 · 庇护同伴' : '立誓 · 抵消 1 心')
    return Math.max(0, amount - 1)
  }
  roar = 0
  sacred = 0
  pursuit = 0
  private wing = 0
  private wingTime = 0
  pulses: Pulse[] = []
  numbers: NumberMark[] = []
  private sidestep?: Point
  private pivot?: { e: Enemy; angle: number }
  clear() {
    this.oath = this.pursuit = 0
    this.roar = this.sacred = this.wing = this.wingTime = 0
    this.pulses = []
    this.numbers = []
    this.sidestep = undefined
    this.pivot = undefined
  }
  meleeFactor(g: Run) {
    return (this.roar > 0 || g.duel.roaring ? 1.10 : 1) *
      (g.duel.roaring && g.path.charms.includes('roar') ? 1.15 : 1) *
      (this.sacred > 0 ? 1.15 : 1) *
      (g.path.charms.includes('wing') ? 1 + 0.025 * this.wing : 1)
  }
  connected(g: Run) {
    if (!g.path.charms.includes('wing')) return
    this.wing = Math.min(4, this.wing + 1)
    this.wingTime = 1.5
  }
  // Fast volleys should read as one running total, not a wall of numbers.
  record(e: Enemy, n: number, hit: NumberMark['style'] | 'critical') {
    if (n <= 0) return
    const critical = hit === 'critical'
    const style = hit === 'critical' ? 'gold' : hit
    const old = this.numbers.find((v) => v.e === e && v.style === style && v.critical === critical && v.age < 0.32)
    if (old) {
      old.amount += n
      old.age = 0
      old.x = e.x
      old.z = e.z
      return
    }
    if (this.numbers.length >= 14) this.numbers.shift()
    this.numbers.push({
      e,
      x: e.x,
      z: e.z,
      amount: n,
      style,
      critical,
      age: 0,
      life: style === 'gold' ? 1.15 : style === 'blood' || style === 'punish' ? 0.89 : 0.66,
    })
  }
  private emit(
    g: Run,
    kind: Pulse['kind'],
    at: Point,
    radius: number,
    delay: number,
    lifetime: number,
    index = 0,
  ) {
    this.pulses.push({
      x: at.x,
      z: at.z,
      dir: { ...g.slashDir },
      kind,
      age: -delay,
      radius,
      lifetime,
      index,
      fired: false,
      blade: g.weapon,
      strength: g.damage,
    })
  }
  private sweep(g: Run, kind: 'storm' | 'gravity', radius: number, power: number, poise: number) {
    const p = g.player
    const pull = kind === 'gravity'
    this.emit(g, kind, p, radius, 0, pull ? 0.49 : 0.36)
    g.shake = Math.max(g.shake, pull ? 0.097 : 0.063)
    g.sound.fx(pull ? 'shock' : 'bladeWind')
    for (const e of g.enemies) {
      if (e.hp <= 0 || dist(p, e) > radius + e.r || !clearPath(g.room, p, e, 0.06, false)) continue
      const held = e.guard && dot(e.face, toward(e, p)) > 0.12
      if (!g.hit(e, power * g.damage, g.weapon, poise) || held || e.hp <= 0) continue
      // Never cancel a boss tell or displace an invulnerable airborne unit.
      if (e.kind === 'king' || e.kind === 'sentry' || e.kind === 'gun' || e.captain || e.dash || e.swing) continue
      if (e.wind && !e.grit) {
        e.wind = 0
        e.follow = undefined
        e.rest = 0.53
        e.grit = 1.59
      }
      e.away = pull ? toward(e, p) : toward(p, e)
      e.reel = pull ? 0.46 : 0.69
      const travel = pull ? Math.min(2.78, Math.max(0, dist(e, p) - p.r - e.r - 0.24)) : 0.7
      move(g.room, e, e.away, travel)
      g.burst(e, pull ? 0xb091ff : 0xb9efff, 6, 0.064)
    }
  }
  private step(g: Run, flank = false) {
    const p = g.player, d = g.slashDir
    const side = dot(g.duel.lastMove, turn(d, Math.PI / 2)) < 0 ? -1 : 1
    const e = g.target(p, d)
    const axis = turn(d, 1.12 * side)
    const sign = walkable(g.room, add(p, axis, 1.2), p.r) ? side : -side
    if (e && dist(e, p) <= e.r + (flank ? 2.18 : 1.44) && clearPath(g.room, p, e, 0.1, false)) {
      // Orbit nearby opponents. Advancing the arc in small steps keeps the
      // route outside the enemy body and respects corners and pillars.
      this.pivot = { e, angle: -sign * Math.min(2.75, (flank ? 4.88 : 3.72) / Math.max(1, dist(e, p))) }
    } else this.sidestep = !flank && g.walking ? { ...g.duel.lastMove } : turn(d, 0.72 * sign)
    this.emit(g, 'step', p, 1.58, 0, 0.27)
    g.safe = Math.max(g.safe, 0.235)
    g.sound.fx('evade')
  }
  private castAsh(g: Run, k: Ash) {
    const p = g.player, d = g.slashDir
    switch (k) {
      case 'quickstep':
        this.step(g)
        break
      case 'stomp':
        this.sweep(g, 'storm', 2.64, 8.2, 17)
        break
      case 'gravity':
        this.sweep(g, 'gravity', 4.05, 7.8, 12)
        break
      case 'sacred':
      case 'stormBlade': {
        const light = k === 'sacred'
        if (light) this.sacred = 6
        const shot = g.shoot(p, d, false, light ? 15.7 : 17.6,
          g.damage * (light ? 13.8 : 10.6), 0.588, 0.33, 'red', light ? 1 : 0)
        shot.wave = k
        g.sound.fx(light ? 'gilt' : 'bladeWind')
        break
      }
      case 'roar':
        this.roar = 8
        this.emit(g, 'roar', p, 2.31, 0, 0.55)
        g.sound.fx('roar')
        g.finesse.message(g, '战吼 · 蓄力冲锋')
        break
      case 'assault':
        this.sweep(g, 'storm', 1.91, 5.6, 7)
        break
      case 'pierce':
        g.sound.fx('thrust')
        break
      case 'bloody':
        g.sound.fx('bloodblade')
        break
      case 'stormCaller':
        this.emit(g, 'storm', p, g.duel.link === 2 ? 2.84 : 2.51, 0, 0.38)
        if (g.duel.link < 2) g.finesse.message(g, '再按战技追加旋风')
        break
      case 'wild':
        g.sound.fx('rake')
        if (!g.duel.strongArt) g.finesse.message(g, '轻击连挥 · 重击收尾')
        break
    }
  }
  // Accumulation expires between exchanges. A blocked slash builds no blood.
  cut(g: Run, e: Enemy, w: Weapon, scale = 1) {
    if (e.hp <= 0 || e.kind === 'gun' || g.shield) return
    const amount = w.relic === 'reduvia' ? 32 : w.relic === 'fang' ? 36 : w.relic === 'claws' ? 29 :
      w.kind === 'blade' && !w.relic ? 22 : 0
    if (!amount) return
    e.bleedAge = 2.45
    e.bleed = (e.bleed ?? 0) + amount * scale
    if (e.bleed < 100) return
    e.bleed = 0
    const loss = 4 + Math.min(16, e.max * 0.069)
    const before = e.hp
    if (!g.hit(e, loss, undefined, 4, undefined, false, 'blood')) return
    if (before > e.hp) {
      this.emit(g, 'blood', e, 1.33, 0, 0.32)
      g.burst(e, 0xcd3e3d, 16, 0.091)
      g.stop = Math.max(g.stop, 0.083)
      g.sound.fx('bleed')
    }
  }
  cast(g: Run) {
    const p = g.player,
      d = g.slashDir,
      k = g.weapon.relic
    this.sidestep = undefined
    this.pivot = undefined
    const ash = currentAsh(g.weapon)
    if (ash) return this.castAsh(g, ash)
    if (g.weapon.kind === 'disc') return this.step(g, true)
    switch (k) {
      case 'spear':
        g.sound.fx('thrust')
        break
      case 'halberd':
        if (!this.oath) this.covered = { hero: true, ally: true }
        this.oath = 8
        this.emit(g, 'oath', p, 2.73, 0, 0.86)
        if (g.ally && g.ally.life > 0) this.emit(g, 'oath', g.ally, 1.62, 0, 0.86)
        g.sound.fx('oath')
        g.finesse.message(g, '黄金树立誓')
        break
      case 'claymore':
        if (!g.duel.link) {
          g.sound.fx('steel')
          g.finesse.message(g, '重击 · 上砍')
        }
        break
      case 'reduvia':
        g.shoot(add(p, d, 0.28), d, false, 16.9, 9.3 * g.damage, 0.63, 0.34, 'red', 1)
        g.sound.fx('bloodblade')
        if (!g.duel.link) g.finesse.message(g, '再按战技 · 血刃')
        break
      case 'rapier':
        if (g.duel.link) break
        this.pulses = this.pulses.filter((q) => q.kind !== 'moonblade')
        for (let j = 0; j < 4; j++) this.emit(g, 'moonblade', p, 1.12, 0.34 + j * 0.14, 0.17, j)
        g.sound.fx('summon')
        g.finesse.message(g, '重击 · 追刺')
        break
      case 'fang':
        this.pursuit = 1.66
        break
      case 'axe': {
        const i = g.duel.beat
        const at = add(p, d, 1.06)
        this.emit(g, 'earth', clearPath(g.room, p, at, 0.1, false) ? at : p, 2.27 + i * 1.08, 0, 0.38, i)
        if (i === 1) g.finesse.message(g, '再按战技 · 第三震')
        break
      }
    }
  }
  move(g: Run, dt: number) {
    const d = g.duel,
      p = g.player,
      rel = g.weapon.relic
    const span = (from: number, to: number) => Math.max(0, Math.min(to, d.age) - Math.max(from, d.age - dt))
    const flank = g.weapon.kind === 'disc'
    if (d.skill && (currentAsh(g.weapon) === 'quickstep' || flank)) {
      const stop = flank ? d.windup + (d.contact - d.windup) * 0.68 : d.contact
      const fraction = span(d.windup, stop) / (stop - d.windup)
      if (this.pivot) {
        const { e, angle } = this.pivot
        const axis = turn(toward(e, p), angle * fraction)
        const to = add(e, axis, dist(e, p))
        move(g.room, p, toward(p, to), Math.min(dist(p, to), (flank ? 5.1 : 4.2) * fraction))
        g.facing = g.aim = g.slashDir = toward(p, e)
      } else if (this.sidestep) move(g.room, p, this.sidestep, fraction * 2.31)
    }
    if (d.skill && rel === 'reduvia' && !d.link)
      move(g.room, p, g.slashDir, -span(d.contact, d.contact + 0.192) * 1.84)
    if (d.skill && rel === 'fang') {
      const t = span(d.contact - 0.015, d.contact + 0.263)
      if (t > 0) {
        if (d.age - dt < d.contact - 0.015) {
          this.emit(g, 'step', p, 1.68, 0, 0.37)
          g.sound.fx('evade')
          g.safe = Math.max(g.safe, 0.19)
          g.finesse.message(g, '重击 · 猎犬追斩')
        }
        move(g.room, p, g.slashDir, -t * 9.42)
      }
    }
  }
  tick(g: Run, dt: number) {
    this.oath = Math.max(0, this.oath - dt)
    this.sacred = Math.max(0, this.sacred - dt)
    this.roar = Math.max(0, this.roar - dt)
    if (this.wing && (this.wingTime -= dt) <= 0) {
      this.wing--
      this.wingTime = 0.29
    }
    this.pursuit = Math.max(0, this.pursuit - dt)
    if (this.numbers.length) this.numbers = this.numbers.filter((n) => (n.age += dt) < n.life)
    if (g.duel.executing && g.duel.age < g.duel.contact) return
    for (const e of g.enemies) {
      if (e.scorch && e.hp > 0 && (e.scorch.next -= dt) <= 0) {
        const fire = e.scorch
        fire.next += 0.53
        if (--fire.remaining <= 0) e.scorch = undefined
        if (g.hit(e, fire.power, undefined, 0, undefined, false, 'gold'))
          g.burst(e, 0xff7335, 7, 0.073, 0.85)
      }
      if (!e.bleed) continue
      e.bleedAge = (e.bleedAge ?? 0) - dt
      if (e.bleedAge <= 0) e.bleed = Math.max(0, e.bleed - dt * 35)
    }
    if (!this.pulses.length) return
    // A blood proc can append a new pulse while existing ones are iterated.
    const old = this.pulses
    this.pulses = []
    for (const q of old) {
      q.age += dt
      const { kind, index, dir: d } = q,
        p = g.player
      if (!q.fired && kind === 'moonblade') {
        const offset = turn(d, Math.PI + (index - 1.5) * 0.89)
        const start = add(p, offset, 1.25)
        const at = clearPath(g.room, p, start, 0.12, false) ? start : p
        q.x = at.x
        q.z = at.z
        if (!this.moonTarget(g, q)) {
          q.wait = (q.wait ?? 0) + dt
          if (q.wait >= 9) continue
          q.age -= dt
        }
      }
      if (q.age < q.lifetime) this.pulses.push(q)
      if (q.age < 0 || q.fired) continue
      q.fired = true
      if (kind === 'moonblade') {
        const target = this.moonTarget(g, q)
        if (!target) continue
        const s = g.shoot(
          q,
          toward(q, target),
          false,
          17.3,
          4.35 * q.strength,
          0.849,
          0.203,
          'glint',
        )
        s.owner = q.blade
        g.sound.fx('glint')
      } else if (kind === 'earth') {
        for (const e of g.enemies) {
          if (e.hp <= 0 || dist(q, e) > q.radius + e.r || !clearPath(g.room, q, e, 0.08, false)) continue
          const blocked = e.guard && dot(e.face, toward(e, p)) > 0.12
          if (
            g.hit(
              e,
              [8.4, 10.6, 13.8][index] * q.strength,
              q.blade,
              13 + index * 3,
            ) &&
            !blocked
          ) {
            e.reel = 0.72
            e.away = toward(q, e)
            g.burst(e, 0xeaa24d, 8, 0.07)
          }
        }
        g.shake = Math.max(0.086 + index * 0.034, g.shake)
        g.sound.fx('wave')
      }
    }
  }
  moonTarget(g: Run, q: Point) {
    let target: Enemy | undefined
    let limit = 11.8
    for (const e of g.enemies) {
      const r = dist(q, e)
      if (e.hp <= 0 || r >= limit || !clearPath(g.room, g.player, e, 0.1, false) ||
        !clearPath(g.room, q, e, 0.18, false)) continue
      target = e
      limit = r
    }
    return target
  }
}
