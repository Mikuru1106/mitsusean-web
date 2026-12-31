import * as T from 'three'
import sheetURL from '../dungeon/maid-sheet.png'
import diagonalURL from './diagonal.png'

export const pitch = Math.atan2(13, 14)
export const axis = new T.Vector3(0, Math.sin(pitch), Math.cos(pitch))
export const up = new T.Vector3(0, Math.cos(pitch), -Math.sin(pitch))
export const pixels = 64
export const unit = 1 / pixels
const cols = 144,
  rows = 176,
  cell = 4.5
const centers = [352, 985, 1631, 516, 1271]
const sheet = new Image()
sheet.src = sheetURL
const slant = new Image()
slant.src = diagonalURL
export const heroReady = Promise.all([sheet.decode(), slant.decode()])

// Hand traced boundaries of the articulated parts, in original sheet coordinates.
// The curved head, ears, clothing and tail each have their own continuous surface.
// Vertex colour is constant within a run of pixels. No individual cube borders.
type Polygon = number[][]
const earA = [
  [64, 198],
  [68, 119],
  [179, 53],
  [262, 63],
  [278, 119],
  [239, 128],
  [221, 188],
  [215, 227],
  [188, 266],
  [160, 283],
  [127, 279],
  [95, 255],
]
const earB = [
  [413, 83],
  [473, 40],
  [601, 102],
  [641, 193],
  [589, 252],
  [564, 278],
  [531, 280],
  [500, 264],
  [476, 223],
  [459, 154],
  [445, 126],
  [421, 130],
]
const ears: Polygon[][] = [
  [earA, earB],
  [
    [
      [843, 207],
      [864, 162],
      [915, 117],
      [923, 70],
      [984, 67],
      [1008, 140],
      [1014, 233],
      [993, 284],
      [969, 311],
      [925, 313],
      [886, 282],
      [846, 256],
    ],
    [],
  ],
  [earB.map(([x, y]) => [3265 - (x + 1280), y]), earB.map(([x, y]) => [x + 1280, y])],
  [
    [
      [303, 223],
      [340, 118],
      [447, 72],
      [499, 105],
      [493, 158],
      [469, 156],
      [488, 224],
      [482, 281],
      [457, 327],
      [430, 344],
      [384, 339],
      [344, 312],
      [308, 264],
    ],
    [
      [569, 125],
      [590, 75],
      [711, 116],
      [788, 236],
      [741, 323],
      [717, 308],
      [703, 252],
      [669, 196],
      [620, 154],
    ],
  ],
  [
    [
      [983, 221],
      [1112, 123],
      [1143, 81],
      [1240, 78],
      [1229, 117],
      [1154, 155],
      [1102, 205],
      [1068, 285],
      [1041, 319],
      [996, 264],
    ],
    [
      [1273, 207],
      [1340, 127],
      [1396, 93],
      [1541, 226],
      [1542, 303],
      [1480, 330],
      [1390, 355],
      [1341, 328],
      [1285, 277],
    ],
  ],
]
const tails: Polygon[] = [
  [
    [150, 601],
    [196, 558],
    [208, 617],
    [242, 614],
    [234, 643],
    [243, 653],
    [254, 656],
    [261, 683],
    [177, 694],
  ],
  [
    [805, 587],
    [850, 561],
    [860, 612],
    [889, 607],
    [910, 602],
    [897, 638],
    [883, 659],
    [876, 679],
    [809, 675],
  ],
  [
    [1622, 603],
    [1638, 586],
    [1660, 609],
    [1710, 637],
    [1758, 630],
    [1806, 581],
    [1816, 698],
    [1736, 704],
    [1671, 676],
    [1635, 654],
  ],
  [
    [299, 655],
    [366, 613],
    [373, 660],
    [410, 664],
    [424, 687],
    [402, 699],
    [397, 721],
    [416, 738],
    [407, 769],
    [314, 733],
  ],
  [
    [1053, 648],
    [1143, 624],
    [1149, 657],
    [1189, 672],
    [1223, 647],
    [1248, 641],
    [1238, 685],
    [1216, 717],
    [1190, 741],
    [1123, 771],
    [1084, 732],
  ],
]
const inside = (x: number, y: number, path: Polygon) => {
  let result = false
  for (let i = 0, j = path.length - 1; i < path.length; j = i++) {
    const [a, b] = path[i],
      [c, d] = path[j]
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) result = !result
  }
  return result
}

