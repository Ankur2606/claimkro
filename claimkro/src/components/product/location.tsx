'use client';
import { useState } from 'react';
import { CircleAlert, Crosshair, Info, MapPin, Trash2 } from 'lucide-react';
import { clearFix, currentFix } from '@/lib/product/geofix';
import { attribution, metres, point, type ClaimLocation } from '@/lib/product/location';
import s from './product.module.css';

export type ShopLocationStatus={
 enrolled:boolean;enrolledLat:number|null;enrolledLon:number|null;enrolledAccuracyM:number|null;enrolledAt:string|null;
 addressLabel:string|null;labelSource:string|null;verificationMethod:string;radiusM:number;declaredAddress:string|null;
 frames:{total:number;measured:number;inside:number};
};

const methodWords=(method:string)=>method==='owner_confirmed_on_site'?'Confirmed at the shop':method==='owner_typed_only'?'Typed by the owner, not confirmed at the shop':'Not checked';
const ist=(iso:string|null)=>iso?new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'2-digit',month:'short',year:'numeric'}).format(new Date(iso)):'—';

/**
 * Where the shop is, in the owner's hands.
 *
 * One fix, taken here and now, is the only thing that sets the point. A refusal
 * costs a check, never the feature: the typed address is saved and the pack says
 * in words that the location was not confirmed at the shop.
 */
