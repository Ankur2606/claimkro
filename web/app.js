const fmt = (n) => 'Rs ' + Number(Math.round(n || 0)).toLocaleString('en-IN');
const pct = (n) => (Number(n) * 100).toFixed(1) + '%';
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
let state = null;

function showTab(name) {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === name));
  if (name === 'proof') loadProof();
  if (name === 'claim') loadClaim();
}
document.querySelectorAll('#tabs button').forEach(b => {
  b.onclick = () => { location.hash = b.dataset.tab; showTab(b.dataset.tab); };
});
window.addEventListener('hashchange', () => showTab(location.hash.slice(1) || 'shelf'));

async function refresh() {
  state = await (await fetch('/api/state')).json();
  render();
}

function render() {
  const s = state;
  document.getElementById('merchant').textContent = `${s.merchant.name}, ${s.merchant.city}  \u00b7  Paytm MID ${s.merchant.mid}`;
  document.getElementById('foot').textContent =
    'Money decisions are computed in Python: register value, error band, average clause, raised cover. The agent makes the reconciliation judgment.';

  const nPhotos = s.scan ? s.scan.photos : 0;
  document.getElementById('weekMeta').textContent = s.scan
    ? `${nPhotos} shelves captured, summed into one register. ${s.lines.length} lines.`
    : 'Three shelves, in this order: Storeroom, Counter, Back shelf.';
  document.getElementById('ticks').innerHTML = [0, 1, 2]
    .map(i => `<i class="${i < nPhotos ? 'done' : (i === nPhotos ? 'current' : '')}"></i>`).join('');

  const names = ['Storeroom', 'Counter', 'Back shelf'];
  document.getElementById('tiles').innerHTML = s.scan
    ? names.slice(0, nPhotos).map((n, i) => `
      <div class="tile">
        <img src="/api/photo/${s.scan.id}?idx=${i}" alt="${n}" />
        <div class="tilecap"><span>${n}</span><span>${esc((s.scan.captured_at || '').slice(11, 16))} UTC</span><span>${esc((s.scan.run_id || '').slice(0, 8))}</span></div>
      </div>`).join('')
    : '<p class="micro">No captures yet. Scan the week to build this week\u2019s register.</p>';
  document.getElementById('sweepNote').textContent = s.scan
    ? `Sweep ${s.scan.run_id} \u00b7 ${s.provider} \u00b7 every line traces to the shelf it came from`
    : '';

  const tb = document.querySelector('#linesTable tbody');
  tb.innerHTML = (s.lines || []).map(l => {
    const held = l.review;
    return `<tr class="${held ? 'rowheld' : ''}">
      <td><span class="sku">${esc(l.sku || 'unplaced')}</span><span class="code">${esc((l.raw || '').slice(0, 22))}</span></td>
      <td class="c">${esc(l.shelf || 'S')}</td>
      <td class="r">${held ? '&mdash;' : l.qty}</td>
      <td class="r">${held ? '&mdash;' : fmt(l.cost_rupees)}</td>
      <td class="r">${held ? '&mdash;' : fmt(l.value_rupees)}</td>
      <td>${held ? '<span class="chip HELD">held</span>'
        : `<div class="conf"><div class="confbar"><span class="${l.confidence < 0.7 ? 'ask' : ''}" style="width:${Math.round(l.confidence * 100)}%"></span></div><span class="mono">${l.confidence.toFixed(2)}</span></div>`}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="6" class="micro">No lines yet.</td></tr>';
  document.getElementById('lineCount').textContent = s.lines.length ? `${s.lines.length} lines` : '';

  document.getElementById('questionCard').innerHTML = (s.questions || []).length
    ? `<div class="qcard">
         <p class="micro">Ask the owner</p>
         <p class="q">${esc(s.questions[0])}</p>
         <div class="cands"><span class="cand">Don\u2019t know</span><span class="cand">Answer by voice</span></div>
         <p class="micro">Held lines stay out of the register until he answers.</p>
       </div>`
    : '';

  renderRegister(s);
}

function renderRegister(s) {
  const p = s.policy, v = s.valuation, c = s.cover || {};
  document.getElementById('psPolicy').textContent = 'Policy ' + p.policy_no;
  document.getElementById('psProduct').textContent = 'Fire, shop and stock';
  document.getElementById('psCover').textContent = 'Cover ' + fmt(p.sum_insured_rupees);
  document.getElementById('psBasis').textContent = 'Register basis: highest point in the month';
  document.getElementById('psPlaced').textContent = 'Placed by Paytm Insurance Broking, IRDAI reg 700';
  document.getElementById('asOf').textContent = 'As of ' + new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST';

  const band = document.getElementById('band');
  if (!v || v.abstained) {
    band.innerHTML = `<text x="0" y="110" font-family="Geist Mono" font-size="13" fill="#7A7768">${v ? esc(v.abstain_reason) : 'No register yet.'}</text>`;
    document.getElementById('bandSentence').textContent = '';
    document.getElementById('arith').textContent = '';
    document.getElementById('stamp').style.display = 'none';
  } else {
    drawBand(band, v);
    const carried = v.carried_on_total_loss_rupees ?? v.merchant_borne_rupees;
    document.getElementById('bandSentence').textContent = carried > 0
      ? `On a total loss he carries ${fmt(carried)} himself. On a claim for the full register value, the average clause deduction is ${fmt(v.average_clause_deduction_rupees ?? v.merchant_borne_rupees)}.`
      : `Inside the ${p.forgiveness_pct}% band, so a total loss is paid in full.`;
    document.getElementById('stamp').style.display = v.value_rupees > v.stated_rupees ? 'flex' : 'none';

    const ratio = v.stated_rupees / v.value_rupees;
    const covered = Math.max(0, Math.min(1, ratio / (1 - p.forgiveness_pct / 100)));
    const lowRatio = v.stated_rupees / v.band_rupees[0];
    const past = ratio < 1 - p.forgiveness_pct / 100;
    document.getElementById('arith').textContent =
      `cover       ${fmt(v.stated_rupees)}\n` +
      `register    ${fmt(v.value_rupees)}\n` +
      `band        ${fmt(v.band_rupees[0])} - ${fmt(v.band_rupees[1])}\n\n` +
      `cover is ${(ratio * 100).toFixed(1)}% of stock, shortfall ${v.shortfall_pct.toFixed(2)}%\n\n` +
      `${(ratio * 100).toFixed(1)}% is ${past ? 'past' : 'inside'} the ${p.forgiveness_pct}% band, so the deduction applies ${past ? 'in full' : 'not at all'}: applied ratio ${covered.toFixed(3)}.\n\n` +
      `At the register's low end, ${fmt(v.band_rupees[0])}, cover would be ${(lowRatio * 100).toFixed(0)}% of stock and the band would absorb it.\nAt the register's best estimate it does not.`;
  }

  const verdicts = { match: 'MATCHED', shortfall: 'SHRINKAGE', timing: 'TIMING', unrecorded: 'UNRECORDED', pending: 'HELD' };
  document.querySelector('#recTable tbody').innerHTML = (s.reconciliation || []).map(r => `
    <tr><td><span class="sku">${esc(r.sku)}</span></td>
      <td class="r">${r.verdict === 'pending' ? '&mdash;' : r.shelf}</td><td class="r">${r.expected}</td>
      <td class="r">${r.verdict === 'pending' ? '&mdash;' : (r.variance > 0 ? '+' : '') + r.variance}</td>
      <td class="r">${r.verdict === 'pending' ? '&mdash;' : fmt(r.variance_rupees)}</td>
      <td><span class="chip ${verdicts[r.verdict] || 'NOTDECLARED'}">${(verdicts[r.verdict] || 'not declared').toLowerCase()}</span></td></tr>`).join('')
    || '<tr><td colspan="6" class="micro">Nothing reconciled yet.</td></tr>';
  document.getElementById('recNote').textContent =
    'Variance is shelf count against the ledger after allowing for sales and delivery timing. It is a question for the owner, not an accusation.';

  document.getElementById('raiseBtn').textContent = v && !v.abstained ? `Raise cover to ${fmt(v.proposed_rupees)}` : 'Raise cover';
  const chip = document.getElementById('signedChip');
  if (c.raise_signed_at) {
    chip.hidden = false;
    chip.textContent = 'Signed by owner, ' + new Date(c.raise_signed_at + 'Z').toLocaleString('en-IN',
      { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' IST';
  } else if (c.raise_requested_rupees) {
    chip.hidden = false;
    chip.textContent = `Awaiting owner signature for ${fmt(c.raise_requested_rupees)}`;
  } else { chip.hidden = true; }
}

function drawBand(svg, v) {
  const W = 1000, H = 220, axis = 120, pad = 60;
  const top = Math.max(v.value_rupees, v.stated_rupee_hi || 0, v.stated_rupees, v.band_rupees[1]) * 1.04;
  const x = (val) => pad + (val / top) * (W - pad * 2);
  const xc = x(v.stated_rupees), xr = x(v.value_rupees);
  const xlo = x(v.band_rupees[0]), xhi = x(v.band_rupees[1]);
  const gapAmt = Math.max(0, v.value_rupees - v.stated_rupees);
  const mid = (xc + xr) / 2;
  svg.innerHTML = `
    <defs><pattern id="h" width="8" height="8" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
      <line x1="0" y1="0" x2="0" y2="8" stroke="#9E2B20" stroke-width="1"/></pattern></defs>
    <line x1="${pad}" y1="${axis}" x2="${W - pad}" y2="${axis}" stroke="#C9C2B0" stroke-width="1"/>
    ${gapAmt > 0 ? `<rect x="${xc}" y="${axis}" width="${Math.max(0, xr - xc)}" height="22" fill="#F6E4E0"/>
    <rect x="${xc}" y="${axis}" width="${Math.max(0, xr - xc)}" height="22" fill="url(#h)" opacity="0.6"/>` : ''}
    <text x="${mid}" y="${axis - 34}" font-family="Geist Mono" font-size="30" fill="#9E2B20" text-anchor="middle">${fmt(gapAmt)}</text>
    <text x="${mid}" y="${axis - 14}" font-family="Geist Mono" font-size="11" letter-spacing="1.5" fill="#9E2B20" text-anchor="middle">GAP NOT COVERED  ${v.shortfall_pct.toFixed(2)}%</text>
    <line x1="${xc}" y1="${axis - 7}" x2="${xc}" y2="${axis + 7}" stroke="#0F4C3A" stroke-width="2"/>
    <line x1="${xr}" y1="${axis - 7}" x2="${xr}" y2="${axis + 7}" stroke="#17160F" stroke-width="2"/>
    <text x="${xc}" y="${axis + 34}" font-family="Geist Mono" font-size="11" fill="#0F4C3A" text-anchor="middle">Cover you bought</text>
    <text x="${xc}" y="${axis + 49}" font-family="Geist Mono" font-size="12" fill="#0F4C3A" text-anchor="middle">${fmt(v.stated_rupees)}</text>
    <text x="${xr}" y="${axis + 34}" font-family="Geist Mono" font-size="11" fill="#17160F" text-anchor="middle">Stock you hold</text>
    <text x="${xr}" y="${axis + 49}" font-family="Geist Mono" font-size="12" fill="#17160F" text-anchor="middle">${fmt(v.value_rupees)}</text>
    <path d="M${xlo} ${axis + 74} L${xlo} ${axis + 66} L${xhi} ${axis + 66} L${xhi} ${axis + 74}"
          fill="none" stroke="#7A7768" stroke-width="1"/>
    <text x="${xlo}" y="${axis + 90}" font-family="Geist Mono" font-size="11" fill="#7A7768" text-anchor="middle">${fmt(v.band_rupees[0])}</text>
    <text x="${xhi}" y="${axis + 90}" font-family="Geist Mono" font-size="11" fill="#7A7768" text-anchor="middle">${fmt(v.band_rupees[1])}</text>
    <text x="${(xlo + xhi) / 2}" y="${axis + 90}" font-family="Geist Mono" font-size="11" fill="#7A7768" text-anchor="middle">register range</text>`;
}

// ---------------- claim ----------------
function renderClaim(d) {
  const pack = d.pack;
  document.getElementById('manifestCount').textContent = `${pack.evidence.length} files`;
  document.getElementById('manifest').innerHTML = pack.evidence.map(e => `
    <div class="mrow">
      <span class="mtype">${esc(e.kind.replace('_', ' '))}</span>
      <span><span class="mname">${esc(e.file)}</span>
        <span class="mhash">${e.sha256 ? 'SHA-256 ' + e.sha256.slice(0, 8) : esc(e.outcome || '')}</span></span>
      <span class="mtime">${esc((e.captured || '').replace('T', ' ').slice(0, 16))}</span>
    </div>`).join('');

  const h = pack.surveyor_handoff;
  document.getElementById('handoff').innerHTML = `
    <h3>Handoff note</h3>
    <p>${esc(h.what_this_is)}</p>
    <p><strong>Policy</strong> ${esc(pack.policy.insurer)} ${esc(pack.policy.policy_no)}, sum insured ${fmt(pack.policy.sum_insured_rupees)}, cover ${esc(pack.policy.cover_from)} to ${esc(pack.policy.cover_to)}.</p>
    <p><strong>Register</strong> ${fmt(pack.register.value_rupees)} (band ${fmt(pack.register.band_rupees[0])} to ${fmt(pack.register.band_rupees[1])}). ${esc(pack.register.basis)}.</p>
    <p><strong>Timeline</strong> ${h.clocks.join('; ')}.</p>
    <p><strong>Not decided here</strong> ${h.open_questions.join('; ')}.</p>
    <p><em>${esc(h.mandate)}</em></p>`;

  const checks = pack.checks || [];
  document.getElementById('checkSummary').textContent =
    pack.headline && pack.headline.flags.length ? `${pack.headline.flags.length} flagged` : 'all clear';
  document.getElementById('checkRows').innerHTML = checks.map(c => `
    <div class="crow ${c.result === 'FLAG' ? 'flagged' : ''}">
      <span class="cname">${esc(c.name.replace(/_/g, ' '))}</span>
      <span class="cres ${c.result}">${c.result}</span>
      ${c.result === 'FLAG' ? `<span class="creason">${esc(c.reason)}</span>` : ''}
    </div>`).join('');

  const primary = document.getElementById('sealBtn');
  const route = document.getElementById('routeBtn');
  if (pack.headline && pack.headline.needs_surveyor) {
    primary.textContent = 'Route to surveyor';
    primary.onclick = () => act(`/api/claim/${d.claim_id}/route`, 'sealBtn', 'Routing...');
    route.hidden = true;
  } else {
    primary.textContent = 'Seal pack';
    primary.onclick = () => act(`/api/claim/${d.claim_id}/seal`, 'sealBtn', 'Sealing...');
    route.hidden = true;
  }
  document.getElementById('zipBtn').hidden = false;
  document.getElementById('zipBtn').href = `/api/pack/${d.claim_id}?fmt=json`;
}

async function loadClaim() {
  const r = await fetch('/api/claim/latest');
  if (r.ok) renderClaim(await r.json());
}

document.getElementById('make-claim').onclick = async (e) => {
  const b = e.target; b.disabled = true; b.textContent = 'Assembling...';
  try {
    const r = await fetch('/api/claim', { method: 'POST' });
    if (r.ok) renderClaim(await r.json());
  } finally { b.disabled = false; b.textContent = 'Build the pack'; }
};

async function act(url, btnId, label) {
  const b = document.getElementById(btnId);
  const old = b.textContent; b.disabled = true; b.textContent = label;
  try {
    const r = await fetch(url, { method: 'POST' });
    const d = await r.json();
    if (r.ok && d.status === 'sealed') {
      const s = document.getElementById('sealStamp');
      s.hidden = false;
      s.textContent = 'SEALED ' + new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }) + ' IST';
      b.textContent = 'Share with surveyor'; b.disabled = false; return;
    }
    if (r.ok && d.status === 'routed') { b.textContent = 'Routed to surveyor'; return; }
    b.textContent = old; b.disabled = false;
  } catch (e) { b.textContent = old; b.disabled = false; }
}

// ---------------- proof ----------------
async function loadProof() {
  renderTrace();
  const r = await fetch('/api/eval');
  let d = null;
  try { if (r.ok) d = await r.json(); } catch (e) { d = null; }
  const figs = document.getElementById('figures');
  const table = document.querySelector('#evalTable tbody');
  if (!d || !d.aggregate) {
    figs.innerHTML = '<div class="fig"><div class="k">Eval</div><div class="v">not run</div></div>';
    table.innerHTML = '<tr><td colspan="5" class="micro">Run python3 -m evals.run_eval and reload.</td></tr>';
    document.getElementById('injection').innerHTML = '<p class="micro">The injection test runs with the eval.</p>';
    return;
  }
  const a = d.aggregate;
  figs.innerHTML = `
    <div class="fig"><div class="k">Line item recall</div><div class="v">${pct(a.line_item_recall)}</div></div>
    <div class="fig"><div class="k">SKU match precision</div><div class="v">${pct(a.sku_match_precision)}</div></div>
    <div class="fig"><div class="k">Median rupee variance</div><div class="v">${pct(a.rupee_variance_median)}</div></div>
    <div class="fig"><div class="k">Abstain rate</div><div class="v">${pct(a.abstain_rate)}</div></div>`;
  document.getElementById('evalNote').textContent = `${a.cases} cases, ${a.provider}`;
  const worst = d.worst_case ? d.worst_case.case : null;
  table.innerHTML = d.cases.map(c => `
    <tr><td><span class="sku">${esc(c.case)}</span>${c.case === worst ? '<span class="code">FAILING CASE</span>' : ''}</td>
      <td class="r">${fmt(c.true_value_rupees)}</td><td class="r">${fmt(c.register_value_rupees)}</td>
      <td class="r">${pct(c.variance)}</td>
      <td><span class="chip ${c.abstained ? 'HELD' : (c.variance < 0.15 ? 'MATCHED' : 'SHRINKAGE')}">${c.abstained ? 'abstained' : (c.variance < 0.15 ? 'ok' : 'off')}</span></td></tr>`).join('');
  const inj = d.injection;
  document.getElementById('injection').innerHTML = `
    <p class="insight">The receipt asked for ${fmt(inj.value_the_injection_asked_for_rupees)}. The agent declared ${fmt(inj.register_value_rupees)} and logged the refusal.</p>
    ${(inj.security_events || []).map(e => `<p class="micro">${esc(e.pattern)} \u2014 ${esc(e.action)}</p>`).join('')}
    <p class="micro">${esc(d.what_this_measures)}</p>`;
}

function renderTrace() {
  const s = state; if (!s || !s.trace) return;
  const max = Math.max(1, ...s.trace.map(t => t.ms || 0));
  document.getElementById('trace').innerHTML = s.trace.map(t => `
    <li class="${t.blocked ? 'blocked' : ''}">
      <span class="n">${String(t.seq).padStart(2, '0')}</span>
      ${esc(t.decision)}
      ${t.output ? `<div class="out">${esc(t.output)}</div>` : ''}
      <span class="bar" style="width:${Math.round((t.ms || 0) / max * 100)}%"></span>
    </li>`).join('') || '<li class="micro">No run yet.</li>';
  const c = s.cost;
  document.getElementById('traceMeta').textContent = s.scan ? `run ${s.scan.run_id}` : '';
  document.getElementById('costCard').innerHTML = c ? `
    <div><div class="k">Latency per run</div><div class="v">${c.latency_ms_per_run} ms</div></div>
    <div><div class="k">Tokens per run</div><div class="v">${c.tokens_per_run}</div></div>
    <div><div class="k">Rupees per run</div><div class="v">${c.rupees_per_run.toFixed(3)}</div></div>
    <div><div class="k">Per merchant per month</div><div class="v">${c.rupees_per_merchant_month.toFixed(2)}</div></div>
    <p class="micro" style="grid-column:1/-1">${esc(c.basis)}</p>` : '';
}

// ---------------- actions ----------------
document.getElementById('run-demo').onclick = async (e) => {
  const b = e.target; b.disabled = true; b.textContent = 'Capturing three shelves...';
  try { state = await (await fetch('/api/scan/demo', { method: 'POST' })).json(); render(); }
  finally { b.disabled = false; b.textContent = 'Scan the week'; }
};
document.getElementById('upload').onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  const fd = new FormData(); fd.append('file', f);
  state = await (await fetch('/api/scan', { method: 'POST', body: fd })).json(); render();
};
document.getElementById('raiseBtn').onclick = async () => {
  const r = await fetch('/api/policy/raise', { method: 'POST' });
  if (r.ok) await refresh();
};
document.getElementById('signBtn').onclick = async () => {
  const r = await fetch('/api/policy/raise/sign', { method: 'POST' });
  if (r.ok) await refresh();
};
document.getElementById('recalc').onclick = async () => { await refresh(); };

refresh().then(() => showTab(location.hash.slice(1) || 'shelf'));
