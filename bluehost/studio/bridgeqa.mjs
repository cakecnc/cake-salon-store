import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const privateMode=Boolean(process.env.ORDER_LIST);
const mode=process.env.LAYOUT||'55';
const pair=mode==='pair', round=mode==='160', inset=mode==='inset';
const synthetic={id:'1000000000000001',order:'2000000000000001',shop:'cake',recipient:'검증용',orderer:'',status:'발송대기',spec:'55',qty:1,part:1};
const batch=privateMode?JSON.parse(fs.readFileSync(process.env.ORDER_LIST)):
 [{...synthetic,qty:6},{...synthetic,id:'1000000000000002',spec:'A4'},{...synthetic,id:'1000000000000003',spec:'A4',qty:2},{...synthetic,id:'1000000000000004'}];
assert.equal(batch.length,4);
const html=fs.readFileSync('release/report.php','utf8').split('<?php if(!$ai):?>').find(s=>s.includes('id="cakeInbox"')).split('<?php endif?>')[0].replaceAll(/<\?=.*?\?>/g,"'test'");
const errors=[],browser=await chromium.launch();
try{
 const ctx=await browser.newContext({viewport:{width:1280,height:900}});
 const page=await ctx.newPage(),task='b'.repeat(64);
 ctx.setDefaultTimeout(7500);
 const report='https://test.invalid/studio-report#orders';
 let draft,proof,approvals=0,history=[],blocked=0;
 ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.name)));
 page.on('pageerror',e=>errors.push(e.name));
 await ctx.route('**/*',async route=>{
  const request=route.request(),u=new URL(request.url());
  if(u.hostname!=='test.invalid')return route.abort();
  if(u.pathname==='/studio-report')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8">'+html});
  if(u.pathname==='/designer')return route.fulfill({contentType:'text/html',body:fs.readFileSync('release/free.html','utf8').replaceAll('%%EMAIL%%','test@example.test').replaceAll('%%CHECKED%%','')});
  if(u.pathname.endsWith('.js')&&fs.existsSync('tests/'+path.basename(u.pathname)))return route.fulfill({path:'tests/'+path.basename(u.pathname),contentType:'text/javascript'});
  const act=request.headers()['x-cake-action'],json=obj=>route.fulfill({json:obj});
  if(act==='list')return json({rows:[],saved:0});
  if(act==='deskList')return json({rows:history});
  if(act==='deskStage'){
   draft=request.postDataJSON();
   history=[{task,rev:1,state:'draft',info:{order:draft.order,memo:draft.memo,sources:draft.sources}}];
   return json({task,rev:1});
  }
  if(act==='deskRead')return json({...history[0],project:draft.project,...proof});
  if(act==='deskProof'){
   proof=request.postDataJSON();history[0].state='proof';history[0].info.proof='fixture';history[0].rev=2;
   return json({rev:2});
  }
  if(act==='deskApprove'&&!privateMode){
   approvals++;history[0].state='accepted';history[0].cs='CS-1234567890ABCDEF';
   return json({id:history[0].cs});
  }
  if(act){blocked++;return route.abort()}
  return json({});
 });
 await page.goto(report);
 await page.click('#deskPanel summary');
 const upload=(items)=>page.setInputFiles('#deskFile',{name:'orders.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(items))});
 for(const invalid of [[synthetic,synthetic],[{...synthetic,shop:'other'}],[{...synthetic,status:'취소'}]]){
  await upload(invalid);await page.waitForFunction(()=>document.querySelector('#deskNotice').textContent.includes('중복'));
  assert.equal(await page.locator('#deskQueue button').count(),0);
 }
 await upload(batch);await page.waitForFunction(()=>document.querySelectorAll('#deskQueue button').length===4);
 if(process.env.DRAFT_LIBRARY){
  await page.setInputFiles('#deskLibrary',process.env.DRAFT_LIBRARY);
  await page.waitForFunction(()=>document.querySelector('#deskLib').textContent.includes('412'));
 }
 await page.fill('#dQuery','프린터');assert.match(await page.innerText('#dSuggest'),/담당자/);
 const queue=page.locator('#deskQueue button');
 for(const [i,q] of [72,1,2,12].entries()){
  await queue.nth(i).click();
  assert.ok((await page.innerText('#deskSummary')).endsWith('= '+q+'칸'));
  assert.ok((await page.inputValue('#dRecipient'))===batch[i].recipient);
  assert.ok((await page.inputValue('#dId'))===batch[i].id);
  assert.equal(await page.locator('#dAssets img').count(),0);
  await page.click('#dStage');assert.ok(!draft);
 }
 await page.setViewportSize({width:390,height:860});
 assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
 const pic=i=>({name:'logo.png',mimeType:'image/png',buffer:Buffer.from(JSON.parse(fs.readFileSync('tests/request.json')).project.s.layers[i].data.split(',')[1],'base64')});
 if(pair||round||inset){
  await queue.nth(pair?1:round?2:0).click();
  if(round)await page.selectOption('#dSpec','160');
  if(inset){await page.fill('#dSheets','3');await page.fill('#dPart',process.env.PART||'1')}
  await page.selectOption('#dVia',pair?'다음메일':'톡톡');
  await page.fill('#dMid','fixture-1');await page.fill('#dSender','fixture');
 }
 const file=privateMode?process.env.MATCHED_FILE:pic(0);
 const fileSha=createHash('sha256').update(privateMode?fs.readFileSync(file):file.buffer).digest('hex');
 if(privateMode)assert.ok(fileSha===process.env.MATCHED_SHA);
 if(mode==='55'){await page.selectOption('#dVia','직접 전달');await page.fill('#dMid','fixture-1')}
 await page.setInputFiles('#dFiles',file);await page.locator('#dAssets img').first().waitFor();
 if(pair){
  const second=privateMode?process.env.MATCHED_SECOND:{...pic(1),name:'another.png'};
  await page.setInputFiles('#dFiles',second);await page.locator('#dAssets img').nth(1).waitFor();
  await page.fill('#dMemo','한 장에 두 도안 · 비율 유지');
  await page.fill('#dShort','70');
 }
 if(inset)await page.check('#dInset');
 if(!privateMode&&mode==='55'){
  await page.selectOption('#dVia','다음메일');await page.fill('#dSender','다른 발신자');await page.fill('#dMid','fixture-2');
  await page.setInputFiles('#dFiles',file);await page.waitForFunction(()=>document.querySelector('#dAssets').textContent.includes('다음메일'));
  assert.equal(await page.locator('#dAssets img').count(),1);
  await page.setInputFiles('#dFiles',pic(1));await page.locator('#dAssets img').nth(1).waitFor();
  await page.check('#dRights');await page.check('#dMatch');await page.click('#dStage');
  assert.match(await page.innerText('#deskNotice'),/같은 이름/);assert.ok(!draft);
  await page.locator('#dAssets button').last().click();
 }
 // These checks run only against the simulated in-memory transport. Never submit a customer form.
 await page.check('#dRights');await page.check('#dMatch');await page.click('#dStage');
 await page.locator('#dProof a').waitFor();assert.ok(draft.order.id===batch[pair?1:round?2:inset?0:3].id);
 assert.equal(draft.sources.length,pair||(!privateMode&&mode==='55')?2:1);
 assert.ok(draft.sources[0].sha===fileSha);
 const via=pair?'다음메일':round||inset?'톡톡':'직접 전달';
 assert.equal(draft.sources[0].via,via);
 if(pair)assert.ok(draft.sources.every(x=>x.via===via&&x.sender==='fixture'));
 if(inset||round)assert.ok(draft.order.sheets===(inset?3:2));
 if(pair&&privateMode)assert.ok(draft.sources[1].sha===process.env.SECOND_SHA);
 const url=await page.getAttribute('#dProof a','href');
 const edit=await ctx.newPage();await edit.goto('https://test.invalid'+url);
 await edit.waitForFunction(()=>document.querySelector('#deskSave')?.disabled===false);
 await edit.evaluate(()=>document.querySelector('#deskSave').click());
 await edit.waitForFunction(()=>document.querySelector('#deskSave').parentNode.innerText.includes('저장 완료'));
 assert.equal(proof.project.s.circleDiameterMm,round?160:55);
 assert.ok(proof.project.recipient===batch[pair?1:round?2:inset?0:3].recipient);
 const raw=Buffer.from(proof.png.split(',')[1],'base64');
 assert.equal(raw.subarray(37,41).toString(),'pHYs');assert.equal(raw.readUInt32BE(41),11811);assert.equal(raw.readUInt32BE(45),11811);
 assert.equal(raw.readUInt32BE(16),2480);assert.equal(raw.readUInt32BE(20),3508);
 assert.ok((proof.project.orderer||'')===draft.order.orderer);
 const s=proof.project.s;
 if(pair){
  assert.equal(s.template,'single');assert.equal(s.layers.length,2);assert.equal(s.layers[1].offsetYmm-s.layers[0].offsetYmm,108);
  if(privateMode)assert.ok(createHash('sha256').update(Buffer.from(s.layers[1].data.split(',')[1],'base64')).digest('hex')===process.env.SECOND_SHA);
 }else if(round){
  assert.equal(s.circleLayoutMode,'custom');assert.equal(s.circleCount,1);assert.equal(s.showScaleBar,false);
 }else{
  assert.equal(Object.keys(s.circleAssignments).length,12);
  if(inset)assert.ok(s.layers[0].zoom<=.9&&draft.order.sheets===3)
 }
 if(privateMode&&process.env.LOCAL_PROOF){
  const save=(ext,data)=>fs.writeFileSync(process.env.LOCAL_PROOF+ext,data,{flag:'wx',mode:0o600});
  save('-free.cake',JSON.stringify(proof.project));save('-A4.png',raw);
  save('-proof.png',Buffer.from(proof.project.preview.split(',')[1],'base64'));
 }
 assert.ok(createHash('sha256').update(Buffer.from(proof.project.s.layers[0].data.split(',')[1],'base64')).digest('hex')===fileSha);
 await page.click('#dRefresh');await page.getByText(/검수 대기/).click();await page.locator('#dProof img').waitFor();
 if(!privateMode){
  assert.equal(await page.inputValue('#dStatus'),'미확인');
  await page.selectOption('#dStatus','발송대기');
  await page.click('#dProof button:last-child');assert.equal(approvals,0);
  await page.check('#dProof input');await page.click('#dProof button:last-child');assert.equal(approvals,1);
  await queue.first().click();assert.equal(await page.locator('#dAssets img').count(),0);
 }else assert.equal(approvals,0);
 assert.equal(blocked,0);assert.deepEqual(errors,[]);
 console.log('Isolated browser OK',privateMode?'private':'synthetic','4 rows 72/1/2/12, source SHA, recipient, portrait A4, verified layout',mode,'approvals',approvals);
}finally{await browser.close()}
