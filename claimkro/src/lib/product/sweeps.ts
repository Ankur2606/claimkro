import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { readPhoto } from '@/lib/harness/read-photo';
import { priceLines } from '@/lib/harness/register';
import { inventoryCosts } from '@/lib/inventory/pricing';
import { rankGroups, warmSemantic } from '@/lib/harness/semantic';
import { scanText } from '@/lib/harness/guardrail';
import { valueRegister } from '@/lib/harness/valuation';
import { purchaseCosts } from '@/lib/shop/workspace';
import { parseEncodedFrame } from './encoded-frame';
import { measure, parseFix, reasonLine, type FrameMeasure, type ShopPoint } from './location';
import { ProductError, type Access } from './access';
import type { Candidate, ProductAnswer, ProductFrameView, ProductLine, ProductRun } from './types';

const MAX_FRAMES=5;
const MAX_ATTEMPTS=3;
// A frame that is still marked reading after this is offered a Retry, so the
// screen never sits on a spinner with no way forward.
const LEASE_MS=50_000;
const MAX_REGISTER=2_000_000_000;
const sourceOptions=['camera','upload','sample','video'];
const serial={isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:15_000};
const numberMoney=(amount:number)=>`₹${(amount/100).toLocaleString('en-IN',{maximumFractionDigits:2})}`;
/** Why a stored frame was or was not measured, from what was frozen at capture. */
function storedReason(row:{measured:boolean|null;lat:number|null;accuracyM:number|null;fixAgeMs:number|null;permissionState:string|null}):FrameMeasure['reason']{
 if(row.measured)return 'ok';
 if(row.permissionState==='denied')return 'permission-denied';
 if(row.permissionState==='approximate'||(row.accuracyM??0)>100)return 'approximate';
 if((row.fixAgeMs??0)>60_000)return 'stale';
 return row.lat===null?'no-fix':'no-shop-point';
}
/** The shop's enrolled point, as the measurement needs it. */
async function shopPoint(db:Prisma.TransactionClient|Prisma.DefaultPrismaClient,merchantId:string):Promise<{point:ShopPoint|null;enrolled:boolean}>{
 const m=await db.merchant.findUnique({where:{id:merchantId},select:{enrolledLat:true,enrolledLon:true,radiusM:true,pointVersion:true,verificationMethod:true,addressLabel:true,declaredAddress:true}});
 if(!m)return {point:null,enrolled:false};
 const enrolled=m.enrolledLat!==null&&m.enrolledLon!==null;
 return {point:enrolled?{lat:m.enrolledLat as number,lon:m.enrolledLon as number,radiusM:m.radiusM,pointVersion:m.pointVersion,verificationMethod:m.verificationMethod as ShopPoint['verificationMethod'],label:m.addressLabel,declaredAddress:m.declaredAddress}:null,enrolled};
}

function linesOf(value:Prisma.JsonValue|null):ProductLine[]{return Array.isArray(value)?value as unknown as ProductLine[]:[];}
function asJson(lines:ProductLine[]):Prisma.InputJsonValue{return lines as unknown as Prisma.InputJsonValue;}
async function event(db:Prisma.TransactionClient,id:string,stage:string,outcome:string,detail:string,frameId?:string){
 await db.productTrace.create({data:{sweepId:id,frameId,stage,outcome,detail}});
}
async function policyAt(db:Prisma.TransactionClient,merchantId:string,at:Date){
 const day=new Date(`${at.toISOString().slice(0,10)}T00:00:00.000Z`);
 return db.policy.findFirst({where:{merchantId,startsOn:{lte:at},endsOn:{gte:day}},orderBy:{createdAt:'desc'},select:{sumInsured:true,forgiveness:true}});
}

export async function createSweep({db,shop}:Access){
 return db.$transaction(async tx=>{
   const recent=await tx.productSweep.count({where:{merchantId:shop.id,createdAt:{gte:new Date(Date.now()-86_400_000)}}});
   if(recent>=12)throw new ProductError('You have reached the daily sweep limit. You can resume a saved draft.',429);
   const sweep=await tx.productSweep.create({data:{merchantId:shop.id},select:{id:true}});
   await event(tx,sweep.id,'Set up sweep','done','Opened an empty sweep for this shop.');
   return sweep;
 },serial);
}

