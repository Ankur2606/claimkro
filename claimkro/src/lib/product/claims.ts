import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { BY_CODE } from '@/lib/domain/catalog';
import { ProductError,type Access } from './access';
import { parseEncodedFrame } from './encoded-frame';
import { buildClaimLocation, locationChecks, measure, parseFix, type ClaimLocation, type MeasuredFrame, type ShopPoint } from './location';
import { LOSS_COUNTING, photoDamagedFor, readLossPhoto, type LossVision } from './loss-vision';
import type { ClaimSource, ProductCheck, ProductClaimView } from './types';

export const LOSS_TYPES=['Fire','Flood','Other'] as const;
const isLossType=(x:unknown):x is typeof LOSS_TYPES[number]=>typeof x==='string'&&(LOSS_TYPES as readonly string[]).includes(x);
const MAX_PAISA=2_000_000_000;
const claimSelect={id:true,state:true,lossType:true,lossDate:true,estimatePaise:true,coverCeiling:true,createdAt:true,sealedAt:true,digest:true,checks:true,lines:true,summary:true,location:true,outcome:true,outcomePaise:true,outcomeAt:true,outcomeNote:true,outcomeRecordedAt:true,photos:{orderBy:{id:'asc' as const},select:{id:true,name:true,sha256:true,measured:true,distanceToShopM:true,accuracyM:true,permissionState:true}}} satisfies Prisma.ProductClaimSelect;
type Stored=Prisma.ProductClaimGetPayload<{select:typeof claimSelect}>;
const view=(r:Stored):ProductClaimView=>({...r,state:r.state as ProductClaimView['state'],createdAt:r.createdAt.toISOString(),sealedAt:r.sealedAt?.toISOString()??null,outcome:(r.outcome as ProductClaimView['outcome'])??null,outcomePaise:r.outcomePaise??null,outcomeAt:r.outcomeAt?.toISOString()??null,outcomeNote:r.outcomeNote??null,outcomeRecordedAt:r.outcomeRecordedAt?.toISOString()??null,checks:r.checks as ProductClaimView['checks'],lines:r.lines as ProductClaimView['lines'],summary:r.summary as ProductClaimView['summary'],location:(r.location as ClaimLocation|null)??null,photos:r.photos.map(p=>({...p,imageUrl:`/api/product/claims/${r.id}/photos/${p.id}`}))});

const localDay=(d:Date)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
const normalDay=(day:unknown):day is string=>{
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
 const d=new Date(`${day}T00:00:00.000Z`);return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===day;
};

/**
 * The saved register, in one round trip.
 *
 * Prisma takes a nested select one relation at a time: the scan, then its
 * valuation, then its lines, which is three round trips to a database that is a
 * long way from the function. This is one join that returns the same rows.
 */
