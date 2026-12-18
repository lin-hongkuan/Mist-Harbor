import type { PerspectiveCamera, Scene, Vector3 } from 'three'
import { coast, mounts, plans } from '../atlas.ts'
import { Batch } from '../paint.ts'
import type { Frame, Replay } from '../replayTypes.ts'
import { building } from './sight.ts'
import { coal, cream, fir, floor, iron, pitch, plaster, slack, smoked, spall } from './masonry.ts'
import { exhaust, leanTo, tileRoof } from './tiles.ts'
import { deskLamp } from './lamps.ts'

function tuningRoom(b:Batch) {
  // Port chronometer and band scale at standing eye height. A telephone
  // pair runs down the side of the desk to the ceramic fuse carriers.
  b.box(.217,.781,0,2.196,.083,1.053,0x765440)
  b.box(.217,.719,.446,2.126,.098,.099,pitch)
  for(const x of [-.768,1.136]) {
    for (const z of [-.412,.412]) b.box(x,.362,z,.101,.724,.094,smoked)
    b.box(x,.23,0,.062,.059,.811,pitch)
  }
  b.box(-.027,1.093,-.092,1.017,.542,.501,0x2c3436)
  b.box(-.027,1.102,.178,.966,.467,.048,0x444942)
  for(const x of [-.412,.338]) {
    b.box(x,1.094,.264,.027,.306,.034,coal)
    for(const y of [.948,1.236]) b.box(x,y,.224,.037,.033,.08,coal)
  }
  b.tube([.048,1.128,.209],[.048,1.128,.242],.144,coal,.144,16)
  b.tube([.048,1.128,.242],[.048,1.128,.26],.127,0xb9955a,.123,16,.506)
  for(let j=-6;j<=6;j++) {
    const a=j*.248
    b.beam([.048+.108*Math.sin(a),1.128+.108*Math.cos(a),.265],
      [.048+.086*Math.sin(a),1.128+.086*Math.cos(a),.265],.006,0x664b35)
  }
  b.beam([.048,1.127,.274],[.131,1.186,.274],.007,0x7c3025)
  for(let i=0;i<7;i++) b.box(-.218,1.081+i*.026,.205,.219,.012,.015,coal)
  for (const x of [-.266,-.126,.049,.229]) {
    b.tube([x,.951,.203],[x,.951,.244],.049,0x222324,.041,10)
    b.box(x,.982,.246,.007,.013,.008,0xb8ad8e)
  }
  // Flexible gooseneck and vertical microphone cage.
  b.tube([-.61,.823,.221],[-.61,.86,.221],.089,pitch,.074)
  b.tube([-.61,.862,.221],[-.616,1.217,.339],.017,iron)
  b.tube([-.616,1.17,.339],[-.62,1.29,.386],.019,iron)
  b.tube([-.62,1.261,.391],[-.62,1.402,.391],.057,0x303233,.061,10)
  for (let j=0;j<5;j++) b.tube([-.62,1.277+j*.024,.391],[-.62,1.288+j*.024,.391],.061,0x867050,.062,10)
  b.at(.841,.828,.231,.099,()=>{
    b.box(0,0,0,.406,.017,.474,0xa2967f)
    b.box(0,.015,.18,.332,.012,.037,0x766149)
    for(let j=0;j<10;j++) {
      const w=.104+b.rng()*.183
      b.box(w*.5-.155,.01,j*.032-.169,w,.01,.004,0x53483d)
    }
    b.tube([.159,.019,-.099],[.115,.019,.091],.006,0x59402e)
  })
  b.box(.711,1.023,-.313,.491,.387,.362,0x3b3932)
  b.box(.704,1.122,-.126,.381,.089,.025,0xa2885e)
  b.tube([.664,.969,-.125],[.664,.969,-.043],.064,coal)
  slack(b,[-.347,.879,-.258],[-.683,.093,-.428],.086,.016)
  deskLamp(b)
}