export const Head = 0,
  Dress = 1,
  Tail = 2,
  FootA = 3,
  FootB = 4,
  EarA = 5,
  EarB = 6,
  Sleeve = 7,
  Cuff = 8,
  Lashes = 9,
  Narrow = 10,
  Wince = 11,
  Smile = 12
const surface = tone()
function tone() {
  const c = document.createElement('canvas')
  c.width = cols
  c.height = rows
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  return ctx
}
const hairRamp = [0x211629, 0x33273d, 0x483d51, 0x605565, 0x796c7d, 0x958396, 0xb9a5bc]
function pigment(r: number, g: number, b: number, y: number) {
  if (y < 338 && b > g && Math.abs(r - b) < 32 && r < 202) {
    const value = 0.23 * r + 0.6 * g + 0.17 * b
    return hairRamp[
      value < 37
        ? 0
        : value < 57
          ? 1
          : value < 78
            ? 2
            : value < 99
              ? 3
              : value < 120
                ? 4
                : value < 148
                  ? 5
                  : 6
    ]
  }
  if (r + g + b < 116) return 0x211528
  return (r << 16) + (g << 8) + b
}
const arms: Polygon[][] = [
  [
    [
      [373, 533],
      [410, 500],
      [487, 562],
      [507, 618],
      [458, 626],
      [424, 589],
      [400, 565],
    ],
    [
      [292, 501],
      [330, 526],
      [301, 574],
      [269, 595],
      [256, 625],
      [199, 623],
      [205, 566],
    ],
  ],
  [
    [
      [953, 517],
      [971, 496],
      [1008, 502],
      [1013, 565],
      [1008, 649],
      [964, 646],
      [951, 586],
    ],
    [],
  ],
  [
    [
      [1689, 504],
      [1784, 566],
      [1788, 625],
      [1737, 627],
      [1670, 559],
    ],
    [
      [1573, 502],
      [1596, 532],
      [1572, 571],
      [1530, 628],
      [1482, 624],
      [1470, 576],
    ],
  ],
  [
    [
      [411, 630],
      [459, 551],
      [496, 548],
      [518, 576],
      [482, 651],
      [449, 689],
      [408, 690],
      [399, 675],
    ],
    [
      [577, 574],
      [607, 555],
      [669, 641],
      [662, 677],
      [616, 667],
    ],
  ],
  [
    [
      [1311, 562],
      [1353, 536],
      [1393, 570],
      [1418, 686],
      [1387, 703],
      [1359, 693],
      [1323, 617],
    ],
    [],
  ],
]
const shoulders = [
  [
    [397, 527],
    [305, 527],
  ],
  [
    [984, 521],
    [984, 521],
  ],
  [
    [1687, 528],
    [1573, 527],
  ],
  [
    [484, 574],
    [588, 577],
  ],
  [
    [1341, 574],
    [1341, 574],
  ],
]
const earPins = [
  [
    [221, 111],
    [474, 111],
  ],
  [
    [944, 114],
    [1044, 115],
  ],
  [
    [1502, 112],
    [1760, 111],
  ],
  [
    [443, 149],
    [650, 165],
  ],
  [
    [1123, 165],
    [1363, 148],
  ],
]
const hind = [
  [239, 644],
  [899, 628],
  [1638, 615],
  [408, 689],
  [1237, 655],
]
const toes = [
  [314, 387],
  [988, 988],
  [1597, 1667],
  [486, 548],
  [1247, 1307],
]

