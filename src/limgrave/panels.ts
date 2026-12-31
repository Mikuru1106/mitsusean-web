import { compare, workshop } from './appraisal'
import { titleOf, upgradePlan, weaponStats } from './tempering'
import { conversation } from './tale'
import { catalogue, goods, type Good } from './merchant'
import { frame, sheetDecoded } from './turnaround'
import './merchant.css'
import { icon, type Icon } from '../dungeon/art'
import { symbols, traits, specOf, artOf, weaponFeatures, skillDescription, type Weapon, type Trait } from './arsenal'
import { emblem, gracePage, statLine, travelList, pouchOrder } from './grace-page'
import { charms, ownsCharm } from './covenant'
import { ashes, compatible, currentAsh, nativeAsh, configurable } from './ashes'
import { builds } from './builds'
import { choiceWeapon, describeChoice } from './offerings'
import { drumPosition, reelStops, slotDuration, type Run } from './game'
import { sigil, token, weaponIcon, ashSymbol, charmSymbol } from './relic-art'
import { completed, currentStage, stages, stageLabel, stageOf } from './frontier'
import { atlas, goal } from './hud'
import { badge } from './route-icons'

// Art and mechanics stay separate. Replays still save the original symbols.
const reelToken = (value: Icon) =>
  value === 'heart'
    ? sigil('ruby', '红露石')
    : value === 'bolt'
      ? sigil('bolt', '黄金雷矢')
      : value === 'diamond'
        ? sigil('pendant', '蓝宝石')
        : sigil('scale', '金鳞')
