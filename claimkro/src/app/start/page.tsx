import Link from 'next/link';
import { ArrowRight, FileDown, FolderClosed, ShieldCheck, UserRound, Wallet } from 'lucide-react';
import { WorkspaceShell } from '@/components/product/shell';
import { ProductSignOut } from '@/components/product/settings';
import { workspacePage } from '@/lib/product/page-access';
import s from '@/components/product/product.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Account · ClaimKro'};
export default async function Account(){
 const {shop,sample}=await workspacePage();
 return <WorkspaceShell active="/start" title="Account" label={sample?'Sample workspace':'Your account'} detail={sample?'A sample shop for testing. Nothing here is real.':shop.name}><div className={s.sweepGrid}><section className={s.card}><h2>Workspace settings</h2>
 {([{href:'/profile',label:'Profile',detail:'Shop name, city and sign-in address',Icon:UserRound},{href:'/policies',label:'Policies',detail:'Stock cover and term',Icon:ShieldCheck},{href:'/documents',label:'Document library',detail:'Saved sweeps and claim files',Icon:FolderClosed},{href:'/transactions',label:'Money trail',detail:'Supplier payments and settlements',Icon:Wallet}]).map(({href,label,detail,Icon})=><Link className={s.linkline} key={href} href={href}><Icon size={19}/><span style={{flex:1}}><b>{label}</b><small>{detail}</small></span><ArrowRight size={15}/></Link>)}
 </section><section className={s.card}><h2>Data and session</h2><p className={s.note}>Download your shop’s record data. Individual photographs and claim packs are in Documents.</p><div className={s.sectionActions}><a className={s.outline} href="/api/product/account/export"><FileDown size={17}/> Export records</a><ProductSignOut/></div></section></div></WorkspaceShell>;
}
