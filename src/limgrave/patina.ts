import * as T from 'three'

// Bake each rectangular face's local pixel coordinates into the masonry.
// Faces too small to read at play scale retain their original silhouette.
// Weathering stays fixed to the stones even when the camera pans or zooms.
export function weather(group: T.Object3D) {
  group.traverse((node) => {
    if (!(node instanceof T.Mesh) || node.material.map || node.material.isMeshBasicMaterial) return
    const geo = node.geometry as T.BufferGeometry
    const p = geo.getAttribute('position'),
      colors = geo.getAttribute('color')
    if (!p || !colors || !geo.index || geo.hasAttribute('chisels')) return
    const data = new Float32Array(p.count * 4)
    const a = new T.Vector3(),
      b = new T.Vector3(),
      c = new T.Vector3()
    const idx = geo.index
    for (let k = 0; k + 5 < idx.count; k += 6) {
      const i = idx.getX(k),
        j = idx.getX(k + 1),
        l = idx.getX(k + 2),
        m = idx.getX(k + 4)
      if (idx.getX(k + 3) !== j || idx.getX(k + 5) !== l || m === i) continue
      a.fromBufferAttribute(p, i)
      b.fromBufferAttribute(p, j)
      c.fromBufferAttribute(p, l)
      const w = Math.round(a.distanceTo(c) * 28),
        h = Math.round(a.distanceTo(b) * 28)
      if (w < 4 || h < 4) continue
      data.set([0, 0, w, h], i * 4)
      data.set([0, h, w, h], j * 4)
      data.set([w, 0, w, h], l * 4)
      data.set([w, h, w, h], m * 4)
    }
    geo.setAttribute('chisels', new T.BufferAttribute(data, 4))
    const mat = node.material.clone() as T.Material
    node.material = mat
    delete node.userData.cast
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'attribute vec4 chisels; varying vec4 stoneUV; varying vec3 point3;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nstoneUV=chisels; point3=position;',
        )
      shader.fragmentShader =
        `
      varying vec4 stoneUV;
      varying vec3 point3;
      float vein(vec3 p) {
        vec3 q=fract(p*vec3(.1113,.1299,.1031));
        q+=dot(q,q.yzx+27.81);
        return fract((q.x+q.y)*q.z);
      }
      ` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        if(stoneUV.z>0.){
          vec2 p=floor(stoneUV.xy);
          vec2 edge=stoneUV.zw-1.-p;
          vec3 grid=floor(point3*28.);
          float bed=vein(floor(grid/vec3(7.,4.,6.)));
          float chip=vein(floor(grid/vec3(3.,2.,3.)));
          float dust=vein(grid);
          float deepest=min(min(p.x,p.y),min(edge.x,edge.y));
          vec3 color=diffuseColor.rgb;
          float shade=1.+(bed-.5)*.26+(chip-.5)*.18;
          if(deepest<.5) shade*=min(p.y,p.x)<.5 ? 1.28 : .43;
          else if(deepest<1.5) shade*=min(p.y,p.x)<1.5?1.07:.81;
          if(chip<.18 && deepest<1.5)shade*=.54;
          if(dust<.08)shade*=.74;
          if(dust>.94 && bed>.37)shade*=1.27;
          if(color.b>color.r*1.15) color=mix(color,vec3(dot(color,vec3(.3,.6,.1)))*vec3(1.04,.94,.93),.39);
          float ridge=float(min(p.x,p.y)<.5 && chip>.26);
          diffuseColor.rgb=color*shade+vec3(.052,.037,.026)*ridge;
        }`,
        )
    }
  })
}
