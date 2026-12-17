import { redirect } from 'next/navigation';
import { productAccess, ProductError } from '@/lib/product/access';
import { dateLong,loadMoneyTrail,trendLabels } from '@/lib/product/money-trail';
import { WorkspaceShell } from '@/components/product/shell';
import { ProductDashboard } from '@/components/product/dashboard';
import { BY_CODE } from '@/lib/domain/catalog';
export const dynamic='force-dynamic';
export const metadata={title:'Dashboard · ClaimKro'};
export default async function Dashboard(){
 try{
   const access=await productAccess();const {db,shop,sample}=access;
   const [rows,policy,claim,money]=await Promise.all([
     db.scan.findMany({where:{merchantId:shop.id,valuation:{isNot:null}},take:12,orderBy:[{capturedAt:'desc'},{id:'desc'}],select:{id:true,runId:true,capturedAt:true,photos:true,valuation:{select:{registerValue:true,statedCover:true}},_count:{select:{lines:true}}}}),
     db.policy.findFirst({where:{merchantId:shop.id},orderBy:{createdAt:'desc'},select:{insurer:true,policyNo:true,sumInsured:true,endsOn:true}}),
     db.productClaim.findFirst({where:{merchantId:shop.id},orderBy:{createdAt:'desc'},select:{id:true,estimatePaise:true,coverCeiling:true,state:true,outcome:true,outcomePaise:true}}),
     loadMoneyTrail(access,12),
   ]);
   const last=rows[0];
   const saved=last?await db.productSweep.findUnique({where:{scanId:last.id},select:{id:true,status:true}}):null;
   // The stock list under the tabs: what the last sweep counted, with the packet's
   // own colour from the catalogue so the row has a thumbnail that is not a photo.
   const stockRows=last?await db.stockLine.findMany({where:{scanId:last.id},orderBy:[{qty:'desc'},{id:'asc'}],take:40,select:{id:true,skuCode:true,qty:true,unitCost:true,held:true}}):[];
   const items=stockRows.map(row=>{const sku=BY_CODE[row.skuCode];return {id:row.id,code:row.skuCode,name:sku?.name??row.skuCode,pack:sku?.pack??'',colour:sku?.labelRgb??'var(--ck-border)',qty:row.qty,unitCost:row.unitCost,held:row.held};});
   const sweep=last?.valuation?{id:last.id,runId:saved?.id??null,reference:saved?.status==='reference',date:dateLong(last.capturedAt),at:last.capturedAt.toISOString(),register:last.valuation.registerValue,photos:last.photos,lines:last._count.lines,cover:last.valuation.statedCover||null}:null;
   // Two sweeps can land on the same day, and a bare "16 Dec" twice on the axis
   // reads as a mistake. trendLabels keeps every point's label distinct.
   const points=rows.reverse().flatMap(r=>r.valuation?[{at:r.capturedAt,register:r.valuation.registerValue,cover:r.valuation.statedCover||null}]:[]);
   const labels=trendLabels(points.map(point=>point.at));
   const trend=points.map((point,index)=>({date:labels[index],register:point.register,cover:point.cover}));
   const cumulative=(kind:'out'|'in')=>{let subtotal=0;return [...money.rows].reverse().filter(r=>r.kind===kind).map(r=>(subtotal+=kind==='out'?-r.amount:r.amount));};
   return <WorkspaceShell bare active="/app" title={shop.name} label={sample?'Sample workspace':'Shop dashboard'} detail={sample?'Sample supplier and settlement records. Your sweeps and claim files here are private tests.':shop.city}>
    <ProductDashboard shopName={shop.name} items={items} sweep={sweep} trend={trend} policy={policy?{insurer:policy.insurer,number:policy.policyNo,cover:policy.sumInsured,end:dateLong(policy.endsOn)}:null} claim={claim?{id:claim.id,amount:claim.estimatePaise,ceiling:claim.coverCeiling,state:claim.state,outcome:claim.outcome,paid:claim.outcomePaise}:null} money={{paid:money.paid,in:money.in,payments:money.payments,settlements:money.settlements,paidHistory:cumulative('out'),settledHistory:cumulative('in')}}/>
   </WorkspaceShell>;
 }catch(error){if(error instanceof ProductError){if(error.status===401)redirect('/signin');if(error.status===409)redirect('/start/merchant');}throw error;}
}
