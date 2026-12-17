import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient } from '@prisma/client';
import { LEDGER } from '@/lib/harness/ledger';
import { FIVE_BAY } from '@/lib/product/five-bay-reference';

// Reserved marker: not a valid external merchant ID. Sample workspaces are owned by
// the verified user and never point to the pre-existing shared sample merchant.
export const SAMPLE_MID = 'sample:workspace';
export const isSampleWorkspace = (mid: string | null | undefined) => mid === SAMPLE_MID;

export async function createWorkspace(db:PrismaClient,userId:string,input:{mode:'sample'|'own';name:string;city:string}){
  return db.$transaction(async (tx:Prisma.TransactionClient)=>{
    const prior=await tx.merchant.findFirst({where:{ownerId:userId},orderBy:{createdAt:'asc'},select:{id:true,paytmMid:true}});
    if(prior) return {id:prior.id,sample:isSampleWorkspace(prior.paytmMid)};
    const sample=input.mode==='sample';
    const merchant=await tx.merchant.create({data:{ownerId:userId,name:sample?LEDGER.merchant.name:input.name,city:sample?LEDGER.merchant.city:input.city,paytmMid:sample?SAMPLE_MID:null,
      // The sample shop is enrolled at a point in the city the ledger names, so a
      // demo sweep taken on a phone at that point measures rather than guessing.
      ...(sample?{declaredAddress:`${LEDGER.merchant.name}, ${LEDGER.merchant.city}`,enrolledLat:23.2599,enrolledLon:77.4126,enrolledAccuracyM:12,enrolledAt:new Date(),addressLabel:`${LEDGER.merchant.name}, ${LEDGER.merchant.city}`,labelSource:'Sample workspace',labelFetchedAt:new Date(),verificationMethod:'owner_confirmed_on_site',radiusM:150,pointVersion:1}:{})},select:{id:true}});
    if(sample){
      // This is a copy of the recorded, reconciled five-bay example, never the
      // shared production merchant and never a newly executed model run.
      const policy=LEDGER.policy;
      await tx.policy.create({data:{merchantId:merchant.id,insurer:policy.insurer,policyNo:policy.policyNo,sumInsured:policy.sumInsuredPaise,forgiveness:policy.forgiveness,startsOn:new Date(`${policy.startsOn}T00:00:00.000Z`),endsOn:new Date(`${policy.endsOn}T00:00:00.000Z`)}});
      // The benchmark ledger counts individual packs (unlike merchant CSVs,
      // which are provided in cartons). Keep its original counts and costs.
      // One insert per table, not one per payment. The live database sits behind a
      // connection pooler, and a payment-by-payment loop inside this serializable
      // transaction ran past its timeout, so the sample workspace was never saved.
      const entries=new Map<string,typeof LEDGER.purchaseLines>();
      for(const line of LEDGER.purchaseLines){const group=entries.get(line.purchasedOn)??[];group.push(line);entries.set(line.purchasedOn,group);}
      const payments:{id:string;merchantId:string;supplier:string;amount:number;utr:string;paidAt:Date;note:string;lines:typeof LEDGER.purchaseLines}[]=[];
      for(const [i,[date,lines]] of [...entries.entries()].entries()){
        const amount=lines.reduce((sum,l)=>sum+l.qty*l.unitCostPaise,0);
        if(amount>0)payments.push({id:randomUUID(),merchantId:merchant.id,supplier:[`Gupta Traders (sample)`,`Malwa Wholesale (sample)`,`Shree Distributors (sample)`][i%3],amount,utr:`SAMPLE-${merchant.id}-${i+1}`,paidAt:new Date(date.replace(' ','T')+'+05:30'),note:'Reconciled five-bay sample ledger (individual packs)',lines});
      }
      if(payments.length){
        await tx.supplierPayment.createMany({data:payments.map(({lines,...row})=>row)});
        await tx.purchaseLine.createMany({data:payments.flatMap(p=>p.lines.map(l=>({paymentId:p.id,skuCode:l.skuCode,qty:l.qty,unitCost:l.unitCostPaise})))});
      }
      await tx.settlement.createMany({data:[{merchantId:merchant.id,amount:LEDGER.settlementTotalPaise,bankRef:`SAMPLE-${merchant.id}-SETTLEMENT`,settledAt:new Date('2026-12-08T00:00:00.000Z')}]});
      const scanId=randomUUID();
      await tx.scan.create({data:{id:scanId,merchantId:merchant.id,runId:FIVE_BAY.id,label:'five-bay-reference',capturedAt:FIVE_BAY.capturedAt,status:'captured',photos:FIVE_BAY.frames,photoHashes:FIVE_BAY.captures.map(c=>c.sha256)}});
      await tx.stockLine.createMany({data:FIVE_BAY.lines.map(l=>({scanId,skuCode:l.skuCode,shelf:l.shelf,qty:l.qty,unitCost:l.unitCost,confidence:l.confidence,held:l.held}))});
      await tx.valuation.create({data:{...FIVE_BAY.valuation,scanId}});
      // The saved evaluator output has captures but no per-step trace. Record
      // only this import event, not a live trace or a guessed timing.
      const ref=await tx.productSweep.create({data:{merchantId:merchant.id,scanId,status:'reference',createdAt:FIVE_BAY.capturedAt},select:{id:true}});
      await tx.productTrace.create({data:{sweepId:ref.id,stage:'Reference imported',outcome:'done',detail:'Saved five-bay output was imported. No model call was made for this copy.'}});

    }
    return {id:merchant.id,sample};
  },{isolationLevel:'Serializable',maxWait:10_000,timeout:45_000});
}

export async function purchaseCosts(db:PrismaClient,merchantId:string,at:Date){
  const since=new Date(at.getTime()-90*86400000);
  const rows=await db.purchaseLine.findMany({where:{payment:{merchantId,paidAt:{lte:at,gte:since}},unitCost:{gt:0}},orderBy:[{payment:{paidAt:'desc'}},{id:'asc'}],select:{skuCode:true,unitCost:true}});
  const costs=new Map<string,number>();
  for(const line of rows) if(!costs.has(line.skuCode)) costs.set(line.skuCode,line.unitCost);
  return costs;
}
