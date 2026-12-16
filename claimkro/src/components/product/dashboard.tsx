'use client';
import Link from 'next/link';
import { Camera, ClipboardList, FolderClosed, ShieldCheck, Wallet } from 'lucide-react';
import * as Tabs from '@radix-ui/react-tabs';
import { RowSparkline, StatusBadge } from './row-signals';
import dynamic from 'next/dynamic';

/**
 * The chart is the heaviest thing on this screen and it sits inside a tab most
 * visitors never open, so it is fetched when the tab renders rather than with the
 * first bundle. The placeholder holds the chart's exact height so the card does
 * not resize when it arrives.
 */
const StockTrend = dynamic(() => import('./charts').then((m) => m.StockTrend), {
  ssr: false,
  loading: () => <div style={{ height: 240 }} aria-hidden="true" />,
});
import { rupees } from '@/lib/money';
import s from './product.module.css';

export type DashboardProps={
 sweep:{id:string;runId:string|null;reference:boolean;date:string;register:number;photos:number;lines:number;cover:number|null}|null;
 claim:{id:string;amount:number;ceiling:number|null;state:string}|null;
 policy:{insurer:string;number:string;cover:number;end:string}|null;
 trend:{date:string;register:number;cover:number|null}[];
 money:{paid:number;in:number;payments:number;settlements:number;paidHistory:number[];settledHistory:number[]};
};
export function ProductDashboard({sweep,claim,policy,trend,money}:DashboardProps){
 const coverage=sweep?.cover??null;
 const ratio=sweep&&coverage!==null?sweep.register>0?Math.min(100,coverage*100/sweep.register):0:null;
 const gap=sweep&&coverage!==null?Math.max(0,sweep.register-coverage):null;
 return <><div className={s.sectionActions} style={{margin:'0 0 18px'}}><Link href="/sweep?fresh=1" className={s.primary}><Camera size={17}/> New sweep</Link><Link href="/claims" className={s.outline}><ClipboardList size={17}/> Claim file</Link><Link href="/documents" className={s.outline}><FolderClosed size={17}/> Documents</Link>{sweep?.reference&&<Link href="/sample-reference" className={s.outline}>Five-bay reference</Link>}</div>
 <div className={s.metrics}><article className={s.metric}><p className={s.eyebrow}>Stock at cost</p><p className={s.metricValue}>{sweep?rupees(sweep.register):'No sweep yet'}</p><p className={s.note}>{sweep?`${sweep.reference?'Recorded five-bay reference':'Saved'} · ${sweep.date} · ${sweep.photos} ${sweep.photos===1?'frame':'frames'}`:'Add shelf photos and confirm the count.'}</p></article>
 <article className={s.metric}><p className={s.eyebrow}>Sum insured</p><p className={s.metricValue}>{policy?rupees(policy.cover):'Not on file'}</p><p className={s.note}>{policy?`${policy.insurer} · through ${policy.end}`:'Add the amount on your stock policy.'}</p></article>
 <article className={s.metric}><p className={s.eyebrow}>Latest damage estimate</p><p className={s.metricValue}>{claim?rupees(claim.amount):'No claim yet'}</p><p className={s.note}>{claim?<StatusBadge state={claim.state}/>: 'Based on damaged quantities and the saved register.'}</p></article></div>
 <Tabs.Root defaultValue="stock" className={s.tabs}><Tabs.List aria-label="Dashboard sections" className={s.tabList}><Tabs.Trigger className={s.tab} value="stock">Stock cover</Tabs.Trigger><Tabs.Trigger className={s.tab} value="claims">Claims</Tabs.Trigger><Tabs.Trigger className={s.tab} value="money">Money trail</Tabs.Trigger></Tabs.List>
 <Tabs.Content value="stock" className={s.tabContent}><div className={s.sweepGrid}><section className={s.card}><p className={s.eyebrow}><ShieldCheck size={16}/> Stock cover at last sweep</p><h2>{gap===null?'Coverage comparison':gap?`${rupees(gap)} above cover`:'No stock value above cover'}</h2>
 {ratio!==null?<><div className={s.meter} role="meter" aria-label="Sum insured as a percentage of stock at cost" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratio)}><span style={{width:`${ratio}%`}}/></div><div className={s.row}><span>Stock at cost</span><b>{rupees(sweep!.register)}</b></div><div className={s.row}><span>Sum insured at last sweep</span><b>{rupees(coverage!)}</b></div><p className={s.note}>{gap!==null&&sweep&&sweep.register>0?`${(100*gap/sweep.register).toFixed(1)}% of stock value is above the sum insured. `:''}This is a cover comparison, not an insurer decision.</p></>:<p className={s.note}>A comparison needs a saved sweep with a policy on file on that date.</p>}
 <div className={s.sectionActions}>{sweep?.runId&&<Link href={sweep.reference?'/sample-reference':`/sweep?run=${encodeURIComponent(sweep.runId)}`} className={s.outline}>{sweep.reference?'Open five-bay reference':'Open saved sweep'}</Link>}<Link href="/policy" className={s.outline}>View policy</Link></div></section>
 <section className={s.card}><h2>Register trend</h2><StockTrend rows={trend}/>{trend.length>0&&<details className={s.helper}><summary>View saved amounts</summary>{trend.map((row,i)=><div className={s.row} key={i}><span>{row.date}</span><b>{rupees(row.register)}</b></div>)}</details>}</section></div></Tabs.Content>
 <Tabs.Content value="claims" className={s.tabContent}><section className={s.card}><h2>{claim?'Latest claim file':'No claim file yet'}</h2>{claim&&<StatusBadge state={claim.state}/>}{claim?<><div className={s.row}><span>Damaged stock at cost</span><b>{rupees(claim.amount)}</b></div><div className={s.row}><span>Upper limit before policy terms</span><b>{claim.ceiling===null?'Not calculated':rupees(claim.ceiling)}</b></div></>:<p className={s.note}>Save a register first, then enter damage quantities and add loss photos.</p>}<div className={s.sectionActions}><Link href={claim?`/claims?id=${claim.id}`:'/claims'} className={s.outline}>Open claim file</Link></div></section></Tabs.Content>
 <Tabs.Content value="money" className={s.tabContent}><section className={s.card}><p className={s.eyebrow}><Wallet size={17}/> On file</p><h2>Payments and settlements</h2><div className={s.row}><span>{money.payments} supplier payments</span><span className={s.metricRowEnd}><RowSparkline values={money.paidHistory} tone="out" label="Cumulative payments across the recent supplier records"/><b>{rupees(money.paid)} out</b></span></div><div className={s.row}><span>{money.settlements} settlements</span><span className={s.metricRowEnd}><RowSparkline values={money.settledHistory} label="Cumulative inflow across the recent settlements"/><b>{rupees(money.in)} in</b></span></div><div className={s.sectionActions}><Link href="/transactions" className={s.outline}>Open money trail</Link></div></section></Tabs.Content></Tabs.Root></>;
}
