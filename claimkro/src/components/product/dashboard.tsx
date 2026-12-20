'use client';
import Link from 'next/link';
import { ArrowRight, Bell, Camera, Check, ClipboardList, Clock, FolderClosed, Search, ShieldCheck, TriangleAlert, Wallet, X } from 'lucide-react';
import { useState } from 'react';
import { RowSparkline, StatusBadge } from './row-signals';

import { rupees } from '@/lib/money';
import s from './product.module.css';

export type StockItem={id:string;code:string;name:string;pack:string;colour:string;qty:number;pricedQty:number;value:number;unitCost:number;held:boolean};
export type DashboardProps={
 shopName:string;
 avatar?:string|null;
 items:StockItem[];
 sweep:{id:string;runId:string|null;reference:boolean;date:string;at?:string;register:number;photos:number;lines:number;cover:number|null;photo?:string|null}|null;
 claim:{id:string;amount:number;ceiling:number|null;state:string;outcome?:string|null;paid?:number|null}|null;
 policy:{insurer:string;number:string;cover:number;end:string}|null;
 trend:{date:string;register:number;cover:number|null}[];
 money:{paid:number;in:number;payments:number;settlements:number;paidHistory:number[];settledHistory:number[]};
};
const PILLS=['All','Matched','Needs review'] as const;
type Pill=typeof PILLS[number];

/**
 * A stock row's tile carries the packet's own colour, and the pack colours run
 * from a near black biscuit wrapper to a near white soap. One fixed ink for the
 * letter disappears on half of them, so the letter is white or near black by the
 * colour's own lightness.
 */
const tileInk=(colour:string)=>{
 const hex=/^#([0-9a-f]{6})$/i.exec(colour.trim());
 if(!hex)return 'var(--ck-text)';
 const n=parseInt(hex[1],16);
 const channel=(v:number)=>{const c=v/255;return c<=.03928?c/12.92:((c+.055)/1.055)**2.4};
 const luminance=.2126*channel(n>>16&255)+.7152*channel(n>>8&255)+.0722*channel(n&255);
 return luminance>.45?'#141821':'#fff';
};

