// Guided quarterly campaign, target adviser, short manual.
let campaignState = null,
  campaignStart = null,
  campaignMission = null,
  campaignTargets = null;

const MISSION_TARGETS = {
  first: { growth: 1.5, inflation: 3, unemployment: 5, debt: 95 },
  sandbox: { growth: 1.5, inflation: 3, unemployment: 6, debt: 105 },
  recovery: { growth: 1.8, inflation: 3.5, unemployment: 6, debt: 105 },
  stability: { growth: 1.3, inflation: 3, unemployment: 6.5, debt: 95 },
  resilience: { growth: 1.4, inflation: 3.5, unemployment: 7, debt: 110 },
};

const EVENT_CHOICES = {
  'global-downturn': [
    {
      name: 'Accelerate investment',
      detail: 'Spend £12bn on transport, housing and energy projects.',
      effect: { spend: 12, gap: 0.16, supply: 0.04, confidence: 2 },
    },
    {
      name: 'Temporary tax relief',
      detail: 'Cut household taxes by £6bn at an annual rate.',
      effect: { tax: -6, gap: 0.12, household: -2 },
    },
    {
      name: 'Keep the budget',
      detail: 'Leave taxes and spending unchanged.',
      effect: { confidence: 1 },
    },
  ],
  'energy-crunch': [
    {
      name: 'Targeted household support',
      detail: 'Spend £12bn on bills for low-income families.',
      effect: { spend: 12, transfer: 12, inflation: -0.08, household: -5, confidence: 2 },
    },
    {
      name: 'Universal price cap',
      detail: 'Spend £30bn to cap energy bills for everyone.',
      effect: { spend: 30, transfer: 12, inflation: -0.28, household: -8, confidence: -2 },
    },
    {
      name: 'Windfall levy and support',
      detail: 'Raise £8bn from producers and spend £6bn on targeted relief.',
      effect: { tax: 8, spend: 6, transfer: 6, inflation: -0.05, household: -3, confidence: 1 },
    },
  ],
  'credit-seizure': [
    {
      name: 'Capital backstop',
      detail: 'Put £10bn into banks so they can keep lending.',
      effect: { spend: 10, bank: -15, confidence: 7 },
    },
    {
      name: 'Funding guarantees',
      detail: 'Guarantee bank funding at an estimated cost of £3bn.',
      effect: { spend: 3, bank: -9, confidence: 5 },
    },
    {
      name: 'No intervention',
      detail: 'Spend nothing. Banks will make fewer loans.',
      effect: { bank: 5, confidence: -5 },
    },
  ],
  'trade-disruption': [
    {
      name: 'Support exporters',
      detail: 'Give exporters £6bn to cover shipping and other costs.',
      effect: { spend: 6, gap: 0.08, supply: 0.02, confidence: 2 },
    },
    {
      name: 'Cut border charges',
      detail: 'Give up £3bn in fees to make imports cheaper.',
      effect: { tax: -3, inflation: -0.05, confidence: 1 },
    },
    { name: 'Absorb the shock', detail: 'Keep the Budget unchanged.', effect: {} },
  ],
  'housing-correction': [
    {
      name: 'Target mortgage support',
      detail: 'Spend £5bn on temporary, means-tested support.',
      effect: { spend: 5, household: -7, confidence: 2 },
    },
    {
      name: 'Build more homes',
      detail: 'Add £10bn of housing investment and construction capacity.',
      effect: { spend: 10, supply: 0.035, gap: 0.09, confidence: 3 },
    },
    {
      name: 'Wait and see',
      detail: 'Save the money in case prices fall further.',
      effect: { confidence: 1 },
    },
  ],
  'productivity-breakthrough': [
    {
      name: 'Co-invest with industry',
      detail: 'Add £8bn for research, skills and infrastructure.',
      effect: { spend: 8, supply: 0.07, confidence: 4 },
    },
    {
      name: 'Reduce borrowing',
      detail: 'Put £3bn of extra tax receipts towards the deficit.',
      effect: { tax: 3, confidence: 3 },
    },
    {
      name: 'Reduce business taxes',
      detail: 'Return £5bn to firms to encourage faster adoption.',
      effect: { tax: -5, supply: 0.035, confidence: 2 },
    },
  ],
  'investment-wave': [
    {
      name: 'Expand the grid',
      detail: 'Invest £7bn in skills, planning and grid connections.',
      effect: { spend: 7, supply: 0.06, confidence: 3 },
    },
    {
      name: 'Reduce borrowing',
      detail: 'Put £2bn in extra receipts towards the deficit.',
      effect: { tax: 2, confidence: 3 },
    },
    { name: 'Leave it to businesses', detail: 'Keep the current budget.', effect: { confidence: 1 } },
  ],
};

