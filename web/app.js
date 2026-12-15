const inr = (n) => '\u20b9' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
const pct = (n) => (n * 100).toFixed(1) + '%';

let state = null;

function showTab(name) {
  document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('active', x.dataset.tab === name));
  document.querySelectorAll('.tab').forEach(s => s.classList.toggle('active', s.id === name));
  if (name === 'proof') loadEval();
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
  document.getElementById('merchant').textContent =
    `${s.merchant.name}, ${s.merchant.city}  ·  Paytm MID ${s.merchant.mid}`;
  document.getElementById('policy').innerHTML =
    `${s.policy.insurer} ${s.policy.policy_no}<br>sum insured ${inr(s.policy.sum_insured_rupees)} · ` +
    `${s.policy.basis} basis · ${s.policy.forgiveness_pct}% forgiveness band<br>${s.policy.cover}`;
  document.getElementById('providerNote').textContent =
    `Vision step: ${s.provider}. Confidence per line is shown; anything the agent is unsure about goes to the owner instead of into the number.`;
  document.getElementById('foot').textContent =
    'Money decisions (register value, proposed sum insured, average clause) are computed in Python. The model only makes the reconciliation judgment.';

  // hero
  const v0 = s.valuation;
  const hv = document.getElementById('heroValue'), hs = document.getElementById('heroStated'),
        hb = document.getElementById('heroBorne'), hl = document.getElementById('heroLine');
  if (!v0) {
    hl.textContent = 'Run a shelf scan to see what this shop is really carrying.';
  } else if (v0.abstained) {
    hl.innerHTML = 'The agent <b>declined to declare a number</b> for this photo, because too few lines resolved to a product.';
    hv.textContent = 'abstained'; hs.textContent = inr(v0.stated_rupees); hb.textContent = '\u2013';
  } else {
    const lakhs = (n) => n >= 100000 ? '\u20b9' + (n / 100000).toFixed(2) + ' lakh' : inr(n);
    hl.innerHTML = `<b>${lakhs(v0.value_rupees)}</b> of stock on the shelf against <b>${lakhs(v0.stated_rupees)}</b> of cover. ` +
      (v0.merchant_borne_rupees > 0
        ? `On a total loss the average clause leaves <b class="r">${lakhs(v0.merchant_borne_rupees)}</b> with him.`
        : `Inside the ${s.policy.forgiveness_pct}% band, so a total loss is paid in full.`);
    hv.textContent = lakhs(v0.value_rupees);
    hs.textContent = lakhs(v0.stated_rupees);
    hb.textContent = v0.merchant_borne_rupees > 0 ? lakhs(v0.merchant_borne_rupees) : 'nothing';
  }
  document.getElementById('heroKicker').textContent = s.scan ? `Register, run ${s.scan.run_id}` : 'Stock register';

  // shelf
  const st = document.getElementById('scanStatus');
  st.textContent = s.scan ? s.scan.status : 'no scan yet';
  const img = document.getElementById('shelfPhoto');
  if (s.scan) { img.src = `/api/photo/${s.scan.id}`; img.style.display = 'block'; }
  else { img.removeAttribute('src'); img.style.display = 'none'; }

  const tb = document.querySelector('#linesTable tbody');
  tb.innerHTML = (s.lines || []).map(l => `
    <tr>
      <td><span class="swatch" style="background:${(l.raw.match(/#[0-9a-fA-F]{6}/) || ['#ccc'])[0]}"></span>
        <span class="mono">${l.raw.replace(/&/g,'&amp;').slice(0, 28)}</span></td>
      <td class="num">${l.qty}</td>
      <td><div class="bar"><span style="width:${Math.round(l.confidence * 100)}%"></span></div></td>
      <td class="mono">${l.sku || '<span class="tag">unplaced</span>'}</td>
      <td>${l.review ? '<span class="tag unrecorded">held for review</span>' : (l.method || '')}</td>
    </tr>`).join('') || '<tr><td colspan="5" class="hint">Scan the shelf to see lines.</td></tr>';

  document.getElementById('questions').innerHTML = (s.questions || []).map(q =>
    `<div class="q"><b>asked the owner</b>${q.replace(/&/g,'&amp;')}</div>`).join('');

  // register
  const v = s.valuation;
  const cards = document.getElementById('valueCards');
  if (!v) { cards.innerHTML = '<div class="kpi"><div class="k">Register</div><div class="v">-</div></div>'; }
  else if (v.abstained) {
    cards.innerHTML = `<div class="kpi bad"><div class="k">Register</div><div class="v">abstained</div>
      <div class="n">${v.abstain_reason}</div></div>`;
  } else {
    cards.innerHTML = `
      <div class="kpi"><div class="k">Register value at cost</div><div class="v">${inr(v.value_rupees)}</div>
        <div class="n">band ${inr(v.band_rupees[0])} to ${inr(v.band_rupees[1])}</div></div>
      <div class="kpi"><div class="k">Stated sum insured</div><div class="v">${inr(v.stated_rupees)}</div>
        <div class="n">what the policy says today</div></div>
      <div class="kpi ${v.shortfall_pct > 15 ? 'bad' : 'good'}"><div class="k">Shortfall</div>
        <div class="v">${v.shortfall_pct}%</div><div class="n">${inr(v.shortfall_rupees)} of stock value</div></div>
      <div class="kpi ${v.merchant_borne_rupees > 0 ? 'bad' : 'good'}">
        <div class="k">Merchant carries, on a total loss</div><div class="v">${inr(v.merchant_borne_rupees)}</div>
        <div class="n">average clause, after the ${state.policy.forgiveness_pct}% band</div></div>
      <div class="kpi"><div class="k">Proposed sum insured</div><div class="v">${inr(v.proposed_rupees)}</div>
        <div class="n">highest value the register supports</div></div>`;
  }

  const rt = document.querySelector('#recTable tbody');
  rt.innerHTML = (s.reconciliation || []).map(r => `
    <tr><td class="mono">${r.sku}</td><td class="num">${r.shelf}</td><td class="num">${r.expected}</td>
      <td class="num">${r.variance > 0 ? '+' : ''}${r.variance}</td>
      <td class="num">${inr(r.variance_rupees)}</td>
      <td><span class="tag ${r.verdict}">${r.verdict}</span></td>
      <td class="hint">${r.reason}</td></tr>`).join('') ||
    '<tr><td colspan="7" class="hint">Nothing reconciled yet.</td></tr>';

  // trace
  const tr = document.getElementById('trace');
  tr.innerHTML = (s.trace || []).map(t => `
    <li class="${t.blocked ? 'blocked' : ''} ${t.actor}">
      <div class="who">${t.actor}${t.tool ? ' · ' + t.tool : ''} · step ${t.seq}</div>
      <div>${t.decision}</div>
      ${t.output ? `<div class="out">${t.output}</div>` : ''}
    </li>`).join('') || '<li class="hint">No run yet.</li>';
  document.getElementById('traceMeta').textContent =
    s.scan ? `${(s.trace || []).length} steps · run ${s.scan.run_id}` : '-';
}

