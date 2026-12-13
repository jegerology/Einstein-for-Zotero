// Candidate build helper. Fixed source files, trusted checkout only.
import {readFileSync,writeFileSync} from 'node:fs';
const files=["lifecycle.mjs","host-preflight.mjs","module-registry.mjs","standalone-core.mjs"];
const combined=files.map(name=>readFileSync(new URL(name,import.meta.url),'utf8').replace(/^import .*;\n/gm,'').replace(/^export (?=(class|function) )/gm,'')).join('\n');
const entry=readFileSync(new URL('native-core-entry.js',import.meta.url),'utf8');
const path=process.argv[2];if(!path)throw Error('explicit new output required');
writeFileSync(path,combined+'\n'+entry,{flag:'wx'});
