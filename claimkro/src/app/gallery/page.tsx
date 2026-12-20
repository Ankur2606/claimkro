import { Mark } from '@/components/mark';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { SampleShopDoor } from '@/components/product/sample-door';
import s from '@/components/product/product.module.css';
export const metadata={title:'Gallery · ClaimKro'};

/**
 * The team's assets in one place: the shop photographs, the five test photos the
 * reader is shown, the app as it looks now, the diagrams and the mark. Linked
 * from the front door's header and footer rather than crowding it.
 */
const SHOP=[
 {src:'/gallery/shelf-and-register.jpg',alt:'A kirana shelf at night with a phone on the counter showing a count',caption:'The shelf and the count it should match',wide:true},
 {src:'/gallery/phone-in-hand.jpg',alt:'A phone showing a count, held in a hand inside a shop',caption:'The app in the shop',tall:true},
 {src:'/gallery/store-counter-portrait.jpg',alt:'A shopkeeper looking at a phone at the counter',caption:'The counter, upright',tall:true},
 {src:'/gallery/store-shelf-scan.jpg',alt:'A shopkeeper photographing a shelf with a phone',caption:'One frame per shelf'},
 {src:'/gallery/store-counter.jpg',alt:'A shopkeeper at the counter of a kirana shop',caption:'The counter'},
 {src:'/gallery/store-storeroom.jpg',alt:'Sacks and cartons stacked in a shop storeroom',caption:'The storeroom stock'},
];
const TESTS=[
 {src:'/gallery/test-01-good-light.jpg',name:'Good light',should:'Read every row with high confidence and ask nothing.'},
 {src:'/gallery/test-02-low-light.jpg',name:'Low light',should:'Read the lit rows and ask about the shadowed ones rather than guess.'},
 {src:'/gallery/test-03-angle.jpg',name:'At an angle',should:'Follow the shelves on a diagonal and invent nothing outside the frame.'},
 {src:'/gallery/test-04-gaps.jpg',name:'Gaps on the shelf',should:'Read what is there and treat bare board as absent stock.'},
 {src:'/gallery/test-05-not-a-shelf.jpg',name:'Not a shelf',should:'Refuse. A wall and a switchboard hold no stock.'},
];
export default function Gallery(){
 return <div className={s.shell}><header className={s.header}><Link href="/" className={s.brand}><Mark size={26}/>ClaimKro</Link><span className={s.headLinks}><Link href="/walkthrough">Walkthrough</Link><Link href="/signin" className={s.outline}>Sign in <ArrowRight size={16}/></Link></span></header>
 <main className={s.content} style={{marginTop:36}}>
  {/* The gallery is a side room, so it carries its own way back to the front
      door at the top of the page and not only in the brand mark. */}
  <div style={{marginBottom:22}}><Link href="/" className={s.outline}><ArrowLeft size={16}/> Back to the front page</Link></div>
  <p className={s.eyebrow}>Gallery</p><h1 className={s.hero} style={{fontSize:'clamp(36px,5vw,64px)',maxWidth:'none'}}>Inside ClaimKro.</h1>
  <p className={s.lead}>The shop, the photos the reader is tested on, the app as it looks today, and how the pieces fit together.</p>

  <section className={s.gSection}><div className={s.gHead}><h2>The shop</h2><p className={s.note}>Illustrative photographs made for this demo. They are not a customer&rsquo;s shop.</p></div>
   <div className={s.gShop}>{SHOP.map(p=><figure key={p.src} className={s.gFig} data-wide={p.wide?'1':undefined} data-tall={p.tall?'1':undefined}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={p.src} alt={p.alt} loading="lazy"/><figcaption>{p.caption}</figcaption></figure>)}</div>
  </section>

  <section className={s.gSection}><div className={s.gHead}><h2>Five test photos for the reader</h2><p className={s.note}>Shown in this order: good light first, the hard ones next, the wall last so the refusal reads as a deliberate check.</p></div>
   <div className={s.gTests}>{TESTS.map((t,i)=><figure key={t.src} className={s.gTest}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={t.src} alt={`Test photo ${i+1}: ${t.name}`} loading="lazy"/><figcaption><b><span>{i+1}</span>{t.name}</b><small>{t.should}</small></figcaption></figure>)}</div>
  </section>

  <section className={s.gSection}><div className={s.gHead}><h2>The app</h2><p className={s.note}>The sample shop&rsquo;s home screen, on a laptop and on a phone.</p></div>
   <div className={s.gApp}><figure className={s.gFig}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/gallery/app-desktop-1440.png" alt="ClaimKro home screen on a laptop: stock at cost, cover and the gap" loading="lazy"/><figcaption>Laptop · 1440 wide</figcaption></figure><figure className={`${s.gFig} ${s.gPhone}`}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/gallery/app-phone-390.png" alt="ClaimKro home screen on a phone" loading="lazy"/><figcaption>Phone · 390 wide</figcaption></figure></div>
  </section>

  <section className={s.gSection}><div className={s.gHead}><h2>How it fits together</h2><p className={s.note}>Open either diagram full size.</p></div>
   <div className={s.gDiagrams}><a href="/diagrams/system.png" className={s.gFig}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/diagrams/system.png" alt="System architecture, browser to database" loading="lazy"/><figcaption>System architecture, browser to database</figcaption></a><a href="/diagrams/gates.png" className={s.gFig}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/diagrams/gates.png" alt="The harness with its policy checks as gates" loading="lazy"/><figcaption>The harness, with its checks as gates</figcaption></a></div>
  </section>

  <section className={s.gSection}><div className={s.gHead}><h2>The mark</h2><p className={s.note}>Shelves and a register line, on green and on paper.</p></div>
   <div className={s.gMarks}><span data-tone="em">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/gallery/mark-mint.svg" alt="ClaimKro mark on green"/></span><span data-tone="paper">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/gallery/mark-ink.svg" alt="ClaimKro mark on paper"/></span></div>
  </section>

  <section className={`${s.card} ${s.gClose}`}><div><h2>See it with real numbers</h2><p className={s.note}>The sample shop opens with its register, policy and money trail in place.</p></div><div className={s.endActions}><Link href="/walkthrough" className={s.outline}>Walkthrough</Link><SampleShopDoor compact label="Start with a sample shop"/></div></section>
 </main></div>;
}
