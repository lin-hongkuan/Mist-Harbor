// Initial HTML only. Translate individual nodes so icons, counters and
// keyboard hints stay attached to their original buttons.
const english:Record<string,string>={
  '雾港':'Mist Harbor',
  '雾港三维回放，左键环绕，右键平移，滚轮缩放':'Mist Harbor 3D replay. Drag to orbit, right-drag to pan, scroll to zoom.',
  '望潮海峡':'Tidewatch Strait',
  '旧盐港':'Old Salt Harbor',
  '人物志':'Cast',
  '封航钟响时，沈小满还攥着父亲的袖口。':'When the harbor bell rang, Shen Xiaoman still clung to her father’s sleeve.',
  '雾从外湾涌来，最后一艘船在等潮水落下。':'Fog rolled in from the Outer Bay. The last boat waited for the tide to fall.',
  '阅读故事':'Read',
  '进入 3D 放映':'Watch in 3D',
  '重新加载':'Reload',
  '全四章':'Four chapters',
  '海港纪事':'Harbor chronicles',
  '相机模式':'Camera mode',
  '放映工具':'Playback tools',
  '载入轨迹':'Load replay',
  '港区地图':'Harbor map',
  '收起小说':'Hide story',
  '画质与性能':'Graphics',
  '操作说明':'Controls',
  '全屏':'Full screen',
  '更多工具':'More tools',
  '观察机位':'Views',
  '全部观察点':'All views',
  '跳转章节':'Jump to chapter',
  '世界时间':'World time',
  '回到开头':'Restart',
  '上一事件':'Previous event',
  '播放':'Play',
  '下一事件':'Next event',
  '倒放':'Reverse',
  '事件列表':'Event list',
  '声音':'Sound',
  '音量':'Volume',
  '播放速度':'Playback speed',
  '关闭侧栏':'Close sidebar',
  '雾港故事':'Mist Harbor story',
  '章节目录':'Contents',
  '目录':'Contents',
  '阅读设置':'Reading settings',
  '上一章':'Previous',
  '章节':'Chapters',
  '下一章':'Next',
  '查看当前状态':'Current state',
  '选择实体':'Select entity',
  '阅读内容':'Reading panels',
  '正文':'Story',
  '事件':'Events',
  '状态':'State',
  '选择落脚点':'Choose a destination',
  '前方受阻':'Path blocked',
  '雾港海图':'Island map',
  '游玩菜单':'Explore menu',
  '拖动控制旅人':'Drag to walk',
  '合上书页':'Close book',
  '阅读导航':'Book navigation',
  '关闭游玩菜单':'Close explore menu',
  '雾港漫游':'Explore Mist Harbor',
  '空格':'Space',
  '阅读小说':'Read story',
  '返回电影':'Back to film',
  'WASD 行走　Shift 跑步　拖动环视':'WASD walk · Shift run · Drag to look',
  '点击地名换地点　T 招呼　H 隐藏界面':'Tap location to travel · T greet · H hide UI',
  '左手移动，右手环视，双指缩放':'Left to walk · Right to look · Pinch to zoom',
  '轻点地名切换落脚点':'Tap the place name to travel',
  '继续漫游':'Resume exploring',
  '关闭':'Close',
  '请启用 JavaScript 后重新打开。':'Enable JavaScript and reload.',
}

export function translateUi(){
  document.title='Mist Harbor'
  const nodes=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
  for(let node=nodes.nextNode();node;node=nodes.nextNode()){
    if(node.parentElement?.tagName==='SCRIPT')continue
    const value=node.nodeValue??''
    const key=value.trim()
    if(Object.hasOwn(english,key))node.nodeValue=value.replace(key,english[key])
  }
  for(const el of document.querySelectorAll('[aria-label],[title],[data-label]')){
    for(const attr of ['aria-label','title','data-label']){
      const value=el.getAttribute(attr)
      if(!value)continue
      const key=value.replace(/ \([^)]+\)$/,'')
      if(Object.hasOwn(english,key))el.setAttribute(attr,value.replace(key,english[key]).replace('(空格)','(Space)'))
    }
  }
  // The Chinese jacket and wordmark already carry English subtitles.
  const subtitle=document.querySelector('.loading-sub')
  if(subtitle)subtitle.textContent='THE LAST BOAT'
  const brand=document.querySelector('.brand-sub')
  if(brand)brand.textContent='Old Salt Harbor'
}
