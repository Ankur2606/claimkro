'use client';
import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, ChevronDown, Eye, EyeOff, Search, SlidersHorizontal, X } from 'lucide-react';
import { MoneyChartLazy } from './money-chart-lazy';
import { rupees } from '@/lib/money';
import s from './product.module.css';

export type TrailRow = {
  id: string;
  kind: 'in' | 'out';
  name: string;
  amount: number;
  at: string;
  day: string;
  date: string;
  short: string;
  reference: string;
  categories: string[];
  lines: { name: string; qty: number; unitCost: number }[];
};

const KIND_LABEL: Record<'in' | 'out', string> = { out: 'Supplier payment', in: 'Settlement' };

/** A ledger row answers to its merchant, its categories, its reference and its amount. */
function searchFields(row: TrailRow): string[] {
  const plain = String(Math.round(row.amount / 100));
  return [row.name, KIND_LABEL[row.kind], row.categories.join(' '), row.reference, plain, rupees(row.amount).replace(/[^0-9]/g, ''), row.short].map(field => field.toLowerCase());
}

/**
 * Every word the person types has to land in one field of the row: as a run of
 * characters, or as characters in order. Matching field by field and not across
 * the whole line is what keeps a typo on a merchant name from also matching
 * every row that happens to have a "3" somewhere in its reference.
 */
function score(fields: string[], words: string[]): number {
  let total = 0;
  for (const word of words) {
    let best = -1;
    for (const field of fields) {
      const at = field.indexOf(word);
      if (at >= 0) {
        best = Math.max(best, 100 - Math.min(at, 40));
        continue;
      }
      let cursor = 0;
      for (const character of field) {
        if (character === word[cursor]) cursor += 1;
        if (cursor === word.length) break;
      }
      if (cursor === word.length) best = Math.max(best, 12);
    }
    if (best < 0) return -1;
    total += best;
  }
  return total;
}

const day = (iso: string) => iso.slice(0, 10);
const inRange = (row: TrailRow, from: string, to: string) => (!from || row.day >= from) && (!to || row.day <= to);