function resetQuarterlyCampaign() {
  turnHistory = [];
  campaignState = null;
  campaignStart = null;
  campaignMission = null;
  campaignTargets = null;
}
function campaignLength() {
  return Math.max(20, (MISSIONS.find((x) => x.id === activeMission)?.years || 5) * 4);
}
function campaignEnsure() {
  if (!campaignState || campaignMission !== activeMission || campaignStart?.year !== year) {
    campaignMission = activeMission;
    campaignTargets = {
      ...(MISSION_TARGETS[activeMission] || MISSION_TARGETS.sandbox),
      termQuarters: campaignLength(),
    };
    campaignStart = quarterlyInitial(datum(), settings, activeMission);
    campaignState = { ...campaignStart };
  }
  return campaignState;
}
function advanceCampaignQuarter() {
  const state = campaignEnsure(),
    next = state.quarter + 1,
    event = scheduledQuarterlyShock(activeMission, next, settings.seed, settings.shockMode === 'events');
  if (event) {
    openShockDecision(event);
    return;
  }
  commitCampaignQuarter(null, {});
}
function commitCampaignQuarter(event, effect) {
  const previous = campaignState;
  campaignState = quarterlyStep(previous, datum(), qCopyPolicy(policy), settings, {
    shock: event,
    response: effect,
  });
  turnHistory.push({ previous, event, choice: effect.choice });
  const outcome = quarterlyScore(campaignState, campaignStart, campaignTargets);
  if (playerName && (outcome.lost || campaignState.quarter === campaignLength())) {
    recordScore({
      name: playerName,
      points: outcome.score,
      mission: currentMission().name,
      from: year,
      to: campaignState.year,
      state: termVerdict(outcome),
    });
  }
  renderCampaign();
  playNotes(outcome.won ? [523, 659, 784, 1047] : outcome.lost ? [330, 247, 196] : [392, 523]);
  $('#playView').classList.add('advanced');
  if (outcome.won && !outcome.lost) celebrate();
  if (event && !termVerdict(outcome)) toast(effect.choice);
  announceTurn();
  // Keep the new season and results visible after a turn on short phone screens.
  if (window.scrollY > 40) window.scrollTo(0, 0);
  ($('#advanceQuarter') || $('#campaignRestart')).focus({ preventScroll: true });
}
function openShockDecision(event) {
  const choices = EVENT_CHOICES[event.id] || [
    { name: 'Continue', detail: 'Allow the economy to adjust.', effect: {} },
  ];
  modal(
    `<div class="shock-modal ${event.kind}"><div class="shock-siren">${event.kind === 'positive' ? 'GOOD NEWS' : 'BREAKING NEWS'}</div><h2>${event.name}</h2><p>${event.strap}</p><details><summary>Economic impact</summary><div class="shock-transmission"><span>Growth ${event.growth >= 0 ? '+' : ''}${fmt(event.growth, 1)}pp</span><span>Inflation ${event.inflation >= 0 ? '+' : ''}${fmt(event.inflation, 1)}pp</span><span>Duration ≈ ${event.duration} quarters</span></div></details><h3>Your response</h3><div class="shock-choices">${choices.map((c, i) => `<button data-shock-choice="${i}"><b>${esc(c.name)}</b><span>${esc(c.detail)}</span><em aria-hidden="true">→</em></button>`).join('')}</div><p class="fine">Your choice applies this quarter. Amounts are annual rates.</p></div>`,
  );
  $$('#drawer [data-shock-choice]').forEach(
    (b) =>
      (b.onclick = () => {
        const c = choices[+b.dataset.shockChoice];
        $('#drawer').close();
        commitCampaignQuarter(event, { ...c.effect, choice: c.name });
      }),
  );
}

