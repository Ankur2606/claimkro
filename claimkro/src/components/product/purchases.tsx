'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, FileUp } from 'lucide-react';
import s from './product.module.css';

export function PurchaseImport({onImported,refreshAfterImport}:{onImported?:()=>void;refreshAfterImport?:boolean}){
 const router=useRouter();
 const [file,setFile]=useState<File|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState('');
 async function submit(e:React.FormEvent){
  e.preventDefault(); if(!file)return;setBusy(true);setError('');setDone('');
  try{
   const res=await fetch('/api/shop/purchases',{method:'POST',headers:{'content-type':'text/csv'},body:file});
   const body=await res.json(); if(!res.ok) throw new Error(body.error??'The file could not be imported.');
   setDone(`${body.imported} payments imported. ${body.alreadyPresent?`${body.alreadyPresent} already on file.`:''}`);
   onImported?.();
   if(refreshAfterImport)router.refresh();
  }catch(error){setError(error instanceof Error?error.message:'The file could not be imported.');}finally{setBusy(false);}
 }
 return <form onSubmit={submit} className={s.form}>
   <p className={s.note}>Use one row per product on a supplier payment. Enter cartons purchased and cost per individual pack, not the retail price.</p>
   <div className={s.actions}><a href="/api/shop/purchases" className={s.outline}><Download size={16}/> CSV template</a><a href="/api/shop/purchases?download=catalog" className={s.outline}><Download size={16}/> SKU list</a></div>
   <label>Supplier payments CSV<input type="file" accept=".csv,text/csv" onChange={e=>setFile(e.target.files?.[0]??null)}/></label>
   <button className={s.primary} disabled={!file||busy}><FileUp size={17}/> {busy?'Importing…':'Import payments'}</button>
   {error&&<p role="alert" className={s.notice}>{error}</p>}{done&&<p role="status">{done}</p>}
 </form>;
}
