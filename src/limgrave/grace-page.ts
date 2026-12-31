import { icon, type Icon } from '../dungeon/art'
import { type Run, costOf } from './game'
import { graces, sunHours, attributes, charms, ownsCharm, type Attribute, type Charm } from './covenant'
import { artOf, relics, skillDescription, upgrades, weapons, type Upgrade } from './arsenal'
import { ashCooldown, ashes, compatible, configurable, currentAsh, nativeAsh, type Ash } from './ashes'
import { dancerBonus, skillCost, titleOf } from './tempering'
import { ashSymbol, charmSymbol, token, weaponIcon } from './relic-art'
import { stageLabel } from './frontier'

const designs: Record<string, string> = {
  tear: 'M20 3C17 12 9 17 9 24a11 11 0 1 0 22 0C31 17 23 12 20 3M15 22q-4 7 4 10M20 19v7m-3-3h6',
  bag: 'M13 7l3-3 4 4 5-5 3 4-4 6 8 11 1 6-5 5-8 1-9-1-4-5 1-7 8-10zM12 12h16M25 12l10 10M20 19l4 5-4 6-4-6z',
  tree: 'M20 37V10M10 36l10-7 10 7M20 26L6 16l2-5 5-1 1-4 6-3 5 2 3 6 5 2 1 6-6 5-8 2M20 20l7-6M20 20l-7-6',
  dagger: 'M8 32l5-6 9-15 13-7-7 13-14 10-6 7zM8 21l12 11',
  curved: 'M6 33l9-9C25 20 32 8 33 3Q35 24 16 28zM10 19l12 12',
  amber: 'M6 4l4 9 10 9 10-9 4-9M20 14l9 11-9 12-9-12zM20 18v15',
  hammer: 'M6 34l16-18M11 10l7-7 17 16-7 7zM15 6l17 16',
  memory: 'M10 31q-9-11 2-18l-1 9q7-3 9-19 18 18 7 30l-7 3-8-4M20 16v18M13 26l7 5 8-9',
  sun: 'M12 20a8 8 0 1 0 16 0a8 8 0 1 0-16 0M20 1v8m0 22v8M1 20h8m22 0h8M7 7l5 5m16 16 5 5M7 33l5-5m16-16 5-5',
  grace: 'M26 2C31 17 13 16 20 32C4 18 24 17 26 2M6 27Q-4 37 21 37Q38 37 35 27Q22 40 9 31',
  arc: 'M3 10Q17 30 37 10Q20 42 3 10M20 26v9',
}
// The great rune in the supplied reward frame has deep forks at the
// shoulders, fine counter-arcs and two crossed tips. Keep the centre open.
// Normal currency has its own small inventory plate.
const runeStrokes: [number, number, string][] = [
  [
    1.13,
    0,
    'M19.8 36.3C10.8 36 3.1 29 3.5 19.5C4 10.7 10.8 3.8 19.8 3.6C28.9 3.5 36.2 10.5 36.5 19.4C36.7 27.9 30 35.7 20.1 36.3',
  ],
  [
    0.57,
    0.06,
    'M9.4 7.1Q7.85 9 7.72 11.6Q6.98 18 10 21.4M30.6 7.1Q32.2 9 32.28 11.6Q33 18 30 21.4M4.4 16.3Q6 6.1 18 4.3M34.9 23.1Q33 31 24.4 34.8',
  ],
  [
    0.91,
    0.2,
    'M1.65 13.4C6.7 10 12 5 21 5.6Q29.9 6.2 38.25 13.4M6.7 4.4Q7 10.4 2.7 14.3M33.1 4.4Q33 10.4 37.4 14.3',
  ],
  [
    0.64,
    0.36,
    'M10.1 4.2Q19.3 5.9 27.8 14.7M29.8 4.2Q20.7 5.9 12.4 14.7M17.8 2.1L21 4.4L23.7 2.6M8.2 8.8L11.2 8.7L7.7 12.9M31.7 8.8L28.7 8.7L32.3 12.9',
  ],
  [
    0.85,
    0.56,
    'M10.6 19.4Q10.5 23.7 13.9 26.8M29.4 19.4Q29.2 24.4 26.8 26.7M9.4 21.7L11.5 23.9L13.4 22.3M30.5 21.7L28.5 23.9L26.5 22.3',
  ],
  [
    0.97,
    0.75,
    'M9 29.4Q14.8 34.2 27.8 38.3M31 29.4Q25.2 34.2 12.2 38.3M13.1 31.7L15.3 34L14.6 37.7M26.9 31.7L24.7 34L25.4 37.7',
  ],
  [
    0.47,
    0.88,
    'M20 26.1Q19.8 30.7 23.7 35.7M20 27.4Q19.4 32.3 16.3 35.8M16 31.7L20 34.1L24 31.7M2.2 18.1Q2.2 27.5 9.1 32.9M37.7 19.9Q37.6 27.9 31.5 32.4',
  ],
]
function greatRune(faded: boolean) {
  const lines = runeStrokes
    .map(([w, t, d]) => `<path pathLength="1" style="--offset:${t}" stroke-width="${w}" d="${d}"/>`)
    .join('')
  return `<svg class="gilt godrick-rune${faded ? ' dormant' : ''}" aria-hidden="true" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">${lines}</svg>`
}
export function emblem(id: string) {
  if (id === 'faded' || id === 'rune') return greatRune(id === 'faded')
  if (id === 'coin') return token(0)
  if (id === 'seed') return token(1)
  if (id === 'axe') return weaponIcon({ kind: 'blade', relic: 'axe' })
  if (Object.hasOwn(charms, id) && !Object.hasOwn(designs, id)) return icon(charms[id as Charm][2])
  if (!Object.hasOwn(designs, id)) return icon(id as Icon)
  return `<svg aria-hidden="true" class="gilt" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">${designs[
    id
  ]
    .split(/(?=M)/)
    .map((path) => `<path pathLength="1" d="${path}"/>`)
    .join('')}</svg>`
}
export function travelList(g: Run) {
  if (g.travelLock) return `<p class="sealed-travel">${g.travelLock}</p>`
  return `<div class="shrine-travel">${g.destinations.map((r) => `<button class="option" data-do="warp-${r.id}">${emblem('grace')}<small>${stageLabel(r.id) || '圆桌'}</small><b>${r.id ? r.name : '返回厅堂'}</b></button>`).join('') || '<p>尚未触碰其他赐福</p>'}</div>`
}
export function statLine(g: Run) {
  const e = g.equip
  return `等级 ${g.path.level}　·　负重 ${e.mass} / ${e.max}（${e.name}）　·　精力上限 ${g.maxStamina}　·　翻滚耗精 ${e.cost}`
}
export function pouchOrder(g: Run) {
  const order = (k: Charm) => g.path.charms.includes(k) ? 0 : ownsCharm(g, k) ? 1 : 2
  return (Object.keys(charms) as Charm[]).sort((a,b) => order(a) - order(b))
}
function ashList(g: Run) {
  const held = g.weapon
  const canChange = configurable(held)
  const native = nativeAsh(held)
  const active = currentAsh(held)
  const entry = (id: Ash | 'default') => {
    const innate = id === 'default'
    const k = innate ? native : id
    const equipped = innate ? !held.ash || active === native : active === id
    const allowed = innate ? canChange : compatible(held, id)
    const w = { ...held, ash: innate ? undefined : id }
    const name = k ? ashes[k].name : artOf(w)
    const icon = k ? ashSymbol(k, name) : weaponIcon(held)
    const detail = k ? ashes[k].info : skillDescription(w)
    const compatibleArms = !innate && !allowed
      ? ashes[id].weapons.map(arm => arm === 'blade' ? weapons.blade.name : relics[arm].name).join('、')
      : ''
    const meta = compatibleArms ? '适用　' + compatibleArms : '专注 ' + skillCost(g,w) + '　冷却 ' + ashCooldown(w) + ' 秒'
    const tag = equipped ? canChange ? '已装配' : '固定战技' : !allowed ? '不适用' : innate ? '还原' : '装配'
    return `<button class="option covenant-option ash-row" data-do="ash-${id}" ${equipped || !allowed ? 'disabled' : ''} aria-pressed="${equipped}">
      ${icon}<span><b>${name}${innate && canChange ? ' · 自带' : ''}</b><small>${detail}</small><small class="fp-meta">${meta}</small></span>
      <strong>${tag}</strong></button>`
  }
  const choices = g.path.ashes.filter(k => k !== native)
  const usable = choices.filter(k => compatible(held, k))
  const other = choices.filter(k => !compatible(held, k))
  return entry('default') + usable.map(entry).join('') +
    (other.length ? '<p class="pouch-heading">其他武器适用</p>' + other.map(entry).join('') : '') +
    (choices.length ? '' : '<p>探索精锐房可获得更多战灰。</p>')
}
export function gracePage(g: Run) {
  const c = g.path,
    hall = g.phase === 'forge',
    root = g.menu === 'root'
  let title = hall ? '圆桌厅堂' : g.room.name
  let tip = '',
    list = ''
  const row = (key: string, label: string, mark: string, note = '', ok = true, tail = '') => {
    const image = key.startsWith('wear-') && Object.hasOwn(charms, mark) ? charmSymbol(mark as Charm, label) : emblem(mark)
    list += `<button class="option covenant-option" data-do="${key}" ${ok ? '' : 'disabled'}>${image}<span><b>${label}</b>${note ? '<small>' + note + '</small>' : ''}</span><strong>${tail || '›'}</strong></button>`
  }
  if (root && hall) {
    tip = '圆桌余辉用于永久成长。立约后坐下休息，可用卢恩升级。等级随你进入下一段旅程。'
    row('sit', '在大赐福休息', 'grace', '恢复状态与物资，普通敌人复活')
    row('menu-legacy', '圆桌赐礼', 'star', '跨旅程保留', true, '余辉 ' + g.profile.ash)
    if (c.remembrance || c.exchanged)
      row(
        'menu-remembrance',
        '接肢的追忆',
        'memory',
        '交换王斧或卢恩',
        c.remembrance,
        c.exchanged ? '已兑换' : '× ' + c.memories,
      )
    row('menu-travel', '赐福传送', 'diamond', '', g.destinations.length > 0, g.destinations.length + ' 处')
    if (g.canAdvance) row('menu-next', '开始新旅程', 'retry', '确认后才会更换地图')
  } else if (root) {
    tip = '此处已设为复苏点。物资已补满，普通敌人已重生。'
    row('menu-time', '消磨时间', 'sun', '', true, sunHours[c.hour])
    row(
      'menu-level',
      g.melina ? '升级' : '与梅琳娜交谈',
      'coin',
      '',
      true,
      g.melina ? '等级 ' + c.level : '约定',
    )
    row(
      'menu-bottles',
      '圣杯瓶' + (c.strength ? ' ＋' + c.strength : ''),
      'tear',
      '',
      true,
      '红 ' + g.allotment + '　蓝 ' + (c.total - g.allotment),
    )
    row('menu-ashes', '更换战灰', 'sword', '', true, artOf(g.weapon))
    row('menu-charms', '装备护符', 'bag', '', true, c.charms.length + ' / ' + g.slots)
    if (g.victorious || c.inherited || c.arcs > 0)
      row(
        'menu-rune',
        '大卢恩',
        g.towerLit || c.inherited ? 'rune' : 'faded',
        '',
        true,
        c.active ? '生效中' : c.equipped ? '已装备' : '弯弧 ×' + c.arcs,
      )
    row('menu-travel', '赐福传送', 'grace', '', g.destinations.length > 0, g.destinations.length + ' 处')
  } else if (g.menu === 'travel') {
    title = '赐福传送'
    tip = '传送会恢复物资、重生普通敌人，并将目的地设为复苏点。'
    list = travelList(g)
  } else if (g.menu === 'pact') {
    title = '梅琳娜的约定'
    const available = g.floor !== 0 && (graces(g).length >= 3 || g.layer >= 2 || g.floor === 14)
    tip = available
      ? '「如果你愿意，我可以把那些微小的金色碎片，化为陪你前行的力量。」'
      : '在艾雷教堂寻找梅琳娜，或点亮两处野外赐福后，在野外赐福与她交谈。'
    row('accord', '结下约定', 'coin', '解锁卢恩升级', available)
  } else if (g.menu === 'level') {
    title = '提升等级'
    tip = statLine(g) + (g.coins >= c.cost ? '　·　升级后余 ' + (g.coins-c.cost) + ' 卢恩' : '　·　还差 ' + (c.cost-g.coins) + ' 卢恩')
    for (const k of Object.keys(attributes) as Attribute[]) {
      const [name, note, mark] = attributes[k]
      row(
        'level-' + k,
        name + ' ＋' + c[k],
        mark,
        note,
        c[k] < 6 && g.coins >= c.cost,
        c[k] < 6 ? token(0) + ' ' + c.cost : '已满级',
      )
    }
    list += `<p>生命 ${g.hp} / ${g.max}　·　专注 ${Math.round(g.focus)} / ${g.maxFocus}</p>`
  } else if (g.menu === 'bottles') {
    title = '圣杯瓶' + (c.strength ? ' ＋' + c.strength : '')
    tip = '红露滴恢复 ' + (3 + c.strength) + ' 格生命　·　蓝露滴恢复 ' + (54 + c.strength * 15) + ' 专注'
    list += `<div class="allot"><b>${token(2)} 红露滴 ×${g.allotment}</b><b>${token(3)} 蓝露滴 ×${c.total - g.allotment}</b></div>`
    row('more-red', '匀给红露滴', 'heart', '', g.allotment < c.total, '＋1')
    row('more-blue', '匀给蓝露滴', 'diamond', '', g.allotment > 0, '＋1')
    row(
      'add-flask',
      '增加使用次数',
      'seed',
      '黄金种子 · 在小黄金树下拾取',
      !!c.seedCost && c.seeds >= c.seedCost,
      c.seedCost ? c.seeds + ' / ' + c.seedCost : '已满',
    )
    row(
      'add-tear',
      '提升回复量',
      'tear',
      '圣杯露滴 · 在教堂中拾取',
      c.strength < 2 && c.tears > 0,
      c.strength === 2 ? '已满' : c.tears + ' / 1',
    )
  } else if (g.menu === 'ashes') {
    title = '战灰　·　' + titleOf(g.weapon)
    tip = configurable(g.weapon)
      ? '每把武器只能使用一种战技。更换不消耗战灰，可随时在赐福还原自带战技。'
      : '当前武器的战技固定。获得的战灰保留在行囊里，换用适合的武器即可装配。'
    list = ashList(g)
  } else if (g.menu === 'charms') {
    title = '护符皮袋　' + c.charms.length + ' / ' + g.slots
    tip =
      (g.slots === 1 ? '击败玛尔基特可增加一栏。' : '已获得额外装备栏。') + '栏位满时先卸下旧护符。搭配建议见行囊中的流派手记。'
    for (const k of pouchOrder(g)) {
      if (!ownsCharm(g, k) && charms[k][3] < 0) continue
      const [name, note, , floor] = charms[k],
        have = ownsCharm(g, k),
        worn = c.charms.includes(k)
      const hint = !have ? stageLabel(floor) + '　' + g.rooms[floor].name
        : k === 'dancer' && worn ? note + '。当前总攻击 +' + (dancerBonus(g, g.weapon) * 100).toFixed(1) + '%'
        : k === 'roar' && currentAsh(g.weapon) !== 'roar' ? note + '。当前未装配战吼'
        : note
      row(
        'wear-' + k,
        have ? name : name + ' · 未获得',
        k,
        hint,
        have && (worn || c.charms.length < g.slots),
        worn ? '卸下' : !have ? '—' : c.charms.length < g.slots ? '装备' : '已满',
      )
    }
  } else if (g.menu === 'rune') {
    title = '葛瑞克的大卢恩'
    const ok = g.towerLit || c.inherited
    tip = ok
      ? '装备后消耗一枚卢恩弯弧激活。生命 ＋2、专注 ＋15、负重上限 ＋3、攻击 ＋9%。死亡或卸下后恩惠消退。'
      : '击败葛瑞克，登上宁姆格福神授塔，在塔顶修复大卢恩。'
    row(
      'equip',
      c.equipped ? '卸下大卢恩' : '装备大卢恩',
      ok ? 'rune' : 'faded',
      '',
      ok,
      ok ? (c.equipped ? '已装备' : '已修复') : '未修复',
    )
    row(
      'arc',
      '使用卢恩弯弧',
      'arc',
      '',
      c.equipped && !c.active && c.arcs > 0,
      c.active ? '生效中' : '×' + c.arcs,
    )
  } else if (g.menu === 'time') {
    title = '消磨时间'
    tip = '在赐福旁等候，直至所选时分。'
    sunHours.forEach((hour, i) =>
      row('time-' + i, '等到' + hour, 'sun', '', c.hour !== i, c.hour === i ? '当前' : ''),
    )
  } else if (g.menu === 'legacy') {
    title = '圆桌赐礼'
    tip = '圆桌余辉 ' + g.profile.ash + '　·　首次清除遭遇可得，以下提升跨旅程保留。'
    for (const k of Object.keys(upgrades) as Upgrade[]) {
      const u = upgrades[k],
        cost = costOf(g.profile, k)
      row(
        'train-' + k,
        u.name + ' ＋' + g.profile[k],
        u.icon,
        u.info,
        !!cost && cost <= g.profile.ash,
        cost ? '余辉 ' + cost : '已满级',
      )
    }
  } else if (g.menu === 'remembrance') {
    title = '接肢的追忆'
    tip = c.exchanged
      ? '追忆已经化为你的力量。'
      : '持有 ' + c.memories + ' 份，每份仅可兑换一次。王斧会替换当前武器，旧武器留在脚下。'
    const has = g.gear.some((w) => w.relic === 'axe')
    row('exchange', '葛瑞克的王斧', 'axe', has ? '已持有王斧' : '大斧　·　重量 11', c.remembrance && !has)
    row('remember', '化为卢恩', 'coin', '', c.remembrance, '＋60')
  } else if (g.menu === 'next') {
    title = '开启下一段旅程？'
    tip =
      '继承　等级、在手武器及其锻造等级和已装战灰、锻造石、随身卢恩、圣杯瓶、追忆、已修复的大卢恩和圆桌赐礼。<br>重置　房间、赐福、捷径、同伴、其余战灰和护符。地面武器和未取回的卢恩会遗失。'
    row('menu-root', '留下继续探索', 'home')
    row('begin-next', '确认开始新旅程', 'retry', '此操作会覆盖当前旅程', g.canAdvance)
  }
  const exit = root ? 'back' : 'menu-root'
  const exitLabel = root ? (hall ? '离开' : '起身') : '返回'
  return `<section class="panel covenant ${hall ? 'round-table' : ''}"><div class="cov-caption">${emblem(hall ? 'rune' : 'grace')}<span>${hall ? '圆桌厅堂' : sunHours[c.hour] + '　·　赐福'}</span><strong>${token(0)} ${g.coins}</strong></div>
  <h2 aria-live="polite">${title}</h2><div class="divider"><i></i></div>
  <div class="cov-list">${list}</div>
  <footer><p>${tip}</p><button class="option cov-exit" data-do="${exit}">${icon('arrow')}${exitLabel}</button></footer></section>`
}
export function effectPage(g: Run) {
  const v = g.effect
  if (!v) return ''
  return `<aside class="cov-effect" role="status">${emblem(v.icon)}<span><b>${v.name}</b><small>${v.detail}</small></span>${Array.from({ length: 16 }, (_, i) => `<i style="--flight:${((i * 23) % 53) + 10}px;--side:${i % 2 ? 1 : -1};--hop:${((i * 13) % 43) + 21}px;--lag:${(i * 23) % 176}ms"></i>`).join('')}</aside>`
}
