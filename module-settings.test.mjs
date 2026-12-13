import {moduleSettingsPlan} from './module-settings.mjs';
function moduleChecks(){
 let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch");};const throws=f=>{let ok=false;try{f()}catch{ok=true}if(!ok)throw Error("expected rejection");};
 const m=(id="reader")=>({moduleId:id,schema:1,enabled:true,fields:[{key:"show-panel",type:"boolean",default:true},{key:"width",type:"integer",default:360,min:260,max:720},{key:"layout",type:"choice",default:"bilingual",options:["bilingual","original"]}]});
 const saved={moduleId:"reader",schema:1,values:{"show-panel":false,width:500,layout:"original"}};
 let r=moduleSettingsPlan([m()],[]);eq(r.sections[0].values,{"show-panel":true,width:360,layout:"bilingual"});eq(r.applyAuthorized,false);n++;
 r=moduleSettingsPlan([m()],[saved]);eq(r.sections[0].values,saved.values);n++;
 r=moduleSettingsPlan([{...m(),enabled:false}],[saved]);eq(r.sections[0].state,"disabled");eq(r.preserved,[saved]);n++;
 r=moduleSettingsPlan([{...m(),schema:2}],[saved]);eq(r.sections[0].state,"migration-review");eq(r.sections[0].values,null);eq(r.preserved,[saved]);n++;
 r=moduleSettingsPlan([],[saved]);eq(r.preserved,[saved]);n++;
 r=moduleSettingsPlan([m(),m("translate")],[]);eq(r.sections.length,2);n++;
 r=moduleSettingsPlan([m()],[{...saved,values:{...saved.values,width:999}}]);eq(r.sections[0].state,"migration-review");n++;
 throws(()=>moduleSettingsPlan([m(),m()],[]));throws(()=>moduleSettingsPlan([m()],[saved,saved]));n++;
 for(const f of [{key:"x",type:"script",default:"run"},{key:"x",type:"integer",default:8,min:1,max:2},{key:"constructor",type:"boolean",default:true},{key:"x",type:"choice",default:"a",options:["a","a"]}])throws(()=>moduleSettingsPlan([{...m(),fields:[f]}],[]));n++;
 throws(()=>moduleSettingsPlan([],[{...saved,values:{endpoint:"http://example.invalid"}}]));throws(()=>moduleSettingsPlan([{...m(),fields:[{key:"x",type:"choice",default:"a",options:Array(1)}]}],[]));n++;
 r=moduleSettingsPlan([m()],[saved]);r.sections[0].values.width=600;eq(saved.values.width,500);n++;
 return n;
}
console.log('Passed '+moduleChecks()+' checks');
