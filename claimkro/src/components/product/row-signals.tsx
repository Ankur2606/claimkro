import s from './product.module.css';

export function StatusBadge({state}:{state:'paid'|'settled'|'sealed'|'needs_review'|'draft'|string}){
 const label=state==='paid'?'Paid':state==='settled'?'Settled':state==='sealed'?'Sealed for download':state==='needs_review'?'Needs review':state==='not_counted'?'Not counted':state==='matched'?'Matched':'Draft saved';
 const tone=state==='needs_review'||state==='not_counted'?'review':state==='draft'?'pending':'complete';
 return <span className={s.statusBadge} data-tone={tone}>{label}</span>;
}

/** A sparkline shows only actual observed running totals, never a filler. */
export function RowSparkline({values,label,tone='in'}:{values:number[];label:string;tone?:'out'|'in'}){
 const low=Math.min(...values),high=Math.max(...values);
 if(values.length<2||high===low)return null;
 const W=70,H=21,P=2;
 const coords=values.map((value,i)=>`${P+(W-2*P)*i/(values.length-1)},${H-P-(H-2*P)*(value-low)/(high-low)}`).join(' ');
 return <svg className={s.rowSpark} data-tone={tone} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}><title>{label}</title><polyline points={coords} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/></svg>;
}
