from pathlib import Path
from hashlib import sha256
import zipfile, sys, os
os.chdir(Path(__file__).resolve().parent)
if not __debug__: raise RuntimeError("Run without -O")
src=Path(os.environ['STUDIO_BASELINE'])
rel=Path('release')
rel.mkdir(exist_ok=True)
def original(p,h):
 b=p.read_bytes()
 assert sha256(b).hexdigest()==h
 return b.decode()
s=original(src/'free.html','56cec2e8261390f1024b676122470d443b2bb884b6031869ad6922d8b7a0ce46')
def change(a,b,n=1):
 global s
 assert a in s,a
 s=s.replace(a,b,n)
jigs=original(src/'pro-jigs-20261112j1.mjs','6660b14583473d0ee5844ed97f57082b6c59d0ac547d8e8f74fc7c2d487b2f76')
js="const cakeJigs=(()=>{\n"+jigs.replace('export ','')+"\nreturn {getFixedJig,fixedJigOptions,clipJigCell}})();\n"+Path('jig.js').read_text()
change('    let nextImageId = 1;',js+'\n    let nextImageId = 1;')
change('13cm · Center','130mm 원형 · 13cm',2)
change('13cm 원형</button>','''130mm 원형</button>
              <button class="template-button kit" type="button" data-template="strip" aria-pressed="false">띠지 3개</button>
              <button class="template-button kit" type="button" data-template="mix" aria-pressed="false">130mm 원형 + 띠지</button>''')
change('state.template === "single" || (state.circlePresetId','isKit() || state.template === "single" || (state.circlePresetId')
change('panel.hidden = state.template !== "circle";','''panel.hidden = !isKit() && state.template !== "circle";
      panel.querySelector("strong").textContent=isKit()?"칸별 이미지 · 재단 위치 고정":"원형별 지름·이미지";
      panel.querySelector("details").hidden=isKit();''')
change('getElementById("circleAssignmentSummary").textContent = state.layers.length','getElementById("circleAssignmentSummary").textContent = isKit()?kitHelp():state.layers.length')
change('JSON.stringify([state.pageSize, state.orientation','JSON.stringify([state.template, state.pageSize, state.orientation')
change('label.textContent = '+'\x60원형','label.textContent = isKit()?kitLabel(index):\x60원형')
change('select.setAttribute("aria-label", \x60원형','select.setAttribute("aria-label", isKit()?kitLabel(index):\x60원형')
change('edit.setAttribute("aria-label", \x60원형','edit.setAttribute("aria-label", isKit()?kitLabel(index)+" 조정":\x60원형')
change('row.append(label, edit);','row.append(label, edit); if(isKit()){list.append(row);return;}')
change('announce(\x60원형 $'+'{index + 1}에','announce(isKit()?kitLabel(index)+" 이미지 변경":\x60원형 $'+'{index + 1}에')
change('announce(\x60원형 $'+'{index + 1}의','announce(isKit()?kitLabel(index)+" 이미지 조정":\x60원형 $'+'{index + 1}의')
# Keep saved and explicitly assigned cells intact in the classic Free view.
change('return explicit || state.layers[cellIndex % state.layers.length] || null;', '''if (!explicit && state.template==="mix" && state.layers.length>1 &&
          cellIndex>=state.layers.length && state.layers.every(layer=>layer.autoStrip)) {
        const top=state.circleAssignments[0]||state.layers[0].id;
        return [...state.layers].reverse().find(layer=>layer.id!==top);
      }
      return explicit || state.layers[cellIndex % state.layers.length] || null;''')
change('function getTemplateCells() {','function getTemplateCells() {\n      if(isKit())return kitCells();')
change('function getTargetSizePx() {','function getTargetSizePx() {\n      if(isKit()){const c=kitCells().find((v,i)=>getCircleLayer(i)===state.layers[state.activeLayerIndex])||kitCells()[0];return {width:mmToPx(c.width+6),height:mmToPx(c.height+6)}}')
change('if (!layers.length) {','if(isKit()){paintKit(targetContext,guides,preview);} else if (!layers.length) {')
# Extend the rendered background only. Keep office-only staff proofs unchanged.
change('if (guides && state.showSafeArea) {','''if (layers.length && isStandardCircleJig() && !location.hash.startsWith('#receipt-staff-')) {
        extendRoundBackground(targetContext, getTemplateCells(), preview);
      }
      if (!isKit() && guides && state.showSafeArea) {''')
