// The host is an empty React section. Mount only after hydration, clean up on unmount.
function mountShowcase(host, initialLanguage, choose, images, css, preview) {
  const abort = new AbortController()
  const on = (el,type,fn) => el.addEventListener(type,fn,{signal:abort.signal,passive:true})
  const style = document.createElement("style")
  style.textContent = css
  host.innerHTML = `<div class="cs-panel">
    <div class="cs-top"><h2></h2><div class="cs-choices" role="group"></div></div>
    <div class="cs-body">
      <div class="cs-visual"><canvas width="1092" height="980" role="img"></canvas><span></span><button class="cs-play" type="button"></button></div>
      <div class="cs-copy">
        <div class="cs-label" aria-hidden="true">CAKE SALON &nbsp; / &nbsp; ATELIER</div>
        <h3 aria-live="polite"></h3><p></p>
        <div class="cs-steps" role="group"></div>
        <span class="cs-hint"></span>
        <div class="cs-actions"><a class="cs-buy" target="_blank" rel="noopener noreferrer"></a><a class="cs-ask" href="#custom-design"></a><a class="cs-more"></a></div>
        <span class="cs-note"></span>
      </div>
    </div>
  </div>`
  host.prepend(style)
  const el = sel => host.querySelector(sel)
  const panel = el(".cs-panel"), canvas = el("canvas"), fallback = el(".cs-visual span")
  const buy = el(".cs-buy"), ask = el(".cs-ask"), more = el(".cs-more")
  const reduced = matchMedia("(prefers-reduced-motion: reduce)")
  const header = document.querySelector(".site-header")
  const draw = canvas.getContext("2d") && typeof Path2D !== "undefined" && canvas.getContext("2d").roundRect ? painter(canvas) : null
  const cache = new Map()
  let words, labels, current = 0, progress = 0, scene = -1, active = false, canScroll = false
  let frame = 0, near = null, inset = 0, manualAt = null, loaded = null, failed = false
  const buttons = (group,n,fn) => Array.from({length:n},(_,i) => {
    const b = document.createElement("button")
    b.type="button"
    on(b,"click",()=>fn(i))
    el(group).append(b)
    return b
  })
  const mark = (group,i) => group.forEach((b,k)=>b.setAttribute("aria-pressed",String(i===k)))
  const period = 12000, runTime = 10400
  let playing = !!draw && !reduced.matches, elapsed = 0, lastTime = null, animation = 0
  let visible = typeof IntersectionObserver !== "function", incoming = null
  const playButton = el(".cs-play")
  const controls = {
    ko:["재생","일시정지","용도나 그림을 누르면 순서대로 재생됩니다","순서대로 재생 중 · 그림을 누르면 멈춥니다"],
    en:["Play","Pause","Choose a use or tap the image to play","Playing in order · Tap the image to pause"],
    ja:["再生","一時停止","用途か画像を押すと順番に再生","順番に再生中 · 画像を押すと一時停止"],
    zh:["播放","暂停","点击用途或图片依次播放","依次播放中 · 点击图片暂停"]
  }
  let captions
  const startPoint = (item=current) => item===2 ? 0 : item<2 ? .1 : .09
  if(playing)progress=startPoint()
  function syncControl() {
    el("h3").setAttribute("aria-live",playing?"off":"polite")
    playButton.hidden=failed||!draw
    playButton.setAttribute("aria-label",captions[playing?1:0])
    playButton.classList.toggle("is-playing",playing)
    el(".cs-hint").textContent=playing?captions[3]:reduced.matches||failed?words.manual:captions[2]
  }
  function syncAnimation() {
    const run=playing&&loaded&&visible&&active&&!document.hidden&&!abort.signal.aborted
    if(run && !animation)animation=requestAnimationFrame(tick)
    if(!run){
      cancelAnimationFrame(animation)
      animation=0
      lastTime=null
    }
  }
  function setPlaying(value) {
    playing=value
    manualAt=scrollY
    syncControl()
    syncAnimation()
  }
  // Keep the current scene on screen until the next artwork is ready.
  // Selecting a category invalidates outstanding preloads without cancelling shared images.
  async function prepareNext() {
    const next={}
    incoming=next
    for(let offset=1;offset<images.length;offset++){
      const item=(current+offset)%images.length
      try {
        const list=await getImages(item)
        if(abort.signal.aborted||incoming!==next)return
        next.item=item
        next.list=list
        return
      } catch {
        if(abort.signal.aborted||incoming!==next)return
      }
    }
    next.item=current
    next.list=loaded
  }
  // Render the incoming frame separately so the title and links change together.
  function renderFrame() {
    if(elapsed<runTime){
      paint(startPoint()+(1-startPoint())*elapsed/runTime)
      return
    }
    paint(1)
    if(!incoming?.list||failed)return
    if(!incoming.frame){
      incoming.frame=canvas.cloneNode()
      try { painter(incoming.frame)(incoming.item,incoming.list,startPoint(incoming.item)) }
      catch { return missing() }
    }
    const g=canvas.getContext("2d")
    const mix=(1-Math.cos(Math.PI*(elapsed-runTime)/(period-runTime)))/2
    g.save()
    g.resetTransform()
    g.globalCompositeOperation="destination-in"
    g.globalAlpha=1-mix
    g.fillStyle="#000"
    g.fillRect(0,0,canvas.width,canvas.height)
    g.globalCompositeOperation="lighter"
    g.globalAlpha=mix
    g.drawImage(incoming.frame,0,0)
    g.restore()
  }
  function tick(now) {
    animation=0
    if(lastTime!==null)elapsed+=Math.max(0,now-lastTime)
    lastTime=now
    if(!incoming && elapsed>=3000)prepareNext()
    if(!incoming?.list)elapsed=Math.min(elapsed,runTime)
    if(elapsed>=period)return selectItem(incoming.item,incoming.list)
    renderFrame()
    syncAnimation()
  }
  on(playButton,"click",()=>{
    if(!playing && elapsed===0 && progress<1)
      elapsed=Math.max(0,(progress-startPoint())/(1-startPoint()))*runTime
    setPlaying(!playing)
  })
  function selectItem(i,ready=null) {
    incoming=null
    if(i!==current)loaded=null
    current=i
    if(ready)loaded=ready
    if(!loaded)canvas.style.opacity="0"
    elapsed=0
    lastTime=null
    failed=false
    progress=reduced.matches&&!ready?1:startPoint()
    setPlaying(!!draw && (!!ready||!reduced.matches))
    update()
    if(!loaded)load()
  }
  const categories = buttons(".cs-choices",images.length,selectItem)
  const scenes = buttons(".cs-steps",3,i=>{
    setPlaying(false)
    elapsed=0
    paint([0,.51,1][i])
  })
  function paint(p) {
    progress = Math.min(1,Math.max(0,p))
    const next = current<3 ? progress<.29?0:progress<.78?1:2 : progress<.36?0:progress<.85?1:2
    if(scene!==next) {
      scene=next
      mark(scenes,scene)
      canvas.setAttribute("aria-label",words.titles[current]+" · "+labels[scene])
    }
    if(loaded && draw && !failed) {
      try { draw(current,loaded,progress); canvas.style.opacity="1" }
      catch { missing() }
    }
  }
  function missing() {
    failed=true
    setPlaying(false)
    canvas.style.opacity="0"
    fallback.textContent=words.unavailable
  }
  function getImages(item) {
    if(!cache.has(item)) {
      const group=images[item].map(src=>new Promise((resolve,reject)=>{
        const im=new Image()
        im.decoding="async"
        const timeout=setTimeout(reject,8000)
        im.onload=()=>{clearTimeout(timeout);resolve(im)}
        im.onerror=()=>{clearTimeout(timeout);reject()}
        im.src=src
      }))
      cache.set(item,Promise.all(group).catch(error=>{
        cache.delete(item)
        throw error
      }))
    }
    return cache.get(item)
  }
  function load() {
    if(!active)return
    if(!draw)return missing()
    const item=current
    failed=false
    fallback.textContent=""
    getImages(item).then(list=>{
      if(abort.signal.aborted || current!==item)return
      loaded=list
      paint(progress)
      syncAnimation()
    },()=>{
      if(current===item && !abort.signal.aborted)missing()
    })
  }
  function update() {
    scene=-1
    labels = current<2 ? words.rounds : current===2 ? words.cake : current===6 ? words.expressions : photoSteps[current-3]
    el("h2").textContent=words.heading
    host.setAttribute("aria-label",words.heading)
    el(".cs-choices").setAttribute("aria-label",words.heading)
    categories.forEach((b,i)=>b.textContent=words.choices[i])
    mark(categories,current)
    el("h3").textContent=words.titles[current]
    el("p").textContent=words.body[current]
    el(".cs-steps").setAttribute("aria-label",words.manual)
    scenes.forEach((b,i)=>b.textContent=labels[i])
    el(".cs-note").textContent=current<3?words.note:words.photo
    buy.hidden=current>=3
    if(current<3)buy.href="https://smartstore.naver.com/cake/products/"+products[current]
    else buy.removeAttribute("href")
    buy.textContent=words.shop+" ↗"
    ask.textContent=current<3?words.ask:words.size
    more.hidden=current<3
    more.href="#dessert-"+examples[current]
    more.textContent=words.more+" ↓"
    if(failed)fallback.textContent=words.unavailable
    layout()
    paint(progress)
  }
  function selectLanguage(lang) {
    captions=controls[lang]||controls.ko
    words=languages[lang]||languages.ko
    update()
  }
  // A focused product or inquiry must stay attached to the selected use.
  const holdAction=()=>{if(playing)setPlaying(false)}
  on(el(".cs-actions"),"pointerdown",holdAction)
  on(el(".cs-actions"),"focusin",holdAction)
  on(ask,"click",event=>{
    if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
    choose({purpose:purposes[current],product:words.choices[current],size:sizes[current]||"",
      notes:words.titles[current]+" · "+(current<3?words.body[current]:labels[scene])})
  })
  if(preview)for(const link of [buy,ask,more]) {
    link.addEventListener("click",event=>{
      event.preventDefault()
      preview(link===buy?products[current]:link.getAttribute("href"),words.titles[current])
    },{signal:abort.signal})
  }
  function layout() {
    const before=canScroll
    inset=header?Math.ceil(header.getBoundingClientRect().height):0
    host.style.setProperty("--cs-inset",inset+"px")
    canScroll=!!draw && !reduced.matches && innerHeight>660 && panel.offsetHeight+inset<=innerHeight+2
    host.classList.toggle("cs-scroll",canScroll)
    syncControl()
    if(!playing && !canScroll && (before||manualAt===null)) {manualAt=scrollY;paint(1)}
    if(canScroll&&!before)manualAt=null
    schedule()
  }
  function schedule() {
    if(playing||!active||frame||!canScroll)return
    frame=requestAnimationFrame(()=>{
      frame=0
      if(playing||!canScroll||!active)return
      if(manualAt!==null&&Math.abs(scrollY-manualAt)<5)return
      manualAt=null
      elapsed=0
      const rect=host.getBoundingClientRect()
      const p=Math.min(1,Math.max(0,(inset-rect.top)/Math.max(1,rect.height-panel.offsetHeight)))
      if(Math.abs(p-progress)>.0001)paint(p)
    })
  }
  selectLanguage(initialLanguage)
  on(window,"resize",layout)
  on(window,"scroll",schedule)
  on(reduced,"change",()=>{
    if(reduced.matches)setPlaying(false)
    layout()
  })
  on(document,"visibilitychange",syncAnimation)
  const sizesObserver=typeof ResizeObserver==="function"?new ResizeObserver(layout):null
  sizesObserver?.observe(panel)
  if(header)sizesObserver?.observe(header)
  function enter(visible){
    active=visible
    syncAnimation()
    if(active){if(!loaded)load();schedule()}
  }
  let view
  if(typeof IntersectionObserver==="function"){
    view=new IntersectionObserver(entries=>{
      visible=entries[entries.length-1].intersectionRatio>=.4
      syncAnimation()
    },{threshold:.4})
    view.observe(canvas)
    near=new IntersectionObserver(entries=>enter(entries[entries.length-1].isIntersecting),{rootMargin:"320px 0px"})
    near.observe(host)
  }else enter(true)
  return {selectLanguage,close(){
    abort.abort()
    syncAnimation()
    view?.disconnect()
    near?.disconnect()
    sizesObserver?.disconnect()
    cancelAnimationFrame(frame)
    host.replaceChildren()
    host.classList.remove("cs-scroll")
  }}
}
