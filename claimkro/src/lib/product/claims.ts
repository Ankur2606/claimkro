import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { BY_CODE } from '@/lib/domain/catalog';
import { ProductError,type Access } from './access';
import { parseEncodedFrame } from './encoded-frame';
import type { ClaimSource, ProductCheck, ProductClaimView } from './types';

export const LOSS_TYPES=['Fire','Flood','Other'] as const;
const isLossType=(x:unknown):x is typeof LOSS_TYPES[number]=>typeof x==='string'&&(LOSS_TYPES as readonly string[]).includes(x);
const MAX_PAISA=2_000_000_000;
const claimSelect={id:true,state:true,lossType:true,lossDate:true,estimatePaise:true,coverCeiling:true,createdAt:true,sealedAt:true,digest:true,checks:true,lines:true,summary:true,photos:{orderBy:{id:'asc' as const},select:{id:true,name:true,sha256:true}}} satisfies Prisma.ProductClaimSelect;
type Stored=Prisma.ProductClaimGetPayload<{select:typeof claimSelect}>;
const view=(r:Stored):ProductClaimView=>({...r,state:r.state as ProductClaimView['state'],createdAt:r.createdAt.toISOString(),sealedAt:r.sealedAt?.toISOString()??null,checks:r.checks as ProductClaimView['checks'],lines:r.lines as ProductClaimView['lines'],summary:r.summary as ProductClaimView['summary'],photos:r.photos.map(p=>({...p,imageUrl:`/api/product/claims/${r.id}/photos/${p.id}`}))});

const localDay=(d:Date)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
const normalDay=(day:unknown):day is string=>{
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
 const d=new Date(`${day}T00:00:00.000Z`);return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===day;
};

export async function claimSource({db,shop}:Access,scanId?:string):Promise<ClaimSource|null>{
 const row=await db.scan.findFirst({where:{id:scanId,merchantId:shop.id,valuation:{isNot:null},status:'captured'},orderBy:{capturedAt:'desc'},select:{id:true,capturedAt:true,valuation:{select:{registerValue:true,statedCover:true}},lines:{where:{held:false,unitCost:{gt:0},qty:{gt:0}},select:{skuCode:true,qty:true,unitCost:true}}}});
 if(!row?.valuation)return null;
 const grouped=new Map<string,{qty:number;value:number}>();
 for(const l of row.lines){const prior=grouped.get(l.skuCode)??{qty:0,value:0};grouped.set(l.skuCode,{qty:prior.qty+l.qty,value:prior.value+l.qty*l.unitCost});}
 return {id:row.id,date:localDay(row.capturedAt),registerPaise:row.valuation.registerValue,coverPaise:row.valuation.statedCover||null,lines:[...grouped].map(([skuCode,x])=>({skuCode,name:BY_CODE[skuCode]?.name??skuCode,qty:x.qty,stockValuePaise:x.value,unitCostPaise:Math.round(x.value/x.qty)})).sort((a,b)=>a.name.localeCompare(b.name))};
}

export async function latestClaim({db,shop}:Access){
 const c=await db.productClaim.findFirst({where:{merchantId:shop.id},orderBy:{createdAt:'desc'},select:claimSelect});
 return c?view(c):null;
}
export async function claimFile({db,shop}:Access,id:string){
 const c=await db.productClaim.findFirst({where:{id,merchantId:shop.id},select:claimSelect});
 if(!c)throw new ProductError('This claim file is not in your workspace.',404);
 return view(c);
}

