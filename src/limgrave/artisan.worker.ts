import { shapePixels, type Sample } from './surface'
// Browser-only module. Send backing buffers once, even when neighboring
// joints and eyelid poses share a depth field.
self.onmessage = (e: MessageEvent<Sample>) => {
  const s = e.data
  const data = shapePixels(s)
  const transfer = new Set<Transferable>()
  data.forEach((part) => {
    for (const m of [part.geo, part.lids]) {
      if (!m) continue
      const { map, depth } = m.stamp
      for (const a of [map, depth, m.points, m.tints, m.tri]) if (a) transfer.add(a.buffer as ArrayBuffer)
    }
  })
  self.postMessage({ key: s.id * 5 + s.view, data }, { transfer: [...transfer] })
}
