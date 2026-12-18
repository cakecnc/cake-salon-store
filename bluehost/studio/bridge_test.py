"""Run only on the synthetic mix fixture in an isolated CLI database."""
import concurrent.futures
import hashlib
import base64
import json
import os
import shutil
import sqlite3
import subprocess
import tempfile
from pathlib import Path

with tempfile.TemporaryDirectory(prefix="desk-qa-") as tmp:
    root = Path(tmp)
    (root/"code").mkdir()
    (root/"data").mkdir()
    (root/"data/storage.key").write_bytes(os.urandom(32))
    shutil.copy(Path(os.environ["STUDIO_BASELINE"])/"common.php", root/"code/common.php")
    shutil.copy("fixture.php", root/"code/fixture.php")
    handler = Path("release/cake-inbox.php").read_text()
    (root/"code/test-handler.php").write_text(handler.replace("php://input", "php://stdin"))

    def run(action, data, who="admin"):
        cmd = ["php", "code/fixture.php", action, who]
        res = subprocess.run(cmd, input=json.dumps(data).encode(), cwd=root, capture_output=True, check=True)
        assert not res.stderr, res.stderr[:180]
        return json.loads(res.stdout)

    req = json.loads(Path("tests/request.json").read_text())
    o = dict(shop="cake", id="1000000000000001", order="2000000000000001",
             spec="130+띠지", qty=1, part=1, sheets=1, status="발송대기", recipient="검증", orderer="테스트")
    p = dict(req["project"], recipient=o["recipient"], orderer=o["orderer"])
    def digest(layer):
        return hashlib.sha256(base64.b64decode(layer["data"].split(",")[1])).hexdigest()
    sources = [dict(sha=digest(v), via="톡톡", mid=str(i)) for i,v in enumerate(p["s"]["layers"])]
    stage = dict(order=o, rev=0, memo='세 가지 원본', project=p, sources=sources, rights=True, matched=True)
    for action in ["deskList","deskStage","deskRead","deskCode","deskFind","deskApprove","deskLink","deskProof"]:
        assert run(action, {}, "customer")=={"code":403}
    for override in [dict(shop="other"),dict(status="취소"),dict(spec="A4"),dict(sheets=2)]:
        assert run("deskStage", dict(stage,order=dict(o,**override)))=={"code":422}
    assert run("deskStage",dict(stage,rights=False))=={"code":422}
    assert run("deskStage",dict(stage,sources=[]))=={"code":422}
    for shape,spec,qty in [("single","A4",2),("circle","160",1)]:
        s=dict(p["s"],layers=p["s"]["layers"][:qty],template=shape,circleCount=1,circleLayoutMode="custom",
               circleDiameterMm=160,circlePresetId="",circleDiametersMm=[],showScaleBar=False)
        record=dict(stage,project=dict(p,s=s),sources=sources[:qty],order=dict(o,spec=spec,id=str(4000000000000000+qty)))
        if shape=="circle":
            assert run("deskStage",dict(record,project=dict(p,s=dict(s,circleCount=2))))=={"code":422}
        assert run("deskStage",record)["rev"]==1
    code=run("deskCode",dict(order=o))
    assert run("deskFind",code)["candidate"]==o and "hold" in run("deskFind",code)
    first=run("deskStage",stage)
    assert first["rev"]==1 and not run("list",{})["rows"]
    assert "hold" in run("deskStage",stage)
    assert "hold" in run("deskApprove",first)
    proof=dict(first,project=p,png=req["png"])
    assert "hold" in run("deskProof",dict(proof,project=dict(p,recipient="오류")))
    assert run("deskProof",proof)=={"rev":2}
    assert "hold" in run("deskProof",proof)
    key=dict(task=first["task"],rev=2)
    packet=run("deskRead",key)
    assert packet["png"]==req["png"]
    ok=dict(key,review=True,order=o,proof=packet["info"]["proof"])
    for override in [dict(proof="stale"),dict(review=False),dict(order=dict(o,qty=2))]:
        assert "hold" in run("deskApprove",dict(ok,**override))
    assert run("deskApprove",dict(ok,order=dict(o,status="교환")))=={"code":422}
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        ids=list(pool.map(lambda _:run("deskApprove",ok),range(2)))
    assert ids[0]==ids[1] and ids[0]["id"].startswith("CS-")
    assert len(run("list",{})["rows"])==1
    correction=run("deskStage",dict(stage,rev=2,replace=True))
    assert correction["rev"]==3
    assert run("get",ids[0])=={"code":409}
    assert "hold" in run("deskApprove",ok)
    assert run("deskProof",dict(proof,rev=3))=={"rev":4}
    packet=run("deskRead",dict(key,rev=4))
    assert run("deskApprove",dict(ok,rev=4,proof=packet["info"]["proof"]))==ids[0]
    assert run("get",ids[0])["png"]==req["png"]
    assert run("change",dict(ids[0],status="making"))["ok"]
    assert "hold" in run("deskStage",dict(stage,rev=4,replace=True))
    db=sqlite3.connect(root/"data/cake-jobs.sqlite")
    assert not db.execute("SELECT count(*) FROM desk WHERE instr(body,'data:image')>0").fetchone()[0]
    assert run("remove",ids[0])["ok"] and len(run("deskList",{})["rows"])==2
    other=dict(o,id="1000000000000002",qty=2)
    a=run("deskStage",dict(stage,order=other))
    assert "hold" in run("deskStage",dict(stage,order=dict(other,part=2,sheets=2)))
    assert run("deskProof",dict(proof,task=a["task"]))["rev"]==2
    packet=run("deskRead",dict(task=a["task"],rev=2))
    approve=dict(ok,task=a["task"],proof=packet["info"]["proof"],order=other)
    assert "hold" in run("deskApprove",approve)
    b=run("deskStage",dict(stage,order=dict(other,part=2)))
    assert a["task"]!=b["task"] and run("deskApprove",approve)["id"]
    free=dict(req,fields=dict(req["fields"],kind="order",orderNo=o["order"],recipient=o["recipient"],qty=1))
    cs=run("submit",free,"customer")["id"]
    link=dict(order=o,rev=0,rights=True,matched=True,cs=cs)
    assert "hold" in run("deskLink",dict(link,order=dict(o,recipient="다른사람")))
    assert run("deskLink",link)["cs"]==cs
    assert "hold" in run("deskLink",link)
    db.execute("UPDATE desk SET expires=1")
    db.commit()
    assert not run("deskList",{})["rows"]
    db.close()
    print("PASS staff permissions, evidence, conflicts, stale revision, concurrency, correction, split, consent, Free link, expiry")
