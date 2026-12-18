import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawn, spawnSync} from 'node:child_process';
import {readFileSync, writeFileSync, mkdirSync, mkdtempSync, copyFileSync, rmSync, realpathSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname, basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createInterface} from 'node:readline';
import {once} from 'node:events';

const root = dirname(fileURLToPath(import.meta.url));
const work = mkdtempSync(join(realpathSync(tmpdir()),'join-lab-'));
const env = { HOME:work, USERPROFILE:work, GROK_HOME:work, TEMP:work, TMP:work,
  ...(process.env.SystemRoot ? {SystemRoot:process.env.SystemRoot} : {}) };
const tool = (name,bin) => join(root,'node_modules','@knolo',name,'bin',bin+'.mjs');
const box = tool('box','knolo-box'), cli = tool('cli','knolo'), mcp = tool('mcp','knolo-mcp');
const read = file => JSON.parse(readFileSync(file,'utf8'));
const write = (file,obj) => writeFileSync(file,JSON.stringify(obj,null,2)+'\n');
const hash = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const cases = [
  ['lost','"leading zeros"','HOLD_ORIGIN'],
  ['scope','"shop scope"','HOLD_SCOPE'],
  ['repeats','"duplicate rows"','HOLD_REPEAT'],
  ['transfer','"transfer gate"','COPY']
];
function run(script, args, negative=false) {
  const p=spawnSync(process.execPath,[script,...args],{cwd:work,env,windowsHide:true,encoding:'utf8',timeout:15000});
  if (p.error) throw p.error;
  if (negative) {
    assert.ok(p.status>0 && /hash|digest|mismatch|pin|sha256|invalid/i.test(p.stderr+p.stdout),'wrong image must fail verification');
    return;
  }
  assert.equal(p.status,0,p.stderr+p.stdout);
  return p.stdout.trim();
}
async function probe(config) {
  const child=spawn(process.execPath,[mcp,'--config',config],{cwd:work,env,windowsHide:true,stdio:['pipe','pipe','inherit']});
  const ended=once(child,'close');
  const timer=setTimeout(()=>child.kill(),15000);
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
  let id=0;
  const send = data=>child.stdin.write(JSON.stringify({jsonrpc:'2.0',...data})+'\n');
  async function request(method,params){
    send({id:++id,method,params});
    for (;;) {
      const line=await lines.next();
      assert(!line.done,'MCP ended before reply');
      const r=JSON.parse(line.value);
      if (r.id!==id) continue;
      assert(!r.error && !r.result.isError,JSON.stringify(r.error||r.result.content));
      return r.result;
    }
  }
  try {
    await request('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'join-lab',version:'1.0.0'}});
    send({method:'notifications/initialized'});
    const ids=[];
    for(const [name,query,decision] of cases){
      const out=await request('tools/call',{name:'knolo_search',arguments:{query,imageIds:['files'],limit:2}});
      const value=out.structuredContent??JSON.parse(out.content[0].text);
      assert.equal(value.hits.length,1);
      const [hit]=value.hits;
      assert(hit.excerpt.startsWith('source: files/'+name+'.md\n'));
      assert(hit.excerpt.includes('| '+decision+'\n'),'missing rule '+name);
      assert.match(hit.receiptId,/^qr_[a-f0-9]{24}$/);
      ids.push([name,hit.receiptId,hit.objectId]);
    }
    return ids;
  } finally {
    child.stdin.end();
    await ended;
    clearTimeout(timer);
  }
}

async function replay() {
  const output=join(work,'out'), pack=join(output,'files.v5');
  const config=join(work,'box.json'), mount=join(output,'knolo-mcp.json');
  const scopes={};
  for (const k of ['files','memory','transcripts','skills']) {
    const dir=join(work,k);
    mkdirSync(dir);
    scopes[k]={roots:[dir]};
  }
  for (const [name] of cases) {
    const card=name+'.md';
    const data=readFileSync(join(root,'cards',card),'utf8').replace(/\r\n/g,'\n');
    writeFileSync(join(work,'files',card),data);
  }
  write(config,{output,grokHome:work,agents:['box'],scopes});
  run(box,['build','--config',config]);
  const mounts=read(mount).mounts;
  assert.deepEqual(mounts.map(m=>m.id),['files']);
  const {sha256,stateRoot}=mounts[0];
  assert.equal(sha256,hash(pack));
  const pin={sha256,stateRoot};
  console.log(pin);
  const proof=join(root,'proof'), save=process.argv.includes('--record');
  if(save) assert(!existsSync(proof),'refusing to overwrite existing proof');
  else {
    const old=read(join(proof,'pin.json'));
    const copy=join(proof,'files.v5');
    assert.equal(hash(copy),old.sha256);
    for (const [name] of cases){
      const receipt=join(proof,name+'.json');
      for (const op of ['verify','cite']) {
        const result=run(cli,['receipt',op,receipt,'--pack',copy]);
        assert.equal(result,readFileSync(join(proof,name+'.'+op+'.txt'),'utf8').trim());
      }
    }
    assert.deepEqual(old,pin,'rebuilt image pin drift');
    console.log('All four saved receipts and their citations replayed');
  }
  const ids=await probe(mount);
  const broken=join(work,'broken.v5'), bytes=readFileSync(pack);
  bytes[bytes.length-1]^=1;
  writeFileSync(broken,bytes);
  const files=[pack];
  for (const [name,id,objectId] of ids) {
    const bundle=join(work,name+'.json');
    run(cli,['receipt','export',id,'--config',mount,'--out',bundle]);
    const fresh=read(bundle).receipt;
    assert.equal(fresh.returned[0].objectId,objectId);
    if(!save) {
      const saved=read(join(proof,name+'.json')).receipt;
      assert.deepEqual(fresh.returned,saved.returned);
      assert.equal(fresh.query,saved.query);
      assert.equal(fresh.queryResult.resultRoot,saved.queryResult.resultRoot);
    }
    files.push(bundle);
    for (const op of ['verify','cite']) {
      const result=run(cli,['receipt',op,bundle,'--pack',pack]);
      if (op==='verify') assert.equal(JSON.parse(result).ok,true);
      else assert.equal(JSON.parse(result).pack.stateRoot,stateRoot);
      const log=join(work,name+'.'+op+'.txt');
      writeFileSync(log,result+'\n');
      files.push(log);
    }
    run(cli,['receipt','verify',bundle,'--pack',broken],true);
    console.log(name+': query, export, verify and cite OK. Altered image rejected.');
  }
  if (save) {
    for(const f of files) {
      const s=readFileSync(f).toString('utf8');
      assert(!/(\b[A-Z]:[\\/]|\/(?:Users|home|tmp)\/|join-lab-|[\w.-]+@[\w.-]+\.[a-z]+)/i.test(s),'nonportable evidence: '+f);
    }
    mkdirSync(proof);
    write(join(proof,'pin.json'),pin);
    for(const f of files) copyFileSync(f,join(proof,basename(f)));
  }
}
try { await replay(); } finally {
  if(dirname(work)===realpathSync(tmpdir()) && /^join-lab-[a-z0-9]{6}$/i.test(basename(work))) rmSync(work,{recursive:true,force:true});
}
