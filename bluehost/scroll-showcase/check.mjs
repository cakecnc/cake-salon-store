import { strict as assert } from 'node:assert'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
const { chromium }=await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const manifest=JSON.parse(fs.readFileSync('manifest.json'))
const mode=process.argv[2]
assert(['preview','live'].includes(mode))
const preview=mode==='preview'
const b=await chromium.launch({headless:true})
const hosts=['cakesalon.kr','www.cakesalon.kr','edibleicingsheet.com','www.edibleicingsheet.com']
const hash=s=>createHash('sha256').update(s).digest('hex')
const cases=preview?[[0,1440,900],[0,390,844],[0,320,568],[0,768,1024],[0,375,812,'reduce'],[0,1280,800,'failure']]:
  [[0,1440,900],[1,390,844],[2,1280,800],[3,390,844]]
async function run([host,width,height,kind='standard']){
 const domain=hosts[host], root='https://'+domain+'/'
 const page=await b.newPage({viewport:{width,height},serviceWorkers:'block',locale:'ko-KR',reducedMotion:kind==='reduce'?'reduce':'no-preference'})
 page.setDefaultTimeout(18000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message.slice(0,240)))
 page.on('console',m=>{if(m.type()==='error'&&/hydration|React error|Uncaught|ResizeObserver/.test(m.text()))errors.push(m.text().slice(0,240))})
 let chunk=false,loader=false
 page.on('response',r=>{
   if(r.url()===root+manifest.new_chunk&&r.ok())chunk=true
   if(r.url().includes('/_cc_additive_20261202/cake-salon-loader.js')&&r.ok())loader=true
 })
 await page.route('**/*',route=>{
   const url=new URL(route.request().url())
   if(/google-analytics|googletagmanager|doubleclick/.test(url.hostname))return route.abort()
   if(url.origin+'/'===root&&preview){
     const n=url.pathname.slice(1)||'index.html'
     if(kind==='failure'&&n===manifest.assets[0][0].slice(1))return route.abort()
     if(Object.hasOwn(manifest.files,n)){
       const ct=n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript; charset=utf-8':'image/webp'
       return route.fulfill({path:'release/'+n,contentType:ct})
     }
   }
   return route.continue()
 })
 const section=page.locator('#sheet-show')
 const choices=section.locator('.cs-choices button'),steps=section.locator('.cs-steps button')
 const form=page.locator('form#custom-design')
 const selected=async()=>steps.evaluateAll(bs=>bs.findIndex(b=>b.getAttribute('aria-pressed')==='true'))
 const loaded=()=>page.waitForFunction(()=>document.querySelector('#sheet-show canvas')?.style.opacity==='1')
 const fingerprint=async()=>hash(await section.locator('canvas').evaluate(e=>e.toDataURL('image/webp',.56)))
 const scroll=async p=>{
   await section.evaluate((s,p)=>{
     const y=s.getBoundingClientRect().top+scrollY-document.querySelector('header').offsetHeight
     scrollTo({top:y+(s.offsetHeight-s.querySelector('.cs-panel').offsetHeight)*p,behavior:'instant'})
   },p)
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))))
 }
 const report={domain,width,height,kind}
 try{
   const res=await page.goto(root,{waitUntil:'load',timeout:48000})
   assert.equal(res.status(),200)
   assert.equal(hash(await res.body()),manifest.files['index.html'].after)
   await section.locator('canvas').waitFor()
   await page.waitForFunction(()=>!!document.querySelector('next-route-announcer'))
   assert(chunk&&loader,'missing page chunk or hero loader')
   assert(await page.locator('#top img').evaluateAll(ims=>ims.some(i=>i.complete&&i.naturalWidth>0&&i.getBoundingClientRect().width>110)))
   assert.equal(await choices.count(),7)
   assert.equal(await steps.count(),3)
   assert.equal(await page.locator('#print a[href*="/products/568462601"]').count(),2)
   assert(await page.locator('#a4 a[href*="/products/237929418"]').count()>0)
   assert.equal(await form.locator('input[type=file]').getAttribute('accept'),'image/*,.pdf')
   for(const n of ['input[type=number]','input[type=date]','button[type=submit]'])assert.equal(await form.locator(n).count(),1)
   report.base=true
   await page.evaluate(()=>document.documentElement.style.scrollBehavior='auto')
   await scroll(0)
   if(kind==='failure'){
     await section.getByText(/이미지를 불러오지/).waitFor()
     assert(await section.locator('.cs-buy').isVisible())
     await choices.nth(1).click()
     await loaded()
     assert.equal(await section.locator('.cs-visual span').innerText(),'')
     report.recovery=true
   }else{
     await loaded()
     const sticky=await section.evaluate(e=>e.classList.contains('cs-scroll'))
     assert.equal(sticky,kind!=='reduce'&&height>660)
     report.sticky=sticky
     const play=section.locator('.cs-play')
     const running=()=>play.evaluate(el=>el.classList.contains('is-playing'))
     const waitItem=i=>page.waitForFunction(i=>document.querySelectorAll('#sheet-show .cs-choices button')[i].getAttribute('aria-pressed')==='true',i)
     assert.equal(await running(),kind!=='reduce')
     assert.equal(await choices.first().getAttribute('aria-pressed'),'true')
     report.autoStart=await running()
     if(sticky){
       await steps.first().click()
       const frames=[]
       for(const p of [0,.51,1,.51,0]){
         await scroll(p)
         assert.equal(await selected(),p===0?0:p===1?2:1)
         const panel=await section.locator('.cs-panel').boundingBox()
         const header=await page.locator('.site-header').boundingBox()
         assert(Math.abs(panel.y-header.height)<=2,'Panel failed to stay under the header')
         frames.push(await fingerprint())
       }
       assert.equal(new Set(frames).size,3)
       assert.equal(frames[1],frames[3]);assert.equal(frames[0],frames[4])
       report.reverse=true
     }else if(kind!=='reduce')await steps.last().click()
     const waitScene=i=>page.waitForFunction(i=>document.querySelectorAll('#sheet-show .cs-steps button')[i].getAttribute('aria-pressed')==='true',i)
     assert.equal(await running(),false)
     await choices.first().click()
     if(kind==='reduce'){
       assert.equal(await running(),false)
       assert.equal(await selected(),2)
       await play.click()
       report.motionOptIn=true
     }
     assert(await running())
     await waitScene(0)
     const start=Date.now()
     await waitScene(1)
     const moving=await fingerprint()
     await play.click()
     const paused=await fingerprint()
     await page.waitForTimeout(350)
     assert.equal(await fingerprint(),paused)
     assert.equal(await running(),false)
     await play.click()
     assert(await running())
     assert.equal(await selected(),1)
     await waitScene(2)
     assert.notEqual(await fingerprint(),moving)
     await waitItem(1)
     assert.equal(await selected(),0)
     const loopMs=Date.now()-start
     assert(loopMs>=11000 && loopMs<16500,'Unexpected cycle including pause: '+loopMs)
     assert(await running())
     assert.equal(await choices.nth(1).getAttribute('aria-pressed'),'true')
     report.cycleIncludingPauseMs=loopMs
     await choices.last().click()
     await loaded()
     if(kind==='reduce')await play.click()
     await waitItem(0)
     assert(await running())
     assert.equal(await selected(),0)
     report.wrap=true
     await choices.nth(2).click()
     await choices.nth(1).click()
     await loaded()
     assert.equal(await running(),kind!=='reduce')
     assert.equal(await choices.nth(1).getAttribute('aria-pressed'),'true')
     await steps.last().click()
     assert.equal(await running(),false)
     report.autoplay=true
     const formProduct=form.locator('input').nth(2),formSize=form.locator('input').nth(3)
     const names=['쿠키','마카롱','케이크','커피','칵테일','캔디','솜사탕']
     const sizes=['55 mm','35 mm','Ø130 mm + 195×50 mm × 2 + 130×50 mm × 1','','','','']
     const urls=['13890525721','13890508544','13890506238']
     const purposes=[3,3,2,4,4,3,5]
     const allFrames=new Set()
     for(let i=0;i<7;i++){
       assert.equal(await choices.nth(i).innerText(),names[i])
       await choices.nth(i).click()
       await loaded()
       assert.equal(await running(),kind!=='reduce')
       const link=section.locator('.cs-buy')
       assert.equal(await link.isVisible(),i<3)
       if(i<3)assert.equal(await link.getAttribute('href'),'https://smartstore.naver.com/cake/products/'+urls[i])
       else assert.equal(await page.locator(await section.locator('.cs-more').getAttribute('href')).count(),1)
       for(let j=0;j<3;j++){
         await steps.nth(j).click()
         assert.equal(await running(),false)
         assert.equal(await selected(),j)
         allFrames.add(await fingerprint())
       }
       await page.screenshot({path:[mode,host,width,i].join('-')+'.jpg',quality:90})
       assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
       if(sticky)assert(await section.evaluate(e=>{
         const rect=e.querySelector('.cs-actions').getBoundingClientRect()
         const bottom=document.querySelector('.mobile-cta')?.getBoundingClientRect()
         return rect.top>=0&&rect.bottom<=(bottom?.height?bottom.top:innerHeight)+1
       }),'CTA clipped')
       await section.locator('.cs-ask').click()
       await page.waitForFunction(()=>location.hash==='#custom-design')
       assert.equal(await formProduct.inputValue(),names[i])
       assert.equal(await formSize.inputValue(),sizes[i])
       assert.equal(await form.locator('.purpose-grid button').nth(purposes[i]).getAttribute('aria-pressed'),'true')
       assert.match(await form.locator('textarea').inputValue(),new RegExp(names[i]))
       await scroll(.5)
     }
     assert.equal(allFrames.size,21)
     report.scenes=allFrames.size
     report.inquiries=7
     if(preview){
       await formProduct.fill('보존 확인')
       await formSize.fill('60 mm')
       await form.locator('textarea').fill('입력한 요청')
       await scroll(.5)
       await choices.first().click()
       await section.locator('.cs-ask').click()
       assert.equal(await formProduct.inputValue(),'보존 확인')
       assert.equal(await formSize.inputValue(),'60 mm')
       assert.match(await form.locator('textarea').inputValue(),/^입력한 요청/)
       report.preserved=true
     }
     const select=page.locator('.site-header select[aria-label="Language"]').first()
     for(const [lang,txt] of [['en','Cookies'],['ja','クッキー'],['zh','曲奇'],['ko','쿠키']]){
       await select.selectOption(lang)
       await choices.first().filter({hasText:txt}).waitFor()
       assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
     }
     report.languages=4
     await page.locator('#print a[href="#custom-design"]').click()
     await page.waitForFunction(()=>location.hash==='#custom-design')
   }
   assert.deepEqual(errors,[])
   report.errors=errors
   report.index=manifest.files['index.html'].after
   console.log('PASS',domain,width,kind)
   return report
 }catch(e){
   console.error('FAIL',domain,width,kind,e.message,errors)
   await page.screenshot({path:'failed-'+mode+host+'-'+width+'.jpg'}).catch(()=>{})
   throw e
 }finally{await page.close()}
}
try{
 const reports=await Promise.allSettled(cases.map(run))
 for(const r of reports)if(r.status==='rejected')throw r.reason
 fs.writeFileSync(mode+'-qa.json',JSON.stringify(reports.map(r=>r.value),null,2)+'\n')
}finally{await b.close()}
