import type { Scene } from 'three'
import { mounts, plans } from '../atlas.ts'
import { Batch, shade } from '../paint.ts'
import { building } from './sight.ts'
import { cream, fir, floor, iron, ochre, pitch, plaster, smoked, spall } from './masonry.ts'
import { exhaust, leanTo, tileRoof } from './tiles.ts'
import { pendants } from '../weather/interior.ts'
import { pendant } from './lamps.ts'

const pearl=0xc2b196, verdigris=0x435957, umber=0x5c4539

function specimen(b:Batch, x:number, y:number, z:number, index:number) {
  const glass=[0x433d32,0x684322,0x355255,0x70452e,0x958973][index%5]
  const w=.045+.026*b.rng()
  const high=y+.122+.136*b.rng()
  b.tube([x,y,z],[x,high,z],w,glass,w,7)
  b.tube([x,high,z],[x,high+.036,z],w,glass,w*.483,7)
  b.tube([x,high+.034,z],[x,high+.076,z],w*.486,0x88684a,w*.486,6)
  b.tube([x,high+.031,z],[x,high+.048,z],w*.655,glass,w*.656,7)
  const label=y+(high-y)*.489
  b.box(x,label,z+w*.892,.084,.064,.013,0xbaa275)
  b.box(x,label+.007,z+w*.893+.008,.052,.012,.006,0x6b4e3a)
  b.face([[x-w*.572,high,z+w*.82],[x-w*.63,y+.03,z+w*.82],[x-w*.464,high-.011,z+w*.901]],0x998a6f)
}

/** The new delivery occupies a real recess cut between the two assemblies of
 * specimen drawers. Keep all set dressing outside the transfer envelope. */
function receivingDesk(b:Batch, top:number) {
  const hardwood=0x725342
  b.box(0,.076,0,3.826,.152,.786,0x392e2a)
  b.box(0,top/2,0,3.766,top-.151,.784,0x3b312a)
  for(let i=0;i<8;i++) {
    const x=(i-3.5)*.467
    for(let j=0;j<3;j++){
      const y=.245+.235*j
      b.box(x,y,.398,.452,.224,.048,shade(hardwood,.869+.19*b.rng()))
      b.box(x,y,.429,.15,.068,.015,0x91754f)
      b.box(x,y+.01,.438,.125,.037,.008,0xc4b18a)
      b.tube([x-.056,y-.028,.452],[x+.056,y-.028,.452],.016,ochre,.016,6)
    }
  }
  b.box(0,top-.074,.004,3.921,.084,.848,fir)
  b.box(0,top-.024,.002,3.983,.048,.884,0x98755a)
  b.box(0,top-.046,.452,3.932,.016,.012,0xaa886b)

  for(const s of [-1,1]){
    const x=1.293*s
    b.box(x,top+.892,-.321,1.276,1.783,.12,0x353032)
    for(let row=0;row<4;row++) {
      const y=top+row*.425
      b.box(x,y-.02,-.123,1.312,.042,.459,hardwood)
      if (row===1 || row===3) {
        for(let j=0;j<5;j++) specimen(b,x+(j-2)*.223,y+.002,-.046,Math.floor(b.rng()*9))
      } else if(row===2) {
        for(let j=0;j<3;j++) {
          const u=x+(j-1)*.374
          b.tube([u,y,-.107],[u,y+.232,-.107],.113,0x988771,.126,10)
          b.tube([u,y+.228,-.107],[u,y+.278,-.107],.141,0x7b684c,.094,10)
          b.box(u,y+.104,.022,.154,.083,.022,0xcab895)
          b.box(u,y+.096,.034,.099,.011,.004,0x514139)
        }
      } else {
        for(let j=0;j<4;j++) {
          const u=x+(j-1.5)*.298
          b.box(u,y+.178,-.065,.267,.328,.299,j===2?0x695b4a:0x5e544b)
          b.box(u,y+.252,.086,.124,.071,.032,0x958167)
          b.box(u,y+.238,.105,.056,.013,.026,0x40332e)
        }
      }
    }
    for (const u of [s*.631,s*1.929]) {
      b.box(u,top+.84,-.129,.068,1.692,.507,hardwood)
      b.box(u,top+.84,.128,.052,1.682,.036,0x88674e)
      b.box(u,top+.113,.13,.071,.226,.041,0x5b473e)
    }
  }
  // Rolled zinc hood and a narrow inspection lamp above the open bay.
  b.box(0,top+1.721,-.114,4.027,.119,.582,umber)
  b.box(0,top+1.802,-.096,4.151,.058,.659,0x705749)
  b.box(0,top+1.312,-.233,1.249,.834,.19,0x414b43)
  b.box(0,top+.835,-.018,1.277,.082,.635,umber)
  b.box(0,top+.774,.193,1.092,.072,.141,0x4c463b)
  b.tube([-.495,top+.739,.211],[.495,top+.739,.211],.029,0xf8dda5,.029,8,.823)
  b.box(0,top+1.309,-.133,.826,.545,.024,0x938975)
  for(let k=-2;k<=2;k++) {
    b.box(0,top+1.31+k*.073,-.114,.722,.009,.014,smoked)
    b.box(k*.137,top+1.311,-.112,.009,.43,.011,smoked)
  }
  b.box(-.149,top+1.234,-.108,.318,.032,.019,0x6f3530)
  // Open office ledger, carbon copy and pencil sit to one side of the shelf.
  b.at(.973,top,.294,-.163,()=>{
    b.box(.051,.014,0,.483,.028,.258,0x4b3835)
    for(const s of [-1,1]){
      b.box(s*.119+.051,.038,0,.228,.031,.24,0xbeb194,0,0,-s*.045)
      for(let j=0;j<5;j++) b.box(s*.124+.056,.055,j*.033-.079,.124+.055*b.rng(),.003,.005,0x846d4e,0,0,-s*.045)
    }
    b.tube([-.163,.061,.134],[.003,.061,.069],.006,0x4a3831)
  })
}

