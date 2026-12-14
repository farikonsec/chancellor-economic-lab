const fs=require('fs'),vm=require('vm'),assert=require('assert');const dir=__dirname+'/';const ctx=vm.createContext({console});vm.runInContext(fs.readFileSync(dir+'data.js','utf8')+fs.readFileSync(dir+'model.js','utf8')+';globalThis.api={DATA,simulate,inputs,DEFAULTS,baseSpending,fiscalLevel,sensitivity};',ctx);const {DATA,simulate,inputs,DEFAULTS,baseSpending,fiscalLevel,sensitivity}=ctx.api;const p={tax:{},spend:{},custom:[]};let n=0;
for(const d of DATA){const a=inputs(d,p);assert(Math.abs(a.revenue-d.receipts)<.01);assert(Math.abs(a.total-d.spending)<.01);const r=simulate(d,p,DEFAULTS,50);for(let j=0;j<r.length;j++){const t=r[j];assert(Object.values(t).filter(v=>typeof v==='number').every(Number.isFinite));assert(Math.abs(t.spending-t.receipts-t.borrowing)<1e-8);if(j)assert(Math.abs(t.debt-r[j-1].debt-t.borrowing)<1e-8);n++;}assert(Math.abs(r[0].spending-d.spending)<.01);assert(Math.abs(r[0].receipts-d.receipts)<.01);}
const d=DATA.find(x=>x.year===2024),a=simulate(d,p,DEFAULTS,20),b=simulate(d,{...p,spend:{health:10}},DEFAULTS,20);assert(Math.abs(b[0].borrowing-a[0].borrowing-10)<1e-8);const c=simulate(d,p,{...DEFAULTS,pension:'earnings'},20);assert(c.at(-1).debt<=a.at(-1).debt);const z=simulate(d,{...p,tax:{tax16:10}},DEFAULTS,5);assert(Math.abs(z[0].borrowing-a[0].borrowing+10)<1e-8);console.log('PASS:',DATA.length,'historical reconciliations;',n,'annual stock-flow checks; policy cost and pension tests.');