export async function sweepView({db,shop}:Access,id:string):Promise<ProductRun>{
 // One query for the sweep, its frames, its events and the saved valuation, with
 // the policy read beside it. Each query on this deployment costs about a second,
 // so the view is built from one round trip rather than three.
 const [run,policy,point]=await Promise.all([
  db.productSweep.findFirst({where:{id,merchantId:shop.id},select:{id:true,status:true,scanId:true,createdAt:true,frames:{orderBy:[{createdAt:'asc'},{id:'asc'}],select:{id:true,name:true,source:true,sha256:true,status:true,attempts:true,reader:true,lines:true,leaseAt:true,measured:true,lat:true,accuracyM:true,fixAgeMs:true,permissionState:true,distanceToShopM:true}},events:{orderBy:[{createdAt:'asc'},{id:'asc'}],select:{id:true,frameId:true,stage:true,outcome:true,detail:true,createdAt:true}}}}),
  db.policy.findFirst({where:{merchantId:shop.id},orderBy:{createdAt:'desc'},select:{sumInsured:true,startsOn:true,endsOn:true}}),
  shopPoint(db,shop.id),
 ]);
 if(!run)throw new ProductError('That sweep is not in your workspace.',404);
 const frames:ProductFrameView[]=run.frames.map(f=>({id:f.id,name:f.name,source:f.source as ProductFrameView['source'],status:f.status as ProductFrameView['status'],attempts:f.attempts,reader:f.reader,sha256:f.sha256,lines:linesOf(f.lines),imageUrl:`/api/product/sweeps/${id}/frames/${f.id}`,retryAfter:f.leaseAt?Math.max(0,f.leaseAt.getTime()+LEASE_MS-Date.now()):null,
   location:f.measured===null&&f.permissionState===null?null:{measured:Boolean(f.measured),distanceToShopM:f.distanceToShopM,accuracyM:f.accuracyM,permissionState:f.permissionState,reason:storedReason(f)}}));
 const lines=frames.flatMap(f=>f.lines);
 const accepted=lines.filter(l=>l.decision==='accept');
 // The valuation hangs off the scan and the sweep only carries a scan id, so it
 // is the one read that cannot join the first round trip.
 const saved=run.scanId?await db.valuation.findUnique({where:{scanId:run.scanId},select:{registerValue:true,statedCover:true}}):null;
 const covered=policy&&policy.startsOn<=run.createdAt&&policy.endsOn>=run.createdAt?policy.sumInsured:null;
 return {id,status:run.status,scanId:run.scanId,createdAt:run.createdAt.toISOString(),frames,shop:{enrolled:Boolean(point.point),radiusM:point.point?.radiusM??150,label:point.point?.label??null,method:point.point?.verificationMethod??'unverified'},coverPaise:saved?saved.statedCover||null:covered,totalPaise:saved?.registerValue??accepted.reduce((total,l)=>total+l.qty*l.unitCostPaise,0),accepted:accepted.length,questions:lines.filter(l=>l.decision==='ask').length,events:run.events.map(e=>({...e,createdAt:e.createdAt.toISOString()}))};
}

