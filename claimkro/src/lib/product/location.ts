/**
 * Location, kept small and honest.
 *
 * One fix per event: enrolment, and each frame at capture. The server computes
 * the distance to the shop's enrolled point and freezes the radius decision when
 * the frame is written, so a later radius change cannot rewrite an old sweep.
 *
 * What a passing check proves is written on the card and never rounded up: the
 * phone reported being at the address, and nothing here says who held it.
 */
import type { ProductCheck } from './types';

export type PermissionState='granted'|'approximate'|'denied'|'unavailable';
export type VerificationMethod='owner_confirmed_on_site'|'owner_typed_only'|'unverified';

/** A fix coarser than this is not evidence of being anywhere in particular. */
export const GATE_ACCURACY_M=100;
/** A fix older than this at capture is a different claim about a different moment. */
export const GATE_AGE_MS=60_000;
export const DEFAULT_RADIUS_M=150;
export const MIN_RADIUS_M=100;
export const LIMIT_LINE='Proves the phone was at the address. Does not prove who held it.';
/**
 * A row with no measurement describes the absence of evidence and never what
 * evidence would prove. The limit line is for a row that did measure: on an
 * unmeasured row "Proves the phone was at the address" contradicts the badge
 * directly above it, so both location rows say this instead.
 */
export const NO_EVIDENCE_LINE="No location evidence was recorded. The phone's presence at the insured address cannot be established. This does not establish who held the phone.";

const states:PermissionState[]=['granted','approximate','denied','unavailable'];
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);

export type ParsedFix={permissionState:PermissionState;lat:number|null;lon:number|null;accuracyM:number|null;atMs:number|null};
/** Reads the fix the phone sent with a frame. Never trusts anything it cannot check. */
export function parseFix(value:unknown):ParsedFix{
 const v=(value&&typeof value==='object'?value:{}) as Record<string,unknown>;
 const permissionState=typeof v.permissionState==='string'&&(states as string[]).includes(v.permissionState)?v.permissionState as PermissionState:'unavailable';
 const lat=finite(v.lat)&&v.lat>=-90&&v.lat<=90?v.lat:null;
 const lon=finite(v.lon)&&v.lon>=-180&&v.lon<=180?v.lon:null;
 const accuracyM=finite(v.accuracyM)&&v.accuracyM>=0&&v.accuracyM<=100_000?Math.round(v.accuracyM):null;
 const atMs=finite(v.atMs)&&v.atMs>0&&v.atMs<4_102_444_800_000?v.atMs:null;
 if(lat===null||lon===null)return {permissionState:permissionState==='granted'?'unavailable':permissionState,lat:null,lon:null,accuracyM,atMs};
 return {permissionState,lat,lon,accuracyM,atMs};
}

export type ShopPoint={lat:number;lon:number;radiusM:number;pointVersion:number;verificationMethod:VerificationMethod;label:string|null;declaredAddress:string|null};

export type FrameMeasure={
 lat:number|null;lon:number|null;accuracyM:number|null;fixAgeMs:number|null;fixSource:string;permissionState:PermissionState;
 measured:boolean;distanceToShopM:number|null;insideRadius:boolean|null;shopPointVersion:number|null;
 reason:'ok'|'no-fix'|'permission-denied'|'approximate'|'stale'|'no-shop-point';
 capturedAtClient:Date|null;
};

const RAD=Math.PI/180;
/** Great-circle distance in metres. The only arithmetic per frame; no third party sees a frame. */
export function distanceM(aLat:number,aLon:number,bLat:number,bLon:number){
 const dLat=(bLat-aLat)*RAD,dLon=(bLon-aLon)*RAD;
 const s=Math.sin(dLat/2)**2+Math.cos(aLat*RAD)*Math.cos(bLat*RAD)*Math.sin(dLon/2)**2;
 return Math.round(2*6_371_000*Math.asin(Math.min(1,Math.sqrt(s))));
}

/**
 * The one decision this feature makes: was this frame measured at the shop?
 * A missing fix is "not measured" and says why. It is never a pass and never a
 * failure, because a phone that could not see the sky is not a fraudster.
 */
