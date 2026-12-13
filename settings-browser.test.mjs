// Actual headless Chromium test of the generated settings bundle in ordinary HTML.
// No real Zotero library, transport, credentials or native XUL.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const exe=['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser'].find(p=>fs.existsSync(p));
assert.ok(exe,'Chromium executable required');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'efz-settings-browser-'));
try{
 const bundle=fs.readFileSync(new URL('addon/bootstrap.js',import.meta.url),'utf8');
 assert.ok(!/<\/script/i.test(bundle),'unexpected script close');
 const checks=()=>{
  const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error('mismatch '+JSON.stringify([a,b]));};
  let raw=null,writes=0;
  const store=createCombinedSettingsStore({read:()=>raw,compareAndSet:(old,next)=>{if(raw!==old)return false;raw=next;writes++;return true;}});
  const ctrl=attachSettingsController(document.getElementById('root'),store,mountSettingsPanel);
  const form=()=>document.querySelector('form'),field=n=>form().elements.namedItem(n);
  const change=(n,v)=>{const x=field(n);if(x.type==='checkbox')x.checked=v;else x.value=v;x.dispatchEvent(new Event('input',{bubbles:true}));};
  eq(Object.keys(store.load().extension.connections).length,4);
  eq(field('ai').checked,false);eq(field('mt').checked,true);eq(field('local').checked,true);
  eq(field('detect').checked,false);eq(field('reconnect').checked,false);eq(writes,0);
  change('detect',true);change('reconnect',true);change('crossref',false);change('explorerMode','off');
  eq(writes,0);form().querySelector('[type=submit]').click();eq(writes,1);
  let s=store.load();eq(s.revision,1);eq(s.extension.connections.autoDetectLocal,true);eq(s.extension.connections.autoReconnect,true);eq(s.base.explorer.sourceCrossref,false);eq(s.base.explorer.mode,'off');eq(s.base.modules.ai,false);eq(s.extension.connections.localOnly,true);
  change('translationModule',false);change('explorerModule',false);field('cancel').click();eq(field('translationModule').checked,true);eq(field('explorerModule').checked,true);eq(writes,1);
  ctrl.dispose();eq(document.querySelector('#root').children.length,0);
  const next=attachSettingsController(document.getElementById('root'),store,mountSettingsPanel);
  eq(field('detect').checked,true);eq(field('explorerMode').value,'off');eq(field('crossref').checked,false);eq(writes,1);next.dispose();
  document.body.dataset.result='pass';
 };
 const html='<!doctype html><html><meta charset="utf-8"><body><main id="root"></main><script>'+bundle+'\ntry{('+checks.toString()+')()}catch(e){document.body.dataset.result="fail";document.body.dataset.error=String(e);}</script></body></html>';
 const file=path.join(root,'test.html');fs.writeFileSync(file,html,{flag:'wx'});
 const r=spawnSync(exe,['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--no-default-browser-check','--user-data-dir='+path.join(root,'profile'),'--dump-dom','file://'+file],{encoding:'utf8',timeout:25000,maxBuffer:4194304});
 assert.equal(r.status,0,r.stderr?.slice(-2000));
 assert.match(r.stdout,/<body data-result="pass">/,r.stdout.match(/<body[^>]*>/)?.[0]||'no browser marker');
 console.log('Passed actual Chromium settings edit/save/cancel/reopen checks');
}finally{fs.rmSync(root,{recursive:true,force:true});}
