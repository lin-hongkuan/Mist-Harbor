import { MathUtils, Quaternion, Vector3, type Group, type Object3D } from 'three'
import { part } from '../assets.ts'
import { shoeSoles } from '../footing.ts'
import type { WalkingSurface } from './surface.ts'

const {clamp,damp}=MathUtils
const up=new Vector3(0,1,0)

// 在绑定姿势记录鞋底，之后直接跟随脚骨。坡面修正只作用于旅人自己的骨架。
export function footing(body:Group,rig:Object3D,support:WalkingSurface['support']) {
  const outline=shoeSoles(rig), edge=new Vector3()
  const legs=['L','R'].map(side=>{
    const hip=part(rig,'Thigh'+side),knee=part(rig,'Shin'+side),ankle=part(rig,'Foot'+side)
    const tip=part(rig,'Toe'+side)
    const sole=(z:number,joint=ankle)=>{
      const p=ankle.getWorldPosition(new Vector3())
      p.y=0
      p.z+=z
      return joint.worldToLocal(p)
    }
    const pads=[ankle,tip].flatMap(bone=>(outline.get(bone)??[]).map(point=>({bone,point,offset:new Vector3()})))
    return {hip,knee,ankle,tip,pads,heel:sole(-.075),arch:sole(.036),ball:sole(.107),toe:sole(.193,tip),
      a:new Vector3(),b:new Vector3(),c:new Vector3(),rotation:new Quaternion(),lift:0}
  })
  const heel=new Vector3(),arch=new Vector3(),ball=new Vector3(),toe=new Vector3()
  const axis=new Vector3(),bend=new Vector3()
  const direction=new Vector3(),from=new Vector3(),to=new Vector3()
  const turn=new Quaternion(),roll=new Quaternion(),parent=new Quaternion()
  function rotate(joint:Object3D,delta:Quaternion) {
    joint.parent!.getWorldQuaternion(parent)
    // 把世界空间的修正变回父骨骼的局部坐标，保持原动画的扭转。
    delta.multiply(parent).premultiply(parent.invert())
    joint.quaternion.premultiply(delta)
    joint.updateMatrixWorld(true)
  }
  let level=NaN
  return (dt:number,reset:boolean)=>{
    const ground=body.position.y
    const sample=(p:Vector3)=>{
      const h=support(p.x,p.z,ground)
      return Number.isFinite(h)?clamp(h-ground,-.29,.35):0
    }
    rig.position.y=0
    body.updateMatrixWorld(true)
    let reach=0
    for(const leg of legs) {
      const {hip,knee,ankle,a,b,c,rotation}=leg
      a.setFromMatrixPosition(hip.matrixWorld)
      b.setFromMatrixPosition(knee.matrixWorld)
      c.setFromMatrixPosition(ankle.matrixWorld)
      ankle.getWorldQuaternion(rotation)
      heel.copy(leg.heel).applyMatrix4(ankle.matrixWorld)
      arch.copy(leg.arch).applyMatrix4(ankle.matrixWorld)
      ball.copy(leg.ball).applyMatrix4(ankle.matrixWorld)
      toe.copy(leg.toe).applyMatrix4(leg.tip.matrixWorld)
      // 鞋面略探出大底。蹬地时鞋尖朝下，前后各留两厘米给包边越过阶沿。
      direction.subVectors(toe,heel).setY(0).normalize()
      const rear=sample(from.copy(heel).addScaledVector(direction,-.02))
      const front=sample(to.copy(toe).addScaledVector(direction,.02))
      const instep=sample(arch),middle=sample(ball)
      axis.copy(direction).cross(up)
      // 同一坡面上四点近似共线。跨过台阶棱时把鞋平放在较高的踏面，
      // 避免把竖直的踢面当作坡路，鞋底中段陷进石阶。
      const step=Math.abs(middle-(rear+.66*(front-rear)))>.035||Math.abs(instep-(rear+.43*(front-rear)))>.035
      const pitch=step?0:clamp(Math.atan2(front-rear,.308),-.46,.46)
      turn.setFromAxisAngle(axis,pitch)
      let side=0
      if(!step){
        // 在横坡上沿鞋宽取坡度。探到路缘石或阶沿时不把脚踝翻向侧面。
        const cross=sample(from.copy(arch).addScaledVector(axis,.054))-sample(to.copy(arch).addScaledVector(axis,-.054))
        if(Math.abs(cross)<.057)side=cross/.108
        turn.multiply(roll.setFromAxisAngle(direction,-Math.atan(side)))
      }
      rotation.premultiply(turn)
      // 支撑脚贴地，摆动脚保留原片段里抬脚、蹬地的高度。
      let air=Infinity, required=-Infinity
      // 斜着跨台阶时，鞋底外沿可能比中心线提前碰到下一级台阶。
      for(const {bone,point,offset} of leg.pads){
        edge.copy(point).applyMatrix4(bone.matrixWorld)
        air=Math.min(air,edge.y-ground)
        offset.copy(edge).sub(c).applyQuaternion(turn)
        edge.copy(offset).add(c)
        required=Math.max(required,ground+sample(edge)-edge.y)
      }
      leg.lift=Number.isFinite(required)?required+Math.max(0,air):0
      const span=a.distanceTo(b)+b.distanceTo(c)
      const vertical=Math.sqrt(Math.max(0,span*span-(a.x-c.x)**2-(a.z-c.z)**2))
      reach=Math.min(reach,c.y+leg.lift+vertical-a.y)
    }
    // 下台阶时以支撑腿可及的高度带动骨盆，上台阶时先屈膝再伸展。
    const desired=ground+Math.max(-.2,reach)
    level=reset||!Number.isFinite(level)?desired:damp(level,desired,26,dt)
    const shift=clamp(level-ground,-.25,.18)
    rig.position.y=shift/body.scale.y
    rig.updateMatrixWorld(true)
    for(const {hip,knee,ankle,a,b,c,rotation,lift,pads} of legs) {
      const thigh=a.distanceTo(b),shin=b.distanceTo(c)
      a.y+=shift
      b.y+=shift
      c.y+=lift
      direction.subVectors(c,a)
      // 下楼时重心还在上一级，脚踝可能需要退回几厘米才能够到。
      // 收短步幅后重新确认鞋跟没有被带回上一级台阶内部。
      if(direction.length()>thigh+shin-.00001){
        c.copy(a).add(direction.setLength(thigh+shin-.00001))
        let rise=0
        for(const {offset} of pads){
          edge.copy(offset).add(c)
          rise=Math.max(rise,ground+sample(edge)-edge.y)
        }
        c.y+=rise
        direction.subVectors(c,a)
      }
      const d=clamp(direction.length(),Math.abs(thigh-shin)+.001,thigh+shin-.00001)
      direction.normalize()
      const along=(thigh*thigh-shin*shin+d*d)/(2*d)
      bend.subVectors(b,a)
      bend.addScaledVector(direction,-bend.dot(direction))
      if(bend.lengthSq()<.00001)bend.set(0,0,1).applyQuaternion(body.quaternion).projectOnPlane(direction)
      bend.setLength(Math.sqrt(Math.max(0,thigh*thigh-along*along))).addScaledVector(direction,along)
      rotate(hip,turn.setFromUnitVectors(from.subVectors(b,a).normalize(),to.copy(bend).normalize()))
      b.setFromMatrixPosition(knee.matrixWorld)
      from.setFromMatrixPosition(ankle.matrixWorld).sub(b).normalize()
      rotate(knee,turn.setFromUnitVectors(from,to.subVectors(c,b).normalize()))
      ankle.parent!.getWorldQuaternion(parent)
      ankle.quaternion.copy(parent.invert()).multiply(rotation)
      ankle.updateMatrixWorld(true)
    }
  }
}
