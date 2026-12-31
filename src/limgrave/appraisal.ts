import { artOf, specOf, type Weapon } from './arsenal'
import { titleOf, weaponStats, upgradePlan } from './tempering'
import { weaponIcon, token } from './relic-art'
import type { Run } from './game'
import { icon } from '../dungeon/art'

type Stats = ReturnType<typeof weaponStats>
const number = (n: number, d = 1) => Number(n.toFixed(d))
function attribute(label: string, value: string) {
  return `<div class="ascaling"><span>${label}</span><b>${value}</b></div>`
}
function statRow(single: boolean, label: string, x: number, y: number, reverse = false, d = 1, unit = '') {
  x = number(x, d)
  if (single) return attribute(label, x + unit)
  y = number(y, d)
  const better = (reverse ? -1 : 1) * (y - x)
  const sign = better > 0 ? 'better' : better < 0 ? 'worse' : ''
  const tip = better === 0 ? '相同' : (y > x ? '增加' : '减少') + number(Math.abs(y - x), d) + unit
  return `<div class="arow ${sign}" title="${label} · ${tip}"><span>${label}</span><em>${x}${unit}</em><i>›</i><b>${y}${unit}</b><small>${y === x ? '' : y > x ? '↑' : '↓'}</small></div>`
}
function card(w: Weapon, v: Stats, title: string) {
  const spec = specOf(w)
  const type = v.somber ? '失色' : '普通'
  return `<div class="weapon-name"><em>${weaponIcon(w)}</em><div><small>${title}　·　${v.family}　·　${type}</small><strong>${titleOf(w)}</strong><span>${artOf(w)}${w.kind === 'motor' ? ' · ' + number(v.attack, 2) + ' × 3' : ''}${spec.clip ? '<i class="load-count">' + w.ammo + ' / ' + (w.stock === Infinity ? '∞' : w.stock) + '</i>' : ''}</span></div></div>`
}
export function compare(g: Run, after: Weapon, mode: 'loot' | 'smith' | 'spin' | 'bag') {
  const before = g.weapon
  const single = mode === 'bag'
  const row = statRow.bind(null, single)
  const a = weaponStats(g, before),
    b = single ? a : weaponStats(g, after)
  const label =
    mode === 'smith'
      ? ['当前', '强化后']
      : ['在手', mode === 'spin' ? '机遇结果' : '获得']
  const volley = before.kind === 'motor' || after.kind === 'motor'
  const nextLoad = mode === 'loot' || mode === 'spin' ? g.path.pack(g, after) : g.equip
  const parts = ['魔力', '火焰', '雷电', '神圣'].filter((name) => [a.aspect, b.aspect].includes(name))
  return `<div class="comparison">
  <div class="compare-names">${card(before, a, label[0])}${single ? '' : '<i>➜</i>' + card(after, b, label[1])}</div>
  <div class="stat-pair">
    <div><h4>攻击力 <small>${volley ? '近距 · 三箭全中' : '首击 · 近距离'}</small></h4>
      ${row(volley ? '一次轻击' : '总攻击', a.volley, b.volley, false, 2)}
      ${row(volley ? '单次物理' : '物理', a.physical, b.physical, false, 2)}
      ${parts.map((name) => row(name, a.aspect === name ? a.special : 0, b.aspect === name ? b.special : 0, false, 2)).join('')}
      ${row(volley ? '单次削韧' : '削韧', a.poise, b.poise, false, 2)}
      ${row('致命一击', a.crit, b.crit, false, 0, '%')}
      ${row('有效距离', a.reach, b.reach, false, 2)}
      ${single ? attribute('力气 / 灵巧', a.str + ' / ' + a.dex) : `<div class="ascaling"><span>力气 / 灵巧</span><em>${a.str} / ${a.dex}</em><i>›</i><b>${b.str} / ${b.dex}</b></div>`}
    </div>
    <div><h4>操控 <small>消耗越低越好</small></h4>
      ${row('首击周期', a.interval, b.interval, true, 2, 's')}
      ${row('精力消耗', a.cost, b.cost, true, 0)}
      ${row('战技专注', a.skill, b.skill, true, 0)}
      ${row('防御强度', a.guard, b.guard, false, 0)}
      ${row('重量', a.mass, b.mass, true)}
      ${single ? attribute('负重', g.equip.mass + ' / ' + g.equip.max + ' · ' + g.equip.name) : `<div class="ascaling"><span>负重</span><em>${g.equip.mass} · ${g.equip.name}</em><i>›</i><b>${nextLoad.mass} · ${nextLoad.name}</b></div>`}
      ${attribute('攻击类型', b.form)}
    </div>
  </div></div>`
}
export function workshop(g: Run) {
  const w = g.weapon,
    plan = upgradePlan(g, w)
  const after = plan.cap ? w : { ...w, level: w.level + 1 }
  const help = plan.cap
    ? '这件武器已经达到强化上限。'
    : plan.short
      ? plan.trade
        ? '可向修古补购缺少的锻造石。'
        : plan.ancient
          ? '古龙岩需击败王庭的首领获得。'
          : '继续深入地牢，解锁更高等级的锻造石。'
      : g.coins < plan.price
        ? '卢恩不足，可在战斗中收集。'
        : '材料齐备，可强化在手武器。'
  return `${compare(g, after, 'smith')}
    <div class="smith-price">${plan.cap ? '强化上限' : `<span class="${plan.short ? 'missing' : ''}">${icon('diamond')} ${plan.name}　${plan.owned} / ${plan.amount}</span>`}
    <span class="${!plan.cap && g.coins < plan.price ? 'missing' : ''}">${token(0)} 卢恩　${g.coins}${plan.cap ? '' : ' / ' + plan.price}</span></div>
    <p>${help}　${plan.somber ? '特殊' : '普通'}武器上限 +${plan.max}</p>
    <div class="smith-acts">${plan.trade && plan.short ? `<button class="option" data-do="stone" ${g.coins < plan.buy ? 'disabled' : ''}>补购 ×${plan.short}　−${plan.buy} 卢恩</button>` : ''}
    <button class="option" data-do="improve" ${plan.ok ? '' : 'disabled'}>${plan.cap ? '已满级' : '强化至 +' + after.level + '　−' + plan.price + ' 卢恩'}</button>
    <button class="option" data-do="back">离开</button></div>`
}
