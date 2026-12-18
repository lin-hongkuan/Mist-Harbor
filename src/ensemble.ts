import { MathUtils, Quaternion, Scene, Vector3 } from 'three'
import { medicineCase } from './medicine.ts'
import type { Models } from './assets.ts'
import { anchor, deck, roles, type Role, type Staging, type Devices } from './blocking.ts'
import { mounts } from './atlas.ts'
import type { Frame } from './replayTypes.ts'
import { lockLift, swellAt } from './weather/current.ts'
import { lockLevel } from './lockLevel.ts'
import { Batch } from './paint.ts'

function facing(id:Role,cell:string) {
  switch (cell) {
    case 'pump_control': case 'east_pump_room': case 'west_pump_room': return Math.PI/2
    case 'control':return -1.57
    case 'shelter':return id==='medic'?2.36:id==='child'?2.1:.67
    case 'hospital_court':return id==='medic'?3.03:id==='father'?.56:1.17
    case 'hospital_dock':return id==='child'?2.52:-2.64
    case 'pharmacy':return id==='medic'?-2.08:-1.22
    case 'tide_monitor':return -.58
    default:return 1.58
  }
}

export function ensemble(scene:Scene,models: Models) {
  const {boat,partOfBoat}=models
  const ramp=partOfBoat('Gangway'), helm=partOfBoat('Helm')
  const east=partOfBoat('LeverEast'), west=partOfBoat('LeverWest')
  const switchgear=new Batch()
  switchgear.tube([.09,1.88,-.605],[.09,1.907,-.605],.081,0xc79e52,.078,12)
  switchgear.tube([.09,1.907,-.605],[.09,1.954,-.605],.054,0xb03720,.063,12)
  const emergency=switchgear.mesh('North flood gate · emergency switch')
  boat.add(emergency)
  const {box,seal,receipt}=medicineCase()
  const cast=roles.map((id,i)=>{
    const person=models.actor(id)
    person.body.scale.setScalar(id==='child' ? .73 : 1)
    scene.add(person.body)
    return {id,phase:i*.397,...person}
  })
  const tracked=new Map<string,Vector3>()
  function record(key:string,point:Vector3) {
    const val=tracked.get(key) ?? new Vector3()
    tracked.set(key,val.copy(point))
  }
  const point=new Vector3(),quat=new Quaternion()
  const locate=(id:string)=>tracked.get(id)
  scene.add(boat,box)
  function update(frame:Frame,stage:Staging,settings:Devices) {
    const {items,time,movements}=frame
    emergency.visible=!!items.flood_gate
    const pose=stage.boat(frame)
    const {x,z}=pose.position
    const water=lockLevel(frame)
    const free=(items.evac_boat.state.moored ? 0:1)*(1-settings.gangway)
    const level=lockLift(x,z,water,settings.east,!items.flood_gate)
    const lift=swellAt(x,z,time)
    const roll=(swellAt(x,z+1.74,time)-swellAt(x,z-1.74,time))/3.48
    const pitch=(swellAt(x+3.75,z,time)-swellAt(x-3.75,z,time))/7.5
    const yaw=pose.yaw
    boat.position.set(x,level+lift*free,z)
    const rollLocal=roll*Math.cos(yaw)+pitch*Math.sin(yaw)
    const pitchLocal=pitch*Math.cos(yaw)-roll*Math.sin(yaw)
    boat.rotation.set(-rollLocal*free,yaw,(pitchLocal+.013*MathUtils.clamp(pose.speed/11,0,1))*free,'YXZ')
    ramp.rotation.x=-(1-settings.gangway)*Math.PI/2
    helm.rotation.x=.23*Math.sin(yaw)
    west.rotation.z=.4-.8*settings.west
    east.rotation.z=.4-.8*settings.east
    boat.updateMatrixWorld(true)
    for (const [id,p] of stage.staticLocations) record(id,p)
    record('evac_boat',boat.position)
    const cargo=items.medicine_box
    for (const {id,body,animate,phase} of cast) {
      const item=items[id]
      body.visible=!!item
      if (!item) { tracked.delete(id); continue }
      const place=item.holder.id
      const parent=place==='evac_boat'?boat:scene
      if (body.parent!==parent) parent.add(body)
      const motion=movements.find(m=>m.target_id===id)
      const carrying=cargo?.holder.id===id
      if (motion) {
        const {position,yaw,distance,speed}=stage.travelling(motion)
        body.position.copy(position)
        body.rotation.y=yaw
        const stride=distance/body.scale.x
        if (carrying) animate('Carry',stride/1.2*(34/30))
        else if (speed>12) animate('Run',stride/2.48*.70)
        else animate('Walk',stride/1.42)
      } else if (parent===boat) {
        if(carrying && id==='skipper') body.position.set(-2.30,1.20,-.84)
        else body.position.set(...deck[id])
        body.rotation.y=0
        if (carrying) animate('CarryIdle',time)
        else if (id==='skipper') animate('Helm',time)
        else if (id==='boatswain') animate('Levers',settings.west,settings.east)
        else animate(id==='child'?'SitChild':'Sit',time+phase)
      } else {
        body.position.copy(anchor(place,id))
        body.rotation.y=facing(id,place)
        if (id==='engineer' && place==='pump_control') animate('Valve',Math.min(.999999,Math.max(0,-settings.handwheel/(2.7*Math.PI))))
        else animate(carrying?'CarryIdle':'Idle',time+phase)
      }
      record(id,body.getWorldPosition(point))
    }
    box.visible=!!cargo
    if (cargo) {
      const owner=cargo.holder.id
      const parent=owner==='evac_boat'?boat:scene
      if (box.parent!==parent) parent.add(box)
      seal.visible=cargo.state.sealed===true
      receipt.visible=cargo.state.accepted===true
      const courier=cast.find(c=>c.id===owner)
      if (courier) {
        // The grip is baked into the carrying rig, not estimated from a cell.
        box.position.copy(courier.socket.getWorldPosition(point))
        box.quaternion.copy(courier.socket.getWorldQuaternion(quat))
      } else {
        if (parent===boat) box.position.set(...deck.medicine_box)
        else if (owner==='hospital_cabinet') box.position.set(...mounts.hospital_cabinet)
        else box.position.copy(anchor(owner,'medicine_box'))
        box.position.y+=.203
        box.rotation.set(0,parent===boat?0:Math.PI/2,0)
      }
      record('medicine_box',box.getWorldPosition(point))
    } else tracked.delete('medicine_box')
    if (!items.cargo_hoist) tracked.delete('cargo_hoist')
    return pose
  }
  return {update,locate}
}
export type Locate=ReturnType<typeof ensemble>['locate']
