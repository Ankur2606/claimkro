'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, Mail } from 'lucide-react';
import s from './product.module.css';

export function EmailAccess(){
 const [email,setEmail]=useState(''),[busy,setBusy]=useState(false),[sent,setSent]=useState(false),[error,setError]=useState(''),[paste,setPaste]=useState(''),[pasteError,setPasteError]=useState('');
 async function send(event:React.FormEvent<HTMLFormElement>){
   event.preventDefault();setBusy(true);setError('');
   try{const res=await fetch('/api/auth/start',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email})});const body=await res.json();if(!res.ok)throw new Error(body.error??'The email could not be sent.');setSent(true);}
   catch(e){setError(e instanceof Error?e.message:'The email could not be sent.');}finally{setBusy(false);}
 }
 function open(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();setPasteError('');
  try{
   const link=new URL(paste.trim());const token=link.searchParams.get('t');
   if(link.origin!==window.location.origin||link.pathname!=='/signin/confirm'||!token||!/^[A-Za-z0-9_-]{43}$/.test(token))throw new Error();
   window.location.assign(`/signin/confirm?t=${encodeURIComponent(token)}`);
  }catch{setPasteError('Paste the full link from the latest ClaimKro sign-in email.');}
 }
 return <>{sent?<><p className={s.eyebrow} role="status"><Mail size={16}/> Check your inbox</p><h2>Open the link we sent</h2><p className={s.lead}>We sent a one-time link to <b>{email}</b>. It is valid for 15 minutes.</p><button className={s.outline} type="button" onClick={()=>setSent(false)}>Use another address or retry</button></>:<><h2>Sign in or create an account</h2><p className={s.lead}>Enter an email you can open. The same one-time link creates your account or signs you back in.</p><form className={s.form} onSubmit={send}><label>Email address<input value={email} onChange={e=>setEmail(e.target.value)} type="email" inputMode="email" autoComplete="email" required/></label><button disabled={busy} className={s.primary}><Mail size={17}/> {busy?'Sending…':'Send the link'}</button>{error&&<p className={s.notice} role="alert">{error}</p>}</form></>}
 <details><summary>Paste a link in the installed app</summary><p className={s.note}>If your email opens links in a separate browser, copy the sign-in link and paste it here in the ClaimKro app before confirming it in the browser.</p><form className={s.form} style={{marginTop:10}} onSubmit={open}><label>Link from email<input type="url" autoComplete="off" value={paste} onChange={e=>setPaste(e.target.value)} required/></label><button className={s.outline}>Open sign-in link <ArrowRight size={16}/></button>{pasteError&&<p className={s.notice} role="alert">{pasteError}</p>}</form></details><p className={s.note}>Returning from the original build? <Link href="/signin/password">Use your existing password.</Link></p></>;
}
