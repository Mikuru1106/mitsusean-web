import { model, sides, type Carve } from './carve'

// Small, non-interactive details share the furniture's worn wood, parchment,
// bone and muted brass. Keep the brightest cyan reserved for usable loot.
const outline = 0x201a2b,
  brass = 0xae7240,
  gilding = 0xc89b5a
const bone = 0xc6a680,
  ridge = 0xe3c99c,
  shade = 0x856457
function folios(b: Carve) {
  for (let n = 0; n < 3; n++) {
    const angle = [-0.114, 0.171, -0.268][n],
      dx = [-0.044, 0.023, 0.112][n]
    const cover = [0x54313c, 0x344758, 0x724033][n],
      gleam = [0x92464b, 0x516980, 0xa46445][n]
    const len = 1.035 - 0.096 * n,
      width = 0.776 - 0.082 * n
    const base = 0.019 + n * 0.205
    const paint = (tint: number, x: number, y: number, z: number, w: number, h: number, d: number) =>
      b.block(
        tint,
        dx + x * Math.cos(angle) + z * Math.sin(angle),
        base + y,
        z * Math.cos(angle) - x * Math.sin(angle),
        w,
        h,
        d,
        0,
        0,
        angle,
      )
    paint(outline, 0, 0.097, 0, len, 0.208, width)
    paint(cover, 0, 0.109, 0, len + 0.012, 0.176, width + 0.027)
    paint(shade, 0.025, 0.116, 0.025, len - 0.058, 0.092, width - 0.021)
    paint(bone, 0.044, 0.108, 0.028, len - 0.086, 0.057, width - 0.024)
    paint(gleam, -len * 0.477, 0.122, 0.029, 0.068, 0.156, width + 0.012)
    for (const a of sides) {
      paint(gilding, -len * 0.493, 0.121, a * width * 0.348, 0.045, 0.176, 0.055)
      paint(brass, len * 0.464, 0.191, a * width * 0.422, 0.118, 0.037, 0.113)
    }
    if (n === 2) {
      paint(brass, 0, 0.207, 0, 0.272, 0.026, 0.219)
      paint(cover, 0, 0.219, 0, 0.204, 0.014, 0.151)
      paint(gilding, 0, 0.231, 0, 0.084, 0.017, 0.082)
      paint(0x993637, 0.156, 0.117, width * 0.544, 0.088, 0.019, 0.096)
      paint(0x703341, 0.156, 0.011, width * 0.595, 0.09, 0.232, 0.037)
    }
  }
}
function remains(b: Carve) {
  for (const s of sides) {
    const a = 0.54 * s
    b.block(shade, 0.047, 0.053, s * 0.23, 1.14, 0.103, 0.128, 0, 0, a)
    b.block(bone, 0.047, 0.086, s * 0.23, 1.097, 0.071, 0.115, 0, 0, a)
    for (const l of sides) {
      const x = 0.047 + l * 0.512 * Math.cos(a),
        z = s * 0.23 - l * 0.512 * Math.sin(a)
      b.gem(bone, x, 0.083, z, 0.208, 0.174, 0.164)
      b.gem(ridge, x, 0.119, z + 0.033, 0.146, 0.098, 0.118)
    }
  }
  for (let i = 0; i < 11; i++) {
    const radius = 0.351 * Math.sqrt(1 - ((i - 4.4) / 6.15) ** 2)
    const y = 0.162 + i * 0.057
    b.block(
      i < 3 ? shade : i < 7 ? 0xad8967 : 0xc3a583,
      -0.057,
      y,
      -0.04,
      2 * radius + 0.039,
      0.076,
      1.68 * radius + 0.035,
    )
    b.block(
      i < 4 ? shade : i > 8 ? ridge : bone,
      -0.057,
      y + 0.013,
      -0.032,
      2 * radius,
      0.064,
      1.743 * radius + 0.028,
    )
    b.block(
      i < 3 ? shade : i > 8 ? bone : ridge,
      -0.063,
      y + 0.012,
      radius * 0.859 - 0.011,
      radius * 1.426,
      0.062,
      0.079,
    )
  }
  for (const s of sides) {
    const x = -0.057 + s * 0.144
    b.gem(shade, x, 0.375, 0.313, 0.301, 0.278, 0.063)
    b.gem(outline, x, 0.357, 0.33, 0.259, 0.211, 0.081)
    b.block(outline, x, 0.339, 0.347, 0.145, 0.115, 0.061)
    b.block(ridge, x, 0.46, 0.352, 0.225, 0.07, 0.053, 0.21 * s)
    b.gem(bone, x + s * 0.061, 0.242, 0.304, 0.171, 0.098, 0.121)
    for (let i = 0; i < 2; i++)
      b.block(i ? bone : ridge, -0.057 + s * (0.036 + i * 0.084), 0.145, 0.294, 0.066, 0.135, 0.083)
  }
  b.gem(outline, -0.057, 0.231, 0.342, 0.103, 0.113, 0.064)
  b.block(shade, -0.181, 0.656, 0.18, 0.034, 0.115, 0.047, -0.373)
  b.gem(bone, 0.392, 0.128, 0.181, 0.156, 0.112, 0.133)
}
function lichen(b: Carve) {
  for (let i = 0; i < 8; i++) {
    const j = i * 2.406
    b.block(
      i % 2 ? 0x494742 : 0x665740,
      0.328 * Math.cos(j),
      0.029,
      0.273 * Math.sin(j),
      0.35,
      0.075,
      0.14,
      0,
      0,
      j,
    )
    b.block(
      0x777144,
      0.31 * Math.cos(j),
      0.093,
      0.274 * Math.sin(j),
      0.07,
      0.178,
      0.054,
      0.54 * Math.cos(j),
    )
  }
}
function toadstools(b: Carve) {
  lichen(b)
  for (const [x, z, h, r, slant] of [
    [-0.21, -0.08, 0.54, 0.275, -0.123],
    [0.273, -0.24, 0.412, 0.243, 0.181],
    [0.216, 0.237, 0.254, 0.192, -0.21],
    [-0.345, 0.201, 0.217, 0.122, 0.094],
  ]) {
    b.block(shade, x, h * 0.493, z, r * 0.546, h, r * 0.531, slant)
    b.block(bone, x - 0.022, h * 0.484, z + 0.034, r * 0.357, h * 0.885, r * 0.487, slant)
    for (let i = 0; i < 5; i++) {
      const rad = r * [0.81, 1, 0.927, 0.744, 0.513][i]
      const y = h + i * r * 0.248,
        cx = x - Math.sin(slant) * y
      b.block(
        [0x64323a, 0x7f3640, 0x9e4542, 0xb15442, 0xc9744b][i],
        cx,
        y,
        z,
        rad * 1.968,
        r * 0.252,
        rad * 1.67,
        slant,
      )
      if (i === 2 || i === 4)
        b.block(
          0xedbc87,
          cx + (i === 2 ? 0.51 : -0.173) * rad,
          y,
          z + 0.835 * rad,
          r * 0.267,
          0.225 * r,
          0.184 * r,
        )
    }
  }
}
function shards(b: Carve) {
  const ramp = [0x41667c, 0x558999, 0x75b2b2, 0x92cdda, 0xc6e4db]
  for (let i = 0; i < 7; i++) {
    const a = i * 2.36
    b.gem(i % 2 ? 0x253044 : 0x41374d, 0.331 * Math.cos(a), 0.085, 0.278 * Math.sin(a), 0.346, 0.218, 0.197)
  }
  for (const [x, z, h, w, tilt] of [
    [-0.26, -0.08, 0.849, 0.242, 0.342],
    [0.028, -0.171, 1.073, 0.282, -0.047],
    [0.244, 0.088, 0.628, 0.206, -0.384],
    [-0.134, 0.189, 0.491, 0.162, 0.148],
  ]) {
    const steps = 13
    for (let i = 0; i < steps; i++) {
      const y = ((i + 0.5) * h) / steps,
        u = i / steps
      const r = w * (u < 0.664 ? 0.979 : (1 - u) * 2.72),
        cx = x - y * Math.sin(tilt)
      b.block(i < 2 ? outline : 0x2b4155, cx, y, z, r + 0.027, h / steps + 0.015, r, tilt)
      b.block(
        ramp[Math.floor(u * 3.1)],
        cx + r * 0.172,
        y,
        z + r * 0.363,
        r * 0.563,
        h / steps + 0.014,
        r * 0.422,
        tilt,
      )
      b.block(
        ramp[1 + Math.floor(u * 3.1)],
        cx - r * 0.254,
        y,
        z + r * 0.413,
        r * 0.479,
        h / steps + 0.014,
        r * 0.435,
        tilt,
      )
      if (i > 6)
        b.block(ramp[4], cx - r * 0.233, y, z + r * 0.624, 0.034, h / steps + 0.01, r * 0.158, tilt)
    }
  }
}
const make = { books: folios, bones: remains, mushrooms: toadstools, crystals: shards }
export type Detail = keyof typeof make
export function stillLife(kind: Detail) {
  return model('weathered-' + kind, make[kind], true)
}
