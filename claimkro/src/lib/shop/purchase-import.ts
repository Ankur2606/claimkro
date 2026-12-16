import { parse } from 'csv-parse/sync';
import { BY_CODE } from '@/lib/domain/catalog';

type Purchase = { supplier:string; reference:string; paidAt:Date; amount:number; lines:{skuCode:string;qty:number;unitCost:number}[] };
const COLS=['payment_reference','supplier','paid_on','amount_rupees','sku_code','cartons','unit_cost_rupees'];
export const TEMPLATE=COLS.join(',')+'\r\n';
const paise=(s:string)=>/^\d{1,8}(\.\d{1,2})?$/.test(s)?Math.round(Number(s)*100):NaN;

export function parsePurchaseCsv(csv:string): Purchase[]{
 if(!csv||Buffer.byteLength(csv)>180_000) throw new Error('Choose a CSV no larger than 180 KB.');
 let rows:string[][];
 try{rows=parse(csv,{bom:true,trim:true,skip_empty_lines:true,max_record_size:2500});}catch{throw new Error('The CSV could not be read. Check the template and put quotes around values with commas.');}
 if(!rows.length||rows[0].join(',')!==COLS.join(',')) throw new Error('Use the template headers, in the order shown.');
 if(rows.length<2||rows.length>501) throw new Error('Include 1 to 500 purchase lines.');
 const grouped=new Map<string,Purchase>();
 for(const [i,[reference,supplier,paidOn,amountText,skuCode,cartonsText,costText]] of rows.slice(1).entries()){
  const invalid=(message:string)=>{throw new Error(`Row ${i+2}: ${message}`);};
  if(!/^[A-Za-z0-9_.:/-]{3,70}$/.test(reference)) invalid('enter a valid payment reference.');
  if(!supplier||supplier.length>100) invalid('enter the supplier name.');
  const day=new Date(`${paidOn}T00:00:00.000Z`);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(paidOn)||!Number.isFinite(day.getTime())||day.toISOString().slice(0,10)!==paidOn||day.getTime()>Date.now()) invalid('use a real date on or before today (YYYY-MM-DD).');
  if(!Object.hasOwn(BY_CODE,skuCode)) invalid('use a SKU code from the list.');
  const amount=paise(amountText), unitCost=paise(costText), qty=Number(cartonsText);
  if(!Number.isInteger(amount)||amount<1||amount>2_000_000_000||!Number.isInteger(unitCost)||unitCost<1||unitCost>2_000_000_000) invalid('enter valid positive rupee amounts (up to two decimals).');
  if(!/^\d{1,5}$/.test(cartonsText)||!Number.isInteger(qty)||qty<1) invalid('enter the number of cartons as a positive whole number.');
  const prev=grouped.get(reference);
  if(prev&& (prev.supplier!==supplier||prev.paidAt.getTime()!==day.getTime()||prev.amount!==amount)) invalid('all lines for a payment need the same supplier, date and amount.');
  if(prev?.lines.some(l=>l.skuCode===skuCode)) invalid('combine duplicate SKUs within the same payment.');
  const current=prev??{supplier,reference,paidAt:day,amount,lines:[]};
  current.lines.push({skuCode,qty,unitCost}); grouped.set(reference,current);
 }
 if(grouped.size>80) throw new Error('Import no more than 80 payments at a time.');
 return [...grouped.values()];
}