function chart(b:Batch) {
  b.box(0,0,0,2.626,1.916,.095,0x382e29)
  b.box(0,0,.048,2.463,1.767,.024,0xa69878)
  for(let i=-4;i<=4;i++) {
    b.box(i*.237,0,.062,.005,1.66,.003,0x766a55)
    b.box(0,i*.185,.062,2.389,.005,.003,0x88785d)
  }
  // This small chart traces the actual coastline, without a route overlay.
  const project=([x,z]:number[]): [number,number,number]=>[(x-10)*.0142,-z*.0142,.069]
  for(let i=1;i<coast.length;i++) {
    const from=project(coast[i-1]), to=project(coast[i])
    if(Math.max(Math.abs(from[0]),Math.abs(to[0]))>1.187 || Math.max(Math.abs(from[1]),Math.abs(to[1]))>.83)continue
    b.beam(from,to,.016,0x48433e)
  }
  b.tube([-.942,-.611,.071],[-.942,-.611,.077],.119,0x6d5c48,.119,12)
  b.beam([-.942,-.703,.082],[-.942,-.447,.082],.021,0xbeaa80)
}

function receiverRoof(b:Batch, h:number) {
  // A small lookout has been built over the old customs-house vault.
  b.at(.55,h,-.961,0,()=>{
    b.box(0,-.056,0,6.386,.153,6.523,smoked)
    b.at(0,0,3.233,0,()=>plaster(b,6.213,2.671,0x92755a,[[-1.34,1.047,.814,2.147,0],[1.164,.98,.813,2.147,.322]]))
    b.at(0,0,-3.233,Math.PI,()=>{
      plaster(b,6.213,2.671,0xac946f,[[-1.947,1.527,.918,2.184,0],[0,1.527,.918,2.184,.133],[1.947,1.527,.918,2.184,0]])
      b.box(0,2.349,.253,6.29,.097,.61,0x55473d,.131)
    })
    for (const s of [-1,1]) b.at(3.106*s,0,0,s*Math.PI/2,()=>{
      plaster(b,6.466,2.671,0xa18d74,[[-1.741,1.032,.911,2.076,0],[1.717,.925,.911,2.076,.116]])
    })
    tileRoof(b,6.213,6.466,2.671,1.463,cream,0x6e4436,1.873)
    exhaust(b,-1.806,.938,2.682,4.557,.418,0x9e9075)
    // Guyed receiving mast, top-loading spreaders and glass insulators.
    b.tube([.857,3.338,-.412],[.857,9.365,-.412],.071,0x443936,.021)
    for (let k=0;k<2;k++) {
      const cy=8.83-k*.977, span=.644+k*.29
      b.beam([.857-span,cy,-.412],[.857+span,cy,-.412],.053,fir)
      for(const s of [-1,1]) b.tube([.857+span*s,cy,-.412],[.857+span*s,cy+.124,-.412],.04,0x6c8070)
    }
    for(const s of [-1,1]) b.tube([.857,7.554,-.412],[s*2.884,2.702,s*2.288],.01,iron,.01,4)
    slack(b,[-.076,7.978,-.412],[-3.163,2.877,.638],.514)
  })
  b.at(0,0,3.174,0,()=>leanTo(b,7.682,2.426,h+.682,h,0x51423b))
  b.at(-3.11,0,-1.015,-Math.PI/2,()=>leanTo(b,6.55,1.406,h+.34,h,iron))
}

function bronzeBell() {
  const b=new Batch()
  const form=[[0,.062],[-.073,.118],[-.118,.195],[-.289,.21],[-.395,.268],[-.43,.316],[-.459,.31]]
  for(let j=1;j<form.length;j++) {
    const [top,r]=form[j-1], [y,s]=form[j]
    b.tube([0,top,0],[0,y,0],r,j===5?0xaa7950:0x826747,s,16)
  }
  b.tube([0,-.455,0],[0,-.464,0],.28,0x423a31,.276,16)
  b.tube([0,-.46,0],[0,-.614,0],.028,iron)
  b.tube([0,-.568,0],[0,-.649,0],.055,0x604431)
  b.tube([0,-.637,0],[0,-1.352,0],.013,0x77634b)
  return b.mesh('Port closure bell')
}

