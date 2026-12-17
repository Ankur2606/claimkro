import { BY_CODE } from '@/lib/domain/catalog';
import type { Access } from './access';

const istShort=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'2-digit',month:'short'});
const istLong=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium'});
const istTime=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:false});
const istSecond=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
export const dateShort=(date:Date)=>istShort.format(date);
export const dateLong=(date:Date)=>istLong.format(date);
export const timeShort=(date:Date)=>istTime.format(date);

/**
 * Axis labels that never print the same thing twice. Two sweeps on one day would
 * both read "16 Dec", so a day that repeats gains its time; a time that repeats
 * gains its seconds. Distinct points always get distinct labels.
 */
export function trendLabels(dates:Date[]):string[]{
 const day=dates.map(dateShort);
 const minute=dates.map((date,index)=>`${day[index]} ${timeShort(date)}`);
 const second=dates.map((date,index)=>`${day[index]} ${istSecond.format(date)}`);
 const count=(list:string[])=>{const seen=new Map<string,number>();for(const value of list)seen.set(value,(seen.get(value)??0)+1);return seen;};
 const days=count(day),minutes=count(minute);
 return dates.map((_,index)=>days.get(day[index])!>1?(minutes.get(minute[index])!>1?second[index]:minute[index]):day[index]);
}

export async function loadMoneyTrail({db,shop}:Access,limit=30){
 // One at a time on purpose. These five used to run together, and on a cold start
 // they took more connections than the pooler gives a function, so the page that
 // opens the app answered with a server error instead of the shop's numbers.
 const payments=await db.supplierPayment.findMany({where:{merchantId:shop.id},orderBy:[{paidAt:'desc'},{id:'desc'}],take:limit,select:{id:true,supplier:true,amount:true,paidAt:true,utr:true,lines:{select:{skuCode:true,qty:true,unitCost:true}}}});
 const settlements=await db.settlement.findMany({where:{merchantId:shop.id},orderBy:[{settledAt:'desc'},{id:'desc'}],take:limit,select:{id:true,amount:true,settledAt:true,bankRef:true}});
 const claims=await db.productClaim.findMany({where:{merchantId:shop.id,outcome:{in:['paid','part']},outcomePaise:{gt:0}},orderBy:[{outcomeAt:'desc'}],take:limit,select:{id:true,outcomePaise:true,outcomeAt:true,outcomeRecordedAt:true}});
 const paid=await db.supplierPayment.aggregate({where:{merchantId:shop.id},_sum:{amount:true},_count:true});
 const settled=await db.settlement.aggregate({where:{merchantId:shop.id},_sum:{amount:true},_count:true});
 const combined=[...payments.map(t=>({id:t.id,kind:'out' as const,name:t.supplier,amount:t.amount,at:t.paidAt,reference:t.utr,lines:t.lines.map(l=>({name:BY_CODE[l.skuCode]?.name??l.skuCode,qty:l.qty,unitCost:l.unitCost,category:BY_CODE[l.skuCode]?.category??'staples'}))})),...settlements.map(t=>({id:t.id,kind:'in' as const,name:'Settlement',amount:t.amount,at:t.settledAt,reference:t.bankRef,lines:[]})),
   // A claim the owner recorded as paid is money that moved too, and it is named
   // as their record so the ledger never implies the app saw the payout.
   ...claims.map(c=>({id:c.id,kind:'in' as const,name:'Claim settlement, as you recorded it',amount:c.outcomePaise??0,at:c.outcomeAt??c.outcomeRecordedAt??new Date(),reference:c.id,lines:[]}))].sort((a,b)=>b.at.getTime()-a.at.getTime()).slice(0,limit);
 // The ledger filters by the day the shopkeeper saw, so the day is the shop's own
 // day in Asia/Kolkata and not the UTC one the timestamp carries.
 // The band is counted off the rows the ledger actually shows, so a settlement the
 // owner recorded on a claim lands in the totals the moment it lands in the list.
 const outRows=combined.filter(row=>row.kind==='out');
 const inRows=combined.filter(row=>row.kind==='in');
 const total=(list:typeof combined)=>list.reduce((sum,row)=>sum+row.amount,0);
 return {rows:combined.map(row=>({...row,date:dateLong(row.at),short:dateShort(row.at),at:row.at.toISOString(),day:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(row.at)})),paid:total(outRows),in:total(inRows),payments:outRows.length,settlements:inRows.length,
  // Every supplier payment on file, not only the ones this list shows, so a count
  // on another screen agrees with the full Money page.
  paymentCount:paid._count,settlementCount:settled._count};
}
