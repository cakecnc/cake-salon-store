// Staff-only. The dispatcher has already checked session, origin, CSRF and role.
// Never interpret a matching sender, recipient, file hash or mail code as consent.
function deskFail(string $why):never{
 global $cq;
 $cq->exec('ROLLBACK');replyCake(['hold'=>$why]);
}
function deskPack(array $data):string{
 $iv=random_bytes(24);
 return $iv.sodium_crypto_secretbox(json_encode($data,JSON_THROW_ON_ERROR|JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE),$iv,vault());
}
function deskOpen(string $enc):array{
 $raw=sodium_crypto_secretbox_open(substr($enc,24),substr($enc,0,24),vault());
 if($raw===false)stop(503);
 return json_decode($raw,true,16,JSON_THROW_ON_ERROR);
}
function deskOrder(array $o):array{
 foreach(['id','order'] as $k)if(!is_string($o[$k]??null)||!preg_match('/^\d{16}$/D',$o[$k]))stop(422);
 if(($o['shop']??'')!=='cake'||($o['status']??'')!=='발송대기'||!in_array($o['spec']??'',['A4','35','55','160','130+띠지','띠지'],true))stop(422);
 foreach(['qty','part','sheets'] as $k)if(!is_int($o[$k]??null)||$o[$k]<1||$o[$k]>9999)stop(422);
 if($o['sheets']>$o['qty']||$o['part']>$o['qty'])stop(422);
 return ['shop'=>'cake','id'=>$o['id'],'order'=>$o['order'],'recipient'=>cakeText($o['recipient']??'',32),
  'orderer'=>cakeText($o['orderer']??'',32,true),'status'=>'발송대기','spec'=>$o['spec'],
  'qty'=>$o['qty'],'part'=>$o['part'],'sheets'=>$o['sheets']];
}
function deskSpec(array $p):string{
 $s=$p['s']??[];
 if(($s['pageSize']??'')!=='A4'||($p['format']??'')!=='cake-salon-free'||($p['version']??0)!==1)stop(422);
 return match($s['template']??''){
  'single'=>'A4','mix'=>'130+띠지','strip'=>'띠지',
  'circle'=>deskCircleSpec($s),
  default=>''
 };
}
function deskCircleSpec(array $s):string{
 if(($s['orientation']??'')!=='portrait')return '';
 $d=$s['circleDiameterMm']??0;
 if(($s['circleLayoutMode']??'')==='standard'&&in_array($d,[35,55],true))return (string)$d;
 if(($s['circleLayoutMode']??'')==='custom'&&$d===160&&($s['circleCount']??0)===1&&empty($s['circlePresetId'])&&empty($s['circleDiametersMm'])&&empty($s['showScaleBar']))return '160';
 return '';
}
function deskHashes(array $p):array{
 $layers=$p['s']['layers']??null;
 if(!is_array($layers)||!array_is_list($layers)||count($layers)<1||count($layers)>8)stop(422);
 $hashes=[];
 foreach($layers as $l){
  $data=$l['data']??null;
  cakeText($l['imageName']??'',512);
  if(!is_string($data)||!in_array($l['fitMode']??'', ['fit','fill'],true))stop(422);
  cakeRead($data,15728640);
  $hashes[]=hash('sha256',base64_decode(explode(',',$data,2)[1],true));
 }
 return $hashes;
}
function deskKey(string $raw):string{return hash_hmac('sha256','cake.desk.v1|'.$raw,vault());}
function deskRun(string $action,array $req):never{
 global $cq,$now,$customer;
 $cq->exec('BEGIN IMMEDIATE');
 $done=function(array $out)use($cq):never{$cq->exec('COMMIT');replyCake($out);};
 $latest='SELECT * FROM desk d WHERE rev=(SELECT max(rev) FROM desk e WHERE e.task=d.task)';
 if($action==='deskList'){
  $out=[];
  foreach(cakeQuery($latest.' ORDER BY rowid DESC') as $d){
   $out[]=['task'=>$d['task'],'rev'=>$d['rev'],'state'=>$d['state'],'cs'=>$d['cs'],'info'=>json_decode(showmail($d['info']),true)];
  }
  $done(['rows'=>$out]);
 }
 if($action==='deskFind'){
  $code=cakeText($req['code']??'',20);
  $v=cakeQuery('SELECT info FROM hints WHERE code=? AND expires>?',[deskKey($code),$now])->fetchColumn();
  if(!$v)deskFail('코드가 만료됐거나 이미 사용됐습니다.');
  cakeQuery('DELETE FROM hints WHERE code=?',[deskKey($code)]);
  $done(['candidate'=>json_decode(showmail($v),true)]);
 }
 if(in_array($action,['deskStage','deskCode','deskLink'],true)){
  $o=deskOrder($req['order']??[]);
  $line=deskKey($o['id']);$task=deskKey($line.'|'.$o['part']);
  if($action==='deskCode'){
   $code=strtoupper(bin2hex(random_bytes(6)));
   cakeQuery('DELETE FROM hints WHERE task=?',[$task]);
   cakeQuery('INSERT INTO hints VALUES(?,?,?,?)',[deskKey($code),$task,lockmail(json_encode($o)),$now+86400]);
   $done(['code'=>$code]);
  }
 }else{
  $task=cakeText($req['task']??'',64);
 }
 $d=cakeQuery($latest.' AND task=?',[$task])->fetch();
 $rev=(int)($d['rev']??0);
 if(!$d&&!in_array($action,['deskStage','deskLink'],true))deskFail('작업이 없거나 만료되었습니다.');
 if(($req['rev']??null)!==$rev)deskFail('수정된 버전입니다. 목록에서 현재 시안을 다시 확인하세요.');
 if($d&&$d['cs']&&!cakeQuery('SELECT 1 FROM jobs WHERE id=?',[$d['cs']])->fetchColumn())deskFail('기존 접수가 만료됐거나 삭제되었습니다.');
 if($action==='deskStage'||$action==='deskLink'){
  if(($req['rights']??false)!==true||($req['matched']??false)!==true)stop(422);
  $info=['order'=>$o,'memo'=>cakeText($req['memo']??'',300,true),'actor'=>deskKey($customer),'time'=>$now];
  $sum=$o['sheets'];
  foreach(cakeQuery($latest.' AND line=? AND task<>?',[$line,$task]) as $other){
   $otherOrder=json_decode(showmail($other['info']),true)['order'];
   if(array_diff_key(array_diff_assoc($o,$otherOrder),['sheets'=>1,'part'=>1]))deskFail('분할 주문의 정보가 다릅니다.');
   $sum+=$otherOrder['sheets'];
  }
  if($sum>$o['qty'])deskFail('분할 매수가 주문 수량을 초과합니다.');
  $cs=$d['cs']??null;
  if($d){
   $old=json_decode(showmail($d['info']),true);
   if($old['order']['order']!==$o['order']||($req['replace']??false)!==true||$action==='deskLink')deskFail('기존 작업을 확인하고 수정본을 선택하세요.');
   if($d['state']==='linked')deskFail('고객 원본은 수정할 수 없습니다.');
   if($cs){
    $job=cakeQuery('SELECT status,received,opened FROM jobs WHERE id=?',[$cs])->fetch();
    if(!$job||$job['received']||$job['opened']||in_array($job['status'],['confirmed','making','done'],true))deskFail('이미 열람·수신·제작했거나 종료된 건입니다. 담당자와 확인하세요.');
    cakeQuery("UPDATE jobs SET status='revision' WHERE id=?",[$cs]);
   }
  }
  $state='draft';$payload='';
  if($action==='deskLink'){
   $cs=cakeText($req['cs']??'',19);
   $j=cakeQuery('SELECT meta,payload FROM jobs WHERE id=?',[$cs])->fetch();
   if(!$j||cakeQuery('SELECT 1 FROM desk WHERE cs=?',[$cs])->fetchColumn())deskFail('접수번호가 없거나 이미 연결되었습니다.');
   $m=json_decode(showmail($j['meta']),true);
   if($m['kind']!=='order'||!in_array($m['orderNo'],[$o['order'],$o['id']],true)||$m['recipient']!==$o['recipient']||$m['qty']!==$o['sheets']||
    deskSpec(deskOpen($j['payload'])['project'])!==$o['spec'])deskFail('기존 접수와 주문·수령인·규격·매수를 대조하세요.');
   $info['source']='Free';$state='linked';
  }else{
   $p=$req['project']??[];$sources=$req['sources']??[];
   if(deskSpec($p)!==$o['spec']||!is_array($sources)||!array_is_list($sources)||count($sources)>24)stop(422);
   $hashes=deskHashes($p);
   $n=count($hashes);
   if(count(array_unique($hashes))!==$n||$n>match($o['spec']){'A4'=>2,'160'=>1,'130+띠지'=>4,default=>3}||
      ($o['spec']==='130+띠지'&&$n<2)||($n>1&&$info['memo']===''))stop(422);
   $names=array_column($p['s']['layers'],'imageName');
   if(count($names)!==$n||count(array_unique($names))!==$n)deskFail('원본 이름 충돌을 먼저 해결하세요.');
   if(($p['recipient']??null)!==$o['recipient']||($p['orderer']??'')!==$o['orderer'])stop(422);
   $seen=[];$info['sources']=[];
   foreach($sources as $s){
    if(!in_array($s['via']??'', ['톡톡','다음메일','직접 전달'],true)||!in_array($s['sha']??'',$hashes,true))stop(422);
    $info['sources'][]=['via'=>$s['via'],'mid'=>cakeText($s['mid']??'',96),'sender'=>cakeText($s['sender']??'',80,$s['via']!=='다음메일'),'sha'=>$s['sha']];
    $seen[]=$s['sha'];
   }
   if(array_diff($hashes,$seen))stop(422);
   $info['hashes']=$hashes;$info['source']='직원';$payload=deskPack(['project'=>$p]);
  }
  if(cakeQuery('SELECT coalesce(sum(length(CAST(body AS blob))),0) FROM desk')->fetchColumn()+strlen($payload)>1073741824)deskFail('임시 보관 용량을 확인하세요.');
  cakeQuery('INSERT INTO desk(task,line,rev,state,info,body,expires,cs) VALUES(?,?,?,?,?,?,?,?)',
   [$task,$line,$rev+1,$state,lockmail(json_encode($info,JSON_THROW_ON_ERROR)),$payload,$now+($cs?90:7)*86400,$cs]);
  $done(['task'=>$task,'rev'=>$rev+1,'cs'=>$cs]);
 }
 $info=json_decode(showmail($d['info']),true);$o=$info['order'];
 if($action==='deskRead'){
  if(!$d['body'])deskFail('기존 접수함에서 열어 주세요.');
  $done(['state'=>$d['state'],'info'=>$info,'rev'=>$rev]+deskOpen($d['body']));
 }
 if($action==='deskProof'){
  if(!in_array($d['state'],['draft','proof'],true))deskFail('승인된 작업입니다. 수정본을 만들어 주세요.');
  $p=$req['project']??[];$png=$req['png']??'';
  if(deskSpec($p)!==$o['spec']||($p['recipient']??null)!==$o['recipient']||($p['orderer']??'')!==$o['orderer']||
    deskHashes($p)!==$info['hashes'])deskFail('규격·원본·이름을 변경하려면 새 수정본을 등록하세요.');
  cakeText($p['spec']??'',160);
  if(cakeRead($p['preview']??'',1048576,true)[1]!==400||cakeRead($png,17825792,true)!==($p['s']['orientation']==='portrait'?[2480,3508]:[3508,2480]))stop(422);
  $body=deskPack(['project'=>$p,'png'=>$png]);
  if(cakeQuery('SELECT coalesce(sum(length(CAST(body AS blob))),0) FROM desk')->fetchColumn()+strlen($body)>1073741824)deskFail('임시 보관 용량을 확인하세요.');
  $info['proof']=hash('sha256',$body);$info['time']=$now;
  cakeQuery("INSERT INTO desk VALUES(?,?,?,'proof',?,?,?,?)",[$task,$d['line'],$rev+1,lockmail(json_encode($info)),$body,$now+7*86400,$d['cs']]);
  $done(['rev'=>$rev+1]);
 }
 if($action!=='deskApprove')stop(400);
 if($d['state']==='accepted'){
  if(!cakeQuery('SELECT 1 FROM jobs WHERE id=?',[$d['cs']])->fetchColumn())deskFail('접수가 만료됐거나 삭제되었습니다.');
  $done(['id'=>$d['cs']]);
 }
 if($d['state']!=='proof'||($req['proof']??'')!==$info['proof']||!hash_equals($info['proof'],hash('sha256',$d['body']))||
    ($req['review']??false)!==true||deskOrder($req['order']??[])!==$o)deskFail('현재 주문과 검수한 시안 버전을 다시 확인하세요.');
 $sum=0;
 foreach(cakeQuery($latest.' AND line=?',[$d['line']]) as $part)$sum+=json_decode(showmail($part['info']),true)['order']['sheets'];
 if($sum!==$o['qty'])deskFail('모든 분할 시안의 합계가 주문 매수와 일치해야 합니다.');
 $id=$d['cs']??'CS-'.strtoupper(substr($task,0,16));
 foreach(cakeQuery('SELECT id,meta FROM jobs') as $other){
  $m=json_decode(showmail($other['meta']),true);
  if($other['id']!==$d['cs']&&!cakeQuery("SELECT 1 FROM desk WHERE cs=? AND state='linked' AND line=?",[$other['id'],$d['line']])->fetchColumn()&&in_array($m['orderNo'],[$o['order'],$o['id']],true)&&$m['kind']==='order'&&empty($m['staff']))deskFail('기존 고객 접수를 먼저 대조하고 연결하세요.');
 }
 $body=$d['body'];
 if(cakeQuery('SELECT coalesce(sum(bytes),0) FROM jobs')->fetchColumn()+strlen($body)>4294967296)deskFail('접수함 용량을 확인하세요.');
 $meta=lockmail(json_encode(['kind'=>'order','staff'=>true,'orderNo'=>$o['id'],'recipient'=>$o['recipient'],'qty'=>$o['sheets'],'spec'=>$o['spec'].' · 분할 '.$o['part'].' · v'.$rev,'memo'=>$info['memo'],'day'=>'','email'=>'직원 확인','basis'=>'staff-rights-check'],JSON_THROW_ON_ERROR));
 if($d['cs']){
  $q=cakeQuery("UPDATE jobs SET meta=?,payload=?,bytes=?,stamp=?,expires=?,opened=0,status='new' WHERE id=? AND status='revision' AND received=0",[$meta,$body,strlen($body),$now,$now+90*86400,$id]);
  if(!$q->rowCount())deskFail('수신 상태가 달라졌습니다. 재접수하지 않습니다.');
 }else{
  cakeQuery("INSERT INTO jobs(id,owner,stamp,expires,meta,status,bytes,payload) VALUES(?,?,?,?,?,'new',?,?)",[$id,deskKey($customer),$now,$now+90*86400,$meta,strlen($body),$body]);
 }
 $info['approved']=$now;$info['approver']=deskKey($customer);
 cakeQuery("UPDATE desk SET state='accepted',info=?,cs=?,expires=? WHERE task=? AND rev=?",[lockmail(json_encode($info)),$id,$now+90*86400,$task,$rev]);
 $done(['id'=>$id]);
}
