'use client';
import { Mark } from '@/components/mark';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, Download, Smartphone } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import s from './product.module.css';

type Prompt=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>};
const protectedPages=new Set(['/app','/sweep','/claims','/transactions','/policy','/policies','/documents','/profile','/start','/start/merchant','/sample-reference']);
export function ProductInstall({children}:{children:React.ReactNode}){
 const path=usePathname();
 const [prompt,setPrompt]=useState<Prompt|null>(null),[installed,setInstalled]=useState(false),[phone,setPhone]=useState(false),[ios,setIos]=useState(false),[installBusy,setInstallBusy]=useState(false),[dismissed,setDismissed]=useState(false);
 const main=useRef<HTMLDivElement>(null),title=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{
   const mode=matchMedia('(display-mode: standalone)');
   const narrow=matchMedia('(max-width: 760px)');
   const iosPhone=/iPhone|iPod/i.test(navigator.userAgent);
   const mobile=iosPhone||/Android.+Mobile|Windows Phone/i.test(navigator.userAgent)||(navigator as Navigator&{userAgentData?:{mobile?:boolean}}).userAgentData?.mobile===true;
   const check=()=>{setPhone(mobile||(narrow.matches&&navigator.maxTouchPoints>0));setInstalled(mode.matches||(navigator as Navigator&{standalone?:boolean}).standalone===true);};
   const onPrompt=(event:Event)=>{event.preventDefault();setPrompt(event as Prompt);};
   const onInstalled=()=>{setPrompt(null);setDismissed(false);check();};
   setIos(iosPhone);check();mode.addEventListener('change',check);narrow.addEventListener('change',check);window.addEventListener('beforeinstallprompt',onPrompt);window.addEventListener('appinstalled',onInstalled);
   return()=>{mode.removeEventListener('change',check);narrow.removeEventListener('change',check);window.removeEventListener('beforeinstallprompt',onPrompt);window.removeEventListener('appinstalled',onInstalled);};
 },[]);
 // A phone is offered the install, never stopped by it. The gate used to sit in
 // front of /app, /sweep and every other screen, so a link opened on a phone
 // ended on an install dialog instead of the app. The doors live on sign in now.
 const [gateOpen]=useState(false);
 const blocked=gateOpen&&phone&&!installed&&protectedPages.has(path);
 useEffect(()=>{
   if(main.current)main.current.inert=blocked;
   if(!blocked)return;
   title.current?.focus();const prior=document.body.style.overflow;document.body.style.overflow='hidden';
   return()=>{document.body.style.overflow=prior;};
 },[blocked]);
 async function install(){
   if(!prompt||installBusy)return;setInstallBusy(true);
   try{await prompt.prompt();const result=await prompt.userChoice;setDismissed(result.outcome!=='accepted');}
   catch{setDismissed(true);}finally{setPrompt(null);setInstallBusy(false);}
 }
 return <><div ref={main} aria-hidden={blocked||undefined}>{children}</div>{blocked?<div className={s.installOverlay}><section className={s.card} role="dialog" aria-modal="true" aria-labelledby="ck-install-title"><p className={s.eyebrow}><Mark size={20}/> ClaimKro for phones</p><h2 tabIndex={-1} ref={title} id="ck-install-title">Install ClaimKro to continue</h2><p className={s.lead}>On a phone, open your workspace from the ClaimKro icon on your home screen.</p>
   {prompt?<button type="button" className={s.primary} disabled={installBusy} onClick={()=>void install()}><Download size={17}/> {installBusy?'Opening install…':'Install ClaimKro'}</button>:<p className={s.note}><Smartphone size={18}/> {ios?<>Open this page in Safari, tap <b>Share</b>, then choose <b>Add to Home Screen</b>.</>:<>Open your browser menu, then choose <b>Install app</b> or <b>Add to home screen</b>. If it is missing, open this page in Chrome.</>}</p>}
   {dismissed&&<p className={s.note}>Installation was cancelled. You can still install from the browser menu.</p>}
   <p className={s.note}>After installation, open ClaimKro from its icon. If the app asks you to sign in again, use the email link in the app rather than confirming it in the browser.</p><div className={s.sectionActions}><Link className={s.outline} href="/walkthrough">Walkthrough in browser <ArrowRight size={15}/></Link></div>
 </section></div>:!phone&&!installed&&prompt&&(path==='/app'||path==='/start')?<button className={`${s.outline} ${s.desktopInstall}`} disabled={installBusy} type="button" onClick={()=>void install()}><Download size={16}/> Install app</button>:null}</>;
}
