"""Apply to a disposable copy of the Dec 16 Pro assets, after build.py."""
from pathlib import Path
import sys
from hashlib import sha256

here = Path(__file__).resolve().parent
root = Path(sys.argv[1]).resolve()
source = {}
for line in """54b78b9cf7f66d2e14ed3f49b101872d3ebf12a5aa2f6a5ffd1c370243222050  index.html
7db012f83a8c696f18b5276ed69cff650e21228a5da20f0084dd983b2536d4f5  workspace.mjs
43e3fa03fea12cfe9a90498dfb9ff49d1fb7b4edc1ffc9d8c34a82ef1e61ad4b  workspace.css
25cdb1f52350f128e7f0648c64b9c8c2316b40eff2c624eca02ea047bd65c135  pro-core-20261112j1.mjs
dbbd8ecbd23008a5be08a90b42b0e56e3455d708f9166fa48762057ea67a79ab  pro-features-20261112j1.mjs""".splitlines():
    digest, name = line.split()
    path = root/name
    if path.is_symlink() or sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError("Unexpected asset " + name)
    source[name] = path.read_text()


def sub(a, b):
    global s
    if s.count(a) != 1:
        raise ValueError("Unexpected anchor " + a[:65])
    s = s.replace(a, b)


file = 'pro-core-20261112j1.mjs'
s = source[file]
# The photo list has no count limit. Retain memory and file integrity checks
# for malformed projects and decompression bombs.
sub('images.length>20||','')
sub("if(total>22*1024*1024)throw Error('사진 합계는 프로젝트 저장 기준 22MB 이하로 선택해 주세요.');",
    "if(total>240*1024*1024)throw Error('편집본의 메모리 안전 범위를 넘었습니다. 사진을 나눠 저장해 주세요.');")
sub("if(bytes.length>15*1024*1024)throw Error('이미지는 15MB 이하로 선택해 주세요.');",
    "if(bytes.length>180*1024*1024)throw Error('브라우저에서 안전하게 열기 어려운 파일입니다.');")
sub("w*h>16000000)throw Error('1600만 화소 이하 이미지를 선택해 주세요.');",
    "w>32767||h>32767||w*h>100000000)throw Error('사진의 해상도가 디코더의 안전 범위를 넘습니다.');")
sub('5,6,7].includes', '5,6,7,8].includes')
sub('if(input.version===7)', 'let photoCaptions;\n  if(input.version>=7)')
sub('textSlots=input.textSlots.map(slot=>{', 'const cleanText=slot=>{')
sub('return {...TEXT_DEFAULTS,...clean};\n    });', """return {...TEXT_DEFAULTS,...clean};
    };
    textSlots=input.textSlots.map(cleanText);
    if(input.version===8){
      const list=input.photoCaptions;
      if(!Array.isArray(list)||list.length!==cells.length)throw Error('띠지 문구 수를 확인하세요.');
      photoCaptions=list.map((caption,i)=>{
        if(caption===null)return null;
        if(options.style!=='ribbon'&&!(cells[i].shape==='rectangle'&&
          ['circle-130-strip-mix','vertical-60x275-3'].includes(options.jigId)))
          throw Error('띠지 전용 설정입니다.');
        return cleanText(caption);
      });
    }""")
sub('version:input.version,...', 'version:input.version,...(photoCaptions?{photoCaptions}:{}),...')
source[file] = s

file = 'pro-features-20261112j1.mjs'
s = source[file]
sub('const text=itemText(d.text,i,production.batchNames),maxWidth=', """if(project.photoCaptions?.[i]){
      if(!d.text.trim()&&!production.batchNames[i])add('strip-empty','error',String(i+1)+'번 띠지 문구를 입력하세요.');
      if(cell.height>cell.width)cell={...cell,width:cell.height,height:cell.width};
    }
    const text=itemText(d.text,i,production.batchNames),maxWidth=""")
source[file] = s

file = 'workspace.mjs'
s = source[file]
sub('const before=sc.getImageData(0,0,sw,sh),p=workspaceBuffer(before.data);', """const before=sc.getImageData(0,0,sw,sh);
   if(mode==='color'){
    sc.fillStyle=sheetEdgeColor(before);sc.fillRect(0,0,sw,sh);
   }else{
   const p=workspaceBuffer(before.data);""")
sub("mode==='color'?0:1);if(n<0)", "1);if(n<0)")
sub('finally{rust.ccwork_free(p);}\n   tile=', 'finally{rust.ccwork_free(p);}\n   }\n   tile=')