export async function claimSource({db,shop}:Access,scanId?:string):Promise<ClaimSource|null>{
 const rows=await db.$queryRaw<{scanId:string;capturedAt:Date;registerValue:number;statedCover:number|null;skuCode:string|null;qty:number|null;unitCost:number|null}[]>`
  WITH picked AS (
    SELECT s."id", s."capturedAt"
    FROM "Scan" s
    JOIN "Valuation" v ON v."scanId" = s."id"
    WHERE s."merchantId" = ${shop.id} AND s."status" = 'captured'
      AND (${scanId??''} = '' OR s."id" = ${scanId??''})
    ORDER BY s."capturedAt" DESC
    LIMIT 1
  )
  SELECT p."id" AS "scanId", p."capturedAt" AS "capturedAt", v."registerValue" AS "registerValue", v."statedCover" AS "statedCover",
         l."skuCode" AS "skuCode", l."qty" AS "qty", l."unitCost" AS "unitCost"
  FROM picked p
  JOIN "Valuation" v ON v."scanId" = p."id"
  LEFT JOIN "StockLine" l ON l."scanId" = p."id" AND l."held" = false AND l."unitCost" > 0 AND l."qty" > 0
  ORDER BY l."id"`;
 if(!rows.length)return null;
 const head=rows[0];
 const grouped=new Map<string,{qty:number;value:number}>();
 for(const l of rows){
  if(!l.skuCode||l.qty===null||l.unitCost===null)continue;
  const prior=grouped.get(l.skuCode)??{qty:0,value:0};
  grouped.set(l.skuCode,{qty:prior.qty+l.qty,value:prior.value+l.qty*l.unitCost});
 }
 return {id:head.scanId,date:localDay(head.capturedAt),registerPaise:head.registerValue,coverPaise:head.statedCover||null,lines:[...grouped].map(([skuCode,x])=>({skuCode,name:BY_CODE[skuCode]?.name??skuCode,qty:x.qty,stockValuePaise:x.value,unitCostPaise:Math.round(x.value/x.qty)})).sort((a,b)=>a.name.localeCompare(b.name))};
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
 // The loss photo is taken live, and its fix travels with it. A photo without a
 // fix is still a photo: it is recorded, and its row reads not measured.
 const photos=payload.photos.map((x,i)=>({...parseEncodedFrame(x),name:`Loss photo ${i+1}`}));
 const lossFix=parseFix(payload.fix);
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
   return {skuCode,qty,name:src.name,unitCostPaise:src.unitCostPaise,amountPaise:0};
 });
 // The photo is read once, here, while the rest of the claim is being assembled.
 // It answers one question and cannot block: every failure comes back as
 // cannot_tell, which caps nothing and is reported as not measured.
 // With counting off the reader never sees the claimed items, so it has
 // nothing to count and nothing it returns can lower a line.
 const counting=LOSS_COUNTING;
 const visionPromise=readLossPhoto(photos[0].image,'image/png',{lossType:lossType as string,claimed:counting?lines.map(l=>({name:l.name,qty:l.qty})):[],counting});
 const [scan,policy,recent,point,sweepFrames]=await Promise.all([
   db.scan.findFirst({where:{id:scanId,merchantId:shop.id},select:{capturedAt:true,photoHashes:true}}),
   db.policy.findFirst({where:{merchantId:shop.id,startsOn:{lte:new Date(`${lossDate}T00:00:00.000Z`)},endsOn:{gte:new Date(`${lossDate}T00:00:00.000Z`)}},orderBy:{createdAt:'desc'},select:{sumInsured:true,policyNo:true}}),
   db.productClaim.count({where:{merchantId:shop.id,createdAt:{gte:new Date(Date.now()-86400000)}}}),
   db.merchant.findUnique({where:{id:shop.id},select:{enrolledLat:true,enrolledLon:true,radiusM:true,pointVersion:true,verificationMethod:true,addressLabel:true,declaredAddress:true}}),
   db.productFrame.findMany({where:{sweep:{scanId}},orderBy:{createdAt:'asc'},select:{measured:true,insideRadius:true,distanceToShopM:true,accuracyM:true,permissionState:true,fixAgeMs:true,lat:true,createdAt:true}}),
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
 // A claim never prices more packs than the record supports: what the sweep
 // counted plus what was documented as bought since. Anything above that is kept
 // on the line as claimed, flagged for review, and left out of the estimate and
 // the upper limit, so the file cannot pay out on stock nobody recorded.
 const supported=(skuCode:string)=>(registerLines.get(skuCode)?.qty??0)+(bought.get(skuCode)??0);
 const excess=lines.filter(l=>l.qty>supported(l.skuCode));
 const vision:LossVision=await visionPromise;
 // The cap is the smallest of three numbers: what he claimed, what the register
 // supports, and what the photograph shows damaged. A photo that could not be
 // read is not a zero, so it drops out of the minimum entirely.
 const capLines=(usePhoto:boolean)=>{
   for(const l of lines){
     const src=registerLines.get(l.skuCode)!;
     const claimedQty=l.claimedQty??l.qty;
     const seen=vision.verdict==='cannot_tell'?null:photoDamagedFor(l,vision);
     // A line the photo did not actually count is not capped by it. The reader is
     // looking at a shelf, not at a stock list: it can see damage without being
     // able to say which atta is which, and a zero it is not sure about must never
     // price the line at zero. It counts when it saw one or more damaged, or when
     // it is sure it saw none.
     const photoCap=counting&&seen&&seen.matched&&(seen.damaged>0||seen.confidence>=0.5)?seen.damaged:null;
     const allowed=Math.min(claimedQty,supported(l.skuCode),usePhoto&&photoCap!==null?photoCap:Number.MAX_SAFE_INTEGER);
     if(allowed<claimedQty){l.claimedQty=claimedQty;l.qty=allowed;}else{l.qty=allowed;}
     l.amountPaise=Math.round(src.stockValuePaise*l.qty/src.qty);
   }
   return lines.reduce((n,l)=>n+l.amountPaise,0);
 };
 // The register's cap first, so the photo can be compared against a number that
 // stands on its own. Then the photo caps, unless capping with it would price the
 // whole claim at zero: a claim that shows no damage is flagged for review, not
 // silently emptied, because the owner still needs a file he can look at.
 const registerTotal=capLines(false);
 let photoZeroed=false;
 // With counting off the photograph never enters the arithmetic: the upper
 // limit is what the register supports, as it was before this check existed.
 let estimatePaise=counting?capLines(true):registerTotal;
 if(counting&&estimatePaise<=0&&registerTotal>0){
   photoZeroed=true;
   estimatePaise=capLines(false);
 }

 if(estimatePaise<=0||estimatePaise>MAX_PAISA)throw new ProductError('The damaged stock cost is outside the range we can record.',400);
 const coverCeiling=policy?Math.min(estimatePaise,policy.sumInsured):null;
 const shopPoint:ShopPoint|null=point&&point.enrolledLat!==null&&point.enrolledLon!==null?{lat:point.enrolledLat,lon:point.enrolledLon,radiusM:point.radiusM,pointVersion:point.pointVersion,verificationMethod:point.verificationMethod as ShopPoint['verificationMethod'],label:point.addressLabel,declaredAddress:point.declaredAddress}:null;
 // The sweep's own frames carry what was frozen at capture; nothing is
 // recomputed against today's radius. The loss photo is measured now.
 const measuredFrames:MeasuredFrame[]=sweepFrames.map(f=>({measured:Boolean(f.measured),insideRadius:f.insideRadius,distanceToShopM:f.distanceToShopM,accuracyM:f.accuracyM,reason:f.measured?'ok':f.permissionState==='denied'?'permission-denied':(f.permissionState==='approximate'||(f.accuracyM??0)>100)?'approximate':(f.fixAgeMs??0)>60_000?'stale':f.lat===null?'no-fix':'no-shop-point',permissionState:(f.permissionState??'unavailable') as MeasuredFrame['permissionState'],createdAt:f.createdAt}));
 const lossMeasures=photos.map(()=>measure(lossFix,shopPoint));
 const lossMeasured=lossMeasures.find(m=>m.measured)??lossMeasures[0]??null;
 const location=buildClaimLocation(measuredFrames,lossMeasured?{measured:lossMeasured.measured,insideRadius:lossMeasured.insideRadius,distanceToShopM:lossMeasured.distanceToShopM,accuracyM:lossMeasured.accuracyM,reason:lossMeasured.reason,permissionState:lossMeasured.permissionState,createdAt:new Date()}:null,shopPoint);
 const checks:ProductCheck[]=[
  {label:'Recorded quantities',outcome:excess.length?'review':'pass',detail:excess.length?excess.map(l=>`${l.name}: ${l.claimedQty} claimed, ${registerLines.get(l.skuCode)?.qty??0} counted and ${bought.get(l.skuCode)??0} documented since. Only ${l.qty} ${l.qty===1?'is':'are'} priced; the other ${(l.claimedQty??l.qty)-l.qty} ${(l.claimedQty??l.qty)-l.qty===1?'is':'are'} left out of the estimate and the upper limit.`).join(' '):'The requested quantities are supported by the saved register and subsequent imported purchase lines.'},
  {label:'Photograph fingerprints',outcome:reused.length||duplicate?'review':'pass',detail:reused.length?`${reused.length} loss photo${reused.length===1?' matches':'s match'} a stored shelf frame exactly.`:duplicate?'The same loss image is attached twice.':'No exact file match among these photos or against stored shelf frames. This does not verify when the loss occurred.'},
  (()=>{
   // Only the items the reader actually counted get named. A list of "not
   // identified" repeated down the row reads as a broken screen, and it says
   // nothing the one sentence below does not say better.
   const counted=counting?lines
    .map(l=>({line:l,seen:vision.verdict==='cannot_tell'?null:photoDamagedFor(l,vision)}))
    .filter(x=>x.seen&&x.seen.matched&&(x.seen.damaged>0||x.seen.confidence>=0.5)):[];
   const list=counted.map(x=>`${x.line.name} ${x.seen!.damaged} of ${x.line.claimedQty??x.line.qty}`).join(', ');
   const short=counted.filter(x=>x.seen!.damaged<(x.line.claimedQty??x.line.qty));
   const outcome=vision.verdict==='cannot_tell'?'not-measured':vision.verdict==='no'?'review':short.length?'review':'pass';
   const closing=`The reader's words: ${vision.reason}`;
   const detail=vision.verdict==='cannot_tell'
    ?`The photo was not measured, so it neither supports nor limits this claim. ${closing}`
    :vision.verdict==='no'
    ?(counted.length
      ?`The photo shows no damage consistent with the declared loss type: it counted ${list}, so nothing in it supports the claim. ${closing}`
      :`The photo shows no damage consistent with the declared loss type, so nothing in it supports the claim. ${closing}`)
    :photoZeroed
    ?`The photo would have priced every line at zero, so the estimate is left at what the register supports and the claim is flagged for review. ${closing}`
    :!counting
   ?`The photo shows damage consistent with the declared loss type. It does not change any quantity or amount in this file. ${closing}`
   :counted.length===0
    ?`The photo shows damage consistent with the declared loss type, but the reader could not match the claimed items to what it saw, so no line was lowered. ${closing}`
    :short.length
    ?`The photo shows fewer damaged than claimed, so only what it counted is priced: ${list}. ${closing}`
    :`The photo counts ${list}, which covers the claimed lines. ${closing}`;
   return {label:'Loss shown in the photo',outcome,detail};
  })(),
  {label:'Damage at supplier cost',outcome:estimatePaise>source.registerPaise?'review':'pass',detail:estimatePaise>source.registerPaise?'The damage estimate exceeds the stock value on the selected sweep. Review it before exporting.':'The estimate is within the selected register. It uses stored supplier unit costs, not prices submitted in the claim.'},
  {label:'Policy on date of loss',outcome:policy?'pass':'review',detail:policy?'A policy entered in this workspace covers the loss date in its recorded term. This is not insurer verification.':'No policy in this workspace covers the recorded date. No cover limit was calculated.'},
  ...locationChecks(location),
  {label:'Insurer decision',outcome:'not-checked',detail:'This app does not check exclusions, deductibles, policy wording or payout eligibility, and sends nothing to an insurer.'},
 ];
 const state=checks.some(c=>c.outcome==='review')?'needs_review':'draft';
 const summary={scanId,registerPaise:source.registerPaise,coverPaise:policy?.sumInsured??null,policyNo:policy?.policyNo??null,lossVision:vision};
 const photoRows=photos.map((p,i)=>({name:p.name,sha256:p.sha256,image:p.image,lat:lossMeasures[i]?.lat??null,lon:lossMeasures[i]?.lon??null,accuracyM:lossMeasures[i]?.accuracyM??null,fixAgeMs:lossMeasures[i]?.fixAgeMs??null,permissionState:lossMeasures[i]?.permissionState??null,measured:lossMeasures[i]?.measured??false,distanceToShopM:lossMeasures[i]?.distanceToShopM??null}));
 try{
   // Three round trips, not six. The row and its photos used to go in as one
   // nested create and be read straight back, which cost a transaction, two
   // inserts and two selects; the only thing that read-back added was the photo
   // ids, so those are read once, in their own order, instead of twice.
   const created=await db.productClaim.create({data:{merchantId:shop.id,scanId,clientKey,state,lossType,lossDate,estimatePaise,coverCeiling,summary,checks,lines,location:location as unknown as Prisma.InputJsonValue},select:{id:true,createdAt:true}});
   await db.productClaimPhoto.createMany({data:photoRows.map(p=>({...p,claimId:created.id}))});
   const stored=await db.productClaimPhoto.findMany({where:{claimId:created.id},orderBy:{id:'asc'},select:{id:true,name:true,sha256:true,measured:true,distanceToShopM:true,accuracyM:true,permissionState:true}});
   return view({id:created.id,state:state as Stored['state'],lossType:lossType as Stored['lossType'],lossDate,estimatePaise,coverCeiling,createdAt:created.createdAt,sealedAt:null,digest:null,checks:checks as unknown as Stored['checks'],lines:lines as unknown as Stored['lines'],summary:summary as unknown as Stored['summary'],location:location as unknown as Stored['location'],outcome:null,outcomePaise:null,outcomeAt:null,outcomeNote:null,outcomeRecordedAt:null,photos:stored});
 }catch(error){
   if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2002'){
     const retry=await db.productClaim.findUnique({where:{merchantId_clientKey:{merchantId:shop.id,clientKey}},select:claimSelect});
     if(retry)return view(retry);
   }
   throw error;
 }
}

