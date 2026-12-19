import { EmailAccess } from './email-access';
import { Doors } from './doors';
import { SampleShopDoor } from './sample-door';
import s from './product.module.css';

/** The two ways into a shop: the sample shop with nothing to fill in, or the email link. */
export function WaysIn(){
 return <><p className={s.eyebrow}>Two ways in</p><h1 className={s.hero} style={{fontSize:'clamp(34px,4.4vw,56px)',maxWidth:'none'}}>Open your shop.</h1><p className={s.lead}>Look around a sample shop with nothing to fill in, or sign in with your email to keep your own register.</p>
 <div className={s.ways}>
  <section className={`${s.card} ${s.wayCard}`} data-tone="sample"><p className={s.eyebrow}>Fastest</p><h2>Start with a sample shop</h2><p className={s.note}>A ready kirana: five shelf photos read into a register, a stock policy, supplier payments and a Paytm settlement. Your scans and claim files there stay private to this session.</p><SampleShopDoor label="Open the sample shop" detail=""/></section>
  <section className={`${s.card} ${s.signinPanel}`}><EmailAccess/><Doors/></section>
 </div></>;
}
