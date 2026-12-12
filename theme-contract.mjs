// Candidate semantic theme contract, not a finalized ecosystem palette. No DOM or CSS injection.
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
const accents={
  "light": {
    "slate": "#465569",
    "blue": "#365D83",
    "teal": "#28635A",
    "violet": "#684C83"
  },
  "dark": {
    "slate": "#B4C1D2",
    "blue": "#9ABBDD",
    "teal": "#8ACCC0",
    "violet": "#C8B4E4"
  }
};
function record(o,keys){return o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable===true&&Object.hasOwn(d,"value");});}
function luminance(hex){if(typeof hex!=="string"||!/^#[0-9A-Fa-f]{6}$/.test(hex)||hex.length!==7)throw Error("invalid color");const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
function validatePalette(p){const keys=Object.keys(palettes.light);if(!record(p,keys))throw Error("invalid palette");for(const k of keys)luminance(p[k]);for(const bg of ["surface","panel"]){if(contrast(p.text,p[bg])<4.5||contrast(p.muted,p[bg])<4.5||contrast(p.focus,p[bg])<3||contrast(p.border,p[bg])<3)throw Error("insufficient contrast");}if(contrast(p.accent,p.onAccent)<4.5)throw Error("insufficient contrast");return {...p};}
export function resolveTheme(preferences,observed,themePack=null){if(!record(preferences,["theme","accent","highContrast","reducedMotion","fontPercent","opacityPercent","panelWidth","density"])||!["host","system","light","dark"].includes(preferences.theme)||!["host","slate","blue","teal","violet"].includes(preferences.accent)||!["highContrast","reducedMotion"].every(k=>typeof preferences[k]==="boolean")||!Number.isInteger(preferences.fontPercent)||preferences.fontPercent<85||preferences.fontPercent>150||!Number.isInteger(preferences.opacityPercent)||preferences.opacityPercent<85||preferences.opacityPercent>100||!Number.isInteger(preferences.panelWidth)||preferences.panelWidth<260||preferences.panelWidth>720||!["compact","comfortable"].includes(preferences.density))throw Error("invalid appearance");
if(!record(observed,["hostTheme","systemTheme","highContrast","reducedMotion"])||!["light","dark"].includes(observed.hostTheme)||!["light","dark"].includes(observed.systemTheme)||typeof observed.highContrast!=="boolean"||typeof observed.reducedMotion!=="boolean")throw Error("invalid observations");
const mode=preferences.theme==="host"?observed.hostTheme:preferences.theme==="system"?observed.systemTheme:preferences.theme;const hc=observed.highContrast||preferences.highContrast;let tokens={...palettes[hc?(mode==="light"?"highLight":"highDark"):mode]};let source=hc?"accessibility-fallback":"local-fallback";
if(!hc&&themePack!==null){try{if(!record(themePack,["schema","light","dark"])||themePack.schema!==1)throw Error("incompatible theme");const checked={light:validatePalette(themePack.light),dark:validatePalette(themePack.dark)};tokens=checked[mode];source="compatible-pack";}catch{source="rejected-pack-fallback";}}
if(!hc&&preferences.accent!=="host"){tokens.accent=accents[mode][preferences.accent];tokens.onAccent=mode==="light"?"#FFFFFF":"#17202B";}validatePalette(tokens);
return {schema:1,mode,source,tokens,layout:{fontPercent:preferences.fontPercent,panelWidth:preferences.panelWidth,opacityPercent:hc?100:preferences.opacityPercent,density:preferences.density,reducedMotion:observed.reducedMotion||preferences.reducedMotion,highContrast:hc}};}
export {contrast,validatePalette};
