import * as T from 'three'

// A single upper-body surface runs from the waist to the top of the head.
// The neck drives a weighted transform, including its depth, through the
// collar and mantle. No moving seam between the face and the shoulders.
export class Spine {
  readonly skin = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  readonly head = new T.Object3D()
  readonly pivot = new T.Vector3()
  private axis = new T.Vector2(0, 1)
  private transform = new T.Matrix4()
  private screen = new T.Matrix4()
  private weighted = new T.Matrix4()
  private offsets = new Float64Array(17)
  // A second, soft joint moves the bow hand or flicks the animal's tail.
  // Both stay on the original continuous relief, including their outlines.
  readonly secondary = new T.Vector2()
  readonly step = new T.Vector2()
  private mode: number
  constructor(id: number) {
    this.mode = id === 25 || id === 36 ? id : 0
    this.skin.customProgramCacheKey = () => 'spine-' + this.mode
    this.skin.userData.spine = this
    this.skin.onBeforeRender = () => this.resolve()
    this.skin.onBeforeCompile = (shader) => {
      shader.uniforms.neckTransform = { value: this.transform }
      shader.uniforms.neckPivot = { value: this.pivot }
      shader.uniforms.neckAxis = { value: this.axis }
      shader.uniforms.secondary = { value: this.secondary }
      shader.uniforms.hoofLift = { value: this.step }
      shader.vertexShader =
        '#define CAMP_RIG ' + this.mode + '\n' +
        'uniform mat4 neckTransform; uniform vec3 neckPivot; uniform vec2 neckAxis; uniform vec2 secondary; uniform vec2 hoofLift;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        float influence=smoothstep(-.185,.105,dot(position.xy-neckPivot.xy,neckAxis));
        #if CAMP_RIG == 25
          // Leave the tall fiddle neck and the fretting hand stationary.
          influence *= smoothstep(-.191,-.123,position.x);
          vec2 wrist = (position.xy - vec2(-.036,.29)) / vec2(.164,.117);
          float grip = 1. - smoothstep(.21,1.,length(wrist));
        #elif CAMP_RIG == 36
          influence *= (1. - smoothstep(.53,.665,position.y))
                     * (1. - smoothstep(-.444,-.371,position.x)*(1.-smoothstep(.37,.54,position.y)));
          float tuft = smoothstep(.406,.455,position.x)*(1.-smoothstep(.125,.56,position.y));
          float ears = (1.-smoothstep(-.567,-.49,position.x))*smoothstep(.331,.48,position.y);
        #endif
        transformed=mix(position,(neckTransform*vec4(position,1.)).xyz,influence);
        #if CAMP_RIG == 25
          transformed.xy += secondary * grip;
        #elif CAMP_RIG == 36
          transformed.x += secondary.x * tuft + secondary.y * ears;
          // Flex the two weight-bearing legs independently, below the bags.
          float front = smoothstep(-.31,-.27,position.x)*(1.-smoothstep(-.2,-.162,position.x));
          float rear = smoothstep(.289,.344,position.x)*(1.-smoothstep(.407,.45,position.x));
          float leg = 1.-smoothstep(.055,.363,position.y);
          float toe = 1.-smoothstep(.075,.225,position.y);
          float lift = dot(hoofLift,vec2(front,rear));
          transformed.y += .034*leg*lift;
          transformed.x += (.024*leg-.053*toe)*lift;
        #endif
        `,
        )
    }
  }
  setOrigin(x: number, y: number) {
    this.pivot.set(x, y, 0.049)
    // A quadruped tilts from the withers, leaving saddle and hooves at rest.
    if (this.mode === 36) this.axis.set(-1, 0)
  }
  pose(stride: number, beat: number, turn: number) {
    this.head.position.set(0, 0.004 * beat + 0.004 * Math.abs(stride), 0)
    this.head.rotation.set(
      0.049 * Math.cos(turn) + 0.061 * Math.abs(stride),
      0,
      0.018 * beat - 0.022 * stride,
    )
  }
  private resolve() {
    const m = this.transform,
      p = this.pivot
    const h = this.head
    m.makeRotationFromQuaternion(h.quaternion)
    const a = m.elements
    a[12] = p.x + h.position.x - (a[0] * p.x + a[4] * p.y + a[8] * p.z)
    a[13] = p.y + h.position.y - (a[1] * p.x + a[5] * p.y + a[9] * p.z)
    a[14] = p.z + h.position.z - (a[2] * p.x + a[6] * p.y + a[10] * p.z)
  }
  // The software renderer samples inverse projections. Express the same bone
  // transform in the projected basis, so no strip or new image is allocated.
  projection(m: number[], depth: number) {
    this.resolve()
    const d = m[0] * m[5] - m[1] * m[4]
    const n = this.weighted.multiplyMatrices(this.screen.fromArray(m), this.transform).elements
    const a = this.offsets
    for (let j = 0; j < 3; j++) {
      const k = j < 2 ? 4 * j : 12
      const x = n[k] - m[k] + (j === 2 ? depth * (n[8] - m[8]) : 0)
      const y = n[k + 1] - m[k + 1] + (j === 2 ? depth * (n[9] - m[9]) : 0)
      a[j] = (m[5] * x - m[4] * y) / d
      a[j + 3] = (m[0] * y - m[1] * x) / d
      a[j + 6] = n[k + 2] - m[k + 2] + (j === 2 ? depth * (n[10] - m[10]) : 0)
    }
    a[9] = this.axis.x * this.pivot.x + this.axis.y * this.pivot.y - 0.185
    a[10] = this.axis.x
    a[11] = this.axis.y
    a[12] = this.mode
    a[13] = this.secondary.x
    a[14] = this.secondary.y
    a[15] = this.step.x
    a[16] = this.step.y
    return a
  }
}
