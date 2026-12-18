import type { Scene } from 'three'
import type { XZ, XYZ } from '../atlas.ts'
import { ground, terrainHeight } from '../terrain.ts'
import { site, type Parcel } from '../site.ts'
import { Batch, shade } from '../paint.ts'
import { along, course, slab } from './course.ts'
import type { Paving } from './surface.ts'

type Door = { at:XYZ, normal:XZ, width:number, plot:Parcel }
const sheds=new Set(['shed','works','store'])
const civic=new Set(['school','townhall','church'])

/** Position the apron from the same bay and threshold used in the facade.
 * Preserve each doorway even where the island falls quickly behind it. */
function threshold(p:Parcel,i:number):Door {
  const old=i<11, yaw=-p.yaw+(p.front<0?Math.PI:0)
  const w=p.width-(old ? .343 : .266), d=p.depth-(old ? .315 : .268)
  const n=Math.max(2,Math.round(w/2.589))
  const centre=old ? -(i===6||i===9?.103:.223)*w :
    p.kind==='church'?-.334*(p.width-.284):sheds.has(p.kind)||civic.has(p.kind)?0:
      (i%2===0?-1:1)*w*(.5-.5/n)
  const u=Math.sin(yaw), v=Math.cos(yaw)
  const width=sheds.has(p.kind)?Math.min(3.8,w*.43):civic.has(p.kind)?2.72:
    p.kind==='shop'||p.kind==='inn'?1.55:1.288
  const face=d*.5+(old || sheds.has(p.kind)||civic.has(p.kind) ? .02:.415)
  return {
    at:[p.x+centre*v+face*u,ground(p.x,p.z)+.086,p.z-centre*u+face*v],
    normal:[u,v], width, plot:p,
  }
}

function level(x:number,z:number):XYZ {
  return [x,terrainHeight(x,z)+.053,z]
}

function lip(b:Batch,p:XYZ,q:XYZ,width:number,drop=.265) {
  const lateral=Math.hypot(q[2]-p[2],q[0]-p[0])
  if(lateral<.025)return
  const [{point:at,half:w}]=course([p,q],width)
  const top=[at(0,-w),at(0,w),at(1,w),at(1,-w)]
  // Seat the downhill corner as well as the doorway centre on cross-slopes.
  const depth=top.reduce((h,[x,y,z])=>Math.max(h,y-terrainHeight(x,z)+.14),drop)
  slab(b,top,0x766a59,0x675748,depth)
}

/** Keep stair risers vertical. Seats follow the measured bank under each
 * cheek, so wall panels reach down into the slope even beside a cut. */
function stair(b:Batch,a:XYZ,c:XYZ,width:number,iron:boolean) {
  const [{point:p,run,half:w,rise}]=course([a,c],width)
  if(run<.04)return
  if(Math.abs(rise)<.176){lip(b,a,c,width,.422);return}
  const n=Math.max(1,Math.ceil(Math.abs(rise)/.174))
  const offset=rise/(2*n)
  // The paved apron also covers the bank under a flight. Clear its high
  // corner, tapering the lift so both landings stay within one step.
  const lift=Array.from({length:n},(_,i)=>{
    let h=0
    for(const t of [i/n,(i+.5)/n,(i+1)/n])for(const side of [-w,0,w]){
      const [x,,z]=p(t,side)
      h=Math.max(h,terrainHeight(x,z)+.055-(a[1]+(2*i+1)*offset))
    }
    return Math.min(.14,h)
  })
  for(let i=1;i<n;i++)lift[i]=Math.max(lift[i],lift[i-1]-.045)
  for(let i=n-2;i>=0;i--)lift[i]=Math.max(lift[i],lift[i+1]-.045)
  for(let i=0;i<n;i++) {
    const u=i/n,v=(i+1)/n
    const top=[p(u,-w,offset+lift[i]),p(u,w,offset+lift[i]),p(v,w,lift[i]-offset),p(v,-w,lift[i]-offset)]
    const depth=top.reduce((h,[x,y,z])=>Math.max(h,y-terrainHeight(x,z)+.185),.225)
    const color=shade(0x806d55,.89+b.rng()*.175)
    // Wear catches the light at the downhill edge in either direction.
    const rim=shade(color,1.135)
    slab(b,top,rise>0?[rim,rim,color,color]:[color,color,rim,rim],shade(color,.773),depth)
  }
  if(!iron||Math.abs(rise)<.855)return
  const count=Math.max(1,Math.round(run/1.763)), side=w-.054
  const inset=Math.min(.14/run,.5/n)
  for(let j=0;j<=count;j++){
    const t=inset+(1-2*inset)*j/count
    b.tube(p(t,side,-.139),p(t,side,.896),.027,0x403d39,.025,5)
  }
  b.tube(p(inset,side,.883),p(1-inset,side,.883),.03,0x423b33,.029,5)
}

