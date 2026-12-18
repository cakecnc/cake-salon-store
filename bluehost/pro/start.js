// The start strip uses the same state, undo history and print path as the desk.
const guide=document.createElement('section');
guide.id='proStart';
guide.setAttribute('aria-label','빠른 시작');
guide.innerHTML=`
 <div class="startHead">
  <div><b>01</b> 용지와 배치 선택</div>
  <div class="sizes" role="group" aria-label="용지 크기">
   <button data-paper="A4">A4 <small>210 × 297 mm</small></button>
   <button data-paper="A3">A3 <small>297 × 420 mm</small></button>
  </div>
  <button data-open>편집본 열기</button>
 </div>
 <div class="presets"></div>
 <div class="startFoot"><span id="guideInfo" aria-live="polite"></span>
  <button data-setup>02 규격 조절</button>
  <button data-add>03 사진 추가</button>
  <button data-review>04 완성본 확인 →</button>
 </div>
 <dialog aria-label="완성본 확인"><header><strong>인쇄 미리보기</strong><button data-close>편집으로</button></header>
  <img alt="용지 전체에 놓인 최종 인쇄 이미지">
  <footer><button data-save>편집본 저장</button><button data-output>PNG 저장 · 300 dpi</button></footer>
 </dialog>`;
$('workspace').before(guide);
const proof=guide.querySelector('dialog');
const kinds=[
 ['circle','케이크 윗면','자유 원형',130,130,1],
 ['round-35-a4','원형 35mm','35개 · 고정'],
 ['round-55-a4','원형 55mm','12개 · 고정'],
 ['circle-130-strip-mix','윗면 + 띠지','130mm + 3개'],
 ['vertical-60x275-3','세로 띠지','60 × 275mm'],
 ['rectangle','사각 라벨','가로·세로 조절',60,40,12],
 ['roundrect','둥근 라벨','모서리 조절',60,40,12],
 ['ribbon','가로 띠지','길이 조절',190,35,6]
];
function preset(kind,paper){
 const [id,,,width,height,count]=kind;
 return width?{style:id,paper,orientation:'portrait',width,height,count,gap:2,radius:id==='roundrect'?5:0}:fixedJigOptions(id);
}
function mini(o){
 const {pageWidth:w,pageHeight:h,cells}=layoutPro(o);
 const shapes=cells.map(c=>`<rect x="${c.x}" y="${c.y}" width="${c.width}" height="${c.height}" rx="${c.shape==='circle'?c.width/2:c.radius||0}"/>`).join('');
 return `<svg aria-hidden="true" viewBox="0 0 ${w} ${h}">${shapes}</svg>`;
}
function syncStart(){
 if(!current)return;
 const o=current.options, id=o.jigId||o.style;
 for(const b of guide.querySelectorAll('[data-paper]'))b.setAttribute('aria-pressed',b.dataset.paper===o.paper);
 const list=guide.querySelector('.presets');
 if(list.dataset.size!==o.paper){
  list.dataset.size=o.paper;
  list.innerHTML=kinds.filter(k=>o.paper==='A4'||k[3]).map(k=>
    `<button data-format="${k[0]}">${mini(preset(k,o.paper))}<span>${k[1]}<small>${k[2]}</small></span></button>`).join('');
 }
 for(const b of list.children)b.setAttribute('aria-pressed',b.dataset.format===id);
 $('guideInfo').textContent=o.paper+' · '+current.cells.length+'칸 · 사진 '+images.length+'장'+(o.paper==='A3'?' · 고정 칼선은 A4 전용':'');
}
function choose(o){
 if(projectBusy||pending)return;
 const l=layoutPro(o);
 if((images.length||textSlots.some(t=>t.text)||production.batchNames.length)&&
   !confirm('배치를 바꾸면 칸별 위치와 글자가 초기화됩니다. 사진 목록은 유지됩니다. 계속할까요?'))return;
 clearTimeout(formatTimer);checkpoint();
 current={...l,options:o,cells:l.cells.map(c=>({...c,rotation:0}))};
 selected=0;dirty=false;production.batchNames=[];photoCaptions=[];textSlots=[];
 imageTransforms=[];imageSlots=sheetSlots(images.length);
 $('workspaceFill').value=current.cells.every(c=>c.shape==='circle')?'color':'off';
 syncProductionUI();optionsUI();
 if(photos.length)fitAssigned([],true);
 updateButtons();syncStart();status('배치를 적용했습니다. 크기를 확인하고 사진을 추가해 주세요.');
}
function guideNotice(message){
 status(message,true);$('guideInfo').textContent=message;
}
guide.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||pending||projectBusy)return;
 const d=b.dataset,o=current.options;
 try{
  if(d.paper && d.paper!==o.paper){
   if(o.jigId)choose(preset(kinds[0],d.paper));
   else {
    const next={...o,paper:d.paper};
    try{layoutPro(next)}catch{guideNotice('현재 배치가 용지보다 큽니다. 크기나 수량을 먼저 줄여 주세요.');return;}
    choose(next);
   }
  }
  if(d.format){
   if(d.format!==(o.jigId||o.style))choose(preset(kinds.find(k=>k[0]===d.format),o.paper));
   if(!fixedJig())$('width').focus();
  }
  if('setup' in d)$(fixedJig()?'jigSelect':'width').focus();
  if('open' in d)$('loadProject').click();
  if('add' in d)$('image').click();
  if('review' in d){
   if($('export').disabled){guideNotice('규격과 입력값을 확인해 주세요.');return;}
   void authorized(async()=>{
    const img=proof.querySelector('img');
    img.src=URL.createObjectURL(await outputPng());
    try{await img.decode();proof.showModal()}catch(err){URL.revokeObjectURL(img.src);throw err;}
   },true);
  }
  if('close' in d)proof.close();
  if('save' in d||'output' in d){proof.close();$('save' in d?'saveProject':'export').click();}
 }catch(err){guideNotice(err.message)}
});
proof.addEventListener('close',()=>{
 const img=proof.querySelector('img');URL.revokeObjectURL(img.src);img.removeAttribute('src');
});
new MutationObserver(()=>syncStart()).observe($('imageSummary'),{childList:true});
new MutationObserver(()=>{
 if($('status').dataset.error==='true')$('guideInfo').textContent=$('status').textContent;
}).observe($('status'),{childList:true});
syncStart();
