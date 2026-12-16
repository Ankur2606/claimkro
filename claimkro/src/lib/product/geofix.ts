'use client';
/**
 * One fix, taken on the phone when a frame is captured.
 *
 * High accuracy, no cached position, ten seconds to answer. A fix is reused for
 * at most 45 seconds so a sweep of five frames asks the phone once or twice, not
 * five times, and still never sends a position older than the 60-second gate.
 * A refusal is returned as a state, never thrown: the sweep continues without it.
 */
export type ClientFix={lat:number|null;lon:number|null;accuracyM:number|null;atMs:number;permissionState:'granted'|'approximate'|'denied'|'unavailable'};
const REUSE_MS=45_000;
let cached:{fix:ClientFix;at:number}|null=null;

export function currentFix():Promise<ClientFix>{
 const at=Date.now();
 if(cached&&at-cached.at<REUSE_MS)return Promise.resolve(cached.fix);
 if(typeof navigator==='undefined'||!navigator.geolocation){
   const fix:ClientFix={lat:null,lon:null,accuracyM:null,atMs:at,permissionState:'unavailable'};
   return Promise.resolve(fix);
 }
 return new Promise(resolve=>{
   let settled=false;
   const done=(fix:ClientFix)=>{if(settled)return;settled=true;cached={fix,at:Date.now()};resolve(fix);};
   const timer=setTimeout(()=>done({lat:null,lon:null,accuracyM:null,atMs:Date.now(),permissionState:'unavailable'}),10_500);
   navigator.geolocation.getCurrentPosition(
     position=>{
       clearTimeout(timer);
       const accuracyM=Math.round(position.coords.accuracy||0);
       done({lat:position.coords.latitude,lon:position.coords.longitude,accuracyM,atMs:position.timestamp||Date.now(),permissionState:'granted'});
     },
     error=>{
       clearTimeout(timer);
       done({lat:null,lon:null,accuracyM:null,atMs:Date.now(),permissionState:error.code===1?'denied':'unavailable'});
     },
     {enableHighAccuracy:true,maximumAge:0,timeout:10_000},
   );
 });
}

/** Forget the cached fix, so a retry after "Not quite" asks the phone again. */
export function clearFix(){cached=null;}