const pad = (n: number) => String(n).padStart(2, '0')
export const clock = (s: number) => pad(Math.floor(s / 60)) + ':' + pad(Math.floor(s % 60))
export function access(key: string, label: string, symbol: Icon) {
  return `<button data-do="${key}" class="round" aria-label="${label}" title="${label}">${icon(symbol)}</button>`
}
export function btn(key: string, label: string, symbol: Icon) {
  return `<button class="choice" data-do="${key}"><span>${icon(symbol)}<strong>${label}</strong><i></i></span></button>`
}
const divider = '<div class="divider"><i></i></div>'
export function panel(title: string, body: string, closable = true, cls = '') {
  return `<section class="panel ${cls}">${closable ? access('back', '返回', 'close') : ''}<h2>${title}</h2>${divider}${body}</section>`
}
function mods(items: Trait[]) {
  return items
    .map(
      (k) =>
        `<li class="${['fang', 'burden', 'fracture'].includes(k) ? 'curse' : ''}"><b>${traits[k][0]}</b><span>${traits[k][1]}</span></li>`,
    )
    .join('')
}
function skillInfo(w: Weapon) {
  return `<span class="equipment-note">固有　</span>${weaponFeatures(w)}<br><span class="equipment-note">战技　${artOf(w)}　</span>${skillDescription(w)}`
}
function item(w: Weapon, active = false) {
  const spec = specOf(w)
  return `<div class="item ${active ? 'carried' : ''}"><em>${weaponIcon(w)}</em><div>
    <strong>${titleOf(w)}</strong>${spec.clip ? `<small>${w.ammo} / ${w.stock === Infinity ? '∞' : w.stock}</small>` : ''}
    <p>${skillInfo(w)}</p></div></div>${w.traits.length ? `<ul class="traits">${mods(w.traits)}</ul>` : ''}`
}
export function buildsPage(g: Run) {
  // Match by weapon and active skill, including a native skill with no ash installed.
  const recipes = builds.map(b => {
    const w = choiceWeapon(b.weapon)
    const held = w.kind === g.weapon.kind && w.relic === g.weapon.relic
    const innate = b.ash === 'default' || nativeAsh(w) === b.ash
    const skill = b.ash === 'default' ? artOf(w) : ashes[b.ash].name
    const installed = held && artOf(g.weapon) === skill
    const available = innate || b.ash !== 'default' && g.path.ashes.includes(b.ash)
    const component = (name: string, active: boolean, owned: boolean) =>
      `<span class="${active ? 'worn' : owned ? 'stored' : 'missing'}">${active ? '◆' : owned ? '◇' : '·'} ${name}</span>`
    const worn = b.charms.filter(k => g.path.charms.includes(k)).length
    const inBag = b.charms.filter(k => ownsCharm(g, k)).length
    const complete = installed && worn === b.charms.length
    const status = complete ? '已成型' : installed ? '战技就绪' : held ? '当前武器' : ''
    const rank = Number(held) * 20 + Number(installed) * 10 + worn * 3 + inBag + Number(available)
    const card = `<article class="${complete ? 'complete' : held ? 'in-hand' : ''}">
      <header>${weaponIcon(w)}<strong>${b.name}</strong><small>${status}</small></header>
      <div>${component(specOf(w).name, held, false)}${component(skill + (innate ? '（自带）' : ''), installed, held && available || !innate && available)}</div>
      <div>${b.charms.map(k => component(charms[k][0], g.path.charms.includes(k), ownsCharm(g,k))).join('')}</div>
      <p>${b.tip}</p></article>`
    return { rank, card }
  }).sort((a, b) => b.rank - a.rank)
  return panel('宁姆格福　·　流派手记',
    `<p>◆ 已装备　◇ 可在赐福装配　· 尚缺<br>先选一枚护符，击败玛尔基特后再戴第二枚。搭配本身不额外加成。</p>
    <div class="build-grid">${recipes.map(b => b.card).join('')}</div>${btn('back','返回行囊','arrow')}`,
    true, 'wide builds-guide')
}
export function chartPage(g: Run) {
  return panel(
    '交界地 · 探索足迹',
    `<div class="fullmap">${atlas(g, true)}</div><p>${stageLabel(g.floor)}　${g.room.name}　·　本层已探索 ${g.rooms.filter((r) => r.seen && stageOf(r.id) === g.layer).length} / ${g.rooms.filter((r) => !r.dormant && stageOf(r.id) === g.layer).length} 间</p>` +
      (g.specialLayout ? `<p>${badge('vault')}宝库　${badge('merchant')}商人　${badge('gaol')}监牢　${badge('boss')}首领</p>` : '') +
      btn('back', '收起地图', 'arrow'),
    true,
    'chart',
  )
}
export function mapPage(g: Run) {
  const current = currentStage(g)
  const plan = upgradePlan(g, g.weapon)
  const armsSummary = plan.cap ? '在手武器已满级' : plan.name + '　' + plan.owned + ' / ' + plan.amount
  const route = stages
    .map(
      (s, i) =>
        '<span title="' +
        s.boss +
        '" class="' +
        (completed(g, i) ? 'done' : i === current ? 'next' : '') +
        '">1-' +
        (i + 1) +
        (completed(g, i) ? ' ✓' : '') +
        '</span>',
    )
    .join('')
  const goalText = current === -1 ? '已击败五位守关者' : stages[current].boss + '　·　' + stages[current].zone
  return panel(
    '行囊与地图',
    `<div class="inventory">
    <section><div class="stage-list">${route}</div><p class="route-next">${goalText}</p><button class="fullmap" title="展开地图 · G" data-do="chart">${atlas(g, true, true)}</button>
    <p class="currentgoal">${goal(g)}</p>
    <p>点图放大　·　白点为你　·　拾为武器<br>复苏点　${g.rooms[g.checkpoint].name}${g.grave ? '<br>失落的卢恩 ×' + g.grave.coins + '　' + g.rooms[g.grave.floor].name : ''}</p>
    <p>本局用时 ${clock(g.elapsed)}　·　击败 ${g.kills}　·　地图种子 ${g.seed}</p><h4>赐福传送</h4>${travelList(g)}</section>
    <section><p>${statLine(g)}<br>力气 +${g.profile.might + g.path.force}　·　灵巧 +${g.profile.stride}　·　复苏 ${g.deaths}</p>
    <p class="badges">${[
      g.specialLayout ? '石剑钥匙 ×' + g.path.keys : null,
      ...g.path.charms.map((k) => charms[k][0]),
      g.path.remembrance ? '接肢的追忆 ×' + g.path.memories : null,
      g.path.active ? '大卢恩的恩惠' : null,
      g.path.arcs ? '卢恩弯弧 ×' + g.path.arcs : null,
      g.nail ? '玛尔基特的囚具' : null,
      g.recruited ? '涅斐丽' : null,
      g.shortcut ? '升降梯已通' : null,
      g.melina ? '梅琳娜的约定' : null,
      g.redHood ? '灵火余温' : null,
      g.sorcery ? '辉石剑诀' : null,
      g.rooms[6].cleared ? '护符皮袋' : null,
      g.towerLit || g.path.inherited
        ? '葛瑞克的大卢恩 · 已修复'
        : g.victorious
          ? '葛瑞克的大卢恩 · 待修复'
          : null,
    ]
      .filter(Boolean)
      .map((b) => `<span>${b}</span>`)
      .join('')}</p>
    <div class="bag-pouch"><span>${token(0)} 卢恩 ${g.coins}</span><span>${stoneIcon(plan.somber)}${armsSummary}</span></div>
    <p class="bag-amounts">黄金种子 ${g.path.seeds}　·　圣杯露滴 ${g.path.tears}　·　圆桌余辉 ${g.profile.ash}</p>
    ${g.path.equipped && !g.path.active && g.path.arcs && !g.hot && !g.rite && !g.inVictory ? opt('use-arc', '使用卢恩弯弧') : ''}
    <div class="bag-links"><button class="inspect-arms option" data-do="stats">武器属性</button>
    <button class="inspect-arms option" data-do="builds">流派手记</button></div>
    ${item(g.weapon, true)}
    <h4>战灰　${configurable(g.weapon) ? '在赐福更换' : '当前战技固定'}</h4>
    <ul class="traits">${g.path.ashes.map(k =>
      `<li><b>${ashSymbol(k,ashes[k].name)}${ashes[k].name}</b><span>${currentAsh(g.weapon) === k ? '已装配' : compatible(g.weapon,k) ? '可装配' : '武器不符'}</span></li>`
    ).join('') || '<li>击败精锐后可选择战灰</li>'}</ul>
    <h4>护符皮袋　${g.path.charms.length} / ${g.slots}</h4>
    <ul class="traits">${pouchOrder(g).filter(k => ownsCharm(g, k)).map(k =>
      `<li><b>${g.path.charms.includes(k) ? '◆ ' : '◇ '}${charms[k][0]}</b><span>${charms[k][1]}</span></li>`
    ).join('') || '<li>在宝库、商人或封印监牢寻找护符</li>'}</ul>
    ${g.weapon.traits.includes('spark') ? `<p>雷纹　${g.weapon.strikes % 9} / 9</p>` : ''}
    </section>
    </div>${btn('back', '继续探索', 'play')}`,
    true,
    'wide ledger',
  )
}
export function smithPage(g: Run) {
  return panel('铁匠修古　·　强化武器', workshop(g), true, 'workbench smith-page')
}
export function equipmentPage(g: Run, fromHud = false) {
  return panel(
    '装备属性',
    compare(g, g.weapon, 'bag') +
      `<p>${skillInfo(g.weapon)}</p>` +
      (g.weapon.traits.length ? `<ul class="traits">${mods(g.weapon.traits)}</ul>` : '') +
      '<p>面板已计入装备词条、角色属性和护符。<br>蓄力、反击、连击和射程衰减会改变实际伤害。</p>' +
      btn('back', fromHud ? '继续探索' : '返回行囊', 'arrow'),
    true,
    'workbench',
  )
}
export function pickupPage(g: Run) {
  const w = g.selected!.item
  const risk = !w.sealed
  const reward = g.selected!.reward && g.room.chest && !g.room.chest.blessed
  return panel(
    reward ? '宝箱　·　战利品' : '拾取武器',
    `${compare(g, w, 'loot')}
    <p class="etching">${skillInfo(w)}</p>
    ${w.traits.length ? `<ul class="traits">${mods(w.traits)}</ul>` : ''}
    <div class="replace"><span>只能携带一把武器，换下的 <b>${titleOf(g.weapon)}</b> 会留在原地。</span></div>
    <div class="choice-bar">
    <button class="option" data-do="take">${sigil('kite', '稳妥拾取')}<strong>${risk ? '稳妥拾取' : '换回武器'}</strong></button>
    ${risk ? `<button class="option lucky" data-do="chance">${sigil('scale', '机遇拾取')}<strong>机遇拾取</strong></button>` : ''}
    <button class="option" data-do="${reward ? 'keep' : 'back'}"><strong>${reward ? '只选奖励' : '留在地上'}</strong></button>
    </div>`,
    true,
    'workbench spoils',
  )
}
function reel(i: number) {
  return `<div class="reel"><div class="strip">${Array.from({ length: 2 }, () => symbols.map((_, j) => reelToken(symbols[(j + i) % 4])).join('')).join('')}</div></div>`
}
export function fortune(g: Run) {
  const spec = specOf(g.selected!.item)
  const example = spec.stock && spec.stock !== Infinity ? '无限备弹' : '攻速提升'
  return panel(
    '机遇拾取',
    `<div class="chance-name">${weaponIcon(g.selected!.item)} ${spec.name}</div>
    <div class="machine">
      <div class="bulbs"></div><div class="reels">${reel(0)}${reel(1)}${reel(2)}</div>
      <button class="lever" data-do="pull" aria-label="向下拖动拉杆或点击"><i></i></button><div class="bulbs"></div>
    </div>
    <div id="roll-result" aria-live="polite"><p>三个相同图案，必得三条祝福。<br>可能获得${example}，或以生命换取吸血。<br>下拉红色拉杆或点击按钮，结果将绑定武器。</p>${btn('pull', '拉下摇杆', 'star')}</div>`,
    true,
    'fortune',
  )
}
export function bindLever(lever: HTMLButtonElement, tick: () => void) {
  let id = -1,
    y = 0,
    x = 0,
    distance = 1,
    moved = false,
    ready = false
  const rod = lever.firstElementChild as HTMLElement
  const reset = () => {
    id = -1
    lever.classList.remove('dragging', 'ready')
    rod.removeAttribute('style')
  }
  lever.onpointerdown = (e) => {
    if (id !== -1 || e.button !== 0) return
    id = e.pointerId
    y = e.clientY
    x = e.clientX
    distance = Math.max(40, lever.getBoundingClientRect().height * 1.38)
    moved = ready = false
    lever.classList.add('dragging')
    lever.setPointerCapture(id)
  }
  lever.onpointermove = (e) => {
    if (e.pointerId !== id) return
    moved ||= Math.hypot(e.clientX - x, e.clientY - y) > 6
    if (!moved) return
    const progress = Math.min(1, Math.max(0, (e.clientY - y) / distance))
    const dx = 0.72 + 0.77 * Math.sin(progress * Math.PI)
    const dy = 4.08 - 7.4 * progress
    rod.style.height = Math.hypot(dx, dy) + 'em'
    rod.style.transform = `rotate(${Math.atan2(dx, dy)}rad)`
    const now = progress >= 0.55
    if (!ready && now) tick()
    ready = now
    lever.classList.toggle('ready', ready)
  }
  lever.onpointerup = (e) => {
    if (e.pointerId !== id) return
    const engage = ready && moved
    if (engage) {
      id = -1
      lever.click()
    } else reset()
  }
  lever.onlostpointercapture = (e) => {
    if (e.pointerId === id) reset()
  }
  // A short downward tug springs back without spending the one draw.
  lever.onclick = (e) => {
    if (moved && e.detail) e.stopPropagation()
  }
}
export function startReels() {
  const machine = document.querySelector<HTMLElement>('.machine')!
  const lever = machine.querySelector<HTMLButtonElement>('.lever')!
  const pulled = lever.classList.contains('ready')
  lever.disabled = true
  lever.classList.remove('dragging', 'ready')
  const rod = lever.firstElementChild as HTMLElement
  if (pulled) rod.removeAttribute('style')
  else rod.classList.add('pull')
  machine.classList.add('running')
  document.querySelector('.fortune .round')?.remove()
  const result = document.getElementById('roll-result')!
  result.innerHTML = '<p class="spinning">命运轮转中…</p>'
}
export function turnReels(g: Run) {
  const t = g.spinTime,
    outcome = g.outcome!
  document.querySelectorAll<HTMLElement>('.reel').forEach((el, i) => {
    if (el.classList.contains('landed')) return
    const end = reelStops[i]
    if (t >= end) {
      el.classList.add('landed')
      el.innerHTML = reelToken(outcome.reels[i])
      if (i === 1 && outcome.reels[0] === outcome.reels[1]) {
        document.querySelector('.machine')!.classList.add('match')
        document.querySelector('.spinning')!.textContent = '双星相映…'
      }
      return
    }
    const offset = drumPosition(i, t, outcome) % symbols.length
    const strip = el.firstElementChild as HTMLElement
    strip.style.transform = 'translateY(' + -offset * 12.5 + '%)'
  })
  if (t >= slotDuration) {
    const result = document.getElementById('roll-result')!
    if (result.classList.contains('done')) return
    result.classList.add('done')
    const w = { ...g.selected!.item, traits: outcome.mods }
    if (w.traits.includes('infinite')) w.stock = Infinity
    result.closest('.fortune')?.classList.add('settled')
    result.innerHTML = `<strong>${outcome.triple ? '三连星！ 全部祝福' : outcome.pair ? '双星相映' : '星盘落定'}</strong>
      <ul class="traits">${mods(outcome.mods)}</ul>${compare(g, w, 'spin')}${btn('take', '收下武器', 'diamond')}`
    result.querySelector('.choice')?.classList.add('active')
    const machine = document.querySelector('.machine')!
    machine.classList.remove('running', 'match')
    if (outcome.triple) {
      machine.classList.add('triple')
      const sparks = document.createElement('div')
      sparks.className = 'jackpot'
      sparks.ariaHidden = 'true'
      for (let n = 0; n < 30; n++) {
        const bit = document.createElement('i')
        const angle = (n * Math.PI * 2) / 30
        const r = 0.72 + ((n * 17) % 11) / 32
        bit.style.setProperty('--x', Math.cos(angle) * r * 15 + 'em')
        bit.style.setProperty('--y', Math.sin(angle) * r * 9 + 'em')
        bit.style.animationDelay = (n % 5) * 0.038 + 's'
        sparks.append(bit)
      }
      machine.append(sparks)
    }
  }
}
// A shared, faceted ore silhouette for the pouch, merchant and vault.
function stoneIcon(somber = false) {
  const [dark, edge, rock, light, shine] = somber
    ? ['#242132', '#454661', '#787d9a', '#b6cae8', '#fff9ec']
    : ['#342428', '#68452c', '#99774c', '#d1ae74', '#fff1b6']
  return '<svg class="smith-ore" width="100%" height="100%" viewBox="0 0 32 32" shape-rendering="crispEdges" role="img" aria-label="' + (somber ? '失色锻造石' : '锻造石') + '">' +
    '<path fill="' + dark + '" d="M2 20 7 9l9-5 4 2 4-1 5 5-1 6 2 4-6 7-10 2-10-4Z"/>' +
    '<path fill="' + edge + '" d="m3 20 5-10 8-5 4 2 4-1 4 4-2 7 3 3-6 6-10 2-8-4Z"/>' +
    '<path fill="' + rock + '" d="m3 20 5-10 8-5 4 2 4-1 4 4-6 4-3-1-5 6-7 4ZM14 26l6-9 4-1 4 4-5 5Z"/>' +
    '<path fill="' + light + '" d="m4 19 4-9 8-5 2 2-7 5-1 5ZM16 14l4-7 4-1 2 3-6 2ZM14 26l6-9 4-1 1 2-5 2Z"/>' +
    '<path fill="' + shine + '" d="m6 16 2-6 6-3-4 5ZM19 10l2-3 3-1-1 2ZM17 22l3-5 2 1ZM12 15h2v2h-2zm13 6h1v2h-1z"/>' +
    '<path fill="' + edge + '" d="m11 21 4-10v5l3-2-4 5ZM22 22l2-3 2 1Z"/></svg>'
}
function vaultChoice(g: Run) {
  const box = g.cache!
  const weapon = box.cacheWeapon!, seal = box.seal, stone = box.stone!
  const stats = weaponStats(g, weapon)
  const plan = upgradePlan(g, g.weapon)
  const have = g.pouch.regular[stone.tier - 1]
  const canForge = !plan.cap && !plan.somber && plan.tier === stone.tier && plan.short > 0 && plan.short <= stone.amount
  const cards = [
    ['武器', weaponIcon(weapon), titleOf(weapon),
      stats.family + '　·　' + artOf(weapon) + '<br>攻击 ' + stats.attack.toFixed(1) + '　削韧 ' + stats.poise.toFixed(1), '取出后可机遇拾取'],
    seal
      ? ['护符', charmSymbol(seal, charms[seal][0]), charms[seal][0],
        charms[seal][1], g.path.charms.length < g.slots ? '拾取后自动装备' : '收入皮袋，在赐福装备']
      : ['材料', stoneIcon(true), '失色锻造石【' + stone.tier + '】',
        '数量 × 1<br>用于特殊武器强化', '本区护符均已持有或预留'],
    ['材料', stoneIcon(), '锻造石【' + stone.tier + '】',
      '数量 × ' + stone.amount + '<br>持有 ' + have + ' → ' + (have + stone.amount), canForge ? '凑齐下次强化所需材料'
        : plan.somber ? '在手武器需要失色锻造石'
        : !plan.cap && plan.tier === stone.tier && !plan.short ? '现有材料已够强化一次' : '用于普通武器强化'],
  ]
  return panel('封印宝库',
    '<p>从箱中取走一件宝物。关闭可稍后回来选择。</p><div class="cards">' +
    cards.map(([type, image, name, info, note], i) =>
      `<button class="gift" data-do="gift${i}"><span class="reward-type">${type}</span><em>${image}</em><strong>${name}</strong><small>${info}</small><span class="reward-note">${note}</span><kbd>${i + 1}</kbd></button>`
    ).join('') + '</div><details class="vault-comparison"><summary><span class="reward-key">Q　</span>比较武器　' + titleOf(g.weapon) + ' → ' + titleOf(weapon) + '</summary>' + compare(g, weapon, 'loot') + '</details>',
    true, 'wide rewards vault-choice')
}
export function choose(g: Run) {
  if (g.cache) return vaultChoice(g)
  const inspections: string[] = []
  const cards = g.choices.map((choice, i) => {
    const { name, info, synergy, note } = describeChoice(g, choice)
    const type = choice.kind === 'weapon' ? '武器' : choice.kind === 'charm' ? '护符'
      : choice.kind === 'ash' ? '战灰' : choice.id === 'arc' ? '道具' : '材料'
    let image: string
    if (choice.kind === 'weapon') {
      const w = choiceWeapon(choice.id)
      image = weaponIcon(w)
      const shortcut = inspections.length ? '' : '<span class="reward-key">Q　</span>'
      inspections.push(`<details class="vault-comparison"><summary>${shortcut}比较武器　${titleOf(g.weapon)} → ${titleOf(w)}</summary>${compare(g, w, 'loot')}</details>`)
    } else if (choice.kind === 'stone') {
      image = choice.id === 'arc' ? emblem('arc') : stoneIcon(choice.id === 'somber')
    } else image = choice.kind === 'ash' ? ashSymbol(choice.id, name) : charmSymbol(choice.id, name)
    return `<button class="gift" data-do="gift${i}" data-category="${choice.kind}">
      <span class="reward-type">${type}</span><em>${image}</em><strong>${name}</strong>
      <small>${info}</small>${synergy ? '<b class="synergy">' + synergy + '</b>' : ''}
      <span class="reward-note">${note}</span><kbd>${i + 1}</kbd></button>`
  }).join('')
  const worn = g.path.charms.map(k => charms[k][0]).join('、') || '未佩戴'
  return panel(
    g.specialLayout ? '精锐已败　·　装备三选一' : '选择一件装备',
    `<p>${g.eliteLoot ? '<span class="elite-loot">已入手　' + g.eliteLoot + '</span>' : ''}
    <span class="carried-gear">${weaponIcon(g.weapon)} ${titleOf(g.weapon)} · ${artOf(g.weapon)}</span>
    <span class="worn-charms">护符 ${g.path.charms.length}/${g.slots}　${worn}</span></p>
    <div class="cards">${cards}</div>${inspections.join('')}
    <div class="balance">${token(0)} ${g.coins}<button data-do="refresh" ${!g.canReroll ? 'disabled' : ''}>${icon('retry')} <span class="reward-key">R　</span>重抽　−${g.rerollCost}</button></div>`,
    false,
    'wide rewards elite-choice',
  )
}
export const forgePage = gracePage

