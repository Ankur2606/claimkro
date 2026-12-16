import { BY_CODE } from '@/lib/domain/catalog';
import type { Access } from './access';

const istShort=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'2-digit',month:'short'});
const istLong=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium'});
export const dateShort=(date:Date)=>istShort.format(date);
export const dateLong=(date:Date)=>istLong.format(date);

export async function loadMoneyTrail({db,shop}:Access,limit=30){
 const [payments,settlements,paid,settled]=await Promise.all([
   db.supplierPayment.findMany({where:{merchantId:shop.id},orderBy:[{paidAt:'desc'},{id:'desc'}],take:limit,select:{id:true,supplier:true,amount:true,paidAt:true,utr:true,lines:{select:{skuCode:true,qty:true,unitCost:true}}}}),
   db.settlement.findMany({where:{merchantId:shop.id},orderBy:[{settledAt:'desc'},{id:'desc'}],take:limit,select:{id:true,amount:true,settledAt:true,bankRef:true}}),
   db.supplierPayment.aggregate({where:{merchantId:shop.id},_sum:{amount:true},_count:true}),
   db.settlement.aggregate({where:{merchantId:shop.id},_sum:{amount:true},_count:true}),
 ]);
 const combined=[...payments.map(t=>({id:t.id,kind:'out' as const,name:t.supplier,amount:t.amount,at:t.paidAt,reference:t.utr,lines:t.lines.map(l=>({name:BY_CODE[l.skuCode]?.name??l.skuCode,qty:l.qty,unitCost:l.unitCost}))})),...settlements.map(t=>({id:t.id,kind:'in' as const,name:'Settlement',amount:t.amount,at:t.settledAt,reference:t.bankRef,lines:[]}))].sort((a,b)=>b.at.getTime()-a.at.getTime()).slice(0,limit);
 return {rows:combined.map(row=>({...row,date:dateLong(row.at),short:dateShort(row.at),at:row.at.toISOString()})),paid:paid._sum.amount??0,in: settled._sum.amount??0,payments:paid._count,settlements:settled._count};
}