export function measure(fix:ParsedFix,shop:ShopPoint|null,now=new Date()):FrameMeasure{
 const base:FrameMeasure={lat:fix.lat,lon:fix.lon,accuracyM:fix.accuracyM,fixAgeMs:null,fixSource:'device',permissionState:fix.permissionState,measured:false,distanceToShopM:null,insideRadius:null,shopPointVersion:shop?.pointVersion??null,reason:'no-fix',capturedAtClient:fix.atMs?new Date(fix.atMs):null};
 if(fix.lat===null||fix.lon===null){
   base.reason=fix.permissionState==='denied'?'permission-denied':'no-fix';
   return base;
 }
 const fixAgeMs=fix.atMs===null?GATE_AGE_MS+1:Math.max(0,now.getTime()-fix.atMs);
 base.fixAgeMs=fixAgeMs;
 if(fix.permissionState!=='granted'){base.reason='approximate';return base;}
 if(fix.accuracyM===null||fix.accuracyM>GATE_ACCURACY_M){base.reason='approximate';return base;}
 if(fixAgeMs>GATE_AGE_MS){base.reason='stale';return base;}
 if(!shop){base.reason='no-shop-point';return base;}
 const distance=distanceM(fix.lat,fix.lon,shop.lat,shop.lon);
 base.measured=true;
 base.reason='ok';
 base.distanceToShopM=distance;
 base.insideRadius=distance<=shop.radiusM;
 return base;
}

/** The reason in words, for the card and the pack. Never a provider payload. */
export function reasonLine(reason:FrameMeasure['reason'],permissionState:PermissionState){
 switch(reason){
   case 'permission-denied':return 'The phone did not share its location.';
   case 'approximate':return permissionState==='approximate'?'The phone shared an approximate location, which is too coarse to check.':'The fix was too coarse to check (over 100 m).';
   case 'stale':return 'The position was more than a minute old when the frame was captured.';
   case 'no-shop-point':return 'No shop location is enrolled, so there is nothing to measure against.';
   case 'no-fix':return 'No location was recorded.';
   default:return '';
 }
}

const metres=(m:number|null)=>m===null?'':m>=1000?`${(m/1000).toFixed(1)} km`:`${m} m`;
const point=(lat:number|null,lon:number|null)=>lat===null||lon===null?'':`${Math.abs(lat).toFixed(4)} ${lat>=0?'N':'S'} ${Math.abs(lon).toFixed(4)} ${lon>=0?'E':'W'}`;
export {metres,point};

export type ClaimLocation={
 addressSnapshot:{text:string|null;lat:number|null;lon:number|null;label:string|null;source:string|null;verifiedAt:string|null;method:VerificationMethod;radiusM:number}|null;
 framesTotal:number;framesWithFix:number;framesInsideRadius:number;framesOutsideRadius:number;framesNoFix:number;
 maxDistanceM:number|null;worstAccuracyM:number|null;medianAccuracyM:number|null;
 sweepFirstAt:string|null;sweepLastAt:string|null;
 lossPhoto:{measured:boolean;distanceToShopM:number|null;accuracyM:number|null;permissionState:string|null;reason:FrameMeasure['reason']}|null;
 verdict:'inside'|'outside'|'mixed'|'not_measured';
 statement:string;
};

export type MeasuredFrame={measured:boolean;insideRadius:boolean|null;distanceToShopM:number|null;accuracyM:number|null;reason:FrameMeasure['reason'];permissionState:PermissionState;createdAt:Date};

/**
 * The block that goes into the claim, and the one sentence both the card and the
 * pack print. Stored verbatim at build time so they cannot drift apart.
 */
export function buildClaimLocation(frames:MeasuredFrame[],loss:MeasuredFrame|null,shop:ShopPoint|null):ClaimLocation{
 const total=frames.length;
 const withFix=frames.filter(f=>f.measured);
 const inside=withFix.filter(f=>f.insideRadius).length;
 const outside=withFix.filter(f=>f.insideRadius===false).length;
 const distances=withFix.map(f=>f.distanceToShopM).filter((n):n is number=>n!==null);
 const accuracies=withFix.map(f=>f.accuracyM).filter((n):n is number=>n!==null).sort((a,b)=>a-b);
 const maxDistanceM=distances.length?Math.max(...distances):null;
 const medianAccuracyM=accuracies.length?accuracies[Math.floor(accuracies.length/2)]:null;
 const worstAccuracyM=accuracies.length?accuracies[accuracies.length-1]:null;
 const times=frames.map(f=>f.createdAt.getTime()).sort((a,b)=>a-b);
 const verdict:ClaimLocation['verdict']=!total||!withFix.length?'not_measured':outside===0?'inside':inside===0?'outside':'mixed';
 const radius=shop?.radiusM??DEFAULT_RADIUS_M;
 const why=frames.find(f=>!f.measured)?.reason??'no-fix';
 const statement=
   verdict==='inside'?(total===1?`The sweep frame was recorded ${metres(maxDistanceM)} from the insured address.`:`${inside} of ${total} sweep frames were recorded within ${metres(maxDistanceM)} of the insured address.`)
   :verdict==='mixed'?`${inside} of ${total} sweep frames were recorded within ${radius} m of the insured address; ${outside} ${outside===1?'was':'were'} outside, the furthest ${metres(maxDistanceM)}.`
   :verdict==='outside'?(total===1?`The sweep frame was recorded ${metres(maxDistanceM)} from the insured address, outside the ${radius} m radius.`:`All ${outside} measured sweep frames were outside ${radius} m of the insured address, the furthest ${metres(maxDistanceM)}.`)
   :total?`No sweep location was measured: ${reasonLine(why,frames[0]?.permissionState??'unavailable').replace(/\.$/,'').toLowerCase()}. Nothing was measured, so this is not a failure.`
   :'No sweep frames were recorded, so the sweep location was not measured.';
 return {
   addressSnapshot:shop?{text:shop.declaredAddress,lat:shop.lat,lon:shop.lon,label:shop.label,source:null,verifiedAt:null,method:shop.verificationMethod,radiusM:shop.radiusM}:null,
   framesTotal:total,framesWithFix:withFix.length,framesInsideRadius:inside,framesOutsideRadius:outside,framesNoFix:total-withFix.length,
   maxDistanceM,worstAccuracyM,medianAccuracyM,
   sweepFirstAt:times.length?new Date(times[0]).toISOString():null,
   sweepLastAt:times.length?new Date(times[times.length-1]).toISOString():null,
   lossPhoto:loss?{measured:loss.measured,distanceToShopM:loss.distanceToShopM,accuracyM:loss.accuracyM,permissionState:loss.permissionState,reason:loss.reason}:null,
   verdict,statement,
 };
}

