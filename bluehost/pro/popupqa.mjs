import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_ENTRY));
const origin='https://pro.example.test', code='/test-studio';
const hash=v=>createHash('sha256').update(v).digest('hex');
const root=fs.mkdtempSync(path.resolve('qa','sample-'));
const write=(name,value)=>fs.writeFileSync(path.join(root,name),value,{mode:0o600});
write('config.json',JSON.stringify({origin,script_path:code,
 password_phc:'$argon2id$v=19$m=19456,t=2,p=1$YWJjZGVmZ2hpamtsbW5vcA$YWJjZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXowMTIzNDU',
 assets:{'/':{file:'index.html',content_type:'text/html; charset=utf-8'}}}));
write('state.json',JSON.stringify({activations:{},devices:{},sessions:{},challenges:{},attempts:{}}));
write('google-client.id','test.apps.googleusercontent.com');
write('office-network.sha256',hash('192.0.2.1'));
const ctxEnv={DSP_PRIVATE_ROOT:root,DOCUMENT_ROOT:path.resolve('assets'),REQUEST_METHOD:'GET',HTTPS:'on',REMOTE_ADDR:'192.0.2.1'};
const b=await chromium.launch({headless:true});
try{
 const c=await b.newContext();
 let submitted=false,loaded=false;
 const errors=[];
 c.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
 await c.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url());
  if(url.href==='https://accounts.google.com/gsi/client') {
   loaded=true;return r.fulfill({contentType:'text/javascript',body:
    "window.google={accounts:{id:{initialize({callback,nonce}){this.options={callback,nonce}},renderButton(){this.options.callback({credential:'test.'+this.options.nonce+'.mock'})}}}};"});
  }
  if(url.pathname===code+'/login'){
   const data=new URLSearchParams(req.postData());
   submitted=req.headers().origin===origin && data.get('google')==='test.'+hash(data.get('csrf'))+'.mock'
      && !data.has('password') && req.method()==='POST';
   return r.fulfill({contentType:'text/html',body:'<h1>Submitted</h1>'});
  }
  if(!url.pathname.startsWith(code+'/'))return r.abort();
  const raw=spawnSync('gate/target/debug/designer-pro-private',[],{
   env:{...ctxEnv,QUERY_STRING:'route='+url.pathname.slice(code.length)},encoding:'utf8'}).stdout;
  const [head,body]=raw.split('\r\n\r\n');
  const headers=Object.fromEntries(head.split('\r\n').slice(1).map(x=>[x.split(': ')[0],x.slice(x.indexOf(': ')+2)]));
  return r.fulfill({status:+head.split(' ')[1],headers,body});
 });
 const p=await c.newPage();p.setDefaultTimeout(5000);
 await p.goto(origin+code+'/');await p.click('#googleOpen');await p.waitForSelector('h1:text("Submitted")');
 assert.equal(loaded,true);assert.equal(submitted,true);assert.deepEqual(errors,[]);
 console.log('PASS isolated CGI Google popup on separate origin, CSP, nonce, same-origin form, no password posted');
}finally{await b.close();fs.rmSync(root,{recursive:true});}
