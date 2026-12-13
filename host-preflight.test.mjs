import test from 'node:test';
import assert from 'node:assert/strict';
import {hostPreflight as p} from './host-preflight.mjs';
test('stable major versions select separate adapters',()=>{assert.equal(p('9.0.1',{}).adapter,'zotero9');assert.equal(p('10.0.10',{}).adapter,'zotero10')});
test('unsupported and prerelease versions fail closed',()=>{for(const v of ['11.0','8.0','10.0-beta.1','10.0.01','10.0\n',null,'10.0.0.0.1'])assert.equal(p(v,{}).supported,false)});
test('absent observations do not enable capabilities',()=>{assert.ok(Object.values(p('10.0',{}).features).every(x=>!x))});
test('malformed observations rejected',()=>{for(const o of [null,[],{itemRead:'true'},{unknown:true},Object.create({itemRead:true})])assert.equal(p('9.0',o).supported,false)});
test('dependent capabilities are disabled without prerequisites',()=>{assert.equal(p('9.0',{selectionPosition:true,navigate:true,noteCreate:true}).features.navigate,false);assert.equal(p('9.0',{itemRead:true,selectionPosition:true}).features.selectionPosition,false)});
test('observed features remain candidates, not authorization',()=>{const r=p('10.0',{itemRead:true,readerEvents:true,selectionPosition:true,noteCreate:true});assert.equal(r.reason,'candidate-only');assert.equal(r.features.selectionPosition,true);assert.equal(r.features.noteCreate,true)});