function openHowToPlay() {
  modal(`<div class="manual"><h2>How to play</h2>
 <p>Meet all four targets by the end of your ${campaignLength() / 4}-year term to win the election.</p>
 <ol><li><b>Set your budget</b><span>Use − and + to change annual spending or tax receipts by £5bn. Tap a picture for an exact amount. Extra costs come from borrowing.</span></li>
 <li><b>Take a turn</b><span>Next quarter moves time on by three months. Your budget stays in place until you change it. You can leave it as it is.</span></li>
 <li><b>Check the results</b><span>Tap a figure to see how it changed. A tick means you’re on target. The game ends early if a crisis hits or your score falls to 250 or less.</span></li></ol>
 <p>Free play turns off surprise events. Forecast runs a separate annual simulation from the starting budget year.</p>
 <button class="primary wide" id="manualStart">Choose a mission</button><button class="wide" id="manualMethods">How the model works</button></div>`);
  $('#manualStart').onclick = openMissions;
  $('#manualMethods').onclick = methodsInfo;
}
function openTargetPlanner() {
  const t = campaignTargets || MISSION_TARGETS.sandbox;
  modal(
    `<div class="eyebrow">ELECTION</div><h2>Your targets</h2><p>You need all four at the end of your term.</p>${[
      ['growth', 'Real growth at least', -2, 6, 0.1, '%'],
      ['inflation', 'Inflation no more than', 0, 15, 0.1, '%'],
      ['unemployment', 'Unemployment no more than', 2, 15, 0.1, '%'],
      ['debt', 'Debt/GDP no more than', 50, 180, 1, '%'],
    ]
      .map(
        ([k, l, min, max, step, u]) =>
          `<label for="target-${k}">${l}<span class="setting-value" id="target-value-${k}">${fmt(t[k], 1)}${u}</span></label><input id="target-${k}" type="range" min="${min}" max="${max}" step="${step}" value="${t[k]}">`,
      )
      .join('')}<button id="saveTargets" class="primary wide">Use these targets</button>`,
  );
  ['growth', 'inflation', 'unemployment', 'debt'].forEach((k) => {
    $('#target-' + k).oninput = (e) =>
      ($('#target-value-' + k).textContent = fmt(+e.target.value, 1) + '%');
  });
  $('#saveTargets').onclick = () => {
    campaignTargets = {
      ...Object.fromEntries(
        ['growth', 'inflation', 'unemployment', 'debt'].map((k) => [k, +$('#target-' + k).value]),
      ),
      termQuarters: campaignLength(),
    };
    $('#drawer').close();
    renderCampaign();
    toast('Targets updated');
  };
}

