'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, CircleAlert, ClipboardList, Download, FileCheck2, FileImage, FileText, FlaskConical, Info, ShieldCheck } from 'lucide-react';
import { rupees } from '@/lib/money';
import { loadFrame } from '@/lib/product/browser-frame';
import { currentFix } from '@/lib/product/geofix';
import { ClaimLocationCard } from './location';
import type { ClaimSource, ProductClaimView } from '@/lib/product/types';
import s from './product.module.css';
import { StatusBadge } from './row-signals';
import { WorkspaceHeader } from './shell';

type Photo={name:string;url:string};
/**
 * What the insurer did, as the owner recorded it.
 *
 * The product never submits a claim and never sees a decision, so this block is
 * the owner's own record. Every line it prints is attributed to them, with the
 * time they recorded it, and it says in words that ClaimKro did not verify it.
 */
const OUTCOME_WORDS:Record<string,string>={paid:'Paid',part:'Part payment',rejected:'Rejected',open:'Still open'};

function InsurerOutcome({file,onSaved}:{file:ProductClaimView;onSaved:(next:ProductClaimView)=>void}){
 const [outcome,setOutcome]=useState(file.outcome??'');
 const [amount,setAmount]=useState(file.outcomePaise?String(Math.round(file.outcomePaise/100)):'');
 const [at,setAt]=useState(file.outcomeAt?file.outcomeAt.slice(0,10):new Date().toISOString().slice(0,10));
 const [note,setNote]=useState(file.outcomeNote??'');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[editing,setEditing]=useState(!file.outcome);
 const recorded=Boolean(file.outcome)&&!editing;
 async function save(e:React.FormEvent){
  e.preventDefault();if(busy)return;setError('');
  const paid=outcome==='paid'||outcome==='part';
  const paise=paid?Math.round(Number(amount)*100):null;
  if(paid&&(!Number.isFinite(paise)||(paise??0)<0)){setError('Enter the amount the insurer paid, in rupees.');return;}
  setBusy(true);
  try{
   const res=await fetch(`/api/product/claims/${file.id}/outcome`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({outcome,amountPaise:paise,at,note})});
   const data=await res.json().catch(()=>null);
   if(!res.ok)throw new Error(data?.error??'That could not be recorded.');
   onSaved(data as ProductClaimView);setEditing(false);
  }catch(e){setError(e instanceof Error?e.message:'That could not be recorded.');}finally{setBusy(false);}
 }
 const when=(iso:string|null)=>iso?new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',day:'2-digit',month:'short',year:'numeric'}).format(new Date(iso)):'—';
 const stamp=(iso:string|null)=>iso?new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',day:'2-digit',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true}).format(new Date(iso)):'—';
 return <section className={s.card} data-insurer-outcome="1"><h2>What the insurer did</h2>
  <p className={s.note}>ClaimKro does not submit claims and cannot see an insurer&rsquo;s decision. What you record here is your own note of what you were told, kept with the time you recorded it. It is not a payout we verified.</p>
  {recorded?<div className={s.table} style={{marginTop:12}}>
    <div className={s.row}><span>Outcome</span><b>{OUTCOME_WORDS[file.outcome!]??file.outcome}</b></div>
    {file.outcomePaise!==null&&<div className={s.row}><span>Amount paid</span><b>{rupees(file.outcomePaise)}</b></div>}
    <div className={s.row}><span>Decided on</span><b>{when(file.outcomeAt)}</b></div>
    <div className={s.row}><span>Recorded by you</span><b>{stamp(file.outcomeRecordedAt)}</b></div>
    {file.outcomeNote&&<div className={s.row}><span>Your note</span><b style={{textAlign:'right'}}>{file.outcomeNote}</b></div>}
  </div>:null}
  {recorded?<div className={s.sectionActions} style={{marginTop:10}}><button type="button" className={s.outline} onClick={()=>setEditing(true)}>Record a different outcome</button></div>
  :<form className={s.form} style={{marginTop:12}} onSubmit={save}>
    <label>Outcome<select required value={outcome} onChange={e=>setOutcome(e.target.value)}><option value="">Choose one</option><option value="paid">Paid the claim</option><option value="part">Paid part of it</option><option value="rejected">Rejected the claim</option><option value="open">Still open</option></select></label>
    {(outcome==='paid'||outcome==='part')&&<label>Amount paid, in rupees<input required inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0"/></label>}
    <label>Date the insurer decided<input required type="date" value={at} onChange={e=>setAt(e.target.value)}/></label>
    <label>Your note<input value={note} maxLength={240} onChange={e=>setNote(e.target.value)} placeholder="Optional, for example the settlement reference"/></label>
    {error&&<p className={s.notice} role="alert">{error}</p>}
    <div className={s.sectionActions}><button className={s.primary} disabled={busy||!outcome}>{busy?'Recording…':'Record it'}</button>{file.outcome&&<button type="button" className={s.outline} onClick={()=>setEditing(false)}>Cancel</button>}</div>
  </form>}
 </section>;
}

