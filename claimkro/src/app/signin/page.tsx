import { Mark } from '@/components/mark';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { readAnySession } from '@/lib/auth/session';
import { ArrowRight } from 'lucide-react';
import { WaysIn } from '@/components/product/ways-in';
import s from '@/components/product/product.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Sign in · ClaimKro'};
export default function SignIn(){
 // Someone already signed in who lands here keeps the shop they have: opening a
 // second demo workspace from this screen used to replace it without a word.
 if(readAnySession(cookies()))redirect('/app');
 return <div className={s.shell}><header className={s.header}><Link href="/" className={s.brand}><Mark size={26}/>ClaimKro</Link><Link href="/walkthrough" className={s.outline}>Walkthrough <ArrowRight size={16}/></Link></header>
 <main className={s.content} style={{marginTop:36}}><WaysIn/></main></div>;}
