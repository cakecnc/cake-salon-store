import subprocess,json,os,hashlib,sqlite3,sys,shutil
from pathlib import Path
import tempfile
root=Path.cwd()
stage=root/'release'
folder=Path(tempfile.mkdtemp(prefix='cake-qa-'))

(folder/'code').mkdir()
(folder/'data').mkdir()
(folder/'data/storage.key').write_bytes(os.urandom(32))
shutil.copy(Path(os.environ['STUDIO_BASELINE'])/'common.php',folder/'code/common.php')
shutil.copy('fixture.php',folder/'code/fixture.php')
(folder/'code/test-handler.php').write_text((stage/'cake-inbox.php').read_text().replace("php://input","php://stdin"))
def run(action,who,data):
 r=subprocess.run(['php','code/fixture.php',action,who],input=json.dumps(data).encode(),cwd=folder,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
 if r.returncode or not r.stdout:raise RuntimeError((r.returncode,r.stdout[:170],r.stderr[:230]))
 return json.loads(r.stdout)
req=json.load(open('tests/request.json'))
assert run('list','customer',{})=={'code':403}
assert run('get','customer',{})=={'code':403}
assert run('submit','customer',dict(req,fields={}))=={'code':422}
assert run('submit','customer',dict(req,png='invalid'))=={'code':422}
assert run('saved','customer',{})=={'ok':True}
receipt=run('submit','customer',req)
print('result',str(receipt)[:60])
assert 'id' in receipt
assert receipt==run('submit','customer',req)
lst=run('list','admin',{})
assert len(lst['rows'])==1 and lst['saved']==1 and lst['rows'][0]['meta']['recipient']==req['fields']['recipient']
assert run('get','admin',receipt)==dict(project=req['project'],png=req['png'])
assert run('change','customer',dict(receipt,status='done'))=={'code':403}
assert run('received','admin',receipt)['ok']
assert run('change','admin',dict(receipt,status='done'))['ok']
row=run('list','admin',{})['rows'][0]
assert row['status']=='done' and row['received'] and row['opened']
db=sqlite3.connect(str(folder/'data/cake-jobs.sqlite'))
assert db.execute('SELECT expires-stamp FROM jobs').fetchone()[0]<=2592010
assert b'data:image' not in (folder/'data/cake-jobs.sqlite').read_bytes()
assert run('remove','admin',receipt)['ok']
assert run('list','admin',{})['rows']==[]
assert 'id' in run('submit','customer',req)
db.execute('UPDATE jobs SET expires=1');db.commit()
assert run('list','admin',{})['rows']==[]
print('OK synthetic consent authorization files idempotency integrity readback receipt archive retention encrypted payload removal')

shutil.rmtree(folder)