change('fixedSize.textContent = "표준 지그 · 지름과 위치 고정 · 이미지 조정 가능";',
       '''fixedSize.textContent = location.hash.startsWith('#receipt-staff-')
            ? "표준 지그 · 지름과 위치 고정 · 이미지 조정 가능"
            : "재단 위치 고정 · 칼선 밖 배경 최대 " + ROUND_BLEED_MM + "mm";''')
# Keep the label engine and form in the same versioned private document.
marks = Path('../cut-arcs.js').read_text() + '\n' + Path('../edge-color.js').read_text()
change('function renderArtwork(targetCanvas, options = {}) {',
       marks+'\n    function renderArtwork(targetCanvas, options = {}) {')
change('window.cncOfficeTools?.drawRecipient(targetContext);', '''if (layers.length) {
        const jig = state.template === 'mix' ? kit() : isStandardCircleJig()
          ? cakeJigs.getFixedJig('round-'+state.circleDiameterMm+'-a4') : null;
        drawCutArcs(targetContext, jig, mmToPx(1));
      }
      window.cncOfficeTools?.drawRecipient(targetContext);''')
change('주문 편집 · 수령인 저장','주문 편집 · 오른쪽 위 세로 표기')
change('이름 입력 시 오른쪽 상단 세로 표기"></div>', '''수령인명"></div>
            <div class="field"><label for="ccwOrderer">주문자명 (선택)</label><input id="ccwOrderer" type="text" maxlength="32" autocomplete="off" placeholder="수령인 아래에 표시"></div>''')
office = original(src.parent/'tests/office-tools.js','545f0e0f80074ef75dee406bf6ce2c66675761cb8208846391c68b6934b2e033')
def patch_office(a,b):
 global office
 assert office.count(a)==1,a
 office=office.replace(a,b)
patch_office("from './circle-fill-engine.js", "from '/designer/circle-fill-engine.js")
office=office[:office.index('function labelBox()')] + '''const orderer=document.getElementById('ccwOrderer');
const label=()=>printNameText(name(),orderer.value);
function labelBox() {
  filename('');
  const page=adapter.getPageSize();
  return rightLabelBox(rust,obstacles(),page.width,page.height,label(),adapter.state.template==='mix');
}
''' + office[office.index('const tools={'):]
patch_office('const before=sc.getImageData(0,0,sw,sh),p=buffer(before.data);', """const before=sc.getImageData(0,0,sw,sh);
        if(ui.mode.value==='color'){
          sc.fillStyle=sheetEdgeColor(before);sc.fillRect(0,0,sw,sh);
        }else{
        const p=buffer(before.data);""")
