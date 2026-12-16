import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';
import { CATALOG } from '@/lib/domain/catalog';
import { parsePurchaseCsv, TEMPLATE } from '@/lib/shop/purchase-import';
import { isSampleWorkspace } from '@/lib/shop/workspace';
import { DEMO_EMAIL } from '@/lib/auth/demo';
export const dynamic='force-dynamic';
const nocache={'cache-control':'no-store'};
export async function GET(request:Request){
 const catalog=new URL(request.url).searchParams.get('download')==='catalog';
 const quote=(text:string)=>`"${text.replaceAll('"','""')}"`;
 return new Response(catalog?['sku_code,product,units_per_carton',...CATALOG.map(s=>`${quote(s.code)},${quote(s.name)},${s.unitsPerCarton}`)].join('\r\n'):TEMPLATE,{headers:{...nocache,'content-type':'text/csv; charset=utf-8','content-disposition':`attachment; filename="claimkro-${catalog?'sku-list':'purchase-template'}.csv"`}});
}
export async function POST(request:Request){
 const account=await getAccount(),db=database();
 if(!account||account.email===DEMO_EMAIL) return Response.json({error:'Sign in with your own shop first.'},{status:401,headers:nocache});
 if(!db) return Response.json({error:'The database is unavailable.'},{status:503,headers:nocache});
 const shop=await db.merchant.findUnique({where:{id:account.merchantId},select:{paytmMid:true}});
 if(!shop||isSampleWorkspace(shop.paytmMid)) return Response.json({error:'Import real payments only into your own shop, not the sample workspace.'},{status:403,headers:nocache});
 if(Number(request.headers.get('content-length'))>180000) return Response.json({error:'Choose a CSV no larger than 180 KB.'},{status:413,headers:nocache});
 let rows;
 try{rows=parsePurchaseCsv(await request.text());}catch(e){return Response.json({error:e instanceof Error?e.message:'The CSV could not be read.'},{status:400,headers:nocache});}
 try{
   const count=await db.$transaction(async tx=>{
     let written=0;
     for(const payment of rows){
       const {supplier,reference,paidAt,amount,lines}=payment;
       const existing=await tx.supplierPayment.findUnique({where:{utr:reference},select:{merchantId:true,supplier:true,paidAt:true,amount:true,lines:{select:{skuCode:true,qty:true,unitCost:true}}}});
       if(existing){
          const same=existing.merchantId===account.merchantId&&existing.supplier===supplier&&existing.amount===amount&&existing.paidAt.getTime()===paidAt.getTime()&&existing.lines.length===lines.length&&lines.every(l=>existing.lines.some(e=>e.skuCode===l.skuCode&&e.qty===l.qty&&e.unitCost===l.unitCost));
          if(!same) throw new Error('A payment reference in this file could not be imported. Verify the reference and values.');
          continue;
       }
       await tx.supplierPayment.create({data:{merchantId:account.merchantId,supplier,utr:reference,paidAt,amount,lines:{create:lines}}});
       written++;
     }
     return written;
   },{timeout:20_000});
   return Response.json({ok:true,imported:count,alreadyPresent:rows.length-count},{headers:nocache});
 }catch(e){
   const message=e instanceof Error&&e.message.startsWith('A payment reference')?e.message:'The import could not be saved. No payments from this file were added.';
   return Response.json({error:message},{status:409,headers:nocache});
 }
}
