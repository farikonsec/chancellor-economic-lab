// The Westminster board is a compact view of the same policy used by the annual model.
let turnHistory = [],
  budgetTab = 'desk';
const currentMission = () => MISSIONS.find((m) => m.id === activeMission);
const seasons = ['Spring', 'Summer', 'Autumn', 'Winter'];
const glyphs = {
  game: 'M7 6h10q3 0 4 5l1 6q0 4-4 2l-3-3H9l-3 3q-4 2-4-2l1-6q1-5 4-5ZM6 11h4m-2-2v4m7-1h.2m2-2h.2',
  wallet: 'M19 8V4L5 6q-2 0-2 2v10q0 2 2 2h16V8H4m17 4h-5v4h5',
  trend: 'M3 18l7-8 4 4 7-9m-6 0h6v6',
  clock: 'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l4 2',
  gear: 'M10 2h4l.7 2.6 2 .9L19 4.3l2.7 3.5-1.9 2.1v4.2l1.9 2.1-2.7 3.5-2.3-1.2-2 .9L14 22h-4l-.7-2.6-2-.9L5 19.7l-2.7-3.5 1.9-2.1V9.9L2.3 7.8 5 4.3l2.3 1.2 2-.9ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.4 12 14m0 3v.1',
  trophy: 'M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2q0 6 5 6m11-6h4q0 6-5 6m-5 3v5m-4 2h8m-6-2h4',
  flag: 'M5 22V4q4-3 8 0t8 0v10q-4 3-8 0t-8 0',
  down: 'M6 9l6 6 6-6',
  right: 'M4 12h16m-7-7 7 7-7 7',
  tick: 'M4 12l5 5L20 6',
  minus: 'M5 12h14',
  plus: 'M5 12h14m-7-7v14',
  inflation: 'M2 4h3l3 12h11l3-9H6m4 13h.1m7.9 0h.1M11 7l1 5m5-5-1 5',
  unemployment: 'M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21v-1a8 6 0 0 1 16 0v1M2 13l3-1m17 1-3-1',
  debt: 'M3 9l9-6 9 6H3m3 3v6m6-6v6m6-6v6M3 21h18',
  adviser:
    'M4 17l-1 5 6-3h8a5 5 0 0 0 5-5V8a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v5q0 3 2 4M7 11h.1M12 11h.1M17 11h.1',
  target: 'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5L22 2m-4 0v4h4',
  coin: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M15 8a3 3 0 0 0-5 2q2 5-2 7h8m-8-5h5',
};
function icon(key) {
  return `<svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[key]}"/></svg>`;
}

