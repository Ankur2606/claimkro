import { Mark } from '@/components/mark';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { readAnySession } from '@/lib/auth/session';
import { AuthPanel } from '@/components/auth/auth-panel';
import { googleConfigured } from '@/lib/auth/google';
import s from '@/components/product/product.module.css';
import { productAccess, ProductError } from '@/lib/product/access';
import { dateLong,loadMoneyTrail,trendLabels } from '@/lib/product/money-trail';
import { WorkspaceShell } from '@/components/product/shell';
import { ProductDashboard } from '@/components/product/dashboard';
import { SigninAside } from '@/components/product/signin-aside';
import { BY_CODE } from '@/lib/domain/catalog';
import { FIVE_BAY } from '@/lib/product/five-bay-reference';
export const dynamic='force-dynamic';
export const metadata={title:'Dashboard · ClaimKro'};
export default async function Dashboard(){
 // A visitor with no session gets the door itself, drawn in place. A redirect
 // from here cannot work: this route streams a loading shell first, so the
 // headers are already sent by the time the page runs, and the redirect used to
 // land as the not-found page instead of the way in.
 if(!readAnySession(cookies()))return <div className={`${s.shell} ${s.workspace}`}>
  <header className={s.header}><Link href="/" className={s.brand}><Mark size={26}/>ClaimKro</Link><Link href="/walkthrough" className={s.outline}>Walkthrough</Link></header>
  <main className={`${s.content} ${s.v3SignWrap}`}><SigninAside/><section className={`${s.card} ${s.signinPanel}`}><AuthPanel next="/app" google={googleConfigured()}/></section></main>
 </div>;
 try{
   const access=await productAccess();const {db,shop,sample}=access;
   // Three at a time, which is what the pooler's per-instance limit allows. The
   // money trail runs after them rather than alongside, because it used to fan out
   // five more queries into the same three connections and a cold start answered
   // the first screen of the app with a server error.
   const [rows,policy,claim]=await Promise.all([
     db.scan.findMany({where:{merchantId:shop.id,valuation:{isNot:null}},take:12,orderBy:[{capturedAt:'desc'},{id:'desc'}],select:{id:true,runId:true,capturedAt:true,photos:true,valuation:{select:{registerValue:true,statedCover:true}},_count:{select:{lines:true}}}}),
     db.policy.findFirst({where:{merchantId:shop.id},orderBy:{createdAt:'desc'},select:{insurer:true,policyNo:true,sumInsured:true,endsOn:true}}),
     db.productClaim.findFirst({where:{merchantId:shop.id},orderBy:{createdAt:'desc'},select:{id:true,estimatePaise:true,coverCeiling:true,state:true,outcome:true,outcomePaise:true}}),
   ]);
   // A pool timeout on a cold start is worth one more try rather than a server
   // error on the first screen the app shows.
   const money=await loadMoneyTrail(access,12).catch(async()=>{await new Promise(r=>setTimeout(r,400));return loadMoneyTrail(access,12);});
   const last=rows[0];
   // Only whether a photo exists and its fingerprint: the image itself is served by /api/account/photo.
   const face=await db.merchant.findFirst({where:{id:shop.id,selfieImage:{not:null}},select:{selfieHash:true}});
   const avatar=face?`/api/account/photo?v=${(face.selfieHash??'1').slice(0,12)}`:null;
   const saved=last?await db.productSweep.findUnique({where:{scanId:last.id},select:{id:true,status:true,frames:{select:{id:true},orderBy:{createdAt:'asc'},take:1}}}):null;
   // The stock list under the tabs: what the last sweep counted, with the packet's
   // own colour from the catalogue so the row has a thumbnail that is not a photo.
   const stockRows=last?await db.stockLine.findMany({where:{scanId:last.id},orderBy:[{qty:'desc'},{id:'asc'}],take:400,select:{id:true,skuCode:true,qty:true,unitCost:true,held:true}}):[];
   // A sweep stores one line per product per bay, so the same packet seen on two
   // shelves came back as two rows. The home list is one row per product, with
   // the counts added together, like the claim register.
   const merged=new Map<string,{id:string;skuCode:string;qty:number;pricedQty:number;value:number;held:boolean}>();
   for(const row of stockRows){
     const priced=row.unitCost>0&&!row.held;
     const seen=merged.get(row.skuCode)??{id:row.id,skuCode:row.skuCode,qty:0,pricedQty:0,value:0,held:false};
     seen.qty+=row.qty;seen.held=seen.held||row.held;
     if(priced){seen.pricedQty+=row.qty;seen.value+=row.qty*row.unitCost;}
     merged.set(row.skuCode,seen);
   }
   const items=[...merged.values()].sort((a,b)=>b.qty-a.qty||a.skuCode.localeCompare(b.skuCode)).map(row=>{const sku=BY_CODE[row.skuCode];return {id:row.id,code:row.skuCode,name:sku?.name??row.skuCode,pack:sku?.pack??'',colour:sku?.labelRgb??'var(--ck-border)',qty:row.qty,pricedQty:row.pricedQty,value:row.value,unitCost:row.pricedQty?Math.round(row.value/row.pricedQty):0,held:row.held};});
   const sweep=last?.valuation?{id:last.id,runId:saved?.id??null,reference:saved?.status==='reference',date:dateLong(last.capturedAt),at:last.capturedAt.toISOString(),register:last.valuation.registerValue,photos:last.photos,lines:last._count.lines,cover:last.valuation.statedCover||null,photo:saved?.frames[0]?`/api/product/sweeps/${saved.id}/frames/${saved.frames[0].id}`:sample?FIVE_BAY.captures[0]?.src??null:null}:null;
   // Two sweeps can land on the same day, and a bare "16 Dec" twice on the axis
   // reads as a mistake. trendLabels keeps every point's label distinct.
   const points=rows.reverse().flatMap(r=>r.valuation?[{at:r.capturedAt,register:r.valuation.registerValue,cover:r.valuation.statedCover||null}]:[]);
   const labels=trendLabels(points.map(point=>point.at));
   const trend=points.map((point,index)=>({date:labels[index],register:point.register,cover:point.cover}));
   const cumulative=(kind:'out'|'in')=>{let subtotal=0;return [...money.rows].reverse().filter(r=>r.kind===kind).map(r=>(subtotal+=kind==='out'?-r.amount:r.amount));};
   return <WorkspaceShell bare active="/app" title={shop.name} label={sample?'Sample workspace':'Shop dashboard'} detail={sample?'Sample supplier and settlement records. Your sweeps and claim files here are private tests.':shop.city}>
    <ProductDashboard shopName={shop.name} avatar={avatar} items={items} sweep={sweep} trend={trend} policy={policy?{insurer:policy.insurer,number:policy.policyNo,cover:policy.sumInsured,end:dateLong(policy.endsOn)}:null} claim={claim?{id:claim.id,amount:claim.estimatePaise,ceiling:claim.coverCeiling,state:claim.state,outcome:claim.outcome,paid:claim.outcomePaise}:null} money={{paid:money.paid,in:money.in,payments:money.paymentCount,settlements:money.settlementCount,paidHistory:cumulative('out'),settledHistory:cumulative('in')}}/>
   </WorkspaceShell>;
 }catch(error){if(error instanceof ProductError){if(error.status===401)redirect('/signin');if(error.status===409)redirect('/start/merchant');}throw error;}
}