export function EnrolLocation({initial}:{initial:ShopLocationStatus}){
 const [status,setStatus]=useState(initial);
 // The tally arrives only with the GET answer, so a body without it keeps the
 // last one instead of leaving the field undefined.
 const frames=status.frames??{total:0,measured:0,inside:0};
 const [address,setAddress]=useState(initial.declaredAddress??'');
 const [busy,setBusy]=useState(false);
 const [placed,setPlaced]=useState<{label:string|null;accuracyM:number|null}|null>(null);
 const [note,setNote]=useState('');
 const [error,setError]=useState('');
 async function send(body:Record<string,unknown>){
   const res=await fetch('/api/product/shop/location',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
   const data=await res.json().catch(()=>null);
   if(!res.ok)throw new Error(data?.error??'This step could not be completed.');
   return data as ShopLocationStatus&{placed?:boolean;reason?:string;accuracyM?:number|null;label?:string|null;source?:string|null};
 }
 async function take(){
   if(busy)return;setBusy(true);setError('');setNote('');
   try{
     clearFix();
     const fix=await currentFix();
     const data=await send({address,fix});
     // A POST answers with the shop row and not with the frame tally, so the
     // tally this page already holds is kept rather than replaced with nothing.
     setStatus((prev)=>({...prev,...data,frames:(data as Partial<ShopLocationStatus>).frames??prev.frames}));
     if(data.placed)setPlaced({label:data.label??null,accuracyM:data.accuracyM??null});
     else setNote(data.reason==='coarse'?`The phone placed us within ${data.accuracyM??0} m, which is too coarse to check. Step outside or by a window and try again.`:'Location off. Your claim pack will say the sweep location was not checked.');
   }catch(e){setError(e instanceof Error?e.message:'The location could not be saved.');}finally{setBusy(false);}
 }
 async function confirm(){
   if(busy)return;setBusy(true);setError('');
   try{const data=await send({confirm:true});setStatus((prev)=>({...prev,...data,frames:(data as Partial<ShopLocationStatus>).frames??prev.frames}));setPlaced(null);setNote('Confirmed at the shop.');}
   catch(e){setError(e instanceof Error?e.message:'The confirmation could not be saved.');}finally{setBusy(false);}
 }
 async function remove(){
   if(busy||!window.confirm('Delete the shop location? The coordinates go, and any later claim says the location was not measured.'))return;
   setBusy(true);setError('');
   try{
     const res=await fetch('/api/product/shop/location',{method:'DELETE'});
     const data=await res.json().catch(()=>null);
     if(!res.ok)throw new Error(data?.error??'The location could not be deleted.');
     const fresh=await fetch('/api/product/shop/location',{cache:'no-store'}).then(r=>r.json() as Promise<ShopLocationStatus>);
     setStatus(fresh);setPlaced(null);setNote('Location data deleted.');
   }catch(e){setError(e instanceof Error?e.message:'The location could not be deleted.');}finally{setBusy(false);}
 }
 return <section className={s.card} data-location="card">
   <h2>Shop location</h2>
   <p className={s.note}>We use this once, to check that the shelves we photograph are at the address on your policy. We do not track you.</p>
   <div className={s.form} style={{marginTop:12}}>
     <label>Shop address<input value={address} maxLength={240} onChange={e=>setAddress(e.target.value)} placeholder="Shop name, street, area, city"/></label>
   </div>
   <div className={s.sectionActions}>
     <button type="button" className={s.primary} disabled={busy} onClick={()=>void take()}><Crosshair size={16}/> {busy?'Asking the phone…':'Use this phone’s location'}</button>
     {status.enrolled&&<button type="button" className={s.outline} disabled={busy} onClick={()=>void remove()}><Trash2 size={16}/> Delete location data</button>}
   </div>
   {placed&&<div className={s.notice} role="status" style={{marginTop:12}}><p style={{margin:0}}><MapPin size={16} aria-hidden="true"/> Placed at {placed.label??'the coordinates below'}{placed.accuracyM!==null?` plus or minus ${placed.accuracyM} m`:''}. Is this your shop?</p><div className={s.sectionActions} style={{marginTop:10}}><button type="button" className={s.primary} disabled={busy} onClick={()=>void confirm()}>Yes, this is my shop</button><button type="button" className={s.outline} disabled={busy} onClick={()=>{setPlaced(null);setNote('Not saved as confirmed. Step outside or by a window and take the location again.');}}>Not quite</button></div></div>}
   {note&&<p className={s.note} role="status">{note}</p>}
   {error&&<p className={s.notice} role="alert">{error}</p>}
   {status.enrolled&&<div className={`${s.table} ${s.tableSplit}`} style={{marginTop:14}}>
     <div className={s.row}><span>Coordinates</span><b>{point(status.enrolledLat,status.enrolledLon)}</b></div>
     <div className={s.row}><span>Accuracy</span><b>{status.enrolledAccuracyM===null?'Not recorded':`plus or minus ${status.enrolledAccuracyM} m`}</b></div>
     <div className={s.row}><span>Recorded</span><b>{ist(status.enrolledAt)}</b></div>
     <div className={s.row}><span>How</span><b>{methodWords(status.verificationMethod)}</b></div>
     <div className={s.row}><span>Radius checked</span><b>{status.radiusM} m</b></div>
     {status.addressLabel&&<div className={s.row}><span>Address on record</span><b style={{textAlign:'right'}}>{status.addressLabel}<small style={{display:'block',opacity:.7}}>{attribution(status.labelSource)}</small></b></div>}
     {frames.total
     ?<div className={s.row}><span>Frames measured</span><b>{frames.measured} of {frames.total}{frames.total?` · ${frames.inside} inside`:''}</b></div>
     :<div className={s.row}><span>Frames</span><b>No frames recorded</b></div>}
   </div>}
   {!status.enrolled&&<p className={s.note}><Info size={14} aria-hidden="true"/> No shop point yet. Sweeps are still recorded; their location row reads not measured.</p>}
 </section>;
}

/** The claim file's location block. Same sentence the pack prints, verbatim. */
export function ClaimLocationCard({location}:{location:ClaimLocation|null}){
 if(!location)return null;
 const snap=location.addressSnapshot;
 return <section className={s.card} data-location="claim">
   <h2>Sweep location</h2>
   <p className={s.note}>{location.statement}</p>
   <div className={s.table} style={{marginTop:12}}>
     {location.framesTotal
      ?<div className={s.row}><span>Frames with a measured fix</span><b>{location.framesWithFix} of {location.framesTotal}</b></div>
      :<div className={s.row}><span>Frames</span><b>No frames recorded</b></div>}
     {location.maxDistanceM!==null&&<div className={s.row}><span>Furthest from the insured address</span><b>{metres(location.maxDistanceM)}</b></div>}
     {location.worstAccuracyM!==null&&<div className={s.row}><span>Worst fix accuracy</span><b>plus or minus {location.worstAccuracyM} m</b></div>}
     {snap?.lat!==null&&snap?.lon!==null&&<div className={s.row}><span>Insured address point</span><b>{point(snap?.lat??null,snap?.lon??null)}</b></div>}
     {snap&&<div className={s.row}><span>Shop verified</span><b style={{textAlign:'right'}}>{methodWords(snap.method)}{snap.verifiedAt?<small style={{display:'block',opacity:.7}}>{ist(snap.verifiedAt)}</small>:null}</b></div>}
     {location.lossPhoto&&<div className={s.row}><span>Loss photo</span><b>{location.lossPhoto.measured?`${metres(location.lossPhoto.distanceToShopM)} from the address`:'Not measured'}</b></div>}
   </div>
   {/* The same rule the check rows keep: a card with no measurement describes the
       absence of evidence, and never what the evidence would prove. */}
   {location.verdict==='not_measured'
     ?<p className={s.note}><CircleAlert size={14} aria-hidden="true"/> No location evidence was recorded, so this card cannot establish where the phone was. No map is printed: coordinates and distance are what a surveyor can put in a phone.</p>
     :<p className={s.note}><CircleAlert size={14} aria-hidden="true"/> Proves the phone was at the address. Does not prove who held it. No map is printed: coordinates and distance are what a surveyor can put in a phone.</p>}
 </section>;
}
