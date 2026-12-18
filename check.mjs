import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {plan} from './gate.mjs';

const row = (shop, id, note='', origin='text') => ({shop,id,note,origin});
const A = row('N','007','Friday only');
const B = row('N','7','Two boxes');
const C = row('S','7','Pickup');
const a = row('N','007'), b = row('N','7'), c = row('S','7');
const hi='9007199254740992', lo='9007199254740993';
assert.equal(Number(hi),Number(lo));
assert.equal(Number(A.id),Number(B.id));
assert.notEqual(A.note,B.note);
const tests = [
  ['Store boundaries and order', [A,B,C],[c,b,a],['Pickup','Two boxes','Friday only']],
  ['Distinct long text keys',[row('S',hi,'Left'),row('S',lo,'Right')],[row('S',lo),row('S',hi)],['Right','Left']],
  ['Unescaped delimiter collision',[row('A-B','7','Left'),row('A','B-7','Right')],[row('A','B-7'),row('A-B','7')],['Right','Left']],
  ['Mixed case',[row('S','a','Lower')],[row('S','A')],['NO_SOURCE']],
  ['Numeric input',[A,B,C],[row('N',7),a,c],['HOLD_ORIGIN','HOLD_ORIGIN','Pickup']],
  ['Retyped display',[A,B],[row('N','7','','retyped')],['HOLD_ORIGIN']],
  ['Unknown source',[A,{...B,origin:undefined}],[a],['HOLD_ORIGIN']],
  ['Missing scope',[{...A,shop:''},C],[a,c],['HOLD_SCOPE','HOLD_SCOPE']],
  ['Duplicate old row',[A,A,B],[a,b],['HOLD_REPEAT','Two boxes']],
  ['Duplicate new row',[A,B],[a,b,b],['Friday only','HOLD_REPEAT','HOLD_REPEAT']],
  ['Existing instruction',[A],[{...a,note:'Cancel'}],['KEEP']],
  ['No destination field',[A],[{shop:'N',id:'007',origin:'text'}],['KEEP']],
  ['Blank source',[{...A,note:'  '}],[a],['HOLD_NOTE']],
  ['No history',[],[b],['NO_SOURCE']],
  ...['7 ', '007\n', '７', '1E12', '1e-9', '', null, undefined, Number(hi), 'x'.repeat(65)]
    .map(id => ['Unsafe key '+JSON.stringify(id), [A,C], [row('N',id),c], ['HOLD_ORIGIN','Pickup']])
];
const expectedCard={HOLD_SCOPE:'scope',HOLD_ORIGIN:'lost',HOLD_REPEAT:'repeats'};
let checks=0;
for(const [label,old,now,want] of tests){
  const inputs=structuredClone([old,now]);
  for(const y of [old,[...old].reverse()]) for(const reversed of [false,true]){
    const d=plan(y,reversed?[...now].reverse():now);
    if(reversed) d.reverse();
    assert.equal(d.length, want.length);
    for(const [i,out] of d.entries()){
      assert.equal(out.status==='COPY'?out.proposed:out.status,want[i],label);
      if(out.status!=='COPY') assert.equal(out.proposed,now[i].note,label);
      assert.equal(out.card,expectedCard[out.status]??'transfer',label);
    }
    assert.deepEqual([old,now],inputs);
    checks++;
  }
}
console.log(tests.length+' cases, '+checks+' runs including order reversals. All passed.');
const data=f=>readFileSync(new URL('./proof/'+f,import.meta.url));
const json=f=>JSON.parse(data(f));
const digest=f=>createHash('sha256').update(data(f)).digest('hex');
const pin=json('pin.json');
assert.equal(digest('files.v5'),pin.sha256);
for(const [k,phrase] of Object.entries({lost:'leading zeros',scope:'shop scope',repeats:'duplicate rows',transfer:'transfer gate'})){
  const bundle=json(k+'.json'), check=json(k+'.verify.txt'), cite=json(k+'.cite.txt');
  assert.equal(bundle.receipt.query,JSON.stringify(phrase));
  assert.equal(bundle.receipt.hitCount,1);
  assert.equal(bundle.receipt.returned.length,1);
  assert.equal(check.receiptId,bundle.receipt.receiptId);
  assert(check.ok && check.decision==='allow');
  for(const p of [check,cite.pack,bundle.pack]){
    assert.equal(p.stateRoot,pin.stateRoot);
    assert.equal(p.byteSha256,pin.sha256);
  }
}
console.log('Four proof files checked against the saved pin. Run node replay.mjs for full Knolo verification.');
for(const [label,target] of [['Number 7',row('N',7)],['Source text 007',a],['Source text 7',b],['Other shop, text 7',c]]){
  const [res]=plan([A,B,C],[target]);
  console.log([label,res.status,res.proposed||'(unchanged)',json(res.card+'.json').receipt.receiptId].join(' | '));
}
