import * as T from 'three'
import atlas from './reliquary/armory.png'
import journey from './reliquary/pilgrimage.png'
import type { Weapon } from './arsenal'
import { armoryIcon } from './armory-icon'
import { fangIcon } from './fang'
import type { Charm } from './covenant'
import type { Ash } from './ashes'
// Sprite names describe the artwork. The same plate can serve the pouch,
// a weapon trait, or a slot reel independently.
const sigilOrder = [
  'bolt', 'blades', 'brazier', 'boot',
  'ruby', 'quiver', 'kite', 'crescent',
  'buckler', 'pendant', 'scale', 'horn',
] as const
type Sigil = (typeof sigilOrder)[number]
export function sigil(k: Sigil, label: string) {
  const i = sigilOrder.indexOf(k)
  return (
    '<i class="oath-sigil" role="img" aria-label="' +
    label +
    '" title="' +
    label +
    '" style="background-position:' +
    ((i % 4) * 100) / 3 +
    '% ' +
    (i >> 2) * 50 +
    '%"></i>'
  )
}
const charmSymbols: Partial<Record<Charm, Sigil>> = {
  tree: 'scale', amber: 'pendant', curved: 'buckler', dagger: 'blades',
  ritual: 'crescent', feather: 'brazier', dancer: 'boot', arsenal: 'scale', crest: 'pendant',
  crimson: 'ruby', cerulean: 'pendant', greatshield: 'kite', scarab: 'scale',
  turtle: 'buckler', bloodKnife: 'ruby', blueKnife: 'pendant', hatchet: 'crescent',
  hammerSeal: 'kite', wing: 'boot', roar: 'horn', twin: 'blades',
}
export const charmSymbol = (k: Charm, name: string) => sigil(charmSymbols[k] ?? 'pendant', name)
// Each ash has a distinct engraving on a weathered slate. Even when a
// matching charm is offered beside it the two silhouettes stay different.
const ashMarks: Record<Ash, [string, string, string]> = {
  bloody: [
    '#f04a40',
    'M7 44Q25 12 55 13Q33 21 17 45l-1-5zM20 46Q28 31 47 23L32 35l-2 7-2-3zM45 31l-6 12 1 4 5 3 5-3 1-4z',
    'M13 38Q27 19 50 14Q29 21 13 38M45 36l-4 8 2 3zM26 38l8-6-3 4z',
  ],
  unsheathe: [
    '#a0c5dc',
    'M11 42Q23 27 55 22Q24 34 20 49l-3-5zM15 24l28 13 4-6 3 2-8 15-3-2 2-5-24-12z',
    'M17 38Q31 28 51 23L26 34zM17 26l28 12-2 2z',
  ],
  quickstep: [
    '#96c3ba',
    'M13 31l23-9-6-6 25 2-14 21 1-9-20 9 3-6zM10 47l23-10-5 7z',
    'M18 30l20-9-4-3 17 1-15 6zM28 32l14-5-16 7z',
  ],
  stomp: [
    '#9ed0dd',
    'M36 12l10 3-6 14 3 6-2 3H20l3-5 8-4zM25 33Q-6 42 35 44Q9 41 25 33M43 32Q68 41 30 50Q55 39 43 32',
    'M36 14l4 1-7 15-9 4 7-6zM17 41l9 2-6 1zM45 42l6-5-3 6z',
  ],
  stormBlade: [
    '#8ab1d5',
    'M13 51l8-11-6-5 2-2 7 3 21-22-7 17-10 9 4 7-2 1-6-5zM12 32Q13 12 39 16Q20 18 12 32M47 25Q50 41 33 50Q56 43 47 25',
    'M23 38l19-18-16 20zM16 22l10-5-8 6z',
  ],
  sacred: [
    '#f7bb46',
    'M28 33l4-25 4 25 16 4-17 3-3 13-3-13-17-3zM16 16l8 10-1 5zM48 16l-8 10 1 5z',
    'M32 14l1 21 12 2-12 1-1 10-1-10-12-1 12-2z',
  ],
  roar: [
    '#f69758',
    'M17 38l12-9 3-10 5 25-8-7-8 7zM36 21Q46 31 40 40Q53 29 36 21M37 13Q54 26 45 45Q63 24 37 13M13 35l8-10 2 5z',
    'M19 38l11-8 2-4-2 8zM41 18l8 6-5-6z',
  ],
  pierce: [
    '#a5bfcb',
    'M7 38l29-11-5-5 27 2-20 16 2-8-31 9zM27 13l-4 8 2 6-4-2v-5zM30 39l10 6-9-1-6-5z',
    'M12 37l30-10-6-3 18 1z',
  ],
  gravity: [
    '#b995ec',
    'M31 34Q19 18 41 13Q20 10 23 26Q14 14 11 35Q15 22 31 34M32 30Q44 45 51 30Q58 49 38 40Q45 49 24 52Q42 44 32 30M40 18l4 10 6-9zM15 42l7 4 1-8z',
    'M27 32l5-5 5 5-5 5zM15 39l4 4-4-1z',
  ],
  stormCaller: [
    '#9bd7dd',
    'M12 37Q16 15 40 12Q19 20 26 31l-7-3zM45 15Q63 40 30 48Q48 37 39 29l7 2zM12 41Q27 43 31 27l5 8Q23 58 12 41',
    'M14 33l7-12-4 10zM48 21l4 9-4 7zM19 45l10-4-6 5z',
  ],
  assault: [
    '#92c5e0',
    'M17 9l24 24 2-8 7 24-23-7 8-3zM10 21Q24 45 40 48Q10 46 10 21M34 14Q50 17 52 36Q46 20 34 14',
    'M21 16l25 27-14-13zM14 35l9 7-6-3z',
  ],
  wild: [
    '#e6ae7d',
    'M16 10l19 17 10-14-5 16 11 13-14-7-9 16 2-17-13-7 9-2zM13 18Q6 42 25 49Q13 36 13 18M47 17l4 16 3-5z',
    'M27 23l14 11-8-3zM32 42l1-9 4 2z',
  ],
}
export function ashSymbol(k: Ash, name: string) {
  const [color, motif, edge] = ashMarks[k]
  return `<svg class="ash-mark" viewBox="0 0 64 64" shape-rendering="crispEdges" role="img" aria-label="${name}">
    <path fill="#15101a" d="M8 16l9-8 9 1 9-5 14 5 7 7 3 21-3 5 1 6-9 8-17 5-18-6-7-11-2-14z"/>
    <path fill="#564b4b" d="M8 19l10-9 11 1 6-5 13 5 6 6 3 20-4 6 2 4-7 7-16 4-18-5-6-10-2-13z"/>
    <path fill="#a68d69" d="M7 28l2-10 9-8 10 1 7-5 13 5 5 5-15-5-17 4L10 33l1 11zM13 48l14 5 6 5-18-6zM50 48l5-9-4 12-9 3z"/>
    <path fill="#363440" d="M10 24l9-10 17-5 14 7 5 19-6 13-14 6-17-4-8-12z"/>
    <path fill="#211f27" d="M8 32l7-13 11-4 14-3 9 10 4 16-7 11-16 4-13-7-3-9z"/>
    <path fill="#e1ca96" d="M9 21l11-11-3 7zm18-9 8-6 7 3-7-1zM11 42l6 10-4-1z"/>
    <path fill="${color}" stroke="#160f19" stroke-width="1.6" paint-order="stroke" d="${motif}"/>
    <path fill="#fff4d9" d="${edge}"/>
  </svg>`
}
const newer = (id: number) => id < 4 || id >= 12
const cell = (id: number) => (id >= 12 ? id - 8 : id)

