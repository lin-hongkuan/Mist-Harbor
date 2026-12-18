import { neighbours } from '../cast.ts'
import { en } from '../locale.ts'
import { BufferGeometry, Color, MathUtils, Mesh, PlaneGeometry, ShaderMaterial, SkinnedMesh, Sphere, Vector3, type Scene } from 'three'
import { type Models, part } from '../assets.ts'
import { Batch } from '../paint.ts'
import { terrainHeight } from '../terrain.ts'
import { bin } from './goods.ts'

// Local routines run on the replay clock. The last two coordinates of a
// stop give a rest in walking seconds and the bearing of a shop or neighbour.
// Each route is a circuit, including the return journey on the other pavement.
type Stop=[x:number,z:number,rest?:number,face?:number]
const circuits={
  auctions:[[-226,81.7],[-244,82.3],[-251,82.8],[-265,82.2,4,1.57],[-276,81.8],
    [-278.2,82.1],[-278.4,83.4],[-276,83.65],[-261,84,7,-1.57],[-246,84.4],[-226,83.4],[-224,82.3]],
  promenade:[[-221,81.9],[-205,77],[-186,72.9],[-168,65.1,5,1.12],[-159,61.6],
    [-141,52.8],[-133,51.4],[-140,54.3],[-160,63.9],[-187,74.9],[-205,79],[-217,82.73]],
  fishRow:[[-173,86.52],[-187.6,92.63],[-194.4,94.29],[-197,95.74],[-217.4,104.4],[-224,105.2,3,1.6],
    [-238,106.35],[-252,107.9],[-270,105.7],[-276,106],[-275,107.23],[-254,110],
    [-246,109.2,4,-1.57],[-218,106.87],[-200,99.55],[-191.8,96.1],[-188,94.26],
    [-184,92.16],[-171.45,87.66],[-158.8,81.9],[-153.32,77],[-159,80.31]],
  square:[[-247,115.5],[-247,119.5,6,3.14],[-246.5,123.18],[-242,124.73],
    [-239.2,123.8],[-238,122.39,5,.05],[-237,118],[-238.32,115.33],[-242.4,115.29]],
  bellLane:[[-222,126.7],[-206.5,121.5],[-199.4,119.28],[-190,114.05],[-177,110.45],[-162.3,105.1],
    [-148,97.37],[-143,97.48],[-161.7,107],[-182,114.45],[-193,118.7,4,-1.58],[-202,121.8],[-220.5,127.9]],
  orchard:[[-189,143.48],[-215,149.92],[-226,152.25],[-256,154.69],[-282,154.1],
    [-301,150.7,6,-1.57],[-308,150.5],[-299,153.18],[-280,156.1],[-257,156.6],
    [-226,153.9],[-192,146.8],[-182,141.54],[-180,139.1,4,-1.32]],
  western:[[-283,82.8],[-306,78.42],[-314,76.72],[-340,76.43],[-361,69.6],[-373,57.4],
    [-373.47,54.81],[-361,67.58],[-341,74.47],[-314,74.69],[-287,80],[-282,81,5,1.4]],
  slipway:[[-247,-98],[-273,-102.8],[-311,-89],[-330,-88.45,8,1.57],[-340,-88],
    [-354,-81],[-349,-81.55],[-339.64,-85],[-313,-85.36],[-274,-99.15],[-251,-96.82]],
  saltRoad:[[-133,-57.6],[-153.6,-74],[-179,-83.5],[-204,-96.65],[-228,-97.6],
    [-234,-96.16],[-204,-93.53],[-179,-80.6],[-154,-71.05],[-135,-54.9,6,.7]],
  farms:[[-607,148.67],[-638.8,166.1],[-682.8,158.03],[-706,141.16],[-716,134.05],
    [-713,138.71],[-683.2,159.89],[-639,167.86,6,-1.48],[-614,154.43]],
  wall:[[-278,105],[-300,101.37],[-326,98],[-354,93.5],[-365,87],[-363,90.53],
    [-356,95],[-326,99.9],[-299,103.86],[-283,106.2,4,-1.48]],
} satisfies Record<string,Stop[]>

