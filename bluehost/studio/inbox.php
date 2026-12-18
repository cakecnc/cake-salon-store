<?php
declare(strict_types=1);
if(!isset($authenticated,$csrf,$path)||!$authenticated||$path!=='/studio-event')exit;
function replyCake(array $v):never{header('Content-Type: application/json');echo json_encode($v,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);exit;}
function cakeQuery(string $s,array $v=[]):PDOStatement{global $cq;$q=$cq->prepare($s);$q->execute($v);return $q;}
function cakeRead(string $s,int $limit,bool $png=false):array{
 if(strlen($s)>$limit*1.34+60||!preg_match('/^data:image\/(png|jpeg|webp);base64,/D',$s,$m)||($png&&$m[1]!=='png'))stop(422);
 $b=base64_decode(substr($s,strlen($m[0])),true);
 if(!$b||strlen($b)>$limit)stop(422);
 $a=@getimagesizefromstring($b);
 if(!$a||$a['mime']!=='image/'.$m[1]||$a[0]*$a[1]>16000000||min($a[0],$a[1])<1)stop(422);
 if($png&&substr($b,-8)!=="IEND\xaeB\x60\x82")stop(422);
 $im=@imagecreatefromstring($b);if(!$im)stop(422);unset($im);
 return [$a[0],$a[1]];
}
function cakeText(mixed $v,int $max,bool $empty=false):string{
 if(!is_string($v)||mb_strlen($v)>$max||(!$empty&&trim($v)==='')||preg_match('/[\x00-\x08\x0b\x0c\x0e-\x1f]/',$v))stop(422);
 return trim($v);
}
$action=$_SERVER['HTTP_X_CAKE_ACTION'];
if(!in_array($action,['submit','saved','list','get','received','change','remove','deskStage','deskList','deskCode','deskFind','deskRead','deskLink','deskProof','deskApprove'],true))stop(400);
$manager=allowedAdmin();
if(!in_array($action,['submit','saved'],true)&&!$manager)stop(403);
$customer=$_SESSION['key'];$mail=$_SESSION['mail'];$opt=!empty($_SESSION['analytics']);
if($action==='saved'&&!$opt)stop(403);
$cap=in_array($action,['submit','deskStage','deskProof'],true)?25165824:(str_starts_with($action,'desk')?8192:2048);
if((int)($_SERVER['CONTENT_LENGTH']??0)>$cap)stop(413);
if($action==='submit'){
 $minute=intdiv(time(),60);
 if(($_SESSION['receiptWindow']??0)!==$minute){$_SESSION['receiptWindow']=$minute;$_SESSION['receiptCount']=0;}
 if(++$_SESSION['receiptCount']>6)stop(429);
}
session_write_close();
$raw=file_get_contents('php://input',false,null,0,$cap+1);
if(!$raw||strlen($raw)>$cap)stop(413);
$req=json_decode($raw,true,12);
if(!is_array($req))stop(400);
unset($raw);
$cq=new PDO('sqlite:'.STORAGE.'/cake-jobs.sqlite',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
$cq->exec("PRAGMA busy_timeout=6000;PRAGMA secure_delete=ON;
CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,owner TEXT,stamp INTEGER,expires INTEGER,meta TEXT,status TEXT,received INTEGER DEFAULT 0,opened INTEGER DEFAULT 0,bytes INTEGER,payload BLOB);
CREATE TABLE IF NOT EXISTS desk(task TEXT,line TEXT,rev INTEGER,state TEXT,info TEXT,body BLOB,expires INTEGER,cs TEXT,PRIMARY KEY(task,rev));
CREATE INDEX IF NOT EXISTS desk_cs ON desk(cs);
CREATE TABLE IF NOT EXISTS hints(code TEXT PRIMARY KEY,task TEXT UNIQUE,info TEXT,expires INTEGER);
CREATE INDEX IF NOT EXISTS exp ON jobs(expires);
CREATE TABLE IF NOT EXISTS counts(day TEXT,owner TEXT,PRIMARY KEY(day,owner));");
$now=time();$today=date('Y-m-d');
cakeQuery('DELETE FROM jobs WHERE expires<=?',[$now]);cakeQuery('DELETE FROM counts WHERE day<?',[date('Y-m-d',$now-30*86400)]);
cakeQuery('DELETE FROM hints WHERE expires<=?',[$now]);
cakeQuery("DELETE FROM desk WHERE task IN (SELECT d.task FROM desk d WHERE d.rev=(SELECT max(rev) FROM desk v WHERE v.task=d.task) AND (d.expires<=? OR (d.cs IS NOT NULL AND NOT EXISTS (SELECT 1 FROM jobs WHERE id=d.cs))))",[$now]);
cakeQuery('DELETE FROM desk WHERE expires<=?',[$now]);
/* STAFF_BRIDGE */
if(str_starts_with($action,'desk'))deskRun($action,$req);
if($action==='saved'){cakeQuery('INSERT OR IGNORE INTO counts VALUES(?,?)',[$today,$customer]);replyCake(['ok'=>true]);}
if($action==='submit'){
 $key=$req['id']??null;if(!is_string($key)||!preg_match('/^[a-f0-9-]{36}$/D',$key))stop(400);
 $id='CS-'.strtoupper(substr(hash_hmac('sha256',$customer.'|'.$key,vault()),0,16));
 if(cakeQuery('SELECT 1 FROM jobs WHERE id=? AND owner=?',[$id,$customer])->fetchColumn())replyCake(['id'=>$id]);
 $f=$req['fields']??null;$p=$req['project']??null;$s=$p['s']??null;
 if(!is_array($f)||($f['consent']??'')!=='on'||!in_array($f['kind']??'',['consult','order'],true))stop(422);
 $qty=filter_var($f['qty']??0,FILTER_VALIDATE_INT);if(!$qty||$qty<1||$qty>9999)stop(422);
 $day=cakeText($f['day']??'',10,true);if($day!==''&&(!preg_match('/^\d{4}-\d\d-\d\d$/D',$day)||date('Y-m-d',strtotime($day)?:0)!==$day))stop(422);
 $meta=['kind'=>$f['kind'],'recipient'=>cakeText($f['recipient']??'',32),'orderNo'=>cakeText($f['orderNo']??'',48,$f['kind']==='consult'),'day'=>$day,'memo'=>cakeText($f['memo']??'',500,true),'qty'=>$qty,'email'=>showmail($mail),'spec'=>cakeText($p['spec']??'',160),'consent'=>'production-v1'];
 if(($p['format']??'')!=='cake-salon-free'||($p['version']??0)!==1||($s['pageSize']??'')!=='A4'||!in_array($s['template']??'', ['circle','strip','mix','single'],true)||!in_array($s['orientation']??'',['portrait','landscape'],true))stop(422);
 if(in_array($s['template'],['strip','mix'],true)&&$s['orientation']!=='portrait')stop(422);
 if(!is_array($s['layers']??null)||!array_is_list($s['layers'])||count($s['layers'])<1||count($s['layers'])>8)stop(422);
 foreach($s['layers'] as $l){
   if(!is_array($l)||!is_string($l['data']??null)||!in_array($l['fitMode']??'', ['fit','fill'],true))stop(422);
   cakeText($l['imageName']??'',512);
   foreach(['zoom','rotation','offsetXmm','offsetYmm'] as $k)if(!is_numeric($l[$k]??null)||!is_finite((float)$l[$k])||abs((float)$l[$k])>360)stop(422);
   cakeRead($l['data'],15728640);
 }
 if(!is_string($req['png']??null)||!is_string($p['preview']??null))stop(422);
 [$w,$h]=cakeRead($p['preview'],1048576,true);if($h!==400||$w>600)stop(422);
 if(cakeRead($req['png'],17825792,true)!==($s['orientation']==='portrait'?[2480,3508]:[3508,2480]))stop(422);
 $p['s']['circleAssignments']=(object)($s['circleAssignments']??[]);
 $plain=json_encode(['project'=>$p,'png'=>$req['png']],JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
 $iv=random_bytes(24);$body=$iv.sodium_crypto_secretbox($plain,$iv,vault());unset($plain);
 $cq->exec('BEGIN IMMEDIATE');
 if(cakeQuery('SELECT 1 FROM jobs WHERE id=?',[$id])->fetchColumn()){$cq->exec('ROLLBACK');replyCake(['id'=>$id]);}
 if(cakeQuery('SELECT count(*) FROM jobs WHERE owner=? AND stamp>?',[$customer,$now-86400])->fetchColumn()>=20||cakeQuery('SELECT coalesce(sum(bytes),0) FROM jobs')->fetchColumn()+strlen($body)>4294967296){$cq->exec('ROLLBACK');stop(429);}
 $st=$cq->prepare("INSERT INTO jobs(id,owner,stamp,expires,meta,status,bytes,payload) VALUES(?,?,?,?,?,'new',?,?)");
 foreach([$id,$customer,$now,$now+90*86400,lockmail(json_encode($meta,JSON_THROW_ON_ERROR)),strlen($body),$body] as $i=>$val)$st->bindValue($i+1,$val,$i===6?PDO::PARAM_LOB:(is_int($val)?PDO::PARAM_INT:PDO::PARAM_STR));
 $st->execute();$cq->exec('COMMIT');
 if((int)cakeQuery('SELECT length(payload) FROM jobs WHERE id=?',[$id])->fetchColumn()!==strlen($body))stop(503);
 replyCake(['id'=>$id]);
}
if($action==='list'){
 $rows=[];
 foreach(cakeQuery("SELECT id,meta,status,stamp,received,opened,bytes FROM jobs ORDER BY stamp DESC") as $row){
   $row['meta']=json_decode(showmail($row['meta']),true,6,JSON_THROW_ON_ERROR);$row['date']=date('Y-m-d H:i',$row['stamp']);$rows[]=$row;
 }
 $saved=cakeQuery('SELECT count(*) FROM counts WHERE day=?',[$today])->fetchColumn();
 replyCake(['rows'=>$rows,'saved'=>$saved]);
}
$id=$req['id']??null;if(!is_string($id)||!preg_match('/^CS-[A-F0-9]{16}$/D',$id))stop(400);
if(!cakeQuery('SELECT 1 FROM jobs WHERE id=?',[$id])->fetchColumn())stop(404);
if($action==='remove'){
 $cq->exec('BEGIN IMMEDIATE');
 cakeQuery('DELETE FROM desk WHERE task IN (SELECT task FROM desk WHERE cs=?)',[$id]);
 cakeQuery('DELETE FROM jobs WHERE id=?',[$id]);$cq->exec('COMMIT');replyCake(['ok'=>true]);}
$cq->exec('BEGIN IMMEDIATE');
if(cakeQuery("SELECT 1 FROM desk WHERE cs=? AND state IN ('draft','proof') AND rev=(SELECT max(rev) FROM desk d WHERE d.task=desk.task)",[$id])->fetchColumn())stop(409);
if($action==='received'){cakeQuery('UPDATE jobs SET received=? WHERE id=?',[$now,$id]);$cq->exec('COMMIT');replyCake(['ok'=>true]);}
if($action==='change'){
 $state=$req['status']??'';
 if(!in_array($state,['new','revision','confirmed','making','done'],true))stop(400);
 cakeQuery("UPDATE jobs SET status=?,expires=CASE WHEN ?='done' THEN min(expires,CAST(? AS INTEGER)) ELSE expires END WHERE id=?",[$state,$state,$now+2592000,$id]);
 $cq->exec('COMMIT');replyCake(['ok'=>true]);
}
if($action==='get'){
 $enc=cakeQuery('SELECT payload FROM jobs WHERE id=?',[$id])->fetchColumn();
 $data=sodium_crypto_secretbox_open(substr($enc,24),substr($enc,0,24),vault());
 if(!$data)stop(503);
 cakeQuery('UPDATE jobs SET opened=? WHERE id=?',[$now,$id]);
 $cq->exec('COMMIT');header('Content-Type: application/json');header('X-Cake-Hash: '.hash('sha256',$data));echo $data;exit;
}
stop(400);
