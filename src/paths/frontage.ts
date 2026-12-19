import type { Scene } from 'three'
import type { XZ, XYZ } from '../atlas.ts'
import { ground, terrainHeight } from '../terrain.ts'
import { site, type Parcel } from '../site.ts'
import { Batch, shade } from '../paint.ts'
import { along, course, type Strip } from './course.ts'
import { civic, destination, hasEntrance, portal, sheds } from './entrance.ts'

type Door = { at:XYZ, normal:XZ, width:number, plot:Parcel }

export function threshold(p:Parcel,i:number):Door {
  const {doorX,doorZ,normal,width}=portal(p,i)
  // 门槛顶取自立面石材的上表面，不能从宅基地中心的地面直接起步。
  const sill=i<11||sheds.has(p.kind)||p.kind==='townhall'?0:
    p.kind==='school'?.1365:p.kind==='church'?.081:.0955
  return {at:[doorX,ground(p.x,p.z)+.086+sill,doorZ],normal,width,plot:p}
}

function level(x:number,z:number):XYZ {
  return [x,terrainHeight(x,z)+.053,z]
}

export function street({at:[x,,z],normal}:Door):XYZ {
  const q=destination(x,z,normal)
  return level(q.x,q.z)
}

// 整段石阶只有一层外皮，相邻踏步共用边，不在每级内部叠放两堵墙。
function stairs(b:Batch,s:Strip,rail=0,ramp=false,curb=false) {
  const {point:p,run,half:w,rise}=s
  const start=p(0)[1], end=start+rise
  const count=ramp?1:Math.max(1,Math.min(Math.floor(run/.218),Math.ceil(Math.abs(rise)/.163)))
  const side=Math.min(w*.86,.45)
  const road=(k:number)=>{
    const [x,,z]=p(1,k)
    return terrainHeight(x,z)
  }
  // 末段顺接横坡，门槛始终水平。避免让整级踏步随上坡侧一角抬高。
  const camber=curb?Math.min(.16,Math.max(-.16,(road(side)-road(-side))/(2*side))):0
  const tilt=(t:number,k:number)=>camber*t*k
  // 长平台通常先贴着平整宅基，再向街面陡降。将多出的进深留在高端。
  const landing=ramp?0:Math.max(0,run-.267*count)*.78/run
  const at=(i:number)=>i===0?0:landing+(1-landing)*i/count
  const levels=Array.from({length:count},(_,i)=>{
    let top=start+rise*(i+1)/(count+1)
    const a=at(i), c=at(i+1)
    for(const t of [a,(a+c)/2,c])for(const k of [-side,0,side]){
      const [x,,z]=p(t,k)
      top=Math.max(top,terrainHeight(x,z)+.057-tilt(t,k))
    }
    return Math.min(top,Math.max(start,end)+.04)
  })
  for(let i=count-2;i>=0;i--)levels[i]=Math.max(levels[i],levels[i+1]-.174)
  for(let i=1;i<count;i++)levels[i]=Math.max(levels[i],levels[i-1]-.174)
  const rim=(i:number,h:number)=>[-w,w].map(side=>{
    const [x,,z]=p(at(i),side)
    return [x,h+tilt(at(i),side),z] as XYZ
  })
  let floor=Math.min(start,end)-.26
  const spans=Math.ceil(run/.32)
  for(let i=0;i<=spans;i++)for(const side of [-w,0,w]){
    const [x,,z]=p(i/spans,side)
    floor=Math.min(floor,terrainHeight(x,z)-.16)
  }
  const foot=([x,,z]:XYZ):XYZ=>[x,floor,z]
  const cheek=(a:XYZ,c:XYZ,d:XYZ,e:XYZ)=>b.face([a,c,d,e],[0x685949,0x685949,0x473e36,0x473e36])
  for(let i=0;i<count;i++){
    const h=levels[i]
    const [a,c]=rim(i,ramp?start:h), [d,e]=rim(i+1,ramp?end+(curb?.042:0):h)
    // 陡坡路缘两端的标高差可超过一整级。只修整末块石板朝街的低角，
    // 保持内沿接缝和原有进深，石板不向车道延伸。
    if(curb&&!ramp&&i===count-1){
      const drop=Math.min(.18,run*(1-at(i))*.54)
      d[1]=Math.max(d[1]-drop,Math.min(d[1],road(-w)+.146))
      e[1]=Math.max(e[1]-drop,Math.min(e[1],road(w)+.146))
    }
    const color=shade(0x86765f,.914+b.rng()*.132)
    const light=shade(color,1.099)
    b.face([a,c,e,d],[color,color,light,light])
    cheek(a,d,foot(d),foot(a))
    cheek(e,c,foot(c),foot(e))
    if(!i)cheek(c,a,foot(a),foot(c))
    else if(Math.abs(levels[i-1]-h)>.0001){
      const [left,right]=rim(i,levels[i-1])
      cheek(left,right,c,a)
    }
    if(i===count-1)cheek(d,e,foot(e),foot(d))
  }
  if(!rail)return
  const pos=(t:number,h:number)=>{
    const a=p(t,rail*(w-.063))
    const index=Math.max(0,Math.min(count-1,Math.floor((t-landing)*count/(1-landing))))
    a[1]=levels[index]+h+tilt(t,rail*(w-.063))
    return a
  }
  const posts=Math.max(1,Math.ceil(run/1.54))
  let last:XYZ|undefined
  for(let i=0;i<=posts;i++){
    const t=.07/run+(1-.14/run)*i/posts
    const top=pos(t,.899)
    b.tube(pos(t,-.086),top,.026,0x403d39,.024,5)
    if(last)b.tube(last,top,.031,0x423b33,.03,5)
    last=top
  }
}

