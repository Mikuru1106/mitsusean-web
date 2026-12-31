import * as T from 'three'

// Shared by the game and the turntable. The model viewer should not
// download entire rooms to draw one contact shadow.
export const flat = new T.PlaneGeometry()
function fadeMap() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!,
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [x, a] of [
    [0, 1],
    [0.23, 0.78],
    [0.5, 0.3],
    [0.8, 0.055],
    [1, 0],
  ])
    g.addColorStop(x, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}
const soft = fadeMap()
export function glow(color: number, size: number, opacity = 1) {
  const sprite = new T.Sprite(
    new T.SpriteMaterial({ map: soft, blending: T.AdditiveBlending, opacity, color, depthWrite: false }),
  )
  sprite.scale.set(size, size, 1)
  return sprite
}
const shadeMat = new T.MeshBasicMaterial({
  color: 0x090c10,
  map: soft,
  transparent: true,
  opacity: 0.76,
  depthWrite: false,
})
export function shadow(size: number) {
  const m = new T.Mesh(flat, shadeMat)
  m.scale.set(size * 1.23, size * 0.96, 1)
  m.position.set(0.06, 0.012, 0.1)
  m.rotation.x = -Math.PI / 2
  m.renderOrder = -5
  return m
}
