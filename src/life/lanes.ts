import type {XYZ} from '../atlas.ts'
import {Batch, shade} from '../paint.ts'
import {site} from '../site.ts'
import {ground, terrainHeight} from '../terrain.ts'
import {bin, cart, creel, iron, old, rope} from './goods.ts'
import {resident} from './residents.ts'

// The lights hang from the masonry, even on steep sites where the sill is a
// full flight of steps above the street. The shop blades occupy the other jamb.
function sconce(b:Batch) {
  const metal=0x324240
  b.box(0,0,0,.141,.517,.118,metal)
  b.beam([0,.205,.019],[0,.205,.779],.054,metal)
  b.beam([0,-.175,.042],[0,.205,.48],.041,metal)
  b.tube([0,.218,.636],[0,.031,.636],.024,metal)
  b.tube([0,-.088,.636],[0,.052,.636],.252,metal,.053,6)
  b.tube([0,-.411,.636],[0,-.082,.636],.138,0xffc670,.183,6,.61)
  for(let i=0;i<6;i++){
    const x=Math.cos(i*Math.PI/3), z=Math.sin(i*Math.PI/3)
    b.beam([.14*x,-.408,.636+.14*z],[.193*x,-.082,.636+.193*z],.023,iron)
  }
  b.tube([0,-.484,.636],[0,-.401,.636],.105,iron,.179,6)
}

function planter(b:Batch,petals:number) {
  b.tube([0,-.008,0],[0,.395,0],.198,0x975138,.305,9)
  b.tube([0,.357,0],[0,.431,0],.331,0xb16544,.334,9)
  b.tube([0,.431,0],[0,.437,0],.292,old,.292,9)
  for(let i=0;i<17;i++){
    const a=i*2.4,x=Math.cos(a),z=Math.sin(a),y=.506+.275*b.rng()
    const l:XYZ=[.16*x-.096*z,y,.16*z+.096*x],r:XYZ=[.26*x+.084*z,y-.036,.26*z-.084*x]
    const dye=shade(0x6f793e,.64+b.rng()*.57)
    b.face([[.084*x,.42,.084*z],l,r],[0x303c27,dye,dye])
    b.face([l,r,[x*.453,y-.093,z*.453]],dye)
    if(i%2) {
      b.tube(l,[l[0],y+.087,l[2]],.048,shade(petals,.93+.19*b.rng()),.083,5)
    }
  }
}

function barrel(b:Batch,h:number) {
  for(const s of [-1,1]){
    b.tube([0,h*.5,0],[0,h*(.5+.491*s),0],.41*h,0x895b3c,.337*h,11)
    for(const t of [.177,.437]){
      const y=h*(.5+s*t), w=h*(.421-.142*t)
      b.tube([0,y-.024,0],[0,y+.024,0],w,0x45423b,w,11)
    }
  }
  b.tube([0,h*.99,0],[0,h,0],h*.29,old,h*.29,11)
}

// A working ledge set into the bank. Board ends project out over the
// stonework, with two corbels bearing the front corners of each shop.
function ledge(b:Batch,w:number,d:number,depth=1.554) {
  b.box(0,-.082-depth/2,d*.446,w,depth,d*.91,0x635e55)
  for(let i=0;i<5;i++)b.box(0,-.081,(i+.5)*d*.2,w+.098,.162,d*.2-.012,
    shade(0x896449,.91+.16*b.rng()))
  for(const s of [-1,1]){
    const x=s*(w*.5-.113)
    b.beam([x,-.666,d*.87],[x,-.165,d*.96],.129,old)
  }
}

function fishmonger(b:Batch) {
  ledge(b,3.254,1.256)
  b.at(-1.131,0,.581,-.35,()=>barrel(b,.82))
  b.at(-1.131,.824,.581,-.19,()=>bin(b,true,.153))
  b.at(.444,0,.747,-.36,()=>resident(b,3,'sort'))
  b.at(-.304,0,.862,.15,()=>{
    barrel(b,.683)
    b.at(0,.683,0,.024,()=>bin(b,true,.242))
  })
  b.at(1.084,0,.501,.17,()=>creel(b,.395,true))
}

