import Link from 'next/link';
import { WorkspaceShell } from '@/components/product/shell';
import { ProductSignOut, ShopProfile } from '@/components/product/settings';
import { IdentityRow } from '@/components/product/selfie';
import { EnrolLocation } from '@/components/product/location';
import { InstallRow } from '@/components/pwa/install-row';
import { displayEmail } from '@/lib/auth/sample';
import { workspacePage } from '@/lib/product/page-access';
import { productAccess } from '@/lib/product/access';
import s from '@/components/product/product.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Profile · ClaimKro'};
export default async function Profile(){
 const {shop,sample}=await workspacePage();
 const access=await productAccess();
 // Two reads in parallel: each one costs about the same on this deployment, so
 // the page waits for the slowest rather than the sum.
 const [selfie,frames]=await Promise.all([
   access.db.merchant.findUnique({where:{id:shop.id},select:{selfieVerifiedAt:true,selfieHash:true,selfieImage:true,enrolledLat:true,enrolledLon:true,enrolledAccuracyM:true,enrolledAt:true,addressLabel:true,labelSource:true,verificationMethod:true,radiusM:true,declaredAddress:true}}),
   access.db.productFrame.findMany({where:{sweep:{merchantId:shop.id}},select:{measured:true,insideRadius:true}}),
 ]);
 const location={enrolled:Boolean(selfie&&selfie.enrolledLat!==null&&selfie.enrolledLon!==null),enrolledLat:selfie?.enrolledLat??null,enrolledLon:selfie?.enrolledLon??null,enrolledAccuracyM:selfie?.enrolledAccuracyM??null,enrolledAt:selfie?.enrolledAt?.toISOString()??null,addressLabel:selfie?.addressLabel??null,labelSource:selfie?.labelSource??null,verificationMethod:selfie?.verificationMethod??'unverified',radiusM:selfie?.radiusM??150,declaredAddress:selfie?.declaredAddress??null,frames:{total:frames.length,measured:frames.filter(f=>f.measured).length,inside:frames.filter(f=>f.insideRadius).length}};
 return <WorkspaceShell active="/start" title="Profile" label={sample?'Sample workspace':'Account'}><div className={s.profileGrid} style={{marginTop:18}}><section className={s.card}><div className={s.ownerRow}>{selfie?.selfieImage?<img className={s.ownerPhoto} src={selfie.selfieImage} alt="Your account photo"/>:<span className={s.ownerAvatar} aria-hidden="true" style={{display:"grid",placeItems:"center",width:64,height:64,borderRadius:"50%",background:"var(--ck-accent-soft)",color:"var(--ck-accent)",fontWeight:600,fontSize:26}}>{shop.name.trim().slice(0,1).toUpperCase()||"S"}</span>}<div><p className={s.eyebrow}>Signed in as</p><h2 style={{margin:'2px 0 0'}}>{shop.name}</h2></div></div><IdentityRow verifiedAt={selfie?.selfieVerifiedAt?selfie.selfieVerifiedAt.toISOString():null} hash={selfie?.selfieHash??null} photo={selfie?.selfieImage??null} sample={sample}/><h2>Shop details</h2><ShopProfile name={shop.name} city={shop.city}/></section><EnrolLocation initial={location}/><section className={s.card}><h2>Sign-in account</h2><div className={s.row}><span>Verified email</span><b style={{overflowWrap:'anywhere'}}>{displayEmail(shop.owner.email)}</b></div><div style={{marginTop:16}}><InstallRow/></div><div className={s.sectionActions}><ProductSignOut/><Link href="/start" className={s.outline}>Account home</Link></div></section></div></WorkspaceShell>;
}