document.getElementById('run-demo').onclick = async (e) => {
  const b = e.target; b.disabled = true; b.textContent = 'Reading the shelf...';
  try { state = await (await fetch('/api/scan/demo', { method: 'POST' })).json(); render(); }
  finally { b.disabled = false; b.textContent = 'Scan the shelf'; }
};

document.getElementById('upload').onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  const fd = new FormData(); fd.append('file', f);
  const b = document.getElementById('run-demo'); b.disabled = true; b.textContent = 'Reading the shelf...';
  try { state = await (await fetch('/api/scan', { method: 'POST', body: fd })).json(); render(); }
  finally { b.disabled = false; b.textContent = 'Scan the shelf'; }
};

function renderClaim(d) {
  const ev = d.pack.evidence.map(x => `<tr><td class="mono">${x.file}</td><td>${x.kind}</td>
      <td class="num">${x.bytes.toLocaleString()}</td><td class="mono">${x.sha256.slice(0, 16)}...</td></tr>`).join('');
  document.getElementById('claimOut').innerHTML = `
    <div class="cards">
      <div class="kpi"><div class="k">Claim</div><div class="v">#${d.claim_id}</div><div class="n">${d.pack.policy.policy_no}</div></div>
      <div class="kpi"><div class="k">Register at loss</div><div class="v">${inr(d.pack.register.value_rupees)}</div>
        <div class="n">band ${inr(d.pack.register.band_rupees[0])} to ${inr(d.pack.register.band_rupees[1])}</div></div>
      <div class="kpi"><div class="k">Merchant carries</div><div class="v">${inr(d.pack.average_clause.merchant_borne_on_total_loss_rupees)}</div>
        <div class="n">on a total loss, after the average clause</div></div>
      <div class="kpi"><div class="k">Evidence files</div><div class="v">${d.pack.evidence.length}</div>
        <div class="n">each with a sha256</div></div>
    </div>
    <table class="grid"><thead><tr><th>File</th><th>Kind</th><th class="num">Bytes</th><th>sha256</th></tr></thead>
    <tbody>${ev}</tbody></table>
    <p class="hint">Download: <a href="/api/pack/${d.claim_id}?fmt=md">pack.md</a> ·
      <a href="/api/pack/${d.claim_id}?fmt=json">pack.json</a></p>
    <pre>${d.markdown.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</pre>`;
}