sub("from './pro-core-20261112j1.mjs'", "from './pro-core-20261112j1.mjs?v=20261218pro'")
sub("if(images.length+files.length>20)throw Error('사진은 최대 20장까지 추가할 수 있습니다.');",
    """const encoded=images.reduce((n,v)=>n+v.data.length,0)+files.reduce((n,f)=>n+4*Math.ceil(f.size/3)+32,0);
  if(encoded>240*1024*1024)throw Error('편집본 메모리가 부족합니다. 사진을 나눠 저장해 주세요.');""")
sub("if(f.size>23*1024*1024)throw Error('프로젝트는 23MB 이하로 선택해 주세요.');",
    "if(f.size>256*1024*1024)throw Error('브라우저에서 안전하게 열 수 없는 크기입니다.');")
start=s.index('async function decode(file)')
end=s.index('async function restore(raw)',start)
s=s[:start]+"""// Bound decoded working memory separately from original project data.
const pixelBudget=(navigator.deviceMemory && navigator.deviceMemory<=4 ? 80 : 160)*1000000;
async function decode(file,used){
 if(file.size>180*1024*1024)throw Error('브라우저에서 안전하게 열기 어려운 파일입니다.');
 const [w,h]=validateImageBytes(new Uint8Array(await file.arrayBuffer()));
 if(used+w*h>pixelBudget)throw Error('사진을 원본 해상도로 열 메모리가 부족합니다. 편집본을 저장하고 나눠 열어 주세요.');
 const bitmap=await createImageBitmap(file);
 if(bitmap.width*bitmap.height!==w*h){bitmap.close();throw Error('이미지 크기를 확인할 수 없습니다.');}
 return bitmap;
}
"""+s[end:]
sub('bitmap=await decode(blob);','bitmap=await decode(blob,pixels);')
sub('bitmap=await decode(f);','bitmap=await decode(f,pixels);')
limit="if(pixels>32000000)throw Error('사진 전체는 3200만 화소 이하로 선택해 주세요.');"
if s.count(limit)!=2: raise ValueError('Unexpected photo limits')
s=s.replace(limit,'')
sub('photos.push(...decoded)','photos=photos.concat(decoded)')
sub("status('프로젝트를 복원했습니다.');", "syncStart();status('프로젝트를 복원했습니다.');")

sub('let textSlots=[];', 'let textSlots=[];\n'+(here/'strips.js').read_text())
sub('version:7,textSlots:', '...(photoCaptions.some(Boolean)?{version:8,photoCaptions:[...photoCaptions]}:{version:7}),textSlots:')
sub('syncDesignControls(p.design);textSlots=p.', 'syncDesignControls(p.design);photoCaptions=p.photoCaptions??[];textSlots=p.')
sub('function values(){return Object.fromEntries(', """function values(){
 if(style==='circle'&&!fixedJig())$('height').value=$('width').value;
 return Object.fromEntries(""")
sub('function optionsUI(){alignImages();', """function optionsUI(){alignImages();
 photoCaptions=current.cells.map((_,i)=>stripAt(i)?photoCaptions[i]??null:null);
 $('width').step=current.options.style==='circle'&&!fixedJig()?'5':'0.5';
 $('circleStep').hidden=current.options.style!=='circle'||!!fixedJig();
 $('formatControls').classList.toggle('fixed',!!fixedJig());
 """)
sub('textSlots=current.cells.map(()=>lettering(design()));production.batchNames', 'photoCaptions=[];textSlots=current.cells.map(()=>lettering(design()));production.batchNames')
sub("function imageUI(){", "function imageUI(){syncStripUI();")

sub('historyButtons();syncTextControls();for', 'historyButtons();syncTextControls();if(current)syncStripUI();for')
sub('photo=slotPhoto(selected);', 'photo=visiblePhoto(selected);')
sub('if(slotPhoto(hit)&&', 'if(visiblePhoto(hit)&&')
sub('const cellPhoto=slotPhoto(i);', 'const cellPhoto=visiblePhoto(i);')
sub('images:current.cells.map((_,i)=>slotPhoto(i))', 'images:current.cells.map((_,i)=>visiblePhoto(i))')
sub('if(text)drawDesignText(ctx,text,d,c,production.safeInset);','if(text)writeLettering(ctx,text,d,c,i);')
sub('const showSample=!output &&', 'const showSample=!output && !photoCaptions.some(Boolean) &&')
sub('function linkedPhotoSlots(){if(', 'function linkedPhotoSlots(){if(stripPage()||')
sub('''const slots=!images.length?current.cells.map((_,i)=>i%added.length):[...imageSlots];
  if(images.length)slots[selected]=start;''','''const previous=imageSlots,slots=addedSlots(start,next.length);''')
