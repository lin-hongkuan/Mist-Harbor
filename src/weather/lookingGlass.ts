import {
  Box3, Frustum, Matrix4, PerspectiveCamera, Plane, SRGBColorSpace,
  Vector2, Vector3, Vector4, WebGLRenderTarget,
  type Object3D, type Scene, type WebGLRenderer,
} from 'three'

const flip = new Matrix4().makeScale(1,-1,1)
const chamber = new Box3(new Vector3(-20.2,-.1,-8),new Vector3(37.2,2.15,8))
const up = new Vector3(0,1,0)
const direction=new Vector3()

/** A view across a horizontal plane. The handedness of the world reflection
 * is cancelled by a second flip in eye space. Projective texture coordinates
 * take care of the resulting upside-down picture. */
class Reflection {
  readonly map = new WebGLRenderTarget(2,2,{colorSpace:SRGBColorSpace,generateMipmaps:false})
  readonly vp = new Matrix4()
  private readonly eye = new PerspectiveCamera()
  private readonly plane = new Plane()
  private readonly clip = new Vector4()
  private readonly corner = new Vector4()
  private readonly inverse = new Matrix4()

  constructor(name: string) {
    this.map.texture.name = name
    this.eye.name = name
    this.eye.matrixAutoUpdate = false
  }

  capture(renderer: WebGLRenderer, scene: Scene, original: PerspectiveCamera,
          y: number, size: Vector2, quality: number) {
    const eye = this.eye
    eye.layers.mask = original.layers.mask
    eye.near = original.near
    eye.far = original.far
    eye.matrix.copy(flip).setPosition(0,2*y,0).multiply(original.matrixWorld).multiply(flip)
    eye.matrix.decompose(eye.position,eye.quaternion,eye.scale)
    if (eye.position.y >= y-.017) return false
    eye.updateMatrixWorld(true)

    // Overscan a small border so the broken reflection can drift past the
    // screen edge. Only the depth row changes when clipping to the water.
    const P = eye.projectionMatrix.copy(original.projectionMatrix)
    const e = P.elements
    e[0] /= 1.12
    e[5] /= 1.12
    this.plane.set(up,-y+.012).applyMatrix4(eye.matrixWorldInverse)
    const n = this.plane.normal
    this.clip.set(n.x,n.y,n.z,this.plane.constant)
    this.inverse.copy(P).invert()
    this.corner.set(Math.sign(n.x),Math.sign(n.y),1,1).applyMatrix4(this.inverse)
    const diagonal = this.clip.dot(this.corner)
    if (diagonal < .001) return false
    this.clip.multiplyScalar(2/diagonal)
    e[2] = this.clip.x
    e[6] = this.clip.y
    e[10] = this.clip.z + 1
    e[14] = this.clip.w
    eye.projectionMatrixInverse.copy(P).invert()
    this.vp.multiplyMatrices(P,eye.matrixWorldInverse)

    this.map.setSize(Math.max(2,Math.round(size.x*quality)),Math.max(2,Math.round(size.y*quality)))
    renderer.setRenderTarget(this.map)
    renderer.render(scene,eye)
    return true
  }
}

/** High water needs its own view of the walls and tide marks. When the two
 * levels coincide, or when the whole chamber is offscreen, pay for one pass. */
export function lookingGlass(scene: Scene, renderer: WebGLRenderer, water: Object3D) {
  const sea = new Reflection('Roadstead reflection')
  const lock = new Reflection('Lock reflection')
  const size = new Vector2()
  const frustum = new Frustum()
  const view = new Matrix4()
  const uniforms = {
    seaView: {value:sea.vp}, seaMap: {value:sea.map.texture},
    lockView: {value:lock.vp}, lockMap: {value:lock.map.texture},
    reflectSea: {value:0}, reflectLock: {value:0},
  }
  function expose(camera: PerspectiveCamera, level: number, fine:boolean) {
    uniforms.reflectSea.value=0
    uniforms.reflectLock.value=0
    // At chart height the entire visible sea is painted from the depth
    // chart. A high camera looking along the horizon still needs the mirror.
    const down=-camera.getWorldDirection(direction).y
    if(camera.position.y>=333 && down>=.70)return
    const output = renderer.getRenderTarget()
    const face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel()
    const xr = renderer.xr.enabled, visible = water.visible, clear = renderer.autoClear
    const shadow = renderer.shadowMap.autoUpdate
    renderer.getDrawingBufferSize(size)
    const scale = fine ? Math.min(.76,1536/Math.max(size.x,size.y)) : Math.min(.5,1024/Math.max(size.x,size.y))
    renderer.xr.enabled = false
    renderer.shadowMap.autoUpdate = false
    renderer.autoClear = true
    water.visible = false
    try {
      const ok = sea.capture(renderer,scene,camera,0,size,scale)
      uniforms.reflectSea.value = Number(ok)
      if (level > .01 && ok && camera.position.y<333) {
        frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
        if (frustum.intersectsBox(chamber)) {
          uniforms.reflectLock.value = Number(lock.capture(renderer,scene,camera,level,size,scale*.75))
        }
      }
    } finally {
      water.visible = visible
      renderer.autoClear = clear
      renderer.shadowMap.autoUpdate = shadow
      renderer.xr.enabled = xr
      renderer.setRenderTarget(output,face,mip)
    }
  }
  return {uniforms, expose, dispose() { sea.map.dispose(); lock.map.dispose() }}
}
