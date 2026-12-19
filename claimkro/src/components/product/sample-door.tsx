'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import s from './product.module.css';

/**
 * Start with a sample shop: one press, no email, and a working shop with a
 * register, a policy and a money trail already in it. The press answers at once
 * and names the stage the shop is at, because opening it takes a few seconds on
 * a cold start and a silent button reads as dead.
 */
const STAGES=['Opening the sample shop','Reading the shelf photographs','Pricing the register at cost','Matching it to supplier payments'];
export function SampleShopDoor({label='Start with a sample shop',detail='No email, no password. A sample kirana with a stock register, a policy and a money trail already in it.',compact=false}:{label?:string;detail?:string;compact?:boolean}){
 const [state,setState]=useState<'idle'|'opening'|'error'>('idle');
 const [stage,setStage]=useState(0);
 const timer=useRef<ReturnType<typeof setInterval>|null>(null);
 useEffect(()=>()=>{if(timer.current)clearInterval(timer.current);},[]);
 async function open(){
  if(state==='opening')return;
  setState('opening');setStage(0);
  timer.current=setInterval(()=>setStage(n=>Math.min(n+1,STAGES.length-1)),1400);
  try{
   const res=await fetch('/api/auth/demo?next=/app',{cache:'no-store',credentials:'same-origin'});
   if(timer.current)clearInterval(timer.current);
   if(!res.ok||!new URL(res.url).pathname.startsWith('/app')){setState('error');return;}
   window.location.assign('/app');
  }catch{if(timer.current)clearInterval(timer.current);setState('error');}
 }
 return <div className={compact?`${s.sampleDoor} ${s.sampleDoorCompact}`:s.sampleDoor}>
  <button type="button" onClick={()=>void open()} disabled={state==='opening'} aria-busy={state==='opening'}>
   <span><b>{state==="opening"?STAGES[stage]:label}</b>{!compact&&(detail||state==="opening")&&<small>{state==='opening'?`Step ${stage+1} of ${STAGES.length}`:detail}</small>}</span>
   {state==='opening'?<i className={s.spinner} aria-hidden="true"/>:<ArrowRight size={20}/>}
  </button>
  {state==='error'&&<p className={s.notice} role="alert">The sample shop could not open. Check the connection and press again.</p>}
 </div>;
}
