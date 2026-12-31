import { freeCounter } from './boss-tactics'
import { prisoner } from './gaol'
import { icon } from '../dungeon/art'
import { artOf, specOf } from './arsenal'
import { currentAsh } from './ashes'
import { charmSymbol, sigil, token, weaponIcon } from './relic-art'
import { charms } from './covenant'
import { bossTitle, chief, stageLabel, stageOf, stages } from './frontier'
import type { Run } from './game'
import { shootingHint } from './ballistics'
import { parryCue } from './moves'
import { near } from './tale'
import { place } from './routes'
import { keyIcon, mapMark } from './route-icons'
import portrait from '../dungeon/maid-sheet.png'

export function atlas(g: Run, large = false, compact = false) {
  const seen = g.rooms.filter((r) => r.seen && stageOf(r.id) === g.layer)
  const current = g.room
  // Never crop the side chambers of a wide floor in the inventory. Keep
  // room names under their footprints, away from horizontal connections.
  const wide = compact && Math.max(...seen.map((r) => r.col)) - Math.min(...seen.map((r) => r.col)) > 2
  const sx = wide ? 137 : large ? 161 : 35,
    sz = wide ? 97 : large ? 74 : 22
  const center = (a: number[]) => (Math.max(...a) + Math.min(...a)) / 2
  const cx = large ? center(seen.map((n) => n.col)) : current.col
  const cz = large ? center(seen.map((n) => n.row)) : current.row
  const x = (r: typeof current) => (r.col - cx) * sx
  const z = (r: typeof current) => (r.row - cz) * sz
  const w = large ? Math.max(compact ? 130 : 154, ...seen.map((r) => Math.abs(x(r)) + 82)) : 85
  const h = large ? Math.max(compact ? 79 : 91, ...seen.map((r) => Math.abs(z(r)) + 47)) : 49
  let lines = '',
    doors = '',
    nodes = ''
  for (const r of seen) {
    for (const d of r.doors) {
      const to = g.rooms[d.to]
      // Already encountered doorways stay on the rim of their explored
      // room. Never draw the layout or a route into an unseen chamber.
      if (to.special && !to.seen) {
        const px = x(r) + (d.x / r.w) * (large ? 32 : 12)
        const pz = z(r) + (d.z / r.h) * (large ? 11 : 7.6)
        doors += mapMark(to, px, pz, large ? 1.11 : 0.58)
      }
      const lift = r.id === place.court && to.id === place.yard
      if (to.seen && stageOf(to.id) === g.layer && to.id > r.id && (!lift || g.shortcut)) {
        const path = 'M' + x(r) + ' ' + z(r) + ' L' + x(to) + ' ' + z(to)
        lines +=
          '<path d="' +
          path +
          '" fill="none" stroke="' +
          (lift ? '#e0ae52' : '#c1b58e') +
          '" stroke-width="' +
          (large ? 4 : 2) +
          '" ' +
          (lift ? 'stroke-dasharray="5 4"' : '') +
          '/>'
      }
    }
    const color =
      r === current
        ? '#ffcf6b'
        : r.role === 'boss' || g.grave?.floor === r.id
          ? '#ff7788'
          : r.lit
            ? '#f5cf70'
            : '#95b3d9'
    const kx = (large ? 32 : 12) / r.w,
      kz = (large ? 11 : 7.6) / r.h
    const rect = (l: number, t: number, a: number, b: number) =>
      `M${l * kx} ${t * kz}H${a * kx}V${b * kz}H${l * kx}Z`
    const shape =
      rect(-r.w, -r.h, r.w, r.h) + r.voids.map((v) => rect(v.left, v.top, v.right, v.bottom)).join('')
    const dot = large ? 5 : 2
    const short = [
      '圆桌厅堂',
      '大树守卫',
      '蒙流洞窟',
      g.specialLayout ? '守卫营地' : '流浪商人',
      '葛瑞克骑士',
      '通城隧道',
      '玛尔基特',
      '城门',
      '正门',
      '战鹰塔',
      '储藏室',
      '涅斐丽',
      '深处小房间',
      '葛瑞克',
      '艾雷教堂',
      '破屋',
      '断崖侧路',
      '城内教堂',
      '地下树灵',
      '石墙夹道',
      '神授塔',
      '圆桌书房',
    ]
    nodes += `<g transform="translate(${x(r)} ${z(r)})">
    <path d="${shape}" fill="${r === current ? '#8b5e36' : '#30446c'}" fill-rule="evenodd" stroke="${color}" stroke-width="${large ? 2 : 1.2}"/>
    ${mapMark(r, r === current ? (large ? -20 : -7) : 0, 0, large ? 1.19 : 0.64)}
    ${r.lit ? '<circle r="' + (large ? 4.7 : 2.6) + '" cx="' + (large ? -17 : -6) + '" cy="' + (large ? -2 : -1) + '" fill="#ffda79" stroke="#60472d"/>' : ''}
    ${r === current ? `<circle ${large ? '' : 'id="here"'} cx="${g.player.x * kx}" cy="${g.player.z * kz}" r="${dot}" fill="white" stroke="#533220" stroke-width="1"/>` : ''}
    ${large ? `<text x="0" y="37" font-size="${wide ? 23 : compact ? 21 : 20}" stroke="#111934" stroke-width="4" paint-order="stroke" fill="${color}" text-anchor="middle">${short[r.id] ?? r.name.slice(0, 6).trim()}${r.chest && !r.chest.open ? '<tspan fill="#ffcf6b"> 宝</tspan>' : r.loot.length ? '<tspan fill="#ffcf6b"> 拾</tspan>' : ''}</text>` : ''}
    </g>`
  }
  return `<svg viewBox="${-w} ${-h} ${w * 2} ${h * 2}" role="img" aria-label="已探索 ${seen.length} 间房，当前位置${current.name}">${lines}${nodes}${doors}</svg>`
}
export function promptName(g: Run) {
  const victim = g.opening
  if (victim) return g.canQueueExecution ? (victim.stun > 0 ? '处决' : '背刺') : ''
  const action = g.prompt
  if (!action) return ''
  return {
    forge: '圆桌厅堂 · 整备',
    activate: '触碰赐福',
    challenge: g.room.special === 'gaol' ? '单挑 · ' + prisoner(g).name + '（封门）' : '',
    recover: '取回卢恩　×' + g.grave?.coins,
    fog: '穿过雾门',
    door: '推开城门',
    seal: g.path.keys ? '解封宝库 · 消耗石剑钥匙 ×1' : '宝库封印 · 缺少石剑钥匙',
    summon: '召唤战士涅斐丽',
    seed: '拾取黄金种子',
    tear: '拾取圣杯露滴',
    talk: g.floor === place.study ? '翻阅圆桌手记' : '交谈 · ' + (near(g)?.name ?? ''),
    rune: '修复葛瑞克的大卢恩',
    smith: '铁匠修古 · 强化武器',
    descend: g.exitName,
    shop: '与流浪商人交易',
    ally: '邀请涅斐丽',
    portal: '开启升降梯',
    chest: '开启宝箱',
    weapon: '拾取 ' + (g.nearestLoot ? specOf(g.nearestLoot.item).name : ''),
    bless: g.cache ? '选择宝箱奖励' : '选择装备',
    drink: '在赐福休息',
    home: g.floor === place.lens ? '远征结算' : '回到圆桌',
  }[action]
}
export function goal(g: Run) {
  const r = g.room
  if (g.inVictory || g.rite) return ''
  if (g.grave?.floor === g.floor) return '靠近金色光痕　·　主动取回卢恩'
  if (r.special === 'gaol') {
    if (r.cleared) return '封印已解除　·　可原路离开'
    return g.gaolActive ? '' : '触碰中央封印挑战囚徒　·　胜利获得护符'
  }
  if (r.special === 'merchant') return '营火旁可交易 · 每件货品限购一次'
  if (r.special === 'vault' && r.chest?.blessed)
    return r.loot.length ? '武器留在地上　·　靠近可拾取' : '宝物已领取　·　可原路离开'
  if (g.shrine && !r.lit) return '靠近金色微光　·　触碰赐福'
  if (g.floor === place.woods && g.hot) return '巡逻队可以绕行　·　沿林间小路前进'
  if (g.hot && g.room.cleared) return '巡逻队已重生　·　可直接通过'
  if (!g.hot && !r.found && r.sites.some((s) => s.kind === 'seed')) return '小黄金树下有一颗黄金种子'
  if (r.chest && !r.chest.open) return '靠近金色宝箱开启'
  if (g.cache) return '靠近宝箱　·　武器、护符、锻造石三选一'
  if (r.chest && !r.chest.blessed) return '捡起武器，或在宝箱旁选择装备'
  if (g.victorious) {
    if (g.floor === place.home)
      return g.towerLit ? '圆桌整备 · 装备大卢恩或开始新旅程' : '在地图传送回深处小房间，经王庭前往神授塔'
    if (g.floor === place.tower) return g.towerLit ? '大卢恩已修复 · 可返回圆桌' : '走到塔顶中心 · 修复大卢恩'
    if (g.floor === place.lens)
      return g.towerLit ? '可传送至圆桌或继续探索' : '北门通向神授塔 · 西侧可查看战绩'
  }
  if (g.canDescend) return '靠近北侧阶梯 · ' + g.exitName
  if (r.role === 'boss') return '击败' + bossTitle(g)
  switch (g.floor) {
    case place.home:
      return g.reached > 1 ? '靠近圆桌传送 · 西北角找修古强化武器' : '绕过圆桌，从北门前往宁姆格福'
    case place.study:
      return '翻阅手记，或从东门回到圆桌'
    case place.start:
      return g.specialLayout && !g.rooms[place.fire].cleared
        ? '北门 · ' + g.rooms[place.fire].name + '　清场可得石剑钥匙'
        : '艾雷教堂有赐福 · 沿墓地寻找金雾'
    case place.cave:
      return g.hot ? '清除洞内伏兵' : '沿洞窟探索 · 留意支路'
    case place.pier:
      return g.hot ? '击败营地守卫' : '沿路探索，寻找通往首领的金雾门'
    case place.split:
      return '正门有弩炮，侧门有战鹰'
    case place.siege:
      return '借石柱挡箭，从另一侧冲过防线'
    case place.cliff:
      return '登上断崖，前往城墙塔'
    case place.shack:
      return g.redHood ? '穿过山崖或断桥，前往通城隧道' : '与罗德莉卡交谈 · 或继续探索'
    case place.chapel:
      return '与罗杰尔交谈，再去寻找涅斐丽'
    case place.rescue:
      return g.recruited ? '前往深处小房间' : '与涅斐丽交谈，邀请她并肩作战'
    case place.court:
      if (g.recruited && !g.rooms[place.lens].cleared)
        return g.path.sign
          ? '涅斐丽已就绪 · 穿过金色雾门'
          : g.prompt === 'summon'
            ? '协助者牵制首领 · 首领生命与架势提高'
            : '雾门右侧有金色召唤记号'
      return g.shortcut ? '在赐福旁补给 · 穿越金色雾门' : '右下拉动扳手，开通回中庭的捷径'
    case place.elleh:
      if (!g.melina) return '与梅琳娜结下约定'
  }
  if (g.hot) return '消灭敌人，解除门锁'
  if (r.doors.some((d) => g.rooms[d.to].role === 'boss')) return '穿过金雾，挑战首领'
  const s = stages[g.layer - 1]
  return s ? '探索 ' + stageLabel(g.floor) + '　·　寻找' + s.boss : '穿过门洞，继续探索'
}
function tip(g: Run, touch: boolean) {
  if (g.prompt || g.opening || g.rite || (g.ribbon && g.ribbon.kind !== 'recover')) return ''
  if (g.messageTime > 0) return g.message
  if (g.floor === 0 && !g.victorious) return (touch ? '左下摇杆' : 'WASD') + ' 移动　·　北门出发'
  if (g.locked && !chief(g)) {
    if (g.floor !== place.fire || g.age >= 6) return ''
    const attack = touch ? '轻击' : 'J',
      skill = touch ? '战技' : 'F'
    switch (g.weapon.kind) {
      case 'motor':
        return '按住 ' + attack + ' 连射　·　' + skill + ' 穿甲'
      case 'bow':
        return (touch ? '按住重击' : '按住 L') + ' 蓄力　·　' + skill + ' 穿云矢破盾'
      case 'pistol':
        return attack + ' 施法　·　耗尽专注后可近身杖击'
      case 'scatter':
        return attack + ' 大弩箭　·　' + skill + ' 爆炎弹'
      case 'disc':
        return attack + ' 近斩　·　' + (touch ? '重击' : 'L') + ' 投掷'
      case 'blade':
        return touch ? '轻击出刀　点盾弹反' : 'J 轻击　·　长按 L 蓄力　·　右键弹反'
    }
  }
  return goal(g)
}
const content = new WeakMap<HTMLElement,string>()
function parts(el: HTMLElement, html: string) {
  if (content.get(el) !== html) {
    content.set(el,html)
    el.innerHTML = html
  }
}
export class HeadsUp {
  private hud: HTMLElement
  private touch: boolean
  private mapKey = ''
  private state = ''
  private label: HTMLElement
  private life: HTMLElement
  private coin: HTMLElement
  private area: HTMLElement
  private map: HTMLElement
  private tool: HTMLElement
  private boss: HTMLElement
  private purse: HTMLElement
  private needle: HTMLElement
  private bossSample?: ReturnType<typeof chief>
  private bossHP = 0
  private loss = 0
  private lastBlow = -10
  private purseTime = -10
  private balance = -1
  private gained = 0
  private spell: HTMLElement
  private notice: HTMLElement
  private tip: HTMLElement
  private use: HTMLElement
  private potion: HTMLElement
  private stamina: HTMLElement
  private mana: HTMLElement
  private nail: HTMLElement
  private victory: HTMLElement
  constructor(hud: HTMLElement, touch: boolean) {
    this.hud = hud
    this.touch = touch
    hud.innerHTML = `<div class="life">
       <button class="avatar" data-do="map" aria-label="查看装备与地图"><img src="${portrait}" alt=""></button>
       <div class="vitals"><div class="hp" role="meter" aria-valuemin="0" aria-label="生命"></div>
        <div class="gauge blue" title="专注 · 释放战技"><i></i></div>
        <div class="gauge green" title="精力 · 攻击、翻滚和格挡"><i></i></div>
        <div class="money"></div>
       </div>
    </div>
    <div class="purse" aria-label="随身卢恩"></div>
    <div class="meridian" aria-hidden="true"><i>W</i><i>N</i><i>E</i><span class="needle"></span></div>
    <div class="location"></div><button class="atlas" data-do="map" title="地图与装备 · Tab" aria-label="地图与装备"></button>
    <div class="boss"></div><div class="stage-clear" role="status" hidden></div><div class="notice"></div>
    <div class="arms">
    <div class="weapon" role="group" aria-label="武器"></div>
    <div class="spell"></div>
    <div class="potion"></div>
    </div>
    <button class="nail" data-do="shard"></button>
    <button class="guard" data-do="guard" title="点按弹反，长按防御">${icon('shield')}弹反</button>
    <div class="strike-keys"><button data-do="light">轻击</button><button data-do="heavy">重击</button><button data-do="duel-lock">锁定</button></div>
    <div class="tip"></div><button class="use" data-do="use"></button>
    <div class="transition-name"></div>`
    const pick = (cls: string) => hud.querySelector<HTMLElement>('.' + cls)!
    this.potion = pick('potion')
    this.stamina = pick('green i')
    this.mana = pick('blue i')
    this.nail = pick('nail')
    this.life = pick('hp')
    this.coin = pick('money')
    this.purse = pick('purse')
    this.needle = pick('needle')
    this.area = pick('location')
    this.map = pick('atlas')
    this.tool = pick('weapon')
    this.boss = pick('boss')
    this.victory = pick('stage-clear')
    this.spell = pick('spell')
    this.notice = pick('notice')
    this.tip = pick('tip')
    this.use = pick('use')
    this.label = pick('transition-name')
  }
  show(g: Run) {
    const { touch } = this
    const r = g.room,
      w = g.weapon,
      spec = g.spec,
      b = chief(g)
    const facing = Math.atan2(g.facing.x, -g.facing.z)
    this.needle.style.setProperty('--bearing', facing + 'rad')
    if (this.bossSample !== b) {
      this.bossSample = b
      this.bossHP = b?.hp ?? 0
      this.loss = 0
    }
    if (b && b.hp < this.bossHP) {
      this.loss = (g.time - this.lastBlow < 1.38 ? this.loss : 0) + this.bossHP - b.hp
      this.lastBlow = g.time
    }
    this.bossHP = b?.hp ?? 0
    if (g.time - this.lastBlow > 1.38) this.loss = 0
    if (this.balance >= 0 && g.coins !== this.balance && !g.collapse && g.hp > 0) {
      const diff = g.coins - this.balance
      const combine = g.time - this.purseTime < 1.24 && Math.sign(diff) === Math.sign(this.gained)
      this.gained = (combine ? this.gained : 0) + diff
      this.purseTime = g.time
    }
    if (g.time - this.purseTime > 1.24 || g.time < this.purseTime || g.collapse || !g.time) this.gained = 0
    this.balance = g.coins
    const energy = 100 * clamp01(g.stamina / g.maxStamina) + '%'
    this.stamina.style.width = energy
    this.stamina.parentElement!.style.setProperty('--current', energy)
    this.stamina.parentElement!.setAttribute('aria-label', '精力 ' + Math.round(g.stamina) + ' / ' + g.maxStamina)
    this.mana.style.width = (100 * g.focus) / g.maxFocus + '%'
    this.mana.parentElement!.title = '专注 ' + Math.round(g.focus) + ' / ' + g.maxFocus
    this.nail.hidden = !g.canCharge
    if (g.canCharge) parts(this.nail, (touch ? '' : 'X ') + '囚具 ×' + g.nails)
    const mapKey = [
      g.seed,
      g.floor,
      g.rooms.filter((r) => r.seen).length,
      g.shortcut,
      r.lit,
      g.grave?.floor,
      r.chest?.open,
      r.loot.length,
    ].join('/')
    if (this.mapKey !== mapKey) {
      this.mapKey = mapKey
      this.map.innerHTML = atlas(g)
      if (g.entered) {
        for (const animation of this.label.getAnimations()) animation.cancel()
        this.label.textContent = (stageLabel(g.floor) + '　' + r.name).trim()
        if (!g.hot && !g.ribbon && !g.rite && !g.prompt)
          this.label.animate(
            [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.57 }, { opacity: 0 }],
            { duration: 1030 },
          )
        g.entered = false
      }
    }
    const dot = this.map.querySelector('#here')!
    dot.setAttribute('cx', String((g.player.x * 12) / r.w))
    dot.setAttribute('cy', String((g.player.z * 7.6) / r.h))
    const meter = Math.round(
      100 *
        (g.reload > 0
          ? 1 - g.reload / g.reloadDuration
          : g.charge > 0
            ? g.charge
            : w.kind === 'motor' && g.heat > 0
              ? g.heat
              : g.clip
                ? w.ammo / g.clip
                : g.duel.active
                  ? g.duel.progress
                  : 1 - clamp01(g.shotCD / spec.delay)),
    )
    const dodge = Math.max(0, Math.ceil(g.dodgeCD * 10) / 10)
    const blast = g.blastCD > 2 ? Math.ceil(g.blastCD) : Math.max(0, Math.ceil(g.blastCD * 10) / 10)
    const prompt = promptName(g),
      text = tip(g, touch)
    const warn = g.shield
      ? ''
      : g.clutch?.victim === 'hero'
        ? g.clutch.escape === 3
          ? '已挣脱 · 减伤'
          : (touch ? '连点翻滚' : '连按空格') +
            '挣脱　' +
            '◆'.repeat(g.clutch.escape ?? 0) +
            '◇'.repeat(3 - (g.clutch.escape ?? 0))
        : g.warningTime > 0 && !(b && g.warning === bossTitle(g))
          ? g.warning
          : g.broken > 0.11
            ? '防御崩溃'
            : g.stamina < 16 && g.hot
              ? '精力不足'
              : g.counter > 0 && g.duel.reaction === 'guard' && w.kind === 'blade'
                ? '防御反击　' + (touch ? '重击' : 'L')
                : ''
    const flaskCD = Math.max(0, Math.ceil(g.drinkCD * 10) / 10)
    const thunder = w.traits.includes('spark')
    const progress = w.strikes % 9
    const m = g.duel
    const ash = m.action === 'draw' && m.skill ? currentAsh(w) : undefined
    const chain = m.action==='draw' && m.skill && !ash && !m.link && m.age>=m.windup
    const storm = ash === 'stormCaller' && m.age >= m.windup && m.link < 2
    const continuation = storm || (chain && (w.relic==='reduvia'||(w.relic==='axe' && m.beat===1)))
    const next = storm ? '追加旋风' : w.relic==='axe' ? '第三震' : '续发血刃'
    const follow = continuation ? (touch ? '再点战技' : 'F '+next)
      : chain && (w.relic==='claymore'||w.relic==='rapier') ? (touch ? '重击' : 'L') + (w.relic==='claymore'?' 上砍':' 追刺')
      : m.holdSkill ? (touch ? '轻击横斩 · 重击纵斩' : 'J 横斩 · L 纵斩')
      : ash === 'wild' && !m.strongArt && m.age >= m.windup ? (touch ? '轻击续斩 · 重击收尾' : 'J 续斩 · L 收尾')
      : ash === 'unsheathe' && !m.strongArt && !m.acted ? (touch ? '重击改纵斩' : 'L 改纵斩')
      : ''
    const skillCost = storm ? 5 : g.focusCost
    const skillWaiting = !g.finesse.closeUp && (!!blast && !continuation || g.focus < skillCost || (w.ash === 'bloody' && g.hp <= 1))
    const ready = parryCue(g)
    this.hud.classList.toggle('parry-cue', ready)
    this.hud.classList.toggle('parry-open', m.parryActive)
    this.hud.classList.toggle('parry-success', m.parryFlash > 0)
    this.hud.classList.toggle('parry-wait', m.parryDelay > 0 && !m.parryActive)
    this.hud.classList.toggle('pinned', !!m.lock)
    this.hud.classList.toggle('ritual', g.shield)
    this.hud.classList.toggle('exhausted', g.stamina < g.equip.cost)
    this.hud.classList.toggle('fallen', !!g.collapse)
    this.hud.classList.toggle('break-window', !!g.opening && g.canQueueExecution)
    this.hud.classList.toggle('in-combat', g.hot)
    this.hud.classList.toggle('critical', g.hp <= 2)
    this.hud.classList.toggle('winded', !!g.broken)
    const reward = g.ribbon || g.rite ? 0 : g.awardAge
    this.victory.hidden = reward <= 0 || !!g.duel.executing || !!g.collapse
    if (!this.victory.hidden) {
      this.victory.style.opacity = String(Math.min(1, reward * 3.4, (2.66 - reward) * 5.64))
      parts(this.victory, '<span>' + icon('star') + ' 圆桌余辉　+' + g.recentAward + '</span>')
    }
    const key = [
      m.actionName,
      g.comboTime > 0,
      g.hot,
      g.finesse.closeUp,
      g.finesse.study,
      !!m.lock,
      g.floor,
      g.max,
      g.hp,
      g.max,
      w.kind,
      w.relic,
      w.ash,
      Math.ceil(g.arts.oath),
      Math.ceil(g.arts.roar),
      Math.ceil(g.arts.sacred),
      g.arts.pursuit > 0,
      Math.ceil(b?.bleed || 0),
      b?.rage,
      b?.guard,
      !!b?.mirror,
      b?.ward,
      this.gained,
      Math.round(this.loss),
      w.stock,
      w.ammo,
      w.uncocked,
      m.ready,
      m.actionName,
      g.coins,
      g.path.seeds,
      g.path.keys,
      g.path.active,
      g.path.strength,
      g.rite?.kind,
      g.ribbon?.kind,
      g.path.charms.join(),
      g.wave,
      g.locked,
      meter,
      dodge,
      blast,
      follow,
      skillWaiting,
      thunder,
      progress,
      prompt,
      text,
      b?.hp,
      b?.wind || b?.swing ? b.attack : '',
      g.flasks,
      g.manaFlasks,
      g.manaSelected,
      flaskCD,
      g.broken > 0,
      g.blocking,
      !!m.parryLeft,
      !!b?.stun,
      g.counter > 0,
      Math.round(b?.poise || 0),
      g.ally?.life,
      g.ally?.marked,
      g.nails,
      g.focus >= g.focusCost,
      w.level,
      g.shield,
      w.traits.join(),
      g.reload > 0,
      w.leech,
      g.charge > 0,
      w.kind === 'motor' && g.heat > 0,
      w.kind === 'blade' ? g.combo : 0,
      g.time - g.lastHurt < 0.18,
      w.drain | 0,
      warn,
    ].join('|')
    if (key === this.state) return
    this.state = key
    this.hud.classList.toggle('hit', g.time - g.lastHurt < 0.18)
    this.hud.classList.toggle('duel', !!b)
    if (this.life.childElementCount !== g.max) {
      this.life.innerHTML = '<i></i>'.repeat(g.max)
      this.life.style.setProperty('--segments', String(g.max))
      this.life.setAttribute('aria-valuemax', String(g.max))
    }
    this.life.title = `生命　${g.hp} / ${g.max}`
    this.life.setAttribute('aria-valuenow', String(g.hp))
    Array.from(this.life.children).forEach((el, i) => el.classList.toggle('empty', i >= g.hp))
    const delta = this.gained < 0 ? '−'+(-this.gained) : this.gained ? '+'+this.gained : ''
    this.purse.classList.toggle('spent',this.gained<0)
    parts(this.purse, `${token(0)}<span>${g.coins}</span><em>${delta}</em>`)
    parts(
      this.coin,
      `${touch ? token(0) + g.coins + (delta ? '<small class="rune-change">'+delta+'</small>' : '') : ''}<b title="黄金种子">${token(1)}${g.path.seeds}</b>${g.specialLayout ? '<b title="石剑钥匙">' + keyIcon + g.path.keys + '</b>' : ''}${g.path.active ? '<em title="大卢恩的恩惠">✧</em>' : ''}<span>${g.path.charms
        .map((k) => charmSymbol(k, charms[k][0]))
        .join('')}${thunder ? sigil('bolt', '雷纹') + progress + '/9' : ''}</span>`,
    )
    parts(
      this.area,
      g.finesse.closeUp
        ? `<b>${icon('diamond')}</b>犬耳褪色者<small>${g.finesse.study ? '慢动作' : '近景'}</small>`
        : `<b>${icon(g.locked ? 'sword' : 'diamond')}</b>${stageLabel(g.floor) ? '<em>' + stageLabel(g.floor) + '</em>' : ''}${r.name}${g.locked && g.waves > 1 ? `<small>${g.wave + 1} / ${g.waves} 波</small>` : ''}`,
    )
    this.notice.hidden = !warn
    this.notice.textContent = warn
    this.boss.hidden = !b
    if (b) {
      const sigil = g.gaolActive
        ? (b.wind || b.swing ? b.label : '封印监牢')
        : freeCounter(g, b)
        ? '破绽 · 近战削韧 ↑'
        : (b.wind || b.swing) && ['storm', 'backwind', 'rearKick', 'goldenThrust'].includes(b.attack)
          ? b.label
          : b.mirror
            ? '黄金盾反'
            : b.captain
              ? b.rage
                ? '双持大剑'
                : b.ward === 1
                  ? '盾已开裂'
                  : b.guard
                    ? '架盾'
                    : '剑盾'
              : b.kind === 'sentry' && b.rage
                ? g.floor === place.depths
                  ? '黄金爆裂'
                  : '黄金大盾'
                : g.enraged
                  ? g.miniboss
                    ? '黄金战锤'
                    : '接肢龙首'
                  : ''
      const ally = g.ally?.life ? (g.ally.marked ? '锁定涅斐丽 ' : '涅斐丽 ') + g.ally.life : ''
      parts(
        this.boss,
        `<b>${bossTitle(g)}<small>${[sigil, ally, b.bleed ? '出血 ' + Math.ceil(b.bleed) + '%' : ''].filter(Boolean).join('　·　')}</small><em>${this.loss ? Math.max(1, Math.round(this.loss)) : ''}</em></b>
        <div class="boss-life"><span></span></div><div class="poise"><span></span></div>`,
      )
      this.boss.style.setProperty('--life', Math.max(0, (b.hp / b.max) * 100) + '%')
      this.boss.style.setProperty(
        '--poise',
        b.stun ? '100%' : Math.min(100, (b.poise / b.balance) * 100) + '%',
      )
      this.boss.classList.toggle('open', b.stun > 0)
    }
    const charge = g.charge > 0
    const line =
      g.reload > 0
        ? w.uncocked && w.ammo ? '上弦中' : '装填中'
        : charge
          ? g.charge === 1
            ? w.kind === 'blade'
              ? '蓄满'
              : '满蓄'
            : '蓄力'
          : g.clip
            ? w.ammo + ' / ' + (w.stock === Infinity ? '∞' : w.stock)
            : w.kind === 'blade'
              ? m.active
                ? m.actionName
                : g.comboTime > 0
                  ? '连斩 ' + g.combo
                  : g.blocking
                    ? '举盾'
                    : m.lock
                      ? '锁定'
                      : '在手'
              : w.kind==='pistol' ? '专注 '+Math.floor(g.focus) : '回旋'
    const fang = w.traits.includes('fang')
    const shotHint = shootingHint(g)
    const boon = g.arts.oath > 0 ? '立誓　' + Math.ceil(g.arts.oath) + ' 秒'
      : g.arts.roar > 0 ? '战吼　' + Math.ceil(g.arts.roar) + ' 秒'
      : g.arts.sacred > 0 ? '附圣　' + Math.ceil(g.arts.sacred) + ' 秒'
      : w.relic === 'fang' && g.arts.pursuit > 0 ? '重击追斩' : follow
    const spellLabel = continuation ? next : artOf(w)
    parts(
      this.tool,
      `${weaponIcon(w)}<div><b>${spec.name}${w.level ? ` +${w.level}` : ``}</b><span class="weapon-state">${line}</span><div><span class="${w.kind === 'motor' && g.heat > 0 ? 'hot' : ''}" style="width:${meter}%"></span></div></div>
      ${boon ? '<i class="boon">' + boon + '</i>' : ''}
      ${shotHint ? '<i class="shot-hint' + (fang ? ' above' : '') + '">' + shotHint + '</i>' : ''}
      ${fang ? `<i class="blood">血契　吸血 ${w.leech}/6　扣血 ${4 - Math.floor(w.drain)}秒</i>` : ''}
      <button class="inspect-current" data-do="inspect-weapon" aria-label="查看武器属性" title="查看武器属性"></button>
      ${touch && g.clip ? `<button class="reload-touch" data-do="reload" aria-label="手动装填" ${g.reload || (!(w.uncocked && w.ammo) && (w.ammo >= g.clip || !w.stock)) || !m.ready ? 'disabled' : ''}>${w.uncocked && w.ammo ? '上弦' : '装填'}</button>` : ''}`,
    )
    const flask = (blue: boolean) => token(blue ? 3 : 2)
    parts(
      this.potion,
      `<button data-do="drink" title="喝药 · 红瓶回复 ${g.path.strength + 3} 格生命，蓝瓶回复 ${54 + g.path.strength * 15} 专注">${flask(g.manaSelected)}<span>${flaskCD ? flaskCD.toFixed(1) + 's' : (touch ? '' : 'R ') + g.flaskCount}</span></button><button data-do="switch" title="滚轮或 C 切换露瓶">${flask(!g.manaSelected)}<small>${g.manaSelected ? g.flasks : g.manaFlasks}</small></button>`,
    )
    parts(
      this.spell,
      `${touch ? '' : `<button class="buckler" data-do="guard" title="右键弹反，长按防御">${token(18)}<b>${g.blocking && !m.parryLeft ? '防御' : '右键弹反'}</b></button>`}<button data-do="dodge" class="${dodge ? 'waiting' : ''}">${icon('dash')}<b>${dodge ? dodge.toFixed(1) + 's' : touch ? '翻滚' : '空格 翻滚'}</b></button>
       <button data-do="blast" title="${spellLabel}　·　专注 ${skillCost}" class="${skillWaiting ? 'waiting' : ''}">${icon('bolt')}<b>${blast && !continuation && !g.finesse.closeUp ? blast + 's' : (touch ? '' : 'F ') + spellLabel}</b></button>`,
    )
    this.tip.hidden = !text || !!b || !!prompt
    this.tip.textContent = text
    this.use.hidden = !prompt || (!touch && !!g.opening)
    if (prompt) parts(this.use, `${touch ? '' : '<kbd>E</kbd>'}${prompt}`)
  }
}
function clamp01(n: number) {
  return Math.max(0, Math.min(1, n))
}
