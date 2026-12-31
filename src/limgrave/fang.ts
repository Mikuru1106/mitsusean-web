// Weapon-local coordinates. The grip stays centred on both wrist sockets.
// Use the same metal and leather surfaces for the inventory and world mesh.
type V = [number, number]
type Shape = [V[], number, number, boolean?, number?, number?]
const charcoal = 0x201b28
const iron = 0x514047
const umber = 0x786050
const pewter = 0xafa399
const glint = 0xeee5d2

export const fangForm: Shape[] = []

// Distance, cutting edge and spine. The sweep changes direction twice;
// the wide shoulder comes before the long, tapering point.
const sections = [
  [9, -2.5, 2.6],
  [14, -4.4, 2.65],
  [19, -4.7, 2.6],
  [25, -3.9, 3.4],
  [31, -2.8, 4.5],
  [35, -2.3, 4.8],
  [39, -2.3, 4.6],
  [44, -2.8, 3.9],
  [50, -3.8, 3.5],
  [54, -4.2, 3.7],
  [58, -4.1, 4.9],
  [62, -3.2, 6.7],
  [66, -1.4, 8.6],
  [70, 1.1, 10.5],
  [75, 5.3, 12.8],
  [81, 11, 15.8],
  [87, 17, 19],
  [91, 21, 21.22],
]
function line(fraction: number): V[] {
  return sections.map(([z, low, high]) => [z, low + (high - low) * fraction])
}
function facet(lo: number, hi: number, x: number, color: number, solid = false) {
  fangForm.push([[...line(lo), ...line(hi).reverse()], x, color, solid, 0x897767, 0xb5a89c])
}
facet(0, 1, 1.75, charcoal, true)
facet(0.105, 0.89, 1.82, iron)
facet(0.15, 0.44, 1.88, 0x907c70)
facet(0.105, 0.263, 1.94, glint)
facet(0.46, 0.55, 2, 0x392e38)
facet(0.66, 0.89, 2.06, umber)
facet(0.826, 0.90, 2.12, pewter)
fangForm.push(
  [[[51, 1.2], [56, 1.6], [62, 3.5], [70, 8.5], [63, 5.1], [57, 2.5]], 2.2, 0xc3a681],
  [[[12, 1.1], [20, 1.6], [26, 2.3], [20, 0.2]], 2.2, 0xa7a5af],
  [[[63, -0.8], [70, 2.7], [81, 11.9], [74, 6.85], [69, 3.2]], 2.21, 0xfff4df],
)
// Ink-blue bound grip, capped in aged steel. Only the guard projects
// outside the grip, leaving a clear gap for the support hand.
fangForm.push(
  [[[-18, -3.3], [-10, -2.7], [10, -2.8], [11, 2.9], [-11, 2.7], [-18, 1.7]], 2.28, charcoal, true, iron, charcoal],
  [[[-16, -1.4], [9, -1.5], [9, 1.9], [-10, 1.75], [-16, 1.3]], 2.39, 0x38374a],
  [[[-15, 0.55], [9, 0.7], [9, 1.76], [-10, 1.65]], 2.48, 0x747485],
)
for (let z = -13; z < 5; z += 4) {
  fangForm.push([[[z, 1.6], [z + 2.8, -1.95], [z + 1.45, -1.95], [z - 0.5, 0.7]], 2.6, 0x222131])
}
fangForm.push(
  [[[-20, -2.3], [-18, -3.6], [-14, -2.7], [-15, 2.6], [-19, 2.1]], 2.8, charcoal, true, pewter, iron],
  [[[-19, -1.7], [-15.6, -2.36], [-15.7, 1.7], [-19, 1.1]], 2.9, 0x987d65],
  [[[-19, 0.4], [-15.7, -0.35], [-15.7, 1.7], [-19, 1.1]], 3, glint],
  [[[5, -2.5], [8, -2.9], [10, 2.85], [6, 2.4]], 2.79, umber, true, pewter, iron],
  [[[8, -0.6], [6, 1.65], [9, 1.98]], 2.9, glint],
  [[[5, -3.5], [6, -5.9], [8.7, -6.2], [11, -4.1], [11.6, 0.8], [13, 3.3],
    [16, 5.2], [12, 5.3], [9.2, 4], [8, 1.5], [8, -3]], 3, charcoal, true, pewter, iron],
  [[[6, -4.2], [8.5, -5], [10, -3.35], [10.6, 1.7], [13.3, 4.4], [10.8, 3.8],
    [9.1, 2.1], [9, -2.8]], 3.15, 0x897468],
  [[[6.6, -4.25], [8, -4.8], [10, -3.2], [9, -3.65]], 3.22, pewter],
  [[[9.3, 2.2], [11, 4], [13, 4.4], [10, 2]], 3.22, glint],
)

// Diagonal presentation gives the point enough room at small HUD sizes.
const layers = fangForm.map(([vs, , tone]) =>
  '<polygon fill="#' + tone.toString(16).padStart(6, '0') + '" points="' +
  vs.map(([z, y]) => z + ',' + y.toFixed(2)).join(' ') + '"/>',
).join('')
export const fangIcon = '<svg class="relic-token" style="background:none" viewBox="0 0 92 92" ' +
  'shape-rendering="crispEdges" role="img" aria-label="猎犬长牙">' +
  '<g transform="translate(19 76) rotate(-35) scale(1 -1)">' + layers + '</g></svg>'
