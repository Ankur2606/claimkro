import { Mark } from '@/components/mark';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import s from '@/components/product/product.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Confirm sign-in · ClaimKro',referrer:'no-referrer'};
export default function Confirm({searchParams}:{searchParams:{t?:string}}){
 const t=searchParams.t;const valid=typeof t==='string'&&/^[A-Za-z0-9_-]{43}$/.test(t);
 return <div className={s.shell}><header className={s.header}><Link href="/" className={s.brand}><Mark size={26}/>ClaimKro</Link></header><main className={s.content} style={{marginTop:40}}><section className={`${s.card} ${s.signinPanel}`}><p className={s.eyebrow}>Verify your sign-in</p><h2>Open ClaimKro</h2>{valid?<><p className={s.lead}>Confirm to sign in with the email that received this link.</p><form action="/api/auth/verify" method="post"><input type="hidden" name="t" value={t}/><button className={s.primary}>Continue to my shop <ArrowRight size={17}/></button></form><p className={s.note}>Already installed on your phone, but this opened in the browser? Copy this link and paste it in the installed app before using it here.</p></>:<Link className={s.outline} href="/signin">Request a new link</Link>}</section></main></div>;
}