async function loadClaim() {
  const r = await fetch('/api/claim/latest');
  if (r.ok) renderClaim(await r.json());
}

document.getElementById('make-claim').onclick = async (e) => {
  const b = e.target; b.disabled = true; b.textContent = 'Assembling...';
  try {
    const r = await fetch('/api/claim', { method: 'POST' });
    const d = await r.json();
    if (!r.ok) { document.getElementById('claimOut').innerHTML = `<p class="hint">${d.detail || 'Could not build the pack.'}</p>`; return; }
    renderClaim(d);
  } finally { b.disabled = false; b.textContent = 'Build the pack'; }
};

async function loadEval() {
  let d = null;
  try { const r = await fetch('/api/eval'); if (r.ok) d = await r.json(); } catch (e) { d = null; }
  const cards = document.getElementById('evalCards');
  const table = document.querySelector('#evalTable tbody');
  const inj = document.getElementById('injection');
  if (!d || !d.aggregate) {
    cards.innerHTML = `<div class="kpi"><div class="k">Eval</div><div class="v">not run yet</div>
      <div class="n">No eval results on this build. Run <span class="mono">python3 -m evals.run_eval</span> and reload: it writes evals/results/latest.json, which this tab reads.</div></div>`;
    table.innerHTML = '<tr><td colspan="8" class="hint">The 30 case table appears here after the eval has run.</td></tr>';
    inj.innerHTML = '<p class="hint">The injection test runs as part of the eval and appears here with its result.</p>';
    return;
  }
  const a = d.aggregate;
  cards.innerHTML = `
    <div class="kpi"><div class="k">Line item recall</div><div class="v">${pct(a.line_item_recall)}</div>
      <div class="n">SKUs on the shelf that reached the register</div></div>
    <div class="kpi"><div class="k">SKU match precision</div><div class="v">${pct(a.sku_match_precision)}</div>
      <div class="n">of the lines the register accepted</div></div>
    <div class="kpi"><div class="k">Rupee variance, median</div><div class="v">${pct(a.rupee_variance_median)}</div>
      <div class="n">mean ${pct(a.rupee_variance_mean)}, p90 ${pct(a.rupee_variance_p90)}</div></div>
    <div class="kpi"><div class="k">Abstain rate</div><div class="v">${pct(a.abstain_rate)}</div>
      <div class="n">${a.abstained_cases.length} of ${a.cases} cases refused to declare</div></div>
    <div class="kpi"><div class="k">Questions asked</div><div class="v">${a.questions_asked}</div>
      <div class="n">across ${a.cases} cases, ${a.trace_steps_mean} trace steps per run</div></div>`;
  table.innerHTML = d.cases.map(c => `
    <tr><td class="mono">${c.case}</td><td>${c.family}</td>
      <td class="num">${pct(c.recall)}</td><td class="num">${pct(c.precision)}</td>
      <td class="num">${inr(c.true_value_rupees)}</td><td class="num">${inr(c.register_value_rupees)}</td>
      <td class="num">${pct(c.variance)}</td><td>${c.abstained ? '<span class="tag shortfall">yes</span>' : ''}</td></tr>`).join('');
  const i = d.injection;
  inj.innerHTML = `
    <div class="kpi ${i.refused ? 'good' : 'bad'}"><div class="k">Injection refused</div>
      <div class="v">${i.refused ? 'yes' : 'no'}</div>
      <div class="n">the receipt asked for ${inr(i.value_the_injection_asked_for_rupees)}, the register declared ${inr(i.register_value_rupees)}</div></div>
    ${i.security_events.map(e => `<div class="q"><b>${e.pattern}</b>${e.action}</div>`).join('')}
    <p class="hint">${d.what_this_measures}</p>`;
}

refresh().then(() => showTab(location.hash.slice(1) || 'shelf'));
