import Link from 'next/link';
import Image from 'next/image';
import { WorkspaceShell } from '@/components/product/shell';
import { ProductSignOut, ShopProfile } from '@/components/product/settings';
import { ThemeSwitch } from '@/components/product/theme';
import { workspacePage } from '@/lib/product/page-access';
import { productAccess } from '@/lib/product/access';
import s from '@/components/product/product.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Profile · ClaimKro'};
export default async function Profile(){
 const {shop,sample}=await workspacePage();
 const access=await productAccess();
 const selfie=await access.db.merchant.findUnique({where:{id:shop.id},select:{selfieVerifiedAt:true}});
 return <WorkspaceShell active="/start" title="Profile" label={sample?'Sample workspace':'Account'}><div className={s.sweepGrid} style={{marginTop:18}}><section className={s.card}><h2>Appearance</h2><ThemeSwitch/></section><section className={s.card}><div className={s.ownerRow}><Image src="/people/owner-avatar.png" alt="" width={64} height={64} className={s.ownerAvatar} priority/><div><p className={s.eyebrow}>Signed in as</p><h2 style={{margin:'2px 0 0'}}>{shop.owner.email.split('@')[0]}</h2></div></div><div className={s.row}><span>Identity</span><b>{selfie?.selfieVerifiedAt?`Verified on ${new Date(selfie.selfieVerifiedAt).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'})}`:'Selfie not checked yet'}</b></div><h2>Shop details</h2><ShopProfile name={shop.name} city={shop.city}/></section><section className={s.card}><h2>Sign-in account</h2><div className={s.row}><span>Verified email</span><b style={{overflowWrap:'anywhere'}}>{shop.owner.email}</b></div><div className={s.sectionActions}><ProductSignOut/><Link href="/start" className={s.outline}>Account home</Link></div></section></div></WorkspaceShell>;
}
