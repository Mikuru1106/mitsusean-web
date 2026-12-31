import * as T from 'three'

export type PropKind =
  'crate' | 'barrel' | 'chest' | 'pillar' | 'bones' | 'crystals' | 'books' | 'urn' | 'mushrooms'

const glow = 0x1000000
const stone = [0x24253f, 0x363958, 0x484d70, 0x656887, 0x8786a1]
const moss = [0x224443, 0x397057, 0x75934d, 0xb2bf52]
const gold = [0x83402c, 0xcd752b, 0xffb334, 0xffdd69, 0xfff3b5]
const iron = [0x282438, 0x44415a, 0x6d7083, 0xb7b6ba]
const aqua = [0x164688, 0x1770c4, glow + 0x17bdff, glow + 0x56fcff, glow + 0xebffff]

const lit = new T.MeshLambertMaterial({ vertexColors: true })
const luminous = new T.MeshBasicMaterial({ vertexColors: true })

// One voxel is 1/16 of a world unit. Painting over existing cells adds
// details without creating coplanar faces. Zero is empty space.
const size = [32, 40, 32]
const stride = [1, size[0], size[0] * size[1]]

class Model {
  cells = new Uint32Array(size[0] * size[1] * size[2])

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    for (let k = z; k < z + d; k++) {
      for (let j = y; j < y + h; j++) {
        const i = x + 16 + j * stride[1] + (k + 16) * stride[2]
        this.cells.fill(color, i, i + w)
      }
    }
  }

  // A square layer with stair-stepped corners.
  layer(y: number, h: number, r: number, cut: number, color: number, x = 0, z = 0) {
    for (let i = -r; i < r; i++) {
      const bevel = Math.max(0, Math.abs(i + 0.5) + 0.5 - (r - cut))
      this.box(x - r + bevel, y, z + i, (r - bevel) * 2, h, 1, color)
    }
  }

  // Sweep the exposed faces along each axis. Merge adjacent faces of the
  // same colour into rectangles before uploading the model to the GPU.
  mesh() {
    const positions: number[] = [],
      normals: number[] = [],
      colors: number[] = []
    const indices: number[] = [],
      highlights: number[] = []
    const rgb = new T.Color()
    const point = [0, 0, 0],
      normal = [0, 0, 0]
    for (let a = 0; a < 3; a++) {
      const u = (a + 1) % 3,
        v = (a + 2) % 3
      const mask = new Uint32Array(size[u] * size[v])
      for (const sign of [-1, 1]) {
        normal[a] = sign
        for (let s = 0; s < size[a]; s++) {
          const edge = s + sign < 0 || s + sign >= size[a]
          let k = 0
          for (let j = 0; j < size[v]; j++) {
            let offset = s * stride[a] + j * stride[v]
            for (let i = 0; i < size[u]; i++, offset += stride[u]) {
              mask[k++] = edge || !this.cells[offset + sign * stride[a]] ? this.cells[offset] : 0
            }
          }
          point[a] = s + (sign === 1 ? 1 : 0)
          for (let n = 0; n < mask.length; n++) {
            const color = mask[n]
            if (!color) continue
            const i = n % size[u],
              j = (n - i) / size[u]
            let w = 1,
              h = 1
            while (i + w < size[u] && mask[n + w] === color) w++
            rows: while (j + h < size[v]) {
              for (let t = 0; t < w; t++) {
                if (mask[n + h * size[u] + t] !== color) break rows
              }
              h++
            }
            for (let t = 0; t < h; t++) mask.fill(0, n + t * size[u], n + t * size[u] + w)
            const start = positions.length / 3
            const target = color >= glow ? highlights : indices
            rgb.setHex(color & 0xffffff)
            for (let corner = 0; corner < 4; corner++) {
              point[u] = i + (corner === 1 || corner === 2 ? w : 0)
              point[v] = j + (corner > 1 ? h : 0)
              positions.push((point[0] - 16) / 16, point[1] / 16, (point[2] - 16) / 16)
              normals.push(...normal)
              colors.push(rgb.r, rgb.g, rgb.b)
            }
            const b = start + (sign > 0 ? 1 : 3),
              d = start + (sign > 0 ? 3 : 1)
            target.push(start, b, start + 2, start + 2, d, start)
          }
        }
      }
      normal[a] = 0
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geometry.setIndex(indices.concat(highlights))
    if (highlights.length) {
      geometry.addGroup(0, indices.length, 0)
      geometry.addGroup(indices.length, highlights.length, 1)
    }
    const mesh = new T.Mesh(geometry, highlights.length ? [lit, luminous] : lit)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}

function crate(m: Model) {
  const wood = [0x5a3029, 0x8e482b, 0xae5d32, 0xc87b3b, 0xec9c50]
  m.box(-9, 0, -9, 18, 19, 18, wood[0])
  for (let i = 0; i < 4; i++) {
    const x = i * 4 - 8
    m.box(x, 1, -9, 3, 17, 18, wood[1 + (i % 2)])
    m.box(-9, 1, x, 18, 17, 3, wood[2 - (i % 2)])
    m.box(x, 18, -8, 3, 1, 16, wood[1 + (i % 2)])
    m.box(x + 1, 18, -7 + i * 3, 1, 1, 3, wood[3])
  }
  for (let i = -7; i <= 5; i++) {
    for (const z of [-10, 9]) {
      m.box(i, i + 9, z, 3, 3, 1, wood[3])
      m.box(-i - 3, i + 9, z, 3, 3, 1, wood[3])
      m.box(i, i + 11, z, 1, 1, 1, wood[4])
      m.box(z, i + 9, i, 1, 3, 3, wood[3])
    }
    m.box(i, 19, i, 3, 1, 3, wood[3])
    m.box(-i - 3, 19, i, 3, 1, 3, wood[3])
    m.box(i, 19, i + 2, 1, 1, 1, wood[4])
  }
  for (const x of [-10, 7])
    for (const z of [-10, 7]) {
      m.box(x, 0, z, 3, 20, 3, wood[2])
      m.box(x, 0, z, 1, 20, 3, wood[3])
    }
  for (const y of [0, 17]) {
    for (const x of [-10, 7]) {
      m.box(-10, y, x, 20, 3, 3, wood[3])
      m.box(x, y, -10, 3, 3, 20, wood[3])
    }
    m.box(-10, y + 2, 9, 20, 1, 1, wood[4])
    m.box(-10, y, 9, 20, 1, 1, wood[1])
    for (const x of [-10, 7])
      for (const z of [-10, 7]) {
        m.box(x, y, z, 3, 3, 3, iron[1])
        m.box(x, y + 2, z, 3, 1, 3, iron[2])
        m.box(x + 1, y + 1, z, 1, 1, 3, iron[3])
        m.box(x + 1, y + 2, z + 1, 1, 1, 1, iron[3])
      }
  }
}

function barrel(m: Model) {
  const staves = [0x753729, 0x9e4727, 0xbf602e, 0x863529, 0xa64428]
  for (let y = 0; y < 20; y++) {
    const band = Math.min(y, 19 - y)
    const r = band < 2 ? 7 : band < 6 ? 8 : 9
    if (band === 2 || band === 3 || band === 9) {
      m.layer(y, 1, r, 4, iron[[3, 10, 17].includes(y) ? 2 : 1])
      for (const x of [-2, 1]) m.box(x, y, r - 1, 1, 1, 1, iron[3])
    } else {
      for (let i = -r; i < r; i++) {
        const d = r - Math.max(0, Math.abs(i + 0.5) + 4.5 - r)
        m.box(i, y, -d, 1, 1, 2 * d, staves[(i + 10) % 5])
      }
      for (let i = 4 - r; i < r - 4; i++) {
        const tint = staves[(i + 10) % 5]
        m.box(-r, y, i, 1, 1, 1, tint)
        m.box(r - 1, y, i, 1, 1, 1, tint)
      }
    }
  }
  m.layer(19, 1, 7, 4, 0xe58c42)
  m.layer(19, 1, 6, 3, 0)
  m.layer(18, 1, 6, 3, 0xc16c34)
  for (const z of [-3, 0, 3]) m.box(-5, 18, z, 10, 1, 1, 0x854526)
  m.box(1, 18, 1, 4, 1, 4, 0x5c3026)
  m.box(2, 19, 2, 2, 1, 2, 0xffc363)
}

function chest(m: Model, lid: Model = m) {
  const red = [0x561e2d, 0x942235, 0xc63337, 0xf1513b]
  m.box(-12, 0, -8, 24, 2, 16, red[0])
  m.box(-12, 9, -8, 24, 1, 16, red[0])
  m.box(-12, 1, -8, 24, 1, 16, gold[1])
  m.box(-11, 2, -7, 22, 6, 14, red[2])
  for (const y of [2, 5]) m.box(-11, y, -7, 22, 1, 14, red[1])
  m.box(-12, 8, -8, 24, 1, 16, gold[2])
  for (const [y, h, d, tint] of [
    [10, 2, 8, 1],
    [12, 2, 7, 2],
    [14, 1, 5, 3],
    [15, 1, 3, 2],
  ]) {
    lid.box(-11, y, 1 - d, 22, h, d * 2 - 2, red[tint])
    lid.box(-12, y, -d, 24, 1, d * 2, y === 10 ? gold[3] : red[tint])
    for (const x of [-12, 9]) {
      lid.box(x, y, -d, 3, h, 2 * d, gold[2])
      lid.box(x + 1, y + h - 1, -d, 1, 1, 2 * d, gold[3])
      lid.box(x, y + h - 1, d - 1, 3, 1, 1, gold[3])
    }
  }
  for (const x of [-12, 9]) {
    m.box(x, 0, -8, 3, 10, 16, gold[1])
    m.box(x + 1, 1, -8, 2, 8, 16, gold[2])
    for (const y of [2, 7, 11]) (y > 9 ? lid : m).box(x + 1, y, 7, 1, 1, 1, gold[4])
    lid.box(x, 15, -1, 3, 1, 2, gold[4])
  }
  for (const x of [-12, 11]) {
    m.box(x, 2, -6, 1, 6, 12, red[1])
    m.box(x, 4, -4, 1, 4, 8, iron[0])
    m.box(x, 4, -3, 1, 1, 6, gold[2])
    for (const z of [-3, 2]) m.box(x, 5, z, 1, 2, 1, gold[3])
  }
  lid.box(-4, 6, 7, 8, 7, 2, iron[0])
  lid.box(-3, 5, 8, 6, 8, 2, gold[1])
  lid.box(-3, 7, 9, 6, 6, 1, gold[3])
  lid.box(-2, 9, 9, 4, 2, 1, iron[0])
  lid.box(-1, 7, 9, 2, 3, 1, iron[0])
  lid.box(-2, 12, 8, 4, 1, 2, gold[4])
  lid.box(-3, 16, -2, 6, 1, 4, gold[2])
  lid.box(-2, 16, -3, 4, 1, 6, gold[3])
  lid.layer(17, 1, 2, 1, aqua[2])
  lid.box(-1, 17, 0, 2, 1, 1, aqua[4])
}

function pillar(m: Model) {
  for (const [y, h, radius, cut, tint] of [
    [0, 3, 11, 1, 1],
    [3, 1, 11, 1, 3],
    [4, 2, 10, 1, 2],
    [6, 2, 9, 2, 1],
    [8, 19, 8, 2, 2],
    [27, 2, 9, 2, 1],
    [29, 3, 10, 1, 3],
    [32, 2, 10, 1, 2],
    [34, 1, 10, 1, 3],
  ])
    m.layer(y, h, radius, cut, stone[tint])
  for (const x of [-6, 5]) {
    m.box(x, 8, -8, 1, 19, 16, stone[3])
    m.box(-8, 8, x, 16, 19, 1, stone[3])
  }
  for (const z of [-4, -1, 2]) m.box(-8, 10, z, 16, 15, 2, stone[1])
  m.box(-5, 11, 7, 10, 13, 1, stone[0])
  m.box(-4, 12, 7, 8, 11, 1, stone[1])
  for (let i = -4; i <= 4; i++) {
    const x = 3 - Math.min(3, Math.abs(i))
    for (const px of [x, -x - 1]) m.box(px, 17 + i, 7, 1, 1, 1, aqua[3])
  }
  m.box(-1, 16, 7, 2, 3, 1, aqua[2])
  for (const y of [9, 25]) m.box(-1, y, 7, 2, 1, 1, gold[2])
  m.box(-10, 32, -10, 7, 3, 6, 0)
  m.box(-10, 33, -4, 4, 2, 3, 0)
  m.box(6, 33, 7, 4, 2, 3, 0)
  for (const [x, z, w, d] of [
    [-4, -4, 1, 4],
    [-3, 0, 3, 1],
    [0, 1, 1, 2],
    [1, 3, 1, 6],
    [2, 8, 5, 1],
  ]) {
    m.box(x, 34, z, w, 1, d, stone[1])
  }
  m.box(2, 34, -7, 6, 1, 2, stone[4])
  m.box(-8, 34, 0, 2, 1, 4, stone[2])
  m.box(-9, 34, 5, 7, 1, 5, moss[1])
  m.box(-6, 34, 3, 2, 1, 5, moss[2])
  m.box(-9, 34, 8, 4, 1, 2, moss[3])
  m.box(-8, 27, 9, 2, 7, 1, moss[1])
  m.box(-7, 23, 8, 1, 4, 1, moss[1])
  m.box(-5, 30, 9, 1, 4, 1, moss[2])
  m.box(4, 4, 8, 5, 2, 2, moss[1])
  m.box(6, 2, 10, 2, 2, 1, moss[2])
}

function bones(m: Model) {
  const bone = [0x896d61, 0xba9580, 0xe5c7a3, 0xffeacc]
  const hollow = 0x2d2434
  m.layer(0, 2, 4, 2, bone[1], -1, -1)
  m.layer(2, 5, 5, 1, bone[2], -1, -1)
  m.layer(7, 2, 4, 2, bone[3], -1, -2)
  m.box(-4, 0, 2, 6, 3, 3, bone[2])
  for (const x of [-4, -2, 0]) m.box(x, 0, 4, 1, 1, 1, bone[0])
  m.box(-2, 2, 4, 2, 1, 1, hollow)
  for (const x of [-5, 0]) {
    m.box(x, 3, 3, 3, 2, 2, hollow)
    m.box(x, 5, 2, 3, 1, 2, hollow)
    m.box(x, 6, 3, 3, 1, 1, 0)
  }
  m.box(-1, 8, -6, 1, 1, 3, bone[1])
  m.box(0, 8, -3, 2, 1, 1, bone[1])
  m.box(-6, 0, 6, 9, 1, 1, bone[2])
  for (const x of [-7, 2]) m.box(x, 0, 5, 2, 2, 3, bone[3])
  m.box(6, 0, -6, 1, 1, 9, bone[2])
  for (const z of [-6, 2]) m.box(5, 0, z, 3, 2, 2, bone[2])
}

function crystals(m: Model) {
  m.layer(0, 2, 7, 4, stone[1])
  m.layer(2, 1, 6, 3, stone[2])
  for (const [x, z, r, height, slope] of [
    [-1, -2, 3, 16, 1],
    [-4, 0, 2, 10, -3],
    [4, 2, 2, 8, 3],
    [-1, 4, 2, 6, -1],
  ]) {
    for (let y = 1; y <= height; y++) {
      const cx = x + Math.trunc((slope * y) / height)
      const w = Math.min(r, Math.ceil((height - y + 1) / 2))
      const level = y / height
      const tone = level < 0.28 ? 0 : level < 0.6 ? 1 : level < 0.82 ? 2 : 3
      m.layer(y, 1, w, w - 1, aqua[tone], cx, z)
      m.box(cx - 1, y, z + w - 1, 1, 1, 1, aqua[tone + 1])
      m.box(cx + w - 1, y, z, 1, 1, 1, aqua[tone + 1])
    }
  }
  m.box(-4, 1, 4, 2, 1, 1, aqua[2])
}

function books(m: Model) {
  for (const [x, y, z, w, d, cover] of [
    [-7, 0, -5, 14, 10, 0x962a40],
    [-5, 4, -6, 12, 10, 0x276667],
    [-6, 8, -4, 12, 10, 0x724699],
  ]) {
    m.box(x, y, z, w, 4, d, cover)
    m.box(x + 1, y + 1, z + 1, w - 1, 2, d - 1, 0xc0905a)
    m.box(x + 1, y + 2, z + 1, w - 1, 1, d - 1, 0xffde9d)
    for (const i of [1, d - 2]) m.box(x, y, z + i, 2, 4, 1, gold[2])
    m.box(x + w - 4, y + 2, z + d - 1, 2, 1, 2, 0xdf373c)
  }
  m.box(-2, 11, 0, 4, 1, 2, gold[3])
  m.box(-1, 11, -1, 2, 1, 4, gold[3])
  m.box(-1, 11, 0, 2, 1, 2, 0xcd6243)
  for (const z of [-4, 4]) m.box(4, 11, z, 2, 1, 2, gold[2])
}

function urn(m: Model) {
  const clay = [0x6c3038, 0xa94734, 0xd5693f, 0xf79152]
  m.layer(0, 2, 4, 2, clay[1])
  m.layer(2, 2, 5, 2, clay[2])
  m.layer(4, 3, 6, 3, clay[2])
  m.layer(7, 1, 7, 3, gold[2])
  m.layer(8, 3, 7, 3, 0x14616d)
  m.layer(11, 1, 7, 3, gold[3])
  m.layer(12, 1, 6, 3, clay[2])
  m.layer(13, 1, 5, 2, clay[3])
  m.layer(14, 2, 4, 2, clay[1])
  m.layer(16, 1, 5, 2, clay[3])
  m.layer(14, 3, 3, 1, 0)
  m.layer(13, 1, 3, 1, 0x3a2232)
  for (const x of [-8, 6]) {
    m.box(x, 9, -1, 2, 5, 2, gold[1])
    m.box(x < 0 ? -8 : 4, 14, -1, 4, 1, 2, gold[2])
  }
  for (const x of [-4, -1, 2]) m.box(x, 9, 6, 2, 1, 1, gold[3])
}

function mushrooms(m: Model) {
  m.layer(0, 1, 6, 4, moss[0])
  for (const [x, z, h, r] of [
    [-2, -2, 6, 5],
    [4, 1, 4, 3],
    [-4, 4, 2, 3],
  ]) {
    m.layer(0, h, r > 3 ? 2 : 1, 0, 0xffe2ab, x, z)
    m.layer(h - 1, 1, r - 1, 1, 0xd08261, x, z)
    m.layer(h, 1, r, 2, 0x992036, x, z)
    m.layer(h + 1, 1, r, 2, 0xeb3737, x, z)
    m.layer(h + 2, 1, r - 1, 1, 0xff4a34, x, z)
    m.layer(h + 3, 1, r - 2, 1, 0xff7350, x, z)
    m.box(x - 2, h + 1, z + r - 1, 1, 1, 1, 0xffdfc0)
    m.box(x + 1, h + 2, z + r - 3, 1, 1, 1, 0xffe8cc)
    if (r > 3) {
      m.box(x - 2, h + 3, z - 1, 2, 1, 2, 0xfff4d9)
      m.box(x + 1, h + 3, z - 2, 1, 1, 1, 0xfff4d9)
      m.box(x + 1, h + 2, z + 3, 2, 1, 1, 0xfff4d9)
    }
  }
  for (const [x, z, h] of [
    [0, 5, 3],
    [1, 4, 4],
    [-8, 1, 3],
    [-7, 2, 2],
    [6, -4, 4],
  ]) {
    m.box(x, 0, z, 1, h, 1, moss[1])
    m.box(x, h - 1, z, 1, 1, 1, moss[3])
  }
}

const builders = { crate, barrel, chest, pillar, bones, crystals, books, urn, mushrooms }
const cache = new Map<PropKind, T.Mesh>()

/** Instances share immutable geometry and materials. */
export function prop(kind: PropKind): T.Object3D {
  let base = cache.get(kind)
  if (!base) {
    const model = new Model()
    builders[kind](model)
    base = model.mesh()
    base.name = kind
    cache.set(kind, base)
  }
  return base.clone()
}

let coffer: { body: T.Mesh; cap: T.Mesh } | undefined
export function treasure() {
  if (!coffer) {
    const base = new Model(),
      lid = new Model()
    chest(base, lid)
    base.box(-10, 10, -6, 20, 1, 12, iron[0])
    for (const x of [-7, -3, 2, 6]) base.box(x, 11, (x % 3) - 1, 3, 1, 2, gold[3])
    coffer = { body: base.mesh(), cap: lid.mesh() }
  }
  const root = new T.Group(),
    hinge = new T.Group()
  const top = coffer.cap.clone()
  hinge.position.set(0, 0.62, -0.5)
  top.position.copy(hinge.position).negate()
  hinge.add(top)
  root.add(coffer.body.clone(), hinge)
  return { root, hinge }
}