export function ProductDashboard({shopName,avatar,items,sweep,claim,policy,trend,money}:DashboardProps){
 // Two filters over the same list: the search box in the greeting and the pill row
 // under the tabs. Both are real, and both narrow the stock list.
 const [query,setQuery]=useState('');
 const [filter,setFilter]=useState<Pill>('All');
 // 64 rows on one screen buried the total; the list opens on the first rows and
 // the rest are one tap away. A search or a chip still filters the whole list.
 const [all,setAll]=useState(false);
 const FIRST=12;
 // A row is outside the saved register when it was never confirmed, or when it has
 // no supplier cost on file and so could not be valued. Both are held rows, and a
 // row with no cost is the case the sample shop actually has: the old test asked
 // only for `held`, which was false on every row, so Matched kept the whole list
 // and Needs review emptied it. The two chips now split the list between them.
 const needsReview=(item:StockItem)=>item.held||item.pricedQty<item.qty;
 // The catalogue name usually already ends with the pack size ("Tiger Biscuit
 // 100g"), so printing the pack again read as "Tiger Biscuit 100g100g". The size
 // is printed once, from the name when the name has it.
 const packOf=(item:StockItem)=>{const flat=(t:string)=>t.replace(/\s+/g,'').toLowerCase();return flat(item.name).includes(flat(item.pack))?'':item.pack;};
 // A row with no supplier cost is unpriced, not free: "Rs 0 per pack" reads as a
 // price the shop paid when the truth is that no cost is on file for it.
 const priced=(item:StockItem)=>item.pricedQty>0;
 const shown=items.filter(item=>{
   if(filter==='Matched'&&needsReview(item))return false;
   if(filter==='Needs review'&&!needsReview(item))return false;
   const q=query.trim().toLowerCase();
   return !q||item.name.toLowerCase().includes(q)||item.code.toLowerCase().includes(q);
 });
 const coverage=sweep?.cover??null;
 const ratio=sweep&&coverage!==null?sweep.register>0?Math.min(100,coverage*100/sweep.register):0:null;
 const gap=sweep&&coverage!==null?Math.max(0,sweep.register-coverage):null;
 // One decimal, so this screen and the landing and the deck all read 34.6 rather
 // than 35 on one surface and 34.6 on the next.
 const coveredPct=ratio===null?null:Math.round(ratio*10)/10;
 // A record is stale once it is more than a month old: the value is a fact about
 // the day of the scan, so the screen has to say which day that was.
 const capturedAt=sweep?.at??null;
 const staleDays=capturedAt?Math.floor((Date.now()-Date.parse(capturedAt))/86400000):null;
 const stale=staleDays!==null&&staleDays>30?staleDays:null;
 const abovePct=ratio===null?null:Math.round((100-ratio)*10)/10;
 // The chart card: the last seven saved registers, the newest bar in ink.
 const bars=trend.slice(-7);
 const barMax=Math.max(1,...bars.map(b=>b.register));
 // The checklist says only what this workspace knows; the surveyor's steps are
 // the insurer's timeline and stay open here.
 const checks=[
  {label:'Stock register saved',done:Boolean(sweep),detail:sweep?`${rupees(sweep.register)} at supplier cost · ${sweep.date}`:'Scan your shelves first'},
  {label:'Cover on file',done:coverage!==null,detail:coverage!==null?`${rupees(coverage)} sum insured`:'Add your policy schedule'},
  {label:'Claim file prepared',done:Boolean(claim),detail:claim?`${rupees(claim.amount)} estimated`:'Photos of the loss and the register'},
  {label:'Claim file sealed',done:claim?.state==='sealed',detail:claim?.state==='sealed'?'Locked with its fingerprint':'Seal it before you send it'},
  {label:'Surveyor and insurer',done:false,detail:'Survey report in 15 days, decision 7 days after it'},
 ];
 const searchBox=(where:string)=><div className={s.v3SearchWrap} data-where={where}><form role="search" className={s.v3Search} onSubmit={e=>{e.preventDefault();document.getElementById('stock')?.scrollIntoView({behavior:'smooth',block:'start'});}}><Search size={18}/><input type="search" placeholder="Search a product in your stock" aria-label="Search a product in your stock" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" className={s.v3SearchClear} onClick={()=>setQuery('')} aria-label="Clear the search"><X size={16}/></button>}</form></div>;
 return <>
 <div className={s.v3Top}>{searchBox('top')}<Link href="/profile" className={s.v3Avatar} aria-label="Your account">{avatar?<img src={avatar} alt=""/>:shopName.trim().slice(0,1).toUpperCase()||'S'}</Link></div>
 <div className={s.v3Lead}>
  <section className={s.v3Hero}>
   <div className={s.v3HeroTop}><p className={s.v3Hello}>Namaste, {shopName}</p><Link href="/claims" className={s.bell} aria-label="Claims needing attention"><Bell size={20}/>{claim&&claim.state!=='sealed'?<i aria-hidden="true"/>:null}</Link></div>
   <h1 className={s.homeTitle}>{coveredPct!==null?<>Your stock is <em>{coveredPct}% covered</em></>:<>Your stock &amp; cover</>}</h1>
   <p className={s.homeSub}>{sweep?`Last recorded ${sweep.date} · ${sweep.photos} shelf ${sweep.photos===1?'photo':'photos'}`:'Nothing recorded yet'}</p>
   {claim&&!(claim.outcome==='paid'||claim.outcome==='part')
    ?<Link href="/claims" className={s.v3Pill}><span className={s.v3PillN}>1</span><span>{claim.state==='sealed'?'Claim file sealed':claim.state==='needs_review'?'Claim needs your review':'Claim in progress'} · {rupees(claim.amount)}</span><ArrowRight size={17}/></Link>
    :<Link href="/walkthrough" className={s.v3Pill}><span className={s.v3PillN}>7</span><span>Shelf to claim in 7 steps</span><ArrowRight size={17}/></Link>}
  </section>
  <section className={s.heroCard}>
   <p className={s.heroLabel}>Stock purchase value</p>
   <div className={s.heroFigRow}><p className={s.heroValue}>{sweep?rupees(sweep.register):'No stock recorded'}</p>{sweep&&<span className={s.heroChip}>Saved register</span>}</div>
   {ratio!==null?<>
    <div className={s.splitBar} role="img" aria-label={`${coveredPct} percent covered, ${abovePct} percent above cover`}>
     <span className={s.splitCovered} style={{width:`${coveredPct}%`}}/><span className={s.splitAbove} style={{width:`${abovePct}%`}}/>
    </div>
    <div className={s.splitLegend}><span data-tone="covered"><b>{coveredPct}%</b> covered ({rupees(coverage!)})</span><span data-tone="above"><b>{abovePct}%</b> above cover ({rupees(gap!)})</span></div>
    <p className={s.heroNote}>This compares your stock&rsquo;s value with your insurance cover. It is not an estimate of what a claim would pay.</p>
   </>:<div className={s.partial}><b>No insurance cover on file</b><p>Add your policy and this card will show how much of the stock value it covers.</p><Link href="/policy" className={s.outline}>Add the policy</Link></div>}
   <div className={s.heroActions}><Link href="/sweep?fresh=1" className={s.scanBtn}><Camera size={19}/> Scan shelf</Link>{!!items.length&&<a href="#stock" className={s.heroGhost}>View register</a>}</div>
  </section>
  </div>
 {searchBox('below')}
 {ratio!==null&&<div className={s.sumStack}>
   <Link href="/policies" className={s.sumCard}><span className={s.sumIcon}><ShieldCheck size={22}/></span><span><small>Insurance cover</small><b>{rupees(coverage!)}</b><span className={s.sumMeta}>{policy?`${policy.insurer} · to ${policy.end}`:"Cover on this record"}</span></span></Link>
   <div className={s.sumCard} data-tone="above"><span className={s.sumIcon}><TriangleAlert size={22}/></span><span><small>Value above cover</small><b>{rupees(gap!)}</b><span className={s.sumMeta}>Carried by the shop, not the policy</span></span></div>
  <Link href="/transactions" className={s.sumCard} data-tone="money"><span className={s.sumIcon}><Wallet size={22}/></span><span><small>Paid to suppliers</small><b>{rupees(money.paid)}</b><span className={s.sumMeta}>{money.payments} payment entries on file</span></span></Link>
  </div>}
 {stale!==null&&<p className={s.stale}><b>This record is {stale} days old.</b> Scan again before you rely on it or file a claim.</p>}
 <div className={s.quickRow}>
  <Link href="/sweep?fresh=1" className={s.quick} data-tone="hot"><span className={s.quickIcon}><Camera size={20}/></span><span><b>Scan shelf</b><small>Add photos</small></span><ArrowRight size={18} className={s.quickGo}/></Link>
  <Link href="/documents" className={s.quick}><span className={s.quickIcon}><FolderClosed size={20}/></span><span><b>Saved records</b><small>{sweep?'1 record':'None yet'}</small></span><ArrowRight size={18} className={s.quickGo}/></Link>
  <Link href="/claims" className={s.quick}><span className={s.quickIcon}><ClipboardList size={20}/></span><span><b>New claim</b><small>Prepare file</small></span><ArrowRight size={18} className={s.quickGo}/></Link>
  <Link href="/transactions" className={s.quick}><span className={s.quickIcon}><Wallet size={20}/></span><span><b>Payments</b><small>{money.payments} entries</small></span><ArrowRight size={18} className={s.quickGo}/></Link>
 </div>
 <div className={s.v3Row}>
  {bars.length>0&&<section className={`${s.card} ${s.v3Chart}`} aria-labelledby="v3-chart-title">
   <div className={s.v3ChartHead}><div><small id="v3-chart-title">Stock value by scan</small><b>{rupees(bars[bars.length-1].register)}</b></div><span className={s.v3Seg}>{bars.length===1?'One scan on record':`Last ${bars.length} scans`}</span></div>
   {/* One saved register is a figure, not a chart: a single bar says nothing
       about a trend and reads as a broken axis. The bars start at the second
       scan, where there is a movement to show. */}
   {bars.length>1
    ?<div className={s.v3Bars} role="img" aria-label={bars.map(b=>`${b.date}: ${rupees(b.register)}`).join(', ')}>{bars.map((b,i)=><div key={i} data-on={i===bars.length-1?'1':undefined}><b style={{height:`${Math.max(8,Math.round(b.register*100/barMax))}%`}}/><span>{b.date}</span></div>)}</div>
    :<p className={s.note}>Recorded on {bars[0].date}. A second sweep adds a bar here, and the card then shows the value move from scan to scan.</p>}
   <details className={s.helper}><summary>View saved amounts</summary>{bars.map((row,i)=><div className={s.row} key={i}><span>{row.date}</span><b>{rupees(row.register)}</b></div>)}</details>
  </section>}
  {!sweep&&<Link href="/sweep?fresh=1" className={s.v3First}>
   <span className={s.v3FirstFrame} aria-hidden="true"><i/><i/><i/><i/><em/></span>
   <span className={s.v3FirstText}><small>Step 1 of the claim file</small><b>Scan your first shelf</b><span>Up to five photos. ClaimKro reads every pack and prices it at what you paid your supplier, so the register is ready before anything goes wrong.</span></span>
   <span className={s.v3FirstGo}><Camera size={18}/> Scan shelf</span>
  </Link>}
  {sweep&&<Link href={sweep.runId?`/sweep?run=${encodeURIComponent(sweep.runId)}`:'/documents'} className={s.v3Last} data-photo={sweep.photo?'1':undefined} style={sweep.photo?{backgroundImage:`url(${sweep.photo})`}:undefined}>
   <span className={s.v3LastTag}>Last scan · {sweep.date}</span>
   <span className={s.v3LastText}><b>Shelf sweep · {sweep.photos} {sweep.photos===1?'photo':'photos'}</b><small>{sweep.lines} lines read · {items.filter(needsReview).length} products to review</small></span>
   <span className={s.v3LastGo} aria-hidden="true"><ArrowRight size={18}/></span>
  </Link>}
  <section className={`${s.card} ${s.v3Check}`}>
   <h2>{claim?'Your claim file':'Ready for a claim'}</h2>
   <p className={s.note}>{claim?`${claim.state==='sealed'?'Sealed':claim.state==='needs_review'?'Needs your review':'Draft'} · ${rupees(claim.amount)}`:'What a surveyor will ask for, and where you stand.'}</p>
   <ul>{checks.map(c=><li key={c.label} data-done={c.done?'1':undefined}><span aria-hidden="true">{c.done?<Check size={13}/>:<Clock size={13}/>}</span><div><b>{c.label}</b><small>{c.detail}</small></div></li>)}</ul>
   <Link href={claim?'/claims':'/claims?new=1'} className={s.outline}>{claim?'Open claim file':'Prepare a claim file'} <ArrowRight size={16}/></Link>
  </section>
 </div>
 <div className={s.dGrid}>
 <section className={`${s.card} ${s.stockCard}`} id="stock">
  <div className={s.cardHead}><h2>Stock list</h2><div className={s.filterChips} role="group" aria-label="Filter the stock list">{PILLS.map(p=><button key={p} type="button" className={s.filterChip} data-state={filter===p?'active':'idle'} onClick={()=>setFilter(p)}>{p}</button>)}</div></div>
 {items.length?<ul className={s.items}>{(all?shown:shown.slice(0,FIRST)).map(item=><li key={item.id} className={s.item}>
  <span className={s.thumb} style={{background:item.colour,color:tileInk(item.colour)}} aria-hidden="true">{item.name.slice(0,1)}</span>
  <span className={s.itemText}><b>{item.name}</b><small>{[packOf(item),priced(item)?`${rupees(item.unitCost)} per pack`:'no supplier cost on file',priced(item)&&item.pricedQty<item.qty?`${item.qty} counted, ${item.pricedQty} priced`:`${item.qty} counted`].filter(Boolean).join(' · ')}</small></span>
  <span className={s.itemEnd}><b>{priced(item)?rupees(item.value):'Unpriced'}</b><StatusBadge state={needsReview(item)?'needs_review':'matched'}/></span>
 </li>)}</ul>:<div className={s.emptyCard}><b>No stock counted yet</b><p>Scan a shelf and ClaimKro builds the register from the photo, then values it at what you paid.</p><Link href="/sweep?fresh=1" className={s.outline}>Scan the first shelf</Link></div>}
 {!all&&shown.length>FIRST&&<button type="button" className={s.outline} style={{marginTop:12}} onClick={()=>setAll(true)}>Show all {shown.length} products</button>}
 {!!shown.length&&<div className={s.row} data-total="register" style={{marginTop:12,padding:'12px 4px'}}><span>{shown.length} {shown.length===1?'product':'products'} · {shown.reduce((n,i)=>n+i.qty,0)} packs counted · total of priced packs</span><b>{rupees(shown.reduce((n,i)=>n+i.value,0))}</b></div>}
 {!!items.length&&!shown.length&&<p className={s.note}>Nothing matches that search.</p>}
 </section>
 <section className={`${s.card} ${s.activity}`}>
   <h2>Recent activity</h2>
   {sweep&&<Link href={sweep.runId?`/sweep?run=${encodeURIComponent(sweep.runId)}`:'/documents'} className={s.actRow}><span className={s.actIcon}><Camera size={17}/></span><span className={s.actText}><b>Stock record</b><small>{sweep.date} · {sweep.photos} photos</small></span><span className={s.badge} data-tone="saved">Saved</span></Link>}
   {claim&&(claim.outcome==='paid'||claim.outcome==='part')&&claim.paid!==null
    ?<Link href="/claims" className={s.actRow}><span className={s.actIcon}><ClipboardList size={17}/></span><span className={s.actText}><b>Claim settled, as you recorded it</b><small>{rupees(claim.paid ?? 0)} paid on {rupees(claim.amount)} claimed</small></span><span className={s.badge} data-tone="saved">Settled</span></Link>
    :claim?<Link href="/claims" className={s.actRow}><span className={s.actIcon}><ClipboardList size={17}/></span><span className={s.actText}><b>{claim.state==='sealed'?'Claim file':'Claim draft'}</b><small>{rupees(claim.amount)}</small></span><span className={s.badge} data-tone={claim.state==='sealed'?'saved':'progress'}>{claim.state==='sealed'?'Sealed':claim.state==='needs_review'?'Needs review':'In progress'}</span></Link>:null}
   {!sweep&&!claim&&<p className={s.note}>Nothing recorded yet. Scan a shelf to start.</p>}
   {sweep&&<div className={s.actSum}><div><span>Lines on the record</span><b>{sweep.lines}</b></div><div><span>Products needing review</span><b>{items.filter(needsReview).length}</b></div><div data-total="1"><span>Register at cost</span><b>{rupees(sweep.register)}</b></div></div>}
   <div className={s.moneyMini}><div><small>Paid to suppliers</small><b>{rupees(money.paid)}</b></div><div><small>Paytm settlements</small><b>{rupees(money.in)}</b></div></div>
 </section>
 </div>
</>;
}
