import { movement } from './choreography'
import { upright } from './depth'
import { buildStairs } from './threshold'
import { piece, paintedReady } from './paint'
import { castReady, jaws } from './cast'
import { liftAt, ramp, releaseAt } from './dragon'
import { primeActors } from './relief'
import { weather } from './patina'
import { Atmosphere, rainHere } from './climate'
import { display, SoftwareRenderer } from './software'
import { Palette } from './vellum'
import * as T from 'three'
import { deathDuration } from './stance'
import { strokeOf, schoolOf, trailAngle } from './technique'
import { ashHue } from './war-arts'
import { bladeTrace, cutPhase, isThrust, strokeClock, trailReach } from './combat'
import { artShot, rite } from './war-fx'
import { Sweep, stoneFlecks } from './wake'
import { criticalPose } from './finisher'
import { createHero, pitch, axis, up, pixels } from './hero'
import type { masonry } from './grounds'
import { architecture, landmarks } from './sights'
import { gaolRing } from './gaol-ring'
import { landscape, backdrop } from './landscape'
import { place, woodFire } from './routes'
import { flicker } from './watchfire'
import { people } from './tale'
import { badge, markOf } from './route-icons'
import { ashFire, fallingEmber, dragonJaw, surge, dragonBreath, loss, inhabitant, helper } from './special'
import { stillLife } from './stilllife'
import { specOf } from './arsenal'
import { waymark } from './oaths'
import { visibleSite } from './covenant'
import { clamp, dist, inset, type Point, type Door } from './routes'
import { crankPos, rollLength, type Run, type Chamber } from './game'
import {
  chestVisual,
  dropVisual,
  gateObject,
  glow,
  ground,
  monster,
  obstacle,
  paint,
  pickup,
  projectile,
  ring,
  shadow,
  type Visual,
} from './objects'

type Part = { p: T.Vector3; v: T.Vector3; t: number; color: number; size: number }
type Wave = Point & { r: number; t: number; c: number }
const sine = Math.sin(pitch),
  cos = Math.cos(pitch)
const snap = (x: number) => Math.round(x * pixels) / pixels
const needle = new T.OctahedronGeometry()
const temp = new T.Color()

