import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewCanonicalAdvertisement,createCanonicalConnection} from './canonical-connection.mjs';
const registry=JSON.parse(readFileSync(new URL('contracts/ecosystem-v0.1.json',import.meta.url),'utf8'));
const raw=(app='wj',caps=['workspace.report','workspace.navigate'])=>({schema:1,offer:{app_id:app,protocols:[1],capabilities:caps},service_id:'synthetic-service',instance_id:'instance-a',identity_fingerprint:'a'.repeat(64),port:19322});
const binding={serviceId:'synthetic-service',instanceId:'instance-a',fingerprint:'a'.repeat(64),port:19322};
test('canonical advertisement uses same ownership registry, no authority',()=>{
 const a=reviewCanonicalAdvertisement(raw('wj',['workspace.report','models.infer','github.write']),registry);
 assert.equal(a.state,'unverified-advertisement');assert.deepEqual(a.candidates,['workspace.report']);assert.deepEqual(a.binding,binding);assert.equal(a.transferAuthorized,false);
});
test('old or malformed advertisements and unknown providers are not reinterpreted',()=>{
 assert.equal(reviewCanonicalAdvertisement({kind:'workspace',port:19322},registry).state,'invalid');
 assert.equal(reviewCanonicalAdvertisement({...raw(),port:80},registry).state,'invalid');
 assert.equal(reviewCanonicalAdvertisement({...raw(),endpoint:'https://example.invalid'},registry).state,'invalid');
 assert.equal(reviewCanonicalAdvertisement(raw('unknown',['workspace.report']),registry).state,'no-compatible-capabilities');
 assert.equal(reviewCanonicalAdvertisement(raw('wj',['models.infer']),registry).state,'no-compatible-capabilities');
});
test('independent direct MT does not require Einstein',()=>{
 const a=reviewCanonicalAdvertisement(raw('local-mt',['translation.text','translation.languages']),registry);
 assert.deepEqual(a.candidates,['translation.languages','translation.text']);assert.equal(a.connectAuthorized,false);
});
test('a compatible service still requires a verified grant reference and terminal handshake',()=>{
 const c=createCanonicalConnection({appId:'wj',registry,now:()=>0});
 c.observe(raw());c.enable(true);assert.equal(c.claim(),null);
 assert.throws(()=>c.configureVerifiedGrant({binding,expiresAt:100,operations:['models.infer']}));
 c.configureVerifiedGrant({binding,expiresAt:100,operations:['workspace.report']});
 const intent=c.claim();assert.equal(intent.purpose,'identity-handshake-only');assert.equal(intent.transferAuthorized,false);
 assert.deepEqual(c.status().operationCandidates,[]);
 assert.equal(c.settle(intent.id,'verified-connected').state,'connected');
 assert.deepEqual(c.status().operationCandidates,['workspace.report']);assert.equal(c.status().executeAuthorized,false);
});
test('changed advertised capabilities require re-review even with same instance',()=>{
 const c=createCanonicalConnection({appId:'wj',registry,now:()=>0});c.observe(raw());c.enable(true);c.configureVerifiedGrant({binding,expiresAt:100,operations:['workspace.report']});const q=c.claim();c.settle(q.id,'verified-connected');
 c.observe(raw('wj',['workspace.report']));assert.equal(c.claim(),null);assert.deepEqual(c.status().operationCandidates,[]);
});
test('changed identity suppresses stale handshake, different app cannot reuse slot',()=>{
 const c=createCanonicalConnection({appId:'wj',registry,now:()=>0});c.observe(raw());c.enable(true);c.configureVerifiedGrant({binding,expiresAt:100,operations:['workspace.report']});const q=c.claim();
 c.observe({...raw(),instance_id:'instance-b'});assert.equal(c.settle(q.id,'verified-connected').state,'stale');assert.equal(c.claim(),null);
 c.observe(raw('einstein',['models.infer']));assert.equal(c.status().advertisement,null);
});
test('expiry and revocation remove operation candidates',()=>{
 let t=0;const c=createCanonicalConnection({appId:'wj',registry,now:()=>t});c.observe(raw());c.enable(true);c.configureVerifiedGrant({binding,expiresAt:100,operations:['workspace.report']});const q=c.claim();c.settle(q.id,'verified-connected');
 t=100;assert.deepEqual(c.status().operationCandidates,[]);assert.equal(c.claim(),null);c.configureVerifiedGrant(null);assert.equal(c.status().state,'authorization-required');
});
test('offline then changed capabilities or identity still require review',()=>{
 const c=createCanonicalConnection({appId:'wj',registry,now:()=>0});c.observe(raw());c.enable(true);c.configureVerifiedGrant({binding,expiresAt:100,operations:['workspace.report']});let q=c.claim();c.settle(q.id,'verified-connected');
 c.observe(null);c.observe(raw());q=c.claim();assert.ok(q);c.settle(q.id,'verified-connected');c.observe(null);c.observe(raw('wj',['workspace.report']));assert.equal(c.claim(),null);
 c.configureVerifiedGrant({binding,expiresAt:100,operations:['workspace.report']});c.observe({...raw('wj',['workspace.report']),instance_id:'other'});c.observe(raw('wj',['workspace.report']));assert.equal(c.claim(),null);
});