export async function createClaim(access:Access,payload:Record<string,unknown>){
 const {db,shop,sample}=access;
 const lossType=payload.lossType,lossDate=payload.lossDate;
 const clientKey=typeof payload.clientKey==='string'&&/^[a-f0-9-]{36}$/.test(payload.clientKey)?payload.clientKey:null;
 if(!clientKey||!isLossType(lossType)||!normalDay(lossDate)||lossDate>localDay(new Date()))throw new ProductError('Choose a loss type and enter a date on or before today.',400);
 const previous=await db.productClaim.findUnique({where:{merchantId_clientKey:{merchantId:shop.id,clientKey}},select:claimSelect});
 if(previous)return view(previous);
 const scanId=typeof payload.scanId==='string'?payload.scanId:'';
 if(!scanId)throw new ProductError('Open a saved register first.',400);
 const source=await claimSource(access,scanId);
 if(!source)throw new ProductError('That saved register is not in your workspace.',404);
 if(lossDate<source.date)throw new ProductError('Choose a loss date on or after the sweep date.',400);
 if(!Array.isArray(payload.photos)||payload.photos.length<1||payload.photos.length>2)throw new ProductError('Attach one or two photographs of the damage.',400);
 const photos=payload.photos.map((x,i)=>({...parseEncodedFrame(x),name:`Loss photo ${i+1}`}));
 const wanted=payload.damaged;
 if(!Array.isArray(wanted)||wanted.length<1||wanted.length>250)throw new ProductError('Enter damaged quantities for the products involved.',400);
 const registerLines=new Map(source.lines.map(l=>[l.skuCode,l]));
 const used=new Set<string>();
 const lines:ProductClaimView['lines']=wanted.map((input:unknown)=>{
   const l=input as {skuCode?:unknown;qty?:unknown}|null;
   const skuCode=typeof l?.skuCode==='string'?l.skuCode:'';
   const src=registerLines.get(skuCode),qty=l?.qty;
   if(!src||used.has(skuCode)||typeof qty!=='number'||!Number.isInteger(qty)||qty<1||qty>10000)throw new ProductError('Use a whole quantity for each listed product, one row per product.',400);
   used.add(skuCode);
   return {skuCode,qty,name:src.name,unitCostPaise:src.unitCostPaise,amountPaise:Math.round(src.stockValuePaise*qty/src.qty)};
 });
 const estimatePaise=lines.reduce((n,l)=>n+l.amountPaise,0);
 if(estimatePaise<=0||estimatePaise>MAX_PAISA)throw new ProductError('The damaged stock cost is outside the range we can record.',400);
 const [scan,policy,recent]=await Promise.all([
   db.scan.findFirst({where:{id:scanId,merchantId:shop.id},select:{capturedAt:true,photoHashes:true}}),
   db.policy.findFirst({where:{merchantId:shop.id,startsOn:{lte:new Date(`${lossDate}T00:00:00.000Z`)},endsOn:{gte:new Date(`${lossDate}T00:00:00.000Z`)}},orderBy:{createdAt:'desc'},select:{sumInsured:true,policyNo:true}}),
   db.productClaim.count({where:{merchantId:shop.id,createdAt:{gte:new Date(Date.now()-86400000)}}}),
 ]);
 if(!scan)throw new ProductError('The register is no longer available.',409);
 if(recent>=12)throw new ProductError('You have reached the daily limit for creating claim files.',429);
 const lossEnd=new Date(`${lossDate}T23:59:59.999+05:30`);
 const [purchases,history]=await Promise.all([
   db.purchaseLine.findMany({where:{skuCode:{in:[...used]},payment:{merchantId:shop.id,paidAt:{gt:scan.capturedAt,lte:lossEnd}}},select:{skuCode:true,qty:true}}),
   db.scan.findMany({where:{merchantId:shop.id,capturedAt:{lte:lossEnd},photoHashes:{hasSome:photos.map(p=>p.sha256)}},select:{photoHashes:true}}),
 ]);
 const known=new Set(history.flatMap(h=>h.photoHashes));
 const reused=photos.filter(p=>known.has(p.sha256));
 const duplicate=new Set(photos.map(p=>p.sha256)).size<photos.length;
 const bought=new Map<string,number>();for(const p of purchases)bought.set(p.skuCode,(bought.get(p.skuCode)??0)+p.qty*(sample?1:(BY_CODE[p.skuCode]?.unitsPerCarton??1)));
 const excess=lines.filter(l=>l.qty>(registerLines.get(l.skuCode)?.qty??0)+(bought.get(l.skuCode)??0));
 const coverCeiling=policy?Math.min(estimatePaise,policy.sumInsured):null;
 const checks:ProductCheck[]=[
  {label:'Recorded quantities',outcome:excess.length?'review':'pass',detail:excess.length?excess.map(l=>`${l.name}: ${l.qty} claimed, ${registerLines.get(l.skuCode)?.qty??0} counted and ${bought.get(l.skuCode)??0} documented since.`).join(' '):'The requested quantities are supported by the saved register and subsequent imported purchase lines.'},
  {label:'Photograph fingerprints',outcome:reused.length||duplicate?'review':'pass',detail:reused.length?`${reused.length} loss photo${reused.length===1?' matches':'s match'} a stored shelf frame exactly.`:duplicate?'The same loss image is attached twice.':'No exact file match among these photos or against stored shelf frames. This does not verify when the loss occurred.'},
  {label:'Damage at supplier cost',outcome:estimatePaise>source.registerPaise?'review':'pass',detail:estimatePaise>source.registerPaise?'The damage estimate exceeds the stock value on the selected sweep. Review it before exporting.':'The estimate is within the selected register. It uses stored supplier unit costs, not prices submitted in the claim.'},
  {label:'Policy on date of loss',outcome:policy?'pass':'review',detail:policy?'A policy entered in this workspace covers the loss date in its recorded term. This is not insurer verification.':'No policy in this workspace covers the recorded date. No cover limit was calculated.'},
  {label:'Insurer decision',outcome:'not-checked',detail:'This app does not check exclusions, deductibles, policy wording or payout eligibility, and sends nothing to an insurer.'},
 ];
 const state=checks.some(c=>c.outcome==='review')?'needs_review':'draft';
 const summary={scanId,registerPaise:source.registerPaise,coverPaise:policy?.sumInsured??null,policyNo:policy?.policyNo??null};
 try{
   const created=await db.productClaim.create({data:{merchantId:shop.id,scanId,clientKey,state,lossType,lossDate,estimatePaise,coverCeiling,summary,checks,lines,photos:{create:photos.map(p=>({name:p.name,sha256:p.sha256,image:p.image}))}},select:claimSelect});
   return view(created);
 }catch(error){
   if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2002'){
     const retry=await db.productClaim.findUnique({where:{merchantId_clientKey:{merchantId:shop.id,clientKey}},select:claimSelect});
     if(retry)return view(retry);
   }
   throw error;
 }
}

export async function sealClaim(access:Access,id:string){
 const claim=await claimFile(access,id);
 if(claim.state==='sealed')return claim;
 if(claim.state!=='draft')throw new ProductError('This file needs review. You can download it as a draft but not seal it.',409);
 const digest=createHash('sha256').update(JSON.stringify({lossDate:claim.lossDate,lossType:claim.lossType,lines:claim.lines,summary:claim.summary,checks:claim.checks,photos:claim.photos.map(p=>({name:p.name,sha256:p.sha256}))})).digest('hex');
 await access.db.productClaim.updateMany({where:{id,merchantId:access.shop.id,state:'draft'},data:{state:'sealed',sealedAt:new Date(),digest}});
 return claimFile(access,id);
}
