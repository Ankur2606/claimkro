import { ShieldCheck, FolderClosed } from 'lucide-react';
import { WorkspaceNav } from './shell';
import s from './product.module.css';
import k from './skeleton.module.css';

/**
 * What a screen looks like while its data is on the way.
 *
 * Every skeleton is the real layout with the real blocks in the real places and
 * placeholder text inside them, so the page does not move when the figures land:
 * the same header, the same three metric cards in the same grid, the same card
 * edges. Nothing here is a spinner and nothing here is a blank page.
 */
export function Bar({ w = '100%', h = 14 }: { w?: string; h?: number }) {
  return <span className={k.bar} style={{ width: w, height: h }} aria-hidden="true" />;
}

function Header() {
  return (
    <header className={s.header}>
      <span className={s.brand}><ShieldCheck size={23} />ClaimKro</span>
      <WorkspaceNav active="" />
      <span className={s.docLink}><FolderClosed size={17} /><span>Documents</span></span>
    </header>
  );
}

export function WorkspaceSkeleton({ children, label = 'Loading' }: { children: React.ReactNode; label?: string }) {
  return (
    <div className={`${s.shell} ${s.workspace}`}>
      <Header />
      <main className={s.content} style={{ marginTop: 30 }} role="status" aria-live="polite" aria-busy="true">
        <p className={s.eyebrow}>{label}</p>
        {children}
      </main>
    </div>
  );
}

/** The dashboard: hero, three metric cards in their final places, tabs, cards. */
export function DashboardSkeleton() {
  return (
    <WorkspaceSkeleton label="Loading your shop">
      <div style={{ height: 54, width: '58%', marginBottom: 14 }}><Bar h={54} /></div>
      <div style={{ height: 20, width: '42%', marginBottom: 24 }}><Bar h={20} /></div>
      <div className={s.metrics}>
        {[0, 1, 2].map((i) => (
          <div key={i} className={s.metric}>
            <Bar w="52%" h={11} />
            <div style={{ marginTop: 14 }}><Bar w="66%" h={30} /></div>
            <div style={{ marginTop: 16 }}><Bar w="84%" h={11} /></div>
          </div>
        ))}
      </div>
      <div className={s.tabList} style={{ display: 'flex', gap: 18, paddingBottom: 12 }}>
        {['78px', '58px', '86px'].map((w) => <Bar key={w} w={w} h={16} />)}
      </div>
      <div className={s.sweepGrid} style={{ marginTop: 16 }}>
        <section className={s.card}>
          <Bar w="40%" h={11} />
          <div style={{ marginTop: 16 }}><Bar w="72%" h={30} /></div>
          <div style={{ marginTop: 20 }}><Bar h={10} /></div>
          {[0, 1, 2].map((i) => <div key={i} style={{ marginTop: 16 }}><Bar h={13} /></div>)}
        </section>
        <section className={s.card}>
          <div style={{ height: 34, width: '60%' }}><Bar h={34} /></div>
          <div style={{ marginTop: 14 }}><Bar w="80%" h={12} /></div>
          <div style={{ marginTop: 26, height: 120 }}><Bar h={120} /></div>
        </section>
      </div>
    </WorkspaceSkeleton>
  );
}

/** A screen that is a title, a lead and a list of rows. */
export function RowsSkeleton({ title = '42%', rows = 4, label = 'Loading' }: { title?: string; rows?: number; label?: string }) {
  return (
    <WorkspaceSkeleton label={label}>
      <div style={{ height: 48, width: title, marginBottom: 14 }}><Bar h={48} /></div>
      <div style={{ height: 18, width: '62%', marginBottom: 24 }}><Bar h={18} /></div>
      <div className={s.sweepGrid}>
        <section className={s.card}>
          <div style={{ height: 24, width: '38%' }}><Bar h={24} /></div>
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '16px 0', borderTop: '1px solid color-mix(in srgb, var(--p-white) 8%, transparent)' }}>
              <Bar w="46%" h={14} />
              <Bar w="18%" h={14} />
            </div>
          ))}
        </section>
        <section className={s.card}>
          <Bar w="52%" h={16} />
          <div style={{ marginTop: 16 }}><Bar w="70%" h={28} /></div>
          <div style={{ marginTop: 18 }}><Bar h={12} /></div>
        </section>
      </div>
    </WorkspaceSkeleton>
  );
}

/** Two cards side by side, the shape of the policy and the claim file. */
export function TwoCardSkeleton({ label = 'Loading' }: { label?: string }) {
  return (
    <WorkspaceSkeleton label={label}>
      <div style={{ height: 48, width: '44%', marginBottom: 14 }}><Bar h={48} /></div>
      <div style={{ height: 18, width: '58%', marginBottom: 24 }}><Bar h={18} /></div>
      <div className={s.sweepGrid}>
        {[0, 1].map((i) => (
          <section key={i} className={s.card}>
            <Bar w="34%" h={11} />
            <div style={{ marginTop: 16 }}><Bar w="58%" h={26} /></div>
            {[0, 1, 2].map((j) => <div key={j} style={{ marginTop: 16 }}><Bar h={13} /></div>)}
          </section>
        ))}
      </div>
    </WorkspaceSkeleton>
  );
}
