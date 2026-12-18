import type { Scene } from 'three'
import type { XYZ, XZ } from '../atlas.ts'
import { site } from '../site.ts'
import { terrainHeight } from '../terrain.ts'
import { Batch, shade } from '../paint.ts'
import { course, move, paved, ribbon, type Strip } from './course.ts'
import { type Paving } from './surface.ts'
import { shoulders, shorePaths, sharedBlock } from './setts.ts'

type Road = (typeof site.roads)[number]
const height = (x:number,z:number) => terrainHeight(x,z)
const plane = ([x,,z]:XYZ):XZ=>[x,z]

// The two old high streets are stone. The yard behind the ship sheds is
// darker pressed ash, with buff earth lanes beyond the last town houses.
function pavingColor(r:Road) {
  if(r.id==='R085'||r.id==='R086') return 0x685f53
  if(r.id==='R037'||r.id==='R042')return 0x786b59
  if(r.kind==='main')return 0x847b70
  if(r.kind==='street')return 0x81776d
  if(r.id>='R045'&&r.id<='R060')return 0x907d68
  if(r.kind==='walk')return 0xa68a61
  return 0x917850
}

function thoroughfare(cover:Paving,r:Road,index:number) {
  const line=r.points.map(([x,z]):XYZ=>[x,0,z])
  const strips=course(line,r.width)
  const c=pavingColor(r)
  const level=r.kind==='main'?.055:r.kind==='street'?.047:r.kind==='lane'?.04:.033
  const stone=r.kind==='main'||r.id>='R038'&&r.id<='R068'
  for(const [i,s] of strips.entries()) {
    if(sharedBlock(r.id,i))continue
    const {point:p,half:w}=s
    const [x0,,z0]=p(0), [x1,,z1]=p(1)
    const ux=(x1-x0)/s.run, uz=(z1-z0)/s.run
    // The east and west branches become a pedestrian forecourt where
    // the clock hall steps descend to the north edge of the square.
    const court=r.id==='R039'&&x0>-225&&x1<-259
    const cottages=r.id==='R069' && i>=2 && i<7
    const tone=(x:number,z:number)=>{
      if(court)return 0xa39581
      const a=x-x0,b=z-z0, cross=Math.abs(b*ux-a*uz)
      const tread=Math.min(1,cross/w), station=a*ux+b*uz
      const facet=.039*Math.sin(station*1.44+tread*.88)+.023*Math.sin(z*2.28-x*.69)
      const rut=.053*Math.cos((tread+.056*Math.sin(x*.12))*6.41)
      return shade(c,1.032-.141*tread+facet+rut)
    }
    cover.cover([plane(p(0,-w)),plane(p(0,w)),plane(p(1,w)),plane(p(1,-w))],
      level+(index%8)*.00073,tone,stone||cottages?(x,z)=>[(x-x0)*ux+(z-z0)*uz,(z-z0)*ux-(x-x0)*uz,court?9:cottages?-w:w]:undefined)
  }
}

// Only the treads, exposed risers and cheeks show on a long hill flight.
// Building one complete box per stone would bury most of its geometry.
function steps(b:Batch,{point:p,half:w,rise}:Strip) {
  const n=Math.ceil(Math.abs(rise)/.181), offset=rise/(2*n)
  const edge=rise>0
  for(let j=0;j<n;j++){
    const u=j/n,v=(j+1)/n
    const a=p(u,-w,offset),c=p(u,w,offset),d=p(v,w,-offset),e=p(v,-w,-offset)
    const base=shade(0x8d7962,.89+.16*b.rng())
    b.face([a,c,d,e],[base,base,shade(base,.89),base])
    const left=edge?a:e,right=edge?c:d
    const h=-Math.abs(2*offset)
    b.face([left,move(left,h),move(right,h),right],0x514638)
    b.face([a,e,move(e,-.38),move(a,-.38)],0x584c3e)
    b.face([c,d,move(d,-.38),move(c,-.38)],0x5d4f43)
  }
}

/** Short flights are confined to the steepest stretches. The two ends
 * meet a landing cut from the actual surveyed surface, in both directions. */
function flights(b:Batch,r:Road) {
  if(r.kind==='main')return
  const width=Math.min(2.43,r.width*.82)
  for(let i=1;i<r.points.length;i++) {
    const a=r.points[i-1], c=r.points[i]
    const len=Math.hypot(a[0]-c[0],a[1]-c[1])
    if(len<4)continue
    const n=Math.ceil(len/3.64)
    const dt=len/n
    function at(j:number):XYZ {
      const x=a[0]+(c[0]-a[0])*j/n, z=a[1]+(c[1]-a[1])*j/n
      return [x,height(x,z)+.089,z]
    }
    let start=at(0)
    for(let j=1;j<=n;j++) {
      const end=at(j)
      const slope=Math.abs(end[1]-start[1])/dt
      if(slope>.34 && slope<.72) steps(b,course([start,end],width)[0])
      start=end
    }
  }
}

function crossing(a:XZ,b:XZ,c:XZ,d:XZ) {
  const ax=b[0]-a[0], az=b[1]-a[1], bx=d[0]-c[0], bz=d[1]-c[1]
  const det=ax*bz-az*bx
  if(Math.abs(det)<1e-6)return
  const x=c[0]-a[0], z=c[1]-a[1]
  const u=(x*bz-z*bx)/det,v=(x*az-z*ax)/det
  if(u<0||u>1||v<0||v>1)return
  const angle=Math.atan2(az,ax), sin=Math.abs(Math.sin(angle-Math.atan2(bz,bx)))
  return {x:a[0]+ax*u,z:a[1]+az*u,angle,sin}
}