/** The town hall has three bays, served by a single broad stair. It lands
 * at the level of the square across the road, not on the steep road crown. */
function civicStair(b:Batch,p:Parcel) {
  const y=ground(p.x,p.z)+.086, yaw=Math.PI-p.yaw
  const porch=(p.depth-.272)*.5+1.1
  const first=porch+1.076, last=11.953
  const landing=terrainHeight(p.x+Math.sin(yaw)*last,p.z+Math.cos(yaw)*last)+.066
  const drop=y-landing,n=Math.ceil(drop/.171),d=(last-first)/n,r=drop/n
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
      const base:XYZ=[side*4.244,-drop,last-.241]
      b.box(base[0],base[1]-.07,base[2],.47,1.524,.561,0x73624f)
      b.box(base[0],base[1]+.699,base[2],.534,.071,.618,0x998773)
    }
  })
}

function mouths(b:Batch,d:Door,i:number) {
  const {at,normal:[u,v]}=d
  const start:XYZ=[at[0]+u*.691,at[1],at[2]+v*.691]
  lip(b,at,start,1.553,Math.max(.47,at[1]-terrainHeight(start[0],start[2])+.312))
  const steps=(p:XYZ,q:XYZ,w=1.42)=>stair(b,p,q,w,true)
  if(i<8) {
    // Doors on the sheltered side descend separately to the old warehouse
    // street. The very narrow middle plot turns along its own wall first.
    if(i===5) {
      const near:XYZ=[-54.01,start[1]-1.21,31.21]
      const corner:XYZ=[-53.56,near[1],30.83]
      steps(start,near,1.169)
      lip(b,near,corner,1.23,2.16)
      steps(corner,level(-53.29,29.463),1.146)
    } else {
      const ends:Record<number,XZ>={4:[-62.39,28.47],6:[-49.63,29.964],7:[-69.4,27.59]}
      const [x,z]=ends[i]
      steps(start,level(x,z),i===6?1.62:1.391)
    }
  } else if(i===8){
    steps(start,[-53.49,8.44,41.86],1.22)
    lip(b,[-53.49,8.44,41.86],[-46.91,8.44,41.86],1.25,3.788)
  } else if(i===9){
    const lower:XYZ=[-43.92,7.646,41.081]
    steps(start,lower,1.277)
    lip(b,lower,[-37.37,7.646,40.85],1.236,3.749)
  } else {
    steps(start,[-34.45,6.197,40.451],1.209)
    steps([-34.45,6.197,40.451],level(-33.931,36.633),1.204)
  }
}

type Curb = { x:number,z:number,dx:number,dz:number,inv:number,half:number }
const curbs:Curb[]=site.roads.flatMap(r=>r.points.slice(1).map(([x,z],i)=>{
  const dx=r.points[i][0]-x,dz=r.points[i][1]-z
  return {x,z,dx,dz,inv:1/(dx*dx+dz*dz),half:r.width*.5}
}))

/** Approach only roads in front of the building. Project onto the nearest
 * curb within the frontage. Back lots instead receive a short landing. */
