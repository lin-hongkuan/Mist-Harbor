import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

// 按 27 英寸 QHD 桌面 100% 缩放检查。另一档视口留出浏览器工具栏和任务栏。
const screen={width:2560,height:1440}
const browser=await chromium.launch({
  ...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}),
  chromiumSandbox:true,
  ignoreDefaultArgs:['--enable-unsafe-swiftshader'],
  args:['--use-gl=angle','--use-angle=swiftshader','--disable-gpu-compositing','--disable-gpu-rasterization'],
})
try{
  const page=await browser.newPage({viewport:screen,screen,deviceScaleFactor:1,offline:true})
  page.setDefaultTimeout(150000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,900))})
  await page.goto(new URL('../dist/Mist-Harbor.html?renderer=cpu&lang=zh&inspect=1',import.meta.url).href)
  await page.waitForFunction(()=>window.harbor||!document.querySelector('#retry').hidden)
  assert.ok(await page.evaluate(()=>!!window.harbor),await page.locator('#loader').innerText())
  const device=await page.evaluate(()=>{
    const gl=window.harbor.world.renderer.getContext()
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  })
  assert.match(device,/SwiftShader/)
  const press=key=>page.keyboard.press(key)
  const film=async()=>page.evaluate(()=>{
    const {player,world}=window.harbor
    return {mode:world.camera.mode,playing:player.playing,time:player.frame.time,
      pose:world.walk.body.position.toArray(),visible:world.walk.body.visible,
      cargo:world.locate('medicine_box').toArray()}
  })
  const dimensions=height=>page.waitForFunction(h=>{
    const c=document.querySelector('#sea')
    return screen.width===2560&&screen.height===1440&&devicePixelRatio===1&&
      c.clientWidth===2560&&c.width===2560&&c.height===h&&c.clientHeight===h
  },height)
  assert.ok(await page.locator('#novel').isVisible())
  await press('b')
  await dimensions(1440)
  assert.equal((await film()).mode,'cinematic')
  console.log('离线 Chrome 已按 QHD 原生像素输出。')
  // 输入和页面回调都经过真实控制器。按实际进度等候，不以固定帧率推算位移。
  await press('Digit6')
  await page.waitForFunction(()=>{
    const {player,world}=window.harbor
    return player.frame.time>.05&&world.camera.mode==='walk'&&world.walk.body.visible
  })
  await press('Space')
  await page.waitForFunction(()=>!window.harbor.player.playing)
  await page.locator('#time').evaluate(n=>{
    n.value='0'
    n.dispatchEvent(new Event('input',{bubbles:true}))
  })
  await page.waitForFunction(()=>window.harbor.player.frame.time===0&&window.harbor.world.walk.nearby)
  await page.locator('#greet').waitFor()
  const first=await film()
  const residents=await page.evaluate(()=>window.harbor.world.scene.children.filter(o=>/^Town · \w+ \/ \d+$/.test(o.name)).length)
  assert.equal(residents,31)
  await page.evaluate(()=>{
    const {walk}=window.harbor.world,hand=walk.body.getObjectByName('HandR')
    const point=walk.body.position.clone()
    const height=()=>hand.getWorldPosition(point).y-walk.body.position.y
    const rest=height()
    let started=false,high=0
    function sample(){
      started||=walk.greeting
      high=Math.max(high,height()-rest)
      if(started&&!walk.greeting)window.greetHeight=high
      else requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  await press('t')
  await page.locator('#remark').waitFor()
  await page.waitForFunction(()=>window.greetHeight!==undefined)
  assert.ok(await page.evaluate(()=>window.greetHeight>.5),'实际绘制没有抬手')
  await page.keyboard.down('w')
  await page.waitForFunction(x=>window.harbor.world.walk.body.position.x<x-.2,first.pose[0])
  const walking=await film()
  await page.keyboard.down('Shift')
  await page.waitForFunction(x=>window.harbor.world.walk.body.position.x<x-.34,walking.pose[0])
  await page.keyboard.up('Shift')
  await page.keyboard.up('w')
  const running=await film()
  assert.equal(running.time,0)
  assert.deepEqual(running.cargo,first.cargo)
  console.log('旅人已招呼镇民，并在故事暂停时步行和跑步。')
  await press('m')
  await page.waitForFunction(()=>document.querySelector('.mapCanvas img')?.naturalWidth>0)
  await press('Escape')
  await page.locator('#dialog').waitFor({state:'hidden'})
  await press('Digit3')
  await page.waitForFunction(()=>window.harbor.world.camera.mode==='cinematic'&&!window.harbor.world.walk.body.visible)
  assert.deepEqual((await film()).cargo,first.cargo)
  if(await page.locator('#novel').isVisible())await press('b')
  // Playwright 的 setViewportSize 会连 screen 一起缩小。这里只收起浏览器可用高度。
  const desktop=await page.context().newCDPSession(page)
  await desktop.send('Emulation.setDeviceMetricsOverride',{
    width:screen.width,height:1296,deviceScaleFactor:1,mobile:false,
    screenWidth:screen.width,screenHeight:screen.height,
  })
  await dimensions(1296)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),2560)
  assert.deepEqual(errors,[])
  console.log('海图、返回电影、预留 144 像素浏览器界面的视口检查通过。')
}finally{
  await browser.close()
}