/**
 * The two location rows for the checks card. Row 7, the policy address, is not
 * here on purpose: the policy schedule carries no address yet, and a row that is
 * not a check cannot be counted as a tick.
 */
export function locationChecks(loc:ClaimLocation|null):ProductCheck[]{
 if(!loc)return [];
 const radius=loc.addressSnapshot?.radiusM??DEFAULT_RADIUS_M;
 const sweep:ProductCheck=loc.verdict==='not_measured'
   ?{label:'Sweep at the insured address',outcome:'not-measured',detail:NO_EVIDENCE_LINE}
   :{label:'Sweep at the insured address',outcome:loc.framesOutsideRadius?'review':'pass',detail:`${loc.statement} Worst fix accuracy ${loc.worstAccuracyM??0} m.`,limit:LIMIT_LINE};
 const loss=loc.lossPhoto;
 const lossRow:ProductCheck=!loss
   ?{label:'Loss photographed on site',outcome:'not-measured',detail:NO_EVIDENCE_LINE}
   :!loss.measured
   ?{label:'Loss photographed on site',outcome:'not-measured',detail:NO_EVIDENCE_LINE}
   :{label:'Loss photographed on site',outcome:(loss.distanceToShopM??0)>radius?'review':'pass',detail:`The loss photo was taken ${metres(loss.distanceToShopM)} from the insured address, with a fix accurate to ${loss.accuracyM??0} m.`,limit:LIMIT_LINE};
 return [sweep,lossRow];
}

/**
 * One reverse geocode per shop, server-side, cached on the shop row. Google when
 * a Maps key is configured; OpenStreetMap's Nominatim otherwise, with its
 * attribution kept on the row. A failure returns null and the screen shows the
 * coordinates rather than inventing an address.
 */
export async function reverseGeocode(lat:number,lon:number):Promise<{label:string;source:string}|null>{
 const google=process.env.GOOGLE_MAPS_API_KEY;
 try{
   if(google){
     const url=`https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat.toFixed(6)},${lon.toFixed(6)}&region=in&key=${google}`;
     const res=await fetch(url,{signal:AbortSignal.timeout(5000),cache:'no-store'});
     if(!res.ok)return null;
     const data=await res.json() as {status?:string;results?:{formatted_address?:string}[]};
     const label=data.results?.[0]?.formatted_address;
     return label?{label,source:'Google Maps'}:null;
   }
   const url=`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=0&lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}`;
   const res=await fetch(url,{headers:{'user-agent':'ClaimKro/1.0 (support@claimkro.app)'},signal:AbortSignal.timeout(5000),cache:'no-store'});
   if(!res.ok)return null;
   const data=await res.json() as {display_name?:string};
   return data.display_name?{label:data.display_name,source:'© OpenStreetMap contributors'}:null;
 }catch{return null;}
}

/** The attribution line the screen prints beside a resolved address. */
export function attribution(source:string|null|undefined){
 if(!source)return '';
 // Only ever name the provider that actually answered. A sample or typed label
 // carries no third-party attribution at all.
 if(source.includes('OpenStreetMap'))return '© OpenStreetMap contributors';
 return source==='Google Maps'?'Google Maps':'';
}