function street(d:Door):XYZ {
  const {at:[x,,z],normal:[u,v]}=d
  let nearest=10.6
  let destination=level(x+u*1.43,z+v*1.43)
  for(const s of curbs){
    const t=Math.max(0,Math.min(1,((x-s.x)*s.dx+(z-s.z)*s.dz)*s.inv))
    const dx=s.x+t*s.dx-x,dz=s.z+t*s.dz-z
    const length=Math.hypot(dx,dz)
    const remaining=Math.max(.37,length-s.half+.232)
    const alignment=(dx*u+dz*v)/Math.max(.001,length)
    const cost=remaining+3*(1-alignment)
    if(cost>=nearest||alignment<.55)continue
    nearest=cost
    destination=level(x+dx*remaining/length,z+dz*remaining/length)
  }
  return destination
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

export function doorsteps(scene:Scene,skin:Paving) {
  const gaps:XYZ[]=[]
  const batches=new Map<number,Batch>()
  for(const [index,p] of site.buildings.entries()){
    // The drydock gantry (23) opens directly onto its own slipway.
    if(index<4 || (index>=11&&index<15) || index===23 || ['tower','light','market','plant'].includes(p.kind))continue
    const d=threshold(p,index)
    const key=Math.floor(p.x/179)*128+Math.floor(p.z/179)
    let b=batches.get(key)
    if(!b){b=new Batch(381+index);batches.set(key,b)}
    if(index<11){mouths(b,d,index);continue}
    if(p.kind==='townhall'){civicStair(b,p);continue}
    const q=street(d)
    if(!clear(d,q))continue
    const [x,y,z]=d.at,dx=q[0]-x,dz=q[2]-z
    const distance=Math.hypot(dx,dz)
    if(distance<.093)continue
    const run=course([d.at,q],d.width)[0]
    const w=run.half
    const quad=[run.point(0,-w),run.point(0,w),run.point(1,w),run.point(1,-w)]
    // Allow half a kerb block at each jamb, keeping the stone run between doors.
    gaps.push([q[0],w+.64,q[2]])
    skin.cover(quad.map(([u,,v])=>[u,v]),.026,()=>sheds.has(p.kind)?0x796852:0x8e7c65,
      (u,v)=>[((u-x)*dx+(v-z)*dz)/distance,((v-z)*dx-(u-x)*dz)/distance,w])
    if(sheds.has(p.kind)){
      if(distance<3.5 && Math.abs(y-q[1])<distance*.28)lip(b,d.at,q,d.width)
      continue
    }
    if (Math.abs(y-q[1])<.21)continue
    // On a high cut, let the bottom tread occupy the pavement apron.
    // A bulky landing would leave too little horizontal run here.
    const steep=Math.abs(y-q[1])>.51*distance
    const distanceToSeat=Math.min(.538,(steep?.09:.22)*distance)
    const seat=run.point(distanceToSeat/distance)
    seat[1]=y-.012
    // street() already overlaps the road by .232 m. Keep hard geometry
    // inside that apron, clear of the raised curb and the walking lane.
    let end=q, slope=Math.abs(seat[1]-q[1])/(distance-distanceToSeat)
    // Retain the longer flight only when the short one would be too steep.
    if(slope>1.42 && steep) {
      end=level(q[0]+.38*dx/distance,q[2]+.38*dz/distance)
      slope=Math.abs(seat[1]-end[1])/(distance-distanceToSeat+.38)
    }
    if(slope>1.42 || slope<.138)continue
    lip(b,d.at,seat,d.width,.395)
    stair(b,seat,end,d.width,steep||civic.has(p.kind)||p.kind==='inn')
  }
  for (const [id,b] of batches){
    const mesh=b.mesh('Doorsteps · '+id)
    if(!mesh.geometry.attributes.position.count)continue
    mesh.userData.pathRange=146
    scene.add(mesh)
  }
  return gaps
}
