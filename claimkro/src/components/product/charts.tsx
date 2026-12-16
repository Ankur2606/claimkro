'use client';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { rupees } from '@/lib/money';
import s from './product.module.css';

const compact=(paise:number)=>{
 const rupees=paise/100,abs=Math.abs(rupees);
 const format=new Intl.NumberFormat('en-IN',{maximumFractionDigits:1});
 return abs>=100000?`${format.format(rupees/100000)}L`:abs>=1000?`${format.format(rupees/1000)}k`:format.format(rupees);
};
export function StockTrend({rows}:{rows:{date:string;register:number;cover:number|null}[]}){
 if(rows.length<2)return <p className={s.note}>A trend will appear when you have two saved registers.</p>;
 return <div><div className={s.chartLegend}><span data-key="stock">Stock at cost</span><span data-key="cover">Sum insured</span></div><div className={s.chart} aria-label="Saved stock value and Sum Insured over time"><ResponsiveContainer width="100%" height="100%" minWidth={1}><AreaChart data={rows} margin={{top:12,right:10,left:0,bottom:0}}>
  <CartesianGrid vertical={false} stroke="var(--ck-border)" strokeDasharray="4 4"/>
  <XAxis dataKey="date" stroke="var(--ck-text-2)" tickLine={false} axisLine={false} fontSize={10} minTickGap={24} interval="preserveStartEnd"/><YAxis stroke="var(--ck-text-2)" tickLine={false} axisLine={false} fontSize={11} tickFormatter={compact} width={45}/>
  <Tooltip contentStyle={{background:'var(--ck-surface)',borderColor:'var(--ck-border)',borderRadius:8}} labelStyle={{color:'var(--ck-text)'}} formatter={(value)=>rupees(Number(value))}/>
  <Area type="linear" dataKey="register" name="Stock at cost" stroke="var(--ck-success)" fill="var(--ck-success-soft)" strokeWidth={2.5} isAnimationActive={false} dot={{r:3,fill:'var(--ck-success)'}}/>
  <Area type="linear" dataKey="cover" name="Sum insured" stroke="var(--ck-warning)" fill="none" strokeWidth={2} strokeDasharray="5 5" isAnimationActive={false} dot={{r:3,fill:'var(--ck-warning)'}}/>
 </AreaChart></ResponsiveContainer></div></div>;
}
export function MoneyChart({rows}:{rows:{date:string;balance:number}[]}){
 if(rows.length<2)return <p className={s.note}>Add another money movement to show the balance chart.</p>;
 return <div className={`${s.chart} ${s.moneyChart}`} aria-label="Net total across the listed payments and settlements"><ResponsiveContainer width="100%" height="100%" minWidth={1}><AreaChart data={rows} margin={{top:12,right:10,left:0,bottom:0}}>
 <CartesianGrid vertical={false} stroke="var(--ck-border)" strokeDasharray="4 4"/><XAxis dataKey="date" stroke="var(--ck-text-2)" tickLine={false} axisLine={false} fontSize={10} minTickGap={24} interval="preserveStartEnd"/><YAxis stroke="var(--ck-text-2)" tickLine={false} axisLine={false} fontSize={11} tickFormatter={compact} width={45}/>
 <Tooltip contentStyle={{background:'var(--ck-surface)',borderColor:'var(--ck-border)',borderRadius:8}} labelStyle={{color:'var(--ck-text)'}} formatter={v=>rupees(Number(v))}/><Area type="linear" dataKey="balance" name="Net of shown rows" stroke="var(--ck-accent)" fill="var(--ck-elevated)" strokeWidth={2.5} isAnimationActive={false} dot={{r:3,fill:'var(--ck-accent)'}}/>
 </AreaChart></ResponsiveContainer></div>;
}