export function token(id: number) {
  const label = ['卢恩', '黄金种子', '红露滴圣杯瓶', '蓝露滴圣杯瓶'][id]
  return (
    '<i class="relic-token' +
    (newer(id) ? ' relic-current' : '') +
    '" ' +
    (label ? 'role="img" aria-label="' + label + '" title="' + label + '"' : 'aria-hidden="true"') +
    ' style="--sprite-x:' +
    ((cell(id) % 4) * 100) / 3 +
    '%;--sprite-y:' +
    Math.floor(cell(id) / 4) * 50 +
    '%"></i>'
  )
}
export function weaponIcon(item: Pick<Weapon, 'kind' | 'relic'>) {
  if (item.relic === 'fang') return fangIcon
  return armoryIcon(item)
}
const plates = [atlas, journey].map((src) => {
  const img = new Image()
  img.src = src
  return img
})
export const armoryReady = Promise.all(plates.map((img) => img.decode()))
const planes = new Map<number, T.MeshBasicMaterial>()
const quad = new T.PlaneGeometry()
export function treasure(id: number) {
  let paint = planes.get(id)
  if (!paint) {
    const stamp = document.createElement('canvas')
    stamp.width = stamp.height = 112
    const sheet = plates[Number(newer(id))]
    const w = sheet.naturalWidth / 4,
      h = sheet.naturalHeight / 3
    stamp
      .getContext('2d')!
      .drawImage(sheet, w * (cell(id) % 4), h * Math.floor(cell(id) / 4), w, h, 0, 0, 112, 112)
    const texture = new T.CanvasTexture(stamp)
    texture.colorSpace = T.SRGBColorSpace
    texture.minFilter = T.LinearMipmapLinearFilter
    texture.magFilter = T.NearestFilter
    paint = new T.MeshBasicMaterial({ map: texture, alphaTest: 0.33, side: T.DoubleSide })
    planes.set(id, paint)
  }
  return new T.Mesh(quad, paint)
}
