import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildPreview, capabilitiesState} from "../adapter.mjs";
const manifest=JSON.parse(readFileSync(new URL("../contracts/capabilities-v1.json",import.meta.url)));
const source={library:"lib",item:"ITEM1",attachment:"ATT1",page:12};
const selection={source,text:"合成 😀"};
test("agrees on preview-only capability",()=>assert.equal(capabilitiesState(manifest),"preview-only"));
test("rejects missing, incompatible and escalated capabilities",()=>{
  for(const value of [null,{...manifest,protocol:2},{...manifest,capabilities:{...manifest.capabilities,"github.write":true}}])
    assert.equal(capabilitiesState(value),"incompatible");
});
test("no action without a deliberate preview request",()=>assert.throws(()=>buildPreview(selection)));
test("preserves physical page and provenance",()=>assert.deepEqual(buildPreview(selection,{userRequested:true}),{protocol:1,...selection}));
test("rejects unknown fields, local paths, oversized text and invalid UTF-16",()=>{
  for(const value of [{...selection,extra:true},{...selection,source:{...source,item:"../file"}},{...selection,text:"字".repeat(6000)},{...selection,text:"\ud800"}])
    assert.throws(()=>buildPreview(value,{userRequested:true}));
});
