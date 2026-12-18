import * as T from 'three'
import { Batch, shade } from '../paint.ts'
import type { XYZ } from '../atlas.ts'
import { specimen, type Habit } from './botany.ts'

type Sapling = { center:T.Vector3, h:number, matrix:T.Matrix4, tint:T.Color }

/** At chart scale most individual branches are smaller than a pixel.
 * A lobed crest over a darker skirt holds the crown and its windward
 * edge together, even when looking down into a sheltered hollow. */
function silhouette(b:Batch,habit:Habit) {
  const broad=habit==='birch', pine=habit==='pine'
  const top:XYZ=[pine?.285:.108,1,.04], low:XYZ=[.07,broad?.31:pine?.42:.18,0]
  const radius=broad?.395:pine?.323:habit==='cedar'?.163:.254
  const color=broad?0x606338:pine?0x40463a:0x354538
  const n=broad?11:9, a=b.rng()*6.283
  const ring:XYZ[]=[]
  for(let i=0;i<n;i++) {
    const r=radius*(.76+.52*b.rng()),angle=a+i*6.283/n
    const y=(broad?.615:pine?.65:.385)+.14*b.rng()
    ring.push([top[0]*.68+r*Math.cos(angle),y,r*Math.sin(angle)])
  }
  for(let i=0;i<n;i++){
    const u=ring[i],v=ring[(i+1)%n]
    b.face([u,v,top],[color,shade(color,.87),shade(color,1.31)])
    b.face([u,v,low],shade(color,.61))
  }
  b.face([[-.024,-.08,0],[.024,-.08,0],[.093,.57,.012]],0x372f29)
  b.face([[0,-.08,-.024],[0,-.08,.024],[.093,.57,.012]],0x372f29)
}

/** A nursery shares one branching pattern between distant, middle and
 * foreground trees. The lee side always faces inland, even on the horizon. */
export class Canopy {
  private groups=new Map<number,{habit:Habit,trees:Sapling[]}>()

  plant(x:number,y:number,z:number,h:number,habit:Habit,rng:()=>number) {
    const kind={fir:0,cedar:1,pine:2,birch:3}[habit]
    const seed=101+kind*1000+Math.floor(rng()*3)*217
    const group=this.groups.get(seed) ?? {habit,trees:[]}
    if(!group.trees.length)this.groups.set(seed,group)
    const spread=h*(.84+.29*rng())
    const yaw=rng()*1.47-.96
    const matrix=new T.Matrix4().makeRotationY(yaw)
      .scale(new T.Vector3(spread,h,spread*(.88+.24*rng()))).setPosition(x,y,z)
    const tint=new T.Color(.84+rng()*.32,.92,.77+rng()*.25).multiplyScalar(.68+rng()*.59)
    group.trees.push({center:new T.Vector3(x,y+.52*h,z),h,matrix,tint})
  }

  add(scene:T.Scene) {
    const stands=Array.from(this.groups,([seed,{habit,trees}])=>{
      const levels=([0,1,2,-1] as const).map(level=>{
        const brush=new Batch(seed)
        if(level===-1)silhouette(brush,habit)
        else specimen(brush,habit,level)
        const source=brush.mesh(habit)
        const mesh=new T.InstancedMesh(source.geometry,source.material,trees.length)
        mesh.name='Windbreak · '+habit+' / '+seed+' / '+level
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.setColorAt(0,trees[0].tint)
        mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
        mesh.frustumCulled=false // individual crowns culled below
        mesh.userData.noShadow=level<1
        if(level===2)mesh.userData.trunks=trees.map(({center,h})=>[center.x,center.z,Math.max(.1,h*.022),center.y-h*.52])
        mesh.castShadow=mesh.receiveShadow=level>0
        mesh.count=0
        scene.add(mesh)
        return mesh
      })
      return {levels,trees}
    })
    const vp=new T.Matrix4(), last=new T.Matrix4(), frustum=new T.Frustum(), sphere=new T.Sphere()
    // One list serves the main and reflected views. Reserve the actual
    // shadow neighbourhood too, so trees behind the camera shade the road.
    return (camera:T.Camera)=>{
      camera.updateMatrixWorld()
      vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      if(last.equals(vp))return
      last.copy(vp)
      frustum.setFromProjectionMatrix(vp)
      const focal=camera.projectionMatrix.elements[5]
      for(const {trees,levels} of stands){
        for(const mesh of levels)mesh.count=0
        for(const {center,h,matrix,tint} of trees) {
          const d=center.distanceTo(camera.position)
          if(d>52) {
            sphere.set(center,h*.93)
            if(!frustum.intersectsSphere(sphere)){
              sphere.center.y*=-1
              if(!frustum.intersectsSphere(sphere))continue
            }
          }
          const size=h*focal/d
          const mesh=levels[size>.413 ? 2 : size>.124 ? 1 : size>.033 ? 0 : 3]
          mesh.setMatrixAt(mesh.count,matrix)
          mesh.setColorAt(mesh.count,tint)
          mesh.count++
        }
        for(const mesh of levels) {
          mesh.visible=mesh.count>0
          if(!mesh.visible)continue
          mesh.instanceMatrix.clearUpdateRanges()
          mesh.instanceMatrix.addUpdateRange(0,mesh.count*16)
          mesh.instanceColor!.clearUpdateRanges()
          mesh.instanceColor!.addUpdateRange(0,mesh.count*3)
          mesh.instanceMatrix.needsUpdate=true
          mesh.instanceColor!.needsUpdate=true
        }
      }
    }
  }
}
