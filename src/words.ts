import { cast } from './cast.ts'
import type { Replay,ReplayEvent } from './replayTypes.ts'
const names:Record<string,string>={
  ...cast,
  hospital_dock_signal:'医院浮码头',west_gate:'西闸',east_gate:'东闸',
  west_pump:'西泵',east_pump:'东泵',medicine_box:'药箱',evac_boat:'避难艇',
}
const verbs:Record<string,string>={
  observe_tide:'记录来潮',announce_closure:'敲响封航钟',close_gate:'关闭',open_gate:'开启',
  moor_boat:'系缆靠泊',verify_mooring:'复核缆绳',register_passenger:'登记',
  start_pump:'启动',stop_pump:'停止',confirm_pump_readiness:'确认双泵就绪',
  lower_water:'降低闸室水位',lower_gangway:'放下跳板',raise_gangway:'收起跳板',call_hospital:'呼叫医院',
  board_person:'登艇',seal_cargo:'密封药箱',take_cargo:'接过药箱',receive_hospital_reply:'收到医院回电',
  record_hospital_reply:'记录医院回电',load_cargo_onto_boat:'将药箱装艇',report_departure_ready:'报告离港准备就绪',
  confirm_balance:'确认水压平衡',unmoor_boat:'解除系缆',record_arrival:'收到外湾报码',
  prepare_hospital_receiving:'准备接船',activate_guidance_light:'点亮引航灯',verify_arrival_code:'核对抵达报码',
  disembark_person:'登上浮码头',recognize_registered_evacuees:'核对父女身份',
  place_cargo_in_hospital_cabinet:'将药箱放入药柜',inspect_cargo:'检查药箱封口',accept_cargo:'验收药箱',
  maintain_pump:'检修',record_safe_report:'记录平安回报',resume_limited_navigation:'恢复限制通航',
  guard_inlet:'留守来水口',archive_rescue:'归档救援记录',
}
export function describe(e:ReplayEvent,film:Replay) {
  const target=String(e.inputs.gate??e.inputs.pump??e.inputs.person??'')
  const subject=e.actor ? (names[e.actor]??e.actor)+' · ':''
  const to=film.cells[e.movements[0]?.to_cell]?.name
  let verb=verbs[e.action]??e.action
  if (to) verb=(e.movements[0]?.mode==='water'?'驶向':'走向')+to
  else if (e.action.endsWith('strainer')) verb=(e.action==='clean_strainer'?'清理':'检查')+(names[target]??'')+'滤网'
  else if (['register_passenger','start_pump','stop_pump','maintain_pump','open_gate','close_gate'].includes(e.action)) verb+=names[target]??target
  return subject+verb+(e.status==='applied'?'':'（'+e.status+'）')
}
export function stamp(t:number) {
  const ms=Math.round(t*1000)
  return String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}
export const numberOf=(v:number)=>String(v).padStart(2,'0')
export const chapterName=(i:number)=>'第'+('一二三四五六七八九十'[i]??(i+1))+'章'

// On a narrow page split a long paragraph at the full stop nearest its
// middle. Keep punctuation and every source character in the same order.
export function readingBlocks(paragraph:string):string[]{
  if(paragraph.length<155)return [paragraph]
  const mid=paragraph.length/2
  let split=0
  for(const mark of paragraph.matchAll(/[。！？][”’」』]?/g)){
    const end=mark.index+mark[0].length
    if(end<48||paragraph.length-end<48)continue
    if(Math.abs(mid-end)<Math.abs(mid-split))split=end
  }
  return split?[paragraph.slice(0,split),paragraph.slice(split)]:[paragraph]
}
