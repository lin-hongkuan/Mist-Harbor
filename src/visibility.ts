import { Box3, Frustum, Matrix4, Mesh, Vector3, type Camera, type Scene } from 'three'

// 只选按地块连续生成的静态网格，避开角色、实例树木、船闸和水面。
const district=/^(Saltport · (street life|ground cover)|Outer paths ·|Surveyed rock and harbour terraces ·|Headlands and shelter belts ·|Port -?\d+\/-?\d+ \/ |South headland ·|Working quay ·|High path ·|Salt pans ·)/
const stride=3*48

export function trimDistricts(scene:Scene) {
  const vp=new Matrix4(), frustum=new Frustum(), point=new Vector3()
  for(const mesh of scene.children){
    if(!(mesh instanceof Mesh) || !district.test(mesh.name))continue
    const geometry=mesh.geometry, index=geometry.index, position=geometry.attributes.position
    if(!index || index.count<6000 || geometry.groups.length ||
       geometry.drawRange.start!==0 || geometry.drawRange.count!==Infinity)continue
    const boxes:Box3[]=[]
    for(let first=0;first<index.count;first+=stride){
      const end=Math.min(first+stride,index.count), box=new Box3()
      for(let j=first;j<end;j++)box.expandByPoint(point.fromBufferAttribute(position,index.getX(j)))
      boxes.push(box.expandByScalar(.02))
    }

    // 使用本次绘制的投影，包括水面斜裁剪与日光阴影。只跳过首尾完全出镜的块，
    // 同深度三角形的顺序、碰撞索引和显存中的缓冲均保持原样。
    function clip(camera:Camera){
      vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld)
      frustum.setFromProjectionMatrix(vp)
      let first=0, end=boxes.length
      while(first<end&&!frustum.intersectsBox(boxes[first]))first++
      while(first<end&&!frustum.intersectsBox(boxes[end-1]))end--
      const start=Math.min(first*stride,index.count)
      geometry.setDrawRange(start,Math.min(end*stride,index.count)-start)
    }
    function restore(){geometry.setDrawRange(0,Infinity)}
    mesh.onBeforeRender=(_renderer,_scene,camera)=>clip(camera)
    mesh.onBeforeShadow=(_renderer,_scene,_camera,shadow)=>clip(shadow)
    mesh.onAfterRender=mesh.onAfterShadow=restore
  }
}
