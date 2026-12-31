import { model, sides } from './carve'
// These meshes pivot around the weapon hand in the view plane. Negative Y
// follows a hanging arm. Both the leading bevel and spine are readable at 48px.
const line = 0x211728,
  iron = 0x4c4658,
  brass = 0xa36744,
  edge = 0xe1b267,
  light = 0xffdf9b
export function soldierEdge(type: 'knife' | 'sword' | 'great' | 'axe') {
  return model(
    'troop-' + type,
    (b) => {
      const axe = type === 'axe',
        thick = type === 'great',
        knife = type === 'knife'
      const w = thick ? 0.212 : knife ? 0.111 : 0.146
      const l = thick ? 1.54 : knife ? 0.483 : axe ? 0.63 : 1.05
      b.block(line, 0, 0, 0, 0.096, 0.51, 0.089)
      b.block(0x664041, 0, 0, 0.02, 0.073, 0.45, 0.074)
      for (let i = -2; i < 3; i++)
        b.block(i === 2 ? brass : 0xad6e48, 0, i * 0.073, 0.055, 0.081, 0.028, 0.031, -0.22)
      b.gem(line, 0, 0.262, 0, 0.145, 0.145, 0.115)
      b.gem(edge, 0, 0.262, 0.027, 0.107, 0.107, 0.105)
      if (axe) {
        b.block(line, 0, -0.46, 0, 0.105, 0.7, 0.123)
        b.block(0x986344, 0, -0.45, 0.026, 0.072, 0.63, 0.1)
        for (let i = 0; i < 12; i++) {
          const y = -0.312 - i * 0.047,
            extent = 0.21 + 0.093 * (1 + Math.cos(i * 0.571))
          b.block(line, -0.029, y, 0.02, extent * 1.68, 0.062, 0.096)
          b.block(i === 0 || i === 11 ? 0x655969 : iron, -0.02, y, 0.048, extent * 1.54, 0.051, 0.084)
          b.block(i < 7 ? 0xb6ada3 : 0xe6d5b9, -0.78 * extent, y, 0.072, 0.058, 0.054, 0.065)
          b.block(i < 7 ? 0xc2925b : 0x80533e, 0.601 * extent, y, 0.067, 0.049, 0.054, 0.078)
        }
        b.gem(edge, 0, -0.56, 0.09, 0.219, 0.223, 0.13)
        b.gem(brass, 0, -0.56, 0.111, 0.121, 0.121, 0.136)
        b.backFace()
        return
      }
      const guard = knife ? 0.308 : thick ? 0.67 : 0.452
      b.block(line, 0, -0.195, 0.032, guard, 0.11, 0.149)
      b.block(edge, 0, -0.192, 0.062, guard - 0.035, 0.054, 0.122)
      for (const sign of sides) {
        b.gem(brass, guard * 0.449 * sign, -0.195, 0.063, 0.093, 0.089, 0.138)
        b.gem(light, guard * 0.449 * sign, -0.19, 0.076, 0.048, 0.052, 0.141)
      }
      const n = Math.round(l * 29)
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1),
          a = w * (t < 0.802 ? 1 : 0.19 + (0.81 * (1 - t)) / 0.198)
        const x = knife ? -0.086 * t * t : 0,
          y = -0.264 - (i * l) / n
        b.block(line, x, y, 0.034, a + 0.054, 0.048, 0.079)
        b.block(t > 0.48 ? 0xa49b94 : 0x7d7880, x - a * 0.237, y, 0.052, a * 0.57, 0.041, 0.077)
        b.block(t > 0.55 ? 0x787488 : 0x4c4759, x + a * 0.272, y, 0.052, a * 0.471, 0.041, 0.077)
        b.block(t > 0.48 ? 0xffebce : 0xe7ccb0, x - a * 0.5, y, 0.092, 0.029, 0.042, 0.018)
      }
      b.gem(brass, 0, -0.219, 0.109, w * 1.2, w * 1.39, 0.075)
      b.gem(light, 0, -0.226, 0.119, w * 0.66, w * 0.61, 0.076)
      b.backFace()
    },
    true,
  )
}
// A curved, split steel face. Each half meets the raised spine and folds
// back toward the riveted rim. The red inset matches the knight's mantle.
export function kiteGuard() {
  return model(
    'war-kite',
    (b) => {
      const count = 26,
        dh = 1.26 / count
      for (let i = 0; i < count; i++) {
        const y = 0.61 - i * dh
        const w = 0.472 - (i <= 3 ? 0.145 * (1 - i / 3) : i > 13 ? 0.388 * Math.pow((i - 13) / 12, 1.35) : 0)
        b.block(line, 0, y, -0.017, w * 2 + 0.043, dh + 0.037, 0.133)
        if (i > 0 && i < count - 1) {
          b.block(i < 3 ? brass : i < 14 ? 0x68403b : 0x432539, 0, y, -0.076, w * 1.86, dh + 0.012, 0.078)
          if (i === 7 || i === 15) b.block(0xad6e45, 0, y, -0.119, w * 1.88, 0.066, 0.032)
        }
        b.block(i < 3 ? 0xd69e60 : i > 18 ? 0x785041 : 0x906347, 0, y, 0.042, w * 2, dh + 0.009, 0.134)
        if (i === 0 || i === count - 1) continue
        for (const s of sides) {
          const l = s < 0
          const a =
            i < 9 ? (l ? 0x766879 : 0x564959) : i < 18 ? (l ? 0x584f64 : 0x393244) : l ? 0x493c50 : 0x302635
          const k = w - 0.065
          const rake = s * 0.199
          b.block(a, s * k * 0.51, y, 0.121, k * 1.034, dh + 0.003, 0.068, 0, 0, rake)
          const lip = i === 1 || i === 3 || i === 13 || i === 21
          b.block(
            lip ? 0xffdea0 : l ? (i < 14 ? 0xe9b973 : 0xb0794d) : 0xb17b51,
            s * (w - 0.029),
            y,
            0.103,
            0.041,
            dh + 0.009,
            0.06,
          )
          if (i > 2 && i < 19 && w > 0.206) {
            const half = Math.min(k - 0.057, 0.164 + (i <= 7 ? 0.019 * (i - 7) : -0.012 * (i - 7)))
            b.block(
              l ? (i < 10 ? 0x932f40 : 0x782b3d) : 0x562638,
              half * 0.5 * s,
              y,
              0.189,
              half + 0.018,
              dh + 0.004,
              0.032,
              0,
              0,
              rake,
            )
            b.block(l ? 0xd39b5d : 0x9f603d, s * half, y, 0.19 - 0.048 * half, 0.026, dh + 0.008, 0.035)
          }
        }
        b.block(i < 10 ? 0xe4ab5c : 0x9b613c, 0, y, 0.212, 0.055, dh + 0.009, 0.045)
        b.block(i < 12 ? 0xffdd90 : 0xcf904e, -0.016, y, 0.235, 0.021, dh + 0.008, 0.024)
      }
      // Crown strip and swept wings frame a garnet, rather than a flat decal.
      for (const s of sides) {
        b.block(0xf2c47a, s * 0.169, 0.6, 0.127, 0.349, 0.041, 0.051, s * -0.067)
        for (const [x, y] of [
          [0.34, 0.46],
          [0.36, 0.18],
          [0.358, -0.052],
          [0.25, -0.31],
        ]) {
          b.gem(line, x * s, y, 0.17, 0.082, 0.085, 0.05)
          b.gem(edge, x * s - 0.009, y + 0.013, 0.19, 0.057, 0.06, 0.031)
        }
        for (let j = 0; j < 3; j++) {
          b.block(
            0x6e4336,
            s * (0.205 - j * 0.028),
            0.154 - j * 0.077,
            0.221,
            0.253 - j * 0.036,
            0.055,
            0.046,
            s * (0.55 + j * 0.098),
          )
          b.block(
            j === 0 ? 0xffda8c : edge,
            s * (0.205 - j * 0.028),
            0.18 - j * 0.077,
            0.24,
            0.264 - j * 0.044,
            0.034,
            0.034,
            s * (0.55 + j * 0.098),
          )
        }
      }
      b.gem(line, 0, 0.084, 0.239, 0.353, 0.354, 0.061)
      b.gem(brass, 0, 0.094, 0.269, 0.293, 0.302, 0.051)
      b.gem(edge, -0.01, 0.112, 0.292, 0.248, 0.264, 0.048)
      b.gem(0x732639, 0, 0.096, 0.316, 0.164, 0.179, 0.031)
      b.gem(0xd35443, -0.02, 0.113, 0.331, 0.094, 0.1, 0.037)
      b.gem(light, -0.032, 0.131, 0.35, 0.047, 0.048, 0.027)
      b.gem(edge, 0, -0.378, 0.25, 0.117, 0.117, 0.032)
      b.gem(light, 0, 0.47, 0.23, 0.089, 0.089, 0.063)
    },
    true,
  )
}

