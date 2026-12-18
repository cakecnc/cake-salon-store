const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {validateProject} from './tests/pro-core-20261112j1.mjs';
const req=JSON.parse(fs.readFileSync('tests/request.json')),input={project:req.project,png:req.png},body=JSON.stringify(input);
const html=fs.readFileSync('release/report.php','utf8').split('<?php if(!$ai):?>').find(s=>s.includes('id="cakeInbox"')).split('<?php endif?>')[0].replaceAll(/<\?=.*?\?>/g,"'test'");
const errors=[];let received=0,gets=0;
const browser=await chromium.launch({headless:true});try{
const p=await browser.newPage();p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});p.setDefaultTimeout(3800);
await p.route('**/*',r=>{
 const act=r.request().headers()['x-cake-action'];
 if(!act)return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8">'+html});
 if(act==='list')return r.fulfill({json:{rows:[{id:'CS-1234567890ABCDEF',date:'2026-12-16 00:00',status:'new',received,meta:{...req.fields,spec:req.project.spec,email:'example@test.invalid',memo:'테스트 <b>원본</b>'}}],saved:1}});
 if(act==='get'){gets++;return r.fulfill({contentType:'application/json',body,headers:{'X-Cake-Hash':createHash('sha256').update(body).digest('hex')}})}
 if(act==='received')received++;
 return r.fulfill({json:{ok:true}})
});
await p.addInitScript(()=>{window.out={};const d={name:'CakeSalon',getDirectoryHandle:async()=>d,getFileHandle:async(n,o)=>{if(!o&&!window.out[n])throw new DOMException('', 'NotFoundError');return {getFile:async()=>window.out[n],createWritable:async()=>({write:async v=>window.out[n]=v,close:async()=>{}})}}};window.showDirectoryPicker=async()=>d});
await p.goto('https://test.invalid/studio-report#orders');await p.click('#folderCake');await p.waitForTimeout(950);
console.log(await p.locator('#queueMsg').innerText());assert.equal(received,1);assert.equal(gets,1);await p.click('#refreshCake');await p.waitForTimeout(250);assert.equal(received,1);assert.equal(await p.locator('#cakeRows b').count(),0);
const a=await p.evaluate(async()=>Promise.all(Object.entries(window.out).map(async([k,v])=>[k,await new Promise(ok=>{let r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.readAsDataURL(v)})])));
for(const [k,v] of a){const data=Buffer.from(v,'base64');console.log(k.slice(-9),data.length);if(k.endsWith('Pro.json')){const project=validateProject(JSON.parse(data));assert.equal(project.options.jigId,'circle-130-strip-mix');assert.equal(project.cells.length,4);
 const angles=req.project.s.layers.map(l=>l.rotation);
 assert.deepEqual(req.project.s.stripTurns,[0,90,0,0]);
 assert.deepEqual(project.imageTransforms.map(t=>t.imageRotation),project.imageSlots.map((slot,i)=>(angles[slot]+(i===1?90:0)+360)%360))}
 if(k.endsWith('.pdf'))fs.writeFileSync('tests/receipt.pdf',data);if(k.endsWith('.cake'))assert.deepEqual(JSON.parse(data),req.project);if(k.endsWith('출력용.png'))assert.ok(data.equals(fs.readFileSync('tests/CakeSalonQA1216-mix.png')))}
assert.equal(a.length,5);
await p.evaluate(()=>{
 window.print=()=>{
  const img=document.querySelector('#cakePrintPage');
  window.printResult=[img.naturalWidth,img.naturalHeight,img.getAttribute('src').startsWith('blob:')];
  // Keep a test copy to inspect Chrome's paged output after print() returns.
  const clone=img.cloneNode();clone.src=window.testOriginal;document.body.append(clone);
 };
},null);
await p.evaluate(data=>{window.testOriginal=data},req.png);
await p.click('#cakeRows .printCake');
await p.waitForFunction(()=>window.printResult);
assert.deepEqual(await p.evaluate(()=>window.printResult),[2480,3508,true]);
assert.equal(await p.locator('#cakePrintPage').count(),1);
await p.locator('#cakePrintPage').evaluate(img=>img.decode());
const printed=await p.pdf({preferCSSPageSize:true,printBackground:true,path:'tests/print-a4.pdf'});
assert.equal((printed.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1);
await p.locator('#cakePrintPage').evaluate(e=>e.remove());
assert.equal(received,1);
await p.click('#cakeRows button:text-is("미리보기 · 파일")');
await p.waitForSelector('#cakeRows img');
assert.equal(await p.locator('#cakeRows .printCake').count(),1);
assert.equal(await p.getByText('출력용.png',{exact:true}).count(),1);
assert.deepEqual(errors,[]);console.log('PASS print A4 original, receipt files and manual state');
}finally{await browser.close()}
