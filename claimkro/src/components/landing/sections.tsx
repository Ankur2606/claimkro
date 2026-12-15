import Link from 'next/link';
import { COPY, DISCLAIMER } from '@/lib/copy';

export function Refusals({ sampled }: { sampled: number }) {
  return (
    <section className="paper tint sec">
      <div className="shell">
        <h2>{COPY.refuses.h}</h2>
        <div className="cells2" style={{ marginTop: 32 }}>
          {COPY.refuses.items.map((item, i) => (
            <div key={item.h}>
              <h3>{item.h}</h3>
              <p>{i === 1 ? item.p.replace('Three of the ten', `${sampled === 3 ? 'Three' : String(sampled)} of the ten`) : item.p}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Proof({ proof, latency, tokens }: { proof: { recall_pct: number; sku_precision_pct: number; variance_median_pct: number; abstain_pct: number }; latency: number; tokens: number }) {
  return (
    <section className="paper sec" id="proof">
      <div className="shell">
        <h2>{COPY.proof.h}</h2>
        <div className="proof4">
          <div><div className="k">LINE ITEM RECALL</div><div className="v">{proof.recall_pct}%</div></div>
          <div><div className="k">SKU MATCH PRECISION</div><div className="v">{proof.sku_precision_pct}%</div></div>
          <div><div className="k">MEDIAN RUPEE VARIANCE</div><div className="v">{proof.variance_median_pct}%</div></div>
          <div><div className="k">ABSTAIN RATE</div><div className="v">{proof.abstain_pct}%</div></div>
        </div>
        <p style={{ maxWidth: '70ch' }}>{COPY.proof.body}</p>
        <div className="rows" style={{ marginTop: 24 }}>
          {COPY.proof.rows.map((r) => <div key={r}>{r}</div>)}
          <div>Last run: {latency} ms, {tokens} tokens, read live from the run itself</div>
        </div>
        <p style={{ marginTop: 24 }}>
          <Link href="/demo/proof">{COPY.proof.link} →</Link>
        </p>
      </div>
    </section>
  );
}

export function Who() {
  return (
    <section className="paper tint sec">
      <div className="shell">
        <h2>{COPY.who.h}</h2>
        <p style={{ fontSize: 18, lineHeight: '28px', maxWidth: '60ch' }}>{COPY.who.lead}</p>
        <div className="grid3" style={{ marginTop: 32 }}>
          {COPY.who.cols.map((c) => (
            <div key={c.k} style={{ borderLeft: '1px solid var(--rule-strong)', paddingLeft: 20 }}>
              <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: '.06em', color: 'var(--ink-2)' }}>{c.k}</div>
              <p style={{ marginTop: 10 }}>{c.v}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Close() {
  return (
    <section className="paper sec tall" style={{ textAlign: 'center' }}>
      <div className="shell" style={{ maxWidth: 720 }}>
        <h2>{COPY.close.h}</h2>
        <div style={{ display: 'flex', gap: 16, justifyContent: 'center', marginTop: 28, flexWrap: 'wrap' }}>
          <Link href="/demo" style={{ background: 'var(--cover)', color: 'var(--paper-0)', padding: '12px 20px', borderRadius: 3, textDecoration: 'none', fontSize: 14 }}>
            {COPY.close.primary}
          </Link>
          <Link href="/one-pager" style={{ border: '1px solid var(--rule-strong)', color: 'var(--ink-0)', padding: '12px 20px', borderRadius: 3, textDecoration: 'none', fontSize: 14 }}>
            {COPY.close.secondary}
          </Link>
        </div>
        <p style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--ink-2)', marginTop: 24 }}>{COPY.close.note}</p>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="foot">
      <div className="shell">
        <div className="cols">
          {COPY.footer.lines.map((l) => <div key={l}>{l}</div>)}
          <div>
            {COPY.footer.links.map((l) => <Link key={l.label} href={l.href}>{l.label}</Link>)}
            <Link href="/policy">Policy</Link>
            <Link href="/sources">Sources</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
          </div>
        </div>
        <p className="disclaimer">{DISCLAIMER}</p>
      </div>
    </footer>
  );
}
