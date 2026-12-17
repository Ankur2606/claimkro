/**
 * The landing page's pictures: shelf photographs, and cards drawn from the
 * sample shop's stored run. No app screenshots, so nothing here can go stale
 * when the app is restyled.
 */

const inr = (paise: number) => '₹' + Math.round(paise / 100).toLocaleString('en-IN');

export function ShelfPhoto({ bay, alt, caption }: { bay: 1 | 2 | 3 | 4 | 5; alt: string; caption?: string }) {
  return (
    <div className="ckl-photo">
      <div className="ckl-photo-frame">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/reference/bay-0${bay}.jpg`} alt={alt} decoding="async" />
      </div>
      {caption ? <p className="ckl-photo-cap">{caption}</p> : null}
    </div>
  );
}

export function StockCard({
  register,
  cover,
  carried,
  bandLow,
  bandHigh,
}: {
  register: number;
  cover: number;
  carried: number;
  bandLow: number;
  bandHigh: number;
}) {
  const coveredPct = ((cover / register) * 100).toFixed(1);
  const abovePct = (100 - (cover / register) * 100).toFixed(1);

  return (
    <div className="ckl-card">
      <div className="ckl-card-head">
        <span>Stock at cost</span>
        <span className="ckl-chip">Sample shop</span>
      </div>
      <p className="ckl-card-fig">{inr(register)}</p>
      <p className="ckl-card-sub">
        Register range {inr(bandLow)} to {inr(bandHigh)}
      </p>
      <div
        className="ckl-card-bar"
        role="img"
        aria-label={`${coveredPct} percent of the stock value is covered, ${abovePct} percent sits above the cover.`}
      >
        <i style={{ width: `${coveredPct}%` }} />
      </div>
      <div className="ckl-card-ends">
        <span>{inr(cover)} sum insured</span>
        <span>{inr(register)} stock at cost</span>
      </div>
      <div className="ckl-card-legend">
        <span data-tone="covered">
          {coveredPct}% covered · {inr(cover)}
        </span>
        <span data-tone="above">
          {abovePct}% above cover · {inr(carried)}
        </span>
      </div>
    </div>
  );
}

export function FactCard({ title, rows }: { title: string; rows: { label: string; value: string; tone?: 'above' }[] }) {
  return (
    <div className="ckl-card">
      <div className="ckl-card-head">
        <span>{title}</span>
        <span className="ckl-chip">Sample shop</span>
      </div>
      <dl className="ckl-card-rows">
        {rows.map((row) => (
          <div key={row.label}>
            <dt>{row.label}</dt>
            <dd data-tone={row.tone}>{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