const opt = (key: string, text: string, available = true) =>
  `<button class="option line" data-do="${key}" ${available ? '' : 'disabled'}>${text}</button>`
let traderPortrait = ''
function traderHeading() {
  // Cache a small crop of the actual camp portrait, even in the offline build.
  const { source } = frame(25, 0)
  if (!traderPortrait && sheetDecoded(source)) {
    const c = document.createElement('canvas')
    c.width = c.height = 56
    const ctx = c.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, 108, 84, 810, 810, 0, 0, 56, 56)
    traderPortrait = `<img class="trader-portrait" alt="" src="${c.toDataURL()}">`
  }
  return traderPortrait + '流浪商人'
}
function merchantPage(g: Run) {
  const { names, weapon, regular, somber, price, status, charm } = catalogue(g)
  const description = {
    key: '解除宝箱房的封印　·　持有 ' + g.path.keys + ' 把',
    regular: '强化普通武器　·　持有 ' + g.pouch.regular[regular - 1] + ' 块',
    somber: '强化特殊武器　·　持有 ' + g.pouch.somber[somber - 1] + ' 块',
    weapon: '战技　' + artOf(weapon) + (status('weapon') ? '' : '　·　查看对比'),
    charm: charm ? charms[charm][1] : '本轮已收集所有商人护符',
  }
  const glyph = (k: Good) => {
    if (k === 'weapon') return weaponIcon(weapon)
    if (k === 'charm') return icon(charm ? charms[charm][2] : 'star')
    if (k !== 'key') return stoneIcon(k === 'somber')
    return '<svg aria-hidden="true" viewBox="0 0 32 32" stroke-linejoin="round" stroke="currentColor" stroke-width="1.5" fill="none"><path d="M3 29l2-7L18 9l5 5-13 13zM17 5l10 10M21 7l5-5 4 4-5 5M6 26l12-12"/></svg>'
  }
  const money = `<div class="trade-funds"><span>随身卢恩</span><b>${token(0)} ${g.coins}</b></div>`
  const k = g.inspectGood
  if (k) {
    const swap = k === 'weapon'
    const detail = swap
      ? compare(g, weapon, 'loot') + `<p class="etching">${skillInfo(weapon)}</p><p>购买后立即装备，${titleOf(g.weapon)}会留在营火前。</p>`
      : `<div class="trade-lot"><em class="trade-icon trade-${k}">${glyph(k)}</em><b>${names[k]}</b><p>${description[k]}</p>
        ${k === 'charm' ? '<p>' + (g.path.charms.length < g.slots ? '购买后自动装备' : '护符栏已满，购买后可在赐福更换') + '</p>' : ''}</div>`
    const afford = g.coins >= price[k]
    return panel(
      traderHeading() + '　·　' + (swap ? '武器' : k === 'charm' ? '护符' : '道具'),
      `${detail}${money}<div class="trade-actions">
      <button class="option" data-do="buy-${k}" ${afford && !status(k) ? '' : 'disabled'}>${afford ? swap ? '购买并装备' : '确认购买' : '卢恩不足'}　${token(0)} ${price[k]}　${afford ? '余 ' + (g.coins-price[k]) : '差 ' + (price[k]-g.coins)}</button>
      <button class="option" data-do="stock">返回货架</button></div>`,
      true,
      'workbench caravan',
    )
  }
  return panel(
    traderHeading(),
    `${money}<div class="trade-list">${goods.map(k => {
      const state = status(k)
      return `<button class="option" data-do="offer-${k}" ${state ? 'disabled' : ''}>
        <em class="trade-icon trade-${k}">${glyph(k)}</em><span><strong>${names[k]}</strong><small>${description[k]}</small></span>
        <b class="${!state && g.coins < price[k] ? 'short' : ''}">${state || token(0) + ' ' + price[k]}</b></button>`
    }).join('')}</div>
    <p role="status">${g.effect ? (g.effect.icon === 'coin' ? '已购入 ' : '') + g.effect.name + '　·　' + g.effect.detail : '选择货品查看详情　·　每种限购一次'}</p>
    <button class="option trade-leave" data-do="back">离开</button>`,
    true,
    'workbench caravan shelves',
  )
}

export function campPage(g: Run) {
  const leave = btn('back', '离开', 'arrow')
  if (g.phase === 'talk') {
    const c = conversation(g)
    return panel(
      c.name,
      `<p class="speech">「${c.line}」</p><div class="storybox">${icon('diamond')}<span>${c.note}</span></div>${btn('listen', c.button, 'arrow')}`,
      true,
      'supply dialogue',
    )
  }
  if (g.phase === 'shop') return merchantPage(g)
  if (g.phase === 'ally')
    return panel(
      '战士 · 涅斐丽',
      `<p>「我来这里，是为了斩断葛瑞克接在身上的那些手。王庭里，算我一个。」</p>
   <div class="storybox">${icon('star')}<span>同行契约<br><small>到深处小房间，在雾门右侧触碰金色召唤记号。若战死，挑战前可重新召唤。</small></span></div>
   ${btn('join', '邀请她参战', 'sword')}${leave}`,
      true,
      'supply',
    )
  return gracePage(g)
}
