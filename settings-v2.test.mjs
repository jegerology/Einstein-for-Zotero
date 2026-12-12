import {defaults,validate,resetSection,exportSettings,planImport,effective} from './settings-v2.mjs';
function checks(){let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch");};const throws=f=>{let caught=false;try{f()}catch{caught=true}if(!caught)throw Error("expected error");};
eq(validate(defaults()),defaults());n++;
let s=defaults();s.appearance.fontPercent=150;s.translation.debounceMs=200;eq(validate(s),s);n++;
for(const v of [84,151,100.1,Infinity,"100",NaN]){s=defaults();s.appearance.fontPercent=v;throws(()=>validate(s));}n++;
s=defaults();s.translation.apiKey="synthetic";throws(()=>validate(s));n++;
s=defaults();delete s.reader.toolbar;throws(()=>validate(s));n++;
s=defaults();s.ai.providerRef="http://127.0.0.1";throws(()=>validate(s));n++;
s=defaults();s.appearance.theme="dark";s.reader.toolbar=false;const rs=resetSection(s,"appearance");eq(rs.appearance,defaults().appearance);eq(rs.reader.toolbar,false);eq(s.appearance.theme,"dark");n++;
throws(()=>resetSection(defaults(),"__proto__"));n++;
s=defaults();s.modules.ai=true;s.modules.workspace=true;s.translation.selectionMode="automatic";s.translation.titleMode="visible";s.translation.abstractMode="on-open";s.explorer.mode="on-open";s.performance.backgroundMode="idle";s.storage.autoExportReports=true;s.privacy.warnSync=false;let p=planImport(exportSettings(s));eq(p.candidate.modules.ai,false);eq(p.candidate.modules.workspace,false);eq(p.candidate.translation.selectionMode,"manual");eq(p.candidate.translation.titleMode,"manual");eq(p.candidate.translation.abstractMode,"manual");eq(p.candidate.explorer.mode,"manual");eq(p.candidate.performance.backgroundMode,"paused");eq(p.candidate.storage.autoExportReports,false);eq(p.candidate.privacy.warnSync,true);eq(p.requested,s);n++;
throws(()=>planImport({...exportSettings(defaults()),schema:1}));n++;
throws(()=>planImport({...exportSettings(defaults()),token:"synthetic"}));n++;
s=defaults();s.modules.ai=true;s.translation.selectionMode="automatic";s.explorer.mode="on-open";s.translation.ocrEnabled=true;eq(effective(s,{localInference:false,network:false,vision:false}),{selectionTranslation:"off",researchExplorer:"off",ocr:false});eq(effective(s,{localInference:true,network:true,vision:false}),{selectionTranslation:"automatic",researchExplorer:"on-open",ocr:false});n++;
throws(()=>effective(defaults(),{localInference:"true",network:true,vision:true}));n++;
s=defaults();Object.defineProperty(s.appearance,"theme",{get(){throw Error("should not invoke")},enumerable:true});throws(()=>validate(s));n++;
s=defaults();s.appearance[Symbol("hidden")]=true;throws(()=>validate(s));n++;
let a=defaults();a.reader.toolbar=false;eq(defaults().reader.toolbar,true);n++;return n;}
console.log('Passed '+checks()+' synthetic checks');
