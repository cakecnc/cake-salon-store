// Run from a private build directory with assets/, studio/release/ and studio/tests/.
// Every request is local, including the simulated order. No customer files.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser=await chromium.launch({headless:true});
const p=await browser.newPage(),errors=[];
p.setDefaultTimeout(7500);
p.on('dialog',d=>d.accept());
p.on('pageerror',e=>errors.push(e.message));
let job;
await p.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(u.hostname!=='test.invalid')return r.abort();
  if(u.pathname==='/studio-event'){
    if(r.request().headers()['x-cake-action']==='submit')job=r.request().postDataJSON();
    return r.fulfill({json:{id:'CS-TEST-001'}});
  }
  const file=u.pathname==='/designer'?'studio/release/free.html':
    (u.pathname.startsWith('/pro/')?'assets/':'studio/tests/')+path.basename(u.pathname);
  if(!fs.existsSync(file))return r.abort();
  return r.fulfill({path:file,contentType:file.endsWith('.html')?'text/html;charset=utf-8':
    file.endsWith('.css')?'text/css':'text/javascript'});
});
const expected={
  r35:[28.893,17.5,[28.219,64.55,101.058,137.565,174.249,210.581,247.088]],
  r55:[41.753,27.5,[39.682,101.587,163.491,225.572]],mix:[73,65,[73]]
};
async function inspect(data,k,feed,nameX,letters){
  const stats=await p.evaluate(async({data,shape:[x,r,ys],feed,nameX})=>{
    const im=new Image();im.src=data;await im.decode();
    const c=document.createElement('canvas');c.width=im.width;c.height=im.height;
    const g=c.getContext('2d');g.drawImage(im,0,0);
    const d=g.getImageData(0,0,c.width,c.height).data,pp=300/25.4;
    const counts=ys.map(()=>new Set());
    let outside=0,ink=0,sum=0,last=0;
    for(let i=0;i<d.length;i+=4){
      const xx=((i/4)%c.width+.5)/pp,yy=(Math.floor(i/4/c.width)+.5)/pp;
      if(d[i]>205 && d[i+1]>205 && d[i+2]<55){
        const j=ys.findIndex(y=>Math.abs(yy-y-feed)<5.05);
        if(j<0 || xx>x || Math.abs(Math.hypot(xx-x,yy-ys[j]-feed)-r)>.19)outside++;
        else counts[j].add(Math.floor(i/4/c.width));
      }
      if(Math.abs(xx-nameX)<1.8 && yy<40 && d[i]<95 && d[i+1]<95 && d[i+2]<95){
        sum+=xx;ink++;last=Math.max(yy,last);
      }
    }
    return {size:[c.width,c.height],outside,rows:counts.map(v=>v.size),center:sum/ink,last};
  },{data,shape:expected[k]||[0,0,[]],feed,nameX});
  console.log(k,feed,JSON.stringify(stats));
  assert.deepEqual(stats.size,[2480,3508]);assert.equal(stats.outside,0);
  assert(stats.rows.every(n=>n>=114 && n<=120));
  if(letters){
    assert(Math.abs(stats.center-nameX)<.35);
    assert(stats.last>(letters===7?25:14));
    if(letters===3)assert(stats.last<24);
    if(letters===15)assert(stats.last>37);
  }
}
const click=s=>p.locator(s).click();
const act=k=>click('[data-act="'+k+'"]');
async function download(id){
  const [dl]=await Promise.all([p.waitForEvent('download'),click('#'+id)]);
  return fs.readFileSync(await dl.path());
}
async function proPNG(k,feed,n=7){
  const png=await download('export'),at=png.indexOf('pHYs');
  assert(at>0);assert.equal(png.readUInt32BE(at+4),11811);
  await inspect('data:image/png;base64,'+png.toString('base64'),k,feed,k==='mix'?145:202,n);
}
try{
  const art=await p.evaluate(()=>{
    const c=document.createElement('canvas');c.width=c.height=800;
    const g=c.getContext('2d');g.fillStyle='#137bc2';g.fillRect(0,0,800,800);
    return c.toDataURL().split(',')[1];
  });
  const file={name:'blue.png',mimeType:'image/png',buffer:Buffer.from(art,'base64')};
  let converted;
  for(const k of ['r35','r55','mix','round','strip']){
    await p.setViewportSize({width:k==='r55'?390:1366,height:850});
    await p.goto('https://test.invalid/designer');
    await click('[data-kind="'+k+'"]');
    if(k==='round')await p.fill('#csD0','130');
    await act('apply');
    await p.setInputFiles('#csFiles',Array(k==='mix'?4:k==='strip'?3:1).fill(file));
    await p.locator('#csSources button').first().waitFor();
    await act('finish');await act('order');
    job=null;
    await p.fill('[name=recipient]','AAA');await p.fill('[name=orderer]','BBB');
    await p.fill('[name=orderNo]','TEST');await p.check('[name=consent]');await click('#cakeGo');
    await p.getByText(/접수 완료 · CS-TEST-001/).waitFor();
    assert.equal(job.project.recipient,'AAA');assert.equal(job.project.orderer,'BBB');
    assert.equal(await p.inputValue('#ccwRecipient'),'');assert.equal(await p.inputValue('#ccwOrderer'),'');
    await inspect(job.png,k,0,k==='mix'?145:202,7);
    if(k==='mix'){
      const report=fs.readFileSync('studio/release/report.php','utf8');
      await p.addScriptTag({content:report.slice(report.indexOf('const proJigs='),report.indexOf('async function sheet(row)'))});
      converted=await p.evaluate(project=>proCopy(project),job.project);
      assert.equal(converted.workspace.orderer,'BBB');
      await click('#cakeClose');
      await p.setInputFiles('#cakeFile',{name:'names.cake',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(job.project))});
      await p.waitForFunction(()=>document.querySelector('#ccwOrderer').value==='BBB');
    }
  }
  await p.goto('https://test.invalid/pro/index.html');
  async function load(project){
    await p.setInputFiles('#projectFile',{name:'names.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
    await p.waitForFunction(()=>!document.querySelector('#projectFile').files.length);
  }
  await load(converted);
  assert.equal(await p.inputValue('#workspaceOrderer'),'BBB');await proPNG('mix',5);
  await p.fill('#workspaceOrderer','AAA');await proPNG('mix',5,15);
  // Assert the actual printable strings and type size for a shared name.
  await p.evaluate(()=>{
    window.checkNames=[];
    const draw=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(c,x,y,...rest){
      if(this.canvas.width===2480 && Math.abs(x-145)<.01)window.checkNames.push([c,this.font]);
      return draw.call(this,c,x,y,...rest)
    }
  });
  await p.fill('#workspaceRecipient','김가람');await p.fill('#workspaceOrderer','김가람');
  await proPNG('mix',5,15);
  const trace=await p.evaluate(()=>window.checkNames);
  assert(trace.map(v=>v[0]).join('').includes('수령인 김가람　주문자 김가람'));
  assert(trace.some(v=>v[1].includes('4.19')||v[1].includes('4.2px')));
  await p.fill('#workspaceRecipient','AAA');await p.fill('#workspaceOrderer','AAA');
  const saved=JSON.parse(await download('saveProject'));
  assert.equal(saved.workspace.orderer,'AAA');
  await p.fill('#workspaceOrderer','');await load(saved);assert.equal(await p.inputValue('#workspaceOrderer'),'AAA');
  delete saved.workspace.orderer;await load(saved);assert.equal(await p.inputValue('#workspaceOrderer'),'');
  for(const [k,id,f] of [['r35','round-35-a4',0],['r55','round-55-a4',4],['strip','vertical-60x275-3',0],['round','',5]]){
    await p.reload();await p.selectOption('#jigSelect',id);
    if(k==='round'){
      await click('[data-style=circle]');await p.fill('#count','1');await p.fill('#width','130');
      await p.press('#width','Tab');await p.waitForTimeout(650);
    }else if(k!=='strip')await p.selectOption('#feedOffset',String(f));
    await p.setInputFiles('#image',file);await p.waitForFunction(()=>!document.querySelector('#image').files.length);
    await p.fill('#workspaceRecipient','AAA');await p.fill('#workspaceOrderer','BBB');
    if(k==='round')assert.equal(JSON.parse(await download('saveProject')).options.width,130);
    await proPNG(k,f);
  }
  assert.deepEqual(errors,[]);console.log('PASS cut arcs, names, project and order transfer');
} catch(e){
  console.log(errors,await p.locator('#cakeResult,#status,#workspaceStatus').allTextContents());throw e;
} finally{await browser.close()}
