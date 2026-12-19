import Link from 'next/link';
import { Download, FolderClosed } from 'lucide-react';
import { WorkspaceShell } from '@/components/product/shell';
import { workspacePage } from '@/lib/product/page-access';
import { dateLong } from '@/lib/product/money-trail';
import { rupees } from '@/lib/money';
import s from '@/components/product/product.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Documents · ClaimKro'};
export default async function Documents(){
 const {db,shop,sample}=await workspacePage();
 const [sweeps,claims]=await Promise.all([
   db.productSweep.findMany({where:{merchantId:shop.id,status:'saved'},orderBy:{createdAt:'desc'},take:30,select:{id:true,createdAt:true,frames:{select:{id:true,name:true}}}}),
   db.productClaim.findMany({where:{merchantId:shop.id},orderBy:{createdAt:'desc'},take:30,select:{id:true,lossType:true,createdAt:true,estimatePaise:true,state:true,photos:{select:{id:true,name:true}}}}),
 ]);
 return <WorkspaceShell active="/documents" title="Documents" label={sample?'Sample workspace library':'Workspace library'} detail="Saved sweeps, loss photos and claim files. These links require your account."><div className={s.sweepGrid}><section className={`${s.card} ${s.tableCard}`}><h2>Sweeps and photos</h2>{sample&&<Link className={s.linkline} href="/sample-reference">Recorded five-bay reference</Link>}{!sweeps.length&&<p className={s.note}>{sample?'No sweeps of your own yet. ':'Nothing saved yet. '}<Link href="/sweep">Start a sweep.</Link></p>}{sweeps.map(run=><details key={run.id}><summary><b>Sweep · {dateLong(run.createdAt)}</b> <span className={s.muted}>· {run.frames.length} frames</span></summary><div className={s.sectionActions}><Link className={s.outline} href={`/sweep?run=${run.id}`}>Open saved sweep</Link>{run.frames.map(f=><a className={s.outline} key={f.id} href={`/api/product/sweeps/${run.id}/frames/${f.id}`}><FolderClosed size={15}/> {f.name}</a>)}</div></details>)}</section>
 <section className={`${s.card} ${s.tableCard}`}><h2>Claim files</h2>{!claims.length&&<p className={s.note}>No claim files yet.</p>}{claims.map(c=><details key={c.id}><summary><b>{c.lossType} · {rupees(c.estimatePaise)}</b> <span className={s.muted}>· {dateLong(c.createdAt)} · {c.state==='needs_review'?'Needs review':c.state==='sealed'?'Sealed':'Draft'}</span></summary><div className={s.sectionActions}><Link className={s.outline} href={`/claims?id=${c.id}`}>Open claim</Link><a href={`/api/product/claims/${c.id}/export`} className={s.outline}><Download size={16}/> Download</a>{c.photos.map(p=><a className={s.outline} key={p.id} href={`/api/product/claims/${c.id}/photos/${p.id}`}>{p.name}</a>)}</div></details>)}</section></div><p className={s.note} style={{marginTop:12}}>Showing up to 30 recently saved items in each section.</p></WorkspaceShell>;
}
