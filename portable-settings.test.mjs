import test from 'node:test';import assert from 'node:assert/strict';import {exportPreferences as e,planPreferencesRestore as p} from './portable-settings.mjs';
const s=()=>({language:'auto',density:'compact',enabledModules:['reader','ai','workspace']});
test('deterministic portable export',()=>assert.deepEqual(e(s()),{schema:1,kind:'portable-preferences',preferences:{language:'auto',density:'compact',enabledModules:['ai','reader','workspace']}}));
test('restore is a review draft, optional services remain disabled',()=>assert.deepEqual(p(e(s())),{state:'review-required',candidate:{language:'auto',density:'compact',enabledModules:['reader']},optionalModulesRequested:['ai','workspace'],requiresReauthorization:true}));
test('reject unknown fields including secrets and paths',()=>{for(const k of ['token','path','apiKey'])assert.throws(()=>e({...s(),[k]:'synthetic'}),/invalid/);assert.throws(()=>p({...e(s()),token:'synthetic'}),/unsupported/)});
test('reject invalid and duplicate module ids',()=>{for(const enabledModules of [['reader','reader'],['../module'],[null]])assert.throws(()=>e({...s(),enabledModules}),/invalid/)});
test('version mismatch fails closed',()=>assert.throws(()=>p({...e(s()),schema:2}),/unsupported/));
test('export and restore do not mutate caller data',()=>{const x=s();const b=e(x);const r=p(b);r.candidate.enabledModules.push('history');assert.deepEqual(x,s());assert.deepEqual(b,e(s()))});
test('sparse module list rejected',()=>assert.throws(()=>e({...s(),enabledModules:Array(1)}),/invalid/));
