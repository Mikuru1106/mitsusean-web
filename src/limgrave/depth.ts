import * as T from 'three'
import { axis, up } from './silk'

// The art is composed in the plane of the orthographic camera. At screen
// height h an upright surface has advanced h*tan(pitch) along the view ray.
// Correct depth only. The pixels stay put and stand on the same floor as the
// terrain. Preserve a small amount of real relief within each silhouette.
export function upright(subject: T.Object3D, heel = 0.08, thickness = 0.245) {
  const plinth = new T.Group()
  const f = axis.y / axis.z
  const y = f * up.y + (thickness - 1) * axis.y,
    z = f * up.z + (thickness - 1) * axis.z
  plinth.matrix.set(
    1,
    0,
    0,
    0,
    0,
    1 + axis.y * y,
    axis.y * z,
    axis.y * heel,
    0,
    axis.z * y,
    1 + axis.z * z,
    axis.z * heel,
    0,
    0,
    0,
    1,
  )
  plinth.matrixAutoUpdate = false
  plinth.add(subject)
  return plinth
}