// Each contour follows the original eye, including the swept-out outer lashes.
// These are separate poses, not scales of the face or the original pupils.
const eyes: Polygon[][] = [
  [
    [
      [189, 394],
      [221, 383],
      [236, 370],
      [243, 377],
      [257, 366],
      [280, 359],
      [301, 367],
      [325, 399],
      [317, 439],
      [276, 451],
      [237, 431],
      [224, 410],
    ],
    [
      [379, 403],
      [398, 378],
      [412, 362],
      [444, 358],
      [463, 368],
      [465, 375],
      [480, 369],
      [495, 388],
      [515, 394],
      [482, 409],
      [466, 434],
      [432, 449],
      [385, 444],
    ],
  ],
  [
    [
      [1012, 385],
      [1043, 378],
      [1074, 356],
      [1085, 360],
      [1104, 345],
      [1120, 354],
      [1127, 388],
      [1122, 438],
      [1082, 434],
      [1053, 416],
      [1024, 402],
    ],
  ],
  [],
  [
    [
      [441, 429],
      [476, 419],
      [506, 393],
      [516, 396],
      [531, 388],
      [557, 395],
      [577, 426],
      [574, 477],
      [531, 482],
      [500, 470],
      [482, 448],
    ],
    [
      [623, 434],
      [634, 401],
      [657, 382],
      [678, 389],
      [681, 399],
      [698, 411],
      [718, 420],
      [686, 443],
      [675, 471],
      [638, 479],
      [623, 466],
    ],
  ],
  [],
]
const irises = [
  [
    [270, 410, 46, -1],
    [435, 410, 46, 1],
  ],
  [[1088, 396, 31, -1]],
  [],
  [
    [532, 443, 44, -1],
    [656, 440, 28, 1],
  ],
  [],
]
function expressions(paint: Uint32Array[], k: number, view: number, x: number, y: number) {
  for (const [i, mask] of eyes[view].entries()) {
    if (!inside(x, y, mask)) continue
    const [cx, cy, w, sign] = irises[view][i]
    const u = ((x - cx) * sign) / w,
      v = y - cy
    const lash = (dy: number, weight: number) => {
      if (u > 1.21 && !(view === 3 && i === 1)) {
        return u > 1.46 ? 0x504354 : u > 1.33 ? 0x3d2e41 : 0x9b6c65
      }
      const span = u > -0.88 && u < 1.24
      if (span && Math.abs(dy) < weight) return u > 0.78 ? 0x632935 : dy > weight - 3 ? 0x512039 : 0x2b1525
      if (u > 0.9 && u < 1.45 && dy < 0 && dy > -12 + (u - 1) * 12) return 0x612336
      return dy > weight && dy < weight + 5 && span
        ? 0xffc0b1
        : v < -24
          ? 0xf7c5b4
          : v < -12
            ? 0xffdcce
            : 0xffecde
    }
    paint[Lashes][k] = lash(v - 7 + u * u * 7, 4.9)
    const arch = v + 3 - 10 * Math.pow(u - 0.05, 2)
    paint[Smile][k] = v > 15 && Math.abs(u) < 0.93 ? (v < 22 ? 0xffb5a7 : 0xffd4c5) : lash(arch, 5)
    paint[Wince][k] = lash(Math.abs(v - 4) - 6.4 * (u + 0.69), 3.5)
    const lowered = v + 14 + u * 9
    if (lowered <= 6) paint[Narrow][k] = lash(lowered, 7)
  }
}
function section(view: number, x: number, y: number, h: number) {
  if (h < 335) {
    if (view === 0 && x > 140 && x < 290 && y < 92 + (232 - x) * 0.72) return Head
    if (view === 2 && x > 1690 && x < 1778 && y < 79) return Head
    if (inside(x, y, ears[view][0])) return EarA
    if (inside(x, y, ears[view][1])) return EarB
  }
  if (
    h < 496 ||
    (h < 546 && Math.abs(x - centers[view]) > 63 + (h - 496) * 0.72 && !(view === 3 && x < 538 && x > 446))
  )
    return Head
  if (inside(x, y, arms[view][0])) return Sleeve
  if (inside(x, y, arms[view][1])) return Cuff
  if (inside(x, y, tails[view])) return Tail
  if (h >= 687 || (h >= 682 && Math.abs(x - centers[view]) < 56))
    return x < (toes[view][0] + toes[view][1]) / 2 || view === 1 ? FootA : FootB
  return Dress
}
function relief(piece: number, x: number, y: number) {
  if (piece === Head || piece >= Lashes)
    return 1 + 18 * Math.sqrt(Math.max(0, 1 - (x / 65) ** 2 - ((y - 73) / 60) ** 2))
  if (piece === EarA || piece === EarB) return 21 + 5 * Math.max(0, 1 - ((y - 42) / 30) ** 2)
  if (piece === Dress) return 5 + 5 * Math.max(0, 1 - (x / 32) ** 2)
  if (piece === Tail) return 5
  if (piece === Sleeve || piece === Cuff) return 4
  return 2
}

