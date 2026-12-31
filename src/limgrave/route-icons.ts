import type { Room } from './routes'

export const keyIcon = '<svg width="1.42em" height="1.42em" style="vertical-align:middle" viewBox="0 0 22 22" aria-hidden="true"><path fill="#b3c1d1" stroke="#19192b" d="M1 20l1-5L12 5l1-4 7 1 1 7-4 1L7 20zm13-15 3 3 1-3z" fill-rule="evenodd"/><path fill="#fff4d0" d="M2 19L13 6l1 1L5 18z"/><path stroke="#d8ae65" stroke-width="2" d="M7 8l7 7"/></svg>'
const badges = {
  vault: ['#f7dda2', 'M1 6L4 3H12L15 6V14H1ZM1 8H15M7 7H9V10H7Z'],
  gaol: ['#cfadff', 'M8 1L14 4V12L8 15L2 12V4ZM6 5V11M10 5V11'],
  merchant: ['#85e2ce', 'M2 7L4 2H12L14 7ZM3 7V14H13V7M6 14V10H9V14'],
  boss: ['#ff9385', 'M2 2L7 7M14 2L9 7M3 5L11 13M5 3L13 11M13 5L5 13M11 3L3 11M10 14L14 10M2 10L6 14'],
} as const

export const markOf = (r: Room) => r.special ?? (r.role === 'boss' ? 'boss' : undefined)
export function mapMark(room: Room, x: number, y: number, scale: number) {
  const type = markOf(room)
  if (!type) return ''
  return `<g transform="translate(${x} ${y}) scale(${scale}) translate(-8 -8)">${paths(type)}</g>`
}
function paths(type: keyof typeof badges) {
  const [color, path] = badges[type]
  return `<path d="${path}" stroke="#171324" fill="#171324" stroke-width="4"/><path d="${path}" stroke="${color}" stroke-width="1.85" fill="none"/>`
}
export function badge(type: keyof typeof badges) {
  return `<svg aria-hidden="true" width="1.25em" height="1.25em" style="vertical-align:-0.22em;margin-right:0.23em" viewBox="-2 -2 20 20">${paths(type)}</svg>`
}