// Socket at the handle. Contact is the bottom of the striking face,
// (0.63, -0.25, 0). The anvil and the character share this coordinate frame.
export function forgeHammer() {
  return model(
    'smiths-hammer',
    (b) => {
      b.block(line, 0.164, 0, 0, 1.163, 0.116, 0.107)
      b.block(0x86433c, 0.189, 0.014, 0.024, 1.136, 0.07, 0.107)
      b.block(0xdb9059, 0.239, 0.024, 0.086, 0.59, 0.025, 0.03)
      for (let k = 0; k < 6; k++) {
        b.block(k % 2 === 1 ? 0x64333b : brass, -0.33 + k * 0.129, -0.002, 0.051, 0.056, 0.086, 0.064, 0.321)
      }
      b.block(line, -0.397, 0, 0, 0.108, 0.184, 0.151)
      b.block(edge, -0.393, 0.015, 0.049, 0.062, 0.129, 0.087)
      b.block(line, 0.63, 0.013, 0, 0.414, 0.526, 0.316)
      b.block(0x554253, 0.63, 0.019, 0.034, 0.354, 0.476, 0.329)
      b.block(0x8e6a68, 0.608, 0.071, 0.084, 0.339, 0.284, 0.269)
      b.block(0xc18e6b, 0.506, 0.068, 0.176, 0.064, 0.296, 0.118)
      for (const s of sides) {
        b.block(line, 0.632, 0.207 * s, 0, 0.482, 0.127, 0.378)
        b.block(0x765766, 0.622, 0.202 * s, 0.061, 0.431, 0.079, 0.329)
        b.block(s === 1 ? 0xe7b687 : 0xc38354, 0.621, 0.219 * s, 0.227, 0.386, 0.027, 0.036)
        for (const x of [0.503, 0.729]) b.gem(light, x, 0.199 * s, 0.251, 0.035, 0.032, 0.024)
      }
      b.gem(0x492438, 0.643, 0.025, 0.231, 0.183, 0.172, 0.047)
      b.gem(0xba7142, 0.643, 0.037, 0.261, 0.134, 0.118, 0.032)
      b.gem(light, 0.626, 0.054, 0.287, 0.079, 0.075, 0.025)
    },
    true,
  )
}

