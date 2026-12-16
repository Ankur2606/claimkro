import Link from 'next/link';
import { TopBar } from '@/components/k/chrome';
export const dynamic='force-dynamic';
export const metadata={title:'Confirm sign-in · ClaimKro',referrer:'no-referrer'};
export default function Confirm({searchParams}:{searchParams:{t?:string}}){
 const t=searchParams.t; const valid=typeof t==='string'&&/^[A-Za-z0-9_-]{43}$/.test(t);
 return <main className="k-page"><TopBar link="Sign in" href="/signin"/><h1 className="k-d2" style={{marginTop:38}}>Open ClaimKro</h1>{valid?<><p className="k-sec">Confirm to sign in with the email that received this link.</p><form action="/api/auth/verify" method="post"><input type="hidden" name="t" value={t}/><button className="k-btn" style={{marginTop:20}}>Continue to my shop</button></form></>:<Link href="/signin">Request a new link</Link>}</main>;
}