patch_office("ui.mode.value==='color'?0:1);", "1);")
patch_office('} finally {rust.ccwork_free(p);}\n        tile=', '} finally {rust.ccwork_free(p);}\n        }\n        tile=')
patch_office('recipientActive:()=>Boolean(name())','recipientActive:()=>Boolean(name() || orderer.value.trim())')
patch_office('if(name()){try{labelBox();','if(tools.recipientActive()){try{labelBox();')
patch_office('if(!name())return;', 'if(!tools.recipientActive())return;')
patch_office('Array.from(name()).forEach','Array.from(label()).forEach')
patch_office("ui.name.addEventListener('input'", "for (const field of [ui.name,orderer]) field.addEventListener('input'")
patch_office('수령인 이름은 이 작업에서만 사용합니다.', '수령인·주문자 순서로 인쇄하며 같은 이름은 한 번만 표시합니다.')
change('type="module" src="/designer/office-tools.js?v=20261115a"></script>', 'type="module">\n'+office+'\n</script>')
change('if (scaleBar) drawScaleBar','if (scaleBar && !isKit()) drawScaleBar')
change('repeatLabel.textContent = state.template','repeatLabel.textContent = isKit()?kit().sizeLabel:state.template')
change('function getTemplateLabel() {','function getTemplateLabel() { if(isKit())return kit().sizeLabel;')
change('const templateName = state.template','const templateName = isKit()?kit().sizeLabel:state.template')
change('const templateSlug = state.template','const templateSlug = isKit()?kit().id:state.template')
change('if (state.template === "circle" && activePointers.size === 0)','if ((isKit() || state.template === "circle") && activePointers.size === 0)')
change('findIndex((cell) => Math.hypot(point.x','findIndex((cell) => isKit()?Math.abs(point.x-mmToPx(cell.x))<=mmToPx(cell.width/2)&&Math.abs(point.y-mmToPx(cell.y))<=mmToPx(cell.height/2):Math.hypot(point.x')
change('function render() {','''function render() {
      document.getElementById("scaleBarInput").disabled=isKit();
      document.querySelector('input[name="orientation"][value="landscape"]').disabled=isKit();
      if(isKit())document.getElementById("scaleBarInput").checked=false;''')
change('state.template = button.dataset.template;','''const wasKit=isKit();state.template = button.dataset.template;
        if(isKit()||wasKit)state.circleAssignments={};
        if(isKit()){state.pageSize="A4";state.orientation="portrait";state.showScaleBar=false;
          document.querySelector('input[name="orientation"][value="portrait"]').checked=true;
          document.getElementById("ccwBackground").value="off";
        }''')
change('if (state.template === "circle" && state.circleLayoutMode === "standard") configureCanvas();','if (isKit() || (state.template === "circle" && state.circleLayoutMode === "standard")) configureCanvas();')
change('state.template = settings.template === "circle" ? "circle" : "single";','state.template = ["strip","mix","circle"].includes(settings.template)?settings.template:"single";')
change('function getOutputPreflight() {','''function getOutputPreflight() {
      if(isKit() && state.image && !customCircleDirty && !individualSizeDrafts.size){
        const oc=window.cncOfficeTools?.preflight(); if(oc&&!oc.ok)return oc;
        const fit=kitCells().some((c,i)=>getCircleLayer(i)?.fitMode==="fit");
        return {ok:true,tone:fit?"neutral":"good",title:kit().sizeLabel,text:fit?"맞춤 모드는 여백이 생길 수 있습니다. 전체 인쇄는 채우기를 선택하세요.":"점선은 재단 위치입니다. 저장할 때는 표시되지 않습니다."}
      }''')
