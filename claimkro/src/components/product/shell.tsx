'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BarChart3, Camera, ClipboardList, FolderClosed, ShieldCheck, UserRound, Wallet } from 'lucide-react';
import s from './product.module.css';

const NAV=[{href:'/app',label:'Home',Icon:BarChart3},{href:'/sweep',label:'Sweep',Icon:Camera},{href:'/claims',label:'Claims',Icon:ClipboardList},{href:'/transactions',label:'Money',Icon:Wallet},{href:'/start',label:'Account',Icon:UserRound}];
export function WorkspaceNav({active}:{active:string}){
 // A tab starts fetching the moment a thumb touches it, not when the route
 // mounts, so the tap feels instant even on a slow query.
 const router=useRouter();
 const warm=(href:string)=>()=>router.prefetch(href);
 return <nav aria-label="Workspace" className={s.workspaceNav}>{NAV.map(({href,label,Icon})=><Link href={href} key={href} aria-current={href===active?'page':undefined} onPointerDown={warm(href)} onMouseEnter={warm(href)} onFocus={warm(href)}><Icon size={18}/><span>{label}</span></Link>)}</nav>;
}
export function WorkspaceHeader({active}:{active:string}){return <header className={s.header}><Link href="/app" className={s.brand}><ShieldCheck size={23}/>ClaimKro</Link><WorkspaceNav active={active}/><Link href="/documents" className={s.docLink}><FolderClosed size={17}/><span>Documents</span></Link></header>;}
export function WorkspaceShell({active,title,label,detail,children}:{active:string;title:string;label:string;detail?:string;children:React.ReactNode}){
 return <div className={`${s.shell} ${s.workspace}`}><WorkspaceHeader active={active}/><main className={s.content} style={{marginTop:30}}><p className={s.eyebrow}>{label}</p><h1 className={s.hero} style={{fontSize:'clamp(38px,6vw,65px)',maxWidth:'none'}}>{title}</h1>{detail&&<p className={s.lead}>{detail}</p>}{children}</main></div>;
}
