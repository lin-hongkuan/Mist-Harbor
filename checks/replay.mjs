import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseReplay } from '../src/replay.ts'
import { sampleBundle } from '../tools/sample.mjs'
import { cast,guest,neighbours } from '../src/cast.ts'
import { readingBlocks } from '../src/words.ts'

const path = new URL('../fixtures/mist-harbor.json', import.meta.url)
const archive = JSON.parse(readFileSync(path, 'utf8'))
const { world, trace, rounds } = archive
const film = parseReplay(archive)
const payload = JSON.stringify(sampleBundle())
const shipped = parseReplay(JSON.parse(payload))
assert.equal(new Set([guest,...Object.values(cast),...neighbours]).size,40)
for(const chapter of film.chapters)for(const p of chapter.paragraphs)assert.equal(readingBlocks(p).join(''),p)
for(const [id,name] of Object.entries(cast)){
  assert.equal(world.instances.find(i=>i.id===id).name,name)
  assert(shipped.chapters.some(c=>c.paragraphs.some(line=>line.includes(name))),name)
}
for(const id of ['father','child']){
  assert.equal(trace.final.items[id].properties.wristband,cast[id]+'腕带')
  assert.equal(trace.initial.items[id].properties.medical_record,cast[id]+'病历')
}
const earlier=JSON.parse(JSON.stringify(archive).replaceAll(cast.child,'测试乘客'))
earlier.case.id='Ark_003'
assert.deepEqual(parseReplay(earlier).chapters,film.chapters)
const stamps = new Set([0, 10, trace.final.now])

// The independent witnesses are the saved snapshots, never patches from
// the importer. Inspect both sides of each action using its record position.
function compareWitnesses(replay) {
  assert.equal(replay.events.length, 69)
  assert.equal(Object.keys(replay.cells).length, 64)
  assert.equal(Object.keys(replay.edges).length, 55)
  assert.equal(replay.duration, trace.final.now)
  assert.deepEqual(replay.sample(0, -1).items, trace.initial.items)
  for (const [i, e] of trace.events.entries()) {
    const entry = replay.events[i]
    const begin = replay.sample(e.start, i)
    const completed = replay.sample(e.end, i)
    assert.equal(entry.id, e.event_id)
    assert.equal(completed.eventIndex, i)
    assert.equal(completed.time, e.snapshot_after.now)
    assert.equal(replay.chapters[completed.chapterIndex].id, e.round)
    assert.deepEqual(completed.items, e.snapshot_after.items, `${entry.id} 结束后的实体`)
    assert.deepEqual(completed.cells, e.snapshot_after.cells, `${entry.id} 结束后的地点`)
    if (e.end > e.start) {
      const mid = replay.sample((e.start + e.end) / 2)
      assert.deepEqual(begin.items, e.snapshot_before.items, `${entry.id} 开始时的实体`)
      assert.deepEqual(mid.items, e.snapshot_before.items, `${entry.id} 生效之前的实体`)
      assert.equal(mid.movements.length, e.movements.length)
      for (const m of mid.movements) assert.ok(Math.abs(m.progress - 0.5) < 1e-10)
    }
    stamps.add(e.start).add(e.end)
    for (const update of e.changes) stamps.add(update.time)
    for (const move of entry.movements) move.segmentEnds.forEach(t => stamps.add(t))
  }
  assert.deepEqual(replay.sample(replay.duration).items, trace.final.items)
}

