import type { Object3D, Scene } from 'three'
import { type Models, part, lens } from './assets.ts'
import { mounts } from './atlas.ts'
import type { Devices } from './blocking.ts'
import type { Frame } from './replayTypes.ts'

function gate(root:Object3D) {
  const steel=part(root,'Sluice'), balance=part(root,'Ballast')
  const lifts=part(root,'LiftLines'), returns=part(root,'ReturnLines')
  const north=part(root,'SheaveN'), south=part(root,'SheaveS')
  const signal=lens(root,'GateLights')
  return (f:number,on:boolean)=>{
    const length=4.8*f
    steel.position.y=-length
    balance.position.y=length
    lifts.scale.y=1+length/5.6
    returns.scale.y=1-length/5.6
    north.rotation.x=length/.92
    south.rotation.x=-length/.92
    signal(on)
  }
}
export function install(scene:Scene,asset:Models) {
  const console=asset.machine('Console')
  console.position.set(...mounts.console)
  const wheel=part(console,'Handwheel')
  scene.add(console)
  const update=(['east','west'] as const).map(side=>{
    const east=side==='east'
    const sluice=asset.machine('Gate'), motor=asset.machine('Pump')
    const gateId=side+'_gate', pumpId=side+'_pump'
    sluice.position.set(...mounts[gateId])
    if (!east) {
      sluice.rotation.y=Math.PI/2
      sluice.scale.z=12/15.6
    }
    motor.position.set(...mounts[pumpId])
    scene.add(sluice,motor)
    const raise=gate(sluice)
    const flywheel=part(motor,'Flywheel')
    const filter=part(motor,'ScreenDirt')
    const tag=part(motor,'ServiceTag')
    const lamp=lens(motor,'RunLamp')
    const pilot=lens(console,east ? 'EastPilot':'WestPilot')
    const lever=part(console,east ? 'EastSwitch':'WestSwitch')
    return (frame: Frame,d:Devices)=>{
      const g=frame.items[gateId],p=frame.items[pumpId]
      sluice.visible=!!g
      motor.visible=!!p
      raise(east ? d.east : d.west, g?.state.open===true)
      pilot(p?.state.running===true,true)
      lever.rotation.x=p?.state.running===true ? -.87 : 0
      lamp(p?.state.running===true,true)
      flywheel.rotation.z=east ? -d.eastTimer*18.6 : d.westTimer*16.2
      filter.visible=p?.state.clean===false
      tag.visible=p?.state.maintenance==='completed_with_tag'
    }
  })
  return (frame:Frame,d:Devices)=>{
    wheel.rotation.z=-d.handwheel
    for (const set of update) set(frame,d)
  }
}
