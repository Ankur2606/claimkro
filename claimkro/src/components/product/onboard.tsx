'use client';
import { Mark } from '@/components/mark';
import Link from 'next/link';
import { ArrowRight, Camera, Database, FlaskConical, Store } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useState } from 'react';
import { SelfieStep } from './selfie';
import { PurchaseImport } from './purchases';
import s from './product.module.css';

type Step='choose'|'selfie'|'policy'|'payments'|'photos';
export function Onboard({initial,sample}:{initial:Step;sample:boolean}){
 const [step,setStep]=useState<Step>(initial),[mode,setMode]=useState<'sample'|'own'>(sample?'sample':'own');
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const reduce=useReducedMotion();
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setError('');setBusy(true);
  const fields=Object.fromEntries(new FormData(e.currentTarget));
  try{
   const res=await fetch(step==='choose'?'/api/shop/onboarding':'/api/policy',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(step==='choose'?{...fields,mode}:fields)});
   const body=await res.json();if(!res.ok)throw new Error(body.error??'That could not be saved.');
   if(step==='choose'){setMode(body.sample?'sample':'own');setStep('selfie');}else setStep('payments');
  }catch(e){setError(e instanceof Error?e.message:'That could not be saved.');}finally{setBusy(false);}
 }
 const number=step==='choose'?1:step==='selfie'?2:step==='policy'?3:step==='payments'?4:5;
 return <div className={s.shell}><header className={s.header}><Link href="/" className={s.brand}><Mark size={26}/>ClaimKro</Link><Link href="/app" className={s.outline}>Dashboard <ArrowRight size={16}/></Link></header>
 <main className={s.content} style={{maxWidth:760,marginTop:42}}><p className={s.eyebrow}>Setup · {number} of 5 {mode==='sample'&&step!=='choose'?'· Sample workspace':''}</p>
 <AnimatePresence mode="wait" initial={false}><motion.section key={step} className={s.card} style={{marginTop:15}} initial={reduce?false:{opacity:0,y:7}} animate={{opacity:1,y:0}} exit={reduce?undefined:{opacity:0}} transition={{duration:reduce?0:.17}}>
 {step==='choose'&&<><h2>How do you want to start?</h2><p className={s.lead}>Try a sample shop, or build a register using your own stock and costs.</p>
 <form onSubmit={submit} className={s.form}><div className={s.options} aria-label="Data source"><button type="button" aria-pressed={mode==='own'} className={s.option} onClick={()=>setMode('own')}><Store size={20}/>Use my shop<small>Enter shop details, bring your supplier payments and photograph your shelves.</small></button><button type="button" aria-pressed={mode==='sample'} className={s.option} onClick={()=>setMode('sample')}><FlaskConical size={20}/>Try sample data<small>Open a private sample workspace with a sample policy and ledger. Process a sample photo or upload one for testing.</small></button></div>
 {mode==='own'&&<><label>Shop name<input name="name" autoComplete="organization" maxLength={80} required/></label><label>City<input name="city" autoComplete="address-level2" maxLength={60} required/></label></>}
 <button className={s.primary} disabled={busy}>{busy?'Saving…':'Continue'} <ArrowRight size={17}/></button></form></>}
 {step==='selfie'&&<><h2>Take a selfie</h2><p className={s.lead}>We check one photo of you against this shop, so a claim file carries a verified owner. It is kept on your account and is not part of a claim pack.</p><SelfieStep sample={mode==='sample'} onDone={()=>setStep('policy')}/></>}
 {step==='policy'&&<><h2>Add your stock cover</h2><p className={s.lead}>Use the details on your policy schedule. You can do this later, but a claim estimate needs cover on file.</p><form onSubmit={submit} className={s.form}><label>Insurer<input name="insurer" maxLength={80} required/></label><label>Policy number<input name="policyNo" maxLength={60} required/></label><label>Sum insured (₹)<input name="sumInsuredRupees" inputMode="decimal" type="number" min="0.01" max="20000000" step="0.01" required/></label><div className={s.options}><label>Cover starts<input type="date" name="startsOn" required/></label><label>Cover ends<input type="date" name="endsOn" required/></label></div><div className={s.actions}><button className={s.primary} disabled={busy}>{busy?'Saving…':'Save cover'}</button><button type="button" disabled={busy} className={s.outline} onClick={()=>{setError('');setStep('payments');}}>Do this later</button></div></form></>}
 {step==='payments'&&<><h2>Add supplier payments</h2><p className={s.lead}>Prices come from your imported purchase lines. A photo on its own cannot tell us what you paid.</p><PurchaseImport onImported={()=>setStep('photos')}/><button type="button" className={s.outline} style={{marginTop:17}} onClick={()=>setStep('photos')}>Do this later</button></>}
 {step==='photos'&&<><h2>{mode==='sample'?'Your sample workspace is ready':'Add your first shelf photo'}</h2><p className={s.lead}>{mode==='sample'?'Open the recorded five-bay example first, or start a new live sweep on a sample or uploaded photo. A fresh read may produce different figures.':'Photograph a shelf or upload photos from your device. We’ll ask you about any lines the reader is unsure of.'}</p><div className={s.actions}><Link className={s.primary} href={mode==='sample'?'/app':'/sweep'}>{mode==='sample'?<Database size={17}/>:<Camera size={17}/>} {mode==='sample'?'Open five-bay reference':'Start a sweep'}</Link><Link className={s.outline} href={mode==='sample'?'/sweep?fresh=1':'/app'}>{mode==='sample'?<Camera size={17}/>:<Database size={17}/>} {mode==='sample'?'Start a new live sweep':'Open dashboard'}</Link></div></>}
 {error&&<p className={s.notice} role="alert" style={{marginTop:12}}>{error}</p>}
 </motion.section></AnimatePresence></main></div>;
}
