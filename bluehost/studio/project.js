const elCake=id=>document.getElementById(id), noteCake=msg=>{elCake('cakeStatus').textContent=msg;announce(msg)};
const cakeData=blob=>new Promise((ok,fail)=>{let r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>fail(Error('파일을 읽을 수 없습니다.'));r.readAsDataURL(blob)});
const cakeCache=new WeakMap();
const dataFor=f=>{if(!cakeCache.has(f))cakeCache.set(f,cakeData(f));return cakeCache.get(f)};
const localKey='%%ACCOUNT%%';
const cakeToken='%%CSRF%%';
const cakeLimit=24*1024*1024;
const cakeForm=elCake('cakeSend'),dlgCake=elCake('cakeDlg');
const canvasBlob=c=>new Promise((ok,fail)=>c.toBlob(b=>b?ok(b):fail(Error('이미지 생성 실패')),'image/png'));
function cakeDownload(blob,name){
 const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)
}
function cakeName(){return 'CakeSalon_'+(isKit()?state.template:state.template==='circle'?'circle-'+state.circleDiameterMm:'A4')+'_'+new Date().toISOString().replace(/\D/g,'').slice(0,17)+'.cake'}
function packCake(){
 const s=studioSnapshot();
 if(!s.layers.length||imageBatchLoading)throw Error('사진을 먼저 추가하고 불러오기가 끝날 때까지 기다려 주세요.');
 if(isKit())s.stripTurns=kitCells().map((cell,i)=>{
  const layer=getCircleLayer(i);
  s.circleAssignments[i]=layer.id;
  return stripTurn(layer,cell);
 });
 s.layers=s.layers.map(({id,imageName,fitMode,zoom,rotation,offsetXmm,offsetYmm,originalFile,autoStrip,stripText})=>({id,imageName,fitMode,zoom,rotation,offsetXmm,offsetYmm,originalFile,autoStrip,stripText}));
 return {format:'cake-salon-free',version:1,s,background:elCake('ccwBackground').value,recipient:elCake('ccwRecipient').value,orderer:elCake('ccwOrderer').value,created:Date.now(),spec:getTemplateLabel()};
}
async function serializeCake(p){
 const layers=await Promise.all(p.s.layers.map(async({originalFile,...l})=>({...l,data:await dataFor(originalFile)})));
 return {...p,s:{...p.s,layers}}
}
function smallView(source){
 const c=document.createElement('canvas');c.width=Math.round(source.width*400/source.height);c.height=400;c.getContext('2d').drawImage(source,0,0,c.width,c.height);return c.toDataURL('image/png')
}
async function saveCake(){
 try{
  if(customCircleDirty||individualSizeDrafts.size)throw Error('변경 중인 원형 설정을 먼저 적용해 주세요.');
  render();const p=packCake(),name=cakeName();p.preview=smallView(canvas);
  const data=await serializeCake(p);cakeDownload(new Blob([JSON.stringify(data)],{type:'application/octet-stream'}),name);
  noteCake('편집본 다운로드 요청 · '+name);
  if(document.getElementById('analyticsConsent').checked)void cakeApi('saved',{}).catch(()=>{})
 }catch(e){noteCake(e.message)}
}
elCake('saveCake').onclick=elCake('saveCake2').onclick=saveCake;
elCake('openCake').onclick=()=>elCake('cakeFile').click();
let openingCake=false;
function checkCake(v){if(!v)throw Error('손상되었거나 지원하지 않는 편집본입니다. 기존 작업은 유지됩니다.')}
async function loadCake(raw){
 if(openingCake||imageBatchLoading)throw Error('이미지를 불러오는 중입니다.');
 openingCake=true;
 try{
 const t=raw.s,num=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
 checkCake(raw.format==='cake-salon-free'&&raw.version===1&&t&&t.pageSize==='A4'&&['single','circle','strip','mix'].includes(t.template)&&['portrait','landscape'].includes(t.orientation));
 checkCake(!['mix','strip'].includes(t.template)||t.orientation==='portrait'&&!t.showScaleBar);
 checkCake(Array.isArray(t.layers)&&t.layers.length>0&&t.layers.length<=MAX_IMAGES&&num(t.circleDiameterMm,5,293)&&Number.isInteger(t.circleCount)&&num(t.circleCount,1,MAX_CUSTOM_CIRCLES));
 checkCake(['preset','custom','standard','flexible'].includes(t.circleLayoutMode)&& (t.circlePresetId===''||Object.hasOwn(CIRCLE_LAYOUT_PRESETS,t.circlePresetId)));
 checkCake(Array.isArray(t.circleDiametersMm)&&t.circleDiametersMm.length<=MAX_CUSTOM_CIRCLES&&t.circleDiametersMm.every(d=>num(d,5,293)));
 checkCake(t.template!=='circle'||t.circleLayoutMode!=='standard'||[35,55].includes(t.circleDiameterMm)&&t.orientation==='portrait');
 checkCake(['color','edge','off'].includes(raw.background)&&typeof raw.recipient==='string'&&raw.recipient.length<=32);
 checkCake(raw.orderer===undefined||(typeof raw.orderer==='string'&&raw.orderer.length<=32));
 const s={pageSize:'A4',orientation:t.orientation,template:t.template,circleDiameterMm:t.circleDiameterMm,circleLayoutMode:t.circleLayoutMode,circleCount:t.circleCount,circleDiametersMm:t.circleDiametersMm,circlePresetId:t.circlePresetId,showSafeArea:t.showSafeArea===true,showScaleBar:t.showScaleBar===true,freeCircleLimitAccepted:t.freeCircleLimitAccepted===true,activeLayerIndex:Number.isInteger(t.activeLayerIndex)?t.activeLayerIndex:0,circleAssignments:{},layers:[]};
 const ids=new Set();let maxId=0;
 for(const l of t.layers){
  checkCake(typeof l.id==='string'&&/^image-[1-9]\d{0,7}$/.test(l.id)&&!ids.has(l.id)&&typeof l.imageName==='string'&&l.imageName.length<=512&&['fit','fill'].includes(l.fitMode)&&num(l.zoom,.01,5)&&num(l.rotation,-360,360)&&num(l.offsetXmm,-300,300)&&num(l.offsetYmm,-300,300));
  ids.add(l.id);maxId=Math.max(maxId,Number(l.id.slice(6)));
  let f=l.originalFile;
  if(!(f instanceof Blob)){
   checkCake(typeof l.data==='string'&&l.data.length<MAX_FILE_BYTES*1.34+60&&/^data:image\/(png|jpeg|webp);base64,/.test(l.data));
   const [meta,b]=l.data.split(',');const bin=atob(b);const a=new Uint8Array(bin.length);for(let i=0;i<a.length;i++)a[i]=bin.charCodeAt(i);
   f=new File([a],l.imageName,{type:meta.slice(5,-7)})
  }
  checkCake(f.size>0&&f.size<=MAX_FILE_BYTES);
  const h=preflightImageDimensions(await f.arrayBuffer());checkCake(h.type===f.type);
  const url=URL.createObjectURL(f),image=new Image();try{image.src=url;await image.decode()}finally{URL.revokeObjectURL(url)}
  const w=image.naturalWidth,bh=image.naturalHeight;checkCake(w*bh<=MAX_IMAGE_PIXELS);
  let stripText;
  if(l.stripText!=null){
   const {value,color,face}=l.stripText;
   checkCake(typeof value==='string'&&value.length<=50&&value.trim()&&/^#[0-9a-f]{6}$/i.test(color)&&
     typeof color==='string'&&['sans','serif'].includes(face));
   stripText={value,color,face};
  }
  s.layers.push({stripText,id:l.id,image,originalFile:f,previewImage:createWorkingPreview(image,w,bh),imageWidth:w,imageHeight:bh,autoStrip:l.autoStrip===true,imageName:l.imageName,fitMode:l.fitMode,zoom:l.zoom,rotation:l.rotation,offsetXmm:l.offsetXmm,offsetYmm:l.offsetYmm})
 }
 for(const [k,v] of Object.entries(t.circleAssignments||{}))if(/^\d{1,3}$/.test(k)&&ids.has(v))s.circleAssignments[k]=v;
 if(state.layers.length&&!confirm('현재 편집을 불러온 파일로 바꿀까요? 저장하지 않은 변경 사항은 사라집니다.'))return;
 const old=studioSnapshot(),name=elCake('ccwRecipient'),mode=elCake('ccwBackground'),buyer=elCake('ccwOrderer'),prev=[name.value,mode.value,buyer.value];
 try{buyer.value=raw.orderer||'';name.value=raw.recipient;mode.value=raw.background;restoreSnapshot(s)}catch(e){[name.value,mode.value,buyer.value]=prev;restoreSnapshot(old);throw e}
 nextImageId=Math.max(nextImageId,maxId+1);undoHistory.length=0;undoButton.disabled=true;
 fileMeta.dataset.cakeReload='yes';fileMeta.textContent=s.layers.length+'장 · '+getTemplateLabel();noteCake('편집본을 열었습니다.');if(matchMedia('(max-width:760px)').matches)setMobileStep(2)
 }finally{openingCake=false}
}
elCake('cakeFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{checkCake(file.size<=165*1024*1024);await loadCake(JSON.parse(await file.text()))}catch{noteCake('파일을 열 수 없습니다. 케익살롱 .cake 편집본을 선택하세요.')}
};
let dbCake,autoReady=false,hadImages=false;
function localCake(op,value){return new Promise((ok,no)=>{
 const tx=dbCake.transaction('draft',op==='get'?'readonly':'readwrite'),s=tx.objectStore('draft');
 const req=op==='put'?s.put(value,localKey):s[op](localKey);tx.oncomplete=()=>ok(req.result);tx.onabort=()=>no(tx.error);tx.onerror=()=>no(tx.error)
})}
function restoreButtons(visible){elCake('resumeCake').hidden=elCake('forgetCake').hidden=!visible}
async function autoCake(){
 if(!dbCake||!autoReady||openingCake||imageBatchLoading||location.hash.startsWith('#receipt-'))return;
 try{
 if(!state.layers.length){if(hadImages){await localCake('delete');restoreButtons(false);hadImages=false}return}
 await localCake('put',packCake());hadImages=true;restoreButtons(true);autosaveStatus.textContent='이 브라우저에 임시저장됨 · 별도 보관은 편집본 저장'
 }catch{autosaveStatus.textContent='자동 저장 공간이 부족합니다. 편집본으로 저장해 주세요.'}
}
function initCake(){
 if(!window.indexedDB||location.hash.startsWith('#receipt-'))return;
 const r=indexedDB.open('cake-studio-draft-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('draft');
 r.onsuccess=async()=>{dbCake=r.result;try{const prev=await localCake('get');if(prev&&Date.now()-prev.created<7*86400000){restoreButtons(true);noteCake('이 계정의 이전 작업을 복구할 수 있습니다.')}else if(prev)await localCake('delete');autoReady=true}catch{noteCake('임시저장 불가 · 편집본으로 저장하세요.')}};
}
elCake('resumeCake').onclick=async()=>{try{await loadCake(await localCake('get'))}catch{noteCake('이전 편집본을 읽지 못했습니다.')}};
elCake('forgetCake').onclick=async()=>{if(confirm('이 기기의 임시저장 파일을 지울까요?')){await localCake('delete');restoreButtons(false);autoReady=false;noteCake('이 창의 자동 저장을 중지했습니다.')}};
try{initCake()}catch{}
async function cakeApi(action,data){
 const body=JSON.stringify(data);
 if(new Blob([body]).size>cakeLimit)throw Error('전송 용량은 편집본과 PNG 포함 24MB까지입니다. 편집본을 저장하고 톡톡으로 문의해 주세요.');
 const r=await fetch('/studio-event',{method:'POST',headers:{'Content-Type':'application/json','X-Studio-CSRF':cakeToken,'X-Cake-Action':action},body});
 if(!r.ok)throw Error([401,403].includes(r.status)?'로그인이 만료되었습니다. 편집본을 먼저 저장해 주세요.':r.status===429?'접수 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.':r.status===413?'이미지 용량을 줄여 주세요.':'접수를 확인하지 못했습니다. 편집본을 보관한 뒤 접수 상태를 확인하세요.');
 return await r.json()
}
if(/^#receipt-CS-[A-F0-9]{16}$/.test(location.hash)){
 window.addEventListener('load',async()=>{try{const r=await cakeApi('get',{id:location.hash.slice(9)});await loadCake(r.project);noteCake('접수 원본을 열었습니다. 변경본은 별도 파일로 저장하세요.')}catch(e){noteCake('접수 원본을 열 수 없습니다. 관리자 계정과 접수 상태를 확인하세요.')}})
}
let submission=null,sending=false;
// Keep shipping names off the user's local design. Only the production copy is labelled.
function productionCopy(job,fields){
 if(fields.kind!=='order')return job;
 if(!window.cncOfficeTools)throw Error('이름 표시 기능을 불러오는 중입니다. 잠시 후 다시 시도해 주세요.');
 const receiver=elCake('ccwRecipient'),buyer=elCake('ccwOrderer');
 const old=[receiver.value,buyer.value];
 try{
  receiver.value=fields.recipient.trim();buyer.value=fields.orderer.trim();
  const page=createOutputCanvas();
  return {page,p:{...job.p,recipient:receiver.value,orderer:buyer.value,preview:smallView(page)}};
 }finally{[receiver.value,buyer.value]=old}
}
elCake('submitCake').onclick=()=>{
 render();if(!outputIsReady())return;
 try{const page=createOutputCanvas(),p=packCake();p.preview=smallView(page);
 cakeForm.elements.recipient.value=p.recipient;
 cakeForm.elements.orderer.value=p.orderer||'';
 cakeForm.elements.kind.onchange();
 submission={id:crypto.randomUUID(),p,page};elCake('cakeView').src=p.preview;elCake('cakeSpec').textContent=p.spec;
 elCake('cakeFields').hidden=elCake('cakeGo').hidden=false;elCake('cakeTalk').hidden=true;elCake('cakeResult').textContent='';cakeForm.elements.consent.checked=false;dlgCake.showModal()
 }catch(e){noteCake(e.message)}
};
cakeForm.elements.kind.onchange=()=>{
 const order=cakeForm.elements.kind.value==='order';
 cakeForm.elements.orderNo.required=order;
 cakeForm.elements.orderer.disabled=!order;
 elCake('orderNames').hidden=!order;
};
elCake('cakeClose').onclick=()=>{if(!sending)dlgCake.close()};dlgCake.oncancel=e=>{if(sending)e.preventDefault()};dlgCake.onclose=()=>submission=null;
cakeForm.onsubmit=async e=>{
 e.preventDefault();if(sending||!submission)return;sending=true;
 const go=elCake('cakeGo'),out=elCake('cakeResult');go.disabled=true;out.textContent='전송 중…';
 let started=false;
 try{
 const fields=Object.fromEntries(new FormData(cakeForm));
 const copy=productionCopy(submission,fields);
 const p=await serializeCake(copy.p),png=await cakeData(await canvasBlob(copy.page));
 started=true;
 const res=await cakeApi('submit',{id:submission.id,fields,project:p,png});
 if(!res.id)throw Error('접수 확인이 필요합니다.');
 elCake('cakeFields').hidden=go.hidden=true;elCake('cakeTalk').hidden=false;
 out.textContent='접수 완료 · '+res.id+'\n접수번호를 보관하세요. 결제나 인쇄는 진행되지 않았습니다.';
 submission=null
 }catch(err){out.textContent=err.message+(started?' 전송이 불확실하면 같은 창에서 재확인하세요.':' 전송 전입니다.')}
 finally{go.disabled=false;sending=false}
};