change('const layer = {\n          id: \x60image-', 'const layer = {\n          originalFile:file.type?file:new File([file],file.name,{type:header.type}),\n          id: \x60image-')
change('localStorage.setItem("cnc-designer-settings-v1", JSON.stringify(settings));','try{localStorage.setItem("cnc-designer-settings-v1", JSON.stringify(settings));}catch{};void autoCake();')
change('불러온 이미지는 이 기기 안에서만 처리되며 서버로 자동 전송되지 않습니다.', '사진은 이 기기에 임시저장됩니다. 제작 요청에 동의하고 전송할 때만 서버에 보냅니다. 공용 기기에서는 복구본을 지워 주세요.')
change('로컬 처리 · Local only','사진·파일명 보호')
change('편집 시작, 이미지 추가, PNG 저장','편집 시작, 이미지 추가, 편집본 및 PNG 저장 요청')
change('if (isStandardCircleJig()) { state.pageSize', 'if(isKit())state.showScaleBar=false; if (isKit()||isStandardCircleJig()) { state.pageSize')
change('if(isKit())document.getElementById("scaleBarInput").checked=false;', 'if(isKit())document.getElementById("scaleBarInput").checked=false; if(fileMeta.dataset.cakeReload) fileMeta.textContent=state.layers.length+"장 · "+getTemplateLabel();')
change('출력 후 50mm 검증선을 확인하세요.', '검증선을 켠 경우 인쇄 후 50mm인지 확인하세요.')
change('편집본 및 PNG 저장 요청 및 인쇄 요청 횟수', '편집본 저장 요청, PNG 저장 및 인쇄 횟수')
change('기존 기록을 삭제하면 로그아웃됩니다.', '이용 기록을 지우면 로그아웃됩니다. 제작 요청과 이 기기의 복구본은 별도입니다.')
change('설정 자동 저장 완료 · 이미지 원본은 저장하지 않음','설정 저장 · 원본 보관은 편집본 저장을 이용하세요')
change('localStorage.removeItem("cnc-designer-settings-v1");','try{localStorage.removeItem("cnc-designer-settings-v1");}catch{}')
change('    restoreStudioSettings();',Path('project.js').read_text()+'\n'+Path('staff.js').read_text()+'\n    restoreStudioSettings();')
change('<p class="file-meta" id="fileMeta">','''<div class="cakeRow"><button class="tool-button" type="button" id="openCake">편집본 열기</button><button class="tool-button" type="button" id="saveCake">편집본 저장</button></div>
<input hidden type="file" accept=".cake,.json" id="cakeFile">
<div class="cakeRow"><button type="button" hidden id="resumeCake" class="tool-button">이전 편집 복구</button><button type="button" hidden id="forgetCake" class="tool-button">복구본 지우기</button></div>
<small id="cakeStatus" role="status"></small>
<p class="file-meta" id="fileMeta">''')
change('<button id="downloadButton"', '''<button class="secondary-button" type="button" id="saveCake2">편집본 저장 · 다시 수정하기</button>
          <button id="downloadButton"''')
change('<button id="printButton"', '''<button id="submitCake" type="button" class="primary-button">케익살롱에 제작 요청하기</button>
<button id="printButton"''')
change('</head>',Path('style.html').read_text()+'</head>')
change('<body>','<body>'+Path('dialog.html').read_text())

change('설정 자동 저장 · 이미지는 저장하지 않음','이미지까지 보관하려면 편집본으로 저장하세요')
change('‘PNG 저장’으로','‘편집본 저장’으로 작업을 보관하거나 ‘PNG 저장’으로')
change('Save this design and work faster next time — join Cake Salon Pro early access.', 'Use the project button to keep an editable copy.')
# Free guided editor. Keep legacy preset clipping intact for saved .cake projects.
easy = Path('easy.html').read_text()
change('</head>', easy[:easy.index('</style>')+8]+'\n</head>')
change('  <main>', easy[easy.index('<section id="csEasy"'):]+'  <main>')
start = s.index('<details class="footer-details">')
end = s.index('<div class="footer-legal">', start)
logo = Path('cnc.svg').read_text().strip()
assert logo.count('<path ') == 23 and 'viewBox="84 144 104 70"' in logo
s = (s[:start]+'<a class="cs-logo" href="/" aria-label="케익살롱 홈">'+logo+'</a>\n'
     '<details class="footer-details"><summary>브랜드·권리 안내</summary>'+s[end:])

change('const FREE_CIRCLE_LIMIT = 2;', '''const FREE_CIRCLE_LIMIT = 3;
    function currentFreeLimit() {
      return state.circleLayoutMode === 'flexible' ? FREE_CIRCLE_LIMIT : 2;
    }''')
