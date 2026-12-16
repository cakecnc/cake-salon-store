"""Produce the pinned static export delta. Rendered textures are supplied separately."""
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
EXPECTED = {
    'index.html': '6f4010c336ea41bd80e0b85a7f89b035f59532b5e2921b7c926a7d1fd7b22b68',
    'index.txt': '4300ee949967d8f2995cbc13c397a52051d26e23a90479499ade391f4757e55c',
    '__next.__PAGE__.txt': 'ccaf1155b278cabbf56e990735c841f1cf90e9792c4f4733b9ad377735d1fcf9',
    '__next._full.txt': '4300ee949967d8f2995cbc13c397a52051d26e23a90479499ade391f4757e55c',
}
OLD = '_next/static/chunks/app/page-12797ce8ee381a8d.js'
CHUNK_SHA = '12797ce8ee381a8d9dfc1b1be7c9f5b56a5be51cf18976cee51c402980d49c70'
COMPONENT = """
function CsSheetShowcase({lang,choose}){
  const ref=r.useRef(null), api=r.useRef(null), latest=r.useRef(null);
  r.useEffect(()=>{ latest.current=choose },[choose]);
  r.useEffect(()=>{
    api.current=mountShowcase(ref.current,lang,data=>latest.current(data),ASSETS,STYLES,false);
    return ()=>{api.current.close();api.current=null}
  },[]);
  r.useEffect(()=>{api.current.selectLanguage(lang)},[lang]);
  return (0,a.jsx)("section",{id:"sheet-show",ref})
}
"""

def sha(data):
    return hashlib.sha256(data).hexdigest()

def code():
    return '\n'.join((HERE / name).read_text() for name in ('copy.js','paint.js','showcase.js'))

def photo_paths(html):
    paths = dict.fromkeys(re.findall('src="([^"]+)',html))
    groups = [[p for p in paths if p.startswith(('/optimized/'+k+'-', '/salon-20261213/'+k+'-'))]
              for k in ('coffee','cocktail','candy','cotton')]
    assert all(len(g)==3 for g in groups)
    return groups

def build(base, dest):
    assert __debug__, 'Run without -O'
    def read(n, expected):
        original=(base/n).read_bytes()
        assert sha(original)==expected,n
        return original.decode('utf8')

    html=read('index.html',EXPECTED['index.html'])
    files={}
    paths=[]
    for name in ('cookie','macaron','cake'):
        data=(dest/'textures'/(name+'.webp')).read_bytes()
        assert data[8:12]==b'WEBP' and len(data)<400000
        url='salon-20261213/sheet-'+name+'-'+sha(data)[:16]+'.webp'
        paths.append(['/'+url])
        files[url]=data
    paths+=photo_paths(html)
    source=read(OLD,CHUNK_SHA)
    # Component and private helpers live in a closure in the existing React module.
    marker='function Q(){let e,i,t,s,o,n,l,{original:c,lang:m,choose:u'
    gallery='(0,a.jsx)(B,{t:y,lang:m,choose:u})'
    assert source.count(marker)==source.count(gallery)==1
    assert 'CsSheetShowcase' not in source
    block=';const CsSheetShowcase=(()=>{\n'+code()+'\n'
    block+=COMPONENT.replace('ASSETS',json.dumps(paths)).replace('STYLES',json.dumps((HERE/'style.css').read_text()))
    block+='return CsSheetShowcase;\n})();\n'
    slot='(0,a.jsx)(CsSheetShowcase,{lang:m,choose:u}),'
    js=source.replace(marker,block+marker).replace(gallery,slot+gallery)
    assert js.replace(block,'').replace(slot,'')==source
    chunk='_next/static/chunks/app/page-'+sha(js.encode())[:16]+'.js'
    files[chunk]=js.encode()
    for name,digest in EXPECTED.items():
        original=read(name,digest)
        text=original.replace(OLD[6:],chunk[6:])
        assert text!=original and OLD[6:] not in text
        placeholder='<section id="sheet-show"></section>'
        if name=='index.html':
            anchor='<section id="inspiration" class="gallery block">'
            assert text.count(anchor)==1 and 'cake-salon-loader.js' in text
            text=text.replace(anchor,placeholder+anchor)
        assert text.replace(chunk[6:],OLD[6:]).replace(placeholder,'')==original
        files[name]=text.encode()
    manifest={'old_chunk':OLD,'new_chunk':chunk,'assets':paths,
              'files':{n:{'before':EXPECTED.get(n),'after':sha(data),'bytes':len(data)}
                       for n,data in files.items()}}
    with zipfile.ZipFile(dest/'release.zip','w',compression=zipfile.ZIP_DEFLATED) as package:
        for n,data in files.items():
            f=dest/'release'/n
            f.parent.mkdir(parents=True,exist_ok=True)
            f.write_bytes(data)
            assert f.read_bytes()==data
            package.write(f,n)
    with zipfile.ZipFile(dest/'release.zip') as package:
        assert package.testzip() is None and set(package.namelist())==set(files)
    (dest/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    print(chunk,len(files),sha(files['index.html']))

if __name__=='__main__':
    build(Path(sys.argv[1]),Path(sys.argv[2]))
