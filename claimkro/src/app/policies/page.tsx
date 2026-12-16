import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { WorkspaceShell } from '@/components/product/shell';
import { workspacePage } from '@/lib/product/page-access';
import { dateLong } from '@/lib/product/money-trail';
import { rupees } from '@/lib/money';
import s from '@/components/product/product.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Saved policies · ClaimKro'};
export default async function Policies(){
 const {db,shop,sample}=await workspacePage();
 const policies=await db.policy.findMany({where:{merchantId:shop.id},orderBy:{endsOn:'asc'},select:{id:true,insurer:true,policyNo:true,sumInsured:true,startsOn:true,endsOn:true}});
 return <WorkspaceShell active="/start" title="Policies" label={sample?'Sample policies':'Account · Insurance'}><section className={s.card} style={{marginTop:18}}><h2>On file</h2>{policies.length?policies.map(p=><div className={s.row} key={p.id}><span>{p.insurer} · {p.policyNo}<small style={{display:'block'}}>{dateLong(p.startsOn)} to {dateLong(p.endsOn)}</small></span><b>{rupees(p.sumInsured)}</b></div>):<p className={s.note}>No saved policies.</p>}<div className={s.sectionActions}><Link className={s.outline} href="/policy">{sample?'View schedule':'View or add current policy'} <ArrowRight size={16}/></Link></div></section></WorkspaceShell>;
}
