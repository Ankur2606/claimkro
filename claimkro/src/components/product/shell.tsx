'use client';
import { Mark } from '@/components/mark';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Boxes, Camera, ClipboardList, FolderClosed, House, UserRound, Wallet } from 'lucide-react';
import s from './product.module.css';

// Five places. On a wide screen they stand in the green sidebar; on a phone they
// are the floating tab bar at the bottom. The last, Account, holds the sign in
// address, the install row and sign out. Documents sits with them on the
// sidebar and as an icon in the phone's top bar.
const NAV=[{href:'/app',label:'Home',Icon:House},{href:'/sweep',label:'Scan',Icon:Camera},{href:'/inventory',label:'Stock',Icon:Boxes},{href:'/claims',label:'Claims',Icon:ClipboardList},{href:'/transactions',label:'Money',Icon:Wallet},{href:'/profile',label:'Account',Icon:UserRound}];
// The account screens (profile, policy, policies) pass /start as their place.
const current=(href:string,active:string)=>href===active||(href==='/profile'&&(active==='/start'||active==='/profile'));
export function WorkspaceNav({active}:{active:string}){
 // A tab starts fetching the moment a thumb touches it, not when the route
 // mounts, so the tap feels instant even on a slow query.
 const router=useRouter();
 const warm=(href:string)=>()=>router.prefetch(href);
 return <nav aria-label="Workspace" className={s.workspaceNav}>{NAV.map(({href,label,Icon})=><Link href={href} key={href} aria-current={current(href,active)?'page':undefined} onPointerDown={warm(href)} onMouseEnter={warm(href)} onFocus={warm(href)}><Icon size={20}/><span>{label}</span></Link>)}</nav>;
}
export function WorkspaceHeader({active}:{active:string}){return <header className={s.header}><Link href="/app" className={s.brand}><Mark size={26}/>ClaimKro</Link><WorkspaceNav active={active}/><Link href="/documents" className={s.docLink} aria-current={active==='/documents'?'page':undefined}><FolderClosed size={19}/><span>Documents</span></Link><Link href="/walkthrough" className={s.sideCard}><b>New here?</b><span>Shelf to claim in 7 steps</span><i><ArrowRight size={15}/> Walkthrough</i></Link></header>;}
export function WorkspaceShell({active,title,label,detail,bare,compact,children}:{active:string;title:string;label:string;detail?:string;bare?:boolean;compact?:boolean;children:React.ReactNode}){
 // `bare` is for a screen that draws its own heading, so the shop name is not
 // printed twice: once by the shell and once by the screen.
 return <div className={`${s.shell} ${s.workspace}`}><WorkspaceHeader active={active}/><main className={s.content}>{!bare&&<><p className={s.eyebrow}>{label}</p><h1 className={compact?`${s.hero} ${s.titleCompact}`:s.hero}>{title}</h1>{detail&&<p className={s.lead}>{detail}</p>}</>}{children}</main></div>;
}