compareWitnesses(film)
compareWitnesses(shipped)
for (const key of ['cells', 'edges', 'chapters', 'events']) assert.deepEqual(shipped[key], film[key])
assert.deepEqual(shipped.chapters.map(c => c.title), rounds.map(r => r.title))
assert.deepEqual(shipped.chapters.map(c => c.paragraphs), rounds.map(r => r.paragraphs))
assert.deepEqual(shipped.chapters.map(c => c.firstEvent), [0, 13, 30, 43])
for (const [i, id] of [[1, 'cargo_hoist'], [3, 'inlet_guard']]) {
  const c = shipped.chapters[i]
  assert.equal(shipped.sample(c.start, c.firstEvent - 1).items[id], undefined)
  assert.ok(shipped.sample(c.start, c.firstEvent).items[id])
}
const turn = shipped.chapters[2]
assert.equal(shipped.sample(turn.start, turn.firstEvent - 1).items.medicine_box.holder.id, 'medic')
assert.equal(shipped.sample(turn.start, turn.firstEvent).items.medicine_box.holder.id, 'evac_boat')
const ten = shipped.sample(10)
const [trip] = ten.movements
assert.equal(ten.items.medic.holder.id, 'wharf')
assert.equal(ten.items.east_gate.state.open, true)
assert.equal(ten.items.west_gate.state.open, false)
assert.deepEqual(trip.path, ['c05', 'c06', 'c21', 'c07', 'c08'])
assert.equal(trip.path[trip.segmentIndex], 'c21')
for (const id of ['medicine_box', 'child', 'father', 'skipper', 'boatswain']) {
  assert.equal(ten.items[id].holder.id, trip.target_id)
  assert.ok(trip.transit.includes(id))
}
const closure = shipped.events.find(e => e.action === 'close_gate' && e.start === trip.end)
const justArrived = shipped.sample(closure.start, closure.index - 1)
assert.equal(justArrived.items.evac_boat.holder.id, 'outer_bay')
assert.equal(justArrived.items.east_gate.state.open, true)
assert.equal(shipped.sample(closure.start, closure.index).items.east_gate.state.open, false)
const box = shipped.sample(shipped.duration).items.medicine_box
assert.equal(box.holder.id, 'hospital_cabinet')
assert.equal(box.state.accepted, true)
assert.throws(() => { ten.items.medic.holder.id = 'evac_boat' }, TypeError)
assert.equal(Object.isFrozen(trace.initial.items), false)

// Compare continuous playback, backward seeks and random access around
// every write and edge crossing. The third order is deterministic.
for (const t of [...stamps]) stamps.add(Math.max(0, t - 1e-7)).add(Math.min(film.duration, t + 1e-7))
for (let frame = 0; frame / 30 < film.duration; frame++) stamps.add(frame / 30)
const forward = [...stamps].sort((a, b) => a - b)
const shuffled = [...stamps].sort((a, b) => Math.sin(a * 123) - Math.sin(b * 123))
for (const order of [forward, [...forward].reverse(), shuffled]) {
  for (const t of order) assert.deepEqual(shipped.sample(t), film.sample(t), `t=${t}`)
}
assert.deepEqual(shipped.sample(10), ten)

// Construct the public viewer v1 shape locally. No hidden case, simulation,
// story text or reference implementation is needed to replay these records.
const keyed = list => Object.fromEntries(list.map(({ id, ...props }) => [id, props]))
const publicLog = {
  schema: 'worldagent.viewer.projection', schema_version: 1,
  metadata: { case_id: archive.case.id, title: archive.case.title },
  map: { regions: keyed(world.regions), cells: keyed(world.cells), edges: keyed(world.edges) },
  initial: trace.initial, final: trace.final, terminal: null, activity: [], state_changes: [],
  checkpoints: rounds.map(r => {
    const e = trace.events.find(v => v.round === r.id)
    return { id: r.id, time: e.start, snapshot: e.snapshot_before }
  }),
  events: trace.events.map((e, sequence) => ({
    event_id: e.event_id, rule: e.action, actor: e.actor, status: e.status, sequence, source: e.round,
    source_kind: 'event', start: e.start, end: e.end, inputs: e.inputs, movements: e.movements,
    changes: e.changes.map(({ target_id, before, after, path, time }) => ({ target: target_id, path, time, before, after })),
  })),
}
const projected = parseReplay(publicLog)
compareWitnesses(projected)
assert.deepEqual(projected.chapters.map(c => c.paragraphs), [[], [], [], []])
assert.deepEqual(projected.sample(10), ten)
const annotated = structuredClone(publicLog)
annotated.events.forEach(e => { e.source = '' })
annotated.metadata.rounds = rounds.map(({ id, title, events }) => ({ id, title, events, paragraphs: ['旁注'] }))
const alternative = parseReplay(annotated)
assert.equal(alternative.chapters[2].paragraphs[0], '旁注')
assert.deepEqual(alternative.sample(10), ten)

