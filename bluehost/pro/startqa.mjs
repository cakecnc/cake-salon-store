// Run from the private build directory. Only synthetic artwork, network blocked.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
const b=await chromium.launch(),p=await b.newPage(),errors=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('dialog',d=>d.accept());
p.setDefaultTimeout(9500);
await p.route('**/*',r=>{
 const u=new URL(r.request().url()),f='assets/'+path.basename(u.pathname);
 if(u.hostname!=='test.invalid'||!fs.existsSync(f))return r.abort();
 return r.fulfill({path:f,contentType:f.endsWith('.html')?'text/html;charset=utf-8':f.endsWith('.css')?'text/css':'text/javascript'});
});
const click=s=>p.locator(s).click();
async function download(s){
 const [dl]=await Promise.all([p.waitForEvent('download'),click(s)]);
 return fs.readFileSync(await dl.path());
}
try{
 await p.goto('https://test.invalid/index.html');
 for(const w of [390,1366]){
  await p.setViewportSize({width:w,height:850});
  await p.locator('#proStart').waitFor();
  await p.locator('#proStart').screenshot({path:'qa/start-'+w+'.png'});
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 await click('[data-paper=A3]');
 assert.equal(await p.inputValue('#paper'),'A3');
 assert.equal(await p.locator('[data-format=round-35-a4]').count(),0);
 await click('[data-format=rectangle]');
 const imgs=await p.evaluate(()=>Array.from({length:21},(_,i)=>{
   const c=document.createElement('canvas');c.width=1350;c.height=1200;
   const g=c.getContext('2d');g.fillStyle='hsl('+i*15+',70%,50%)';g.fillRect(0,0,c.width,c.height);
   return c.toDataURL().split(',')[1];
 }));
 await p.setInputFiles('#image',imgs.map((s,i)=>({name:i+'.png',mimeType:'image/png',buffer:Buffer.from(s,'base64')})));
 await p.waitForFunction(()=>!document.querySelector('#image').files.length);
 assert.equal(await p.locator('#cellImage option').count(),22);
 await p.selectOption('#cellImage','20');
 await click('[data-review]');
 await p.locator('dialog[open] img').waitFor();
 const png=await download('[data-output]');
 assert.equal(png.readUInt32BE(16),3508);assert.equal(png.readUInt32BE(20),4961);
 assert.equal(png.readUInt32BE(png.indexOf('pHYs')+4),11811);
 const raw=await download('#saveProject'),project=JSON.parse(raw);
 assert.equal(project.images.length,21);assert.equal(project.imageSlots[0],20);
 await p.reload();await p.setInputFiles('#projectFile',{name:'review.json',mimeType:'application/json',buffer:raw});
 await p.waitForFunction(()=>!document.querySelector('#projectFile').files.length);
 assert.equal(await p.inputValue('#cellImage'),'20');
 assert.equal(await p.inputValue('#paper'),'A3');
 assert(png.equals(await download('#export')));
 await p.reload();await p.setViewportSize({width:390,height:842});
 await click('[data-format=round-55-a4]');assert.equal(await p.inputValue('#workspaceFill'),'color');
 await click('[data-paper=A3]');assert.equal(await p.inputValue('#paper'),'A3');
 await click('[data-format=roundrect]');assert.equal(await p.inputValue('#paper'),'A3');
 assert.deepEqual(errors,[]);console.log('PASS A3 3508x4961 300dpi, 21 images 34MP, save, restore, matching re-export and mobile switch');
} catch(e){console.log(errors,await p.locator('#status,#guideInfo').allTextContents());throw e}
finally{await b.close()}
