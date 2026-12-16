import { TopBar, SiteFooter } from '@/components/k/chrome';

export const dynamic = 'force-dynamic';

/**
 * One place for the team. A photograph, a role and the two addresses are empty
 * strings until they arrive, so filling them is data and not a layout change.
 */
const TEAM = [
  { name: 'Bhavya Pratap Singh Tomar', initials: 'BT', photo: '', role: '', linkedin: '', github: '' },
  { name: 'Ayush', initials: 'A', photo: '', role: '', linkedin: '', github: '' },
  { name: 'Bhavya Madan', initials: 'BM', photo: '', role: '', linkedin: '', github: '' },
];

export default function About() {
  return (
    <div className="k-page">
      <TopBar link="The product" href="/demo" />

      <h1 className="k-d2" style={{ marginTop: 32 }}>Three of us, one register.</h1>
      <p className="k-body" style={{ marginTop: 14, color: 'var(--ink2)' }}>
        Team Leviathan built ClaimKro for the Paytm Build for India challenge. The frames below are empty
        because nobody has sent a photograph, the role lines are empty because the roles were never stated,
        and the links are labelled slots because the addresses are not known.
      </p>

      <ul className="k-rows" style={{ marginTop: 36, listStyle: 'none' }}>
        {TEAM.map((p) => (
          <li key={p.name} style={{ padding: '24px 0', borderBottom: '1px solid var(--line)', display: 'flex', gap: 16 }}>
            <span
              aria-hidden="true"
              style={{
                width: 72, height: 88, flex: '0 0 72px',
                border: '1px solid var(--line)', background: 'var(--sunk)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: 'var(--serif)', fontSize: 22, color: 'var(--ink3)',
              }}
            >
              {p.initials}
            </span>
            <span style={{ flex: 1 }}>
              <span style={{ display: 'block', fontSize: 15, lineHeight: '20px' }}>{p.name}</span>
              <span className="k-sec" style={{ display: 'block', marginTop: 2, color: 'var(--ink3)' }}>
                {p.role || 'Role not given'}
              </span>
              <span style={{ display: 'flex', gap: 18, marginTop: 10, fontSize: 11, color: 'var(--ink3)' }}>
                {p.linkedin ? <a href={p.linkedin} style={{ borderBottom: '1px solid var(--line)' }}>LinkedIn</a>
                  : <span style={{ borderBottom: '1px solid var(--line)' }}>LinkedIn slot</span>}
                {p.github ? <a href={p.github} style={{ borderBottom: '1px solid var(--line)' }}>GitHub</a>
                  : <span style={{ borderBottom: '1px solid var(--line)' }}>GitHub slot</span>}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <p className="k-sec" style={{ marginTop: 18 }}>
        Photo, role and links are empty on purpose. An empty slot that says it is empty is honest. A stock
        photograph of somebody else would not be.
      </p>

      <SiteFooter />
    </div>
  );
}
