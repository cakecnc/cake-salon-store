// Private staff projects use the receipt namespace to avoid customer autosave.
if(/^#receipt-staff-[a-f0-9]{64}-[1-9]\d*$/.test(location.hash)){
 // Reuse the Pro PNG density calculation without exposing the Pro module.
 function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function pngAt300Dpi(bytes){
 if(bytes.length<33||bytes[0]!==137)throw Error('PNG 변환 실패');
 const chunk=new Uint8Array(21),v=new DataView(chunk.buffer);v.setUint32(0,9);chunk.set([112,72,89,115],4);v.setUint32(8,11811);v.setUint32(12,11811);chunk[16]=1;v.setUint32(17,crc32(chunk.subarray(4,17)));
 const parts=[bytes.slice(0,33),chunk];let i=33;
 while(i<bytes.length){if(i+12>bytes.length)throw Error('PNG 데이터 오류');const n=new DataView(bytes.buffer,bytes.byteOffset+i,4).getUint32(0);if(i+n+12>bytes.length)throw Error('PNG 데이터 오류');if(String.fromCharCode(...bytes.slice(i+4,i+8))!=='pHYs')parts.push(bytes.slice(i,i+n+12));i+=n+12;}
 const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let off=0;for(const p of parts){out.set(p,off);off+=p.length;}return out;
}
 const [, ,task,version]=location.hash.slice(1).split('-');
 const key={task,rev:Number(version)};
 window.addEventListener('load',async()=>{
  const bar=document.createElement('aside'),save=document.createElement('button'),back=document.createElement('a'),info=document.createElement('span');
  bar.style.cssText='position:sticky;top:0;z-index:2000;background:#fff4f7;padding:12px;display:flex;flex-wrap:wrap;align-items:center;gap:12px;color:#642039;font-size:14px';
  back.href='/studio-report#orders';back.textContent='접수함에서 검수';
  bar.append(info,save,back);document.body.prepend(bar);
  save.id='deskSave';save.type='button';save.disabled=true;save.textContent='검수용 시안 저장';
  elCake('submitCake').hidden=true;
  info.textContent='직원 작업을 여는 중입니다.';
  try{
   const result=await cakeApi('deskRead',key);
   if(result.hold||!['draft','proof'].includes(result.state))throw Error(result.hold||'편집할 수 없는 버전입니다.');
   await loadCake(result.project);
   const o=result.info.order;
   info.textContent='직원 시안 · '+o.spec+' / '+o.sheets+'장 · '+o.recipient+' · '+result.info.memo;
   save.disabled=false;
   save.onclick=async()=>{
    save.disabled=true;
    let sent=false;
    try{
     render();if(!outputIsReady())throw Error('사진과 인쇄 영역을 확인하세요.');
     const page=createOutputCanvas(),project=await serializeCake(packCake());
     project.preview=smallView(page);
     const bytes=new Uint8Array(await (await canvasBlob(page)).arrayBuffer());
     const png=await cakeData(new Blob([pngAt300Dpi(bytes)],{type:'image/png'}));
     if(new Blob([JSON.stringify({project,png})]).size>cakeLimit-200)throw Error('원본과 출력 합계가 24MB를 넘습니다.');
     sent=true;
     const r=await cakeApi('deskProof',{...key,project,png});
     if(!r.rev)throw Error(r.hold||'버전을 확인할 수 없습니다.');
     info.textContent='v'+r.rev+' 저장 완료 · 제작 접수 전입니다. 접수함에서 시안을 다시 확인하세요.';
    }catch(e){info.textContent=e.message+(sent?' · 재전송하지 말고 접수함에서 현재 버전을 확인하세요.':'');save.disabled=sent}
   };
  }catch(e){info.textContent=e.message}
 });
}
