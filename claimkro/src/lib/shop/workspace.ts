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
    const merchant=await tx.merchant.create({data:{ownerId:userId,name:sample?LEDGER.merchant.name:input.name,city:sample?LEDGER.merchant.city:input.city,paytmMid:sample?SAMPLE_MID:null},select:{id:true}});
    if(sample){
      // This is a copy of the recorded, reconciled five-bay example, never the
      // shared production merchant and never a newly executed model run.
      const policy=LEDGER.policy;
      await tx.policy.create({data:{merchantId:merchant.id,insurer:policy.insurer,policyNo:policy.policyNo,sumInsured:policy.sumInsuredPaise,forgiveness:policy.forgiveness,startsOn:new Date(`${policy.startsOn}T00:00:00.000Z`),endsOn:new Date(`${policy.endsOn}T00:00:00.000Z`)}});
      // The benchmark ledger counts individual packs (unlike merchant CSVs,
      // which are provided in cartons). Keep its original counts and costs.
      const entries=new Map<string,typeof LEDGER.purchaseLines>();
      for(const line of LEDGER.purchaseLines){const group=entries.get(line.purchasedOn)??[];group.push(line);entries.set(line.purchasedOn,group);}
      for(const [i,[date,lines]] of [...entries.entries()].entries()){
        const amount=lines.reduce((sum,l)=>sum+l.qty*l.unitCostPaise,0);
        if(amount>0)await tx.supplierPayment.create({data:{merchantId:merchant.id,supplier:`Sample supplier ${(i%3)+1}`,amount,utr:`SAMPLE-${merchant.id}-${i+1}`,paidAt:new Date(date.replace(' ','T')+'+05:30'),note:'Reconciled five-bay sample ledger (individual packs)',lines:{create:lines.map(l=>({skuCode:l.skuCode,qty:l.qty,unitCost:l.unitCostPaise}))}}});
      }
      await tx.settlement.create({data:{merchantId:merchant.id,amount:LEDGER.settlementTotalPaise,bankRef:`SAMPLE-${merchant.id}-SETTLEMENT`,settledAt:new Date('2026-12-08T00:00:00.000Z')}});
      const scan=await tx.scan.create({data:{merchantId:merchant.id,runId:FIVE_BAY.id,label:'five-bay-reference',capturedAt:FIVE_BAY.capturedAt,status:'captured',photos:FIVE_BAY.frames,photoHashes:FIVE_BAY.captures.map(c=>c.sha256),lines:{create:FIVE_BAY.lines.map(l=>({skuCode:l.skuCode,shelf:l.shelf,qty:l.qty,unitCost:l.unitCost,confidence:l.confidence,held:l.held}))},valuation:{create:FIVE_BAY.valuation}},select:{id:true}});
      // The saved evaluator output has captures but no per-step trace. Record
      // only this import event, not a live trace or a guessed timing.
      const ref=await tx.productSweep.create({data:{merchantId:merchant.id,scanId:scan.id,status:'reference',createdAt:FIVE_BAY.capturedAt},select:{id:true}});
      await tx.productTrace.create({data:{sweepId:ref.id,stage:'Reference imported',outcome:'done',detail:'Saved five-bay output was imported. No model call was made for this copy.'}});

    }
    return {id:merchant.id,sample};
  },{isolationLevel:'Serializable',timeout:15_000});
}

export async function purchaseCosts(db:PrismaClient,merchantId:string,at:Date){
  const since=new Date(at.getTime()-90*86400000);
  const rows=await db.purchaseLine.findMany({where:{payment:{merchantId,paidAt:{lte:at,gte:since}},unitCost:{gt:0}},orderBy:[{payment:{paidAt:'desc'}},{id:'asc'}],select:{skuCode:true,unitCost:true}});
  const costs=new Map<string,number>();
  for(const line of rows) if(!costs.has(line.skuCode)) costs.set(line.skuCode,line.unitCost);
  return costs;
}