export function forgeBlock() {
  return model(
    'working-anvil',
    (b) => {
      // A splayed iron base with a pair of bronze dogs biting a timber footing.
      b.block(line, 0, 0.084, 0, 0.88, 0.168, 0.36)
      b.block(0x57383b, 0, 0.082, 0.029, 0.827, 0.121, 0.342)
      for (let i = 0; i < 7; i++) {
        const x = -0.36 + 0.12 * i
        b.block(i === 1 || i === 5 ? 0x895442 : 0x67423a, x, 0.078, 0.202, 0.097, 0.098, 0.036)
        b.block(i < 4 ? 0xae6945 : 0x77483e, x, 0.116, 0.221, 0.074, 0.019, 0.018)
      }
      for (const s of sides) {
        b.block(0x392739, 0.28 * s, 0.09, 0.207, 0.104, 0.169, 0.057)
        b.block(0x987159, 0.28 * s, 0.105, 0.232, 0.073, 0.122, 0.018)
        b.gem(light, 0.28 * s, 0.121, 0.247, 0.044, 0.044, 0.025)
      }
      const plates = [
        [0.165, 0.047, 0.817, 0x2c2230],
        [0.201, 0.039, 0.732, 0x99705d],
        [0.238, 0.052, 0.566, 0x5b4855],
        [0.281, 0.039, 0.49, 0x423240],
        [0.331, 0.061, 0.536, 0x342836],
        [0.379, 0.05, 0.743, 0x463345],
        [0.421, 0.056, 0.921, 0x574852],
        [0.468, 0.043, 1, 0x796371],
        [0.506, 0.042, 1.022, 0xab8e85],
        [0.532, 0.025, 1.018, 0xe3b196],
      ]
      for (const [y, h, w, c] of plates) {
        b.block(line, 0, y, 0, w + 0.043, h + 0.023, 0.296)
        b.block(c, 0, y, 0.055, w, h + 0.006, 0.222)
        b.block(y < 0.33 ? 0x654858 : 0x705563, -w * 0.354, y, 0.17, w * 0.25, h, 0.019)
        b.block(y < 0.45 ? 0x382836 : 0x786072, w * 0.363, y, 0.17, w * 0.218, h, 0.018)
      }
      for (let i = 0; i < 6; i++) {
        const y = 0.423 + i * 0.009,
          x = 0.472 + i * 0.047
        b.block(line, x, y, 0.002, 0.064, 0.205 - 0.029 * i, 0.237 - 0.029 * i)
        b.block(i < 3 ? 0x796377 : 0x645365, x, y + 0.004, 0.028, 0.051, 0.166 - 0.027 * i, 0.219 - 0.029 * i)
        b.block(i < 4 ? 0xba9288 : 0x89707b, x, 0.493 - i * 0.003, 0.071, 0.052, 0.034, 0.101 - 0.013 * i)
      }
      // Tempering colours and short hammer marks catch the warm billet.
      b.block(0x9f513d, 0.062, 0.541, 0.115, 0.62, 0.046, 0.124)
      b.block(0xe99049, 0.046, 0.56, 0.136, 0.487, 0.042, 0.105)
      b.block(0xffc96c, 0.08, 0.571, 0.16, 0.368, 0.038, 0.094)
      b.block(0xfff8ab, 0.053, 0.589, 0.174, 0.163, 0.043, 0.09)
      for (const [x, y] of [
        [-0.4, 0.499],
        [-0.28, 0.467],
        [0.378, 0.498],
        [0.121, 0.416],
        [-0.074, 0.419],
      ]) {
        b.block(0x563d50, x, y, 0.196, 0.061, 0.027, 0.019, 0.7)
        b.block(0xe8b183, x + 0.021, y - 0.015, 0.198, 0.047, 0.019, 0.014, 0.7)
      }
      b.gem(line, 0, 0.282, 0.184, 0.156, 0.156, 0.062)
      b.gem(edge, 0, 0.291, 0.207, 0.113, 0.119, 0.06)
      b.gem(0x865145, 0, 0.291, 0.232, 0.057, 0.062, 0.039)
    },
    true,
  )
}