/** The arch is set diagonally where the brook cuts across a road.
 * The voussoirs are cut in elevation. No column sits in the stream. */
function culvert(b:Batch,r:Road,i:number) {
  for(const stream of site.streams)for(let j=1;j<stream.length;j++) {
    const hit=crossing(r.points[i-1],r.points[i],stream[j-1],stream[j])
    if(!hit)continue
    const {x,z,angle,sin}=hit
    const half=Math.min(4.1,1.33/Math.max(.32,sin)), run=half+1.65
    const u=Math.cos(angle),v=Math.sin(angle), w=r.width*.502
    const a=height(x-u*run,z-v*run)+.062, c=height(x+u*run,z+v*run)+.062
    const centre=Math.max(height(x,z)+.703, (a+c)*.5+.266)
    b.at(x,centre,z,-angle,()=>{
      const points:XYZ[]=[[-run,a-centre,0],[-half,.013,0],[half,.013,0],[run,c-centre,0]]
      const parts=course(points,2*w)
      for(const [k,s] of parts.entries()){
        ribbon(b,s,0,k===1?.228:.902,0x776a55)
        for(const sign of [-1,1]){
          const edge=w*sign*.947
          b.beam(s.point(0,edge,.182),s.point(1,edge,.182),.373,0x625749)
          b.beam(s.point(0,edge,.392),s.point(1,edge,.392),.129,0x98846c)
        }
      }
      for(const sign of [-1,1]){
        b.box((half+.468)*sign,-.88,0,.928,1.414,w*2,0x524a40)
        for(let k=0;k<11;k++){
          const arc=(t:number,rise:number):XYZ=>[Math.cos(t*Math.PI/11)*half,
            -1.064+rise*Math.sin(t*Math.PI/11),sign*w]
          b.face([arc(k,.596),arc(k+.969,.596),arc(k+.969,.838),arc(k,.838)],shade(0x96846c,.873+.181*b.rng()))
          b.face([arc(k,.838),arc(k+1,.838),[arc(k+1,.838)[0],-.149,sign*w],[arc(k,.838)[0],-.149,sign*w]],0x5d5449)
        }
      }
    })
  }
}

function plaza(cover:Paving,b:Batch) {
  for(const square of site.squares) {
    if(square.name==='医院前庭'||square.name==='钟楼广场')continue
    const poly=square.polygon
    const [a,p,,q]=poly
    const width=Math.hypot(a[0]-p[0],a[1]-p[1])
    const u=(p[0]-a[0])/width,v=(p[1]-a[1])/width
    const green=square.kind==='green', works=square.kind==='yard'
    const base=green?0x716d45:works?0x78674e:square.kind==='apron'?0x8d7963:0xa08c73
    cover.cover(poly,.03,(x,z)=>shade(base,.957+.041*Math.sin(x*.563+z*.283)+.03*Math.cos(z*.78)))
    for(let k=0;k<4;k++){
      const a=poly[k],c=poly[(k+1)%4]
      const mid=(p:XZ):XZ=>[p[0]+(poly[(k+2)%4][0]-poly[k][0])*.017,
        p[1]+(poly[(k+2)%4][1]-poly[k][1])*.017]
      const q=poly[(k+3)%4], end:XZ=[c[0]+(q[0]-c[0])*.017,c[1]+(q[1]-c[1])*.017]
      cover.cover([a,c,end,mid(a)],.042,()=>shade(base,.762))
    }
    if(green||works)continue
    const depth=Math.hypot(q[0]-a[0],q[1]-a[1])
    const pos=(t:number,j:number):XZ=>[a[0]+u*t-v*j,a[1]+v*t+u*j]
    // A few weathered bands and patched thresholds distinguish civic stone
    // from the compressed earth lanes and the olive terraces.
    for(let j=1.35;j<depth-1;j+=1.49+b.rng()*.474){
      const start=.89+b.rng()*3.6,end=width-1.1-b.rng()*2
      if(end-start<1)continue
      cover.cover([pos(start,j),pos(end,j),pos(end,j+.105),pos(start,j+.091)],.037,()=>shade(base,.86))
    }
  }
}

/** All planned town streets, field tracks and works approaches. */
export function islandRoutes(scene:Scene,cover:Paving,gaps:XYZ[]) {
  const b=new Batch(4101)
  shorePaths(cover,gaps)
  const order={main:3,street:2,lane:1,walk:0} as Record<string,number>
  const routes=[...site.roads].sort((a,b)=>order[a.kind]-order[b.kind])
  const blocks=new Map<number,Batch>()
  for(const [i,r] of routes.entries()){
    thoroughfare(cover,r,i)
    if(r.id>='R036'&&r.id<='R068')shoulders(blocks,r,gaps)
    flights(b,r)
    for(let j=1;j<r.points.length;j++)culvert(b,r,j)
  }
  plaza(cover,b)
  const first=site.roads.find(r=>r.id==='R036')?.points[0]
  if(first) {
    const [x,z]=first
    paved(b,[[x,height(x,z)+.052,z],[-68.15,4.4,17.25],[-67.2,4.4,16.43]],1.391,0x695e53)
  }
  scene.add(b.mesh('Outer paths · stone flights and culverts'))
  for(const [id,block] of blocks){
    const mesh=block.mesh('Town · kerbs '+id)
    mesh.userData.pathRange=107
    scene.add(mesh)
  }
}