export function ProductClaims({shopName,sample,source,saved,today}:{shopName:string;sample:boolean;source:ClaimSource|null;saved:ProductClaimView|null;today:string}){
 const [file,setFile]=useState(saved),[draft,setDraft]=useState(!saved),[busy,setBusy]=useState(false),[error,setError]=useState(''),[photos,setPhotos]=useState<Photo[]>([]),[lossType,setLossType]=useState('Flood'),[lossDate,setLossDate]=useState(today),[qty,setQty]=useState<Record<string,string>>({}),[filter,setFilter]=useState('');
 const clientKey=useRef('');
 // A download used to be a bare link: the browser saved the file and the card said
 // nothing, so a shop owner could not tell whether the file had landed or the tap
 // had missed. The card now holds the bytes itself before it says so, and names the
 // file and the fingerprint it was sealed under for a few seconds.
 const [landed,setLanded]=useState<{name:string;digest:string;bytes:number}|null>(null),[grabbing,setGrabbing]=useState(false);
 useEffect(()=>{if(!landed)return;const t=setTimeout(()=>setLanded(null),3000);return()=>clearTimeout(t);},[landed]);
 function choosePhotos(files:FileList|null){
  if(!files?.length)return;
  if(files.length>2||Array.from(files).some(f=>f.size>30_000_000)){setError('Choose up to two photos, no larger than 30 MB each.');return;}
  photos.filter(p=>p.url.startsWith('blob:')).forEach(p=>URL.revokeObjectURL(p.url));setPhotos(Array.from(files).map(f=>({name:f.name,url:URL.createObjectURL(f)})));setError('');
 }
 function start(){clientKey.current='';setDraft(true);setQty({});setFilter('');setPhotos([]);setError('');}
 async function build(e:React.FormEvent){
  e.preventDefault();if(!source||busy)return;setError('');
  const damaged=Object.entries(qty).filter(([,v])=>Number(v)>0).map(([skuCode,v])=>({skuCode,qty:Number(v)}));
  if(!damaged.length||!photos.length){setError('Add at least one damaged quantity and one loss photo.');return;}
  setBusy(true);
  try{
    if(!clientKey.current)clientKey.current=crypto.randomUUID();
    const encoded=await Promise.all(photos.map(p=>loadFrame({...p,source:'upload'})));
    // The damage is photographed where it is, and the fix travels with the photo.
    // A refused fix is a state, not a blocker: the claim still builds.
    const fix=await currentFix();
    const res=await fetch('/api/product/claims',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({clientKey:clientKey.current,scanId:source.id,lossType,lossDate,damaged,photos:encoded,fix})});
    const result=await res.json();if(!res.ok)throw new Error(result.error??'The claim was not created.');
    setFile(result);setDraft(false);photos.filter(p=>p.url.startsWith('blob:')).forEach(p=>URL.revokeObjectURL(p.url));setPhotos([]);history.replaceState(null,'',`/claims?id=${encodeURIComponent(result.id)}`);window.scrollTo(0,0);
  }catch(e){setError(e instanceof Error?e.message:'The claim file could not be created.');}finally{setBusy(false);}
 }
 // Two copies of one sealed record: the json is the machine copy the fingerprint
 // is checked against, the pdf is the copy a merchant prints for a surveyor.
 async function download(format:'json'|'pdf'='json'){
  if(!file||grabbing)return;
  setGrabbing(true);setError('');
  try{
   const res=await fetch(`/api/product/claims/${file.id}/export${format==='pdf'?'/pdf':''}`);
   if(!res.ok){const data=await res.json().catch(()=>null);throw new Error(data?.error??'The file could not be downloaded. Try again.');}
   const blob=await res.blob();
   if(!blob.size)throw new Error('The file came back empty. Try again.');
   const named=/filename="([^"]+)"/.exec(res.headers.get('content-disposition')??'')?.[1]??`ClaimKro-${file.id}.${format}`;
   const url=URL.createObjectURL(blob);
   const link=document.createElement('a');link.href=url;link.download=named;document.body.appendChild(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(url),4000);
   setLanded({name:named,digest:file.digest??'',bytes:blob.size});
  }catch(e){setError(e instanceof Error?e.message:'The file could not be downloaded. Try again.');}
  finally{setGrabbing(false);}
 }
 async function seal(){
  if(!file||busy)return;setBusy(true);setError('');
  try{const res=await fetch(`/api/product/claims/${file.id}`,{method:'POST'});const data=await res.json();if(!res.ok)throw new Error(data.error??'The pack could not be sealed.');setFile(data);}
  catch(e){setError(e instanceof Error?e.message:'The pack could not be sealed.');}finally{setBusy(false);}
 }
 const items=source?.lines.filter(l=>l.name.toLowerCase().includes(filter.trim().toLowerCase()))??[];
 const picked=Object.values(qty).filter(value=>Number(value)>0).length;
 // The page keeps its name. The state is a badge on the file card, not the title.
 const title='Claim file';
 // The insurer decision is not one of our checks: it is a statement that this app
 // does not make one. Counting it as a tick is how five blue marks read as five
 // passes when three of the four real checks passed and one needs review.
 const counted=!draft&&file?file.checks.filter(c=>c.outcome!=='not-checked'):[];
 const passed=counted.filter(c=>c.outcome==='pass').length;
 const needsReview=counted.filter(c=>c.outcome==='review').length;
 // Not measured is counted on its own line, because a missing fix is neither a
 // pass nor a failure and must never be read as either.
 const notMeasured=counted.filter(c=>c.outcome==='not-measured').length;
 return <div className={`${s.shell} ${s.workspace}`}><WorkspaceHeader active="/claims"/>
 <main className={s.content} style={{marginTop:30}}><p className={s.eyebrow}>{shopName} · {sample?'Sample claim workspace':'Claims workspace'}</p><h1 className={s.hero} style={{fontSize:'clamp(38px,6vw,65px)',maxWidth:'none'}}>{title}</h1>
 <p className={s.lead}>Put your loss photos, damaged quantities and costs from a saved register in one file. Nothing is sent to an insurer.</p>
 {error&&<p className={s.notice} role="alert" style={{marginBottom:10}}>{error}</p>}
 {!draft&&file?<div className={s.sweepGrid}><div className={s.sweepCards}><section className={s.card}><div className={s.cardEyebrow}><p className={s.eyebrow}>{file.lossType} · {file.lossDate}</p><StatusBadge state={file.state}/></div><h2>Damaged stock at cost</h2><p className={s.amount}>{rupees(file.estimatePaise)}</p><div className={s.table}>
  <div className={s.row}><span>Saved register</span><b>{rupees(file.summary.registerPaise)}</b></div><div className={s.row}><span>Sum insured on the loss date</span><b>{file.summary.coverPaise===null?'Not on file':rupees(file.summary.coverPaise)}</b></div><div className={s.row}><span>Upper limit before policy terms</span><b>{file.coverCeiling===null?'Not calculated':rupees(file.coverCeiling)}</b></div>
 </div><p className={s.note}>The upper limit is the lower of damaged stock at cost and the stated sum insured. It is not a payout or eligibility decision.</p>
 <div className={s.sectionActions}>{file.state!=='sealed'&&<button className={s.primary} disabled={busy} onClick={()=>void seal()}><FileCheck2 size={17}/> {busy?'Sealing…':'Seal for download'}</button>}<button type="button" className={file.state==='sealed'?s.primary:s.outline} disabled={grabbing} onClick={()=>void download('json')}><Download size={17}/> {grabbing?'Preparing…':`Download ${file.state==='sealed'?'claim file':'draft'}`}</button><button type="button" className={s.outline} disabled={grabbing} onClick={()=>void download('pdf')}><FileText size={17}/> Download PDF</button><button className={s.outline} onClick={start} disabled={busy}>New file</button></div>
 {/* The handle a judge or a surveyor quotes back. It wraps rather than clips,
                    which is the same rule the printed copy keeps. */}
                <p className={s.note} data-claim-id="1">Claim id: <code className={s.wrapCode}>{file.id}</code></p>
                {file.digest&&<p className={s.note}>Sealed fingerprint: <code>{file.digest.slice(0,16)}…</code></p>}
 {landed&&<div className={s.landed} role="status" data-landed="1"><CheckCircle2 size={20}/><div><b>Downloaded {landed.name}</b><small>{landed.digest?`Sealed fingerprint ${landed.digest.slice(0,16)}… over the register, the lines, the quantities, the upper limit and the checks · `:'Draft, not sealed · '}{Math.max(1,Math.round(landed.bytes/1024))} KB in your downloads</small></div></div>}
 </section><section className={s.card}><h2>Items and photos</h2>{file.lines.map(l=><div className={s.row} key={l.skuCode}><span>{l.name} · {l.qty} × {rupees(l.unitCostPaise)}{l.claimedQty&&l.claimedQty>l.qty?` (${l.claimedQty} claimed, ${l.claimedQty-l.qty} not on the record)`:''}</span><b>{rupees(l.amountPaise)}</b></div>)}<div className={s.samples}>{file.photos.map(p=><a href={p.imageUrl} key={p.id}>{/* eslint-disable-next-line @next/next/no-img-element */}<img alt={p.name} src={p.imageUrl}/><span>{p.name}</span></a>)}</div></section></div>
 <section className={s.card}><h2>Checks</h2><p className={s.note} data-checks="summary">{passed} of {counted.length} checks passed{needsReview?` · ${needsReview} ${needsReview===1?'needs':'need'} review`:''}{notMeasured?` · ${notMeasured} not measured`:''}. The insurer decision below is not a check this app makes.</p><ol className={s.trace}>{file.checks.map(c=><li key={c.label} data-outcome={c.outcome==='review'?'failed':c.outcome==='pass'?'done':'unchecked'}>{c.outcome==='review'?<CircleAlert size={18}/>:c.outcome==='pass'?<CheckCircle2 size={18}/>:<Info size={18}/>}<div><b>{c.label}{c.outcome==='review'&&<span className={s.checkBadge}>Needs review</span>}{c.outcome==='not-measured'&&<span className={s.checkBadge} data-tone="none">Not measured</span>}{c.outcome==='not-checked'&&<span className={s.checkBadge} data-tone="none">Not a check</span>}</b><p>{c.detail}</p>{c.limit&&<p className={s.note} data-checks="limit" style={{opacity:.75}}>{c.limit}</p>}</div></li>)}</ol></section>
 {file.state==='sealed'&&<InsurerOutcome file={file} onSaved={setFile}/>}
 <ClaimLocationCard location={file.location}/></div>
 :!source?<section className={s.card}><h2>No saved register yet</h2><p className={s.lead}>Save a purchase-backed shelf sweep before creating a claim file.</p><Link href="/sweep" className={s.primary}>Start shelf sweep <ArrowRight size={16}/></Link></section>
 :<form onSubmit={build} className={s.sweepGrid}><div className={s.sweepCards}><section className={s.card}><p className={s.eyebrow}><ClipboardList size={15}/> Saved stock record · {source.date}</p><h2>Damage details</h2><p className={s.note}>The selected register has {rupees(source.registerPaise)} of stock at cost.</p><div className={s.form} style={{marginTop:14}}><div className={s.options}><label>Loss type<select value={lossType} onChange={e=>setLossType(e.target.value)}><option>Flood</option><option>Fire</option><option>Other</option></select></label><label>Date of loss<input required type="date" value={lossDate} min={source.date} max={today} onChange={e=>setLossDate(e.target.value)}/></label></div><label>Find a product<input type="search" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Search saved stock"/></label></div>
 {items.length>0?<div className={s.table}>{items.map(l=><label className={s.row} key={l.skuCode}><span>{l.name}<small style={{display:'block'}}>{l.qty} counted · {rupees(l.unitCostPaise)} per pack</small></span><input type="number" className={s.qty} inputMode="numeric" min="0" max="10000" step="1" placeholder="0" aria-label={`Damaged quantity for ${l.name}`} value={qty[l.skuCode]??''} onChange={e=>setQty(v=>({...v,[l.skuCode]:e.target.value}))}/></label>)}</div>:<p className={s.note}>No products match this search.</p>}
 </section></div><section className={s.card}><h2>Loss photos</h2><div className={s.form}><label><FileImage size={18}/> Photograph the damage where it is<input type="file" accept="image/*" capture="environment" onChange={e=>{choosePhotos(e.target.files);e.target.value='';}}/></label></div>
 {sample&&<button className={s.outline} type="button" style={{marginTop:10}} onClick={()=>{photos.filter(p=>p.url.startsWith('blob:')).forEach(p=>URL.revokeObjectURL(p.url));setPhotos([{name:'Illustrative flood damage',url:'/claims/flood.jpg'}]);}}><FlaskConical size={16}/> Use a sample loss photo</button>}
 <div className={s.samples}>{photos.map((p,i)=><div key={p.name+i}>{/* eslint-disable-next-line @next/next/no-img-element */}<img alt={p.name} src={p.url}/></div>)}</div>
 <p className={s.note}>{photos.length} {photos.length===1?'photo':'photos'} · {picked} {picked===1?'product':'products'} selected.</p><button className={s.primary} disabled={busy||!photos.length||!picked} style={{marginTop:14}}>{busy?'Computing and saving…':'Build claim file'} <ArrowRight size={16}/></button>{saved&&<button className={s.outline} style={{marginTop:10}} type="button" onClick={()=>{setFile(saved);setDraft(false);setError('');}}>Back to saved file</button>}
 </section></form>}
 </main></div>;
}
