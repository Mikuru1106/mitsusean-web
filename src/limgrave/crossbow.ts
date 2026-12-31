import * as T from 'three'
import { model, sides } from './carve'

const ink = 0x211726,
  shade = 0x422837,
  wood = 0x773d37,
  honey = 0xb06a49
const brass = 0x965c38,
  gold = 0xe6af64,
  metal = 0x60586b,
  silver = 0xa7a1a8,
  white = 0xffe6ba
// Local origin is the web of the firing hand. The tiller points down +Z,
// string, bolt and repeating action are separately animated, including in
// the ally and enemy rigs. All dimensions are world units.
export function arbalest(heavy: boolean) {
  const group = new T.Group()
  const name = heavy ? 'moon' : 'pulley'
  const grip = heavy ? 0.514 : 0.481
  const span = heavy ? 0.628 : 0.494,
    centre = heavy ? 0.631 : 0.525
  const gilt = heavy ? 0xb7b5ac : 0xccc8bd,
    highlight = heavy ? 0xe6eff0 : white
  const channel = heavy ? 0x4a596e : 0x824836
  const stock = model(
    name + '-tiller',
    (b) => {
      // Curved stock, pistol grip and separate trigger guard.
      b.block(ink, 0, 0.075, 0.171, 0.148, 0.159, 0.986)
      b.block(wood, 0, 0.072, 0.142, 0.158, 0.096, 0.927)
      b.block(heavy ? 0x91664c : 0xb54e35, 0, 0.116, 0.178, 0.163, 0.055, 0.825)
      b.block(ink, 0, 0.061, -0.273, 0.168, 0.158, 0.233, 0, 0.167)
      b.block(heavy ? 0x78422c : 0x822c24, 0, 0.088, -0.271, 0.171, 0.098, 0.193, 0, 0.167)
      if(heavy) {
        b.block(ink,0,0.033,-0.43,0.176,0.17,0.216,0,.16)
        b.block(0x704331,0,.035,-.432,.186,.131,.208,0,.16)
        b.block(0xa57448,0,.078,-.43,.192,.028,.2,0,.16)
        b.block(steelDark,0,.021,-.546,.196,.19,.048,0,.16)
      }
      b.block(brass, 0, 0.047, -0.35, 0.177, 0.153, 0.04, 0, 0.167)
      b.block(gold, 0, 0.101, -0.347, 0.18, 0.034, 0.049, 0, 0.167)
      b.block(ink, 0, -0.038, -0.025, 0.106, 0.225, 0.089, 0, 0.46)
      b.block(honey, 0, -0.059, -0.034, 0.109, 0.132, 0.052, 0, 0.46)
      b.block(brass, 0, -0.073, 0.081, 0.034, 0.035, 0.138)
      b.block(gold, 0, -0.042, 0.142, 0.026, 0.086, 0.023, 0, 0.23)
      b.block(ink, 0, 0.152, 0.222, 0.141, 0.064, 0.996)
      for (const s of sides) {
        b.block(heavy ? silver : brass, 0.047 * s, 0.158, 0.228, 0.043, 0.055, 0.954)
        b.block(gilt, 0.054 * s, 0.183, 0.239, 0.029, 0.021, 0.895)
        b.block(steelDark, 0.074 * s, 0.063, 0.377, 0.049, 0.095, 0.284)
        for (const z of [0.03, 0.214, centre]) {
          b.block(shade, 0.07 * s, 0.075, z, 0.062, 0.154, 0.089)
          b.block(z === centre ? gold : brass, 0.079 * s, 0.091, z, 0.065, 0.126, 0.055)
          b.block(highlight, 0.097 * s, 0.109, z, 0.028, 0.047, 0.036)
        }
      }
      b.block(channel, 0, 0.203, 0.117, 0.153, 0.049, 0.259)
      b.block(gold, 0, 0.217, -0.013, 0.126, 0.066, 0.038)
      // Each recurved limb is a tapered inked ribbon with a raised inlay.
      for (const s of sides) {
        const count = heavy ? 17 : 14
        for (let j = 0; j < count; j++) {
          const u = (j + 0.5) / count,
            x = s * u * span
          const z = centre - 0.25 * u * u - 0.067 * u + 0.046 * Math.max(0, u - 0.776) * 4
          const slant = s * (0.075 + 0.76 * u - (u > 0.77 ? 0.46 : 0))
          const width = (heavy ? 0.133 : 0.096) - 0.054 * u
          const step = (span / count) * 1.51
          b.block(ink, x, 0.101, z, step, 0.1, width + 0.033, 0, 0, slant)
          b.block(heavy ? metal : steelDark, x, 0.118, z, step, 0.067, width, 0, 0, slant)
          b.block(
            u > 0.764 ? brass : silver,
            x,
            0.157,
            z - 0.002,
            step,
            0.018,
            width * 0.701,
            0,
            0,
            slant,
          )
          b.block(u > 0.792 ? gold : gilt, x, 0.168, z + width * 0.28, step, 0.016, 0.018, 0, 0, slant)
          if(!heavy) b.block(0x8d7572, x, 0.091,z-.025,step,.025,width*.94,0,0,slant)
          if (j === 2 || j === count - 3)
            b.block(highlight, x, 0.179, z, 0.035, 0.022, width + 0.021, 0, 0, slant)
        }
        const x = s * span
        b.block(ink, x, 0.133, centre - 0.267, 0.084, 0.106, 0.113, 0, 0, s * 0.38)
        b.block(brass, x, 0.158, centre - 0.267, 0.071, 0.081, 0.088, 0, 0, s * 0.38)
        b.block(highlight, x - 0.013 * s, 0.199, centre - 0.264, 0.03, 0.025, 0.039)
      }
      b.block(ink, 0, 0.114, centre, 0.232, 0.155, 0.146)
      b.block(brass, 0, 0.152, centre, 0.183, 0.101, 0.127)
      b.block(gilt, 0, 0.183, centre, 0.146, 0.063, 0.086)
      if (!heavy) {
        // Twin exposed gears, small enough for the fingers and cuff to read.
        for (const s of sides) {
          b.block(ink, 0.072 * s, 0.079, 0.245, 0.093, 0.163, 0.177, 0, Math.PI / 4)
          b.block(brass, 0.083 * s, 0.079, 0.245, 0.081, 0.137, 0.146, 0, Math.PI / 4)
          b.block(steelDark, 0.105 * s, 0.079, 0.245, 0.06, 0.105, 0.105, 0, Math.PI / 4)
          b.block(gold, 0.114 * s, 0.079, 0.245, 0.056, 0.073, 0.073)
          b.block(white, 0.13 * s, 0.091, 0.245, 0.047, 0.034, 0.033)
        }
      }
    },
    true,
  )
  group.add(stock)
  for (const s of sides) {
    const thread = model(
      name + '-cord',
      (b) => {
        b.block(ink, 0, 0, 0, 1, 0.03, 0.031)
        b.block(heavy ? 0x74605b : 0xb6a389, 0, 0.015, 0, 1, 0.016, 0.018)
      },
      true,
    )
    thread.name = s === 1 ? 'right-cord' : 'left-cord'
    group.add(thread)
  }
  const bolt = model(
    name + '-bolt',
    (b) => {
      b.block(ink, 0, 0.212, 0.382, 0.046, 0.044, 0.971)
      b.block(heavy ? 0xbadfea : 0xd8ab82, 0, 0.236, 0.344, 0.026, 0.027, 0.919)
      for (let i = 0; i < 5; i++) {
        const z = 0.756 + i * 0.028
        b.block(ink, 0, 0.217, z, 0.168 - i * 0.033, 0.077, 0.037)
        b.block(heavy ? 0x9fdbeb : silver, 0, 0.246, z, 0.128 - i * 0.024, 0.042, 0.035)
        b.block(highlight, 0.011, 0.269, z, 0.048 - i * 0.009, 0.018, 0.036)
      }
      for (const s of sides)
        b.block(heavy ? 0xa88661 : 0xba4442, 0.034 * s, 0.24, -0.051, 0.038, 0.079, 0.168, 0, 0, -s * 0.299)
    },
    true,
  )
  bolt.name = 'bolt'
  group.name = name
  group.add(bolt)
  if (!heavy) {
    const pawl = model(
      name + '-lever',
      (b) => {
        for (const s of sides) {
          b.block(ink, s * 0.134, 0, 0.055, 0.027, 0.061, 0.199)
          b.block(brass, s * 0.15, 0, 0.051, 0.023, 0.035, 0.168)
          b.block(white, s * 0.151, 0.008, 0.127, 0.024, 0.021, 0.036)
        }
        b.block(brass, 0, 0, 0.136, 0.288, 0.033, 0.026)
      },
      true,
    )
    pawl.name = 'pulley-lever'
    group.add(pawl)
    // The cord winds around the limb tips. Keep these pivots separate
    // from the ratchet at the grip so the two systems can move together.
    for (const s of sides) {
      const pulley = model(
        'tiller-pulley',
        (b) => {
          for (let j = 0; j < 4; j++) {
            const a = (j * Math.PI) / 4
            b.block(ink, 0, 0, 0, 0.194, 0.092, 0.082, 0, 0, a)
            b.block(brass, 0, 0.033, 0, 0.172, 0.038, 0.071, 0, 0, a)
            b.block(gold, 0, 0.052, 0, 0.17, 0.018, 0.069, 0, 0, a)
            b.block(steelDark, 0, 0.061, 0, 0.126, 0.013, 0.052, 0, 0, a)
          }
          b.block(gold, 0, 0.067, 0, 0.156, 0.021, 0.028)
          b.block(highlight, 0, 0.077, 0, 0.045, 0.032, 0.045, 0, 0, Math.PI / 4)
        },
        true,
      )
      pulley.name = s === 1 ? 'right-pulley' : 'left-pulley'
      pulley.position.set(s * span, 0.17, centre - 0.264)
      pulley.scale.setScalar(.77)
      group.add(pulley)
    }
  }
  group.userData.span = span
  group.userData.rest = centre - 0.264
  group.userData.pull = grip
  drawBow(group, 0, 0)
  return group
}
const steelDark = 0x4e4054
export function drawBow(o: T.Object3D, charge: number, kick: number, load = 0, loaded = true) {
  const { span, rest, pull } = o.userData
  if (!span) return
  const z = rest - pull * (0.634 + 0.295 * charge + 0.21 * load) * (1 - Math.min(1, kick * 1.37))
  const dif = rest - z
  for (let i = 1; i < 3; i++) {
    const s = i === 1 ? -1 : 1
    const thread = o.children[i]
    thread.position.set(0.5 * s * span, 0.187, z + dif * 0.5)
    thread.rotation.y = -s * Math.atan2(dif, span)
    thread.scale.x = Math.hypot(span, dif)
  }
  const arrow = o.children[3]
  arrow.visible = loaded && kick < 0.49
  // The bolt starts at .382 - .971 / 2. Its nock tracks the string until release.
  arrow.position.z = z - (0.382 - 0.971 / 2)
  const lever = o.children[4]
  if (lever) {
    lever.position.set(0, 0.091, 0.244)
    lever.rotation.x = -0.25 - kick * 0.94 + load * 1.68
    for (let i = 5; i <= 6; i++) o.children[i].rotation.y = ((i === 5 ? -1 : 1) * dif) / 0.097
  }
}
