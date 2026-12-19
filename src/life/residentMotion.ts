import { MathUtils, Matrix3, Matrix4, Vector3, type BufferAttribute, type Mesh, type Scene } from 'three'
import { Batch } from '../paint.ts'

export type Posture = 'listen' | 'offer' | 'sort' | 'bid' | 'sit' | 'mend'
export type Joint = {start: number, end: number, frame: Matrix4}
type Resident = {version: number, pose: Posture, torso: number, head: Joint, arm?: [Joint, Joint]}

export class ResidentBatch extends Batch {
  readonly people: Resident[] = []
}

// 码头和市集以现有街区为单位提交绘制，关节区间始终以各自网格为准。
export function residentGroup(scene:Scene) {
  const gestures:ReturnType<typeof animateResidents>[]=[]
  function add(b:ResidentBatch,name:string) {
    const mesh=b.mesh(name)
    if(b.people.length)gestures.push(animateResidents(b.people,mesh))
    scene.add(mesh)
    return mesh
  }
  function update(time:number,eye:Vector3) {
    for(const gesture of gestures)gesture(time,eye)
  }
  return {add,update}
}

// 同一街区可能连续几帧被视锥剔除。保留尚未上传的改动，每个区间只登记一次。
function mark(attribute: BufferAttribute, start: number, count: number) {
  for (const range of attribute.updateRanges) if (range.start === start) return
  attribute.addUpdateRange(start, count)
}

const ease = MathUtils.smoothstep
const turn = {listen: .46, offer: .29, sort: .23, bid: .33, sit: .37, mend: .21}

/** 各关节始终从生成时的世界坐标求姿势，跳章或倒放不依赖前一帧。 */
export function animateResidents(people: Resident[], mesh: Mesh) {
  const position = mesh.geometry.attributes.position as BufferAttribute
  const normal = mesh.geometry.attributes.normal as BufferAttribute
  const rest = position.array as Float32Array
  const radius = people.some(person => person.arm) ? .85 : .18
  mesh.userData.motionRadius = radius
  mesh.userData.residentCount = people.length
  mesh.geometry.boundingSphere!.radius += radius

  const v = new Vector3(), rotation = new Matrix3(), tilt = new Matrix4()
  function bind({start, end, frame}: Joint) {
    const inverse = frame.clone().invert()
    const transform = new Matrix4()
    const normals = normal.array.slice(start, end)
    return (pitch: number, yaw = 0, rise = 0, parent?: Matrix4) => {
      if (pitch || yaw) transform.makeRotationY(yaw).multiply(tilt.makeRotationX(pitch))
        .premultiply(frame).multiply(inverse)
      else transform.identity()
      if (parent) transform.premultiply(parent)
      transform.elements[13] += rise
      rotation.setFromMatrix4(transform)
      // Batch 的法线为有符号归一化短整数，直接旋转原始分量，避免累计舍入。
      for (let i = start; i < end; i += 3) {
        v.fromArray(rest, i).applyMatrix4(transform).toArray(position.array, i)
        v.fromArray(normals, i - start).applyMatrix3(rotation)
        normal.array[i] = MathUtils.clamp(Math.round(v.x),-32767,32767)
        normal.array[i + 1] = MathUtils.clamp(Math.round(v.y),-32767,32767)
        normal.array[i + 2] = MathUtils.clamp(Math.round(v.z),-32767,32767)
      }
      mark(position, start, end - start)
      mark(normal, start, end - start)
      return transform
    }
  }

  const actors = people.map(({version, pose, torso, head, arm}) => {
    const neck = new Vector3().setFromMatrixPosition(head.frame)
    const look = bind(head), shoulder = arm && bind(arm[0]), elbow = arm && bind(arm[1])
    // 同款衣帽的邻居也有不同的节拍，不消耗街景共用的随机序列。
    const phase = MathUtils.euclideanModulo(neck.x * .73 + neck.z * 1.31 + version * 2.41, 2 * Math.PI)
    const working = pose === 'mend' || pose === 'sort'
    let lastTime = -1, lastWeight = 0, lastDrop = 0, lastBend = 0
    return (clock: number, eye: Vector3) => {
      const weight = 1 - ease(neck.distanceToSquared(eye), 24 ** 2, 42 ** 2)
      if (weight === lastWeight && (!weight || lastTime === clock)) return false
      lastTime = clock
      lastWeight = weight
      // 步行索引在首帧前引用原数组。只为进入近景的地块分离一次绘制坐标，
      // 保持 BufferAttribute 和 GPU 缓冲不变。法线不参与碰撞。
      if (position.array === rest) position.array = rest.slice()

      // 外衣、领口随吸气略抬，持物的手、膝盖和鞋底始终留在原处。
      const rise = .005 * weight * Math.sin(clock * (1.42 + .033 * phase) + phase)
      for (let i = torso + 1; i < head.start; i += 3) position.array[i] = rest[i] + rise
      mark(position, torso, head.start - torso)

      // 视线先停留，再转向邻摊。做活的人多低头，听者偶尔点头。
      const beat = clock * (.77 + .042 * phase) + phase
      const glance = ease(Math.sin(beat), .4, .95) - .72 * ease(-Math.sin(beat), .58, .98)
      const nod = ease(Math.sin(beat * 1.43 + phase), .81, 1)
      const yaw = turn[pose] * glance + .038 * Math.sin(beat * 1.86)
      const pitch = (working ? .175 : pose === 'offer' ? .08 : .012) + .12 * nod + .032 * Math.sin(beat)
      look(weight * pitch, weight * yaw, rise)

      if (shoulder && elbow) {
        // 叫价时先抬臂、再伸肘，略作停顿后收回。默认回放速度下每 7 至 10 秒一次。
        const t = MathUtils.euclideanModulo(clock + phase * 1.76, 7.2 + .42 * phase)
        const bid = ease(t, .12, .69) * (1 - ease(t, 1.52, 2.37))
        const drop = weight * (1 - bid)
        const extend = ease(t, .24, .78) * (1 - ease(t, 1.39, 2.19))
        const bend = weight * (1 - extend)
        if (lastDrop !== drop || lastBend !== bend) {
          const upper = shoulder(1.55 * drop)
          elbow(-.63 * bend, 0, 0, upper)
          lastDrop = drop
          lastBend = bend
        }
      }
      return true
    }
  })
  return (time: number, eye: Vector3) => {
    let changed = false
    for (const update of actors) {
      if (update(time * 5, eye)) changed = true
    }
    if (changed) position.needsUpdate = normal.needsUpdate = true
  }
}
