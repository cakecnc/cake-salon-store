import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {pathToFileURL} from 'node:url';

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_ENTRY));
const folder=path.resolve('qa');
const server=http.createServer((req,res)=>{
  const name=path.basename(req.url.split('?')[0]);
  if(!/^[.\w-]+\.(m?js|html|css)$/.test(name)||!fs.existsSync('assets/'+name)){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',name.endsWith('.html')?'text/html;charset=utf-8':name.endsWith('.css')?'text/css':'text/javascript');
  res.end(fs.readFileSync('assets/'+name));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const b=await chromium.launch({headless:true,downloadsPath:folder});
const p=await b.newPage({viewport:{width:1440,height:900}}),errors=[];
p.on('pageerror',e=>{console.log('error',e.message,e.stack?.slice(0,220));errors.push(e.message)});
p.on('dialog',d=>d.accept());
p.setDefaultTimeout(6000);
const base='http://127.0.0.1:'+server.address().port;
const read=id=>p.inputValue('#'+id);
const pick=i=>p.selectOption('#textTarget',String(i));
const text=t=>p.fill('#text',t);
async function download(button,name){
  const [file]=await Promise.all([p.waitForEvent('download'),p.click('#'+button)]);
  const out=path.join(folder,'CakeProQA20261216-'+name);
  await file.saveAs(out);return fs.readFileSync(out);
}
async function load(project){
  await p.setInputFiles('#projectFile',{name:'CakeProQA20261216-old.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
  await p.waitForFunction(()=>document.getElementById('projectFile').files.length===0);
}
async function colors(png){
 return p.evaluate(async data=>{
  const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();
  const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
  const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
  const counts=[[73,73],[177,73],[105,178],[105,228]].map(([x,y])=>{
    let reds=0,blues=0;const pixels=ctx.getImageData(Math.round(x*300/25.4)-175,Math.round(y*300/25.4)-175,350,350).data;
    for(let i=0;i<pixels.length;i+=4){if(pixels[i]>140&&pixels[i+1]<70&&pixels[i+2]<70)reds++;if(pixels[i+2]>140&&pixels[i]<70&&pixels[i+1]<70)blues++;}
    return [reds,blues];
  });
  return {width:image.width,height:image.height,counts};
 },png.toString('base64'));
}
try{
 await p.goto(base+'/index.html');await p.selectOption('#jigSelect','circle-130-strip-mix');
 const fixture=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=300;c.height=300;const ctx=c.getContext('2d');ctx.fillStyle='#eeeeee';ctx.fillRect(0,0,300,300);return c.toDataURL().split(',')[1]});
 await p.setInputFiles('#image',{name:'CakeProQA20261216-bg.png',mimeType:'image/png',buffer:Buffer.from(fixture,'base64')});
 await p.waitForFunction(()=>document.getElementById('imageSummary').textContent.includes('1장'));
 assert.match(await p.locator('#textTarget option').last().innerText(),/긴 띠 2/);
 await p.locator('#textY').evaluate(el=>{el.value=50;el.dispatchEvent(new Event('input'))});
 await text('공통');await p.fill('#textColor','#ff0000');await p.click('#copyTextAll');
 await pick(1);await text('');await p.locator('#text').focus();await p.keyboard.insertText('개별');await p.keyboard.insertText('입력');
 await p.fill('#textColor','#0000ff');
 await p.locator('#imageZoom').evaluate(el=>{el.value=105;el.dispatchEvent(new Event('input'))});
 await p.selectOption('#imageSlot','2');assert.equal(await read('text'),'공통');await text('');
 await pick(3);await text('넷');await pick(1);assert.equal(await read('text'),'개별입력');assert.equal(await read('textColor'),'#0000ff');
 const project=JSON.parse(await download('saveProject','unique.json'));
 assert.equal(project.version,7);assert.deepEqual(project.textSlots.map(t=>t.text),['공통','개별입력','','넷']);
 await p.click('#copyTextAll');await pick(0);assert.equal(await read('text'),'개별입력');
 await p.click('#undo');await p.waitForFunction(()=>document.querySelector('#text').value==='공통');
 await p.click('#redo');await p.waitForFunction(()=>document.querySelector('#text').value==='개별입력');
 await load(project);await pick(2);assert.equal(await read('text'),'');await pick(1);assert.equal(await read('text'),'개별입력');
 const png=await download('export','proof.png'), result=await colors(png);
 console.log('png',JSON.stringify(result));
 assert.equal(result.width,2480);assert.equal(result.height,3508);
 const i=png.indexOf('pHYs');assert(i>0);assert.equal(png.readUInt32BE(i+4),11811);
 const [a,b,c,d]=result.counts;
 assert(a[0]>100&&a[1]===0&&b[1]>100&&b[0]===0&&c[0]===0&&c[1]===0&&d[0]>100&&d[1]===0);
 await p.fill('#batchNames','A\nB\nC\nD');await p.click('#applyBatch');
 const batch=JSON.parse(await download('saveProject','batch.json'));
 assert.deepEqual(batch.production.batchNames,['A','B','C','D']);assert.deepEqual(batch.textSlots,project.textSlots);
 const old={...project,version:6,design:{...project.design,text:'기존'}};
 delete old.textSlots;await load(old);for(let j=0;j<4;j++){await pick(j);assert.equal(await read('text'),'기존');}
 const upgraded=JSON.parse(await download('saveProject','v6-import.json'));
 assert.deepEqual(upgraded.imageTransforms,project.imageTransforms);
 assert.deepEqual(upgraded.images,project.images);
 await load({...project,textSlots:[]});assert.equal(await read('text'),'기존');
 await load({...project,images:[],imageSlots:[null,null,null,null]});
 const clean=await download('export','blank.png');
 const blank=await p.evaluate(async data=>{
   const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
   const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
   const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
   const region=ctx.getImageData(200,1940,2000,380).data;
   const colors=new Set();for(let j=0;j<region.length;j+=4)colors.add(region[j]*65536+region[j+1]*256+region[j+2]);
   return colors.size;
 },clean.toString('base64'));
 assert.equal(blank,1);
 await p.setViewportSize({width:390,height:844});assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
 await p.locator('.typography-section').screenshot({path:path.join(folder,'mobile.png')});
 const size=await p.evaluate(()=>['.typography-section','#textTarget','#text','#copyTextAll'].map(sel=>{
  const el=document.querySelector(sel);return {name:sel,width:el.clientWidth,wrapped:el.scrollWidth>el.clientWidth};
 }));
 console.log('mobile',JSON.stringify(size));assert(size.every(el=>el.width>=270&&!el.wrapped));
 assert.deepEqual(errors,[]);console.log('PASS 4 slots, Korean, photo zoom, clear, copy all, history, save/reopen, v6, batch, invalid input, mobile');
} catch(e){console.error('status',await p.locator('#status').textContent().catch(()=>'missing'));throw e;}
finally{await b.close();server.close();}