for(let i=1;i<b.length;i++)assert(Math.abs((b[i].debt/b[i].gdp-b[i-1].debt/b[i-1].gdp)*100-b[i].snowball-b[i].primaryContribution)<1e-8);
const shock={tax:{},spend:{health:10},custom:[]};assert(Math.abs(fiscalLevel(d,shock,DEFAULTS,1)-4.5/d.gdp)<1e-12);assert.strictEqual(fiscalLevel(d,shock,DEFAULTS,6),0);
const mc=sensitivity(d,shock,DEFAULTS,10,300);assert.strictEqual(JSON.stringify(mc),JSON.stringify(sensitivity(d,shock,DEFAULTS,10,300)));for(const r of mc.bands)assert(r.p10<=r.p50&&r.p50<=r.p90);
const zero=sensitivity(d,p,{...DEFAULTS,growthSigma:0,inflationSigma:0,yieldSigma:0},5,10);for(const r of zero.bands)assert(r.p10===r.p50&&r.p50===r.p90);assert(zero.effect.p50===0);
assert.throws(()=>simulate(d,{tax:{shock:1e6},spend:{},custom:[]},DEFAULTS,5));
console.log('PASS: debt-ratio decomposition, OBR level decay, reproducible Monte Carlo, zero-uncertainty collapse and extreme-shock guard.');
vm.runInContext(fs.readFileSync(dir+'funding.js','utf8')+';globalThis.fund={fundingTransaction};',ctx);
const ft=ctx.fund.fundingTransaction;
for(const [mode,source]of [['borrow',null],['sector','education'],['equal',null],['tax','tax16']]){
 const q=ft(d,p,'defence',50,mode,source),before=inputs(d,p),after=inputs(d,q.next);
 assert(Math.abs((after.total-after.revenue)-(before.total-before.revenue)-(mode==='borrow'?50:0))<1e-8);
 assert(Math.abs(q.next.spend.defence-50)<1e-8);
 const again=ft(d,q.next,'defence',60,mode,source);assert(Math.abs(again.transaction.amount-10)<1e-8);
 const reverse=ft(d,q.next,'defence',0,mode,source);for(const v of Object.values(reverse.next.spend))assert(Math.abs(v)<1e-8);for(const v of Object.values(reverse.next.tax))assert(Math.abs(v)<1e-8);
}
assert.throws(()=>ft(d,p,'defence',2000,'sector','education'));
assert.throws(()=>ft(d,p,'defence',50,'sector','defence'));
assert.throws(()=>ft(d,p,'defence',2000,'equal'));
assert.throws(()=>ft(d,p,'defence',NaN,'borrow'));
const saved=ft(d,p,'defence',-10,'sector','education');assert(saved.next.spend.education===10);
console.log('PASS: funding reconciliation, repeat edits, reversal, savings allocation, insufficient funds and invalid inputs.');
vm.runInContext('const emptyPolicy=()=>({tax:{},spend:{},custom:[]});'+fs.readFileSync(dir+'scenarios.js','utf8')+';globalThis.presets={SCENARIOS,scenarioPolicy};',ctx);
const {SCENARIOS,scenarioPolicy}=ctx.presets;
assert.strictEqual(SCENARIOS.length,7);
for(const preset of SCENARIOS){
 const proposed=scenarioPolicy(preset,d),budget=inputs(d,proposed),path=simulate(d,proposed,{...DEFAULTS,pension:preset.pension},10);
 assert(Object.values(budget.spending).every(Number.isFinite));
 assert(budget.revenues.every(row=>Number.isFinite(row.amount)));
 assert(path.every(row=>Number.isFinite(row.debt)&&Number.isFinite(row.gdp)&&row.gdp>0));
}
for(const historical of DATA)for(const preset of SCENARIOS){
 const proposed=scenarioPolicy(preset,historical),path=simulate(historical,proposed,{...DEFAULTS,pension:preset.pension},10);
 assert(path.every(row=>Number.isFinite(row.debt)&&Number.isFinite(row.gdp)&&row.gdp>0));
}
assert(Object.keys(scenarioPolicy(SCENARIOS.find(x=>x.id==='welfare'),DATA[0]).tax).length>0);
assert(scenarioPolicy(SCENARIOS.find(x=>x.id==='austerity'),d).spend.health<0);
assert(scenarioPolicy(SCENARIOS.find(x=>x.id==='socialist'),d).spend.health>0);
assert(scenarioPolicy(SCENARIOS.find(x=>x.id==='war'),d).spend.defence>scenarioPolicy(SCENARIOS.find(x=>x.id==='militarist'),d).spend.defence);
console.log('PASS: seven preset packages produce finite 10-year paths across all 36 baselines and preserve their defining policy direction.');
const stimulus={tax:{},spend:{health:50},custom:[]};
const slack=simulate(d,stimulus,{...DEFAULTS,outputGap:-3},10),capacity=simulate(d,stimulus,{...DEFAULTS,outputGap:3},10);
assert(slack[1].fiscalLevel>capacity[1].fiscalLevel,'slack should amplify the demand response');
const debtStress=simulate(d,{tax:{},spend:{defence:500},custom:[]},{...DEFAULTS,debtRiskSlope:.02},20);
assert(debtStress.some(r=>r.riskPremium>0),'high debt should create a yield premium');
assert(debtStress.some(r=>r.bankRate!==d.rate),'inflation should trigger the monetary reaction function');
const shocksA=simulate(d,stimulus,{...DEFAULTS,shockMode:'events',seed:991},50),shocksB=simulate(d,stimulus,{...DEFAULTS,shockMode:'events',seed:991},50);
assert.deepStrictEqual(shocksA.map(r=>r.shockEvent),shocksB.map(r=>r.shockEvent));
assert(shocksA.some(r=>r.shockEvent),'seeded event mode should produce replayable shocks');
const transferPolicy={tax:{},spend:{social:50},custom:[]};
assert(simulate(d,transferPolicy,{...DEFAULTS,targeting:'targeted'},10)[1].fiscalLevel>simulate(d,transferPolicy,{...DEFAULTS,targeting:'broad'},10)[1].fiscalLevel);
assert(debtStress.some(r=>r.bankStress>48),'extreme fiscal stress should propagate into the banking channel');
const rateStress=simulate(d,{tax:{},spend:{health:1000},custom:[]},{...DEFAULTS,multiplierScale:2},10);
assert(rateStress.some(r=>r.householdStress>45),'high rates should propagate into household distress');
assert(debtStress.at(-1).sterlingIndex<100,'inflation and risk should put pressure on sterling');
assert(debtStress.every(r=>r.unemployment>=2&&r.unemployment<=25&&r.marketConfidence>=0&&r.marketConfidence<=100));
console.log('PASS: capacity, monetary, debt-risk, targeting, seeded shocks and financial-stress feedbacks.');
vm.runInContext('var settings={...DEFAULTS},policy={tax:{},spend:{},custom:[]};function datum(){return DATA.find(x=>x.year===2024)};'+fs.readFileSync(dir+'gameplay.js','utf8')+';globalThis.gameRules={economicConditions,immediatePolicyEvents};',ctx);
const crisisRows=debtStress.map(x=>({...x}));crisisRows[1].inflation=55;crisisRows[1].growth=-6;crisisRows[1].unemployment=13;crisisRows[1].bankStress=80;
const labels=ctx.gameRules.economicConditions(crisisRows).map(x=>x.id);
for(const id of ['hyperinflation-risk','depression','banking-crisis','debt-crisis'])assert(labels.includes(id),id+' should be detectable');
const healthy=simulate(d,p,{...DEFAULTS,growth:2,inflation:2},5);assert(ctx.gameRules.economicConditions(healthy).some(x=>x.id==='soft-landing'));
assert(ctx.gameRules.immediatePolicyEvents(d,{tax:{},spend:{defence:500},custom:[]}).some(x=>x.id==='instant-fiscal-crash'&&x.severe));
console.log('PASS: game regime rules detect systemic losses and positive soft landings.');
vm.runInContext(fs.readFileSync(dir+'quarterly.js','utf8')+';globalThis.quarterlyApi={quarterlyInitial,quarterlyStep,quarterlyScore,scheduledQuarterlyShock,QUARTERLY_SHOCKS};',ctx);
const qapi=ctx.quarterlyApi,qstart=qapi.quarterlyInitial(d,{...DEFAULTS,outputGap:0},'resilience');let qstate=qstart;
for(let q=1;q<=20;q++){const prior=qstate;qstate=qapi.quarterlyStep(qstate,d,p,DEFAULTS,{});assert(Object.values(qstate).filter(v=>typeof v==='number').every(Number.isFinite));assert(Math.abs(qstate.debt-prior.debt-qstate.borrowing/4)<1e-8);}
assert.strictEqual(qstate.quarter,20);assert(qstate.bankRate>=0&&qstate.bankRate<=18);assert(qstate.unemployment>=2&&qstate.unemployment<=25);
const calm=qapi.quarterlyStep(qstart,d,p,DEFAULTS,{}),energy=qapi.quarterlyStep(qstart,d,p,DEFAULTS,{shock:qapi.QUARTERLY_SHOCKS.energy});
assert(energy.inflation>calm.inflation);assert(energy.householdStress>calm.householdStress);assert(energy.marketConfidence<calm.marketConfidence);
const scheduledA=qapi.scheduledQuarterlyShock('resilience',2,2026,true),scheduledB=qapi.scheduledQuarterlyShock('resilience',2,999,true);assert.strictEqual(scheduledA.id,'energy-crunch');assert.strictEqual(scheduledA.id,scheduledB.id);
const qscore=qapi.quarterlyScore(qstate,qstart,{growth:-20,inflation:40,unemployment:30,debt:300});assert(qscore.score>=0&&qscore.score<=1000);assert(Object.values(qscore.met).every(Boolean));
assert(qapi.quarterlyScore({...qstart,inflation:31},qstart,{}).lost,'inflation crisis must end the government');
for(const [mission,quarters]of [['sandbox',20],['recovery',20],['stability',40],['resilience',40]]){let state=qapi.quarterlyInitial(d,{...DEFAULTS,shockMode:'events'},mission);for(let q=1;q<=quarters;q++){const event=qapi.scheduledQuarterlyShock(mission,q,2026,true);state=qapi.quarterlyStep(state,d,p,{...DEFAULTS,shockMode:'events'},{shock:event});const game=qapi.quarterlyScore(state,qstart,{growth:-20,inflation:40,unemployment:30,debt:300,termQuarters:quarters});if(quarters===40&&q<40)assert(!game.won,'ten-year mission must not end after five years');}assert.strictEqual(state.quarter,quarters);}
console.log('PASS: quarterly stock-flow identity, bounded feedbacks, shock transmission, mission schedules and target scoring.');

// Every opening mission decision must have three valid, playable responses.
vm.runInContext(fs.readFileSync(dir+'campaign.js','utf8')+';globalThis.firstTerm={EVENT_CHOICES,MISSION_TARGETS};',ctx);
const {EVENT_CHOICES,MISSION_TARGETS}=ctx.firstTerm;
for(const index of [0,1,2])for(const taxIncrease of [0,10]){
 const plan={...p,tax:{tax16:taxIncrease}};
 const first=qapi.quarterlyInitial(d,DEFAULTS,'first');
 let current=first;
 for(let quarter=1;quarter<=20;quarter++){
  const event=qapi.scheduledQuarterlyShock('first',quarter,2026,true);
  if(quarter===2)assert.strictEqual(event.id,'energy-crunch');
  const response=event?EVENT_CHOICES[event.id][index].effect:{};
  current=qapi.quarterlyStep(current,d,plan,DEFAULTS,{shock:event,response});
  assert(Number.isFinite(current.debt));
  const outcome=qapi.quarterlyScore(current,first,MISSION_TARGETS.first);
  assert(!outcome.lost);
  assert.strictEqual(outcome.won,quarter===20 && taxIncrease===10);
 }
}
console.log('PASS: the opening mission has winning and losing paths for each event response.');
