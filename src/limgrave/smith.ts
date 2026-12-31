// Equipment is held in the articulated right hand. A single, double-sided
// mesh per weapon: silhouette, chamfers and ornament share the same grip
// coordinates in both renderers. Local z follows the blade; +y is its spine.
import * as T from 'three'
import type { Relic } from './arsenal.ts'
import { fangForm } from './fang.ts'
type Vertex = [number, number]
const ink = 0x241b31,
  edge = 0x52384a,
  ebony = 0x3b2c41,
  copper = 0x94532e,
  old = 0xbd7937,
  gold = 0xe6ab58,
  white = 0xfff5da,
  steel = 0x797894,
  blue = 0x524e70,
  silver = 0xb8b6c0
export const reach: Record<Relic, number> = {
  spear: 2.32,
  halberd: 2.18,
  claymore: 1.87,
  reduvia: 1.02,
  rapier: 1.89,
  fang: 1.82,
  mercy: 1.19,
  claws: 0.96,
  axe: 1.68,
}
export function smith(type: Relic | 'katana') {
  const positions: number[] = [],
    colors: number[] = [],
    c = new T.Color()
  let cx = 0
  function point(x: number, v: Vertex, color: number) {
    c.setHex(color)
    positions.push((x + cx) * 0.02, v[1] * 0.02, v[0] * 0.02)
    colors.push(c.r, c.g, c.b)
  }
  // The bevels are painted as planar facets, without grid seams.
  function plate(
    shape: Vertex[],
    width: number,
    face: number,
    sides = false,
    spine = gold,
    underside = edge,
  ) {
    const tris = T.ShapeUtils.triangulateShape(
      shape.map(([z, y]) => new T.Vector2(z, y)),
      [],
    )
    for (const sign of [-1, 1])
      for (const tri of tris) for (const i of tri) point(width * sign, shape[i], face)
    if (sides)
      for (let i = 0; i < shape.length; i++) {
        const a = shape[i],
          b = shape[(i + 1) % shape.length]
        const color = a[0] > b[0] ? spine : underside
        point(width, a, color)
        point(width, b, color)
        point(-width, b, color)
        point(-width, b, color)
        point(-width, a, color)
        point(width, a, color)
      }
  }
  function strip(
    z: number,
    until: number,
    half: number,
    w: number,
    color: number,
    center = 0,
    solid = false,
    spine = gold,
  ) {
    plate(
      [
        [z, center - half],
        [until, center - half],
        [until, center + half],
        [z, center + half],
      ],
      w,
      color,
      solid,
      spine,
    )
  }
  function gem(z: number, y: number, rad: number, w: number, tint: number) {
    plate(
      [
        [z - rad, y],
        [z, y - rad],
        [z + rad, y],
        [z, y + rad],
      ],
      w,
      ink,
      true,
    )
    plate(
      [
        [z - rad * 0.83, y],
        [z, y - rad * 0.81],
        [z + rad * 0.83, y],
        [z, y + rad * 0.81],
      ],
      w + 0.12,
      tint,
    )
    plate(
      [
        [z - rad * 0.39, y],
        [z, y + rad * 0.61],
        [z + rad * 0.53, y],
      ],
      w + 0.24,
      white,
    )
  }
  function twig(z: number, y: number, x: number, h: number, w: number, color: number, r = 0.7) {
    plate(
      [
        [z, y - r],
        [x, h - r * 0.18],
        [x, h + r * 0.53],
        [z, y + r],
      ],
      w,
      color,
    )
  }
  // Coordinates are in 1/50 world units, measured from the right palm.
  // One continuous edge keeps the point readable through foreshortening.
  const graphite = 0x353042,
    bronze = 0x795033,
    brass = 0xbc8d50,
    ivory = 0xffe9b5
  const trim = (p: Vertex[], width: number, mid: number, rim: number, inner = 0.79) => {
    plate(p, width, ink, true, rim, graphite)
    const z = p.reduce((v, x) => v + x[0], 0) / p.length,
      y = p.reduce((v, x) => v + x[1], 0) / p.length
    plate(
      p.map(([a, b]) => [z + (a - z) * inner, y + (b - y) * inner]),
      width + 0.075,
      mid,
    )
  }
  const oval = (z: number, y: number, r: number, h: number): Vertex[] =>
    Array.from({ length: 12 }, (_, i) => [
      z + r * Math.cos((i * Math.PI) / 6),
      y + h * Math.sin((i * Math.PI) / 6),
    ])
  type Station = [number, number, number]
  function ribbon(stations: Station[], w: number, colors: number[], lit = white, under = blue) {
    // Face bands run the length of the outline without crosswise seams.
    const along = (f: number): Vertex[] => stations.map(([z, y, r]) => [z, y + r * f])
    const band = (a: number, b: number, x: number, c: number, solid = false) =>
      plate([...along(a), ...along(b).reverse()], x, c, solid, lit, under)
    band(-1, 1, w, ink, true)
    band(-0.8, 0.82, w + 0.06, colors[0])
    band(-0.56, 0.12, w + 0.11, colors[1])
    band(0.12, 0.82, w + 0.15, colors[2])
    band(0.44, 0.82, w + 0.19, colors[3])
  }
  const steelBlade = [graphite, steel, silver, white]
  const steelTrim = [ink, graphite, steel, silver]
  const gilt = [0x51332c, bronze, brass, ivory]
  const vein = [0x410f24, 0x811b30, 0xb43940, 0xf38e75]
  const pole = type === 'halberd' || type === 'axe' || type === 'spear'
  const plain = type === 'mercy' || type === 'spear' || type === 'claymore'
  const guard =
    type === 'axe'
      ? 60
      : type === 'spear'
        ? 91
        : type === 'halberd'
          ? 79
          : type === 'claymore'
            ? 14
            : type === 'mercy'
              ? 8
              : 11
  const bottom =
    type === 'claymore' ? -20 : pole ? -23 : type === 'katana' ? -16 : type === 'rapier' ? -13 : -10
  const radius = type === 'axe' ? 3.5 : type === 'halberd' ? 2.72 : type === 'spear' ? 1.85 : 2.25
  if (type !== 'fang' && type !== 'claws') {
    const core =
      type === 'spear' ? 0x553536 : plain ? graphite : type === 'reduvia' ? 0x471f29 : pole ? bronze : ebony
    strip(bottom, guard, radius, radius, ink, 0, true, core)
    strip(bottom + 0.5, guard, radius * 0.8, radius + 0.08, core)
    strip(bottom + 1, guard, 0.34, radius + 0.14, pole ? 0xa1714c : 0x926259, radius * 0.51)
    const wrap =
      type === 'katana' ? 0xd2ab86 : plain ? 0x766e78 : pole ? brass : type === 'reduvia' ? 0x913637 : copper
    for (let z = bottom + 1; z < (pole ? 12 : guard - 1); z += 4) {
      if (type === 'spear') continue
      twig(z, -radius * 0.78, z + 2.8, radius * 0.78, radius + 0.18, wrap, 0.95)
      if (type === 'katana') twig(z, radius * 0.78, z + 2.8, -radius * 0.78, radius + 0.21, wrap, 0.95)
    }
    for (const z of [
      bottom + 1,
      guard - 1,
      ...(type === 'claymore' ? [-6] : type === 'axe' || type === 'halberd' ? [16, 42] : []),
    ]) {
      strip(
        z - 1,
        z + 1,
        radius + 0.68,
        radius + 0.26,
        plain ? steel : bronze,
        0,
        true,
        plain ? silver : brass,
      )
      strip(z - 0.7, z + 0.7, 0.5, radius + 0.32, plain ? silver : ivory, radius - 0.24)
    }
    if (type !== 'katana' && type !== 'spear' && type !== 'reduvia')
      trim(oval(bottom, 0, 3.72, plain ? 3.42 : 4.1), 3.25, plain ? steel : bronze, plain ? silver : brass)
    if (type === 'rapier') gem(bottom, 0, 2.4, 3.4, 0x961f37)
  }
  if (type === 'fang') {
    for (const surface of fangForm) plate(...surface)
  } else if (type === 'katana') {
    ribbon(
      [
        [12, 0, 2.39],
        [31, 0.08, 2.3],
        [53, 0.87, 2.11],
        [70, 2.54, 1.98],
        [81, 4.21, 1.87],
        [86, 5.56, 1.22],
        [89, 7.31, 0.06],
      ],
      1.22,
      [0x313040, 0x647187, 0xc6c6c3, white],
      0xeee8df,
    )
    trim(oval(11, 0, 1.98, 6.02), 3.84, 0x4e3932, bronze)
    strip(12.6, 15.74, 2.48, 1.95, brass, 0, true, ivory)
    twig(17, 1.66, 55, 2.29, 1.51, white, 0.55)
  } else if (type === 'spear') {
    ribbon(
      [
        [-29, 0, 0.12],
        [-23, 0, 2.38],
        [-18, 0, 2.1],
      ],
      2.14,
      steelTrim,
    )
    strip(88, 96, 2.42, 2.12, graphite, 0, true, silver)
    strip(88, 96, 0.57, 2.24, silver, 0.8)
    ribbon(
      [
        [94, 0, 1.8],
        [97, 0, 3.38],
        [102, 0, 2.95],
        [116, 0, 0.08],
      ],
      1.74,
      steelBlade,
    )
  } else if (type === 'halberd') {
    // The primary bit bridges to the socket at two points. The negative
    // space between them and the separate rear pick remain fully open.
    ribbon(
      [
        [66, 0, 3.76],
        [77, 0, 4.52],
        [86, 0, 3.1],
        [92, 0, 4.08],
        [100, 0.1, 2.44],
        [109, 0.1, 0.04],
      ],
      2.65,
      gilt,
      brass,
    )
    for (const side of [-1, 1]) {
      const at = (p: Vertex[]): Vertex[] => p.map(([z, y]) => [z, side * y])
      trim(
        at([
          [66, 1],
          [70, 7],
          [80, 9],
          [86, 4],
          [88, 1],
          [80, 3],
        ]),
        2.99,
        bronze,
        brass,
      )
      twig(70, side * 3, 81, side * 8, 3.15, brass, 1)
    }
    trim(
      [
        [68, 6],
        [64, 12],
        [57, 15],
        [67, 16],
        [74, 13],
        [75, 8],
      ],
      2.33,
      bronze,
      brass,
    )
    trim(
      [
        [81, 6],
        [82, 12],
        [90, 17],
        [87, 10],
        [87, 5],
      ],
      2.25,
      old,
      brass,
    )
    ribbon(
      [
        [55, 19, 0.1],
        [62, 18, 3.1],
        [70, 17.5, 5.93],
        [77, 18.3, 5.55],
        [85, 18.1, 3.22],
        [94, 15, 0.08],
      ],
      2.47,
      gilt,
      ivory,
      bronze,
    )
    trim(
      [
        [69, -4],
        [79, -6],
        [84, -11],
        [81, -15],
        [74, -19],
        [66, -21],
        [75, -15],
        [75, -12],
        [68, -10],
        [64, -12],
      ],
      2.36,
      bronze,
      brass,
      0.88,
    )
    twig(81, -12, 69, -20, 2.81, ivory, 1.05)
    for (let z = 63; z < 94; z += 5) twig(z, 2.91, z + 3.54, -2.48, 3.32, brass, 1.27)
    trim(oval(76, 0, 6.3, 5.1), 3.65, bronze, brass)
    twig(71, 0, 81, 0, 3.83, ivory, 1.49)
  } else if (type === 'axe') {
    for (const side of [-1, 1]) {
      const at = (p: Vertex[]): Vertex[] => p.map(([z, y]) => [z + (side < 0 && y > 11 ? -2 : 0), side * y])
      const rim: Vertex[] = [
        [39, 25],
        [45, 27],
        [52, 28],
        [54, 25],
        [57, 29],
        [69, 29],
        [74, 27],
        [74, 24],
        [78, 26],
        [85, 21],
        [89, 16],
      ]
      plate(
        at([...rim, [77, 17], [72, 11], [76, 5], [71, 0], [56, 0], [53, 7], [58, 12], [54, 16], [44, 18]]),
        4.6,
        ink,
        true,
        silver,
        graphite,
      )
      plate(at([...rim, [80, 18], [69, 20], [56, 21], [44, 21]]), 4.72, steel)
      plate(
        at([
          ...rim,
          ...rim
            .slice()
            .reverse()
            .map(([z, y]): Vertex => [z, y - 1.45]),
        ]),
        4.78,
        0xe4dec9,
      )
      plate(
        at([
          [43, 23],
          [55, 24],
          [57, 22],
          [63, 24],
          [74, 22],
          [82, 19],
          [73, 15],
          [69, 10],
          [73, 5],
          [55, 4],
          [60, 11],
          [55, 17],
          [46, 19],
        ]),
        4.85,
        0x654336,
      )
      for (const [z, y, a, b] of [
        [48, 20, 59, 18],
        [59, 18, 64, 11],
        [64, 11, 74, 18],
        [74, 18, 64, 21],
        [57, 11, 62, 16],
      ])
        twig(z, side * y, a, b * side, 5.11, brass, 1.52)
    }
    trim(
      [
        [71, -6],
        [77, -9],
        [80, -6],
        [84, -6],
        [84, 6],
        [80, 6],
        [77, 9],
        [71, 6],
      ],
      5.31,
      bronze,
      brass,
    )
    strip(76, 78, 8.7, 5.54, brass, 0, true, ivory)
    trim(
      [
        [74, 0],
        [70, 10],
        [59, 10],
        [49, 0],
        [59, -10],
        [70, -10],
      ],
      5.77,
      brass,
      brass,
    )
    plate(
      [
        [71, 0],
        [68, 7],
        [59, 7],
        [52, 0],
        [59, -7],
        [68, -7],
      ],
      5.94,
      0x492e2e,
    )
    for (const s of [-1, 1]) {
      plate(
        [
          [69, 6 * s],
          [65, 2 * s],
          [67, 0],
          [55, 0],
          [60, 5 * s],
          [63, 4 * s],
        ],
        6.11,
        brass,
      )
      twig(65, 5 * s, 62, 1 * s, 6.26, ivory, 1.28)
      twig(62, 3 * s, 60, 1 * s, 6.35, ink, 1.1)
    }
    gem(59, 0, 2.39, 6.39, bronze)
  } else if (type === 'claws') {
    trim(
      [
        [-8, -3],
        [-4, -6],
        [7, -5],
        [10, 0],
        [7, 5],
        [-4, 6],
        [-8, 3],
      ],
      4,
      0x54414a,
      steel,
    )
    for (const s of [-1, 0, 1]) {
      cx = s * 4.5
      const root = 3 * s
      ribbon(
        [
          [2, root, 2.15],
          [10, root + 1, 2.43],
          [23, root * 1.49 + 2, 2.31],
          [34 - s * s, root * 1.9 + 1.8, 2.13],
          [41 - s * s * 3, root * 2 + 0.26, 1.88],
          [45 - s * s * 4, root * 2 - 2.26, 1.1],
          [48 - s * s * 5, root * 2 - 7.6, 0.04],
        ],
        1.32,
        steelBlade,
      )
    }
    cx = 0
    strip(-5, -3, 5.7, 4.56, steel, 0, true, silver)
  } else if (type === 'reduvia') {
    ribbon(
      [
        [6, 0, 3],
        [15, 1, 6],
        [24, 3, 6.23],
        [34, 3, 5.27],
        [42, 1, 3.97],
        [48, -3, 2.36],
        [51, -10, 0.06],
      ],
      2.2,
      vein,
      0xc85445,
      0x631832,
    )
    for (const [z, y, l] of [
      [14, -2, 10],
      [23, 0, 8],
      [31, -0.4, 6.5],
      [39, -1, 5],
      [45, -2, 3.4],
    ]) {
      plate(
        [
          [z, y],
          [z - l * 0.31, y - l * 0.35],
          [z - l * 0.88, y - l],
          [z, y - l * 0.77],
          [z + 5, y - 1.83],
        ],
        2.32,
        0x56132a,
        true,
        0xb53938,
        0x421028,
      )
      twig(z + 2, y - 2, z - l * 0.68, y - l * 0.91, 2.62, 0xd45447, 1.3)
    }
    ribbon(
      [
        [-14, 5, 0.1],
        [-10, 10, 1.27],
        [-5, 12, 1.8],
        [4, 11, 2.3],
        [11, 8, 2.9],
        [18, 3, 0.7],
      ],
      2.56,
      vein,
      0x9c3340,
    )
    trim(
      [
        [-15, 5],
        [-11, -3],
        [-8, -2],
        [-7, 3],
        [-10, 9],
      ],
      2.68,
      0x651c32,
      0x983947,
    )
    twig(6, -2, 15, 8, 2.95, 0xf48268, 1.5)
  } else if (type === 'rapier') {
    ribbon(
      [
        [11, 0, 3.64],
        [18, 0, 3.29],
        [28, 0, 1.96],
        [70, 0, 1.34],
        [94, 0, 0.06],
      ],
      1.21,
      steelBlade,
    )
    for (const s of [-1, 1]) {
      const at = (p: Vertex[]): Vertex[] => p.map(([z, y]) => [z, s * y])
      trim(
        at([
          [8, 1],
          [7, 8],
          [10, 13],
          [10, 16],
          [8, 18],
          [14, 17],
          [15, 13],
          [12, 9],
          [13, 2],
        ]),
        3.03,
        brass,
        ivory,
      )
      trim(
        at([
          [10, 6],
          [4, 9],
          [0, 8],
          [-1, 5],
          [2, 4],
          [2, 6],
          [5, 6],
          [10, 2],
        ]),
        2.66,
        bronze,
        brass,
        0.91,
      )
      twig(9, s * 4, 12, s * 15, 3.21, ivory, 1.35)
      twig(11, s * 10, 21, s * 2, 3.25, brass, 1.84)
      twig(13, s * 2, 23, s * 1, 2.96, ivory, 1.2)
    }
    trim(oval(11, 0, 4.65, 5.13), 3.46, brass, ivory)
    gem(11, 0, 3.87, 3.7, 0xc71c32)
  } else {
    const great = type === 'claymore'
    ribbon(
      great
        ? [
            [14, 0, 4.8],
            [23, 0, 4.71],
            [72, 0, 4.06],
            [84, 0, 3.63],
            [94, 0, 0.06],
          ]
        : [
            [8, 0, 3.17],
            [14, 0, 2.93],
            [28, 0, 2.1],
            [59, 0, 0.04],
          ],
      great ? 2.09 : 1.47,
      steelBlade,
    )
    if (great) {
      strip(14, 22, 3.98, 2.31, graphite, 0, true, steel)
      twig(22, 0, 80, 0, 2.49, graphite, 1.11)
    }
    const width = great ? 14 : 7.28
    strip(guard - 1.64, guard + 1.64, width, 3.1, ink, 0, true, silver)
    strip(guard - 0.9, guard + 1.05, width, 3.25, steel)
    for (const s of [-1, 1]) trim(oval(guard, s * width, 2.1, 1.63), 3.31, silver, steel)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeBoundingSphere()
  return new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
}