// The legacy detail link c16 takes two logical cells. A modern export may
// specify distinct per-leg timestamps which override the distance ratio.
const courier = film.events.find(e => e.action === 'walk_person' && e.actor === 'skipper')
const halfway = (courier.start + courier.end) / 2
const [walk] = shipped.sample(halfway).movements
assert.deepEqual(walk.path, ['c17', 'c16', 'c18'])
assert.equal(walk.segmentIndex, 1)
assert.ok(Math.abs(walk.segmentProgress - 0.5) < 1e-10)
const variable = structuredClone(publicLog)
const [route] = variable.events[courier.index].movements
const cuts = [courier.start, halfway, (halfway + courier.end) / 2, courier.end]
route.segments = route.path.map((edge, i) => ({
  edge, from: route.cells[i], to: route.cells[i + 1], start: cuts[i], end: cuts[i + 1],
}))
const timed = parseReplay(variable)
assert.equal(timed.sample(halfway - 1e-5).movements[0].segmentIndex, 0)
assert.equal(timed.sample(halfway).movements[0].segmentProgress, 0)

// A long operation commits after the two that started later. The latter
// write at one instant and have IDs in reverse alphabetical order.
const overlap = structuredClone(publicLog)
overlap.checkpoints = []
overlap.final = structuredClone(overlap.initial)
overlap.final.now = 5
overlap.final.items.east_gate.state.open = false
overlap.final.items.radio.state.navigation = 'limited'
overlap.events = [
  ['long', 0, 5, 4, 'east_gate', 'state.open', true, false],
  ['Z', 1, 2, 2, 'radio', 'state.navigation', 'normal', 'closed'],
  ['A', 2, 2, 2, 'radio', 'state.navigation', 'closed', 'limited'],
].map(([event_id, start, end, time, target, path, before, after], sequence) => ({
  event_id, sequence, start, end, source_kind: 'event', source: '', rule: 'set', status: 'applied',
  changes: [{ time, target, path, before, after }],
}))
const concurrent = parseReplay(overlap)
assert.equal(concurrent.sample(2, 1).items.radio.state.navigation, 'closed')
assert.equal(concurrent.sample(2).items.radio.state.navigation, 'limited')
assert.equal(concurrent.sample(3.99).items.east_gate.state.open, true)
assert.equal(concurrent.sample(4).items.east_gate.state.open, false)
assert.equal(concurrent.sample(5, 0).items.radio.state.navigation, 'normal')

function refused(message, fault) {
  const file = structuredClone(publicLog)
  fault(file)
  assert.throws(() => parseReplay(file), message)
}
refused(/没有事件/, f => { f.events.length = 0 })
refused(/非公开/, f => { f.metadata.reference_data = {} })
refused(/顺序/, f => { f.events[1].sequence = 0 })
refused(/前值/, f => { f.events[0].changes[0].before = true })
refused(/生效时间/, f => { f.events[0].changes[0].time = 2 })
refused(/路径无效/, f => { f.events[0].changes[0].path = 'state.__proto__.flag' })
refused(/移动路径/, f => { f.events[trip.eventIndex].movements = [] })
refused(/到达时间/, f => { f.events[trip.eventIndex].movements[0].duration /= 2 })
refused(/路径断开/, f => { f.events[trip.eventIndex].movements[0].path[0] = 'c30' })
refused(/循环/, f => { f.initial.items.father.holder = { kind: 'item', id: 'father' } })
refused(/终态/, f => { f.checkpoints.length = 0 })
refused(/终态/, f => { f.final.items.medicine_box.state.accepted = false })
console.log(`雾港 69 条事件与逐条快照一致。内置文件 ${Buffer.byteLength(payload)} 字节，正向、逆向、跳读各核对 ${forward.length} 个时刻。公开投影与异常诊断通过。`)
