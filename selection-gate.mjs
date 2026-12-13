// Pure per-reader scheduling gate. No text, timers, network or model calls.
// finish only after transport settles or confirms cancellation; never on a UI timeout alone.
export function createSelectionGate(maxBytes=16384) {
  if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>65536)throw Error('invalid budget');
  let generation=0, active=null, pending=null, closed=false;
  function next(){if(generation===Number.MAX_SAFE_INTEGER)throw Error('generation exhausted');return ++generation;}
  return Object.freeze({
    offer(bytes){
      if(closed)throw Error('closed');
      if(!Number.isSafeInteger(bytes)||bytes<1||bytes>maxBytes)throw Error('invalid selection size');
      pending={id:next(),bytes};
      return {id:pending.id,cancelId:active?.id??null};
    },
    invalidate(){if(closed)return null;next();pending=null;return active?.id??null;},
    claim(){if(closed||active||!pending)return null;active=pending;pending=null;return {...active};},
    finish(id){if(!active||active.id!==id)return {accepted:false,display:false};active=null;return {accepted:true,display:!closed&&id===generation};},
    close(){closed=true;pending=null;return active?.id??null;},
    status(){return {closed,activeId:active?.id??null,pendingId:pending?.id??null};}
  });
}
