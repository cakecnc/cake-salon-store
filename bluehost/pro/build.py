"""Build in a private, disposable copy of the verified Pro sources."""
from pathlib import Path
from hashlib import sha256
import shutil
import sys

here = Path(__file__).resolve().parent
assets, gate = [Path(p).resolve() for p in sys.argv[1:]]
for folder, manifest in ((assets,'base.sha'), (gate,'gate.sha')):
    for row in (here / manifest).read_text().splitlines():
        digest, name = row.split()
        if sha256((folder/name).read_bytes()).hexdigest() != digest:
            raise ValueError('Source changed: ' + name)

def sub(before, after):
    global s
    if s.count(before) != 1:
        raise ValueError('Anchor changed: ' + before[:45])
    s = s.replace(before, after)

# Preserve current login, session issuance, CSRF challenge and rate limits.
file = gate/'src/lib.rs'
s = file.read_text()
sub('사무실에서는 기존 4자리 비밀번호만 입력하세요.', '사무실에서는 기존 4자리 비밀번호로 로그인할 수 있습니다.')
sub('fn login(c:', 'mod google;\nfn login(eligible:bool,c:')
sub('r.headers.push(cookie(PRE,&pre,PRE_TTL));r',
    'r.headers.push(cookie(PRE,&pre,PRE_TTL));if eligible {google::login_option(&mut r,c,&csrf);}r')
sub('login(c,s,now,office.is_some())', 'login(office.is_some() || registered,c,s,now,office.is_some())')
sub('let office=office_binding(root,&r.ip);', '''let office=office_binding(root,&r.ip);
 let registered=jar.get(DEVICE).is_some_and(|raw| opaque(raw) && s.devices.contains_key(&hash(raw)));
 if r.path=="/google-bridge" && r.method=="GET" {return google::popup(c,root);}''')
sub('if !password_ok(c,fields.get(', '''if let Some(jwt)=fields.get("google") {
    if fields.len()!=2 || (!registered && office.is_none()) ||
       !google::verify(root,jwt,&fields["csrf"]) {return rejected(403);}
   } else if !password_ok(c,fields.get(''')
file.write_text(s)
for name in ('google.rs', 'login-option.html', 'google-popup.html'):
    shutil.copyfile(here/name,gate/'src'/name)
with (gate/'tests/auth.rs').open('a') as f:
    f.write((here/'auth-tests.rs').read_text())

file = assets/'index.html'
s = file.read_text()
sub('<label>문구 (최대 80자)', '''<label>글자 적용 대상<select id="textTarget"></select></label>
<p style="margin:6px 0 10px;color:#713b4d;font-size:13px">문구와 서식은 선택한 칸에만 적용됩니다.</p>
<label>문구 (최대 80자)''')
sub('placeholder="Happy Birthday"></label>', '''placeholder="Happy Birthday"></label>
<button id="copyTextAll" type="button" style="width:100%;margin-top:8px">이 칸의 문구·서식을 전체에 적용</button>''')
file.write_text(s)

file = assets/'pro-core-20261112j1.mjs'
s = file.read_text()
sub('validateProduction,validateDesignExtras', 'validateProduction,validateDesignExtras,validateBrand,TEXT_DEFAULTS')
sub('1,2,3,4,5,6]', '1,2,3,4,5,6,7]')
sub('if(input.version===6)', 'if(input.version>=6)')
sub('let imageTransforms;', '''let textSlots;
  if(input.version===7){
    if(!Array.isArray(input.textSlots)||input.textSlots.length!==cells.length)
      throw Error('칸별 문구 수를 확인하세요.');
    textSlots=input.textSlots.map(slot=>{
      if(!slot || typeof slot.textColor!=='string')throw Error('칸별 서식을 확인하세요.');
      const {background,...clean}=validateBrand({format:'cake-salon-brand',version:1,
        design:{...slot,background:d.background}}).design;
      return {...TEXT_DEFAULTS,...clean};
    });
  }
  let imageTransforms;''')
sub('version:input.version,...', 'version:input.version,...(textSlots?{textSlots}:{}),...')
file.write_text(s)