function showView(page) {
  stopLab();
  if (page === 'debt') {
    budgetTab = 'debt';
    page = 'budget';
  }
  view = page;
  document.body.dataset.page = page;
  $('#drawer').close();
  $('#workspace').classList.toggle('hidden', page === 'play');
  $('#playView').classList.toggle('hidden', page !== 'play');
  for (const tab of ['budget', 'outlook', 'history'])
    $('#' + tab + 'View').classList.toggle('hidden', page !== tab);
  $('#debtView').classList.add('hidden');
  $('#metrics').classList.toggle('hidden', page !== 'history');
  $('#pageTitle').textContent =
    { budget: 'National budget', outlook: 'Forecast', history: 'History' }[page] || '';
  $('#run').classList.toggle('hidden', page !== 'budget');
  $$('.nav').forEach((b) => {
    const selected = b.dataset.view === page;
    b.classList.toggle('active', selected);
    if (selected) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  render();
  window.scrollTo(0, 0);
}

function renderBudgetTab() {
  stopLab();
  for (const [key, el] of Object.entries({
    desk: '.desk',
    lab: '#economicExplorer',
    presets: '#scenarioDeck',
    debt: '#debtView',
  })) {
    $(el).classList.toggle('hidden', key !== budgetTab);
    $('[data-tab="' + key + '"]').setAttribute('aria-pressed', key === budgetTab);
  }
  if (budgetTab === 'debt') renderDebt();
  if (budgetTab === 'lab') renderExplorer();
  if (budgetTab === 'presets') renderScenarios();
}

let soundOn = storage.get('chancellor-sound', false),
  audioContext;
function playNotes(notes) {
  if (!soundOn || !window.AudioContext) return;
  audioContext ??= new AudioContext();
  const ctx = audioContext;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  notes.forEach((note, i) => {
    const osc = ctx.createOscillator(),
      volume = ctx.createGain(),
      time = ctx.currentTime + i * 0.09;
    osc.frequency.value = note;
    volume.gain.setValueAtTime(0.0001, time);
    volume.gain.exponentialRampToValueAtTime(0.055, time + 0.012);
    volume.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);
    osc.connect(volume).connect(ctx.destination);
    osc.start(time);
    osc.stop(time + 0.3);
  });
}

function initPlay() {
  $$('[data-icon]').forEach((b) => b.insertAdjacentHTML('afterbegin', icon(b.dataset.icon)));
  $('.brand').onclick = (e) => {
    e.preventDefault();
    showView('play');
  };
  $('[data-view="play"]').setAttribute('aria-current', 'page');
  $('#backToGame').onclick = () => showView('play');
  $$('[data-tab]').forEach(
    (b) =>
      (b.onclick = () => {
        budgetTab = b.dataset.tab;
        renderBudgetTab();
      }),
  );
  $('#scoreboard').onclick = openScoreboard;
  $('#menu').onclick = openMenu;
}

function beginTerm(id) {
  activeMission = id;
  policy = emptyPolicy();
  result = null;
  baseline = null;
  scenarioChoice = null;
  settings = { ...DEFAULTS, ...currentMission().settings };
  horizon = currentMission().years;
  resetQuarterlyCampaign();
  showView('play');
}

function openMenu() {
  modal(`<h2>Settings</h2><div class="menu-list">
 <button id="audioSwitch" aria-pressed="${soundOn}">Sound effects <b>${soundOn ? 'On' : 'Off'}</b></button>
 <button id="toggleMissions">Choose a mission ${icon('flag')}</button>
 <button id="editTargets">Election targets ${icon('target')}</button>
 <button id="assumptions">Model settings ${icon('gear')}</button>
 <button id="sources">Data and sources ${icon('right')}</button>
 <button id="reset">Restart term ${icon('clock')}</button></div>`);
  $('#audioSwitch').onclick = (e) => {
    soundOn = !soundOn;
    storage.set('chancellor-sound', soundOn);
    e.currentTarget.setAttribute('aria-pressed', soundOn);
    e.currentTarget.querySelector('b').textContent = soundOn ? 'On' : 'Off';
    playNotes([523, 659]);
  };
  $('#toggleMissions').onclick = openMissions;
  $('#editTargets').onclick = openTargetPlanner;
  $('#assumptions').onclick = openSettings;
  $('#sources').onclick = sources;
  $('#reset').onclick = () => {
    modal(
      `<h2>Restart this term?</h2><p>Your budget and progress will reset to spring ${year}. Saved scores stay on this device.</p><button class="primary wide" id="restart">Restart</button>`,
    );
    $('#restart').onclick = () => beginTerm(activeMission);
  };
}

function openMissions() {
  modal(`<h2>Choose a mission</h2><p>Starting a mission resets your budget and term to spring ${year}.</p><div class="menu-list">${MISSIONS.map((m) => `<button data-mission="${m.id}"><span><b>${m.name} · ${m.years} years</b><small>${m.brief}</small></span>${icon(m.id === activeMission ? 'tick' : 'right')}</button>`).join('')}</div>
 <button class="wide" id="editTargets">Edit current targets</button>`);
  $$('[data-mission]').forEach((b) => (b.onclick = () => beginTerm(b.dataset.mission)));
  $('#editTargets').onclick = openTargetPlanner;
}

function openScoreboard() {
  const scores = storage.get('chancellor-scores', []).slice(0, 10);
  const s = campaignEnsure(),
    out = quarterlyScore(s, campaignStart, campaignTargets);
  modal(`<h2>${out.score} / 1,000 points</h2><p>Growth, prices, jobs, public services, debt and confidence contribute to your score.</p>
 <button class="wide" id="confidence">Market confidence · ${fmt(s.marketConfidence, 0)} / 100</button>
 <h3>High scores</h3>${scores.map((x) => `<div class="changes"><span>${esc(x.name)} · ${esc(x.mission)}<br>${x.from}–${x.to}</span><strong>${x.points}</strong></div>`).join('') || '<p>No scores saved yet.</p>'}
 <form id="saveName"><label for="playerName">Nickname (optional)</label><input id="playerName" type="text" maxlength="18" value="${esc(playerName)}">
 <p>Enter a name to save future term and forecast scores in this browser. Leave it blank to stop saving.</p><button class="primary wide">Save</button></form>`);
  $('#confidence').onclick = () => openNationalIndicator('confidence');
  $('#saveName').onsubmit = (e) => {
    e.preventDefault();
    playerName = $('#playerName').value.trim().slice(0, 18);
    storage.set('chancellor-player', playerName);
    $('#drawer').close();
    toast(playerName ? 'Nickname saved' : 'Score saving off');
  };
}

const indicators = [
  [
    'growth',
    'GDP growth',
    'trend',
    'The annualised change in the size of the economy, after inflation. Investment and spending can lift demand. Higher rates can slow it down.',
  ],
  [
    'inflation',
    'Inflation',
    'inflation',
    'How fast prices are rising. Imported goods cost more when the pound weakens. The Bank raises rates when inflation runs high.',
  ],
  [
    'unemployment',
    'Unemployment',
    'unemployment',
    'The share of the workforce looking for work. Employers tend to hire when the economy grows faster than its long-term trend.',
  ],
  [
    'debt',
    'Debt / GDP',
    'debt',
    'Public debt compared with annual economic output. Borrowing adds to debt, but the ratio can still fall if the economy grows faster.',
  ],
  [
    'confidence',
    'Market confidence',
    'trend',
    'Investors lose confidence when borrowing and inflation rise. The government can then face higher interest costs.',
  ],
];
const measure = (s, key) =>
  key === 'debt' ? (s.debt / s.gdp) * 100 : s[key === 'confidence' ? 'marketConfidence' : key];
const goal = (key) => (key === 'growth' ? '≥ ' : '≤ ') + fmt(campaignTargets[key], 1) + '%';

function openNationalIndicator(key) {
  const s = campaignEnsure(),
    [, name, , description] = indicators.find((i) => i[0] === key);
  const series = [...turnHistory.map((t) => t.previous), s];
  const values = series.map((row) => measure(row, key));
  const unit = key === 'confidence' ? ' / 100' : '%';
  modal(`<h2>${name}</h2><div class="big-edit">${fmt(values.at(-1), 2)}${unit}</div>
 ${key !== 'confidence' ? `<button id="editTargets">Target ${goal(key)}</button>` : ''}
 ${
   values.length > 1
     ? `<div class="trend-chart">${lineSvg(
         values,
         '#0c796d',
         350,
         88,
         -1,
         series.map((row) => row.quarter),
       )}<div>Start · ${fmt(values[0], 1)}${unit}<span>Now · ${fmt(values.at(-1), 1)}${unit}</span></div></div>`
     : ''
 }
 <p>${description}</p><p>Bank Rate ${fmt(s.bankRate, 2)}% · Market confidence ${fmt(s.marketConfidence, 0)}/100</p>
 <button class="wide" id="indicatorMethods">How the model works</button>`);
  if ($('#editTargets')) $('#editTargets').onclick = openTargetPlanner;
  $('#indicatorMethods').onclick = methodsInfo;
}

function metricButton([key, name, symbol], s, out) {
  const value = measure(s, key),
    met = out.met[key],
    prev = turnHistory.at(-1)?.previous;
  const delta = prev ? value - measure(prev, key) : 0;
  // Show additional precision if rounding would make a missed target look met.
  const nearMiss = !met && +value.toFixed(1) === campaignTargets[key];
  const display = nearMiss
    ? (key === 'growth' ? Math.floor(value * 100) : Math.ceil(value * 100)) / 100
    : value;
  const digits = nearMiss ? 2 : 1;
  return `<button class="measure ${key}" data-national="${key}" aria-label="${name} ${fmt(display, digits)}%. Target ${goal(key)}, ${met ? 'met' : 'missed'}. View details">
 <span class="disc">${icon(symbol)}</span><span class="metric-body">
 <span>${name}</span><strong>${fmt(display, digits)}%${Math.abs(delta) >= 0.005 ? `<small title="Change in percentage points">${delta > 0 ? '+' : '−'}${fmt(Math.abs(delta), 2)}</small>` : ''}</strong>
 <span class="goal ${met ? 'met' : ''}"><span aria-hidden="true">${met ? '✓' : '!'}</span> ${goal(key)}</span></span></button>`;
}

function quickPolicies() {
  const income = datum().taxes.some((t) => t.id === 'tax16');
  return [
    { key: 'health', label: 'Healthcare', kind: 'spend' },
    { key: 'education', label: 'Education', kind: 'spend' },
    { key: 'economic', label: 'Transport & economy', kind: 'spend' },
    { key: income ? 'tax16' : 'aggregate', label: income ? 'Income tax' : 'Tax receipts', kind: 'tax' },
  ];
}
function pounds(n) {
  return (n < 0 ? '−' : n > 0 ? '+' : '') + '£' + fmt(Math.abs(n), Number.isInteger(n) ? 0 : 1) + 'bn';
}
function policyCard({ key, label, kind }, index) {
  const v = policy[kind][key] || 0;
  const base =
    kind === 'tax'
      ? inputs(datum(), emptyPolicy()).revenues.find((r) => r.id === key).value
      : baseSpending(datum())[key];
  return `<article class="policy ${v ? 'changed' : ''}">
 <button class="picture" data-detail="${index}" aria-label="Edit ${label}"><span class="scene"></span><span class="card-name">${label}</span></button>
 <div class="stepper">
 <button id="less-${key}" data-step="-5" data-index="${index}" aria-label="Decrease ${label} by £5bn" ${base + v < 5 ? 'disabled' : ''}>${icon('minus')}</button>
 <button class="amount" data-detail="${index}" aria-label="Annual change to ${label}, ${pounds(v)}. Enter exact amount">${pounds(v)}</button>
 <button id="more-${key}" data-step="5" data-index="${index}" aria-label="Increase ${label} by £5bn" ${v > 1995 ? 'disabled' : ''}>${icon('plus')}</button>
 </div></article>`;
}
function adjustPolicy(b) {
  const { key, kind } = quickPolicies()[+b.dataset.index],
    step = +b.dataset.step;
  const target = (policy[kind][key] || 0) + step;
  try {
    if (kind === 'spend') {
      const { next, transaction } = fundingTransaction(datum(), policy, key, target, 'borrow');
      next.funding = [...(policy.funding || []), transaction];
      policy = next;
    } else {
      const next = { ...policy, tax: { ...policy.tax, [key]: target } };
      validateFunding(datum(), next);
      policy = next;
    }
  } catch (e) {
    toast(e.message);
    return;
  }
  result = baseline = null;
  playNotes([step > 0 ? 587 : 392]);
  renderCampaign();
  $('#announcement').textContent =
    b.getAttribute('aria-label') + '. Annual borrowing change ' + $('#cost strong').textContent;
  const btn = $('#' + b.id);
  btn.focus({ preventScroll: true });
  btn.closest('.policy').classList.add('nudged');
}
function termVerdict(out) {
  if (out.lost) return 'Government falls';
  if (out.won) return 'Election won!';
  if (campaignState.quarter >= campaignLength()) return 'Election lost';
  return '';
}

function renderCampaign() {
  const root = $('#playView'),
    s = campaignEnsure(),
    out = quarterlyScore(s, campaignStart, campaignTargets);
  const verdict = termVerdict(out),
    q = s.quarter,
    term = campaignLength(),
    met = Object.values(out.met).filter(Boolean).length;
  const base = inputs(datum(), emptyPolicy()),
    plan = inputs(datum(), policy);
  const extra = Math.round((plan.total - base.total - plan.revenue + base.revenue) * 100) / 100;

  const date = seasons[q % 4] + ' ' + (s.year + (q % 4 === 3 ? 1 : 0));
  const feedback = `${met} of 4 targets met`;
  $('#scoreboard').innerHTML = icon('trophy') + `<b>${out.score}</b><span>pts</span>`;
  $('#scoreboard').setAttribute('aria-label', `${out.score} points. Open scoreboard`);
  root.classList.remove('advanced');
  root.innerHTML = `
 <div class="vista season-${q % 4}"><div class="wrap">
 <button id="missionPicker">${icon('flag')}${currentMission().name}${icon('down')}</button>
 <h1>${verdict || date}</h1>
 <div class="term-label">${verdict ? `${date} · ${met} of 4 targets met` : `Year ${1 + Math.floor(q / 4)} of ${term / 4} <i></i> Quarter ${s.q}`}</div>
 <div class="term-meter" aria-label="${q} of ${term} quarters completed">${Array.from({ length: term }, (_, i) => `<i class="${i < q ? 'done' : i === q ? 'now' : ''}"></i>`).join('')}</div>
 </div></div>
 <div class="wrap board">
 <section class="gauges" aria-label="Election targets">${indicators
   .slice(0, 4)
   .map((item) => metricButton(item, s, out))
   .join('')}</section>
 ${
   verdict
     ? `<section class="final-result"><h2>${out.score} points</h2><p>${
         out.lost
           ? out.fatal
             ? 'A financial crisis ended your term.'
             : 'Your score fell to 250 or less.'
           : out.won
             ? 'You met all four targets.'
             : `Missed targets · ${indicators
                 .filter(([k]) => out.met[k] === false)
                 .map((i) => i[1])
                 .join(', ')}`
       }</p>
 <button id="campaignRestart" class="primary">Play again</button> <button id="another">Change mission</button></section>`
     : `
 <div class="move-head"><h2>Budget changes</h2><button id="askAdviser">${icon('adviser')}<span><span class="wide-only">Ask </span>adviser</span></button><button id="allPolicies">All policies ${icon('right')}</button></div>
 <section class="policies" aria-label="Annual changes in billions of pounds">${quickPolicies().map(policyCard).join('')}</section>
 <div class="turn-bar"><button id="cost">${icon('coin')}<span>Annual borrowing change<strong>${pounds(extra)}</strong></span></button>
 <button id="targets">${icon('target')}${feedback}</button>
 <button id="advanceQuarter">Next quarter ${icon('right')}</button></div>`
 }
 </div>`;
  $('#missionPicker').onclick = openMissions;
  $$('[data-national]').forEach((b) => (b.onclick = () => openNationalIndicator(b.dataset.national)));
  if (verdict) {
    $('#campaignRestart').onclick = () => beginTerm(activeMission);
    $('#another').onclick = openMissions;
    return;
  }
  $('#askAdviser').onclick = openCampaignAdviser;
  $('#allPolicies').onclick = () => {
    budgetTab = 'desk';
    showView('budget');
  };
  $('#cost').onclick = review;
  $('#targets').onclick = openTargetPlanner;
  $('#advanceQuarter').onclick = advanceCampaignQuarter;
  $$('[data-step]').forEach((b) => (b.onclick = () => adjustPolicy(b)));
  $$('[data-detail]').forEach(
    (b) =>
      (b.onclick = () => {
        const { key, kind } = quickPolicies()[+b.dataset.detail];
        edit(kind, key);
      }),
  );
}

function announceTurn() {
  $('#announcement').textContent = [
    $('.vista h1').textContent,
    $('#scoreboard').getAttribute('aria-label').split('.')[0],
    $('#targets')?.textContent || $('.final-result p')?.textContent,
  ].join('. ');
}
function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const confetti = document.createElement('div');
  confetti.className = 'celebration';
  confetti.setAttribute('aria-hidden', 'true');
  const colours = ['#d73728', '#ffbf41', '#118573', '#317cac'];
  for (let n = 0; n < 56; n++) {
    const bit = document.createElement('i');
    bit.style.left = Math.random() * 100 + '%';
    bit.style.background = colours[n % colours.length];
    bit.style.animationDelay = Math.random() * 0.6 + 's';
    confetti.append(bit);
  }
  $('#playView').append(confetti);
  setTimeout(() => confetti.remove(), 2700);
}
