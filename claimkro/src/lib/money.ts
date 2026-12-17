/** Money is paise, integers, everywhere. Formatting is Indian lakh grouping. */
export function rupees(paise: number, opts: { paise?: boolean } = {}): string {
  const abs = Math.abs(paise);
  const frac = Math.round(abs % 100);
  // paise show when the figure has them, and never when it does not, so a page
  // cannot look precise about one figure and rounded about the one beside it
  const showPaise = opts.paise ?? frac !== 0;
  const whole = showPaise ? Math.floor(abs / 100) : Math.round(abs / 100);
  const s = groupIndian(whole);
  const body = showPaise ? `${s}.${String(frac).padStart(2, '0')}` : s;
  // a true minus sign goes before the mark (−₹13,096.80), and a value that rounds
  // to nothing carries no sign at all, so a zero variance never prints as minus zero
  const sign = paise < 0 && (whole !== 0 || frac !== 0) ? '\u2212' : '';
  // the rupee sign, then a non breaking space so the mark keeps its digits at
  // every width
  return `${sign}\u20B9\u00A0${body}`;
}

export function groupIndian(n: number): string {
  const s = Math.round(Math.abs(n)).toString();
  if (s.length <= 3) return s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3);
  return `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}`;
}

export function pct(x: number, digits = 2): string {
  return `${(x * 100).toFixed(digits)}%`;
}

export function toPaise(rupeeValue: number): number {
  return Math.round(rupeeValue * 100);
}

export function fromPaise(paise: number): number {
  return paise / 100;
}
