// Pro keeps the photo assignment when a strip is switched to lettering.
// null = normal photo + caption. Otherwise store the original caption for undo/reopen.
let photoCaptions=[];
const mixedSheet=()=>current?.options.jigId==='circle-130-strip-mix';
const stripAt=i=>current?.options.style==='ribbon'||(
  ['vertical-60x275-3','circle-130-strip-mix'].includes(current?.options.jigId)
  && current.cells[i]?.shape==='rectangle');
const stripOnly=i=>stripAt(i)&&!!photoCaptions[i];
const visiblePhoto=i=>stripOnly(i)?null:slotPhoto(i);
const stripPage=()=>current.cells.some((_,i)=>stripAt(i));

function sheetSlots(n){
  return current.cells.map((_,i)=>{
    if(!n)return null;
    if(mixedSheet()&&i)return n>1?Math.min(i,n-1):0;
    return i%n;
  });
}
function addedSlots(start,n){
  if(!start)return sheetSlots(n);
  const slots=imageSlots.slice();
  if(!stripPage()||start>=slots.length){
    if(!stripPage())slots[selected]=start;
    return slots;
  }
  // Only advance untouched repeats. Custom crops, cleared cells and text stay put.
  const old=sheetSlots(start),next=sheetSlots(n);
  for(let i=start;i<slots.length;i++){
    if(slots[i]===old[i]&&!stripOnly(i)&&
      (slots[i]==null||samePhotoTransform(imageTransforms[i],stripFit(i,slotPhoto(i)))))
      slots[i]=next[i];
  }
  return slots;
}
function stripFit(i,source){
  const c=current.cells[i];
  const turn=(source.width-source.height)*(c.width-c.height)<0;
  return transform({fit:'contain',imageRotation:turn?90:0});
}
function fitAssigned(previous,force=false){
  current.cells.forEach((_,i)=>{
    if(stripAt(i)&&slotPhoto(i)&&(force||previous[i]!==imageSlots[i]))
      imageTransforms[i]=stripFit(i,slotPhoto(i));
  });
  select(selected);
}
function syncStripUI(){
  const strip=stripAt(selected);
  for(const id of [...transformKeys,'imageZoom','cellImage','clearImage','resetImageScale','centerImage'])
    $(id).disabled=projectBusy||pending||stripOnly(selected);
  $('stripTools').hidden=!strip;
  $('autoFitStrip').hidden=!strip||stripOnly(selected)||!slotPhoto(selected);
  $('stripMode').value=stripOnly(selected)?'type':'photo';
  $('stripAll').hidden=!stripOnly(selected);
  $('stripAll').disabled=projectBusy||pending||!stripOnly(selected);
  $('repeatImage').textContent=mixedSheet()?'이 사진을 띠지에만 반복':'선택한 사진을 모든 칸에 배치';
  $('repeatImage').disabled=projectBusy||pending||!visiblePhoto(selected)||(mixedSheet()&&!selected);
  $('stripHint').hidden=!stripPage();
  $('stripHint').textContent=stripOnly(selected)?'사진은 보관됩니다. 띠지 내용에서 사진 + 문구를 선택하면 원래 사진과 문구가 돌아옵니다.':mixedSheet()?'한 장은 전체에, 두 장부터 첫 사진은 원에만 적용합니다. 남은 띠지는 마지막 사진으로 채웁니다.':'사진 방향은 띠지에 맞춥니다. 세로 띠지는 문구 전체가 90° 회전합니다.';
}
$('autoFitStrip').addEventListener('click',()=>{
  if(!stripAt(selected)||!visiblePhoto(selected)||projectBusy||pending||dirty||designInvalid)return;
  checkpoint();imageTransforms[selected]=stripFit(selected,slotPhoto(selected));select(selected);
});
$('stripMode').addEventListener('change',()=>{
  if(!stripAt(selected)||projectBusy||pending||dirty||designInvalid){syncStripUI();return;}
  checkpoint();
  if($('stripMode').value==='type'){
    photoCaptions[selected]=lettering(textSlots[selected]);
    const d=textSlots[selected];
    textSlots[selected]={...d,textY:50,textShape:'straight',textSize:d.text?d.textSize:16};
  }else{
    textSlots[selected]=photoCaptions[selected]??textSlots[selected];
    photoCaptions[selected]=null;
  }
  select(selected);updateButtons();
  if(stripOnly(selected))$('text').focus({preventScroll:true});
});
$('stripAll').addEventListener('click',()=>{
  if(!stripOnly(selected)||projectBusy||pending||dirty||designInvalid)return;
  if(!textSlots[selected].text.trim()){status('먼저 띠지에 넣을 문구를 입력하세요.',true);return;}
  if(!confirm('모든 띠지에 이 문구와 서식을 적용할까요? 사진은 복원할 수 있습니다.'))return;
  checkpoint();
  current.cells.forEach((_,i)=>{
    if(!stripAt(i))return;
    photoCaptions[i]??=lettering(textSlots[i]);
    textSlots[i]=lettering(textSlots[selected]);
  });
  select(selected);updateButtons();
});
function writeLettering(ctx,text,d,c,i){
  ctx.save();
  if(stripOnly(i)&&c.height>c.width){
    ctx.translate(c.width,0);ctx.rotate(Math.PI/2);
    c={...c,width:c.height,height:c.width};
  }
  drawDesignText(ctx,text,d,c,production.safeInset);
  ctx.restore();
}

$('circleStep').addEventListener('click',e=>{
  if(!e.target.dataset.delta||fixedJig()||style!=='circle'||pending||projectBusy)return;
  const field=$('width'),n=Math.round((field.valueAsNumber+Number(e.target.dataset.delta))*10)/10;
  if(!(n>=5&&n<=Number(field.max)))return;
  field.value=String(n);field.dispatchEvent(new Event('input',{bubbles:true}));
});
const reuse=document.querySelector('.reuse-stack');
$('outputControls').append(reuse,$('jigDetails'));
// On narrow screens keep the four jump links directly under the sheet.
const compactDesk=matchMedia('(max-width:999px)');
const nav=document.querySelector('.workspace-nav'),heading=nav.parentElement;
function dockNav(){
  if(compactDesk.matches)document.querySelector('.preview').append(nav);
  else heading.append(nav);
}
compactDesk.addEventListener('change',dockNav);
dockNav();
