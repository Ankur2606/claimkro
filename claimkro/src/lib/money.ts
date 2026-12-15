/** Money is paise, integers, everywhere. Formatting is Indian lakh grouping. */
export function rupees(paise: number, opts: { paise?: boolean } = {}): string {
  const negative = paise < 0;
  const abs = Math.abs(paise);
  const whole = Math.round(abs / 100);
  const frac = abs % 100;
  const s = groupIndian(whole);
  const body = opts.paise ? `${s}.${String(frac).padStart(2, '0')}` : s;
  return `${negative ? '-' : ''}Rs ${body}`;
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
