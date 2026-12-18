import type { Scene } from 'three'
import type { XYZ } from '../atlas.ts'
import { Batch, shade } from '../paint.ts'
import { urbanColor } from '../district.ts'
import { fracture, grade, workingEdge } from './height.ts'
import type { Survey } from './survey.ts'

export function pigment(a: number,b: number,t: number) {
  const bit = (n: number) => Math.round((a>>n & 255)*(1-t) + (b>>n & 255)*t)
  return (bit(16)<<16) | (bit(8)<<8) | bit(0)
}

export function place(scene: Scene, brush: Batch, name: string, distant = false) {
  const mesh = brush.mesh(name)
  if (distant) {
    mesh.userData.noShadow = true
    mesh.castShadow = false
    mesh.receiveShadow = true
  }
  scene.add(mesh)
}

/** The renderer can cull whole valleys, including in reflections. Near
 * structures use tighter bounds and cast shadows on the quay and footways. */
export class Sectors {
  private readonly patches = new Map<number,{brush:Batch;close:boolean}>()
  at(x:number,z:number) {
    const close=x>-124 && x<100 && z>-140 && z<99
    const width=close ? 107 : x < -535 || z < -230 || z > 265 ? 299 : 164
    const id=(width*30+Math.floor(x/width))*30+Math.floor(z/width)
    let group=this.patches.get(id)
    if(!group){
      group={brush:new Batch(34+id),close}
      this.patches.set(id,group)
    }
    return group.brush
  }
  add(scene:Scene,name:string) {
    for(const [id,{brush,close}] of this.patches) {
      place(scene,brush,name+' · '+id,!close)
      this.patches.delete(id)
    }
  }
}

/** Positive iron staining in the south, slate in the north. The exposed
 * edge keeps a wet rim regardless of the slope of the benches above. */
function baseTone(x: number, h: number, z: number) {
  const band = fracture(.52*x + .78*h, .35*z -.32*h)
  return pigment(z < -12 ? 0x353439 : 0x393538, z < -12 ? 0x595454 : 0x62534a, .46 + .22*band)
}

function colour(x: number,h: number,z: number,vertical: number) {
  const cleft = baseTone(x,h,z)
  const mineral = .49+.22*fracture(.56*x,.56*z)
  const turf = pigment(0x454636,0x837043,grade(-.15,1.15,mineral))
  const yard = pigment(0x645841,0x8e795d,grade(-.32,1.22,mineral))
  const worn = x > -84 && x < 80 && z > -34 && z < 58 ? grade(2.2,-1.8,workingEdge(x,z)) : 0
  const moss = grade(.61,.91,vertical) * grade(87,18,h)
  return urbanColor(x,z,h,vertical,pigment(cleft,pigment(turf,yard,worn),moss))
}

// Parts of the shore faced with ashlar by the harbour builders have
// vertical returns. The natural sections consist of a dipping seam, a
// dark overhang and wet talus rather than a single uniform extrusion.
function faced(x: number,z: number) {
  if (x>=37 && x<=42.1 && Math.abs(z)<10.35)return true
  if (x < -60 && x>-446 && z>=-97 && z<90) return true
  if (x >= -54.1 && x <= -36.5 && z > 10 && z < 17.2) return true
  if (x > -6.1 && x <= 37.3 && z > 0 && z < 10) return true
  if (x < 37.25 && z <= 0 && z >= -18.53) return true
  return x > 66.5 && z >= 19 && z < 37
}

function erodedFoot(x: number,z: number,h: number) {
  if (faced(x,z)) return 0
  const size = .36 + .064 * Math.min(h,21)
  return size * (.92 + .18 * fracture(x,z))
}

type Margin = { top: XYZ; shoulder: XYZ; toe: XYZ; foot: XYZ }
function margin(p: XYZ, following: XYZ, previous: XYZ): Margin {
  const [x,h,z] = p
  const dx=following[0]-previous[0], dz=following[2]-previous[2]
  const k = erodedFoot(x,z,h) / Math.hypot(dx,dz)
  const at = (y: number, r: number): XYZ => [x - dz*k*r, y, z + dx*k*r]
  return {
    top:p, shoulder:at(h*(.74+.09*Math.sin(x*.57+z*.21)),.48),
    toe:at(Math.min(1.68,h*.16),.68),foot:at(-2.3,1.34),
  }
}

function skirts(b: Batch, vertices: XYZ[], coast: Map<number,number>) {
  const strips = new Map<number,Margin>()
  for (const [a,i] of coast) {
    const j = coast.get(i)!
    strips.set(i,margin(vertices[i],vertices[j],vertices[a]))
  }
  for (const [a,j] of coast) {
    const left=strips.get(a)!, right=strips.get(j)!
    const [x,h,z]=left.top
    const cliff=baseTone(x,h,z), dark=shade(cliff,.78)
    const line=pigment(0x353a35,0x46403d,.5+.4*Math.sin(x*.35))
    b.face([left.foot,right.foot,right.toe,left.toe],[0x23282b,0x282825,line,line])
    b.face([left.toe,right.toe,right.shoulder,left.shoulder],[dark,dark,cliff,cliff])
    b.face([left.shoulder,right.shoulder,right.top,left.top],
      [shade(cliff,.94),cliff,shade(cliff,1.09),shade(cliff,1.07)])
  }
}

export function bedrock(scene: Scene,{vertices,indices}: Survey) {
  const plates = new Batch(721), terrain=new Sectors()
  const edges = new Set<number>()
  for (const t of indices) {
    const a=vertices[t[0]], b=vertices[t[1]], c=vertices[t[2]]
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    const u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2]
    const upward = dz*u - dx*w
    const vertical = upward / Math.hypot(dy*w - dz*v,upward,dx*v-dy*u)
    const tone = colour((a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3,vertical)
    const top = Math.max(a[1],b[1],c[1])
    const jitter = .977 + plates.rng()*.046
    const dye = (p: XYZ) => shade(tone,jitter*(1-.13*grade(0,3.1,top-p[1])))
    const layer = terrain.at(a[0],a[2])
    layer.face([a,b,c],[dye(a),dye(b),dye(c)])
    for (let i=0;i<3;i++) {
      const m=t[i], n=t[(i+1)%3]
      if (!edges.delete(n*0x100000+m)) edges.add(m*0x100000+n)
    }
  }
  const coast = new Map<number,number>()
  for (const key of edges) coast.set(Math.floor(key/0x100000),key%0x100000)
  skirts(plates,vertices,coast)
  place(scene,plates,'Tidal cuts',true)
  terrain.add(scene,'Surveyed rock and harbour terraces')
}
