import Link from 'next/link';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { EmailAccess } from '@/components/product/email-access';
import { Doors } from '@/components/product/doors';
import s from '@/components/product/product.module.css';
export const metadata={title:'Sign in · ClaimKro'};
export default function SignIn(){return <div className={s.shell}><header className={s.header}><Link href="/" className={s.brand}><ShieldCheck size={23}/>ClaimKro</Link><Link href="/walkthrough" className={s.outline}>Walkthrough <ArrowRight size={16}/></Link></header><main className={s.content} style={{marginTop:40}}><section className={`${s.card} ${s.signinPanel}`}><p className={s.eyebrow}>Your workspace</p><EmailAccess/><Doors/></section></main></div>;}
