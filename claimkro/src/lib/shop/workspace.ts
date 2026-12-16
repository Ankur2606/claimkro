import type { Prisma, PrismaClient } from '@prisma/client';
import { CATALOG } from '@/lib/domain/catalog';

// Reserved marker: not a valid external merchant ID. Sample workspaces are owned by
// the verified user and never point to the pre-existing shared sample merchant.
export const SAMPLE_MID = 'sample:workspace';
export const isSampleWorkspace = (mid: string | null | undefined) => mid === SAMPLE_MID;

export async function createWorkspace(db:PrismaClient,userId:string,input:{mode:'sample'|'own';name:string;city:string}){
  return db.$transaction(async (tx:Prisma.TransactionClient)=>{
    const prior=await tx.merchant.findFirst({where:{ownerId:userId},orderBy:{createdAt:'asc'},select:{id:true,paytmMid:true}});
    if(prior) return {id:prior.id,sample:isSampleWorkspace(prior.paytmMid)};
    const sample=input.mode==='sample';
    const merchant=await tx.merchant.create({data:{ownerId:userId,name:sample?'Example kirana store':input.name,city:sample?'Bhopal':input.city,paytmMid:sample?SAMPLE_MID:null},select:{id:true}});
    if(sample){
      const now=Date.now();
      const date=(days:number)=>new Date(now+days*86400000);
      const rows=CATALOG.map((sku,i)=>({skuCode:sku.code,qty:2+i%3,unitCost:sku.costPaise}));
      for(const [i,supplier] of ['Sample grocery supplier','Sample drinks supplier','Sample wholesale supplier'].entries()){
        const lines=rows.filter((row,n)=>n%3===i&&row.unitCost>0);
        const amount=lines.reduce((sum,row)=>sum+row.qty*(CATALOG.find(sku=>sku.code===row.skuCode)?.unitsPerCarton??1)*row.unitCost,0);
        if(lines.length) await tx.supplierPayment.create({data:{merchantId:merchant.id,supplier,amount,utr:`SAMPLE-${merchant.id}-${i+1}`,paidAt:date(-15+i*3),note:`Example supplier payment, sample invoice ${i+1}.`,lines:{create:lines}}});
      }
      for (const [i,amount] of [1850000,2240000].entries()) await tx.settlement.create({data:{merchantId:merchant.id,amount,bankRef:`SAMPLE-${merchant.id}-IN-${i+1}`,settledAt:date(-13+i*3)}});
      await tx.policy.create({data:{merchantId:merchant.id,insurer:'Example insurer',policyNo:'SAMPLE-POLICY',sumInsured:800000,startsOn:date(-30),endsOn:date(335)}});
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