function candidatePolicy(changes) {
  const p = qCopyPolicy(policy);
  for (const [k, v] of Object.entries(changes.spend || {})) p.spend[k] = (p.spend[k] || 0) + v;
  for (const [k, v] of Object.entries(changes.tax || {})) p.tax[k] = (p.tax[k] || 0) + v;
  return p;
}
function adviceFit(r, t) {
  const debt = (r.debt / r.gdp) * 100,
    miss =
      Math.max(0, t.growth - r.growth) * 12 +
      Math.max(0, r.inflation - t.inflation) * 10 +
      Math.max(0, r.unemployment - t.unemployment) * 9 +
      Math.max(0, debt - t.debt) * 2;
  return Math.max(0, Math.round(100 - miss));
}
function budgetTip() {
  const s = campaignEnsure(),
    out = quarterlyScore(s, campaignStart, campaignTargets);
  if (!out.met.inflation)
    return 'Prices are rising too quickly. Try a smaller spending increase or raise taxes to slow demand.';
  if (!out.met.debt)
    return 'Debt is above target. Try raising tax receipts by £5bn, then check whether the debt ratio falls next quarter.';
  if (!out.met.growth || !out.met.unemployment)
    return 'Try investing £5bn in transport. The extra demand can boost growth and hiring, but keep an eye on borrowing.';
  return 'All four targets are in reach. You can keep this budget next quarter.';
}
function openCampaignAdviser() {
  const d = datum(),
    t = campaignTargets || MISSION_TARGETS.sandbox,
    has = (id) => d.taxes.some((x) => x.id === id),
    aggregate = d.taxes[0]?.id || 'aggregate',
    paye = has('tax16') ? 'tax16' : aggregate,
    company = has('tax20') ? 'tax20' : aggregate,
    vat = has('tax2') ? 'tax2' : aggregate,
    levies = (...pairs) => pairs.reduce((a, [k, v]) => ((a[k] = (a[k] || 0) + v), a), {}),
    candidates = [
      {
        id: 'capacity',
        name: 'Public investment',
        summary: 'Raise company taxes to help pay for transport, schools and health.',
        changes: { spend: { economic: 12, education: 8, health: 5 }, tax: levies([company, 10]) },
      },
      {
        id: 'balanced',
        name: 'Transport and schools',
        summary: 'Raise taxes and cut administration to fund transport and schools.',
        changes: {
          spend: { economic: 8, education: 5, general: -5 },
          tax: levies([paye, 6], [company, 5]),
        },
      },
      {
        id: 'resilience',
        name: 'Lower borrowing',
        summary: 'Raise income tax and VAT. Cut administration and culture spending.',
        changes: { spend: { general: -8, culture: -2 }, tax: levies([paye, 8], [vat, 5]) },
      },
      {
        id: 'households',
        name: 'Household support',
        summary: 'Target social and housing support, funded mainly from higher receipts.',
        changes: { spend: { social: 8, housing: 6, health: 4 }, tax: levies([paye, 8], [company, 7]) },
      },
    ];
  const scored = candidates
    .flatMap((c) => {
      const proposed = candidatePolicy(c.changes);
      try {
        validateFunding(d, proposed);
        const r = simulate(d, proposed, { ...settings, shockMode: 'none' }, 5).at(-1);
        return [{ ...c, proposed, r, fit: adviceFit(r, t) }];
      } catch {
        return [];
      }
    })
    .sort((a, b) => b.fit - a.fit)
    .slice(0, 3);
  modal(
    `<div class="eyebrow">TREASURY ADVISER</div><h2>Budget advice</h2><p class="tip">${budgetTip()}</p><p>${scored.length ? 'Five-year forecasts for changes to your current budget.' : 'No sample fits your current budget. Try a smaller change.'}</p><div class="adviser-targets">Growth ≥ ${fmt(t.growth, 1)}% · inflation ≤ ${fmt(t.inflation, 1)}% · unemployment ≤ ${fmt(t.unemployment, 1)}% · debt ≤ ${fmt(t.debt, 1)}%</div><div class="advice-grid">${scored.map((c, i) => `<article><h3>${c.name}</h3><p>${c.summary}</p><div><b>${fmt(c.r.growth, 1)}%</b><small>growth</small><b>${fmt(c.r.inflation, 1)}%</b><small>inflation</small><b>${fmt((c.r.debt / c.r.gdp) * 100, 1)}%</b><small>debt</small></div><button data-advice="${c.id}" class="${i === 0 ? 'primary' : ''}">Use this budget</button></article>`).join('')}</div><p class="fine">The forecast excludes surprise events.</p>`,
  );
  $$('#drawer [data-advice]').forEach(
    (b) =>
      (b.onclick = () => {
        const c = scored.find((x) => x.id === b.dataset.advice);
        policy = { ...qCopyPolicy(c.proposed), funding: policy.funding || [] };
        result = baseline = null;
        $('#drawer').close();
        render();
        toast(`${c.name} applied`);
      }),
  );
}
