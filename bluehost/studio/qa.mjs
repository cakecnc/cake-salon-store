const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import fs from 'node:fs';import assert from 'node:assert/strict';
const b=await chromium.launch({downloadsPath:process.cwd()+'/tests',headless:true}),p=await b.newPage({viewport:{width:1440,height:940}});
p.setDefaultTimeout(4000);const errors=[];
p.on('pageerror',e=>{console.log('err',e.message,e.stack.slice(0,120));errors.push(e.message)});
p.on('dialog',d=>d.accept());
let post,submits=0;
await p.route('**/*',async r=>{let u=new URL(r.request().url()),f='tests/'+u.pathname.split('/').pop();
if(u.pathname==='/designer')return r.fulfill({body:fs.readFileSync('release/free.html','utf8').replaceAll('%%EMAIL%%','test@example.test').replaceAll('%%CHECKED%%',''),contentType:'text/html'});
if(u.pathname==='/studio-event'&&r.request().headers()['x-cake-action']==='submit'){post=r.request().postDataJSON();submits++;return r.fulfill({json:{id:'CS-TEST-001'}})}
if(f.endsWith('.js')&&fs.existsSync(f))return r.fulfill({path:f,contentType:'text/javascript'});
return r.fulfill({json:{}})});
const click=async s=>p.locator(s).first().evaluate(t=>t.click()),wait=async(ms=170)=>p.waitForTimeout(ms);
const data=()=>p.evaluate(()=>{const a=window.cncEditorAdapter;return [a.state.template,a.state.layers.length,a.getTemplateCells().map(c=>[c.x,c.y,c.width,c.height]),a.state.zoom,a.state.rotation,document.querySelector('#cakeStatus').innerText]});
const pixels=()=>p.evaluate(()=>document.querySelector('#designCanvas').toDataURL());
try{
await p.goto('https://test.invalid/designer');await wait(400);await click('#designerTutorialSkip');await wait();
const files=await p.evaluate(()=>['#0b6','purple','pink'].map(color=>{const c=document.createElement('canvas');c.width=600;c.height=400;const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,600,400);x.fillStyle='white';x.fillRect(100,70,320,140);return c.toDataURL().split(',')[1]}));
await p.setInputFiles('#imageInput',files.map((f,i)=>({name:'QA'+i+'.png',mimeType:'image/png',buffer:Buffer.from(f,'base64')})));await wait(520);
console.log('loaded',await data());
for(let [attr,n] of [['data-circle-diameter="130"',1],['data-circle-diameter="35"',35],['data-circle-diameter="55"',12],['data-template="strip"',3],['data-template="mix"',4]]){
 await click('button['+attr+']');await wait();const d=await data();console.log(attr,d[2].length,d[2].slice(0,1));assert.equal(d[2].length,n);
 if(n!==3&&n!==4)continue;
 await click('#fillButton');await p.locator('#zoomInput').evaluate(t=>{t.value=121;t.dispatchEvent(new Event('input'))});await wait(510);
 await p.screenshot({path:'tests/'+d[0]+'.png'});
 const png=p.waitForEvent('download');await click('#downloadButton');await (await png).saveAs('tests/CakeSalonQA1216-'+d[0]+'.png');
 const before=await pixels();const file='tests/CakeSalonQA1216-'+d[0]+'.cake';const download=p.waitForEvent('download');await click('#saveCake');await (await download).saveAs(file);
 await click('[data-template="single"]');await wait();await p.setInputFiles('#cakeFile',file);await wait(430);console.log('restored',await data());assert.ok(await pixels()===before);
}
await click('#submitCake');await wait();await p.fill('[name=recipient]','검증용');await p.check('[name=consent]');await click('#cakeGo');await p.getByText(/접수 완료 · CS-TEST-001/).waitFor({timeout:8000});assert.equal(submits,1);assert.ok(post.project.s.layers.length===3);fs.writeFileSync('tests/request.json',JSON.stringify(post));await click('#cakeClose');await p.reload();await wait(600);await click('#resumeCake');await wait(400);assert.equal((await data())[1],3);assert.equal((await data())[0],'mix');await p.setInputFiles('#cakeFile',{name:'bad.cake',mimeType:'application/json',buffer:Buffer.from('{}')});await wait();assert.equal((await data())[1],3);assert.equal(submits,1);
for(const width of [390,320,1280]){await p.setViewportSize({width,height:830});await wait();console.log(width,await p.evaluate(()=>document.documentElement.scrollWidth));await p.screenshot({path:'tests/free-'+width+'.png'})}
assert.deepEqual(errors,[]);console.log('PASS');
}finally{await b.close()}