/** The town hall has three bays, served by a single broad stair. It lands
 * at the level of the square across the road, not on the steep road crown. */
function civicStair(b:Batch,p:Parcel,scene:Scene) {
  const y=ground(p.x,p.z)+.086, yaw=Math.PI-p.yaw
  const porch=(p.depth-.272)*.5+1.1
  const first=porch+1.076, last=11.953
  const landing=terrainHeight(p.x+Math.sin(yaw)*last,p.z+Math.cos(yaw)*last)+.066
  const drop=y-landing,n=Math.ceil(drop/.171),d=(last-first)/n,r=drop/n
  // portico 的石基在建筑批次中，只挡人、不承重。碰撞索引读取完整几何，
  // 只补齐三孔门下的支撑面，绘制范围留空，外观与阴影仍由原石基负责。
  const support=new Batch()
  support.at(p.x,y,p.z,yaw,()=>{
    const inside=porch-1.1
    support.face([[-4.3,0,inside],[-4.3,0,porch],[4.3,0,porch],[4.3,0,inside]],0x706353)
  })
  const floor=support.mesh('Doorsteps · town hall portico')
  floor.geometry.setDrawRange(0,0)
  scene.add(floor)
  b.at(p.x,y,p.z,yaw,()=>{
    b.box(0,-.517,(first+porch)*.5,8.65,1.034,first-porch,0x8d7d67)
    for (let j=0;j<n;j++) {
      const z=first+d*(j+.5), h=-r*(j+.5)
      b.box(0,h-.782,z,8.66,1.564,d+.004,shade(0x887664,.966+.069*b.rng()))
      b.box(0,h-.019,z+d*.442,8.68,.039,.042,0xa08d73)
      for(const side of [-1,1]) {
        b.box(side*4.258,h-.511,z,.289,1.38,d+.006,0x685849)
        b.box(side*4.258,h+.168,z,.351,.081,d+.022,0x967f68)
      }
    }
    for(const side of [-1,1]) {
      const x=side*1.331
      for(let k=0;k<=4;k++){
        const z=first+(last-first)*k/4,h=-drop*k/4
        b.tube([x,h-.17,z],[x,h+.947,z],.027,0x403933,.023,5)
      }
      b.tube([x,.938,first],[x,.938-drop,last],.034,0x493e33,.034,6)
      const base:XYZ=[side*4.244,-drop,last-.367]
      b.box(base[0],base[1]-.07,base[2],.47,1.524,.561,0x73624f)
      b.box(base[0],base[1]+.699,base[2],.534,.071,.618,0x998773)
    }
  })
}

