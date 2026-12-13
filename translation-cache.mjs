// Bounded in-memory cache for trusted normalized identities; never persists or authorizes inference.
export function createTranslationCache({maxBytes=262144,maxEntries=128,ttlMs=300000,now}={}){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<0||maxBytes>16777216||!Number.isSafeInteger(maxEntries)||maxEntries<1||maxEntries>1024||!Number.isSafeInteger(ttlMs)||ttlMs<1||ttlMs>86400000||typeof now!=="function")throw Error("invalid cache limits");
 const entries=new Map();let used=0,lastTime=-1;
 function time(){const t=now();if(!Number.isSafeInteger(t)||t<0||t<lastTime)throw Error("invalid monotonic time");lastTime=t;return t;}
 function key(k){const fields=["scope","sourceDigest","contextDigest","provider","modelRevision","glossaryRevision","target","templateRevision"];if(!k||Object.getPrototypeOf(k)!==Object.prototype||Reflect.ownKeys(k).length!==fields.length||fields.some(f=>!Object.hasOwn(k,f)))throw Error("invalid cache identity");const vals=fields.map(f=>k[f]);for(let i=0;i<vals.length;i++){const v=vals[i];if(typeof v!=="string"||!(i===1||i===2?/^[a-f0-9]{64}$/:/^[A-Za-z0-9_-]{1,96}$/).test(v)||/\s/.test(v))throw Error("invalid cache identity");}return JSON.stringify(vals);}
 function bytes(s){if(typeof s!=="string"||!s.length||s.length>65536||/[\uD800-\uDFFF]/u.test(s))throw Error("invalid translation");let n=0;for(const ch of s){const c=ch.codePointAt(0);n+=c<=127?1:c<=2047?2:c<=65535?3:4;}return n;}
 function remove(k){const e=entries.get(k);if(e){used-=e.bytes;entries.delete(k);}}
 function expire(t){for(const [k,e] of entries)if(t-e.at>=ttlMs)remove(k);}
 return Object.freeze({
  get(identity){const k=key(identity),t=time();expire(t);const e=entries.get(k);if(!e)return null;entries.delete(k);entries.set(k,e);return e.value;},
  put(identity,value){const k=key(identity),size=bytes(value)+2*k.length,t=time();expire(t);remove(k);if(size>maxBytes)return false;while(entries.size>=maxEntries||used+size>maxBytes)remove(entries.keys().next().value);entries.set(k,{value,bytes:size,at:t});used+=size;return true;},
  clearScope(scope){if(typeof scope!=="string"||!/^[A-Za-z0-9_-]{1,96}$/.test(scope)||/\s/.test(scope))throw Error("invalid scope");for(const k of entries.keys())if(JSON.parse(k)[0]===scope)remove(k);},
  clear(){entries.clear();used=0;},
  status(){expire(time());return {entries:entries.size,accountedBytes:used,maxBytes,maxEntries};}
 });
}
