import * as T from 'three'
import { axis } from './silk'

// One continuous stream shared by both renderers. The mesh runs from the
// animated jaw to the physical end of the ray. At any instant there is only
// one jet in the room. Cooling cinders and the floor fire have separate depth.
const W = 78,
  H = 240
const data = new Uint32Array(W * H)
const field = new T.DataTexture(new Uint8Array(data.buffer), W, H)
field.generateMipmaps = false
field.magFilter = field.minFilter = T.NearestFilter
const geometry = new T.PlaneGeometry(1, 1)
const material = new T.ShaderMaterial({
  side: T.DoubleSide,
  depthWrite: true,
  uniforms: { current: { value: field } },
  vertexShader: `varying vec2 tex;
  void main(){
    tex=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
  fragmentShader: `varying vec2 tex;
  uniform sampler2D current;
  void main(){
    vec4 flame=texture2D(current,tex);
    if(flame.a<.5)discard;
    gl_FragColor=flame;
  }`,
})
// Deterministic value noise. Long low-frequency eddies split into faster
// narrow strands, carrying the contours downstream from the mouth.
const grain = new Float32Array(256 * 256)
for (let i = 0, s = 57411; i < grain.length; i++) {
  s = (Math.imul(s, 1664525) + 1013904223) >>> 0
  grain[i] = s / 4294967296 - 0.5
}
function swirl(x: number, y: number) {
  let u = Math.floor(x),
    v = Math.floor(y)
  x -= u
  y -= v
  x = x * x * (3 - 2 * x)
  y = y * y * (3 - 2 * y)
  const a = (v & 255) << 8,
    b = ((v + 1) & 255) << 8
  const p = u & 255,
    q = (u + 1) & 255
  const lo = grain[a + p] + x * (grain[a + q] - grain[a + p])
  return lo + y * (grain[b + p] + x * (grain[b + q] - grain[b + p]) - lo)
}
const ink = [0x632325, 0x96301c, 0xbc421b, 0xe45b1e, 0xf5842a, 0xffb33c, 0xffda71, 0xffefac, 0xfffada].map(
  (h) => (0xff000000 | ((h & 255) << 16) | (h & 65280) | (h >> 16)) >>> 0,
)
function stamp(time: number, length: number, edge: number, bend: number) {
  // Hand-sized pixel steps along the stream remain legible in a short sweep.
  const n = Math.min(H, Math.max(24, Math.round(length * 19)))
  let cache = -1
  for (let y = 0; y < H; y++) {
    const row = Math.floor((y * n) / H)
    if (row === cache) {
      data.copyWithin(y * W, (y - 1) * W, y * W)
      continue
    }
    cache = row
    const f = (row + 0.5) / n
    const d = length * f
    const r =
      0.118 + Math.min(1, (d + 0.08) * 0.703) * (0.214 + 0.71 * Math.min(0.93, 0.04 * d + 0.2) + 0.09 * f)
    const w = (r * 0.93 + 0.18 * f) * (1 - 0.14 * Math.min(1, f ** 6))
    const drift = swirl(21 + time * 1.92, d * 1.53 - time * 13) + 0.37 * swirl(9, d * 0.64 - time * 3.74)
    // The flame leaves a raised, off-centre mouth, then falls onto the
    // attack ray. Its lower half follows the telegraph even on a side sweep.
    const fall = Math.min(1, d / 4.67)
    const cross =
      drift * 0.37 * r + 0.032 * Math.sin(4.6 * d - 10 * time) + bend * (fall * (2 - fall) * (1 - f) - 0.5)
    const core = 1.23 - 0.44 * f + 0.16 * swirl(8.17, time * 6.4 - d)
    for (let x = 0; x < W; x++) {
      const u = (((x + 0.5) / W - 0.5) * edge - cross) / w
      let h = 0
      if (Math.abs(u) < 1.58) {
        const n1 = swirl(u * 2.57 + 0.52 * drift + 0.34 * time, d * 1.36 - time * 8.27)
        const n2 = swirl(u * 5.76 + 0.44 * drift - time * 0.77, d * 2.16 - time * 15.13)
        const n3 = swirl(u * 9.2 + time * 0.43, d * 4.69 - time * 22.1)
        const fire =
          core -
          0.971 * Math.abs(u + 0.267 * n2) +
          0.64 * n1 +
          0.418 * n2 +
          0.313 * n3 -
          Math.pow(f, 9) * (0.19 + Math.abs(u) * 0.37)
        if (fire > 0) h = ink[Math.min(8, Math.floor(fire * 7.88))]
      }
      data[x + y * W] = h
    }
  }
  field.needsUpdate = true
}
export function jet() {
  const mesh = new T.Mesh(geometry, material)
  mesh.userData.projection = 'jet'
  mesh.matrixAutoUpdate = false
  mesh.frustumCulled = false
  const along = new T.Vector3(),
    across = new T.Vector3(),
    normal = new T.Vector3()
  let previous = -1
  function feed(
    p: T.Vector3,
    x: number,
    y: number,
    z: number,
    t: number,
    active: boolean,
    bx: number,
    bz: number,
  ) {
    along.set(x - p.x, y - p.y, z - p.z)
    const h = axis.z * along.y - axis.y * along.z
    const size = Math.hypot(along.x, h)
    mesh.visible = active && size > 0.18
    if (!mesh.visible) return
    across.set(h, -along.x * axis.z, along.x * axis.y).multiplyScalar(1 / size)
    const lean = (bx - p.x) * across.x + (0.355 - p.y) * across.y + (bz - p.z) * across.z
    const bend = T.MathUtils.clamp(lean, -2.53, 2.53)
    const width = 3.08 + Math.abs(bend)
    const off = (bend * 0.5) / width
    across.multiplyScalar(width)
    normal.crossVectors(across, along).normalize()
    mesh.matrix.makeBasis(across, along, normal)
    mesh.matrix.setPosition(
      p.x + 0.5 * along.x + off * across.x,
      p.y + 0.5 * along.y + off * across.y,
      p.z + 0.5 * along.z + off * across.z,
    )
    mesh.matrixWorldNeedsUpdate = true
    const frame = Math.floor(t * 25)
    if (frame !== previous) {
      previous = frame
      stamp(frame / 25, along.length(), width, bend)
    }
  }
  return { mesh, feed }
}