export function riderAegis() {
  return model(
    'rider-ward',
    (b) => {
      for (let i = -17; i <= 17; i++) {
        const y = i * 0.039,
          x = Math.sqrt(1 - (i / 17.8) ** 2)
        b.block(line, 0, y, 0, x * 1.15, 0.064, 0.12)
        if (Math.abs(i) > 16) continue
        b.block(i > 5 ? 0xffdb83 : i > 0 ? 0xd79d45 : 0x8a5325, 0, y, 0.052, x * 1.15 - 0.048, 0.044, 0.14)
        b.block(i > 0 ? 0x684927 : 0x47312a, 0, y, 0.104, x * 1.15 - 0.151, 0.044, 0.095)
        if (Math.abs(i) < 13)
          b.block(i > 0 ? 0x936128 : 0x74502d, 0, y, 0.137, x * 1.15 - 0.253, 0.041, 0.079)
      }
      b.block(edge, 0, 0, 0.181, 0.051, 0.87, 0.061)
      for (const s of sides) {
        for (let j = 0; j < 3; j++) {
          b.block(j === 0 ? light : edge, 0.12 * s, 0.197 - 0.13 * j, 0.188, 0.31, 0.034, 0.048, 0.643 * s)
          b.block(brass, s * (0.225 + j * 0.03), 0.339 - 0.13 * j, 0.178, 0.046, 0.14, 0.045, -s * 0.36)
          b.gem(edge, s * (0.225 + j * 0.03), 0.38 - 0.13 * j, 0.212, 0.071, 0.097, 0.053)
          b.block(0xe4b666, 0.083 * s, -0.24 - 0.075 * j, 0.186, 0.243, 0.032, 0.041, -0.8 * s)
        }
      }
      b.gem(light, 0, 0.437, 0.236, 0.115, 0.18, 0.085)
    },
    true,
  )
}
export function roundGuard() {
  return model(
    'road-guard',
    (b) => {
      for (let i = -14; i <= 14; i++) {
        const y = i * 0.035,
          r = 0.035 * Math.sqrt(14.55 ** 2 - i * i)
        b.block(line, 0, y, 0, 2 * r + 0.026, 0.048, 0.107)
        if (Math.abs(i) < 14)
          b.block(
            Math.abs(i) === 6 ? brass : i > 0 ? 0x693f43 : 0x532c33,
            0,
            y,
            -0.064,
            r * 1.832,
            0.049,
            0.047,
          )
        b.block(i > 7 ? edge : brass, 0, y, 0.041, 2 * r - 0.026, 0.04, 0.093)
        if (Math.abs(i) < 13) {
          const k = 0.035 * Math.sqrt(12.52 ** 2 - i * i)
          b.block(i > 5 ? 0x686072 : i < -5 ? 0x393144 : 0x53485c, 0, y, 0.067, 2 * k, 0.039, 0.092)
          b.block(i > 0 ? 0xe1ae61 : 0xa86d49, 0, y, 0.112, 0.046, 0.038, 0.076)
        }
      }
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4
        b.gem(edge, 0.379 * Math.cos(a), 0.379 * Math.sin(a), 0.143, 0.068, 0.073, 0.042)
      }
      b.gem(line, 0, 0, 0.148, 0.43, 0.43, 0.101)
      b.gem(brass, 0, 0, 0.172, 0.366, 0.366, 0.1)
      b.gem(edge, -0.03, 0.034, 0.201, 0.249, 0.249, 0.093)
      b.gem(light, -0.043, 0.063, 0.219, 0.107, 0.107, 0.103)
    },
    true,
  )
}
// A short, overlapping collar hides the junction between wrist and dragon
// even when the neck turns to track a sweep.
export function graftCuff() {
  return model(
    'graft-socket',
    (b) => {
      for (let i = -7; i <= 7; i++) {
        const y = i * 0.054
        const wide = 0.322 * Math.sqrt(1 - (i / 7.5) ** 2)
        b.block(0x241327, 0, y, 0.002, wide * 2 + 0.065, 0.074, 0.38)
        b.block(i > 4 ? 0xb47947 : i < -2 ? 0x643042 : 0x924636, -0.022, y, 0.075, wide * 2, 0.063, 0.274)
        if (i % 3 === 0) {
          b.gem(i > 0 ? 0xe2ae65 : 0xa47348, -wide * 0.697, y, 0.207, 0.145, 0.136, 0.091)
          b.gem(0x623445, wide * 0.604, y, 0.207, 0.141, 0.137, 0.081)
        }
      }
    },
    true,
  )
}