const coats={father:0x485261,dispatcher:0x506057,inlet_guard:0x535447,skipper:0x2e4149,engineer:0x9c713c,child:0x945039}
type Routine=[route:keyof typeof circuits,role:keyof typeof coats,dye:number,scale:number,pace:number,phase:number,load?:'catch'|'pack'|'apples']
const shifts:Routine[]=[
  ['auctions','inlet_guard',0xa85b36,1.04,1.16,.10,'catch'],
  ['auctions','dispatcher',0x3a7477,.96,1.28,.30],
  ['auctions','father',0x865545,1,1.03,.69,'pack'],
  ['auctions','skipper',0x61745c,.96,1.25,.84],
  ['promenade','skipper',0x404e69,1.01,1.3,.185],
  ['promenade','father',0x346762,.94,1.12,.372,'catch'],
  ['promenade','engineer',0x7a4330,.93,1.02,.766],
  ['promenade','dispatcher',0xa77335,.94,1.25,.924,'pack'],
  ['fishRow','dispatcher',0x994834,.943,1.18,.006,'pack'],
  ['fishRow','skipper',0xb17842,.997,1.28,.176,'catch'],
  ['fishRow','inlet_guard',0x53633f,.972,1.18,.285],
  ['fishRow','father',0x396365,1.034,1.14,.60],
  ['fishRow','engineer',0x53777e,.96,1.36,.84,'apples'],
  ['square','dispatcher',0x813f44,.93,.94,.057],
  ['square','skipper',0x956333,.992,.94,.568,'apples'],
  ['bellLane','inlet_guard',0x3a6366,1.02,1.25,.13,'pack'],
  ['bellLane','dispatcher',0x995447,.98,1.37,.55],
  ['bellLane','father',0x6b6941,.97,1.22,.893],
  ['orchard','skipper',0x844838,.97,1.25,.19],
  ['orchard','engineer',0x476965,.94,1.12,.59,'apples'],
  ['western','engineer',0x57657a,.963,1.14,.14],
  ['western','dispatcher',0xa97435,.96,1.12,.68,'catch'],
  ['slipway','father',0x557767,1.01,1.12,.37,'pack'],
  ['slipway','skipper',0x8d542f,.98,1.37,.76],
  ['saltRoad','engineer',0x44665e,.96,1.21,.25],
  ['saltRoad','inlet_guard',0x7c5949,.95,1.08,.76,'pack'],
  ['farms','father',0x4e6551,.97,1.18,.24,'apples'],
  ['farms','dispatcher',0x8f4a36,.95,1.07,.49],
  ['farms','engineer',0x724937,1.02,1.14,.83,'pack'],
  ['wall','dispatcher',0x535d76,.946,1.04,.15],
  ['wall','skipper',0x57816c,.96,1.17,.73,'pack'],
]

// Preserve the GLB's baked highlights, faces, trim, leather and boots.
// Each coat gets its own colour buffer. The heavy skin/index data are shared.
function overdye(mesh:SkinnedMesh,base:number,tone:number) {
  const source=mesh.geometry, g=new BufferGeometry()
  g.index=source.index
  for(const [id,a] of Object.entries(source.attributes))g.setAttribute(id,a)
  const cloth=new Color(base), pigment=new Color(tone), c=new Color()
  const colors=source.getAttribute('color').clone()
  for(let i=0;i<colors.count;i++){
    c.fromBufferAttribute(colors,i)
    const v=c.g/cloth.g
    if(v<.23||v>1.67||Math.abs(c.r/cloth.r-v)+Math.abs(c.b/cloth.b-v)>.19*v)continue
    colors.setXYZ(i,pigment.r*v,pigment.g*v,pigment.b*v)
  }
  g.setAttribute('color',colors)
  mesh.geometry=g
  mesh.boundingSphere=new Sphere(new Vector3(0,.957,0),1.42)
  mesh.frustumCulled=true
}

// The existing porter stance supplies a two-handed socket driven by the
// chest and pelvis. Produce and fish are distinct from the plot's medicine.
function goods(kind:NonNullable<Routine[6]>) {
  const b=new Batch(414)
  if(kind==='pack') {
    b.box(0,0,0,.445,.386,.625,0x927049)
    for(const z of [-.19,.19])b.box(0,0,z,.451,.391,.034,0x423934)
    b.box(.229,.03,0,.013,.136,.187,0xc9bfa2)
  }else{
    b.at(0,-.206,0,Math.PI/2,()=>bin(b,kind==='catch',.297))
    if(kind==='apples')for(let i=0;i<4;i++)for(let j=0;j<6;j++){
      const x=(i-1.5)*.102,z=(j-2.5)*.108
      const y=.095+.036*b.rng()
      b.tube([x,y-.048,z],[x,y+.044,z],.052,(i+j)%3?0xa44229:0xe69943,.041,6)
    }
  }
  const box=b.mesh('Local goods')
  if(kind!=='pack')box.scale.set(.86,1,.86)
  return box
}

