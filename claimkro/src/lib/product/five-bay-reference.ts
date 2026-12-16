import raw from '@/data/run-five-bays.json';
import { LEDGER, unitCost } from '@/lib/harness/ledger';

const valuation=raw.valuation;
const capturedAt=new Date(raw.startedAt);
const matched=new Map(raw.matches.map(row=>[row.lineId,row]));
const judged=new Map(raw.judgments.map(row=>[row.lineId,row.decision]));
const lines=raw.lines.map(row=>{
 const m=matched.get(row.id),skuCode=m?.skuCode||'UNPLACED';
 const held=judged.get(row.id)!=='accept'||!m?.skuCode;
 return {id:row.id,shelf:row.shelf,name:m?.skuName||row.rawText,skuCode,qty:row.qty,unitCost:held?0:unitCost(skuCode).costPaise,confidence:Math.min(row.confidence,m?.score??row.confidence),held};
});
const held=lines.filter(row=>row.held).length;
const recomputed=lines.reduce((sum,row)=>sum+row.qty*row.unitCost,0);
if(recomputed!==valuation.registerValuePaise||raw.captures.length!==5||valuation.statedSumInsuredPaise!==LEDGER.policy.sumInsuredPaise){throw new Error('The saved five-bay record disagrees with its priced lines or sample policy.');}
export const FIVE_BAY={
 id:raw.runId,capturedAt,model:raw.model,frames:raw.captures.length,lines,accepted:lines.length-held,held,
 declared:{register:recomputed,cover:valuation.statedSumInsuredPaise,gap:valuation.shortfallPaise,pct:valuation.shortfallPct},
 valuation:{registerValue:recomputed,bandLow:valuation.bandLowPaise,bandHigh:valuation.bandHighPaise,statedCover:valuation.statedSumInsuredPaise,shortfallPct:valuation.shortfallPct,merchantBorne:valuation.totalLossBornePaise,proposedCover:valuation.proposedSumInsuredPaise},
 captures:raw.captures.map(c=>{
   const photo=raw.photos[c.photoIndex];
   if(!photo||photo.shelf!==c.shelf||!photo.sha256||!/^harness\/photos\/bays\/bay-0[1-5]\.jpg$/.test(photo.path))throw new Error('The recorded bay does not have a verified reference frame.');
   return {name:c.shelf,groups:c.lines,sha256:photo.sha256,src:`/reference/${photo.path.split('/').at(-1)}`};
 }),
};