function label(d: Door, g: Run) {
  const room = g.rooms[d.to]
  const reason = g.gateBlock(d)
  if (reason) return reason
  if (room.special === 'vault') return room.unsealed ? '宝库 · 已解封' : '宝库 · 石剑钥匙 ×1'
  if (room.special === 'gaol') return room.cleared ? '监牢 · 已讨伐' : '封印监牢'
  if (room.role === 'boss' && room.cleared) return room.id === place.lens ? '王庭' : '已讨伐 · 返回首领房'
  if (room.local?.target && !room.cleared) return room.name + ' · 精锐'
  if (room.id === place.start) return '1-1 · 引导之始'
  if (room.id === place.moor) return '金雾 · 大树守卫'
  if (room.id === place.camp) return '金雾 · 葛瑞克骑士'
  if (room.id === place.depths) return '金雾 · 地下树灵'
  if (room.id === place.study) return '圆桌书房'
  if (room.id === place.siege) return '正门 · 弩炮防线'
  if (room.id === place.archive) return '城墙塔 · 战鹰'
  if (room.id === place.cliff) return '侧门 · 断崖木梯'
  if (room.id === place.cave) return '蒙流洞窟'
  if (room.id === place.bridge && !room.cleared) return '金雾 · 玛尔基特'
  if (room.id === place.lens) return room.cleared ? '王庭' : '金雾 · 接肢葛瑞克'
  if (room.special === 'merchant') return '流浪商人'
  if (room.id === place.rescue && !g.recruited) return '涅斐丽的小屋'
  if (room.id === place.tower) return '宁姆格福神授塔'
  return room.name.replace('史东薇尔城 · ', '').replace('通城隧道 · ', '')
}
function disposeSprites(o: T.Object3D) {
  o.traverse((child) => {
    if (child instanceof T.Mesh && child.userData.carved) child.geometry.dispose()
    if (child instanceof T.Mesh && child.userData.transient) {
      child.geometry.dispose()
      child.material.dispose()
    }
    if (child instanceof T.Mesh && (child.userData.ashes || child.userData.disposable))
      child.material.dispose()
    if (child instanceof T.Sprite) child.material.dispose()
    if (child instanceof T.InstancedMesh) child.dispose()
  })
}
type Stamp = { text: string; color: string; el: HTMLElement }
export class Renderer {
  private palette = new Palette()
  private renderer = display()
  private scene = new T.Scene()
  private cam = new T.OrthographicCamera(-13, 13, 7, -7, 0.1, 100)
  private container: HTMLElement
  private room?: Chamber
  private map?: ReturnType<typeof masonry>
  private shell?: ReturnType<typeof landscape>['shell']
  private decor = new T.Group()
  private torches: T.Sprite[] = []
  private hero = createHero()
  private resident = {}
  private jawKey = {}
  private caught = new T.Vector3()
  private heroPlace = new T.Group()
  private pivot = new T.Group()
  private bearing = new T.Group()
  private shade = shadow(2.55)
  private contact = shadow(1.08)
  private riposte = glow(0xffbf65, 1.25, 0.59)
  private steel = new Sweep()
  private talons = [new Sweep(), new Sweep()]
  private muzzle = glow(0xffb456, 1.18)
  private charge = glow(0xf6c488, 1.44, 0.61)
  private returnGate = new T.Group()
  private stairs = buildStairs()
  private ending = new T.Group()
  private visuals = new Map<object, Visual>()
  private parts: Part[] = []
  private runeTrails = new WeakMap<object, { x: number; y: number; z: number; t: number }[]>()
  private waves: Wave[] = []
  private waveMeshes: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>[] = []
  private sparks = new T.InstancedMesh(needle, new T.MeshBasicMaterial(), 640)
  private lightnings = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 280)
  private tmp = new T.Object3D()
  private stamps: Stamp[] = []
  private openings: Point[] = []
  private avatar = { x: 0, z: 0 }
  private count = 0
  private pan = { x: 0, z: -1.45 }
  private doorFlash: HTMLElement
  private sky = new Atmosphere()
  private locate = (p: Point, y?: number) => this.project(p, y)
  private portrait = false
  private first = true

  readonly ready = Promise.all([this.hero.loaded, castReady, paintedReady])
  constructor(container: HTMLElement) {
    this.container = container
    void primeActors(this.renderer instanceof SoftwareRenderer)
    void this.ready.then(() => {
      container.dataset.ready = 'yes'
    })
    this.decor.userData.scenery = true
    this.scene.background = new T.Color(0x090e24)
    const sun = new T.DirectionalLight(0xffeddf, 2)
    sun.position.set(-5, 10, 5)
    const rim = new T.DirectionalLight(0x97c7ff, 1.17)
    rim.position.set(3, 6, -10)
    this.scene.add(
      new T.HemisphereLight(0xd8e5ff, 0xb4a8cc, 2),
      sun,
      rim,
      this.decor,
      this.heroPlace,
      this.shade,
      this.contact,
      this.bearing,
      this.riposte,
      this.steel.mesh,
      ...this.talons.map((t) => t.mesh),
      this.muzzle,
      this.charge,
      this.sparks,
      this.lightnings,
      this.returnGate,
    )
    // A small double-edged crescent stays attached to the player's real
    // footprint even when a boss wing passes in front of both feet.
    for (const dark of [true, false]) {
      const ink = paint(dark ? 0x251426 : 0xffefae, dark ? 0.91 : 1, true)
      const arc = new T.Mesh(
        new T.RingGeometry(dark ? 0.5 : 0.55, dark ? 0.68 : 0.63, 28, 1, Math.PI * 0.5 - 1.09, 2.18),
        ink,
      )
      arc.rotation.x = Math.PI / 2
      const tip = new T.Mesh(new T.CircleGeometry(dark ? 0.166 : 0.109, 4), ink)
      tip.position.z = 0.72
      tip.rotation.x = Math.PI / 2
      tip.renderOrder = arc.renderOrder = dark ? 10 : 11
      this.bearing.add(arc, tip)
    }
    this.heroPlace.userData.player = true
    this.heroPlace.add(upright(this.pivot, 0.095))
    this.pivot.add(this.hero.root)
    this.hero.root.position.copy(up).multiplyScalar(-1.29)
    this.sparks.frustumCulled = this.lightnings.frustumCulled = false
    const beam = glow(0xffb722, 5.23, 0.89)
    beam.position.y = 0.53
    this.returnGate.add(this.stairs.steps, this.ending)
    this.ending.add(beam)
    for (let i = 0; i < 3; i++) {
      const q = ground(ring, i === 1 ? 0xffd25c : 0xfffcc8, 0.056 + i * 0.05)
      q.scale.setScalar(0.77 + i * 0.3)
      this.ending.add(q)
    }
    this.doorFlash = document.createElement('div')
    this.doorFlash.className = 'passage'
    container.replaceChildren(this.renderer.domElement, this.sky.canvas, this.doorFlash)
    new ResizeObserver(() => this.resize()).observe(container)
  }
  private closeUp = false
  resize() {
    const w = this.container.clientWidth,
      h = this.container.clientHeight
    if (!w || !h) return
    this.portrait = innerWidth < innerHeight
    // Pixel density depends only on the viewport. Large rooms scroll without zooming.
    const scale = this.closeUp
      ? Math.min(w / (this.portrait ? 5.16 : 6.34), h / 5.12)
      : this.portrait
        ? Math.min(w / 12.25, h / 11.65)
        : Math.min(w / 24.25, h / 14.35)
    const rw = Math.round((w * pixels) / scale / 2) * 2,
      rh = Math.round((h * pixels) / scale / 2) * 2
    this.renderer.setSize(rw, rh, false)
    this.palette.resize(rw, rh)
    this.sky.resize(rw, rh)
    this.cam.right = rw / (2 * pixels)
    this.cam.left = -this.cam.right
    this.cam.top = rh / (2 * pixels)
    this.cam.bottom = -this.cam.top
    this.cam.updateProjectionMatrix()
  }
  earAt(g: Run, x: number, y: number) {
    if (!g.finesse.closeUp || g.finesse.still || g.hot || g.roll || !g.duel.ready || g.blocking) return 0
    const rect = this.container.getBoundingClientRect()
    const foot = this.project(g.player)
    const dx = ((x - rect.left) / rect.width - foot.x) * this.cam.right * 2
    const dy = (foot.z - (y - rect.top) / rect.height) * this.cam.top * 2
    // The shaded crown is roughly 1.92 units across, measured in camera space.
    if ((dx / 0.994) ** 2 + ((dy - 1.81) / 0.816) ** 2 > 1.02) return 0
    return dx < 0 ? -1 : 1
  }
  cursor(x: number, y: number) {
    const r = this.container.getBoundingClientRect()
    return {
      x: this.pan.x + ((((x - r.left) / r.width) * 2 - 1) * this.cam.right) / this.cam.zoom,
      z:
        this.pan.z +
        (((((y - r.top) / r.height) * 2 - 1) * this.cam.top) / this.cam.zoom + 0.81 * cos) / sine,
    }
  }
  project(p: Point, y = 0) {
    return {
      x: 0.5 + ((p.x - this.pan.x) * this.cam.zoom) / (2 * this.cam.right),
      z: 0.5 + (((p.z - this.pan.z) * sine - y * cos) * this.cam.zoom) / (2 * this.cam.top),
    }
  }
  private follow(g: Run, dt: number, changed: boolean, shake: boolean) {
    const r = g.room
    // Ordinary movement never changes scale. During the graft only, frame
    // the axe and the dragon, then give the camera back before the fire tell.
    const b = g.boss
    const ritual =
      g.shield && b
        ? T.MathUtils.smoothstep(g.graft, 0.04, 1.12) * (1 - T.MathUtils.smoothstep(g.graft, 3.06, 3.845))
        : 0
    // Keep the moving player, the dragon head and the crown of the axe in frame.
    // With widely separated actors the cinematic yields to normal gameplay scale.
    const dx = b ? Math.abs(b.x + 0.82 - g.player.x) : 0
    const dz = b ? Math.abs((b.z - 2.72 - g.player.z + 1.67) * sine) : 0
    const amount = Math.max(
      0,
      Math.min(
        this.portrait ? 0.115 : 0.46,
        (this.cam.right * 1.86) / (dx + 6.24) - 1,
        (this.cam.top * 1.68) / (dz + 5.45) - 1,
      ),
    )
    const finale = g.duel.finisher
    const fading = g.hp <= 0 ? T.MathUtils.smoothstep(deathDuration - g.collapse, 0, 2.4) : 0
    const strike = shake ? g.duel.contactFlash ** 2 * (g.duel.contactPower > 1.6 ? 0.059 : 0.024) : 0
    const act = g.rite
    const u = act ? act.age / act.span : 0
    const sit =
      g.phase === 'rest'
        ? 1
        : act?.kind === 'sit'
          ? T.MathUtils.smoothstep(u, 0.05, 0.91)
          : act?.kind === 'stand'
            ? 1 - T.MathUtils.smoothstep(u, 0.01, 0.99)
            : 0
    const reach =
      act && ['discover', 'summon', 'restore', 'door'].includes(act.kind) ? Math.sin(Math.PI * u) ** 2 : 0
    const victory =
      g.inVictory && g.ribbon
        ? T.MathUtils.smoothstep(g.ribbon.age, 0, 1.03) *
          (1 - T.MathUtils.smoothstep(g.ribbon.age, g.ribbon.span - 0.94, g.ribbon.span))
        : 0
    // A close-up in camp frames both seats of the conversation. Keep the
    // scale constant while walking, including when the player passes the fire.
    const musician = this.closeUp && r.special === 'merchant' ? people(r)[0] : undefined
    const duet = musician ? 1 - T.MathUtils.smoothstep(dist(g.player, musician), 3.45, 5.75) : 0
    const zoom =
      (musician ? 0.84 : 1) +
      0.16 * reach +
      0.097 * victory +
      sit * (this.portrait ? 0.15 : 0.31) +
      amount * ritual +
      (this.portrait ? 0.31 : 0.53) * finale +
      0.22 * fading +
      strike * finale
    if (this.cam.zoom !== zoom) {
      this.cam.zoom = zoom
      this.cam.updateProjectionMatrix()
    }
    const limitX = Math.max(0, r.w + 1.46 - this.cam.right / zoom)
    const limitZ = Math.max(0, r.h + 3.38 - this.cam.top / sine / zoom)
    // Pull the framing a little towards a nearby colossus even with
    // manual aim. Keep the orthographic scale and input ray unchanged.
    const nearby =
      g.hot && !g.duel.lock
        ? g.enemies.find(
            (e) =>
              e.hp > 0 && (e.kind === 'king' || e.kind === 'sentry' || e.captain) && dist(e, g.player) < 6,
          )
        : undefined
    const lock = g.duel.executing ?? g.duel.lock ?? nearby
    const tracking = nearby && lock === nearby ? 1 - T.MathUtils.smoothstep(dist(nearby, g.player), 3, 6) : 1
    // Preserve at least a roll's worth of visible floor behind the player on
    // narrow displays. Stop tracking targets as the death camera closes in.
    const follow = tracking * (1 - fading)
    const roomX = Math.max(0, Math.min(2.1, this.cam.right / zoom - 2.45))
    const roomZ = Math.max(0, Math.min(1.84, this.cam.top / sine / zoom - 2.42))
    const look = this.portrait && !lock && !g.rite && !g.collapse && !sit ? g.walkWeight * .54 : 0
    const offsetX = clamp(lock ? (lock.x - g.player.x) * .29 * follow : g.facing.x * look, -roomX, roomX)
    const offsetZ = clamp(lock ? (lock.z - g.player.z) * .27 * follow : g.facing.z * look, -roomZ, roomZ)
    const centerX =
      finale && lock
        ? g.player.x * 0.5 + lock.x * 0.5
        : this.closeUp
          ? musician ? T.MathUtils.lerp(g.player.x, musician.x, 0.42 * duet) : g.player.x
          : T.MathUtils.lerp(
              clamp(g.player.x + offsetX, -limitX, limitX),
              g.player.x - (this.portrait ? 0 : 3.22),
              sit,
            )
    const centerZ =
      finale && lock
        ? (g.player.z + lock.z) * 0.5 - 1.94
        : this.closeUp
          ? (musician ? T.MathUtils.lerp(g.player.z, musician.z, 0.49 * duet) : g.player.z) - 1.86
          : clamp(g.player.z + offsetZ, -limitZ, limitZ) - 1.45
    const spareX = (this.cam.right * 0.76) / zoom - 1.33
    const spareZ = ((this.cam.top * 0.72) / zoom - 1.52) / sine
    const reachGate = act?.kind === 'door' || act?.kind === 'fog' || act?.kind === 'seal' ? Math.sin(Math.PI * u) : 0
    const x =
      reachGate && act
        ? T.MathUtils.lerp(centerX, g.player.x * 0.23 + centerX * 0.77, reachGate)
        : ritual && b
          ? T.MathUtils.lerp(centerX, clamp(b.x + 0.82, g.player.x - spareX, g.player.x + spareX), ritual)
          : centerX
    const z =
      ritual && b
        ? T.MathUtils.lerp(
            centerZ,
            clamp(b.z - 2.72, g.player.z - 1.63 - spareZ, g.player.z - 1.63 + spareZ),
            ritual,
          )
        : centerZ
    this.pan.x = changed || g.phase === 'rest' ? x : T.MathUtils.damp(this.pan.x, x, ritual ? 12 : 8.5, dt)
    this.pan.z = changed ? z : T.MathUtils.damp(this.pan.z, z, ritual ? 12 : 8.5, dt)
    const recoil = g.duel.contactFlash
    const impulse = shake ? g.shake * (1 - recoil) * 0.35 : 0
    const kick = shake ? Math.sin(recoil * 7.85) * recoil * g.duel.contactPower * 0.107 : 0
    const dxHit = kick * g.duel.contactDir.x + impulse * Math.sin(g.time * 96)
    const dzHit = kick * g.duel.contactDir.z + impulse * Math.sin(g.time * 73)
    this.cam.position.set(snap(this.pan.x + dxHit), 26, 28 + snap((this.pan.z + dzHit) * sine) / sine)
    this.cam.rotation.x = -pitch
  }

  private load(g: Run) {
    if (this.map && this.shell) {
      this.scene.remove(this.map, this.shell.group)
      this.map.material.map!.dispose()
      this.map.material.dispose()
      this.map.geometry.dispose()
      this.shell.group.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose()
          if (o.userData.cast === undefined) o.material.dispose()
        }
      })
      disposeSprites(this.decor)
      this.decor.clear()
      this.torches = []
      this.parts = []
      this.waves = []
    }
    const r = (this.room = g.room)
    const { shell, surface } = landscape(r)
    shell.group.add(architecture(r))
    weather(shell.group)
    this.shell = shell
    this.scene.background = backdrop(r)
    this.container.dataset.terrain = r.terrain
    this.container.dataset.sky = rainHere(r)
      ? 'rain'
      : r.id === place.lens
        ? 'dusk'
        : r.terrain === 'grotto'
          ? 'depths'
          : 'clear'
    this.resident = {}
    this.map = surface
    this.scene.add(shell.group, this.map)
    for (const torch of shell.torches) {
      const a = glow(0xff9f4b, 3.66)
      a.position.set(torch.x, torch.height, torch.z + 0.51)
      this.torches.push(a)
      this.decor.add(a)
    }
    const decorate = (
      type: 'shelf' | 'urn' | 'mushrooms' | 'crystals' | 'books' | 'bones',
      x: number,
      z: number,
      size = 1,
    ) => {
      const relief = type === 'shelf' || type === 'urn' || type === 'books'
      const o =
        type === 'shelf'
          ? piece('desk', 2.8, 2.07, x < 0)
          : type === 'urn'
            ? piece('urn', 1.19, 1.27, x < 0)
            : type === 'books'
              ? piece('books', 1.29, 1.06, x < 0)
              : stillLife(type)
      o.scale.setScalar(size)
      o.userData.anchored = true
      o.position.set(x, 0, z)
      o.rotation.y = relief ? 0 : x < 0 ? 0.34 : -0.49
      const s = shadow(size * (type === 'shelf' ? 3.38 : 2.32))
      if (type !== 'shelf') s.scale.y *= 0.673
      s.position.set(x, 0.018, z)
      this.decor.add(o, s)
      if (type === 'crystals') {
        const blue = glow(0x3697b4, size * 2.15, 0.314)
        blue.position.set(x, 0.73, z + 0.18)
        this.decor.add(blue)
      }
    }
    for (const { type, x, z, size } of r.dressing) {
      if (type !== 'bowl' && type !== 'case' && type !== 'tree' && type !== 'grave')
        decorate(type, x, z, size)
    }
    if (!this.first && !g.rite)
      this.doorFlash.animate([{ opacity: 0.63 }, { opacity: 0 }], { duration: 267, easing: 'ease-out' })
    this.first = false
  }

  private sync(g: Run, dt: number) {
    const r = g.room,
      alive = new Set<object>()
    const add = (key: object, create: () => Visual) => {
      alive.add(key)
      if (this.visuals.has(key)) return
      const v = create()
      if (key === r || key === this.resident || r.blocks.some((b) => b === key))
        v.root.userData.scenery = true
      this.scene.add(v.root)
      this.visuals.set(key, v)
    }
    add(this.resident, () => inhabitant(g))
    add(r, () => landmarks(g))
    if (r.special === 'gaol') add(r.focus, () => gaolRing(g))
    if (g.grave && g.grave.floor === r.id) add(g.grave, () => loss(g))
    if (g.ally) add(g.ally, () => helper(g.ally!, g))
    for (const l of g.ashPatches) add(l, () => ashFire(l))
    for (const w of g.tides) add(w, () => surge(w))
    for (const e of g.enemies) add(e, () => monster(g, e))
    if (g.boss && !g.miniboss) add(this.jawKey, () => dragonJaw(g))
    for (const fire of g.firefalls) add(fire, () => fallingEmber(fire, g))
    if (g.beam) add(g.beam, () => dragonBreath(g.beam!))
    for (const dead of g.killsFade) add(dead.who, () => monster(g, dead.who))
    for (const b of r.blocks) if (!b.fixture) add(b, () => obstacle(g, b))
    for (const pulse of g.arts.pulses) add(pulse, () => rite(g, pulse))
    for (const s of g.shots)
      if (!s.wait)
        // Reflected arrows keep their physics object. Switch the render key so
        // the incoming amber shaft is replaced by a returning blue spark.
        add(s.kind === 'glint' ? s.hit : s.reflected ? s.v : s, () =>
          s.kind === 'glint' || s.kind === 'red' ? artShot(s) : projectile(s),
        )
    for (const s of r.sites) add(s, () => waymark(g, s))
    for (const d of r.drops) add(d, () => dropVisual(d))
    for (const l of r.loot) add(l, () => pickup(l))
    for (const d of r.doors) add(d, () => gateObject(g, d))
    if (r.chest) add(r.chest, () => chestVisual(g, r.chest!))
    const lightAt = (p: Point) => this.firelight(g, p)
    this.visuals.forEach((v, k) => {
      if (!alive.has(k)) {
        this.scene.remove(v.root)
        disposeSprites(v.root)
        this.visuals.delete(k)
      } else v.update(g.sceneTime, dt, lightAt)
    })
    if (g.clutch && g.boss) {
      // Attach in camera space to the animated jaw. Floor position and
      // collision stay authoritative in the fixed-step simulation.
      const c = g.clutch,
        mouth = jaws.get(g.boss)
      const hero = c.victim === 'hero'
      const body = hero ? this.heroPlace : g.ally && this.visuals.get(g.ally)?.root
      const lift = liftAt(c.age)
      if (mouth && body) {
        const grip = ramp(c.age / 0.117) * (1 - ramp((c.age - releaseAt) / 0.24))
        const sign = c.aim.x < 0 ? -1 : 1
        this.caught.copy(mouth).addScaledVector(up, hero ? -0.96 : -0.73)
        this.caught.x += sign * 0.54
        this.caught.addScaledVector(axis, 1.8)
        const held = body.position
          .clone()
          .addScaledVector(up, lift * 1.64)
          .lerp(this.caught, grip)
        if (hero) body.position.copy(held)
        else body.getObjectByName('companion-body')?.position.copy(held).sub(body.position)
        if (hero) {
          this.pivot.quaternion.setFromAxisAngle(
            axis,
            -sign * (lift * 0.61 + 0.55 * ramp((c.age - releaseAt) / 0.14) * lift),
          )
          this.shade.scale.multiplyScalar(1 - 0.44 * lift)
          this.contact.visible = false
        }
      }
    }
    const exit = g.exitSite
    this.returnGate.visible = !!exit
    if (exit) {
      this.returnGate.position.set(exit.x, 0, exit.z)
      this.ending.visible = !g.canDescend
      this.stairs.steps.visible = g.canDescend
      if (g.canDescend) this.stairs.follow(g.layer, g.sceneTime)
      else this.ending.children[0].scale.setScalar(3.94 + Math.cos(g.sceneTime * 3) * 0.23)
    }
    this.torches.forEach(
      (a, i) =>
        (a.material.opacity = 0.32 + 0.065 * Math.sin(g.sceneTime * 9 + i) + 0.032 * Math.sin(g.sceneTime * 17 + i)),
    )
  }
  // One field for the sprite, articulated actors and summoned allies. Sample
  // the nearest fire before posing a hand so foreshortening keeps its warmth.
  private firelight(g: Run, p: Point) {
    let intensity = 0,
      fromLight = 0
    const light = (x: number, z: number, r: number, power: number) => {
      const dx = x - p.x,
        dz = z - p.z
      const falloff = 1 - T.MathUtils.smoothstep(dx * dx + dz * dz, 0.2, r * r)
      if (falloff * power <= intensity) return
      intensity = falloff * power
      fromLight = clamp(dx / 1.55, -1, 1)
    }
    for (const source of this.torches)
      light(source.position.x, source.position.z, 5.6, source.material.opacity)
    if (g.floor === place.home) {
      light(0, 0.3, 6.34, 0.87)
      light(-7.39, -3.32, 4.18, 0.534)
      light(6.66, -3.93, 4.23, 0.61)
    }
    if (g.room.role === 'shrine')
      light(
        g.campfire.x,
        g.campfire.z,
        4.6,
        g.room.lit || (g.floor === place.tower && g.towerLit) ? 0.75 : 0.18,
      )
    const exit = g.exitSite
    if (exit) light(exit.x, exit.z - 0.55, 3.28, 0.58)
    if (g.room.special === 'merchant') light(woodFire.x, woodFire.z, 5.41, 0.97 * flicker(g.sceneTime))
    for (const o of g.tides)
      if (o.delay && o.span) light(o.x, o.z, o.max + 1.68, 0.82 * (1 - o.delay / o.span))
    for (const prop of g.room.dressing) if (prop.type === 'bowl') light(prop.x, prop.z, 3.31, 0.517)
    for (const patch of g.ashPatches) light(patch.x, patch.z, 3.4, Math.min(0.85, patch.life * 1.2))
    for (const f of g.firefalls) {
      const proximity = 1 - T.MathUtils.smoothstep(Math.abs(f.age - f.delay), 0.04, 0.36)
      if (proximity > 0) light(f.x, f.z, 3.05, proximity * 0.7)
    }
    return { intensity, fromLight }
  }
  private character(g: Run) {
    const p = g.player
    // Offset along the orthographic view ray only. Her feet stay on the same
    // pixel even when the boss's wings pass in front of the character.
    this.heroPlace.position.set(snap(p.x), 0, snap(p.z * sine) / sine)
    if (g.duel.executing?.kind === 'king')
      this.heroPlace.position.addScaledVector(axis, 1.52 * g.duel.finisher)
    this.pivot.position.copy(up).multiplyScalar(1.29)
    const roll = g.roll > 0 && !g.duel.stepBack ? 1 - g.roll / rollLength : 0
    const tuck = Math.sin(Math.PI * roll)
    const elapsed = g.hp <= 0 ? deathDuration - g.collapse : 0
    const kneel = T.MathUtils.smoothstep(elapsed, 0.06, 0.54)
    const slump = T.MathUtils.smoothstep(elapsed, 0.42, 1.1)
    const ash = T.MathUtils.smoothstep(elapsed, 0.71, 1.79)
    const finish = criticalPose(g)
    const shove = finish?.step ?? 0
    const vault = g.weapon.relic === 'fang' && g.duel.action === 'draw' ? movement(g).vault : 0
    const arc = Math.sin(Math.PI * vault)
    const backflip = Math.PI * 2 * T.MathUtils.smoothstep(vault, 0, 1) * (g.slashDir.x < -0.01 ? -1 : 1)
    this.pivot.position.addScaledVector(up, arc * 0.78 - tuck * 0.23 - 0.215 * kneel - 0.47 * slump)
    this.pivot.position.x += shove * g.facing.x + 0.36 * slump
    this.pivot.position.z += shove * g.facing.z
    this.pivot.quaternion.setFromAxisAngle(
      axis,
      backflip -
        slump * 1.13 + (finish?.shift ?? 0) * g.facing.x -
        2 * Math.PI * T.MathUtils.smoothstep(roll, 0.02, 0.91) * (g.rollDir.x < -0.01 ? -1 : 1),
    )
    this.shade.position.set(p.x + 0.09, 0.018, p.z + 0.024)
    this.shade.scale.set(3.02 + 0.22 * tuck - 0.74 * arc, 2.16 + 0.12 * tuck - 0.38 * arc, 1)
    this.contact.visible = true
    this.contact.position.set(p.x + shove * g.facing.x, 0.022, p.z + shove * g.facing.z)
    this.contact.scale.set(1.48 - tuck * 0.53, 0.72 - tuck * 0.29, 1)
    this.shade.scale.multiplyScalar(1 - ash)
    this.contact.scale.multiplyScalar(1 - ash)
    this.bearing.visible =
      g.hp > 0 &&
      !g.shield &&
      g.hot &&
      !g.duel.executing &&
      !g.clutch &&
      g.enemies.some(
        (e) =>
          e.hp > 0 &&
          e.z > p.z - 0.44 &&
          Math.abs(e.x - p.x) < e.r + 1.01 &&
          e.z - p.z < (e.kind === 'king' ? 4.6 : e.kind === 'sentry' ? 4.1 : e.captain ? 3.3 : 2.82),
      )
    if (this.bearing.visible) {
      this.bearing.position.set(p.x, 0.042, p.z)
      this.bearing.rotation.y = Math.atan2(g.facing.x, g.facing.z)
    }
    this.riposte.visible = g.counter > 0 && g.duel.reaction !== 'none'
    if (this.riposte.visible) {
      this.riposte.position.set(p.x + g.aim.x * 0.63, 1.08, p.z + g.aim.z * 0.63).addScaledVector(axis, 0.57)
      this.riposte.material.opacity = Math.min(1, g.counter * 1.79) * (0.31 + 0.12 * Math.sin(g.time * 11))
    }
    const { intensity, fromLight } = this.firelight(g, p)
    this.hero.update(g, intensity, fromLight, true)
    this.hero.muzzle.getWorldPosition(this.muzzle.position)
    const magic = g.weapon.kind === 'pistol'
    this.muzzle.material.color.setHex(magic ? 0x83deff : 0xffb456)
    this.muzzle.material.opacity = g.weapon.kind === 'disc' ? 0 : g.kick
    this.charge.visible = g.charge > 0
    if (this.charge.visible) {
      this.charge.position.copy(this.muzzle.position)
      this.charge.scale.setScalar(0.45 + g.charge * 1.04)
      this.charge.material.opacity = 0.28 + g.charge * 0.33
    }
    for (const ribbon of this.talons) ribbon.hide()
    const clock = g.swing > 0.27 ? strokeClock(g) : 0
    const strike = clock > 0 && clock <= 1.36 ? bladeTrace(g) : null
    if (strike && strike.range > 0) {
      const heavy = g.duel.action === 'heavy' || g.duel.action === 'draw'
      const sweep = cutPhase(clock, g)
      const style = strokeOf(g),
        school = schoolOf(g)
      const inclination = trailAngle(style, heavy)
      const ink = ashHue(g) ?? (g.weapon.relic || g.duel.skill ? g.spec.hue : heavy ? 0xe89e51 : 0xa1c9ee)
      const reach = trailReach(g, strike.range)
      const angle = Math.atan2(g.slashDir.x, g.slashDir.z)
      this.steel.mesh.position.set(p.x, 0.02, p.z)
      this.steel.trace(
        angle,
        isThrust(g) ? 0 : strike.arc * style.side,
        sweep,
        reach,
        inclination < 0 ? 0.58 - inclination : 0.57,
        ink,
        heavy ? 0xffe6aa : 0xfbf4d9,
        0.94,
        inclination,
        isThrust(g),
        school.width,
        g.room,
        p,
      )
      if (style.plane === 'rake') {
        this.talons.forEach((ribbon, i) => {
          const s = i ? 1 : -1
          ribbon.mesh.position.set(p.x, 0.02 + s * 0.093, p.z)
          ribbon.trace(
            angle,
            strike.arc * style.side,
            sweep,
            reach + s * 0.136,
            inclination < 0 ? 0.58 - inclination : 0.57,
            ink,
            0xffe9e1,
            0.83,
            inclination,
            false,
            0.33,
            g.room,
            p,
          )
        })
      }
    } else if (g.duel.executing && g.duel.impale > 0 && g.duel.contactFlash > 0.24) {
      this.steel.mesh.position.set(p.x, 0.11, p.z).addScaledVector(axis, 5)
      this.steel.trace(
        Math.atan2(g.facing.x, g.facing.z),
        0,
        g.duel.impale,
        dist(g.player, g.duel.executing) + 0.78,
        0.94,
        0xd15732,
        0xffedb2,
        1,
        0.11,
        true,
        1,
        g.room,
        p,
      )
    } else this.steel.hide()
  }
  private effects(g: Run, dt: number) {
    const clock = g.sceneTime
    for (const b of g.bursts) {
      if (b.ring) this.waves.push({ x: b.x, z: b.z, t: 0, r: b.ring, c: b.color })
      for (let i = 0; i < b.count; i++) {
        const a = b.direction
          ? Math.atan2(b.direction.z, b.direction.x) + (Math.random() - 0.5) * 1.41
          : Math.random() * Math.PI * 2,
          s = 1 + Math.random() * 3.25
        this.parts.push({
          p: new T.Vector3(b.x, b.height ?? 0.64, b.z),
          v: new T.Vector3(Math.cos(a) * s, Math.random() * 4, Math.sin(a) * s),
          size: b.size,
          t: 0.21 + Math.random() * 0.24,
          color: b.color,
        })
      }
    }
    g.bursts.length = 0
    this.waves = this.waves.filter((w) => (w.t += dt) < 0.48)
    this.waveMeshes.forEach((m) => (m.visible = false))
    this.waves.forEach((w, i) => {
      if (!this.waveMeshes[i]) {
        const m = new T.Mesh(ring, new T.MeshBasicMaterial({ transparent: true, depthWrite: false }))
        m.rotation.x = -Math.PI / 2
        this.scene.add(m)
        this.waveMeshes.push(m)
      }
      const m = this.waveMeshes[i]
      m.visible = true
      m.position.set(w.x, 0.173, w.z)
      m.scale.setScalar((w.t / 0.48) * w.r)
      m.material.opacity = 0.37 * (1 - w.t / 0.48)
      m.material.color.setHex(w.c)
    })
    this.parts = this.parts.filter((o) => (o.t -= dt) > 0)
    let n = 0
    const put = (x: number, y: number, z: number, s: number, c: number) => {
      if (n >= 640) return
      const o = this.tmp
      o.position.set(x, y, z)
      o.scale.set(s, s * 1.31, s)
      o.updateMatrix()
      this.sparks.setMatrixAt(n, o.matrix)
      this.sparks.setColorAt(n++, temp.setHex(c))
    }
    this.tmp.rotation.set(0, 0, 0)
    stoneFlecks(g.duel.stoneContact, put, axis, g.room)
    for (const b of this.parts) {
      b.v.y -= 14 * dt
      b.p.addScaledVector(b.v, dt)
      put(b.p.x, Math.max(0.08, b.p.y), b.p.z, b.size * Math.min(1, b.t * 4), b.color)
    }
    // Render-only history: the visible trail follows real homing movement.
    // No frame-rate dependence in the receipt, save state or enemy RNG.
    for (const drop of g.drops)
      if (!drop.heart) {
        let trail = this.runeTrails.get(drop)
        if (!trail) {
          trail = []
          this.runeTrails.set(drop, trail)
        }
        const y = 0.43 + 0.08 * Math.sin(clock * 6 + drop.x) + Math.max(0, 1 - drop.age * 2) * 0.6
        const a = drop.age * 8.11 + drop.z * 6
        const dot = {
          x: drop.x + 0.082 * Math.cos(a),
          z: drop.z + 0.12 * Math.sin(a),
          y: y + 0.1 * Math.sin(a),
          t: clock,
        }
        if (!trail.length || dot.t - trail[0].t > 0.016) trail.unshift(dot)
        while (trail.length && (trail.length > 8 || dot.t - trail[trail.length - 1].t > 0.139)) trail.pop()
        put(dot.x, dot.y, dot.z, 0.073, 0xfff3af)
        for (let k = 1; k < trail.length; k++) {
          const p = trail[k],
            prev = trail[k - 1]
          const width = 0.047 * (1 - (dot.t - p.t) / 0.17)
          put(p.x, p.y, p.z, width, k < 3 ? 0xffdb76 : 0xbb8340)
          put((p.x + prev.x) / 2, (p.y + prev.y) / 2, (p.z + prev.z) / 2, width * 0.75, 0xffdb87)
        }
      }
    const gate = g.exitSite
    if (gate && g.canDescend)
      for (let i = 0; i < 27; i++) {
        const a = (clock * 0.41 + i * 0.276) % 1
        const dx = i % 2 ? 1 : -1
        put(
          gate.x + dx * (1.23 - 0.28 * a) + 0.145 * Math.sin(7 * a + i),
          0.13 + 1.19 * a,
          gate.z - 0.24 + Math.sin(i * 3.16 + 1.31 * a) * 0.92,
          Math.sin(Math.PI * a) * (i % 3 ? 0.035 : 0.057),
          i % 3 ? 0xfac971 : 0xffeda9,
        )
      }
    if (g.room.special === 'gaol' && !g.room.cleared && !g.gaolActive) {
      const p = g.room.focus
      for (let i = 0; i < 28; i++) {
        const h = (clock * 0.41 + i * 0.69) % 1
        const angle = i * 2.4 + 0.3 * h
        const r = i % 2 ? 2.11 : 0.67 - h * 0.48
        put(
          p.x + r * Math.cos(angle), 0.04 + 1.38 * h, p.z + r * Math.sin(angle),
          0.043 * Math.sin(h * Math.PI), i % 2 ? 0xb1a6ff : 0xd5ebff,
        )
      }
    }
    if (g.room.special === 'merchant') {
      for (let j = 0; j < 23; j++) {
        const h = (clock * (0.54 + (j % 6) * 0.037) + j * 0.699) % 1
        const drift = (0.11 + 0.135 * h) * Math.sin(clock * 4.18 + j * 2.8)
        const plume = h * (1.54 + 0.46 * Math.cos(j * 1.43))
        put(
          woodFire.x + Math.cos(j * 1.13) * 0.33 + drift - 0.36 * h * h,
          0.71 + plume,
          woodFire.z - h * 0.63 + 0.17 * Math.sin(j * 4.18 + 2.8 * h),
          0.027 * Math.sin((0.24 + h * 0.76) * Math.PI),
          h > 0.57 ? 0xe98638 : j % 4 ? 0xffcc6b : 0xfff2b1,
        )
      }
    }
    for (const [j, o] of this.shell!.torches.entries())
      for (let i = 0; i < 7; i++) {
        const f = (clock * 0.79 + i * 0.236 + 0.507 * j) % 1
        put(
          o.x + Math.sin(i * 7 + f * 3.4) * 0.225,
          o.height + f * 0.93,
          o.z + 0.08,
          (1 - f) * 0.056,
          0xffc25a,
        )
      }
    for (const o of g.blocks) {
      if (o.kind !== 'tree' && o.kind !== 'table' && o.kind !== 'font') continue
      if (o.kind === 'font' && !g.room.lit && !(g.floor === place.tower && g.towerLit)) {
        for (let i = 0; i < 10; i++) {
          const f = (clock * 0.45 + i * 0.297) % 1,
            a = i * 2.31 + f * 4
          put(
            o.x + Math.cos(a) * 0.263,
            0.16 + f * 0.78,
            o.z + Math.sin(a) * 0.21,
            0.032 * Math.sin(Math.PI * f),
            0xffdb88,
          )
        }
        continue
      }
      const tree = o.kind === 'tree'
      if (tree && g.floor === place.lens) continue
      for (let i = 0; i < (tree ? 63 : 23); i++) {
        const f = (clock * 0.33 + i * 0.394) % 1
        const d = tree ? 2.73 : o.kind === 'table' ? 0.39 : 0.62
        put(
          o.x + Math.cos(2 * i + 5 * f) * d * (1 - (i % 5) * 0.14),
          tree ? 4.2 * (1 - f) : o.kind === 'table' ? 1.37 + f * 2.27 : 1.71 + f * 1.84,
          o.z + Math.sin(i * 1.3 + f) * d * 0.71,
          0.049 * Math.sin(f * Math.PI),
          o.kind === 'font' ? 0xffec91 : i % 2 ? 0xffd551 : 0xfff2b8,
        )
      }
    }
    for (const s of g.room.sites)
      if (visibleSite(g, s)) {
        const leafy = s.kind === 'seed'
        for (let i = 0; i < (leafy ? 40 : 16); i++) {
          const f = (clock * (leafy ? 0.263 : 0.448) + i * 0.397) % 1,
            a = i * 2.107 + f * 2.1
          const rad = (0.49 + (i % 6) * 0.086) * (leafy ? 1.31 : 0.81)
          put(
            s.x + Math.sin(a) * rad,
            leafy ? 2.5 * (1 - f) : 0.065 + f * (g.path.sign ? 2.2 : 1.24),
            s.z + Math.cos(a) * rad,
            0.03 * Math.sin(f * Math.PI),
            s.kind === 'tear' ? 0xbbe9ff : 0xffdc83,
          )
        }
      }
    if (g.bound > 0 && g.boss)
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 26; i++) {
          const a = j * Math.PI * 0.5 + i * 0.027,
            f = i / 26,
            r = 0.35 + f * 1.91
          put(
            g.boss.x + Math.sin(a) * r,
            0.068 + 1.85 * (1 - f) ** 2,
            g.boss.z + Math.cos(a) * r,
            i % 2 ? 0.084 : 0.048,
            i % 2 ? 0xe6a743 : 0xffefae,
          )
        }
    if (g.grave && g.grave.floor === g.floor) {
      const o = g.grave
      for (let j = 0; j < 27; j++) {
        const f = (clock * 0.41 + j * 0.347) % 1,
          a = j * 2.4 + 4 * f
        put(
          o.x + Math.cos(a) * 0.45,
          0.19 + f * 1.88,
          o.z + Math.sin(a) * 0.47,
          0.054 * Math.sin(Math.PI * f),
          0xffe8a7,
        )
      }
    }
    if (g.path.active)
      for (let i = 0; i < 12; i++) {
        const f = (clock * 0.35 + i * 0.399) % 1,
          a = i * 3.16 + f * 2.73
        put(
          g.player.x + Math.cos(a) * 0.68,
          0.44 + f * 1.73,
          g.player.z + Math.sin(a) * 0.71,
          0.037 * Math.sin(Math.PI * f),
          0xffdf8e,
        )
      }
    if (g.floor === 0) {
      for (const h of [
        { x: 6.66, z: -4.01, y: 0.95 },
        { x: -7.04, z: -3.38, y: 1.28 },
      ]) {
        for (let i = 0; i < 29; i++) {
          const q = (clock * 0.66 + i * 0.137) % 1
          put(
            h.x + Math.cos(i + q * 5) * (0.34 + q * 0.23),
            h.y + q * 1.54,
            h.z + Math.sin(i * 0.1 + q * 4) * 0.21,
            (1 - q) * 0.063,
            i % 3 === 0 ? 0xffda65 : 0xff802e,
          )
        }
      }
    }
    if (g.room.terrain === 'meadow' || g.room.terrain === 'spire' || g.room.terrain === 'coast') {
      for (let i = 0; i < 72; i++) {
        const q = (i * 0.1234 + clock * 0.181) % 1
        const x = Math.sin(i * 17.2) * (g.room.w - 0.43) + (q - 0.56) * 2.43
        const z = Math.sin(i * 29.39) * (g.room.h - 0.31) + Math.cos(5 * q) * 0.57
        put(x, 5.1 * (1 - q), z, 0.05 * Math.sin(q * Math.PI), i % 3 ? 0xd2a448 : 0xffdf8e)
      }
    }
    if (g.shield && g.graft > 1.95 && g.boss) {
      for (let i = 0; i < 77; i++) {
        const q = (g.time * 1.79 + i * 0.162) % 1
        put(
          g.boss.x + 1.97 + 0.47 * Math.sin(i * 1.677 + q * 4),
          2.83 + q * 3.6,
          g.boss.z - 1.25 + Math.cos(i * 2.73) * 0.35,
          (1 - q) * 0.082,
          i % 2 ? 0xffbc25 : 0xff4f07,
        )
      }
    }
    for (let i = 0; i < 47; i++) {
      const f = (clock * 0.197 + i * 0.634) % 1
      put(
        Math.sin(i * 44.13) * g.room.w,
        1 + f * 1.36,
        Math.sin(i * 26.8) * g.room.h,
        0.022 * Math.sin(Math.PI * f),
        0xb3d4ff,
      )
    }
    const m = g.duel
    if (m.contactFlash > 0) {
      const u = 1 - m.contactFlash,
        v = m.contactDir,
        at = m.contactAt
      const direction = Math.atan2(v.z, v.x)
      const power = m.contactPower,
        lift = m.executing ? (m.executing.kind === 'king' ? 1.47 : 1.09) : 0.89
      // Hit-stop freezes this small impact rosette at full brightness.
      for (let k = 0; k < 13; k++) {
        const angle = direction + (k % 2 ? 0.54 : -0.54) + Math.sin(k * 79.3) * 1.19
        const length = (0.21 + (k % 5) * 0.086 + u * 1.44) * power
        const hue = m.deflected ? 0x8bb3d3 : m.executing ? 0xd04420 : 0xfca740
        for (let j = 0; j < 3; j++) {
          const r = length * (1 - j * 0.113)
          put(
            at.x + Math.cos(angle) * r,
            lift + 0.33 * Math.sin(k * 13) * r + axis.y * 6,
            at.z + Math.sin(angle) * r + axis.z * 6,
            (0.079 - j * 0.014) * power * m.contactFlash,
            j === 0 ? 0xfff2c3 : hue,
          )
        }
      }
    }
    if (g.hp <= 0) {
      const t = deathDuration - g.collapse
      for (let i = 0; i < 117; i++) {
        const a = t - 0.53 - i * 0.009
        if (a <= 0 || a >= 1.18) continue
        const drift = a * (0.5 + Math.sin(i) * 0.42)
        put(
          g.player.x + Math.cos(i * 45.31) * (0.64 + a * 0.59) + drift,
          4.9 * axis.y + 0.25 + Math.sin(i * 4.14) * 0.55 + a * (1.28 + Math.cos(i)),
          4.9 * axis.z + g.player.z + Math.cos(i * 27) * 0.65 - a,
          0.056 * Math.sin(a * 2.66),
          i % 5 === 0 ? 0xc29e6a : 0xaeacaa,
        )
      }
    }
    this.sparks.count = n
    this.sparks.instanceMatrix.needsUpdate = true
    if (this.sparks.instanceColor) this.sparks.instanceColor.needsUpdate = true
    this.electric(g)
  }

  private electric(g: Run) {
    let i = 0
    for (const k of g.lightning) {
      const a = new T.Vector3(k.at.x, 0.18, k.at.z)
      const b = k.from ? new T.Vector3(k.from.x, 0.8, k.from.z) : new T.Vector3(k.at.x, 8, k.at.z)
      let q = a
      for (let j = 1; j <= 13; j++) {
        const p = a.clone().lerp(b, j / 13)
        if (j !== 13) {
          p.x += Math.sin(j * 7.45 + Math.floor(g.time * 29)) * 0.37
          p.z += Math.cos(j * 10) * 0.27
        }
        const center = q.clone().lerp(p, 0.5)
        for (let l = 0; l < 2 && i < 280; l++) {
          const size = k.life * (l === 0 ? 0.78 : 0.31)
          const o = this.tmp
          o.position.copy(center).addScaledVector(axis, l * 0.12)
          o.lookAt(p.clone().addScaledVector(axis, l * 0.12))
          o.scale.set(size, size, p.distanceTo(q) + 0.065)
          o.updateMatrix()
          this.lightnings.setMatrixAt(i, o.matrix)
          this.lightnings.setColorAt(i++, temp.setHex(l === 0 ? k.color : 0xffffff))
        }
        q = p
      }
    }
    this.lightnings.count = i
    this.lightnings.instanceMatrix.needsUpdate = true
    if (this.lightnings.instanceColor) this.lightnings.instanceColor.needsUpdate = true
  }
  private stamp(label: string, color: string, q: Point, arrow = false, passages?: Run, badgeType?: ReturnType<typeof markOf>) {
    const i = this.count++
    if (!this.stamps[i]) {
      const el = document.createElement('span')
      this.container.append(el)
      this.stamps[i] = { el, text: '', color: '' }
    }
    const s = this.stamps[i],
      el = s.el
    el.hidden = false
    if (label !== s.text || color !== s.color || el.dataset.glyph !== (badgeType ?? '')) {
      el.textContent = label
      el.dataset.glyph = badgeType ?? ''
      if (badgeType) el.insertAdjacentHTML('afterbegin', badge(badgeType))
      el.className = 'pin ' + color
      s.color = color
      s.text = label
    }
    const dx = q.x - 0.5,
      dz = q.z - 0.5
    const fx = arrow ? 0.469 : this.portrait ? 0.338 : 0.417,
      fy = arrow ? 0.373 : 0.332
    const floating = color.startsWith('wound ')
    const factor = floating ? 1 : Math.max(1, Math.abs(dx) / fx, Math.abs(dz) / fy)
    let x = 0.5 + dx / factor,
      z = 0.5 + dz / factor
    // At the outer corner of a field the exit projects underneath the
    // compass. Keep its full destination text clear of the location header.
    if (color.includes('journey-exit') && Math.abs(x - 0.5) < 0.33)
      z = Math.max(z, this.portrait ? 0.29 : 0.25)
    // A distant doorway label is clamped into the viewport. In the open
    // fields this can put it over a travelling enemy, even over the visor.
    if (
      passages &&
      !passages.duel.executing &&
      (passages.clearAge > 0 || passages.awardAge > 0) &&
      Math.abs(x - 0.5) < (this.portrait ? 0.38 : 0.2)
    ) {
      const reserve = this.portrait ? 0.28 : 0.256
      if (z < reserve) z = reserve
    }
    if (passages?.enemies.length) {
      const ex = 1 / (2 * this.cam.right),
        ey = 1 / (2 * this.cam.top)
      for (const monster of passages.enemies) {
        if (monster.hp <= 0) continue
        const high = monster.kind === 'sentry' ? 3.99 : monster.kind === 'king' ? 4.94 : 2.81
        const at = this.project(monster, 0)
        if (
          z < at.z - (high + 0.37) * ey ||
          z > at.z + 0.32 * ey ||
          Math.abs(x - at.x) > (high * 0.36 + 1.33) * ex
        )
          continue
        if (Math.abs(dx) < Math.abs(dz)) {
          const side = at.x < 0.5 ? 1 : -1
          x = T.MathUtils.clamp(at.x + side * (high * 0.45 + 1.72) * ex, 0.5 - fx, 0.5 + fx)
        } else z = T.MathUtils.clamp(at.z + (at.z < 0.51 ? 1.17 : -(high + 1.07)) * ey, 0.5 - fy, 0.5 + fy)
      }
    }
    // When a foe is staggered below the player, the normal anchor can be
    // right on her face. Move the prompt above both silhouettes.
    const priority = color.includes('finish') || color.includes('stagger')
    if (
      priority &&
      Math.abs(x - this.avatar.x) * this.cam.right * 2 < (this.portrait ? 3.1 : 2.4) &&
      Math.abs(z - this.avatar.z) * this.cam.top * 2 < 1.62
    ) {
      const top = this.avatar.z - (1.53 * this.cam.zoom) / (2 * this.cam.top)
      if (top > 0.152) z = top
      else
        x = clamp(this.avatar.x + ((this.avatar.x < 0.5 ? 1 : -1) * 2.92) / (2 * this.cam.right), 0.14, 0.86)
    }
    if (
      !arrow &&
      !priority &&
      !floating &&
      Math.abs(this.avatar.x - x) * this.cam.right * 2 < (this.portrait ? 2.6 : 2.01) &&
      Math.abs(this.avatar.z - z) * this.cam.top * 2 < 1.75
    )
      el.hidden = true
    if (priority) {
      // Reserve the actual input first. Stack the other timers without
      // placing a second touch target on top of it.
      const gap = this.portrait ? 0.048 : 0.072
      const width = this.portrait ? 0.38 : 0.17
      const free = (v: number) => !this.openings.some((t) => Math.abs(x - t.x) < width && Math.abs(v - t.z) < gap)
      const slot = [0, -1, 1, -2, 2, -3, 3].map(n => z + n * (gap + 0.002))
        .find(v => v > 0.125 && v < 0.875 && free(v) &&
          (v === z || Math.abs(x - this.avatar.x) > width || Math.abs(v - this.avatar.z) > 0.1))
      if (slot === undefined) el.hidden = true
      else {
        z = slot
        this.openings.push({ x, z })
      }
    }
    el.style.left = x * 100 + '%'
    el.style.top = z * 100 + '%'
    el.style.transform =
      'translate(-50%,-50%)' +
      (arrow ? ' rotate(' + Math.atan2(dz * this.cam.top, dx * this.cam.right) + 'rad)' : '')
  }
  private pins(g: Run) {
    this.count = 0
    this.openings.length = 0
    this.avatar = this.project(g.player, 1.77)
    const r = g.room
    if (
      g.inVictory ||
      g.rite ||
      g.phase === 'rest' ||
      g.ribbon?.kind === 'grace' ||
      g.ribbon?.kind === 'rune' ||
      g.ribbon?.kind === 'ally' ||
      g.ribbon?.kind === 'item'
    ) {
      for (const s of this.stamps) s.el.hidden = true
      return
    }
    if (!g.locked && !this.closeUp) {
      for (const d of r.doors) {
        if (g.inVictory) continue
        const to = g.rooms[d.to]
        if (dist(d, g.player) < 2.41) continue
        const role = to.role
        // Leave the moving chevrons visible beneath the destination name.
        const q = this.project(inset(d, d.side === 'N' ? 2.46 : d.side === 'S' ? 2.55 : 1.52),
          d.side === 'E' || d.side === 'W' ? 1.18 : 0)
        const a = { N: '↑', S: '↓', E: '→', W: '←' }[d.side]
        const back = to.seen && to.cleared
        this.stamp(
          a + ' ' + label(d, g),
          g.gateBlock(d)
            ? 'locked'
            : to.special
              ? 'gate-' + to.special
            : back
              ? 'sky'
              : role === 'boss' || to.id === place.bridge || to.local?.target
                ? 'orange'
                : role === 'treasury'
                  ? 'purple'
                  : role === 'shrine'
                    ? 'sky'
                    : 'gold',
          q,
          false,
          g,
          markOf(to),
        )
      }
      if (r.role === 'hall') {
        if (g.prompt !== 'forge') this.stamp('圆桌 · 整备', 'gold', this.project(r.blocks[0], -0.78))
      }
      if (r.special === 'gaol' && !r.cleared && !g.prompt)
        this.stamp('封印监牢 · 单挑', 'purple', this.project(r.focus, -1.86))
      for (const p of people(r)) {
        if (dist(p, g.player) > 2.24) this.stamp(p.name, 'companion', this.project(p, -0.57))
      }
      if (r.id === place.court && !g.shortcut && g.prompt !== 'portal')
        this.stamp('开启升降梯', 'gold', this.project(crankPos, -0.75))
      for (const s of r.sites) {
        if (
          g.prompt ||
          !visibleSite(g, s) ||
          dist(s, g.player) <= s.reach ||
          dist(s, g.player) > 8.12
        )
          continue
        const text = {
          tear: '圣杯露滴',
          seed: '黄金种子',
          sign: g.path.sign ? '涅斐丽 · 已召唤' : '金色召唤记号',
        }[s.kind]
        this.stamp(text, s.kind === 'tear' ? 'sky' : 'gold', this.project(s, -0.6))
      }
      if (r.role === 'shrine' && !g.prompt)
        this.stamp(
          r.id === place.tower
            ? g.towerLit
              ? '返回圆桌'
              : '修复大卢恩'
            : r.lit
              ? '赐福 · 休息'
              : '未触碰的赐福',
          'gold',
          this.project(g.campfire, -0.72),
        )
      if (r.chest && !g.prompt) {
        if (!r.chest.open)
          this.stamp('宝箱', 'gold', this.project(r.chest, 2.58))
        else if (!r.chest.blessed) this.stamp(g.cache ? '选择宝物' : '选择装备', 'gold', this.project(r.chest, 2.12))
      }
      if (g.exitSite && g.prompt !== 'descend' && g.prompt !== 'home')
        this.stamp(g.exitName, 'gold journey-exit', this.project(g.exitSite, 1.56))
      for (const l of r.loot)
        if (l.age > 0.56 && dist(l, g.player) > 1.76)
          this.stamp(specOf(l.item).name, 'sky', this.project(l, -0.59))
    }
    if (g.grave && g.grave.floor === g.floor && g.prompt !== 'recover')
      this.stamp('取回卢恩 ×' + g.grave.coins, 'gold', this.project(g.grave, 2.44))
    if (g.hot && g.hp > 0) {
      const opening = g.opening
      const marked = opening ? [opening, ...g.enemies.filter(e => e !== opening)] : g.enemies
      for (const e of marked) {
        const p = this.project(e, 1)
        const ready = e === opening && g.canQueueExecution
        if (e.hp > 0 && !g.duel.executing && !g.shield && !e.finisherLock && (e.stun > 0 || ready)) {
          // Pose heights are in screen space. Convert once into the upright
          // projection so the marker clears plumes and taller spirit horns.
          const crown = e.kind === 'king' ? 4.77 : e.kind === 'sentry'
            ? g.canExecute(e) ? 4.08 : 3.23
            : e.captain ? 2.71 : 2.41
          const target = this.project(e, (crown + 0.45) / cos)
          const seconds = e.stun > 0 ? '  ' + (Math.ceil(e.stun * 10) / 10).toFixed(1) + 's' : ''
          if (g.canExecute(e)) {
            const action = e.stun > 0 ? '处决' : '背刺'
            this.stamp(
              (ready ? (document.querySelector('#game.touch') ? '点击' : 'E  ') + action
                : opening && opening !== e ? '◇' : dist(g.player, e) > e.r + 1.91 ? '靠近处决' : '失衡') + seconds,
              'finish' + (ready ? ' ready' : ''),
              target,
            )
          } else if (e.stun > 0) {
            this.stamp('失衡 · 可追击', 'gold stagger', target)
          }
        }
        if (p.x < 0.035 || p.x > 0.965 || p.z < 0.082 || p.z > 0.93)
          this.stamp('➤', e.kind === 'king' ? 'locator yellow' : 'locator', p, true)
      }
    }
    // Pin totals to the impact position instead of moving them with the target.
    // Give the finisher prompt priority over regular damage and stack simultaneous hits.
    if (!this.closeUp && g.hp > 0 && g.arts.numbers.length) {
      const lines: Point[] = []
      for (let j = g.arts.numbers.length - 1; j >= 0; j--) {
        const n = g.arts.numbers[j],
          e = n.e
        if ((g.duel.executing || (e.stun > 0 && g.canExecute(e))) && !n.critical && n.style !== 'blood') continue
        const u = n.age / n.life,
          h = e.kind === 'king' ? 4.06 : e.kind === 'sentry' ? (e.stun > 0 && !g.canExecute(e) ? 2.93 : 3.57) : 2.55
        const dir = n.x > g.player.x ? 1 : -1
        const offset = n.style === 'punish' || (e.stun > 0 && !g.canExecute(e)) ? 2.28 : n.critical ? 1.72 : 1.19
        const p = this.project({ x: n.x + dir * offset, z: n.z }, h + 0.87 * u)
        const margin = this.portrait ? 0.106 : 0.055
        if (p.x < margin || p.x > 1 - margin || p.z < 0.086 || p.z > 0.921) continue
        if (Math.abs(p.x - this.avatar.x) < margin && Math.abs(p.z - this.avatar.z) < 0.12)
          p.x += dir * margin
        while (lines.some((q) => Math.abs(q.x - p.x) < margin && Math.abs(q.z - p.z) < 0.043)) p.z -= 0.048
        if (p.z < 0.086 || p.x < margin / 2 || p.x > 1 - margin / 2) continue
        lines.push(p)
        this.stamp(
          (n.style === 'blood' ? '出血 ' : n.critical ? '致命 ' : n.style === 'punish' ? '追击 ' : '') +
            Math.max(1, Math.round(n.amount)),
          'wound ' + n.style,
          p,
        )
        this.stamps[this.count - 1].el.style.setProperty('--inkage', String(Math.min(1, (1 - u) * 4)))
      }
    }
    for (let i = this.count; i < this.stamps.length; i++) this.stamps[i].el.hidden = true
  }
  render(g: Run, dt: number, shake: boolean) {
    const changed = this.room !== g.room
    if (changed) this.load(g)
    this.container.classList.toggle('gaol-duel', g.gaolActive && g.hp > 0)
    const zoom = !!g.finesse.closeUp && !g.hot
    const switchView = zoom !== this.closeUp
    if (switchView) {
      this.closeUp = zoom
      this.resize()
    }
    this.follow(g, dt, changed || switchView, shake)
    this.character(g)
    this.sync(g, dt)
    this.effects(g, dt)
    this.pins(g)
    this.sky.draw(g, this.locate, zoom)
    if (this.renderer instanceof SoftwareRenderer) {
      this.renderer.draw(g, this.scene, this.cam, this.shell!.group, this.map!)
    } else this.palette.blend(g, this.renderer, this.scene, this.cam, this.heroPlace)
  }
}
