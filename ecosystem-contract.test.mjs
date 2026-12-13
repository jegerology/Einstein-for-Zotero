import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewOffer} from './ecosystem-contract.mjs';
const registry=JSON.parse(readFileSync(new URL('contracts/ecosystem-v0.1.json',import.meta.url),'utf8'));
for(const v of registry.golden_vectors)test(v.name,()=>assert.deepEqual(reviewOffer(v.offer,v.supported,registry),v.expected));
