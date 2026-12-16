import { Portal } from '@/components/auth/portal';
import { TopBar } from '@/components/k/chrome';
export const metadata={title:'Sign in · ClaimKro'};
export default function SignIn(){return <main className="k-page"><TopBar link="Walkthrough" href="/walkthrough"/><div style={{marginTop:38}}><p className="k-label">Your workspace</p><Portal heading="Sign in or create an account"/></div></main>;}
