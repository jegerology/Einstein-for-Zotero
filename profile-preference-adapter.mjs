// Host adapter candidate for a single parent-process writer; no actual host execution here.
export function createProfilePreferenceAdapter(prefs){
 const key="extensions.einstein-for-zotero.dev.settings.snapshot";
 if(!prefs||!["prefHasUserValue","getPrefType","getStringPref","setStringPref","prefIsLocked"].every(k=>typeof prefs[k]==="function"))throw Error("unsupported preference backend");
 // nsIPrefBranch constants: PREF_INVALID=0, PREF_STRING=32.
 const read=()=>{
  const type=prefs.getPrefType(key),user=prefs.prefHasUserValue(key);
  if(user===false&&type===0)return null;
  if(user!==true||type!==32)throw Error("unexpected preference type or default");
  const raw=prefs.getStringPref(key);
  if(typeof raw!=="string"||raw.length>65536)throw Error("invalid preference value");
  return raw;
 };
 return Object.freeze({
  read,
  compareAndSet(expected,next){
   if((expected!==null&&(typeof expected!=="string"||expected.length>65536))||typeof next!=="string"||next.length>65536||!next.length)throw Error("invalid preference write");
   if(prefs.prefIsLocked(key)!==false)throw Error("preference locked");
   if(read()!==expected)return false;
   // No await. Requires single parent process, one shared coordinator and no reentrant writers.
   prefs.setStringPref(key,next);
   // Acknowledgement is in-process only, not a durable disk flush.
   if(read()!==next)throw Error("preference changed during save");
   return true;
  }
 });
}
