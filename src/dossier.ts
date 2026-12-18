import { cast } from './cast.ts'
import type { Frame, Replay, ReplayEvent, Item } from './replayTypes.ts'
import { describe, numberOf } from './words.ts'

// Keep the viewer_studio reader vocabulary, but derive everything visible
// from this replay. New items first become selectable when introduced.
const names = new Map(Object.entries({
  ...cast,radio:'电台',
  east_gate:'东闸', west_gate:'西闸', east_pump:'东泵', west_pump:'西泵',
  medicine_box:'药箱', evac_boat:'避难艇', hospital_cabinet:'医院药柜',
  hospital_dock_signal:'浮码头引航灯', cargo_hoist:'码头绳吊', lock_water:'闸室水体',
}))
const types = new Map(Object.entries({
  person:'人员', boat:'艇只', gate:'闸门', pump:'水泵', cargo:'物资', basin:'水体',
  storage:'药柜', terminal:'电台', dock_signal:'信号设施', dock_hoist:'绳吊',
}))
const fields = new Map(Object.entries({
  holder:'持有位置', registered:'登记', open:'开启', water_level:'水位', equalized:'水位平衡',
  moored:'系泊', mooring_verified:'缆绳复核', gangway:'跳板', sealed:'封箱', wet:'受潮',
  inspection:'检查结论', accepted:'验收', receiving_prepared:'接船准备', guidance_light:'引航灯',
  clean:'清洁', running:'运行', maintenance:'保养', tide_report:'潮位报告', navigation:'通航状态',
  hospital_reply:'医院回信', arrival_report:'到港记录', safe_report:'安全报告', archived:'归档',
  occupied:'占用', visible:'可见', enterable:'可进入',
}))
const labels = new Map(Object.entries({
  sealed_intact_dry:'封装完好 · 干燥', sealed_intact:'封装完好', wet:'受潮', opened:'已开封',
  pending:'待保养', completed_with_tag:'已完成 · 挂签', completed:'已完成', running:'进行中',
  rising:'上涨', falling:'下落', high:'高潮', low:'低潮', steady:'平稳',
  normal:'正常', closed:'封航', limited:'限航', open:'开放',
  hospital_accepts_with_dock_and_cabinet_free:'医院接收 · 泊位与药柜可用',
  hospital_accepts_with_dock_and_cabinet_occupied:'医院接收 · 药柜已占用',
  hospital_rejects:'医院拒收', outer_bay_arrival_code:'外湾到港码', people_and_cargo_safe:'人员与货物安全',
}))

function node<K extends keyof HTMLElementTagNameMap>(tag:K, css:string, text='') {
  const el=document.createElement(tag)
  el.className=css
  el.textContent=text
  return el
}
function action(css:string, label:string, click:()=>void) {
  const el=node('button',css,label)
  el.type='button'
  el.onclick=e=>{ if(e.detail)el.blur(); click() }
  return el
}
function valueText(value:unknown) {
  if(value==null) return '—'
  if(typeof value==='boolean') return value?'是':'否'
  if(typeof value==='object') return JSON.stringify(value)
  return labels.get(String(value))??String(value)
}
function stateRow(key:string,value:unknown,changed:boolean) {
  const row=node('div',changed?'state-row is-changed':'state-row')
  row.dataset.stateKey=key
  const label=node('span','state-key',fields.get(key)??key)
  label.title=key
  const container=node('span','state-val')
  const kind=typeof value==='boolean'?(value?'bool is-on':'bool is-off'):
    value==null?'null':typeof value==='number'?'num':'str'
  const chip=node('span','chip chip-'+kind,valueText(value))
  chip.title=JSON.stringify(value)
  if(typeof value==='boolean')chip.prepend(node('i','chip-dot'))
  container.append(chip)
  row.append(label,container)
  return row
}

