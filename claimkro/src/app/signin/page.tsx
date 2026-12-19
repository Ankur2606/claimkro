import { Mark } from '@/components/mark';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { readAnySession } from '@/lib/auth/session';
import { googleConfigured } from '@/lib/auth/google';
import { ArrowRight } from 'lucide-react';
import { AuthPanel } from '@/components/auth/auth-panel';
import s from '@/components/product/product.module.css';
import { SigninAside } from '@/components/product/signin-aside';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sign in · ClaimKro' };

export default function SignIn({ searchParams }: { searchParams: { next?: string; email?: string } }) {
  // Someone already signed in who lands here keeps the shop they have: opening a
  // second demo workspace from this screen used to replace it without a word.
  if (readAnySession(cookies())) redirect('/app');
  const asked = typeof searchParams.next === 'string' ? searchParams.next : '';
  const next = asked.startsWith('/') && !asked.startsWith('//') ? asked : '/app';
  const email = typeof searchParams.email === 'string' ? searchParams.email.slice(0, 254) : '';
  // A link carries a place to land or an address to start from. That is the case
  // a phone is offered the install screen first, because that is the arrival a
  // stranger has, not a person who typed the address in.
  const arrival = Boolean(asked || email);
  return (
    <div className={s.shell}>
      <header className={s.header}>
        <Link href="/" className={s.brand}>
          <Mark size={26} />ClaimKro
        </Link>
        <Link href="/walkthrough" className={s.outline}>
          Walkthrough <ArrowRight size={16} />
        </Link>
      </header>
      <main className={`${s.content} ${s.v3SignWrap}`}>
        <SigninAside />
        <section className={`${s.card} ${s.signinPanel}`}>
          <AuthPanel next={next} email={email} google={googleConfigured()} arrival={arrival} />
        </section>
      </main>
    </div>
  );
}