const mix=MathUtils.lerp
const turn=(a:number,b:number,k:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k
function route(stops:Stop[],pace:number) {
  const heading=stops.map(([x,z],i)=>{
    const q=stops[(i+1)%stops.length]
    return Math.atan2(z-q[1],q[0]-x)
  })
  let duration=0,length=0
  const legs=stops.map(([x,z,rest=0,face],i)=>{
    const [u,v]=stops[(i+1)%stops.length]
    const span=Math.hypot(u-x,v-z),seconds=span/pace
    const start=duration, distance=length
    const yaw=heading[i], prior=heading[(i+stops.length-1)%stops.length], next=heading[(i+1)%stops.length]
    duration+=rest+seconds
    length+=span
    return {x,z,u,v,face,rest,start,distance,seconds,span,yaw,prior,next,stop:duration,
      braking:!!stops[(i+1)%stops.length][2]}
  })
  const pose={x:0,z:0,yaw:0,walking:false,distance:0}
  return (elapsed:number)=>{
    const t=elapsed%duration
    const l=legs.find(s=>s.stop>t)!
    const k=t-l.start-l.rest
    const p=Math.max(0,k/l.seconds)
    pose.x=mix(l.x,l.u,p)
    pose.z=mix(l.z,l.v,p)
    pose.walking=k>=0
    pose.distance=l.distance+p*l.span
    if(k<0) {
      pose.yaw=turn(l.prior,l.face??l.prior,MathUtils.smoothstep(k+l.rest,0,.62))
      pose.yaw=turn(pose.yaw,l.yaw,MathUtils.smoothstep(k,-.65,0))
    }else{
      pose.yaw=l.rest?l.yaw:turn(l.prior,l.yaw,MathUtils.smoothstep(k,-.41,.41))
      if(!l.braking)pose.yaw=turn(pose.yaw,l.next,MathUtils.smoothstep(k-l.seconds,-.41,.41))
    }
    return pose
  }
}

const talk=en?{
  auctions:['Market hand','Hear that bell? The first basket of fish is in.'],
  promenade:['Dockhand','Watch your step. Wet ropes are the same color as the stones.'],
  fishRow:['Neighbor','Follow this road past the fish market. Look uphill and you’ll see the clock tower.'],
  square:['Local','Sweetest water on the island. The crews fill their flasks here before they sail.'],
  bellLane:['Clock Street local','Count the lamps down from the clock tower steps. There’s a fish stall by the third one.'],
  orchard:['Orchard hand','The sea wind bends our trees sideways, but the fruit comes in sweet every year.'],
  western:['Old sailor','When the tide goes out, you can see a white ring around each piling.'],
  slipway:['Shipwright','Hear that plane at work? Just one more plank and the hull’s done.'],
  saltRoad:['Salt worker','Pull your hat down low by the salt pans on a sunny day.'],
  farms:['Villager','Round this bend you can see the village and the sea all in one go.'],
  wall:['Stonemason','Steep here. Keep close to the stone wall, out of the wind.'],
}:{
  auctions:['鱼行伙计','听见那头的铃没？头一筐鱼到了。'],
  promenade:['码头脚夫','脚下当心，缆绳泡过水，跟石头一个颜色。'],
  fishRow:['街坊','顺着这条路走，过了鱼市往坡上看，就是钟楼。'],
  square:['广场街坊','这口井的水最甜，渔船出门前都来灌上一壶。'],
  bellLane:['钟楼街住户','从钟楼的台阶往下数，第三盏灯旁边有个卖鱼的摊子。'],
  orchard:['果园工','海风把树都吹歪了，结的果子倒是年年甜。'],
  western:['老船工','潮落的时候，桩子上那一圈白印就露出来了。'],
  slipway:['船坞木匠','听这刨子声。那条船只差最后一块舷板了。'],
  saltRoad:['盐工','晴天沿着盐池走，记得把帽檐压低些。'],
  farms:['西坡村民','过了这道弯，就能看见村子和海在一块儿了。'],
  wall:['石匠','这一带坡陡。靠着石墙走，风小些。'],
}
export type Local={index:number,name:string,trade:string,words:string}

/** Unregistered extras only. Random access, pausing and reverse playback
 * reproduce the same exact stride, carrying pose and gaze at every time. */
export function townsfolk(scene:Scene,assets:Models) {
  let closest:Local|undefined, rangeToGuest=0
  const patch=new PlaneGeometry(.94,.76).rotateX(-Math.PI*.5)
  const shade=new ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 st;void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 st;void main(){gl_FragColor=vec4(.042,.055,.065,.39*(1.-smoothstep(.015,.99,dot(st,st))));}',
  })
  const cast=shifts.map(([lane,role,dye,size,pace,phase,load],index)=>{
    const {body,animate,socket}=assets.actor(role)
    const mesh=part(body,'Role_'+role) as SkinnedMesh
    overdye(mesh,coats[role],dye)
    body.name='Town · '+lane+' / '+index
    body.scale.setScalar(size)
    if(load)socket.add(goods(load))
    const shadow=new Mesh(patch,shade)
    shadow.userData.keepMaterial=true
    scene.add(body,shadow)
    const stops:Stop[]=circuits[lane]
    const duration=stops.reduce((total,[x,z,wait],i)=>{
      const next=stops[(i+1)%stops.length]
      return total+Math.hypot(x-next[0],z-next[1])/pace+(wait??0)
    },0)
    const sample=route(stops,pace)
    const cycle=(load?34/30/1.2:1/1.42)/size
    const [trade,words]=load==='catch'?(en?['Fishmonger','These herring are still dripping seawater. Coming through!']:['鱼贩','这筐鲱鱼还带着海水呢，借过，借过。']):
      load==='apples'?(en?['Apple grower','Fresh off the west slope. Mind the top layer, they bruise easily.']:['果农','西坡刚摘的苹果。上面这层可碰不得。']):
      load==='pack'?(en?['Courier','I’ve got to get this bundle there before the shop opens.']:['送货人','小店开门前，得先把这捆货送到。']):talk[lane]
    const local={index,name:neighbours[index],trade,words}
    const head=part(body,'Head')
    const base=head.quaternion.clone()
    return (time:number,eye:Vector3,guest?:Vector3)=>{
      const clock=time*5+phase*duration
      const p=sample(clock)
      const dx=eye.x-p.x,dz=eye.z-p.z
      const range=dx*dx+dz*dz+eye.y*eye.y
      body.visible=range<135*135
      shadow.visible=false
      if(!body.visible)return
      let x=p.x,z=p.z
      if(guest&&Math.abs(guest.x-x)<3.6&&Math.abs(guest.z-z)<3.6) {
        const dx=guest.x-x,dz=guest.z-z
        const d=Math.hypot(dx,dz)
        if(d<rangeToGuest&&Math.abs(guest.y-terrainHeight(x,z))<1.38){
          closest=local
          rangeToGuest=d
        }
        // Step sideways on the same pavement without changing the schedule.
        if(d<1.5&&Math.abs(guest.y-terrainHeight(x,z))<1.25){
          const side=dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw)
          const shift=(side>0?-1:1)*Math.max(0,.86-Math.abs(side))*(1-MathUtils.smoothstep(d,.53,1.5))
          const a=x+shift*Math.sin(p.yaw),b=z+shift*Math.cos(p.yaw)
          if(Math.abs(terrainHeight(a,b)-terrainHeight(x,z))<.28){x=a;z=b}
        }
      }
      const h=terrainHeight(x,z)
      body.visible=h>0
      if(!body.visible)return
      body.position.set(x,h+(lane==='square'?.055:.067),z)
      if(range<40*40){
        shadow.position.copy(body.position)
        const dx=terrainHeight(p.x+.28,p.z)-terrainHeight(p.x-.28,p.z)
        const dz=terrainHeight(p.x,p.z+.28)-terrainHeight(p.x,p.z-.28)
        shadow.rotation.set(-Math.atan(dz/.56),0,Math.atan(dx/.56))
        shadow.visible=true
      }
      body.rotation.y=p.yaw
      const walk=p.walking?(load?'Carry':'Walk'):(load?'CarryIdle':'Idle')
      const t=p.walking?p.distance*cycle:clock
      head.quaternion.copy(base)
      animate(walk,range>52*52 ? Math.floor(t*9)/9:t)
      base.copy(head.quaternion)
      if(guest&&body.position.distanceToSquared(guest)<8){
        const delta=Math.atan2(z-guest.z,guest.x-x)-p.yaw
        head.rotateY(.46*Math.sin(delta)*(1-MathUtils.smoothstep(body.position.distanceTo(guest),1.3,2.8)))
      }
      mesh.castShadow=range<60*60
    }
  })
  return (time:number,eye:Vector3,guest?:Vector3)=>{
    closest=undefined
    rangeToGuest=3.6
    for(const update of cast)update(time,eye,guest)
    return closest as Local|undefined
  }
}
