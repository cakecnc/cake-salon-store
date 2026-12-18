const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import fs from 'node:fs';import assert from 'node:assert/strict';
const b=await chromium.launch({downloadsPath:process.cwd()+'/tests',headless:true}),p=await b.newPage({viewport:{width:1440,height:940}});
p.setDefaultTimeout(7500);const errors=[];
p.on('pageerror',e=>{console.log('err',e.message,e.stack.slice(0,120));errors.push(e.message)});
p.on('dialog',d=>d.accept());
let post,submits=0;
await p.route('**/*',async r=>{let u=new URL(r.request().url());if(u.hostname!=='test.invalid')return r.abort();let f='tests/'+u.pathname.split('/').pop();
if(u.pathname==='/designer')return r.fulfill({body:fs.readFileSync('release/free.html','utf8').replaceAll('%%EMAIL%%','test@example.test').replaceAll('%%CHECKED%%',''),contentType:'text/html'});
if(u.pathname==='/studio-event'&&r.request().headers()['x-cake-action']==='submit'){post=r.request().postDataJSON();submits++;return r.fulfill({json:{id:'CS-TEST-001'}})}
if(f.endsWith('.js')&&fs.existsSync(f))return r.fulfill({path:f,contentType:'text/javascript'});
return r.fulfill({json:{}})});

