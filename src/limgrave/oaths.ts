import * as T from 'three'
import { model, sides } from './carve'
import { upright } from './depth'
import { residentModel } from './cast'
import { pitch } from './hero'
import { treasure } from './relic-art'
import { glow, ground, ring, shadow, type Visual } from './objects'
import { visibleSite, type Site } from './covenant'
import type { Run } from './game'
import { dist, random, toward } from './routes'

export function embers() {
  return model(
    'dormant-grace',
    (b) => {
      const rng = random(4533)
      for (let j = 0; j < 28; j++) {
        const a = j * 2.39,
          d = Math.sqrt(rng()) * 0.62
        b.block(
          [0x584437, 0x846342, 0x605145, 0x9d8261][j % 4],
          d * Math.cos(a),
          0.054 + 0.113 * (1 - d),
          d * Math.sin(a),
          0.22,
          0.099 + rng() * 0.066,
          0.12,
          0,
          0,
          a,
        )
      }
      for (let j = 0; j < 34; j++) {
        const a = j * 0.417,
          d = 0.119 + 0.052 * (j % 10)
        b.block(
          [0xa67233, 0xe1b96e, 0x8f6038, 0xf7d484][j % 4],
          d * Math.cos(a),
          0.15 + 0.08 * (1 - d),
          d * Math.sin(a),
          0.041,
          0.043,
          0.28,
          0,
          0.11,
          -a,
        )
      }
      for (let j = 0; j < 9; j++)
        b.block(
          j < 5 ? 0xeab749 : 0xffdc85,
          0.074 * Math.cos(j * 0.68),
          0.237 + j * 0.05,
          0,
          0.105 - j * 0.009,
          0.095,
          0.056,
          Math.sin(j * 0.72) * 0.7,
        )
    },
    true,
  )
}
function sapling() {
  return model(
    'gilded-sapling',
    (b) => {
      const rng = random(55195)
      for (const s of sides)
        for (let j = 0; j < 5; j++) {
          const a = 1.36 * j,
            d = 0.19 + j * 0.034
          b.block(0x9c6529, Math.sin(a) * d, 0.08, Math.cos(a) * d, 0.074, 0.11, d * 2, s * 0.34, 0.14, a)
        }
      const twig = (
        x: number,
        y: number,
        z: number,
        angle: number,
        len: number,
        diameter: number,
        depth: number,
      ) => {
        const dx = Math.sin(angle) * len,
          dy = Math.cos(angle) * len
        b.block(
          depth > 1 ? 0xb87228 : 0xe7a733,
          x + dx * 0.5,
          y + dy * 0.5,
          z,
          diameter,
          len + diameter * 0.46,
          diameter,
          -angle,
        )
        b.block(
          0xffdf76,
          x + dx * 0.5 + diameter * 0.21,
          y + dy * 0.5,
          z + diameter * 0.5,
          diameter * 0.24,
          len,
          diameter * 0.27,
          -angle,
        )
        if (depth > 0) {
          for (const s of sides)
            twig(
              x + dx,
              y + dy,
              z + (rng() - 0.5) * 0.33,
              angle * 0.74 + s * (0.34 + rng() * 0.81),
              len * (0.61 + 0.14 * rng()),
              diameter * 0.74,
              depth - 1,
            )
        } else {
          for (let j = 0; j < 14; j++) {
            const u = rng(),
              v = rng(),
              a = Math.PI * 2 * rng()
            const tint = (v < 0.41 ? [0xc2771f, 0xda9729, 0xefaf36] : [0xf9bf33, 0xffd961, 0xffea8b])[j % 3]
            b.block(
              tint,
              x + dx + Math.sin(a) * u * 0.33,
              y + dy + v * 0.39 - 0.15,
              z + Math.cos(a) * u * 0.27,
              0.125,
              0.08,
              0.078,
              0.52 * Math.sin(a),
            )
          }
        }
      }
      twig(0, 0.04, 0, 0.08, 0.89, 0.163, 4)
      for (const s of sides) twig(0, 0.61, 0.02, s * 0.93, 0.51, 0.095, 2)
    },
    true,
  )
}
function runicLine() {
  return model(
    'summon-sign',
    (b) => {
      const rng = random(18)
      for (let row = 0; row < 3; row++)
        for (let j = 0; j < 8; j++) {
          const x = (j - 3.45) * 0.189 + (row % 2) * 0.092,
            z = (row - 1) * 0.245
          b.block(0xae6e24, x, 0.034, z, 0.24, 0.018, 0.152, 0, 0, 0.05)
          b.block(0xffda58, x, 0.052, z, 0.054, 0.018, 0.25, 0, 0, rng() * 1.64 - 0.73)
          b.block(
            0xfff6c2,
            x - 0.043,
            0.069,
            z + 0.04,
            0.16,
            0.018,
            0.044,
            0,
            0,
            rng() * 1.32 - 0.66,
          )
        }
    },
    true,
  )
}
export function waymark(g: Run, s: Site): Visual {
  const root = new T.Group()
  root.position.set(s.x, 0, s.z)
  const seed = s.kind === 'seed',
    sign = s.kind === 'sign',
    tear = s.kind === 'tear'
  const lit = glow(
    sign ? 0xfbc245 : tear ? 0x8de3ee : 0xffc342,
    seed ? 3.16 : 2.59,
  )
  const plinth = shadow(seed ? 2.67 : 1.69)
  const insignia = ground(ring, tear ? 0xa3e3ec : 0xfade83, 0.069, 0.59)
  const art = seed
    ? sapling()
    : tear
        ? model(
            'drop-of-light',
            (b) => {
              b.gem(0xbf9c61, 0, 0.09, 0, 0.8, 0.8, 0.081)
              b.gem(0xe8d19a, 0, 0.12, 0.08, 0.57, 0.57, 0.066)
              b.gem(0x8bb5cf, 0, 0.135, 0.12, 0.36, 0.36, 0.054)
            },
            true,
          )
        : runicLine()
  const pendant = seed
    ? treasure(1)
    : tear
      ? model(
          'blessed-tear',
          (b) => {
            for (let i = 0; i < 15; i++) {
              const u = i / 15,
                w = 0.19 * Math.pow(Math.sin(u * Math.PI), 0.484) * (1.5 - u)
              b.block(i < 5 ? 0x82a6ba : 0xbbd9d5, 0, i * 0.047 - 0.34, 0, w * 2, 0.053, w)
              b.block(0xffe4a5, -w, i * 0.047 - 0.34, 0.062, 0.041, 0.052, 0.067)
              b.block(0xfff2c9, w, i * 0.047 - 0.34, 0.064, 0.046, 0.052, 0.047)
            }
            b.gem(0xfffedc, 0, -0.07, 0.143, 0.155, 0.241, 0.068)
          },
          true,
        )
      : null
  if (tear) art.rotation.x = -Math.PI * 0.5
  if (seed) art.userData.anchored = true
  if (sign) art.rotation.y = 0.21
  if (pendant) {
    pendant.rotation.x = -pitch
    root.add(pendant)
  }
  if (seed) {
    pendant!.scale.setScalar(0.96)
    pendant!.position.z = 0.56
  }
  root.add(art, lit, plinth, insignia)
  const ally = sign ? residentModel(4, 2.21) : undefined
  const coil = ally ? upright(ally.root) : undefined
  const castShade = coil ? shadow(1.88) : undefined
  const partner = { x: s.x + 1.71, z: s.z - 0.32 }
  if (coil && castShade) {
    castShade.position.x = coil.matrix.elements[12] = partner.x - s.x
    castShade.position.z = coil.matrix.elements[14] = partner.z - s.z
    coil.matrixWorldNeedsUpdate = true
    root.add(coil, castShade)
  }
  return {
    root,
    update(t, _dt, light) {
      root.visible = visibleSite(g, s) || seed
      const engaged = sign && g.path.sign
      const arrival = g.rite?.kind === 'summon' ? T.MathUtils.smoothstep(g.rite.age, 0.81, 1.49) : 1
      const near = dist(g.player, s) < s.reach + 0.25
      const w = 0.5 + 0.5 * Math.sin(t * 3.42)
      if (pendant) {
        pendant.visible = !g.room.found
        pendant.position.y = 0.77 + 0.103 * w
      }
      insignia.visible = (sign || tear || seed) && !g.room.found
      insignia.scale.setScalar((sign ? 0.92 : 0.68) + w * 0.08)
      lit.position.y = seed ? 1.79 : tear ? 0.92 : engaged ? 1.12 : 0.19
      lit.material.opacity = (0.22 + w * 0.081 + (near ? 0.108 : 0)) * (g.room.found ? 0.24 : 1)
      if (ally && coil) {
        const f = toward(partner, g.player)
        castShade!.visible = coil.visible = engaged
        if (engaged) {
          const h = 1 - arrival
          coil.position.y = 0
          ally.root.position.y = 0.056 + 0.046 * w
          ally.animate(t, f.x, 0, -h * 0.6, f.z, true, light(s))
          ally.root.rotation.z = h * 0.21
          lit.material.opacity = 0.48 + 0.49 * h
        }
      }
    },
  }
}
