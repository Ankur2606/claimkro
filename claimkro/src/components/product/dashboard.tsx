'use client';
import Link from 'next/link';
import { Bell, Camera, ClipboardList, FolderClosed, Search, ShieldCheck, UserRound, Wallet } from 'lucide-react';
import { useState } from 'react';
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

export type StockItem={code:string;name:string;pack:string;colour:string;qty:number;unitCost:number;held:boolean};
export type DashboardProps={
 shopName:string;
 items:StockItem[];
 sweep:{id:string;runId:string|null;reference:boolean;date:string;register:number;photos:number;lines:number;cover:number|null}|null;
 claim:{id:string;amount:number;ceiling:number|null;state:string}|null;
 policy:{insurer:string;number:string;cover:number;end:string}|null;
 trend:{date:string;register:number;cover:number|null}[];
 money:{paid:number;in:number;payments:number;settlements:number;paidHistory:number[];settledHistory:number[]};
};
const PILLS=['All','Matched','Needs review'] as const;
type Pill=typeof PILLS[number];

export function ProductDashboard({shopName,items,sweep,claim,policy,trend,money}:DashboardProps){
 // Two filters over the same list: the search box in the greeting and the pill row
 // under the tabs. Both are real, and both narrow the stock list.
 const [query,setQuery]=useState('');
 const [filter,setFilter]=useState<Pill>('All');
 const shown=items.filter(item=>{
   if(filter==='Matched'&&item.held)return false;
   if(filter==='Needs review'&&!item.held)return false;
   const q=query.trim().toLowerCase();
   return !q||item.name.toLowerCase().includes(q)||item.code.toLowerCase().includes(q);
 });
 const coverage=sweep?.cover??null;
 const ratio=sweep&&coverage!==null?sweep.register>0?Math.min(100,coverage*100/sweep.register):0:null;
 const gap=sweep&&coverage!==null?Math.max(0,sweep.register-coverage):null;
 const coveredPct=ratio===null?null:Math.round(ratio);
 const abovePct=coveredPct===null?null:100-coveredPct;
 return <>
 <div className={s.homeTop}>
  <div className={s.homeHead}>
   <div><p className={s.shopName}>{shopName}</p><h1 className={s.homeTitle}>Your stock &amp; cover</h1><p className={s.homeSub}>{sweep?`Last recorded on ${sweep.date} · ${sweep.photos} shelf photos`:'Nothing recorded yet'}</p></div>
   <Link href="/claims" className={s.bell} aria-label="Claims needing attention"><Bell size={19}/></Link>
  </div>
  <section className={s.heroCard}>
   <div><p className={s.heroLabel}>Stock purchase value</p><p className={s.heroValue}>{sweep?rupees(sweep.register):'No stock recorded'}</p></div>
   {ratio!==null?<>
    <div className={s.splitBar} role="img" aria-label={`${coveredPct} percent covered, ${abovePct} percent above cover`}>
     <span className={s.splitCovered} style={{width:`${coveredPct}%`}}/><span className={s.splitAbove} style={{width:`${abovePct}%`}}/>
    </div>
    <div className={s.splitLegend}><span data-tone="covered">{coveredPct}% covered ({rupees(coverage!)})</span><span data-tone="above">{abovePct}% above cover ({rupees(gap!)})</span></div>
    <div className={s.heroFigures}>
     <div><p className={s.heroFigLabel}>Insurance cover</p><p className={s.heroFig}>{rupees(coverage!)}</p></div>
     <div><p className={s.heroFigLabel}>Value above cover</p><p className={s.heroFig} data-tone="above">{rupees(gap!)}</p></div>
    </div>
    <p className={s.heroNote}>This compares the stock recorded at your last scan with the sum insured on your policy. It is not a prediction of what an insurer pays.</p>
   </>:<p className={s.heroNote}>A comparison needs a saved scan with a policy on file for that date.</p>}
  </section>
  <Link href="/sweep?fresh=1" className={s.scanBtn}><Camera size={20}/> Scan shelf</Link>
  <div className={s.quickRow}>
   <Link href="/documents" className={s.quick}><FolderClosed size={18}/><b>Saved records</b><small>{sweep?'1 record':'None yet'}</small></Link>
   <Link href="/claims" className={s.quick}><ClipboardList size={18}/><b>New claim</b><small>Prepare file</small></Link>
   <Link href="/transactions" className={s.quick}><Wallet size={18}/><b>Payments</b><small>{money.payments} entries</small></Link>
  </div>
  <section className={s.activity}>
   <h2 className={s.sectionTitle}>Recent activity</h2>
   {sweep&&<Link href={sweep.runId?`/sweep?run=${encodeURIComponent(sweep.runId)}`:'/documents'} className={s.actRow}><span className={s.actIcon}><Camera size={16}/></span><span className={s.actText}><b>Stock record</b><small>{sweep.date} · {sweep.photos} photos</small></span><span className={s.badge} data-tone="saved">Saved</span></Link>}
   {claim&&<Link href="/claims" className={s.actRow}><span className={s.actIcon}><ClipboardList size={16}/></span><span className={s.actText}><b>{claim.state==='sealed'?'Claim file':'Claim draft'}</b><small>{rupees(claim.amount)}</small></span><span className={s.badge} data-tone={claim.state==='sealed'?'saved':'progress'}>{claim.state==='sealed'?'Sealed':claim.state==='needs_review'?'Needs review':'In progress'}</span></Link>}
   {!sweep&&!claim&&<p className={s.note}>Nothing recorded yet. Scan a shelf to start.</p>}
  </section>
 </div>
 <Tabs.Root defaultValue="stock" className={s.tabs}><Tabs.List aria-label="Dashboard sections" className={s.tabList}><Tabs.Trigger className={s.tab} value="stock">Stock cover</Tabs.Trigger><Tabs.Trigger className={s.tab} value="claims">Claims</Tabs.Trigger><Tabs.Trigger className={s.tab} value="money">Money trail</Tabs.Trigger></Tabs.List>
 <Tabs.Content value="stock" className={s.tabContent}>
 <div className={s.pills} role="group" aria-label="Filter the stock list">{PILLS.map(p=><button key={p} type="button" className={s.pill} data-state={filter===p?'active':'idle'} onClick={()=>setFilter(p)}>{p}</button>)}</div>
 <ul className={s.items}>{shown.map(item=><li key={item.code} className={s.item}>
  <span className={s.thumb} style={{background:item.colour}} aria-hidden="true">{item.name.slice(0,1)}</span>
  <span className={s.itemText}><b>{item.name}</b><small>{item.pack} · {rupees(item.unitCost)} per pack · {item.qty} counted</small></span>
  <span className={s.itemEnd}><b>{rupees(item.qty*item.unitCost)}</b><StatusBadge state={item.held?'review':'complete'}/></span>
 </li>)}</ul>
 {!shown.length&&<p className={s.note}>{items.length?'Nothing matches that search.':'No stock counted yet.'} </p>}
 <div className={s.sweepGrid}><section className={s.card}><h2>Register trend</h2><StockTrend rows={trend}/>{trend.length>0&&<details className={s.helper}><summary>View saved amounts</summary>{trend.map((row,i)=><div className={s.row} key={i}><span>{row.date}</span><b>{rupees(row.register)}</b></div>)}</details>}</section></div></Tabs.Content>
 <Tabs.Content value="claims" className={s.tabContent}><section className={s.card}><h2>{claim?'Latest claim file':'No claim file yet'}</h2>{claim&&<StatusBadge state={claim.state}/>}{claim?<><div className={s.row}><span>Damaged stock at cost</span><b>{rupees(claim.amount)}</b></div><div className={s.row}><span>Upper limit before policy terms</span><b>{claim.ceiling===null?'Not calculated':rupees(claim.ceiling)}</b></div></>:<p className={s.statMeta}>Save a register first, then enter damage quantities and add loss photos.</p>}<div className={s.sectionActions}><Link href={claim?`/claims?id=${claim.id}`:'/claims'} className={s.outline}>Open claim file</Link></div></section></Tabs.Content>
 <Tabs.Content value="money" className={s.tabContent}><section className={s.card}><p className={s.eyebrow}><Wallet size={17}/> On file</p><h2>Payments and settlements</h2><div className={s.row}><span>{money.payments} supplier payments</span><span className={s.metricRowEnd}><RowSparkline values={money.paidHistory} tone="out" label="Cumulative payments across the recent supplier records"/><b>{rupees(money.paid)} out</b></span></div><div className={s.row}><span>{money.settlements} settlements</span><span className={s.metricRowEnd}><RowSparkline values={money.settledHistory} label="Cumulative inflow across the recent settlements"/><b>{rupees(money.in)} in</b></span></div><div className={s.sectionActions}><Link href="/transactions" className={s.outline}>Open money trail</Link></div></section></Tabs.Content></Tabs.Root></>;
}