// Re-used signal cloth marks just the bend above the net yard. Clearance
// is measured from the street at the pole rather than the downhill verge.
function bunting(b:Batch,x:number,z:number,y:number) {
  const px=-185.38,pz=89.22,base=terrainHeight(px,pz)
  const end=terrainHeight(-184,92)+4.78
  b.tube([px,base-.32,pz],[px,end+.18,pz],.102,old,.064,7)
  b.tube([px,end+.067,pz],[px,end+.21,pz],.118,0xb28652,.074,7)
  b.tube([px,base-.42,pz],[px,base+.8,pz],.187,0x625649,.166,7)
  for(const v of [.44,.69])b.tube([px,base+v,pz],[px,base+v+.055,pz],.195,iron,.195,7)
  const point=(t:number):XYZ=>[x+(px-x)*t,y+(end-y)*t-2.05*t*(1-t),z+(pz-z)*t]
  for(let i=0;i<14;i++){
    const a=point(i/14), c=point((i+1)/14)
    b.beam(a,c,.024,old)
    if(i<2||i===7||i===8||i>11)continue
    const u=point((i+.17)/14),v=point((i+.85)/14)
    const drop=.431+.156*b.rng(),col=[0xbf4931,0xf3dfb5,0x448788,0xdfa847][i%4]
    const tip:XYZ=[(u[0]+v[0])*.5+.159,u[1]-drop,(u[2]+v[2])*.5+.058]
    const mid:XYZ=[tip[0]-.157,tip[1]+drop*.55,tip[2]-.052]
    b.face([u,v,mid],col)
    b.face([u,mid,tip],shade(col,.77))
    b.face([mid,v,tip],shade(col,.91))
  }
}

export function lanes(row:(x:number)=>Batch) {
  // Select one side of each doorway, leaving the steps and their iron rail clear.
  for(const i of [30,32,33,34,47,48,49,50,51,52,53,55,77,79,80,81,82,83,84,85,114,115,116]) {
    const p=site.buildings[i], b=row(p.x), yaw=-p.yaw+(p.front<0?Math.PI:0)
    const x=p.x+Math.sin(yaw)*(p.depth*.5-.134),z=p.z+Math.cos(yaw)*(p.depth*.5-.134)
    const y=ground(p.x,p.z)+.086, sign=i%2?-1:1
    const trade=p.kind==='shop'||p.kind==='inn'
    b.at(x,y,z,yaw,()=>{
      if(i!==51 && (trade||i%3===0))b.at(sign*(p.width*.5-.403),2.877,0,0,()=>sconce(b))
      if(i===50)b.at(1.128,.045,0,0,()=>fishmonger(b))
      else if(i===33){
        // 仓库门宽近 2.5 米，右侧余宽只容得下一列桶筐。
        b.at(2.185,.041,0,0,()=>{
          ledge(b,1.162,1.013)
          b.at(0,0,.49,.097,()=>barrel(b,.878))
          b.at(0,.878,.49,.23,()=>creel(b,.228))
        })
      } else if(i===32){
        b.at(1.05,.041,0,0,()=>{
          ledge(b,1.922,1.013)
          b.at(-.411,0,.49,.097,()=>barrel(b,.878))
          b.at(.36,0,.466,.178,()=>barrel(b,.661))
          b.at(.36,.661,.466,.23,()=>creel(b,.228))
        })
      } else if(![51,52,81,114].includes(i)){
        const offset=sign*(p.width*.5-1.163)
        // Seat the existing stone plinth at its downhill corners too.
        let depth=1.554
        for(const u of [offset-.71,offset,offset+.71])for(const v of [0,.39,.78]){
          const h=terrainHeight(x+u*Math.cos(yaw)+v*Math.sin(yaw),z-u*Math.sin(yaw)+v*Math.cos(yaw))
          depth=Math.max(depth,y-h+.16)
        }
        b.at(offset,.084,0,0,()=>{
          ledge(b,1.419,.864,depth)
          b.at(-.329,0,.394,.039,()=>planter(b,i%3?0xeab368:0xd87156))
          b.at(.35,0,.431,-.043,()=>planter(b,i%2?0xd67c5c:0xdcd2ac))
        })
      }
    })
    if(i===51)bunting(b,x,z,y+3.122)
  }
  // Pairs of neighbours use the paved shoulder. Cart handles trail along
  // the quay. Keep the haul lanes across the street clear of cargo.
  const at=(x:number,z:number,a:number,fn:(b:Batch)=>void)=>{
    const b=row(x)
    b.at(x,terrainHeight(x,z)+.011,z,a,()=>fn(b))
  }
  // 两车平行于街沿停放，避开 51 号店前的台阶和转角的旗杆。
  at(-183.21,88.55,-1.162,cart)
  at(-181.86,88.04,-1.17,b=>b.at(0,.027,0,0,()=>resident(b,6,'offer')))
  at(-195.71,94.15,1.95,b=>resident(b,9,'bid'))
  at(-194.32,93.59,-1.19,b=>resident(b,10))
  at(-190.77,113.51,1.93,b=>resident(b,1,'offer'))
  at(-189.37,112.98,-1.21,b=>resident(b,4))
  at(-190.07,113.24,.081,b=>creel(b,.232,true))
  at(-181.09,67.86,1.966,cart)
  at(-182.38,68.36,1.93,b=>resident(b,3,'sort'))
  at(-194.5,72.84,.22,b=>{
    barrel(b,.862)
    b.at(.677,0,.184,.042,()=>barrel(b,.728))
    b.at(.676,.731,.177,.046,()=>creel(b,.24,true))
    for(let i=0;i<4;i++)b.tube([0,.868+i*.04,0],[0,.902+i*.04,0],.227,rope,.229,10)
  })
}