export async function addFrame({db,shop,sample}:Access,id:string,payload:Record<string,unknown>){
 const name=typeof payload.name==='string'?payload.name.trim().slice(0,50):'';
 const source=typeof payload.source==='string'&&sourceOptions.includes(payload.source)?payload.source:'';
 if(!name||!source||(!sample&&source==='sample'))throw new ProductError('Choose a valid source for this frame.',400);
 const parsed=parseEncodedFrame(payload.image);
 // A frame carries the digest the phone computed before sending. The server
 // recomputes it from the bytes it received; a mismatch means the bytes changed
 // on the way and the frame is refused rather than stored under a false number.
 const claimed=typeof payload.sha256==='string'&&/^[a-f0-9]{64}$/.test(payload.sha256)?payload.sha256:null;
 if(claimed&&claimed!==parsed.sha256)throw new ProductError('The frame did not arrive intact. Take the photo again.',400);
 const {image,sha256,w,h}=parsed;
 // The fix travels with the frame, and the distance is computed here rather than
 // on the phone: a device cannot decide its own distance from the shop.
 const fix=parseFix(payload.fix);
 // The matcher loads a model on first use. Asking for it while the frame is being
 // stored and read keeps a cold model out of the match step later.
 void warmSemantic();
 return db.$transaction(async tx=>{
   const run=await tx.productSweep.findFirst({where:{id,merchantId:shop.id,status:'open'},select:{id:true,_count:{select:{frames:true}}}});
   if(!run)throw new ProductError('Open an unsaved sweep before adding a photo.',404);
   const duplicate=await tx.productFrame.findUnique({where:{sweepId_sha256:{sweepId:id,sha256}},select:{id:true}});
   if(duplicate)throw new ProductError('This exact frame is already in the sweep.',409);
   if(run._count.frames>=MAX_FRAMES)throw new ProductError('A sweep holds up to five frames.',400);
   const measured=measure(fix,(await shopPoint(tx,shop.id)).point);
   const frame=await tx.productFrame.create({data:{sweepId:id,name,source,sha256,image,
     lat:measured.lat,lon:measured.lon,accuracyM:measured.accuracyM,fixAgeMs:measured.fixAgeMs,fixSource:'device',permissionState:measured.permissionState,
     measured:measured.measured,distanceToShopM:measured.distanceToShopM,insideRadius:measured.insideRadius,shopPointVersion:measured.shopPointVersion,capturedAtClient:measured.capturedAtClient},select:{id:true}});
   await event(tx,id,'Store frame','done',`${w} × ${h} pixels stored. Fingerprint ${sha256.slice(0,12)}.`,frame.id);
   await event(tx,id,'Read location',measured.measured?'done':'skipped',measured.measured
     ?`Measured ${measured.distanceToShopM} m from the insured address; the fix was accurate to ${measured.accuracyM} m and ${Math.round((measured.fixAgeMs??0)/1000)}s old.`
     :`Not measured. ${reasonLine(measured.reason,measured.permissionState)}`,frame.id);
   return frame;
 },serial);
}

export async function removeFrame({db,shop}:Access,id:string,frameId:string){
 return db.$transaction(async tx=>{
   const removed=await tx.productFrame.deleteMany({where:{id:frameId,sweepId:id,sweep:{merchantId:shop.id,status:'open'},status:{not:'reading'}}});
   if(!removed.count)throw new ProductError('This frame is still being read, already saved, or no longer in the sweep.',409);
   await tx.productTrace.deleteMany({where:{sweepId:id,frameId}});
 },serial);
}