export function createDossier(jump:(index:number)=>void,select:(index:number)=>void,follow:(id:string)=>void) {
  const get=(id:string)=>document.getElementById(id)!
  const rounds=get('rounds'), events=get('event-list'), entity=get('entity-kv')
  const picker=get('entity-select') as HTMLSelectElement
  const fill=get('dossier-rule-fill')
  let film:Replay, frame:Frame
  let chapter=-1, event=-2, previousItem:Item|undefined, previousLocation='', previousId='', choices=''
  let rows=new Map<number,HTMLButtonElement>()
  const pages=new Map<number,typeof rows>()
  const title=(id:string)=>names.get(id)??film.cells[id]?.name??film.edges[id]?.name??id
  function delta(e:ReplayEvent) {
    const trip=e.movements[0]
    if(trip)return trip.cells.map(title).join(' → ')
    return e.changes.slice(0,2).map(ch=>{
      const key=ch.path.replace(/^state\./,'')
      const text=(v:unknown)=>key==='holder'&&v&&typeof v==='object'&&'id' in v?title(String(v.id)):valueText(v)
      const after=text(ch.after)
      return [title(ch.target),fields.get(key)??key,ch.before==null?after:text(ch.before)+' → '+after].join(' · ')
    }).join('　')
  }
  function configure(next:Replay) {
    film=next
    pages.clear()
    chapter=-1
    event=-2
    previousItem=undefined
    choices=previousId=previousLocation=''
    picker.replaceChildren()
    entity.replaceChildren()
    rounds.replaceChildren(...film.chapters.map(c=>{
      const chip=action('round-chip','',()=>jump(c.index))
      chip.dataset.round=String(c.index+1)
      chip.title='第 '+(c.index+1)+' 轮 · '+c.title
      chip.setAttribute('aria-label',chip.title)
      chip.append(node('b','',numberOf(c.index+1)),node('span','round-chip-count',(c.lastEvent-c.firstEvent+1)+' 事件'))
      return chip
    }))
  }
  function renderChapter(index:number) {
    chapter=index
    const c=film.chapters[index], count=c.lastEvent-c.firstEvent+1
    get('dossier-folio').textContent=numberOf(index+1)+' / '+numberOf(film.chapters.length)
    get('dossier-meta').textContent='第 '+(index+1)+' 轮 · '+count+' 个事件 · '+c.start.toFixed(2)+'–'+c.end.toFixed(2)+'s'
    get('event-count').textContent=count+' 条'
    Array.from(rounds.children).forEach((el,i)=>{
      el.classList.toggle('active',i===index)
      el.classList.toggle('done',i<index)
      if(i===index)el.setAttribute('aria-current','true')
      else el.removeAttribute('aria-current')
    })
    const cached=pages.get(index)
    rows=cached??new Map()
    if(!cached)for(const e of film.events.slice(c.firstEvent,c.lastEvent+1)){
      const row=action('event','',()=>select(e.index))
      const main=node('span','event-main'), time=node('span','event-time',e.start.toFixed(1))
      time.append(node('i','','s'))
      main.append(node('span','event-action',describe(e,film)),node('span','event-sub',e.id+' · '+e.action))
      const change=delta(e)
      if(change)main.append(node('span','event-delta',change))
      row.title=change||e.id
      row.append(node('span','event-dot'),main,time)
      rows.set(e.index,row)
    }
    pages.set(index,rows)
    events.replaceChildren(...rows.values())
    events.scrollTop=0
  }
  function renderEvent(index:number) {
    event=index
    for(const [i,row] of rows) {
      const active=i===index, same=!active && film.events[i].start===film.events[index]?.start
      row.classList.toggle('active',active)
      row.classList.toggle('is-moment',same)
      row.classList.toggle('done',!same&&i<index)
      if(active)row.setAttribute('aria-current','true')
      else row.removeAttribute('aria-current')
    }
    // Never use scrollIntoView here. It would also move the enclosing novel.
    const current=rows.get(index)
    if(!current||!events.clientHeight)return
    const rect=current.getBoundingClientRect(), viewport=events.getBoundingClientRect()
    if(rect.top<viewport.top || rect.bottom>viewport.bottom)
      events.scrollTop+=rect.top-viewport.top-(viewport.height-rect.height)/2
  }
  function inspect() {
    const id=picker.value, item=frame.items[id]
    if(!item) {
      previousItem=undefined
      previousId=''
      if(entity.firstChild && entity.firstElementChild?.classList.contains('entity-empty'))return
      const empty=node('div','entity-empty')
      empty.append(node('span','entity-empty-title','选择实体查看当前时刻的状态'),
        node('span','entity-empty-sub','可查看人员、艇只、物资和设施'))
      entity.replaceChildren(empty)
      return
    }
    const move=frame.movements.find(m=>m.transit.includes(id)||m.target_id===id)
    const holder=item.holder.id
    const place=move?move.cells.slice(move.segmentIndex,move.segmentIndex+2).map(title).join(' → '):title(holder)
    if(previousId===id&&previousItem===item&&previousLocation===place)return
    const card=node('div','entity-card'), top=node('div','entity-card-top')
    top.append(node('span','entity-name',title(id)),node('span','entity-type',types.get(item.type)??item.type))
    card.append(top)
    if(item.properties.role)card.append(node('p','entity-role',String(item.properties.role)))
    const where=node('div','entity-where')
    where.append(node('span','entity-where-key',move?'途中':'所在'),node('span','entity-where-val',place),
      node('span','entity-where-id',move?move.path[move.segmentIndex]:holder))
    card.append(where)
    const state=node('div','state-list')
    for(const [key,value] of Object.entries(item.state)) {
      const changed=previousId===id&&JSON.stringify(previousItem?.state[key])!==JSON.stringify(value)
      state.append(stateRow(key,value,changed))
    }
    if(!state.childElementCount)state.append(node('div','state-empty','当前时刻没有可变状态'))
    entity.replaceChildren(card,state)
    if(item.type==='person'||item.type==='boat'||id==='medicine_box')
      entity.append(action('round-chip','跟随 '+title(id),()=>follow(id)))
    previousId=id
    previousItem=item
    previousLocation=place
  }
  picker.onchange=inspect
  function update(next:Frame) {
    if(frame===next&&chapter>=0)return
    frame=next
    if(chapter!==frame.chapterIndex)renderChapter(frame.chapterIndex)
    if(event!==frame.eventIndex)renderEvent(frame.eventIndex)
    const c=film.chapters[chapter]
    const progress=(frame.time-c.start)/(c.end-c.start||1)
    fill.style.width=(100*Math.min(1,Math.max(0,progress))).toFixed(2)+'%'
    const list=Object.keys(frame.items)
    const signature=list.join('|')
    if(signature!==choices){
      const keep=picker.value
      choices=signature
      picker.replaceChildren(new Option('— 选择实体 —',''))
      const groups=new Map<string,HTMLOptGroupElement>()
      for(const id of list){
        const type=frame.items[id].type
        let group=groups.get(type)
        if(!group) {
          group=node('optgroup','')
          group.label=types.get(type)??type
          groups.set(type,group)
          picker.append(group)
        }
        group.append(new Option(title(id),id))
      }
      if(list.includes(keep))picker.value=keep
    }
    inspect()
  }
  return {configure,update}
}