/** 后排三户共用一道石廊，沿旧仓西墙下至 c29，避开东侧山体。 */
function mouths(b:Batch,d:Door,i:number) {
  const {at,normal:[u,v]}=d
  const reach=i===5?1.49:i===6?.43:.62
  const start:XYZ=[at[0]+u*reach,at[1],at[2]+v*reach]
  if(i<8){
    const end:XYZ=i===4?level(-62.39,29.1):i===5?level(-51.30,30.34):
      i===6?[-47.64,3.151,30.49]:level(-69.4,28.04)
    const line=course([at,start,end],i===5?1.13:1.31)
    stairs(b,line[0],0,true)
    stairs(b,line[1],1,false,i!==6)
    return
  }
  const store=threshold(site.buildings[9],9).at[1]
  const lower=threshold(site.buildings[10],10).at[1]
  const lane=41.42, west=-46.55
  if(i===8) {
    const walk=course([at,[-54.12,at[1],lane],[-52.65,store,lane],[west-.59,store,lane]],1.18)
    stairs(b,walk[0],0,true)
    stairs(b,walk[1],-1)
    stairs(b,walk[2],-1)
  } else if(i===9) {
    // c29 斜穿梯脚，末级稍向下延伸，让西侧也搭在石路上。
    const line=course([at,[west,store,lane+.59],[west,store,lane-.59],[west,3.39,31.065]],1.18)
    stairs(b,line[0],0,true)
    stairs(b,line[1])
    stairs(b,line[2],1)
  } else {
    // 旧盐仓后檐伸出墙面，石廊内移，让贴近栏杆的行人也能通过。
    const walk=course([at,[-37.736,lower,40.91],[-42.31,lower,41.023],[-45.03,store,lane],[west+.59,store,lane]],1.18)
    for(const [j,s] of walk.entries())stairs(b,s,j?1:0)
  }
}

function clear(d:Door,q:XYZ) {
  const mid=along(d.at,q,.5)
  // A narrow lane must not cut the neighbouring building at a bend.
  for(const p of site.buildings){
    if (p===d.plot||Math.abs(p.x-mid[0])>p.width+p.depth+6||
      Math.abs(p.z-mid[2])>p.width+p.depth+6)continue
    const u=Math.cos(p.yaw),v=Math.sin(p.yaw)
    for(const [x,,z] of [mid,q]){
      if(Math.abs((x-p.x)*u+(z-p.z)*v)<p.width*.5+.39 &&
         Math.abs((z-p.z)*u-(x-p.x)*v)<p.depth*.5+.39) return false
    }
  }
  return true
}

export function doorsteps(scene:Scene) {
  const gaps:XYZ[]=[]
  const batches=new Map<number,Batch>()
  for(const [index,p] of site.buildings.entries()){
    if((index<4||index>=11)&&!hasEntrance(p,index))continue
    const d=threshold(p,index)
    const key=Math.floor(p.x/179)*128+Math.floor(p.z/179)
    let b=batches.get(key)
    if(!b){b=new Batch(381+index);batches.set(key,b)}
    if(index<11){mouths(b,d,index);continue}
    if(p.kind==='townhall'){civicStair(b,p,scene);continue}
    const q=street(d)
    if(!clear(d,q))continue
    const [x,,z]=d.at
    const [s]=course([d.at,q],d.width)
    const {half:w,run}=s
    // 首级与门框平行，末级顺路缘。斜接时两边同时收口，避免一角插入墙内。
    const [u,v]=d.normal
    const point=(t:number,side=0,height=0):XYZ=>
      along([x-v*side,d.at[1]+height,z+u*side],s.point(1,side,height),t)
    gaps.push([q[0],w+.69,q[2]])
    const yard=sheds.has(p.kind)
    const ramp=Math.abs(s.rise)<(yard?run*.269:Math.max(.157,run*.079))
    const iron=!ramp && (civic.has(p.kind)||Math.abs(s.rise)>.89)
    stairs(b,{...s,point},iron?1:0,ramp,true)
  }
  for (const [id,b] of batches){
    const mesh=b.mesh('Doorsteps · '+id)
    if(!mesh.geometry.attributes.position.count)continue
    mesh.userData.pathRange=146
    scene.add(mesh)
  }
  return gaps
}