change('state.template === "circle" ? FREE_CIRCLE_LIMIT : 1', 'state.template === "circle" ? currentFreeLimit() : 1')
change('getUnrestrictedTemplateCells().length > FREE_CIRCLE_LIMIT', 'getUnrestrictedTemplateCells().length > currentFreeLimit()')
change('preset.diameters.length > FREE_CIRCLE_LIMIT', 'preset.diameters.length > currentFreeLimit()', 2)
change('저장된 원형이 2개를 넘습니다. Free에서는 앞의 2개만', '저장된 원형이 배치 한도를 넘습니다. Free에서는 허용 개수만')
change('Free 자유 원형은 최대 2개', 'Free 자유 원형은 최대 3개')
change('id="customCircleCount" type="number" min="1" max="2"', 'id="customCircleCount" type="number" min="1" max="3"')
change('1~2개로 입력', '1~3개로 입력', 2)
change('if(!hasSeen()) openGuide();', 'if(!hasSeen() && elCake("csEasy").hidden && !location.hash.startsWith("#receipt-")) openGuide();')
change('    updateCanvasAria();\n      queueAutosave();',
       '    updateCanvasAria();\n      elCake("csEasy").dispatchEvent(new Event("cs:render"));\n      queueAutosave();')
change("fileMeta.dataset.cakeReload='yes';", "elCake('csEasy').dispatchEvent(new Event('cs:loaded'));fileMeta.dataset.cakeReload='yes';")
change('if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z")',
       'if (elCake("csEasy").hidden && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z")')
# Only new flexible projects store offsets relative to the largest diameter.
# Match drawing, output checks and drag input while preserving older absolute offsets.
change('        freeCircleLimitAccepted,\n        pageSize:', '''        freeCircleLimitAccepted,
        relativeCircles: state.relativeCircles === true,
        pageSize:''')
change('const s={pageSize:\'A4\',orientation:t.orientation', "const s={relativeCircles:t.relativeCircles===true,pageSize:'A4',orientation:t.orientation")
change('    function constrainOffsets() {', '''    let dragScale = 1;
    function circleScale(width) {
      if (!state.relativeCircles || state.template!=="circle" || state.circleLayoutMode!=="flexible") return 1;
      return width / getTargetSizePx().width;
    }
    function constrainOffsets() {''')
change('      targetContext.translate(centerX + mmToPx(transform.offsetXmm), centerY + mmToPx(transform.offsetYmm));',
       '''      const ratio = circleScale(targetWidth);
      targetContext.translate(centerX + ratio*mmToPx(transform.offsetXmm), centerY + ratio*mmToPx(transform.offsetYmm));''')
for axis in 'XY':
    part = f'const offset{axis} = mmToPx(transform.offset{axis}mm);'
    change(part, part[:-1]+' * circleScale(target.width);')
change('        if (index < 0) return;\n        activateLayer(state.layers.indexOf(getCircleLayer(index)));',
       '''        if (index < 0) return;
        dragScale = circleScale(mmToPx(getTemplateCells()[index].diameter || 1));
        activateLayer(state.layers.indexOf(getCircleLayer(index)));''')
for axis in 'xy':
    part = f'state.offset{axis.upper()}mm += pxToMm(point.{axis} - lastPointer.{axis});'
    change(part, part[:-1]+' / dragScale;')
change('        canvas.dataset.dragging = "false";','        dragScale = 1;\n        canvas.dataset.dragging = "false";')
change('          imageHeight: decodedHeight,','          imageHeight: decodedHeight, autoStrip: true,')
change('async function loadSelectedImage(file) {','async function loadSelectedImage(file, replaceAt = -1) {')
change('if (state.layers.length >= MAX_IMAGES) throw new Error(', 'if (replaceAt < 0 && state.layers.length >= MAX_IMAGES) throw new Error(')
change('state.layers.push(layer); window.studioActivity("images");\n        activateLayer(state.layers.length - 1);',
       '''if (replaceAt >= 0) {
          layer.id = state.layers[replaceAt].id;
          state.activeLayerIndex = -1;
          state.layers[replaceAt] = layer;
        } else state.layers.push(layer);
        window.studioActivity("images");
        activateLayer(replaceAt >= 0 ? replaceAt : state.layers.length - 1);''')
change('전송 용량은 편집본과 PNG 포함 24MB까지입니다. 편집본을 저장하고 톡톡으로 문의해 주세요.',
       '편집본과 PNG를 합쳐 24MiB까지 전송할 수 있어요. 편집본을 저장한 뒤 사진 용량을 줄여 주세요.')
