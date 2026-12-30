// Guided and classic views share the editor state, history, canvas, output and consent flow.
(() => {
  const root = elCake('csEasy'), tools = elCake('csTools'), mock = elCake('csMock');
  const home = canvas.parentElement, mount = elCake('csMount');
  const kinds = {
    round: ['케이크 윗면', '자유 원형 1~3개'],
    r35: ['원형 35mm', '35개 · 고정'],
    r55: ['원형 55mm', '12개 · 고정'],
    mix: ['윗면 + 띠지', '원 1개 · 띠 3개'],
    strip: ['옆면 띠지', '세로 3줄'],
    single: ['A4 전체', '자유 배치']
  };
  const isRound = k => ['round','r35','r55'].includes(k);
  const fixed = k => k==='r35' || k==='r55';
  const sizes = ['','',''];
  let choice = '', applied = '', step = 1, qty = 1;
  const diameters = () => sizes.slice(0,qty).map(Number);
  const notice = text => { elCake('csNotice').textContent = text; };
  const act = (key,label,cls='') => '<button type="button" class="'+cls+'" data-act="'+key+'">'+label+'</button>';
  function circles() {
    const d = diameters();
    if (!d.every(n => n>=5 && n<=206 && Math.abs(n*10-Math.round(n*10))<1e-7)) return null;
    const layout = computeVariableCircleLayout(210,297,d,true);
    return layout.ok && validateVariableCircles(layout.cells,layout.area) ? layout.cells : null;
  }
  function positions(k, card) {
    if (k==='round') return card ? [{x:105,y:89,diameter:148}] : circles();
    if (fixed(k)) return getStandardCircleJigCells(Number(k.slice(1)));
    if (k==='single') return [{x:0,y:0,width:210,height:297}];
    return cakeJigs.getFixedJig(k==='strip'?'vertical-60x275-3':'circle-130-strip-mix').cells;
  }
  function sheet(k,card=false) {
    const cells = positions(k,card);
    const ghost = k==='round' && (card || !cells);
    const parts = (cells || [{x:105,y:89,diameter:148}]).map((c,i)=>{
      const w=c.diameter||c.width, h=c.diameter||c.height;
      const x=c.diameter?c.x:c.x+w/2, y=c.diameter?c.y:c.y+h/2;
      const tint = ghost?'#fff2f6':fixed(k)?'#f7c9d6':['#f3bdd0','#efd1ae','#bbdcca','#d8caea'][i];
      const shape = c.diameter||c.shape==='circle'
        ? '<circle cx="'+x+'" cy="'+y+'" r="'+w/2+'"'
        : '<rect x="'+c.x+'" y="'+c.y+'" width="'+w+'" height="'+h+'"';
      return shape+' fill="'+tint+'" stroke="#a34065" stroke-width="1.1" '+(ghost?'stroke-dasharray="5 4"':'')+'/>'+
        (ghost?'<path d="M36 89h138m-8 -6l8 6 -8 6M44 83l-8 6 8 6" stroke="#932349" fill="none" stroke-width="2"/>':
          (cells.length>1 && (!fixed(k)||!card))?'<text text-anchor="middle" x="'+x+'" y="'+y+'" dy=".35em" font-size="'+Math.min(17,w*.4)+'" fill="#652043">'+(i+1)+'</text>':'');
    });
    return '<svg viewBox="0 0 210 297" role="img" aria-label="'+kinds[k][0]+' A4 배치">'+parts.join('')+'</svg>';
  }
  function spec(k) {
    if (k==='round') return diameters().map(d=>'Ø'+d+'mm').join(' · ');
    if (fixed(k)) return '지름 '+k.slice(1)+'mm · '+positions(k).length+'개 · 재단 위치 고정 · 바깥 도련 '+ROUND_BLEED_MM+'mm';
    if (k==='mix') return '윗면 130mm · 짧은 띠 1개 · 긴 띠 2개';
    if (k==='strip') return '60 × 275mm · 세로 3줄';
    return '210 × 297mm · 한 장 전체';
  }
  function sizePreview() {
    mock.innerHTML=sheet(choice);
    const valid = choice!=='round'||!!circles();
    const btn=tools.querySelector('[data-act="apply"]');
    btn.disabled=!valid;
    if(choice!=='round')return;
    const ds=diameters();
    ds.forEach((n,i)=>{elCake('csCm'+i).textContent=n>=5&&n<=206?Number((n/10).toFixed(2))+' cm':''});
    elCake('csSizeInfo').textContent=valid?'한 장에 들어가요. '+spec(choice):
      ds.some(n=>n<5||n>206||!Number.isInteger(n*10))?'원마다 지름을 5~206mm 사이로 입력하세요. 소수 첫째 자리까지 가능해요.':
      '한 장에 들어가지 않아요. 지름이나 개수를 줄여 주세요.';
  }
  function sizeTools() {
    let html = '<h2 tabindex="-1">'+kinds[choice][0]+'</h2>';
    if (choice==='round') {
      html += '<p>원을 몇 개 만들까요?</p><div class="bar">'+[1,2,3].map(n=>
        '<button data-qty="'+n+'" aria-pressed="'+(n===qty)+'">'+n+'개</button>').join('')+'</div>'+
        '<p>− / + 로 지름을 0.5cm씩 조절하거나 mm로 직접 입력하세요.</p>';
      for(let i=0;i<qty;i++)html+='<div class="line"><label for="csD'+i+'">원 '+(i+1)+'</label>'+
        '<button type="button" data-nudge="-5" data-at="'+i+'" aria-label="원 '+(i+1)+' 지름 0.5cm 줄이기">−</button>'+
        '<input style="flex:1;width:64px" id="csD'+i+'" data-size="'+i+'" type="number" inputmode="decimal" min="5" max="206" step="5" placeholder="지름" aria-label="원 '+(i+1)+' 지름 mm"><span>mm</span>'+
        '<button type="button" data-nudge="5" data-at="'+i+'" aria-label="원 '+(i+1)+' 지름 0.5cm 늘리기">+</button><small id="csCm'+i+'"></small></div>';
      html+='<p id="csSizeInfo" role="status"></p>';
    } else html+='<p>'+spec(choice)+'</p><p>'+(fixed(choice)?
      '사진을 최대 세 장까지 선택하면 개수에 맞게 나눠 넣어요. 지름을 직접 정하려면 케이크 윗면을 선택하세요.':
      choice==='single'?'사진을 자유롭게 옮겨 보세요. 가장자리 잘림에 주의해 주세요.':'띠지에 맞춰 필요한 사진만 90° 돌려요. 원본 비율을 유지해 전체를 보여 주며, 여백이 생기면 ‘가득 채우기’를 선택하세요.')+'</p>';
    tools.innerHTML=act('back','← 배치 다시 선택','minor')+html+act('apply','사진 넣기 →','primary wide');
    if (choice==='round') sizes.slice(0,qty).forEach((v,i)=>{elCake('csD'+i).value=v;});
    sizePreview();
  }

  // Persist explicit IDs. A project reload must not run the initial layout again.
  function distribute() {
    const m=state.layers.length, n=getTemplateCells().length;
    const ids={};
    if(m && state.template!=='single') {
      let i=0;
      for(let j=0;j<m;j++){
        const count=Math.floor(n/m)+(j<n%m?1:0);
        for(let k=0;k<count;k++)ids[i++]=state.layers[j].id;
      }
    }
    if(isKit() && m){
      // Use the next free slot before repeating photos. Keep manual assignments.
      const reserved=new Set([...locked].map(i=>state.circleAssignments[i]));
      const queue=state.layers.filter(l=>!reserved.has(l.id)).map(l=>l.id);
      for(let i=0;i<n;i++){
        // With a separate top photo, repeat the latest strip instead of the cake top.
        const repeat=choice==='mix' && i>0 && m>1
          ? (state.layers[m-1].id===ids[0]?state.layers[m-2]:state.layers[m-1]).id : state.layers[i%m].id;
        ids[i]=locked.has(i)?state.circleAssignments[i]:queue.shift()||repeat;
      }
    }
    state.circleAssignments=ids;
  }
  function cap() {
    return state.template==='circle'?Math.min(3,getTemplateCells().length):
      MAX_IMAGES;
  }
  function applyChoice() {
    if(choice==='round'&&!circles())return;
    const ds=choice==='round'?diameters():[];
    const key=choice+'-'+ds.join('-');
    if(key===applied){show(3);return}
    const n=positions(choice).length;
    const limit=isRound(choice)?Math.min(n,3):MAX_IMAGES;
    if(state.layers.length>limit){
      notice('이 배치는 사진 '+limit+'장까지 사용할 수 있어요. 이전 배치로 돌아가 필요 없는 사진을 빼 주세요.');
      return;
    }
    if(applied && state.layers.length && !confirm('새 배치에 사진을 다시 나눠 넣을까요? 직접 지정한 칸은 변경되고 사진별 조정은 유지됩니다.'))return;
    syncActiveLayer();
    acceptFreeCircleLayout();
    Object.assign(state,{
      pageSize:'A4',orientation:'portrait',template:isRound(choice)?'circle':choice,
      circleLayoutMode:fixed(choice)?'standard':ds.length?'flexible':'custom',
      circleDiameterMm:ds[0]||Number(choice.slice(1))||35,circleCount:ds.length||1,
      relativeCircles:ds.length>0,circleDiametersMm:ds,circlePresetId:'',showScaleBar:choice==='round',showSafeArea:true
    });
    elCake('ccwBackground').value=isRound(choice)?'color':'off';
    for(const name of ['pageSize','orientation'])document.querySelector('input[name="'+name+'"][value="'+state[name]+'"]').checked=true;
    elCake('scaleBarInput').checked=state.showScaleBar;
    elCake('safeAreaInput').checked=true;
    syncCustomCircleControls();
    locked.clear();
    distribute();
    applied=key;
    configureCanvas();
    show(3);
  }
  function photoLimitHint() {
    return '사진 최대 '+cap()+'장 · JPG, PNG, WebP · 각 15MB, 1,600만 화소 이하';
  }
  function showPage() {
    const full=state.layers.length>0;
    mock.hidden=full;
    mount.hidden=!full;
    if(!full)mock.innerHTML=sheet(choice);
    elCake('csCaption').textContent=full&&step===3?'사진을 끌어 옮기세요. 같은 사진은 함께 움직여요.':'A4 세로 · '+spec(choice);
  }
  function updateControls() {
    if(root.hidden||step!==3||imageBatchLoading||!elCake('csActive')||!state.layers.length)return;
    const j=state.activeLayerIndex;
    const cells=getTemplateCells();
    const counts=state.layers.map(layer=>state.template==='single'?1:cells.filter((_,i)=>getCircleLayer(i)===layer).length);
    for(const b of root.querySelectorAll('[data-layer]')){
      const i=Number(b.dataset.layer);
      b.setAttribute('aria-pressed',String(i===j));
      b.lastChild.textContent=(state.layers[i].stripText?'글씨 ':'사진 ')+(i+1)+(state.template==='single'?'':' · '+counts[i]+'개');
    }
    elCake('csActive').textContent=(state.layers[j].stripText?'글씨 ':'사진 ')+(j+1)+' · '+(counts[j]>1?counts[j]+'개 함께 조정':counts[j]?'한 개 조정':'미배치')+(isKit()?' · 직접 회전 ':' · ')+state.rotation+'°';
    elCake('csZoom').value=Math.round(state.zoom*100);
    elCake('csPercent').textContent=elCake('csZoom').value+'%';
    const check=getOutputPreflight();
    elCake('csCheck').textContent=check.ok?elCake('resolutionTitle').textContent+' · '+check.text:check.title+' · '+check.text;
    elCake('csCheck').toggleAttribute('data-fail',!check.ok);
    const target=elCake('csIssue');
    let issue='',bad=-1;
    if(state.template!=='single'){
      for(let i=0;i<cells.length;i++){
        const c=cells[i],l=getCircleLayer(i),bleed=isKit()?6:0;
        const box={width:mmToPx((c.width||c.diameter)+bleed),height:mmToPx((c.height||c.diameter)+bleed)};
        const g=getTransformGeometry(isKit()?kitTransform(l,c):l,box);
        const name=isKit()?kitLabel(i):'원 '+(i+1);
        if(!check.ok && !isKit() && (!circleIntersectsImage(g)||(l.fitMode==='fill'&&!imageCoversTarget(g)))){
          issue=name+' · 빈 부분을 확인하세요';bad=i;break;
        }
        if(!issue&&DPI/g.scale<MIN_RECOMMENDED_DPI){
          issue=name+' · 흐리게 인쇄될 수 있어요';bad=i;
        }
      }
    }
    target.hidden=bad<0;
    target.dataset.index=String(bad);
    target.textContent=issue+' · 해당 사진 조정';
    const used=state.template==='single'?[]:cells.map((_,i)=>getCircleLayer(i)===state.layers[j]?i:-1).filter(i=>i>=0);
    elCake('csUse').textContent=isKit()?used.map(i=>{
      const layer=state.layers[j],cell=cells[i],turn=stripTurn(layer,cell);
      const angle=(layer.rotation+turn+360)%360;
      return kitLabel(i)+(turn?' · 자동 90°':'')+(state.rotation?' · 최종 '+angle+'°':'');
    }).join(' / ')||'배치할 칸을 아래에서 골라 주세요.':
      isStandardCircleJig()?'사진 크기를 유지하고 칼선 밖으로 배경을 '+ROUND_BLEED_MM+'mm 늘려요.'+
        (state.circleDiameterMm===35?' 겹치는 곳은 두 원의 중간까지만 채워요.':''):
      state.template==='circle'?'원 밖은 잘려요. 사진이 닿지 않는 부분은 배경 설정에 따라 채워요.':'';
    for(const b of root.querySelectorAll('[data-cell]')){
      const layer=getCircleLayer(Number(b.dataset.cell));
      const idx=state.layers.indexOf(layer);
      b.setAttribute('aria-pressed',String(idx===j));
      b.textContent=(isKit()?['①','②','③','④'][Number(b.dataset.cell)]:Number(b.dataset.cell)+1)+' · '+(idx+1);
      b.setAttribute('aria-label',(isKit()?kitLabel(Number(b.dataset.cell)):'원 '+(Number(b.dataset.cell)+1))+' 사진 '+(idx+1));
    }
  }
  function textPanel(){
    if(!isKit())return '';
    if(choice==='mix'&&!state.layers.length)return '<small>윗면 사진을 넣으면 띠지에는 글씨를 대신 넣을 수 있어요.</small>';
    const cells=kitCells();
    const options=cells.map((c,i)=>c.shape==='rectangle'?'<option value="'+i+'">'+kitLabel(i)+'</option>':'').join('');
    return '<details class="tile" id="csLetter"><summary>띠지 사진 대신 글씨 넣기</summary>'+
      '<label>적용할 띠지<select style="display:block;width:100%" id="csTextWhere"><option value="all">띠지 3개 모두</option>'+
      (state.layers.length?options:'')+'</select></label>'+
      '<label>문구<input style="display:block;width:100%;cursor:text" type="text" id="csText" maxlength="50" placeholder="예) 생일 축하해요"></label>'+
      '<div class="line"><label>글꼴 <select id="csFace"><option value="sans">고딕</option><option value="serif">명조</option></select></label>'+
      '<label>글자색 <input style="width:54px;padding:3px" id="csInk" type="color" value="#742340"></label></div>'+
      '<small>한 줄로 50자까지 입력하세요. 글씨 크기는 띠지에 맞춰 조절돼요. '+(choice==='mix'?'오른쪽 짧은 띠는 세로 90°, 아래 긴 띠는 가로로 들어가요.':'세로 띠에 맞춰 90° 돌려요.')+'</small>'+
      act('letter','글씨 적용','wide primary')+
      '<div id="csLetterNotice" role="status"></div></details>';
  }
  function textTargets(){
    const where=elCake('csTextWhere').value;
    return kitCells().flatMap((c,i)=>c.shape==='rectangle'&&(where==='all'||Number(where)===i)?[i]:[]);
  }
  function readText(){
    const values=textTargets().map(i=>getCircleLayer(i)?.stripText);
    const v=values.every(t=>t?.value===values[0]?.value&&t?.face===values[0]?.face&&t?.color===values[0]?.color)?values[0]:null;
    elCake('csText').value=v?.value||'';
    elCake('csInk').value=v?.color||'#742340';
    elCake('csFace').value=v?.face||'sans';
  }
  async function makeLabel(index,data){
    // Render one landscape artwork per die at 300 dpi. It follows the normal
    // strip orientation and output path, including the production copy.
    const cell=kitCells()[index],art=document.createElement('canvas');
    const w=art.width=Math.round(mmToPx(Math.max(cell.width,cell.height)+6));
    const h=art.height=Math.round(mmToPx(Math.min(cell.width,cell.height)+6));
    const ctx=art.getContext('2d');
    const face=data.face==='serif'?'"AppleMyungjo","Batang",serif':'"Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    let size=h*.52;
    ctx.font='bold '+size+'px '+face;
    size*=Math.min(1,(w-mmToPx(18))/Math.max(1,ctx.measureText(data.value).width));
    ctx.font='bold '+size+'px '+face;
    ctx.fillStyle=data.color;ctx.textAlign='center';ctx.textBaseline='middle';
    const metrics=ctx.measureText(data.value);
    ctx.fillText(data.value,w/2,h/2+((metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)||0)/2);
    const file=new File([await canvasBlob(art)],'띠지-문구-'+(index+1)+'.png',{type:'image/png'});
    const url=URL.createObjectURL(file),image=new Image();
    try{image.src=url;await image.decode()}finally{URL.revokeObjectURL(url)}
    return {id:'image-'+nextImageId++,image,originalFile:file,previewImage:createWorkingPreview(image,w,h),
      imageName:file.name,imageWidth:w,imageHeight:h,rotation:0,zoom:1,offsetXmm:0,offsetYmm:0,
      fitMode:'fit',autoStrip:true,stripText:data};
  }
  async function applyText(){
    if(!isKit()||imageBatchLoading||openingCake)return;
    const field=elCake('csText'),message=elCake('csLetterNotice');
    const data={value:field.value.trim(),color:elCake('csInk').value,face:elCake('csFace').value};
    if(!data.value||data.value.length>50){message.textContent='문구를 1~50자로 입력해 주세요.';field.focus();return}
    const targets=textTargets(),old=kitCells().map((_,i)=>getCircleLayer(i));
    const replaced=new Set(targets.map(i=>old[i]).filter(l=>l?.stripText));
    old.forEach((l,i)=>{if(!targets.includes(i))replaced.delete(l)});
    const keep=state.layers.filter(l=>!replaced.has(l));
    if(keep.length+targets.length>MAX_IMAGES){
      message.textContent='사진과 글씨를 합쳐 최대 8개예요. 쓰지 않는 사진을 먼저 빼 주세요.';return;
    }
    imageBatchLoading=true;root.inert=true;message.textContent='글씨를 맞추고 있어요.';
    try{
      const labels=await Promise.all(targets.map(i=>makeLabel(i,data)));
      syncActiveLayer();captureUndo();
      const ids={};
      old.forEach((l,i)=>{if(l)ids[i]=l.id});
      targets.forEach((i,k)=>{ids[i]=labels[k].id;locked.add(i)});
      state.activeLayerIndex=-1;state.layers=keep.concat(labels);state.circleAssignments=ids;
      activateLayer(keep.length);
    }catch(e){message.textContent='글씨를 만들지 못했어요. 문구를 확인해 주세요.';return}
    finally{imageBatchLoading=false;root.inert=false}
    show(3);notice('띠지 '+targets.length+'개에 글씨를 넣었어요. 문구를 다시 열어 변경할 수 있어요.');
  }
  function photoTools() {
    const count=state.layers.length;
    const cells=getTemplateCells();
    const multi=state.template!=='single'&&cells.length>1;
    let html=act('back','← 크기 다시 보기','minor')+'<h2 tabindex="-1">'+kinds[choice][0]+'</h2><p>'+spec(choice)+'</p>';
    if(count<cap())html+=act('add',count?'사진 더 넣기':'사진 선택하기',count?'wide':'primary wide');
    html+='<input type="file" id="csFiles" hidden multiple accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"><small>'+photoLimitHint()+'</small>';
    html+=textPanel();
    if(state.template==='circle'){
      const mode=elCake('ccwBackground').value;
      html+='<label>원형 여백 <select id="csBack">'+
        [['color','주변 배경색으로 채우기'],['edge','가장자리 늘리기'],['off','원본 유지']].map(([id,label])=>
          '<option value="'+id+'"'+(mode===id?' selected':'')+'>'+label+'</option>').join('')+'</select></label>';
    }
    if(!count){
      tools.innerHTML=html+'<p>'+(multi?'여러 장을 고르면 순서대로 나눠 넣어요. 사진 한 장은 모든 칸에 들어갑니다.':'사진을 넣은 뒤 위치와 크기를 조절할 수 있어요.')+'</p>';
      return;
    }
    html+='<div id="csSources">'+state.layers.map((_,i)=>'<button data-layer="'+i+'"><canvas width="100" height="100"></canvas><span></span></button>').join('')+'</div>'+
      '<div class="tile"><b id="csActive"></b><div class="bar">'+act('left','↶ 90° 왼쪽')+act('right','↷ 90° 오른쪽')+act('center','가운데')+'</div><small id="csUse"></small>'+
      '<div class="line"><label for="csZoom">확대</label><input type="range" id="csZoom" min="50" max="300" step="1"><span id="csPercent"></span></div>'+
      '<div class="bar">'+act('fit','전체 보이기')+act('fill','가득 채우기')+act('replace','사진 바꾸기')+act('remove','선택 사진 빼기')+'</div>'+
      '<input id="csReplace" type="file" hidden accept="image/jpeg,image/png,image/webp"></div>';
    if(multi){
      html+='<details id="csDetails"><summary>칸마다 사진 바꾸기</summary>'+
        '<small>사진을 먼저 고르고 바꿀 칸을 누르세요. 앞 숫자는 칸, 뒤 숫자는 사진 번호예요.</small>'+
        (isKit()?'<small>'+kitHelp()+'</small>':'')+
        '<div id="csMap" style="grid-template-columns:repeat('+(choice==='r35'?5:choice==='mix'?2:Math.min(3,cells.length))+',1fr)">'+
        cells.map((_,i)=>'<button data-cell="'+i+'"></button>').join('')+'</div>'+
        act('balance','다시 자동 배치')+'</details>';
    }
    html+='<button type="button" id="csIssue" data-act="issue" hidden></button><div id="csCheck" class="ready"></div><div class="bar">'+act('save','편집본 저장')+act('finish','완성본 확인 →','primary')+'</div>';
    tools.innerHTML=html;
    if(isKit()){
      const t=state.layers[state.activeLayerIndex];
      const where=elCake('csTextWhere');
      if(t?.stripText&&!kitCells().filter(c=>c.shape==='rectangle').every((_,i)=>{
        const saved=getCircleLayer(i+(choice==='mix'?1:0))?.stripText;
        return saved?.value===t.stripText.value&&saved.color===t.stripText.color&&saved.face===t.stripText.face;
      })){
        const i=cells.findIndex((c,i)=>c.shape==='rectangle'&&getCircleLayer(i)===t);
        if(i>=0)where.value=String(i);
      }
      readText();
    }
    tools.querySelectorAll('[data-layer] canvas').forEach((c,i)=>{
      const layer=state.layers[i], image=layer.previewImage||layer.image;
      const f=100/Math.max(layer.imageWidth,layer.imageHeight);
      const w=layer.imageWidth*f,h=layer.imageHeight*f;
      c.getContext('2d').drawImage(image,(100-w)/2,(100-h)/2,w,h);
    });
    updateControls();
  }
  function doneTools() {
    const review=getOutputPreflight();
    const unused=state.template==='single'?0:state.layers.filter(l=>!getTemplateCells().some((_,i)=>getCircleLayer(i)===l)).length;
    tools.innerHTML=act('back','← 사진 다시 보기','minor')+'<h2 tabindex="-1">완성본을 확인하세요</h2><p>'+spec(choice)+'</p>'+
      (review.ok?'':'<div class="ready" data-fail role="alert"><p id="csFixReason"></p>'+
        act('adjust','해당 사진 조정하기','wide')+'</div>')+
      '<p>점선은 인쇄되지 않아요. 사진이 잘리거나 여백이 남지 않는지 확인하세요.</p>'+
      '<div class="bar">'+act('save','편집본 받기')+act('png','인쇄용 PNG')+act('print','인쇄하기')+'</div>'+
      '<small>편집본(.cake)은 원본 사진을 포함해요. 파일을 받는 것만으로는 제작 요청이 접수되지 않아요.</small>'+
      '<div class="tile"><h2>케익살롱에 맡기기</h2><p>이미 주문하셨다면 주문번호와 수령인명을 준비하세요. 전송 전 확인을 거치며 결제는 별도예요.</p>'+
      (unused?'<p>사용하지 않은 사진 '+unused+'장도 포함돼요. 필요 없다면 먼저 빼 주세요.</p>':'')+
      '<p>주문 규격과 위 크기를 비교해 주세요. 전송할 사진과 글씨 파일 '+state.layers.length+'장</p><ol id="csReview"></ol>'+
      '<small>사진을 빼려면 목록에서 선택하세요. 24MiB를 넘으면 편집본을 저장하고 사진 용량을 줄여 주세요.</small>'+
      act('order','주문 · 제작 요청','primary wide')+act('consult','주문 전 상담','wide')+'</div>';
    if(!review.ok){
      elCake('csFixReason').textContent=review.title+' · '+review.text;
      for(const key of ['png','print','order','consult']){
        const b=tools.querySelector('[data-act="'+key+'"]');
        b.disabled=true;
        b.setAttribute('aria-describedby','csFixReason');
      }
    }
    state.layers.forEach((l,i)=>{
      const row=document.createElement('li'),b=document.createElement('button');
      const used=state.template==='single'||getTemplateCells().some((_,j)=>getCircleLayer(j)===l);
      b.type='button';b.textContent=l.imageName+(used?'':' · 미배치')+' · 확인/빼기';
      b.onclick=()=>{activateLayer(i);show(3)};
      row.append(b);elCake('csReview').append(row);
    });
  }
  function show(s) {
    step=s;notice('');
    canvas.inert = s!==3;
    elCake('csStart').hidden=s!==1;
    elCake('csBoard').hidden=s===1;
    Array.from(elCake('csSteps').children).forEach((e,i)=>e.setAttribute('aria-current',i===s-1?'step':'false'));
    if(s===2){
      mock.hidden=false;mount.hidden=true;
      elCake('csCaption').textContent='A4 세로 · 210 × 297mm';
      sizeTools();
    }
    if(s>=3){
      if(canvas.parentElement!==mount)mount.append(canvas);
      tools.replaceChildren();
      render();
      showPage();
      if(s===3)photoTools();else doneTools();
    }
    root.querySelector(s===1?'h1':'#csTools h2')?.focus({preventScroll:true});
    root.scrollIntoView({block:'start'});
  }

  const locked=new Set();
  async function addFiles(files) {
    if(!files.length||imageBatchLoading)return;
    if(files.length+state.layers.length>cap()){
      notice('이 배치에는 사진을 최대 '+cap()+'장까지 넣을 수 있어요. '+(cap()-state.layers.length)+'장 이하로 다시 선택해 주세요.');
      return;
    }
    if(locked.size&&!isKit()&&!confirm('사진을 추가하면 직접 지정한 칸을 다시 나눠 넣어요. 계속할까요?'))return;
    imageBatchLoading=true;
    root.inert=true;
    canvas.style.pointerEvents='none';
    const errors=[];
    const before=state.layers.length;
    try{
      notice('사진을 불러오고 있어요.');
      for(const f of files)if(!await loadSelectedImage(f))errors.push(f.name+' · '+
        (/\.hei[cf]$/i.test(f.name)?'JPG나 PNG로 바꿔 주세요.':fileMeta.textContent));
      if(state.layers.length>before){
        if(!isKit())locked.clear();
        distribute();
        activateLayer(before);
      }
    } finally {
      imageBatchLoading=false;
      root.inert=false;
      canvas.style.pointerEvents='';
      show(3);
      if(errors.length){
        notice(errors.join('\n'));
        elCake('csNotice').insertAdjacentHTML('beforeend',act('add','다른 사진 선택'));
      }else if(isKit()&&state.layers.length>before){
        const at=getTemplateCells().findIndex((_,i)=>getCircleLayer(i)===state.layers[before]);
        notice(at<0?'새 사진을 선택하고 칸마다 사진 바꾸기에서 배치할 칸을 골라 주세요.':
          '사진 '+(before+1)+' → '+kitLabel(at));
      }
    }
  }
  async function replacePhoto(file){
    if(!file||imageBatchLoading)return;
    const index=state.activeLayerIndex;
    imageBatchLoading=true;root.inert=true;
    try{
      const ok=await loadSelectedImage(file,index);
      show(3);
      if(!ok)notice(fileMeta.textContent);
    }finally{
      imageBatchLoading=false;root.inert=false;updateControls();
    }
  }
  function removePhoto() {
    const index=state.activeLayerIndex;
    if(state.template==='mix'&&getCircleLayer(0)===state.layers[index]&&state.layers.some(l=>l.stripText)){
      notice('윗면은 사진 바꾸기로 교체해 주세요. 띠지 글씨는 유지됩니다.');return;
    }
    if(index<0||!confirm('선택한 사진을 빼고 남은 사진을 다시 배치할까요?'))return;
    syncActiveLayer();
    state.layers.splice(index,1);
    state.activeLayerIndex=-1;
    locked.clear();
    if(isKit())kitCells().forEach((_,i)=>{
      const kept=state.layers.find(l=>l.id===state.circleAssignments[i]);
      if(kept?.stripText)locked.add(i);
    });
    distribute();
    if(state.layers.length)activateLayer(Math.min(index,state.layers.length-1));
    else {
      Object.assign(state,{image:null,previewImage:null,imageName:'',imageHeight:0,imageWidth:0});
      renderLayerList();
    }
    show(3);
  }
  function classic(){
    if(root.hidden)return;
    canvas.inert=false;
    home.append(canvas);
    root.hidden=true;
    document.body.classList.remove('cs-guided');
    window.scrollTo(0,0);
    configureCanvas();
  }
  function checkReady() {
    render();
    if(outputIsReady())return true;
    const result=getOutputPreflight();
    notice(result.title+' · '+result.text);
    elCake('csNotice').scrollIntoView({block:'nearest'});
    return false;
  }
  function request(kind) {
    if(!checkReady())return;
    cakeForm.elements.kind.value=kind;
    cakeForm.elements.kind.dispatchEvent(new Event('change'));
    elCake('cakeHeading').textContent=kind==='order'?'주문 후 제작 요청':'주문 전 상담';
    elCake('submitCake').click();
  }
  const actions={
    back:()=>show(step-1), apply:applyChoice, add:()=>elCake('csFiles').click(),
    letter:applyText,
    issue:()=>{
      const i=Number(elCake('csIssue').dataset.index);
      if(i<0)return;
      activateLayer(state.layers.indexOf(getCircleLayer(i)));render();
      elCake('csActive').scrollIntoView({block:'center'});
    },
    replace:()=>elCake('csReplace').click(),
    remove:removePhoto, save:()=>elCake('saveCake').click(),
    left:()=>setRotation(state.rotation-90),right:()=>setRotation(state.rotation+90),
    center:()=>{state.offsetXmm=state.offsetYmm=0;render()},
    fit:()=>setFitMode('fit'),fill:()=>setFitMode('fill'),
    balance:()=>{locked.clear();distribute();render()},
    // Reviewing is read-only. Keep preflight mandatory at each output action.
    finish:()=>show(4),
    adjust:()=>{
      show(3);
      const issue=elCake('csIssue');
      if(issue&&!issue.hidden)actions.issue();
      else elCake('csActive')?.scrollIntoView({block:'center'});
      notice('여백을 남기려면 ‘전체 보이기’를 선택하세요. 가득 채우려면 사진을 확대하고 위치를 맞춰 주세요.');
    },
    png:()=>{if(checkReady())elCake('downloadButton').click()},
    print:()=>{if(checkReady())elCake('printButton').click()},
    order:()=>request('order'),consult:()=>request('consult')
  };
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b||imageBatchLoading||openingCake)return;
    const d=b.dataset;
    notice('');
    if(d.kind){choice=d.kind;show(2)}
    else if(d.nudge){
      const input=elCake('csD'+d.at),v=input.valueAsNumber;
      const next=Math.round(((Number.isFinite(v)?v:0)+Number(d.nudge))*10)/10;
      if(next<5||next>206){notice('지름은 5~206mm 범위에서 조절해 주세요.');return;}
      input.value=String(next);
      input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    else if(d.qty){qty=Number(d.qty);sizeTools();elCake('csD0').focus({preventScroll:true})}
    else if(d.layer!==undefined){
      activateLayer(Number(d.layer));render();
      const l=state.layers[state.activeLayerIndex];
      if(isKit()&&l?.stripText){
        const i=kitCells().findIndex((c,i)=>c.shape==='rectangle'&&getCircleLayer(i)===l);
        if(i>=0){elCake('csTextWhere').value=String(i);readText();elCake('csLetter').open=true}
      }
    }
    else if(d.cell!==undefined){
      state.circleAssignments[d.cell]=state.layers[state.activeLayerIndex].id;
      locked.add(Number(d.cell));render();
    }
    else if(d.act)actions[d.act]();
  });
  root.addEventListener('keydown',e=>{
    if(e.target.dataset.size===undefined||!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    tools.querySelector('[data-at="'+e.target.dataset.size+'"][data-nudge="'+(e.key==='ArrowUp'?5:-5)+'"]').click();
  });
  root.addEventListener('input',e=>{
    const t=e.target;
    if(t.dataset.size!==undefined){sizes[Number(t.dataset.size)]=t.value;sizePreview()}
    if(t.id==='csZoom'){
      state.zoom=Number(t.value)/100;
      zoomInput.value=t.value;zoomOutput.value=t.value+'%';scheduleRender();
    }
  });
  root.addEventListener('change',e=>{
    if(e.target.id==='csTextWhere')readText();
    if(e.target.id==='csReplace')void replacePhoto(e.target.files[0]);
    if(e.target.id==='csBack'){
      const mode=elCake('ccwBackground');mode.value=e.target.value;
      mode.dispatchEvent(new Event('change'));return;
    }
    if(e.target.id==='csFiles'){
      const files=Array.from(e.target.files);
      e.target.value='';
      void addFiles(files);
    }
  });
  elCake('csClassic').onclick=classic;
  elCake('csOpen').onclick=()=>elCake('openCake').click();
  elCake('csResume').textContent='이 기기에서 이어하기 · 같은 계정과 브라우저에서 7일 이내';
  elCake('csResume').onclick=()=>elCake('resumeCake').click();
  const syncResume=()=>{elCake('csResume').hidden=elCake('resumeCake').hidden};
  new MutationObserver(syncResume).observe(elCake('resumeCake'),{attributes:true,attributeFilter:['hidden']});
  syncResume();
  new MutationObserver(()=>notice(elCake('cakeStatus').textContent)).observe(elCake('cakeStatus'),{childList:true});
  root.addEventListener('cs:loaded',()=>{
    if(!isKit()||!state.layers.some(l=>l.stripText)||location.hash.startsWith('#receipt-'))return classic();
    choice=state.template;applied=choice+'-';locked.clear();
    kitCells().forEach((_,i)=>{if(getCircleLayer(i)?.stripText)locked.add(i)});
    root.hidden=false;document.body.classList.add('cs-guided');show(3);
  });
  root.addEventListener('cs:render',updateControls);
  elCake('csCards').innerHTML=Object.entries(kinds).map(([k,[name,desc]])=>
    '<button data-kind="'+k+'" aria-label="'+name+'">'+sheet(k,true)+'<b>'+name+'</b><small>'+desc+'</small></button>').join('');
  if(!location.hash.startsWith('#receipt-')){
    root.hidden=false;
    document.body.classList.add('cs-guided');
    show(1);
  }
})();