// The same continuous surface follows the hem, the hair fringe and the loose end
// of the tail. Influence falls to zero at the neck, the knot and the waist.
export function thread() {
  const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false })
  const cloth = new T.Vector4()
  const light = new T.Vector4()
  const glow = new T.Vector2()
  const ashes = { value: 0 }
  material.userData.cloth = { cloth, light, glow, ashes }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.ashes = ashes
    shader.uniforms.fold = { value: cloth }
    shader.uniforms.rim = { value: light }
    shader.uniforms.ember = { value: glow }
    // Write a silhouette id into the otherwise opaque offscreen alpha. This
    // stays continuous across all joints without rendering a second character.
    shader.fragmentShader =
      'uniform float ashes;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
       if(ashes>0.){
         vec2 p=floor(gl_FragCoord.xy/2.);
         float grain=fract(52.982*fract(dot(p,vec2(.06711,.005837))));
         if(grain<ashes) discard;
         if(grain<ashes+.067) gl_FragColor.rgb=vec3(.66,.49,.31);
       }
       gl_FragColor.a = 0.0;`,
      )
    shader.vertexShader =
      'attribute vec3 thread; uniform vec4 fold; uniform vec4 rim; uniform vec2 ember;\n' +
      shader.vertexShader
        .replace(
          '#include <begin_vertex>',
          `
       vec3 transformed = position;
       transformed.x += thread.x*fold.x + thread.y*fold.y;
       transformed.y += thread.z*fold.z + thread.x*fold.w*(.32+abs(position.x)*.035);`,
        )
        .replace(
          '#include <color_vertex>',
          `
       #include <color_vertex>
       float shine=pow(clamp(.10+abs(position.x)/62.,.0,1.),3.);
       float edge=clamp(.6+.4*sign(position.x)*ember.x,.05,1.);
       float fire=shine*edge*ember.y;
       vColor.xyz = vColor.xyz*rim.xyz+vec3(1.,.58,.29)*(shine*rim.w)+vec3(.29,.13,.025)*fire;`,
        )
  }
  return { material, cloth, light, glow, ashes }
}
export function sculpt(view: number, material: T.MeshBasicMaterial) {
  const root = new T.Group(),
    cx = centers[view],
    scale = view >= 3 ? 1.095 : 1,
    size = cell * scale
  surface.clearRect(0, 0, cols, rows)
  surface.drawImage(view >= 3 ? slant : sheet, cx - 72 * size, 0, 144 * size, 176 * size, 0, 0, cols, rows)
  const rgba = surface.getImageData(0, 0, cols, rows).data
  const paint = Array.from({ length: 13 }, () => new Uint32Array(cols * rows))
  const solid = (i: number) => rgba[i * 4 + 3] >= 120
  const headHeight = view === 3 ? 487 : 496
  for (let k = 0; k < cols * rows; k++) {
    if (!solid(k)) continue
    const u = k % cols,
      v = Math.floor(k / cols)
    const x = cx + (u - 71.5) * size,
      y = (v + 0.5) * size,
      h = y / scale
    const piece = section(view, x, y, h)
    const rim = !solid(k - 1) || !solid(k + 1) || !solid(k - cols) || !solid(k + cols)
    paint[piece][k] = rim ? 0x1b1424 : pigment(rgba[k * 4], rgba[k * 4 + 1], rgba[k * 4 + 2], h)
    if (piece === Head && h > 307 && h < 460) expressions(paint, k, view, x, y)
    if (piece === EarA || piece === EarB) {
      const rad =
        ((x - cx) / scale / (view === 1 ? 237 : view >= 3 ? 216 : 257)) ** 2 + ((h - 305) / 226) ** 2
      if (rad < 1) paint[Head][k] = rad > 0.956 ? 0x291d30 : rad > 0.81 ? 0x493e50 : 0x605565
    }
    const rx = (x - cx) / scale
    const width = 28 + (h - 491) * 0.55
    if (
      (piece === Tail || piece === Sleeve || piece === Cuff) &&
      h < (piece === Tail ? 666 : 681) &&
      Math.abs(rx) < width - (view === 2 && piece === Tail ? 22 : 0)
    ) {
      const edge = Math.abs(rx) > width - 5
      paint[Dress][k] = edge
        ? 0x21162a
        : h < 657
          ? view === 1 && h > 557 && h < 578
            ? 0xeee1de
            : 0x3b3042
          : h < 665
            ? 0x23182c
            : h < 676
              ? 0xfff5eb
              : 0x271b2e
    }
    // The sleeve regions supply shoulder landmarks only. The actual cloth
    // and fingers are re-built from the animated joints in limbs.ts.
    if (piece === Sleeve || piece === Cuff) paint[piece][k] = 0
    if ((piece === FootA || piece === FootB) && h < 700)
      for (let n = 1; n <= 6; n++) paint[piece][k - n * cols] ||= 0xce9087
    if (piece === Dress && h < 512 && Math.abs(rx) < 51)
      for (let n = 1; n <= 6; n++) paint[Dress][k - n * cols] ||= 0x352436
  }
  for (let x = 64; x < 80; x++) for (let y = 106; y < 121; y++) paint[Dress][x + y * cols] ||= 0x372332
  const neck = [cx, headHeight * scale]
  const joints = [
    neck,
    [cx, 541 * scale],
    hind[view],
    [toes[view][0], 683 * scale],
    [toes[view][1], 683 * scale],
    ...earPins[view],
    ...shoulders[view],
    neck,
    neck,
    neck,
    neck,
  ]
  const parts = paint.map((map, piece) => {
    const ox = Math.round((joints[piece][0] - cx) / size),
      oy = Math.round(joints[piece][1] / size)
    const bending: number[] = []
    const points: number[] = [],
      colors: number[] = [],
      index: number[] = []
    const tint = new T.Color()
    const quad = (a: number[], b: number[], c: number[], d: number[], value: number) => {
      const i = points.length / 3
      points.push(...a, ...b, ...c, ...d)
      for (const [x, y] of [a, b, c, d]) {
        const depth = oy - y
        const hem = piece === Dress ? T.MathUtils.smoothstep(depth, 122, 153) : 0
        const lock =
          piece === Head
            ? depth < 20
              ? T.MathUtils.smoothstep(20 - depth, 0, 17)
              : T.MathUtils.smoothstep(Math.abs(x), 24, 49) * T.MathUtils.smoothstep(depth, 67, 109)
            : 0
        const tail =
          piece === Tail ? T.MathUtils.smoothstep(Math.abs(x), 0, view === 2 || view === 4 ? 32 : 17) : 0
        bending.push(hem, lock, tail)
      }
      for (let n = 0; n < 4; n++) colors.push(tint.r * value, tint.g * value, tint.b * value)
      index.push(i, i + 1, i + 2, i + 2, i + 3, i)
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i
        if (!map[k]) continue
        tint.setHex(map[k])
        const x = i - 72 - ox,
          y = oy - j
        const z = (u: number, v: number) => relief(piece, i + u - 72, j + v)
        const l = piece === EarA || piece === EarB ? 14 : piece === Head ? -8 : piece === Dress ? -4 : -2
        const a = [x, y, z(0, 0)],
          b = [x + 1, y, z(1, 0)],
          c = [x + 1, y - 1, z(1, 1)],
          d = [x, y - 1, z(0, 1)]
        quad(a, d, c, b, 1)
        if (piece >= Lashes) continue
        if (!map[k + 1]) quad(b, c, [x + 1, y - 1, l], [x + 1, y, l], 0.38)
        if (!map[k - 1]) quad(a, [x, y, l], [x, y - 1, l], d, 0.49)
        if (!map[k - cols]) quad(a, b, [x + 1, y, l], [x, y, l], 0.65)
        if (!map[k + cols]) quad(d, [x, y - 1, l], [x + 1, y - 1, l], c, 0.37)
      }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geometry.setIndex(index)
    // Preserve the sampled face for hosts without a WebGL context. Joint
    // coordinates, colours and surfaces are shared by both renderers.
    geometry.userData.stamp = {
      map,
      w: cols,
      h: rows,
      x: -72 - ox,
      y: oy,
      step: 1,
      piece,
      z: piece === Head || piece >= Lashes ? 16 : piece === EarA || piece === EarB ? 23 : 5,
    }
    const mesh = new T.Mesh(geometry, material)
    geometry.setAttribute('thread', new T.Float32BufferAttribute(bending, 3))
    const ear = piece === EarA || piece === EarB
    const z =
      piece === Tail
        ? view === 2 || view === 4
          ? 7
          : -8
        : piece === Head
          ? 11
          : piece === Sleeve || piece === Cuff
            ? 10
            : piece >= Lashes
              ? 0.75
              : 0
    mesh.position.set(ox, 171 - oy, z)
    if (ear || piece >= Lashes) mesh.position.y -= 171 - Math.round(headHeight / cell)
    else if (piece !== Sleeve && piece !== Cuff) root.add(mesh)
    return mesh
  })
  const head = parts[Head]
  head.add(parts[EarA], parts[EarB], parts[Lashes], parts[Narrow], parts[Wince], parts[Smile])
  if (view === 1) {
    parts[FootB].geometry.dispose()
    parts[FootB].geometry = parts[FootA].geometry
    parts[FootB].position.copy(parts[FootA].position)
    parts[FootB].position.z = -6
  }
  const home = parts.map((m) => m.position.clone())
  root.scale.setScalar(unit)
  return { root, parts, home }
}
