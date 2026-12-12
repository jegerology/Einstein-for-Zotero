import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { buildPreview, capabilitiesState } from "../adapter.mjs";

const core = process.argv[2];
if (!core) throw new Error("usage: node tests/verify-interop.mjs PATH_TO_EINSTEIN_PY");
const python = process.env.PYTHON || "python";
function command(name, input) {
  const result = spawnSync(python, [core, name], { input, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}
assert.equal(capabilitiesState(command("capabilities")), "preview-only");
const selection = {
  source:{library:"demo",item:"ITEM1",attachment:"ATT1",page:12},
  text:"合成 example 😀",
};
const result = command("preview",JSON.stringify(buildPreview(selection,{userRequested:true})));
assert.deepEqual(result.source,selection.source);
assert.equal(result.status,"preview-only");
assert.equal(result.bytes,Buffer.byteLength(selection.text));
assert.equal(result.sha256,createHash("sha256").update(selection.text).digest("hex"));
assert.equal(Object.hasOwn(result,"text"),false);
console.log("Synthetic JS ↔ Python CLI interoperability: passed");
