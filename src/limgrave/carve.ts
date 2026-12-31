import * as T from 'three'

// Bake each painted part into one draw call. Movable parts share immutable
// geometry while their joints, emissive flash and timing remain independent.
const cube = new T.BoxGeometry()
const point = new T.Vector3(),
  rot = new T.Euler(),
  tint = new T.Color()
const stock = new Map<string, T.BufferGeometry>()
const main = new T.MeshLambertMaterial({ vertexColors: true })
const lit = new T.MeshBasicMaterial({ vertexColors: true })
const hot = main.clone(),
  flash = main.clone()
hot.emissive.setHex(0xa72e15)
flash.emissive.setHex(0xe8a074)
export function lightUp(root: T.Object3D, hurt: boolean, prep: boolean) {
  root.traverse((m) => {
    if (m instanceof T.Mesh && m.userData.cast) m.material = hurt ? flash : prep ? hot : main
  })
}
export class Carve {
  verts: number[] = []
  normals: number[] = []
  paint: number[] = []
  idx: number[] = []
  block(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
    rx = 0,
    ry = 0,
  ) {
    const start = this.verts.length / 3
    const p = cube.attributes.position,
      n = cube.attributes.normal
    rot.set(rx, ry, rz, 'YXZ')
    tint.setHex(color)
    for (let i = 0; i < p.count; i++) {
      point.set(p.getX(i) * w, p.getY(i) * h, p.getZ(i) * d).applyEuler(rot)
      this.verts.push(x + point.x, y + point.y, z + point.z)
      point.fromBufferAttribute(n, i).applyEuler(rot)
      this.normals.push(point.x, point.y, point.z)
      const gain = point.y > 0.56 ? 1.09 : point.z > 0.5 ? 0.91 : point.x < -0.5 ? 0.95 : 0.73
      this.paint.push(tint.r * gain, tint.g * gain, tint.b * gain)
    }
    for (const id of cube.index!.array) this.idx.push(start + id)
  }
  gem(c: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    this.block(c, x, y, z, w * 0.73, h * 0.73, d, Math.PI / 4)
  }
  // Complete the back of a relief weapon with the same bevels and metal.
  // Reverse the winding, so back-face culling still works on both renderers.
  backFace() {
    const n = this.verts.length,
      count = this.idx.length
    for (let i = 0; i < n; i += 3) {
      this.verts.push(this.verts[i], this.verts[i + 1], -this.verts[i + 2])
      this.normals.push(this.normals[i], this.normals[i + 1], -this.normals[i + 2])
      this.paint.push(this.paint[i] * 0.936, this.paint[i + 1] * 0.936, this.paint[i + 2] * 0.982)
    }
    for (let k = 0; k < count; k += 3)
      this.idx.push(n / 3 + this.idx[k + 2], n / 3 + this.idx[k + 1], n / 3 + this.idx[k])
  }
  geometry() {
    const geo = new T.BufferGeometry()
    for (const [key, numbers] of [
      ['position', this.verts],
      ['color', this.paint],
      ['normal', this.normals],
    ] as const)
      geo.setAttribute(key, new T.Float32BufferAttribute(numbers, 3))
    geo.setIndex(this.idx)
    return geo
  }
  mesh(bright = false) {
    const m = new T.Mesh(this.geometry(), bright ? lit : main)
    m.userData.cast = !bright
    return m
  }
}
export function model(name: string, draw: (b: Carve) => void, bright = false) {
  if (!stock.has(name)) {
    const block = new Carve()
    draw(block)
    stock.set(name, block.geometry())
  }
  const node = new T.Mesh(stock.get(name), bright ? lit : main)
  node.userData.cast = !bright
  return node
}
export const sides = [-1, 1]
export const ink = 0x16182c,
  dark = 0x29304c,
  rim = 0x4a5177,
  blue = 0x247b99,
  slate = 0x707d9c,
  brass = 0xa44d26,
  gold = 0xf0a543,
  warm = 0xffdf8b,
  ice = 0x76f8ff,
  white = 0xfff8d3,
  cherry = 0xad2445
