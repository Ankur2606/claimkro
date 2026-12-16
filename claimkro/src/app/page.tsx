import Link from 'next/link';
import { ArrowRight, Play, ShieldCheck } from 'lucide-react';
import s from '@/components/product/product.module.css';

export const metadata={title:'ClaimKro · Stock and claims'};
export default function Home(){
  return <div className={s.shell}><header className={s.header}><Link href="/" className={s.brand}><ShieldCheck size={23}/>ClaimKro</Link><nav aria-label="Account"><Link href="/app" className={s.outline}>Open app <ArrowRight size={16}/></Link></nav></header>
    <main className={s.content}><div className={s.front}><div><p className={s.eyebrow}>Stock &amp; claims workspace</p><h1 className={s.hero}>Know what’s covered.</h1><p className={s.lead}>Turn shelf photos and supplier payments into a stock register, see the gaps in your cover, and put your claim evidence in one place.</p><div className={s.actions}><Link href="/signin" className={s.primary}>Set up my shop <ArrowRight size={17}/></Link><Link href="/walkthrough" className={s.outline}><Play size={16}/> Walkthrough</Link></div></div><aside>{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/photos/hero-shelf-1600.webp" alt="Stock on a shop aisle, ready to be counted" width={1600} height={900} className={s.photo}/><p className={s.caption}>Start with a shelf photo.</p></aside></div></main></div>;
}