sub("  imageUI();draw($('preview'));status(`사진", "  fitAssigned(previous);status(`사진")
sub("checkpoint();imageSlots[selected]=$('cellImage')", "checkpoint();const previous=imageSlots.slice();imageSlots[selected]=$('cellImage')")
sub("Number($('cellImage').value);imageUI();draw($('preview'));", "Number($('cellImage').value);fitAssigned(previous);")
sub("imageSlots=current.cells.map((_,i)=>i%images.length);imageUI();draw($('preview'));", "imageSlots=sheetSlots(images.length);fitAssigned([],true);")
sub("imageSlots=current.cells.map(()=>imageSlots[selected]??null);imageUI();draw($('preview'));status('선택한 칸의 사진을 모든 칸에 적용했습니다.');",
    "imageSlots=current.cells.map((_,i)=>mixedSheet()&&!i?imageSlots[0]:imageSlots[selected]??null);fitAssigned([],true);status('사진을 반복했습니다.');")
sub("const id=$('jigSelect').value,options=", "const id=$('jigSelect').value;if((current.options.jigId??'')===id)return;const options=")
sub('selected=0;production.batchNames=[];dirty=false;syncProductionUI();optionsUI();',
    '''selected=0;production.batchNames=[];dirty=false;syncProductionUI();
    if(stripPage()){
      imageSlots=sheetSlots(images.length);
      current.cells.forEach((_,i)=>{if(stripAt(i)&&slotPhoto(i))imageTransforms[i]=stripFit(i,slotPhoto(i));});
    }
    optionsUI();''')
sub('function draw(target,output=false){', (here.parent/'cut-arcs.js').read_text()+
    '\nfunction draw(target,output=false){')
sub(' drawWorkspaceRecipient(ctx);if(output)', ' drawCutArcs(ctx,jig,1,feedY());drawWorkspaceRecipient(ctx);if(output)')
sub("return {recipient:'',fill:'off'", "return {recipient:'',orderer:'',fill:'off'")
sub("typeof v.recipient!=='string'", """(v.orderer!==undefined && (typeof v.orderer!=='string' || Array.from(v.orderer).length>32)) ||
    typeof v.recipient!=='string'""")
sub("return {recipient:v.recipient.normalize", "return {orderer:(v.orderer||'').normalize('NFC').trim(),recipient:v.recipient.normalize")
sub("validateWorkspace({recipient:$('workspaceRecipient')", "validateWorkspace({orderer:$('workspaceOrderer')?.value||'',recipient:$('workspaceRecipient')")
sub("$('workspaceRecipient').value=v.recipient;", """$('workspaceRecipient').value=v.recipient;
 if($('workspaceOrderer'))$('workspaceOrderer').value=v.orderer||'';""")
sub("['workspaceRecipient','workspaceFill'])$(id).addEventListener(id==='workspaceRecipient'?",
    "['workspaceRecipient','workspaceOrderer','workspaceFill'])$(id)?.addEventListener(id!=='workspaceFill'?")
sub('function workspaceLabel(){', '''function proPrintNames(){
 const {recipient,orderer}=workspaceValues();
 printNameText(recipient,orderer); // Keep the shared per-field validation.
 return [recipient && '수령인 '+recipient,orderer && '주문자 '+orderer].filter(Boolean).join('　');
}
function workspaceLabel(){''')
sub('const name=workspaceValues().recipient;if(!name)return null;', 'const name=proPrintNames();if(!name)return null;')
start=s.index(' const data=new Float32Array(rows)',s.index('function workspaceLabel()'))
end=s.index('function workspacePreflight()',start)
s=s[:start]+''' // Reserve the full enlarged line height through the normal collision checks.
 const mixed=mixedSheet(), count=Array.from(name).length;
 const available=(mixed?147:current.pageHeight-5)-11;
 const step=Math.min(4.9,available/count);
 const cells=Math.ceil(count*step/4.2);
 const box=rightLabelBox(rust,rows,current.pageWidth,current.pageHeight,'x'.repeat(cells),mixed);
 const font=Math.min(4.2,step*.86,box[2]);
 if(font<2.6||box[1]+count*step>(mixed?147:current.pageHeight-5))
  throw Error('두 이름이 인쇄 여백보다 깁니다. 이름 길이를 확인하세요.');
 box[4]=font;box[5]=step;
 return box;
}
'''+s[end:]
start=s.index(' const recipient=workspaceValues().recipient;',s.index('function drawWorkspaceRecipient'))
end=s.index('const [x,y,w,,font,line]=workspaceLabel()',start)
s=s[:start]+''' try{
 const {recipient,orderer}=workspaceValues(), text=proPrintNames();
 const hint=$('recipientPreview');
 hint.textContent=[recipient && '수령인: '+recipient,orderer && '주문자: '+orderer].filter(Boolean).join(' · ');
 hint.hidden=!text;if(!text)return;
 '''+s[end:]
