import {sourceSnapshot,compareSource} from './source-snapshot.mjs';
import {regionSnapshot,displayRects} from './pdf-region.mjs';
// Local candidate only. No real host verification, transfer or mutation.
export function prepareRegionReview(captured,current,region,explicit){
 if(explicit!==true)throw Error("explicit local review required");
 const a=sourceSnapshot(captured),b=sourceSnapshot(current);
 const p=regionSnapshot(region);
 const match=compareSource(a,b);
 if(match.state!=="snapshot-match")return {state:match.state,preview:null,writeAuthorized:false,transferAuthorized:false};
 if(p.pageIndex!==a.pageIndex)return {state:"region-page-mismatch",preview:null,writeAuthorized:false,transferAuthorized:false};
 // The host adapter must independently re-observe the page geometry before calling.
 return {state:"local-review-only",preview:{source:a,region:p,display:displayRects(p),legacyPhysicalPage:a.pageIndex+1},writeAuthorized:false,transferAuthorized:false};
}