file = assets/'pro-features-20261112j1.mjs'
s = file.read_text()
sub("if(d.text.includes('{name}')", "const texts=project.textSlots??[d];\n  if(texts.some(t=>t.text.includes('{name}'))")
sub('const dpi=effectiveDpi(images?', 'const d={...project.design,...project.textSlots?.[i]};\n    const dpi=effectiveDpi(images?')
sub(')&&!d.text)add(', ')&&texts.every(t=>!t.text))add(')
file.write_text(s)

file = assets/'workspace.mjs'
s = file.read_text()
sub('function commitDesign(', (here/'scoped.js').read_text()+'\nfunction commitDesign(')
sub('imageTransforms=edits;syncDesignControls(d);', 'imageTransforms=edits;syncDesignControls(d);textSlots[selected]=lettering(design());')
sub('version:6,production:', 'version:7,textSlots:textSlots.map(t=>({...t})),production:')
sub('...design(),...imageTransforms[selected]', '...design(),...textSlots[selected],...imageTransforms[selected]')
sub("imageUI();$('selectedItem').value", "imageUI();$('textTarget').value=String(selected);$('selectedItem').value")
sub('function optionsUI(){alignImages();', '''function optionsUI(){alignImages();
 textSlots=current.cells.map((_,i)=>textSlots[i]??lettering({...design(),text:''}));
 $('textTarget').replaceChildren(...current.cells.map((c,i)=>new Option(
   String(i+1)+'번 · '+(current.options.jigId==='circle-130-strip-mix'?['원형','짧은 띠','긴 띠 1','긴 띠 2'][i]:c.shape==='circle'?'원형':fixedJig()||c.shape==='ribbon'?'띠지':'라벨')+' '+c.width+' × '+c.height+' mm',String(i))));
 ''')
sub('else if(!d.text){if(jig)', 'else if(showSample){if(jig)')
sub("workspaceRenderFailure='';const scale=", "workspaceRenderFailure='';const showSample=!output && !photos.length && !production.batchNames.length && textSlots.every(t=>!t.text);const scale=")
sub('d=design(),jig=fixedJig();ctx.', 'sheetDesign=design(),jig=fixedJig();ctx.')
sub('of current.cells.entries()){ctx.save();ctx.translate(c.x+', 'of current.cells.entries()){const d={...sheetDesign,...textSlots[i]};ctx.save();ctx.translate(c.x+')
sub('syncDesignControls(p.design);dirty=false;', 'syncDesignControls(p.design);textSlots=p.textSlots??p.cells.map(()=>lettering(design()));dirty=false;')
sub('syncDesignControls(p.design);production.batchNames=[];', 'syncDesignControls(p.design);textSlots=current.cells.map(()=>lettering(design()));production.batchNames=[];')
sub('syncDesignControls({...design(),...TEXT_DEFAULTS,...kit.design})', 'commitDesign({...design(),...TEXT_DEFAULTS,...kit.design})')
sub('acceptedDesign=readDesign();initProduction();apply(false);', '''acceptedDesign=readDesign();initProduction();
const initialText=lettering(design());
apply(false);
textSlots=current.cells.map(()=>({...initialText}));select(0);''')
sub('공통 문구는 유지됩니다.', '칸별 문구는 유지됩니다.')
file.write_text(s)

file = assets/'workspace.css'
with file.open('a') as css:
    css.write("""
#textControls #textCurve{margin-inline:0}
#textControls .typography-section,#textControls .personalize-grid > *{min-width:0}
#textControls #textTarget,#textControls #copyTextAll{width:100%;max-width:100%;min-height:34px}
@media (max-width:800px){
  .shell #textControls .personalize-grid{grid-template-columns:minmax(0,1fr)}
  .shell #textControls .typography-section .fields{grid-template-columns:repeat(2,minmax(0,1fr))}
  #textControls :is(input:not([type=checkbox]),select,button){max-width:100%;min-height:38px}
  #textControls #copyTextAll{white-space:normal;word-break:keep-all;line-height:1.45}
}
""")

import re
import os
component = os.environ['STUDIO_SHARED_ROOT']
if not re.fullmatch(r'[A-Za-z0-9_-]+', component):
    raise ValueError('Expected one private directory name')
(gate/'verify-pro.php').write_text((here/'verify-pro.php').read_text().replace('@SHARED_CODE_ROOT@',component))
