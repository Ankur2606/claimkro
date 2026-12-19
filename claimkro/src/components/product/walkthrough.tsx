'use client';
import { Mark } from '@/components/mark';
import Link from 'next/link';
import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Camera, Check, ClipboardList, ClipboardCheck, FileQuestion, Layers3, ShieldCheck, Wallet, type LucideIcon } from 'lucide-react';
import s from './product.module.css';
import { SampleShopDoor } from './sample-door';

const steps: {name: string; title: string; intro: string; Icon: LucideIcon}[] = [
  {name:'Capture',title:'Photograph the stock',intro:'Start with a shelf photo. The app records how it was added and records a fingerprint of the file for the evidence pack.',Icon:Camera},
  {name:'Read',title:'Read the visible stock',intro:'The shelf reader proposes products and quantities. A proposal is not a confirmed line.',Icon:Layers3},
  {name:'Confirm',title:'Confirm what the picture cannot show',intro:'The packet size on one product is unclear. Choose the size before pricing that line.',Icon:FileQuestion},
  {name:'Money trail',title:'Match stock to supplier payments',intro:'Use the unit cost from a matching purchase line. A product without a supported price stays out of the total.',Icon:Wallet},
  {name:'Register',title:'Build the stock register',intro:'Confirmed quantities are multiplied by their matched unit costs and added to the register.',Icon:ClipboardList},
  {name:'Cover',title:'See what your cover leaves out',intro:'Compare the stock at cost with the sum insured. This is an illustration, not a payout promise.',Icon:ShieldCheck},
  {name:'Claim file',title:'See what goes in a claim file',intro:'The evidence pack brings together the photos, stock lines, costs, and checks. A failed check needs review before the pack is ready.',Icon:ClipboardCheck},
];
const rs=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n);
function Rows({rows}:{rows:[string,string][]}){return <div className={s.table}>{rows.map(([label,value])=><div key={label} className={s.row}><span>{label}</span><b>{value}</b></div>)}</div>;}

export function Walkthrough(){
  const [at,setAt]=useState(0), [furthest,setFurthest]=useState(0), [size,setSize]=useState<250|500|null>(null);
  const reduce=useReducedMotion(), item=steps[at], unit=size===500?180:95;
  const register=12*unit+24*120, cover=3500, loss=register, payable=Math.min(loss,cover), gap=Math.max(0,register-cover);
  const go=(n:number)=>{setAt(n);setFurthest(Math.max(n,furthest));};
  return <div className={s.shell}><header className={s.header}><Link href="/" className={s.brand}><Mark size={26}/>ClaimKro</Link><Link href="/signin" className={s.outline}>Sign in <ArrowRight size={16}/></Link></header>
  <main className={s.content} style={{marginTop:34}}><p className={s.eyebrow}>Product walkthrough · 7 steps</p><h1 className={s.hero} style={{fontSize:'clamp(38px,6vw,66px)'}}>From shelf to claim.</h1><p className={s.lead}>Walk through a small practice example. No sign-in, model call or saved data.</p>
  <div className={s.flow}><nav className={s.steps} aria-label="Walkthrough steps">{steps.map(({name,Icon},i)=><button type="button" key={name} className={s.step} disabled={i>furthest} aria-current={i===at?'step':undefined} data-done={i<at} onClick={()=>go(i)}>{i<at?<Check size={18}/>:<Icon size={18}/>}<span>{name}</span></button>)}</nav>
  <div className={s.card}><AnimatePresence mode="wait" initial={false}><motion.section key={at} aria-label={item.name} initial={reduce?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={reduce?undefined:{opacity:0}} transition={{duration:reduce?0:.18}}>
  <p className={s.eyebrow} aria-live="polite">Step {at+1} of {steps.length} · {item.name}</p><h2>{item.title}</h2><p className={s.lead}>{item.intro}</p>
  {at===0&&<>{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/photos/hero-shelf-1600.webp" alt="Example of a photographed shop aisle" width={1600} height={900} className={s.photo}/><p className={s.note}>Illustrative photo. The rows in this walkthrough are fixed examples.</p></>}
  {at===1&&<Rows rows={[["Tea, packet size unclear","12 counted"],["Rice, 1 kg","24 counted"]]}/>}
  {at===2&&<fieldset><legend>Which tea packet is on the shelf?</legend>{([250,500] as const).map((n)=><label key={n} className={s.choice}><input type="radio" name="tea-size" checked={size===n} onChange={()=>setSize(n)}/> {n} g</label>)}</fieldset>}
  {at===3&&<Rows rows={[[`Tea, ${size} g`,`${rs(unit)} per packet`],["Rice, 1 kg",`${rs(120)} per packet`]]}/>}
  {at===4&&<Rows rows={[[`Tea · 12 × ${rs(unit)}`,rs(12*unit)],[`Rice · 24 × ${rs(120)}`,rs(24*120)],["Stock at cost",rs(register)]]}/>}
  {at===5&&<><div className={s.meter} aria-hidden="true"><span style={{width:`${100*cover/register}%`}}/></div><Rows rows={[["Stock at cost",rs(register)],["Sum insured",rs(cover)],["Stock value above cover",rs(gap)]]}/></>}
  {at===6&&<><Rows rows={[["Illustrative loss (all stock)",rs(loss)],["Illustrative amount after cover cap",rs(payable)],["Difference",rs(gap)],["Evidence in the pack","Photo, stock lines, supplier records"]]}/><p className={s.note}>This example files nothing. Real decisions depend on the policy and the evidence.</p></>}
  </motion.section></AnimatePresence>
  <div className={s.foot}><button type="button" className={s.outline} disabled={at===0} onClick={()=>go(at-1)}><ArrowLeft size={16}/> Back</button>{at<steps.length-1?<button type="button" className={s.primary} disabled={at===2&&size===null} onClick={()=>go(at+1)}>Continue <ArrowRight size={16}/></button>:<div className={s.endActions}><Link href="/signin" className={s.outline}>Sign in with email</Link><SampleShopDoor compact label="Start with a sample shop"/></div>}</div></div></div></main></div>;
}
