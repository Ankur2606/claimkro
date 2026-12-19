'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BarChart3, Camera, ClipboardList, FolderClosed, ShieldCheck, UserRound, Wallet } from 'lucide-react';
import s from './product.module.css';

// Five tabs: the four work surfaces plus Account, which holds the sign in
// address, the install row and sign out. It used to sit behind a folder icon on
// the home screen, which is why nobody could find it.
const NAV=[{href:'/app',label:'Home',Icon:BarChart3},{href:'/sweep',label:'Scan',Icon:Camera},{href:'/claims',label:'Claims',Icon:ClipboardList},{href:'/transactions',label:'Money',Icon:Wallet},{href:'/profile',label:'Account',Icon:UserRound}];
export function WorkspaceNav({active}:{active:string}){
 // A tab starts fetching the moment a thumb touches it, not when the route
 // mounts, so the tap feels instant even on a slow query.
 const router=useRouter();
 const warm=(href:string)=>()=>router.prefetch(href);
 return <nav aria-label="Workspace" className={s.workspaceNav}>{NAV.map(({href,label,Icon})=><Link href={href} key={href} aria-current={href===active?'page':undefined} onPointerDown={warm(href)} onMouseEnter={warm(href)} onFocus={warm(href)}><Icon size={18}/><span>{label}</span></Link>)}</nav>;
}
export function WorkspaceHeader({active}:{active:string}){return <header className={s.header}><Link href="/app" className={s.brand}><ShieldCheck size={23}/>ClaimKro</Link><WorkspaceNav active={active}/><Link href="/documents" className={s.docLink}><FolderClosed size={17}/><span>Documents</span></Link></header>;}
export function WorkspaceShell({active,title,label,detail,bare,compact,children}:{active:string;title:string;label:string;detail?:string;bare?:boolean;compact?:boolean;children:React.ReactNode}){
 // `bare` is for a screen that draws its own heading, so the shop name is not
 // printed twice: once by the shell and once by the screen.
 return <div className={`${s.shell} ${s.workspace}`}><WorkspaceHeader active={active}/><main className={s.content} style={{marginTop:bare?18:30}}>{!bare&&<><p className={s.eyebrow}>{label}</p><h1 className={compact?`${s.hero} ${s.titleCompact}`:s.hero} style={compact?{maxWidth:'none'}:{fontSize:'clamp(32px,4.5vw,48px)',maxWidth:'none'}}>{title}</h1>{detail&&<p className={s.lead}>{detail}</p>}</>}{children}</main></div>;
}
