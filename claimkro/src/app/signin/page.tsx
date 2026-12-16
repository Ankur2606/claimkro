import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { readAnySession } from '@/lib/auth/session';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { EmailAccess } from '@/components/product/email-access';
import { Doors } from '@/components/product/doors';
import s from '@/components/product/product.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Sign in · ClaimKro'};
export default function SignIn(){
 // Someone already signed in who lands here keeps the shop they have: opening a
 // second demo workspace from this screen used to replace it without a word.
 if(readAnySession(cookies()))redirect('/app');
 return <div className={s.shell}><header className={s.header}><Link href="/" className={s.brand}><ShieldCheck size={23}/>ClaimKro</Link><Link href="/walkthrough" className={s.outline}>Walkthrough <ArrowRight size={16}/></Link></header><main className={s.content} style={{marginTop:40}}><section className={`${s.card} ${s.signinPanel}`}><p className={s.eyebrow}>Your workspace</p><EmailAccess/><Doors/></section></main></div>;}
