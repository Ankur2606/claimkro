import Link from 'next/link';
import { WorkspaceShell } from '@/components/product/shell';
import { ProductSignOut, ShopProfile } from '@/components/product/settings';
import { ThemeSwitch } from '@/components/product/theme';
import { workspacePage } from '@/lib/product/page-access';
import s from '@/components/product/product.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Profile · ClaimKro'};
export default async function Profile(){
 const {shop,sample}=await workspacePage();
 return <WorkspaceShell active="/start" title="Profile" label={sample?'Sample workspace':'Account'}><div className={s.sweepGrid} style={{marginTop:18}}><section className={s.card}><h2>Appearance</h2><ThemeSwitch/></section><section className={s.card}><h2>Shop details</h2><ShopProfile name={shop.name} city={shop.city}/></section><section className={s.card}><h2>Sign-in account</h2><div className={s.row}><span>Verified email</span><b style={{overflowWrap:'anywhere'}}>{shop.owner.email}</b></div><div className={s.sectionActions}><ProductSignOut/><Link href="/start" className={s.outline}>Account home</Link></div></section></div></WorkspaceShell>;
}