change('네이버 톡톡 상담하기</a>', '네이버 톡톡 상담하기 · 파일은 자동 첨부되지 않아요</a>')
change('    void refreshDesignerAccess();\n\n    configureCanvas();',
       '    void refreshDesignerAccess();\n\n    configureCanvas();\n'+Path('easy.js').read_text())
(rel/'free.html').write_text(s)

s=original(src/'index.php','fa0bfb2b3efea4e297271806234e6b2b34b68f538bc8c7835fa10ed944d65f2e')
change(" if($type!=='application/json'",''' if($path==='/studio-event' && isset($_SERVER['HTTP_X_CAKE_ACTION'])){
   if(!$authenticated)stop(401);
   if($type!=='application/json')stop(415);
   require __DIR__.'/cake-inbox.php';exit;
 }
 if($type!=='application/json' ''')
change("['%%NONCE%%','%%CSRF%%','%%CHECKED%%'],[$nonce,$csrf,$checked?", "['%%ACCOUNT%%','%%EMAIL%%','%%NONCE%%','%%CSRF%%','%%CHECKED%%'],[hash('sha256',$_SESSION['key']),esc(showmail($_SESSION['mail'])),$nonce,$csrf,$checked?")
change("if($verb){", """if(is_file(STORAGE.'/cake-jobs.sqlite')&&($path==='/studio-clear'||!$verb)){
 try{
  $gcCake=new PDO('sqlite:'.STORAGE.'/cake-jobs.sqlite',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
  $gcCake->exec('PRAGMA busy_timeout=1000; PRAGMA secure_delete=ON');
  if($path==='/studio-clear'){
   if($authenticated&&hash_equals($csrf,(string)($_SERVER['HTTP_X_STUDIO_CSRF']??''))&&explode(';',$_SERVER['CONTENT_TYPE']??'')[0]==='application/json')$gcCake->prepare('DELETE FROM counts WHERE owner=?')->execute([$_SESSION['key']]);
  }else{
   $gcCake->prepare('DELETE FROM jobs WHERE expires<=?')->execute([time()]);
   $gcCake->prepare('DELETE FROM counts WHERE day<?')->execute([date('Y-m-d',strtotime('-29 days'))]);
  }
  unset($gcCake);
 }catch(Throwable $ignored){error_log('Studio receipt maintenance pending');}
}
if($verb){""")
(rel/'index.php').write_text(s)
s=original(src/'report.php','9f71722c136391e4165e73b52ede4e5910d629a833e846d089a5593eba95c10f')
panel, js = Path('bridge.html').read_text().split('\n<script>\n')
assert js.endswith('</script>\n')
admin = Path('admin.html').read_text().replace('<div id="deskMount"></div>', '<div id="deskMount">'+panel+'</div>')
admin = admin.replace('/* STAFF_PANEL */', js[:-len('</script>\n')])
assert admin.count('id="deskPanel"') == 1 and admin.count("listen('dStage'") == 1
change('</nav>','</nav>\n<?php if(!$ai):?>'+admin.replace('__JIGS__',"(()=>{"+jigs.replace('export ','')+";return {getFixedJig,fixedJigOptions}})()")+'<?php endif?>')
(rel/'report.php').write_text(s)
(rel/'cake-inbox.php').write_text(Path('inbox.php').read_text().replace('/* STAFF_BRIDGE */',Path('bridge.php').read_text()))
with zipfile.ZipFile('release.zip','w',zipfile.ZIP_DEFLATED) as z:
 for f in sorted(rel/k for k in ['report.php','free.html','index.php','cake-inbox.php']):z.write(f,f.name)
Path('actual.sha').write_text(''.join(sha256(f.read_bytes()).hexdigest()+'  '+f.name+'\n' for f in sorted(rel/k for k in ['report.php','free.html','index.php','cake-inbox.php'])))
assert Path('actual.sha').read_bytes()==Path('new.sha').read_bytes(), 'Review generated file changes before updating new.sha'
print(Path('actual.sha').read_text())