export function wireless(scene:Scene) {
  const [x,y,z,w,d]=plans.radio
  const h=3.625
  const hut=building(scene,'Signal office',plans.radio,h)
  hut.staticWork('Radio desk',b=>{
    floor(b,w,d,0x685646,.229)
    b.at(mounts.radio[0]-x,0,mounts.radio[2]-z,Math.PI,()=>tuningRoom(b))
    b.at(-2.263,0,-1.871,Math.PI/2,()=>{
      b.box(0,.483,0,1.731,.966,.691,0x544438)
      b.box(0,.976,0,1.855,.058,.763,fir)
      for(let k=0;k<3;k++) b.box(.272,.996+k*.037,.066,.561,.035,.39,k===1?0x634435:0x777059,0,k*.07)
    })
  })
  hut.screen('Survey screen','z',2.009,b=>b.at(-1.246,0,2.009,Math.PI,()=>{
    b.box(0,1.228,0,3.622,2.456,.1,pitch)
    b.at(-.13,1.288,.081,0,()=>chart(b))
    b.box(0,2.471,0,3.756,.092,.18,0x7d644e)
  }),-1.246,3.756)
  const frontage=hut.screen('Bell bracket','z',-d/2,b=>b.at(0,0,-d/2,Math.PI,()=>{
    plaster(b,w,h,0xa38c6e,[[-2.136,1.102,1.017,2.445,.103],[0,1.487,0,2.382],[2.116,1.21,.908,2.382,.213]])
    b.box(-2,3.446,.467,.111,.194,1.184,pitch)
    b.beam([-2,2.805,0],[-2,3.416,.517],.081,iron)
    b.tube([-2,3.429,.719],[-2,3.299,.719],.061,iron)
    b.box(-2,3.345,.729,.433,.118,.134,fir)
    b.tube([3.357,.18,.097],[3.357,h,.097],.058,iron)
    spall(b,1.106,.149,.517,1.22,0x907958)
  }))
  const bell=bronzeBell()
  bell.position.set(mounts.bell[0]-x,mounts.bell[1]-y+.226,mounts.bell[2]-z)
  frontage.add(bell)
  hut.screen('Market gallery','z',d/2,b=>b.at(0,0,d/2,0,()=>{
    plaster(b,w,h,0x8b7968,[[1.3,1.497,0,2.348],[-1.264,1.611,1.015,2.487,0]])
  }))
  for(const s of [-1,1]) hut.screen('End '+s,'x',s*w/2,b=>b.at(s*w/2,0,0,s*Math.PI/2,()=>{
    plaster(b,d,h,0xad9174,[[-2.312,1.06,.896,2.314,0],[-.437,1.06,.896,2.314,s>0?.483:0],[2.353,1.012,.863,2.283,0]])
    b.box(.088,2.812,.078,7.412,.096,.197,0x695744)
  }))
  hut.screen('Upper watch','y',h-.06,b=>receiverRoof(b,h))
  return (camera:PerspectiveCamera,target:Vector3,frame:Frame,replay:Replay)=>{
    hut.update(camera,target)
    const call=replay.events.findLast(e=>e.index<=frame.eventIndex && e.action==='announce_closure' && e.status==='applied')
    const dt=call ? frame.time-(call.changes.find(c=>c.path==='state.navigation')?.time??call.start) : -1
    bell.rotation.z=dt>=0&&dt<2.2 ? .506*Math.sin(dt*11.4)*Math.exp(-dt*2.427) : 0
  }
}
