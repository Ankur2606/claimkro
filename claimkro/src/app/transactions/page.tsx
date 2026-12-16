import Link from 'next/link';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { WorkspaceShell } from '@/components/product/shell';
import { RowSparkline, StatusBadge } from '@/components/product/row-signals';
import { MoneyChartLazy } from '@/components/product/money-chart-lazy';
import { PurchaseImport } from '@/components/product/purchases';
import { workspacePage } from '@/lib/product/page-access';
import { loadMoneyTrail,trendLabels } from '@/lib/product/money-trail';
import { rupees } from '@/lib/money';
import s from '@/components/product/product.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Money trail · ClaimKro'};
const filters=[{key:'all',name:'All'},{key:'out',name:'Supplier payments'},{key:'in',name:'Settlements'}];
export default async function Transactions({searchParams}:{searchParams:{kind?:string}}){
 const access=await workspacePage(),{sample}=access;
 const data=await loadMoneyTrail(access,60);
 const filter=filters.find(f=>f.key===searchParams.kind)?.key??'all';
 const shown=data.rows.filter(r=>filter==='all'||r.kind===filter);
 let net=0;
 const history=new Map<string,number[]>();
 const totals:number[]=[];
 const curveRows=[...shown].reverse();
 const labels=trendLabels(curveRows.map(r=>new Date(r.at)));
 const curve=curveRows.map((r,index)=>{net+=r.kind==='in'?r.amount:-r.amount;totals.push(net);history.set(r.id,[...totals]);return {date:labels[index],balance:net};});
 return <WorkspaceShell active="/transactions" title="Money trail" label={sample?'Sample records':'Supplier and settlement records'} detail={sample?'These transactions are sample data for testing the live sweep. No money moves.':'This workspace uses records you import. It is not connected to Paytm or your bank.'}>
 <div className={s.metrics}><article className={s.metric}><p className={s.eyebrow}>Supplier payments</p><p className={s.metricValue}>{rupees(data.paid)}</p><p className={s.note}>{data.payments} on file</p></article><article className={s.metric}><p className={s.eyebrow}>Settlements</p><p className={s.metricValue}>{rupees(data.in)}</p><p className={s.note}>{data.settlements} on file</p></article><article className={s.metric}><p className={s.eyebrow}>Net of these records</p><p className={s.metricValue}>{rupees(data.in-data.paid)}</p><p className={s.note}>Not a bank balance</p></article></div>
 <div className={s.sweepGrid}><section className={`${s.card} ${s.tableCard}`}><h2>Recent records</h2><nav aria-label="Transaction filters" className={s.filterChips}>{filters.map(f=><Link className={s.filterChip} data-state={filter===f.key?'active':'inactive'} key={f.key} href={f.key==='all'?'/transactions':`/transactions?kind=${f.key}`} aria-current={filter===f.key?'page':undefined}>{f.name}</Link>)}</nav>
 <p className={s.note}>Showing up to 60 recent records. All-time totals are shown above.</p>
 {shown.length===0?<p className={s.note}>No records in this view.</p>:shown.map(r=><details key={r.id}><summary><span className={s.transactionRow}><span>{r.kind==='in'?<ArrowDownLeft size={16}/>:<ArrowUpRight size={16}/>} <span><b>{r.name}</b><small>{r.date}</small></span></span><span className={s.transactionSignals}><RowSparkline values={history.get(r.id)??[]} tone={r.kind} label="Net of shown records through this transaction"/><b>{r.kind==='out'?'−':'+'}{rupees(r.amount)}</b><StatusBadge state={r.kind==='in'?'settled':'paid'}/></span></span></summary><p className={s.note}>Reference: {r.reference}</p>{r.lines.map((l,i)=><div className={s.row} key={i}><span>{l.name} · {l.qty} {sample?'packs':'cartons'}</span><b>{rupees(l.unitCost)} per pack</b></div>)}</details>)}
 </section><div className={s.sweepCards}><section className={s.card}><h2>Net movement</h2><p className={s.note}>Running total across the records shown in this view.</p><MoneyChartLazy rows={curve}/><p className={s.note}>{rupees(net)} net across this view</p></section>{!sample&&<section className={s.card}><h2>Import supplier payments</h2><PurchaseImport refreshAfterImport/></section>}</div></div></WorkspaceShell>;
}
