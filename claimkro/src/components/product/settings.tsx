'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { LogOut, Save } from 'lucide-react';
import s from './product.module.css';

export function ProductSignOut(){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function out(){setBusy(true);try{const res=await fetch('/api/auth/signout',{method:'POST'});if(!res.ok)throw new Error();window.location.assign('/');}catch{setError('Could not sign out. Check your connection and retry.');setBusy(false);}}
 return <div><button className={s.outline} type="button" disabled={busy} onClick={()=>void out()}><LogOut size={17}/> {busy?'Signing out…':'Sign out'}</button>{error&&<p role="alert" className={s.notice}>{error}</p>}</div>;
}
export function ShopProfile({name,city}:{name:string;city:string}){
 return <SaveForm url="/api/shop/profile"><label>Shop name<input name="name" required minLength={2} maxLength={80} defaultValue={name}/></label><label>City<input name="city" required minLength={2} maxLength={60} defaultValue={city}/></label></SaveForm>;
}
type PolicyFields={insurer:string;no:string;rupees:number;start:string;end:string};
export function PolicyFields({value}:{value:PolicyFields|null}){
 return <SaveForm url="/api/policy"><label>Insurer<input name="insurer" maxLength={80} required defaultValue={value?.insurer}/></label><label>Policy number<input name="policyNo" maxLength={60} required defaultValue={value?.no}/></label><label>Sum insured in rupees<input name="sumInsuredRupees" type="number" min="0.01" max="20000000" step="0.01" defaultValue={value?.rupees} required/></label><div className={s.options}><label>Cover starts<input type="date" name="startsOn" defaultValue={value?.start} required/></label><label>Cover ends<input type="date" name="endsOn" defaultValue={value?.end} required/></label></div></SaveForm>;
}
function SaveForm({url,children}:{url:string;children:React.ReactNode}){
 const router=useRouter(),[busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false);
 async function save(event:React.FormEvent<HTMLFormElement>){
   event.preventDefault();setBusy(true);setError('');setDone(false);
   const data=Object.fromEntries(new FormData(event.currentTarget));
   try{const res=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});const body=await res.json();if(!res.ok)throw new Error(body.error??'This could not be saved.');setDone(true);router.refresh();}
   catch(e){setError(e instanceof Error?e.message:'Could not save.');}finally{setBusy(false);}
 }
 return <form className={s.form} onSubmit={save}>{children}<button disabled={busy} className={s.primary}><Save size={16}/> {busy?'Saving…':'Save changes'}</button>{error&&<p role="alert" className={s.notice}>{error}</p>}{done&&<p className={s.note} role="status">Saved.</p>}</form>;
}
