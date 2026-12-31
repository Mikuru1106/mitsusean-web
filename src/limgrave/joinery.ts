import * as T from 'three'
import { model, sides, type Carve } from './carve'

// Palette sampled in the same value bands as the residents' leather, iron
// and gold. Directional faces are tinted at bake time on both display paths.
const tar = 0x211622,
  mahogany = 0x533040,
  walnut = 0x763d37,
  oak = 0x984f3f,
  grain = 0xb87150
const brass = 0x935638,
  bronze = 0xb37644,
  gilt = 0xd99f53,
  gleam = 0xf6cb83,
  edge = 0xffe6b2
const band = 0x312733,
  iron = 0x544456,
  steel = 0x8b7983
export function coffer() {
  const root = new T.Group(),
    hinge = new T.Group()
  const lower = model(
    'reliquary-base',
    (b) => {
      b.block(tar, 0, 0.107, 0, 1.79, 0.154, 1.104)
      b.block(brass, 0, 0.166, 0, 1.775, 0.077, 1.082)
      // Individual staves around a recessed, cloth-lined interior.
      b.block(0x321f2a, 0, 0.286, 0, 1.59, 0.166, 0.91)
      b.block(0x582631, 0, 0.347, -0.06, 1.427, 0.148, 0.786)
      for (let i = 0; i < 7; i++) {
        const x = (i - 3) * 0.197
        b.block(i % 2 ? 0x692c39 : 0x893742, x, 0.417, 0.018, 0.199, 0.046, 0.752, 0, 0, -0.061)
        b.block(0x78343d, x, 0.502, -0.372, 0.182, 0.294, 0.033)
        b.block(0x9a4850, x + 0.054, 0.507, -0.358, 0.036, 0.275, 0.037)
      }
      b.block(0x4a252e, 0, 0.647, -0.392, 1.439, 0.071, 0.105)
      b.block(bronze, 0, 0.69, -0.387, 1.478, 0.023, 0.132)
      for (const side of sides) {
        b.block(mahogany, side * 0.791, 0.443, 0, 0.135, 0.568, 0.971)
        b.block(tar, 0, 0.443, side * 0.473, 1.74, 0.57, 0.124)
        for (let i = 0; i < 3; i++) {
          const y = 0.266 + i * 0.143
          b.block([walnut, oak, 0x87443d][i], 0, y, 0.531, 1.638, 0.129, 0.043)
          b.block([0x914d3e, 0xb76649, grain][i], 0, y + 0.041, 0.551, 1.65, 0.028, 0.018)
          b.block(i === 1 ? oak : walnut, side * 0.86, y, 0, 0.044, 0.128, 0.875)
          for (let j = 0; j < 3; j++)
            b.block(
              i === 1 ? 0x773838 : 0x623239,
              side * (0.228 + j * 0.122),
              y + (j % 2) * 0.029 - 0.026,
              0.557,
              0.073 + j * 0.042,
              0.019,
              0.018,
            )
        }
        const x = side * 0.642
        b.block(tar, x, 0.435, 0.56, 0.211, 0.542, 0.058)
        b.block(bronze, x, 0.435, 0.582, 0.164, 0.509, 0.057)
        b.block(gilt, x - 0.045, 0.459, 0.615, 0.052, 0.472, 0.015)
        b.block(iron, side * 0.88, 0.467, 0, 0.064, 0.178, 0.389)
        b.block(gilt, side * 0.891, 0.462, 0, 0.074, 0.058, 0.314)
        for (const y of [0.254, 0.532]) {
          b.gem(brass, x, y, 0.626, 0.129, 0.123, 0.029)
          b.gem(gleam, x - 0.007, y + 0.011, 0.639, 0.079, 0.075, 0.026)
        }
        b.block(band, 0, 0.655, side * 0.527, 1.812, 0.145, 0.148)
        b.block(gilt, 0, 0.675, side * 0.582, 1.771, 0.052, 0.058)
        b.block(bronze, side * 0.813, 0.669, 0, 0.162, 0.101, 1.064)
        b.block(gleam, side * 0.809, 0.711, 0, 0.11, 0.026, 1.04)
        b.block(tar, side * 0.725, 0.073, 0.421, 0.29, 0.139, 0.273)
        b.block(0x81503c, side * 0.725, 0.079, 0.477, 0.247, 0.083, 0.191)
        b.block(gilt, side * 0.725, 0.112, 0.548, 0.176, 0.029, 0.061)
      }
      b.gem(tar, 0, 0.536, 0.64, 0.456, 0.442, 0.084)
      b.gem(brass, 0, 0.551, 0.668, 0.389, 0.389, 0.081)
      b.gem(gilt, 0, 0.571, 0.715, 0.309, 0.309, 0.037)
      b.gem(gleam, -0.015, 0.589, 0.737, 0.222, 0.222, 0.034)
      b.gem(tar, 0, 0.589, 0.763, 0.092, 0.094, 0.039)
      b.block(tar, 0, 0.542, 0.761, 0.046, 0.11, 0.051)
    },
    true,
  )
  const lid = model(
    'reliquary-vault',
    (b) => {
      // A curved lid with iron-bound ribs. Its hinge is on the rear edge.
      b.block(band, 0, 0.038, 0.529, 1.829, 0.082, 1.137)
      b.block(bronze, 0, 0.075, 1.087, 1.814, 0.063, 0.069)
      b.block(gleam, 0, 0.096, 1.112, 1.764, 0.037, 0.025)
      b.block(mahogany, 0, -0.009, 0.53, 1.539, 0.041, 0.773)
      for (let j = 0; j < 3; j++)
        b.block(j === 1 ? 0x783844 : 0x6d303c, 0, -0.028, 0.304 + j * 0.221, 1.492, 0.029, 0.209)
      // Inner rails, hinge pins and the diamond crest appear as the lid rises.
      for (const s of sides) {
        b.block(0x794938, 0.801 * s, -0.023, 0.52, 0.082, 0.095, 0.921)
        b.block(bronze, 0.792 * s, -0.072, 0.542, 0.041, 0.02, 0.936)
        b.block(brass, 0, -0.037, 0.533 + 0.391 * s, 1.619, 0.069, 0.053)
        b.block(gilt, 0, -0.076, 0.533 + 0.391 * s, 1.602, 0.026, 0.029)
        b.block(bronze, 0.638 * s, -0.061, 0.511, 0.036, 0.047, 0.687)
        b.block(iron, 0.539 * s, -0.083, 0.032, 0.283, 0.152, 0.128)
        b.block(bronze, 0.542 * s, -0.149, 0.031, 0.224, 0.051, 0.103)
        b.block(bronze, 0.443 * s, -0.069, 0.53, 0.283, 0.043, 0.036)
        for (const side of sides) {
          b.block(
            gilt,
            0.121 * s,
            -0.076,
            0.535 + side * 0.121,
            0.342,
            0.031,
            0.041,
            0,
            0,
            s * side * 0.785,
          )
          b.block(
            brass,
            0.463 * s,
            -0.058,
            0.536 + side * 0.164,
            0.171,
            0.035,
            0.034,
            0,
            0,
            s * side * 0.72,
          )
          b.block(0xc38854, 0.683 * s, -0.061, 0.508 + side * 0.273, 0.102, 0.058, 0.083)
        }
      }
      b.block(0xd49655, 0, -0.083, 0.537, 0.131, 0.036, 0.125, 0, 0, Math.PI / 4)
      b.block(0xffd18a, 0, -0.103, 0.537, 0.061, 0.029, 0.061, 0, 0, Math.PI / 4)
      for (let i = -6; i <= 6; i++) {
        const z = 0.53 + i * 0.081,
          y = 0.445 - 0.266 * (i / 6) ** 2
        const tint = i < -3 ? 0x964d40 : i < 0 ? 0xc17750 : i === 0 ? grain : i < 4 ? oak : walnut
        b.block(tar, 0, y * 0.5 + 0.048, z, 1.725, y, 0.089)
        b.block(tint, 0, y + 0.019, z, 1.677, 0.092, 0.076)
        b.block(i < 1 ? 0xd99566 : grain, 0, y + 0.069, z - 0.023, 1.644, 0.017, 0.024)
        for (const s of sides) {
          const x = 0.653 * s
          b.block(brass, x, y + 0.062, z, 0.194, 0.131, 0.086)
          b.block(i > 4 ? bronze : gilt, x, y + 0.117, z, 0.141, 0.037, 0.083)
          b.block(i > 3 ? gilt : gleam, x - 0.045, y + 0.14, z, 0.052, 0.027, 0.082)
          b.block(bronze, 0.854 * s, y + 0.049, z, 0.064, 0.071, 0.085)
          if (i % 4 === 0) b.block(edge, x + 0.012, y + 0.15, z, 0.042, 0.031, 0.039)
        }
      }
      b.block(tar, 0, 0.156, 1.095, 0.242, 0.243, 0.107)
      b.block(gilt, 0, 0.148, 1.13, 0.178, 0.232, 0.071)
      b.block(gleam, -0.043, 0.153, 1.162, 0.044, 0.216, 0.032)
      b.block(edge, 0, 0.248, 1.17, 0.174, 0.038, 0.035)
    },
    true,
  )
  const coins = model(
    'reliquary-gold',
    (b) => {
      for (let i = 0; i < 29; i++) {
        const x = Math.sin(i * 4.37) * 0.503,
          z = 0.242 * Math.cos(i * 7.89)
        b.block(
          [bronze, gilt, gleam, edge][i % 4],
          x,
          0.401 + i * 0.006,
          z,
          0.153,
          0.04,
          0.142,
          0.2 * (i % 2),
          0.097 * i,
          0.55 * i,
        )
      }
    },
    true,
  )
  hinge.position.set(0, 0.721, -0.53)
  hinge.add(lid)
  root.add(lower, coins, hinge)
  return { root, hinge, coins }
}
function ring(b: Carve, y: number, r: number, h: number, tone: number, n = 14, d = 0.071) {
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n
    b.block(
      tone,
      r * Math.sin(a),
      y,
      r * Math.cos(a),
      2.035 * (r + d * 0.5) * Math.tan(Math.PI / n),
      h,
      d,
      0,
      0,
      a,
    )
  }
}
export function pottery(kind: string) {
  return model(
    'vessel-' + kind,
    (b) => {
      if (kind === 'crate') {
        b.block(tar, 0, 0.515, 0, 1.132, 1.031, 1.111)
        for (let i = -2; i <= 2; i++) {
          const p = i * 0.205,
            wood = i % 2 ? 0x834a3c : 0x965c40
          b.block(wood, 0, 0.523 + p, 0, 1.159, 0.192, 1.14)
          b.block(0xb47950, 0, 0.596 + p, 0.571, 1.147, 0.039, 0.03)
          b.block(i % 2 ? grain : 0xa26245, 0, 1.052, p, 1.113, 0.069, 0.191)
          b.block(0xcb885b, 0, 1.097, p - 0.048, 1.08, 0.023, 0.025)
          b.block(
            0x874b39,
            0.264 * Math.sin(17 * i + 1),
            1.088,
            p + 0.012,
            0.17 + 0.143 * Math.cos(12.2 * i),
            0.017,
            0.021,
          )
          for (const s of sides) {
            b.block(wood, s * 0.567, 0.528 + p, 0, 0.037, 0.184, 1.118)
            b.block(0x4f3030, s * 0.581, 0.438 + p, 0, 0.028, 0.019, 1.131)
            b.block(0x8d5340, s * 0.595, 0.572 + p, 0, 0.018, 0.032, 1.112)
            b.block(0xad674d, s * 0.592, 0.522 + p, 0.148 * Math.cos(2.13 * i), 0.02, 0.028, 0.413)
          }
        }
        b.block(0x5a3231, 0, 0.529, 0.603, 1.357, 0.182, 0.077, 0.776)
        b.block(grain, 0, 0.539, 0.641, 1.361, 0.127, 0.058, 0.776)
        b.block(0xdf9763, 0, 0.579, 0.667, 1.34, 0.039, 0.021, 0.776)
        for (const s of sides) {
          b.block(brass, s * 0.515, 0.553, 0, 0.173, 1.066, 1.218)
          b.block(band, 0, 0.539 + s * 0.467, 0.592, 1.159, 0.161, 0.125)
          b.block(iron, 0, 0.549 + s * 0.467, 0.635, 1.139, 0.082, 0.069)
          b.block(steel, 0, 0.583 + s * 0.467, 0.671, 1.115, 0.027, 0.023)
          b.block(iron, s * 0.52, 1.079, 0, 0.161, 0.091, 1.235)
          b.block(steel, s * 0.452, 1.122, 0, 0.026, 0.021, 1.167)
          for (const end of sides) {
            b.block(band, s * 0.526, 1.117, end * 0.526, 0.159, 0.038, 0.141)
            b.block(bronze, s * 0.525, 1.141, end * 0.523, 0.065, 0.026, 0.07)
            b.block(band, s * 0.595, 0.51 + end * 0.449, 0, 0.049, 0.142, 1.207)
          }
          for (const k of sides) {
            b.block(band, s * 0.492, 0.54 + k * 0.444, 0.648, 0.219, 0.206, 0.113)
            b.gem(gilt, s * 0.492, 0.54 + k * 0.444, 0.71, 0.086, 0.081, 0.062)
          }
        }
        return
      }
      if (kind === 'barrel') {
        const n = 14
        for (let i = 0; i < n; i++) {
          const a = (2 * Math.PI * i) / n
          for (let j = 0; j < 3; j++) {
            const r = j === 1 ? 0.496 : 0.469
            const y = 0.23 + 0.361 * j
            const tint = [0x884937, grain, 0x93563b, 0x704034][i % 4]
            b.block(
              tar,
              (r - 0.025) * Math.sin(a),
              y,
              (r - 0.025) * Math.cos(a),
              0.242,
              0.393,
              0.107,
              0,
              0,
              a,
            )
            b.block(tint, r * Math.sin(a), y, r * Math.cos(a), 0.202, 0.369, 0.092, 0, 0, a)
            b.block(
              0xc48352,
              (r + 0.056) * Math.sin(a - 0.11),
              y,
              (r + 0.056) * Math.cos(a - 0.11),
              0.025,
              0.33,
              0.024,
              0,
              0,
              a,
            )
          }
        }
        for (const y of [0.177, 0.882]) {
          ring(b, y, 0.53, 0.193, band, n)
          ring(b, y + 0.011, 0.544, 0.117, iron, n)
          ring(b, y + 0.067, 0.553, 0.032, steel, n)
        }
        for (let j = -3; j <= 3; j++)
          b.block(
            j % 2 ? grain : 0xa26145,
            0,
            1.142,
            j * 0.127,
            2 * Math.sqrt(0.216 - (j * 0.127) ** 2),
            0.073,
            0.116,
          )
        ring(b, 1.176, 0.462, 0.123, mahogany, n)
        ring(b, 1.211, 0.47, 0.066, bronze, n)
        b.block(mahogany, 0.19, 1.17, 0.147, 0.127, 0.069, 0.138)
        return
      }
      // Thrown clay, glazed lip, black inner well and a brass chevron band.
      const r = [
        0.281, 0.308, 0.345, 0.404, 0.469, 0.493, 0.51, 0.502, 0.476, 0.417, 0.356, 0.281, 0.246, 0.258,
        0.292,
      ]
      for (let i = 0; i < r.length; i++) {
        const y = 0.043 + 0.086 * i
        ring(
          b,
          y,
          r[i],
          0.1,
          [
            brass,
            walnut,
            mahogany,
            walnut,
            walnut,
            0x8f493f,
            0x924e43,
            oak,
            0xab6150,
            0xb96a4c,
            grain,
            walnut,
            mahogany,
            brass,
            grain,
          ][i],
          16,
          0.109,
        )
        if (i < 11) b.block(0x422735, 0, y, 0, r[i] * 1.41, 0.1, r[i] * 1.41, 0, 0, 0.7854)
      }
      ring(b, 0.331, 0.469, 0.043, bronze, 16)
      ring(b, 0.796, 0.481, 0.058, gilt, 16)
      ring(b, 1.291, 0.297, 0.047, 0xe9ac79, 16)
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8
        for (const s of sides)
          b.block(
            i % 2 ? bronze : gilt,
            0.566 * Math.sin(a + s * 0.071),
            0.59,
            0.566 * Math.cos(a + s * 0.071),
            0.037,
            0.147,
            0.035,
            0.619 * s,
            0,
            a + s * 0.071,
          )
      }
    },
    true,
  )
}
export function fireBowl() {
  return model(
    'bronze-cauldron',
    (b) => {
      b.block(band, 0, 0.104, 0, 0.756, 0.206, 0.694)
      b.block(0x806348, 0, 0.196, 0, 0.682, 0.097, 0.642)
      b.block(iron, 0, 0.505, 0, 0.313, 0.601, 0.33)
      ring(b, 0.307, 0.224, 0.163, brass, 10)
      ring(b, 0.656, 0.233, 0.084, gilt, 10)
      for (let i = 0; i < 4; i++)
        ring(b, 0.761 + i * 0.102, 0.257 + i * 0.072, 0.124, [band, brass, iron, bronze][i], 12, 0.139)
      ring(b, 1.126, 0.52, 0.073, gleam, 12)
      b.block(0x7a3026, 0, 1.09, 0, 0.738, 0.14, 0.746)
      for (let i = 0; i < 13; i++) {
        const x = Math.sin(i * 3.99) * 0.341,
          z = Math.cos(i * 1.9) * 0.317
        b.block(i % 3 === 0 ? 0xff9141 : 0x993827, x, 1.214, z, 0.142, 0.093, 0.145, 0.51, 0, i)
      }
    },
    true,
  )
}
