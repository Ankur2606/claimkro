import Link from 'next/link';
import { FileCheck2 } from 'lucide-react';
import { WorkspaceShell } from '@/components/product/shell';
import { PolicyFields } from '@/components/product/settings';
import { workspacePage } from '@/lib/product/page-access';
import { dateLong } from '@/lib/product/money-trail';
import { rupees } from '@/lib/money';
import s from '@/components/product/product.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Stock policy · ClaimKro'};
export default async function Policy(){
 const {db,shop,sample}=await workspacePage();
 const p=await db.policy.findFirst({where:{merchantId:shop.id},orderBy:{createdAt:'desc'},select:{insurer:true,policyNo:true,sumInsured:true,startsOn:true,endsOn:true}});
 return <WorkspaceShell active="/start" label={sample?'Sample policy':'Cover on file'} title="Stock policy" detail={sample?'This policy is an example for testing.':'Record the cover from your policy schedule. ClaimKro does not verify policy wording with your insurer.'}>
 <div className={s.sweepGrid}><section className={s.card}><p className={s.eyebrow}><FileCheck2 size={16}/> Recorded schedule</p><h2>{p?p.insurer:'No policy on file'}</h2>{p?<><p className={s.amount}>{rupees(p.sumInsured)}</p><div className={s.row}><span>Policy number</span><b>{p.policyNo}</b></div><div className={s.row}><span>Starts</span><b>{dateLong(p.startsOn)}</b></div><div className={s.row}><span>Ends</span><b>{dateLong(p.endsOn)}</b></div></>:<p className={s.note}>You can still build a stock register. Claim estimates will have no cover limit until a policy is recorded.</p>}
 <div className={s.sectionActions}><Link className={s.outline} href="/policies">View saved policies</Link></div></section><section className={s.card}><h2>{sample?'About this policy':p?'Update details':'Add policy'}</h2>{sample?<p className={s.note}>Sample terms stay separate from real merchant information. Nothing is sent to an insurer.</p>:<PolicyFields value={p?{insurer:p.insurer,no:p.policyNo,rupees:p.sumInsured/100,start:p.startsOn.toISOString().slice(0,10),end:p.endsOn.toISOString().slice(0,10)}:null}/>}</section></div>
 </WorkspaceShell>;
}
