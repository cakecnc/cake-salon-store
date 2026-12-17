// Synthetic artwork only. Uses the same loopback server as Pro QA.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_ENTRY));
const server=http.createServer((req,res)=>{
  const name=path.basename(req.url.split('?')[0]);
  if(!/^[.\w-]+\.(m?js|html|css)$/.test(name)||!fs.existsSync('assets/'+name)){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',name.endsWith('.html')?'text/html;charset=utf-8':name.endsWith('.css')?'text/css':'text/javascript');
  res.end(fs.readFileSync('assets/'+name));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/index.html';
fs.mkdirSync('qa',{recursive:true});
const browser=await chromium.launch({headless:true,downloadsPath:path.resolve('qa')});
const errors=[];
try{
 for(const [width,height] of [[1366,768],[1440,900],[390,844],[320,640],[844,390],[768,1024]]){
  const touch=width<1000;
  const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch});
  p.setDefaultTimeout(5000);
  p.on('dialog',d=>d.accept());p.on('pageerror',e=>errors.push(e.message));
  const hit=sel=>touch?p.tap(sel):p.click(sel);
  const pick=i=>p.selectOption('#textTarget',String(i));
  async function download(button){
    const [download]=await Promise.all([p.waitForEvent('download'),hit('#'+button)]);
    return fs.readFileSync(await download.path());
  }
  const project=async()=>JSON.parse(await download('saveProject'));
  const load=async data=>{
    await p.setInputFiles('#projectFile',{name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
    await p.waitForFunction(()=>!document.querySelector('#projectFile').files.length);
  };
  const upload=async(...files)=>{
    await p.setInputFiles('#image',files);
    await p.waitForFunction(()=>!document.querySelector('#image').files.length);
  };
  await p.goto(url);
  const files=(await p.evaluate(()=>[[800,200],[200,800],[400,400]].map(([w,h])=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d');g.fillStyle='#e00000';g.fillRect(0,0,w,h);
    g.fillStyle='#0000df';g.fillRect(w/2,0,w/2,h);
    return c.toDataURL().split(',')[1];
  }))).map((s,i)=>({name:i+'.png',mimeType:'image/png',buffer:Buffer.from(s,'base64')}));
  await p.selectOption('#jigSelect','circle-130-strip-mix');
  await p.selectOption('#feedOffset','0');
  await upload(files[0],files[0]);
  const pair=await project();
  assert.deepEqual(pair.imageSlots,[0,1,1,1]);
  assert.deepEqual(pair.imageTransforms.map(t=>t.imageRotation),[0,90,0,0]);
  if(width===1366||width===390){
    const axis=await p.locator('#preview').evaluate(c=>{
      const g=c.getContext('2d');
      return [[73,73],[177,73],[105,178],[105,228]].map(([x,y])=>
        [[-6,-6],[6,-6],[-6,6],[6,6]].map(([a,b])=>{
          const d=g.getImageData((x+a)*c.width/210,(y+b)*c.height/297,1,1).data;
          return d[0]>170&&d[2]<50?'R':d[2]>170&&d[0]<50?'B':'?';
        }).join(''));
    });
    assert.deepEqual(axis,['RBRB','RRBB','RBRB','RBRB']);
  }
  await upload(files[1]);assert.deepEqual((await project()).imageSlots,[0,1,2,2]);
  await upload(files[2]);const full=await project();
  assert.deepEqual(full.imageSlots,[0,1,2,3]);
  assert.deepEqual(full.imageTransforms.map(t=>t.imageRotation),[0,90,90,0]);
  await pick(1);await p.selectOption('#imageRotation','270');
  const custom=await project();assert.equal(custom.imageTransforms[1].imageRotation,270);
  await load(custom);await pick(1);assert.equal(await p.inputValue('#imageRotation'),'270');
  await hit('#autoFitStrip');assert.equal(await p.inputValue('#imageRotation'),'90');
  await p.selectOption('#stripMode','type');await p.fill('#text','생일 축하해요 2026');
  await hit('#stripAll');
  const letter=await project();assert.equal(letter.version,8);
  assert.deepEqual(letter.photoCaptions.map(Boolean),[false,true,true,true]);
  assert.equal(letter.textSlots[0].text,full.textSlots[0].text);
  assert.deepEqual(letter.imageSlots,full.imageSlots);
  await load(letter);await pick(1);assert.equal(await p.inputValue('#stripMode'),'type');
  assert.equal(await p.inputValue('#text'),'생일 축하해요 2026');
  const size=await p.evaluate(()=>{
    window.scrollTo(0,0);
    const ids=['#preview','#stripMode','#text','#export','#saveProject','#image','#jigSelect'];
    return [document.documentElement.scrollWidth,innerWidth,...ids.map(id=>{
      const t=document.querySelector(id),b=t.getBoundingClientRect();
      return [id,Math.round(b.top),Math.round(b.bottom),Math.round(b.width)];
    })];
  });
  console.log(width,JSON.stringify(size));
  await p.screenshot({path:'qa/strip-'+width+'.png'});
  assert(size[0]<=size[1]);assert(size.slice(2).every(x=>x[3]>0));
  if(!touch)assert(size.slice(2).every(x=>x[1]>=0&&x[2]<=height));
  if(width===1366||width===390){
    const png=await download('export');
    const pos=png.indexOf('pHYs');assert(pos>0);assert.equal(png.readUInt32BE(pos+4),11811);
    const geometry=await p.evaluate(async s=>{
      const a=new Image();a.src='data:image/png;base64,'+s;await a.decode();
      const c=document.createElement('canvas');c.width=a.width;c.height=a.height;
      const g=c.getContext('2d');g.drawImage(a,0,0);const px=n=>Math.round(n*300/25.4);
      const ink=[[152,8,50,130],[7.5,153,195,50],[7.5,203,195,50]].map(box=>{
        const [x,y,w,h]=box.map(px),d=g.getImageData(x,y,w,h).data;
        let left=w,right=0,top=h,bottom=0;
        for(let k=0;k<w*h;k++)if(d[k*4+1]<120){
          left=Math.min(left,k%w);right=Math.max(right,k%w);top=Math.min(top,k/w);bottom=Math.max(bottom,k/w);
        }
        return [right-left,Math.round(bottom-top)];
      });
      return [a.width,a.height,ink,g.getImageData(px(58),px(73),1,1).data[0]];
    },png.toString('base64'));
    console.log('Output',geometry);
    assert.deepEqual(geometry.slice(0,2),[2480,3508]);assert(geometry[3]>160);
    assert(geometry[2].every(([w,h],i)=>w>0&&h>0&&(i===0?h>w*2:w>h*2)));
  }
  if(touch&&height>480){
    await hit('.workspace-nav a[href="#textControls"]');
    await p.waitForFunction(()=>{const b=document.querySelector('#stripMode').getBoundingClientRect();
      return b.top>=document.querySelector('.preview').getBoundingClientRect().bottom&&b.bottom<=innerHeight});
    await p.screenshot({path:'qa/type-'+width+'.png'});
  }
  await p.selectOption('#stripMode','photo');
  assert.equal(await p.inputValue('#text'),full.textSlots[1].text);
  assert.equal(await p.inputValue('#cellImage'),'1');
  await hit('#undo');await p.waitForFunction(()=>document.querySelector('#textTarget').value==='0');
  await pick(1);assert.equal(await p.inputValue('#stripMode'),'type');
  await p.reload();await p.selectOption('#jigSelect','vertical-60x275-3');
  await upload(files[0],files[1],files[2]);
  assert.deepEqual((await project()).imageTransforms.map(t=>t.imageRotation),[90,0,0]);
  await p.selectOption('#stripMode','type');await p.fill('#text','Happy Birthday');
  await hit('#stripAll');assert((await project()).photoCaptions.every(Boolean));
  await p.selectOption('#jigSelect','round-35-a4');assert(await p.isHidden('#stripTools'));
  assert(await p.isHidden('#circleStep'));
  await p.reload();await hit('[data-style=circle]');await hit('[data-delta="5"]');
  await p.waitForFunction(()=>document.querySelector('#height').value==='45');
  assert.equal(await p.inputValue('#width'),'45');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.close();
 }
 assert.deepEqual(errors,[]);console.log('PASS Pro strip photos, lettering, desktop & touch');
}finally{await browser.close();server.close()}
