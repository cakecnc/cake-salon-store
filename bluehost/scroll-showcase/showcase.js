// The host is an empty React section. Mount only after hydration, clean up on unmount.
function mountShowcase(host, initialLanguage, choose, images, css, preview) {
  const abort = new AbortController()
  const on = (el,type,fn) => el.addEventListener(type,fn,{signal:abort.signal,passive:true})
  const style = document.createElement("style")
  style.textContent = css
  host.innerHTML = `<div class="cs-panel">
    <div class="cs-top"><h2></h2><div class="cs-choices" role="group"></div></div>
    <div class="cs-body">
      <div class="cs-visual"><canvas width="1092" height="980" role="img"></canvas><span></span></div>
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
  const categories = buttons(".cs-choices",7,i=>{
    if(current===i)return
    current=i
    loaded=null
    canvas.style.opacity="0"
    update()
    load()
  })
  const scenes = buttons(".cs-steps",3,i=>{
    manualAt=window.scrollY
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
    canvas.style.opacity="0"
    fallback.textContent=words.unavailable
  }
  function load() {
    if(!active)return
    if(!draw)return missing()
    const item=current
    failed=false
    fallback.textContent=""
    if(!cache.has(item)) {
      const group=images[item].map(src=>new Promise((resolve,reject)=>{
        const im=new Image()
        im.decoding="async"
        im.onload=()=>resolve(im)
        im.onerror=reject
        im.src=src
      }))
      cache.set(item,Promise.all(group))
    }
    cache.get(item).then(list=>{
      if(abort.signal.aborted || current!==item)return
      loaded=list
      paint(progress)
    },()=>{
      cache.delete(item)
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
    words=languages[lang]||languages.ko
    update()
  }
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
    el(".cs-hint").textContent=canScroll?words.motion:words.manual
    if(!canScroll && (before||manualAt===null)) {manualAt=scrollY;paint(1)}
    if(canScroll&&!before)manualAt=null
    schedule()
  }
  function schedule() {
    if(!active||frame||!canScroll)return
    frame=requestAnimationFrame(()=>{
      frame=0
      if(!canScroll||!active)return
      if(manualAt!==null&&Math.abs(scrollY-manualAt)<5)return
      manualAt=null
      const rect=host.getBoundingClientRect()
      const p=Math.min(1,Math.max(0,(inset-rect.top)/Math.max(1,rect.height-panel.offsetHeight)))
      if(Math.abs(p-progress)>.0001)paint(p)
    })
  }
  selectLanguage(initialLanguage)
  on(window,"resize",layout)
  on(window,"scroll",schedule)
  on(reduced,"change",layout)
  const sizesObserver=typeof ResizeObserver==="function"?new ResizeObserver(layout):null
  sizesObserver?.observe(panel)
  if(header)sizesObserver?.observe(header)
  function enter(visible){
    active=visible
    if(active){if(!loaded)load();schedule()}
  }
  if(typeof IntersectionObserver==="function"){
    near=new IntersectionObserver(entries=>enter(entries[entries.length-1].isIntersecting),{rootMargin:"320px 0px"})
    near.observe(host)
  }else enter(true)
  return {selectLanguage,close(){
    abort.abort()
    near?.disconnect()
    sizesObserver?.disconnect()
    cancelAnimationFrame(frame)
    host.replaceChildren()
    host.classList.remove("cs-scroll")
  }}
}
