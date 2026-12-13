import test from 'node:test';
import assert from 'node:assert/strict';
import {Lifecycle} from './lifecycle.mjs';
const states = l => l.status().map(x=>x.state);
test('independent startup, opt-in and idempotent enable', async()=>{
  let n=0; const l=new Lifecycle([{id:'reader',start:()=>{n++}},{id:'ai',start:()=>{throw Error('offline')}}]);
  assert.deepEqual(states(l),['disabled','disabled']);
  await l.start(['reader']); await l.enable('reader'); assert.equal(n,1);
  assert.deepEqual(states(l),['enabled','disabled']);
});
test('failed optional module rolls back and next module starts',async()=>{
  const log=[]; const l=new Lifecycle([{id:'ai',start:reg=>{reg(()=>log.push(1));reg(()=>log.push(2));throw Error('offline')}},{id:'reader',start:()=>log.push(3)}]);
  await l.start(['ai','reader']); assert.deepEqual(log,[2,1,3]); assert.deepEqual(states(l),['failed','enabled']);
});
test('failed cleanup retained, re-enable blocked, retry works',async()=>{
  let fail=true,n=0; const l=new Lifecycle([{id:'reader',start:reg=>{reg(()=>{n++});reg(()=>{if(fail)throw Error('busy')})}}]);
  await l.enable('reader'); await l.disable('reader'); assert.deepEqual(states(l),['cleanup-failed']); assert.equal(n,1);
  await assert.rejects(l.enable('reader'),/cleanup required/); fail=false; await l.disable('reader'); assert.equal(n,1); assert.deepEqual(states(l),['disabled']);
});
test('invalid selection has no partial startup',async()=>{
  let n=0; const l=new Lifecycle([{id:'reader',start:()=>n++}]);
  await assert.rejects(l.start(['reader','missing']),/unknown/); await assert.rejects(l.start(['reader','reader']),/invalid/); assert.equal(n,0);
});
test('concurrent lifecycle operations rejected',async()=>{
  let resolve; const l=new Lifecycle([{id:'reader',start:()=>new Promise(r=>{resolve=r})}]);
  const pending=l.enable('reader'); await assert.rejects(l.stop(),/busy/); resolve(); await pending; await l.stop(); assert.deepEqual(states(l),['disabled']);
});
test('stop cleans all modules despite failure; status snapshots independent',async()=>{
  let n=0; const l=new Lifecycle([{id:'reader',start:r=>r(()=>n++)},{id:'ai',start:r=>r(()=>{throw Error('failure')})}]);
  await l.start(['reader','ai']); l.status()[0].state='broken'; await l.stop(); assert.equal(n,1); assert.deepEqual(states(l),['disabled','cleanup-failed']);
});
test('invalid or duplicate module definitions rejected',()=>{
  assert.throws(()=>new Lifecycle([{id:'../path',start(){}}]),/invalid/);
  assert.throws(()=>new Lifecycle([{id:'reader',start(){}},{id:'reader',start(){}}]),/invalid/);
});
test('late disposer registration rejected',async()=>{
  let reg; const l=new Lifecycle([{id:'reader',start:r=>{reg=r}}]); await l.enable('reader'); assert.throws(()=>reg(()=>{}),/invalid disposer/);
});
test('stop reverses actual activation order, not declaration order',async()=>{
  const log=[]; const l=new Lifecycle([{id:'reader',start:r=>r(()=>log.push('reader'))},{id:'ai',start:r=>r(()=>log.push('ai'))}]);
  await l.start(['ai','reader']); await l.stop(); assert.deepEqual(log,['reader','ai']);
});
