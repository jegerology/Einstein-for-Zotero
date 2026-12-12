import {resolveTheme,validatePalette} from './theme-contract.mjs';
const palettes={
  "light": {
    "surface": "#FFFFFF",
    "panel": "#F4F6F8",
    "text": "#202832",
    "muted": "#526170",
    "border": "#748292",
    "accent": "#365D83",
    "onAccent": "#FFFFFF",
    "focus": "#365D83"
  },
  "dark": {
    "surface": "#222830",
    "panel": "#2C343E",
    "text": "#F0F3F6",
    "muted": "#B6C2CF",
    "border": "#8998A9",
    "accent": "#9ABBDD",
    "onAccent": "#17202B",
    "focus": "#9ABBDD"
  },
  "highLight": {
    "surface": "#FFFFFF",
    "panel": "#FFFFFF",
    "text": "#000000",
    "muted": "#252525",
    "border": "#000000",
    "accent": "#003D80",
    "onAccent": "#FFFFFF",
    "focus": "#003D80"
  },
  "highDark": {
    "surface": "#000000",
    "panel": "#000000",
    "text": "#FFFFFF",
    "muted": "#F0F0F0",
    "border": "#FFFFFF",
    "accent": "#B8DCFF",
    "onAccent": "#000000",
    "focus": "#B8DCFF"
  }
};
function themeTests(){let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch");};const throws=f=>{let caught=false;try{f()}catch{caught=true}if(!caught)throw Error("expected rejection");};const p={theme:"host",accent:"host",highContrast:false,reducedMotion:false,fontPercent:100,opacityPercent:90,panelWidth:360,density:"comfortable"};const o={hostTheme:"dark",systemTheme:"light",highContrast:false,reducedMotion:false};eq(resolveTheme(p,o).mode,"dark");n++;eq(resolveTheme({...p,theme:"system"},o).mode,"light");n++;
for(const theme of ["light","dark"])for(const accent of ["host","slate","blue","teal","violet"])validatePalette(resolveTheme({...p,theme,accent},o).tokens);n++;
const pack={schema:1,light:{...palettes.light},dark:{...palettes.dark}};eq(resolveTheme(p,o,pack).source,"compatible-pack");n++;
eq(resolveTheme(p,o,{...pack,schema:2}).source,"rejected-pack-fallback");n++;
eq(resolveTheme(p,o,{...pack,dark:{...pack.dark,text:"#222830"}}).source,"rejected-pack-fallback");n++;
eq(resolveTheme(p,o,{...pack,dark:{...pack.dark,accent:"url(https://example.invalid)"}}).source,"rejected-pack-fallback");n++;
const a=resolveTheme({...p,theme:"light",accent:"teal"},{...o,highContrast:true,reducedMotion:true},pack);eq(a.source,"accessibility-fallback");eq(a.layout.opacityPercent,100);eq(a.layout.reducedMotion,true);eq(a.tokens,palettes.highLight);n++;
throws(()=>resolveTheme({...p,fontPercent:151},o));throws(()=>resolveTheme({...p,theme:"invalid"},o));n++;
const result=resolveTheme(p,o,pack);result.tokens.text="#000000";eq(resolveTheme(p,o,pack).tokens.text,palettes.dark.text);n++;
eq(resolveTheme(p,o,{...pack,dark:{...pack.dark,extra:"#FFFFFF"}}).source,"rejected-pack-fallback");n++;
return n;}
console.log('Passed '+themeTests()+' synthetic checks');
