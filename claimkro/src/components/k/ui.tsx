import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * The small pieces the app is made of, so every screen is built from the same
 * few shapes: a row of underlined views, a row of filter chips, one status
 * badge, a sparkline inside a row, and a list of rows with a chevron.
 *
 * None of these decide a number. They take what a page already has.
 */

export type SegItem = { label: string; href: string; active: boolean };

/** Views of the same thing: labels with an underline, never pills. */
export function Seg({ items, label }: { items: SegItem[]; label: string }) {
  return (
    <nav className="k-seg" aria-label={label}>
      {items.map((item) => (
        <Link key={item.href} href={item.href} aria-current={item.active ? 'page' : undefined}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export type ChipItem = { label: string; href: string; active: boolean };

/** Narrowing a list that is already on screen. */
export function Chips({ items, label }: { items: ChipItem[]; label: string }) {
  return (
    <nav className="k-chips" aria-label={label}>
      {items.map((item) => (
        <Link key={item.href} href={item.href} aria-current={item.active ? 'page' : undefined}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

/** One badge, three meanings: settled or agree, waiting, not covered. */
export function Badge({ tone, children }: { tone: 'ok' | 'wait' | 'bad'; children: ReactNode }) {
  return <span className={`k-badge ${tone}`}>{children}</span>;
}

/**
 * A tiny line of a series inside a row. It draws nothing at all for fewer than
 * two values, because a sparkline of one point is a dot pretending to be a trend.
 */
export function Spark({ values, tone = 'ok' }: { values: number[]; tone?: 'ok' | 'bad' }) {
  if (values.length < 2) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || Math.abs(max) || 1;
  const points = values
    .map((v, i) => `${((i / (values.length - 1)) * 100).toFixed(1)},${(28 - ((v - min) / span) * 26).toFixed(1)}`)
    .join(' ');
  return (
    <svg className={`k-spark ${tone}`} viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export type RowItem = {
  icon: string;
  label: string;
  value?: string;
  sub?: string;
  href?: string;
  tone?: 'ok' | 'wait' | 'bad';
  badge?: string;
  spark?: number[];
};

/** The icon set: one stroke width, one 24 box, used on every screen. */
export const ICON = {
  register: 'M4 4h16v16H4zM4 10h16M10 10v10',
  pack: 'M6 3h9l3 3v15H6zM9 12h6M9 16h6',
  money: 'M4 7h16v10H4zM8 12h.01M16 12h.01',
  you: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6',
  home: 'M3 10.5 12 3l9 7.5V21H3z',
  shield: 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z',
  file: 'M7 3h7l4 4v14H7zM14 3v4h4',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l4 2',
  shop: 'M4 9h16v11H4zM4 9l2-5h12l2 5M9 20v-6h6v6',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
} as const;

export function Ico({ path, size = 20 }: { path: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={path} />
    </svg>
  );
}

const CHEVRON = 'M9 6l6 6-6 6';

/** A row that goes somewhere: icon, label, what it holds, and a chevron. */
export function Rows({ items, label }: { items: RowItem[]; label: string }) {
  return (
    <ul className="k-list" aria-label={label}>
      {items.map((item) => {
        const body = (
          <>
            <span className="k-item-ico">
              <Ico path={item.icon} size={18} />
            </span>
            <span className="k-item-body">
              <span className="k-item-label">{item.label}</span>
              {item.sub ? <span className="k-item-sub">{item.sub}</span> : null}
            </span>
            {item.spark ? <Spark values={item.spark} tone={item.tone === 'bad' ? 'bad' : 'ok'} /> : null}
            {item.badge ? <Badge tone={item.tone ?? 'ok'}>{item.badge}</Badge> : null}
            {item.value ? <span className="k-item-value">{item.value}</span> : null}
            {item.href ? (
              <span className="k-item-chev">
                <Ico path={CHEVRON} size={16} />
              </span>
            ) : null}
          </>
        );
        return (
          <li key={`${item.label}-${item.value ?? ''}`} className="k-item">
            {item.href ? (
              <Link href={item.href} className="k-item-link">
                {body}
              </Link>
            ) : (
              <span className="k-item-link">{body}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** A heading over a group of rows, with the hairline the list already draws. */
export function GroupLabel({ children }: { children: ReactNode }) {
  return <p className="k-label k-group">{children}</p>;
}
