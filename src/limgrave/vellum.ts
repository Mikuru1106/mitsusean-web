import * as T from 'three'
import { deathDuration } from './stance'
import type { Run } from './game'

// Composite after all layers have been lit. Work on the display values once,
// before the browser enlarges the nearest-neighbour pixel grid. No temporal
// dithering, bloom or antialiasing across a sprite's edge.
export class Palette {
  private frame = new T.WebGLRenderTarget(1, 1, {
    colorSpace: T.SRGBColorSpace,
    magFilter: T.NearestFilter,
    minFilter: T.NearestFilter,
    generateMipmaps: false,
  })
  private actor = new T.WebGLRenderTarget(1, 1, {
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
    generateMipmaps: false,
  })
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  private layer = new T.Scene()
  private look = new T.Vector3()
  private rim = new T.Vector3()
  private focus = new T.Vector3()
  private sceneTime = new T.Vector3()
  private player = new T.Vector3()
  private tint = new T.ShaderMaterial({
    uniforms: {
      sceneMap: { value: this.frame.texture },
      actorMap: { value: this.actor.texture },
      worldDepth: { value: new T.DepthTexture(1, 1) },
      playerDepth: { value: new T.DepthTexture(1, 1) },
      look: { value: this.look },
      rim: { value: this.rim },
      focus: { value: this.focus },
      sceneTime: { value: this.sceneTime },
    },
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    vertexShader: `
      varying vec2 tex;
      void main(){
        tex=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 tex;
      uniform sampler2D sceneMap;
      uniform sampler2D actorMap;
      uniform sampler2D worldDepth;
      uniform sampler2D playerDepth;
      uniform vec3 look;
      uniform vec3 rim;
      uniform vec3 sceneTime;
      uniform vec3 focus;
      float hiddenEdge(vec2 point,vec2 x, vec2 y){
        float side=max(texture2D(playerDepth,point+x).x,texture2D(playerDepth,point-x).x);
        float ends=max(texture2D(playerDepth,point+y).x,texture2D(playerDepth,point-y).x);
        return step(.99999,max(side,ends));
      }
      bool covered(vec2 uv) {
        float a=texture2D(playerDepth,uv).r;
        return a<.99999 && a>texture2D(worldDepth,uv).r+.000004;
      }
      void main(){
        vec4 sampleHere=texture2D(sceneMap,tex);
        vec3 col=sRGBTransferOETF(sampleHere).rgb;
        float v=dot(col,vec3(.23,.64,.13));
        float green=clamp((col.g-col.r)*3.2,0.,1.);
        float ambient=.022*(1.-smoothstep(.08,.62,v));
        float gold=max(0.,col.r-col.b);
        vec3 tone=mix(col,vec3(v),.095+.055*look.y+.1*green);
        tone.r+=.016*green+.011*look.y;
        tone.g-=.036*green;
        tone.b-=gold*.026;
        tone+=vec3(.172,.089,.71)*ambient;
        tone*=vec3(1.007,.985,.995)+look.x*vec3(.015,.009,-.014);
        tone+=vec3(.026,.011,-.008)*smoothstep(.43,.93,v);
        vec2 q=tex-.5;
        tone*=1.-.118*smoothstep(.214,.59,length(q))*(1.-smoothstep(.44,.78,v));
        vec3 slope=vec3(1.065);
        tone=clamp((tone-.33)*slope+.326,vec3(.026,.02,.04),vec3(1.,.976,.91));
        // The actor's alpha is a matte. Looking one rendered pixel outward
        // keeps her silhouette legible where two similar values meet. Restrict
        // the extra taps to the small projected bounds of the player.
        if(rim.z>.001){
          vec2 grid=vec2(textureSize(sceneMap,0));
          vec2 offset=(tex-rim.xy)*grid;
          if(abs(offset.x)<145. && abs(offset.y)<138.){
            vec2 px=1.0/grid;
            vec4 mates=vec4(texture2D(sceneMap,tex+vec2(px.x,0.)).a,
                            texture2D(sceneMap,tex-vec2(px.x,0.)).a,
                            texture2D(sceneMap,tex+vec2(0.,px.y)).a,
                            texture2D(sceneMap,tex-vec2(0.,px.y)).a);
            float outer=step(.59,sampleHere.a)*(1.-step(.39,min(min(mates.x,mates.y),min(mates.z,mates.w))));
            float inner=(1.-step(.39,sampleHere.a))*step(.63,max(max(mates.x,mates.y),max(mates.z,mates.w)));
            float lit=max(mates.z,.54*max(mates.x,mates.y));
            tone=mix(tone,vec3(.079,.047,.092),.93*outer*rim.z);
            // Ink outside the hidden edge keeps gold armour and fire readable.
            if (texture2D(playerDepth,tex).r>=.99999 && sceneTime.x<=0.) {
              vec2 x=vec2(px.x,0),y=vec2(0,px.y);
              if(covered(tex+x)||covered(tex-x)||covered(tex+y)||covered(tex-y))tone=vec3(.121,.051,.082);
            }
            tone=mix(tone,vec3(1.,.792,.534),inner*rim.z*lit*(.47-.34*v));
          }
        }
        // Reuse the existing depth pass. The actor buffer contains actual
        // animated equipment and face colours, independent of boss size.
        if(sceneTime.x<1.68&&covered(tex)){
          vec2 u=1./vec2(textureSize(playerDepth,0));
          vec2 d=u*focus.z;
          float count=0.;
          for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)
            if(covered(focus.xy+vec2(float(i),float(j))*d))count+=1.;
          // Keep shoes behind low props, reveal the covered portrait
          // behind a pillar or canopy, and preserve the scene depth.
          float aboveKnee=smoothstep(-5.6,-3.25,(tex.y-focus.y)/d.y);
          float remains=1.-smoothstep(.61,1.68,sceneTime.x);
          float amount=max(smoothstep(0.,5.,count),step(.001,rim.z)*aboveKnee)*remains;
          float fill=max(.80*smoothstep(1.,7.,count)*remains,step(.001,rim.z)*.86*amount);
          if(amount>0.){
            vec2 x=vec2(u.x,0),y=vec2(0,u.y);
            float edge=hiddenEdge(tex,x,y);
            float inner=hiddenEdge(tex,x*2.,y*2.)*(1.-edge);
            if(fill>0.) {
              vec3 portrait=sRGBTransferOETF(texture2D(actorMap,tex)).rgb;
              portrait=portrait*vec3(1.08,.96,.84)+vec3(.059,.039,.094);
              tone=mix(tone,portrait,fill);
            }
            tone=mix(tone,vec3(.16,.086,.153),.92*amount*inner);
            tone=mix(tone,vec3(1.,.922,.596),amount*edge);
          }
        }
        // Indigo ink, warm stone mid-tones and bone highlights across the
        // hand-drawn heroine, the wall meshes and the actor reliefs.
        float lum=dot(tone,vec3(.25,.63,.12));
        float blue=clamp((tone.b-tone.r)*4.,0.,1.);
        vec3 ink=vec3(.108,.082,.145);
        vec3 base=mix(ink,vec3(.46,.403,.395),smoothstep(.045,.46,lum));
        base=mix(base,vec3(.988,.888,.729),smoothstep(.46,1.,lum));
        float mixIn=.135+.169*blue+.074*green;
        tone=mix(tone,base,mixIn*(1.-.58*smoothstep(.56,.8,lum)));
        vec3 palette=floor(tone*vec3(32.,31.,32.)+.5)/vec3(32.,31.,32.);
        tone=mix(tone,palette,.73-.25*look.z);
        float fall=smoothstep(.1,1.48,sceneTime.x);
        float radial=smoothstep(.143,.64,length(q));
        tone=mix(tone,vec3(dot(tone,vec3(.25,.63,.12)))*vec3(1.057,.99,.95),fall*.94);
        tone*=1.-fall*(.23+.49*radial)-smoothstep(2.74,3.47,sceneTime.x)*.16;
        tone*=1.-sceneTime.y*radial*.39;
        tone+=vec3(.086,.052,.026)*sceneTime.z*sceneTime.y*(1.-radial);
        gl_FragColor=vec4(tone,1.);
      }`,
  })
  constructor() {
    this.frame.depthTexture = this.tint.uniforms.worldDepth.value
    this.actor.depthTexture = this.tint.uniforms.playerDepth.value
    this.layer.add(new T.Mesh(new T.PlaneGeometry(2, 2), this.tint))
  }
  resize(w: number, h: number) {
    this.frame.setSize(w, h)
    this.actor.setSize(w, h)
  }
  blend(g: Run, view: T.WebGLRenderer, scene: T.Scene, camera: T.Camera, player: T.Group) {
    this.look.set(
      g.room.role === 'hall' || g.shield ? 1 : 0,
      g.room.terrain === 'meadow' ? 1 : 0,
      g.finesse.closeUp ? 1 : 0,
    )
    this.sceneTime.set(g.hp <= 0 ? deathDuration - g.collapse : 0, g.duel.finisher, g.duel.contactFlash)
    camera.updateMatrixWorld()
    const point = this.player.set(g.player.x, 0.56, g.player.z).project(camera)
    let surround = 0
    for (const e of g.enemies)
      if (e.hp > 0) {
        const d = Math.hypot(g.player.x - e.x, g.player.z - e.z) - e.r
        surround = Math.max(surround, 1 - T.MathUtils.smoothstep(d, 0.45, 3.58))
      }
    this.rim.set(0.5 + 0.5 * point.x, 0.5 + 0.5 * point.y, g.hot || g.collapse ? 0.38 + 0.62 * surround : 0)
    const centre = this.player.set(g.player.x, 2.29, g.player.z).project(camera)
    this.focus.set(
      0.5 + 0.5 * centre.x,
      0.5 + 0.5 * centre.y,
      0.122 * camera.projectionMatrix.elements[5] * this.frame.height,
    )
    view.setRenderTarget(this.frame)
    view.render(scene, camera)
    view.setRenderTarget(this.actor)
    view.render(player, camera)
    view.setRenderTarget(null)
    view.render(this.layer, this.camera)
  }
}
