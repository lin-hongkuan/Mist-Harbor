import assert from 'node:assert/strict'
import {BoxGeometry,Mesh,Scene,Vector3} from 'three'
import {createTerrain,terrainHeight} from '../src/terrain.ts'
import {createPaths} from '../src/paths.ts'
import {createBuildings} from '../src/buildings.ts'
import {createWaterworks} from '../src/waterworks.ts'
import {createLife} from '../src/life.ts'
import {createWaterfront} from '../src/waterfront.ts'
import {walkingSurface} from '../src/visitor/surface.ts'
import {arrivals} from '../src/visitor/walk.ts'
import {site} from '../src/site.ts'
import {footpaths} from '../src/walk.ts'

const scene=new Scene()
for(const create of [createTerrain,createPaths,createWaterworks,createLife,createBuildings,createWaterfront])create(scene)
const surface=walkingSurface(scene)
await surface.prepare()

let samples=0
const failures=[]
function trace(name,path){
  let y=path[0][1]
  for(let i=1;i<path.length;i++){
    const [a,,b]=path[i-1],[c,,d]=path[i]
    const n=Math.ceil(Math.hypot(a-c,b-d)/.078)
    for(let j=i===1?0:1;j<=n;j++){
      const x=a+(c-a)*j/n,z=b+(d-b)*j/n
      samples++
      const next=surface.floor(x,z,y)
      if(!Number.isFinite(next)){
        failures.push([name,x,y,z].map(v=>typeof v==='string'?v:+v.toFixed(3)))
        return
      }
      y=next
    }
  }
}
function both(id,path){
  trace(id+' →',path)
  trace(id+' ←',path.toReversed())
}

for(const road of site.roads){
  const points=road.points.map(([x,z])=>[x,terrainHeight(x,z),z])
  // 两处架空平台的起点使用桥面标高。绕过桥头立柱和广场议事厅的大阶梯。
  if(road.id==='R036')points.splice(0,1,[-67.54,4.4,17.4],[-67.54,0,20.65],[-69.04,0,20.53])
  if(road.id==='R039')points.splice(7,0,[-239.86,0,126])
  if(road.id==='R084')points[0][1]=8.2
  both(road.id,points)
}
// 电台前的上、下两条路线必须能在同一块石坪会合，再进入后街。
both('南桥头至后街',[[-67.54,4.4,17.4],[-67.54,0,20.65],[-67.8,0,23.55],
  [-71.3,terrainHeight(-71.3,26.88),26.88]])
for(const [name,line] of Object.entries(footpaths))both(name,line)
for(const p of arrivals){
  const l=Math.hypot(p.dx,p.dz)
  trace(p.name,[[p.x,p.y??terrainHeight(p.x,p.z),p.z],[p.x+p.dx/l,0,p.z+p.dz/l]])
}
assert(Number.isNaN(surface.floor(-9.2,0,1)))

// 隔离碰撞体，检查窄门、薄墙、相机、树干和内港水位。
const test=new Scene()
function box(x,y,z,w,h,d){
  const m=new Mesh(new BoxGeometry(w,h,d))
  m.name='Working quay'
  m.position.set(x,y,z)
  test.add(m)
}
box(-9,2.9,0,6,.2,6)
box(-10.75,4.1,1,2.5,2.2,.04)
box(-7.25,4.1,1,2.5,2.2,.04)
box(-9,.7,-5,1,.2,1)
test.userData.trunks=[[-10,-1,.18,3,5]]
const trial=walkingSurface(test)
await trial.prepare()
assert.equal(trial.floor(-9,1,3),3)
for(const [x,z,y] of [[-10,1,3],[-10,-1,3],[-9,-5,.8]])assert(Number.isNaN(trial.floor(x,z,y)))
assert(trial.boom(new Vector3(-10,4.28,.72),new Vector3(-10,4.28,3))<.26)
assert(trial.boom(new Vector3(-10,4.28,0),new Vector3(-10,4.28,-3))<.82)
console.log(site.roads.length,'条道路，',Object.keys(footpaths).length,'条步道，',arrivals.length,'处落点，',samples,'次通行采样')
assert.deepEqual(failures,[])