function cot(b:Batch) {
  b.box(0,.442,0,.794,.082,1.881,iron)
  b.box(0,.555,0,.786,.161,1.878,0xab9f88)
  b.box(0,.642,-.221,.803,.062,1.378,0x626d68)
  b.box(0,.696,.677,.526,.155,.303,0xc4b9a3,.141,0,-.061)
  b.box(.381,.539,.013,.071,.295,1.158,0x565e57)
  for(const s of [-1,1]) {
    b.tube([-.39,.789,s*.929],[.39,.789,s*.929],.018,iron)
    for(const x of [-.39,.39]) b.tube([x,0,s*.929],[x,.796,s*.929],.024,iron)
  }
}

/** The ward predates the lower east dispensary. Its shaded second storey
 * and the small return wing step back from the landing. */
export function clinic(scene:Scene) {
  const h=3.943
  const wing=building(scene,'Quay infirmary',plans.clinic,h)
  const [x,y,z]=plans.clinic
  const [cx,cy,cz]=mounts.hospital_cabinet
  wing.staticWork('Receipt and wards',b=>{
    floor(b,14.6,13.6,0x8d8a7b,.997,0,-1.4)
    floor(b,1.4,9,0x827e69,.761,2.3,6.6)
    // Fade the board edges towards the junctions with the plaster.
    for(const s of [-1,1]) {
      b.box(1.046*s,.004,-3.059,.061,.007,7.44,0x4d5f5b)
      b.box(1.16*s,.004,-3.059,.013,.007,7.44,0x776754)
    }
    b.at(cx-x,0,cz-z,Math.PI,()=>receivingDesk(b,cy-y))
    for(const u of [-5.357,-3.147,-.956,1.134,3.216,5.263]) {
      b.at(-6.88,0,u,Math.PI/2,()=>cot(b))
    }
    // Crated linen on an open-backed shelving unit in the smaller wing.
    for(let j=0;j<3;j++) {
      const u=4.238+j*1.084
      for(let i=0;i<3;i++){
        const level=.211+.716*i
        b.box(u,level-.036,5.931,1.084,.074,.663,smoked)
        for(let k=0;k<2;k++) {
          const height=.24+b.rng()*.315
          const px=u+.487*(k-.5)
          b.box(px,level+height/2,5.922,.441,height,.592,k?0x7e6347:0x8a755d)
          b.box(px,level+height/2,5.92,.078,height+.006,.607,0x513d32)
        }
      }
    }
    for(let j=0;j<4;j++) b.box(3.693+j*1.084,1.029,5.627,.062,2.058,.073,pitch)
  })
  wing.screen('Arcade','z',-6.8,b=>b.at(0,0,-6.8,Math.PI,()=>{
    b.at(-1.6,0,0,0,()=>plaster(b,8.6,h,0xb29b7e,[
      [-2.71,.918,1.172,2.74,0],[-1.07,.914,1.172,2.74,.06],[1.6,2.295,0,2.763],[3.596,.53,1.264,2.293,0],
    ],0xaf9f85))
    b.at(5.7,0,0,0,()=>plaster(b,6,h,pearl,[[-1.865,.911,.814,2.767,0],[0,.937,.814,2.767,.082],[1.829,.897,.814,2.767,0]],0xa4987e))
    b.at(0,0,.528,0,()=>leanTo(b,4.311,1.324,3.378,2.997,0x475751))
    for(const s of [-1,1]) {
      b.tube([1.8*s,.166,.67],[1.8*s,3.144,.67],.072,iron,.047)
      b.box(1.8*s,.158,.67,.257,.319,.253,smoked)
      b.beam([1.8*s,2.494,.67],[1.27*s,3.108,.67],.049,iron)
    }
    // A dark enamel pharmacy lozenge, visible from the seaward court.
    b.box(0,3.724,.13,.794,.764,.169,0x2b403c)
    b.box(0,3.724,.228,.426,.115,.035,0xbab79c)
    b.box(0,3.724,.224,.115,.435,.036,0xbab79c)
    b.box(1.492,1.518,.087,.463,.297,.059,verdigris)
    for(const t of [-1,0,1]) b.box(1.492,1.518+t*.055,.121,t===1?.184:.343,.02,.012,0xada48b)
  }))
  wing.screen('Seaward turn','x',5.9,b=>b.at(5.9,0,-4.5,Math.PI/2,()=>{
    plaster(b,4.6,h,0xab9177,[[-1.119,.847,1.243,2.65,.112],[.974,.852,1.243,2.65,0]])
    spall(b,-.219,.338,.947,.727,0x8f725c)
  }),-4.5,4.6)
  wing.screen('Linen delivery','z',-2.2,b=>b.at(6.6,0,-2.2,Math.PI,()=>plaster(b,1.4,3.24,0x937960,[[0,.718,1.45,2.326,0]])),6.6,1.4)
  wing.screen('Store shutters','x',7.3,b=>b.at(7.3,0,2.3,Math.PI/2,()=>{
    plaster(b,9,3.24,0xac967b,[[-2.817,1.27,1.238,2.341,0],[-.685,.89,1.23,2.353,0],[2.153,1.15,1.23,2.361,.153]])
    spall(b,1.104,.303,.648,1.038,0x785f4d)
    for (const dx of [-3.95,.354,4.17]) b.tube([dx,.276,.072],[dx,3.217,.072],.053,smoked)
  }),2.3,9)
  wing.screen('Long ward','x',-8.7,b=>b.at(-8.7,0,0,-Math.PI/2,()=>{
    plaster(b,13.6,h,pearl,[-5.403,-3.218,-1.032,1.189,3.312,5.332].map((dx,i)=>[dx,1.167,.963,2.843,i===4?.192:0]))
  }))
  wing.screen('Rear','z',6.8,b=>b.at(0,0,6.8,0,()=>{
    b.at(-1.4,0,0,0,()=>plaster(b,14.6,h,0x9f8b74,[[-5.679,.914,1.314,2.547,0],[1.334,1.369,1.379,2.648,0]]))
    b.at(6.6,0,0,0,()=>plaster(b,1.4,3.24,0x928377))
  }))
  wing.screen('Ward corridor','x',-2.7,b=>b.at(-2.7,0,0,-Math.PI/2,()=>{
    plaster(b,13.6,h,0xa19a80,[[-4.209,1.713,0,2.416],[-1.497,1.084,.975,2.4,0],[3.42,1.233,0,2.358]],0x928574,false)
  }))
  wing.screen('Stockroom entries','x',3.42,b=>b.at(3.42,0,0,-Math.PI/2,()=>{
    plaster(b,13.6,h,0x92886f,[[-2.24,1.637,0,2.329],[0,1.43,0,2.329]])
  }))
  wing.screen('Dispensary screen','z',2.107,b=>b.at(.36,0,2.107,0,()=>{
    plaster(b,6.123,h,0x786a56,[],0xb4a07b)
    b.box(-.36,1.739,-.263,3.866,1.886,.155,0x3e3e38)
  }),.36,6.12)
  wing.screen('Upper walk','y',h-.144,b=>{
    for(const light of pendants.clinic){
      const [u,,v]=light
      const storage=u>3.42, ward=u< -2.7
      const top=storage?3.29:h-.14
      if(!ward)b.beam([storage?3.42:-2.7,top,v],[storage?7.3:5.9,top,v],.103,fir)
      pendant(b,light,top)
    }
    b.at(-5.7,h,0,0,()=>{
      const lights: [number,number,number,number,number][]=[[-1.8,.866,.554,2.209,0],[0,.788,.554,2.241,.545],[1.875,.786,.554,2.217,0]]
      for (const s of [-1,1]){
        b.at(0,0,s*6.8,s===1?0:Math.PI,()=>plaster(b,6,2.799,pearl,lights))
        b.at(s*3,0,0,s*Math.PI/2,()=>plaster(b,13.6,2.799,0xbdab92,[-5.2,-2.64,0,2.596,5.252].map((u,j)=>[u,.88,.646,2.253,j===2?.31:0])))
      }
      b.box(0,-.065,0,6,.149,13.58,0x6a6355)
      tileRoof(b,6,13.6,2.799,1.519,pearl,0x774638,1.488)
      exhaust(b,-1.122,3.716,2.804,4.721,.699,0xb09778)
    })
    b.at(1.6,0,0,0,()=>tileRoof(b,8.6,13.6,h,1.996,cream,0x684037,.84))
    b.at(6.6,0,2.3,Math.PI/2,()=>leanTo(b,9.368,1.784,3.922,3.26,0x605d56))
    for(const s of [-1,1]) {
      b.face([[5.884,3.191,2.3+s*4.5],[5.884,3.844,2.3+s*4.5],[7.301,3.191,2.3+s*4.5]],0x958670)
    }
  })
  return wing.update
}