/**
 * Seal the file: one fingerprint over everything it says, then the file stops
 * changing.
 *
 * A file whose checks need review still seals. The checks are part of what is
 * fingerprinted, so a sealed file that says "needs review" is the truth about
 * itself, and refusing to seal it left the owner with a draft they could not
 * turn into the record the whole product promises. The fingerprint covers the
 * register reference, the lines and their quantities, the damaged total, the
 * upper limit, every check, the location block and the photograph hashes, so any
 * edit to any of them produces a different file and a different fingerprint.
 */
/**
 * The owner records what the insurer actually did.
 *
 * ClaimKro does not submit claims and cannot see an insurer's decision, so this
 * is a statement by the owner, stored with the moment it was made and shown as
 * theirs on the page, on the home row and in the ledger. It never reads as a
 * payout the system verified.
 */
export const OUTCOMES=['paid','part','rejected','open'] as const;
export type ClaimOutcome=typeof OUTCOMES[number];

export async function recordOutcome(access:Access,id:string,input:{outcome:unknown;amountPaise?:unknown;at?:unknown;note?:unknown}){
 const claim=await claimFile(access,id);
 if(claim.state!=='sealed')throw new ProductError('Seal the file before recording what the insurer did.',409);
 const outcome=typeof input.outcome==='string'&&(OUTCOMES as readonly string[]).includes(input.outcome)?input.outcome as ClaimOutcome:null;
 if(!outcome)throw new ProductError('Choose what the insurer did.',400);
 const amount=typeof input.amountPaise==='number'&&Number.isInteger(input.amountPaise)&&input.amountPaise>=0&&input.amountPaise<=MAX_PAISA?input.amountPaise:null;
 if((outcome==='paid'||outcome==='part')&&!amount)throw new ProductError('Record the amount the insurer paid.',400);
 const at=typeof input.at==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(input.at)?new Date(`${input.at}T00:00:00.000Z`):null;
 if(!at||!Number.isFinite(at.getTime()))throw new ProductError('Record the date the insurer decided.',400);
 const note=typeof input.note==='string'?input.note.trim().slice(0,240)||null:null;
 await access.db.productClaim.updateMany({where:{id,merchantId:access.shop.id,state:'sealed'},data:{outcome,outcomePaise:outcome==='rejected'||outcome==='open'?null:amount,outcomeAt:at,outcomeNote:note,outcomeRecordedAt:new Date()}});
 return claimFile(access,id);
}

export async function sealClaim(access:Access,id:string){
 const claim=await claimFile(access,id);
 if(claim.state==='sealed')return claim;
 if(claim.state!=='draft'&&claim.state!=='needs_review')throw new ProductError('This file cannot be sealed from its current state.',409);
 const digest=createHash('sha256').update(JSON.stringify({lossDate:claim.lossDate,lossType:claim.lossType,lines:claim.lines,summary:claim.summary,estimatePaise:claim.estimatePaise,coverCeiling:claim.coverCeiling,checks:claim.checks,location:claim.location,photos:claim.photos.map(p=>({name:p.name,sha256:p.sha256,measured:p.measured,distanceToShopM:p.distanceToShopM}))})).digest('hex');
 await access.db.productClaim.updateMany({where:{id,merchantId:access.shop.id,state:{in:['draft','needs_review']}},data:{state:'sealed',sealedAt:new Date(),digest}});
 return claimFile(access,id);
}