// Dates are read and written day first, the way the shop reads them: 17/12/2026
// is the seventeenth of December. The state stays ISO so the filter maths is safe.
const dayFirst=(iso:string)=>iso?iso.split('-').reverse().join('/'):'';
const parseDayFirst=(text:string)=>{
  const parts=text.trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if(!parts) return null;
  const day=Number(parts[1]), month=Number(parts[2]), year=Number(parts[3]);
  if(month<1||month>12||day<1||day>31) return null;
  const probe=new Date(Date.UTC(year,month-1,day));
  if(probe.getUTCDate()!==day||probe.getUTCMonth()!==month-1) return null;
  return `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
};

export function MoneyTrail({ rows, totals, sample, register }: {
  rows: TrailRow[];
  register: { value: number; cover: number | null; date: string } | null;
  totals: { paid: number; settled: number; net: number; payments: number; settlements: number };
  sample: boolean;
}) {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<'all' | 'out' | 'in'>('all');
  const [category, setCategory] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [fromText, setFromText] = useState('');
  const [toText, setToText] = useState('');
  const commitDate = (text: string, setIso: (value: string) => void, setText: (value: string) => void) => {
    if(text.trim()===''){ setIso(''); setText(''); return; }
    const iso=parseDayFirst(text);
    if(iso){ setIso(iso); setText(dayFirst(iso)); } else { setText(''); }
  };
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [panel, setPanel] = useState(false);
  // How much room the sheet has above its button on this screen. Measured when it
  // opens so the sheet never runs off the top of the phone.
  const [room, setRoom] = useState<number | null>(null);

  const categories = useMemo(() => {
    const seen = new Map<string, number>();
    for (const row of rows) for (const name of row.categories) seen.set(name, (seen.get(name) ?? 0) + 1);
    return [...seen.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name]) => name);
  }, [rows]);

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = useMemo(() => {
    const scored: { row: TrailRow; rank: number }[] = [];
    for (const row of rows) {
      if (kind !== 'all' && row.kind !== kind) continue;
      if (category !== 'all' && !row.categories.includes(category)) continue;
      if (!inRange(row, from, to)) continue;
      const rank = words.length ? score(searchFields(row), words) : 0;
      if (rank < 0) continue;
      scored.push({ row, rank });
    }
    scored.sort((a, b) => (words.length ? b.rank - a.rank || b.row.at.localeCompare(a.row.at) : b.row.at.localeCompare(a.row.at)));
    return scored.map(entry => entry.row);
  }, [rows, kind, category, from, to, words.join(' ')]);

  const visible = showAll ? filtered : filtered.slice(0, 8);
  const filteredNet = filtered.reduce((sum, row) => sum + (row.kind === 'in' ? row.amount : -row.amount), 0);
  const money = (paise: number) => (hidden ? '••••' : rupees(paise));
  const curve = useMemo(() => {
    let running = 0;
    return [...filtered].reverse().map(row => {
      running += row.kind === 'in' ? row.amount : -row.amount;
      return { date: row.short, balance: running };
    });
  }, [filtered]);

  const active = kind !== 'all' || category !== 'all' || from !== '' || to !== '' || query.trim() !== '';
  // The count marks the hidden filters, so a filter can never quietly change the
  // list while the panel is shut. Search is visible, so it is not counted.
  const filterCount = (kind !== 'all' ? 1 : 0) + (category !== 'all' ? 1 : 0) + (from ? 1 : 0) + (to ? 1 : 0);

  const gap = register && register.cover !== null ? Math.max(0, register.value - register.cover) : null;
  const gapPct = register && register.cover !== null && register.value > 0 ? Math.round((Math.max(0, register.value - register.cover) * 1000) / register.value) / 10 : null;
  return <>
    {register && <section className={`${s.card} ${s.regBand}`} aria-label="The saved register against the cover">
      <div className={s.regBandCells}>
        <div className={s.regCell}><p className={s.eyebrow}>Stock purchase value</p><b className={s.regValue}>{money(register.value)}</b></div>
        <div className={s.regCell}><p className={s.eyebrow}>Insurance cover</p><b className={s.regValue}>{register.cover === null ? 'Not on file' : money(register.cover)}</b></div>
        <div className={s.regCell}><p className={s.eyebrow}>Value above cover</p><b className={s.regValue} data-tone={gap ? 'above' : undefined}>{gap === null ? 'Not calculated' : money(gap)}</b>{gapPct !== null && <small className={s.regPct}>{gapPct.toFixed(1)}% of the stock value</small>}</div>
      </div>
      <p className={s.regNote}>From the saved register of {register.date}. These are not derived from the transactions below: one is what the shelf was worth the day it was counted, the other is money that moved.</p>
    </section>}
    <section className={`${s.card} ${s.trailStrip}`}>
      <div className={s.trailStats}>
        <div className={s.trailStat}><p className={s.eyebrow}>Supplier payments</p><b className={s.trailStatValue}>{money(totals.paid)}</b><small>{totals.payments} on file</small></div>
        <div className={s.trailStat}><p className={s.eyebrow}>Settlements</p><b className={s.trailStatValue}>{money(totals.settled)}</b><small>{totals.settlements} on file</small></div>
        <div className={s.trailStat}><p className={s.eyebrow}>Net of these records</p><b className={s.trailStatValue}>{money(totals.net)}</b><small>Not a bank balance</small></div>
      </div>
      <button type="button" className={s.eyeToggle} onClick={() => setHidden(value => !value)} aria-pressed={hidden}>
        {hidden ? <EyeOff size={16}/> : <Eye size={16}/>}
        {hidden ? 'Show amounts' : 'Hide amounts'}
      </button>
    </section>

    <div className={s.sweepGrid}>
      <section className={`${s.card} ${s.trailLedger}`}>
        <div className={s.trailHead}>
          <h2 className={s.trailSection}>Records</h2>
          <span className={s.trailCount}>{filtered.length} of {rows.length}</span>
        </div>

        {/* One search field, one filter control. The panel is an overlay, so opening
            it never moves the band, the counts or a single row. */}
        <div className={s.trailToolbar}>
          <label className={s.trailSearch}>
            <Search size={16} aria-hidden="true"/>
            <input type="search" value={query} onChange={event => { setQuery(event.target.value); setShowAll(false); }} placeholder="Search merchant or amount" aria-label="Search records"/>
          </label>
          <div className={s.mtFilterWrap}>
          <button type="button" className={s.mtFilterBtn} aria-expanded={panel} aria-controls="mt-filter-panel" onClick={event => { const box = event.currentTarget.getBoundingClientRect(); setRoom(Math.max(200, Math.min(Math.round(window.innerHeight * 0.62), Math.round(box.top - 16)))); setPanel(value => !value); }}>
            <SlidersHorizontal size={16} aria-hidden="true"/>
            <span>Filters</span>
            {filterCount > 0 && <b className={s.mtFilterCount} aria-label={`${filterCount} filters on`}>{filterCount}</b>}
          </button>
          {panel && <>
          <button type="button" className={s.mtScrim} aria-label="Close filters" onClick={() => setPanel(false)}/>
          <div className={s.mtPanel} id="mt-filter-panel" role="dialog" aria-label="Filter records" style={room ? ({ '--mtRoom': `${room}px` } as React.CSSProperties) : undefined}>
            <div className={s.mtPanelHead}>
              <b>Filters</b>
              <button type="button" className={s.mtPanelClose} onClick={() => setPanel(false)} aria-label="Close filters"><X size={16}/></button>
            </div>
            <p className={s.mtPanelLabel}>Type</p>
            <div className={s.mtPanelChips}>
              {([['all', 'All'], ['out', 'Supplier payments'], ['in', 'Settlements']] as const).map(([key, label]) => (
                <button type="button" key={key} className={s.filterChip} data-state={kind === key ? 'active' : 'inactive'} aria-pressed={kind === key} onClick={() => { setKind(key); setShowAll(false); }}>{label}</button>
              ))}
            </div>
            {categories.length > 1 && <>
              <p className={s.mtPanelLabel}>Category</p>
              <div className={s.mtPanelChips}>
                <button type="button" className={s.filterChip} data-state={category === 'all' ? 'active' : 'inactive'} aria-pressed={category === 'all'} onClick={() => { setCategory('all'); setShowAll(false); }}>Every category</button>
                {categories.map(name => (
                  <button type="button" key={name} className={s.filterChip} data-state={category === name ? 'active' : 'inactive'} aria-pressed={category === name} onClick={() => { setCategory(name); setShowAll(false); }}>{name}</button>
                ))}
              </div>
            </>}
            <p className={s.mtPanelLabel}>Dates</p>
            <div className={s.mtPanelDates}>
              <label><span>From</span><input type="text" inputMode="numeric" placeholder="dd/mm/yyyy" value={fromText} onChange={event => { setFromText(event.target.value); const iso=parseDayFirst(event.target.value); if(iso) setFrom(iso); }} onBlur={() => commitDate(fromText, setFrom, setFromText)} aria-label="From date, day slash month slash year"/><small>{from ? dayFirst(from) : 'Any date'}</small></label>
              <label><span>To</span><input type="text" inputMode="numeric" placeholder="dd/mm/yyyy" value={toText} onChange={event => { setToText(event.target.value); const iso=parseDayFirst(event.target.value); if(iso) setTo(iso); }} onBlur={() => commitDate(toText, setTo, setToText)} aria-label="To date, day slash month slash year"/><small>{to ? dayFirst(to) : 'Any date'}</small></label>
            </div>
            <div className={s.mtPanelFoot}>
              <button type="button" className={s.trailClear} disabled={!active} onClick={() => { setQuery(''); setKind('all'); setCategory('all'); setFrom(''); setTo(''); setFromText(''); setToText(''); setShowAll(false); }}>Clear all</button>
              <button type="button" className={s.mtPanelDone} onClick={() => setPanel(false)}>{filtered.length === rows.length ? `Show all ${rows.length} records` : `Show ${filtered.length} records`}</button>
            </div>
          </div>
          </>}
          </div>
        </div>

        {visible.length === 0
          ? <p className={s.note}>No records match this view. {rows.length} records are on file.</p>
          : <ul className={s.trailList}>
            {visible.map(row => {
              const expanded = open === row.id;
              return <li key={row.id} className={s.trailItem}>
                <button type="button" className={s.trailRow} aria-expanded={expanded} onClick={() => setOpen(expanded ? null : row.id)}>
                  <span className={s.trailDate}>{row.short}</span>
                  <span className={s.trailName}>
                    <b>{row.kind === 'in' ? <ArrowDownLeft size={14} aria-hidden="true"/> : <ArrowUpRight size={14} aria-hidden="true"/>}{row.name}</b>
                    <small>{KIND_LABEL[row.kind]}{row.categories.length ? ` · ${row.categories.slice(0, 2).join(' · ')}` : ''}</small>
                  </span>
                  <span className={s.trailAmount} data-kind={row.kind}>{hidden ? '••••' : `${row.kind === 'out' ? '−' : '+'}${rupees(row.amount)}`}</span>
                  <ChevronDown size={15} className={s.trailChevron} data-open={expanded} aria-hidden="true"/>
                </button>
                {expanded && <div className={s.trailDetail}>
                  <p className={s.note}>Reference: {row.reference}</p>
                  {row.lines.map((line, index) => <div className={s.row} key={index}><span>{line.name} · {line.qty} {sample ? 'packs' : 'cartons'}</span><b>{hidden ? '••••' : `${rupees(line.unitCost)} per pack`}</b></div>)}
                  {row.lines.length === 0 && <p className={s.note}>A settlement carries no stock lines.</p>}
                </div>}
              </li>;
            })}
          </ul>}

        {filtered.length > 8 && <button type="button" className={s.trailMore} onClick={() => setShowAll(value => !value)}>{showAll ? 'Show the 8 most recent' : `Show all ${filtered.length} records`}</button>}
        <p className={s.note}>Up to 60 recent records are held here. The totals above cover every record on file{active ? `; this view nets ${hidden ? '••••' : rupees(filteredNet)} across ${filtered.length}` : ''}.</p>
      </section>

      <div className={s.sweepCards}>
        <section className={s.card}>
          <h2 className={s.trailSection}>Net movement</h2>
          <p className={s.note}>Running total across the records in this view.</p>
          {hidden ? <div className={s.trailMasked} role="img" aria-label="Amounts hidden"><EyeOff size={18} aria-hidden="true"/><span>Amounts hidden</span></div> : <MoneyChartLazy rows={curve}/>}
          <p className={s.note}>{hidden ? '••••' : rupees(filteredNet)} net across this view</p>
        </section>
      </div>
    </div>
  </>;
}