// All requests are intercepted. The test uses only synthetic local artwork.
const click=sel=>p.locator(sel).click();
const act=name=>click('[data-act="'+name+'"]');
const view=()=>p.evaluate(()=>{
  const a=window.cncEditorAdapter,s=a.state,c=a.getTemplateCells();
  return {cells:c,counts:s.layers.map(l=>c.filter((_,i)=>a.getCircleLayer(i)===l).length),
    xy:s.layers.map(l=>[l.offsetXmm,l.offsetYmm,l.rotation]),index:s.activeLayerIndex};
});
const snapshot=()=>p.locator('#designCanvas').evaluate(c=>c.toDataURL());
const widthOK=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
async function start(kind,width){
  await p.setViewportSize({width,height:900});
  await p.goto('https://test.invalid/designer');
  await p.locator('#csCards button').first().waitFor();
  assert.equal(await p.locator('#csCards button').count(),6);
  assert.equal(await p.locator('.cs-logo svg path').count(),23);
  assert.ok(await p.locator('.cs-logo').isVisible());
  await widthOK();
  await p.screenshot({path:'tests/start-'+width+'.png',fullPage:true});
  await click('[data-kind="'+kind+'"]');
  if(kind!=='round')await act('apply');
}
let images;
async function add(first,count){
  await p.setInputFiles('#csFiles',images.slice(first,first+count));
  await p.waitForFunction(n=>document.querySelectorAll('#csSources button').length===n,first+count);
  await widthOK();
}
try{
  await start('r35',1380);
  images=(await p.evaluate(()=>['#dc2145','#248754','#2871e5','#bc742a'].map(col=>{
    const c=document.createElement('canvas');c.width=c.height=720;
    const g=c.getContext('2d');g.fillStyle=col;g.fillRect(0,0,720,720);
    g.fillStyle='white';g.fillRect(150,220,180,65);
    return c.toDataURL().split(',')[1];
  }))).map((s,i)=>({name:'synthetic'+i+'.png',mimeType:'image/png',buffer:Buffer.from(s,'base64')}));
  await p.setInputFiles('#csFiles',images);
  assert.match(await p.innerText('#csNotice'),/최대 3장/);
  await add(0,3);
  const a=await view();
  assert.deepEqual(a.counts,[12,12,11]);
  assert.ok(a.cells.every(c=>c.diameter===35));
  const box=await p.locator('#designCanvas').boundingBox();
  const x=box.x+a.cells[13].x*box.width/210,y=box.y+a.cells[13].y*box.height/297;
  const pixels=()=>p.evaluate(()=>{
    const a=window.cncEditorAdapter,c=document.querySelector('#designCanvas');
    return a.getTemplateCells().map(v=>c.getContext('2d').getImageData(
      // Include the off-centre white marker, clear of the numbered cut line.
      Math.round(v.x*c.width/210)-125,Math.round(v.y*c.height/297)-125,250,250).data
      .reduce((h,t)=>Math.imul(h^t,16777619),0));
  });
  const before=await pixels();
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+6,y+4,{steps:5});await p.mouse.up();
  await p.waitForTimeout(180);
  const moved=await view();
  assert.equal(moved.index,1);assert.notDeepEqual(moved.xy[1],a.xy[1]);
  assert.deepEqual(moved.cells,a.cells);
  const changed=async orig=>assert.deepEqual((await pixels()).map((h,i)=>h!==orig[i]),a.cells.map((_,i)=>i>=12&&i<24));
  await changed(before);
  const after=await pixels();
  await act('right');await changed(after);
  assert.deepEqual((await view()).xy.map(v=>v[2]),[0,90,0]);
  await act('left');assert.deepEqual((await view()).xy,moved.xy);
  await act('right');await click('#csDetails summary');await click('[data-cell="0"]');
  assert.deepEqual((await view()).counts,[11,13,11]);
  await act('balance');assert.deepEqual((await view()).counts,a.counts);
  await p.screenshot({path:'tests/group.png',fullPage:true});
  const buf=await snapshot(),save=p.waitForEvent('download');
  await act('save');await (await save).saveAs('tests/group.cake');
  await act('finish');await act('consult');
  assert.equal(await p.inputValue('[name=kind]'),'consult');await click('#cakeClose');
  await act('order');assert.equal(await p.inputValue('[name=kind]'),'order');
  await p.fill('[name=recipient]','검증용');await click('#cakeGo');
  assert.equal(submits,0);assert.ok(await p.locator('[name=orderNo]').evaluate(t=>t.required));
  await p.fill('[name=orderNo]','TEST-123');await click('#cakeGo');assert.equal(submits,0);
  await p.check('[name=consent]');await click('#cakeGo');
  await p.getByText(/접수 완료 · CS-TEST-001/).waitFor();
  assert.equal(submits,1);assert.equal(post.fields.kind,'order');assert.equal(post.project.s.layers[1].rotation,90);
  const png=Buffer.from(post.png.split(',')[1],'base64');
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[2480,3508]);
  fs.writeFileSync('tests/v5order.json',JSON.stringify(post));
  await click('#cakeClose');await p.reload();await p.locator('#csOpen').waitFor();
  await p.setInputFiles('#cakeFile','tests/group.cake');await p.locator('body.cs-guided').waitFor({state:'detached'});
  assert.equal(await snapshot()===buf,true);
  console.log('PASS 35mm grouped drag, rotation, assignment, save, restore, consent and order');
  await start('r55',390);
  for(let i=0;i<3;i++){await add(i,1);assert.deepEqual((await view()).counts,[[12],[6,6],[4,4,4]][i])}
  await p.screenshot({path:'tests/mobile.png',fullPage:true});
  await act('remove');assert.deepEqual((await view()).counts,[6,6]);
  await start('round',320);await click('[data-qty="3"]');
  for(let i=0;i<3;i++)await p.fill('#csD'+i,'180');
  assert.ok(await p.locator('[data-act=apply]').isDisabled());
  for(let i=0;i<3;i++)await p.fill('#csD'+i,String(90-i*10));
  await click('[data-at="1"][data-nudge="5"]');assert.equal(await p.inputValue('#csD1'),'85');
  assert.equal(await p.innerText('#csCm1'),'8.5 cm');await widthOK();
  await p.press('#csD1','ArrowDown');assert.equal(await p.inputValue('#csD1'),'80');
  await act('apply');await add(0,3);
  assert.deepEqual((await view()).cells.map(v=>v.diameter),[90,80,70]);
  assert.deepEqual((await view()).counts,[1,1,1]);
  await act('finish');await p.locator('[data-act=order]').waitFor();await widthOK();
  await start('mix',1200);await add(0,3);
  await click('[data-layer="1"]');await click('#csDetails summary');await click('[data-cell="0"]');
  await add(3,1);
  const slots=()=>p.evaluate(()=>{
    const e=window.cncEditorAdapter;
    return e.getTemplateCells().map((_,i)=>e.state.layers.indexOf(e.getCircleLayer(i)));
  });
  assert.deepEqual(await slots(),[1,0,2,3]);
  await p.setInputFiles('#csReplace',[images[0]]);
  await p.waitForFunction(()=>window.cncEditorAdapter.state.layers[3].imageName==='synthetic0.png');
  assert.deepEqual(await slots(),[1,0,2,3]);
  await start('round',1200);await click('[data-qty="2"]');
  await p.fill('#csD0','100');await p.fill('#csD1','50');
  await act('apply');await add(0,1);
  const smaller=(await view()).cells[1],bounds=await p.locator('#designCanvas').boundingBox();
  const sx=bounds.x+smaller.x*bounds.width/210,sy=bounds.y+smaller.y*bounds.height/297;
  await p.mouse.move(sx,sy);await p.mouse.down();await p.mouse.move(sx+5,sy);await p.mouse.up();await p.waitForTimeout(140);
  assert.ok(Math.abs((await view()).xy[0][0]-10*210/bounds.width)<0.7);
  assert.equal(await p.locator('#csSteps [aria-current=step]').count(),1);
  await act('finish');assert.equal(await p.locator('#csReview li').count(),1);
  await start('r35',390);
  await p.setInputFiles('#csFiles',[images[0],{name:'no.heic',mimeType:'image/heic',buffer:Buffer.from('bad')},images[1]]);
  await p.locator('#csNotice [data-act=add]').waitFor();
  assert.deepEqual((await view()).counts,[18,17]);
  assert.match(await p.innerText('#csNotice'),/no.heic/);
  for(const [kind,n] of [['mix',4],['strip',3],['single',1]]){
    await start(kind,1200);await add(0,n);
    assert.equal((await view()).cells.length,n);assert.deepEqual((await view()).counts,Array(n).fill(1));
    await act('finish');await p.locator('[data-act=order]').waitFor();
  }
  // Two-colour test art makes orientation observable in the actual canvas and PNG.
  const files=(await p.evaluate(()=>[[920,240],[240,920],[480,480]].map(([w,h])=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d');ctx.fillStyle='red';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='blue';ctx.fillRect(w/2,0,w/2,h);
    return c.toDataURL().split(',')[1];
  }))).map((data,i)=>({name:'axis'+i+'.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')}));
  const axis=async(png=null)=>p.evaluate(async png=>{
    let canvas=document.querySelector('#designCanvas');
    if(png){
      const img=new Image();img.src=png;await img.decode();
      canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
      canvas.getContext('2d').drawImage(img,0,0);
    }
    const ctx=canvas.getContext('2d');
    const sample=(x,y)=>{
      const [r,g,b]=ctx.getImageData(Math.round(x*canvas.width/210),Math.round(y*canvas.height/297),1,1).data;
      return r>220&&b<35?'R':b>220&&r<35?'B':'?';
    };
    return window.cncEditorAdapter.getTemplateCells().map(c=>[
      sample(c.x-4,c.y-4),sample(c.x+4,c.y-4),sample(c.x-4,c.y+4),sample(c.x+4,c.y+4)
    ].join(''));
  },png);
  const normal='RBRB',cw='RRBB';
  await start('mix',1280);
  await p.setInputFiles('#csFiles',files[0]);await p.locator('#csActive').waitFor();
  assert.deepEqual(await axis(),[normal,cw,normal,normal]);
  assert.match(await p.innerText('#csUse'),/자동 90°/);
  await act('right');assert.deepEqual(await axis(),[cw,'BRBR',cw,cw]);
  await act('left');await p.setInputFiles('#csFiles',files[0]);
  await p.locator('[data-layer="1"]').waitFor();
  assert.deepEqual(await slots(),[0,1,1,1]);
  assert.deepEqual(await axis(),[normal,cw,normal,normal]);
  await p.setInputFiles('#csFiles',files[1]);await p.locator('[data-layer="2"]').waitFor();
  assert.deepEqual(await slots(),[0,1,2,2]);
  assert.deepEqual(await axis(),[normal,cw,cw,cw]);
  await p.setInputFiles('#csFiles',files[0]);
  await p.locator('[data-layer="3"]').waitFor();
  const expected=[normal,cw,cw,normal];
  assert.deepEqual(await axis(),expected);
  const saved=p.waitForEvent('download');await act('save');
  await (await saved).saveAs('tests/axis.cake');
  const project=JSON.parse(fs.readFileSync('tests/axis.cake','utf8'));
  assert.deepEqual(project.s.stripTurns,[0,90,90,0]);
  assert.deepEqual(project.s.layers.map(l=>l.rotation),[0,0,0,0]);
  await act('finish');const axisPng=p.waitForEvent('download');await act('png');
  await (await axisPng).saveAs('tests/axis.png');
  assert.deepEqual(await axis('data:image/png;base64,'+fs.readFileSync('tests/axis.png').toString('base64')),expected);
  await p.reload();await p.locator('#csOpen').waitFor();await p.setInputFiles('#cakeFile','tests/axis.cake');
  await p.locator('body.cs-guided').waitFor({state:'detached'});assert.deepEqual(await axis(),expected);
  delete project.s.stripTurns;for(const l of project.s.layers)delete l.autoStrip;
  await p.reload();await p.locator('#csOpen').waitFor();
  await p.setInputFiles('#cakeFile',{name:'legacy.cake',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
  await p.locator('body.cs-guided').waitFor({state:'detached'});
  assert.deepEqual(await axis(),Array(4).fill(normal));
  await start('strip',390);await p.setInputFiles('#csFiles',files);await p.locator('[data-layer="2"]').waitFor();
  assert.deepEqual(await axis(),[cw,normal,normal]);
  await click('[data-layer="0"]');await p.setInputFiles('#csReplace',files[1]);
  await p.waitForFunction(()=>window.cncEditorAdapter.state.layers[0].imageName==='axis1.png');
  assert.deepEqual(await axis(),Array(3).fill(normal));await widthOK();
  console.log('PASS strip axes, unchanged circle, manual rotation, replacement, PNG, current and legacy projects');
  // Text-only strips, mixed order, individual replacement and restoration.
  const writeText=async(where,value)=>{
    if(!await p.locator('#csLetter').evaluate(t=>t.open))await click('#csLetter summary');
    await p.selectOption('#csTextWhere',where);await p.fill('#csText',value);
    await act('letter');
    await p.waitForFunction(()=>document.querySelector('#csNotice').textContent.includes('글씨를 넣었어요'));
    await widthOK();
  };
  await start('strip',390);await writeText('all','생일 축하해요');
  assert.deepEqual((await view()).counts,[1,1,1]);
  const letters=()=>p.evaluate(()=>{
    const a=window.cncEditorAdapter;
    return a.getTemplateCells().map((_,i)=>a.getCircleLayer(i)?.stripText?.value||null);
  });
  assert.deepEqual(await letters(),Array(3).fill('생일 축하해요'));
  await writeText('1','Happy Birthday');
  assert.deepEqual(await letters(),['생일 축하해요','Happy Birthday','생일 축하해요']);
  await act('finish');await p.locator('[data-act=order]').waitFor();
  await start('mix',1280);await add(0,1);
  await writeText('all','축하합니다');
  assert.deepEqual(await letters(),[null,'축하합니다','축하합니다','축하합니다']);
  await writeText('3','마지막 띠');
  const textSave=p.waitForEvent('download');await act('save');
  await (await textSave).saveAs('tests/text.cake');
  const expectedText=await snapshot();
  await p.reload();await p.locator('#csOpen').waitFor();
  await p.setInputFiles('#cakeFile','tests/text.cake');await p.locator('#csLetter').waitFor();
  assert.ok(await snapshot()===expectedText);
  assert.deepEqual(await letters(),[null,'축하합니다','축하합니다','마지막 띠']);
  await click('#csLetter summary');await p.selectOption('#csTextWhere','3');
  assert.equal(await p.inputValue('#csText'),'마지막 띠');
  await writeText('3','다시 편집');assert.deepEqual(await letters(),[null,'축하합니다','축하합니다','다시 편집']);
  await p.screenshot({path:'tests/text.png',fullPage:true});
  await act('finish');await act('order');
  await p.fill('[name=recipient]','검증용');await p.fill('[name=orderNo]','TEXT-TEST');await p.check('[name=consent]');await click('#cakeGo');
  await p.getByText(/접수 완료 · CS-TEST-001/).waitFor();
  assert.deepEqual(post.project.s.stripTurns,[0,90,0,0]);
  assert.equal(post.project.s.layers.length,4);
  const shapes=await p.evaluate(async data=>{
    const im=new Image();im.src=data;await im.decode();
    const c=document.createElement('canvas');c.width=im.width;c.height=im.height;
    const ctx=c.getContext('2d');ctx.drawImage(im,0,0);
    return window.cncEditorAdapter.getTemplateCells().slice(1).map(cell=>{
      const w=Math.floor(cell.width*c.width/210),h=Math.floor(cell.height*c.height/297);
      const d=ctx.getImageData(cell.x*c.width/210-w/2,cell.y*c.height/297-h/2,w,h).data;
      let left=w,top=h,right=0,bottom=0;
      for(let i=0;i<w*h;i++)if(d[i*4+3]>128&&d[i*4+1]<100){
        const x=i%w,y=Math.floor(i/w);
        left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
      }
      return [right-left,bottom-top];
    });
  },post.png);
  assert.ok(shapes.every(([w,h],i)=>w>0&&h>0&&(i===0?h>w*2:w>h*2)));
  console.log('Production PNG ink bounds',shapes);
  fs.writeFileSync('tests/textorder.json',JSON.stringify(post));
  console.log('PASS editable Korean and Latin text, photo isolation, saved pixels and submission');
  for(const kind of ['r35','r55','round','single']){
    await start(kind,kind==='r35'?1366:390);
    if(kind==='round'){await p.fill('#csD0','130');await act('apply')}
    await add(0,1);await act('fill');
    await p.locator('#csZoom').evaluate(t=>{t.value='60';t.dispatchEvent(new Event('input',{bubbles:true}))});
    await p.waitForFunction(()=>window.cncEditorAdapter.state.layers[0].zoom===.6);
    if(kind!=='single'){
      assert.equal(await p.inputValue('#csBack'),'color');
      await act('finish');await p.locator('[data-act=order]').waitFor();
      assert.equal(await p.locator('#csFixReason').count(),0);
      assert(await p.isEnabled('[data-act=order]'));
      await act('back');await p.selectOption('#csBack','off');
      assert.equal(await p.inputValue('#ccwBackground'),'off');
    }
    const original=await snapshot();
    await act('finish');await p.locator('#csFixReason').waitFor();
    assert.match(await p.innerText('#csTools h2'),/완성본/);
    for(const k of ['png','print','order','consult'])assert(await p.isDisabled('[data-act="'+k+'"]'));
    assert.equal(await snapshot()===original,true);
    await act('adjust');await act('fit');await act('finish');
    await p.locator('[data-act=order]').waitFor();
    assert.equal(await p.locator('#csFixReason').count(),0);
    assert(await p.isEnabled('[data-act=order]'));
    await act('order');assert(await p.locator('#cakeGo').isVisible());
    await p.keyboard.press('Escape');
  }
  console.log('PASS preview with gaps, guard, repair and return');
  assert.equal(submits,2);assert.deepEqual(errors,[]);console.log('PASS six layouts, limits, 320/390/desktop widths');
}catch(e){
  console.log(await p.locator('#csNotice').textContent({timeout:500}).catch(()=>''),errors);
  throw e;
}finally{await b.close()}
