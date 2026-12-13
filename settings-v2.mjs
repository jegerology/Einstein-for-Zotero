// Pure settings contract. Trusted parsed data only; no storage, UI, auth or network.
const rules = {
  "general": {
    "language": [
      "enum",
      "auto",
      [
        "auto",
        "zh-CN",
        "en"
      ]
    ],
    "advanced": [
      "bool",
      false
    ],
    "showConnection": [
      "bool",
      true
    ]
  },
  "appearance": {
    "theme": [
      "enum",
      "host",
      [
        "host",
        "system",
        "light",
        "dark"
      ]
    ],
    "accent": [
      "enum",
      "host",
      [
        "host",
        "slate",
        "blue",
        "teal",
        "violet"
      ]
    ],
    "density": [
      "enum",
      "comfortable",
      [
        "compact",
        "comfortable"
      ]
    ],
    "fontPercent": [
      "int",
      100,
      85,
      150
    ],
    "panelWidth": [
      "int",
      360,
      260,
      720
    ],
    "opacityPercent": [
      "int",
      100,
      85,
      100
    ],
    "reducedMotion": [
      "bool",
      true
    ],
    "highContrast": [
      "bool",
      false
    ]
  },
  "reader": {
    "selectionMenu": [
      "bool",
      true
    ],
    "sidePanel": [
      "bool",
      true
    ],
    "sourceLinks": [
      "bool",
      true
    ],
    "annotationActions": [
      "bool",
      true
    ],
    "wordLookup": [
      "bool",
      false
    ],
    "toolbar": [
      "bool",
      true
    ]
  },
  "translation": {
    "selectionMode": [
      "enum",
      "manual",
      [
        "off",
        "manual",
        "automatic"
      ]
    ],
    "targetLanguage": [
      "enum",
      "zh-CN",
      [
        "zh-CN",
        "zh-TW",
        "en",
        "ja",
        "ko",
        "fr",
        "de",
        "es",
        "ru",
        "pt"
      ]
    ],
    "layout": [
      "enum",
      "bilingual",
      [
        "bilingual",
        "translation-only",
        "popup"
      ]
    ],
    "debounceMs": [
      "int",
      300,
      200,
      1500
    ],
    "selectionMaxBytes": [
      "int",
      16384,
      256,
      65536
    ],
    "titleMode": [
      "enum",
      "manual",
      [
        "off",
        "manual",
        "visible"
      ]
    ],
    "abstractMode": [
      "enum",
      "manual",
      [
        "off",
        "manual",
        "on-open"
      ]
    ],
    "pageEnabled": [
      "bool",
      true
    ],
    "fullTextEnabled": [
      "bool",
      true
    ],
    "captionEnabled": [
      "bool",
      true
    ],
    "annotationEnabled": [
      "bool",
      true
    ],
    "ocrEnabled": [
      "bool",
      false
    ],
    "batchEnabled": [
      "bool",
      true
    ],
    "glossaryRef": [
      "ref",
      "default"
    ],
    "providerRef": [
      "ref",
      "default"
    ],
    "modelRef": [
      "ref",
      "default"
    ],
    "preserveTerminology": [
      "bool",
      true
    ]
  },
  "explorer": {
    "mode": [
      "enum",
      "manual",
      [
        "off",
        "manual",
        "on-open"
      ]
    ],
    "sourceOpenAlex": [
      "bool",
      true
    ],
    "sourceCrossref": [
      "bool",
      true
    ],
    "sourcePubmed": [
      "bool",
      true
    ],
    "sourceOrcid": [
      "bool",
      true
    ],
    "sourceInstitution": [
      "bool",
      false
    ],
    "maxWorks": [
      "int",
      30,
      5,
      100
    ],
    "maxAuthors": [
      "int",
      10,
      1,
      30
    ],
    "freshnessDays": [
      "int",
      14,
      1,
      90
    ],
    "includeReferences": [
      "bool",
      true
    ],
    "includeCiting": [
      "bool",
      true
    ],
    "includeExperts": [
      "bool",
      true
    ],
    "includeTimeline": [
      "bool",
      true
    ]
  },
  "ai": {
    "providerRef": [
      "ref",
      "default"
    ],
    "modelRef": [
      "ref",
      "default"
    ],
    "stream": [
      "bool",
      true
    ],
    "maxContextKiB": [
      "int",
      64,
      4,
      1024
    ],
    "temperaturePercent": [
      "int",
      20,
      0,
      100
    ]
  },
  "performance": {
    "interactiveConcurrency": [
      "int",
      1,
      1,
      2
    ],
    "backgroundConcurrency": [
      "int",
      1,
      1,
      2
    ],
    "queueLimit": [
      "int",
      16,
      1,
      64
    ],
    "timeoutSeconds": [
      "int",
      60,
      5,
      300
    ],
    "backgroundMode": [
      "enum",
      "manual",
      [
        "paused",
        "manual",
        "idle"
      ]
    ],
    "cacheMiB": [
      "int",
      256,
      0,
      2048
    ],
    "cacheDays": [
      "int",
      30,
      1,
      365
    ],
    "diagnostics": [
      "bool",
      false
    ]
  },
  "storage": {
    "keepTaskHistory": [
      "bool",
      true
    ],
    "historyDays": [
      "int",
      365,
      7,
      3650
    ],
    "autoExportReports": [
      "bool",
      false
    ],
    "archiveMode": [
      "enum",
      "reference",
      [
        "reference",
        "explicit-copy"
      ]
    ]
  },
  "modules": {
    "reader": [
      "bool",
      true
    ],
    "translation": [
      "bool",
      true
    ],
    "explorer": [
      "bool",
      true
    ],
    "einstein": [
      "bool",
      false
    ],
    "workspace": [
      "bool",
      false
    ],
    "ai": [
      "bool",
      false
    ],
    "export": [
      "bool",
      true
    ],
    "history": [
      "bool",
      true
    ]
  },
  "privacy": {
    "previewContext": [
      "bool",
      true
    ],
    "redactDiagnostics": [
      "bool",
      true
    ],
    "warnSync": [
      "bool",
      true
    ]
  }
};
function ownRecord(v){return v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype&&Reflect.ownKeys(v).every(k=>typeof k==="string"&&Object.getOwnPropertyDescriptor(v,k)?.enumerable===true&&Object.hasOwn(Object.getOwnPropertyDescriptor(v,k),"value"));}
function valid(v,r){switch(r[0]){case "bool":return typeof v==="boolean";case "int":return Number.isSafeInteger(v)&&v>=r[2]&&v<=r[3];case "enum":return r[2].includes(v);case "ref":return typeof v==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(v)&&!/\s/.test(v);default:return false;}}
export function defaults(){return Object.fromEntries(Object.entries(rules).map(([s,fields])=>[s,Object.fromEntries(Object.entries(fields).map(([k,r])=>[k,r[1]]))]));}
export function validate(snapshot){if(!ownRecord(snapshot)||Object.keys(snapshot).length!==Object.keys(rules).length)throw Error("invalid settings");const result=defaults();for(const [s,fields] of Object.entries(rules)){if(!Object.hasOwn(snapshot,s)||!ownRecord(snapshot[s])||Object.keys(snapshot[s]).length!==Object.keys(fields).length)throw Error("invalid section");for(const [k,r] of Object.entries(fields)){if(!Object.hasOwn(snapshot[s],k)||!valid(snapshot[s][k],r))throw Error("invalid preference");result[s][k]=snapshot[s][k];}}return result;}
export function resetSection(snapshot,section){const copy=validate(snapshot);if(!Object.hasOwn(rules,section))throw Error("unknown section");copy[section]=defaults()[section];return copy;}
export function exportSettings(snapshot){return {schema:2,kind:"portable-settings",settings:validate(snapshot)};}
export function planImport(bundle){if(!ownRecord(bundle)||Object.keys(bundle).length!==3||!Object.hasOwn(bundle,"schema")||bundle.schema!==2||!Object.hasOwn(bundle,"kind")||bundle.kind!=="portable-settings"||!Object.hasOwn(bundle,"settings"))throw Error("unsupported bundle");const requested=validate(bundle.settings);const candidate=validate(requested);for(const k of ["einstein","workspace","ai"])candidate.modules[k]=false;candidate.translation.selectionMode=candidate.translation.selectionMode==="automatic"?"manual":candidate.translation.selectionMode;candidate.translation.titleMode=candidate.translation.titleMode==="visible"?"manual":candidate.translation.titleMode;candidate.translation.abstractMode=candidate.translation.abstractMode==="on-open"?"manual":candidate.translation.abstractMode;candidate.explorer.mode=candidate.explorer.mode==="on-open"?"manual":candidate.explorer.mode;candidate.performance.backgroundMode="paused";candidate.storage.autoExportReports=false;candidate.performance.diagnostics=false;for(const k of ["previewContext","redactDiagnostics","warnSync"])candidate.privacy[k]=true;return {state:"review-required",requested,candidate,requiresReauthorization:true};}
export function effective(snapshot,policy){const s=validate(snapshot);if(!ownRecord(policy)||Object.keys(policy).length!==3||!["localInference","network","vision"].every(k=>Object.hasOwn(policy,k)&&typeof policy[k]==="boolean"))throw Error("invalid observed policy");return {selectionTranslation:s.modules.translation&&s.modules.ai&&policy.localInference?s.translation.selectionMode:"off",researchExplorer:s.modules.explorer&&policy.network?s.explorer.mode:"off",ocr:s.modules.translation&&s.modules.ai&&s.translation.ocrEnabled&&policy.localInference&&policy.vision};}
