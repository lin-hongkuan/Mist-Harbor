import assert from 'node:assert/strict'
import { site } from '../src/site.ts'
import { terrainHeight } from '../src/terrain.ts'

// 按实际地表三角形插值，每半米沿路测一次，横穿车行面共取九点。
const samples=[]
for(const {id,points,width} of site.roads){
  if(id>'R069' && !['R082','R085','R086'].includes(id))continue
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1], [a,b]=points[i]
    const length=Math.hypot(a-x,b-z), n=Math.ceil(length/.5)
    const u=(a-x)/length, v=(b-z)/length
    for(let j=0;j<n;j++){
      const run=(j+.5)*length/n
      const cx=x+u*run,cz=z+v*run
      const at=(r,d=0)=>terrainHeight(cx-v*r+u*d,cz+u*r+v*d)
      const grade=Math.abs(at(0,.25)-at(0,-.25))/.5
      const roll=Math.abs(at(width/2)-at(-width/2))/width
      let cross=0
      for(let k=-4;k<4;k++)cross=Math.max(cross,Math.abs(at((k+1)*width/8)-at(k*width/8))*8/width)
      samples.push({id,cx,cz,grade,roll,cross})
    }
  }
}
for(const [lo,hi,g,r,c] of [
  ['R036','R037',.31,.17,.8], // 两段桥头在上层桥台下方另有石坪
  ['R038','R068',.65,.25,.55],
  ['R069','R069',.65,.25,.55],
  ['R082','R082',.55,.22,.4],
  ['R085','R086',.3,.1,.1],
]){
  const rows=samples.filter(p=>p.id>=lo&&p.id<=hi)
  assert.ok(rows.length)
  const peaks=[]
  for(const [name,limit] of [['grade',g],['roll',r],['cross',c]]){
    const p=rows.reduce((a,b)=>a[name]>b[name]?a:b)
    const label=p.id+' ('+p.cx.toFixed(2)+', '+p.cz.toFixed(2)+') '+name
    assert.ok(p[name]<=limit,label+' '+p[name]+' > '+limit)
    peaks.push(name+'='+p[name].toFixed(3))
  }
  console.log(lo,hi,rows.length,...peaks)
}