sub('Array.from(workspaceValues().recipient).forEach','Array.from(text).forEach')
sub("ctx.textBaseline='top';ctx.font='600 '+font+'px sans-serif'", "ctx.textBaseline='middle';ctx.font='600 '+font+'px sans-serif'")
sub('x+w/2,y+.3+i*line,font','x+w/2,y+(i+.5)*line,font')
source[file] = s

file = 'index.html'
s = source[file]
sub('workspace.css?v=2026111503','workspace.css?v=20261218pro')
sub('15MB·1600만 화소 이하.', '사진 수 제한 없이 추가할 수 있어요. 기기 메모리에 따라 큰 파일은 나눠 작업하세요.')
sub('workspace.mjs?v=20261207feed1','workspace.mjs?v=20261218names')
sub('수령인과 원형 배경','수령인·주문자와 원형 배경')
sub('이미지와 입력한 수령인 이름이 포함됩니다.', '이미지와 입력한 수령인명·주문자명이 포함됩니다.')
sub('배송정보에서 확인한 수령인<input id="workspaceRecipient"', '<span>수령인명</span><input id="workspaceRecipient"')
sub('오른쪽 상단에 세로로 표시"></label>', '''오른쪽 위 세로 표기"></label>
<label>주문자명 (선택)<input id="workspaceOrderer" maxlength="32" autocomplete="off" placeholder="수령인 아래에 표시"></label>''')
sub('<details class="setup-details" open><summary>용지·도형 규격</summary>','<div class="setup-details">')
sub('</details></details><p id="status"', '</details></div><p id="status"')
sub('<details class="bottom-panel"', '<section class="bottom-panel"')
sub(' open><summary>글자·이름·브랜드 설정</summary>', '>')
sub('</div></div></details>\n<aside','</div></div></section>\n<aside')
sub('<label><span id="widthLabel">', '''<div class="widthField"><label><span id="widthLabel">''')
sub('value="190"></label>', '''value="190"></label><div id="circleStep" hidden>
<button type="button" data-delta="-5" aria-label="지름 0.5cm 줄이기">−</button>
<span>0.5cm</span><button type="button" data-delta="5" aria-label="지름 0.5cm 늘리기">+</button></div></div>''')
sub('<label>글자 적용 대상', '''<div class="textRow"><label>글자 적용 대상''')
sub('<p style="margin:6px 0 10px;color:#713b4d;font-size:13px">문구와 서식은 선택한 칸에만 적용됩니다.</p>', '''<label id="stripTools" hidden>띠지 내용<select id="stripMode">
<option value="photo">사진 + 문구</option><option value="type">글씨로 대체</option></select></label>''')
sub('<button id="copyTextAll"', '''</div><div class="copyRow"><button type="button" id="stripAll">모든 띠지에 글씨 적용</button><button id="copyTextAll"''')
sub('이 칸의 문구·서식을 전체에 적용</button>', '문구·서식 전체 복사</button></div>')
sub('<p id="imageSummary"', '''<p id="stripHint" hidden></p><button id="autoFitStrip" hidden type="button">띠지 방향·크기 자동 맞춤</button><p id="imageSummary"''')
sub('id="imageNumbers" type="checkbox"', 'id="imageNumbers" type="checkbox" checked')
# Keep secondary tools accessible outside the preview, without disclosure widgets.
sub('<details id="jigDetails"', '<section id="jigDetails"')
sub('<summary>주문 규격 확인 <span>도면 좌표·bleed·출력 주의사항</span></summary>', '<h3>주문 규격 확인</h3>')
sub('</details></div><p id="status"', '</section></div><p id="status"')
start = s.index('<details class="showcase"')
end = s.index('<div class="workspace-heading">',start)
examples = s[start:end].replace('<details','<section').replace('</details>', '</section>')
examples = examples.replace('<summary>예시·템플릿 펼치기</summary>','').replace('<summary>', '<h3>').replace('</summary>', '</h3>')
s = s[:start] + s[end:]
sub('</main>', '</main>'+examples)
source[file] = s
source['workspace.css'] += '\n'+(here/'desk.css').read_text()
source['workspace.mjs'] += '\n'+(here.parent/'edge-color.js').read_text()+'\n'+(here/'start.js').read_text()
source['workspace.css'] += '\n'+(here/'start.css').read_text()
for name, content in source.items():
    (root/name).write_text(content)
