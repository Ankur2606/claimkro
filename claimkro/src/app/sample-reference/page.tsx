import Link from 'next/link';
import { ArrowRight, Camera, ClipboardList } from 'lucide-react';
import { notFound } from 'next/navigation';
import { WorkspaceShell } from '@/components/product/shell';
import { FIVE_BAY } from '@/lib/product/five-bay-reference';
import { workspacePage } from '@/lib/product/page-access';
import { dateLong } from '@/lib/product/money-trail';
import { rupees } from '@/lib/money';
import s from '@/components/product/product.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Five-bay reference · ClaimKro'};
export default async function Reference(){
 const {sample,db,shop}=await workspacePage();if(!sample)notFound();
 const ref=await db.productSweep.findFirst({where:{merchantId:shop.id,status:'reference'},select:{scanId:true}});
 const {declared,captures,accepted,held,capturedAt,model}=FIVE_BAY;
 return <WorkspaceShell active="/app" title="Five-bay reference" label={`Recorded sample sweep · ${dateLong(capturedAt)}`} detail="This is the saved measurement from the submission. Opening it does not run the model again. New sweeps are recorded separately and may differ.">
 <div className={s.metrics}><article className={s.metric}><p className={s.eyebrow}>Stock at cost</p><p className={s.metricValue}>{rupees(declared.register)}</p></article><article className={s.metric}><p className={s.eyebrow}>Sum insured</p><p className={s.metricValue}>{rupees(declared.cover)}</p></article><article className={s.metric}><p className={s.eyebrow}>Stock value above cover</p><p className={s.metricValue}>{rupees(declared.gap)}</p><p className={s.note}>{declared.pct.toFixed(1)}% of stock value is above the sum insured.</p></article></div>
 <div className={s.sweepGrid}><section className={s.card}><h2>What the saved record contains</h2><div className={s.referenceGrid}>{captures.map(c=><a className={s.referenceTile} href={c.src} key={c.name}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={c.src} alt={`${c.name} from the recorded sweep`}/><b>{c.name} · {c.groups} lines</b><small>SHA-256 {c.sha256.slice(0,12)}…</small></a>)}</div><p className={s.note}>{accepted} included lines; {held} held out. The recorded reader was {model}. This saved evaluator output has no live trace.</p></section><section className={s.card}><h2>Try a new read</h2><p className={s.note}>Load these same five photographs for a fresh run, or upload your own. The live reader may return different results.</p><div className={s.sectionActions}><Link href="/sweep?fresh=1&reference=1" className={s.primary}><Camera size={17}/> Start live sweep <ArrowRight size={16}/></Link>{ref?.scanId&&<Link href={`/claims?new=1&scan=${encodeURIComponent(ref.scanId)}`} className={s.outline}><ClipboardList size={17}/> Build a sample claim</Link>}</div></section></div></WorkspaceShell>;
}
