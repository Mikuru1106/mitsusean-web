// Rebuild the clothing under the arm at bake time. The original painted
// breastplate, buckles, hair, cloak and embroidery stay in one silhouette.
// Units are relative to the centre line and full height of each drawing.
export function fitted(id: number) {
  return (
    id === 1 ||
    id === 4 ||
    id === 5 ||
    id === 8 ||
    id === 9 ||
    id === 10 ||
    id === 22 ||
    id === 23 ||
    id === 24
  )
}
const line = 0x231627
export function lining(id: number, view: number, x: number, y: number) {
  const side = view === 1,
    diag = view > 2,
    back = view === 2 || view === 4
  const width = side ? 0.788 : diag ? 0.905 : 1
  const a = Math.abs(x / width)
  const fold = (Math.floor((x + 0.52) * 14 + 0.28 * y) + 14) % 3
  const dark = fold === 0 || x > 0.078
  const band = (u: number, d: number) => Math.abs(y - u) < d
  if (id === 5) {
    if (y > 0.615) return y > 0.651 ? 0x7a4132 : 0xbc7b38
    return a > 0.147 ? 0x483040 : 0x9c5f32
  }
  if (id === 9) {
    // The arm nearest the viewer lies over several rows of mantle, while
    // the outer sleeve on a three-quarter view borders open air.
    if (view === 3 && x > 0.139 + (0.422 - y) * 0.111 && y < 0.476) return 0
    const rim = 0.337 + (0.39 - y) * 0.399
    if (!side && a > rim) return 0
    if (!side && a > rim - 0.012) return line
    if (x < -0.123 || a > 0.183 || back || side) {
      const q = 21 * x + 3.6 * y + 1.2 * Math.sin(9 * y)
      const crease = 0.67 * Math.sin(q * 1.59) + 0.53 * Math.cos(q * 0.914 + 1.61)
      const drape = y + 0.058 * Math.abs(Math.sin(q * 1.53)) + 0.036 * (a - 0.24)
      if (drape < 0.146) return line
      if (drape < 0.223) return crease > 0.34 ? 0x943636 : crease < -0.41 ? 0x421c31 : 0x6d2b37
      if (drape < 0.241 || (drape > 0.311 && drape < 0.33)) return line
      if (drape < 0.311)
        return crease < -0.38 ? 0x79403f : crease < 0.329 ? 0xb7754b : drape < 0.26 ? 0xffbb68 : 0xd79653
      if (drape > 0.439) return crease < 0.05 ? 0x352339 : 0x654044
      return crease < -0.55 ? 0x281d30 : crease < 0.427 ? 0x423144 : 0x614352
    }
    const rimLine = Math.abs(y - (0.304 + 0.21 * a))
    if (rimLine < 0.009) return 0xd78a4f
    if (rimLine < 0.021) return line
    return y > 0.314 ? 0x723739 : 0x553440
  }
  if (id === 10) {
    if (view === 3 && x > 0.142 + (0.37 - y) * 0.061 && y < 0.481) return 0
    const outer = 0.255 + (0.44 - y) * 0.328
    if (!side && a > outer) return 0
    const wave = Math.abs(Math.sin(x * 36 - y * 11 + 1.6))
    const t = y - 0.198 * a + 0.059 * wave
    if (a > 0.141 || back) {
      if (t > 0.374) return wave > 0.8 ? 0xd98943 : 0x9b5336
      if (t > 0.352) return 0x573039
      if (t < 0.146) return wave > 0.628 ? 0x6d3b37 : 0xab673a
    }
    return wave < 0.352 ? 0x372031 : wave < 0.849 ? 0x462633 : 0x633a3d
  }
  if (id === 1) {
    const rim = (side ? 0.249 : 0.27) + 0.18 * Math.abs(0.421 - y)
    const centre = side ? -0.019 : diag ? -0.013 : 0
    const ax = Math.abs(x - centre) / width
    if (ax > rim || y < 0.167) return 0
    if (ax > rim - 0.017 || y < 0.179) return line
    const hem = 0.171 + Math.abs(Math.sin(30 * x + 2)) * 0.045
    if (y < hem) return 0x362233
    if (y < hem + 0.027) return 0x65303b
    if (band(0.473, 0.041))
      return band(0.473, 0.026)
        ? band(0.466, 0.01) && Math.cos(37 * x) > 0.89
          ? 0xf6b878
          : 0x663837
        : 0x321f30
    if (y > 0.514) return dark ? 0x4c2a37 : 0x764340
    const slit = Math.sin(x * 27.4 - 0.7 * y + 1.3 * Math.sin(y * 9))
    if (ax > rim - 0.034) return line
    if (slit < -0.833 || ax > rim - 0.063) return 0x603236
    const cut = Math.abs(y - 0.323 - 0.074 * Math.cos(x * 17 + 3.1))
    if (cut < 0.008 && ax < 0.14) return 0xc27a54
    return slit > 0.618 ? 0xaf6745 : slit < -0.36 ? 0x7c3c39 : 0x95533f
  }
  if (id === 22) {
    // The red mantle goes behind the sword arm even in the profile view.
    const cape = back ? x < 0.241 : x < -0.126
    if (cape && x > -(side ? 0.348 : 0.363) && y < 0.61) {
      const wave = Math.sin(x * 44 + y * 9)
      if ((back && a > 0.307) || y < 0.112 || (!back && y < 0.184 && x > -0.224)) return 0
      if (wave < -0.78) return 0x4b1e32
      return wave > 0.46 ? 0xa44148 : 0x7f2a3b
    }
    const edge = (side ? 0.189 : 0.201) + Math.max(0, 0.318 - y) * 0.654
    if (a > edge || y < 0.157) return 0
    if (a > edge - 0.015) return line
    if (band(0.332, 0.031)) return band(0.332, 0.017) ? 0x90523a : line
    if (y < 0.26 + 0.11 * x) return y < 0.226 + 0.11 * x ? 0x432536 : 0xdd9952
    if (y > 0.487) return 0x6b2336
    return dark ? 0x3a2438 : 0x583549
  }
  const warrior = id === 4,
    rogue = id === 24
  const outer = (warrior ? 0.16 : rogue ? 0.181 : 0.197) + Math.max(0, 0.306 - y) * 0.362
  if (a > outer || y < 0.168) return 0
  if (a > outer - 0.018 || y < 0.184) return line
  if (warrior) {
    if (y > 0.397) return back ? 0x5b3446 : 0x48263a
    if (band(0.353, 0.026)) return 0x9d583a
    const tier = y - a * 0.296
    return tier < 0.202 ? 0xe59b78 : tier < 0.235 ? 0x672438 : tier < 0.276 ? 0xb54842 : 0x832536
  }
  const belt = 0.338 - x * 0.02
  if (band(belt, 0.037)) return band(belt, 0.02) ? 0x76413a : line
  if (rogue) return y > 0.399 ? 0x46232f : dark ? 0x643040 : 0x884b44
  if (y > 0.425) return 0x9a593e
  if (y > 0.378) return dark ? 0x4d3543 : 0x715046
  const check = Math.floor((x + 0.48) * 14) + Math.floor(y * 15)
  return check % 2 === 0 ? (dark ? 0x704235 : 0xc77b42) : dark ? 0x483440 : 0x644858
}
