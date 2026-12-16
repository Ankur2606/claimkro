import Link from 'next/link';
export default function Expired(){return <main className="k-page"><h1 className="k-d2">This sign-in link has expired or was already used.</h1><Link href="/signin" className="k-btn" style={{marginTop:20}}>Get a new link</Link></main>;}
