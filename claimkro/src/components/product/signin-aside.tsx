import { Camera, FileCheck2, Wallet } from 'lucide-react';
import s from './product.module.css';

// The ember panel beside the sign-in form on a wide screen: what the account is
// for, in three lines, so the form does not sit alone in an empty page. On a
// phone it folds to the short header above the form.
const POINTS=[
 {Icon:Camera,title:'Shelf photos become a stock register',detail:'Up to five frames a sweep, read pack by pack.'},
 {Icon:Wallet,title:'Priced at what you paid',detail:'Only stock with a matched supplier payment gets a value.'},
 {Icon:FileCheck2,title:'A claim file for the surveyor',detail:'Photos with time and place, the register, and your cover.'},
];
export function SigninAside(){
 return <aside className={s.v3Aside}>
  <p className={s.v3AsideKicker}>ClaimKro</p>
  <h1 className={s.v3AsideTitle}>Know what your stock is worth, and what your cover leaves out.</h1>
  <ul className={s.v3AsideList}>{POINTS.map(({Icon,title,detail})=><li key={title}><span><Icon size={19}/></span><div><b>{title}</b><small>{detail}</small></div></li>)}</ul>
  <p className={s.v3AsideNote}>No account yet? The sample shop opens without one.</p>
 </aside>;
}
