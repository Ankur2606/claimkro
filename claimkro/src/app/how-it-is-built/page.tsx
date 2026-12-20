import { Mark } from '@/components/mark';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { SampleShopDoor } from '@/components/product/sample-door';
import s from '@/components/product/product.module.css';

export const metadata = { title: 'How it is built · ClaimKro' };

/**
 * The page a judge opens when they want to see the wiring rather than hear about
 * it. Every diagram is the one drawn from this code, and every screen below is a
 * capture of this deployment, taken at the width it is captioned with.
 */
const SHOTS = [
  { src: '/build/app-home.png', alt: 'The home screen at laptop width: stock at cost, the cover against it, and the checklist', caption: 'Home, laptop width. The register, the cover and the gap between them.' },
  { src: '/build/app-home-phone.png', alt: 'The home screen on a phone', caption: 'The same screen on a phone, 390 wide.', phone: true },
  { src: '/build/app-sweep.png', alt: 'The shelf sweep screen with the camera frame open', caption: 'Scan. Five frames a sweep, each hashed on the phone before it leaves.' },
  { src: '/build/app-claim.png', alt: 'A built claim file with the checks beside it', caption: 'A claim file built from the saved register, with its checks on the right.' },
  { src: '/build/app-account.png', alt: 'The account screen with identity and install', caption: 'Account. The verified owner, the shop details and the export.' },
];

const CODE_AND_MODEL = [
  { what: 'The catalogue match and the supplier cost', who: 'Code', detail: 'The reader names what it sees. The register is matched and priced by the functions in src/lib/harness.' },
  { what: 'The valuation and the cap on a line', who: 'Code', detail: 'Every rupee is arithmetic over the saved register, the sum insured and the policy terms.' },
  { what: 'The seven checks on a claim file', who: 'Code', detail: 'Each check and every sentence it prints lives in src/lib/product, and none of them ask a model.' },
  { what: 'Reading a shelf photo', who: 'Model', detail: 'Gemini reads packs, rows and colours. It may not price, may not name a product as fact, and may not accept a line.' },
  { what: 'The loss photo check', who: 'Model', detail: 'It answers whether the photo is consistent with the declared loss. It never changes a quantity or an amount.' },
];

export default function HowItIsBuilt() {
  return (
    <div className={s.shell}>
      <header className={s.header}>
        <Link href="/" className={s.brand}><Mark size={26} />ClaimKro</Link>
        <span className={s.headLinks}>
          <Link href="/walkthrough">Walkthrough</Link>
          <Link href="/gallery">Gallery</Link>
          <Link href="/signin" className={s.outline}>Sign in <ArrowRight size={16} /></Link>
        </span>
      </header>
      <main className={s.content} style={{ marginTop: 36 }}>
        <div style={{ marginBottom: 22 }}>
          <Link href="/" className={s.outline}><ArrowLeft size={16} /> Back to the front page</Link>
        </div>
        <section className={s.gSection}>
          <div className={s.gHead}>
            <p className={s.eyebrow}>How it is built</p>
            <h1 className={s.hero} style={{ maxWidth: 'none' }}>The wiring, from the phone to the sealed file.</h1>
            <p className={s.lead}>Three diagrams drawn from this code, and the app itself as this deployment serves it. Open any diagram full size to read the nodes.</p>
          </div>
        </section>

        <section className={s.gSection}>
          <div className={s.gHead}>
            <h2>The path a shelf photo takes</h2>
            <p className={s.note}>Five stages: the phone capture, the integrity check on arrival, the server sweep, the owner&rsquo;s confirmation, and the claim file. The loss photo check sits below the line because it justifies a claim and never sets an amount.</p>
          </div>
          <div className={s.gDiagrams}>
            <a href="/diagrams/system.png" className={s.gFig}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/diagrams/system.png" alt="The deployed workflow from shelf frame to sealed claim" loading="lazy" />
              <figcaption>From shelf frame to sealed claim</figcaption>
            </a>
          </div>
        </section>

        <section className={s.gSection}>
          <div className={s.gHead}>
            <h2>The harness, node by node</h2>
            <p className={s.note}>Ten nodes compiled into a graph. Retries sit on extraction only, abstention can fire from three places, and every other edge is unconditional, so a run ends at a sealed register or at an abstention. It never ends half priced.</p>
          </div>
          <div className={s.gDiagrams}>
            <a href="/diagrams/graph.png" className={s.gFig}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/diagrams/graph.png" alt="The LangGraph harness with every node and edge" loading="lazy" />
              <figcaption>The harness, every node and edge</figcaption>
            </a>
          </div>
        </section>

        <section className={s.gSection}>
          <div className={s.gHead}>
            <h2>Checks as gates</h2>
            <p className={s.note}>A line reaches a rupee figure only after it passes a gate. A gate that fails turns the line into a question for the merchant rather than deleting it.</p>
          </div>
          <div className={s.gDiagrams}>
            <a href="/diagrams/gates.png" className={s.gFig}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/diagrams/gates.png" alt="The harness with its policy checks as gates" loading="lazy" />
              <figcaption>The harness, with its checks as gates</figcaption>
            </a>
          </div>
        </section>

        <section className={s.gSection}>
          <div className={s.gHead}>
            <h2>The app, as it runs now</h2>
            <p className={s.note}>Every screen below is a capture of this deployment. Nothing here is a mockup.</p>
          </div>
          <div className={s.gApp}>
            {SHOTS.map((shot) => (
              <figure key={shot.src} className={`${s.gFig} ${shot.phone ? s.gPhone : ''}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={shot.src} alt={shot.alt} loading="lazy" />
                <figcaption>{shot.caption}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className={s.gSection}>
          <div className={s.gHead}>
            <h2>What is code, and what is a model</h2>
            <p className={s.note}>Three model calls exist in this build. Each one reads something and reports what it saw. None of them decides money, and none of them decides whether an event happened.</p>
          </div>
          <div className={s.card}>
            {CODE_AND_MODEL.map((row) => (
              <div key={row.what} className={s.row}>
                <span>{row.what}</span>
                <b>{row.who}</b>
                <p className={s.note} style={{ flexBasis: '100%' }}>{row.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className={`${s.card} ${s.gClose}`}>
          <div>
            <h2>See it with real numbers</h2>
            <p className={s.note}>The sample shop opens with its register, policy and money trail in place.</p>
          </div>
          <div className={s.endActions}>
            <Link href="/walkthrough" className={s.outline}>Walkthrough</Link>
            <SampleShopDoor compact label="Start with a sample shop" />
          </div>
        </section>
      </main>
    </div>
  );
}