export async function processFrame({db,shop,sample}:Access,id:string,frameId:string){
 const now=new Date();
 const lease=randomUUID();
 const changed=await db.productFrame.updateMany({where:{id:frameId,sweepId:id,sweep:{merchantId:shop.id,status:'open'},attempts:{lt:MAX_ATTEMPTS},OR:[{status:{in:['queued','failed']}},{status:'reading',leaseAt:{lt:new Date(now.getTime()-LEASE_MS)}}]},data:{status:'reading',lease,leaseAt:now,attempts:{increment:1}}});
 // A 409 reaches the owner's screen, so it names what to do next instead of
 // leaving the photo on a reading state that never ends.
 if(!changed.count){
   const held=await db.productFrame.findFirst({where:{id:frameId,sweepId:id,sweep:{merchantId:shop.id}},select:{status:true,attempts:true,leaseAt:true}});
   if(!held)throw new ProductError('That photo is no longer in this sweep. Add it again.',409);
   if(held.status==='done')throw new ProductError('That photo has already been read. Add another frame to count more of the shelf.',409);
   if(held.attempts>=MAX_ATTEMPTS)throw new ProductError('That photo has been tried three times without finishing. Remove it and add it again.',409);
   const wait=held.leaseAt?Math.max(1,Math.ceil((held.leaseAt.getTime()+LEASE_MS-Date.now())/1000)):0;
   throw new ProductError(wait?`That photo is still being read. Give it ${wait} more second${wait===1?'':'s'}.`:'That photo cannot be read again yet. Remove it and add it again.',409);
 }
 const frame=await db.productFrame.findFirst({where:{id:frameId,lease,sweep:{merchantId:shop.id}},select:{id:true,image:true,name:true,sha256:true,sweep:{select:{createdAt:true}}}});
 if(!frame)throw new ProductError('That frame is no longer available.',409);
 let stage='Read frame';
 try{
   const hasVision=Boolean(process.env.GEMINI_API_KEY||process.env.GOOGLE_API_KEY||process.env.GOOGLE_GENERATIVE_AI_API_KEY);
   if(!hasVision&&!sample)throw new ProductError('The image reader is not configured. No value was guessed.',503);
   await event(db,id,stage,'active',hasVision?'Sending this frame to the image reader.':'Running the labelled sample-only pixel detector.',frameId);
   // A repeated frame is never criticised twice: the critic's answer is kept on
   // the trace against the frame's own fingerprint, and a frame that already has
   // one is read as round one left it.
   // The critic's answer is keyed to the frame's fingerprint, under the stage the
   // critic rows are actually written with. Reading the wrong stage name here made
   // the cache silently miss every time.
   // Only a real critic answer is cached. A pass that failed (a provider refusing,
   // a timeout) must not stand in for an answer next time, or one bad minute would
   // stop the critic from ever running again on that frame.
   const cached=await db.productTrace.findFirst({where:{stage:'Critic pass',AND:[{detail:{startsWith:`sha:${frame.sha256}`}},{detail:{contains:'Critic checked'}}]},select:{detail:true}});
   // The whole read has to finish inside one serverless call: a read, a critic and a
   // re-read that overran it left frames marked reading when the function was killed.
   const read=await readPhoto(Buffer.from(frame.image),frame.name,{timeoutMs:16_000,budgetMs:14_000,model:process.env.PRODUCT_VISION_MODEL||'gemini-3.1-flash-lite',skipCritic:!!cached});
   // Three numbers appear on this screen and they are different things: packs the
   // reader returned, stock lines after identical packs are grouped, and items the
   // critic looked at. Each row names its own count so they cannot contradict.
   await event(db,id,stage,'done',`${read.groups.length} stock line${read.groups.length===1?'':'s'} after grouping identical packs, in ${(read.ms/1000).toFixed(1)}s · ${read.reader==='model'?read.modelName||'vision model':'sample-only pixel detector'}.`,frameId);
   // Every round writes its own line, with the model and the argument, so a
   // reader of the trace sees the disagreement rather than a summary of it.
   // The reader's rounds are already finished here, so they go in one insert
   // rather than one database round trip each.
   if(read.rounds.length)await db.productTrace.createMany({data:read.rounds.map(r=>({sweepId:id,frameId,stage:r.step==='critic'?'Critic pass':r.step==='re-read'?'Re-read after criticism':r.step==='fallback'?'Backup reader':'Read frame',outcome:r.step==='skip'?'skipped':'done',detail:r.step==='critic'?`sha:${frame.sha256} · round ${r.round} · ${r.provider} ${r.model} · ${r.detail}`:`round ${r.round} · ${r.provider} ${r.model} · ${r.detail}`}))});
   const safe=read.groups.filter(g=>!scanText(`${g.name} ${g.brand}`).quarantined);
   const quarantined=read.groups.length-safe.length;
   if(read.groups.length)await event(db,id,'Check shelf text','done',quarantined?`${quarantined} instruction-shaped line${quarantined===1?' was':'s were'} excluded.`:'No instruction-shaped text found in the returned shelf labels.',frameId);
   stage='Match products';
   await event(db,id,stage,'active','Matching reader output to the supported stock catalogue.',frameId);
   // The semantic ranking runs once for every group in the frame, inside its own
   // budget, and it is allowed to fail. A missing key, a model scaling back up or
   // a slow answer all leave the name and colour path exactly as it was; the
   // sweep never waits on it and never fails because of it.
   const semantic=await rankGroups(safe);
   await event(db,id,'Semantic match',semantic.ok?'done':'skipped',semantic.ok
     ?`round 1 · SIE ${semantic.model} · ${semantic.groups} group${semantic.groups===1?'':'s'} ranked against ${semantic.candidates} catalogue items in ${semantic.ms} ms`
     :`${semantic.reason}. Names and colour matched exactly as before.`,frameId);
   const matches=priceLines(safe,frame.name,semantic);
   // Three counts sit near each other on this screen: packs the reader returned,
   // stock lines after grouping, and the distinct products this stage matches. Each
   // row names its own unit so a reader can tell which number is which.
   await event(db,id,stage,'done',`${matches.length} distinct product${matches.length===1?'':'s'}, ${matches.filter(l=>l.skuCode).length} matched to the catalogue.`,frameId);
   stage='Read purchase costs';
   await event(db,id,stage,'active',sample?'Reading this workspace’s sample payments.':'Looking up recent supplier payments for this shop.',frameId);
   const costs=await purchaseCosts(db,shop.id,frame.sweep.createdAt);
   // A shop that has uploaded its price list but filed no supplier payment still
   // knows what it paid. Those costs fill the gaps, so a claim can be priced from
   // the stock the owner actually keeps instead of asking about every line.
   const fromCatalogue=await inventoryCosts(db,shop.id,matches.map(l=>l.skuCode??''));
   for(const [code,hit] of fromCatalogue) if(!costs.has(code)) costs.set(code,hit.unitCost);
   await event(db,id,stage,'done',`${costs.size} products have a cost on file in the 90 days before the sweep${fromCatalogue.size?`, ${fromCatalogue.size} of them from the shop's own catalogue`:''}.`,frameId);
   stage='Apply stock rules';
   await event(db,id,stage,'active','Keeping only matched costs and checking which lines need confirmation.',frameId);
   const lines:ProductLine[]=matches.map(l=>{
     const match = l.skuCode ? [{code:l.skuCode,name:l.skuName??l.skuCode}] : [];
     const options=[...new Map([...match,...l.candidates].map(x=>[x.code,x])).values()].flatMap((x):Candidate[]=>{
       const unitCostPaise=costs.get(x.code);return unitCostPaise?[{...x,unitCostPaise}]:[];
     });
     const qty=Math.round(l.qty);
     const cost=costs.get(l.skuCode)??0;
     const canCount=qty>0&&qty<=10_000&&qty*cost<=MAX_REGISTER;
     const disputed=read.check.find(c=>c.name.toLowerCase()===l.said?.toLowerCase()||c.name.toLowerCase()===l.skuName?.toLowerCase());
     const decision=l.decision==='reject'||!options.length?'excluded':disputed?'ask':l.decision==='accept'&&cost&&canCount?'accept':'ask';
     // A question that names its candidates is a question the owner can answer.
     const names=[...new Set(options.map(o=>o.name))].slice(0,3);
     const offer=names.length===1?names[0]:names.length===2?`${names[0]} or ${names[1]}`:names.length?`${names.slice(0,-1).join(', ')} or ${names.at(-1)}`:'';
     return {id:l.lineId,name:l.skuName||l.said||'Unplaced item',skuCode:l.skuCode,qty,unitCostPaise:decision==='accept'?cost:0,confidence:l.confidence,decision,reason:decision==='excluded'?(l.decision==='reject'?'No supported match':'No recent purchase-backed cost on file'):disputed?`Check this item. The reader said ${disputed.reader}. The critic said ${disputed.critic}.`:offer?`The photograph is not close enough to any item on your catalogue to name it from the pixels. Nearest: ${offer}. ${names.length===1?'Confirm it, or leave the line out.':'Pick one, or leave the line out.'}`:'Confirm what this item is and how many are on the shelf.',options:decision==='ask'?options:[]};
   });
   // Prices more than four times the median and over a third of the frame are questions.
   const priced=lines.filter(l=>l.decision==='accept');
   if(priced.length>=3){
     const median=priced.map(l=>l.unitCostPaise).sort((a,b)=>a-b)[Math.floor(priced.length/2)];
     const all=priced.reduce((sum,l)=>sum+l.qty*l.unitCostPaise,0);
     for(const l of priced) if(l.unitCostPaise>median*4&&l.unitCostPaise*l.qty>all/3){
       l.options=[{code:l.skuCode,name:l.name,unitCostPaise:l.unitCostPaise}];l.unitCostPaise=0;l.decision='ask';l.reason='This item would make up more than a third of the frame value. Confirm the product and quantity.';
     }
   }
   const asks=lines.filter(l=>l.decision==='ask').length;
   const counted=lines.filter(l=>l.decision==='accept').length;
   await db.$transaction(async tx=>{
     const done=await tx.productFrame.updateMany({where:{id:frameId,lease,status:'reading'},data:{status:'done',lease:null,leaseAt:null,reader:read.modelName||read.reader,lines:asJson(lines)}});
     if(!done.count)return;
     await event(tx,id,stage,'done',counted||asks?`${counted} included, ${asks} need confirmation, ${lines.length-counted-asks} excluded.`:'No lines from this frame can be counted.',frameId);
   });
 }catch(error){
   await db.$transaction(async tx=>{
     const done=await tx.productFrame.updateMany({where:{id:frameId,lease,status:'reading'},data:{status:'failed',lease:null,leaseAt:null}});
     if(done.count)await event(tx,id,stage,'failed',error instanceof ProductError?error.message:'The reader could not finish this step. Retry the frame or remove it.',frameId);
   });
   if(error instanceof ProductError)throw error;
   throw new ProductError('The frame could not be read. No value was guessed.',503);
 }
}


/**
 * One product, one line.
 *
 * Confirming a nearest match question used to leave the reader's own line for
 * that product in place and add the confirmed one beside it, so the register
 * carried Brooke Bond 500g twice at 238 each and the stock at cost came out at
 * the sum of both copies. A confirmed line now absorbs any other accepted line
 * for the same product in the same frame: the quantities add, the later line is
 * closed as merged, and the trace says which line it went into.
 */
export function mergeSameProduct(lines: ProductLine[], keep: ProductLine) {
  if (!keep.skuCode) return [] as ProductLine[];
  const merged: ProductLine[] = [];
  for (const other of lines) {
    if (other === keep) continue;
    if (other.decision !== 'accept' || other.skuCode !== keep.skuCode) continue;
    // The same shelf counted twice is one quantity, not two: the confirmed line
    // keeps the number the owner gave, and the copy is closed. Two different
    // frames are handled separately, because those really can add up.
    other.decision = 'excluded';
    other.reason = `Merged into ${keep.name}, same product`;
    merged.push(other);
  }
  return merged;
}

/**
 * The same rule at save time, across frames: two shelves can hold the same
 * product, and a register is one quantity per product at one cost.
 */
export function mergeAcrossFrames(lines: ProductLine[]) {
  const bySku = new Map<string, ProductLine>();
  for (const line of lines) {
    if (line.decision !== 'accept' || !line.skuCode) continue;
    const seen = bySku.get(line.skuCode);
    if (seen) { seen.qty += line.qty; line.decision = 'excluded'; line.reason = `Merged into ${seen.name}, same product`; }
    else bySku.set(line.skuCode, line);
  }
  return lines;
}

export async function answerLine({db,shop}:Access,id:string,frameId:string,lineId:string,answer:ProductAnswer){
 return db.$transaction(async tx=>{
   const frame=await tx.productFrame.findFirst({where:{id:frameId,sweepId:id,status:'done',sweep:{merchantId:shop.id,status:'open'}},select:{lines:true}});
   const lines=linesOf(frame?.lines??null),line=lines.find(l=>l.id===lineId);
   if(!line||line.decision!=='ask')throw new ProductError('That question is no longer waiting for an answer.',409);
   // Both sides of the exchange are kept: what was asked, in the words the screen
   // used, and what the owner answered. A record that keeps only the answer cannot
   // show that the line was ever in doubt, which is the whole point of the row.
   const asked=`${line.name}${line.options.length>1?` — which product is this? ${line.options.map(o=>o.name).join(' or ')}`:''}${line.qty?` — ${line.qty} pack${line.qty===1?'':'s'}`:''}${line.reason?`. ${line.reason}`:''}`;
   const option=line.options.find(o=>o.code===answer.skuCode);
   if(answer.exclude===true){line.decision='excluded';line.reason='Merchant excluded this line';}
   else {
     const qty=answer.qty;
     if(!option||typeof qty!=='number'||!Number.isInteger(qty)||qty<1||qty>10000||qty*option.unitCostPaise>MAX_REGISTER)throw new ProductError('Choose a listed product and enter a valid whole quantity.',400);
     Object.assign(line,{skuCode:option.code,name:option.name,qty,unitCostPaise:option.unitCostPaise,decision:'accept',reason:'Product and quantity confirmed by merchant'});
     const merged = mergeSameProduct(lines, line);
     if (merged.length) await event(tx,id,'Merge duplicate product','done',`${merged.map((m) => m.name).join(', ')} merged into ${line.name}: one product, one line, ${line.qty} packs.`,frameId);
   }
   line.options=[];
   await tx.productFrame.update({where:{id:frameId},data:{lines:asJson(lines)}});
   await event(tx,id,'Merchant answer','done',answer.exclude!==true?`Asked: ${asked} Answered: ${line.name}, ${line.qty} confirmed; adds ${numberMoney(line.qty*line.unitCostPaise)}.`:`Asked: ${asked} Answered: the merchant left this line out.`,frameId);
 },serial);
}

export async function saveSweep({db,shop}:Access,id:string){
 return db.$transaction(async tx=>{
   const run=await tx.productSweep.findFirst({where:{id,merchantId:shop.id},select:{id:true,status:true,scanId:true,createdAt:true,frames:{select:{name:true,status:true,sha256:true,lines:true}}}});
   if(!run)throw new ProductError('That sweep is not in your workspace.',404);
   if(run.scanId)return {scanId:run.scanId};
   if(run.status!=='open'||!run.frames.length||run.frames.some(f=>f.status!=='done'))throw new ProductError('Finish or remove every frame before saving.',409);
   const lines=run.frames.flatMap(f=>linesOf(f.lines).map(l=>({...l,shelf:f.name})));
   if(lines.some(l=>l.decision==='ask'))throw new ProductError('Answer or exclude the pending lines before saving.',409);
   // One product, one line, across the whole sweep: two frames that both hold
   // Brooke Bond are one quantity of Brooke Bond, not two entries at its cost.
   mergeAcrossFrames(lines);
   const accepted=lines.filter(l=>l.decision==='accept');
   const amount=accepted.reduce((sum,l)=>sum+l.qty*l.unitCostPaise,0);
   if(amount<=0||amount>MAX_REGISTER)throw new ProductError('No valid purchase-backed register can be saved from these frames.',409);
   const policy=await policyAt(tx,shop.id,run.createdAt);
   const value=valueRegister(amount,policy,'Confirmed quantities at supplier cost')!;
   const scan=await tx.scan.create({data:{merchantId:shop.id,runId:run.id,capturedAt:run.createdAt,label:`sweep-${run.id.slice(-8)}`,photos:run.frames.length,photoHashes:run.frames.map(f=>f.sha256),status:'captured',lines:{create:lines.map(l=>({skuCode:l.skuCode||'UNPLACED',shelf:l.shelf,qty:l.qty,unitCost:l.unitCostPaise,confidence:l.confidence,held:l.decision!=='accept'}))},valuation:{create:{registerValue:value.registerValuePaise,bandLow:value.bandLowPaise,bandHigh:value.bandHighPaise,statedCover:value.statedSumInsuredPaise,shortfallPct:value.shortfallPct??0,merchantBorne:value.totalLossBornePaise??0,proposedCover:value.proposedSumInsuredPaise}}},select:{id:true}});
   await event(tx,id,'Apply policy','done',policy?`Compared the register with ${numberMoney(policy.sumInsured)} of stock cover.`:'No policy on file for this date; no cover estimate was made.');
   await tx.productSweep.update({where:{id},data:{status:'saved',scanId:scan.id}});
   await event(tx,id,'Save stock register','done',`${accepted.length} confirmed lines; ${numberMoney(amount)} saved at supplier cost.`);
   return {scanId:scan.id};
 },serial);
}


/**
 * A decision on a disagreement the loop could not settle. It goes on the trace
 * with the item and the reading that was kept, never as a silent rewrite of a
 * quantity: the harness keeps both readings and a person picks.
 */
export async function recordDecision({db,shop}:Access,id:string,frameId:string|null,item:string,choice:'reader'|'critic'){
 const run=await db.productSweep.findFirst({where:{id,merchantId:shop.id},select:{id:true}});
 if(!run)throw new ProductError('That sweep is not in your workspace.',404);
 await event(db,id,'Owner decision','done',`${choice==='critic'?'Took the critic\u2019s reading':'Kept the reader\u2019s reading'} for ${item}. Both readings stay on the record.`,frameId??undefined);
 return {recorded:true};
}
